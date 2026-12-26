// Logika permainan murni (tanpa DOM). State selalu berupa JSON biasa, jadi bisa
// disimpan, dimuat ulang, dan diuji di Node.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const SkillTree = node ? require('./skilltree.js') : root.SkillTree;
  const SKILL_TEXT = node ? require('./skills-data.js') : root.SKILL_TEXT;
  const W = 510, H = 680, GATE = 646, MAX_HEROES = 4;
  const LURE = 85; // jarak saat musuh mulai tertarik ke karakter

  // Tempat deploy: jarak dekat bebas di area depan (sampai MELEE_END), jarak jauh hanya di tiga panggung.
  const MELEE_END = 510;
  const SLOTS = [{ x: 90, y: 575 }, { x: 255, y: 575 }, { x: 420, y: 575 }];

  // ---- Buff dan debuff ----
  // Efek pada satu unit: { k, v, t }. v menambah pengali stat (0.25 = +25%), t sisa detik.
  //   atk   : dmg yang diberikan     (+ buff, - debuff)
  //   aspd  : kecepatan serang       (+ buff, - debuff)
  //   taken : dmg yang diterima      (- buff, + debuff)
  // Efek sejenis dan searah tidak bertumpuk: diambil yang terkuat dan waktunya diperbarui.
  // Buff dan debuff pada stat yang sama saling mengurangi.
  const isBuff = f => (f.k === 'taken' ? f.v < 0 : f.v > 0);

  // aspd: serangan per detik. dodge/crit: peluang 0..1. critDmg: pengali dmg saat crit.
  // inflict: efek pada sasaran yang kena. onCrit: efek pada diri sendiri saat crit. ward: efek pada teman jarak dekat.
  // pull: jumlah musuh yang bisa ditarik sekaligus. Musuh lain lewat saja menuju gerbang.
  // advance (jarak dekat): jarak terjauh dari gerbang yang boleh didatangi. Ke samping selalu bebas.
  // Jarak jauh tidak punya advance karena tidak pernah meninggalkan panggungnya.
  const HEROES = {
    ksatria: {
      name: 'Knight', kind: 'melee', cost: 60, hp: 220, dmg: 11, aspd: 1.25, dodge: 0.05, crit: 0.1, critDmg: 1.5,
      speed: 70, reach: 28, pull: 5, advance: 400, inflict: { k: 'atk', v: -0.25, t: 3 },
      rule: 'Tank. Intercepts the lead enemy within its advance limit and draws the most aggro.',
      skill: 'Hits lower enemy atk by 25% for 3s.',
    },
    pemburu: {
      name: 'Hunter', kind: 'melee', cost: 90, hp: 130, dmg: 26, aspd: 1, dodge: 0.15, crit: 0.25, critDmg: 2,
      speed: 88, reach: 30, pull: 2, advance: Infinity, onCrit: { k: 'aspd', v: 0.4, t: 3 },
      rule: 'Chases the ground enemy with the most HP anywhere. Recovers at its post when HP drops below 35%.',
      skill: 'Each crit raises its own aspd by 40% for 3s.',
    },
    pemanah: {
      name: 'Archer', kind: 'range', cost: 50, hp: 70, dmg: 9, aspd: 1.35, dodge: 0.2, crit: 0.2, critDmg: 1.8,
      speed: 74, range: 420, pull: 1, inflict: { k: 'aspd', v: -0.25, t: 2 },
      rule: 'Holds its platform and shoots the enemy closest to the gate.',
      skill: 'Arrows lower enemy aspd by 25% for 2s.',
    },
    penyihir: {
      name: 'Mage', kind: 'range', cost: 100, hp: 55, dmg: 21, aspd: 0.53, dodge: 0.1, crit: 0.1, critDmg: 1.5,
      speed: 58, range: 340, splash: 46, magic: true, pull: 1,
      inflict: { k: 'taken', v: 0.25, t: 4 }, ward: { k: 'taken', v: -0.2, t: 4 },
      rule: 'Holds its platform. Blasts the densest crowd and ignores armor.',
      skill: 'Blasted enemies take 25% more dmg. A fighting melee ally takes 20% less dmg.',
    },
  };

  const ENEMIES = {
    lendir: { name: 'Slime', hp: 34, dmg: 6, aspd: 1, crit: 0.05, speed: 29, gold: 6, r: 12, leak: 1 },
    pelari: { name: 'Runner', hp: 26, dmg: 5, aspd: 1.4, dodge: 0.25, crit: 0.1, speed: 60, gold: 6, r: 11, leak: 1, tip: 'Runners are very fast and dodge often. Guard the gate closely.' },
    kelelawar: { name: 'Bat', hp: 30, dmg: 5, aspd: 1.2, dodge: 0.15, crit: 0.1, speed: 38, gold: 7, r: 11, leak: 1, fly: true, inflict: { k: 'aspd', v: -0.2, t: 3 }, tip: 'Bats fly, so melee cannot hit them. Their bites lower aspd.' },
    raksasa: { name: 'Brute', hp: 170, dmg: 24, aspd: 0.8, crit: 0.1, speed: 19, gold: 18, r: 18, leak: 3, armor: 8, inflict: { k: 'taken', v: 0.25, t: 3 }, tip: 'Brutes are armored. Their slams make the target take more dmg.' },
    pelempar: { name: 'Thrower', hp: 48, dmg: 11, aspd: 0.6, crit: 0.1, speed: 24, gold: 10, r: 12, leak: 1, range: 130, inflict: { k: 'atk', v: -0.2, t: 3 }, tip: 'Throwers attack from afar and lower atk. The Hunter can reach them.' },
    raja: { name: 'Slime King', hp: 2000, dmg: 45, aspd: 0.9, crit: 0.15, speed: 14, gold: 100, r: 31, leak: 20, armor: 5, rally: { k: 'atk', v: 0.3, t: 5 }, tip: 'The Slime King summons minions and raises their atk. Do not let it through!' },
  };

  // [jenis, jumlah, jeda antar musuh, mulai detik ke-]
  const WAVES = [
    [['lendir', 7, 1.6, 0]],
    [['lendir', 13, 1.0, 0]],
    [['lendir', 10, 1.1, 0], ['pelari', 6, 1.0, 6]],
    [['lendir', 10, 1.1, 0], ['kelelawar', 8, 1.1, 5]],
    [['raksasa', 3, 4, 0], ['lendir', 14, 0.9, 2]],
    [['pelempar', 7, 1.6, 0], ['pelari', 11, 0.8, 6]],
    [['kelelawar', 15, 0.8, 0], ['raksasa', 4, 4, 3]],
    [['lendir', 22, 0.6, 0], ['pelempar', 8, 1.4, 4], ['pelari', 10, 0.7, 12]],
    [['raksasa', 8, 2.4, 0], ['kelelawar', 13, 0.8, 5], ['pelempar', 6, 1.6, 9]],
    [['lendir', 15, 0.8, 0], ['raja', 1, 1, 6], ['raksasa', 5, 4, 9], ['kelelawar', 13, 1.1, 12]],
  ];
  const hpScale = n => Math.pow(1.065, n - 1);

  // Garis batas maju tiap kelas (koordinat y; makin kecil makin jauh dari gerbang).
  const isRange = type => HEROES[type].kind === 'range';
  const limit = type => isRange(type) ? SLOTS[0].y : Math.max(20, GATE - HEROES[type].advance);

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function rand(S) { // mulberry32: benih ada di state
    let t = (S.seed = (S.seed + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ---- Skill tree ----
  // Setelah di-deploy, karakter memilih satu sub class (h.sub), lalu belajar dari pohon sub class itu.
  // h.skills = { A1: 2, ... }. Isi sub class dan pohonnya dibaca dari skills-data.js.
  const POINT = 40; // harga 1 poin Biaya dalam emas
  const SUBS = SkillTree.parse(SKILL_TEXT).subs;
  const at = SkillTree.at;
  const NO_TREE = { name: '', bonus: '', effects: [], branches: [], byId: {} };
  const tree = h => SUBS[h.sub] || NO_TREE;
  const subsOf = type => Object.values(SUBS).filter(t => type === t.cls || HEROES[type].name.toLowerCase() === t.cls);
  const subTaken = (S, key) => S.heroes.some(h => h.sub === key);
  // Tiap karakter butuh sub class yang berbeda, jadi satu kelas tidak bisa dipakai lebih banyak dari jumlah sub class-nya.
  const classFull = (S, type) => S.heroes.filter(h => h.type === type).length >= subsOf(type).length;
  function chooseSub(S, heroId, key) {
    const h = S.heroes.find(h => h.id === heroId), t = SUBS[key];
    if (!h || !t || h.sub || !subsOf(h.type).includes(t) || subTaken(S, key)) return false;
    h.sub = key;
    syncHp(h, true);
    return true;
  }
  const cache = new Map();
  // Angka dasar kelas ditambah bonus sub class dan semua skill pasif yang sudah dipelajari.
  function def(h) {
    if (!HEROES[h.type]) return ENEMIES[h.type];
    const key = h.type + '|' + (h.sub || '') + JSON.stringify(h.skills || {});
    if (cache.has(key)) return cache.get(key);
    const d = { taken: 1, armor: 0, ...HEROES[h.type] };
    const passive = Object.entries(h.skills || {}).map(([id, level]) => [tree(h).byId[id], level]).filter(([s]) => s && !s.active);
    for (const [s, level] of [[tree(h), 1], ...passive]) {
      for (const e of s.effects) {
        const v = at(e.values, level);
        if (e.stat === 'atk') d.dmg *= 1 + v;
        else if (['dodge', 'crit', 'critDmg', 'pull', 'armor'].includes(e.stat)) d[e.stat] += v;
        else if (d[e.stat]) d[e.stat] *= 1 + v;
      }
    }
    d.hp = Math.round(d.hp);
    cache.set(key, d);
    return d;
  }
  // Kenapa skill ini belum bisa dipelajari; string kosong berarti bisa.
  const NO_GOLD = 'Not enough gold';
  function blocked(S, h, id) {
    const s = tree(h).byId[id], has = h.skills;
    if (!s) return 'Unknown skill';
    if ((has[id] || 0) >= s.max) return 'Max level';
    const no = s.not.find(x => has[x]) || Object.keys(has).find(x => tree(h).byId[x]?.not.includes(id));
    if (no) return 'Cannot combine with ' + tree(h).byId[no].name;
    const need = s.needs.find(n => (has[n.id] || 0) < n.level);
    if (need) return `Requires ${tree(h).byId[need.id]?.name || need.id} level ${need.level}`;
    if (S.gold < s.cost * POINT) return NO_GOLD;
    return '';
  }
  function learn(S, heroId, id) {
    const h = S.heroes.find(h => h.id === heroId);
    if (!h || blocked(S, h, id)) return false;
    const c = tree(h).byId[id].cost * POINT;
    S.gold -= c; h.spent += c; h.skills[id] = (h.skills[id] || 0) + 1;
    syncHp(h, true);
    return true;
  }
  function syncHp(h, grow) {
    const m = def(h).hp;
    if (m === h.maxHp) return;
    if (!h.ko) h.hp = grow ? h.hp + m - h.maxHp : h.hp / h.maxHp * m;
    h.maxHp = m;
  }
  const skillCount = h => Object.values(h.skills || {}).reduce((a, b) => a + b, 0);

  const sellValue = h => Math.round(h.spent * 0.6);

  function create(seed) {
    const S = { v: 6, seed: seed | 0, t: 0, id: 1, phase: 'prep', wave: 0, base: 20, gold: 80, kills: 0, heroes: [], enemies: [], shots: [], fx: [], queue: [] };
    starters(S);
    return S;
  }

  function starters(S) {
    addHero(S, 'ksatria', 255, 380, 0);
    addHero(S, 'pemanah', SLOTS[1].x, SLOTS[1].y, 0);
  }
  function addHero(S, type, x, y, paid) {
    const hp = HEROES[type].hp;
    const h = { id: S.id++, type, sub: '', skills: {}, timers: {}, spent: paid, x, y, px: x, py: y, hp, maxHp: hp, cool: 0, ko: 0, retreat: false, target: 0, act: 'Guarding', face: 1, swing: 0, hurt: 0, walk: 0 };
    if (!paid) h.free = true;
    S.heroes.push(h);
    return h;
  }

  const postTop = type => Math.max(110, limit(type));
  const taken = (S, x, y, ignoreId) => S.heroes.some(h => h.id !== ignoreId && Math.hypot(h.px - x, h.py - y) < 32);
  const freeSlots = S => SLOTS.filter(s => !taken(S, s.x, s.y));
  // Titik deploy yang sah untuk ketukan di (x, y), atau null. Jarak jauh menempel ke panggung terdekat.
  function postAt(S, type, x, y, ignoreId) {
    if (isRange(type)) {
      const s = SLOTS.find(s => Math.abs(s.x - x) <= 83 && Math.abs(s.y - y) <= 90);
      return s && !taken(S, s.x, s.y, ignoreId) ? { x: s.x, y: s.y } : null;
    }
    const ok = x >= 18 && x <= W - 18 && y >= postTop(type) && y <= MELEE_END && !taken(S, x, y, ignoreId);
    return ok ? { x, y } : null;
  }
  const postOk = (...a) => !!postAt(...a);
  function buy(S, type, x, y) {
    const c = HEROES[type].cost;
    const at = postAt(S, type, x, y);
    if (S.gold < c || S.heroes.length >= MAX_HEROES || classFull(S, type) || !at) return null;
    S.gold -= c;
    return addHero(S, type, at.x, at.y, c);
  }
  function sell(S, id) {
    const h = S.heroes.find(h => h.id === id);
    if (!h) return;
    S.gold += sellValue(h);
    S.heroes = S.heroes.filter(o => o !== h);
  }
  // Karakter jarak jauh hanya boleh berganti panggung di antara gelombang.
  const canMove = (S, h) => !isRange(h.type) || S.phase === 'prep';
  function movePost(S, id, x, y) {
    const h = S.heroes.find(h => h.id === id), at = h && canMove(S, h) && postAt(S, h.type, x, y, id);
    if (!at) return false;
    h.px = at.x; h.py = at.y; h.march = true;
    return true;
  }

  function startWave(S) {
    if (S.phase !== 'prep') return false;
    for (const h of S.heroes) if (isRange(h.type)) { h.x = h.px; h.y = h.py; }
    S.wave++; S.phase = 'wave'; S.waveT = 0;
    S.queue = [];
    for (const [type, n, gap, at] of WAVES[S.wave - 1])
      for (let i = 0; i < n; i++) S.queue.push({ type, at: at + i * gap });
    S.queue.sort((a, b) => a.at - b.at);
    return true;
  }

  function spawn(S, type, x, y) {
    const d = ENEMIES[type], hp = Math.round(d.hp * (type === 'raja' ? 1 : hpScale(S.wave)));
    S.enemies.push({ id: S.id++, type, x: x ?? 50 + rand(S) * (W - 100), y: y ?? -20, hp, maxHp: hp, cool: 0.4, held: 0, hurt: 0, walk: rand(S) * 6, summon: 6 });
  }

  // Menyamakan simpanan lama dengan angka kelas yang sekarang.
  function refresh(S) {
    if (S.v < 4) { // sebelum skill tree: kembalikan semua emas dan mulai lagi dengan dua karakter awal
      S.gold += S.heroes.reduce((n, h) => n + h.spent, 0);
      S.heroes = []; S.enemies = []; S.shots = []; S.fx = []; S.v = 5;
      starters(S);
    }
    if (S.v < 5) { // sebelum ada sub class: karakter yang melebihi jatah kelasnya dijual dengan harga penuh
      for (const h of [...S.heroes].reverse()) if (S.heroes.filter(o => o.type === h.type).length > subsOf(h.type).length) { S.gold += h.spent; S.heroes = S.heroes.filter(o => o !== h); }
      S.v = 5;
    }
    if (S.v < 6) { // nama sub class berganti ke bahasa Inggris; kode skill-nya tetap
      const EN = { benteng: 'bulwark', pengamuk: 'berserker', pembunuh: 'assassin', 'penembak jitu': 'sharpshooter', 'penembak cepat': 'quickshot', 'penyihir api': 'fire mage', 'penyihir es': 'ice mage' };
      for (const h of S.heroes) h.sub = EN[h.sub] || h.sub;
      S.v = 6;
    }
    for (const h of S.heroes) {
      if (!SUBS[h.sub]) h.sub = '';
      // Skill yang sudah tidak ada di pohon dihapus dan seluruh emas skill-nya dikembalikan.
      if (Object.entries(h.skills).some(([id, n]) => !(tree(h).byId[id]?.max >= n))) {
        const base = Math.min(h.spent, HEROES[h.type].cost);
        S.gold += h.spent - (h.free ? 0 : base); h.spent = h.free ? 0 : base; h.skills = {}; h.timers = {};
      }
      syncHp(h);
    }
    return S;
  }

  const fx = (S, o) => S.fx.push({ t: 0, ...o });

  // ---- Serangan ----
  const mult = (u, k) => Math.max(0.2, (u.fx || []).reduce((m, f) => (f.k === k ? m + f.v : m), 1));
  function addEffect(u, e) {
    u.fx = u.fx || [];
    const old = u.fx.find(f => f.k === e.k && f.v > 0 === e.v > 0);
    if (!old) return void u.fx.push({ ...e });
    if (Math.abs(e.v) > Math.abs(old.v)) old.v = e.v;
    old.t = Math.max(old.t, e.t);
  }
  function tickEffects(u, dt) {
    if (!u.fx || !u.fx.length) return;
    for (const f of u.fx) f.t -= dt;
    u.fx = u.fx.filter(f => f.t > 0);
  }
  const plus = (u, k) => (u.fx || []).reduce((n, f) => (f.k === k ? n + f.v : n), 0);
  // Isi serangan dikunci saat dilepaskan, jadi buff yang habis saat panah melayang tetap dihitung.
  const attack = (u, dmg) => {
    const d = def(u);
    return { dmg: dmg * mult(u, 'atk'), crit: (d.crit || 0) + plus(u, 'crit'), critDmg: (d.critDmg || 1.5) + plus(u, 'critDmg'), magic: !!d.magic, inflict: d.inflict || null, by: u.id };
  };
  // Urutan: dodge -> crit -> zirah -> pengali dmg yang diterima.
  function hit(S, u, a) {
    const hero = !!HEROES[u.type], d = def(u);
    if (u.ko || u.hp <= 0) return;
    const top = u.y - (hero ? 34 : d.r * 1.2 + 8);
    const by = S.heroes.find(h => h.id === a.by && !h.ko);
    if (rand(S) < (d.dodge || 0) + plus(u, 'dodge')) {
      fx(S, { k: 'dodge', x: u.x, y: top });
      if (hero) trigger(S, u, 'dodge', S.enemies.find(e => e.id === a.by));
      return;
    }
    const crit = rand(S) < a.crit;
    let n = a.dmg * (crit ? a.critDmg : 1);
    if (!a.magic) n = Math.max(2, n - (d.armor || 0) - plus(u, 'armor'));
    n = Math.max(1, Math.round(n * (d.taken || 1) * mult(u, 'taken')));
    u.hp -= n; u.hurt = 0.14;
    if (!hero || crit) fx(S, { k: 'num', x: u.x, y: top, n, crit, foe: hero });
    if (a.inflict) addEffect(u, a.inflict);
    if (u.hp <= 0) fall(S, u, d, hero);
    if (!by || a.skill) return; // dmg dari skill tidak memicu skill lain
    if (crit && def(by).onCrit) addEffect(by, def(by).onCrit);
    if (crit) trigger(S, by, 'crit', u);
  }
  function fall(S, u, d, hero) {
    fx(S, { k: 'pop', x: u.x, y: u.y, r: hero ? 14 : d.r });
    if (hero) { u.hp = 0; u.ko = 10; u.retreat = false; u.target = 0; u.fx = []; u.act = 'Knocked out'; }
    else { S.gold += d.gold; S.kills++; }
  }

  // ---- Skill aktif ----
  const AREA = 120;
  const known = h => Object.entries(h.skills || {}).map(([id, level]) => [tree(h).byId[id], level]).filter(([s]) => s && s.active && s.trigger);
  function cast(S, h, s, level, foe) {
    const secs = s.duration ? at(s.duration, level) : 5;
    let used = false;
    for (const e of s.effects) {
      const v = at(e.values, level);
      const near = foe || h; // area dihitung di sekitar sasaran
      const targets = e.target === 'self' ? [h] : e.target === 'ally' ? S.heroes.filter(o => !o.ko)
        : e.area ? S.enemies.filter(o => o.hp > 0 && dist(o, near) <= AREA) : foe && foe.hp > 0 ? [foe] : [];
      if (e.area && targets.length && e.stat === 'hit') fx(S, { k: 'boom', x: near.x, y: near.y, r: AREA });
      for (const u of targets) {
        used = true;
        if (e.stat === 'hit') hit(S, u, { ...attack(h, def(h).dmg * v), inflict: null, skill: true });
        else if (e.stat === 'hp') { u.hp = Math.min(u.maxHp, u.hp + u.maxHp * v); fx(S, { k: 'heal', x: u.x, y: u.y - 40, n: Math.round(u.maxHp * v) }); }
        else addEffect(u, { k: e.stat, v, t: secs });
      }
    }
    if (used) fx(S, { k: 'skill', x: h.x, y: h.y - 70, name: s.name });
    return used;
  }
  // timers[id]: jeda tersisa. counts[id]: serangan sejak terakhir aktif.
  function trigger(S, h, on, foe) {
    for (const [s, level] of known(h)) {
      const t = s.trigger;
      if (t.on !== on || (h.timers[s.id] || 0) > 0) continue;
      if (on === 'serang') {
        h.counts = h.counts || {};
        h.counts[s.id] = (h.counts[s.id] || 0) + 1;
        if (h.counts[s.id] < t.every) continue;
        h.counts[s.id] = 0;
      }
      if (t.chance < 1 && rand(S) >= t.chance) continue;
      if (cast(S, h, s, level, foe)) h.timers[s.id] = t.gap;
    }
  }
  // Pemicu waktu dan HP. Skill hanya aktif saat karakter sedang melawan musuh.
  function tickSkills(S, h, dt) {
    const foe = S.enemies.find(e => e.id === h.target && e.hp > 0);
    for (const [s, level] of known(h)) {
      const t = s.trigger;
      if (h.timers[s.id] > 0) h.timers[s.id] -= dt;
      if (!foe || h.timers[s.id] > 0) continue;
      if (t.on === 'waktu' && cast(S, h, s, level, foe)) h.timers[s.id] = t.every;
      else if (t.on === 'hp' && h.hp < h.maxHp * t.below && cast(S, h, s, level, foe)) h.timers[s.id] = t.gap;
    }
  }

  function moveTo(h, x, y, speed, dt) {
    const x0 = h.x, y0 = h.y;
    const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy);
    if (d < 1.5) return false;
    const s = Math.min(d, speed * dt);
    h.x = clamp(h.x + dx / d * s, 12, W - 12);
    h.y = clamp(h.y + dy / d * s, limit(h.type), GATE + 6);
    if (Math.abs(dx) > 2) h.face = dx < 0 ? -1 : 1;
    const went = Math.hypot(h.x - x0, h.y - y0);
    h.walk += went * 0.25;
    return went > s * 0.1; // false kalau sudah mentok di batas
  }
  const best = (list, score) => {
    let b = null, bs = -Infinity;
    for (const o of list) { const s = score(o); if (s > bs) { bs = s; b = o; } }
    return b;
  };
  const faceTo = (h, e) => { h.face = e.x < h.x ? -1 : 1; };
  const goHome = (h, speed, dt) => { h.act = moveTo(h, h.px, h.py, speed, dt) ? 'Returning to post' : 'Guarding'; };

  // ---- Aturan tiap karakter ----
  const contact = (d, e) => d.reach + ENEMIES[e.type].r - 8;
  // Jarak dekat hanya bergerak kalau ada musuh yang bisa dipukul tanpa melewati batas maju.
  const inReach = (h, d, live) => live.filter(e => !ENEMIES[e.type].fly && e.y > 0 && e.y >= limit(h.type) - contact(d, e) + 2);
  const inRange = (h, d, live) => live.filter(e => e.y > 5 && dist(h, e) <= d.range * mult(h, 'range'));
  // Tidak ada musuh terjangkau: diam di tempat, kecuali pemain baru memindahkan posnya.
  function hold(h, d, dt) {
    h.on = false;
    if (h.march) { goHome(h, d.speed, dt); if (h.act === 'Guarding') h.march = false; }
    else h.act = 'Waiting for enemies';
  }
  function fight(S, h, e, d, dmg, dt) {
    h.target = e.id;
    if (dist(h, e) > contact(d, e)) { h.act = 'Chasing ' + ENEMIES[e.type].name; moveTo(h, e.x, e.y, d.speed, dt); return; }
    h.act = 'Fighting ' + ENEMIES[e.type].name; faceTo(h, e);
    if (h.cool <= 0) { h.cool = 1 / d.aspd; h.swing = 0.25; hit(S, e, attack(h, dmg)); trigger(S, h, 'serang', e); }
  }

  const AI = {
    ksatria(S, h, d, dmg, live, dt) {
      // Utamakan yang terdepan dan belum ditahan ksatria lain; tetap pada target lama kalau seimbang.
      const e = best(inReach(h, d, live), e => e.y - dist(h, e) * 0.4 - (e.held && e.held !== h.id ? 80 : 0) + (e.held === h.id ? 40 : 0) + (e.id === h.target ? 25 : 0));
      e ? fight(S, h, e, d, dmg, dt) : hold(h, d, dt);
    },
    pemburu(S, h, d, dmg, live, dt) {
      if (h.hp < h.maxHp * 0.35) h.retreat = true;
      if (h.retreat) {
        h.act = 'Retreating to recover';
        if (!moveTo(h, h.px, h.py, d.speed * 1.25, dt)) { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.16 * dt); h.act = 'Recovering'; }
        if (h.hp >= h.maxHp * 0.85) h.retreat = false;
        return;
      }
      const e = best(inReach(h, d, live), e => e.hp - dist(h, e) * 0.15 + (e.id === h.target ? 25 : 0));
      e ? fight(S, h, e, d, dmg, dt) : hold(h, d, dt);
    },
    pemanah(S, h, d, dmg, live) {
      const e = best(inRange(h, d, live), e => e.y);
      if (!e) { h.act = 'Waiting for enemies'; return; }
      h.target = e.id; faceTo(h, e); h.act = 'Shooting ' + ENEMIES[e.type].name;
      if (h.cool <= 0) { h.cool = 1 / d.aspd; h.swing = 0.2; S.shots.push({ k: 'panah', x: h.x, y: h.y - 24, to: e.id, tx: e.x, ty: e.y, a: attack(h, dmg), v: 480 }); trigger(S, h, 'serang', e); }
    },
    penyihir(S, h, d, dmg, live) {
      const seen = inRange(h, d, live);
      const e = best(seen, e => seen.filter(o => dist(o, e) <= d.splash).length * 100 + e.y * 0.1);
      if (!e) { h.act = 'Waiting for enemies'; return; }
      h.target = e.id; faceTo(h, e); h.act = 'Casting at ' + ENEMIES[e.type].name;
      if (h.cool > 0) return;
      h.cool = 1 / d.aspd; h.swing = 0.35;
      S.shots.push({ k: 'sihir', x: h.x, y: h.y - 30, to: e.id, tx: e.x, ty: e.y, a: attack(h, dmg), v: 340, splash: d.splash });
      trigger(S, h, 'serang', e);
      // Lindungi teman jarak dekat yang sedang bertarung dan paling banyak menarik musuh.
      const ally = best(S.heroes.filter(o => !isRange(o.type) && !o.ko && !o.retreat && o.target), o => pulledBy(S, o) * 1000 - dist(h, o));
      if (ally) addEffect(ally, d.ward);
    },
  };

  // ---- Tarikan: musuh meninggalkan jalurnya untuk menyerang karakter ----
  const pulledBy = (S, h) => S.enemies.filter(e => e.hp > 0 && e.held === h.id).length;
  const canPull = (h, e) => !h.ko && !h.retreat && !(ENEMIES[e.type].fly && HEROES[h.type].kind === 'melee');
  const pullMax = h => Math.max(0, Math.round(def(h).pull + plus(h, 'pull')));
  function pull(S) {
    const count = {};
    for (const e of S.enemies) {
      const h = e.held && S.heroes.find(h => h.id === e.held);
      if (!h || e.hp <= 0 || !canPull(h, e) || dist(h, e) > LURE + 60) e.held = 0;
      else count[h.id] = (count[h.id] || 0) + 1;
    }
    for (const e of S.enemies) {
      if (e.held || e.hp <= 0 || e.y < 0 || e.y > GATE - 25) continue;
      // Tank didahulukan, lalu yang terdekat.
      const h = best(S.heroes.filter(h => canPull(h, e) && dist(h, e) <= LURE && (count[h.id] || 0) < pullMax(h)),
        h => pullMax(h) * 1000 - dist(h, e));
      if (h) { e.held = h.id; count[h.id] = (count[h.id] || 0) + 1; }
    }
  }

  function step(S, dt) {
    S.t += dt;
    for (const f of S.fx) f.t += dt;
    S.fx = S.fx.filter(f => f.t < 0.6);
    if (S.phase === 'won' || S.phase === 'lost') return;

    if (S.phase === 'wave') {
      S.waveT += dt;
      while (S.queue.length && S.queue[0].at <= S.waveT) spawn(S, S.queue.shift().type);
    }

    const live = S.enemies;
    for (const h of S.heroes) {
      const d = def(h);
      tickEffects(h, dt); h.cool -= dt * mult(h, 'aspd'); h.swing = Math.max(0, h.swing - dt); h.hurt = Math.max(0, h.hurt - dt);
      if (h.ko) {
        h.ko -= dt;
        if (h.ko <= 0 || S.phase === 'prep') { h.ko = 0; h.hp = h.maxHp; h.x = h.px; h.y = h.py; }
        continue;
      }
      h.target = live.some(e => e.id === h.target && e.hp > 0) ? h.target : 0;
      if (S.phase === 'prep') { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.5 * dt); h.retreat = h.march = h.on = false; h.fx = []; h.timers = {}; h.counts = {}; goHome(h, d.speed, dt); continue; }
      h.on = !isRange(h.type);
      AI[h.type](S, h, d, d.dmg, live.filter(e => e.hp > 0), dt);
      tickSkills(S, h, dt);
    }

    pull(S);

    for (const e of live) {
      if (e.hp <= 0) continue;
      const d = ENEMIES[e.type];
      tickEffects(e, dt); e.cool -= dt * mult(e, 'aspd'); e.hurt = Math.max(0, e.hurt - dt);
      const foe = e.held && S.heroes.find(h => h.id === e.held && !h.ko);
      const gap = foe ? dist(foe, e) : 0, hitAt = d.range || d.r + 16;
      if (!foe) { e.y += d.speed * mult(e, 'speed') * dt; e.walk += d.speed * mult(e, 'speed') * dt * 0.25; }
      else if (gap > hitAt) {
        const s = Math.min(d.speed * mult(e, 'speed') * dt, gap - hitAt + 0.5);
        e.x += (foe.x - e.x) / gap * s; e.y += (foe.y - e.y) / gap * s; e.walk += s * 0.25;
      }
      if (e.type === 'raja' && e.y > 0 && (e.summon -= dt) <= 0) {
        e.summon = 6;
        for (const s of [-1, 1]) spawn(S, 'lendir', clamp(e.x + s * 42, 20, W - 20), e.y + 14);
        for (const o of live) if (o.hp > 0 && dist(o, e) < 130) addEffect(o, d.rally);
      }
      if (e.cool <= 0) {
        if (d.range) { // pelempar juga menembak siapa pun yang terjangkau sambil lewat
          const h = foe && gap <= d.range + 2 ? foe : best(S.heroes.filter(h => !h.ko && dist(h, e) < d.range), h => -dist(h, e));
          if (h) { e.cool = 1 / d.aspd; S.shots.push({ k: 'batu', x: e.x, y: e.y - 8, to: h.id, tx: h.x, ty: h.y, a: attack(e, d.dmg), v: 200, foe: true }); }
        } else if (foe && gap <= hitAt + 4) { e.cool = 1 / d.aspd; e.bite = 0.2; hit(S, foe, attack(e, d.dmg)); }
      }
      e.bite = Math.max(0, (e.bite || 0) - dt);
      if (e.y >= GATE) {
        e.hp = 0; S.base = Math.max(0, S.base - d.leak);
        fx(S, { k: 'leak', x: e.x, y: GATE, n: d.leak });
      }
    }
    // Supaya tidak bertumpuk.
    for (const list of [live, S.heroes.filter(h => !h.ko)])
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], min = 22, l = dist(a, b);
        if (l >= min || l === 0) continue;
        const p = (min - l) * 0.5 * Math.min(1, dt * 8), ux = (a.x - b.x) / l;
        if (a.on !== false) a.x = clamp(a.x + ux * p, 12, W - 12); // karakter yang menunggu tidak ikut terdorong
        if (b.on !== false) b.x = clamp(b.x - ux * p, 12, W - 12);
      }

    for (const s of S.shots) {
      const o = (s.foe ? S.heroes.filter(h => !h.ko) : live.filter(e => e.hp > 0)).find(o => o.id === s.to);
      if (o) { s.tx = o.x; s.ty = o.y; }
      const dx = s.tx - s.x, dy = s.ty - s.y, l = Math.hypot(dx, dy), m = s.v * dt;
      s.dir = Math.atan2(dy, dx);
      if (l > m) { s.x += dx / l * m; s.y += dy / l * m; continue; }
      s.done = true;
      if (s.splash) {
        fx(S, { k: 'boom', x: s.tx, y: s.ty, r: s.splash });
        for (const e of live) if (e.hp > 0 && Math.hypot(e.x - s.tx, e.y - s.ty) <= s.splash) hit(S, e, s.a);
      } else if (o) hit(S, o, s.a);
    }
    S.shots = S.shots.filter(s => !s.done);
    S.enemies = S.enemies.filter(e => e.hp > 0);

    if (S.base <= 0) S.phase = 'lost';
    else if (S.phase === 'wave' && !S.queue.length && !S.enemies.length) {
      S.shots = [];
      if (S.wave === WAVES.length) S.phase = 'won';
      else { S.phase = 'prep'; S.gold += 25 + S.wave * 5; }
    }
  }

  const Sim = { W, H, GATE, MAX_HEROES, POINT, HEROES, ENEMIES, WAVES, create, step, buy, chooseSub, subsOf, subTaken, classFull, learn, blocked, NO_GOLD, tree, def, pullMax, skillCount, plus, sell, movePost, startWave, postOk, sellValue, spawn, refresh, pulledBy, limit, postTop, postAt, canMove, freeSlots, isRange, SLOTS, MELEE_END, mult, addEffect, isBuff, hit, attack };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sim;
  else root.Sim = Sim;
})(typeof self !== 'undefined' ? self : this);
