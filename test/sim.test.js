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
  Sim.spawn(S, 'raksasa', 60, y - 40); const e = S.enemies[0]; e.near = true; run(S, 1.5); assert.ok(e.y < y); assert.equal(h.y, 500); assert.equal(h.x, 180);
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
test('Tidak ada karakter yang melewati batas majunya selama satu permainan penuh', () => {
  const S = duo(3); S.gold = 9999; S.base = 1e9;
  for (const [t, x, y] of [['pemburu', 90, 300], ['penyihir', 90, 575]]) assert.ok(Sim.buy(S, t, x, y));
  const top = {};
  while (S.phase !== 'won') {
    if (S.phase === 'prep') Sim.startWave(S);
    Sim.closeShop(S); Sim.step(S, 1 / 60);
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
    let bitten = false; run(S, 6, () => { bitten = bitten || h.hp < 1e6; }); assert.ok(bitten, type); assert.ok(e.hp < 1e6, type);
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
  Sim.refresh(S); assert.equal(S.gold, 10 + 7 * 95); assert.equal(S.heroes.length, 0); assert.equal(S.wave, 4); assert.equal(S.v, 11);
});
test('Mulai tanpa karakter, biaya semua kelas sama, dan emas awal pas untuk dua', () => {
  const S = Sim.create(1); assert.equal(S.heroes.length, 0);
  assert.equal(new Set(Object.values(Sim.HEROES).map(h => h.cost)).size, 1);
  assert.ok(Sim.buy(S, 'ksatria', 255, 380)); assert.ok(Sim.buy(S, 'penyihir', 255, 575)); assert.equal(S.gold, 0); assert.equal(Sim.buy(S, 'pemburu', 100, 380), null);
});
test('Simpanan versi 7: yang belum mulai memakai awal baru, yang sudah berjalan tetap', () => {
  const a = duo(1); a.v = 7; a.gold = 80; Sim.refresh(a); assert.deepEqual([a.heroes.length, a.gold, a.v], [0, Sim.COST * 2, 11]);
  const b = duo(1); b.v = 7; b.wave = 3; b.gold = 20; b.heroes[0].free = true; b.heroes[0].spent = 0; b.heroes[1].spent = 50;
  Sim.refresh(b); assert.deepEqual([b.heroes.length, b.gold, b.heroes[0].spent, b.heroes[1].spent], [2, 20, 0, Sim.COST]);
});
// ---- Hitungan mundur gelombang ----
test('Gelombang berikutnya masuk sendiri setelah 30 detik dan musuh lama tetap ada', () => {
  const S = Sim.create(1); S.base = 1e9; run(S, 30); assert.equal(S.wave, 0); // gelombang 1 menunggu tombol
  Sim.startWave(S); run(S, 29.9); assert.equal(S.wave, 1); assert.equal(S.queue.length, 0); const n = S.enemies.length, gold = S.gold; assert.ok(n > 0);
  run(S, 0.2); assert.equal(S.wave, 2); assert.equal(S.gold, gold + 70); assert.ok(S.enemies.length >= n); near(S.next, 30, 0.2);
  assert.equal(Sim.startWave(S), false); const shut = () => Sim.closeShop(S); const slay = () => { shut(); S.enemies = S.enemies.filter(e => !Sim.ENEMIES[e.type].boss); }; run(S, 30 * 8, slay); assert.equal(S.wave, 9); assert.ok(S.next > 0); run(S, 30 * 21, slay); assert.equal(S.wave, 30); assert.equal(S.next, 0); // S.next 0: wave terakhir
});
test('Lapangan bersih lebih cepat: jeda dengan hitungan tetap berjalan, hadiah hanya sekali', () => {
  const S = Sim.create(1); Sim.startWave(S); run(S, 2); S.queue = []; S.enemies = []; const gold = S.gold; run(S, 1); assert.equal(S.phase, 'prep'); assert.equal(S.gold, gold + 70);
  run(S, 26.9); assert.equal(S.wave, 1); run(S, 0.3); assert.equal(S.wave, 2); assert.equal(S.phase, 'wave'); assert.equal(S.gold, gold + 70);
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
  const kit = Sim.KITS.commander, old = kit.stats; kit.stats = d => { d.gateCost -= 0.4; }; // skill boleh mengubahnya lewat stats di kits
  try { const o = down(); o.h.sub = 'commander'; o.h.skills = { A1: 1, uji: 1 }; near(Sim.gateCost(o.h), 0.6, 1e-9); } finally { kit.stats = old; }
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
test('Teks terbaca seluruhnya: 17 sub class, tiap cabang 4 skill dengan upgrade A dan B, dan satu Ultimate', () => {
  const { subs, problems } = SkillTree.parse(require('../src/skills-data.js')), all = Object.values(subs);
  assert.deepEqual(problems, []); assert.equal(all.length, 17); assert.deepEqual(Object.keys(Sim.HEROES).map(t => Sim.subsOf(t).length), [3, 5, 2, 7]);
  for (const t of all) {
    assert.ok(Sim.KITS[t.key], t.key); assert.equal(t.branches.length, 4); assert.equal(t.ult.points, 9);
    for (const { id, skills } of t.branches) {
      assert.deepEqual(skills.map(s => s.id), [1, 2, 3, 4].map(n => id + n)); const [, a, b, c] = skills;
      assert.deepEqual([a.needs, a.not, b.needs, b.not, c.needs], [[[id + 1]], [], [[id + 1]], [], [[id + 2, id + 3]]], t.key + id);
    }
  }
});
test('Format: teks Indonesia dan Inggris sama, angka {nama} diisi, dan kesalahan dilaporkan', () => {
  const parse = s => SkillTree.parse(s);
  const id = parse('KELAS: Uji\nSUB CLASS: Ranger (Elf)\nCabang: A = Satu\n[A1] Dasar\nTipe: aktif\nSyarat: -\nEfek: kena {burst%}\nPemicu: 12s CD\n[A2] Dua\nTipe: pasif\nSyarat: A1, tidak bisa bersama A1\nBiaya: 2\nEfek: x');
  const en = parse('CLASS: Uji\nSUBCLASS: Ranger (Elf)\nBranches: A = Satu\n[A1] Dasar\nType: active\nRequires: -\nEffect: kena {burst%}\nTrigger: 12s CD\n[A2] Dua\nType: passive\nRequires: A1, cannot combine with A1\nCost: 2\nEffect: x');
  assert.deepEqual(id.problems, []); const pick = r => Object.values(r.subs.ranger.byId).map(({ raw, ...s }) => s); assert.deepEqual(pick(id), pick(en));
  const s = id.subs.ranger.byId; assert.deepEqual([s.A1.text, s.A1.active, s.A1.cooldown, s.A2.cost, s.A2.needs, s.A2.not], ['kena 300%', true, 12, 2, [['A1']], ['A1']]);
  assert.equal(parse('CLASS: x\nSUBCLASS: y\n[A1] a\nEffect: {tidakAda} [?]\nRequires: B9\nngawur').problems.length, 4);
});
test('Sub class: hanya milik kelasnya, sekali pilih, dan tidak boleh sama dalam satu tim', () => {
  const S = duo(1); S.gold = 9999; const [k, a] = S.heroes;
  assert.equal(Sim.learn(S, k.id, 'A1'), false); // belum punya sub class, belum ada pohon
  assert.equal(Sim.chooseSub(S, k.id, 'warrior'), false);
  assert.ok(Sim.chooseSub(S, k.id, 'commander')); assert.equal(Sim.chooseSub(S, k.id, 'ghoul king'), false);
  const k2 = Sim.buy(S, 'ksatria', 100, 400);
  assert.equal(Sim.chooseSub(S, k2.id, 'commander'), false); assert.ok(Sim.chooseSub(S, k2.id, 'ghoul king'));
  assert.ok(Sim.chooseSub(S, a.id, 'ranger'));
  Sim.sell(S, k.id); const k3 = Sim.buy(S, 'ksatria', 400, 400); assert.ok(Sim.chooseSub(S, k3.id, 'commander')); // dijual, jadi bebas lagi
});
test('Belajar skill: A dan B bisa bersama, upgrade ketiga butuh salah satunya, Ultimate butuh 9 poin, maksimal 13 skill', () => {
  const { S, h } = arena('ksatria'); S.gold = 9999; Sim.chooseSub(S, h.id, 'commander'); const no = (id, r) => assert.match(Sim.blocked(S, h, id), r), yes = id => assert.ok(Sim.learn(S, h.id, id), id);
  no('A2', /Requires Command/); no('A4', /Requires .*A Upgrade.* or .*B Upgrade/); yes('A1'); assert.equal(S.gold, 9999 - Sim.POINT); no('A1', /Max level/); no('A4', /Requires/);
  yes('A3'); yes('A4'); assert.equal(h.maxHp, 242); assert.equal(h.hp, 242);
  for (const id of ['B1', 'B2', 'B4', 'C1', 'C3']) yes(id);
  no('ULT', /9 talent points \(8\/9\)/); yes('C4'); yes('ULT'); S.gold = 0; assert.equal(Sim.blocked(S, h, 'D1'), Sim.NO_GOLD); S.gold = 9999;
  yes('A2'); yes('B3'); yes('D1'); assert.equal(Sim.skillCount(h), 13); no('C2', /Skill limit reached \(13\/13\)/); no('D2', /Skill limit/); assert.equal(Sim.learn(S, h.id, 'D2'), false);
});
test('Upgrade A dan B yang dipelajari bersama sama-sama berlaku', () => {
  const d = (sub, ids) => Sim.def({ type: typeOf(sub), sub, skills: Object.fromEntries(ids.split(' ').map(i => [i, 1])) });
  assert.equal(d('ranger', 'A1 A2 A3').targets, 6); near(d('commander', 'B1 B2 B3').taken, d('commander', 'B1 B2').taken - 0.1, 1e-9);
  const roots = ids => { const o = lab('druid', ids); for (let i = 0; i < 600 && !(o.S.fires || []).some(f => f.k === 'akar'); i++) Sim.step(o.S, 1 / 60); return o.S.fires.find(f => f.k === 'akar').dps; };
  near(roots('A1 A2') / roots('A1'), 1.5, 0.01); near(roots('A1 A2 A3') / roots('A1'), 2, 0.01);
});
test('Alchemist: potion pertama gratis, dan Ultimate memberi satu skill gratis lagi', () => {
  const { S, h } = arena('penyihir', 255, 575); Sim.chooseSub(S, h.id, 'alchemist'); S.gold = 0;
  assert.ok(Sim.learn(S, h.id, 'B1')); assert.equal(Sim.blocked(S, h, 'A1'), Sim.NO_GOLD); S.gold = 9 * Sim.POINT;
  for (const id of ['B2', 'B4', 'A1', 'A2', 'A4', 'C1', 'C2', 'C4', 'ULT']) assert.ok(Sim.learn(S, h.id, id), id);
  assert.equal(S.gold, 0); assert.ok(Sim.learn(S, h.id, 'D1')); assert.equal(Sim.blocked(S, h, 'D2'), Sim.NO_GOLD);
});
test('Simpanan versi 10: skill lama dikembalikan jadi emas, sub class dan pos tetap', () => {
  const S = duo(1), h = S.heroes[0]; S.v = 10; S.wave = 3; S.phase = 'wave'; S.gold = 5; h.sub = 'commander'; h.skills = { A1: 2, B2: 1 }; h.spent = 75 + 120; delete h.k; S.minions = [{}];
  Sim.refresh(S); assert.deepEqual([S.v, S.gold, h.sub, h.spent, h.skills, S.minions.length, S.wave], [11, 125, 'commander', 75, {}, 0, 3]); run(S, 2);
});
test('Simpanan sebelum sub class: emas skill kembali dan karakter berlebih dijual penuh', () => {
  const S = duo(1); S.v = 4; S.wave = 1; S.gold = 0; for (const h of S.heroes) delete h.sub;
  const a = S.heroes[1]; a.free = true; a.skills = { A1: 2 }; a.spent = 80; S.heroes[0].spent = 60;
  S.heroes.push({ ...a, id: 91, free: false, skills: {}, spent: 50, px: 90, x: 90 }, { ...a, id: 92, free: false, skills: {}, spent: 50, px: 420, x: 420 });
  Sim.refresh(S); assert.equal(S.heroes.length, 3); assert.equal(S.gold, 130); assert.ok(S.heroes.every(h => h.sub === '' && !Object.keys(h.skills).length));
});
test('Buff tarikan menambah tarikan sementara', () => {
  const { S, h } = arena('ksatria'); Sim.addEffect(h, { k: 'pull', v: 3, t: 1 }); assert.equal(Sim.pullMax(h), 11); run(S, 1.1); assert.equal(Sim.pullMax(h), 8);
});

// ---- Skill ----
const typeOf = sub => Object.keys(Sim.HEROES).find(t => Sim.subsOf(t).some(s => s.key === sub));
const POSTS = { ksatria: [255, 425], pemburu: [255, 425], pemanah: [255, 575], penyihir: [255, 575] };
const FRONT = [[255, 400], [285, 380], [225, 380], [255, 350], [310, 410]];
function foe(S, x, y, hp = 1e7, type = 'lendir') { Sim.spawn(S, type, x, y); const e = S.enemies[S.enemies.length - 1]; e.hp = e.maxHp = hp; e.fx = [{ k: 'stun', v: -1, t: 1e6, id: 'uji' }]; return e; }
// Karakter dengan skill tertentu melawan musuh diam yang tidak menyerang; teman ada di samping.
function lab(sub, ids = '', { spots = FRONT, hp, ally } = {}) {
  const type = typeOf(sub), { S, h } = arena(type, ...POSTS[type]); h.sub = sub; h.skills = Object.fromEntries(ids.split(' ').filter(Boolean).map(id => [id, 1])); h.maxHp = h.hp = Sim.def(h).hp;
  const e = spots.map(([x, y]) => foe(S, x, y, hp)); let a = null;
  if (ally) { a = Sim.buy(S, ally, ...(Sim.isRange(ally) ? [90, 575] : [60, 480])); a.cool = 1e9; }
  return { S, h, e, a };
}
const lostHp = e => e.maxHp - e.hp, sum = list => list.reduce((n, e) => n + lostHp(e), 0);
const fxOf = (u, k) => (u.fx || []).filter(f => f.k === k && f.id !== 'uji').reduce((n, f) => n + f.v, 0);
const bite = (S, h, dmg = 5, by = S.enemies[0]) => Sim.hit(S, h, { dmg, crit: 0, critDmg: 1, by: by ? by.id : 0, magic: true });
const kinds = (S, k) => S.minions.filter(m => m.kind === k && !m.ko);

test('Setiap skill mengubah jalannya pertarungan', () => {
  // Pertarungan yang sama dengan dan tanpa satu skill harus memberi hasil berbeda. Menangkap skill yang tidak terpasang.
  const story = (sub, ids, wave) => {
    const type = typeOf(sub), S = Sim.create(5); S.gold = 1e6; const h = Sim.buy(S, type, ...POSTS[type]); h.sub = sub; h.skills = Object.fromEntries(ids.map(id => [id, 1])); h.maxHp = h.hp = Sim.def(h).hp;
    for (const [t, x, y] of [['ksatria', 100, 420], ['pemburu', 400, 470], ['pemanah', 90, 575]]) if (wave || t !== 'pemburu') Sim.buy(S, t, x, y); // wave 0: tanpa teman Fighter, yang merebut musuh lebih dulu
    S.phase = 'wave'; S.wave = wave || 1; S.waveT = 0; S.queue = [{ type: 'lendir', at: 1e9 }];
    for (let i = 0; i < 26; i++) Sim.spawn(S, ['lendir', 'pelari', 'raksasa'][i % 3], 60 + (i * 97) % 400, 60 + (i * 53) % 260);
    let n = 0; run(S, 36, () => { if (++n === 1200) Sim.hit(S, h, { dmg: 1e5, crit: 0, critDmg: 1, by: 0 }); S.base = 3000; if (S.enemies.length < 14) { Sim.spawn(S, 'raksasa', 60 + (S.kills * 97) % 400, 120); Sim.spawn(S, 'lendir', h.x, h.y - 45); S.enemies.at(-1).hp = 4; } });
    return JSON.stringify([S.kills, S.enemies.map(e => [e.hp, e.x]), S.heroes.map(h => [h.hp, h.maxHp]), S.seed]);
  };
  for (const t of Object.keys(Sim.HEROES).flatMap(Sim.subsOf)) for (const s of Object.values(t.byId)) {
    if (t.key === 'alchemist' && s.id === 'ULT') continue; // hanya memberi skill gratis, diuji sendiri
    const b = s.branch, base = { 1: [], 2: [b + 1], 3: [b + 1], 4: [b + 1, b + 2], 0: [] }[s.order], other = { 1: [], 2: [b + 1], 3: [b + 1], 4: [b + 1, b + 3], 0: [] }[s.order];
    const works = list => [1, 8, 4, 0].some(w => story(t.key, list, w) !== story(t.key, [...list, s.id], w));
    assert.ok(works(base) || works(other) || works(['A1', 'B1', 'C1', 'D1'].filter(id => id !== s.id).concat(base)), `${t.name} ${s.id}`);
  }
});
test('Semua sub class dengan pohon penuh bisa bermain tanpa nilai rusak, dan simpanannya melanjutkan hal yang sama', () => {
  for (const t of Object.keys(Sim.HEROES).flatMap(Sim.subsOf)) for (const p of [[1, 2, 4], [1, 3, 4], [1, 2, 3]]) {
    const type = typeOf(t.key), S = Sim.create(3); S.gold = 1e6; const h = Sim.buy(S, type, ...POSTS[type]); Sim.chooseSub(S, h.id, t.key);
    for (const b of 'ABCD') for (const n of p) assert.ok(Sim.learn(S, h.id, b + n)); assert.ok(Sim.learn(S, h.id, 'ULT'));
    Sim.buy(S, 'ksatria', 130, 420); Sim.buy(S, 'pemanah', 90, 575); Sim.startWave(S); run(S, 50);
    const text = JSON.stringify(S), copy = JSON.parse(text); assert.ok(!/"(hp|maxHp|x|y|dmg|t|v|dps|r|cool)":null/.test(text), t.key);
    run(S, 5); run(copy, 5); assert.equal(JSON.stringify(copy), JSON.stringify(S), t.key);
  }
});
test('Cooldown: terhitung mundur, tetap berjalan saat pingsan, dan tidak terpakai tanpa sasaran', () => {
  const { S, h } = lab('warrior', 'A3', { spots: [] }); run(S, 1); assert.deepEqual(Sim.skillStatus(h).map(s => s.id), []); assert.ok(!h.casts);
  const o = lab('nightshade', 'A1'); run(o.S, 0.1); const st = () => Sim.skillStatus(o.h)[0]; assert.equal(o.h.casts.A1, 1); assert.equal(st().total, 12); near(st().left, 12, 0.2);
  run(o.S, 3); near(st().left, 9, 0.2); o.h.ko = 1; o.h.hp = 0; run(o.S, 3); near(st().left, 6, 0.2);
  const c = lab('inferno hunter', 'C1'); run(c.S, 2); const s = Sim.skillStatus(c.h)[0]; assert.equal(s.every, 8); assert.ok(s.count >= 2);
});
test('HP Regen berjalan sendiri dan Regen Boost hilang setelah kena dmg', () => {
  const { h } = arena('ksatria'); const full = Sim.regen(h); near(full, 220 * 0.004 * 3, 1e-9); h.sinceHurt = 1; near(Sim.regen(h), 220 * 0.004, 1e-9);
  const o = lab('inferno hunter'); o.h.sinceHurt = 2.1; near(Sim.regen(o.h), 70 * 0.012, 1e-9); // jeda setengahnya
});
test('Inferno Hunter: bonus, Demon Pact, Flame Arrow, Magic Arrow, dan Ultimate', () => {
  let o = lab('inferno hunter'); near(Sim.def(o.h).dmg, 13.5, 1e-9); run(o.S, 0.5); near(o.h.hp, 69.3 + 0.004 * 3 * 70 * 0.5, 0.1);
  o = lab('inferno hunter', 'A1 A3', { ally: 'ksatria' }); o.h.hp = 10; run(o.S, 0.3); near(o.a.hp, 176, 1); near(o.h.maxHp, 92, 1); near(fxOf(o.h, 'atk'), 1, 1e-9); near(fxOf(o.a, 'atk'), 1, 1e-9); assert.ok(o.h.hp > 90);
  o = lab('inferno hunter', 'A1 A2 A4', { ally: 'ksatria' }); run(o.S, 0.3); assert.equal(fxOf(o.h, 'targets'), 2); assert.equal(fxOf(o.h, 'reach'), 100); near(fxOf(o.a, 'taken'), 0.05, 1e-9);
  const line = [[255, 480], [255, 400], [255, 300], [255, 200]]; o = lab('inferno hunter', 'C1', { spots: line }); run(o.S, 8); assert.ok(o.h.casts.C1 >= 1); assert.ok(o.e.every(e => lostHp(e) > 0));
  o = lab('inferno hunter', 'D1 D3 D4'); run(o.S, 5); assert.ok(o.e.some(e => fxOf(e, 'taken') > 0.03 && e.burn)); o.h.hp = 30; const n = o.h.casts?.D1; run(o.S, 3); assert.equal(o.h.casts?.D1, n);
  o = lab('inferno hunter', 'ULT', { ally: 'ksatria' }); assert.equal(o.h.maxHp, 105); run(o.S, 0.2); assert.ok(o.a.ko); o.a.ko = 0; o.a.hp = 100; run(o.S, 5); assert.ok(!o.a.ko);
});
test('Ranger: 3 sasaran, pantulan, tanda, hujan panah, dan crit skill', () => {
  let o = lab('ranger'); run(o.S, 0.5); assert.equal(o.e.filter(e => lostHp(e) > 0).length, 3); assert.equal(Sim.def(lab('ranger', 'A1 A2').h).targets, 5);
  o = lab('ranger', 'B1 B3', { spots: [[255, 400]] }); let pinned = false; run(o.S, 6, () => { pinned = pinned || fxOf(o.e[0], 'root') < 0; }); assert.ok(pinned);
  const total = ids => { const o = lab('ranger', ids); run(o.S, 8); return sum(o.e); }; assert.ok(total('C1') > total('') * 1.3);
  o = lab('ranger', 'D1 D2 D4', { spots: [[255, 400]] }); run(o.S, 0.4); assert.ok(lostHp(o.e[0]) > 0); near(fxOf(o.e[0], 'speed'), -0.5, 1e-9); assert.equal(o.S.fires.length, 1);
});
test('Warrior: Judgment, pedang, Divine Shield, dan kebal saat sekarat', () => {
  let o = lab('warrior'); run(o.S, 3.5); assert.equal(o.e.filter(e => lostHp(e) > 40).length, 2);
  o = lab('warrior', 'B1 B2 B4'); run(o.S, 3.5); assert.equal(o.h.orbit.n, 3); assert.ok(o.h.orbit.t > 9);
  o = lab('warrior', 'C1 C3', { ally: 'ksatria' }); for (let i = 0; i < 40 && !o.h.guard; i++) bite(o.S, o.h, 1); assert.equal(o.h.guard.left, 4); assert.equal(o.a.guard.left, 4); assert.ok(o.h.spikes);
  o = lab('warrior', 'ULT'); o.h.hp = 20; run(o.S, 0.1); near(o.h.hp, 46, 3); bite(o.S, o.h, 500); assert.ok(o.h.hp > 40); assert.equal(o.h.timers.ULT > 89, true);
});
test('Vampire Lord: nova, kolam, kelelawar, amarah, dan tidak bisa mati', () => {
  let o = lab('vampire lord', 'A1 A2 C1'); run(o.S, 4.6); assert.ok(o.e.every(e => lostHp(e) > 0)); assert.equal(kinds(o.S, 'kelelawar').length, 1); near(fxOf(o.e[0], 'atk'), -0.25, 1e-9);
  o = lab('vampire lord', 'D1 D2', { ally: 'ksatria' }); run(o.S, 2.5); near(fxOf(o.h, 'atk'), 0.18, 1e-9); near(fxOf(o.a, 'aspd'), 0.12, 1e-9);
  o = lab('vampire lord', 'ULT'); while (!o.h.hide) bite(o.S, o.h, 999); assert.equal(o.h.ko, 0); const hp = o.h.hp; bite(o.S, o.h, 999); assert.equal(o.h.hp, hp); run(o.S, 20.2); assert.equal(o.h.hp, o.h.maxHp); assert.equal(o.S.base, Sim.GATE_HP);
});
test('Witch: klon, lompatan, Phantom, dan jarum', () => {
  let o = lab('witch', 'A1 A3'); run(o.S, 0.2); assert.equal(kinds(o.S, 'klon').length, 2);
  o = lab('witch', 'B1 B3', { spots: [[100, 330], [120, 330]] }); run(o.S, 0.1); assert.ok(o.h.x < 160); assert.equal(kinds(o.S, 'klon').length, 1);
  o = lab('witch', 'C1'); o.h.hp = 50; while (!(o.h.timers.C1 > 0)) bite(o.S, o.h, 1); near(fxOf(o.h, 'dodge'), 0.5, 1e-9); near(fxOf(o.h, 'atk'), 1, 1e-9);
  o = lab('witch', 'D1 D2'); run(o.S, 0.05); assert.equal(o.S.shots.length, 20);
});
test('Specter: jiwa, sedot, kerasukan, Wraith, dan eksekusi', () => {
  let o = lab('specter', 'D1', { hp: 1 }); run(o.S, 1.2); near(fxOf(o.h, 'atk'), 0.01 * o.S.kills, 1e-9); assert.ok(kinds(o.S, 'arwah').length >= 1);
  o = lab('specter', 'A1'); run(o.S, 1); assert.ok(o.h.channel > 0); assert.equal(o.h.drain.ids.length, 5); assert.ok(o.e.every(e => lostHp(e) > 0));
  o = lab('specter', 'C1 C3 C4', { ally: 'ksatria' }); o.h.hp = 129; for (let i = 0; i < 60 && !o.h.into; i++) bite(o.S, o.h, 4); assert.equal(o.h.into, o.a.id); near(fxOf(o.a, 'atk'), 1, 1e-9); assert.ok(o.h.shield.n > 100);
  o = lab('specter', 'ULT', { hp: 1000 }); o.e[3].hp = 100; run(o.S, 0.2); assert.equal(o.S.kills, 1);
});
test('Nightshade: asap, bayangan, tebasan, pembunuhan, dan siluman', () => {
  let o = lab('nightshade', 'A1 A2'); run(o.S, 0.1); near(fxOf(o.e[0], 'miss'), -0.4, 1e-9);
  o = lab('nightshade', 'B1 B4'); while (!kinds(o.S, 'tiruan').length) bite(o.S, o.h, 1); run(o.S, 0.1); assert.equal(fxOf(o.h, 'stealth'), 1); near(fxOf(o.h, 'atk'), 0.5, 1e-9);
  o = lab('nightshade', 'C1 C2', { spots: [...FRONT, [255, 330], [200, 400]] }); run(o.S, 1); assert.ok(o.e.every(e => lostHp(e) >= 26 * 0.6 * 2));
  o = lab('nightshade', 'D1 D3'); run(o.S, 0.1); assert.ok(lostHp(o.e.find(e => lostHp(e) > 90))); assert.ok(o.e.some(e => fxOf(e, 'fear') < 0));
  o = lab('nightshade', 'ULT'); for (let i = 0; i < 60 && !fxOf(o.h, 'stealth'); i++) { o.h.hp = 100; bite(o.S, o.h, 10); } near(fxOf(o.h, 'critDmg'), 1, 1e-9);
});
test('Commander: Inspire tiap 6 serangan, perisai, serbuan, dan prajurit', () => {
  let o = lab('commander', 'A1 A2 B1 C1 C2 ULT', { ally: 'pemanah' }); o.a.hp = 20; run(o.S, 5); assert.ok(o.a.hp > 45); assert.equal(o.a.maxHp, 77); near(fxOf(o.a, 'taken'), -0.5, 1e-9); near(fxOf(o.h, 'atk'), 0.5, 1e-9); assert.equal(o.a.guard.left, 1);
  o = lab('commander', 'D1 D2'); run(o.S, 40); assert.equal(kinds(o.S, 'prajurit').length, 2); assert.ok(kinds(o.S, 'prajurit')[0].shield);
});
test('Ghoul King: ghoul, bangkit lagi, amukan, dan sabit', () => {
  let o = lab('ghoul king', 'A1 B1', { spots: FRONT }); run(o.S, 21); assert.equal(kinds(o.S, 'ghoul').length, 4); const m = kinds(o.S, 'ghoul')[0]; near(m.maxHp, 22, 1); const max = o.h.maxHp; while (!m.ko) bite(o.S, m, 99); assert.ok(o.h.maxHp > max);
  o = lab('ghoul king', 'B1 B2'); while (!o.h.hide) bite(o.S, o.h, 999); assert.equal(kinds(o.S, 'ghoulPlus').length, 4); assert.equal(o.h.ko, 0);
  o = lab('ghoul king', 'C1'); for (let i = 0; i < 40 && !o.h.rampage; i++) bite(o.S, o.h, 8); assert.ok(o.h.rampage); assert.ok(fxOf(o.h, 'atk') > 0.3);
  o = lab('ghoul king', 'D1 D3', { spots: [[255, 350], [255, 300], [255, 260]] }); run(o.S, 2.5); assert.ok(o.e.every(e => lostHp(e) > 20)); assert.ok(o.h.auras);
});
test('Abyss Lord: Stomp, gema, imp, meteor, dan balasan', () => {
  let o = lab('abyss lord', 'A1 A2 B1 B2'); run(o.S, 4.6); assert.ok(o.e.every(e => lostHp(e) > 0)); near(fxOf(o.e[0], 'aspd'), -0.5, 1e-9); assert.ok(fxOf(o.h, 'atk') > 0.1); assert.ok(fxOf(o.h, 'taken') < -0.1);
  o = lab('abyss lord', 'C1 C3'); run(o.S, 0.2); const imps = kinds(o.S, 'imp'); assert.equal(imps.length, 4); o.h.hp = 100; o.h.sinceHurt = 0; while (!imps[0].ko) bite(o.S, imps[0], 99); near(o.h.hp, 100 + o.h.maxHp * 0.06, 0.1);
  o = lab('abyss lord', 'ULT'); while (o.h.hp === o.h.maxHp) bite(o.S, o.h, 5); assert.ok(o.e[0].burn);
});
test('Pyromancer: bola api, muatan, tombak, dan ledakan besar', () => {
  let o = lab('pyromancer'); run(o.S, 1.2); assert.ok(o.e.filter(e => lostHp(e) > 0).length >= 3); near(Sim.def(lab('pyromancer', 'C1').h).aspd, 0.53 / 1.5, 1e-9);
  const balls = ids => { const o = lab('pyromancer', ids); run(o.S, 0.05); return o.S.shots.filter(s => s.tag === 'fireball').length; }; assert.deepEqual([balls(''), balls('C1'), balls('C1 C2'), balls('C1 C2 ULT')], [1, 2, 3, 4]);
  o = lab('pyromancer', 'B1 B2 B4'); run(o.S, 1.2); assert.ok(o.e.some(e => e.burn)); assert.ok(o.S.fires.length);
  o = lab('pyromancer', 'D1 D2'); run(o.S, 1.2); assert.ok(o.e.some(e => fxOf(e, 'stun') < 0)); assert.equal(o.h.casts.D1, 1);
});
test('Archmage: misil arcane, es, api, dan petir', () => {
  let o = lab('archmage', 'A1 A3'); run(o.S, 0.05); assert.ok(o.S.shots.length >= 5);
  o = lab('archmage', 'B1 B3 C1 C2 D1 D2'); run(o.S, 0.05); assert.deepEqual(['frost', 'flame', 'lightning'].map(t => o.S.shots.filter(s => s.tag === t).length), [2, 1, 1]); run(o.S, 1.2); assert.ok(o.e.some(e => e.burn));
});
test('Lich: Death Beam menyala terus, membelah, dan memanggil tengkorak', () => {
  let o = lab('lich', '', { spots: [[255, 400]] }); run(o.S, 4.9); assert.ok(o.h.beam); const n = lostHp(o.e[0]); near(n / (21 * 0.45 * 10), 1.25, 0.35); run(o.S, 0.3); assert.equal(o.h.beam, null);
  o = lab('lich', 'A1 A3 D1', {}); run(o.S, 3.5); assert.ok(o.e.some(e => fxOf(e, 'aspd') === -0.5)); assert.ok(o.e.filter(e => lostHp(e) > 0).length > 1);
  o = lab('lich', 'C1 C2 C4'); run(o.S, 1); near(kinds(o.S, 'tengkorak')[0].maxHp, 33, 1); near(kinds(o.S, 'kapten')[0].maxHp, 66, 1);
});
test('Frost Mage: pecahan, angin, dinding, tombak, dan menyelamatkan teman', () => {
  let o = lab('frost mage', 'A1 A3'); run(o.S, 1.2); assert.equal(o.e.filter(e => lostHp(e) > 0).length, 5);
  o = lab('frost mage', 'B1 C1 C2'); run(o.S, 0.1); assert.deepEqual(o.S.fires.map(f => f.k).sort(), ['angin', 'dinding']); run(o.S, 3); assert.ok(o.e.some(e => fxOf(e, 'freeze') < 0));
  o = lab('frost mage', 'ULT', { ally: 'ksatria' }); o.a.hp = 20; run(o.S, 0.1); bite(o.S, o.a, 999); assert.ok(o.a.hp >= 20); run(o.S, 5); assert.ok(o.a.hp > 60); assert.equal(o.a.act, 'Frozen');
});
test('Druid: Mantrap, akar, zirah duri, dan tornado', () => {
  let o = lab('druid', '', { spots: [[255, 400]] }); run(o.S, 9); const t = kinds(o.S, 'tanaman'); assert.equal(t.length, 4); near(t[0].stat.dmg, 21 * 0.8, 1e-9);
  o.e[0].fx = []; o.e[0].x = t[0].x; o.e[0].y = t[0].y; run(o.S, 0.5); assert.equal(o.e[0].held, 0); // tidak menarik musuh
  o = lab('druid', 'A1 A2 A4'); run(o.S, 2); assert.ok(o.S.fires.filter(f => f.k === 'akar').length >= 2);
  o = lab('druid', 'B1 B2 B3', { ally: 'ksatria' }); o.a.hp = 100; run(o.S, 0.1); assert.ok(o.a.spikes && o.a.auras); assert.equal(o.a.shield.n, 33);
  o = lab('druid', 'D1 D4'); run(o.S, 2.9); assert.ok(o.h.channel > 0); assert.equal(kinds(o.S, 'tornado').length, 1); run(o.S, 2.5); assert.equal(kinds(o.S, 'tornado')[0].stat.speed, 0);
});
test('Alchemist: api, beku, penyembuh, dan slime', () => {
  let o = lab('alchemist', 'A1 A4'); run(o.S, 1); assert.equal(o.S.fires[0].tag, 'ignite');
  o = lab('alchemist', 'B1'); run(o.S, 1); assert.ok(o.e.some(e => fxOf(e, 'speed') < 0 && fxOf(e, 'aspd') < 0));
  o = lab('alchemist', 'C1 C2 C4', { ally: 'ksatria' }); o.a.hp = 50; run(o.S, 0.1); near(o.a.hp, 50 + 31.5 + 17.6, 1); near(fxOf(o.a, 'atk'), 0.4, 1e-9); near(fxOf(o.a, 'taken'), -0.5, 1e-9);
  o = lab('alchemist', 'D1 D3 D4'); run(o.S, 40); assert.ok(kinds(o.S, 'slime').length); assert.equal(kinds(o.S, 'slime')[0].stat.pull, 3);
});
test('Bishop: Smite, petir, tanah suci, konsekrasi, malaikat, dan tukar tempat', () => {
  let o = lab('bishop', 'B1 B3'); run(o.S, 1.2); assert.ok(o.e.some(e => fxOf(e, 'atk') === -0.25)); assert.equal(o.S.fires[0].k, 'suci');
  o = lab('bishop', '', { hp: 1, ally: 'ksatria' }); o.a.hp = 100; run(o.S, 1); assert.ok(o.a.hp > 115);
  o = lab('bishop', 'C1 C3', { ally: 'ksatria' }); o.a.hp = 150; run(o.S, 0.1); near(o.a.hp, 194, 1); assert.equal(o.a.shield.n, 44); near(o.h.hp, 49.5, 1);
  o = lab('bishop', 'C4'); while (!o.h.hide) bite(o.S, o.h, 999); assert.equal(o.h.ko, 0); assert.equal(kinds(o.S, 'malaikat')[0].maxHp, 110);
  o = lab('bishop', 'ULT', { ally: 'ksatria' }); o.a.hp = 30; run(o.S, 0.1); assert.ok(o.a.hp > 135); assert.ok(o.h.y < 500); run(o.S, 5.2); assert.deepEqual([o.h.x, o.h.y], [o.h.px, o.h.py]);
});
test('Tracker: dmg diberikan, diterima, dan penyembuhan dicatat ke karakter yang benar', () => {
  let o = lab('warrior', 'B1'); run(o.S, 6); near(o.h.tally.dealt, sum(o.e), 1e-6); assert.equal(o.h.tally.taken, 0);
  o = lab('ghoul king', 'A1'); run(o.S, 15); near(o.h.tally.dealt, sum(o.e), 1e-6); // termasuk dmg ghoul
  o = lab('specter', 'ULT', { spots: [[255, 400]], hp: 100 }); run(o.S, 6); near(o.h.tally.dealt, 100, 1e-6); // tanpa kelebihan dmg
  o = lab('commander', '', { spots: [] }); o.h.shield = { n: 30, t: 9 }; for (let i = 0; i < 40 && o.h.maxHp === o.h.hp; i++) bite(o.S, o.h, 50, null); near(o.h.tally.taken, 30 + o.h.maxHp - o.h.hp, 1e-6);
  o = lab('alchemist', 'C1', { ally: 'ksatria', spots: [] }); o.a.hp = 50; Sim.step(o.S, 1 / 60); near(o.h.tally.healed, 31.5 + 17.6, 0.2); near(o.a.tally.healed, 0.04, 0.02); // regen milik sendiri
  o = lab('frost mage', 'ULT', { ally: 'ksatria', spots: [] }); o.a.hp = 20; run(o.S, 2); near(o.h.tally.healed, 22, 1);
});
const { BUFFS, elementsOf, elementOf } = Sim.Buffs;
const team = (...subs) => { const S = Sim.create(3); S.gold = 1e6; const xs = { m: 100, r: 0 }; for (const s of subs) { const t = typeOf(s), at = Sim.isRange(t) ? Sim.SLOTS[xs.r++] : { x: xs.m += 90, y: 425 }; Sim.chooseSub(S, Sim.buy(S, t, at.x, at.y).id, s); } return S; };
test('Toko buff: terbuka setelah wave 7, 14, 21, 28, dan permainan berhenti sampai ditutup', () => {
  const S = team('warrior'); S.base = 1e9; Sim.startWave(S); const seen = [];
  for (let i = 0; i < 60 * 900; i++) { Sim.step(S, 1 / 60); S.enemies = []; if (S.shop) { const t = S.t; seen.push(S.shop.wave); run(S, 1); assert.equal(S.t, t); assert.equal(new Set(S.shop.list).size, 3); Sim.closeShop(S); } }
  assert.deepEqual(seen, [7, 14, 21, 28]);
});
test('Toko buff: pilihan mengikuti elemen tim, dibayar emas, dan yang sudah dimiliki tidak muncul lagi', () => {
  const S = team('ranger', 'lich'), pool = Sim.buffPool(S); assert.deepEqual([...new Set(pool.map(id => BUFFS[id].el).filter(Boolean))].sort(), ['dark', 'wind']);
  assert.ok(!pool.includes('resonance')); S.heroes[1].skills = { C1: 1 }; assert.ok(Sim.buffPool(S).includes('resonance'));
  S.shop = { wave: 7, price: 120, list: ['darkBoost', 'drums', 'repair'], sold: [] }; S.gold = 130; assert.ok(Sim.buyBuff(S, 'darkBoost')); assert.equal(S.gold, 10); assert.equal(Sim.buyBuff(S, 'drums'), false); assert.equal(Sim.buyBuff(S, 'arc'), false);
  assert.ok(!Sim.buffPool(S).includes('darkBoost')); S.gold = 1e4; S.base = 1000; assert.ok(Sim.buyBuff(S, 'repair')); assert.equal(S.base, 2200); assert.deepEqual(S.buffs, ['darkBoost']); assert.ok(Sim.buffPool(S).includes('repair'));
  for (const h of Object.keys(Sim.HEROES).flatMap(Sim.subsOf)) { const e = elementsOf({ sub: h.key, skills: {} }); assert.ok(e.length && e.every(k => Sim.Buffs.ELEMENTS[k]), h.key); }
  const a = { sub: 'archmage', skills: { B1: 1 } }; assert.deepEqual(elementsOf(a), ['arcane', 'ice']); assert.equal(elementOf(a, 'frost+'), 'ice'); assert.equal(elementOf(a, 'arcane+'), 'arcane'); assert.equal(elementOf({ sub: 'abyss lord' }, '', 'fire'), 'fire');
});
const strike = (S, h, e, dmg = 100, tag = 'basic') => Sim.hit(S, e, { dmg, crit: 0, critDmg: 1, by: h.id, magic: true, tag });
const buffed = (sub, ...buffs) => { const o = lab(sub); o.S.buffs = buffs; o.h.fx = []; return o; };
test('Buff toko dari j: Boost, Gathering, Fortress, Blessing, Resonance', () => {
  let o = buffed('lich', 'darkBoost'); strike(o.S, o.h, o.e[0]); near(lostHp(o.e[0]), 200, 1); o = buffed('ranger', 'darkBoost'); strike(o.S, o.h, o.e[0]); near(lostHp(o.e[0]), 100, 1);
  o = buffed('lich', 'gathering'); const hp = o.h.maxHp; strike(o.S, o.h, o.e[0], 1000); assert.equal(o.h.maxHp, hp + 10); strike(o.S, o.h, o.e[0], 1e6); assert.equal(o.h.maxHp, hp + 4 * Sim.def(o.h).hp);
  o = buffed('commander', 'fortress'); for (let i = 0; i < 3; i++) strike(o.S, o.h, o.e[0]); near(Sim.mult(o.h, 'taken'), 0.91, 1e-9); for (let i = 0; i < 20; i++) strike(o.S, o.h, o.e[0]); near(Sim.mult(o.h, 'taken'), 0.7, 1e-9);
  o = buffed('ranger', 'blessing'); for (let i = 0; i < 20; i++) strike(o.S, o.h, o.e[0]); near(Sim.mult(o.h, 'aspd'), 2, 1e-9);
  o = buffed('commander', 'resonance'); const a = Sim.summon(o.S, o.h, 'prajurit', 1, 9, 200, 400), b = Sim.summon(o.S, o.h, 'prajurit', 1, 9, 300, 400); o.h.hp = o.h.maxHp; bite(o.S, o.h, 80); near(o.h.maxHp - o.h.hp, 60 * Sim.def(o.h).taken, 2); near(a.maxHp - a.hp, 10 * Sim.def(o.h).taken, 1); near(b.hp, a.hp, 1e-9);
});
test('Buff toko tambahan bekerja', () => {
  let o = buffed('pyromancer', 'wildfire'); o.e[0].hp = 10; o.e[0].maxHp = 1000; const other = o.e[1]; strike(o.S, o.h, o.e[0]); near(lostHp(other), 150, 1);
  o = buffed('frost mage', 'frostbite'); for (let i = 0; i < 20; i++) strike(o.S, o.h, o.e[0], 1); near(Sim.mult(o.e[0], 'speed'), 0.5, 1e-9);
  o = buffed('archmage', 'arc'); for (let i = 0; i < 60; i++) strike(o.S, o.h, o.e[0], 100, 'lightning+'); const jumped = sum(o.e.slice(1)); assert.ok(jumped >= 50 * 4 && jumped <= 50 * 24, jumped);
  o = buffed('druid', 'bloom'); o.h.hp = 10; strike(o.S, o.h, o.e[0], 500); near(o.h.hp, 25, 1);
  o = buffed('bishop', 'aegis'); strike(o.S, o.h, o.e[0], 100); near(o.h.shield.n, 5, 0.1); strike(o.S, o.h, o.e[0], 1e5); near(o.h.shield.n, o.h.maxHp * 0.3, 0.1);
  o = buffed('archmage', 'surge'); strike(o.S, o.h, o.e[0]); near(fxOf(o.h, 'crit'), 0.02, 1e-9); near(fxOf(o.h, 'critDmg'), 0.05, 1e-9);
  o = buffed('lich', 'drums', 'harmony'); strike(o.S, o.h, o.e[0]); near(lostHp(o.e[0]), 135, 1); o = buffed('lich', 'titan'); o.e[0].type = 'raksasa'; strike(o.S, o.h, o.e[0]); near(lostHp(o.e[0]), 150, 1);
  const S = team('warrior'), h = S.heroes[0], was = h.maxHp; S.shop = { wave: 7, price: 0, list: ['core', 'medic'], sold: [] }; Sim.buyBuff(S, 'core'); near(h.maxHp, was * 1.3, 1); Sim.buyBuff(S, 'medic'); assert.equal(Sim.gateCost(h, S), 0.5);
  Sim.chooseSub(S, Sim.buy(S, 'pemanah', Sim.SLOTS[0].x, Sim.SLOTS[0].y).id, 'ranger'); near(S.heroes[1].maxHp, Sim.def(S.heroes[1]).hp * 1.3, 1);
});
test('Checkpoint: gelombang berikutnya menunggu boss kalah', () => {
  assert.deepEqual(Sim.WAVES.map((_, i) => i + 1).filter(Sim.isBossWave), [5, 10, 15, 20, 25, 30]);
  const go = () => { const S = Sim.create(1); S.base = 1e9; S.wave = 4; Sim.startWave(S); return S; }, only = S => { S.enemies = S.enemies.filter(e => Sim.ENEMIES[e.type].boss); for (const e of S.enemies) e.fx = [{ k: 'root', v: -1, t: 9 }]; };
  let S = go(); run(S, 90, () => only(S)); assert.equal(S.wave, 5); assert.equal(S.enemies.length, 1); S.enemies = []; run(S, 4.8); assert.equal(S.wave, 5); run(S, 0.4); assert.equal(S.wave, 6); // boss kalah: jeda 5 detik
  S = go(); run(S, 10, () => only(S)); S.enemies = []; S.queue = []; run(S, 19.8); assert.equal(S.wave, 5); run(S, 0.4); assert.equal(S.wave, 6); // kalah lebih cepat: tetap 30 detik sejak gelombang mulai
});
test('Musuh berlari sampai masuk daerah serang, lalu bergerak normal', () => {
  const S = Sim.create(1); S.phase = 'wave'; S.queue = [{ type: 'lendir', at: 1e9 }]; Sim.spawn(S, 'lendir', 255, -150); const e = S.enemies[0], v = Sim.ENEMIES.lendir.speed;
  run(S, 1); near(e.y, -150 + v * Sim.RUSH, 0.5); e.y = Sim.ZONE_Y; const y = e.y; run(S, 1); near(e.y, y + v, 0.5);
  const o = arena('pemburu', 255, 0); Sim.spawn(o.S, 'lendir', 255, -140); const f = o.S.enemies[0]; run(o.S, 2.5); assert.ok(f.near && f.y < Sim.ZONE_Y); // terjangkau karakter yang berdiri jauh di depan
});
test('Dmg musuh rendah di awal dan naik tiap gelombang', () => {
  assert.ok(Sim.dmgScale(1) < 0.6 && Sim.dmgScale(10) > 1 && Sim.dmgScale(30) > 3);
  const taken = wave => { const { S, h } = arena('ksatria', 255, 425); S.wave = wave; h.hp = h.maxHp = 1e6; Sim.spawn(S, 'lendir', 255, 400); S.enemies[0].hp = 1e9; run(S, 20); return h.tally.taken; }; const r = taken(20) / taken(1); assert.ok(r > 2.5 && r < 4.5, r);
});
test('Tiap boss memakai kemampuannya, dan Slime Emperor pecah menjadi dua Slime King', () => {
  const fight = (type, x = 255, y = 330) => { const { S, h } = arena('ksatria', 255, 425); Sim.buy(S, 'pemanah', 90, 575); for (const u of S.heroes) u.hp = u.maxHp = 1e6; Sim.spawn(S, type, x, y); S.enemies[0].hp = S.enemies[0].maxHp = 1e8; return { S, h, r: S.heroes[1] }; };
  const ever = (o, f) => { let ok = false; run(o.S, 12, () => { ok = ok || f(o); }); return ok; }, fxHas = (u, k, good) => (u.fx || []).some(f => f.k === k && Sim.isBuff(f) === good), kind = (S, t) => S.enemies.filter(e => e.type === t).length;
  assert.ok(ever(fight('panglima', 255, 400), o => fxHas(o.h, 'stun', false)));
  assert.ok(ever(fight('ratu'), o => kind(o.S, 'kelelawar') >= 1 && fxHas(o.h, 'aspd', false)));
  assert.ok(ever(fight('pengepung'), o => o.S.shots.filter(s => s.k === 'batu').length >= 2));
  assert.ok(ever(fight('alfa'), o => kind(o.S, 'pelari') >= 1 && fxHas(o.S.enemies[0], 'speed', true)));
  const o = fight('kaisar'); assert.ok(ever(o, o => kind(o.S, 'lendir') >= 1)); o.S.enemies[0].hp = 1; o.S.enemies[0].maxHp = 1000; Sim.hit(o.S, o.S.enemies[0], { dmg: 99, crit: 0, critDmg: 1, by: o.h.id, magic: true });
  Sim.step(o.S, 1 / 60); const kings = o.S.enemies.filter(e => e.type === 'raja'); assert.equal(kings.length, 2); assert.equal(kings[0].maxHp, 400); assert.equal(kind(o.S, 'kaisar'), 0);
});
test('Keseimbangan: campuran menang, dua karakter saja kalah', () => {
  const mix = [1, 2, 3].map(s => play(['ksatria', 'pemanah', 'penyihir', 'pemburu'], s).phase);
  assert.ok(mix.filter(p => p === 'won').length >= 2);
  assert.equal(play(['ksatria', 'pemanah'], 1).phase, 'lost');
});
