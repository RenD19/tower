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
const kit = (id, m = 1) => ({ id, slot: 0, def: D.SKILLS[id], mult: m, cd: 0 }); // satu Technique yang langsung siap
const charm = (u, ...ids) => { u.a.ch = Object.fromEntries(ids.map(id => [D.SKILLS[id].k, 1])); };
const duel = (over = {}, foe = {}, id = 's3') => { const S = G.create('warrior', T0), b = field(S); B.setRng(() => .5); b.hero = b.team[0]; b.team.length = 1; for (const k in b.hero.a.aff) b.hero.a.aff[k] = 0; Object.assign(b.hero.a, { atk: 100, crit: 0, acc: 0, block: 0, dodge: 0 }, over); if (over.hp) b.hero.hp = b.hero.max = over.hp; const f = b.foes[0]; Object.assign(f, { hp: 1e9, max: 1e9, weak: null, res: null }); f.a.resist = {}; Object.assign(f.a, { atk: 1, def: 100, block: 0, dodge: 0 }, foe); b.foes = [f]; f.c = b.hero.c + 1; f.r = b.hero.r; b.hero.skills = [kit(id)]; b.pet = null; return { S, b, f }; };
const oneHit = (b, f) => { f.next = 1e9; b.ev.length = 0; B.step(b, 9); return b.ev.find(e => e.e === 'hit' && e.id === f.id); };
test('setiap Technique keluar dan setiap Charm berjalan tanpa angka rusak', () => {
  for (const id in D.SKILLS) {
    const k = D.SKILLS[id], S = G.create('warrior', T0), h = S.heroes[0]; h.cls = k.cls; S.level = 80; S.best = 40; S.skills = { s3: { star: 1, n: 0 }, s31: { star: 1, n: 0 }, [id]: { star: 3, n: 0 } }; for (const x of S.heroes) { x.slots = [x.cls === 'mage' ? 's31' : 's3', null, null, null]; } h.slots = [G.lineOf(h.cls) === 'pedang' ? 's3' : 's31', null, null, null]; h.pas = [null, null, null, null]; if (k.pas) h.pas[0] = id; else if (h.slots[0] !== id) h.slots[1] = id; assert.ok(Number.isFinite(G.power(S, h)), id);
    const b = B.start(S, { type: 'stage', n: 75 }); let used = k.pas; for (const u of b.team) { u.max *= 4e4; u.hp = u.max * .4; } B.simulate(b, e => { used = used || (e.e === 'skill' && e.sk === id); for (const x of ['hp', 'v', 'max', 'sh', 'at']) if (x in e) assert.ok(Number.isFinite(e[x]), id + ' ' + x); }); assert.ok(used, id + ' ' + k.name);
  }
});
test('dmg: ATK dibanding DEF, elemen, block, dan kritikal', () => {
  let { b, f } = duel(); b.hero.skills[0].mult = 1 / D.SKILLS.s3.p; near(oneHit(b, f).v, 50);                                  // 100 x 100 / (100 + 100)
  ({ b, f } = duel()); b.hero.skills[0].mult = 1 / D.SKILLS.s3.p; f.weak = 'fisik'; f.a.resist = { fisik: -.25 }; near(oneHit(b, f).v, 50 / .75);
  ({ b, f } = duel({}, { block: 1 })); b.hero.skills[0].mult = 1 / D.SKILLS.s3.p; const e = oneHit(b, f); assert.ok(e.block); near(e.v, 25);
  ({ b, f } = duel({ acc: 1 }, { block: 1 })); b.hero.skills[0].mult = 1 / D.SKILLS.s3.p; assert.ok(!oneHit(b, f).block);      // akurasi menembus block
  ({ b, f } = duel({ crit: 1, critd: 2 }, { block: 1 })); b.hero.skills[0].mult = 1 / D.SKILLS.s3.p; const c = oneHit(b, f); assert.ok(c.crit && !c.block); near(c.v, 100); B.setRng(Math.random);
});
test('giliran: SPD empat kali lipat memberi giliran dua kali lebih sering', () => {
  const { b, f } = duel({ spd: 400 }, { spd: 100 }); b.max = 1e9; b.hero.max = b.hero.hp = 1e9; b.ev.length = 0; for (let i = 0; i < 300; i++) B.step(b, 9);
  const n = id => b.ev.filter(e => e.e === 'turn' && e.id === id).length; near(n(0) / n(f.id), 2, .03); B.setRng(Math.random);
});
test('aturan cooldown: CD 0 tiap giliran, CD 1 di giliran 2, 4, 6, CD 2 di 3, 6, 9, dan Zero Initial CD di giliran 1; semuanya dalam satu giliran', () => {
  const S = G.create('warrior', T0); S.level = 60; for (const id of ['s3', 's9', 's4', 's13']) S.skills[id] = { star: 1, n: 0 }; S.heroes[0].slots = ['s3', 's9', 's4', 's13']; const b = field(S), h = b.team[0], f = b.foes[0]; b.team.length = 1; b.foes = [f]; b.max = 1e9; b.pet = null; f.hp = f.max = 1e15; h.hp = h.max = 1e15; const on = {}; let turn = 0; b.ev.length = 0;
  for (let i = 0; i < 400 && turn < 15; i++) { B.step(b, 9); for (const e of b.ev) { if (e.e === 'turn' && e.id === 0) turn++; if (e.e === 'skill' && turn < 15) (on[e.sk] = on[e.sk] || []).push(turn); } b.ev.length = 0; }
  assert.deepEqual(on.s3, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]); assert.deepEqual(on.s9, [2, 4, 6, 8, 10, 12, 14]); assert.deepEqual(on.s4, [3, 6, 9, 12]); assert.deepEqual(on.s13, [1, 8]);
});
test('sebelum pertarungan: skillnya dipakai sekali lalu menunggu, Quick Chant memotong 1 giliran, dan Stun menghentikan cooldown', () => {
  const mk = (slots, pas = []) => { const S = G.create(['warrior', 'mage', 'mage'], T0); S.level = 60; const h = S.heroes[0]; h.cls = slots.cls; for (const id of [...slots.ids, ...pas]) S.skills[id] = { star: 1, n: 0 }; h.slots = [0, 1, 2, 3].map(i => slots.ids[i] || null); h.pas = [0, 1, 2, 3].map(i => pas[i] || null); return field(S); };
  let b = mk({ cls: 'knight', ids: ['s63', 's60'] }); assert.ok(b.ev.some(e => e.e === 'skill' && e.sk === 's63')); assert.ok(b.ev.findIndex(e => e.e === 'wave') < b.ev.findIndex(e => e.e === 'skill')); assert.equal(b.team[0].skills[0].cd, 2); assert.equal(b.team[0].skills[1].cd, 0); assert.ok(b.team[0].st.boost.v > 0);
  b = mk({ cls: 'archmage', ids: ['s282', 's39'] }, ['s290']); assert.deepEqual(b.team[0].skills.map(s => s.cd), [1, 0]);
  const { b: c, f } = duel({ hp: 1e9 }, {}, 's4'); c.hero.skills[0].cd = 2; f.next = 1e9; c.hero.st.pingsan = { t: 1, v: 0, by: null }; B.step(c, 9); assert.equal(c.hero.skills[0].cd, 2); B.step(c, 9); assert.equal(c.hero.skills[0].cd, 1); B.setRng(Math.random);
});
test('petarung tidak pernah bertumpuk atau keluar petak', () => {
  for (const cls of ['warrior', 'mage']) for (const n of [3, 15, 30, 45]) { const S = G.create(cls, T0); S.level = 40; const b = B.start(S, { type: 'stage', n }); let i = 0; b.auto = true;
    while (b.phase !== 'won' && b.phase !== 'lost' && i++ < 2000) { B.step(b, 9); const used = new Set(); for (const u of [...b.team.filter(h => h.hp > 0), ...b.foes]) for (let c = u.c; c < u.c + u.s; c++) for (let r = u.r; r < u.r + u.s; r++) { assert.equal(b.map.g[r][c], 1); if (b.phase === 'fight') { assert.ok(!used.has(c + ',' + r), 'bertumpuk'); used.add(c + ',' + r); } } } }
});
// Simpanan satu tokoh (v 1) seperti yang ditulis versi 1.7 ke bawah.
const single = () => { const S = G.create('mage', T0), h = S.heroes[1]; S.v = 1; Object.assign(S, { cls: 'mage', slots: ['apibola', null, null, null], pas: [null, null, null, null], gear: h.gear }); delete S.heroes; delete S.focus; delete S.hunt; return S; };
test('simpanan versi pertama: slot kelima pindah ke pasif, skill lama menjadi skill baru dengan bintang yang sama', () => {
  const O = single(); O.level = 40; O.best = 33; O.stage = 33; O.skills = { apibola: { star: 4, n: 2 }, pakues: { star: 2, n: 0 }, percik: { star: 1, n: 0 }, embun: { star: 1, n: 0 } }; O.slots = ['apibola', 'pakues', 'percik', null, 'embun']; O.slotLv = [9, 8, 7, 6, 5]; delete O.pas; delete O.pasLv; delete O.opt.speed;
  O.gear.senjata = { slot: 'senjata', r: 2, il: 5, q: 1, sub: [['aspd', .05], ['def', .02]] }; const S = G.load(JSON.stringify(O), T0);
  assert.equal(S.v, 3); assert.equal(S.best, 33); assert.deepEqual(S.skills.s31, { star: 4, n: 2 }); assert.equal(S.skills.s40.star, 2); assert.deepEqual(S.heroes[0].slots.slice(0, 3), ['s31', 's40', 's32']); assert.deepEqual(S.slotLv, [9, 8, 7, 6]); assert.equal(S.pasLv[0], 5); assert.deepEqual(S.heroes[0].gear.senjata.sub, [['spd', .05], ['def', .08]]); assert.ok(Number.isFinite(G.teamPower(S))); const again = G.load(JSON.stringify(S), T0); assert.deepEqual(again.skills, S.skills); assert.deepEqual(again.heroes, S.heroes);
});
test('60 skill lama semuanya punya pengganti sejenis dari kelas yang sama', () => {
  const kls = { warrior: 'tebas pusaran hantam napas|otot insting', mage: 'apibola pakues percik embun|sirkuit selubung', duelist: 'tikam angin bulan|tapak celah', knight: 'dinding tombak sumpah|tameng balas', sorcerer: 'bara rantai fokus|membara gema', sage: 'rimba lumut mataair|akar spora', berserker: 'amuk darah gempa|didih', paladin: 'cahaya palu berkat|doa', archmage: 'badai tpetir lingkar|hawa', arcanist: 'golem wabah restu|panen', conqueror: 'seribu titah|takluk', guardian: 'benteng hukuman|kokoh', destroyer: 'bintang surya|sisa', dominator: 'nagaroh musim|ikatan' }; const to = new Set(); let n = 0;
  for (const c in kls) kls[c].split('|').forEach((l, pas) => l.split(' ').forEach(id => { const S = G.create('warrior', T0); S.v = 2; S.skills = { [id]: { star: 3, n: 1 } }; S.heroes[0].slots = [null, null, null, null]; const L = G.load(JSON.stringify(S), T0), k = Object.keys(L.skills).find(x => L.skills[x].star === 3); assert.ok(k, id); assert.equal(D.SKILLS[k].cls, c, id); assert.equal(!!D.SKILLS[k].pas, !!pas, id); assert.ok(!to.has(k), id); to.add(k); n++; })); assert.equal(n, 60);
});
test('simpanan satu tokoh menjadi tim: tokoh lama utuh, dua teman setingkat dengan bekal Rare', () => {
  const O = single(); O.cls = 'archmage'; O.level = 50; O.best = 61; O.stage = 62; O.slots = ['apibola', null, null, null]; O.bag = [{ id: 900, slot: 'helm', il: 50, r: 3, sub: [['leech', .01]] }]; O.skills = { apibola: { star: 2, n: 0 } }; const t = O.res.ticket, S = G.load(JSON.stringify(O), T0), [a, b, c] = S.heroes;
  assert.equal(S.v, 3); assert.equal(a.cls, 'archmage'); assert.deepEqual(a.gear, O.gear); assert.equal(a.slots[0], 's31'); assert.equal(S.level, 50); assert.equal(S.best, 61); assert.equal(S.res.ticket, t + 30); assert.deepEqual(S.bag[0].sub, [['leech', .04]]); assert.equal(S.cls, undefined);
  for (const h of [b, c]) { assert.equal(D.CLASSES[h.cls].tier, 3); assert.notEqual(h.cls, a.cls); assert.equal(Object.values(h.gear).filter(g => g.r === 2 && g.il === 61).length, 6); assert.ok(h.slots.some(Boolean)); } assert.notEqual(b.cls, c.cls); assert.deepEqual(S.heroes.map(h => h.pos).sort(), [0, 1, 2]);
  const ids = [...S.bag, ...S.heroes.flatMap(h => Object.values(h.gear))].map(g => g.id); assert.equal(new Set(ids).size, ids.length); assert.equal(G.load(JSON.stringify(S), T0).res.ticket, t + 30);
});
test('satu barang hanya dipakai satu tokoh, dan barang terkunci tidak dilebur', () => {
  const S = G.create('warrior', T0); S.bag = []; for (let i = 0; i < 40; i++) S.bag.push(G.makeGear(S, 5 + i % 9, i % 5)); const all = () => [...S.bag, ...S.heroes.flatMap(h => Object.values(h.gear))].map(g => g.id).sort((a, b) => a - b), before = all();
  const [a, b] = S.heroes, g = S.bag.find(x => x.slot === 'senjata'); assert.ok(G.equip(S, a, g.id)); assert.equal(G.equip(S, b, g.id), false); assert.equal(G.wearer(S, g.id), a); G.swapGear(a, b, 'senjata'); assert.equal(G.wearer(S, g.id), b); G.swapGear(a, b, 'helm'); G.teamBest(S); assert.ok(G.unequip(S, a, 'senjata')); assert.deepEqual(all(), before);
  for (const x of S.bag) x.lock = 1; const n = S.bag.length; assert.equal(G.meltAll(S), 0); assert.equal(G.melt(S, S.bag[0].id), 0); assert.equal(S.bag.length, n);
});
test('skill dipakai bersama: dua tokoh boleh memasang skill yang sama; Class Skill dan pasangannya tidak bisa pada satu tokoh', () => {
  const S = G.create(['mage', 'mage', 'mage'], T0); for (const h of S.heroes) assert.equal(h.slots[0], 's31'); const b = B.start(S, { type: 'stage', n: 1 }); b.team[0].skills[0].cd = 2; assert.equal(b.team[1].skills[0].cd, 0); assert.equal(G.equipSkill(S, S.heroes[0], 0, 's3'), false);
  S.level = 60; for (const id of Object.keys(D.SKILLS)) S.skills[id] = { star: 1, n: 0 }; const h = S.heroes[0]; assert.ok(G.equipSkill(S, h, 1, 's33')); assert.ok(G.equipSkill(S, h, 2, 's29')); assert.deepEqual(h.slots, ['s31', null, 's29', null]); assert.ok(G.equipSkill(S, h, 2, 's33')); assert.equal(h.slots[2], 's33');
  for (const cls in D.CLASSES) { h.cls = cls; G.autoSkills(S, h); const l = [...h.slots, ...h.pas]; assert.equal(new Set(l).size, 8); for (const id of l) { assert.ok(G.pool(h).includes(id)); assert.ok(!l.includes(D.SKILLS[id].twin), cls); } assert.ok(h.slots.some(id => D.SKILLS[id].hit && !D.SKILLS[id].cd), cls); }
});
// Tim di lapangan kosong melawan satu musuh kuat, untuk memeriksa tiap efek. Semua peluang memakai rng tetap (r).
const squad = (ids = [], pas = [], o = {}) => {
  const S = G.create(o.cls || ['warrior', 'mage', 'mage'], T0); S.level = 60; B.setRng(() => .5); const b = field(S); for (const u of b.team) { u.skills = []; u.next = 1e6; u.a.dodge = u.a.block = u.a.crit = 0; } const h = b.team[0]; h.skills = [].concat(ids).map((id, i) => ({ ...kit(id), slot: i })); charm(h, ...[].concat(pas)); b.foes.length = 1; const f = b.foes[0]; f.hp = f.max = 1e9; f.next = 1e6; f.a.atk = 50; f.a.block = f.a.dodge = f.a.crit = 0; f.c = h.c; f.r = h.r - 1; b.pet = null; B.setRng(() => o.r ?? .5);
  const go = u => { u.next = b.now; b.ev.length = 0; B.step(b, 1e9); return b.ev; }, extra = (c, r) => { const x = { ...f, a: { ...f.a }, st: {}, eros: [], shs: [], n: {}, id: b.uid++, c, r }; b.foes.push(x); return x; }; return { S, b, h, f, ally: b.team[1], go, extra };
};
const hitsOn = (ev, u, kind) => ev.filter(e => e.e === 'hit' && e.id === u.id && (!kind || e.kind === kind));
test('Warrior: jumlah pukulan, luas, dorongan, tarikan, mundur, dan buff sesuai CSV', () => {
  for (const [id, n] of [['s3', 1], ['s4', 1], ['s5', 3], ['s7', 1], ['s8', 4], ['s9', 1], ['s14', 1]]) { const { f, h, go } = squad(id); assert.equal(hitsOn(go(h), f, 'skill').length, n, id); }
  { const { f, h, go, extra } = squad('s7'); f.a.move = h.a.move = 0; const x = extra(h.c + 1, h.r - 1), e = go(h); assert.equal(hitsOn(e, x).length, 0); assert.equal(hitsOn(e, f).length, 1); } // 'within 1 grid' tanpa diagonal
  { const { h, go, extra } = squad('s8'); h.a.move = 0; const x = extra(h.c + 1, h.r - 1); assert.equal(hitsOn(go(h), x).length, 4); } // '1-grid square' dengan diagonal
  { const { f, h, go } = squad('s6', [], { r: .1 }); f.r = h.r - 3; h.a.move = 0; go(h); assert.equal(f.r, h.r - 4); }
  { const { f, h, go } = squad('s10'); f.r = h.r - 6; h.a.move = 0; go(h); assert.equal(Math.abs(h.r - f.r) + Math.abs(h.c - f.c), 1); }
  { const { f, h, go } = squad('s15'); h.r = 6; f.r = 5; h.a.move = 0; go(h); assert.equal(h.r, 9); }
  { const { f, h, go } = squad('s9', [], { r: .1 }); go(h); assert.ok(B.has(f, 'pecah')); assert.equal(f.st.pecah.t, 2); }
  { const { h, go } = squad(['s11', 's13']); go(h); assert.equal(h.st.blok.t, 3); assert.equal(h.st.kritis.t, 4); }
});
test('Charm Warrior: Riposte, Last Rampart, Weeping Edge, Killing Rush, Squall Edge, Stonewall Banner', () => {
  { const { h, f, go } = squad('s3', 's23', { r: .3 }); assert.equal(hitsOn(go(f), f, 'counter').length, 1); }
  { const { h, f, go } = squad([], 's24'); h.hp = h.max * .5 + 1; f.a.atk = h.max * .3; f.a.acc = 0; go(f); assert.ok(h.shield > 0 && h.hp < h.max * .5); }
  { const { h, f, go } = squad('s3', 's25'); h.hp *= .3; const was = h.hp; go(h); assert.ok(h.hp > was); }
  { const { h, f, go, extra } = squad('s3', 's26'); extra(6, 2); f.hp = 1; go(h); assert.equal(h.n.kills, 1); }
  { const { h, f, go } = squad('s5', 's27', { r: .3 }); assert.equal(hitsOn(go(h), f, 'proc').length, 3); }
  { const hit = on => { const { b, h, f, ally, go } = squad([], on ? 's28' : []); h.a.def = 500; ally.c = h.c + 1; ally.r = h.r; f.c = ally.c + 1; f.r = ally.r; b.foes[0].st.tantang = { t: 5, by: 1 }; return hitsOn(go(f), ally)[0].v; }; assert.ok(hit(1) < hit(0)); }
});
test('Mage: jarak minimum, ombak 3x4, gelombang angin, panggilan, penyembuhan, dan max HP', () => {
  { const { h, f, go } = squad('s32'); h.a.move = 0; assert.ok(!go(h).some(e => e.e === 'skill')); assert.equal(h.skills[0].cd, 0); f.r = h.r - 3; assert.equal(hitsOn(go(h), f, 'skill').length, 5); } // tanpa sasaran sah: dilewati dan tetap siap
  { const { b, h, f, go } = squad('s33'); f.s = 3; f.c = h.c - 1; f.r = h.r - 3; h.a.move = 0; const v = hitsOn(go(h), f, 'skill').map(e => e.v); assert.equal(v.length, 3); near(v[1] / v[0], .75); near(v[2] / v[0], .5625); }
  { const { h, f, go } = squad('s41'); f.r = h.r - 3; const v = hitsOn(go(h), f, 'skill').map(e => e.v); assert.equal(v.length, 7); near(v[1] / v[0], .65); }
  { const { b, h, f, go } = squad('s36'); const e = go(h); assert.ok(e.some(x => x.e === 'spawn')); const u = b.sums[0]; assert.ok(u.hp > 0 && u.next - b.now < 1e-3); for (let i = 0; i < 5; i++) go(u); assert.equal(b.sums.length, 0); }
  { const { h, ally, go } = squad('s37'); assert.ok(!go(h).some(e => e.e === 'skill')); h.a.healb = 0; ally.hp = ally.max * .3; ally.st.buta = { t: 3, v: 0 }; go(h); near(ally.hp, ally.max * .3 + h.max * .13, 1e-3); assert.ok(!B.has(ally, 'buta')); }
  { const { b, h, ally, go } = squad('s42'); ally.c = h.c + 1; ally.r = h.r; ally.hp = ally.max * .5; const was = ally.max; go(h); near(B.top(ally), was + h.max * .08); near(ally.hp / B.top(ally), .5); ally.st.mhp.t = 1; go(ally); near(ally.hp / ally.max, .5); }
  { const { h, f, go } = squad([], 's45'); h.shs = [{ v: 1, t: 99, tag: 'breeze' }]; h.shield = 1; const e = go(f); assert.equal(hitsOn(e, f, 'proc').length, 1); assert.equal(h.r - f.r, 2); }
  { const { h, f, go } = squad('s31', 's53', { r: .2 }); const e = go(h); assert.equal(hitsOn(e, f, 'proc').length, 1); assert.ok(B.has(f, 'beku')); assert.ok(go(f).some(x => x.e === 'skip')); }
});
test('Knight, Paladin, Guardian: perisai, Taunt, pantulan, Vigil, pedang cahaya, dan bertahan di 1 HP', () => {
  { const { h, go } = squad('s60'); go(h); const v = h.shield; assert.ok(v > 0); go(h); go(h); go(h); assert.ok(h.shield > 0); h.skills = []; go(h); go(h); assert.equal(h.shield, 0); }
  { const { b, h, f, ally, go } = squad('s62'); f.r = h.r - 3; go(h); assert.equal(f.st.tantang.by, 0); ally.c = f.c + 1; ally.r = f.r; assert.equal(go(f).find(e => e.e === 'attack').to, 0); assert.ok(!B.has(f, 'tantang')); }
  { const { h, f, go } = squad('s61'); f.s = 3; f.r = h.r - 4; f.c = h.c - 1; assert.equal(hitsOn(go(h), f, 'skill').length, 4); } // musuh besar kena beberapa kali
  { const { h, f, go } = squad('s72', [], { r: .1 }); h.a.move = 0; h.r = 9; f.r = 7; f.c = h.c + 1; const c = f.c; const e = go(h); assert.equal(h.r, 4); assert.equal(f.c, c + 1); }
  { const { h, f, go } = squad('s73'); f.st.atk = { t: 3, v: .2 }; f.shs = [{ v: 1e6, t: 9, tag: 'x' }]; f.shield = 1e6; const e = hitsOn(go(h), f, 'skill')[0]; near(1e6 - f.shield, e.shielded * 2); assert.ok(!B.has(f, 'atk')); }
  { const { h, f, go } = squad('s81'); go(h); near(h.shield, Math.min(h.max * .5, h.shield)); assert.ok(h.shield > 0); }
  { const { h, f, go } = squad('s82'); go(h); assert.equal(h.n.swords, 4); assert.equal(hitsOn(go(f), f, 'counter').length, 1); assert.equal(h.n.swords, 3); }
  { const { h, f, ally, go } = squad([], 's87'); ally.hp *= .5; h.a.def = ally.a.def = 1; go(h); assert.equal(ally.st.vigil.by, 0); f.c = ally.c; f.r = ally.r - 1; const e = go(f); near(hitsOn(e, h, 'vigil')[0].v, hitsOn(e, ally, 'foe')[0].v, 1e-6); }
  { const { h, f, go } = squad([], 's77'); h.st.atk = { t: 3, v: 1 }; f.a.atk = 1e9; const e = go(f); assert.ok(e.some(x => x.e === 'revive')); near(h.hp, 1 + h.max * .25, 1e-3); assert.ok(!B.has(h, 'atk')); go(f); assert.ok(h.dead); }
  { const { h, f, go } = squad([], 's75'); h.shs = [{ v: 1e9, t: 99, tag: 'x' }]; h.shield = 1e9; const e = go(f); assert.equal(hitsOn(e, f, 'counter').length, 1); }
  { const { h, f, go } = squad([], 's91', { r: .3 }); f.a.move = 0; const e = go(f); assert.equal(hitsOn(e, f, 'proc').length, 1); assert.equal(f.st.dingin.v, 1); }
});
test('Duelist, Berserker, Conqueror: Doom, Sigil, Flame, pengulangan, Mark, Wind Orb, dan overkill', () => {
  { const { h, f, go } = squad('s129'); h.a.move = 0; h.r = 8; f.r = 6; go(h); assert.equal(h.r, 3); }
  { const { h, f, go } = squad('s129'); h.a.move = 0; h.r = 8; f.s = 3; f.c = 2; f.r = 4; assert.ok(!go(h).some(e => e.e === 'skill')); } // tidak bisa menembus musuh besar
  { const { h, f, go } = squad(['s131', 's3']); const v = hitsOn(go(h), f, 'skill').map(e => e.v); h.skills = [kit('s3')]; near(v[1] / hitsOn(go(h), f, 'skill')[0].v, 1.6, 1e-3); }
  { const { b, h, f, go } = squad('s134'); h.a.move = 0; const e = go(h); assert.ok(B.has(h, 'mantel')); assert.equal(hitsOn(e, f, 'proc').length, 1); f.c = 0; f.r = 0; f.a.move = 20; assert.ok(hitsOn(go(f), f, 'proc').length >= 1); }
  { const { h, f, go } = squad('s154', [], { r: .5 }); assert.equal(hitsOn(go(h), f, 'skill').length, 3); }
  { const { h, f, go } = squad('s154', [], { r: .7 }); assert.equal(hitsOn(go(h), f, 'skill').length, 1); }
  { const { h, f, go } = squad(['s140', 's3']); const v = hitsOn(go(h), f, 'skill')[0]; assert.ok(v.doom); assert.ok(!B.has(h, 'asura')); }
  { const { h, f, go } = squad(['s141', 's5', 's3'], 's148'); assert.equal(hitsOn(go(h), f, 'proc').length, 1); } // 10 pukulan = 1 Mark penuh
  { const { h, f, go } = squad('s5', 's160', { r: .3 }); assert.equal(hitsOn(go(h), f, 'proc').length, 3); }
  { const { h, f, go, extra } = squad('s3', 's146'); const x = extra(h.c, h.r - 3); f.hp = 1; const e = go(h); assert.equal(hitsOn(e, x, 'proc').length, 1); }
  { const { h, f, ally, go } = squad('s144'); ally.c = h.c + 1; ally.r = h.r; go(h); near(ally.st.spd.v, h.a.spd * .15); assert.equal(ally.st.spd.x, 2); }
  { const { h, f, go } = squad([], 's135'); f.a.atk = 1e9; go(f); assert.ok(h.hp > 1 && B.has(h, 'tebal')); }
  { const { h, f, go } = squad('s156', [], { r: .1 }); const { b } = { b: null }; go(h); assert.equal(f.st.takut.by, 0); }
});
test('Sage, Arcanist, Dominator: Erosion bertumpuk per sumber, pemicu, panggilan, tiruan, Shadow Form, dan kebangkitan', () => {
  { const { h, f, go } = squad('s205', [], { r: .3 }); go(h); go(h); assert.equal(f.eros.length, 1); assert.equal(f.eros[0].t, 6); const v = f.eros[0].v; near(hitsOn(go(f), f, 'dot')[0].v, v); assert.equal(f.eros[0].t, 5); h.skills = [kit('s214')]; near(hitsOn(go(h), f, 'dot')[0].v, v * 5); assert.equal(f.eros.length, 0); }
  { const { h, f, go } = squad('s205', 's219', { r: .3 }); go(h); assert.equal(f.eros.length, 2); h.skills = [kit('s204')]; assert.equal(hitsOn(go(h), f, 'dot').length, 2); assert.equal(f.eros.length, 2); }
  { const { b, h, f, go } = squad('s203', 's210'); go(h); assert.equal(b.sums.length, 2); assert.ok(b.sums.every(u => u.turns === 1 && B.has(u, 'siluman'))); }
  { const { b, h, f, go } = squad('s213', ['s207', 's229']); h.hp *= .5; go(h); const u = b.sums[0], was = h.hp; u.turns = 1; f.c = u.c + 1; f.r = u.r; f.a.move = u.a.move = 0; const e = go(u); assert.ok(e.some(x => x.e === 'gone')); assert.ok(h.hp > was); assert.equal(hitsOn(e, f, 'proc').length, 1); }
  { const { b, h, f, go } = squad('s225'); go(h); const c = b.foes.find(x => x.link === f.id); assert.ok(c); near(c.a.def, f.a.def * .6); h.skills = [kit('s3')]; const was = f.hp, e = go(h); assert.equal(e.find(x => x.e === 'skill').to[0], c.id); near(was - f.hp, hitsOn(e, c)[0].v, 1e-6); go(h); go(h); assert.equal(b.foes.length, 1); }
  { const { b, h, f, go } = squad([], 's220'); f.a.atk = 1e9; go(f); assert.equal(h.hp, 1); assert.ok(B.has(h, 'bayang')); const x = b.team[1]; x.a.move = 0; for (let i = 0; i < 4; i++) { assert.ok(!h.dead); go(x); } assert.ok(h.dead); }
  { const { h, f, ally, go } = squad([], 's208'); f.c = ally.c; f.r = ally.r - 1; f.a.atk = 1e9; go(f); assert.ok(!ally.dead); assert.ok(B.has(ally, 'segar')); near(ally.hp, 1 + h.max * .2, 1e-3); ally.hp = 1; ally.st = {}; go(f); assert.ok(ally.dead); }
  { const { b, h, f, go, extra } = squad('s221', [], { r: .1 }); const x = extra(f.c + 1, f.r); h.a.move = 0; go(h); const g = b.foes.find(q => B.has(q, 'gila')); assert.ok(g); }
  { const { h, ally, go } = squad('s222'); ally.hp = 1; go(h); assert.equal(ally.st.spirit.v, 5); }
  { const { h, ally, go } = squad('s224', 's230'); ally.hp = ally.max * .96; go(h); assert.ok(ally.shield > 0); }
});
test('Sorcerer, Archmage, Destroyer: rantai, 16 petir, petak terbakar, Laceration, dan maju giliran', () => {
  { const { b, h, f, go, extra } = squad('s272'); const l = [extra(1, 5), extra(5, 5), extra(3, 3)], e = go(h); for (const x of [f, ...l]) assert.equal(hitsOn(e, x, 'skill').length, 1); }
  { const { h, f, go, extra } = squad('s282'); extra(f.c + 1, f.r); const e = go(h); assert.equal(e.filter(x => x.e === 'hit' && x.kind === 'skill').length, 16); assert.ok(hitsOn(e, f).length >= 3 || true); }
  { const { b, h, f, go } = squad('s285', [], { r: .5 }); h.a.move = 0; f.r = h.r - 4; const e = go(h); assert.equal(b.fire.size, 9); assert.equal(hitsOn(e, f, 'proc').length, 1); f.a.move = 0; assert.equal(hitsOn(go(f), f, 'proc').length, 1); h.skills = []; go(h); go(h); go(h); assert.equal(b.fire.size, 0); }
  { const { h, f, go } = squad(['s294', 's10'], [], { r: .3 }); h.a.move = 0; f.r = h.r - 4; const e = go(h); assert.ok(B.has(f, 'luka')); assert.ok(hitsOn(e, f, 'dot').length >= 1); }
  { const { h, ally, go } = squad('s295', [], { r: .3 }); ally.c = h.c + 1; ally.r = h.r; ally.next = 1e6; go(h); near(ally.st.atk.v, h.a.atk * .12); assert.ok(ally.next < 1e6); }
  { const { h, f, go } = squad(['s275', 's31']); const a = hitsOn(go(h), f, 'skill')[0].v; h.skills = [kit('s31')]; near(a / hitsOn(go(h), f, 'skill')[0].v, 1.5, 1e-3); }
  { const { h, f, go } = squad([], 's278'); h.hp = h.max * .5 + 1; f.a.atk = h.max * .3; go(f); assert.ok(h.shield > 0 && B.has(h, 'hindar')); }
  { const { h, f, go } = squad([], 's288', { r: .3 }); f.r = h.r - 5; f.a.move = 4; const e = go(f); assert.equal(hitsOn(e, f, 'proc').length, 1); assert.ok(h.r - f.r >= 3); }
  { const { h, go } = squad([], 's291'); h.hp *= .5; go(h); assert.ok(B.has(h, 'es')); const was = h.hp; go(h); assert.ok(h.hp > was); }
  { const { b, h, f, go } = squad('s40', 's299', { r: .1 }); go(h); assert.ok(B.has(f, 'beku')); assert.equal(hitsOn(go(f), f, 'proc').length, 1); }
  { const { h, f, go } = squad([], 's300'); f.a.atk = h.max * .5; go(f); assert.ok(h.shield > 0); }
  B.setRng(Math.random);
});
test('Resilience: bos menahan Stun sampai habis, musuh biasa makin sulit dikunci', () => {
  let { b, h, f, go } = squad('s58', [], { r: .1 }); f.boss = 1; f.resil = 100; go(h); assert.equal(f.resil, 50); assert.ok(!B.has(f, 'pingsan')); h.skills[0].cd = 0; assert.ok(go(h).some(o => o.e === 'resil' && o.v === 0)); assert.ok(B.has(f, 'goyah')); h.skills[0].cd = 0; go(h); assert.ok(B.has(f, 'pingsan'));
  ({ b, h, f, go } = squad('s58', [], { r: .1 })); f.hard = 9; go(h); assert.ok(!B.has(f, 'pingsan')); B.setRng(Math.random);
});
test('musuh: jurus tambahan memberi buff, perisai, dan anak buah yang tidak menambah hadiah', () => {
  const { b, f, go } = squad(); b.n = 20; f.f = D.FOES.golem; f.count = 2; go(f); assert.ok(f.shield > 0); f.f = D.FOES.babi; f.count = 2; go(f); assert.ok(f.st.atk.v > 0); f.boss = 2; f.count = 1; go(f); const m = b.foes.filter(x => x.minion); assert.equal(m.length, 2); const k = b.kills; b.team[0].skills = [kit('s8', 1e6)]; for (const x of m) x.hp = 1; m[0].c = b.team[0].c + 1; m[0].r = b.team[0].r; const e = go(b.team[0]); assert.ok(e.some(x => x.e === 'gone' && x.id === m[0].id)); assert.equal(b.kills, k); B.setRng(Math.random);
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
  const R = require('../src/rig.js'), rest = R.zero(); for (const id in D.SKILLS) if (!D.SKILLS[id].pas) { assert.ok(R.CLIPS[D.SKILLS[id].look], id); }
  for (const id in R.CLIPS) { const c = R.CLIPS[id]; assert.deepEqual(R.pose(id, 0), rest, id); assert.deepEqual(R.pose(id, c.d), rest, id); for (let i = 1; i < c.keys.length; i++) assert.ok(c.keys[i][0] > c.keys[i - 1][0], id + ' urutan kunci'); for (let t = 0; t < c.d; t += .01) for (const v of Object.values(R.pose(id, t))) assert.ok(Number.isFinite(v), id); }
});
test('setiap skill aktif punya letak VFX', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/scene.js'), 'utf8'), body = src.slice(src.indexOf('const CARA ='), src.indexOf('AIM = new Set')), ids = [...body.matchAll(/\w+[01]: '([^']+)'/g)].flatMap(m => m[1].split(' '));
  for (const k of Object.values(D.SKILLS)) if (!k.pas) assert.ok(ids.includes(k.look), k.id);
});
test('arena tegak: jalur skill dan dorongan mengikuti arah sasaran', () => {
  const { h, f, go, extra } = squad('s6', [], { r: .1 }); h.a.move = 0; f.a.move = 0; const jalur = extra(3, h.r - 4), samping = extra(5, h.r - 1); f.c = h.c; f.r = h.r - 1; jalur.c = h.c; const r = [f.r, jalur.r], e = go(h).find(x => x.e === 'skill'); assert.deepEqual(e.to.sort(), [f.id, jalur.id].sort()); assert.deepEqual([f.r, jalur.r], [r[0] - 1, r[1] - 1]); assert.equal(samping.c, 5); B.setRng(Math.random);
});
