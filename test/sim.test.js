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
test('Ksatria diam sampai ada musuh yang bisa dipukul di dalam batas maju', () => {
  const d = Sim.HEROES.ksatria, { S, h } = arena('ksatria', 60, 480);
  const line = Sim.limit('ksatria') - (d.reach + Sim.ENEMIES.lendir.r - 8);
  Sim.spawn(S, 'lendir', 330, line - 30);
  let movedAt = null;
  run(S, 6, () => { if (movedAt === null && (h.x !== 60 || h.y !== 480)) movedAt = S.enemies[0].y; });
  assert.ok(movedAt !== null && movedAt >= line - 0.5 && movedAt < line + 4, `garis ${line}, bergerak di ${movedAt}`);
});
test('Karakter jarak jauh hanya bisa di tiga panggung, satu per panggung', () => {
  const S = Sim.create(1); S.gold = 9999; S.heroes = [];
  assert.equal(Sim.buy(S, 'pemanah', 255, 400), null);
  const a = Sim.buy(S, 'pemanah', 110, 560); assert.deepEqual([a.px, a.py], [Sim.SLOTS[0].x, Sim.SLOTS[0].y]);
  assert.equal(Sim.buy(S, 'penyihir', 90, 575), null);
  assert.ok(Sim.buy(S, 'penyihir', 255, 575)); assert.ok(Sim.buy(S, 'pemanah', 420, 575)); assert.equal(Sim.buy(S, 'pemanah', 255, 575), null); assert.equal(Sim.freeSlots(S).length, 0);
  assert.equal(Sim.buy(S, 'ksatria', 255, 575), null); // jarak dekat tidak boleh di panggung
  assert.ok(Sim.buy(S, 'ksatria', 255, 400)); assert.equal(Sim.buy(S, 'pemburu', 100, 300), null); // maksimal 4
});
test('Karakter jarak jauh tidak pernah bergerak saat gelombang, dan hanya bisa pindah di antaranya', () => {
  const S = Sim.create(2); S.gold = 9999; S.base = 9999; Sim.buy(S, 'penyihir', 90, 575); Sim.buy(S, 'ksatria', 100, 400);
  while (S.wave < 5 || S.phase !== 'prep') {
    if (S.phase === 'prep') Sim.startWave(S);
    Sim.step(S, 1 / 60);
    for (const h of S.heroes) if (Sim.isRange(h.type)) assert.deepEqual([h.x, h.y], [h.px, h.py]);
  }
  const h = S.heroes[1]; assert.ok(Sim.movePost(S, h.id, 420, 575)); Sim.startWave(S);
  assert.equal(h.x, 420); assert.equal(Sim.movePost(S, h.id, 255, 575), false);
});
test('Setelah musuh habis karakter diam, lalu kembali ke pos saat gelombang selesai', () => {
  const { S, h } = arena('ksatria', 60);
  Sim.spawn(S, 'lendir', 300, 400); run(S, 20); assert.equal(S.kills, 1);
  const { x, y } = h; assert.ok(x > 100); run(S, 3); assert.deepEqual([h.x, h.y], [x, y]);
  S.queue = []; run(S, 8); assert.equal(S.phase, 'prep'); assert.ok(Math.hypot(h.x - h.px, h.y - h.py) < 3);
});
test('Memindahkan pos tetap dijalankan walau tidak ada musuh', () => {
  const { S, h } = arena('ksatria', 60); assert.ok(Sim.movePost(S, h.id, 200, 500)); run(S, 6);
  assert.ok(Math.hypot(h.x - 200, h.y - 500) < 3);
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
    for (let i = 0; i < 9; i++) { Sim.spawn(S, 'lendir', h.x - 32 + i * 8, h.y - 40); S.enemies[i].hp = 1e6; }
    let max = 0; run(S, 3, () => { max = Math.max(max, Sim.pulledBy(S, h)); });
    seen[type] = max; assert.equal(max, Sim.HEROES[type].pull);
    assert.ok(S.enemies.some(e => !e.held && e.y > h.y + 25));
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
  const { S, h } = arena('pemburu', 180, 500);
  Sim.spawn(S, 'lendir', 180, 480); Sim.spawn(S, 'raksasa', 60, 30); run(S, 0.1);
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
  for (const [t, x, y] of [['pemburu', 90, 300], ['penyihir', 90, 575]]) assert.ok(Sim.buy(S, t, x, y));
  const top = {};
  while (S.phase !== 'won') {
    if (S.phase === 'prep') Sim.startWave(S);
    Sim.step(S, 1 / 60);
    for (const h of S.heroes) top[h.type] = Math.min(top[h.type] ?? 999, h.y);
  }
  for (const t in top) assert.ok(top[t] >= Sim.limit(t), t);
  assert.ok(top.pemburu < Sim.limit('ksatria'));
});
test('Pos jarak dekat harus di dalam batas maju kelasnya', () => {
  const S = Sim.create(1); S.gold = 999;
  assert.equal(Sim.buy(S, 'ksatria', 60, 200), null); assert.ok(Sim.buy(S, 'pemburu', 60, 130));
});
test('Attack range jarak jauh menjangkau jauh melewati garis depan', () => {
  for (const type of ['pemanah', 'penyihir']) {
    const { S, h } = arena(type, 255, 575), r = Sim.HEROES[type].range;
    Sim.spawn(S, 'raksasa', 255, h.y - r - 40); const e = S.enemies[0]; run(S, 1); assert.equal(e.hp, e.maxHp);
    run(S, 6); assert.ok(e.hp < e.maxHp); assert.ok(e.y < 380);
  }
});
test('Penyihir mengenai kerumunan dan melindungi teman yang bertarung', () => {
  const { S } = arena('penyihir', 255, 575), k = Sim.buy(S, 'ksatria', 200, 480);
  k.hp = k.maxHp = 5000;
  for (const x of [185, 200, 215]) Sim.spawn(S, 'raksasa', x, 430);
  let ward = false; run(S, 6, () => { ward = ward || (k.fx || []).some(f => f.k === 'taken' && f.v < 0); });
  assert.ok(ward); assert.ok(S.enemies.every(e => e.hp < e.maxHp));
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
test('Simpanan dengan aturan deploy lama: emas kembali dan tim diulang', () => {
  const S = Sim.create(1); S.v = 2; S.gold = 10; S.wave = 4; S.heroes = Array.from({ length: 7 }, (_, i) => ({ type: 'pemanah', level: 2, spent: 95, x: 50 * i, y: 400 }));
  Sim.refresh(S); assert.equal(S.gold, 10 + 7 * 95); assert.equal(S.heroes.length, 2); assert.equal(S.wave, 4); assert.equal(S.v, 6);
});
// ---- Skill tree ----
const SkillTree = require('../src/skilltree.js');
test('Teks terbaca seluruhnya, setiap kelas punya sub class, dan setiap sub class punya pohon', () => {
  const { subs, problems } = SkillTree.parse(require('../src/skills-data.js'));
  assert.deepEqual(problems, []); for (const type of Object.keys(Sim.HEROES)) assert.ok(Sim.subsOf(type).length >= 2);
  for (const t of Object.values(subs)) { assert.ok(Object.keys(Sim.HEROES).some(k => Sim.subsOf(k).some(x => x.key === t.key)), t.cls); assert.ok(Object.keys(t.byId).length > 0); }
});
test('Format: nilai per level, syarat, larangan, target, durasi, dan pemicu', () => {
  const { subs, problems } = SkillTree.parse(`KELAS: Uji
SUB CLASS: Coba
Bonus: atk +10%
Cabang: A = Satu, B = Dua
[A1] Dasar
Tipe: pasif
Syarat: -
Efek: HP +10% / +20%, crit dmg +50%, tarikan +2
Level maks: 2
[B2] Lanjut
Tipe: aktif
Syarat: A1 level 2, tidak bisa bersama A3
Biaya: 2
Efek: atk musuh sekitar -12,5% / -25%, dmg diterima teman -10%, selama 2,5 detik
Pemicu: saat HP di bawah 40%, jeda 8 detik, peluang 50%
[A3] Aneh
Tipe: pasif
Efek: terbang ke bulan`);
  const { A1, B2 } = subs.coba.byId;
  assert.deepEqual([subs.coba.cls, subs.coba.effects[0].values], ['uji', [0.1]]);
  assert.deepEqual(A1.effects.map(e => [e.stat, e.values]), [['hp', [0.1, 0.2]], ['critDmg', [0.5]], ['pull', [2]]]);
  assert.deepEqual([B2.needs, B2.not, B2.cost, B2.duration], [[{ id: 'A1', level: 2 }], ['A3'], 2, [2.5]]);
  assert.deepEqual(B2.effects.map(e => [e.stat, e.target, e.area, e.values]), [['atk', 'foe', true, [-0.125, -0.25]], ['taken', 'ally', false, [-0.1]]]);
  assert.deepEqual(B2.trigger, { on: 'hp', below: 0.4, gap: 8, chance: 0.5 });
  assert.equal(problems.length, 1); assert.match(problems[0], /terbang ke bulan/);
});
test('Format berbahasa Inggris dan Indonesia menghasilkan data yang sama', () => {
  const pick = t => { const { subs, problems } = SkillTree.parse(t); assert.deepEqual(problems, []); return Object.values(subs.x.byId).map(({ active, cost, max, effects, duration, trigger, needs, not }) => ({ active, cost, max, effects, duration, trigger, needs, not })); };
  const id = pick(`KELAS: Ksatria
SUB CLASS: X
Cabang: A = Satu
[A1] Satu
Tipe: pasif
Efek: tarikan +2, dmg diterima -10%
[A2] Dua
Tipe: aktif
Syarat: A1 level 2, tidak bisa bersama A3
Biaya: 2
Level maks: 2
Efek: atk musuh sekitar -10% / -20%, HP teman +5%, selama 4 detik
Pemicu: saat HP di bawah 40%, jeda 8 detik
[A3] Tiga
Tipe: aktif
Efek: dmg 150% atk ke musuh sekitar
Pemicu: setiap 4 serangan, peluang 25%
[A4] Empat
Tipe: aktif
Efek: gerak musuh -20%
Pemicu: otomatis tiap 12 detik`);
  const en = pick(`CLASS: Knight
SUBCLASS: X
Branches: A = One
[A1] One
Type: passive
Effect: aggro +2, dmg taken -10%
[A2] Two
Type: active
Requires: A1 level 2, cannot combine with A3
Cost: 2
Max level: 2
Effect: nearby enemies atk -10% / -20%, heal allies 5%, for 4s
Trigger: when HP below 40%, cooldown 8s
[A3] Three
Type: active
Effect: deal 150% atk to nearby enemies
Trigger: every 4 attacks, 25% chance
[A4] Four
Type: active
Effect: enemy move speed -20%
Trigger: every 12 seconds`);
  assert.deepEqual(en, id);
});
test('Simpanan lama tetap memakai sub class yang sama setelah namanya berubah', () => {
  const S = Sim.create(1), h = S.heroes[0]; S.v = 5; h.sub = 'benteng'; h.skills = { A1: 2 }; Sim.refresh(S);
  assert.equal(h.sub, 'bulwark'); assert.deepEqual(h.skills, { A1: 2 });
});
test('Sub class: hanya milik kelasnya, sekali pilih, dan tidak boleh sama dalam satu tim', () => {
  const S = Sim.create(1); S.gold = 9999; const [k, a] = S.heroes;
  assert.equal(Sim.learn(S, k.id, 'A1'), false); // belum punya sub class, belum ada pohon
  assert.equal(Sim.chooseSub(S, k.id, 'berserker'), false);
  assert.ok(Sim.chooseSub(S, k.id, 'bulwark')); assert.equal(k.maxHp, 264); assert.equal(k.hp, 264); assert.equal(Sim.pullMax(k), 7);
  assert.equal(Sim.chooseSub(S, k.id, 'paladin'), false);
  const k2 = Sim.buy(S, 'ksatria', 100, 400);
  assert.equal(Sim.chooseSub(S, k2.id, 'bulwark'), false); assert.ok(Sim.chooseSub(S, k2.id, 'paladin'));
  assert.equal(Sim.buy(S, 'ksatria', 400, 400), null); assert.ok(Sim.chooseSub(S, a.id, 'ranger'));
  Sim.sell(S, k.id); const k3 = Sim.buy(S, 'ksatria', 400, 400); assert.ok(Sim.chooseSub(S, k3.id, 'bulwark')); // dijual, jadi bebas lagi
});
test('Setiap sub class memakai pohonnya sendiri', () => {
  for (const type of Object.keys(Sim.HEROES)) { const names = Sim.subsOf(type).map(t => Object.values(t.byId).map(s => s.name).join()); assert.equal(new Set(names).size, names.length); }
});
test('Belajar skill: syarat, biaya, dan level maksimal', () => {
  const { S, h } = arena('ksatria'); S.gold = 9999; Sim.chooseSub(S, h.id, 'bulwark');
  assert.equal(Sim.learn(S, h.id, 'A2'), false);
  assert.ok(Sim.learn(S, h.id, 'A1')); assert.equal(h.maxHp, Math.round(220 * 1.2 * 1.1)); assert.equal(h.hp, h.maxHp); assert.equal(S.gold, 9999 - Sim.POINT);
  assert.equal(Sim.learn(S, h.id, 'A2'), false); assert.ok(Sim.learn(S, h.id, 'A1')); assert.ok(Sim.learn(S, h.id, 'A2')); assert.ok(Sim.learn(S, h.id, 'A1'));
  assert.equal(Sim.learn(S, h.id, 'A1'), false);
  S.gold = 0; assert.equal(Sim.blocked(S, h, 'B1'), Sim.NO_GOLD);
});
test('Setiap skill aktif di semua sub class benar-benar aktif dalam pertarungan', () => {
  for (const type of Object.keys(Sim.HEROES)) for (const sub of Sim.subsOf(type)) for (const s of Object.values(sub.byId).filter(s => s.active)) {
    const { S, h } = arena(type); Sim.spawn(S, 'pelari', h.x, h.y - 50); const e = S.enemies[0];
    const low = s.trigger.on !== 'hp' ? 9e5 : type === 'pemburu' ? 5e5 : 3e5;
    e.hp = e.maxHp = 1e9; Sim.buy(S, 'ksatria', 60, 400); h.sub = sub.key; h.skills = { [s.id]: s.max }; h.maxHp = 1e6; h.hp = low;
    let seen = false; run(S, 30, () => { h.hp = low; seen = seen || !!(h.casts && h.casts[s.id]); });
    assert.ok(seen, `${sub.name} ${s.id}`);
  }
});
test('Skill aktif mengubah tarikan sementara', () => {
  const { S, h } = duel('ksatria', 'lendir'); h.sub = 'bulwark'; h.skills = { B2: 1 }; let max = 0; run(S, 3, () => { max = Math.max(max, Sim.pullMax(h)); });
  assert.equal(max, 10);
});
test('Simpanan sebelum sub class: emas skill kembali dan karakter berlebih dijual penuh', () => {
  const S = Sim.create(1); S.v = 4; S.gold = 0; for (const h of S.heroes) delete h.sub;
  const a = S.heroes[1]; a.skills = { A1: 2 }; a.spent = 80;
  S.heroes.push({ ...a, id: 91, free: false, skills: {}, spent: 50, px: 90, x: 90 }, { ...a, id: 92, free: false, skills: {}, spent: 50, px: 420, x: 420 });
  Sim.refresh(S); assert.equal(S.heroes.length, 3); assert.equal(S.gold, 130); assert.ok(S.heroes.every(h => h.sub === '' && !Object.keys(h.skills).length));
});
// ---- Skill Archer ----
// Archer di panggung tengah melawan musuh diam ber-HP besar di posisi tertentu.
function range(sub, skills, spots) {
  const { S, h } = arena('pemanah', 255, 575); h.sub = sub; h.skills = skills; h.maxHp = Sim.def(h).hp; h.hp = h.maxHp;
  for (const [x, y] of spots) Sim.spawn(S, 'lendir', x, y);
  for (const e of S.enemies) { e.hp = e.maxHp = 1e7; e.fx = [{ k: 'root', v: -1, t: 1e6, id: 'uji' }]; }
  return { S, h, e: S.enemies };
}
const LINE = [[255, 400], [255, 340], [255, 280], [255, 220], [255, 180]];
const lostHp = e => e.maxHp - e.hp;
test('Bonus dan target: Inferno Hunter 1 + 2, Ranger 3 + 2, attack range tambahan bersifat datar', () => {
  const hit = (sub, skills) => { const { S, h, e } = range(sub, skills, LINE); run(S, 1.6); return [e.filter(e => lostHp(e) > 0).length, Sim.def(h)]; };
  assert.equal(hit('inferno hunter', {})[0], 1); const [n, d] = hit('inferno hunter', { A1: 2 }); assert.equal(n, 3); assert.equal(d.range, 520); near(d.dmg, 9 * 1.2, 0.01);
  assert.equal(hit('ranger', {})[0], 3); assert.equal(hit('ranger', { A1: 2 })[0], 5); near(hit('ranger', {})[1].dmg, 9 * 0.9, 0.01);
});
test('Inferno Hunter memulihkan 3% HP tiap membunuh', () => {
  const { S, h, e } = range('inferno hunter', {}, [[255, 400]]); e[0].hp = 1; h.hp = 30; run(S, 4);
  assert.equal(S.kills, 1); near(h.hp, 30 + 70 * 0.03, 0.01);
});
test('Blood Pact: teman kehilangan 20% HP, keduanya mendapat atk', () => {
  const { S, h } = range('inferno hunter', { A2: 2 }, [[255, 400]]), k = Sim.buy(S, 'ksatria', 60, 500); k.hp = k.maxHp = 1000; run(S, 0.1);
  near(k.hp, 800, 1); for (const u of [h, k]) near(Sim.mult(u, 'atk'), 2, 0.01);
  k.hp = 100; h.timers = {}; run(S, 0.1); assert.ok(k.hp >= 100 - 1); // tidak mengorbankan teman yang akan pingsan
});
test('Reckless Aim dan Wild Barrage mengubah serangan sesuai peluang', () => {
  const sample = skills => { const { S, h } = range('inferno hunter', skills, [[255, 400]]); const seen = []; let last = 0; run(S, 600, () => { for (const s of S.shots) if (!s.logged) { s.logged = true; seen.push(s.a); } h.hp = h.maxHp; }); return seen; };
  const aim = sample({ B1: 3 }).map(a => +a.crit.toFixed(2)); near(aim.filter(c => c === 0.45).length / aim.length, 0.7, 0.06); assert.ok(aim.every(c => c === 0.45 || c === 0.1));
  const wild = sample({ B2: 2 }).map(a => +(a.dmg / 10.8).toFixed(2)); assert.ok(wild.every(m => [1, 1.5, 0.8].includes(m))); assert.ok(wild.includes(1.5) && wild.includes(0.8) && wild.includes(1));
});
test('Ember Trail meninggalkan api yang melukai musuh lain', () => {
  const { S, e } = range('inferno hunter', { C1: 3 }, [[255, 400], [270, 395]]); e[0].hp = 1; const other = e[1]; run(S, 1.2);
  assert.equal(S.fires.length, 1); near(S.fires[0].t, 5, 1.2); const before = lostHp(other); run(S, 0.6); assert.ok(lostHp(other) > before); run(S, 5); assert.equal(S.fires.length, 0);
});
test('Fire Arrow menembus semua musuh di jalurnya dan membakar 5 detik', () => {
  const { S, h, e } = range('inferno hunter', { C2: 1 }, [...LINE, [60, 300]]); h.counts = { C2: 7 }; run(S, 1.6);
  assert.ok(e.slice(0, 5).every(e => e.burn)); assert.ok(!e[5].burn); assert.equal(lostHp(e[5]), 0); run(S, 5); assert.ok(!e[4].burn);
});
test('Open Wound menumpuk sampai 25 dan berlaku untuk semua dmg', () => {
  const { S, e } = range('inferno hunter', { D1: 2, D2: 2 }, [[255, 400]]); run(S, 12); near(Sim.mult(e[0], 'taken'), 1.5, 0.001);
});
test('Magic Arrows: 5 panah tambahan, memakai 1% HP, berhenti di 50% HP', () => {
  const { S, h } = range('inferno hunter', { D2: 2 }, [[255, 400]]); run(S, 0.02); assert.equal(S.shots.length, 6); near(h.hp, 70 * 0.99, 0.01);
  run(S, 90); assert.ok(h.hp >= 70 * 0.49 && h.hp <= 70 * 0.5);
});
test('Rapid Volley aktif sekitar 30% serangan', () => {
  const { S, h } = range('ranger', { A2: 1 }, [[255, 400]]); let n = 0, was = 0; run(S, 400, () => { if (h.swing > was) n++; was = h.swing; }); near(h.casts.A2 / n, 0.3, 0.07);
});
test('Concentration menumpuk sampai batasnya dan habis setelah 4 detik tanpa menyerang', () => {
  const { S, h, e } = range('ranger', { B1: 2 }, [[255, 400]]); run(S, 60); near(Sim.mult(h, 'atk'), 1.5, 0.001); e[0].hp = 0; run(S, 4.2); assert.equal(Sim.mult(h, 'atk'), 1);
});
test('Pinning Arrow menghentikan musuh yang dilawan selama 2 detik', () => {
  const { S, h, e } = range('ranger', { B2: 1 }, [[255, 300]]); e[0].fx = []; h.counts = { B2: 4 };
  let still = 0, y = e[0].y; run(S, 4, () => { if (e[0].y === y) still++; y = e[0].y; }); near(still / 60, 2, 0.1);
});
test('Ricochet dan Piercing Ricochet mengenai musuh di luar target utama', () => {
  const near4 = [[255, 400], [300, 330], [210, 270], [300, 215], [215, 175]];
  const count = (skills, prep) => { const { S, h, e } = range('ranger', skills, near4); if (prep) h.counts = { C2: 5 }; run(S, 1.1); return e.filter(e => lostHp(e) > 0).length; };
  assert.equal(count({}), 3); assert.ok(count({ C1: 1 }) >= 4);
  const one = range('inferno hunter', {}, near4); one.h.sub = 'ranger'; one.h.skills = { C2: 2 }; one.h.counts = { C2: 5 }; let shots = 0; const seen = new Set();
  run(one.S, 2, () => { for (const s of one.S.shots) if (s.bounce) (s.seen || []).forEach(x => seen.add(x)); }); assert.equal(seen.size, 5);
});
test('Slowing Arrow dan Arrow Rain memperlambat musuh', () => {
  const a = range('ranger', { D1: 2 }, [[255, 400]]); run(a.S, 1); near(Sim.mult(a.e[0], 'speed'), 0.8, 0.001);
  const b = range('ranger', { D2: 2 }, [[255, 400], [265, 390]]); run(b.S, 0.1); assert.ok(b.h.casts.D2); near(Sim.mult(b.e.find(e => lostHp(e) > 0) || b.e[0], 'speed'), 0.5, 0.001);
});
test('Keseimbangan: campuran menang, satu jenis jarak dekat kalah', () => {
  const mix = [1, 2, 3].map(s => play(['penyihir', 'pemburu'], s).phase);
  assert.ok(mix.filter(p => p === 'won').length >= 2);
  assert.equal(play(['pemburu', 'pemburu'], 1).phase, 'lost');
});
