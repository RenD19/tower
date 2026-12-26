const test = require('node:test'), assert = require('node:assert');
const Sim = require('../src/sim.js'), play = require('./bot.js');
const run = (S, sec, each) => { for (let i = 0; i < sec * 60; i++) { Sim.step(S, 1 / 60); each && each(); } };
// Arena dengan satu karakter; gelombang dibuat tidak pernah selesai supaya fase tetap 'wave'.
function arena(type, x = 180, y = 300) {
  const S = Sim.create(1); S.heroes = []; S.gold = 999;
  const h = Sim.buy(S, type, x, y);
  S.phase = 'wave'; S.wave = 1; S.waveT = 0; S.queue = [{ type: 'lendir', at: 1e9 }];
  return { S, h };
}

test('Ksatria mencegat di areanya, tidak keluar, lalu kembali ke pos', () => {
  const { S, h } = arena('ksatria');
  Sim.spawn(S, 'lendir', 180, 100); Sim.spawn(S, 'lendir', 340, 100);
  let far = 0; run(S, 30, () => { far = Math.max(far, Math.hypot(h.x - h.px, h.y - h.py)); });
  assert.equal(S.kills, 1); assert.ok(far > 5 && far <= Sim.HEROES.ksatria.roam + 0.01);
  assert.ok(Math.hypot(h.x - h.px, h.y - h.py) < 3);
});
test('Musuh meninggalkan jalur dan menyerang karakter yang menariknya', () => {
  const { S, h } = arena('ksatria');
  Sim.spawn(S, 'raksasa', 240, 270); const e = S.enemies[0]; run(S, 4);
  assert.equal(e.held, h.id); assert.ok(e.x < 235); assert.ok(h.hp < h.maxHp);
});
test('Jumlah tarikan sesuai kelas, tank paling banyak, sisanya lewat', () => {
  const seen = {};
  for (const type of Object.keys(Sim.HEROES)) {
    const { S, h } = arena(type); h.hp = h.maxHp = 1e6;
    for (let i = 0; i < 9; i++) { Sim.spawn(S, 'lendir', 150 + i * 8, 260); S.enemies[i].hp = 1e6; }
    let max = 0; run(S, 3, () => { max = Math.max(max, Sim.pulledBy(S, h)); });
    seen[type] = max; assert.equal(max, Sim.HEROES[type].pull);
    assert.ok(S.enemies.some(e => !e.held && e.y > 320));
  }
  assert.equal(Math.max(...Object.values(seen)), seen.ksatria);
  assert.equal(Object.values(seen).filter(n => n === seen.ksatria).length, 1);
});
test('Tarikan lepas saat karakter pingsan, lalu musuh lanjut ke gerbang', () => {
  const { S, h } = arena('ksatria');
  Sim.spawn(S, 'raksasa', 180, 260); run(S, 1); const e = S.enemies[0]; assert.ok(e.held);
  h.hp = 1; run(S, 2); assert.ok(h.ko); assert.equal(e.held, 0); const y = e.y; run(S, 1); assert.ok(e.y > y);
});
test('Simpanan lama memakai HP kelas yang baru', () => {
  const S = Sim.create(1); S.heroes[0].hp = 75; S.heroes[0].maxHp = 150; Sim.refresh(S);
  assert.equal(S.heroes[0].maxHp, Sim.HEROES.ksatria.hp); assert.equal(S.heroes[0].hp, Sim.HEROES.ksatria.hp / 2);
});
test('Pemburu memilih HP terbesar di areanya dan mengabaikan yang di luar', () => {
  const { S, h } = arena('pemburu');
  Sim.spawn(S, 'lendir', 180, 260); Sim.spawn(S, 'pelempar', 100, 240); Sim.spawn(S, 'raksasa', 60, 60); run(S, 0.1);
  assert.equal(S.enemies.find(e => e.id === h.target).type, 'pelempar');
});
test('Pemburu kembali ke pos saat HP rendah lalu pulih', () => {
  const { S, h } = arena('pemburu');
  h.x = 100; h.y = 220; h.hp = 20; run(S, 2); assert.ok(h.retreat && Math.hypot(h.x - h.px, h.y - h.py) < 3);
  run(S, 6); assert.ok(!h.retreat);
});
test('Tidak ada karakter yang melewati batas geraknya selama 10 gelombang', () => {
  const S = Sim.create(3); S.gold = 9999; S.base = 9999;
  for (const [t, x, y] of [['pemburu', 90, 200], ['pemburu', 270, 210], ['penyihir', 150, 330], ['pemanah', 280, 360], ['penyihir', 60, 380], ['ksatria', 100, 290]]) assert.ok(Sim.buy(S, t, x, y));
  const out = {}; let worst = 0;
  while (S.phase !== 'won') {
    if (S.phase === 'prep') Sim.startWave(S);
    Sim.step(S, 1 / 60);
    for (const h of S.heroes) {
      const d = Math.hypot(h.x - h.px, h.y - h.py);
      if (h.ko) { out[h.id] = true; continue; } // setelah pingsan ia berjalan lagi dari gerbang
      if (d <= Sim.HEROES[h.type].roam) out[h.id] = false;
      else if (!out[h.id]) worst = Math.max(worst, d - Sim.HEROES[h.type].roam);
    }
  }
  assert.ok(worst < 0.01, 'lewat ' + worst);
});
test('Pemanah menjaga jarak dan tetap menembak', () => {
  const { S, h } = arena('pemanah');
  Sim.spawn(S, 'raksasa', 180, 250); const y = h.y; run(S, 1.5);
  assert.ok(h.y > y); assert.ok(S.enemies[0].hp < S.enemies[0].maxHp);
});
test('Penyihir berlindung di belakang karakter jarak dekat dan mengenai kerumunan', () => {
  const { S, h } = arena('penyihir', 170, 340);
  const k = Sim.buy(S, 'ksatria', 200, 280);
  k.hp = k.maxHp = 5000;
  for (const x of [185, 200, 215]) Sim.spawn(S, 'raksasa', x, 230);
  let ok = false; run(S, 6, () => { ok = ok || (h.y > k.y + 40 && Math.abs(h.x - k.x) < 10); });
  assert.ok(ok); assert.ok(S.enemies.every(e => e.hp < e.maxHp));
});
test('Kelelawar kebal terhadap karakter jarak dekat', () => {
  const { S } = arena('ksatria'); Sim.spawn(S, 'kelelawar', 180, 200); run(S, 12);
  assert.equal(S.kills, 0); assert.equal(S.base, 19);
});
test('State bisa disimpan sebagai JSON di tengah gelombang', () => {
  const a = Sim.create(5); Sim.startWave(a); run(a, 12);
  const b = JSON.parse(JSON.stringify(a)); run(a, 5); run(b, 5); assert.deepEqual(a, b);
});
test('Keseimbangan: campuran menang, satu jenis jarak dekat kalah', () => {
  const mix = [1, 2, 3].map(s => play(['pemanah', 'ksatria', 'penyihir', 'pemburu', 'pemanah', 'penyihir'], s).phase);
  assert.ok(mix.filter(p => p === 'won').length >= 2);
  for (const t of ['ksatria', 'pemburu']) assert.equal(play(Array(6).fill(t), 1).phase, 'lost');
});
