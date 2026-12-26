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
  assert.equal(S.kills, 1); assert.ok(far > 5 && far <= Sim.HEROES.ksatria.guard);
  assert.ok(Math.hypot(h.x - h.px, h.y - h.py) < 3);
});
test('Ksatria menahan musuh yang ia lawan', () => {
  const { S } = arena('ksatria');
  Sim.spawn(S, 'raksasa', 180, 260); run(S, 3);
  const y = S.enemies[0].y; assert.ok(S.enemies[0].held); run(S, 1); assert.equal(S.enemies[0].y, y);
});
test('Pemburu memilih HP terbesar walau jauh', () => {
  const { S, h } = arena('pemburu');
  Sim.spawn(S, 'lendir', 180, 260); Sim.spawn(S, 'raksasa', 60, 60); run(S, 0.1);
  assert.equal(S.enemies.find(e => e.id === h.target).type, 'raksasa');
});
test('Pemburu mundur saat HP rendah lalu pulih', () => {
  const { S, h } = arena('pemburu');
  Sim.spawn(S, 'raksasa', 180, 60); h.hp = 20; run(S, 1); assert.ok(h.retreat && h.y > 300);
  run(S, 8); assert.ok(!h.retreat);
});
test('Pemanah menjaga jarak dan tetap menembak', () => {
  const { S, h } = arena('pemanah');
  Sim.spawn(S, 'raksasa', 180, 250); const y = h.y; run(S, 1.5);
  assert.ok(h.y > y); assert.ok(S.enemies[0].hp < S.enemies[0].maxHp);
});
test('Penyihir berlindung di belakang karakter jarak dekat dan mengenai kerumunan', () => {
  const { S, h } = arena('penyihir', 60, 400);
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
