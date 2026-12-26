const test = require('node:test'), assert = require('node:assert');
const Sim = require('../src/sim.js'), play = require('./bot.js');
const run = (S, sec, each) => { for (let i = 0; i < sec * 60; i++) { Sim.step(S, 1 / 60); each && each(); } };
// Arena dengan satu karakter; gelombang dibuat tidak pernah selesai supaya fase tetap 'wave'.
function arena(type, x = 180, y = 500) {
  const S = Sim.create(1); S.heroes = []; S.gold = 999;
  const h = Sim.buy(S, type, x, y);
  S.phase = 'wave'; S.wave = 1; S.waveT = 0; S.queue = [{ type: 'lendir', at: 1e9 }];
  return { S, h };
}

test('Ksatria bebas ke samping dan tidak melewati batas maju', () => {
  const { S, h } = arena('ksatria', 60);
  Sim.spawn(S, 'lendir', 330, 220);
  let top = 999; run(S, 30, () => { top = Math.min(top, h.y); });
  assert.equal(S.kills, 1); assert.ok(h.x > 200); assert.ok(top >= Sim.limit('ksatria'));
});
test('Tiap kelas diam sampai ada musuh dalam batas maju + jangkauan serangan', () => {
  for (const type of ['ksatria', 'pemanah', 'penyihir']) {
    const d = Sim.HEROES[type], { S, h } = arena(type, 60, 580);
    const line = Sim.limit(type) - (d.range || d.reach + Sim.ENEMIES.lendir.r - 8);
    Sim.spawn(S, 'lendir', 330, line - 30);
    let movedAt = null;
    run(S, 6, () => { if (movedAt === null && (h.x !== 60 || h.y !== 580)) movedAt = S.enemies[0].y; });
    assert.ok(movedAt !== null && movedAt >= line - 0.5 && movedAt < line + 4, `${type}: garis ${line}, bergerak di ${movedAt}`);
  }
});
test('Setelah musuh habis karakter diam, lalu kembali ke pos saat gelombang selesai', () => {
  const { S, h } = arena('ksatria', 60);
  Sim.spawn(S, 'lendir', 300, 400); run(S, 20); assert.equal(S.kills, 1);
  const { x, y } = h; assert.ok(x > 100); run(S, 3); assert.deepEqual([h.x, h.y], [x, y]);
  S.queue = []; run(S, 8); assert.equal(S.phase, 'prep'); assert.ok(Math.hypot(h.x - h.px, h.y - h.py) < 3);
});
test('Memindahkan pos tetap dijalankan walau tidak ada musuh', () => {
  const { S, h } = arena('ksatria', 60); assert.ok(Sim.movePost(S, h.id, 200, 550)); run(S, 6);
  assert.ok(Math.hypot(h.x - 200, h.y - 550) < 3);
});
test('Musuh meninggalkan jalur dan menyerang karakter yang menariknya', () => {
  const { S, h } = arena('ksatria');
  Sim.spawn(S, 'raksasa', 240, 470); const e = S.enemies[0]; run(S, 4);
  assert.equal(e.held, h.id); assert.ok(e.x < 235); assert.ok(h.hp < h.maxHp);
});
test('Jumlah tarikan sesuai kelas, tank paling banyak, sisanya lewat', () => {
  const seen = {};
  for (const type of Object.keys(Sim.HEROES)) {
    const { S, h } = arena(type); h.hp = h.maxHp = 1e6;
    for (let i = 0; i < 9; i++) { Sim.spawn(S, 'lendir', 150 + i * 8, 460); S.enemies[i].hp = 1e6; }
    let max = 0; run(S, 3, () => { max = Math.max(max, Sim.pulledBy(S, h)); });
    seen[type] = max; assert.equal(max, Sim.HEROES[type].pull);
    assert.ok(S.enemies.some(e => !e.held && e.y > 530));
  }
  assert.equal(Math.max(...Object.values(seen)), seen.ksatria);
  assert.equal(Object.values(seen).filter(n => n === seen.ksatria).length, 1);
});
test('Tarikan lepas saat karakter pingsan, lalu musuh lanjut ke gerbang', () => {
  const { S, h } = arena('ksatria');
  Sim.spawn(S, 'raksasa', 180, 460); run(S, 1); const e = S.enemies[0]; assert.ok(e.held);
  h.hp = 1; run(S, 2); assert.ok(h.ko); assert.equal(e.held, 0); const y = e.y; run(S, 1); assert.ok(e.y > y);
});
test('Simpanan lama memakai HP kelas yang baru', () => {
  const S = Sim.create(1); S.heroes[0].hp = 75; S.heroes[0].maxHp = 150; Sim.refresh(S);
  assert.equal(S.heroes[0].maxHp, Sim.HEROES.ksatria.hp); assert.equal(S.heroes[0].hp, Sim.HEROES.ksatria.hp / 2);
});
test('Pemburu bebas mengejar HP terbesar sampai ke tepi hutan', () => {
  const { S, h } = arena('pemburu', 180, 600);
  Sim.spawn(S, 'lendir', 180, 530); Sim.spawn(S, 'raksasa', 60, 30); run(S, 0.1);
  assert.equal(S.enemies.find(e => e.id === h.target).type, 'raksasa');
  let top = 999; run(S, 9, () => { top = Math.min(top, h.y); }); assert.ok(top < 246);
});
test('Pemburu kembali ke pos saat HP rendah lalu pulih', () => {
  const { S, h } = arena('pemburu');
  h.x = 100; h.y = 420; h.hp = 20; run(S, 2); assert.ok(h.retreat && Math.hypot(h.x - h.px, h.y - h.py) < 3);
  run(S, 6); assert.ok(!h.retreat);
});
test('Tidak ada karakter yang melewati batas majunya selama 10 gelombang', () => {
  const S = Sim.create(3); S.gold = 9999; S.base = 9999;
  for (const [t, x, y] of [['pemburu', 90, 300], ['pemburu', 270, 310], ['penyihir', 150, 480], ['pemanah', 380, 520], ['penyihir', 60, 560], ['ksatria', 100, 420]]) assert.ok(Sim.buy(S, t, x, y));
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
  assert.equal(Sim.buy(S, 'penyihir', 60, 400), null); assert.ok(Sim.buy(S, 'pemburu', 60, 130));
  S.heroes[1].py = 300; Sim.refresh(S); assert.equal(S.heroes[1].py, Sim.limit('pemanah'));
});
test('Pemanah menjaga jarak dan tetap menembak', () => {
  const { S, h } = arena('pemanah');
  Sim.spawn(S, 'raksasa', 180, 445); const y = h.y; run(S, 1.5);
  assert.ok(h.y > y); assert.ok(S.enemies[0].hp < S.enemies[0].maxHp);
});
test('Penyihir berlindung di belakang karakter jarak dekat dan mengenai kerumunan', () => {
  const { S, h } = arena('penyihir', 170, 540);
  const k = Sim.buy(S, 'ksatria', 200, 480);
  k.hp = k.maxHp = 5000;
  for (const x of [185, 200, 215]) Sim.spawn(S, 'raksasa', x, 430);
  let ok = false; run(S, 6, () => { ok = ok || (h.y > k.y + 40 && Math.abs(h.x - k.x) < 10); });
  assert.ok(ok); assert.ok(S.enemies.every(e => e.hp < e.maxHp));
});
test('Kelelawar kebal terhadap karakter jarak dekat', () => {
  const { S } = arena('ksatria'); Sim.spawn(S, 'kelelawar', 180, 400); run(S, 12);
  assert.equal(S.kills, 0); assert.equal(S.base, 19);
});
test('State bisa disimpan sebagai JSON di tengah gelombang', () => {
  const a = Sim.create(5); Sim.startWave(a); run(a, 12);
  const b = JSON.parse(JSON.stringify(a)); run(a, 5); run(b, 5); assert.deepEqual(a, b);
});
// ---- Mekanisme tempur ----
const duel = (hero, foe) => {
  const { S, h } = arena(hero); Sim.spawn(S, foe, 180, 480); const e = S.enemies[0];
  h.hp = h.maxHp = e.hp = e.maxHp = 1e9; return { S, h, e };
};
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} seharusnya sekitar ${b}`);
test('Dodge dan crit muncul sesuai peluangnya', () => {
  const { S, h, e } = duel('pemburu', 'pelari'); let dodge = 0, crit = 0, n = 4000;
  for (let i = 0; i < n; i++) { S.fx = []; e.fx = []; Sim.hit(S, e, { ...Sim.attack(h, 100), inflict: null }); const f = S.fx[0]; f.k === 'dodge' ? dodge++ : f.crit && (crit++, assert.equal(f.n, 200)); }
  near(dodge / n, Sim.ENEMIES.pelari.dodge, 0.03); near(crit / (n - dodge), Sim.HEROES.pemburu.crit, 0.03);
});
test('Aspd menentukan jumlah serangan, dan debuff aspd menguranginya', () => {
  const count = slow => {
    const { S, h } = duel('pemanah', 'raksasa'); let n = 0, was = 0;
    run(S, 20, () => { h.fx = slow ? [{ k: 'aspd', v: -0.4, t: 9 }] : []; if (h.swing > was) n++; was = h.swing; }); return n;
  };
  near(count(false), 20 * Sim.HEROES.pemanah.aspd, 2); near(count(true), 20 * Sim.HEROES.pemanah.aspd * 0.6, 2);
});
test('Buff dan debuff mengubah dmg; yang sejenis tidak bertumpuk, yang berlawanan saling mengurangi', () => {
  const { S, h, e } = duel('ksatria', 'lendir');
  const dmg = () => { S.fx = []; Sim.hit(S, e, { ...Sim.attack(h, 100), crit: 0, inflict: null }); return S.fx[0].n; };
  assert.equal(dmg(), 100);
  Sim.addEffect(h, { k: 'atk', v: -0.25, t: 3 }); assert.equal(dmg(), 75);
  Sim.addEffect(h, { k: 'atk', v: -0.2, t: 9 }); assert.equal(dmg(), 75); assert.equal(h.fx.length, 1); assert.equal(h.fx[0].t, 9);
  Sim.addEffect(h, { k: 'atk', v: 0.25, t: 3 }); assert.equal(dmg(), 100);
  Sim.addEffect(e, { k: 'taken', v: 0.25, t: 3 }); assert.equal(dmg(), 125);
  Sim.addEffect(e, { k: 'taken', v: -0.5, t: 3 }); assert.equal(dmg(), 75);
});
test('Efek berakhir sesuai waktunya', () => {
  const { S, h } = arena('ksatria'); Sim.addEffect(h, { k: 'atk', v: 0.3, t: 1 });
  run(S, 0.9); assert.equal(h.fx.length, 1); run(S, 0.2); assert.equal(h.fx.length, 0);
});
test('Setiap efek kelas dan musuh benar-benar muncul dalam pertarungan', () => {
  const has = (u, k, good) => (u.fx || []).some(f => f.k === k && Sim.isBuff(f) === good);
  const seen = (hero, foe, pick, k, good) => { const { S, h, e } = duel(hero, foe); let ok = false; run(S, 20, () => { ok = ok || has(pick === 'h' ? h : e, k, good); }); assert.ok(ok, [hero, foe, k].join()); };
  seen('ksatria', 'lendir', 'e', 'atk', false); seen('pemanah', 'lendir', 'e', 'aspd', false); seen('penyihir', 'lendir', 'e', 'taken', false);
  seen('pemburu', 'lendir', 'h', 'aspd', true); seen('ksatria', 'raksasa', 'h', 'taken', false); seen('ksatria', 'pelempar', 'h', 'atk', false);
  seen('pemanah', 'kelelawar', 'h', 'aspd', false); seen('ksatria', 'raja', 'e', 'atk', true);
  const { S } = duel('penyihir', 'lendir'); const k = Sim.buy(S, 'ksatria', 230, 480); k.hp = k.maxHp = 1e9;
  let ok = false; run(S, 10, () => { ok = ok || has(k, 'taken', true); }); assert.ok(ok);
});
test('Simpanan dari arena lama dipindahkan ke arena baru', () => {
  const S = Sim.create(1); S.v = 1; Object.assign(S.heroes[0], { x: 180, y: 235, px: 180, py: 235 }); Sim.refresh(S);
  assert.equal(S.v, 2); assert.equal(S.heroes[0].px, 255); near(S.heroes[0].py, 340, 2);
});
test('Keseimbangan: campuran menang, satu jenis jarak dekat kalah', () => {
  const mix = [1, 2, 3].map(s => play(['pemanah', 'ksatria', 'penyihir', 'pemburu', 'pemanah', 'penyihir'], s).phase);
  assert.ok(mix.filter(p => p === 'won').length >= 2);
  for (const t of ['ksatria', 'pemburu']) assert.equal(play(Array(6).fill(t), 1).phase, 'lost');
});
