// Perjalanan di peta (berbaris, peti, gerbang) dan pertarungan otomatis bergiliran yang terjadi di petak peta yang sama.
// B.phase: 'walk' = menjelajah (explore), 'fight' = bertarung melawan satu kelompok (turn), 'won' / 'lost' = selesai.
// Alur pertarungannya mengikuti Sword x Staff:
// - Jeda giliran = 1000 / akar(SPD), jadi SPD empat kali lipat memberi giliran dua kali lebih sering.
// - Satu ronde = jumlah aksi sebanyak peserta (tokoh dan musuh). Peliharaan dan panggilan tidak dihitung.
// - Jeda skill dan lama status dihitung dari giliran pemiliknya sendiri.
// - Tokoh memakai SEMUA Technique yang siap dalam satu giliran, urut dari slot kiri, dan bergerak di antaranya selama Movement masih ada. Tidak ada serangan biasa.
// - CD N = menunggu N giliran penuh, juga di awal pertarungan: CD 1 dipakai di giliran 2, 4, 6. Zero Initial CD = siap di giliran 1. Yang dipakai sebelum pertarungan lalu menunggu seperti biasa.
// turn() menyelesaikan satu giliran sekaligus; step() hanya mengatur temponya. Layar menggambar dari B.ev, `at` = detik setelah giliran mulai.
// Id petarung: 0 sampai 2 = tokoh (urutan S.heroes), 10 ke atas = musuh, 1000 ke atas = panggilan tim.
const Battle = (() => {
  const D = typeof Data !== 'undefined' ? Data : require('./data.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const P = typeof Peta !== 'undefined' ? Peta : require('./map.js');
  const { T, FOES, REGIONS, SKILLS, PETS, STATUS, CALLS } = D, CHARM = Object.fromEntries(Object.values(SKILLS).filter(k => k.pas && k.k).map(k => [k.k, k])), SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const PACE = .2, FOE_ID = 10, CALL_ID = 1000; // PACE: detik per petak saat berjalan
  let rng = Math.random;
  const regionOf = n => REGIONS[Math.floor((n - 1) / D.PER_REGION) % REGIONS.length], pick = a => a[Math.floor(rng() * a.length)], mine = u => u.id < FOE_ID || u.id >= CALL_ID, isHero = u => u.id < FOE_ID; // mine = pihak tim: tokoh dan panggilannya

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
    const B = { mode, n, region: reg, waves, map, wave: -1, phase: 'walk', wait: stage ? 0 : .7, now: 0, round: 1, acts: 0, max: stage ? T.stageRounds : T.trialRounds, foes: [], sums: [], fire: new Map(), later: [], ev: [], uid: FOE_ID, cid: CALL_ID, kills: 0, mark: null, pet: null, raised: false, late: false,
      auto: false, path: null, muster: -1, seen: new Set([0]), beat: new Set(), got: new Set(), fell: 0, found: S.camp && stage ? G.found(S, n) : {},
      team: S.heroes.map((h, i) => { const a = G.stats(S, h), [c, r] = [[0, 0], [0, 1], [0, 2]][h.pos]; return { id: i, pos: h.pos, c: map.start[0] + c, r: map.start[1] + r, s: 1, way: [], hp: a.hp, max: a.hp, shield: 0, shs: [], st: {}, n: {}, next: 0, a, dead: false, turns: 0, dealt: 0, hard: 0, left: 0, skills: [] }; }) };
    B.team.forEach((u, i) => wear(S, B, u, S.heroes[i])); setPet(S, B); B.groups = waves.map((_, i) => spawn(B, i)); for (const o of map.objs) if (B.found[o.k]) B.got.add(o.id); return B;
  }
  // cd = giliran yang masih harus ditunggu.
  const firstCd = d => d.zero || d.once ? 0 : d.cd;
  function wear(S, B, u, h) {
    const old = Object.fromEntries(u.skills.map(s => [s.id, s])); u.cls = h.cls; u.pos = h.pos; u.look = { cls: h.cls, sex: h.sex, hair: h.hair };
    u.skills = h.slots.map((id, i) => id && i < G.openSlots(S) ? { id, slot: i, def: SKILLS[id], mult: G.skillMult(S, h, i), cd: old[id] ? old[id].cd : firstCd(SKILLS[id]), used: old[id] ? old[id].used : false } : null).filter(Boolean);
  }
  const setPet = (S, B) => { B.pet = S.pet ? { ...PETS[S.pet], id: S.pet, mult: G.starMult(S.pets[S.pet].star), every: Math.max(1, Math.round(PETS[S.pet].cd / 2)) } : null; };
  const sync = (B, u, at = 0) => B.ev.push({ e: 'sync', id: u.id, hp: u.hp, max: top(u), sh: u.shield, at });
  // Dipakai setelah naik level, ganti kelas, atau ganti perlengkapan di tengah pertarungan.
  function refresh(S, B) { B.team.forEach((u, i) => { const k = part(u); u.a = G.stats(S, S.heroes[i]); u.max = u.a.hp; u.hp = Math.min(top(u), top(u) * k); wear(S, B, u, S.heroes[i]); sync(B, u); }); setPet(S, B); }

  // ---- Petak
  const real = f => f.hp > 0 && f.link === undefined, alive = B => B.foes.filter(f => f.hp > 0), true_ = B => B.foes.filter(real), up = B => B.team.filter(h => h.hp > 0), calls = B => B.sums.filter(x => x.hp > 0), friends = B => [...up(B), ...calls(B)];
  const units = B => [...up(B), ...calls(B), ...true_(B)], bodies = B => [...up(B), ...calls(B), ...alive(B)]; // tiruan (Clone) menempati petak dan bisa dipukul, tetapi tidak punya giliran
  // Petak yang bisa diinjak dalam pertarungan ini: lantai di ruangan kelompok itu dan sedikit di luar bukaannya, tanpa petak milik kelompok lain.
  const open = (B, c, r) => { const z = B.zone; return c >= z[0] && r >= z[1] && c <= z[2] && r <= z[3] && B.map.g[r][c] === 1 && !(B.shut && B.shut.has(r * B.map.W + c)); };
  const over = (f, c, r) => c >= f.c && c < f.c + f.s && r >= f.r && r < f.r + f.s;
  const dist = (a, b, c = a.c, r = a.r) => Math.max(0, b.c - (c + a.s - 1), c - (b.c + b.s - 1)) + Math.max(0, b.r - (r + a.s - 1), r - (b.r + b.s - 1));
  const gap = (a, b, c = a.c, r = a.r) => Math.max(b.c - (c + a.s - 1), c - (b.c + b.s - 1), b.r - (r + a.s - 1), r - (b.r + b.s - 1), 0); // jarak termasuk diagonal
  const free = (B, u, c, r) => { for (let i = 0; i < u.s; i++) for (let j = 0; j < u.s; j++) if (!open(B, c + i, r + j)) return false; for (const l of [B.team, B.sums, B.foes]) for (const o of l) if (o !== u && o.hp > 0 && c < o.c + o.s && o.c < c + u.s && r < o.r + o.s && o.r < r + u.s) return false; return true; };
  function reach(B, u, move) { // semua petak yang bisa dicapai beserta langkahnya
    if (has(u, 'diam')) move = 0;
    const COLS = B.map.W, seen = new Set([u.r * COLS + u.c]), out = [{ c: u.c, r: u.r, d: 0 }];
    for (let i = 0; i < out.length; i++) { const p = out[i]; if (p.d < move) for (const [x, y] of SIDES) { const c = p.c + x, r = p.r + y, k = r * COLS + c; if (!seen.has(k) && free(B, u, c, r)) { seen.add(k); out.push({ c, r, d: p.d + 1 }); } } }
    return out;
  }
  const marked = (B, c, r) => B.mark && B.mark.cells.some(m => m[0] === c && m[1] === r);
  function go(B, u, p, leap) {
    if (p.c === u.c && p.r === u.r) return; const d = Math.abs(p.c - u.c) + Math.abs(p.r - u.r), t = leap ? .22 : .12 + d * .04, was = [u.c, u.r];
    if (ch(u, 'footprints') && rng() < .3) { const near = [[0, 0], ...SIDES].map(([x, y]) => [u.c + x, u.r + y]).filter(([c, r]) => open(B, c, r)), at = near.find(([c, r]) => alive(B).some(f => over(f, c, r))) || pick(near); ignite(B, u, [at], cv(u, 'footprints'), 'footprints'); }
    u.c = p.c; u.r = p.r; if (!leap && u.left !== undefined) u.left = Math.max(0, u.left - (p.d || 0)); B.ev.push({ e: 'move', id: u.id, c: p.c, r: p.r, at: B.t0, d: t, leap: leap ? 1 : 0 }); B.t0 += t + .02; moved(B, u, was);
  }

  // ---- Status dan stat sesaat
  const has = (u, k) => u.st[k] && u.st[k].t > 0, buf = (u, k) => has(u, k) ? u.st[k].v : 0;
  const ch = (u, k) => u.a.ch && u.a.ch[k] || 0, cv = (u, k, x = 'v') => ch(u, k) * (CHARM[k].v[x] || 0); // kekuatan Charm yang dipakai, dan angkanya
  const top = u => u.max + (has(u, 'mhp') ? u.st.mhp.v : 0), part = u => u.hp / top(u), lost = u => Math.min(5, Math.floor((1 - part(u)) / .15 + 1e-9)), foesNear = (B, u, n) => alive(B).filter(f => dist(u, f) <= n);
  const spdOf = u => (u.a.spd * (1 + cv(u, 'rush') * Math.min(4, u.n.kills || 0) + star(u, 'spd') + (mine(u) ? 0 : buf(u, 'spd'))) + (has(u, 'spd') && mine(u) ? u.st.spd.v : 0)) * (has(u, 'lambat') ? .7 : has(u, 'lambat1') ? .85 : 1);
  const star = (u, k) => u.n.star === k ? u.n.starV : 0; // buff acak Waning Star, sampai giliran berikutnya
  const defOf = (B, u) => { let v = u.a.def * (1 + buf(u, 'def') + star(u, 'def')); if (mine(u)) v += Math.max(0, ...up(B).map(h => ch(h, 'banner') && gap(h, u) <= 1.5 ? h.a.def * cv(h, 'banner') : 0)); return v * (has(u, 'pecah') ? .7 : 1); };
  function atkOf(B, u) {
    let k = 1 + star(u, 'atk') + (isHero(u) ? 0 : buf(u, 'atk')); if (isHero(u)) k += (u.shield > 0 ? cv(u, 'sheltered') : 0) + (ch(u, 'resonance') && calls(B).some(x => x.by === u.id) ? cv(u, 'resonance') : 0);
    return (u.a.atk * k + (isHero(u) && has(u, 'atk') ? u.st.atk.v : 0)) * (has(u, 'lemah') ? .7 : has(u, 'lemah1') ? .85 : 1) * (has(u, 'goyah') ? .9 : 1);
  }
  const delay = u => 1000 / Math.sqrt(spdOf(u));
  const BAD = Object.keys(STATUS).filter(k => !STATUS[k].buff), GOOD = Object.keys(STATUS).filter(k => STATUS[k].buff), sick = u => BAD.reduce((n, k) => n + (has(u, k) ? 1 : 0), 0);
  const seen = u => !has(u, 'bayang') && !has(u, 'siluman'), shown = l => l.some(seen) ? l.filter(seen) : l; // yang boleh menjadi sasaran utama
  // Melepas satu status beserta akibatnya.
  function drop(B, u, k) {
    if (!has(u, k)) return; const x = u.st[k], p = part(u); x.t = 0; if (k === 'racun') u.eros = []; if (k === 'mhp') { u.hp = Math.min(u.max, u.max * p); sync(B, u, B.t0); }
    if (k === 'beku' && x.by !== null) { const h = who(B, x.by); if (h && h.hp > 0 && ch(h, 'splinter')) B.later.push(() => strike(B, h, u, cv(h, 'splinter'), 'air', { kind: 'proc' })); }
  }
  const who = (B, id) => id < FOE_ID ? B.team[id] : B.sums.find(x => x.id === id) || B.foes.find(x => x.id === id);
  // Menghapus n status acak. Yang bertanda nd tidak bisa dihapus.
  const strip = (B, u, n, list) => { while (n-- > 0) { const l = list.filter(k => has(u, k) && !u.st[k].nd); if (!l.length) return; const k = pick(l); if (k === 'racun' && u.eros.length > 1) { u.eros.splice(Math.floor(rng() * u.eros.length), 1); toll(u); } else drop(B, u, k); } }, cure = (B, u, n) => strip(B, u, n, BAD), purge = (B, u, n) => strip(B, u, n, GOOD);
  // Ailment: bos menahannya selama Resilience belum habis; yang lain, peluangnya dibelah dua setiap kali kena lagi.
  function sunder(B, u, k, by) {
    u.resil -= STATUS[k].ail * (1 + cv(by, 'chase', 's')); B.ev.push({ e: 'resil', id: u.id, v: Math.max(0, u.resil), at: B.t0 + .16 }); if (u.resil > 0) return;
    u.resil = 0; u.broken = T.resilTurns + 1; inflict(B, u, 'goyah', 3); hurt(B, u, Math.min(u.max * .05, atkOf(B, by)), { el: 'fisik', kind: 'bump', true: 1, from: by.id, late: .16, at: B.t0 + .3 });
  }
  function inflict(B, u, k, t, v = 0, o = {}) {
    if (u.hp <= 0) return; const ail = STATUS[k].ail;
    if (ail) { if (u.resil > 0) { sunder(B, u, k, o.by); return; } if (has(u, 'beku') || has(u, 'pingsan')) return; u.hard++; }
    if (k === 'luka' && has(u, k)) v += u.st[k].v; else if (k === 'dingin') v = Math.min(10, buf(u, k) + v); else if (k === 'spirit') v = v; else if (has(u, k) && typeof v === 'number') { t = Math.max(t, u.st[k].t); v = Math.max(v, u.st[k].v); }
    u.st[k] = { t, v, by: o.by ? o.by.id : null, nd: o.nd ? 1 : 0, x: o.x }; B.ev.push({ e: 'status', id: u.id, k, at: B.t0 + .16 });
    if (k === 'tantang') u.st.takut && (u.st.takut.t = 0);
  }
  // Peluang akhir = Base Chance x (1 + Effect Hit Rate) / (1 + Effect RES).
  const lands = (a, u, p, k) => rng() < (p + (k === 'beku' && has(u, 'basah') ? .3 : 0)) * (1 + (a.a.eh || 0)) / (1 + (u.a.er || 0)) * (STATUS[k] && STATUS[k].ail && !(u.resil > 0) ? Math.pow(.5, u.hard) : 1);
  // Erosion: tiap sumber (tokoh dan skill) dihitung sendiri. toll() menulis ringkasannya ke st.racun untuk ikon dan hitungan debuff.
  function toll(u) { u.eros = u.eros.filter(e => e.t > 0); u.st.racun = u.eros.length ? { t: Math.max(...u.eros.map(e => e.t)), v: u.eros.length, by: u.eros[0].by } : { t: 0, v: 0, by: null }; }
  function erode(B, h, u, p, src) {
    if (u.hp <= 0) return; const v = base(B, h, u, p, 'gelap', {}), e = u.eros.find(e => e.by === h.id && e.src === src); if (e) { e.t = Math.min(12, e.t + 3); e.v = Math.max(e.v, v); } else u.eros.push({ by: h.id, src, t: 3, v });
    toll(u); B.ev.push({ e: 'status', id: u.id, k: 'racun', at: B.t0 + .16 }); if (src !== 'chained' && ch(h, 'chained') && rng() < .6) erode(B, h, u, cv(h, 'chained'), 'chained');
  }

  // ---- Luka, perisai, dan sembuh
  const total = u => { u.shs = u.shs.filter(x => x.v > .5 && x.t > 0); u.shield = u.shs.reduce((n, x) => n + x.v, 0); };
  // t = giliran; perisai tanpa batas waktu dipakai belakangan. Sumber yang sama memperbarui perisainya, bukan menumpuk.
  function guard(B, u, v, t, tag) { if (u.hp <= 0 || !(v > 0)) return; const own = u.id === B.actor && t < 90 ? 1 : 0, old = u.shs.find(x => x.tag === tag); if (old) { old.v = Math.max(old.v, v); old.t = t + own; } else u.shs.push({ v, t: t + own, tag }); u.shs.sort((a, b) => (a.t > 90) - (b.t > 90)); total(u); sync(B, u, B.t0 + .1); }
  function absorb(B, u, v, doom) { // Doom DMG menggerus perisai dua kali lipat
    const k = doom ? 2 : 1; for (const x of u.shs) { const a = Math.min(x.v, v * k); x.v -= a; v -= a / k; if (x.v <= .5 && x.tag === 'breeze') B.later.push(() => { for (const f of alive(B)) if (gap(u, f) <= 1) { strike(B, u, f, cv(u, 'breeze', 'p'), 'angin', { kind: 'proc' }); push(B, f, toward(u, f), 1, u); } }); if (v <= 1e-9) break; }
    total(u); if (!u.shs.length && ch(u, 'tide')) B.later.push(() => { for (const f of foesNear(B, u, 2)) { strike(B, u, f, cv(u, 'tide'), 'air', { kind: 'proc' }); if (lands(u, f, 1, 'dingin')) inflict(B, f, 'dingin', 2, 3); } }); return Math.max(0, v);
  }
  // o: keterangan untuk layar. true = True DMG, tidak diubah apa pun.
  function hurt(B, u, v, o) {
    if (u.hp <= 0) return 0; if (has(u, 'bayang')) { B.ev.push({ e: 'miss', id: u.id, t: 'Immune', at: B.t0 + .12 }); return 0; }
    if (!o.true) { if (has(u, 'tebal') || has(u, 'segar')) v *= .1; if (has(u, 'spirit') && v > top(u) * .04) { v *= 1 - u.st.spirit.x; if (--u.st.spirit.v <= 0) drop(B, u, 'spirit'); } }
    const full = v, was = part(u); if (u.shield > 0) { v = absorb(B, u, v, o.doom); o.shielded = full - v; } const by = o.from !== undefined ? who(B, o.from) : null; if (by && isHero(by) && !mine(u)) by.dealt += Math.min(v, u.hp);
    const over = Math.max(0, v - u.hp), took = Math.min(v, u.hp); u.hp -= v; if (u.hp <= 0 && isHero(u)) rescue(B, u);
    B.ev.push({ e: 'hit', id: u.id, v: v || o.shielded || 0, hp: Math.max(0, u.hp), max: top(u), sh: u.shield || 0, at: B.t0 + .12, ...o });
    if (u.link !== undefined) { const x = who(B, u.link); if (x && x.hp > 0 && v > 0) hurt(B, x, v, { el: 'fisik', kind: 'bump', true: 1, from: o.from, at: o.at, late: .1 }); }
    if (u.hp <= 0) fall(B, u, by, over, o); else if (isHero(u) && took > 0) {
      const now = part(u); if (was >= .5 && now < .5) { if (ch(u, 'rampart')) guard(B, u, defShield(B, u, cv(u, 'rampart')), 99, 'rampart'); if (ch(u, 'shell') && !u.n.shell) { u.n.shell = 1; guard(B, u, top(u) * cv(u, 'shell'), 2, 'shell'); inflict(B, u, 'hindar', 2, 0, { nd: 1 }); } }
      if (ch(u, 'surge')) { u.n.lost = (u.n.lost || 0) + took; while (u.n.lost > top(u) * .15) { u.n.lost -= top(u) * .15; guard(B, u, top(u) * cv(u, 'surge'), 2, 'surge'); } }
    }
    return took;
  }
  function fall(B, u, by, over, o) {
    u.hp = 0; if (isHero(u)) { if (u.dead) return; u.dead = true; u.shs = []; u.shield = 0; u.st = {}; u.eros = []; B.ev.push({ e: 'down', id: u.id, at: B.t0 + .2 }); raise(B); return; }
    if (mine(u)) { vanish(B, u); return; }
    if (u.link !== undefined) { const x = who(B, u.link); if (x && x.hp > 0) for (const k of BAD) if (has(u, k) && k !== 'racun' && !STATUS[k].ail) inflict(B, x, k, u.st[k].t, u.st[k].v, { by: who(B, u.st[k].by) }); B.ev.push({ e: 'gone', id: u.id, at: B.t0 + .2 }); return; }
    if (!u.minion) B.kills++; B.ev.push({ e: u.minion ? 'gone' : 'kill', id: u.id, k: u.k, boss: u.boss, part: u.part, at: B.t0 + .14 + (o.late || 0) }); for (const f of B.foes) if (f.link === u.id && f.hp > 0) { f.hp = 0; B.ev.push({ e: 'gone', id: f.id, at: B.t0 + .2 }); }
    if (by && isHero(by) && by.hp > 0) { by.n.kills = (by.n.kills || 0) + 1; if (ch(by, 'burst') && o.kind === 'skill' && over > 0) B.later.push(() => { for (const f of alive(B)) if (dist(u, f) <= 2) hurt(B, f, over * .6, { el: 'api', kind: 'proc', true: 1, from: by.id }); }); }
  }
  // Panggilan kalah atau habis waktunya.
  function vanish(B, u) {
    u.hp = 0; B.ev.push({ e: 'gone', id: u.id, at: B.t0 + .2 }); const h = B.team[u.by]; if (!h || h.hp <= 0) return; if (ch(h, 'bonded')) heal(B, h, h, cv(h, 'bonded'));
    if (ch(h, 'rupture')) B.later.push(() => { for (const f of alive(B)) if (dist(u, f) <= 2) strike(B, h, f, cv(h, 'rupture'), 'gelap', { kind: 'proc' }); });
  }
  // Pukulan mematikan pada tokoh, masing-masing sekali tiap pertarungan.
  function rescue(B, u) {
    const back = (v, k) => { u.n[k] = 1; u.hp = Math.min(top(u), 1 + top(u) * v * (1 + (u.a.healb || 0))); B.ev.push({ e: 'revive', id: u.id, hp: u.hp, at: B.t0 + .3 }); };
    if (ch(u, 'refusal') && !u.n.refusal) { back(cv(u, 'refusal'), 'refusal'); inflict(B, u, 'tebal', 2, 0, { nd: 1 }); }
    else if (ch(u, 'dawn') && !u.n.dawn) { back(cv(u, 'dawn'), 'dawn'); for (const k of [...BAD, ...GOOD]) if (has(u, k) && !u.st[k].nd) drop(B, u, k); }
    else if (ch(u, 'shade') && !u.n.shade) { back(0, 'shade'); inflict(B, u, 'bayang', 99, 0, { nd: 1 }); u.n.fade = 5; for (const s of u.skills) s.cd = Math.max(0, s.cd - 2); }
  }
  // Return to Life: sekali tiap pertarungan, tokoh yang tumbang bangkit.
  function raise(B) { for (const h of up(B)) if (ch(h, 'revive') && !h.n.revive) { const x = B.team.filter(t => t.dead).sort((a, b) => b.a.atk * b.max - a.a.atk * a.max)[0]; if (!x) return; h.n.revive = 1; x.dead = false; x.hp = 1; x.hp = Math.min(x.max, 1 + h.max * cv(h, 'revive') * (1 + (h.a.healb || 0))); B.ev.push({ e: 'revive', id: x.id, hp: x.hp, at: B.t0 + .5 }); inflict(B, x, 'segar', 2, 0, { nd: 1 }); return; } }
  // Besarnya mengikuti HP maksimal penyembuhnya (by). tech = dari Technique.
  function heal(B, by, u, p, tech) {
    if (u.hp <= 0 || has(u, 'bayang')) return; const all = top(by) * p * (1 + (by.a.healb || 0)) * (1 + cv(u, 'vigor') * lost(u)), v = Math.min(top(u) - u.hp, all); if (tech && ch(by, 'ghostlight') && all > v) guard(B, u, all - v, 2, 'ghost' + by.id);
    if (v <= 0) return; u.hp += v; B.ev.push({ e: 'heal', id: u.id, v, hp: u.hp, at: B.t0 + .15 });
  }
  const cares = (B, h, u, p) => { heal(B, h, u, p, 1); if (ch(h, 'spill') && rng() < .3) for (const x of friends(B)) if (x !== u && dist(x, u) <= 1) heal(B, h, x, p); };
  const defShield = (B, h, k) => defOf(B, h) * k * (1 + cv(h, 'hallowed'));

  // ---- Pukulan
  const elem = (a, t, el) => { const af = a.a.aff, k = !af ? 0 : el === 'fisik' ? a.a.mastp + Object.values(af).reduce((x, y) => x + y, 0) / 5 : af[el] + a.a.mast + cv(a, 'accord') * (a.n.colors || 0); return (1 + k) / (1 + ((t.a.resist || {})[el] || 0)); };
  const TECH = new Set(['skill', 'foe', 'slam', 'call']); // jenis pukulan yang termasuk Technique DMG
  // Penguat dari penyerang dan ketahanan sasaran.
  function boostOf(B, a, t, o) {
    let k = 1 + buf(a, 'boost') + buf(a, 'restu') + star(a, 'boost'); if (!isHero(a)) return k; if (has(a, 'bayang')) k += cv(a, 'shade');
    k += cv(a, 'tempo') * Math.min(3, Math.floor((a.n.casts || 0) / 4)) + cv(a, 'courage') * lost(a) + cv(a, 'crusher') * lost(t) + (ch(a, 'sense') && foesNear(B, a, 2).length <= 3 ? cv(a, 'sense') : 0);
    if (o.kind === 'skill') { const n = sick(t); k += cv(a, 'hex') * Math.min(3, n) + (n ? cv(a, 'chase') : 0) + (o.one ? cv(a, 'burst') : 0) + (o.more || 0); } return k;
  }
  function takenOf(B, a, t, o) {
    if (!isHero(t)) return 1; const tech = TECH.has(o.kind), rune = has(t, 'rune'); let k = (t.a.dres || 0) + cv(t, 'granite') * Math.min(9, t.n.granite || 0) + cv(t, 'hardened') * lost(t) + (t.n.pact || 0) + (has(t, 'es') ? t.st.es.v : 0) + (ch(t, 'warped') && sick(a) ? cv(t, 'warped') : 0) + (has(a, 'tantang') ? cv(t, 'unbent') : 0) + (B.actor === t.id ? cv(t, 'inner') : 0) + (ch(t, 'sense') && foesNear(B, t, 2).length > 3 ? cv(t, 'sense') : 0);
    k = k * (rune ? 1.2 : 1) + (rune && tech ? t.st.rune.v : 0); return 1 - Math.min(.6, k);
  }
  // Dasar: ATK x pengali, DEF, elemen, lalu status sasaran.
  function base(B, a, t, mult, el, o) {
    const A = o.atk || atkOf(B, a), cut = o.kind === 'skill' && ch(a, 'pierce') ? Math.min(.8, cv(a, 'pierce') + .1 * Math.min(3, GOOD.filter(k => has(a, k)).length)) : 0; let v = A * mult * A / (A + defOf(B, t) * (1 - cut)) * elem(a, t, el);
    if (has(t, 'rapuh')) v *= 1.25; if (el === 'air' && has(t, 'dingin')) v *= 1 + .05 * t.st.dingin.v; if (o.doom && t.minion) v *= 2; return v * (isHero(a) && o.kind === 'skill' ? 1 + a.a.skill : 1);
  }
  // Mengembalikan dmg yang masuk (0 bila meleset). B.crit dan B.blocked = hasil pukulan terakhir.
  function strike(B, a, t, mult, el, o = {}) {
    B.crit = B.blocked = false; if (t.hp <= 0) return 0; const late = o.late || 0, info = { from: a.id, el, kind: o.kind, late, at: B.t0 + .12 + late, doom: o.doom }, acc = a.a.acc + (o.acc || 0), ours = mine(a), miss = () => { B.ev.push({ e: 'miss', id: t.id, at: info.at }); return 0; };
    if (a.blind && rng() < .5 || !o.sure && rng() < Math.max(0, t.a.dodge - acc * .5) || has(t, 'hindar') && rng() < .5) return miss();
    let v = base(B, a, t, mult, el, o) * (.95 + rng() * .1) * boostOf(B, a, t, o) * takenOf(B, a, t, o); if (has(t, 'sigil') && TECH.has(o.kind)) { v *= 1.6; drop(B, t, 'sigil'); }
    const up2 = buf(a, 'kritis') + star(a, 'crit') + (a.n.volT > 0 ? cv(a, 'volatile') * a.n.vol : 0), r = rng(), cr = Math.max(0, a.a.crit + up2 - (t.a.critres || 0)), bl = Math.max(0, t.a.block + buf(t, 'blok') - acc), crit = r < cr, block = !crit && r < cr + bl;
    v *= crit ? Math.max(1.3, a.a.critd + buf(a, 'kritis') * 1.5 - (t.a.critres || 0)) : block ? 1 - Math.min(.85, Math.max(.1, (t.a.beff || .5) + buf(t, 'blok') * .5 - acc * .3)) : 1;
    if (has(t, 'vigil')) { const g = B.team[t.st.vigil.by]; if (g && g.hp > 0 && g !== t) { const rest = v * .5; v -= rest; hurt(B, g, rest * (1 - Math.min(.8, Math.max(0, defOf(B, g) / defOf(B, t) - 1))), { el, kind: 'vigil', from: a.id, late, at: info.at }); } }
    const took = hurt(B, t, v, { ...info, crit, block, weak: t.weak === el, res: t.res === el }); B.crit = crit; B.blocked = block; if (ours && isHero(a) && a.a.leech && took) heal(B, a, a, Math.min(.05, took * a.a.leech / a.max));
    if (el === 'angin' && isHero(a) && ch(a, 'double')) { a.n.wind = (a.n.wind || 0) + 1; if (a.n.wind >= 3) { a.n.wind = 0; if (rng() < .3) B.later.push(() => { strike(B, a, t, cv(a, 'double'), 'angin', { kind: 'proc' }); if (t.hp > 0 && lands(a, t, .5)) shift(t, .2); }); } }
    return Math.max(took, 1e-9);
  }
  // Action Delay (k > 0) dan Action Advance (k < 0), paling banyak 80% per giliran.
  const shift = (u, k) => { const room = .8 - (u.pushed || 0), n = k > 0 ? Math.min(k, room) : k; if (k > 0) u.pushed = (u.pushed || 0) + n; u.next += delay(u) * n; };
  // Kejadian susulan dijalankan setelah pukulan yang memicunya selesai, supaya tidak saling memotong.
  function settle(B) { for (let i = 0; B.later.length && i < 200; i++) B.later.shift()(); B.later.length = 0; }

  // ---- Terpindah dan petak
  const toward = (a, b) => { const x = b.c + (b.s - 1) / 2 - a.c - ((a.s || 1) - 1) / 2, y = b.r + (b.s - 1) / 2 - a.r - ((a.s || 1) - 1) / 2; return Math.abs(x) >= Math.abs(y) ? [Math.sign(x) || 1, 0] : [0, Math.sign(y)]; };
  // Dipanggil setiap kali seseorang berpindah, dengan cara apa pun.
  function moved(B, u, was) {
    if (has(u, 'luka')) { const h = who(B, u.st.luka.by); if (h) hurt(B, u, u.st.luka.v, { el: 'angin', kind: 'dot', from: h.id }); }
    const before = { c: was[0], r: was[1], s: u.s };
    if (!mine(u) && u.hp > 0) {
      scorch(B, u); for (const h of up(B)) { if (ch(h, 'reject') && dist(h, before) > 2 && dist(h, u) <= 2 && u.hp > 0 && rng() < .75) { B.later.push(() => { strike(B, h, u, cv(h, 'reject'), 'angin', { kind: 'proc' }); if (u.hp > 0 && lands(h, u, 1)) push(B, u, toward(h, u), 2, h); }); break; } }
      for (const h of friends(B)) if (has(h, 'mantel') && gap(h, before) > 1 && gap(h, u) <= 1) flare(B, h, [u]);
    } else if (has(u, 'mantel')) flare(B, u);
  }
  function flare(B, u, list = alive(B).filter(f => gap(u, f) <= 1)) { const h = who(B, u.st.mantel.by); if (h) for (const f of list) strike(B, h, f, u.st.mantel.v, 'api', { kind: 'proc' }); }
  // Terdorong atau tertarik; menabrak sesuatu memberi dmg 10% HP maksimal, dibatasi 60% ATK penyerang.
  function push(B, t, dir, n, by, soft) {
    if (t.hp <= 0 || t.boss === 2 || t.a.move === 0 && mine(t)) return; const was = [t.c, t.r]; let c = t.c, r = t.r, bump = false; for (let i = 0; i < n; i++) { if (free(B, t, c + dir[0], r + dir[1])) { c += dir[0]; r += dir[1]; } else { bump = true; break; } }
    if (c !== t.c || r !== t.r) { t.c = c; t.r = r; B.ev.push({ e: 'move', id: t.id, c, r, at: B.t0 + .16, d: .14 }); moved(B, t, was); } if (bump && !soft) hurt(B, t, Math.min(t.max * .1, atkOf(B, by) * .6), { el: 'fisik', kind: 'bump', true: 1, from: by.id, late: .16, at: B.t0 + .28 });
  }
  // Ditarik ke petak bebas yang paling dekat dengan p (bos besar tidak bergeser).
  function pull(B, t, p, max = 9) {
    if (t.hp <= 0 || t.boss === 2) return; const was = [t.c, t.r], at = { ...p, s: p.s || 1 }; let best = [t.c, t.r], d = dist(at, t); for (let c = p.c - 3; c <= p.c + 3; c++) for (let r = p.r - 3; r <= p.r + 3; r++) { const q = Math.abs(c - p.c) + Math.abs(r - p.r) + (Math.abs(c - t.c) + Math.abs(r - t.r)) * .01; if (q < d && Math.abs(c - t.c) + Math.abs(r - t.r) <= max && free(B, t, c, r)) { d = q; best = [c, r]; } }
    if (best[0] !== t.c || best[1] !== t.r) { [t.c, t.r] = best; B.ev.push({ e: 'move', id: t.id, c: t.c, r: t.r, at: B.t0 + .16, d: .18 }); moved(B, t, was); }
  }
  // Petak terbakar: 3 giliran pemiliknya. Dmg saat dipasang, saat musuh menginjaknya, dan di awal giliran musuh yang berdiri di atasnya.
  function ignite(B, h, cells, p, src) { const now = []; for (const [c, r] of cells) if (open(B, c, r)) { const f = { c, r, t: 3, by: h.id, p, src }; B.fire.set(r * B.map.W + c, f); now.push(f); } if (now.length) B.ev.push({ e: 'fire', cells: now.map(f => [f.c, f.r]), at: B.t0 + .16 }); for (const u of alive(B)) { const f = now.find(f => over(u, f.c, f.r)); if (f) burnt(B, u, f); } }
  function burnt(B, u, f) { const h = B.team[f.by], k = u.id + f.src + f.by, n = B.scorch[k] = (B.scorch[k] || 0) + 1; if (h && n <= 4) strike(B, h, u, f.p * Math.pow(.65, n - 1), 'api', { kind: 'proc', sure: 1 }); }
  function scorch(B, u) { if (!B.fire.size) return; for (let i = 0; i < u.s; i++) for (let j = 0; j < u.s; j++) { const f = B.fire.get((u.r + j) * B.map.W + u.c + i); if (f) { burnt(B, u, f); return; } } }

  // ---- Memilih petak dan sasaran
  const LINE = (p, dir, w, l, c, r) => { const x = c - p.c, y = r - p.r, f = x * dir[0] + y * dir[1], q = x * dir[1] + y * dir[0]; return f >= 1 && f <= l && (w % 2 ? Math.abs(q) <= (w - 1) / 2 : q >= 0 && q < w); };
  const cellsIn = (u, ok) => { let n = 0; for (let i = 0; i < u.s; i++) for (let j = 0; j < u.s; j++) if (ok(u.c + i, u.r + j)) n++; return n; };
  const large = u => u.s > 1 || u.boss > 0 || u.link !== undefined, meas = d => d.sq ? gap : dist;
  // Nilai sasaran: mendahulukan tiruan, yang hampir kalah, dan musuh besar bila skill memintanya.
  const worth = (d, f, main) => 10 + (f.link !== undefined ? 25 : 0) + (1 - part(f)) * 3 + (f.boss ? 2 : 0) + (main && d.big && large(f) ? 20 : 0) + (d.k === 'trigger2' || d.k === 'triggerAll' ? has(f, 'racun') ? 8 : 0 : 0);
  // Petak pusat yang masuk akal: petak musuh dan sebelahnya.
  function mids(B) { const m = new Map(); for (const f of alive(B)) for (let c = f.c - 1; c <= f.c + f.s; c++) for (let r = f.r - 1; r <= f.r + f.s; r++) if (open(B, c, r)) m.set(r * B.map.W + c, { c, r, s: 1 }); return [...m.values()]; }
  function plan(B, h, d, cells) {
    const foes = alive(B); if (!foes.length) return null; const [x, y] = d.a, far = h.a.range > 1 && ['one', 'at', 'chain', 'bounce', 'line'].includes(d.kind) && !(d.a[0] <= 2); let best = null;
    const spot = p => { if (p.v === undefined) { let near = 99; for (const f of foes) near = Math.min(near, dist(h, f, p.c, p.r)); p.near = near; p.v = -(marked(B, p.c, p.r) ? 25 : 0) - p.d * .4; } return p.v + (far ? Math.min(p.near, 4) * 1.5 : 0); };
    const take = (s, p, o) => { s += spot(p); if (!best || s > best.s) best = { s, p, ...o }; }, sum = list => list.reduce((n, f) => n + worth(d, f), 0);
    if (d.kind === 'one' || d.kind === 'chain' || d.kind === 'bounce') { const vis = foes; for (const f of vis) { const s = worth(d, f, 1); for (const p of cells) { const q = dist(h, f, p.c, p.r); if (q <= x && (!d.min || q >= d.min)) take(s + (!far && p.r >= f.r && p.r < f.r + f.s ? .9 : 0), p, { f, list: [f] }); } } }
    else if (d.kind === 'around') for (const p of cells) { const list = foes.filter(f => meas(d)(h, f, p.c, p.r) <= x); if (list.length) take(sum(list), p, { f: list[0], list }); }
    else if (d.kind === 'at') { const m = meas(d), opt = mids(B).map(q => { const list = foes.filter(f => d.k === 'breezes' ? [-1, 0, 1].some(i => dist({ s: 1, c: q.c + i, r: q.r }, f) <= 1) : m(q, f) <= y); return { q, list, s: sum(list) + (d.big && list.some(large) ? 20 : 0) + (foes.some(f => over(f, q.c, q.r)) ? .5 : 0) }; }).filter(o => o.list.length).sort((a, b) => b.s - a.s).slice(0, 14); for (const o of opt) for (const p of cells) if (Math.abs(p.c - o.q.c) + Math.abs(p.r - o.q.r) <= x) take(o.s, p, { f: o.list.find(f => over(f, o.q.c, o.q.r)) || o.list[0], list: o.list, mid: o.q }); }
    else if (d.kind === 'line') for (const p of cells) { if (p.near === undefined) spot(p); if (p.near > y + x) continue; for (const dir of SIDES) { const list = foes.filter(f => cellsIn(f, (c, r) => LINE(p, dir, x, y, c, r))); if (list.length) take(sum(list) + (d.multi ? list.reduce((n, f) => n + Math.min(3, cellsIn(f, (c, r) => LINE(p, dir, x, y, c, r))) - 1, 0) * 7 : 0), p, { f: list[0], list, dir }); } }
    else if (d.kind === 'dash') for (const p of cells) for (const dir of SIDES) {
      let end = null; const me = { ...h }; for (let i = 5; i >= 1 && !end; i--) if (free(B, h, p.c + dir[0] * i, p.r + dir[1] * i)) end = { c: p.c + dir[0] * i, r: p.r + dir[1] * i, n: i }; if (!end) continue;
      let clear = true; for (let i = 1; i < end.n; i++) { const c = p.c + dir[0] * i, r = p.r + dir[1] * i; if (!open(B, c, r) || foes.some(f => f.s > 2 && over(f, c, r))) clear = false; } if (!clear) continue;
      const list = foes.filter(f => cellsIn(f, (c, r) => LINE(p, dir, x, y, c, r))); if (list.length) take(sum(list) - (marked(B, end.c, end.r) ? 25 : 0), p, { f: list[0], list, dir, end });
    }
    else if (d.kind === 'leap') { const R = d.k === 'jump' ? 1 : y, seenAt = new Set(); for (const f of foes) for (let c = f.c - R; c < f.c + f.s + R; c++) for (let r = f.r - R; r < f.r + f.s + R; r++) { const k = r * B.map.W + c; if (seenAt.has(k)) continue; seenAt.add(k); if (!free(B, h, c, r)) continue; const near = foes.filter(q => dist({ s: 1, c, r }, q) <= R); if (!near.length) continue; const main = d.k === 'jump' ? near.sort((a, b) => worth(d, b, 1) - worth(d, a, 1))[0] : f, list = d.k === 'jump' ? [main] : near; let p = null; for (const q of cells) if (Math.abs(q.c - c) + Math.abs(q.r - r) <= x && (!p || q.d < p.d)) p = q; if (p) take((d.k === 'jump' ? worth(d, main, 1) : sum(list)) - (marked(B, c, r) ? 25 : 0), p, { f: main, list, end: { c, r } }); } }
    return best;
  }
  // Skill untuk sekutu. Mengembalikan null kalau tidak ada yang membutuhkannya, dan skillnya tetap siap.
  function care(B, h, d, cells) {
    const all = friends(B).filter(x => !has(x, 'bayang')), R = d.a[0], hurtOnly = d.v && d.v.heal && !d.buff && d.k !== 'grace', need = x => !hurtOnly || part(x) < (d.cd ? .9 : .97), near = (p, x) => x === h ? 0 : dist({ s: 1, c: p.c, r: p.r }, x), calm = p => p.d + (marked(B, p.c, p.r) ? 50 : 0);
    if (d.kind === 'self') { if (d.k === 'swords' && (h.n.swords || 0) >= 4) return null; return { p: cells[0], list: [h] }; }
    if (d.kind === 'low') { const l = shown(all).filter(need).sort((a, b) => d.k === 'ward' ? a.hp - b.hp : part(a) - part(b)); for (const x of l) { const p = cells.filter(p => near(p, x) <= R).sort((a, b) => calm(a) - calm(b))[0]; if (p) return { p, list: [x] }; } return null; }
    const mid = d.kind === 'allyAt', reachR = mid ? d.a[1] : R; let best = null; for (const p of cells) for (const q of mid ? all.map(x => ({ c: x === h ? p.c : x.c, r: x === h ? p.r : x.r })) : [p]) { if (mid && Math.abs(q.c - p.c) + Math.abs(q.r - p.r) > R) continue; const list = all.filter(x => (x === h ? Math.abs(q.c - p.c) + Math.abs(q.r - p.r) : near(q, x)) <= reachR), s = list.filter(need).reduce((n, x) => n + (isHero(x) ? 10 : 4), 0) - calm(p) * .4; if (list.some(need) && (!best || s > best.s)) best = { s, p, list }; } return best;
  }

  // ---- Technique
  const val = (s, k = 'v') => (s.def.v[k] || 0) * (1 + (s.mult - 1) * .25); // buff, penyembuhan, dan perisai hanya ikut sebagian dari pengali slot
  const hostile = d => !!d.hit;
  function cast(B, h, s, o) {
    const d = s.def, m = s.mult, el = d.el; s.cd = d.cd; s.used = true; s.now = true; h.n.casts = (h.n.casts || 0) + 1; h.n.acted = 1;
    B.ev.push({ e: 'skill', id: h.id, sk: s.id, el, area: d.kind, to: (o.list || []).filter(x => x !== h).map(x => x.id), ally: !d.hit, at: B.t0 }); B.t0 += .22; B.slow = .2; // pukulan jatuh .34 detik setelah gerakan mulai, sama dengan Rig.HIT
    if (!d.hit) aid(B, h, s, o); else {
      const more = { more: buf(h, 'asura') + (has(h, 'energi') ? .5 : 0) + cv(h, 'revenge') * Math.min(10, h.n.revenge || 0), acc: buf(h, 'energi'), doom: d.doom || has(h, 'asura') }; h.st.asura && (h.st.asura.t = 0); h.st.energi && (h.st.energi.t = 0); h.n.revenge = 0;
      blow(B, h, s, o, more); if (d.k === 'recast') for (let i = 0; i < 2 && o.f.hp > 0 && h.hp > 0 && rng() < .6; i++) { B.t0 += .3; B.ev.push({ e: 'skill', id: h.id, sk: s.id, el, area: d.kind, to: [o.f.id], again: 1, at: B.t0 }); B.t0 += .22; blow(B, h, s, o, more); }
      if (el === 'api') { if (ch(h, 'volatile')) { h.n.vol = Math.min(8, h.n.volT > 0 ? h.n.vol + 1 : 1); h.n.volT = 3; } if (ch(h, 'wildfire') && rng() < .2 && o.f) ignite(B, h, [[o.f.c, o.f.r]], cv(h, 'wildfire'), 'wildfire'); }
      if (h.blind) { h.blind = false; drop(B, h, 'buta'); }
    }
    settle(B); B.t0 += .3;
  }
  function blow(B, h, s, o, more) {
    const d = s.def, el = d.el, foes = () => alive(B), hits = new Map(), one = d.n === 1; let list = o.list, dealt = 0, crits = [], q = 0;
    if (o.end) { go(B, h, o.end, 1); }
    if (d.k === 'snare') { const dir = toward(h, o.f), at = { c: h.c + dir[0], r: h.r + dir[1] }; for (const f of list) pull(B, f, at); list = foes().filter(f => cellsIn(f, (c, r) => LINE(h, dir, 3, 3, c, r))); }
    const hit = (f, k = 1) => { if (f.hp <= 0 || h.hp <= 0) return; const v = strike(B, h, f, d.p * s.mult * k, el, { kind: 'skill', late: q++ * .05, one, ...more }); if (!v) return; dealt += v; if (B.crit) crits.push(f); struck(B, h, f, el); return v; };
    const again = f => { const n = hits.get(f) || 0; hits.set(f, n + 1); return Math.pow(1 - (d.fall || 0), n); };
    if (d.kind === 'chain') { const done = new Set(), all = []; let f = list[0]; for (let i = 0; f && i <= d.a[1]; i++) { done.add(f); all.push(f); hit(f); const at = f; f = pick(foes().filter(x => !done.has(x) && dist(at, x) <= 4)); } list = all; }
    else if (d.kind === 'bounce') { const all = []; let f = list[0]; for (let i = 0; f && i <= d.a[1]; i++) { all.push(f); hit(f); const at = f, near = foes().filter(x => dist(at, x) <= 3), fresh = near.filter(x => !all.includes(x)); f = pick(fresh.length ? fresh : near.filter(x => x !== at || large(x))); } list = all; }
    else if (d.k === 'wrath') { const near = foes().filter(f => dist(o.mid, f) <= d.a[1]), main = near.sort((a, b) => worth(d, b, 1) - worth(d, a, 1))[0]; for (let i = 0; i < d.n; i++) { const f = i < 3 ? main : pick(near.filter(x => x.hp > 0)); if (f) hit(f, Math.max(.05, again(f))); } }
    else if (d.k === 'breezes') for (let i = 0; i < d.n; i++) { const m = { s: 1, c: o.mid.c + [0, -1, 1][i % 3], r: o.mid.r }; for (const f of foes()) if (dist(m, f) <= 1) hit(f, again(f)); }
    else for (let i = 0; i < d.n; i++) for (const f of list) { const n = d.multi && f.s > 1 ? Math.min(3, cellsIn(f, (c, r) => LINE(h, o.dir, d.a[0], d.a[1], c, r))) : 1; for (let j = 0; j < n; j++) hit(f, d.multi ? again(f) : 1); }
    B.t0 += Math.min(q, 14) * .03;
    if (dealt) { const max = d.ls || 0, w = cv(h, 'weep'); if (max + w) heal(B, h, h, Math.min(.5, dealt * (max + w) / top(h))); if (d.k === 'pinwheel') guard(B, h, Math.min(top(h) * .5, dealt * .2), 2, 'pinwheel'); }
    if (crits.length) { if (ch(h, 'drain')) heal(B, h, h, cv(h, 'drain')); const f = crits[0]; if (ch(h, 'drive')) for (const x of foes()) if (dist(f, x) <= 1) strike(B, h, x, cv(h, 'drive'), 'api', { kind: 'proc' }); if (el === 'api' && ch(h, 'eruption')) for (const x of foes()) if (dist(f, x) <= 2) strike(B, h, x, cv(h, 'eruption'), 'api', { kind: 'proc' }); }
    for (const f of new Set(list)) if (f.hp > 0) {
      if (d.purge) purge(B, f, d.purge); if (d.taunt && lands(h, f, 9, 'tantang')) inflict(B, f, 'tantang', 1, 0, { by: h });
      if (d.erode && lands(h, f, d.erode, 'racun')) erode(B, h, f, d.v.v * s.mult, s.id);
      if (d.k === 'trigger2') for (const e of f.eros) hurt(B, f, e.v * 2, { el: 'gelap', kind: 'dot', k: 'racun', from: h.id }); if (d.k === 'triggerAll' && f.eros.length) { const v = f.eros.reduce((n, e) => n + e.v * e.t, 0); drop(B, f, 'racun'); hurt(B, f, v, { el: 'gelap', kind: 'dot', k: 'racun', from: h.id }); }
      for (const [k, p, t] of f.hp > 0 && d.st || []) if (lands(h, f, p, k)) inflict(B, f, k, t, k === 'dingin' ? 1 : 0, { by: h });
      if (d.lacer && lands(h, f, d.lacer)) lacerate(B, h, f, d.v.v * s.mult); if (el === 'angin' && ch(h, 'elegy') && lands(h, f, .35)) lacerate(B, h, f, cv(h, 'elegy'));
      if (d.air && !large(f)) f.air = B.now; if (d.pull) pull(B, f, d.pull === 'me' ? h : o.mid);
      if (d.knock && f.hp > 0 && lands(h, f, d.knock[0])) { const t = toward(h, f), side = d.knock[2] === 'side' ? o.dir[0] ? [0, f.r + (f.s - 1) / 2 >= h.r ? 1 : -1] : [f.c + (f.s - 1) / 2 >= h.c ? 1 : -1, 0] : d.knock[2] === 'in' ? [-t[0], -t[1]] : d.kind === 'line' ? o.dir : t; push(B, f, side, d.knock[1], h, d.knock[2] === 'in'); }
    }
    if (d.burn && rng() < d.burn) { const c = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) c.push([o.mid.c + i, o.mid.r + j]); ignite(B, h, c, d.v.v * s.mult, s.id); }
    if (d.k === 'retreat') { const t = toward(o.f, h); let c = h.c, r = h.r; for (let i = 0; i < 3 && free(B, h, c + t[0], r + t[1]) && !marked(B, c + t[0], r + t[1]); i++) { c += t[0]; r += t[1]; } B.t0 += .12; go(B, h, { c, r }, 1); }
    for (const f of new Set(list)) if (f.hp > 0 && has(f, 'siaga') && f.air !== B.now && gap(f, h) <= 1 && h.hp > 0) strike(B, f, h, f.st.siaga.v, f.f.el, { kind: 'counter', late: .18 });
  }
  const lacerate = (B, h, f, p) => inflict(B, f, 'luka', 1, base(B, h, f, p, 'angin', {}), { by: h });
  // Charm yang bereaksi pada tiap pukulan Technique.
  function struck(B, h, f, el) {
    const c = h.a.ch; if (!c) return; const extra = (k, e, fn) => { const p = cv(h, k); B.later.push(() => { if (f.hp > 0) { strike(B, h, f, p, e, { kind: 'proc', late: .08 }); if (fn && f.hp > 0) fn(); } }); };
    if (c.squall && rng() < .4) extra('squall', 'angin'); if (c.restless && rng() < .25) extra('restless', 'angin', () => { if (lands(h, f, .6)) push(B, f, toward(h, f), 1, h); }); if (c.riddle && rng() < .3) extra('riddle', 'cahaya');
    if (c.searing && rng() < .5) extra('searing', 'cahaya', () => { if (lands(h, f, .3, 'buta')) inflict(B, f, 'buta', 2, 0, { by: h }); }); if (c.condense && el === 'air' && rng() < .5) extra('condense', 'air', () => { if (lands(h, f, .3, 'beku')) inflict(B, f, 'beku', 1, 0, { by: h }); });
    if (c.gleam && el === 'air' && lands(h, f, 1, 'dingin')) inflict(B, f, 'dingin', 2, 1); if (c.decay && el === 'gelap' && lands(h, f, .4, 'racun')) erode(B, h, f, cv(h, 'decay'), 'decay');
    if (c.marks) { f.marks = (f.marks || 0) + 1; if (f.marks >= 10) { f.marks = 0; extra('marks', 'fisik'); } } if (c.plumes && rng() < .4 && B.team.reduce((n, x) => n + (x.n.orbs || 0), 0) < 10) h.n.orbs = (h.n.orbs || 0) + 1;
  }
  function aid(B, h, s, o) {
    const d = s.def, list = o.list || []; if (d.kind === 'call') { summon(B, h, s); return; }
    for (const x of list) {
      const own = x === h ? 1 : 0; if (d.cure) cure(B, x, d.cure); if (d.shield) guard(B, x, defShield(B, h, val(s, 'shield')), d.shield[1], s.id + h.id);
      if (d.k === 'grace') { const p = part(x), v = h.max * val(s); if (!(buf(x, 'mhp') > v)) { drop(B, x, 'mhp'); inflict(B, x, 'mhp', 3 + own, v, { by: h }); x.hp = top(x) * p; sync(B, x, B.t0 + .1); } if (p < .3) cares(B, h, x, d.v.heal); }
      else if (d.v && d.v.heal) cares(B, h, x, val(s, 'heal') * (d.k === 'shower' && part(x) < .5 ? 1.2 : 1));
      for (const [k, key, t] of d.buff || []) inflict(B, x, k, t + own, val(s, key), { by: h });
      if (d.k === 'ward') inflict(B, x, 'spirit', 99, 5, { by: h, x: Math.min(.7, val(s)) }); if (d.k === 'waltz' && isHero(x)) { const v = h.a.spd * val(s); if (!(buf(x, 'spd') > v)) { inflict(B, x, 'spd', 2 + own, v, { by: h, x: 2 }); if (own) h.left += 2; } }
      if (d.k === 'rally' && isHero(x)) { inflict(B, x, 'atk', 2 + own, h.a.atk * val(s), { by: h }); if (!own && rng() < .5) shift(x, -.2); }
    }
    if (d.k === 'swords') h.n.swords = 4, h.n.swordP = d.v.v * s.mult; if (d.k === 'mantle') for (const x of [h, ...list.filter(x => x !== h).sort(() => rng() - .5).slice(0, 3)]) { inflict(B, x, 'mantel', 2 + (x === h ? 1 : 0), d.v.v * s.mult, { by: h, nd: 1 }); flare(B, x); }
  }

  // ---- Panggilan: berdiri di petak, punya HP dan giliran sendiri.
  function summon(B, h, s) {
    const k = s.def.a[0], C = CALLS[k], near = true_(B).sort((a, b) => dist(h, a) - dist(h, b))[0]; if (!near) return; const dir = toward(h, near), way = C.at === 'back' ? [-dir[0], -dir[1]] : dir;
    const site = (c, r, u) => { const l = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (free(B, u, c + i, r + j) && !marked(B, c + i, r + j)) l.push([c + i, r + j, Math.abs(i) + Math.abs(j)]); return l.sort((a, b) => a[2] - b[2])[0]; };
    if (k === 'clone') {
      for (const f of B.foes) if (f.link !== undefined && f.by === h.id && f.hp > 0) { f.hp = 0; B.ev.push({ e: 'gone', id: f.id, at: B.t0 }); } const t = true_(B).sort((a, b) => large(b) - large(a) || b.hp - a.hp)[0], u = { ...t, id: B.uid++, link: t.id, by: h.id, s: 1, boss: 0, minion: 0, resil: 0, st: {}, eros: [], shs: [], shield: 0, n: {}, hard: 0, turnsLeft: C.turns, hp: t.max * C.hp, max: t.max * C.hp, a: { ...t.a, def: t.a.def * .6, dodge: 0, block: 0 } }, at = site(h.c + dir[0] * 2, h.r + dir[1] * 2, u); if (!at) return; [u.c, u.r] = at; B.foes.push(u); B.ev.push({ e: 'spawn', id: u.id, u, c: u.c, r: u.r, hp: u.hp, at: B.t0 }); return;
    }
    for (const x of B.sums) if (x.by === h.id && x.k === k && x.hp > 0) vanish(B, x); const strong = 1 + cv(h, 'ember') + cv(h, 'fury'), soft = 1 + (s.mult - 1) * .4, turns = C.turns ? Math.max(1, C.turns - (ch(h, 'ember') ? 2 : 0)) : 0;
    for (let i = 0; i < (C.n || 1); i++) {
      const hp = top(h) * C.hp * soft, u = { id: B.cid++, k, call: C, by: h.id, s: 1, hp, max: hp, shield: 0, shs: [], st: {}, eros: [], n: {}, hard: 0, left: 0, turns, forever: !C.turns, mult: soft, next: B.now + 1e-6 * (i + 1),
        a: { atk: atkOf(B, h) * C.atk * s.mult * strong, def: h.a.def * C.def, spd: C.spd, range: C.range, move: C.move, crit: h.a.crit, critd: h.a.critd, acc: h.a.acc, dodge: 0, block: 0, beff: .5, aff: h.a.aff, mast: h.a.mast, mastp: h.a.mastp, resist: h.a.resist, healb: h.a.healb, el: C.el } };
      const mate = C.at === 'near' ? up(B).filter(x => dist(h, x) <= 4).sort((a, b) => a.pos - b.pos)[0] || h : h, at = site(mate.c + way[0] * (i ? 0 : 1) + (i ? dir[1] || 1 : 0), mate.r + way[1] * (i ? 0 : 1) + (i ? dir[0] : 0), u); if (!at) return; [u.c, u.r] = at; B.sums.push(u); B.ev.push({ e: 'spawn', id: u.id, u, c: u.c, r: u.r, hp: u.hp, at: B.t0 }); if (C.hide) inflict(B, u, 'siluman', 99, 0);
    }
  }
  function callTurn(B, u) {
    const C = u.call, h = B.team[u.by], near = shown(alive(B)).sort((a, b) => (b.link !== undefined) - (a.link !== undefined) || dist(u, a) - dist(u, b))[0];
    if (C.boost) { B.ev.push({ e: 'call', id: u.id, to: [], at: B.t0 }); for (const x of up(B)) if (dist(u, x) <= 4) { inflict(B, x, 'boost', 2, C.boost * u.mult, { by: u }); } B.t0 += .2; }
    if (C.heal) { const x = shown(friends(B)).filter(x => part(x) < .97).sort((a, b) => part(a) - part(b))[0]; if (x) heal(B, h, x, C.heal * u.mult); }
    if (!C.atk || !near) return; const cells = reach(B, u, u.a.move), ok = cells.filter(p => dist(u, near, p.c, p.r) <= C.range && !marked(B, p.c, p.r)), p = ok.length ? ok.sort((a, b) => (C.range > 1 ? dist(u, near, b.c, b.r) - dist(u, near, a.c, a.r) : 0) || a.d - b.d)[0] : cells.sort((a, b) => dist(u, near, a.c, a.r) - dist(u, near, b.c, b.r) || a.d - b.d)[0]; go(B, u, p);
    const wide = u.k === 'chief' || u.k === 'rex', t = dist(u, near) <= C.range ? near : alive(B).find(f => dist(u, f) <= C.range); if (!t) return; const list = wide ? alive(B).filter(f => gap(u, f) <= 1) : [t]; B.ev.push({ e: 'call', id: u.id, to: list.map(f => f.id), el: C.el, far: C.range > 1, at: B.t0 }); B.t0 += .08; for (const f of list) strike(B, u, f, 1, C.el, { kind: 'call' });
  }

  // ---- Giliran tokoh
  const helpless = u => has(u, 'beku') || has(u, 'pingsan');
  function heroTurn(B, h) {
    // Daftar Technique yang siap dikunci di awal giliran, urut dari slot kiri.
    h.left = h.a.move + (has(h, 'spd') && h.st.spd.x || 0); h.n.acted = 0; const ready = h.skills.filter(s => s.cd <= 0 && !(s.def.once && s.used)), wild = has(h, 'gila'); let missed = false;
    for (const s of ready) {
      if (h.hp <= 0 || helpless(h) || !true_(B).length) break; const d = s.def; if (wild && !d.hit && d.kind !== 'call') continue;
      const cells = reach(B, h, h.left), o = d.hit ? plan(B, h, d, cells) : d.kind === 'call' ? { p: cells[0], list: [] } : care(B, h, d, cells); if (!o) { missed = missed || d.hit; continue; } go(B, h, o.p); if (h.hp > 0 && !helpless(h)) cast(B, h, s, o); settle(B);
    }
    // Approach: sisa Movement dipakai mendekat kalau ada Technique yang belum terjangkau; kalau tidak, hanya keluar dari petak yang diincar bos.
    if (h.hp <= 0 || !h.left || !true_(B).length || helpless(h)) return; const cells = reach(B, h, h.left), near = p => Math.min(...alive(B).map(f => dist(h, f, p.c, p.r))), risk = p => marked(B, p.c, p.r) ? 50 : 0, close = missed || !h.n.acted && h.a.range === 1;
    if (close || marked(B, h.c, h.r)) go(B, h, cells.map(p => ({ p, s: risk(p) + (close ? Math.max(0, near(p) - (h.a.range > 1 ? 3 : 1)) : 0) + p.d * .01 })).sort((a, b) => a.s - b.s)[0].p);
  }
  const lead = B => up(B).sort((a, b) => a.pos - b.pos)[0]; // peliharaan mengikuti tokoh terdepan yang masih berdiri
  function helpers(B, h) { // peliharaan bergerak setelah tokoh, tidak menghabiskan giliran
    const near = () => alive(B).sort((a, b) => dist(h, a) - dist(h, b))[0], p = B.pet; if (!p || lead(B) !== h || !near() || h.turns % p.every) return;
    B.t0 += .1; const f = near(); B.ev.push({ e: 'pet', id: h.id, to: f.id, at: B.t0 }); if (p.hit) for (const x of p.area ? alive(B) : [f]) strike(B, h, x, p.hit * p.mult * .8, 'fisik', { kind: 'pet' }); for (const x of up(B)) { if (p.heal) heal(B, x, x, p.heal * p.mult); if (p.shield) guard(B, x, x.max * p.shield * p.mult, 3, 'pet'); }
  }
  // Awal giliran tokoh: Charm dan status yang bekerja di sini, sebelum daftar Technique dikunci.
  function dawn(B, h) {
    for (const x of B.team) for (const k of ['restu', 'vigil']) if (has(x, k) && x.st[k].by === h.id) x.st[k].t = 0; h.n.star = null; if (h.n.cold) { h.n.cold = 0; heal(B, h, h, cv(h, 'vigil', 'heal')); drop(B, h, 'es'); }
    if (ch(h, 'wellspring')) heal(B, h, h, cv(h, 'wellspring')); if (has(h, 'requiem')) { heal(B, h, h, h.st.requiem.v); cure(B, h, 2); } if (has(h, 'mantel')) flare(B, h);
    if (ch(h, 'vow')) { const x = up(B).filter(x => x !== h).sort((a, b) => part(a) - part(b))[0]; if (x) inflict(B, x, 'vigil', 99, 0, { by: h, nd: 1 }); } if (ch(h, 'chant')) { const x = up(B).sort((a, b) => atkOf(B, b) - atkOf(B, a))[0]; if (!(buf(x, 'restu') > cv(h, 'chant'))) inflict(B, x, 'restu', 99, cv(h, 'chant'), { by: h, nd: 1 }); }
    if (ch(h, 'waning')) { h.n.star = pick(['atk', 'spd', 'def', 'boost', 'crit']); h.n.starV = cv(h, 'waning'); }
  }
  function dusk(B, h) {
    if (h.n.orbs) { for (let i = 0; i < h.n.orbs; i++) { const l = alive(B).filter(f => dist(h, f) <= 4); if (l.length) strike(B, h, pick(l), cv(h, 'plumes'), 'angin', { kind: 'proc', late: i * .05 }); } h.n.orbs = 0; }
    if (ch(h, 'warmth')) { let n = 0; for (const f of B.fire.values()) if (dist(h, { ...f, s: 1 }) <= 2) n++; if (n) heal(B, h, h, cv(h, 'warmth') * (1 + .1 * Math.min(5, n - 1))); }
    if (ch(h, 'vigil') && !h.n.acted) { h.n.cold = 1; inflict(B, h, 'es', 99, cv(h, 'vigil'), { nd: 1 }); }
    for (const [k, f] of B.fire) if (f.by === h.id && --f.t <= 0) B.fire.delete(k); for (const f of B.foes) if (f.link !== undefined && f.by === h.id && f.hp > 0 && --f.turnsLeft <= 0) { f.hp = 0; B.ev.push({ e: 'gone', id: f.id, at: B.t0 }); }
    if (h.n.volT) h.n.volT--; h.n.granite = 0;
  }

  // ---- Giliran musuh. Serangannya dihitung sebagai Technique.
  // Sasaran: yang memakai Taunt, kalau tidak yang terdekat dan tidak bersembunyi. Fear: penyebabnya dipilih terakhir.
  const prey = (B, u) => { const t = has(u, 'tantang') && who(B, u.st.tantang.by); if (t && t.hp > 0) return t; const fear = has(u, 'takut') ? u.st.takut.by : -1; return shown(friends(B)).sort((a, b) => (a.id === fear) - (b.id === fear) || dist(u, a) - dist(u, b) || part(a) - part(b))[0]; };
  const afflict = (B, u, h, s, sure) => { if (h.hp > 0 && s && (sure || lands(u, h, s[1], s[0]))) { if (s[0] === 'racun') erode(B, u, h, .25, 'foe'); else inflict(B, h, s[0], s[2], s[0] === 'dingin' ? 1 : 0, { by: u }); } };
  // Akibat setelah satu serangan musuh mengenai t: tangkisan, balasan, dan tumpukan.
  function answer(B, u, t, v, block) {
    if (!isHero(t) || t.hp <= 0) return; t.n.granite = (t.n.granite || 0) + (v ? 1 : 0); if (v && ch(t, 'revenge')) t.n.revenge = (t.n.revenge || 0) + 1; if (u.hp <= 0) return;
    if (v && ch(t, 'mirror') && t.shield > 0) hurt(B, u, v * cv(t, 'mirror'), { el: 'cahaya', kind: 'counter', from: t.id, late: .1 }); if (block && ch(t, 'echo')) strike(B, t, u, cv(t, 'echo'), 'fisik', { kind: 'counter', atk: defOf(B, t), late: .16 });
    if (t.n.swords > 0) { t.n.swords--; for (const f of alive(B)) if (dist(u, f) <= 1) strike(B, t, f, t.n.swordP, 'cahaya', { kind: 'counter', late: .18 }); }
  }
  const riposte = (B, u) => { for (const h of up(B)) if (ch(h, 'riposte') && !helpless(h) && u.hp > 0 && u.air !== B.now && dist(h, u) <= 2 && rng() < .5) { B.ev.push({ e: 'attack', id: h.id, to: u.id, el: 'fisik', far: false, at: B.t0 + .1 }); strike(B, h, u, cv(h, 'riposte'), 'fisik', { kind: 'counter', late: .24 }); } };
  // Jurus tambahan: buff, perisai, penyembuhan, dan anak buah bos besar.
  function trick(B, u) {
    u.count = (u.count || 0) + 1; if (B.n < 8) return; const [k, name] = u.f.trick;
    if (u.boss === 2 && u.count % 4 === 2 && B.foes.filter(f => f.minion && f.hp > 0).length < 2) { let n = 0; for (let i = u.c - 2; i <= u.c + u.s + 1 && n < 2; i++) for (let j = u.r + u.s + 1; j >= u.r - 2 && n < 2; j--) { const k2 = B.region.foes[n], x = { ...foe(B, k2, 0, .25), c: i, r: j, group: u.group, minion: 1 }; if (free(B, x, i, j)) { n++; x.next = B.now + delay(x); B.foes.push(x); B.ev.push({ e: 'spawn', id: x.id, u: x, c: x.c, r: x.r, hp: x.hp, at: B.t0 }); } } if (n) { B.ev.push({ e: 'trick', id: u.id, name: 'Call Minions', at: B.t0 }); B.t0 += .25; } return; }
    if (u.count % 3 || u.boss === 2 && B.mark) return; B.ev.push({ e: 'trick', id: u.id, name, at: B.t0 }); if (k === 'perisai') guard(B, u, u.max * (u.boss ? .06 : .18), 2, 'trick'); else if (k === 'sembuh') { const x = true_(B).filter(f => dist(u, f) <= 5).sort((a, b) => part(a) - part(b))[0]; const v = Math.min(x.max - x.hp, x.max * (x.boss ? .03 : .12)); if (v > 0) { x.hp += v; B.ev.push({ e: 'heal', id: x.id, v, hp: x.hp, at: B.t0 + .1 }); } } else for (const x of k === 'atk' || k === 'boost' ? true_(B).filter(f => dist(u, f) <= 2) : [u]) inflict(B, x, k, 3, { atk: .2, boost: .15, spd: .3, siaga: .5, blok: .25 }[k], { by: u }); B.t0 += .2;
  }
  function foeTurn(B, u) {
    if (B.mark && B.mark.by === u.id) { // jurus bos yang sudah diancang-ancang satu giliran sebelumnya
      const cells = B.mark.cells; B.mark = null; B.ev.push({ e: 'slam', id: u.id, cells, at: B.t0 }); for (const h of friends(B)) if (cells.some(m => m[0] === h.c && m[1] === h.r)) { const v = strike(B, u, h, 2.4, u.f.el, { kind: 'slam', sure: true }); answer(B, u, h, v, B.blocked); afflict(B, u, h, u.f.st, !(u.f.st && STATUS[u.f.st[0]].ail)); } riposte(B, u); u.count++; return;
    }
    const wild = has(u, 'gila'); if (!wild) trick(B, u);
    if (u.boss === 2 && u.count % 3 === 0 && !has(u, 'tantang')) { const h = up(B).filter(x => !has(x, 'bayang')).sort((a, b) => b.dealt - a.dealt)[0] || up(B)[0], cells = []; for (let c = h.c - 1; c <= h.c + 1; c++) for (let r = h.r - 1; r <= h.r + 1; r++) if (open(B, c, r) && (rng() < .8 || (c === h.c && r === h.r))) cells.push([c, r]); B.mark = { by: u.id, cells }; B.ev.push({ e: 'aim', id: u.id, at: B.t0 }); return; }
    const h = wild ? bodies(B).filter(x => x !== u).sort((a, b) => dist(u, a) - dist(u, b) || rng() - .5)[0] : prey(B, u); if (!h) return; const cells = reach(B, u, u.a.move), ok = cells.filter(p => dist(u, h, p.c, p.r) <= u.a.range), side = p => h.r >= p.r && h.r < p.r + u.s, p = ok.length ? ok.sort((a, b) => (u.a.range > 1 ? dist(u, h, b.c, b.r) - dist(u, h, a.c, a.r) : 0) || a.d - b.d + (side(b) - side(a)) * 1.5)[0] : cells.sort((a, b) => dist(u, h, a.c, a.r) - dist(u, h, b.c, b.r) || a.d - b.d)[0];
    go(B, u, p); settle(B); if (u.hp <= 0 || helpless(u)) return; const t = dist(u, h) <= u.a.range && h.hp > 0 ? h : wild || has(u, 'tantang') ? null : shown(friends(B)).find(x => dist(u, x) <= u.a.range); if (!t) return; // jalan ke sasaran tertutup: pukul siapa pun yang terjangkau
    B.ev.push({ e: 'attack', id: u.id, to: t.id, el: u.f.el, far: u.a.range > 1, at: B.t0 }); const v = strike(B, u, t, 1, u.f.el, { kind: 'foe' }), block = B.blocked;
    if (v && t.hp > 0) { afflict(B, u, t, u.f.st); if (u.f.knock && rng() < u.f.knock) push(B, t, toward(u, t), 1, u); } if (mine(t)) { answer(B, u, t, v, block); riposte(B, u); }
  }

  // ---- Alur
  function foe(B, k, boss, part) {
    const f = FOES[k], s = boss === 2 ? 3 : 1, late = Math.max(0, B.n - T.lateFrom), base = T.foeHp * T.teamHp * Math.pow(T.foeHpGrow, B.n - 1) * Math.pow(T.lateHp, late), hp = base * f.hp * (boss === 2 ? T.boss : boss ? T.mini : part);
    return { id: B.uid++, k, f, boss, part, s, hp, max: hp, weak: f.weak, res: f.res, st: {}, eros: [], shs: [], n: {}, shield: 0, count: 0, hard: 0, resil: boss ? T.resil : 0, broken: 0,
      a: { atk: T.foeDmg * T.teamDmg * Math.pow(T.foeDmgGrow, B.n - 1) * Math.pow(T.lateDmg, late) * f.atk * (boss === 2 ? 1.5 : boss ? 1.25 : part), def: base / T.teamHp * f.def * T.foeDef, spd: f.spd * (boss === 2 ? 1.25 : 1) * (boss ? T.bossSpd : 1), crit: .05, critd: 1.5, critres: boss ? .05 : 0, block: f.block || 0, acc: Math.min(.25, B.n * .002), dodge: f.dodge || 0, resist: { [f.res]: .35, [f.weak]: -.25 }, range: f.range || 1, move: f.move }, next: 0 };
  }
  // Semua kelompok sudah berdiri di tempatnya sejak awal. Yang besar mengambil tempat 3x3.
  function spawn(B, w) { const at = B.map.foes.filter(f => f.group === w).sort((a, b) => b.s - a.s); return B.waves[w].map((x, i) => ({ ...foe(B, x.k, x.boss || 0, x.part || 1), group: w, c: at[i].c, r: at[i].r })); }
  const waiting = B => B.groups.flatMap((g, i) => B.beat.has(i) ? [] : g); // musuh yang masih berjaga
  // Pertarungan dimulai dari petak tempat semua orang sedang berdiri.
  function engage(B, w) {
    const room = B.map.foes.find(f => f.group === w).room; B.before = B.team.map(h => h.hp); B.wave = w; B.foes = B.groups[w]; B.path = null; B.zone = [room.ox - 3, room.oy - 3, room.ox + P.IW + 2, room.oy + P.IH + 2].map((v, i) => Math.max(0, Math.min((i % 2 ? B.map.H : B.map.W) - 1, v)));
    B.shut = new Set(); for (const f of waiting(B)) if (f.group !== w) for (let i = 0; i < f.s; i++) for (let j = 0; j < f.s; j++) B.shut.add((f.r + j) * B.map.W + f.c + i);
    B.seen.add(room.id); spread(B); B.phase = 'fight'; B.round = 1; B.acts = 0; B.mark = null; B.actor = -1; B.t0 = B.slow = 0; B.scorch = {}; B.fire.clear(); B.sums = []; B.later = [];
    for (const u of B.foes) u.next = B.now + delay(u) * (.7 + rng() * .4);
    B.ev.push({ e: 'wave', w, boss: Math.max(...B.waves[w].map(x => x.boss || 0)), at: 0 }); prepare(B); for (const h of B.team) h.next = B.now + delay(h) * (.45 + h.pos * .05); B.wait = .45 + B.t0; B.t0 = 0;
  }
  // Before Battle Starts: urut dari SPD tertinggi, Charm dulu lalu Technique.
  function prepare(B) {
    const list = [...B.team].sort((a, b) => b.a.spd - a.a.spd);
    for (const h of B.team) { h.n = {}; h.eros = []; h.shs = []; h.shield = 0; h.dealt = h.turns = 0; for (const s of h.skills) { s.cd = Math.max(0, firstCd(s.def) - (ch(h, 'quick') ? 1 : 0)); s.used = false; } h.n.colors = Math.min(4, new Set(h.skills.filter(s => s.def.hit && s.def.el !== 'fisik').map(s => s.def.el)).size); }
    for (const h of list) { if (ch(h, 'pact')) { h.hp = Math.max(1, h.hp * .5); h.n.pact = cv(h, 'pact'); } if (ch(h, 'breeze')) guard(B, h, h.max * cv(h, 'breeze'), 99, 'breeze'); if (ch(h, 'bulwark')) guard(B, h, h.hp * .5, 99, 'bulwark'); sync(B, h); }
    for (const h of list) for (const s of h.skills) if (s.def.pre) { h.left = h.a.move; const cells = reach(B, h, h.left), o = s.def.hit ? plan(B, h, s.def, cells) : care(B, h, s.def, cells); if (!o) { s.cd = 0; continue; } B.t0 += .1; go(B, h, o.p); cast(B, h, s, o); s.now = false; }
    B.foes = B.foes.filter(f => f.hp > 0);
  }
  function cleared(B) { // satu kelompok kalah: pulih sedikit, yang tumbang bangkit, lalu kembali berbaris
    B.beat.add(B.wave); for (const u of [...B.foes, ...B.sums]) if (u.hp > 0) { u.hp = 0; B.ev.push({ e: 'gone', id: u.id, at: B.t0 }); } B.foes = []; B.sums = []; B.fire.clear(); B.later = []; B.mark = null; B.zone = null; const last = B.beat.size === B.groups.length;
    for (const h of B.team) { if (h.hp > 0) { const k = part(h), rest = ch(h, 'bulwark') ? h.shield : 0; h.st = {}; h.hp = Math.min(h.max, h.max * k + rest); heal(B, h, h, .12); } h.st = {}; h.eros = []; h.shs = []; h.shield = 0; h.n = {}; if (h.dead) { h.dead = false; h.hp = h.max * T.comeback; B.ev.push({ e: 'revive', id: h.id, hp: h.hp, at: B.t0 + .35 }); } sync(B, h, B.t0 + .4); }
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
    const want = B.map.objs.filter(o => o.k !== 'gerbang' && !B.got.has(o.id) && (o.k !== 'kuil' || B.team.some(h => h.hp < h.max * .85))), list = want.map(o => route(B, spotOf(o))).filter(Boolean).sort((a, b) => a.length - b.length);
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
  const place = B => ({ n: B.n, at: B.team.map(h => [h.c, h.r]), hp: B.team.map((h, i) => +((B.phase === 'fight' ? B.before[i] : h.hp) / h.max).toFixed(3)), seen: [...B.seen], beat: [...B.beat], got: [...B.got], fell: B.fell });
  function resume(S, run) { const B = start(S, { type: 'stage', n: run.n }), m = B.map; if (!run.at.every(([c, r]) => m.g[r] && m.g[r][c] === 1)) return B; B.team.forEach((h, i) => { [h.c, h.r] = run.at[i]; h.hp = h.max * Math.max(.05, Math.min(1, run.hp[i])); }); B.seen = new Set(run.seen); B.beat = new Set(run.beat); for (const i of run.got) B.got.add(i); B.fell = run.fell; return B; }

  const nextUnit = B => units(B).sort((a, b) => a.next - b.next)[0], count = B => up(B).length + true_(B).length;
  function turn(B) {
    const u = nextUnit(B), hero = isHero(u), call = !hero && mine(u); B.now = u.next; B.t0 = B.slow = 0; B.actor = u.id; B.scorch = {}; for (const h of B.team) h.n.lost = 0; u.pushed = 0; B.ev.push({ e: 'turn', id: u.id, at: 0 });
    for (const e of [...u.eros]) { if (u.hp > 0) hurt(B, u, e.v, { el: 'gelap', kind: 'dot', k: 'racun', from: e.by, at: 0 }); e.t--; } if (u.eros.length) toll(u); if (!mine(u) && u.hp > 0) scorch(B, u);
    if (hero) { u.turns++; for (const s of u.skills) s.now = false; } const held = has(u, 'pingsan'); settle(B);
    if (u.hp > 0) {
      if (hero && !helpless(u)) dawn(B, u); else if (hero) h0(B, u); settle(B);
      if (helpless(u)) B.ev.push({ e: 'skip', id: u.id, at: 0 }); else if (u.hp > 0 && true_(B).length) { u.blind = has(u, 'buta'); if (hero) { heroTurn(B, u); if (u.hp > 0 && true_(B).length) helpers(B, u); } else if (call) callTurn(B, u); else { foeTurn(B, u); if (u.blind) { u.blind = false; drop(B, u, 'buta'); } } }
      settle(B); if (hero && u.hp > 0) dusk(B, u); if (!mine(u) && u.hp > 0) for (const h of up(B)) if (ch(h, 'chill') && dist(h, u) <= 2) { strike(B, h, u, cv(h, 'chill'), 'air', { kind: 'proc' }); if (u.hp > 0 && lands(h, u, .5, 'dingin')) inflict(B, u, 'dingin', 3, 1); }
      settle(B); if (u.broken > 0 && --u.broken <= 0) { u.resil = T.resil; u.hard = 0; B.ev.push({ e: 'resil', id: u.id, v: u.resil, at: B.t0 }); }
    }
    // Akhir giliran: cooldown yang tidak dipakai berkurang satu (tidak saat Stun), lalu lama status dan perisai.
    if (hero && !held) for (const s of u.skills) if (!s.now && s.cd > 0) s.cd--;
    for (const k in u.st) if (k !== 'racun' && u.st[k].t > 0 && u.st[k].t < 90) { if (u.st[k].t === 1) drop(B, u, k); else u.st[k].t--; } for (const x of u.shs) if (x.t < 90) x.t--; if (u.shs.length) { total(u); sync(B, u, B.t0); }
    if (call && u.hp > 0 && !u.forever && --u.turns <= 0) vanish(B, u); for (const h of up(B)) if (h.n.fade && --h.n.fade <= 0 && has(h, 'bayang')) { h.st.bayang.t = 0; fall(B, h, null, 0, {}); } settle(B);
    u.next = Math.max(B.now + 1e-9, B.now + delay(u) * (1 + (u.pushed || 0))); if (!call && ++B.acts >= count(B)) { B.acts = 0; B.round++; for (const [k, f] of B.fire) if (B.team[f.by].hp <= 0) B.fire.delete(k); }
    B.foes = alive(B); B.sums = calls(B); if (B.mark && !B.foes.some(f => f.id === B.mark.by)) B.mark = null; B.wait = B.t0 + (hero ? .3 : .34) + B.slow; if (B.team.some(h => h.dead)) B.fell = 1;
    if (!up(B).length) { B.phase = 'lost'; B.ev.push({ e: 'lost', at: B.t0 + .2 }); }
    else if (!true_(B).length) cleared(B);
    else if (B.round > B.max) { B.phase = 'lost'; B.late = true; B.ev.push({ e: 'lost', at: B.t0 }); }
  }
  const h0 = (B, h) => { for (const x of B.team) for (const k of ['restu', 'vigil']) if (has(x, k) && x.st[k].by === h.id) x.st[k].t = 0; h.n.star = null; h.n.acted = 1; }; // giliran yang hilang: berkat yang lama tetap berakhir
  function step(B, dt) {
    if (B.phase === 'won' || B.phase === 'lost') return; B.wait -= dt; if (B.wait > 0) return;
    if (B.phase === 'walk') { explore(B); return; }
    if (!true_(B).length) { B.t0 = 0; cleared(B); return; } turn(B);
  }
  // Menjalankan sampai selesai tanpa layar; mengembalikan perkiraan detiknya.
  function simulate(B, onEvent) { let t = 0; B.auto = true; for (let i = 0; i < 2e4 && B.phase !== 'won' && B.phase !== 'lost'; i++) { t += Math.max(0, B.wait); B.wait = 0; step(B, 0); if (onEvent) B.ev.forEach(onEvent); B.ev.length = 0; } return t; }
  return { start, engage, resume, place, visit, leader, guarded, waiting, step, refresh, regionOf, delay, wavesOf, simulate, has, lead, mine, isHero, units, top, FOE_ID, setRng: f => { rng = f; } };
})();
if (typeof module !== 'undefined') module.exports = Battle;
