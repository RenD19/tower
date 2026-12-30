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
test('AFK: 15 summon per hari, klaim sekali atau sering', () => {
  for (const every of [24, 8, 5 / 60]) {
    const S = G.create('mage', T0); let sum = 0; const days = 4, steps = Math.round(days * 24 / every);
    for (let i = 1; i <= steps; i++) { const { got } = G.claim(S, T0 + i * every * H); sum += (got.ticket || 0) + (got.gem || 0) / 100; } // tanpa permata naik level
    const pulls = sum / days; assert.ok(pulls > 14.7 && pulls < 15 + 1e-9, `${every} jam: ${pulls}`);
  }
  const S = G.create('mage', T0); G.accrue(S, T0 + 90 * H); near(S.afk.loot.gem, 1000); near(S.afk.loot.ticket, 5); near(S.afk.sec, 8 * 3600);
  const L = G.create('mage', T0); delete L.afk.summon; const M = G.load(JSON.stringify(L), T0); G.accrue(M, T0 + 12 * H); near(M.afk.loot.gem, 500);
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
const duel = (over = {}, foe = {}) => { const S = G.create('warrior', T0), b = B.start(S, { type: 'stage', n: 1 }); B.step(b, 9); B.setRng(() => .5); Object.assign(b.hero.a, { atk: 100, crit: 0, acc: 0, block: 0, dodge: 0 }, over); const f = b.foes[0]; Object.assign(f, { hp: 1e9, max: 1e9, weak: null, res: null }); Object.assign(f.a, { atk: 1, def: 100, block: 0, dodge: 0 }, foe); b.foes = [f]; f.c = b.hero.c + 1; f.r = b.hero.r; b.skills = []; b.pet = null; return { S, b, f }; };
const oneHit = (b, f) => { f.next = 1e9; b.ev.length = 0; B.step(b, 9); return b.ev.find(e => e.e === 'hit' && e.id === f.id); };
test('setiap skill aktif keluar dan setiap skill pasif berjalan tanpa angka rusak', () => {
  for (const id in D.SKILLS) {
    const k = D.SKILLS[id], S = G.create('warrior', T0); S.cls = k.cls; S.level = 80; S.best = 40; S.skills = { [id]: { star: 3, n: 0 } }; S.slots = [k.pas ? null : id, null, null, null]; S.pas = [k.pas ? id : null, null, null, null]; assert.ok(Number.isFinite(G.power(S)), id);
    const b = B.start(S, { type: 'stage', n: 45 }); let used = k.pas; b.hero.hp *= .5; B.simulate(b, e => { used = used || (e.e === 'skill' && e.sk === id); if ('hp' in e) assert.ok(Number.isFinite(e.hp), id); if ('v' in e) assert.ok(Number.isFinite(e.v), id); }); assert.ok(used, id);
  }
});
test('dmg: ATK dibanding DEF, elemen, block, dan kritikal', () => {
  let { b, f } = duel(); near(oneHit(b, f).v, 50);                                  // 100 x 100 / (100 + 100)
  ({ b, f } = duel()); f.weak = 'fisik'; near(oneHit(b, f).v, 50 / .75);
  ({ b, f } = duel({}, { block: 1 })); const e = oneHit(b, f); assert.ok(e.block); near(e.v, 25);
  ({ b, f } = duel({ acc: 1 }, { block: 1 })); assert.ok(!oneHit(b, f).block);      // akurasi menembus block
  ({ b, f } = duel({ crit: 1, critd: 2 }, { block: 1 })); const c = oneHit(b, f); assert.ok(c.crit && !c.block); near(c.v, 100); B.setRng(Math.random);
});
test('giliran: SPD empat kali lipat memberi giliran dua kali lebih sering', () => {
  const { b, f } = duel({ spd: 400 }, { spd: 100 }); b.max = 1e9; b.hero.a.hp = b.hero.hp = 1e9; b.ev.length = 0; for (let i = 0; i < 300; i++) B.step(b, 9);
  const n = id => b.ev.filter(e => e.e === 'turn' && e.id === id).length; near(n(0) / n(f.id), 2, .03); B.setRng(Math.random);
});
test('jeda skill dihitung dalam giliran tokoh', () => {
  const { S, b } = duel({ hp: 1e9 }); b.max = 1e9; b.hero.hp = 1e9; b.skills = [{ id: 'tebas', slot: 0, def: D.SKILLS.tebas, mult: 1, cd: 0 }]; const seen = []; let turn = 0; b.ev.length = 0;
  for (let i = 0; i < 60; i++) { B.step(b, 9); for (const e of b.ev) { if (e.e === 'turn' && !e.id) turn++; if (e.e === 'skill') seen.push(turn); } b.ev.length = 0; } assert.ok(seen.length > 5); for (let i = 1; i < seen.length; i++) assert.equal(seen[i] - seen[i - 1], 3); B.setRng(Math.random);
});
test('petarung tidak pernah bertumpuk atau keluar petak', () => {
  for (const cls of ['warrior', 'mage']) for (const n of [3, 15, 30, 45]) { const S = G.create(cls, T0); S.level = 40; const b = B.start(S, { type: 'stage', n }); let i = 0;
    while (b.phase !== 'won' && b.phase !== 'lost' && i++ < 2000) { B.step(b, 9); const used = new Set(); for (const u of [b.hero, ...b.foes]) for (let c = u.c; c < u.c + u.s; c++) for (let r = u.r; r < u.r + u.s; r++) { assert.ok(c >= 0 && r >= 0 && c < B.COLS && r < B.ROWS); if (b.phase === 'fight') { assert.ok(!used.has(c + ',' + r), 'bertumpuk'); used.add(c + ',' + r); } } } }
});
test('simpanan versi lama: slot kelima pindah ke pasif dan tidak ada kemajuan hilang', () => {
  const O = G.create('mage', T0); O.level = 40; O.best = 33; O.stage = 33; O.skills = { apibola: { star: 4, n: 2 }, pakues: { star: 2, n: 0 }, percik: { star: 1, n: 0 }, embun: { star: 1, n: 0 } }; O.slots = ['apibola', 'pakues', 'percik', null, 'embun']; O.slotLv = [9, 8, 7, 6, 5]; delete O.pas; delete O.pasLv; delete O.opt.speed;
  O.gear.senjata = { slot: 'senjata', r: 2, il: 5, q: 1, sub: [['aspd', .05], ['def', .02]] }; const S = G.load(JSON.stringify(O), T0);
  assert.equal(S.best, 33); assert.deepEqual(S.skills, O.skills); assert.deepEqual(S.slotLv, [9, 8, 7, 6]); assert.equal(S.pasLv[0], 5); assert.deepEqual(S.gear.senjata.sub, [['spd', .05], ['def', .08]]); assert.ok(Number.isFinite(G.power(S))); const again = G.load(JSON.stringify(S), T0); assert.deepEqual(again.pasLv, S.pasLv); assert.deepEqual(again.gear, S.gear);
});
test('semua tahap, ujian, dan lantai menara bisa dimulai dan pasti berakhir', () => {
  const S = G.create('mage', T0); S.level = 30; const modes = []; for (let n = 1; n <= 260; n += 7) modes.push({ type: 'stage', n }, { type: 'stage', n: Math.ceil(n / 15) * 15 }); for (const key in D.TRIALS) modes.push({ type: 'trial', key, lv: 3 }); for (let f = 1; f < 12; f++) modes.push({ type: 'tower', f });
  for (const m of modes) { const b = B.start(S, m); let i = 0; while (b.phase !== 'won' && b.phase !== 'lost' && i++ < 4000) B.step(b, 1); assert.ok(b.phase === 'won' || b.phase === 'lost', JSON.stringify(m)); }
});
test('kalah lalu lebih kuat: tantangan diulang otomatis', () => {
  const S = G.create('warrior', T0); S.best = 5; S.stage = 6; G.loseStage(S, 6); assert.equal(S.stage, 5); assert.equal(G.retry(S), false); S.level = 9; assert.ok(G.retry(S)); assert.equal(S.stage, 6);
});
test('simpanan rusak ditolak', () => { assert.throws(() => G.load('{}', T0)); assert.throws(() => G.load('rusak', T0)); });
test('setiap skill aktif punya gerakan yang berawal dan berakhir di posisi diam', () => {
  const R = require('../src/rig.js'), rest = R.zero(); for (const id in D.SKILLS) if (!D.SKILLS[id].pas) assert.ok(R.CLIPS[id], id);
  for (const id in R.CLIPS) { const c = R.CLIPS[id]; assert.deepEqual(R.pose(id, 0), rest, id); assert.deepEqual(R.pose(id, c.d), rest, id); for (let i = 1; i < c.keys.length; i++) assert.ok(c.keys[i][0] > c.keys[i - 1][0], id + ' urutan kunci'); for (let t = 0; t < c.d; t += .01) for (const v of Object.values(R.pose(id, t))) assert.ok(Number.isFinite(v), id); }
});
test('setiap skill aktif punya letak VFX', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/scene.js'), 'utf8'), body = src.slice(src.indexOf('const CARA ='), src.indexOf('AIM = new Set')), ids = [...body.matchAll(/\w+[01]: '([^']+)'/g)].flatMap(m => m[1].split(' '));
  assert.deepEqual(ids.sort(), Object.keys(D.SKILLS).filter(k => !D.SKILLS[k].pas).sort());
});
test('arena tegak: jalur skill dan dorongan mengikuti arah sasaran', () => {
  const { b, f } = duel({ hp: 1e9, move: 0 }), h = b.hero; h.hp = 1e9; h.c = 3; h.r = 6; f.c = 3; f.r = 5; f.next = 1e9; f.a.move = 0;
  const other = (id, c, r) => ({ ...f, a: { ...f.a }, st: {}, id, c, r }), jalur = other(90, 3, 2), samping = other(91, 5, 6); b.foes = [f, jalur, samping]; b.skills = [{ id: 'tombak', slot: 0, def: { ...D.SKILLS.tombak, area: 'baris', dmg: 1, knock: 1, hits: 0 }, mult: 1, cd: 0 }];
  b.ev.length = 0; B.step(b, 9); const e = b.ev.find(x => x.e === 'skill'); assert.deepEqual(e.to.sort(), [f.id, 90]); assert.deepEqual([f.c, f.r], [3, 4]); assert.deepEqual([jalur.c, jalur.r], [3, 1]); assert.equal(samping.c, 5); B.setRng(Math.random);
});
