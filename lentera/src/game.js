// State, ekonomi, dan AFK. Tidak menyentuh layar, jadi bisa diuji dengan Node.
const Game = (() => {
  const D = typeof Data !== 'undefined' ? Data : require('./data.js');
  const { T, CLASSES, SKILLS, GEAR, SUBS, RARITY, PETS } = D;
  const HOUR = 3600;
  let rng = Math.random;
  const pick = a => a[Math.floor(rng() * a.length)];
  const weighted = w => { let r = rng() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i; return w.length - 1; };
  const dayOf = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  // Satu tim = 3 tokoh. Milik tokoh: nama, tubuh, rambut, kelas, susunan skill, dan perlengkapan yang dipakai (pos = 0 depan, 1 tengah, 2 belakang). Sisanya milik bersama.
  const TEAM = 3, NAMES = ['Aria', 'Bram', 'Lin'], HAIRS = ['pendek', 'panjang', 'kuncir', 'kepang', 'bob'];
  const LOOKS = [['wanita', 'kuncir'], ['pria', 'pendek'], ['wanita', 'panjang']];
  const newHero = (cls, i, o = {}) => ({ name: NAMES[i], sex: LOOKS[i][0], hair: LOOKS[i][1], cls, pos: i, slots: [null, null, null, null], pas: [null, null, null, null], gear: {}, ...o });
  // team: satu kelas untuk tokoh pertama, atau daftar tiga kelas.
  function create(team, now) {
    const list = Array.isArray(team) ? team : [team, team === 'warrior' ? 'mage' : 'warrior', 'mage'];
    const S = {
      v: 2, heroes: list.map((c, i) => newHero(c, i)), focus: 0, hunt: null, level: 1, exp: 0, stage: 1, best: 0, camp: {}, run: null, quick: 0,
      res: { gold: 100, gem: 300, ticket: 1, wood: 40, stone: 40, ore: 20, ess: 20, egg: 0 },
      gearLv: {}, bag: [], nextId: 1, melt: -1,
      skills: {}, slotLv: [0, 0, 0, 0], pasLv: [0, 0, 0, 0], pity: 0,
      pets: {}, pet: null, cart: 1, tent: 1,
      afk: { at: now, sec: 0, loot: {} },
      trials: {}, tower: 0, day: dayOf(now), daily: {}, dailyDone: {}, extra: {},
      guide: 0, n: { pulls: 0, gearUp: 0, skillUp: 0, claims: 0, trials: 0, hatched: 0, kills: 0 },
      opt: { sound: true, awake: true, speed: 1 }, playSec: 0, born: now,
    };
    for (const k in GEAR) S.gearLv[k] = 0;
    for (const h of S.heroes) { const first = lineOf(h.cls) === 'pedang' ? 'tebas' : 'apibola'; S.skills[first] = { star: 1, n: 0 }; h.slots[0] = first; h.gear.senjata = makeGear(S, 1, 0, 'senjata'); }
    arrange(S); return S;
  }
  // Petarung jarak dekat di depan, penyihir di belakang.
  const arrange = S => S.heroes.map((h, i) => ({ h, k: CLASSES[h.cls].range * 10 + i })).sort((a, b) => a.k - b.k).forEach((x, i) => { x.h.pos = i; });
  const lineOf = cls => CLASSES[pathOf(cls)[0]].line;
  // Simpanan satu tokoh (v 1) menjadi tim: tokoh lama jadi tokoh pertama, dua teman menyusul dengan kelas setingkat dari jalur lain dan bekal awal.
  function toTeam(S) {
    const old = { cls: S.cls, slots: S.slots, pas: S.pas, gear: S.gear }, tier = CLASSES[S.cls].tier, used = [S.cls];
    for (const g of [...Object.values(S.gear), ...S.bag]) g.sub = g.sub.map(([k, v]) => k === 'leech' ? [k, +(v * 4).toFixed(4)] : [k, v]); // Lifesteal kini dihitung dari dmg, bukan HP maksimal
    S.v = 2; S.joined = 1; S.focus = 0; S.hunt = null; S.nextId = S.nextId || 1; S.skills = S.skills || {}; S.heroes = [newHero(S.cls, 0, { ...old, name: S.name || NAMES[0] })];
    for (let i = 1; i < TEAM; i++) {
      const cls = tier === 1 ? (i === 1 && S.cls === 'warrior') || (i === 2 && S.cls === 'mage') ? 'mage' : i === 1 ? 'warrior' : 'mage' : Object.keys(CLASSES).find(k => CLASSES[k].tier === tier && !used.includes(k) && (i > 1 || lineOf(k) !== lineOf(S.cls))); used.push(cls);
      const h = newHero(cls, i); S.heroes.push(h); for (const k in GEAR) h.gear[k] = makeGear(S, Math.max(1, S.best), 2, k); starter(S, h); autoSkills(S, h);
    }
    arrange(S); S.res.ticket += 30; for (const k of ['cls', 'slots', 'pas', 'gear']) delete S[k];
  }
  function load(text, now) {
    const S = JSON.parse(text);
    if (!S || !(S.v === 1 ? CLASSES[S.cls] : S.v === 2 && Array.isArray(S.heroes) && S.heroes.length === TEAM && S.heroes.every(h => CLASSES[h.cls])) || !S.res || !S.afk) throw new Error('Unknown save data');
    if (S.v === 1 && S.slots.length === 5) { // simpanan versi 1: slot kelima menjadi slot pasif pertama, tingkatnya ikut pindah
      S.pasLv = [S.slotLv[4], 0, 0, 0]; S.pas = [null, null, null, null]; S.slots.length = S.slotLv.length = 4; 
      for (const g of [...Object.values(S.gear), ...S.bag]) g.sub = g.sub.map(([k, v]) => k === 'aspd' ? ['spd', v] : k === 'def' ? ['def', v * 4] : [k, v]);
    }
    const base = create('warrior', now); // isi kunci baru yang belum ada di simpanan lama
    if (!S.camp) for (let n = S.camp = {}, i = 1; i <= S.best; i++) n[i] = 1; delete S.push; delete S.lossPower; // sebelum ada campaign: tahap yang sudah dilewati dianggap selesai dengan satu bintang
    for (const k in base) if (k !== 'heroes' && S[k] === undefined) S[k] = base[k];
    for (const k of ['res', 'n', 'opt', 'gearLv']) S[k] = { ...base[k], ...S[k] };
    for (const k in S.res) if (!Number.isFinite(S.res[k])) S.res[k] = 0;
    if (S.v === 1) toTeam(S);
    return S;
  }

  // ---- Stat
  const starMult = st => 1 + .18 * (st - 1);
  const gearMain = (S, g) => GEAR[g.slot].base * Math.pow(1.077, g.il - 1) * RARITY[g.r].mult * (1 + .05 * S.gearLv[g.slot]) + S.gearLv[g.slot] * GEAR[g.slot].base * .25;
  const pasMult = (S, h, i) => starMult(S.skills[h.pas[i]].star) * (1 + .025 * S.pasLv[i]);
  // DEF tumbuh bersama HP, lalu dibandingkan dengan ATK penyerang: dmg x ATK / (ATK + DEF).
  const DEF_OF_HP = .035;
  function stats(S, h, swap) {
    const c = CLASSES[h.cls], L = S.level, b = { atkp: 0, hpp: 0, crit: 0, critd: 0, spd: 0, skill: 0, leech: 0, def: 0, block: 0, acc: 0, dodge: 0, mast: 0, mastp: 0, critres: 0, beff: 0, eh: 0, er: 0, healb: 0 }, trig = {}, aff = { api: 0, air: 0, angin: 0, cahaya: 0, gelap: 0 }, resist = { ...aff, fisik: 0 };
    let atk = (9 + 2.4 * L) * Math.pow(1.026, L), hp = (95 + 20 * L) * Math.pow(1.026, L);
    for (const k in GEAR) {
      const g = swap && swap.slot === k ? swap : h.gear[k]; if (!g) continue;
      if (GEAR[k].stat === 'atk') atk += gearMain(S, g); else hp += gearMain(S, g);
      for (const [id, v] of g.sub) if (id in b) b[id] += v;
    }
    const reso = Math.floor(Math.min(...Object.values(S.gearLv)) / 5); // resonansi: semua slot mencapai kelipatan 5
    b.atkp += reso * .03; b.hpp += reso * .03;
    for (const id in S.skills) { const k = SKILLS[id], n = S.skills[id].star; b.atkp += .008 * n; if (k.el in aff) { aff[k.el] += .01 * n; resist[k.el] += .005 * n; } } // koleksi menambah ATK, lalu Afinitas dan ketahanan elemennya
    for (const id in S.pets) b[PETS[id].stat] += PETS[id].v * starMult(S.pets[id].star) * (S.pet === id ? 1 : .35);
    h.pas.forEach((id, i) => { if (!id || i >= openPas(S)) return; const k = SKILLS[id], m = pasMult(S, h, i); for (const x in k.add) b[x] += k.add[x] * m; for (const x in k.trig) trig[x] = (trig[x] || 0) + k.trig[x] * m; for (const x in k.aff || {}) aff[x] += k.aff[x] * m; });
    const HP = hp * c.hp * (1 + b.hpp); for (const k in resist) resist[k] = Math.min(.5, resist[k]);
    return {
      atk: atk * c.atk * (1 + b.atkp), hp: HP, def: hp * c.hp * DEF_OF_HP * (1 + c.def * 2 + b.def), defBase: hp * c.hp * DEF_OF_HP, spd: c.spd * (1 + b.spd), crit: Math.min(.8, .05 + c.crit + b.crit), critd: 1.5 + b.critd, critres: b.critres, skill: b.skill, leech: Math.min(.25, b.leech),
      block: Math.min(.75, c.block + b.block), beff: Math.min(.8, .5 + b.beff), acc: c.acc + b.acc, dodge: Math.min(.4, c.dodge + b.dodge), mast: b.mast, mastp: b.mastp, eh: b.eh, er: b.er, healb: b.healb, dres: Math.min(.5, trig.guard || 0), aff, resist, trig, range: c.range, move: c.move, el: c.el,
    };
  }
  const skillMult = (S, h, slot) => starMult(S.skills[h.slots[slot]].star) * (1 + .05 * S.slotLv[slot]);
  // Kekuatan total memakai nilai skill per giliran, supaya naik slot skill juga terasa di angkanya.
  const AREA = { satu: 1, dekat: 1.7, baris: 1.4, semua: 2.3 };
  const reachOf = sk => sk.area === 'diri' ? [0, 1.6, 1.9, 2.2][sk.r] : sk.area === 'dekat' && sk.r === 2 ? 2 : AREA[sk.area], buffValue = b => (b.atk || 0) + (b.boost || 0) * .85 + (b.crit || 0) * .5 + (b.spd || 0) * .5;
  const skillValue = sk => { const a = reachOf(sk), wide = sk.healTo === 'all' ? 2.4 : 1; return ((sk.dmg || 0) * (sk.hits || a * (sk.multi || 1)) * (1 + (sk.ls || 0) * .5) + (sk.dot ? sk.dot[1] * a * .85 : 0) + (sk.summon || 0) * (sk.time || 0) * .8 + (sk.st ? sk.st[1] * a * .5 : 0)
    + (sk.heal || 0) * 9 * wide + ((sk.shield || 0) + (sk.shieldDef || 0) * .06) * 7 * (sk.shieldTo === 'both' ? 1.5 : 1) + (sk.taunt ? .8 : 0) + ((sk.buff ? buffValue(sk.buff) : 0) + (sk.ally ? buffValue(sk.ally) * 2 : 0) + (sk.top ? buffValue(sk.top) : 0)) * 1.5 * (sk.time || 0) + (sk.buff && sk.buff.def || 0) * 1.6 + (sk.ally && sk.ally.vigil || 0) * 3) / sk.cd; };
  function power(S, h, swap) {
    const a = stats(S, h, swap); let sk = 0, pv = 1;
    h.slots.forEach((id, i) => { if (id) sk += skillValue(SKILLS[id]) * skillMult(S, h, i); }); h.pas.forEach((id, i) => { if (id && i < openPas(S)) pv += SKILLS[id].v * pasMult(S, h, i) * (Object.keys(SKILLS[id].trig).length ? 1 : .3); });
    const el = a.mast * .8 + a.mastp * .2 + Object.values(a.aff).reduce((x, y) => x + y, 0) / 5;
    const dps = a.atk * (1 + a.crit * (a.critd - 1)) * (.6 + sk * (1 + a.skill)) * Math.sqrt(a.spd / 100) * (1 + el) * (1 + a.acc * .3) * (1 + a.eh * .15), ehp = a.hp * (1 + a.def / (a.hp * DEF_OF_HP) * .7) / (1 - a.block * a.beff) / (1 - a.dodge) * (1 + a.leech * 1.2) * (1 + a.critres * .4) * (1 + a.er * .15) * (1 + a.healb * .2);
    return Math.round(Math.pow(dps, .6) * Math.pow(ehp, .4) * 1.5 * pv);
  }
  const teamPower = S => S.heroes.reduce((n, h) => n + power(S, h), 0);
  const teamTier = S => Math.max(...S.heroes.map(h => CLASSES[h.cls].tier));

  // ---- Level dan kelas
  const expNeed = L => Math.round((26 + 14 * L) * Math.pow(1.088, L));
  function addExp(S, v) { S.exp += v; let up = 0; while (S.exp >= expNeed(S.level)) { S.exp -= expNeed(S.level); S.level++; up++; S.res.gem += 20; } return up; }
  const pathOf = cls => { const out = []; for (let c = cls; c; c = CLASSES[c].from) out.unshift(c); return out; };
  // Kelas yang boleh dipilih: lanjutan kelas sekarang, atau kelas lain dengan tingkat yang sama.
  function classChoices(S, h) {
    const t = CLASSES[h.cls].tier, up = Object.keys(CLASSES).filter(k => CLASSES[k].from === h.cls), same = Object.keys(CLASSES).filter(k => CLASSES[k].tier === t && k !== h.cls);
    return { up, same, need: D.TIER_LEVEL[t + 1] || 0 };
  }
  const canAdvance = (S, h) => { const c = classChoices(S, h); return c.up.length > 0 && S.level >= c.need; };
  const starter = (S, h) => { if (!pool(h).some(id => S.skills[id] && !SKILLS[id].pas)) S.skills[pool(h)[0]] = { star: 1, n: 0 }; }; // selalu ada satu Technique yang bisa dipakai
  function setClass(S, h, cls) {
    const { up, same, need } = classChoices(S, h);
    if (!(up.includes(cls) && S.level >= need) && !same.includes(cls)) return false;
    h.cls = cls;
    const path = pathOf(cls);
    const keep = id => id && path.includes(SKILLS[id].cls) ? id : null; h.slots = h.slots.map(keep); h.pas = h.pas.map(keep);
    starter(S, h); if (h.slots.includes(null) || h.pas.includes(null)) autoSkills(S, h);
    return true;
  }
  // Tukar posisi: tokoh i pindah ke pos, penghuni lamanya mengambil tempat tokoh i.
  function place(S, i, pos) { const h = S.heroes[i], o = S.heroes.find(x => x.pos === pos); o.pos = h.pos; h.pos = pos; }

  // ---- Skill
  const pool = h => { const p = pathOf(h.cls); return Object.keys(SKILLS).filter(id => p.includes(SKILLS[id].cls)); };
  const openSlots = S => D.SLOT_LEVEL.filter(l => S.level >= l).length, openPas = S => D.PASSIVE_LEVEL.filter(l => S.level >= l).length;
  function gain(book, id) { // menambah satu salinan; hasilnya true kalau baru
    const it = book[id]; if (!it) { book[id] = { star: 1, n: 0 }; return true; }
    it.n++; while (it.star < D.COPIES.length && it.n >= D.COPIES[it.star]) { it.n -= D.COPIES[it.star]; it.star++; } return false;
  }
  const PULL = 100;
  function pullCost(S, n) { const t = Math.min(S.res.ticket, n); return { ticket: t, gem: (n - t) * PULL }; }
  function pull(S, n) {
    const cost = pullCost(S, n); if (S.res.gem < cost.gem) return null;
    S.res.ticket -= cost.ticket; S.res.gem -= cost.gem;
    const who = S.heroes[S.focus], top = CLASSES[who.cls].tier, ids = pool(who), out = []; // hasilnya mengikuti jalur kelas tokoh yang dipilih
    for (let i = 0; i < n; i++) {
      S.pity++;
      const tier = top === 1 ? 1 : S.pity >= 10 ? top : weighted([0, 1, 2, 3, 4].map(t => t < 1 || t > top ? 0 : t === top ? 22 : 78 / (top - 1))) ;
      if (tier === top) S.pity = 0;
      const id = pick(ids.filter(x => CLASSES[SKILLS[x].cls].tier === tier)); out.push({ id, fresh: gain(S.skills, id) });
    }
    S.n.pulls += n; daily(S, 'pull', n);
    for (const h of S.heroes) fill(S, h);
    return out;
  }
  const bar = (h, pas) => pas ? h.pas : h.slots;
  // Skill baru langsung mengisi slot yang masih kosong.
  function fill(S, h) { for (const pas of [false, true]) { const a = bar(h, pas), open = pas ? openPas(S) : openSlots(S); for (let i = 0; i < open; i++) if (!a[i]) a[i] = pool(h).find(id => S.skills[id] && !!SKILLS[id].pas === pas && !a.includes(id)) || null; } }
  // Susunan otomatis: nilai per giliran tertinggi, dengan paling banyak satu atau dua skill bertahan.
  function autoSkills(S, h) {
    const own = pool(h).filter(id => S.skills[id]), val = id => (SKILLS[id].pas ? SKILLS[id].v : skillValue(SKILLS[id])) * starMult(S.skills[id].star), sort = pas => own.filter(id => !!SKILLS[id].pas === pas).sort((a, b) => val(b) - val(a));
    const act = sort(false), out = [], n = openSlots(S), support = id => !SKILLS[id].dmg && !SKILLS[id].dot && !SKILLS[id].summon;
    const safe = act.find(id => SKILLS[id].heal || SKILLS[id].shield || SKILLS[id].shieldDef); if (n >= 3 && safe) out.push(safe);
    for (const id of act) if (out.length < n && !out.includes(id) && !(support(id) && out.filter(support).length >= 2)) out.push(id);
    for (const id of act) if (out.length < n && !out.includes(id)) out.push(id);
    out.sort((a, b) => support(b) - support(a) || val(b) - val(a)); // yang di depan dipakai lebih dulu
    h.slots = h.slots.map((_, i) => out[i] || null); const ps = sort(true); h.pas = h.pas.map((_, i) => i < openPas(S) && ps[i] || null);
  }
  function equipSkill(S, h, slot, id) {
    const pas = !!SKILLS[id].pas, a = bar(h, pas); if (slot >= (pas ? openPas(S) : openSlots(S)) || !S.skills[id] || !pool(h).includes(id)) return false;
    const old = a.indexOf(id); if (old >= 0) a[old] = a[slot]; a[slot] = id; return true;
  }
  const slotCost = lv => ({ gold: Math.round(45 * Math.pow(1.105, lv) + 12 * lv), ess: Math.round(5 * Math.pow(1.088, lv) + lv) });
  const gearCost = lv => ({ gold: Math.round(35 * Math.pow(1.1, lv) + 10 * lv), ore: Math.round(4 * Math.pow(1.088, lv) + lv) });

  // ---- Perlengkapan
  function makeGear(S, il, r, slot) {
    slot = slot || pick(Object.keys(GEAR)); const keys = Object.keys(SUBS), sub = [];
    for (let i = 0; i < RARITY[r].subs; i++) { const id = keys.splice(Math.floor(rng() * keys.length), 1)[0], q = Math.min(1, r / 5 * .75 + rng() * .25); sub.push([id, +(SUBS[id].min + (SUBS[id].max - SUBS[id].min) * q).toFixed(4)]); }
    return { id: S.nextId++, slot, il, r, sub };
  }
  const rollRarity = (S, min = 0) => { const n = S.best, w = [60, 28 + n * .1, 9 + n * .16, 2 + n * .1, n > 25 ? .3 + n * .03 : 0, n > 60 ? .02 + n * .006 : 0].map((x, i) => i < min ? 0 : x); return weighted(w); };
  const meltValue = g => Math.round((3 + g.il * .35) * (1 + g.r * .8));
  // Satu barang hanya ada di satu tempat: di tas, atau dipakai satu tokoh. Barang terkunci (lock) tidak pernah dilebur.
  const helps = (S, g) => S.heroes.some(h => power(S, h, g) > power(S, h));
  function addGear(S, g) { // mengembalikan 'tas' atau 'lebur'
    if (g.r <= S.melt && !helps(S, g)) { S.res.ore += meltValue(g); return 'lebur'; }
    S.bag.push(g);
    if (S.bag.length > T.bag) { // tas penuh: lebur yang paling lemah
      let w = -1; S.bag.forEach((x, i) => { if (!x.lock && (w < 0 || x.r * 100 + x.il < S.bag[w].r * 100 + S.bag[w].il)) w = i; }); if (w < 0) w = S.bag.length - 1;
      S.res.ore += meltValue(S.bag[w]); S.bag.splice(w, 1);
    }
    return 'tas';
  }
  function equip(S, h, id) { const i = S.bag.findIndex(g => g.id === id); if (i < 0) return false; const g = S.bag[i], old = h.gear[g.slot]; h.gear[g.slot] = g; if (old) S.bag[i] = old; else S.bag.splice(i, 1); return true; }
  function unequip(S, h, slot) { const g = h.gear[slot]; if (!g || S.bag.length >= T.bag) return false; delete h.gear[slot]; S.bag.push(g); return true; }
  const wearer = (S, id) => S.heroes.find(h => Object.values(h.gear).some(g => g.id === id)) || null;
  function swapGear(a, b, slot) { const x = a.gear[slot], y = b.gear[slot]; if (y) a.gear[slot] = y; else delete a.gear[slot]; if (x) b.gear[slot] = x; else delete b.gear[slot]; }
  function equipBest(S, h) {
    let n = 0, more = true;
    // Diulang karena nilai sebuah barang bergantung pada barang di slot lain; Kekuatan selalu naik, jadi pasti berhenti.
    while (more) { more = false; for (const k in GEAR) { let best = null, p = power(S, h); for (const g of S.bag) if (g.slot === k) { const q = power(S, h, g); if (q > p) { p = q; best = g; } } if (best) { equip(S, h, best.id); n++; more = true; } } }
    return n;
  }
  // Seluruh tim: isi dari tas, lalu tukar antartokoh selama Kekuatan tim masih naik.
  function teamBest(S) {
    let n = 0, more = true; const T3 = S.heroes;
    while (more) { more = false; for (const h of T3) { const k = equipBest(S, h); n += k; if (k) more = true; }
      for (const k in GEAR) for (let i = 0; i < TEAM; i++) for (let j = i + 1; j < TEAM; j++) { const a = T3[i], b = T3[j], p = power(S, a) + power(S, b); swapGear(a, b, k); if (power(S, a) + power(S, b) > p) { n++; more = true; } else swapGear(a, b, k); } }
    return n;
  }
  const better = (S, h) => { const p = power(S, h); return S.bag.some(g => power(S, h, g) > p); };
  function melt(S, id) { const i = S.bag.findIndex(g => g.id === id); if (i < 0 || S.bag[i].lock) return 0; const v = meltValue(S.bag[i]); S.bag.splice(i, 1); S.res.ore += v; return v; }
  function meltAll(S) { let v = 0; const p = S.heroes.map(h => power(S, h)); S.bag = S.bag.filter(g => { if (g.lock || S.heroes.some((h, i) => power(S, h, g) > p[i])) return true; v += meltValue(g); return false; }); S.res.ore += v; return v; }

  // ---- Bayar
  const can = (S, cost) => Object.keys(cost).every(k => S.res[k] >= cost[k]);
  const pay = (S, cost) => { if (!can(S, cost)) return false; for (const k in cost) S.res[k] -= cost[k]; return true; };
  const upGear = (S, k) => { if (S.gearLv[k] >= S.level + 10 || !pay(S, gearCost(S.gearLv[k]))) return false; S.gearLv[k]++; S.n.gearUp++; daily(S, 'gear', 1); return true; };
  const upSlot = (S, i) => { if (S.slotLv[i] >= S.level + 10 || i >= openSlots(S) || !pay(S, slotCost(S.slotLv[i]))) return false; S.slotLv[i]++; S.n.skillUp++; return true; };

  const upPas = (S, i) => { if (S.pasLv[i] >= S.level + 10 || i >= openPas(S) || !pay(S, slotCost(S.pasLv[i]))) return false; S.pasLv[i]++; S.n.skillUp++; return true; };

  // ---- Kemah dan AFK
  const cartCost = c => ({ gold: Math.round(80 * Math.pow(1.38, c - 1)), wood: Math.round(30 * Math.pow(1.3, c - 1)), stone: Math.round(30 * Math.pow(1.3, c - 1)) });
  const tentCost = c => ({ wood: Math.round(45 * Math.pow(1.36, c - 1)), stone: Math.round(45 * Math.pow(1.36, c - 1)) });
  const capHours = S => Math.min(T.maxOffline, 7 + S.tent);
  // Hasil per jam. Naik mengikuti tahap terjauh dan tingkat bangunan.
  function rates(S) {
    const n = Math.max(1, S.best), c = 1 + .1 * (S.cart - 1);
    const r = { exp: 520 * Math.pow(1.05, n) * (1 + .1 * (S.tent - 1)), gold: 420 * Math.pow(1.047, n) * c, wood: 34 * (1 + .28 * (S.cart - 1)) * (1 + n * .012), stone: 34 * (1 + .28 * (S.cart - 1)) * (1 + n * .012) };
    if (S.cart >= 3) { r.ore = 22 * Math.pow(1.034, n) * c; r.ess = 16 * Math.pow(1.034, n) * c; }
    if (S.cart >= 5) r.gear = 3 + S.cart * .2;
    return r;
  }
  // Permata dan gulungan untuk 20 summon per hari. Punya batas 24 jam sendiri, lepas dari Tenda, jadi klaim sekali atau berkali-kali sehari hasilnya sama.
  const SUMMON = { hours: 24, ticket: 5, gem: 15 * PULL };
  // Satu-satunya jalan waktu masuk ke game: selisih jam HP sejak terakhir dihitung. Jadi hasilnya sama
  // entah game terbuka, tertutup, atau HP mati. Jam yang mundur hanya menggeser patokan.
  function accrue(S, now) {
    const gap = (now - S.afk.at) / 1000; S.afk.at = now;
    if (!(gap > 0)) return 0;
    const dt = Math.min(gap, Math.max(0, capHours(S) * HOUR - S.afk.sec)), r = rates(S);
    S.afk.sec += dt; for (const k in r) S.afk.loot[k] = (S.afk.loot[k] || 0) + r[k] * dt / HOUR;
    const had = S.afk.summon || 0, more = Math.min(gap, Math.max(0, SUMMON.hours * HOUR - had)); S.afk.summon = had + more;
    for (const k of ['ticket', 'gem']) S.afk.loot[k] = (S.afk.loot[k] || 0) + SUMMON[k] * more / (SUMMON.hours * HOUR);
    return gap;
  }
  function claim(S, now) {
    accrue(S, now); if (S.afk.sec < 60) return null;
    const got = {}, sec = S.afk.sec; let up = 0;
    for (const k in S.afk.loot) {
      const v = Math.floor(S.afk.loot[k]); if (!v) continue; got[k] = v;
      if (k === 'exp') up = addExp(S, v); else if (k === 'gear') { got.items = []; for (let i = 0; i < v; i++) { const g = makeGear(S, Math.max(1, S.best), rollRarity(S)); got.items.push(g); addGear(S, g); } } else S.res[k] += v;
    }
    const left = {}; for (const k of ['gear', 'ticket', 'gem']) { const v = (S.afk.loot[k] || 0) % 1; if (v) left[k] = v; } // pecahan yang langka tidak hilang saat klaim
    S.afk.sec = S.afk.summon = 0; S.afk.loot = left;
    S.n.claims++; daily(S, 'claim', 1);
    return { got, sec, up };
  }
  const buildCost = (S, k) => k === 'cart' ? cartCost(S.cart) : tentCost(S.tent);
  function build(S, k, now) { accrue(S, now); if (!pay(S, buildCost(S, k))) return false; S[k]++; return true; }

  // ---- Harian, ujian, menara
  function newDay(S, now) { const d = dayOf(now); if (d === S.day) return false; S.day = d; S.daily = {}; S.dailyDone = {}; for (const k in S.trials) S.trials[k].used = 0; S.extra = {}; S.quick = 0; S.res.ticket += 2; return true; }
  function daily(S, id, n) { S.daily[id] = (S.daily[id] || 0) + n; }
  const dailyProgress = (S, m) => m.id === 'all' ? D.DAILY.filter(x => x.id !== 'all' && S.dailyDone[x.id]).length : Math.min(m.n, S.daily[m.id] || 0);
  const give = (S, r) => { for (const k in r) S.res[k] += r[k]; };
  function takeDaily(S, id) { const m = D.DAILY.find(x => x.id === id); if (!m || S.dailyDone[id] || dailyProgress(S, m) < m.n) return null; S.dailyDone[id] = 1; give(S, m.r); return m.r; }
  const ENTRIES = 2, EXTRA = [60, 100, 150];
  const trial = (S, k) => S.trials[k] || (S.trials[k] = { best: 0, used: 0 });
  const trialLeft = (S, k) => ENTRIES + (S.extra[k] || 0) - trial(S, k).used;
  function buyEntry(S, k) { const n = S.extra[k] || 0; if (n >= EXTRA.length || !pay(S, { gem: EXTRA[n] })) return false; S.extra[k] = n + 1; return true; }
  const trialStage = lv => 4 + lv * 4; // tingkat ujian setara dengan tahap ini
  function trialReward(S, k, lv) {
    const n = trialStage(lv), c = D.TRIALS[k].give;
    if (c === 'gold') return { gold: Math.round(1100 * Math.pow(1.047, n)) };
    if (c === 'ore') return { ore: Math.round(70 * Math.pow(1.034, n)) };
    if (c === 'ess') return { ess: Math.round(55 * Math.pow(1.034, n)) };
    return { gear: 3 };
  }
  function payTrial(S, k, lv) { // dipanggil saat menang atau sapu bersih
    const t = trial(S, k); if (trialLeft(S, k) <= 0) return null; t.used++; t.best = Math.max(t.best, lv); S.n.trials++; daily(S, 'trial', 1);
    const r = trialReward(S, k, lv);
    if (r.gear) { r.items = []; for (let i = 0; i < r.gear; i++) { const g = makeGear(S, trialStage(lv) + 3, rollRarity(S, 2), k === 'sarang' && S.hunt || undefined); r.items.push(g); addGear(S, g); } } else give(S, r);
    return r;
  }
  const towerStage = f => 6 + f * 3;
  const towerReward = f => ({ gem: 60 + Math.min(140, f * 4), ...(f % 5 === 0 ? { ticket: 5, egg: 1 } : f % 2 ? { ticket: 1 } : { egg: 1 }) });
  function winTower(S) { S.tower++; const r = towerReward(S.tower); give(S, r); return r; }

  // ---- Peliharaan
  function hatch(S, n) {
    if (S.level < D.PET_LEVEL || !pay(S, { egg: n })) return null; const out = [];
    for (let i = 0; i < n; i++) { const r = weighted(D.PET_ODDS), id = pick(Object.keys(PETS).filter(k => PETS[k].r === r)); out.push({ id, fresh: gain(S.pets, id) }); if (!S.pet) S.pet = id; }
    S.n.hatched += n; return out;
  }

  // ---- Misi pemandu
  function guide(S) {
    const g = D.GUIDE[S.guide] || (n => ({ t: 'Clear stage ' + n, k: 'best', n, r: { gem: 250, ticket: 2 }, tab: 'arena' }))(Math.max(20, (S.guide - D.GUIDE.length + 4) * 5));
    const v = g.k === 'tier' ? teamTier(S) : g.k in S.n ? S.n[g.k] : S[g.k]; return { ...g, v: Math.min(v, g.n), done: v >= g.n };
  }
  function takeGuide(S) { const g = guide(S); if (!g.done) return null; S.guide++; give(S, g.r); return g.r; }

  // ---- Hasil pertarungan
  // Kelonggaran versi percobaan (src/percobaan.js). Di game asli tidak pernah dipasang: open = tahap yang terbuka sejak awal, kill = bagian EXP satu level dari tiap musuh.
  const boost = { open: 0, kill: 0 }, topStage = S => Math.max(S.best + 1, boost.open), expOf = (S, n, m) => Math.max(killExp(n) * m, boost.kill * expNeed(S.level) * m);
  const killGold = n => 2.2 * Math.pow(1.047, n), killExp = n => 3 * Math.pow(1.05, n);
  function onKill(S, n, boss, part = 1) { const m = boss ? 6 : part; S.res.gold += killGold(n) * m; S.n.kills++; daily(S, 'kill', 1); return addExp(S, expOf(S, n, m)); }
  // Catatan tiap tahap (S.camp) = jumlah dari: 1 gerbang tercapai, 2 semua peti terbuka, 4 tidak ada yang tumbang, lalu yang sudah diambil: 8 peti kayu, 16 peti emas, 32 temuan.
  const BIT = { kayu: 8, emas: 16, bijih: 32, kayubakar: 32, esensi: 32 }, note = (S, n) => S.camp[n] || 0, stars = (S, n) => [1, 2, 4].filter(b => note(S, n) & b).length, mark = (S, n, b) => { S.camp[n] = note(S, n) | b; };
  const found = (S, n) => Object.fromEntries(Object.keys(BIT).filter(k => note(S, n) & BIT[k]).map(k => [k, 1]));
  const oreAt = (n, k) => Math.max(1, Math.round(k * Math.pow(1.034, n)));
  // Isi peti dan temuan hanya sekali untuk tiap tahap. Peti emas selalu berisi perlengkapan.
  function openChest(S, n, k) {
    if (!BIT[k] || note(S, n) & BIT[k]) return null; mark(S, n, BIT[k]); if ((note(S, n) & 24) === 24) mark(S, n, 2);
    const r = { kayu: { ore: oreAt(n, 4), ess: oreAt(n, 3) }, emas: { ore: oreAt(n, 5), ess: oreAt(n, 4) }, bijih: { ore: oreAt(n, 5) }, esensi: { ess: oreAt(n, 5) }, kayubakar: { wood: Math.round(30 + n * 3) } }[k]; give(S, r);
    if (k === 'emas') { r.items = [makeGear(S, n, rollRarity(S, 1))]; addGear(S, r.items[0]); } return r;
  }
  function winStage(S, n, clean) { // sampai di gerbang
    const out = { first: !(note(S, n) & 1) }, r = out.r = out.first ? { gem: n % 15 === 0 ? 200 : n % 5 === 0 ? 60 : 15, ...(n % 15 === 0 ? { ticket: 5, egg: 1 } : n % 5 === 0 ? { ticket: 1 } : {}) } : { ore: oreAt(n, .35), ess: oreAt(n, .28) };
    give(S, r); if (!out.first && rng() < .1) { r.items = [makeGear(S, n, rollRarity(S))]; addGear(S, r.items[0]); }
    S.best = Math.max(S.best, n); mark(S, n, 1 | (clean ? 4 : 0)); S.stage = Math.min(n + 1, topStage(S)); return out;
  }
  // Quick Explore: hasil mengulang tahap yang sudah selesai, tanpa berjalan. waves dari Battle.wavesOf.
  const QUICK = 20;
  function quick(S, n, waves) {
    if (S.quick >= QUICK || !(note(S, n) & 1)) return null; S.quick++; const gold = S.res.gold, stage = S.stage; let up = 0, exp = 0; for (const w of waves.flat()) { exp += expOf(S, n, w.boss ? 6 : w.part); up += onKill(S, n, w.boss, w.part); }
    const r = { ...winStage(S, n, false).r, gold: S.res.gold - gold, exp }; S.stage = stage; return { r, up };
  }

  return { TEAM, NAMES, HAIRS, create, load, stats, power, teamPower, teamTier, lineOf, canAdvance, place, unequip, wearer, swapGear, teamBest, helps, skillValue, skillMult, pasMult, openPas, upPas, fill, starMult, gearMain, expNeed, addExp, pathOf, classChoices, setClass, pool, openSlots, pull, pullCost, autoSkills, equipSkill, slotCost, gearCost,
    makeGear, addGear, equip, equipBest, better, melt, meltAll, meltValue, can, pay, upGear, upSlot, SUMMON, capHours, rates, accrue, claim, build, buildCost, newDay, dailyProgress, takeDaily, trial, trialLeft, buyEntry,
    EXTRA, trialStage, trialReward, payTrial, towerStage, towerReward, winTower, hatch, guide, takeGuide, onKill, boost, topStage, winStage, openChest, found, stars, note, quick, QUICK, setRng: f => { rng = f; }, dayOf };
})();
if (typeof module !== 'undefined') module.exports = Game;
