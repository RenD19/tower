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
test('AFK: 20 summon per hari, klaim sekali atau sering', () => {
  for (const every of [24, 8, 5 / 60]) {
    const S = G.create('mage', T0); let sum = 0; const days = 4, steps = Math.round(days * 24 / every);
    for (let i = 1; i <= steps; i++) { const { got } = G.claim(S, T0 + i * every * H); sum += (got.ticket || 0) + (got.gem || 0) / 100; } // tanpa permata naik level
    const pulls = sum / days; assert.ok(pulls > 19.7 && pulls < 20 + 1e-9, `${every} jam: ${pulls}`);
  }
  const S = G.create('mage', T0); G.accrue(S, T0 + 90 * H); near(S.afk.loot.gem, 1500); near(S.afk.loot.ticket, 5); near(S.afk.sec, 8 * 3600);
  const L = G.create('mage', T0); delete L.afk.summon; const M = G.load(JSON.stringify(L), T0); G.accrue(M, T0 + 12 * H); near(M.afk.loot.gem, 750);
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
  const S = G.create('warrior', T0); const h = S.heroes[0]; assert.equal(G.setClass(S, h, 'duelist'), false); assert.equal(G.setClass(S, h, 'archmage'), false); S.level = 18; assert.ok(G.setClass(S, h, 'duelist')); assert.ok(G.setClass(S, h, 'sage'));
  for (const id of h.slots) if (id) assert.ok(G.pool(h).includes(id)); assert.ok(h.slots.some(Boolean)); assert.equal(S.heroes[1].cls, 'mage');
});
test('panggilan ke-10 pasti skill tingkat tertinggi', () => {
  const S = G.create('mage', T0); S.level = 42; G.setClass(S, S.heroes[0], 'sorcerer'); G.setClass(S, S.heroes[0], 'archmage'); S.res.ticket = 500; let gap = 0;
  for (let i = 0; i < 500; i++) { const [o] = G.pull(S, 1); gap = D.CLASSES[D.SKILLS[o.id].cls].tier === 3 ? 0 : gap + 1; assert.ok(gap < 10); }
});
test('tas tidak melebihi batas dan pasang terbaik selalu menaikkan kekuatan', () => {
  const S = G.create('warrior', T0); for (let i = 0; i < 200; i++) G.addGear(S, G.makeGear(S, 1 + i % 20, i % 6)); assert.ok(S.bag.length <= D.T.bag); const h = S.heroes[0], p = G.power(S, h); G.equipBest(S, h); assert.ok(G.power(S, h) > p); assert.equal(G.better(S, h), false); const t = G.teamPower(S); G.teamBest(S); assert.ok(G.teamPower(S) > t); for (const x of S.heroes) assert.equal(G.better(S, x), false);
});
// Lapangan kosong 8 x 10 untuk memeriksa aturan pertarungan, lepas dari bentuk peta.
const field = S => { const b = B.start(S, { type: 'stage', n: 1 }); B.engage(b, 0); for (let r = 0; r < 10; r++) for (let c = 0; c < 8; c++) b.map.g[r][c] = 1; b.zone = [0, 0, 7, 9]; b.shut = new Set(); b.team.forEach(u => { [u.c, u.r] = [[3, 7], [5, 8], [1, 9]][u.pos]; }); b.foes.forEach((f, i) => { [f.c, f.r] = [[3, 3], [5, 3], [1, 4], [6, 5]][i]; }); return b; };
const duel = (over = {}, foe = {}) => { const S = G.create('warrior', T0), b = field(S); B.setRng(() => .5); b.hero = b.team[0]; b.team.length = 1; for (const k in b.hero.a.aff) b.hero.a.aff[k] = 0; Object.assign(b.hero.a, { atk: 100, crit: 0, acc: 0, block: 0, dodge: 0 }, over); const f = b.foes[0]; Object.assign(f, { hp: 1e9, max: 1e9, weak: null, res: null }); f.a.resist = {}; Object.assign(f.a, { atk: 1, def: 100, block: 0, dodge: 0 }, foe); b.foes = [f]; f.c = b.hero.c + 1; f.r = b.hero.r; b.hero.skills = []; b.pet = null; return { S, b, f }; };
const oneHit = (b, f) => { f.next = 1e9; b.ev.length = 0; B.step(b, 9); return b.ev.find(e => e.e === 'hit' && e.id === f.id); };
test('setiap skill aktif keluar dan setiap skill pasif berjalan tanpa angka rusak', () => {
  for (const id in D.SKILLS) {
    const k = D.SKILLS[id], S = G.create('warrior', T0); h = S.heroes[0]; h.cls = k.cls; S.level = 80; S.best = 40; S.skills = { [id]: { star: 3, n: 0 } }; for (const x of S.heroes) x.slots = [null, null, null, null]; h.slots = [k.pas ? null : id, null, null, null]; h.pas = [k.pas ? id : null, null, null, null]; assert.ok(Number.isFinite(G.power(S, h)), id);
    const b = B.start(S, { type: 'stage', n: 45 }); let used = k.pas; for (const u of b.team) u.hp *= .5; B.simulate(b, e => { used = used || (e.e === 'skill' && e.sk === id); if ('hp' in e) assert.ok(Number.isFinite(e.hp), id); if ('v' in e) assert.ok(Number.isFinite(e.v), id); }); assert.ok(used, id);
  }
});
test('dmg: ATK dibanding DEF, elemen, block, dan kritikal', () => {
  let { b, f } = duel(); near(oneHit(b, f).v, 50);                                  // 100 x 100 / (100 + 100)
  ({ b, f } = duel()); f.weak = 'fisik'; f.a.resist = { fisik: -.25 }; near(oneHit(b, f).v, 50 / .75);
  ({ b, f } = duel({}, { block: 1 })); const e = oneHit(b, f); assert.ok(e.block); near(e.v, 25);
  ({ b, f } = duel({ acc: 1 }, { block: 1 })); assert.ok(!oneHit(b, f).block);      // akurasi menembus block
  ({ b, f } = duel({ crit: 1, critd: 2 }, { block: 1 })); const c = oneHit(b, f); assert.ok(c.crit && !c.block); near(c.v, 100); B.setRng(Math.random);
});
test('giliran: SPD empat kali lipat memberi giliran dua kali lebih sering', () => {
  const { b, f } = duel({ spd: 400 }, { spd: 100 }); b.max = 1e9; b.hero.a.hp = b.hero.hp = 1e9; b.ev.length = 0; for (let i = 0; i < 300; i++) B.step(b, 9);
  const n = id => b.ev.filter(e => e.e === 'turn' && e.id === id).length; near(n(0) / n(f.id), 2, .03); B.setRng(Math.random);
});
test('jeda skill dihitung dalam giliran tokoh', () => {
  const { S, b } = duel({ hp: 1e9 }); b.max = 1e9; b.hero.hp = 1e9; b.hero.skills = [{ id: 'tebas', slot: 0, def: D.SKILLS.tebas, mult: 1, cd: 0 }]; const seen = []; let turn = 0; b.ev.length = 0;
  for (let i = 0; i < 60; i++) { B.step(b, 9); for (const e of b.ev) { if (e.e === 'turn' && e.id === 0) turn++; if (e.e === 'skill') seen.push(turn); } b.ev.length = 0; } assert.ok(seen.length > 5); for (let i = 1; i < seen.length; i++) assert.equal(seen[i] - seen[i - 1], 3); B.setRng(Math.random);
});
test('petarung tidak pernah bertumpuk atau keluar petak', () => {
  for (const cls of ['warrior', 'mage']) for (const n of [3, 15, 30, 45]) { const S = G.create(cls, T0); S.level = 40; const b = B.start(S, { type: 'stage', n }); let i = 0; b.auto = true;
    while (b.phase !== 'won' && b.phase !== 'lost' && i++ < 2000) { B.step(b, 9); const used = new Set(); for (const u of [...b.team.filter(h => h.hp > 0), ...b.foes]) for (let c = u.c; c < u.c + u.s; c++) for (let r = u.r; r < u.r + u.s; r++) { assert.equal(b.map.g[r][c], 1); if (b.phase === 'fight') { assert.ok(!used.has(c + ',' + r), 'bertumpuk'); used.add(c + ',' + r); } } } }
});
// Simpanan satu tokoh (v 1) seperti yang ditulis versi 1.7 ke bawah.
const single = () => { const S = G.create('mage', T0), h = S.heroes[1]; S.v = 1; Object.assign(S, { cls: 'mage', slots: ['apibola', null, null, null], pas: [null, null, null, null], gear: h.gear }); delete S.heroes; delete S.focus; delete S.hunt; return S; };
test('simpanan versi pertama: slot kelima pindah ke pasif dan tidak ada kemajuan hilang', () => {
  const O = single(); O.level = 40; O.best = 33; O.stage = 33; O.skills = { apibola: { star: 4, n: 2 }, pakues: { star: 2, n: 0 }, percik: { star: 1, n: 0 }, embun: { star: 1, n: 0 } }; O.slots = ['apibola', 'pakues', 'percik', null, 'embun']; O.slotLv = [9, 8, 7, 6, 5]; delete O.pas; delete O.pasLv; delete O.opt.speed;
  O.gear.senjata = { slot: 'senjata', r: 2, il: 5, q: 1, sub: [['aspd', .05], ['def', .02]] }; const S = G.load(JSON.stringify(O), T0);
  assert.equal(S.best, 33); for (const id in O.skills) assert.deepEqual(S.skills[id], O.skills[id]); assert.deepEqual(S.slotLv, [9, 8, 7, 6]); assert.equal(S.pasLv[0], 5); assert.deepEqual(S.heroes[0].gear.senjata.sub, [['spd', .05], ['def', .08]]); assert.ok(Number.isFinite(G.teamPower(S))); const again = G.load(JSON.stringify(S), T0); assert.deepEqual(again.pasLv, S.pasLv); assert.deepEqual(again.heroes, S.heroes);
});
test('simpanan satu tokoh menjadi tim: tokoh lama utuh, dua teman setingkat dengan bekal Rare', () => {
  const O = single(); O.cls = 'archmage'; O.level = 50; O.best = 61; O.stage = 62; O.slots = ['apibola', null, null, null]; O.bag = [{ id: 900, slot: 'helm', il: 50, r: 3, sub: [['leech', .01]] }]; const t = O.res.ticket, S = G.load(JSON.stringify(O), T0), [a, b, c] = S.heroes;
  assert.equal(S.v, 2); assert.equal(a.cls, 'archmage'); assert.deepEqual(a.gear, O.gear); assert.deepEqual(a.slots, O.slots); assert.equal(S.level, 50); assert.equal(S.best, 61); assert.equal(S.res.ticket, t + 30); assert.deepEqual(S.bag[0].sub, [['leech', .04]]); assert.equal(S.cls, undefined);
  for (const h of [b, c]) { assert.equal(D.CLASSES[h.cls].tier, 3); assert.notEqual(h.cls, a.cls); assert.equal(Object.values(h.gear).filter(g => g.r === 2 && g.il === 61).length, 6); assert.ok(h.slots.some(Boolean)); } assert.notEqual(b.cls, c.cls); assert.deepEqual(S.heroes.map(h => h.pos).sort(), [0, 1, 2]);
  const ids = [...S.bag, ...S.heroes.flatMap(h => Object.values(h.gear))].map(g => g.id); assert.equal(new Set(ids).size, ids.length); assert.equal(G.load(JSON.stringify(S), T0).res.ticket, t + 30);
});
test('satu barang hanya dipakai satu tokoh, dan barang terkunci tidak dilebur', () => {
  const S = G.create('warrior', T0); S.bag = []; for (let i = 0; i < 40; i++) S.bag.push(G.makeGear(S, 5 + i % 9, i % 5)); const all = () => [...S.bag, ...S.heroes.flatMap(h => Object.values(h.gear))].map(g => g.id).sort((a, b) => a - b), before = all();
  const [a, b] = S.heroes, g = S.bag.find(x => x.slot === 'senjata'); assert.ok(G.equip(S, a, g.id)); assert.equal(G.equip(S, b, g.id), false); assert.equal(G.wearer(S, g.id), a); G.swapGear(a, b, 'senjata'); assert.equal(G.wearer(S, g.id), b); G.swapGear(a, b, 'helm'); G.teamBest(S); assert.ok(G.unequip(S, a, 'senjata')); assert.deepEqual(all(), before);
  for (const x of S.bag) x.lock = 1; const n = S.bag.length; assert.equal(G.meltAll(S), 0); assert.equal(G.melt(S, S.bag[0].id), 0); assert.equal(S.bag.length, n);
});
test('skill dipakai bersama: dua tokoh boleh memasang skill yang sama dengan jeda masing-masing', () => {
  const S = G.create(['mage', 'mage', 'mage'], T0); for (const h of S.heroes) assert.equal(h.slots[0], 'apibola'); const b = B.start(S, { type: 'stage', n: 1 }); b.team[0].skills[0].cd = 2; assert.equal(b.team[1].skills[0].cd, 0); assert.equal(G.equipSkill(S, S.heroes[0], 0, 'tebas'), false);
});
// Tim bertahan melawan satu musuh kuat, untuk memeriksa efek ke sekutu.
const squad = (skill, pas) => { const S = G.create(['warrior', 'mage', 'mage'], T0); S.level = 60; const b = field(S); B.setRng(() => .5); for (const u of b.team) { u.skills = []; u.next = 1e6; u.a.dodge = u.a.block = u.a.crit = 0; } const h = b.team[0]; if (skill) h.skills = [{ id: skill, slot: 0, def: D.SKILLS[skill], mult: 1, cd: 0 }]; if (pas) Object.assign(h.a.trig, D.SKILLS[pas].trig); b.foes.length = 1; const f = b.foes[0]; f.hp = f.max = 1e12; f.next = 1e6; f.a.atk = 50; b.pet = null; return { b, h, f, ally: b.team[1], go: u => { u.next = b.now; b.ev.length = 0; B.step(b, 9); return b.ev; } }; };
test('efek tim: sembuh, perisai, buff sekutu, Taunt, dan Vigil', () => {
  let { b, h, f, ally, go } = squad('cahaya'); for (const u of b.team) u.hp = u.a.hp * .5; go(h); for (const u of b.team) assert.ok(u.hp > u.a.hp * .5);
  ({ b, h, ally, go } = squad('embun')); ally.hp = 1; go(h); near(ally.hp, 1 + Math.min(ally.a.hp - 1, h.a.hp * .22), 1e-3); assert.equal(b.team[2].hp, b.team[2].a.hp);
  ({ b, h, ally, go } = squad('berkat')); ally.hp *= .3; go(h); assert.ok(h.shield > 0 && ally.shield > 0 && !b.team[2].shield);
  ({ b, h, ally, go } = squad('titah')); go(h); assert.equal(ally.st.atk.v, .2); assert.equal(h.st.atk.v, .35);
  ({ b, h, f, ally, go } = squad('dinding')); h.hp *= .5; f.c = h.c; f.r = h.r - 1; go(h); assert.equal(f.st.tantang.by, 0); ally.c = f.c + 1; ally.r = f.r; assert.equal(go(f).find(e => e.e === 'attack').to, 0);
  ({ b, h, f, ally, go } = squad('benteng')); go(h); assert.equal(ally.st.vigil.by, 0); h.shield = 0; f.c = ally.c; f.r = ally.r - 1; const e = go(f), x = e.find(o => o.e === 'hit' && o.kind === 'vigil'), y = e.find(o => o.e === 'hit' && o.kind === 'foe'); assert.equal(x.id, 0); assert.equal(y.id, 1); near(x.v, y.v, 1e-6); B.setRng(Math.random);
});
test('aura tidak bertumpuk, dan Root of Life membangkitkan sekutu pertama satu kali', () => {
  const hit = n => { const { b, f, ally, go } = squad(null); for (let i = 0; i < n; i++) b.team[i * 2].a.trig.oath = .08; f.c = ally.c; f.r = ally.r - 1; return go(f).find(o => o.e === 'hit').v; }; near(hit(1) / hit(0), .92, 1e-6); near(hit(2), hit(1), 1e-6);
  const { b, f, ally, go } = squad(null, 'akar'); f.c = ally.c; f.r = ally.r - 1; ally.hp = 1; let e = go(f); assert.ok(e.some(o => o.e === 'revive' && o.id === 1)); near(ally.hp, ally.a.hp * .3); ally.hp = 1; e = go(f); assert.ok(e.some(o => o.e === 'down' && o.id === 1)); assert.ok(ally.dead); assert.equal(b.phase, 'fight'); B.setRng(Math.random);
});
test('Resilience: bos menahan Stun sampai baliknya habis, musuh biasa makin sulit dikunci', () => {
  let { b, h, f, go } = squad('hantam'); f.boss = 1; f.resil = 100; f.c = h.c; f.r = h.r - 1; B.setRng(() => .1); go(h); assert.equal(f.resil, 50); assert.ok(!B.has(f, 'pingsan')); h.skills[0].cd = 0; const e = go(h); assert.ok(e.some(o => o.e === 'resil' && o.v === 0)); assert.ok(B.has(f, 'goyah')); h.skills[0].cd = 0; f.c = h.c; f.r = h.r - 1; go(h); assert.ok(B.has(f, 'pingsan'));
  ({ b, h, f, go } = squad('hantam')); f.hard = 9; f.c = h.c; f.r = h.r - 1; B.setRng(() => .1); go(h); assert.ok(!B.has(f, 'pingsan')); B.setRng(Math.random);
});
test('semua tahap, ujian, dan lantai menara bisa dimulai dan pasti berakhir', () => {
  const S = G.create('mage', T0); S.level = 30; const modes = []; for (let n = 1; n <= 260; n += 7) modes.push({ type: 'stage', n }, { type: 'stage', n: Math.ceil(n / 15) * 15 }); for (const key in D.TRIALS) modes.push({ type: 'trial', key, lv: 3 }); for (let f = 1; f < 12; f++) modes.push({ type: 'tower', f });
  for (const m of modes) { const b = B.start(S, m); let i = 0; b.auto = true; while (b.phase !== 'won' && b.phase !== 'lost' && i++ < 9000) B.step(b, 1); assert.ok(b.phase === 'won' || b.phase === 'lost', JSON.stringify(m)); }
});
const P = require('../src/map.js');
test('peta: semua peti, monster, dan gerbang tahap 1 sampai 240 bisa dicapai, dan peta tahap yang sama selalu sama', () => {
  for (let n = 1; n <= 240; n++) { const w = B.wavesOf({ type: 'stage', n }).waves, make = () => P.make(n, w.map(x => x.length), n % 15 === 0), m = make(); assert.equal(m.foes.length, w.flat().length);
    for (const x of [...m.objs, ...m.foes]) assert.ok(P.path(m, m.start, [x.c, x.r]), 'tahap ' + n); if (n % 24 === 1) assert.deepEqual(make().g, m.g); }
});
const walkTo = (b, end) => { let i = 0; while (!end() && i++ < 3000) B.step(b, 1); return b; }, strong = n => { const S = G.create('warrior', T0); S.level = 60; S.best = n - 1; return S; };
test('jelajah: berbaris, dan pertarungan mulai saat tim masuk ke ruangan yang dijaga', () => {
  const S = strong(7), b = B.start(S, { type: 'stage', n: 7 }), chest = b.map.objs.find(o => o.k === 'kayu'); assert.equal(b.phase, 'walk'); assert.ok(B.visit(b, [chest.c, chest.r])); let was = null;
  walkTo(b, () => { if (b.phase === 'fight') return true; if (b.muster >= 0) return false; const l = [...b.team].sort((x, y) => x.pos - y.pos).map(h => [h.c, h.r]); if (was && l[0] + '' !== was[0] + '' && l[1] + '' !== l[2] + '') assert.deepEqual(l[1], was[0]); was = l; return false; });
  assert.equal(b.wave, 0); const q = b.map.rooms.find(r => r.kind === 'guard'); assert.ok(b.team.every(h => h.c >= q.ox && h.c < q.ox + P.IW && h.r >= q.oy && h.r < q.oy + P.IH)); assert.equal(new Set(b.team.map(h => h.c + ',' + h.r)).size, 3); // ketiganya sudah di dalam ruangan
  assert.equal(b.foes.length, b.groups[0].length); assert.equal(b.ev.filter(e => e.e === 'open').length, 0);
  walkTo(b, () => b.phase !== 'fight'); assert.equal(b.phase, 'walk'); assert.ok(b.beat.has(0)); assert.ok(b.team.every(h => h.hp > 0)); B.visit(b, [chest.c, chest.r]); walkTo(b, () => b.ev.some(e => e.e === 'open' && e.k === 'kayu')); assert.equal(b.phase, 'walk');
});
test('gerbang baru bisa dilewati setelah penjaganya kalah, dan ruang harta boleh dilewatkan', () => {
  const b = B.start(strong(7), { type: 'stage', n: 7 }), gate = b.map.objs.find(o => o.k === 'gerbang'); for (let i = 0; i < 9 && b.phase !== 'won'; i++) { B.visit(b, [gate.c, gate.r]); walkTo(b, () => b.phase === 'won' || b.phase === 'walk' && b.muster < 0 && !b.path && !b.team.some(h => h.way.length)); } assert.equal(b.phase, 'won'); assert.ok(b.beat.has(2)); assert.ok(!b.got.size);
});
test('simpanan di tengah tahap: tempat, HP, dan kelompok yang sudah kalah kembali sama', () => {
  const S = strong(8), b = B.start(S, { type: 'stage', n: 8 }); b.auto = true; walkTo(b, () => b.beat.size && b.phase === 'walk'); S.run = B.place(b); const T = G.load(JSON.stringify(S), T0), c = B.resume(T, T.run); assert.deepEqual(c.team.map(h => [h.c, h.r]), b.team.map(h => [h.c, h.r])); assert.deepEqual([...c.beat], [...b.beat]); assert.equal(B.waiting(c).length, B.waiting(b).length); c.auto = true; walkTo(c, () => c.phase === 'won' || c.phase === 'lost'); assert.equal(c.phase, 'won');
});
test('peti dan bintang: hanya sekali per tahap, dan Quick Explore 20 kali sehari', () => {
  const S = G.create('warrior', T0), ore = S.res.ore; assert.ok(G.openChest(S, 1, 'kayu').ore > 0); assert.equal(G.openChest(S, 1, 'kayu'), null); assert.ok(S.res.ore > ore); assert.equal(G.stars(S, 1), 0); assert.equal(G.quick(S, 1, []), null); assert.equal(G.openChest(S, 1, 'emas').items.length, 1); assert.equal(G.stars(S, 1), 1);
  assert.ok(G.winStage(S, 1, false).first); assert.equal(G.stars(S, 1), 2); assert.ok(!G.winStage(S, 1, true).first); assert.equal(G.stars(S, 1), 3); assert.equal(S.best, 1); const w = B.wavesOf({ type: 'stage', n: 1 }).waves, kills = S.n.kills; let n = 0; while (G.quick(S, 1, w)) n++; assert.equal(n, 20); assert.equal(S.n.kills, kills + 20 * w.flat().length); G.newDay(S, T0 + 26 * H); assert.ok(G.quick(S, 1, w));
  const old = G.create('warrior', T0); old.best = 12; delete old.camp; delete old.quick; delete old.run; old.push = true; old.lossPower = 4; const L = G.load(JSON.stringify(old), T0); assert.equal(G.stars(L, 12), 1); assert.equal(G.stars(L, 13), 0); assert.equal(L.quick, 0);
});
test('kelonggaran versi percobaan terpisah: game asli tidak memuatnya, dan simpanan lama ikut mendapatkannya', () => {
  const fs = require('node:fs'), at = f => require('node:path').join(__dirname, '..', f); for (const f of ['index.html', 'sw.js', 'build.js']) assert.ok(!fs.readFileSync(at(f), 'utf8').includes('percobaan'), f); assert.deepEqual(G.boost, { open: 0, kill: 0 });
  const S = G.create('warrior', T0); S.best = 3; for (let n = 1; n < 4; n++) S.camp[n] = 1; assert.equal(G.topStage(S), 4); const T = new Function('Game', fs.readFileSync(at('src/percobaan.js'), 'utf8') + ';return Percobaan')(G);
  assert.equal(G.topStage(S), 120); T.fill(S); assert.ok(S.res.gold >= 1e9 && S.res.gem >= 1e6); assert.equal(T.level(S, 10), 10); assert.equal(S.level, 11); let up = 0; for (const w of B.wavesOf({ type: 'stage', n: 1 }).waves.flat()) up += G.onKill(S, 1, w.boss, w.part); assert.ok(up >= 1); assert.equal(G.quick(S, 50, []), null); G.winStage(S, 90, true); assert.equal(S.best, 90); assert.ok(G.winStage(S, 50, true).first); assert.equal(S.best, 90); Object.assign(G.boost, { open: 0, kill: 0 });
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
  const other = (id, c, r) => ({ ...f, a: { ...f.a }, st: {}, id, c, r }), jalur = other(90, 3, 2), samping = other(91, 5, 6); b.foes = [f, jalur, samping]; b.hero.skills = [{ id: 'tombak', slot: 0, def: { ...D.SKILLS.tombak, area: 'baris', dmg: 1, knock: 1, hits: 0 }, mult: 1, cd: 0 }];
  b.ev.length = 0; B.step(b, 9); const e = b.ev.find(x => x.e === 'skill'); assert.deepEqual(e.to.sort(), [f.id, 90]); assert.deepEqual([f.c, f.r], [3, 4]); assert.deepEqual([jalur.c, jalur.r], [3, 1]); assert.equal(samping.c, 5); B.setRng(Math.random);
});
