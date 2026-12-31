// Perjalanan di peta (berbaris, peti, gerbang) dan pertarungan otomatis bergiliran yang terjadi di petak peta yang sama.
// B.phase: 'walk' = menjelajah (explore), 'fight' = bertarung melawan satu kelompok (turn), 'won' / 'lost' = selesai.
// Alur pertarungannya mengikuti Sword x Staff:
// - Jeda giliran = 1000 / akar(SPD), jadi SPD empat kali lipat memberi giliran dua kali lebih sering.
// - Satu ronde = jumlah aksi sebanyak peserta (tokoh dan musuh). Peliharaan dan panggilan tidak dihitung.
// - Jeda skill dan lama status dihitung dari giliran pemiliknya sendiri.
// turn() menyelesaikan satu giliran sekaligus; step() hanya mengatur temponya. Layar menggambar dari B.ev, `at` = detik setelah giliran mulai.
// Id petarung: 0 sampai 2 = tokoh (urutan S.heroes), 10 ke atas = musuh.
const Battle = (() => {
  const D = typeof Data !== 'undefined' ? Data : require('./data.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const P = typeof Peta !== 'undefined' ? Peta : require('./map.js');
  const { T, FOES, REGIONS, SKILLS, PETS, STATUS } = D;
  const PACE = .2, DOT_TURNS = 3, FOE_ID = 10; // PACE: detik per petak saat berjalan
  let rng = Math.random;
  const regionOf = n => REGIONS[Math.floor((n - 1) / D.PER_REGION) % REGIONS.length], pick = a => a[Math.floor(rng() * a.length)], mine = u => u.id < FOE_ID;

  // mode: { type: 'stage', n } | { type: 'trial', key, lv } | { type: 'tower', f }
  // part: musuh lebih banyak, kekuatan dan hadiah satu gelombang tetap
  function wavesOf(mode) {
    const n = mode.type === 'stage' ? mode.n : mode.type === 'trial' ? G.trialStage(mode.lv) : G.towerStage(mode.f), reg = regionOf(n), waves = [], pack = (kinds, base) => kinds.map(k => ({ part: base / kinds.length, k })), six = f => pack([0, 1, 2, 3, 4, 5].map(f), 4);
    if (mode.type === 'stage') {
      const base = Math.min(4, 2 + Math.floor((n + 4) / 8)), count = n < 4 ? base + 1 : Math.min(9, Math.round(base * 1.75) + 2);
      for (let w = 0; w < 3; w++) waves.push(pack(Array.from({ length: count }, (_, i) => reg.foes[(n + w * 2 + i) % (n < 3 ? 1 : 3)]), base));
      if (n % D.PER_REGION === 0) waves[2] = [{ k: reg.boss, boss: 2 }, ...pack([reg.foes[0], reg.foes[1]], 1)]; else if (n % 5 === 0) waves[2] = [{ k: reg.foes[n % 3], boss: 1 }, ...pack([0, 1, 2, 0].map(i => reg.foes[i]), 2)];
    } else if (mode.type === 'trial') { const k = D.TRIALS[mode.key].foe; waves.push(six(() => k), [{ k, boss: 2 }]); }
    else waves.push(six(i => reg.foes[i % 3]), mode.f % 5 === 0 ? [{ k: reg.boss, boss: 2 }] : [{ k: reg.foes[mode.f % 3], boss: 1 }, ...pack([reg.foes[0], reg.foes[1]], 1)]);
    return { n, reg, waves };
  }
  function start(S, mode, salt = 0) {
    const { n, reg, waves } = wavesOf(mode), stage = mode.type === 'stage', count = waves.map(w => w.length), big = waves[waves.length - 1][0].boss === 2, map = stage ? P.make(n, count, big, salt) : P.single(n + (mode.type === 'tower' ? 500 : 0), count, big);
    const B = { mode, n, region: reg, waves, map, wave: -1, phase: 'walk', wait: stage ? 0 : .7, now: 0, round: 1, acts: 0, max: stage ? T.stageRounds : T.trialRounds, foes: [], ev: [], uid: FOE_ID, kills: 0, mark: null, pet: null, raised: false, late: false,
      auto: false, path: null, muster: -1, seen: new Set([0]), beat: new Set(), got: new Set(), fell: 0, found: S.camp && stage ? G.found(S, n) : {},
      team: S.heroes.map((h, i) => { const a = G.stats(S, h), [c, r] = [[0, 0], [0, 1], [0, 2]][h.pos]; return { id: i, pos: h.pos, c: map.start[0] + c, r: map.start[1] + r, s: 1, way: [], hp: a.hp, shield: 0, shieldT: 0, st: {}, next: 0, a, dead: false, turns: 0, dealt: 0, hard: 0, summon: null, revived: false, skills: [] }; }) };
    B.team.forEach((u, i) => wear(S, B, u, S.heroes[i])); setPet(S, B); B.groups = waves.map((_, i) => spawn(B, i)); for (const o of map.objs) if (B.found[o.k]) B.got.add(o.id); return B;
  }
  function wear(S, B, u, h) {
    const old = Object.fromEntries(u.skills.map(s => [s.id, s.cd])); u.cls = h.cls; u.pos = h.pos; u.look = { cls: h.cls, sex: h.sex, hair: h.hair };
    u.skills = h.slots.map((id, i) => id && i < G.openSlots(S) ? { id, slot: i, def: SKILLS[id], mult: G.skillMult(S, h, i), cd: old[id] ?? 0 } : null).filter(Boolean);
  }
  const setPet = (S, B) => { B.pet = S.pet ? { ...PETS[S.pet], id: S.pet, mult: G.starMult(S.pets[S.pet].star), every: Math.max(1, Math.round(PETS[S.pet].cd / 2)) } : null; };
  const sync = (B, u, at = 0) => B.ev.push({ e: 'sync', id: u.id, hp: u.hp, sh: u.shield, at });
  // Dipakai setelah naik level, ganti kelas, atau ganti perlengkapan di tengah pertarungan.
  function refresh(S, B) { B.team.forEach((u, i) => { const k = u.hp / u.a.hp; u.a = G.stats(S, S.heroes[i]); u.hp = Math.min(u.a.hp, u.a.hp * k); wear(S, B, u, S.heroes[i]); sync(B, u); }); setPet(S, B); }

  // ---- Petak
  const alive = B => B.foes.filter(f => f.hp > 0), up = B => B.team.filter(h => h.hp > 0);
  const units = B => [...up(B), ...alive(B)];
  // Petak yang bisa diinjak dalam pertarungan ini: lantai di ruangan kelompok itu dan sedikit di luar bukaannya, tanpa petak milik kelompok lain.
  const open = (B, c, r) => { const z = B.zone; return c >= z[0] && r >= z[1] && c <= z[2] && r <= z[3] && B.map.g[r][c] === 1 && !(B.shut && B.shut.has(r * B.map.W + c)); };
  const over = (f, c, r) => c >= f.c && c < f.c + f.s && r >= f.r && r < f.r + f.s;
  const dist = (a, b, c = a.c, r = a.r) => Math.max(0, b.c - (c + a.s - 1), c - (b.c + b.s - 1)) + Math.max(0, b.r - (r + a.s - 1), r - (b.r + b.s - 1));
  const gap = (a, b, c = a.c, r = a.r) => Math.max(b.c - (c + a.s - 1), c - (b.c + b.s - 1), b.r - (r + a.s - 1), r - (b.r + b.s - 1), 0); // jarak termasuk diagonal
  const free = (B, u, c, r) => { for (let i = 0; i < u.s; i++) for (let j = 0; j < u.s; j++) if (!open(B, c + i, r + j)) return false; return !units(B).some(o => o !== u && c < o.c + o.s && o.c < c + u.s && r < o.r + o.s && o.r < r + u.s); };
  function reach(B, u, move) { // semua petak yang bisa dicapai beserta langkahnya
    if (has(u, 'diam')) move = 0;
    const COLS = B.map.W, seen = new Map([[u.r * COLS + u.c, 0]]), out = [{ c: u.c, r: u.r, d: 0 }];
    for (let i = 0; i < out.length; i++) { const p = out[i]; if (p.d < move) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = p.c + x, r = p.r + y, k = r * COLS + c; if (!seen.has(k) && free(B, u, c, r)) { seen.set(k, 1); out.push({ c, r, d: p.d + 1 }); } } }
    return out;
  }
  const jump = (B, h, n) => { if (has(h, 'diam')) return [{ c: h.c, r: h.r, d: 0 }]; const o = []; for (let c = h.c - n; c <= h.c + n; c++) for (let r = h.r - n; r <= h.r + n; r++) { const d = Math.abs(c - h.c) + Math.abs(r - h.r); if (d <= n && free(B, h, c, r)) o.push({ c, r, d }); } return o; };
  const marked = (B, c, r) => B.mark && B.mark.cells.some(m => m[0] === c && m[1] === r);
  function go(B, u, p, leap) { if (p.c === u.c && p.r === u.r) return; const d = Math.abs(p.c - u.c) + Math.abs(p.r - u.r), t = leap ? .22 : .12 + d * .04; u.c = p.c; u.r = p.r; B.ev.push({ e: 'move', id: u.id, c: p.c, r: p.r, at: B.t0, d: t, leap: leap ? 1 : 0 }); B.t0 += t + .02; }

  // ---- Status dan stat sesaat
  const has = (u, k) => u.st[k] && u.st[k].t > 0, buf = (u, k) => has(u, k) ? u.st[k].v : 0;
  const spdOf = u => u.a.spd * (1 + buf(u, 'spd')) * (has(u, 'lambat') ? .7 : has(u, 'lambat1') ? .85 : 1);
  // Aura bersifat Unique: dari beberapa pemilik, hanya yang terkuat yang berlaku.
  const aura = (B, u, k, near = 99) => Math.max(0, ...up(B).map(h => h !== u && h.a.trig[k] && gap(h, u) <= near ? h.a.trig[k] : 0));
  const defOf = (B, u) => (u.a.def * (1 + buf(u, 'def')) + (mine(u) ? u.a.defBase * aura(B, u, 'bulwark', 3) : 0)) * (has(u, 'pecah') ? .7 : 1);
  function atkOf(B, u) { let k = 1 + buf(u, 'atk'); if (mine(u)) { const t = u.a.trig; k += (t.rage || 0) * Math.min(5, Math.floor((1 - u.hp / u.a.hp) / .15)) + (t.zeal || 0) * Math.min(5, B.kills); } return u.a.atk * k * (has(u, 'lemah') ? .7 : has(u, 'lemah1') ? .85 : 1) * (has(u, 'goyah') ? .9 : 1); }
  const delay = u => 1000 / Math.sqrt(spdOf(u));
  const BAD = Object.keys(STATUS).filter(k => !STATUS[k].buff);
  const dispel = (u, n) => { while (n-- > 0) { const l = BAD.filter(k => has(u, k)); if (!l.length) return; u.st[pick(l)].t = 0; } };
  // Ailment (Frozen, Stun, Immobilize): bos menahannya selama Resilience belum habis; yang lain, peluangnya dibelah dua setiap kali kena lagi.
  function sunder(B, u, k, by) {
    u.resil -= STATUS[k].ail; B.ev.push({ e: 'resil', id: u.id, v: Math.max(0, u.resil), at: B.t0 + .16 }); if (u.resil > 0) return;
    u.resil = 0; u.broken = T.resilTurns + 1; inflict(B, u, 'goyah', 3); hurt(B, u, Math.min(u.max * .05, atkOf(B, by)), { el: 'fisik', kind: 'bump', from: by.id, late: .16, at: B.t0 + .3 });
  }
  function inflict(B, u, k, t, v = 0, o = {}) {
    if (u.hp <= 0) return; const ail = STATUS[k].ail;
    if (ail) { if (u.resil > 0) { sunder(B, u, k, o.by); return; } if (has(u, 'beku') || has(u, 'pingsan')) return; u.hard++; }
    const p = has(u, k) ? u.st[k] : null; if (k === 'dingin') v = Math.min(10, (p ? p.v : 0) + v); else if (k === 'retak') v = Math.min(3, (p ? p.v : 0) + 1); else if (p) { t = k === 'racun' ? Math.min(6, t + p.t) : Math.max(t, p.t); v = Math.max(v, p.v); }
    u.st[k] = { t, v, by: o.by ? o.by.id : null }; B.ev.push({ e: 'status', id: u.id, k, at: B.t0 + .16 });
  }
  // Peluang akhir = Base Chance x (1 + Effect Hit Rate) / (1 + Effect RES).
  const lands = (a, u, p, k) => rng() < p * (1 + (a.a.eh || 0)) / (1 + (u.a.er || 0)) * (STATUS[k].ail && !(u.resil > 0) ? Math.pow(.5, u.hard) : 1);
  function hurt(B, u, v, o) { // o: keterangan untuk layar
    if (u.shield > 0) { const a = Math.min(u.shield, v); u.shield -= a; v -= a; o.shielded = a; if (u.shield <= 0 && u.ward) { u.ward = 0; u.broke = true; } }
    const by = mine({ id: o.from ?? FOE_ID }) ? B.team[o.from] : null; if (by && !mine(u)) by.dealt += v; u.hp -= v; if (mine(u) && u.hp <= 0) rescue(B, u);
    B.ev.push({ e: 'hit', id: u.id, v: v || o.shielded || 0, hp: Math.max(0, u.hp), sh: u.shield || 0, at: B.t0 + .12, ...o });
    if (u.hp <= 0 && !mine(u)) { B.kills++; B.ev.push({ e: 'kill', id: u.id, k: u.k, boss: u.boss, part: u.part, at: B.t0 + .14 + (o.late || 0) }); if (by && by.hp > 0 && by.a.trig.reap) heal(B, by, by, by.a.trig.reap); }
    else if (u.hp <= 0 && !u.dead) { u.hp = 0; u.dead = true; u.summon = null; u.shield = 0; u.st = {}; B.ev.push({ e: 'down', id: u.id, at: B.t0 + .2 }); }
  }
  function rescue(B, u) {
    const t = u.a.trig, back = p => { u.hp = u.a.hp * p; B.ev.push({ e: 'revive', id: u.id, hp: u.hp, at: B.t0 + .3 }); };
    if (t.revive && !u.revived) { u.revived = true; dispel(u, 99); back(Math.min(.8, t.revive)); }
    else if (!B.raised && B.team.some(h => h !== u && h.hp > 0 && h.a.trig.regen)) { B.raised = true; dispel(u, 99); back(.3); }
  }
  // Besarnya mengikuti HP maksimal penyembuhnya (by).
  function heal(B, by, u, p) { if (u.hp <= 0) return; const v = Math.min(u.a.hp - u.hp, by.a.hp * p * (1 + (by.a.healb || 0))); if (v <= 0) return; u.hp += v; B.ev.push({ e: 'heal', id: u.id, v, hp: u.hp, at: B.t0 + .15 }); }
  function guard(B, u, v) { if (u.hp <= 0) return; u.shield = Math.max(u.shield, Math.min(u.a.hp * .8, v)); u.shieldT = 3; sync(B, u, B.t0 + .1); }
  const elem = (a, t, el) => { const af = a.a.aff, k = !af ? 0 : el === 'fisik' ? Object.values(af).reduce((x, y) => x + y, 0) / 5 + a.a.mastp : af[el] + a.a.mast; return (1 + k) / (1 + ((t.a.resist || {})[el] || 0)); };
  // Urutan: buta, menghindar, ATK x pengali, DEF, elemen, penguat dan ketahanan, lalu kritikal atau block (tidak bisa bersamaan).
  function strike(B, a, t, mult, el, o = {}) {
    if (t.hp <= 0) return 0; const late = o.late || 0, base = { from: a.id, el, arc: o.arc, kind: o.kind, late, at: B.t0 + .12 + late }, acc = a.a.acc + buf(a, 'acc'), trig = a.a.trig || {}, ours = mine(a);
    if ((a.blind && rng() < .5) || rng() < Math.max(0, t.a.dodge - acc * .5) && !o.sure) { B.ev.push({ e: 'miss', id: t.id, at: base.at }); return 0; }
    const A = atkOf(B, a); let v = A * mult * A / (A + defOf(B, t)) * elem(a, t, el) * (.95 + rng() * .1);
    if (has(t, 'rapuh')) v *= 1.25; v *= (1 + .05 * buf(t, 'retak')) * (1 + buf(a, 'boost')); if (el === 'air' && has(t, 'dingin')) v *= 1 + .05 * t.st.dingin.v;
    if (ours) { if (o.kind === 'skill') v *= 1 + a.a.skill; if (t.boss) v *= 1 + (trig.slayer || 0); } else v *= (1 - t.a.dres) * (1 - Math.min(.3, aura(B, t, 'oath')));
    const r = rng(), cr = Math.max(0, a.a.crit + buf(a, 'crit') - (t.a.critres || 0)), bl = Math.max(0, t.a.block - acc);
    const crit = r < cr, block = !crit && r < cr + bl; v *= crit ? Math.max(1.3, a.a.critd - (t.a.critres || 0)) : block ? 1 - (t.a.beff || .5) : 1;
    const g = !ours && has(t, 'vigil') && B.team[t.st.vigil.by]; if (g && g.hp > 0 && g !== t) { const rest = v * t.st.vigil.v; v -= rest; hurt(B, g, rest, { el, kind: 'vigil', from: a.id, late, at: base.at }); }
    hurt(B, t, v, { ...base, crit, block, weak: t.weak === el, res: t.res === el });
    if (ours) {
      if (a.a.leech && o.kind !== 'pet') heal(B, a, a, Math.min(.05, v * a.a.leech / a.a.hp)); if (trig.chill && t.hp > 0 && o.kind !== 'pet') inflict(B, t, 'dingin', 3, 1);
      if (el === 'cahaya' && o.kind === 'skill' && has(t, 'elek') && !o.arc) { t.st.elek.t = 0; const n = alive(B).filter(x => x !== t && gap(t, x) <= 2); for (const x of [t, ...(n.length ? [pick(n)] : [])]) strike(B, a, x, .5, 'cahaya', { kind: 'pet', arc: 1 }); }
    } else if (a.hp > 0 && t.hp > 0) {
      if (has(t, 'reflect') && t.shield > 0) hurt(B, a, v * t.st.reflect.v, { el: 'cahaya', kind: 'bump', from: t.id, late: .1, at: base.at });
      if (block && t.a.trig.counter && dist(t, a) <= Math.max(1, t.a.range)) strike(B, t, a, t.a.trig.counter, t.a.el, { kind: 'counter', late: .18 });
      else if (!block && has(t, 'siaga') && gap(t, a) <= 1) strike(B, t, a, t.st.siaga.v, 'cahaya', { kind: 'counter', late: .18 });
    }
    return v;
  }
  function push(B, t, dir, n, by) { // terdorong; menabrak sesuatu memberi dmg 10% HP maksimal, dibatasi 60% ATK penyerang
    if (t.hp <= 0 || t.boss === 2) return; let c = t.c, r = t.r, bump = false; for (let i = 0; i < n; i++) { if (free(B, t, c + dir[0], r + dir[1])) { c += dir[0]; r += dir[1]; } else { bump = true; break; } }
    if (c !== t.c || r !== t.r) { t.c = c; t.r = r; B.ev.push({ e: 'move', id: t.id, c, r, at: B.t0 + .16, d: .14 }); } if (bump) hurt(B, t, Math.min((t.max || t.a.hp) * .1, atkOf(B, by) * .6), { el: 'fisik', kind: 'bump', from: by.id, late: .16, at: B.t0 + .28 });
  }

  // ---- Giliran tokoh
  // Arah utama dari a ke b: mendatar atau tegak. 'baris' mengenai semua musuh searah sasaran di jalur tokoh.
  const toward = (a, b) => { const x = b.c + (b.s - 1) / 2 - a.c - ((a.s || 1) - 1) / 2, y = b.r + (b.s - 1) / 2 - a.r - ((a.s || 1) - 1) / 2; return Math.abs(x) >= Math.abs(y) ? [Math.sign(x) || 1, 0] : [0, Math.sign(y)]; };
  const inLine = (h, t, f) => { const [x, y] = toward(h, t); return x ? f.r <= h.r && h.r < f.r + f.s && Math.sign(f.c - h.c) === x : f.c <= h.c && h.c < f.c + f.s && Math.sign(f.r - h.r) === y; };
  const splash = (B, d, t, h) => alive(B).filter(f => f === t && d.area !== 'diri' || (d.area === 'semua' || (d.area === 'diri' ? gap({ s: 1, ...h }, f) <= d.r : d.area === 'dekat' ? gap(t, f) <= (d.r || 1) : d.area === 'baris' && inLine(h, t, f))));
  const level = (p, f) => p.r >= f.r && p.r < f.r + f.s; // sejajar mendatar, posisi pukul yang paling enak dilihat
  // Pilih petak dan sasaran terbaik: kena paling banyak, hindari petak yang diincar bos, penyihir menjaga jarak.
  function plan(B, h, cells, d) {
    const self = d.area === 'diri', far = h.a.range > 1 && !self, foes = alive(B), range = self || d.area === 'semua' ? 99 : h.a.range; let best = null;
    for (const p of cells) { const near = Math.min(...foes.map(f => dist(h, f, p.c, p.r))), risk = marked(B, p.c, p.r) ? 25 : 0;
      for (const f of foes) if (dist(h, f, p.c, p.r) <= range && (!self || gap(h, f, p.c, p.r) <= d.r)) { const hits = splash(B, d, f, { c: p.c, r: p.r }).length, s = hits * 10 - risk - p.d * .4 + (far ? Math.min(near, 4) * 1.5 : level(p, f) ? .9 : 0) + (1 - f.hp / f.max) * 3 - f.hp / f.max * .5; if (!best || s > best.s) best = { s, p, f }; } }
    return best;
  }
  const part = u => u.hp / u.a.hp, weakest = B => up(B).sort((a, b) => part(a) - part(b))[0], sup = d => !d.dmg && !d.dot && !d.summon;
  // Skill bertahan menunggu saat dibutuhkan. Yang untuk sekutu melihat anggota tim dengan HP% terendah.
  const wanted = (B, h, d) => { if (!sup(d)) return !d.summon || !h.summon; const low = d.healTo || d.shieldTo ? part(weakest(B)) : part(h); if ((d.buff || d.top) && !d.hurt) return true; if (d.taunt) return h.shield <= 0 && (low < .95 || part(weakest(B)) < .75); return d.heal ? low < .7 : h.shield <= 0 && low < .95; };
  function heroTurn(B, h) {
    const cells = reach(B, h, h.a.move + buf(h, 'move')), cures = d => (d.heal || d.shield || d.shieldDef) && (part(h) < .45 || (d.healTo || d.shieldTo) && part(weakest(B)) < .45);
    // Pengobatan didahulukan saat gawat, lalu urutan slot.
    const ready = h.skills.filter(s => s.cd <= 0 && wanted(B, h, s.def)), order = [...ready.filter(s => cures(s.def)), ...ready.filter(s => !cures(s.def))];
    for (const s of order) {
      const d = s.def, pl = sup(d) || d.summon ? plan(B, h, cells, { area: 'satu' }) || { p: safest(B, h, cells) } : plan(B, h, d.leap ? jump(B, h, d.leap) : cells, d); if (!pl) continue;
      go(B, h, pl.p, d.leap); cast(B, h, s, pl.f); return;
    }
    const pl = plan(B, h, cells, { area: 'satu' });
    if (pl) { go(B, h, pl.p); B.ev.push({ e: 'attack', id: h.id, to: pl.f.id, el: h.a.el, far: h.a.range > 1, at: B.t0 }); B.t0 += .08; strike(B, h, pl.f, 1, h.a.el, { kind: 'basic' }); if (h.a.trig.spore) dot(B, h, pl.f, 'racun', h.a.trig.spore, 'gelap'); return; }
    go(B, h, safest(B, h, cells));
  }
  const safest = (B, h, cells) => cells.map(p => ({ p, s: Math.min(...alive(B).map(f => dist(h, f, p.c, p.r))) + (marked(B, p.c, p.r) ? 9 : 0) })).sort((a, b) => a.s - b.s || a.p.d - b.p.d)[0].p;
  function dot(B, h, t, k, mult, el) { if (t.hp <= 0) return; const A = atkOf(B, h); inflict(B, t, k, DOT_TURNS, A * mult * A / (A + defOf(B, t)) * elem(h, t, el) * (1 + buf(h, 'boost')) * (1 + h.a.skill + (k === 'racun' && h.a.trig.venom || 0)) / DOT_TURNS, { by: h }); }
  function cast(B, h, s, f) {
    const d = s.def, m = s.mult, list = f && (d.dmg || d.dot) ? splash(B, d, f, h) : [], soft = 1 + (m - 1) * .25, friends = up(B).filter(x => x !== h);
    s.cd = d.cd + 1; B.ev.push({ e: 'skill', id: h.id, sk: s.id, el: d.el, col: d.col, icon: d.icon, area: d.area, to: list.map(x => x.id), at: B.t0 }); B.t0 += .22; B.slow = .2; // pukulan jatuh .34 detik setelah gerakan mulai, sama dengan Rig.HIT
    // Bertahan hanya ikut sebagian dari pengali slot, supaya slot tinggi tidak membuat kebal.
    const low = weakest(B), cured = d.healTo === 'all' ? up(B) : d.healTo === 'low' ? [low] : [h];
    if (d.heal) for (const x of cured) heal(B, h, x, Math.min(.6, d.heal * soft)); if (d.dispel) for (const x of cured) dispel(x, d.dispel); if (d.cleanse) for (const x of up(B)) dispel(x, d.cleanse);
    if (d.shield || d.shieldDef) for (const x of new Set(d.shieldTo === 'low' ? [low] : d.shieldTo === 'both' ? [h, weakest({ team: friends }) || h] : [h])) guard(B, x, (d.shield ? h.a.hp * d.shield : h.a.def * d.shieldDef) * soft);
    const buffs = (x, b, own) => { for (const k in b) inflict(B, x, k, d.time + own, b[k] * (k === 'atk' || k === 'boost' ? soft : 1), { by: h }); };
    if (d.buff) buffs(h, d.buff, 1); if (d.ally) for (const x of friends) buffs(x, d.ally, 0); if (d.top) { const x = up(B).sort((a, b) => b.a.atk - a.a.atk)[0]; buffs(x, d.top, x === h ? 1 : 0); }
    if (d.taunt) for (const x of alive(B)) if (gap(h, x) <= d.taunt) inflict(B, x, 'tantang', 1, 0, { by: h });
    if (d.detonate) for (const x of list) if (has(x, 'racun')) { const q = x.st.racun; hurt(B, x, q.v * q.t, { el: 'gelap', kind: 'dot', k: 'racun', from: h.id, at: B.t0 }); q.t = 0; }
    let dealt = 0;
    if (d.dmg && d.hits) for (let i = 0; i < d.hits; i++) { const near = list[0] && list[0].hp > 0 && (d.single || i % 2 === 0) ? list[0] : pick(alive(B).filter(x => dist(h, x) <= h.a.range + 2)); if (near && strike(B, h, near, d.dmg * m, d.el, { kind: 'skill', late: i * .05 })) { if (d.shat && rng() < d.shat) inflict(B, near, 'retak', 2); if (d.burnp && lands(h, near, d.burnp, 'bakar')) dot(B, h, near, 'bakar', d.burn * m, 'api'); } }
    else if (d.dmg) for (let i = 0; i < (d.multi || 1); i++) for (const x of list) dealt += strike(B, h, x, d.dmg * m, d.el, { kind: 'skill', late: i * .06 });
    if (d.ls && dealt) heal(B, h, h, Math.min(.2, dealt * d.ls / h.a.hp));
    for (const x of list) if (x.hp > 0) {
      if (d.dot) dot(B, h, x, d.dot[0], d.dot[1] * m, d.el); if (d.cold) inflict(B, x, 'dingin', 3, d.cold); if (d.knock) push(B, x, toward(h, x), d.knock, h);
      if (d.st && x.hp > 0 && lands(h, x, d.st[1] + (d.st[0] === 'beku' && has(x, 'basah') ? .3 : 0), d.st[0])) inflict(B, x, d.st[0], d.st[2], 0, { by: h });
    }
    if (d.summon) h.summon = { id: s.id, t: d.time, mult: d.summon * m * (1 + h.a.skill + (h.a.trig.bond || 0)), el: d.el, col: d.col };
    if (h.a.trig.echo && rng() < h.a.trig.echo) for (const o of h.skills) if (o !== s && o.cd > 0) o.cd--;
    B.t0 += (d.hits || 0) * .04;
  }
  const lead = B => up(B).sort((a, b) => a.pos - b.pos)[0]; // peliharaan mengikuti tokoh terdepan yang masih berdiri
  function helpers(B, h) { // peliharaan dan panggilan bergerak setelah tokoh, tidak menghabiskan giliran
    const near = () => alive(B).sort((a, b) => dist(h, a) - dist(h, b))[0];
    if (h.summon && near()) { B.t0 += .16; const f = near(); B.ev.push({ e: 'summon', id: h.id, to: f.id, at: B.t0 }); strike(B, h, f, h.summon.mult, h.summon.el, { kind: 'pet' }); if (--h.summon.t <= 0) h.summon = null; }
    const p = B.pet; if (p && lead(B) === h && near() && h.turns % p.every === 0) { B.t0 += .14; const f = near(), m = p.mult * (1 + (h.a.trig.bond || 0)); B.ev.push({ e: 'pet', id: h.id, to: f.id, at: B.t0 }); if (p.hit) for (const x of p.area ? alive(B) : [f]) strike(B, h, x, p.hit * m * .8, 'fisik', { kind: 'pet' }); for (const x of up(B)) { if (p.heal) heal(B, x, x, p.heal * p.mult); if (p.shield) guard(B, x, x.a.hp * p.shield * p.mult); } }
  }

  // ---- Giliran musuh
  // Sasaran: tokoh yang memakai Taunt, kalau tidak yang terdekat.
  const prey = (B, u) => { const t = has(u, 'tantang') && B.team[u.st.tantang.by]; return t && t.hp > 0 ? t : up(B).sort((a, b) => dist(u, a) - dist(u, b) || part(a) - part(b))[0]; };
  const burst = B => { for (const h of up(B)) if (h.broke) { h.broke = false; if (h.a.trig.ward) for (const x of alive(B)) if (gap(h, x) <= 1) { strike(B, h, x, 1, 'angin', { kind: 'counter' }); push(B, x, toward(h, x), 1, h); } } };
  const afflict = (B, u, h, s, sure) => { if (h.hp > 0 && s && (sure || lands(u, h, s[1], s[0]))) inflict(B, h, s[0], s[2], dotOf(B, u, h, s[0]), { by: u }); };
  function foeTurn(B, u) {
    if (B.mark && B.mark.by === u.id) { // jurus bos yang sudah diancang-ancang satu giliran sebelumnya
      const cells = B.mark.cells; B.mark = null; B.ev.push({ e: 'slam', id: u.id, cells, at: B.t0 }); for (const h of up(B)) if (cells.some(m => m[0] === h.c && m[1] === h.r)) { strike(B, u, h, 2.4, u.f.el, { kind: 'slam', sure: true }); afflict(B, u, h, u.f.st, !(u.f.st && STATUS[u.f.st[0]].ail)); } return;
    }
    if (u.boss === 2 && ++u.count % 3 === 0) { const h = up(B).sort((a, b) => b.dealt - a.dealt)[0], cells = []; for (let c = h.c - 1; c <= h.c + 1; c++) for (let r = h.r - 1; r <= h.r + 1; r++) if (open(B, c, r) && (rng() < .8 || (c === h.c && r === h.r))) cells.push([c, r]); B.mark = { by: u.id, cells }; B.ev.push({ e: 'aim', id: u.id, at: B.t0 }); return; }
    const h = prey(B, u), cells = reach(B, u, u.a.move), ok = cells.filter(p => dist(u, h, p.c, p.r) <= u.a.range), p = ok.length ? ok.sort((a, b) => (u.a.range > 1 ? dist(u, h, b.c, b.r) - dist(u, h, a.c, a.r) : 0) || a.d - b.d + (level(h, { r: b.r, s: u.s }) - level(h, { r: a.r, s: u.s })) * 1.5)[0] : cells.sort((a, b) => dist(u, h, a.c, a.r) - dist(u, h, b.c, b.r) || a.d - b.d)[0];
    go(B, u, p); const t = ok.length ? h : up(B).find(x => dist(u, x) <= u.a.range && !has(u, 'tantang')); if (!t) return; // jalan ke sasaran tertutup: pukul siapa pun yang terjangkau
    B.ev.push({ e: 'attack', id: u.id, to: t.id, el: u.f.el, far: u.a.range > 1, at: B.t0 }); const v = strike(B, u, t, 1, u.f.el, { kind: 'foe' });
    if (v && t.hp > 0) { afflict(B, u, t, u.f.st); if (u.f.knock && rng() < u.f.knock) push(B, t, toward(u, t), 1, u); }
  }
  const dotOf = (B, u, h, k) => k === 'bakar' || k === 'racun' ? atkOf(B, u) ** 2 / (atkOf(B, u) + defOf(B, h)) * .25 : 0;

  // ---- Alur
  // Semua kelompok sudah berdiri di tempatnya sejak awal. Yang besar mengambil tempat 3x3.
  function spawn(B, w) {
    const at = B.map.foes.filter(f => f.group === w).sort((a, b) => b.s - a.s);
    return B.waves[w].map((x, i) => {
      const f = FOES[x.k], s = x.boss === 2 ? 3 : 1, part = x.part || 1, late = Math.max(0, B.n - T.lateFrom), base = T.foeHp * T.teamHp * Math.pow(T.foeHpGrow, B.n - 1) * Math.pow(T.lateHp, late), hp = base * f.hp * (x.boss === 2 ? T.boss : x.boss ? T.mini : part);
      return { id: B.uid++, k: x.k, f, group: w, boss: x.boss || 0, part, c: at[i].c, r: at[i].r, s, hp, max: hp, weak: f.weak, res: f.res, st: {}, shield: 0, count: 0, hard: 0, resil: x.boss ? T.resil : 0, broken: 0,
        a: { atk: T.foeDmg * T.teamDmg * Math.pow(T.foeDmgGrow, B.n - 1) * Math.pow(T.lateDmg, late) * f.atk * (x.boss === 2 ? 1.5 : x.boss ? 1.25 : part), def: base / T.teamHp * f.def * T.foeDef, spd: f.spd * (x.boss === 2 ? 1.25 : 1) * (x.boss ? T.bossSpd : 1), crit: .05, critd: 1.5, critres: x.boss ? .05 : 0, block: f.block || 0, acc: Math.min(.25, B.n * .002), dodge: f.dodge || 0, resist: { [f.res]: .35, [f.weak]: -.25 }, range: f.range || 1, move: f.move }, next: 0 };
    });
  }
  const waiting = B => B.groups.flatMap((g, i) => B.beat.has(i) ? [] : g); // musuh yang masih berjaga
  // Pertarungan dimulai dari petak tempat semua orang sedang berdiri.
  function engage(B, w) {
    const room = B.map.foes.find(f => f.group === w).room; B.wave = w; B.foes = B.groups[w]; B.path = null; B.zone = [room.ox - 3, room.oy - 3, room.ox + P.IW + 2, room.oy + P.IH + 2].map((v, i) => Math.max(0, Math.min((i % 2 ? B.map.H : B.map.W) - 1, v)));
    B.shut = new Set(); for (const f of waiting(B)) if (f.group !== w) for (let i = 0; i < f.s; i++) for (let j = 0; j < f.s; j++) B.shut.add((f.r + j) * B.map.W + f.c + i);
    B.seen.add(room.id); spread(B); B.phase = 'fight'; B.round = 1; B.acts = 0; B.mark = null; B.wait = .45;
    for (const u of B.foes) u.next = B.now + delay(u) * (.7 + rng() * .4);
    for (const h of B.team) { h.next = B.now + delay(h) * (.45 + h.pos * .05); if (h.a.trig.ward) { h.shield = Math.max(h.shield, h.a.hp * h.a.trig.ward); h.shieldT = 4; h.ward = 1; sync(B, h); } }
    B.ev.push({ e: 'wave', w, boss: Math.max(...B.waves[w].map(x => x.boss || 0)), at: 0 });
  }
  function cleared(B) { // satu kelompok kalah: pulih sedikit, yang tumbang bangkit, lalu kembali berbaris
    B.beat.add(B.wave); B.foes = []; B.mark = null; B.zone = null; const last = B.beat.size === B.groups.length;
    for (const h of B.team) { if (h.hp > 0) heal(B, h, h, .12); h.st = {}; h.summon = null; if (h.dead) { h.dead = false; h.hp = h.a.hp * T.comeback; B.ev.push({ e: 'revive', id: h.id, hp: h.hp, at: B.t0 + .35 }); } }
    B.ev.push({ e: 'clear', w: B.wave, at: B.t0 }); if (B.mode.type !== 'stage' && last) { B.phase = 'won'; B.ev.push({ e: 'won', at: B.t0 }); return; }
    B.phase = 'walk'; B.wait = B.t0 + .7; regroup(B);
  }

  // ---- Menjelajah
  const line = B => [...B.team].sort((a, b) => a.pos - b.pos), guarded = (B, o) => o.group !== undefined && !B.beat.has(o.group) && !!B.groups[o.group];
  const foeAt = (B, c, r) => waiting(B).find(f => over(f, c, r)), blocked = B => (c, r) => !!foeAt(B, c, r);
  // Petak kosong terdekat dari p yang belum dipakai.
  function nearest(B, p, used, ok = () => true) { const q = [p], seen = new Set([p + '']); for (const a of q) { if (!used.some(u => u[0] === a[0] && u[1] === a[1]) && ok(a)) return a; for (const [x, y] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const n = [a[0] + x, a[1] + y]; if (B.map.g[n[1]] && B.map.g[n[1]][n[0]] === 1 && !foeAt(B, n[0], n[1]) && !seen.has(n + '')) { seen.add(n + ''); q.push(n); } } } return p; }
  function spread(B) { const used = []; for (const h of line(B)) { h.way = []; const p = nearest(B, [h.c, h.r], used); used.push(p); if (p[0] !== h.c || p[1] !== h.r) walk(B, h, p); } } // berbalik arah bisa membuat dua tokoh sepetak
  function walk(B, h, p) { h.c = p[0]; h.r = p[1]; B.ev.push({ e: 'move', id: h.id, c: p[0], r: p[1], at: 0, d: PACE, walk: 1 }); }
  function regroup(B) { const l = line(B), used = [[l[0].c, l[0].r]]; let to = used[0]; for (const h of l.slice(1)) { to = nearest(B, to, used); used.push(to); const p = P.path(B.map, [h.c, h.r], to, blocked(B)); h.way = p ? p.slice(1) : [to]; } }
  const leader = B => line(B)[0];
  // Masuk ke ruangan yang masih dijaga memulai pertarungan: pemimpin maju satu petak, dua lainnya menyusul ke dalam, lalu semua bertarung dari situ.
  const inside = (q, c, r) => c >= q.ox && r >= q.oy && c < q.ox + P.IW && r < q.oy + P.IH;
  const guardAt = (B, c, r) => { const f = waiting(B).find(x => inside(B.map.foes.find(y => y.group === x.group).room, c, r)); return f ? f.group : -1; };
  function muster(B, w, dir) {
    const room = B.map.foes.find(f => f.group === w).room, [l, ...rest] = line(B), on = [l.c + dir[0], l.r + dir[1]], ok = p => inside(room, p[0], p[1]); B.path = null; B.muster = w; if (!B.seen.has(room.id)) { B.seen.add(room.id); B.ev.push({ e: 'room', id: room.id, at: 0 }); }
    const step = (dir[0] || dir[1]) && ok(on) && B.map.g[on[1]][on[0]] === 1 && !foeAt(B, on[0], on[1]), to = step ? on : [l.c, l.r], used = [to]; if (step) l.way = [on];
    for (const h of rest) { const p = nearest(B, ok([h.c, h.r]) ? [h.c, h.r] : to, used, ok), q = P.path(B.map, [h.c, h.r], p, blocked(B)); used.push(p); h.way = q ? q.slice(1) : [p]; }
  }
  // Tujuan: petak, monster, atau benda. Rutenya menghindari monster lain; kalau jalannya tertutup mereka, langsung menuju mereka.
  function route(B, to, force) {
    const h = leader(B), foe = foeAt(B, to[0], to[1]), ends = foe ? Array.from({ length: foe.s * foe.s }, (_, i) => [foe.c + i % foe.s, foe.r + Math.floor(i / foe.s)]) : [to]; let best = null;
    for (const e of ends) { const p = P.path(B.map, [h.c, h.r], e, blocked(B)); if (p && (!best || p.length < best.length)) best = p; } if (!best && force) best = P.path(B.map, [h.c, h.r], to); return best;
  }
  function visit(B, to) { if (B.phase !== 'walk' || B.muster >= 0) return false; const p = route(B, to, true); if (!p) return false; B.path = p.slice(1); return true; }
  const spotOf = o => [o.c, o.r];
  // Auto: harta terdekat dulu, kuil hanya kalau ada yang terluka, lalu gerbang.
  function choose(B) {
    if (B.mode.type !== 'stage') { const w = B.groups.findIndex((_, i) => !B.beat.has(i)), h = leader(B); if (w < 0) return; const p = B.groups[w].map(f => route(B, [f.c, f.r], true)).filter(Boolean).sort((a, b) => a.length - b.length)[0]; if (p) B.path = p.slice(1); return; }
    const want = B.map.objs.filter(o => o.k !== 'gerbang' && !B.got.has(o.id) && (o.k !== 'kuil' || B.team.some(h => h.hp < h.a.hp * .85))), list = want.map(o => route(B, spotOf(o))).filter(Boolean).sort((a, b) => a.length - b.length);
    const p = list[0] || (want[0] && route(B, spotOf(want[0]), true)) || route(B, spotOf(B.map.objs.find(o => o.k === 'gerbang')), true); if (p) B.path = p.slice(1);
  }
  function touch(B, o) {
    if (guarded(B, o)) { engage(B, o.group); return; } if (B.got.has(o.id) && o.k !== 'gerbang') return;
    if (o.k === 'gerbang') { B.phase = 'won'; B.ev.push({ e: 'exit', at: 0 }, { e: 'won', at: 0 }); return; }
    B.got.add(o.id); B.ev.push({ e: 'open', id: o.id, k: o.k, c: o.c, r: o.r, at: 0 }); B.wait = .5; if (o.k === 'kuil') for (const h of B.team) { B.t0 = 0; heal(B, h, h, .3); }
  }
  function explore(B) { // satu langkah
    if (B.team.some(h => h.way.length)) { B.wait = PACE; for (const h of line(B)) if (h.way.length) walk(B, h, h.way.shift()); return; }
    if (B.muster >= 0) { const w = B.muster; B.muster = -1; engage(B, w); return; } const l = leader(B), here = guardAt(B, l.c, l.r); if (here >= 0) { muster(B, here, [0, 0]); return; }
    if (!(B.path && B.path.length)) { if (B.path) { B.path = null; spread(B); } if (B.auto) { choose(B); if (B.path && !B.path.length) B.path = null; } if (!B.path) { B.wait = .05; return; } }
    const to = B.path[0], foe = foeAt(B, to[0], to[1]); if (foe) { engage(B, foe.group); return; } const o = B.map.objs.find(x => x.r === to[1] && to[0] >= x.c && to[0] < x.c + x.w); if (o) { B.path = null; spread(B); touch(B, o); return; }
    B.path.shift(); B.wait = PACE; const dir = [to[0] - l.c, to[1] - l.r]; let p = to; for (const h of line(B)) { const old = [h.c, h.r]; if (p[0] !== h.c || p[1] !== h.r) walk(B, h, p); p = old; }
    const w = guardAt(B, to[0], to[1]); if (w >= 0) { muster(B, w, dir); return; } const room = P.roomAt(B.map, to[0], to[1]); if (room && !B.seen.has(room.id)) { B.seen.add(room.id); B.ev.push({ e: 'room', id: room.id, at: 0 }); }
  }
  // Tempat terakhir di sebuah tahap, untuk disimpan. Pertarungan yang belum selesai diulang dari sebelum mulai.
  const place = B => ({ n: B.n, at: B.team.map(h => [h.c, h.r]), hp: B.team.map(h => +(h.hp / h.a.hp).toFixed(3)), seen: [...B.seen], beat: [...B.beat], got: [...B.got], fell: B.fell });
  function resume(S, run) { const B = start(S, { type: 'stage', n: run.n }), m = B.map; if (!run.at.every(([c, r]) => m.g[r] && m.g[r][c] === 1)) return B; B.team.forEach((h, i) => { [h.c, h.r] = run.at[i]; h.hp = h.a.hp * Math.max(.05, Math.min(1, run.hp[i])); }); B.seen = new Set(run.seen); B.beat = new Set(run.beat); for (const i of run.got) B.got.add(i); B.fell = run.fell; return B; }

  const nextUnit = B => units(B).sort((a, b) => a.next - b.next)[0];
  function turn(B) {
    const u = nextUnit(B), ours = mine(u); B.now = u.next; B.t0 = B.slow = 0; B.actor = u.id; B.ev.push({ e: 'turn', id: u.id, at: 0 });
    for (const k of ['bakar', 'racun']) if (has(u, k)) hurt(B, u, u.st[k].v, { el: k === 'bakar' ? 'api' : 'gelap', kind: 'dot', k, from: u.st[k].by, at: 0 });
    if (u.hp > 0) {
      if (ours) { u.turns++; for (const s of u.skills) s.cd = Math.max(0, s.cd - 1); if (u.a.trig.regen) heal(B, u, u, u.a.trig.regen); if (u.shieldT > 0 && --u.shieldT <= 0) { u.shield = 0; u.ward = 0; sync(B, u); } }
      if (has(u, 'beku') || has(u, 'pingsan')) B.ev.push({ e: 'skip', id: u.id, at: 0 }); else { u.blind = has(u, 'buta'); if (ours) { heroTurn(B, u); if (u.hp > 0) helpers(B, u); } else foeTurn(B, u); if (u.blind) { u.blind = false; if (u.st.buta) u.st.buta.t = 0; } }
      burst(B); if (u.broken > 0 && --u.broken <= 0) { u.resil = T.resil; u.hard = 0; B.ev.push({ e: 'resil', id: u.id, v: u.resil, at: B.t0 }); }
    }
    for (const k in u.st) if (u.st[k].t > 0) u.st[k].t--;
    u.next = B.now + delay(u); if (++B.acts >= units(B).length) { B.acts = 0; B.round++; }
    B.foes = alive(B); if (B.mark && !B.foes.some(f => f.id === B.mark.by)) B.mark = null; B.wait = B.t0 + (ours ? .42 : .34) + B.slow; if (B.team.some(h => h.dead)) B.fell = 1;
    if (!up(B).length) { B.phase = 'lost'; B.ev.push({ e: 'lost', at: B.t0 + .2 }); }
    else if (!B.foes.length) cleared(B);
    else if (B.round > B.max) { B.phase = 'lost'; B.late = true; B.ev.push({ e: 'lost', at: B.t0 }); }
  }
  function step(B, dt) {
    if (B.phase === 'won' || B.phase === 'lost') return; B.wait -= dt; if (B.wait > 0) return;
    if (B.phase === 'walk') { explore(B); return; }
    turn(B);
  }
  // Urutan giliran berikutnya, untuk ditampilkan.
  function order(B, n = 7) { const q = units(B).map(u => ({ u, t: u.next, d: delay(u) })), out = []; while (q.length && out.length < n) { q.sort((a, b) => a.t - b.t); out.push(q[0].u); q[0].t += q[0].d; } return out; }
  // Menjalankan sampai selesai tanpa layar; mengembalikan perkiraan detiknya.
  function simulate(B, onEvent) { let t = 0; B.auto = true; for (let i = 0; i < 2e4 && B.phase !== 'won' && B.phase !== 'lost'; i++) { t += Math.max(0, B.wait); B.wait = 0; step(B, 0); if (onEvent) B.ev.forEach(onEvent); B.ev.length = 0; } return t; }
  return { start, engage, resume, place, visit, leader, guarded, waiting, step, refresh, regionOf, delay, wavesOf, order, simulate, has, lead, mine, FOE_ID, setRng: f => { rng = f; } };
})();
if (typeof module !== 'undefined') module.exports = Battle;
