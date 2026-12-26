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

test('Ksatria menunggu di garis batas, bebas ke samping, lalu kembali ke pos', () => {
  const { S, h } = arena('ksatria', 60);
  Sim.spawn(S, 'lendir', 330, 60);
  run(S, 0.5); assert.ok(Math.hypot(h.x - h.px, h.y - h.py) < 3); // musuh masih di luar batas
  let top = 999, right = 0; run(S, 30, () => { top = Math.min(top, h.y); right = Math.max(right, h.x); });
  assert.equal(S.kills, 1); assert.ok(right > 200); assert.ok(top >= Sim.limit('ksatria'));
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
test('Pemburu bebas mengejar HP terbesar sampai ke tepi hutan', () => {
  const { S, h } = arena('pemburu', 180, 400);
  Sim.spawn(S, 'lendir', 180, 330); Sim.spawn(S, 'raksasa', 60, 30); run(S, 0.1);
  assert.equal(S.enemies.find(e => e.id === h.target).type, 'raksasa');
  let top = 999; run(S, 7, () => { top = Math.min(top, h.y); }); assert.ok(top < 150);
});
test('Pemburu kembali ke pos saat HP rendah lalu pulih', () => {
  const { S, h } = arena('pemburu');
  h.x = 100; h.y = 220; h.hp = 20; run(S, 2); assert.ok(h.retreat && Math.hypot(h.x - h.px, h.y - h.py) < 3);
  run(S, 6); assert.ok(!h.retreat);
});
test('Tidak ada karakter yang melewati batas majunya selama 10 gelombang', () => {
  const S = Sim.create(3); S.gold = 9999; S.base = 9999;
  for (const [t, x, y] of [['pemburu', 90, 200], ['pemburu', 270, 210], ['penyihir', 150, 330], ['pemanah', 280, 360], ['penyihir', 60, 380], ['ksatria', 100, 290]]) assert.ok(Sim.buy(S, t, x, y));
  const top = {};
  while (S.phase !== 'won') {
    if (S.phase === 'prep') Sim.startWave(S);
    Sim.step(S, 1 / 60);
    for (const h of S.heroes) top[h.type] = Math.min(top[h.type] ?? 999, h.y);
  }
  for (const t in top) assert.ok(top[t] >= Sim.limit(t), t);
  assert.ok(top.pemburu < Sim.limit('ksatria'));
});
test('Pos harus di dalam batas maju kelasnya', () => {
  const S = Sim.create(1); S.gold = 999;
  assert.equal(Sim.buy(S, 'penyihir', 60, 200), null); assert.ok(Sim.buy(S, 'pemburu', 60, 100));
  S.heroes[1].py = 120; Sim.refresh(S); assert.equal(S.heroes[1].py, Sim.limit('pemanah'));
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
