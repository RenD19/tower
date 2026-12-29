const test = require('node:test'), assert = require('node:assert');
const G = require('../src/game.js'), B = require('../src/battle.js'), D = require('../src/data.js');
const T0 = new Date(2027, 0, 5, 20).getTime(), H = 3600e3;
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('AFK: tertutup 5 jam sama dengan terbuka 5 jam', () => {
  const a = G.create('warrior', T0), b = G.create('warrior', T0);
  G.accrue(a, T0 + 5 * H); for (let t = 1; t <= 5 * 3600; t++) G.accrue(b, T0 + t * 1000);
  near(a.afk.sec, 5 * 3600); near(a.afk.loot.gold, b.afk.loot.gold); near(a.afk.loot.exp, b.afk.loot.exp); near(a.afk.loot.gold, G.rates(a).gold * 5);
});
test('AFK: berhenti di batas jam Tenda', () => {
  const S = G.create('mage', T0); G.accrue(S, T0 + 100 * H); near(S.afk.sec, G.capHours(S) * 3600); near(S.afk.loot.gold, G.rates(S).gold * G.capHours(S));
  S.tent = 99; assert.equal(G.capHours(S), D.T.maxOffline);
});
test('AFK: bertahan melewati simpan dan muat', () => {
  const S = G.create('mage', T0); G.accrue(S, T0 + H); const L = G.load(JSON.stringify(S), T0 + 3 * H); G.accrue(L, T0 + 3 * H); near(L.afk.sec, 3 * 3600);
});
test('AFK: jam mundur tidak menghapus hasil dan tidak macet', () => {
  const S = G.create('mage', T0); G.accrue(S, T0 + 2 * H); const g = S.afk.loot.gold; G.accrue(S, T0 - 30 * H); assert.equal(S.afk.loot.gold, g); G.accrue(S, T0 - 29 * H); near(S.afk.sec, 3 * 3600);
});
test('AFK: klaim memberi hasil, mengosongkan gerobak, dan tidak bisa diulang', () => {
  const S = G.create('warrior', T0), gold = S.res.gold; S.cart = 5; S.best = 10; const r = G.claim(S, T0 + 6 * H);
  assert.equal(S.res.gold, gold + r.got.gold); assert.ok(r.got.exp > 0 && r.got.ore > 0 && r.got.ess > 0); assert.equal(r.got.items.length, r.got.gear); assert.equal(S.afk.sec, 0); assert.equal(G.claim(S, T0 + 6 * H), null);
});
test('AFK: naik tingkat gerobak tidak mengubah hasil yang sudah terkumpul', () => {
  const S = G.create('warrior', T0); S.res.gold = S.res.wood = S.res.stone = 1e6; const r = G.rates(S).gold; assert.ok(G.build(S, 'cart', T0 + 2 * H)); near(S.afk.loot.gold, r * 2);
});
test('hari baru mengembalikan jatah ujian, juga kalau tanggal mundur', () => {
  const S = G.create('warrior', T0); S.level = 10; G.payTrial(S, 'brankas', 1); G.payTrial(S, 'brankas', 1); assert.equal(G.trialLeft(S, 'brankas'), 0); assert.equal(G.payTrial(S, 'brankas', 1), null);
  assert.equal(G.newDay(S, T0 + H), false); assert.equal(G.newDay(S, T0 + 24 * H), true); assert.equal(G.trialLeft(S, 'brankas'), 2); assert.equal(G.newDay(S, T0), true);
});
test('biaya tidak pernah membuat persediaan minus', () => {
  const S = G.create('mage', T0); for (let i = 0; i < 50; i++) { G.upGear(S, 'senjata'); G.upSlot(S, 0); G.build(S, 'cart', T0); G.pull(S, 10); G.pull(S, 1); G.buyEntry(S, 'brankas'); G.hatch(S, 1); }
  for (const k in S.res) assert.ok(S.res[k] >= 0, k);
});
test('kelas: hanya bisa naik di level yang cukup, dan skill di luar jalur dilepas', () => {
  const S = G.create('warrior', T0); assert.equal(G.setClass(S, 'duelist'), false); assert.equal(G.setClass(S, 'archmage'), false); S.level = 18; assert.ok(G.setClass(S, 'duelist')); assert.ok(G.setClass(S, 'sage'));
  for (const id of S.slots) if (id) assert.ok(G.pool(S).includes(id)); assert.ok(S.slots.some(Boolean));
});
test('panggilan ke-10 pasti skill tingkat tertinggi', () => {
  const S = G.create('mage', T0); S.level = 42; G.setClass(S, 'sorcerer'); G.setClass(S, 'archmage'); S.res.ticket = 500; let gap = 0;
  for (let i = 0; i < 500; i++) { const [o] = G.pull(S, 1); gap = D.CLASSES[D.SKILLS[o.id].cls].tier === 3 ? 0 : gap + 1; assert.ok(gap < 10); }
});
test('tas tidak melebihi batas dan pasang terbaik selalu menaikkan kekuatan', () => {
  const S = G.create('warrior', T0); for (let i = 0; i < 200; i++) G.addGear(S, G.makeGear(S, 1 + i % 20, i % 6)); assert.ok(S.bag.length <= D.T.bag); const p = G.power(S); G.equipBest(S); assert.ok(G.power(S) > p); assert.equal(G.better(S), false);
});
test('setiap skill bisa keluar dalam pertarungan tanpa angka rusak', () => {
  for (const id in D.SKILLS) {
    const S = G.create('warrior', T0); S.cls = D.SKILLS[id].cls; S.level = 80; S.best = 40; S.skills = { [id]: { star: 3, n: 0 } }; S.slots = [id, null, null, null, null];
    const b = B.start(S, { type: 'stage', n: 45 }); let used = false; b.hero.hp *= .5; for (let i = 0; i < 1500; i++) { B.step(b, 1 / 30); used = used || b.ev.some(e => e.e === 'skill' && e.id === id); b.ev.length = 0; assert.ok(Number.isFinite(b.hero.hp)); } assert.ok(used, id);
  }
});
test('semua tahap, ujian, dan lantai menara bisa dimulai dan pasti berakhir', () => {
  const S = G.create('mage', T0); S.level = 30; const modes = []; for (let n = 1; n <= 260; n += 7) modes.push({ type: 'stage', n }, { type: 'stage', n: Math.ceil(n / 15) * 15 }); for (const key in D.TRIALS) modes.push({ type: 'trial', key, lv: 3 }); for (let f = 1; f < 12; f++) modes.push({ type: 'tower', f });
  for (const m of modes) { const b = B.start(S, m); let i = 0; while (b.phase !== 'won' && b.phase !== 'lost' && i++ < 4000) B.step(b, 1 / 30); assert.ok(b.phase === 'won' || b.phase === 'lost', JSON.stringify(m)); }
});
test('kalah lalu lebih kuat: tantangan diulang otomatis', () => {
  const S = G.create('warrior', T0); S.best = 5; S.stage = 6; G.loseStage(S, 6); assert.equal(S.stage, 5); assert.equal(G.retry(S), false); S.level = 9; assert.ok(G.retry(S)); assert.equal(S.stage, 6);
});
test('simpanan rusak ditolak', () => { assert.throws(() => G.load('{}', T0)); assert.throws(() => G.load('rusak', T0)); });
