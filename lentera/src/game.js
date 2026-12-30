// State, ekonomi, dan AFK. Tidak menyentuh layar, jadi bisa diuji dengan Node.
const Game = (() => {
  const D = typeof Data !== 'undefined' ? Data : require('./data.js');
  const { T, CLASSES, SKILLS, GEAR, SUBS, RARITY, PETS } = D;
  const HOUR = 3600;
  let rng = Math.random;
  const pick = a => a[Math.floor(rng() * a.length)];
  const weighted = w => { let r = rng() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i; return w.length - 1; };
  const dayOf = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  function create(cls, now) {
    const S = {
      v: 1, cls, level: 1, exp: 0, stage: 1, best: 0, push: true, lossPower: 0,
      res: { gold: 100, gem: 300, ticket: 1, wood: 40, stone: 40, ore: 20, ess: 20, egg: 0 },
      gear: {}, gearLv: {}, bag: [], nextId: 1, melt: -1,
      skills: {}, slots: [null, null, null, null], slotLv: [0, 0, 0, 0], pas: [null, null, null, null], pasLv: [0, 0, 0, 0], pity: 0,
      pets: {}, pet: null, cart: 1, tent: 1,
      afk: { at: now, sec: 0, loot: {} },
      trials: {}, tower: 0, day: dayOf(now), daily: {}, dailyDone: {}, extra: {},
      guide: 0, n: { pulls: 0, gearUp: 0, skillUp: 0, claims: 0, trials: 0, hatched: 0, kills: 0 },
      opt: { sound: true, awake: true, speed: 1 }, playSec: 0, born: now,
    };
    for (const k in GEAR) S.gearLv[k] = 0;
    const first = CLASSES[cls].line === 'pedang' ? 'tebas' : 'apibola';
    S.skills[first] = { star: 1, n: 0 }; S.slots[0] = first;
    S.gear.senjata = makeGear(S, 1, 0, 'senjata');
    return S;
  }
  function load(text, now) {
    const S = JSON.parse(text);
    if (!S || S.v !== 1 || !CLASSES[S.cls] || !S.res || !S.afk) throw new Error('Data simpanan tidak dikenali');
    if (S.slots.length === 5) { // simpanan versi 1: slot kelima menjadi slot pasif pertama, tingkatnya ikut pindah
      S.pasLv = [S.slotLv[4], 0, 0, 0]; S.pas = [null, null, null, null]; S.slots.length = S.slotLv.length = 4; S.lossPower = 0; S.push = true;
      for (const g of [...Object.values(S.gear), ...S.bag]) g.sub = g.sub.map(([k, v]) => k === 'aspd' ? ['spd', v] : k === 'def' ? ['def', v * 4] : [k, v]);
    }
    const base = create(S.cls, now); // isi kunci baru yang belum ada di simpanan lama
    for (const k in base) if (S[k] === undefined) S[k] = base[k];
    for (const k of ['res', 'n', 'opt', 'gearLv']) S[k] = { ...base[k], ...S[k] };
    for (const k in S.res) if (!Number.isFinite(S.res[k])) S.res[k] = 0;
    return S;
  }

  // ---- Stat
  const starMult = st => 1 + .18 * (st - 1);
  const gearMain = (S, g) => GEAR[g.slot].base * Math.pow(1.077, g.il - 1) * RARITY[g.r].mult * (1 + .05 * S.gearLv[g.slot]) + S.gearLv[g.slot] * GEAR[g.slot].base * .25;
  const pasMult = (S, i) => starMult(S.skills[S.pas[i]].star) * (1 + .025 * S.pasLv[i]);
  // DEF tumbuh bersama HP, lalu dibandingkan dengan ATK penyerang: dmg x ATK / (ATK + DEF).
  const DEF_OF_HP = .035;
  function stats(S, swap) {
    const c = CLASSES[S.cls], L = S.level, b = { atkp: 0, hpp: 0, crit: 0, critd: 0, spd: 0, skill: 0, leech: 0, def: 0, block: 0, acc: 0, dodge: 0, mast: 0 }, trig = {}, aff = { api: 0, air: 0, angin: 0, cahaya: 0, gelap: 0 };
    let atk = (9 + 2.4 * L) * Math.pow(1.026, L), hp = (95 + 20 * L) * Math.pow(1.026, L);
    for (const k in GEAR) {
      const g = swap && swap.slot === k ? swap : S.gear[k]; if (!g) continue;
      if (GEAR[k].stat === 'atk') atk += gearMain(S, g); else hp += gearMain(S, g);
      for (const [id, v] of g.sub) if (id in b) b[id] += v;
    }
    const reso = Math.floor(Math.min(...Object.values(S.gearLv)) / 5); // resonansi: semua slot mencapai kelipatan 5
    b.atkp += reso * .03; b.hpp += reso * .03;
    for (const id in S.skills) { const k = SKILLS[id]; b.atkp += .008 * S.skills[id].star; if (k.el in aff) aff[k.el] += .01 * S.skills[id].star; } // koleksi menambah ATK dan Afinitas elemennya
    for (const id in S.pets) b[PETS[id].stat] += PETS[id].v * starMult(S.pets[id].star) * (S.pet === id ? 1 : .35);
    S.pas.forEach((id, i) => { if (!id || i >= openPas(S)) return; const k = SKILLS[id], m = pasMult(S, i); for (const x in k.add) b[x] += k.add[x] * m; for (const x in k.trig) trig[x] = (trig[x] || 0) + k.trig[x] * m; for (const x in k.aff || {}) aff[x] += k.aff[x] * m; });
    const HP = hp * c.hp * (1 + b.hpp);
    return {
      atk: atk * c.atk * (1 + b.atkp), hp: HP, def: hp * c.hp * DEF_OF_HP * (1 + c.def * 2 + b.def), spd: c.spd * (1 + b.spd), crit: Math.min(.8, .05 + c.crit + b.crit), critd: 1.5 + b.critd, skill: b.skill, leech: Math.min(.15, b.leech * 1.5),
      block: Math.min(.75, c.block + b.block), acc: c.acc + b.acc, dodge: Math.min(.4, c.dodge + b.dodge), mast: b.mast, aff, trig, range: c.range, move: c.move, el: c.el,
    };
  }
  const skillMult = (S, slot) => starMult(S.skills[S.slots[slot]].star) * (1 + .05 * S.slotLv[slot]);
  // Kekuatan total memakai nilai skill per giliran, supaya naik slot skill juga terasa di angkanya.
  const AREA = { satu: 1, dekat: 1.7, baris: 1.4, semua: 2.3 };
  const skillValue = sk => ((sk.dmg || 0) * (sk.hits || AREA[sk.area]) + (sk.dot ? sk.dot[1] * AREA[sk.area] * .85 : 0) + (sk.summon || 0) * (sk.time || 0) * .8 + (sk.st ? sk.st[1] * AREA[sk.area] * .5 : 0)
    + (sk.heal || 0) * 9 + (sk.shield || 0) * 7 + (sk.buff ? ((sk.buff.atk || 0) + (sk.buff.spd || 0) * .5) * 1.5 * sk.time + (sk.buff.def || 0) * 1.6 : 0)) / sk.cd;
  function power(S, swap) {
    const a = stats(S, swap); let sk = 0, pv = 1;
    S.slots.forEach((id, i) => { if (id) sk += skillValue(SKILLS[id]) * skillMult(S, i); }); S.pas.forEach((id, i) => { if (id && i < openPas(S)) pv += SKILLS[id].v * pasMult(S, i) * (Object.keys(SKILLS[id].trig).length ? 1 : .3); });
    const el = a.mast + Object.values(a.aff).reduce((x, y) => x + y, 0) / 5;
    const dps = a.atk * (1 + a.crit * (a.critd - 1)) * (.6 + sk * (1 + a.skill)) * Math.sqrt(a.spd / 100) * (1 + el) * (1 + a.acc * .3), ehp = a.hp * (1 + a.def / (a.hp * DEF_OF_HP) * .7) / (1 - a.block * .5) / (1 - a.dodge) * (1 + a.leech * 4);
    return Math.round(Math.pow(dps, .6) * Math.pow(ehp, .4) * 1.5 * pv);
  }

  // ---- Level dan kelas
  const expNeed = L => Math.round((26 + 14 * L) * Math.pow(1.088, L));
  function addExp(S, v) { S.exp += v; let up = 0; while (S.exp >= expNeed(S.level)) { S.exp -= expNeed(S.level); S.level++; up++; S.res.gem += 20; } return up; }
  const pathOf = cls => { const out = []; for (let c = cls; c; c = CLASSES[c].from) out.unshift(c); return out; };
  // Kelas yang boleh dipilih: lanjutan kelas sekarang, atau kelas lain dengan tingkat yang sama.
  function classChoices(S) {
    const t = CLASSES[S.cls].tier, up = Object.keys(CLASSES).filter(k => CLASSES[k].from === S.cls), same = Object.keys(CLASSES).filter(k => CLASSES[k].tier === t && k !== S.cls);
    return { up, same, need: D.TIER_LEVEL[t + 1] || 0 };
  }
  function setClass(S, cls) {
    const { up, same, need } = classChoices(S);
    if (!(up.includes(cls) && S.level >= need) && !same.includes(cls)) return false;
    S.cls = cls;
    const path = pathOf(cls);
    const keep = id => id && path.includes(SKILLS[id].cls) ? id : null; S.slots = S.slots.map(keep); S.pas = S.pas.map(keep);
    if (!pool(S).some(id => S.skills[id] && !SKILLS[id].pas)) S.skills[pool(S)[0]] = { star: 1, n: 0 };
    if (S.slots.includes(null) || S.pas.includes(null)) autoSkills(S);
    return true;
  }

  // ---- Skill
  const pool = S => { const p = pathOf(S.cls); return Object.keys(SKILLS).filter(id => p.includes(SKILLS[id].cls)); };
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
    const top = CLASSES[S.cls].tier, ids = pool(S), out = [];
    for (let i = 0; i < n; i++) {
      S.pity++;
      const tier = top === 1 ? 1 : S.pity >= 10 ? top : weighted([0, 1, 2, 3, 4].map(t => t < 1 || t > top ? 0 : t === top ? 22 : 78 / (top - 1))) ;
      if (tier === top) S.pity = 0;
      const id = pick(ids.filter(x => CLASSES[SKILLS[x].cls].tier === tier)); out.push({ id, fresh: gain(S.skills, id) });
    }
    S.n.pulls += n; daily(S, 'pull', n);
    fill(S);
    return out;
  }
  const bar = (S, pas) => pas ? S.pas : S.slots;
  // Skill baru langsung mengisi slot yang masih kosong.
  function fill(S) { for (const pas of [false, true]) { const a = bar(S, pas), open = pas ? openPas(S) : openSlots(S); for (let i = 0; i < open; i++) if (!a[i]) a[i] = pool(S).find(id => S.skills[id] && !!SKILLS[id].pas === pas && !a.includes(id)) || null; } }
  // Susunan otomatis: nilai per giliran tertinggi, dengan paling banyak satu atau dua skill bertahan.
  function autoSkills(S) {
    const own = pool(S).filter(id => S.skills[id]), val = id => (SKILLS[id].pas ? SKILLS[id].v : skillValue(SKILLS[id])) * starMult(S.skills[id].star), sort = pas => own.filter(id => !!SKILLS[id].pas === pas).sort((a, b) => val(b) - val(a));
    const act = sort(false), out = [], n = openSlots(S), support = id => !SKILLS[id].dmg && !SKILLS[id].dot && !SKILLS[id].summon;
    const safe = act.find(id => SKILLS[id].heal || SKILLS[id].shield); if (n >= 3 && safe) out.push(safe);
    for (const id of act) if (out.length < n && !out.includes(id) && !(support(id) && out.filter(support).length >= 2)) out.push(id);
    for (const id of act) if (out.length < n && !out.includes(id)) out.push(id);
    out.sort((a, b) => support(b) - support(a) || val(b) - val(a)); // yang di depan dipakai lebih dulu
    S.slots = S.slots.map((_, i) => out[i] || null); const ps = sort(true); S.pas = S.pas.map((_, i) => i < openPas(S) && ps[i] || null);
  }
  function equipSkill(S, slot, id) {
    const pas = !!SKILLS[id].pas, a = bar(S, pas); if (slot >= (pas ? openPas(S) : openSlots(S)) || !S.skills[id] || !pool(S).includes(id)) return false;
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
  function addGear(S, g) { // mengembalikan 'tas' atau 'lebur'
    if (g.r <= S.melt && power(S, g) <= power(S)) { S.res.ore += meltValue(g); return 'lebur'; }
    S.bag.push(g);
    if (S.bag.length > T.bag) { // tas penuh: lebur yang paling lemah
      let w = 0; S.bag.forEach((x, i) => { if (x.r * 100 + x.il < S.bag[w].r * 100 + S.bag[w].il) w = i; });
      S.res.ore += meltValue(S.bag[w]); S.bag.splice(w, 1);
    }
    return 'tas';
  }
  function equip(S, id) { const i = S.bag.findIndex(g => g.id === id); if (i < 0) return false; const g = S.bag[i], old = S.gear[g.slot]; S.gear[g.slot] = g; if (old) S.bag[i] = old; else S.bag.splice(i, 1); return true; }
  function equipBest(S) {
    let n = 0, more = true;
    // Diulang karena nilai sebuah barang bergantung pada barang di slot lain; Kekuatan selalu naik, jadi pasti berhenti.
    while (more) { more = false; for (const k in GEAR) { let best = null, p = power(S); for (const g of S.bag) if (g.slot === k) { const q = power(S, g); if (q > p) { p = q; best = g; } } if (best) { equip(S, best.id); n++; more = true; } } }
    return n;
  }
  const better = S => { const p = power(S); return S.bag.some(g => power(S, g) > p); };
  function melt(S, id) { const i = S.bag.findIndex(g => g.id === id); if (i < 0) return 0; const v = meltValue(S.bag[i]); S.bag.splice(i, 1); S.res.ore += v; return v; }
  function meltAll(S) { let v = 0; const p = power(S); S.bag = S.bag.filter(g => { if (power(S, g) > p) return true; v += meltValue(g); return false; }); S.res.ore += v; return v; }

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
    if (S.cart >= 5) r.gear = 1.5 + S.cart * .1;
    return r;
  }
  // Permata dan gulungan untuk 15 summon per hari. Punya batas 24 jam sendiri, lepas dari Tenda, jadi klaim sekali atau berkali-kali sehari hasilnya sama.
  const SUMMON = { hours: 24, ticket: 5, gem: 10 * PULL };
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
  function newDay(S, now) { const d = dayOf(now); if (d === S.day) return false; S.day = d; S.daily = {}; S.dailyDone = {}; for (const k in S.trials) S.trials[k].used = 0; S.extra = {}; S.res.ticket += 2; return true; }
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
    if (r.gear) { r.items = []; for (let i = 0; i < r.gear; i++) { const g = makeGear(S, trialStage(lv) + 3, rollRarity(S, 2)); r.items.push(g); addGear(S, g); } } else give(S, r);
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
    const g = D.GUIDE[S.guide] || (n => ({ t: 'Kalahkan tahap ' + n, k: 'best', n, r: { gem: 250, ticket: 2 }, tab: 'kemah' }))(Math.max(20, (S.guide - D.GUIDE.length + 4) * 5));
    const v = g.k === 'tier' ? CLASSES[S.cls].tier : g.k in S.n ? S.n[g.k] : S[g.k]; return { ...g, v: Math.min(v, g.n), done: v >= g.n };
  }
  function takeGuide(S) { const g = guide(S); if (!g.done) return null; S.guide++; give(S, g.r); return g.r; }

  // ---- Hasil pertarungan
  const killGold = n => 2.2 * Math.pow(1.047, n), killExp = n => 3 * Math.pow(1.05, n);
  function onKill(S, n, boss, part = 1) { const m = boss ? 6 : part; S.res.gold += killGold(n) * m; S.n.kills++; daily(S, 'kill', 1); return addExp(S, killExp(n) * m); }
  function winStage(S, n) {
    const out = { first: n > S.best };
    if (out.first) { S.best = n; const big = n % 15 === 0, mid = n % 5 === 0; out.r = { gem: big ? 200 : mid ? 60 : 15, ...(big ? { ticket: 5, egg: 1 } : mid ? { ticket: 1 } : {}), ore: Math.round(9 * Math.pow(1.034, n)), ess: Math.round(7 * Math.pow(1.034, n)) }; }
    else out.r = { ore: Math.max(1, Math.round(.35 * Math.pow(1.034, n))), ess: Math.max(1, Math.round(.28 * Math.pow(1.034, n))) };
    give(S, out.r);
    if (rng() < (out.first ? .5 : .1)) { out.gear = makeGear(S, n, rollRarity(S)); addGear(S, out.gear); }
    S.stage = S.push || out.first ? S.best + 1 : n;
    return out;
  }
  function loseStage(S, n) { S.push = false; S.lossPower = power(S); S.stage = Math.max(1, Math.min(n - 1, S.best)); }
  // Setelah kalah, coba lagi sendiri begitu kekuatan naik 4%.
  function retry(S) { if (!S.push && power(S) >= S.lossPower * 1.04) { S.push = true; S.stage = S.best + 1; return true; } return false; }

  return { create, load, stats, power, skillMult, pasMult, openPas, upPas, fill, starMult, gearMain, expNeed, addExp, pathOf, classChoices, setClass, pool, openSlots, pull, pullCost, autoSkills, equipSkill, slotCost, gearCost,
    makeGear, addGear, equip, equipBest, better, melt, meltAll, meltValue, can, pay, upGear, upSlot, SUMMON, capHours, rates, accrue, claim, build, buildCost, newDay, dailyProgress, takeDaily, trial, trialLeft, buyEntry,
    EXTRA, trialStage, trialReward, payTrial, towerStage, towerReward, winTower, hatch, guide, takeGuide, onKill, winStage, loseStage, retry, setRng: f => { rng = f; }, dayOf };
})();
if (typeof module !== 'undefined') module.exports = Game;
