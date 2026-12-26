const test = require('node:test'), assert = require('node:assert');
const Sim = require('../src/sim.js'), play = require('./bot.js');
const SkillTree = require('../src/skilltree.js');
const run = (S, sec, each) => { for (let i = 0; i < sec * 60; i++) { Sim.step(S, 1 / 60); each && each(); } };
// Permainan dengan Guardian di depan dan Archer di panggung tengah.
const duo = seed => { const S = Sim.create(seed); Sim.buy(S, 'ksatria', 255, 380); Sim.buy(S, 'pemanah', Sim.SLOTS[1].x, Sim.SLOTS[1].y); return S; };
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
test('Karakter jarak jauh tidak pernah bergerak sendiri, dan bisa dipindah ke panggung lain kapan saja', () => {
  const S = duo(2); S.gold = 9999; S.base = 1e9; Sim.buy(S, 'penyihir', 90, 575); Sim.buy(S, 'ksatria', 100, 400);
  while (S.wave < 5) {
    if (S.phase === 'prep') Sim.startWave(S);
    Sim.step(S, 1 / 60);
    for (const h of S.heroes) if (Sim.isRange(h.type)) assert.deepEqual([h.x, h.y], [h.px, h.py]);
  }
  const h = S.heroes[1]; assert.equal(S.phase, 'wave'); assert.ok(Sim.movePost(S, h.id, 420, 575));
  assert.equal(h.x, 420); assert.equal(Sim.movePost(S, h.id, 90, 575), false); // sudah ditempati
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
    let max = 0; run(S, 6, () => { max = Math.max(max, Sim.pulledBy(S, h)); });
    seen[type] = max; assert.equal(max, Sim.HEROES[type].pull);
    assert.ok(S.enemies.some(e => !e.held && e.y > h.py + 25));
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
  const S = duo(1); S.heroes[0].hp = 75; S.heroes[0].maxHp = 150; Sim.refresh(S);
  assert.equal(S.heroes[0].maxHp, Sim.HEROES.ksatria.hp); assert.equal(S.heroes[0].hp, Sim.HEROES.ksatria.hp / 2);
});
test('Fighter menunggu sampai musuh melewati garisnya, lalu mengejar HP terbesar', () => {
  const { S, h } = arena('pemburu', 180, 500), y = Sim.engageAt('pemburu');
  Sim.spawn(S, 'raksasa', 60, y - 40); const e = S.enemies[0]; run(S, 1.5); assert.ok(e.y < y); assert.equal(h.y, 500); assert.equal(h.x, 180);
  Sim.spawn(S, 'lendir', 300, y + 40); run(S, 0.2); assert.equal(S.enemies.find(o => o.id === h.target).type, 'lendir'); // hanya yang sudah lewat garis
  run(S, 4); assert.ok(e.y >= y); assert.equal(h.target, e.id); run(S, 3); assert.ok(h.x < 180 && h.y < 400);
});
test('Fighter tetap melawan musuh yang menyerangnya di atas garis', () => {
  const { S, h } = arena('pemburu', 180, 150); Sim.spawn(S, 'lendir', 180, 100); run(S, 3); assert.equal(S.kills, 1);
});
test('Pemburu kembali ke pos saat HP rendah lalu pulih', () => {
  const { S, h } = arena('pemburu');
  h.x = 100; h.y = 420; h.hp = 20; run(S, 2); assert.ok(h.retreat && Math.hypot(h.x - h.px, h.y - h.py) < 3);
  run(S, 6); assert.ok(!h.retreat);
});
test('Tidak ada karakter yang melewati batas majunya selama 10 gelombang', () => {
  const S = duo(3); S.gold = 9999; S.base = 1e9;
  for (const [t, x, y] of [['pemburu', 90, 300], ['penyihir', 90, 575]]) assert.ok(Sim.buy(S, t, x, y));
  const top = {};
  while (S.phase !== 'won') {
    if (S.phase === 'prep') Sim.startWave(S);
    Sim.step(S, 1 / 60);
    for (const h of S.heroes) top[h.type] = Math.min(top[h.type] ?? 999, h.y);
  }
  for (const t in top) assert.ok(top[t] >= Sim.limit(t), t);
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
test('Musuh yang lewat saat jatah penuh berbalik begitu ada jatah kosong', () => {
  const { S, h } = arena('ksatria', 255, 420); h.hp = h.maxHp = 1e6; h.cool = 1e6;
  const n = Sim.pullMax(h); for (let i = 0; i < n; i++) Sim.spawn(S, 'lendir', 215 + i * 10, 400);
  run(S, 0.05); assert.equal(Sim.pulledBy(S, h), n);
  Sim.spawn(S, 'lendir', 300, 500); Sim.spawn(S, 'lendir', 255, 635); const [e, late] = S.enemies.slice(n); // 145 dan 215 dari Guardian
  run(S, 1); assert.equal(e.held, 0); const y = e.y; assert.ok(y > 500);
  S.enemies[0].hp = 0; run(S, 0.1); assert.equal(e.held, h.id); assert.ok(!late.held); run(S, 1); assert.ok(e.y < y);
});
test('Kelelawar menyerang semua kelas; jarak dekat hanya bisa membalas, tidak mengejar', () => {
  for (const type of Object.keys(Sim.HEROES)) {
    const y = Sim.isRange(type) ? 575 : 480, x = Sim.isRange(type) ? 255 : 180, { S, h } = arena(type, x, y); Sim.spawn(S, 'kelelawar', x, y - 60); const e = S.enemies[0]; e.hp = e.maxHp = 1e6; h.hp = h.maxHp = 1e6;
    run(S, 6); assert.ok(h.hp < 1e6, type); assert.ok(e.hp < 1e6, type);
  }
  for (const type of ['ksatria', 'pemburu']) { const { S, h } = arena(type, 60, 480); Sim.spawn(S, 'kelelawar', 400, 400); run(S, 3); assert.equal(h.x, 60); assert.equal(S.enemies[0].hp, S.enemies[0].maxHp); }
});
test('State bisa disimpan sebagai JSON di tengah gelombang', () => {
  const a = duo(5); Sim.startWave(a); run(a, 12);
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
  Sim.refresh(S); assert.equal(S.gold, 10 + 7 * 95); assert.equal(S.heroes.length, 0); assert.equal(S.wave, 4); assert.equal(S.v, 10);
});
test('Mulai tanpa karakter, biaya semua kelas sama, dan emas awal pas untuk dua', () => {
  const S = Sim.create(1); assert.equal(S.heroes.length, 0);
  assert.equal(new Set(Object.values(Sim.HEROES).map(h => h.cost)).size, 1);
  assert.ok(Sim.buy(S, 'ksatria', 255, 380)); assert.ok(Sim.buy(S, 'penyihir', 255, 575)); assert.equal(S.gold, 0); assert.equal(Sim.buy(S, 'pemburu', 100, 380), null);
});
test('Simpanan versi 7: yang belum mulai memakai awal baru, yang sudah berjalan tetap', () => {
  const a = duo(1); a.v = 7; a.gold = 80; Sim.refresh(a); assert.deepEqual([a.heroes.length, a.gold, a.v], [0, Sim.COST * 2, 10]);
  const b = duo(1); b.v = 7; b.wave = 3; b.gold = 20; b.heroes[0].free = true; b.heroes[0].spent = 0; b.heroes[1].spent = 50;
  Sim.refresh(b); assert.deepEqual([b.heroes.length, b.gold, b.heroes[0].spent, b.heroes[1].spent], [2, 20, 0, Sim.COST]);
});
// ---- Hitungan mundur gelombang ----
test('Gelombang berikutnya masuk sendiri setelah 20 detik dan musuh lama tetap ada', () => {
  const S = Sim.create(1); S.base = 1e9; run(S, 30); assert.equal(S.wave, 0); // gelombang 1 menunggu tombol
  Sim.startWave(S); run(S, 19.9); assert.equal(S.wave, 1); assert.equal(S.queue.length, 0); const n = S.enemies.length, gold = S.gold; assert.ok(n > 0);
  run(S, 0.2); assert.equal(S.wave, 2); assert.equal(S.gold, gold + 30); assert.ok(S.enemies.length >= n); near(S.next, 20, 0.2);
  assert.equal(Sim.startWave(S), false); run(S, 160); assert.equal(S.wave, 10); assert.equal(S.next, 0);
});
test('Lapangan bersih lebih cepat: jeda dengan hitungan tetap berjalan, hadiah hanya sekali', () => {
  const S = Sim.create(1); Sim.startWave(S); run(S, 2); S.queue = []; S.enemies = []; const gold = S.gold; run(S, 1); assert.equal(S.phase, 'prep'); assert.equal(S.gold, gold + 30);
  run(S, 16.9); assert.equal(S.wave, 1); run(S, 0.3); assert.equal(S.wave, 2); assert.equal(S.phase, 'wave'); assert.equal(S.gold, gold + 30);
});
// ---- HP gate ----
const down = (type = 'ksatria') => { const o = arena(type); o.h.ko = 1; o.h.hp = 0; return o; };
test('Karakter yang pingsan terisi perlahan dan memakai HP gate sebanyak yang terisi', () => {
  const { S, h } = down(); assert.equal(S.base, Sim.GATE_HP);
  run(S, 5); assert.ok(h.ko); near(h.hp, 110, 1); near(S.base, Sim.GATE_HP - h.hp, 1e-6);
  run(S, 5.1); assert.equal(h.ko, 0); assert.equal(h.hp, 220); near(S.base, Sim.GATE_HP - 220, 1e-6);
  run(S, 3); near(S.base, Sim.GATE_HP - 220, 1e-6); // sesudah bangkit tidak memakai HP gate lagi
});
test('Proporsi HP gate bisa diubah buff dan skill pasif, sampai gratis', () => {
  for (const [v, part] of [[-0.4, 0.6], [0.5, 1.5], [-2, 0]]) { const { S, h } = down(); Sim.addEffect(h, { k: 'gateCost', v, t: 99 }); run(S, 10.1); assert.equal(h.ko, 0); near(S.base, Sim.GATE_HP - 220 * part, 1e-6); }
  const { subs, problems } = SkillTree.parse('CLASS: x\nSUBCLASS: y\nBranches: A = z\n[A1] Thrift\nType: passive\nCost: 1\nMax level: 2\nEffect: gate cost -20% / -40%\n[A2] Blessing\nType: active\nCost: 1\nMax level: 1\nEffect: allies gate cost -50% for 8s\nTrigger: cooldown 12s');
  assert.deepEqual(problems, []); const [a, b] = [subs.y.byId.A1.effects[0], subs.y.byId.A2.effects[0]];
  assert.deepEqual([a.stat, a.target, a.values], ['gateCost', 'self', [-0.2, -0.4]]); assert.deepEqual([b.stat, b.target, b.values], ['gateCost', 'ally', [-0.5]]);
  const tree = Sim.tree({ sub: 'commander' }), old = tree.byId.A1; tree.byId.A1 = subs.y.byId.A1;
  try { const o = down(); o.h.sub = 'commander'; o.h.skills = { A1: 9 }; near(Sim.gateCost(o.h), 0.6, 1e-9); } finally { tree.byId.A1 = old; }
  assert.ok(Sim.isBuff({ k: 'gateCost', v: -0.5 }));
  const o = arena('ksatria'); o.h.fx = [{ k: 'gateCost', v: -0.5, t: 30 }, { k: 'atk', v: 0.5, t: 30 }]; while (!o.h.ko) Sim.hit(o.S, o.h, { dmg: 1e6, crit: 0, critDmg: 1, by: 0 }); assert.deepEqual(o.h.fx.map(f => f.k), ['gateCost']); // tetap ada saat pingsan
});
test('Pemulihan menyisakan 1 HP gate; sisanya gratis setelah gelombang selesai', () => {
  const { S, h } = down(); S.base = 51; run(S, 10); assert.ok(h.ko); near(S.base, 1, 1e-6); near(h.hp, 50, 1e-6); assert.equal(S.phase, 'wave');
  S.queue = []; run(S, 9); assert.equal(S.phase, 'prep'); assert.equal(h.ko, 0); near(S.base, 1, 1e-6);
});
test('Musuh yang lolos mengurangi HP gate, dan simpanan lama dikonversi', () => {
  const { S } = arena('ksatria', 60); Sim.spawn(S, 'lendir', 480, Sim.GATE - 5); run(S, 1); assert.equal(S.base, Sim.GATE_HP - 100);
  const o = duo(1); o.v = 8; o.wave = 3; o.base = 15; Sim.refresh(o); assert.equal(o.base, Sim.GATE_HP * 0.75);
});
// ---- Skill tree ----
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
test('Sub class: hanya milik kelasnya, sekali pilih, dan tidak boleh sama dalam satu tim', () => {
  const S = duo(1); S.gold = 9999; const [k, a] = S.heroes;
  assert.equal(Sim.learn(S, k.id, 'A1'), false); // belum punya sub class, belum ada pohon
  assert.equal(Sim.chooseSub(S, k.id, 'warrior'), false);
  assert.ok(Sim.chooseSub(S, k.id, 'commander')); assert.equal(k.maxHp, 253); assert.equal(k.hp, 253); assert.equal(Sim.pullMax(k), 8);
  assert.equal(Sim.chooseSub(S, k.id, 'ghoul king'), false);
  const k2 = Sim.buy(S, 'ksatria', 100, 400);
  assert.equal(Sim.pullMax({ ...k2, sub: 'ghoul king' }), 9);
  assert.equal(Sim.chooseSub(S, k2.id, 'commander'), false); assert.ok(Sim.chooseSub(S, k2.id, 'ghoul king'));
  assert.ok(Sim.chooseSub(S, a.id, 'ranger'));
  Sim.sell(S, k.id); const k3 = Sim.buy(S, 'ksatria', 400, 400); assert.ok(Sim.chooseSub(S, k3.id, 'commander')); // dijual, jadi bebas lagi
});
test('Setiap sub class memakai pohonnya sendiri', () => {
  for (const type of Object.keys(Sim.HEROES)) { const names = Sim.subsOf(type).map(t => Object.values(t.byId).map(s => s.name).join()); assert.equal(new Set(names).size, names.length); }
});
test('Belajar skill: syarat, biaya, larangan, dan level maksimal', () => {
  const { S, h } = arena('ksatria'); S.gold = 9999; Sim.chooseSub(S, h.id, 'commander');
  assert.equal(Sim.learn(S, h.id, 'C2'), false);
  assert.ok(Sim.learn(S, h.id, 'C1')); assert.equal(S.gold, 9999 - Sim.POINT); assert.equal(Sim.learn(S, h.id, 'C2'), false);
  assert.ok(Sim.learn(S, h.id, 'C1')); assert.ok(Sim.learn(S, h.id, 'C2')); assert.ok(Sim.learn(S, h.id, 'C1')); assert.equal(Sim.learn(S, h.id, 'C1'), false);
  assert.ok(Sim.learn(S, h.id, 'D1')); assert.equal(h.maxHp, Math.round(220 * 1.15 * 1.1)); assert.equal(h.hp, h.maxHp); assert.match(Sim.blocked(S, h, 'D2'), /Cannot combine/);
  S.gold = 0; assert.equal(Sim.blocked(S, h, 'B1'), Sim.NO_GOLD);
});
test('Setiap skill aktif di semua sub class benar-benar aktif dalam pertarungan', () => {
  for (const type of Object.keys(Sim.HEROES)) for (const sub of Sim.subsOf(type)) for (const s of Object.values(sub.byId).filter(s => s.active)) {
    const { S, h } = arena(type); Sim.spawn(S, 'pelari', h.x, h.y - 50); const e = S.enemies[0];
    const low = s.trigger.on !== 'hp' ? 9e5 : type === 'pemburu' ? 5e5 : 3e5;
    e.hp = e.maxHp = 1e9; Sim.buy(S, 'ksatria', 470, 480); h.sub = sub.key; h.skills = { [s.id]: s.max }; h.maxHp = 1e6; h.hp = low;
    const on = s.trigger.on; if (on === 'hilang') h.counts = { [s.id]: s.trigger.every }; if (on === 'bunuh') e.hp = 1; if (type === 'penyihir') { Sim.spawn(S, 'raksasa', h.x + 30, h.y - 50); S.enemies[1].hp = S.enemies[1].maxHp = 1e9; } if (on === 'mati') h.hp = 1;
    const ally = S.heroes[1]; ally.maxHp = 5000; ally.hp = 2000; ally.cool = 1e9;
    let seen = false; run(S, 30, () => { if (on !== 'mati') h.hp = low; seen = seen || !!(h.casts && h.casts[s.id]); });
    assert.ok(seen, `${sub.name} ${s.id}`);
  }
});
test('Buff tarikan menambah tarikan sementara', () => {
  const { S, h } = arena('ksatria'); Sim.addEffect(h, { k: 'pull', v: 3, t: 1 }); assert.equal(Sim.pullMax(h), 11); run(S, 1.1); assert.equal(Sim.pullMax(h), 8);
});
test('Simpanan sebelum sub class: emas skill kembali dan karakter berlebih dijual penuh', () => {
  const S = duo(1); S.v = 4; S.wave = 1; S.gold = 0; for (const h of S.heroes) delete h.sub;
  const a = S.heroes[1]; a.free = true; a.skills = { A1: 2 }; a.spent = 80;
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
// ---- Cooldown ----
test('Cooldown: siap di awal, terhitung mundur, tetap berjalan saat pingsan, dan tidak terpakai tanpa sasaran', () => {
  const { S, h, e } = close('warrior', { B2: 1 }, []); run(S, 1); assert.equal(Sim.skillStatus(h)[0].left, 0); assert.ok(!h.casts);
  foe(S, h.x, h.y - 30); run(S, 0.1); assert.equal(h.casts.B2, 1); const s = Sim.skillStatus(h)[0]; assert.equal(s.total, 12); near(s.left, 12, 0.2);
  run(S, 3); near(Sim.skillStatus(h)[0].left, 9, 0.2); h.ko = 1; h.hp = 0; run(S, 3); near(Sim.skillStatus(h)[0].left, 6, 0.2);
  run(S, 7.5); assert.equal(h.casts.B2, 2);
});
test('Skill dengan hitungan serangan memakai hitungan, bukan cooldown', () => {
  const { S, h } = close('warrior', { A2: 1 }); run(S, 2.2); const s = Sim.skillStatus(h)[0]; assert.equal(s.total, undefined); assert.equal(s.every, 4); assert.equal(s.count, 3);
});
// ---- Skill jarak dekat ----
// Karakter jarak dekat ber-HP tetap dengan musuh diam dan tidak menyerang di sekitarnya.
function foe(S, x, y, type = 'lendir') { Sim.spawn(S, type, x, y); const e = S.enemies[S.enemies.length - 1]; e.hp = e.maxHp = 1e7; e.fx = [{ k: 'stun', v: -1, t: 1e6, id: 'uji' }]; return e; }
function close(sub, skills, spots = [[255, 400]], type = 'pemburu') {
  const { S, h } = arena(type, 255, 425); h.sub = sub; h.skills = skills; h.maxHp = h.hp = Sim.def(h).hp;
  return { S, h, e: spots.map(([x, y]) => foe(S, x, y)) };
}
const fxOf = (u, id) => (u.fx || []).find(f => f.id === id);
const spread = [[255, 400], [285, 380], [225, 380], [255, 350], [310, 410]];
test('Bonus Fighter: dmg reduction, HP, lifesteal, dodge, crit', () => {
  const d = (sub, skills = {}) => Sim.def({ type: 'pemburu', sub, skills });
  near(d('warrior').taken, 0.95, 1e-9); near(d('warrior', { C1: 2 }).taken, 0.85, 1e-9); near(d('warrior', { A1: 3 }).dmg, 26 * 1.1 * 1.3, 1e-6);
  assert.equal(d('vampire lord').hp, 156); near(d('vampire lord').lifesteal, 0.05, 1e-9); near(d('witch', { C1: 2 }).dodge, 0.3, 1e-9); near(d('nightshade', { C1: 2 }).crit, 0.4, 1e-9); near(d('nightshade', { B1: 2 }).speed, 88 * 1.2, 1e-6);
});
test('Lifesteal memulihkan bagian dari dmg yang benar-benar diberikan', () => {
  const { S, h, e } = close('vampire lord', {}); h.hp = 50; Sim.hit(S, e[0], { dmg: 200, crit: 0, critDmg: 1, by: h.id }); near(h.hp, 60, 0.01);
  e[0].hp = 10; Sim.hit(S, e[0], { dmg: 200, crit: 0, critDmg: 1, by: h.id }); near(h.hp, 60.5, 0.01);
});
test('Sword Judgment kena 2 musuh terdekat; Orbiting Swords melukai sekitar; Sword Wave menembus barisan', () => {
  const a = close('warrior', { A2: 1 }, spread); a.h.counts = { A2: 3 }; run(a.S, 0.05); assert.equal(a.e.filter(e => lostHp(e) > 0).length, 2);
  const b = close('warrior', { B2: 2 }, spread.slice(0, 3)); b.h.cool = 99; run(b.S, 5.5); const per = 2 * (0.3 * 26 * 1.1 + 0.02 * b.h.maxHp); near(lostHp(b.e[1]), per * 5, per);
  const c = close('warrior', { D2: 2 }, [[255, 400], [255, 300], [255, 150]]); run(c.S, 12); assert.ok(c.e.every(e => lostHp(e) > 0));
});
test('Retaliation Armor membalas, Holy Shield menahan 4 serangan setelah terkena 10', () => {
  const { S, h, e } = close('warrior', { C1: 2, C2: 1 }); h.hp = h.maxHp = 1000; h.retreat = false;
  const slap = () => Sim.hit(S, h, { dmg: 10, crit: 0, critDmg: 1, by: e[0].id }); const dodge = () => { S.fx = []; slap(); return S.fx.some(f => f.k === 'dodge'); };
  let n = 0; while (n < 10) { const b = lostHp(e[0]); if (!dodge()) { n++; assert.ok(lostHp(e[0]) - b >= 30); } }
  assert.equal(h.guard.left, 4); const hp = h.hp; n = 0; while (n < 4) if (!dodge()) n++; assert.equal(h.hp, hp); while (dodge()); assert.ok(h.hp < hp);
});
test('Blood Pool melemahkan, Blood Energy meledak, Crimson Nova tiap 25% HP hilang', () => {
  const a = close('vampire lord', { A2: 2 }, spread); a.h.counts = { A2: 4 }; run(a.S, 1); assert.ok(a.e.every(e => Math.abs(Sim.mult(e, 'atk') - 0.75) < 0.01 && lostHp(e) > 0)); a.h.cool = 99; run(a.S, 5.5); assert.equal(a.S.fires.length, 0);
  const b = close('vampire lord', { B2: 2 }, spread); run(b.S, 0.5); assert.ok(b.e.filter(e => lostHp(e) > 0).length >= 2);
  const c = close('vampire lord', { D2: 1 }, spread); c.h.maxHp = c.h.hp = 1000; const cut = n => { let hp = c.h.hp; while (c.h.hp === hp) Sim.hit(c.S, c.h, { dmg: n, crit: 0, critDmg: 1, by: 0 }); };
  cut(200); run(c.S, 0.1); assert.ok(!c.h.casts); cut(60); run(c.S, 0.1); assert.equal(c.h.casts.D2, 1); assert.ok(c.e.every(e => lostHp(e) > 0));
});
test('Shared Blood menyembuhkan teman; Bloodlust menumpuk sampai 10', () => {
  const a = close('vampire lord', { C1: 2 }); const k = Sim.buy(a.S, 'ksatria', 60, 480); k.hp = 50; run(a.S, 0.05); near(k.hp, 50 + 2.6, 0.1);
  const b = close('vampire lord', { D1: 2 }); b.h.maxHp = b.h.hp = 1e5; run(b.S, 15); near(fxOf(b.h, 'rage').v, 0.6, 1e-6); near(b.h.fx.find(f => f.id === 'rage' && f.k === 'aspd').v, 0.4, 1e-6);
});
test('Kelelawar: maksimal 3, bisa menyerang musuh terbang, hilang setelah 15 detik', () => {
  const { S, h } = close('vampire lord', { C2: 2 }); foe(S, 200, 300, 'kelelawar'); let most = 0; run(S, 25, () => { most = Math.max(most, S.minions.length); }); assert.equal(most, 3);
  assert.equal(S.minions[0].maxHp, Math.round(h.maxHp * 0.3)); const s = Sim.create(1); assert.equal(s.minions.length, 0);
  const m = { ...S.minions[0], t: 0.1 }; S.minions = [m]; h.ko = 1; h.hp = 0; run(S, 0.2); assert.equal(S.minions.length, 0);
});
test('Klon Witch menarik musuh dan bisa dikalahkan', () => {
  const { S, h } = close('witch', { A2: 2 }); run(S, 0.1); assert.equal(S.minions.length, 2); const m = S.minions[0]; near(m.stat.dmg, Sim.def(h).dmg * 0.3, 0.01);
  Sim.spawn(S, 'raksasa', m.x, m.y - 40); const e = S.enemies[1]; h.hide = 99; run(S, 0.1); assert.ok(S.minions.some(m => m.id === e.held)); run(S, 7); assert.ok(S.minions.length < 2 || S.minions.some(m => m.hp < m.maxHp));
  const i = close('witch', { A1: 1 }); run(i.S, 4.2); assert.equal(i.S.minions.length, 1); run(i.S, 0); assert.ok(i.S.minions[0].t <= 5);
});
test('Flash Ambush, Shadow Strike, dan Assassinate berpindah ke musuh jauh', () => {
  for (const [sub, id] of [['witch', 'B2'], ['specter', 'B2'], ['nightshade', 'D2']]) { const { S, h, e } = close(sub, { [id]: 1 }, [[60, 260]]); foe(S, 400, 100); run(S, 0.1); assert.ok(Math.hypot(h.x - 60, h.y - 260) < 40, sub); run(S, 1); assert.ok(lostHp(e[0]) > 0); }
});
test('Phantom memperkuat Witch saat terkena serangan; Magic Ring kena sekali per musuh', () => {
  const a = close('witch', { C2: 2 }); a.h.hp = 60; while (!a.h.casts) Sim.hit(a.S, a.h, { dmg: 1, crit: 0, critDmg: 1, by: a.e[0].id }); near(Sim.mult(a.h, 'atk'), 2, 1e-9); near(Sim.plus(a.h, 'dodge'), 0.5, 1e-9); near(Sim.mult(a.h, 'speed'), 2, 1e-9); assert.ok(a.h.hp > 60);
  const b = close('witch', { D2: 2 }, [[255, 390], [330, 425], [180, 425], [255, 500]]); b.h.cool = 99; run(b.S, 1.5); assert.ok(b.e.every(e => lostHp(e) > 0)); assert.ok(b.e.every(e => lostHp(e) < 26 * 1.1 * 1.2 * 2 + 1));
});
test('Specter: Soul Harvest sampai pingsan, Soul Drain, Touch of Death, Wraith', () => {
  const a = close('specter', { A1: 2, D2: 2 }, []); for (let i = 0; i < 3; i++) { const e = foe(a.S, 255, 400); e.hp = 1; Sim.hit(a.S, e, { dmg: 9, crit: 0, critDmg: 1, by: a.h.id }); }
  near(fxOf(a.h, 'soul').v, 0.03, 1e-9); assert.equal(a.S.minions.length, 2); const far = foe(a.S, 300, 300); a.h.hide = 9; run(a.S, 3); assert.ok(lostHp(far) > 0);
  a.h.hide = 0; while (!a.h.ko) Sim.hit(a.S, a.h, { dmg: 1e6, crit: 0, critDmg: 1, by: 0 }); assert.ok(!fxOf(a.h, 'soul'));
  const b = close('specter', { A2: 1 }, spread); b.h.hp = 60; run(b.S, 3.2); assert.ok(b.e.every(e => lostHp(e) > 0)); assert.ok(b.h.hp > 60);
  const c = close('specter', { D1: 2 }); c.e[0].hp = 2e6; Sim.hit(c.S, c.e[0], { dmg: 100, crit: 0, critDmg: 1, by: c.h.id }); assert.equal(c.e[0].hp, 2e6 - 130);
});
test('Possess: Specter masuk ke teman, tidak bisa kena, lalu keluar di dekatnya', () => {
  const { S, h } = close('specter', { C2: 2 }); const k = Sim.buy(S, 'ksatria', 60, 480); h.hp = 50; h.counts = { C2: 0.8 }; run(S, 0.1);
  assert.equal(h.into, k.id); near(Sim.mult(k, 'atk'), 2, 1e-9); near(h.hp, 50 + 0.4 * h.maxHp, 1); const hp = h.hp; Sim.hit(S, h, { dmg: 50, crit: 0, critDmg: 1, by: 0 }); assert.equal(h.hp, hp);
  run(S, 10); assert.ok(!(h.hide > 0) && !h.into);
});
test('Nightshade: racun, Smoke Bomb, Decoy, dan Flicker', () => {
  const a = close('nightshade', { A1: 2 }); let sick = false; run(a.S, 20, () => { sick = sick || !!a.e[0].poison; }); assert.ok(sick);
  const b = close('nightshade', { A2: 2 }, spread); const k = Sim.buy(b.S, 'ksatria', 300, 440); run(b.S, 0.1); near(Sim.plus(b.h, 'dodge'), 0.4, 1e-9); near(Sim.plus(k, 'dodge'), 0.4, 1e-9);
  const c = close('nightshade', { B2: 1 }); c.e[0].held = c.h.id; const y = c.h.y; while (!c.S.minions.length) Sim.hit(c.S, c.h, { dmg: 1, crit: 0, critDmg: 1, by: c.e[0].id }); assert.ok(c.h.y > y + 40); assert.equal(c.e[0].held, c.S.minions[0].id); assert.equal(Sim.pullMax(c.S.minions[0]), 6);
  const d = close('nightshade', { C2: 2 }, spread); d.h.cool = 99; run(d.S, 0.1); assert.ok(d.h.hide > 0); run(d.S, 1.3); assert.ok(!(d.h.hide > 0)); assert.ok(d.e.filter(e => lostHp(e) > 20).length >= 4);
});
const guard = (sub, skills, spots) => close(sub, skills, spots, 'ksatria');
test('Commander: menyembuhkan, melindungi, memperkuat, dan memanggil prajurit', () => {
  const team = skills => { const o = guard('commander', skills); const f = Sim.buy(o.S, 'pemburu', 60, 480); f.hp = 60; return { ...o, f }; };
  const a = team({ A1: 2 }); run(a.S, 4.5); near(a.f.hp, 60 + 0.05 * a.h.maxHp, 0.5); const b = team({ A2: 1 }); run(b.S, 0.05); near(b.f.hp, 60 + 0.08 * b.h.maxHp, 0.5); near(Sim.mult(b.f, 'speed'), 1.5, 1e-9);
  const c = team({ B2: 2 }); run(c.S, 0.05); near(Sim.mult(c.f, 'taken'), 0.8, 1e-9); assert.equal(c.f.shield.n, Math.round(0.15 * c.h.maxHp)); let n = c.f.shield.n; while (c.f.shield && c.f.shield.n === n) Sim.hit(c.S, c.f, { dmg: 10, crit: 0, critDmg: 1, by: 0 }); assert.equal(c.f.hp, 60); assert.equal(c.f.shield.n, n - 8);
  const d = team({ C2: 2 }); run(d.S, 0.05); near(Sim.mult(d.f, 'aspd'), 1.5, 1e-9);
  const e = team({ D2: 2 }); run(e.S, 80); assert.equal(e.S.minions.length, 4); assert.ok(e.S.minions.every(m => m.y >= Sim.limit('ksatria'))); Sim.sell(e.S, e.h.id); assert.equal(e.S.minions.length, 0);
});
test('Ghoul King: ghoul, Soul Eater, Rise Again, Wrath, Rampage, dan sabit', () => {
  const a = guard('ghoul king', { A1: 2 }); run(a.S, 30); assert.equal(a.S.minions.length, 4);
  const b = guard('ghoul king', { B1: 1, B2: 2 }), full = b.h.maxHp; for (let i = 0; i < 20; i++) { const e = foe(b.S, 400, 100); e.hp = 1; Sim.hit(b.S, e, { dmg: 9, crit: 0, critDmg: 1, by: 0 }); } assert.equal(b.h.maxHp, Math.round(full * 1.15));
  while (!b.h.rise) Sim.hit(b.S, b.h, { dmg: 1e6, crit: 0, critDmg: 1, by: 0 }); assert.equal(b.h.ko, 0); assert.equal(b.S.minions.length, 4); run(b.S, 19); assert.ok(b.h.hide > 0); run(b.S, 1.1); assert.ok(!b.h.rise); near(b.h.hp, b.h.maxHp, 1);
  while (!b.h.ko) Sim.hit(b.S, b.h, { dmg: 1e6, crit: 0, critDmg: 1, by: 0 }); assert.equal(b.h.maxHp, full); // cooldown 90 detik belum selesai
  const c = guard('ghoul king', { C1: 2, C2: 1 }, [[255, 300]]); c.h.hp = c.h.maxHp = 1000; let hp; do { hp = c.h.hp; Sim.hit(c.S, c.h, { dmg: 410, crit: 0, critDmg: 1, by: 0 }); } while (c.h.hp === hp); near(fxOf(c.h, 'wrath').v, 0.4, 1e-9);
  const bat = foe(c.S, 255, 280, 'kelelawar'); run(c.S, 0.05); const y = c.h.y; run(c.S, 1.5); assert.ok(c.h.rampage); assert.ok(lostHp(c.e[0]) + lostHp(bat) > 0); assert.equal(c.h.y, y);
  const d = guard('ghoul king', { D2: 1 }, [[255, 400], [255, 320]]); d.h.cool = 99; run(d.S, 2.5); const one = 0.8 * 11 + 0.03 * d.h.maxHp; assert.ok(lostHp(d.e[1]) >= Math.floor(one) * 2); assert.equal(d.S.shots.length, 0);
});
test('Abyss Lord: gempa, serapan, gema, imp, kulit membara, dan meteor', () => {
  const a = guard('abyss lord', { A2: 2 }, spread); a.h.counts = { A2: 4 }; run(a.S, 0.05); assert.ok(a.e.every(e => lostHp(e) > 0 && Math.abs(Sim.mult(e, 'aspd') - 0.5) < 1e-9));
  const b = guard('abyss lord', { B1: 2 }); run(b.S, 25); near(fxOf(b.h, 'absorb').v, 0.4, 1e-9); near(Sim.mult(b.h, 'taken'), 0.9, 1e-9);
  const c = guard('abyss lord', { B2: 2 }, [[255, 400], [60, 100], [450, 100]]); let stun = false; run(c.S, 60, () => { stun = stun || c.e.some(e => e.fx.some(f => f.k === 'stun' && !f.id)); }); assert.ok(c.e.every(e => lostHp(e) > 0)); assert.ok(stun);
  const d = guard('abyss lord', { C2: 2 }); run(d.S, 0.05); assert.equal(d.S.minions.length, 4); d.h.hp = 100; const m = d.S.minions[0]; while (!m.ko) Sim.hit(d.S, m, { dmg: 1e6, crit: 0, critDmg: 1, by: 0 }); near(d.h.hp, 100 + 0.06 * d.h.maxHp, 0.5);
  const e = guard('abyss lord', { D1: 2, D2: 2 }, spread); e.h.counts = { D2: 4 }; run(e.S, 0.05); assert.equal(e.S.fx.filter(f => f.k === 'smite').length, 5);
});
// ---- Skill Mage ----
function mage(sub, skills, spots = [[255, 400]]) {
  const { S, h } = arena('penyihir', 255, 575); h.sub = sub; h.skills = skills; h.maxHp = h.hp = Sim.def(h).hp;
  return { S, h, e: spots.map(([x, y]) => foe(S, x, y)) };
}
const pack = [[255, 400], [320, 390], [190, 390], [255, 320], [330, 310], [180, 310], [255, 240]], hurt = o => o.e.filter(e => lostHp(e) > 0).length;
const ready = (o, id, n) => { o.h.counts = { [id]: n - 1 }; return o; };
test('Bonus Mage: jangkauan datar, target, HP, regen, dan penyembuhan', () => {
  const d = (sub, skills = {}) => Sim.def({ type: 'penyihir', sub, skills });
  assert.equal(d('pyromancer').range, 390); assert.equal(d('lich').range, 440); assert.equal(d('archmage').targets, 2); near(d('bishop', { D1: 2 }).healing, 0.3, 1e-9); near(d('frost mage', { C1: 2 }).taken, 0.9, 1e-9); near(d('frost mage').dmg, 23.1, 1e-6);
  const o = mage('druid', {}, []); o.h.hp = 20; run(o.S, 10); near(o.h.hp, 20 + 0.02 * o.h.maxHp, 0.05);
  const a = mage('archmage', {}, [[255, 400], [150, 300]]); run(a.S, 1.2); assert.equal(hurt(a), 2);
});
test('Pyromancer: aspd -50%, luas ledakan 2x, semua yang kena mendapat dmg penuh, ditambah Great Fireball', () => {
  const d = Sim.def({ type: 'penyihir', sub: 'pyromancer', skills: {} }); near(d.aspd, 0.53 * 0.5, 1e-9); near((d.splash / Sim.HEROES.penyihir.splash) ** 2, 2, 0.02);
  for (const [skills, part] of [[{}, 1], [{ B1: 1 }, 1.5], [{ B1: 2 }, 2]]) {
    const o = mage('pyromancer', skills, [[255, 400], [315, 400], [410, 400]]); o.h.fx = [{ k: 'crit', v: -1, t: 99 }]; run(o.S, 0.9);
    assert.deepEqual(o.e.map(e => Math.abs(lostHp(e) - 24.15 * part) <= 1), [true, true, false]);
  }
});
test('Flame Lance: pasif, 60% tiap serangan, tombaknya tambahan, dan 4 level', () => {
  const s = Sim.tree({ sub: 'pyromancer' }).byId.A2; assert.equal(s.max, 4); assert.equal(s.active, false);
  const swing = o => { o.h.cool = 0; o.S.shots = []; run(o.S, 0.02); return o.S.shots.filter(s => s.k === 'api'); };
  for (const [level, count, pierce, dmg] of [[1, 3, 3, 0.8], [2, 5, 3, 1.2], [3, 5, 5, 1.2], [4, 5, 7, 1.2]]) {
    const o = mage('pyromancer', { A2: level }, pack); let l = []; for (let i = 0; i < 30 && !l.length; i++) l = swing(o);
    assert.equal(l.length, count); assert.equal(o.S.shots.length, count + 1); assert.ok(l.every(s => s.max === pierce)); near(l[0].a.dmg, 24.15 * dmg, 0.01);
    assert.equal(new Set(l.map(s => s.dx.toFixed(3))).size, count);
  }
  const o = mage('pyromancer', { A2: 1 }); let n = 0; for (let i = 0; i < 500; i++) if (swing(o).length) n++; near(n / 500, 0.6, 0.07);
});
test('Pyromancer: terbakar, tombak api, ledakan, ledakan berantai, hujan bola api, dan pingsan', () => {
  let o = mage('pyromancer', { A1: 2 }), burnt = false; run(o.S, 20, () => { burnt = burnt || !!o.e[0].burn; }); assert.ok(burnt);
  o = mage('pyromancer', { B2: 1 }, [[255, 400], [310, 400]]); o.e[0].hp = 1; o.e[0].fx = []; run(o.S, 1.2); assert.equal(o.h.casts.B2, 1); assert.equal(Sim.blocked({ gold: 1e4 }, { ...o.h, skills: { A1: 1, A2: 1, B1: 1 } }, 'B2'), '');
  o = mage('pyromancer', { C2: 2 }, pack); run(o.S, 0.02); assert.equal(o.S.shots.length, 6);
  o = mage('pyromancer', { D2: 2 }, pack); o.e.forEach(e => { e.fx = [{ k: 'root', v: -1, t: 99, id: 'uji' }]; }); run(o.S, 0.05); assert.ok(o.e[0].fx.some(f => f.k === 'stun')); assert.ok(lostHp(o.e[0]) >= Math.floor(21 * 1.15 * 3.75));
});
test('Archmage: misil tambahan, salvo, pecahan es, misil api, dan petir berantai', () => {
  let o = mage('archmage', { A1: 2 }, pack); run(o.S, 0.02); assert.equal(o.S.shots.length, 4);
  o = mage('archmage', { B1: 2 }); run(o.S, 1.2); near(Sim.mult(o.e[0], 'speed'), 0.7, 1e-9);
  o = ready(mage('archmage', { B2: 2 }, pack), 'B2', 4); run(o.S, 1.6); assert.equal(hurt(o), 7);
  o = ready(mage('archmage', { C2: 2 }), 'C2', 4); run(o.S, 1.2); assert.ok(o.e[0].burn);
  o = ready(mage('archmage', { D2: 1 }, pack), 'D2', 4); run(o.S, 0.02); assert.equal(hurt(o), 3);
});
test('Lich: lesu, denyut, fokus, sinar, tengkorak, panen, dan sinar belah', () => {
  let o = mage('lich', { A1: 2, A2: 2 }, [[255, 450], [255, 300], [255, 200]]); run(o.S, 1.6); near(Sim.mult(o.e[0], 'aspd'), 0.8, 1e-9); assert.ok(o.e.every(e => Math.abs(Sim.mult(e, 'speed') - 0.5) < 1e-9));
  o = mage('lich', { B1: 2 }, [[255, 400], [100, 300]]); run(o.S, 25); near(fxOf(o.h, 'aim').v, 0.4, 1e-9); o.S.enemies = o.S.enemies.filter(e => e.id !== o.h.aim); run(o.S, 2.2); assert.ok(!fxOf(o.h, 'aim') || fxOf(o.h, 'aim').v < 0.1);
  o = mage('lich', { B2: 1 }); o.e[0].fx = []; run(o.S, 0.05); const y = o.e[0].y; run(o.S, 1.8); assert.equal(o.e[0].y, y); assert.equal(o.h.drain.ids.length, 1); run(o.S, 0.4); assert.ok(o.e[0].y > y);
  o = mage('lich', { C2: 2 }); run(o.S, 11); assert.equal(o.S.minions.length, 2); assert.ok(o.S.minions[0].y < 520); // berjalan maju ke musuh
  o = mage('lich', { D1: 2 }); o.e[0].hp = 1e6; let crit = 0; for (let i = 0; i < 2000; i++) { o.S.fx = []; Sim.hit(o.S, o.e[0], { dmg: 1, crit: 0.1, critDmg: 2, by: o.h.id }); if (o.S.fx[0].crit) crit++; } near(crit / 2000, 0.4, 0.04);
  o = mage('lich', { D2: 2 }, [[255, 400], [330, 400], [180, 400]]); run(o.S, 1); assert.equal(hurt(o), 3);
});
test('Frost Mage: pecahan, udara dingin, angin, dinding, dan tombak', () => {
  let o = mage('frost mage', { A1: 2 }, [[255, 400], [340, 380], [170, 380], [255, 260]]); run(o.S, 1.2); assert.equal(hurt(o), 3);
  o = ready(mage('frost mage', { A2: 2 }, pack), 'A2', 4); run(o.S, 1.6); assert.equal(hurt(o), 7);
  o = mage('frost mage', { B1: 2 }); const d = () => { const b = o.e[0].hp; Sim.hit(o.S, o.e[0], { dmg: 100, crit: 0, critDmg: 1, by: o.h.id }); return b - o.e[0].hp; }; assert.equal(d(), 100); Sim.addEffect(o.e[0], { k: 'speed', v: -0.1, t: 9 }); assert.equal(d(), 120);
  o = mage('frost mage', { B2: 1 }); foe(o.S, 270, 390, 'kelelawar'); run(o.S, 8); assert.ok(lostHp(o.S.enemies[1]) > 21 * 1.1 * 0.4 * 6);
  o = mage('frost mage', { C2: 1 }); o.e[0].fx = []; o.h.cool = 99; run(o.S, 0.05); if (!o.S.fires) { o.h.cool = 0; run(o.S, 0.05); } const wall = o.S.fires[0]; run(o.S, 2.8); assert.ok(o.e[0].y <= wall.y - 8); run(o.S, 0.3); assert.ok(o.e[0].fx.some(f => f.k === 'freeze')); run(o.S, 2); assert.ok(o.e[0].y > wall.y - 8);
  o = ready(mage('frost mage', { D2: 1 }, [[255, 450], [255, 380], [255, 300], [255, 200]]), 'D2', 3); run(o.S, 1.3); assert.equal(hurt(o), 4);
});
test('Druid: akar, zirah duri, tanaman, dan tornado', () => {
  let o = mage('druid', { A2: 2 }), pin = false; o.S.enemies[0].fx = []; run(o.S, 40, () => { o.e[0].y = 400; pin = pin || o.e[0].fx.some(f => f.k === 'root'); }); assert.ok(pin); assert.ok(lostHp(o.e[0]) > 100);
  o = mage('druid', { B1: 2, B2: 2 }); const k = Sim.buy(o.S, 'ksatria', 60, 480); k.hp = 100; run(o.S, 0.05); near(k.hp, 100 + 0.08 * o.h.maxHp * 1.2, 0.05); assert.equal(k.shield.n, Math.round(0.15 * o.h.maxHp));
  const near1 = foe(o.S, 60, 440), before = lostHp(near1); while (lostHp(near1) === before) Sim.hit(o.S, k, { dmg: 1, crit: 0, critDmg: 1, by: near1.id }); near(lostHp(near1) - before, 21 * 0.6, 4);
  o = mage('druid', { C1: 2 }); run(o.S, 21); assert.equal(o.S.minions.filter(m => m.kind === 'tanaman').length, 1);
  o = mage('druid', { C2: 2 }); const f = Sim.buy(o.S, 'ksatria', 60, 480); run(o.S, 0.05); assert.equal(o.S.minions.length, 3); f.hp = 100; const m = o.S.minions[0]; while (!m.ko) Sim.hit(o.S, m, { dmg: 1e6, crit: 0, critDmg: 1, by: 0 }); near(f.hp, 100 + 0.02 * o.h.maxHp, 0.01);
  o = mage('druid', { D2: 1 }, [[255, 400], [120, 380]]); o.h.cool = 99; o.h.target = o.e[0].id; run(o.S, 3.2); assert.ok(lostHp(o.e[0]) >= 21 * 0.8 * 2); assert.equal(o.S.minions.length, 0);
});
test('Alchemist: ramuan api, beku, penyembuh, dan slime', () => {
  let o = mage('alchemist', { A2: 2 }); run(o.S, 2); assert.equal(o.S.fires.length, 1); run(o.S, 4.5); assert.equal(o.S.fires.length, 0);
  o = mage('alchemist', { B1: 2 }); o.e[0].fx = []; let cold = false; run(o.S, 200, () => { o.e[0].y = 400; cold = cold || o.e[0].fx.some(f => f.k === 'freeze'); }); assert.ok(cold);
  o = mage('alchemist', { B2: 1 }); run(o.S, 1.2); near(Sim.mult(o.e[0], 'speed'), 0.7, 1e-9);
  o = mage('alchemist', { C1: 2, C2: 1 }); const k = Sim.buy(o.S, 'ksatria', 60, 480); k.hp = 100; run(o.S, 0.05); near(k.hp, 100 + 23.1 * 1.2, 0.1); run(o.S, 24); near(fxOf(k, 'potion').v, 0.3, 1e-9);
  o = mage('alchemist', { D2: 2 }); run(o.S, 11); assert.equal(o.S.minions.length, 2); assert.equal(Sim.pullMax(o.S.minions[0]), 4);
});
test('Bishop: petir, pelemah, tanah suci, konsekrasi, dan energi penyembuh', () => {
  let o = ready(mage('bishop', { A2: 2, B1: 2 }, [[255, 400], [120, 380]]), 'A2', 3); run(o.S, 0.02); assert.equal(hurt(o), 2); run(o.S, 1); near(Sim.mult(o.e[0], 'atk'), 0.75, 1e-9);
  o = mage('bishop', { B2: 2 }); const k = Sim.buy(o.S, 'ksatria', 255, 440); k.hp = 100; o.h.cool = 99; o.h.target = o.e[0].id; run(o.S, 4); assert.ok(k.hp > 100 + 23.1 * 0.2 * 3); near(Sim.mult(o.e[0], 'aspd'), 0.75, 1e-9);
  o = mage('bishop', { C2: 1 }); const a = Sim.buy(o.S, 'ksatria', 60, 480); run(o.S, 0.1); assert.ok(!o.h.casts); a.hp = 150; run(o.S, 0.05); near(a.hp, 150 + 0.15 * o.h.maxHp, 0.1); near(o.h.hp, 0.9 * o.h.maxHp, 0.1); near(Sim.mult(a, 'atk'), 1.3, 1e-9);
  o = ready(mage('bishop', { D2: 1 }, [[90, 450], [400, 300]]), 'D2', 3); const b = Sim.buy(o.S, 'ksatria', 60, 480); b.hp = 100; run(o.S, 0.02); near(b.hp, 100 + 23.1 * 0.6, 0.1); assert.ok(lostHp(o.e[0]) > 0); assert.equal(lostHp(o.e[1]), 0);
  o = mage('bishop', {}); const c = Sim.buy(o.S, 'ksatria', 60, 480); c.hp = 100; o.e[0].hp = 1; run(o.S, 1); near(c.hp, 100 + 23.1 * 0.3, 0.1);
});
test('Panggilan ikut tersimpan di tengah gelombang dan hasilnya sama setelah dimuat', () => {
  const { S } = guard('abyss lord', { C2: 2 }); run(S, 1); const b = JSON.parse(JSON.stringify(S)); run(S, 4); run(b, 4); assert.deepEqual(JSON.parse(JSON.stringify(S)), JSON.parse(JSON.stringify(b)));
});
test('Keseimbangan: campuran menang, dua karakter saja kalah', () => {
  const mix = [1, 2, 3].map(s => play(['ksatria', 'pemanah', 'penyihir', 'pemburu'], s).phase);
  assert.ok(mix.filter(p => p === 'won').length >= 2);
  assert.equal(play(['ksatria', 'pemanah'], 1).phase, 'lost');
});
