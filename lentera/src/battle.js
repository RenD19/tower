// Pertarungan otomatis bergiliran di atas petak 8 x 10 yang tegak (tokoh di bawah, musuh dari atas dan samping), mengikuti alur Sword x Staff:
// - Jeda giliran = 1000 / akar(SPD), jadi SPD empat kali lipat memberi giliran dua kali lebih sering.
// - Satu ronde = jumlah aksi sebanyak peserta (tokoh dan musuh). Peliharaan dan panggilan tidak dihitung.
// - Jeda skill dan lama status dihitung dari giliran pemiliknya sendiri.
// turn() menyelesaikan satu giliran sekaligus; step() hanya mengatur temponya. Layar menggambar dari B.ev, `at` = detik setelah giliran mulai.
const Battle = (() => {
  const D = typeof Data !== 'undefined' ? Data : require('./data.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const { T, FOES, REGIONS, SKILLS, PETS, CLASSES, STATUS } = D;
  const COLS = 8, ROWS = 10, HOME = [3, 8], WALK = .9, DOT_TURNS = 3;
  let rng = Math.random;
  const regionOf = n => REGIONS[Math.floor((n - 1) / D.PER_REGION) % REGIONS.length], pick = a => a[Math.floor(rng() * a.length)];

  // mode: { type: 'stage', n } | { type: 'trial', key, lv } | { type: 'tower', f }
  function wavesOf(mode) {
    const n = mode.type === 'stage' ? mode.n : mode.type === 'trial' ? G.trialStage(mode.lv) : G.towerStage(mode.f), reg = regionOf(n), waves = [];
    if (mode.type === 'stage') {
      const base = Math.min(4, 2 + Math.floor((n + 4) / 8)), count = n < 4 ? base : Math.min(7, Math.round(base * 1.75)), part = base / count; // part: musuh lebih banyak, kekuatan dan hadiah satu gelombang tetap
      for (let w = 0; w < 3; w++) waves.push(Array.from({ length: count }, (_, i) => ({ part, k: reg.foes[(n + w * 2 + i) % (n < 3 ? 1 : 3)] })));
      if (n % D.PER_REGION === 0) waves[2] = [{ k: reg.boss, boss: 2 }]; else if (n % 5 === 0) waves[2] = [{ k: reg.foes[n % 3], boss: 1 }, { k: reg.foes[0] }, { k: reg.foes[1] }];
    } else if (mode.type === 'trial') { const k = D.TRIALS[mode.key].foe; waves.push([0, 1, 2, 3].map(() => ({ k })), [{ k, boss: 2 }]); }
    else waves.push([0, 1, 2, 3].map(i => ({ k: reg.foes[i % 3] })), mode.f % 5 === 0 ? [{ k: reg.boss, boss: 2 }] : [{ k: reg.foes[mode.f % 3], boss: 1 }, { k: reg.foes[0] }]);
    return { n, reg, waves };
  }
  function start(S, mode) {
    const { n, reg, waves } = wavesOf(mode), st = G.stats(S);
    const B = { mode, n, cls: S.cls, region: reg, waves, wave: -1, phase: 'walk', wait: WALK, now: 0, round: 1, acts: 0, max: mode.type === 'stage' ? T.stageRounds : T.trialRounds, foes: [], ev: [], uid: 1, summon: null, kills: 0, mark: null, pet: null,
      hero: { id: 0, c: HOME[0], r: HOME[1], s: 1, hp: st.hp, shield: 0, shieldT: 0, st: {}, next: 0, a: st, dead: false, turns: 0 }, skills: [] };
    setSkills(S, B); return B;
  }
  function setSkills(S, B) {
    const old = Object.fromEntries(B.skills.map(s => [s.id, s.cd]));
    B.skills = S.slots.map((id, i) => id && i < G.openSlots(S) ? { id, slot: i, def: SKILLS[id], mult: G.skillMult(S, i), cd: old[id] ?? 0 } : null).filter(Boolean);
    B.pet = S.pet ? { ...PETS[S.pet], id: S.pet, mult: G.starMult(S.pets[S.pet].star), every: Math.max(1, Math.round(PETS[S.pet].cd / 2)) } : null;
  }
  // Dipakai setelah naik level atau ganti perlengkapan di tengah pertarungan.
  function refresh(S, B) { const h = B.hero, k = h.hp / h.a.hp; h.a = G.stats(S); h.hp = Math.min(h.a.hp, h.a.hp * k); setSkills(S, B); B.ev.push({ e: 'sync', id: 0, hp: h.hp, at: 0 }); }

  // ---- Petak
  const alive = B => B.foes.filter(f => f.hp > 0);
  const units = B => [B.hero, ...alive(B)];
  const dist = (a, b, c = a.c, r = a.r) => Math.max(0, b.c - (c + a.s - 1), c - (b.c + b.s - 1)) + Math.max(0, b.r - (r + a.s - 1), r - (b.r + b.s - 1));
  const free = (B, u, c, r) => c >= 0 && r >= 0 && c + u.s <= COLS && r + u.s <= ROWS && !units(B).some(o => o !== u && c < o.c + o.s && o.c < c + u.s && r < o.r + o.s && o.r < r + u.s);
  function reach(B, u, move) { // semua petak yang bisa dicapai beserta langkahnya
    const seen = new Map([[u.r * COLS + u.c, 0]]), out = [{ c: u.c, r: u.r, d: 0 }];
    for (let i = 0; i < out.length; i++) { const p = out[i]; if (p.d < move) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = p.c + x, r = p.r + y, k = r * COLS + c; if (!seen.has(k) && free(B, u, c, r)) { seen.set(k, 1); out.push({ c, r, d: p.d + 1 }); } } }
    return out;
  }
  const marked = (B, c, r) => B.mark && B.mark.cells.some(m => m[0] === c && m[1] === r);
  function go(B, u, p) { if (p.c === u.c && p.r === u.r) return; const d = Math.abs(p.c - u.c) + Math.abs(p.r - u.r); u.c = p.c; u.r = p.r; B.ev.push({ e: 'move', id: u.id, c: p.c, r: p.r, at: B.t0, d: .12 + d * .04 }); B.t0 += .14 + d * .04; }

  // ---- Status dan stat sesaat
  const has = (u, k) => u.st[k] && u.st[k].t > 0;
  const spdOf = u => u.a.spd * (1 + (has(u, 'spd') ? u.st.spd.v : 0)) * (has(u, 'lambat') ? .7 : 1);
  const defOf = u => u.a.def * (1 + (has(u, 'def') ? u.st.def.v : 0)) * (has(u, 'pecah') ? .7 : 1);
  function atkOf(B, u) { let k = 1 + (has(u, 'atk') ? u.st.atk.v : 0); if (u === B.hero) { const t = u.a.trig; k += (t.rage || 0) * (1 - u.hp / u.a.hp) + (t.zeal || 0) * Math.min(5, B.kills); } return u.a.atk * k * (has(u, 'lemah') ? .7 : 1); }
  const delay = u => 1000 / Math.sqrt(spdOf(u));
  function inflict(B, u, k, t, v = 0, src) {
    if (u.hp <= 0) return; const hard = k === 'beku' || k === 'pingsan';
    if (hard) { if (u.tough > 0 || has(u, 'beku') || has(u, 'pingsan')) return; u.tough = 3; } // tidak bisa dikunci terus-menerus
    const o = u.st[k]; if (k === 'dingin') v = Math.min(10, (has(u, k) ? o.v : 0) + v); else if (has(u, k)) { t = Math.max(t, o.t); v = Math.max(v, o.v); }
    u.st[k] = { t, v, el: src }; B.ev.push({ e: 'status', id: u.id, k, at: B.t0 + .16 });
  }
  function hurt(B, u, v, o) { // o: keterangan untuk layar
    if (u.shield > 0) { const a = Math.min(u.shield, v); u.shield -= a; v -= a; o.shielded = a; }
    u.hp -= v; const h = B.hero;
    if (u === h && u.hp <= 0 && h.a.trig.revive && !B.revived) { B.revived = true; u.hp = h.a.hp * Math.min(.8, h.a.trig.revive); B.ev.push({ e: 'revive', id: 0, hp: u.hp, at: B.t0 + .3 }); }
    B.ev.push({ e: 'hit', id: u.id, v: v || o.shielded || 0, hp: Math.max(0, u.hp), sh: u.shield || 0, at: B.t0 + .12, ...o });
    if (u.hp <= 0 && u !== h) { B.kills++; B.ev.push({ e: 'kill', id: u.id, k: u.k, boss: u.boss, part: u.part, at: B.t0 + .14 + (o.late || 0) }); if (h.a.trig.reap) heal(B, h.a.trig.reap); }
  }
  function heal(B, p) { const h = B.hero, v = Math.min(h.a.hp - h.hp, h.a.hp * p); if (v <= 0) return; h.hp += v; B.ev.push({ e: 'heal', id: 0, v, hp: h.hp, at: B.t0 + .15 }); }
  const elem = (a, t, el) => { const af = a.a.aff, k = !af ? 0 : (el === 'fisik' ? Object.values(af).reduce((x, y) => x + y, 0) / 5 : af[el]) + a.a.mast; return (1 + k) / (1 + (t.weak === el ? -.25 : t.res === el ? .35 : 0)); };
  // Urutan: buta, menghindar, ATK x pengali, DEF, elemen, penguat dan ketahanan, lalu kritikal atau block (tidak bisa bersamaan).
  function strike(B, a, t, mult, el, o = {}) {
    if (t.hp <= 0) return 0; const late = o.late || 0, base = { from: a.id, el, kind: o.kind, late, at: B.t0 + .12 + late };
    if ((has(a, 'buta') && rng() < .5) || rng() < Math.max(0, t.a.dodge - a.a.acc * .5) && !o.sure) { B.ev.push({ e: 'miss', id: t.id, at: base.at }); return 0; }
    const A = atkOf(B, a); let v = A * mult * A / (A + defOf(t)) * elem(a, t, el) * (.95 + rng() * .1);
    if (has(t, 'rapuh')) v *= 1.25; if (el === 'air' && has(t, 'dingin')) v *= 1 + .05 * t.st.dingin.v;
    if (a === B.hero) { if (o.kind === 'skill') v *= 1 + a.a.skill; if (t.boss) v *= 1 + (a.a.trig.slayer || 0); } else if (t === B.hero) v *= 1 - Math.min(.5, t.a.trig.guard || 0);
    const r = rng(), cr = Math.max(0, a.a.crit - (t.a.critres || 0)), bl = Math.max(0, t.a.block - a.a.acc);
    const crit = r < cr, block = !crit && r < cr + bl; v *= crit ? Math.max(1.3, a.a.critd) : block ? .5 : 1;
    hurt(B, t, v, { ...base, crit, block, weak: t.weak === el, res: t.res === el });
    if (a === B.hero) { if (a.a.leech && o.kind !== 'pet') heal(B, a.a.leech * .35); if (a.a.trig.chill && t.hp > 0 && o.kind !== 'pet') inflict(B, t, 'dingin', 3, 1); }
    else if (block && t.hp > 0 && a.hp > 0 && t.a.trig.counter && dist(t, a) <= Math.max(1, t.a.range)) strike(B, t, a, t.a.trig.counter, t.a.el, { kind: 'counter', late: .18 });
    return v;
  }
  function push(B, t, dir, n, by) { // terdorong; menabrak sesuatu memberi dmg 10% HP maksimal, dibatasi 60% ATK penyerang
    if (t.hp <= 0 || t.boss === 2) return; let c = t.c, r = t.r, bump = false; for (let i = 0; i < n; i++) { if (free(B, t, c + dir[0], r + dir[1])) { c += dir[0]; r += dir[1]; } else { bump = true; break; } }
    if (c !== t.c || r !== t.r) { t.c = c; t.r = r; B.ev.push({ e: 'move', id: t.id, c, r, at: B.t0 + .16, d: .14 }); } if (bump) hurt(B, t, Math.min((t.max || t.a.hp) * .1, atkOf(B, by) * .6), { el: 'fisik', kind: 'bump', from: by.id, late: .16, at: B.t0 + .28 });
  }

  // ---- Giliran tokoh
  const splash = (B, area, t, h) => area === 'semua' ? alive(B) : area === 'dekat' ? alive(B).filter(f => f === t || (Math.abs(f.c - t.c) <= 1 + (t.s - 1) && Math.abs(f.r - t.r) <= 1 + (t.s - 1))) : area === 'baris' ? alive(B).filter(f => f === t || inLine(h, t, f)) : [t];
  // Arah utama dari a ke b: mendatar atau tegak. 'baris' mengenai semua musuh searah sasaran di jalur tokoh.
  const toward = (a, b) => { const x = b.c + (b.s - 1) / 2 - a.c - ((a.s || 1) - 1) / 2, y = b.r + (b.s - 1) / 2 - a.r - ((a.s || 1) - 1) / 2; return Math.abs(x) >= Math.abs(y) ? [Math.sign(x) || 1, 0] : [0, Math.sign(y)]; };
  const inLine = (h, t, f) => { const [x, y] = toward(h, t); return x ? f.r <= h.r && h.r < f.r + f.s && Math.sign(f.c - h.c) === x : f.c <= h.c && h.c < f.c + f.s && Math.sign(f.r - h.r) === y; };
  const level = (p, f) => p.r >= f.r && p.r < f.r + f.s; // sejajar mendatar, posisi pukul yang paling enak dilihat
  // Pilih petak dan sasaran terbaik: kena paling banyak, hindari petak yang diincar bos, penyihir menjaga jarak.
  function plan(B, cells, area) {
    const h = B.hero, far = h.a.range > 1, foes = alive(B), range = area === 'semua' ? 99 : h.a.range; let best = null;
    for (const p of cells) { const near = Math.min(...foes.map(f => dist(h, f, p.c, p.r))), risk = marked(B, p.c, p.r) ? 25 : 0;
      for (const f of foes) if (dist(h, f, p.c, p.r) <= range) { const hits = splash(B, area, f, { c: p.c, r: p.r }).length, s = hits * 10 - risk - p.d * .4 + (far ? Math.min(near, 4) * 1.5 : level(p, f) ? .9 : 0) + (1 - f.hp / f.max) * 3 - f.hp / f.max * .5; if (!best || s > best.s) best = { s, p, f }; } }
    return best;
  }
  const wanted = (B, d) => { const h = B.hero, low = h.hp / h.a.hp; if (d.dmg || d.dot || d.summon) return !d.summon || !B.summon; if (d.buff) return true; return d.heal ? low < .7 : h.shield <= 0 && low < .95; };
  function heroTurn(B) {
    const h = B.hero, cells = reach(B, h, h.a.move), sup = d => !d.dmg && !d.dot && !d.summon;
    // Pengobatan didahulukan saat gawat, lalu urutan slot.
    const ready = B.skills.filter(s => s.cd <= 0 && wanted(B, s.def)), order = h.hp < h.a.hp * .45 ? [...ready.filter(s => s.def.heal || s.def.shield), ...ready.filter(s => !s.def.heal && !s.def.shield)] : ready;
    for (const s of order) {
      const d = s.def, pl = sup(d) || d.summon ? plan(B, cells, 'satu') || { p: safest(B, cells) } : plan(B, cells, d.area); if (!pl) continue;
      go(B, h, pl.p); cast(B, s, pl.f); return;
    }
    const pl = plan(B, cells, 'satu');
    if (pl) { go(B, h, pl.p); B.ev.push({ e: 'attack', id: 0, to: pl.f.id, el: h.a.el, far: h.a.range > 1, at: B.t0 }); B.t0 += .08; strike(B, h, pl.f, 1, h.a.el, { kind: 'basic' }); if (h.a.trig.spore) dot(B, pl.f, 'racun', h.a.trig.spore, 'gelap'); return; }
    go(B, h, safest(B, cells));
  }
  const safest = (B, cells) => cells.map(p => ({ p, s: Math.min(...alive(B).map(f => dist(B.hero, f, p.c, p.r))) + (marked(B, p.c, p.r) ? 9 : 0) })).sort((a, b) => a.s - b.s || a.p.d - b.p.d)[0].p;
  function dot(B, t, k, mult, el) { if (t.hp <= 0) return; const h = B.hero, A = atkOf(B, h); inflict(B, t, k, DOT_TURNS, A * mult * A / (A + defOf(t)) * elem(h, t, el) * (1 + h.a.skill + (h.a.trig.venom || 0)) / DOT_TURNS, el); }
  function cast(B, s, f) {
    const d = s.def, h = B.hero, m = s.mult, list = f && (d.dmg || d.dot) ? splash(B, d.area, f, h) : [], soft = 1 + (m - 1) * .25;
    s.cd = d.cd + 1; B.ev.push({ e: 'skill', id: 0, sk: s.id, el: d.el, col: d.col, icon: d.icon, area: d.area, to: list.map(x => x.id), at: B.t0 }); B.t0 += .22; B.slow = .2; // pukulan jatuh .34 detik setelah gerakan mulai, sama dengan Rig.HIT
    // Bertahan hanya ikut sebagian dari pengali slot, supaya slot tinggi tidak membuat kebal.
    if (d.heal) heal(B, Math.min(.6, d.heal * soft));
    if (d.shield) { h.shield = Math.max(h.shield, h.a.hp * Math.min(.8, d.shield * soft)); h.shieldT = 3; B.ev.push({ e: 'sync', id: 0, hp: h.hp, sh: h.shield, at: B.t0 + .1 }); }
    if (d.buff) for (const k in d.buff) inflict(B, h, k, d.time + 1, d.buff[k] * (k === 'atk' ? soft : 1));
    if (d.dmg && d.hits) for (let i = 0; i < d.hits; i++) { const near = list[0] && list[0].hp > 0 && i % 2 === 0 ? list[0] : pick(alive(B).filter(x => dist(h, x) <= h.a.range + 2).concat(alive(B).length ? [] : [])); if (near) strike(B, h, near, d.dmg * m, d.el, { kind: 'skill', late: i * .05 }); }
    else if (d.dmg) for (const x of list) strike(B, h, x, d.dmg * m, d.el, { kind: 'skill' });
    for (const x of list) if (x.hp > 0) {
      if (d.dot) dot(B, x, d.dot[0], d.dot[1] * m, d.el); if (d.cold) inflict(B, x, 'dingin', 3, d.cold); if (d.knock) push(B, x, toward(h, x), d.knock, h);
      if (d.st) { let p = d.st[1]; if (d.st[0] === 'beku' && has(x, 'basah')) p += .3; if (x.boss === 2 && (d.st[0] === 'beku' || d.st[0] === 'pingsan')) p *= .4; if (rng() < p) inflict(B, x, d.st[0], d.st[2]); }
    }
    if (d.summon) B.summon = { id: s.id, t: d.time, mult: d.summon * m * (1 + h.a.skill + (h.a.trig.bond || 0)), el: d.el, col: d.col };
    if (h.a.trig.echo && rng() < h.a.trig.echo) for (const o of B.skills) if (o !== s && o.cd > 0) o.cd--;
    B.t0 += (d.hits || 0) * .04;
  }
  function helpers(B) { // peliharaan dan panggilan bergerak setelah tokoh, tidak menghabiskan giliran
    const h = B.hero, near = () => alive(B).sort((a, b) => dist(h, a) - dist(h, b))[0];
    if (B.summon && near()) { B.t0 += .16; const f = near(); B.ev.push({ e: 'summon', to: f.id, at: B.t0 }); strike(B, h, f, B.summon.mult, B.summon.el, { kind: 'pet' }); if (--B.summon.t <= 0) B.summon = null; }
    const p = B.pet; if (p && near() && h.turns % p.every === 0) { B.t0 += .14; const f = near(), m = p.mult * (1 + (h.a.trig.bond || 0)); B.ev.push({ e: 'pet', to: f.id, at: B.t0 }); if (p.hit) for (const x of p.area ? alive(B) : [f]) strike(B, h, x, p.hit * m * .8, 'fisik', { kind: 'pet' }); if (p.heal) heal(B, p.heal * p.mult); if (p.shield) { h.shield = Math.max(h.shield, h.a.hp * p.shield * p.mult); h.shieldT = 3; B.ev.push({ e: 'sync', id: 0, hp: h.hp, sh: h.shield, at: B.t0 }); } }
  }

  // ---- Giliran musuh
  function foeTurn(B, u) {
    const h = B.hero;
    if (B.mark && B.mark.by === u.id) { // jurus bos yang sudah diancang-ancang satu giliran sebelumnya
      const cells = B.mark.cells; B.mark = null; B.ev.push({ e: 'slam', id: u.id, cells, at: B.t0 }); if (cells.some(m => m[0] === h.c && m[1] === h.r)) { strike(B, u, h, 2.4, 'fisik', { kind: 'slam', sure: true }); if (u.f.st) inflict(B, h, u.f.st[0], u.f.st[2], dotOf(B, u, u.f.st[0])); } return;
    }
    if (u.boss === 2 && ++u.count % 3 === 0) { const cells = []; for (let c = h.c - 1; c <= h.c + 1; c++) for (let r = h.r - 1; r <= h.r + 1; r++) if (c >= 0 && r >= 0 && c < COLS && r < ROWS && (rng() < .8 || (c === h.c && r === h.r))) cells.push([c, r]); B.mark = { by: u.id, cells }; B.ev.push({ e: 'aim', id: u.id, at: B.t0 }); return; }
    const cells = reach(B, u, u.a.move), ok = cells.filter(p => dist(u, h, p.c, p.r) <= u.a.range), p = ok.length ? ok.sort((a, b) => (u.a.range > 1 ? dist(u, h, b.c, b.r) - dist(u, h, a.c, a.r) : 0) || a.d - b.d + (level(h, { r: b.r, s: u.s }) - level(h, { r: a.r, s: u.s })) * 1.5)[0] : cells.sort((a, b) => dist(u, h, a.c, a.r) - dist(u, h, b.c, b.r) || a.d - b.d)[0];
    go(B, u, p); if (!ok.length) return;
    B.ev.push({ e: 'attack', id: u.id, to: 0, el: 'fisik', far: u.a.range > 1, at: B.t0 }); const v = strike(B, u, h, 1, 'fisik', { kind: 'foe' });
    if (v && h.hp > 0) { const s = u.f.st; if (s && rng() < s[1]) inflict(B, h, s[0], s[2], dotOf(B, u, s[0])); if (u.f.knock && rng() < u.f.knock) push(B, h, toward(u, h), 1, u); }
  }
  const dotOf = (B, u, k) => k === 'bakar' || k === 'racun' ? atkOf(B, u) ** 2 / (atkOf(B, u) + defOf(B.hero)) * .25 : 0;

  // ---- Alur
  function spawn(B) {
    const spots = [[3, 3], [5, 3], [1, 4], [6, 5], [4, 1], [2, 1], [1, 6], [6, 2]];
    B.foes = B.waves[B.wave].map((w, i) => {
      const f = FOES[w.k], s = w.boss === 2 ? 3 : 1, part = w.part || 1, base = T.foeHp * Math.pow(T.foeHpGrow, B.n - 1), hp = base * f.hp * (w.boss === 2 ? T.boss : w.boss ? T.mini : part), at = s === 3 ? [3, 2] : spots[i];
      return { id: B.uid++, k: w.k, f, boss: w.boss || 0, part, c: at[0], r: at[1], s, hp, max: hp, weak: f.weak, res: f.res, st: {}, shield: 0, count: 0, tough: 0,
        a: { atk: T.foeDmg * Math.pow(T.foeDmgGrow, B.n - 1) * f.atk * (w.boss === 2 ? 1.5 : w.boss ? 1.25 : part), def: base * f.def * T.foeDef, spd: f.spd * (w.boss === 2 ? 1.25 : 1), crit: .05, critd: 1.5, critres: w.boss ? .05 : 0, block: f.block || 0, acc: Math.min(.25, B.n * .002), dodge: f.dodge || 0, range: f.range || 1, move: f.move }, next: 0 };
    });
    for (const u of B.foes) { u.next = B.now + delay(u) * (.7 + rng() * .4); B.ev.push({ e: 'spawn', u, at: 0 }); }
    const h = B.hero; h.next = B.now + delay(h) * .5; if (h.a.trig.ward) { h.shield = Math.max(h.shield, h.a.hp * h.a.trig.ward); h.shieldT = 4; B.ev.push({ e: 'sync', id: 0, hp: h.hp, sh: h.shield, at: 0 }); }
    B.ev.push({ e: 'wave', boss: B.waves[B.wave].some(w => w.boss === 2), at: 0 });
  }
  const nextUnit = B => units(B).sort((a, b) => a.next - b.next)[0];
  function turn(B) {
    const h = B.hero, u = nextUnit(B); B.now = u.next; B.t0 = B.slow = 0; B.actor = u.id; B.ev.push({ e: 'turn', id: u.id, at: 0 });
    for (const k of ['bakar', 'racun']) if (has(u, k)) hurt(B, u, u.st[k].v, { el: k === 'bakar' ? 'api' : 'gelap', kind: 'dot', k, at: 0 });
    if (u.hp > 0) {
      if (u === h) { h.turns++; for (const s of B.skills) s.cd = Math.max(0, s.cd - 1); if (h.a.trig.regen) heal(B, h.a.trig.regen); if (h.shieldT > 0 && --h.shieldT <= 0) { h.shield = 0; B.ev.push({ e: 'sync', id: 0, hp: h.hp, sh: 0, at: 0 }); } }
      if (has(u, 'beku') || has(u, 'pingsan')) B.ev.push({ e: 'skip', id: u.id, at: 0 }); else if (u === h) { heroTurn(B); helpers(B); } else foeTurn(B, u);
      if (u.tough > 0) u.tough--;
    }
    for (const k in u.st) if (u.st[k].t > 0) u.st[k].t--;
    u.next = B.now + delay(u); if (++B.acts >= units(B).length) { B.acts = 0; B.round++; }
    B.foes = alive(B); if (B.mark && !B.foes.some(f => f.id === B.mark.by)) B.mark = null; B.wait = B.t0 + (u === h ? .42 : .34) + B.slow;
    if (h.hp <= 0) { h.hp = 0; h.dead = true; B.phase = 'lost'; B.ev.push({ e: 'lost', at: B.t0 + .2 }); }
    else if (!B.foes.length) { if (B.wave >= B.waves.length - 1) { B.phase = 'won'; B.ev.push({ e: 'won', at: B.t0 }); } else { B.phase = 'walk'; B.wait = B.t0 + WALK + .3; B.mark = null; heal(B, .12); [h.c, h.r] = HOME; B.ev.push({ e: 'move', id: 0, c: h.c, r: h.r, at: B.t0 + .4, d: .5 }, { e: 'walk', at: B.t0 + .3 }); } }
    else if (B.round > B.max) { B.phase = 'lost'; B.late = true; B.ev.push({ e: 'lost', at: B.t0 }); }
  }
  function step(B, dt) {
    if (B.phase === 'won' || B.phase === 'lost') return; B.wait -= dt; if (B.wait > 0) return;
    if (B.phase === 'walk') { B.wave++; spawn(B); B.phase = 'fight'; B.wait = .35; return; }
    turn(B);
  }
  // Urutan giliran berikutnya, untuk ditampilkan.
  function order(B, n = 7) { const q = units(B).map(u => ({ u, t: u.next, d: delay(u) })), out = []; while (q.length && out.length < n) { q.sort((a, b) => a.t - b.t); out.push(q[0].u); q[0].t += q[0].d; } return out; }
  // Menjalankan sampai selesai tanpa layar; mengembalikan perkiraan detiknya.
  function simulate(B, onEvent) { let t = 0; while (B.phase !== 'won' && B.phase !== 'lost') { t += Math.max(0, B.wait); B.wait = 0; step(B, 0); if (onEvent) B.ev.forEach(onEvent); B.ev.length = 0; } return t; }
  return { start, step, refresh, regionOf, delay, wavesOf, order, simulate, has, COLS, ROWS, setRng: f => { rng = f; } };
})();
if (typeof module !== 'undefined') module.exports = Battle;
