// Logika permainan murni (tanpa DOM). State selalu berupa JSON biasa, jadi bisa
// disimpan, dimuat ulang, dan diuji di Node.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const SkillTree = node ? require('./skilltree.js') : root.SkillTree;
  const SKILL_TEXT = node ? require('./skills-data.js') : root.SKILL_TEXT;
  // Lapangan: x dari LEFT sampai RIGHT, y dari TOP (hutan) sampai H. Titik nolnya sudut lapangan yang lama, jadi pos di simpanan lama tetap sah.
  const LEFT = -57, RIGHT = 567, TOP = -153, H = 680, GATE = 646, MAX_HEROES = 4;
  const LURE = 85; // jarak saat musuh mulai tertarik ke karakter
  const LURE_BACK = 170; // jarak untuk musuh yang sudah melewati karakter: ia berbalik begitu ada jatah tarikan kosong

  // Tempat deploy: jarak dekat bebas di area depan (sampai MELEE_END), jarak jauh hanya di tiga panggung.
  const MELEE_END = 510;
  const SLOTS = [{ x: 90, y: 575 }, { x: 255, y: 575 }, { x: 420, y: 575 }];

  // ---- Buff dan debuff ----
  // Efek pada satu unit: { k, v, t }. v menambah pengali stat (0.25 = +25%), t sisa detik.
  //   atk   : dmg yang diberikan     (+ buff, - debuff)
  //   aspd  : kecepatan serang       (+ buff, - debuff)
  //   taken : dmg yang diterima      (- buff, + debuff)
  //   speed : kecepatan gerak
  //   root  : tidak bisa bergerak
  //   stun, freeze : tidak bisa bergerak dan menyerang
  // Tumpukan (id: 'focus', 'wound', 'rage', 'soul', 'wrath', 'absorb') dihitung terpisah dari efek biasa.
  // Efek sejenis dan searah tidak bertumpuk: diambil yang terkuat dan waktunya diperbarui.
  // Buff dan debuff pada stat yang sama saling mengurangi.
  const isBuff = f => (f.k === 'taken' || f.k === 'gateCost' ? f.v < 0 : f.v > 0);

  // aspd: serangan per detik. dodge/crit: peluang 0..1. critDmg: pengali dmg saat crit.
  // inflict: efek pada sasaran yang kena. onCrit: efek pada diri sendiri saat crit. ward: efek pada teman jarak dekat.
  // pull: jumlah musuh yang bisa ditarik sekaligus. Musuh lain lewat saja menuju gerbang.
  // advance (jarak dekat): jarak terjauh dari gerbang yang boleh didatangi. Ke samping selalu bebas.
  // engage: musuh baru dikejar setelah jaraknya ke gerbang tinggal segini. Setelah itu geraknya bebas.
  // Jarak jauh tidak punya advance karena tidak pernah meninggalkan panggungnya.
  const COST = 75; // biaya deploy, sama untuk semua kelas; emas awal pas untuk dua karakter
  // Karakter yang pingsan memulihkan HP dengan memakai HP gate. Proporsinya adalah stat `gateCost` (dasar 1 = 100%).
  const GATE_HP = 3000, REVIVE = 0.1; // REVIVE: bagian HP maksimal yang terisi per detik
  const HEROES = {
    ksatria: {
      name: 'Guardian', kind: 'melee', cost: COST, hp: 220, dmg: 11, aspd: 1.25, dodge: 0.05, crit: 0.1, critDmg: 1.5,
      speed: 70, reach: 28, pull: 8, advance: 400, inflict: { k: 'atk', v: -0.25, t: 3 },
      rule: 'Tank. Intercepts the lead enemy within its advance limit and draws the most aggro.',
      skill: 'Hits lower enemy atk by 25% for 3s.',
    },
    pemburu: {
      name: 'Fighter', kind: 'melee', cost: COST, hp: 130, dmg: 26, aspd: 1, dodge: 0.15, crit: 0.25, critDmg: 2,
      speed: 88, reach: 30, pull: 4, advance: Infinity, engage: 400, onCrit: { k: 'aspd', v: 0.4, t: 3 },
      rule: 'Waits until enemies cross its engage line, then chases the one with the most HP. Recovers at its post when HP drops below 35%.',
      skill: 'Each crit raises its own aspd by 40% for 3s.',
    },
    pemanah: {
      name: 'Archer', kind: 'range', cost: COST, hp: 70, dmg: 9, aspd: 1.35, dodge: 0.2, crit: 0.2, critDmg: 1.8,
      speed: 74, range: 420, pull: 2, targets: 1, killHeal: 0, inflict: { k: 'aspd', v: -0.25, t: 2 },
      rule: 'Holds its platform and shoots the enemies closest to the gate.',
      skill: 'Arrows lower enemy aspd by 25% for 2s.',
    },
    penyihir: {
      name: 'Mage', kind: 'range', cost: COST, hp: 55, dmg: 21, aspd: 0.53, dodge: 0.1, crit: 0.1, critDmg: 1.5,
      speed: 58, range: 340, splash: 46, magic: true, pull: 2, targets: 1,
      inflict: { k: 'taken', v: 0.25, t: 4 }, ward: { k: 'taken', v: -0.2, t: 4 },
      rule: 'Holds its platform. Blasts the densest crowd and ignores armor.',
      skill: 'Blasted enemies take 25% more dmg. A fighting melee ally takes 20% less dmg.',
    },
  };

  const ENEMIES = {
    lendir: { name: 'Slime', hp: 34, dmg: 6, aspd: 1, crit: 0.05, speed: 14.5, gold: 6, r: 12, leak: 100 },
    pelari: { name: 'Runner', hp: 26, dmg: 5, aspd: 1.4, dodge: 0.25, crit: 0.1, speed: 30, gold: 6, r: 11, leak: 100, tip: 'Runners are very fast and dodge often. Guard the gate closely.' },
    kelelawar: { name: 'Bat', hp: 30, dmg: 5, aspd: 1.2, dodge: 0.15, crit: 0.1, speed: 19, gold: 7, r: 11, leak: 100, fly: true, inflict: { k: 'aspd', v: -0.2, t: 3 }, tip: 'Bats bite anyone and lower aspd. They fly, so melee can only hit back at bats that attack them.' },
    raksasa: { name: 'Brute', hp: 170, dmg: 24, aspd: 0.8, crit: 0.1, speed: 9.5, gold: 18, r: 18, leak: 300, armor: 8, inflict: { k: 'taken', v: 0.25, t: 3 }, tip: 'Brutes are armored. Their slams make the target take more dmg.' },
    pelempar: { name: 'Thrower', hp: 48, dmg: 11, aspd: 0.6, crit: 0.1, speed: 12, gold: 10, r: 12, leak: 100, range: 130, inflict: { k: 'atk', v: -0.2, t: 3 }, tip: 'Throwers attack from afar and lower atk. The Fighter can reach them.' },
    raja: { name: 'Slime King', hp: 2000, dmg: 45, aspd: 0.9, crit: 0.15, speed: 7, gold: 100, r: 31, leak: GATE_HP, armor: 5, rally: { k: 'atk', v: 0.3, t: 5 }, tip: 'The Slime King summons minions and raises their atk. Do not let it through!' },
  };

  // [jenis, jumlah, jeda antar musuh, mulai detik ke-]
  const WAVES = [
    [['lendir', 14, 1.6, 0]],
    [['lendir', 26, 1.0, 0]],
    [['lendir', 20, 1.1, 0], ['pelari', 12, 1.0, 6]],
    [['lendir', 20, 1.1, 0], ['kelelawar', 16, 1.1, 5]],
    [['raksasa', 6, 4, 0], ['lendir', 28, 0.9, 2]],
    [['pelempar', 14, 1.6, 0], ['pelari', 22, 0.8, 6]],
    [['kelelawar', 30, 0.8, 0], ['raksasa', 8, 4, 3]],
    [['lendir', 44, 0.6, 0], ['pelempar', 16, 1.4, 4], ['pelari', 20, 0.7, 12]],
    [['raksasa', 16, 2.4, 0], ['kelelawar', 26, 0.8, 5], ['pelempar', 12, 1.6, 9]],
    [['lendir', 30, 0.8, 0], ['raja', 1, 1, 6], ['raksasa', 10, 4, 9], ['kelelawar', 26, 1.1, 12]],
  ];
  // Tiap gelombang mendapat WAVE_TIME detik sejak dimulai, lalu gelombang berikutnya masuk walaupun musuh sebelumnya masih ada.
  // Semua musuhnya sudah keluar SPARE detik sebelum itu. Gelombang terakhir tidak dibatasi.
  const WAVE_TIME = 20, SPARE = 2;
  const hpScale = n => Math.pow(1.11, n - 1);

  // Garis batas maju tiap kelas (koordinat y; makin kecil makin jauh dari gerbang).
  const isRange = type => HEROES[type].kind === 'range';
  const limit = type => isRange(type) ? SLOTS[0].y : Math.max(TOP + 20, GATE - HEROES[type].advance);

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
  const argsAt = (code, level) => Object.fromEntries(Object.entries(code.args).map(([k, v]) => [k, at(v, level)]));
  const cache = new Map();
  // Angka dasar kelas ditambah bonus sub class dan semua skill pasif yang sudah dipelajari.
  function def(h) {
    if (!HEROES[h.type]) return ENEMIES[h.type];
    const key = h.type + '|' + (h.sub || '') + JSON.stringify(h.skills || {});
    if (cache.has(key)) return cache.get(key);
    if (h.stat) return h.stat; // klon, kelelawar, dan tiruan membawa angkanya sendiri
    const d = { taken: 1, gateCost: 1, armor: 0, lifesteal: 0, healing: 0, codes: {}, ...HEROES[h.type] };
    const passive = Object.entries(h.skills || {}).map(([id, level]) => [tree(h).byId[id], level]).filter(([s]) => s && !s.active);
    for (const [s, level] of [[tree(h), 1], ...passive]) {
      if (s.code) { const p = d.codes[s.code.name] = argsAt(s.code, level); if (p.reduce) d.taken -= p.reduce; }
      for (const e of s.effects) {
        const v = at(e.values, level);
        if (e.flat) d[e.stat] += v;
        else if (e.stat === 'atk') d.dmg *= 1 + v;
        else if (e.stat === 'reduce') d.taken -= v;
        else if (['dodge', 'crit', 'critDmg', 'pull', 'armor', 'targets', 'killHeal', 'lifesteal', 'healing', 'gateCost'].includes(e.stat)) d[e.stat] = (d[e.stat] || 0) + v;
        else if (d[e.stat]) d[e.stat] *= 1 + v;
      }
    }
    if (d.codes.explosion) d.splash = d.codes.explosion.radius; // Pyromancer: luas ledakan 2x (radius 46 menjadi 65)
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
    const m = Math.round(def(h).hp * (1 + 0.01 * (h.eaten || 0))); // eaten: tumpukan Soul Eater
    if (m === h.maxHp) return;
    if (!h.ko) h.hp = grow ? h.hp + m - h.maxHp : h.hp / h.maxHp * m;
    h.maxHp = m;
  }
  const skillCount = h => Object.values(h.skills || {}).reduce((a, b) => a + b, 0);

  const sellValue = h => Math.round(h.spent * 0.6);

  function create(seed) {
    const S = { v: 10, seed: seed | 0, t: 0, id: 1, phase: 'prep', wave: 0, next: 0, base: GATE_HP, gold: COST * 2, kills: 0, heroes: [], enemies: [], minions: [], shots: [], fx: [], queue: [] };
    return S;
  }

  function addHero(S, type, x, y, paid) {
    const hp = HEROES[type].hp;
    const h = { id: S.id++, type, sub: '', skills: {}, timers: {}, spent: paid, x, y, px: x, py: y, hp, maxHp: hp, cool: 0, ko: 0, retreat: false, target: 0, act: 'Guarding', face: 1, swing: 0, hurt: 0, walk: 0 };
    S.heroes.push(h);
    return h;
  }

  const postTop = type => Math.max(TOP + 110, limit(type));
  const taken = (S, x, y, ignoreId) => S.heroes.some(h => h.id !== ignoreId && Math.hypot(h.px - x, h.py - y) < 32);
  const freeSlots = S => SLOTS.filter(s => !taken(S, s.x, s.y));
  // Titik deploy yang sah untuk ketukan di (x, y), atau null. Jarak jauh menempel ke panggung terdekat.
  function postAt(S, type, x, y, ignoreId) {
    if (isRange(type)) {
      const s = SLOTS.find(s => Math.abs(s.x - x) <= 83 && Math.abs(s.y - y) <= 90);
      return s && !taken(S, s.x, s.y, ignoreId) ? { x: s.x, y: s.y } : null;
    }
    const ok = x >= LEFT + 18 && x <= RIGHT - 18 && y >= postTop(type) && y <= MELEE_END && !taken(S, x, y, ignoreId);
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
    S.minions = S.minions.filter(m => m.own !== id);
  }
  function movePost(S, id, x, y) {
    const h = S.heroes.find(h => h.id === id), at = h && postAt(S, h.type, x, y, id);
    if (!at) return false;
    h.px = at.x; h.py = at.y; h.march = true;
    if (isRange(h.type) && S.phase === 'wave' && !h.ko) { h.x = at.x; h.y = at.y; } // di tengah gelombang langsung berpindah panggung
    return true;
  }

  // Fase 'prep' = lapangan kosong (sebelum gelombang 1, atau semua musuh kalah sebelum waktunya habis). Pemain boleh memanggil gelombang lebih awal.
  function startWave(S) {
    if (S.phase !== 'prep') return false;
    for (const h of S.heroes) if (isRange(h.type)) { h.x = h.px; h.y = h.py; }
    S.phase = 'wave'; S.waveT = 0; S.queue = [];
    enter(S);
    return true;
  }
  // Memasukkan gelombang berikutnya. waveT dan antrean musuh gelombang sebelumnya tetap berjalan.
  function enter(S) {
    const last = ++S.wave === WAVES.length, list = [];
    for (const [type, n, gap, at] of WAVES[S.wave - 1])
      for (let i = 0; i < n; i++) list.push({ type, at: at + i * gap, wave: S.wave });
    const end = Math.max(...list.map(q => q.at)), fit = last ? 1 : Math.min(1, (WAVE_TIME - SPARE) / end);
    for (const q of list) q.at = S.waveT + q.at * fit;
    S.queue = S.queue.concat(list).sort((a, b) => a.at - b.at);
    S.next = last ? 0 : WAVE_TIME;
  }
  const reward = S => { S.gold += 25 + S.wave * 5; }; // sekali per gelombang: saat lapangan bersih, atau saat gelombang berikutnya masuk
  function countdown(S, dt) {
    if (!(S.next > 0) || (S.next -= dt) > 0) return;
    if (S.phase === 'prep') return void startWave(S);
    reward(S); enter(S);
  }

  function spawn(S, type, x, y, wave = S.wave) {
    const d = ENEMIES[type], hp = Math.round(d.hp * (type === 'raja' ? 1 : hpScale(wave)));
    S.enemies.push({ id: S.id++, type, x: x ?? LEFT + 50 + rand(S) * (RIGHT - LEFT - 100), y: y ?? TOP - 20, hp, maxHp: hp, cool: 0.4, held: 0, hurt: 0, walk: rand(S) * 6, summon: 6 });
  }

  // Menyamakan simpanan lama dengan angka kelas yang sekarang.
  function refresh(S) {
    if (S.v < 8 && S.wave === 0) return Object.assign(S, create(S.seed)); // belum mulai: pakai awal permainan yang baru
    if (S.v < 4) { // sebelum skill tree: kembalikan semua emas, cukup untuk dua karakter
      S.gold = Math.max(COST * 2, S.gold + S.heroes.reduce((n, h) => n + h.spent, 0));
      S.heroes = []; S.enemies = []; S.shots = []; S.fx = []; S.v = 5;
    }
    if (S.v < 5) { // sebelum ada sub class: karakter yang melebihi jatah kelasnya dijual dengan harga penuh
      for (const h of [...S.heroes].reverse()) if (S.heroes.filter(o => o.type === h.type).length > subsOf(h.type).length) { S.gold += h.spent; S.heroes = S.heroes.filter(o => o !== h); }
      S.v = 5;
    }
    if (S.v < 8) for (const h of S.heroes) if (!h.free) h.spent += COST - { ksatria: 60, pemburu: 90, pemanah: 50, penyihir: 100 }[h.type]; // dulu biaya tiap kelas berbeda
    if (S.v < 9) { S.base = Math.max(1, Math.round(S.base / 20 * GATE_HP)); for (const h of S.heroes) if (h.ko) { h.ko = 0; h.hp = h.maxHp; } } // dulu gate punya 20 nyawa
    if (S.v < 10) S.next = S.wave > 0 && S.wave < WAVES.length ? WAVE_TIME : 0; // dulu tidak ada hitungan mundur
    S.v = 10; S.minions = S.minions || [];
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
    const old = u.fx.find(f => f.k === e.k && f.id === e.id && f.v > 0 === e.v > 0);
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
    if (u.ko || u.hp <= 0 || u.hide > 0) return;
    const top = u.y - (hero ? 34 : d.r * 1.2 + 8);
    const by = S.heroes.find(h => h.id === a.by && !h.ko);
    if (rand(S) < (d.dodge || 0) + plus(u, 'dodge')) {
      fx(S, { k: 'dodge', x: u.x, y: top });
      if (hero) trigger(S, u, 'dodge', S.enemies.find(e => e.id === a.by));
      return;
    }
    if (u.guard && u.guard.left > 0) { u.guard.left--; fx(S, { k: 'block', x: u.x, y: top }); return; }
    const late = by && !hero && def(by).codes.finalHarvest;
    const crit = rand(S) < a.crit + (late && u.hp < u.maxHp * late.below ? late.crit : 0);
    let n = a.dmg * (crit ? a.critDmg : 1);
    if (!a.magic) n = Math.max(Math.min(2, n), n - (d.armor || 0) - plus(u, 'armor'));
    n = Math.max(1, Math.round(n * (d.taken || 1) * mult(u, 'taken') * finisher(by, u)));
    if (by && !hero && def(by).codes.absorption) { const p = def(by).codes.absorption; stack(by, 'absorb', 'atk', p.atk, p.max, p.secs); stack(by, 'absorb', 'taken', -p.reduce, p.max, p.secs); }
    if (u.shield) { // menyerap dmg sampai habis
      const eat = Math.min(u.shield.n, n); u.shield.n -= eat; n -= eat;
      if (u.shield.n <= 0) u.shield = null;
      if (!n) { fx(S, { k: 'block', x: u.x, y: top }); return; }
    }
    if (by && !hero) drink(S, by, Math.min(n, u.hp) * def(by).lifesteal);
    u.hp -= n; u.hurt = 0.14;
    if (!hero || crit) fx(S, { k: 'num', x: u.x, y: top, n, crit, foe: hero });
    if (a.inflict) addEffect(u, a.inflict);
    if (by && a.arrow && u.hp > 0) arrowHit(u, def(by).codes);
    if (by && a.basic && u.hp > 0) spellHit(S, by, u, def(by).codes);
    if (u.hp <= 0) fall(S, u, d, hero, by);
    if (hero) {
      const foe = S.enemies.find(e => e.id === a.by && e.hp > 0), thorns = d.codes && d.codes.thorns;
      lose(u, n / u.maxHp);
      if (foe && thorns) scorch(S, foe, u.maxHp * thorns.hp, u.id);
      if (foe && u.spikes && foe.hp > 0) scorch(S, foe, u.spikes.dmg, u.spikes.by, 'poison');
      if (u.hp > 0) trigger(S, u, 'kena', foe);
    }
    if (!by || a.skill) return; // dmg dari skill tidak memicu skill lain
    if (crit && def(by).onCrit) addEffect(by, def(by).onCrit);
    if (crit) trigger(S, by, 'crit', u);
  }
  // Dmg tambahan tergantung keadaan musuh: Touch of Death (HP sedikit) dan Cold Air (melambat atau beku).
  const finisher = (by, u) => {
    const c = by && def(by).codes;
    if (!c) return 1;
    return 1 + (c.deathTouch && u.hp < u.maxHp * c.deathTouch.below ? c.deathTouch.dmg : 0)
      + (c.coldAir && (u.fx || []).some(f => f.k === 'freeze' || (f.k === 'speed' && f.v < 0)) ? c.coldAir.dmg : 0);
  };
  const drink = (S, h, n) => { if (n > 0 && !h.ko) h.hp = Math.min(h.maxHp, h.hp + n); };
  // HP yang hilang dihitung untuk skill dengan pemicu "every N% HP lost".
  function lose(h, part) {
    for (const [s] of known(h)) if (s.trigger.on === 'hilang') { h.counts = h.counts || {}; h.counts[s.id] = (h.counts[s.id] || 0) + part; }
    const p = def(h).codes.wrath;
    if (p) for (h.bled = (h.bled || 0) + part; h.bled >= p.every; h.bled -= p.every) stack(h, 'wrath', 'atk', p.atk, p.max, p.secs);
  }
  // Dmg terus-menerus dan balasan: tidak bisa di-dodge atau crit dan menembus zirah.
  function scorch(S, u, n, byId, look, leech = 0) {
    if (u.hp <= 0) return;
    const by = S.heroes.find(h => h.id === byId && !h.ko);
    n = Math.max(1, Math.round(n * mult(u, 'taken') * finisher(by, u)));
    if (by) drink(S, by, Math.min(n, u.hp) * (def(by).lifesteal + leech));
    u.hp -= n;
    fx(S, { k: 'num', x: u.x, y: u.y - def(u).r - 8, n, look: look || 'fire' });
    if (u.hp <= 0) fall(S, u, def(u), false, by);
  }
  function fall(S, u, d, hero, by) {
    if (by && !hero) {
      const b = def(by), trail = b.codes.emberTrail;
      if (b.killHeal) heal(S, by, b.killHeal);
      if (b.codes.killMend) { const ally = wounded(S, by)[0]; if (ally) mend(S, by, ally, b.dmg * mult(by, 'atk') * b.codes.killMend.heal); }
      if (b.codes.soulHarvest) { const p = b.codes.soulHarvest; heal(S, by, p.heal); stack(by, 'soul', 'atk', p.atk, p.max, 1e9); }
      if (trail) (S.fires = S.fires || []).push({ x: u.x, y: u.y, r: trail.radius, t: trail.secs, dps: b.dmg * trail.dps, by: by.id, next: 0.5 });
    }
    if (hero && !u.own) {
      const rise = known(u).find(([s]) => s.trigger.on === 'mati' && !(u.timers[s.id] > 0));
      if (rise && cast(S, u, rise[0], rise[1])) { u.timers[rise[0].id] = rise[0].trigger.gap; return; }
    }
    if (!hero || u.kind === 'ghoul' || u.kind === 'ghoulPlus') for (const h of S.heroes) { // Soul Eater
      const p = !h.ko && def(h).codes.soulEater;
      if (p && (h.eaten || 0) < p.max) { h.eaten = (h.eaten || 0) + 1; syncHp(h, true); }
    }
    if (u.kind === 'tanamanPlus') { // tanaman Devouring Garden yang dikalahkan musuh
      const h = S.heroes.find(h => h.id === u.own), ally = h && wounded(S, h)[0];
      if (ally) mend(S, h, ally, h.maxHp * u.stat.heal);
    }
    const boss = u.kind === 'imp' && S.heroes.find(h => h.id === u.own && exposed(h));
    if (boss) heal(S, boss, u.stat.heal);
    fx(S, { k: 'pop', x: u.x, y: u.y, r: hero ? 14 : d.r });
    if (hero) { u.hp = 0; u.ko = 1; u.paid = 0; u.retreat = false; u.target = 0; u.fx = (u.fx || []).filter(f => f.k === 'gateCost'); calm(u); if (u.eaten) { u.eaten = 0; syncHp(u); u.hp = 0; } u.act = 'Knocked out'; }
    else { S.gold += d.gold; S.kills++; if (by) trigger(S, by, 'bunuh', u); }
  }

  function heal(S, u, part) {
    u.hp = Math.min(u.maxHp, u.hp + u.maxHp * part);
    fx(S, { k: 'heal', x: u.x, y: u.y - 40, n: Math.max(1, Math.round(u.maxHp * part)) });
  }

  // Tumpukan yang bertambah setiap kali dipicu, sampai max.
  function stack(u, id, k, per, max, secs) {
    const old = (u.fx || []).find(f => f.id === id && f.k === k);
    const v = (old ? old.v : 0) + per, most = max * per;
    addEffect(u, { k, v: Math.abs(v) > Math.abs(most) ? most : v, t: secs, id });
  }
  // Menghentikan semua skill yang sedang berjalan pada karakter ini.
  function calm(h) { h.wild = h.guard = h.orbit = h.drain = h.flick = h.shield = h.rampage = h.spikes = null; h.hide = h.into = h.rise = h.bled = 0; }

  // ---- Panggilan: klon, tiruan, kelelawar, dan arwah ----
  // part = bagian HP dan atk pemiliknya. Aspd, crit, dodge, dan kecepatan sama dengan pemiliknya.
  // Semua kecuali arwah dan tornado (ghost) bisa menarik dan diserang musuh. secs = FOREVER berarti sampai mati, juga antar gelombang.
  const FOREVER = 1e9;
  const mine = (S, h, kind) => S.minions.filter(m => m.own === h.id && m.kind === kind && !m.ko).length;
  function summon(S, h, kind, part, secs, x, y, more = {}) {
    const d = def(h), hp = Math.max(1, Math.round(h.maxHp * part));
    const stat = { name: kind, hp, dmg: d.dmg * part, aspd: d.aspd, dodge: d.dodge, crit: d.crit, critDmg: d.critDmg, taken: d.taken, armor: 0, lifesteal: 0, speed: d.speed, reach: d.reach || 30, pull: 1, codes: {}, ...more };
    x = clamp(x, LEFT + 14, RIGHT - 14); y = clamp(y, TOP + 20, GATE - 10);
    S.minions.push({ id: S.id++, type: isRange(h.type) ? 'pemburu' : h.type, kind, sub: h.sub, own: h.id, stat, skills: {}, timers: {}, x, y, px: x, py: y, hp, maxHp: hp, t: secs, cool: 0.3, ko: 0, retreat: false, target: 0, act: '', face: h.face, swing: 0, hurt: 0, walk: 0, next: 0.5 });
    fx(S, { k: 'puff', x, y: y - 14 });
  }
  const units = S => (S.minions.length ? S.heroes.concat(S.minions) : S.heroes);
  const exposed = u => !u.ko && !(u.hide > 0) && !(u.stat && u.stat.ghost); // bisa dijadikan sasaran musuh
  function minionStep(S, m, live, dt) {
    m.t -= dt;
    if (m.t <= 0) { m.ko = 1; fx(S, { k: 'puff', x: m.x, y: m.y - 14 }); return; }
    tickEffects(m, dt); m.cool -= dt * mult(m, 'aspd'); m.swing = Math.max(0, m.swing - dt); m.hurt = Math.max(0, m.hurt - dt);
    const air = m.kind === 'kelelawar' || m.stat.ghost || m.stat.fixed, d = m.stat;
    const foes = (air ? live : inReach(m, d, live)).filter(e => e.hp > 0 && e.y > TOP);
    const e = foes.find(e => e.id === m.target) || best(foes, e => -dist(e, m));
    if (d.ghost) {
      if (e) { m.target = e.id; if (dist(e, m) > 8) moveTo(m, e.x, e.y, d.speed, dt); }
      m.next -= dt;
      if (m.next <= 0) { m.next += 0.5; for (const o of foes) if (dist(o, m) <= d.radius) scorch(S, o, d.dps / 2, m.own, m.kind === 'arwah' ? 'soul' : 'blade'); }
      return;
    }
    if (!e) { // menunggu di dekat pemiliknya
      const h = S.heroes.find(h => h.id === m.own);
      if (S.phase === 'prep') m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.5 * dt);
      if (h && !d.fixed && m.kind !== 'tiruan' && dist(m, h) > 60) moveTo(m, h.x, h.y, d.speed, dt);
      return;
    }
    const close = dist(m, e) <= contact(d, e);
    if ((d.fixed || m.kind === 'tiruan') && !close) { m.target = 0; return; } // tiruan dan tanaman diam di tempat
    m.target = e.id; faceTo(m, e);
    if (!close) moveTo(m, e.x, e.y, d.speed, dt);
    else if (m.cool <= 0) { m.cool = 1 / d.aspd; m.swing = 0.25; hit(S, e, attack(m, d.dmg)); }
  }

  // ---- Aturan khusus skill (Code di skills-data.js) ----
  // Efek pasif pada setiap panah yang kena, termasuk panah tambahan dan pantulan.
  function arrowHit(e, codes) {
    const wound = codes.openWound, slow = codes.slowingArrow;
    if (wound) stack(e, 'wound', 'taken', wound.per, wound.max, 9999); // sampai musuh kalah
    if (slow) addEffect(e, { k: 'speed', v: -slow.slow, t: slow.secs });
  }
  const arrow = (h, e, a, more) => ({ k: 'panah', x: h.x, y: h.y - 24, to: e.id, tx: e.x, ty: e.y, a: { ...a, arrow: true }, v: 480, ...more });
  // dmg skill = bagian dari atk, tanpa debuff bawaan kelas.
  const skillHit = (h, part) => ({ ...attack(h, def(h).dmg * part), inflict: null, skill: true });
  // Satu serangan Archer: satu panah untuk tiap target.
  function shoot(S, h, d, targets) {
    const c = d.codes, a = attack(h, d.dmg);
    if (c.recklessAim) a.crit = Math.max(0, a.crit + (rand(S) < c.recklessAim.chance ? c.recklessAim.up : -c.recklessAim.down));
    if (h.wild && h.wild.left > 0) { a.dmg *= 1 + (rand(S) < h.wild.chance ? h.wild.up : -h.wild.down); h.wild.left--; }
    const bounce = c.ricochet && { left: c.ricochet.count, a: { ...skillHit(h, c.ricochet.dmg), arrow: true } };
    for (const e of targets) S.shots.push(arrow(h, e, a, bounce && { bounce, seen: [e.id] }));
    if (c.concentration) stack(h, 'focus', 'atk', c.concentration.per, c.concentration.max, c.concentration.secs);
  }
  // Efek pasif jarak dekat pada setiap serangan biasa.
  // Teman yang terluka, dari HP terendah (dalam persen).
  const allies = (S, h) => S.heroes.filter(o => o !== h && exposed(o));
  const wounded = (S, h) => allies(S, h).filter(o => o.hp < o.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  // h menyembuhkan u sebanyak n HP.
  const mend = (S, h, u, n) => { if (u.hp < u.maxHp) heal(S, u, n * (1 + def(h).healing) / u.maxHp); };
  // Efek pasif Mage pada setiap musuh yang kena serangan biasa.
  function spellHit(S, h, e, c) {
    if (c.emberTip && rand(S) < c.emberTip.chance) ignite(h, e, c.emberTip);
    if (c.chill) addEffect(e, { k: 'speed', v: -c.chill.slow, t: c.chill.secs });
    if (c.frostbite && rand(S) < c.frostbite.chance) addEffect(e, { k: 'speed', v: -c.frostbite.slow, t: c.frostbite.secs });
    if (c.listless) addEffect(e, { k: 'aspd', v: -c.listless.aspd, t: c.listless.secs });
    if (c.sin) addEffect(e, { k: 'atk', v: -c.sin.atk, t: c.sin.secs });
    if (c.coldBrew && rand(S) < c.coldBrew.chance) addEffect(e, { k: 'freeze', v: -1, t: c.coldBrew.secs });
  }
  const ignite = (h, e, p) => { e.burn = { t: p.secs, dps: def(h).dmg * mult(h, 'atk') * p.dps, by: h.id, next: 0.5 }; };
  // Peluru Mage yang mengejar sasaran. more: splash, burn, leave (area yang tertinggal), shatter (pecahan).
  const bolt = (h, e, a, more) => ({ k: 'sihir', x: h.x, y: h.y - 30, to: e.id, tx: e.x, ty: e.y, a, v: 340, ...more });
  const blast = d => ({ splash: d.splash, ...(d.codes.explosion && { col: '#ff8a3c' }) });
  const missile = (h, e, a, i = 0) => bolt(h, e, a, { k: 'misil', v: 300 + i * 25 });
  const seenBy = (S, h) => inRange(h, def(h), S.enemies.filter(e => e.hp > 0));
  // n musuh acak yang berbeda; kalau musuhnya kurang, diulang.
  function randomFoes(S, h, n) {
    const pool = seenBy(S, h), out = [];
    let left = [];
    while (pool.length && out.length < n) { if (!left.length) left = [...pool]; out.push(left.splice(Math.floor(rand(S) * left.length), 1)[0]); }
    return out;
  }
  const line = (h, foe, a, more) => { const y = h.y - 24, l = Math.hypot(foe.x - h.x, foe.y - y) || 1; return { x: h.x, y, dx: (foe.x - h.x) / l, dy: (foe.y - y) / l, a, seen: [], ...more }; };
  const zone = (S, o) => { (S.fires = S.fires || []).push({ next: 0.1, ...o }); return true; };
  function flameLances(S, h, p, foe) { // tiap tombak ke arah yang berbeda; kalau musuhnya kurang, sisanya menyebar di sekitar sasaran
    const angle = e => Math.atan2(e.y - h.y + 24, e.x - h.x), dirs = [angle(foe)];
    const open = a => dirs.length < p.count && dirs.every(b => Math.abs(a - b) > 0.1);
    for (const e of seenBy(S, h).sort((a, b) => b.y - a.y)) if (open(angle(e))) dirs.push(angle(e));
    for (let i = 1; dirs.length < p.count; i++) for (const a of [dirs[0] + i * 0.16, dirs[0] - i * 0.16]) if (open(a)) dirs.push(a);
    for (const a of dirs) S.shots.push(line(h, { x: h.x + Math.cos(a) * 99, y: h.y - 24 + Math.sin(a) * 99 }, skillHit(h, p.dmg), { k: 'api', w: 14, v: 420, max: p.pierce }));
  }
  function cast1(S, h, d, targets) { // satu serangan Mage
    const c = d.codes;
    if (c.deathFocus) {
      const e = targets[0];
      if (h.aim !== e.id) h.fx = (h.fx || []).filter(f => f.id !== 'aim');
      else stack(h, 'aim', 'atk', c.deathFocus.atk, c.deathFocus.max, 30);
      h.aim = e.id;
    }
    const boost = 1 + (c.greatFireball ? c.greatFireball.extra : 0); // Great Fireball: dmg tambahan pada bola serangan biasa dan Double Charge
    for (const e of targets) S.shots.push(bolt(h, e, { ...attack(h, d.dmg * boost), basic: true }, {
      ...blast(d),
      ...(c.brittle && { shatter: { count: c.brittle.count, a: skillHit(h, c.brittle.dmg) } }),
    }));
    if (c.doubleCharge && rand(S) < c.doubleCharge.chance) S.shots.push(bolt(h, targets[0], skillHit(h, c.doubleCharge.dmg * boost), { ...blast(d), v: 260 }));
    if (c.flameLance && rand(S) < c.flameLance.chance) flameLances(S, h, c.flameLance, targets[0]);
    if (c.extraMissiles) { const near = seenBy(S, h).sort((a, b) => dist(a, targets[0]) - dist(b, targets[0])); for (let i = 0; i < c.extraMissiles.count; i++) S.shots.push(missile(h, near[i % near.length], skillHit(h, c.extraMissiles.dmg), i)); }
    if (c.wildSeed) {
      h.swings = (h.swings || 0) + 1;
      if (h.swings >= c.wildSeed.every && mine(S, h, 'tanaman') < c.wildSeed.max) { h.swings = 0; plant(S, h, 'tanaman', targets[0], c.wildSeed, 0); }
    }
  }
  // Tanaman tumbuh di dekat musuh, diam di tempat, dan menggigit apa pun yang dekat.
  const plant = (S, h, kind, e, p, i) => summon(S, h, kind, p.part, p.secs, e.x + (i - 0.5) * 34, e.y + 30, { fixed: true, reach: 60, aspd: 1, heal: p.heal || 0 });
  function onSwing(S, h, e, c) {
    if (c.encourage || c.awakening) {
      h.swings = (h.swings || 0) + 1;
      if (c.encourage && h.swings >= c.encourage.every) { const ally = wounded(S, h)[0]; if (ally) { h.swings = 0; mend(S, h, ally, h.maxHp * c.encourage.heal); } }
      if (c.awakening && h.swings >= c.awakening.every && mine(S, h, 'ghoul') < c.awakening.max) { h.swings = 0; summon(S, h, 'ghoul', c.awakening.part, FOREVER, h.x + (rand(S) - 0.5) * 60, h.y + 14); }
    }
    if (c.poison && e.hp > 0 && rand(S) < c.poison.chance) e.poison = { t: c.poison.secs, dps: def(h).dmg * mult(h, 'atk') * c.poison.dps, by: h.id, next: 0.5 };
    if (c.sharedBlood) {
      const ally = wounded(S, h)[0];
      if (ally) drink(S, ally, def(h).dmg * mult(h, 'atk') * c.sharedBlood.heal);
    }
    if (c.bloodlust) {
      const p = c.bloodlust, n = h.hp * p.cost;
      h.hp -= n; lose(h, n / h.maxHp);
      stack(h, 'rage', 'atk', p.atk, p.max, p.secs); stack(h, 'rage', 'aspd', p.aspd, p.max, p.secs);
    }
    if (c.illusion) {
      h.swings = (h.swings || 0) + 1;
      const seen = S.enemies.filter(o => o.hp > 0 && o.y > TOP && !ENEMIES[o.type].fly);
      if (h.swings >= c.illusion.every && seen.length) { h.swings = 0; const o = seen[Math.floor(rand(S) * seen.length)]; summon(S, h, 'klon', c.illusion.part, c.illusion.secs, o.x + 24, o.y + 8); }
    }
  }
  // Skill yang sedang berjalan. true berarti karakter tidak bertindak sendiri saat ini.
  function busy(S, h, dt) {
    if (h.guard && ((h.guard.t -= dt) <= 0 || h.guard.left <= 0)) h.guard = null;
    if (h.orbit) {
      const o = h.orbit; o.t -= dt; o.next -= dt;
      if (o.next <= 0) { o.next += 0.5; for (const e of around(S, h, o.r)) scorch(S, e, o.dps / 2, h.id, 'blade'); }
      if (o.t <= 0) h.orbit = null;
    }
    if (h.drain) {
      const q = h.drain; q.t -= dt; q.next -= dt;
      if (q.next <= 0) { q.next += 0.5; for (const e of S.enemies) if (q.ids.includes(e.id)) scorch(S, e, q.dps / 2, h.id, q.look || 'soul', q.heal); }
      if (q.t <= 0) h.drain = null;
    }
    if (h.shield && (h.shield.t -= dt) <= 0) h.shield = null;
    if (h.spikes && (h.spikes.t -= dt) <= 0) h.spikes = null;
    if (h.rampage && (h.rampage.t -= dt) <= 0) h.rampage = null;
    if (!(h.hide > 0)) return false;
    h.hide -= dt;
    if (h.rise) {
      h.act = 'Rising again';
      if (h.hide <= 0) { h.hp = h.maxHp * h.rise; h.rise = 0; fx(S, { k: 'puff', x: h.x, y: h.y - 14 }); }
    }
    if (h.into) {
      const ally = S.heroes.find(o => o.id === h.into && !o.ko);
      if (!ally) h.hide = 0; else { h.x = clamp(ally.x + 20, LEFT + 12, RIGHT - 12); h.y = ally.y; h.act = 'Possessing ' + HEROES[ally.type].name; }
      if (h.hide <= 0) h.into = 0;
    }
    if (h.flick) {
      const f = h.flick; h.act = 'Flickering'; f.next -= dt;
      if (f.next <= 0 && f.left > 0) { f.left--; f.next += FLICK; strike(S, h, h, f.r, f.dmg, '#b48cff'); }
      if (h.hide <= 0) h.flick = null;
    }
    return true;
  }
  const FLICK = 0.3; // jeda antar tebasan Flicker
  const around = (S, at, r) => S.enemies.filter(e => e.hp > 0 && e.y > TOP && Math.hypot(e.x - at.x, e.y - at.y) <= r);
  // p.dmg = bagian atk, p.hp = bagian HP maksimal karakter itu sendiri.
  const power = (h, p) => { const a = skillHit(h, p.dmg); a.dmg += h.maxHp * (p.hp || 0); return a; };
  // Dmg area di sekitar titik at. false kalau tidak ada musuh yang kena.
  function strike(S, h, at, r, p, col) {
    const list = around(S, at, r);
    if (!list.length) return false;
    fx(S, { k: 'boom', x: at.x, y: at.y - 6, r, col });
    for (const e of list) hit(S, e, power(h, p));
    return true;
  }
  // Berpindah ke samping musuh. Musuh terbang tidak bisa didatangi.
  const ground = S => S.enemies.filter(e => e.hp > 0 && e.y > 10 && !ENEMIES[e.type].fly);
  function blink(S, h, e) {
    fx(S, { k: 'puff', x: h.x, y: h.y - 14 });
    h.x = clamp(e.x + (h.x < e.x ? -1 : 1) * 26, LEFT + 12, RIGHT - 12); h.y = clamp(e.y + 4, limit(h.type), GATE);
    h.target = e.id; faceTo(h, e);
    fx(S, { k: 'puff', x: h.x, y: h.y - 14 });
  }
  const crowd = (S, h, r) => best(ground(S).filter(e => engaged(h, e)), e => around(S, e, r).length * 1000 + e.y);
  // Panah pantul: lompat ke musuh terdekat yang belum kena.
  const BOUNCE = 170;
  function bounceOn(S, s) {
    const b = s.bounce, from = { x: s.tx, y: s.ty };
    if (!b || b.left <= 0) return;
    const next = best(S.enemies.filter(e => e.hp > 0 && !s.seen.includes(e.id) && dist(e, from) <= BOUNCE), e => -dist(e, from));
    if (!next) return;
    S.shots.push({ k: 'panah', x: from.x, y: from.y, fromX: from.x, fromY: from.y, to: next.id, tx: next.x, ty: next.y, a: b.a, v: 480, bounce: { ...b, left: b.left - 1 }, seen: [...s.seen, next.id] });
  }
  // Jarak titik ke garis dari a ke b yang diperpanjang sejauh extra.
  function offLine(p, a, b, extra) {
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, along = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l;
    return along < 0 || along > l + extra ? Infinity : Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / l;
  }
  // Setiap fungsi mengembalikan true kalau skill jadi dipakai.
  const SPECIAL = {
    bloodPact(S, h, p) {
      // Teman dengan HP terbanyak yang tidak akan pingsan karena pengorbanan ini.
      const ally = best(allies(S, h).filter(o => o.hp > o.maxHp * p.cost), o => o.hp);
      if (!ally) return false;
      ally.hp -= ally.maxHp * p.cost; ally.hurt = 0.2; lose(ally, p.cost);
      for (const u of [h, ally]) addEffect(u, { k: 'atk', v: p.atk, t: p.secs });
      return true;
    },
    wildBarrage(S, h, p) { h.wild = { left: p.attacks, chance: p.chance, up: p.up, down: p.down }; return true; },
    fireArrow(S, h, p, foe) {
      const y = h.y - 24, l = Math.hypot(foe.x - h.x, foe.y - y) || 1;
      S.shots.push({ k: 'api', w: 14, x: h.x, y, dx: (foe.x - h.x) / l, dy: (foe.y - y) / l, a: { ...skillHit(h, p.dmg), arrow: true }, v: 420, seen: [], burn: { t: p.secs, dps: def(h).dmg * p.dps, by: h.id } });
      return true;
    },
    // Panah tambahan dibagi rata ke musuh terdepan dalam jangkauan.
    extraArrows(S, h, p, foe) {
      const near = inRange(h, def(h), S.enemies.filter(e => e.hp > 0)).sort((a, b) => b.y - a.y).slice(0, p.count);
      if (!near.length) return false;
      if (p.cost) h.hp = Math.max(1, h.hp - h.maxHp * p.cost);
      const a = { ...skillHit(h, p.dmg), ...(p.magic && { magic: true }) };
      for (let i = 0; i < p.count; i++) S.shots.push(arrow(h, near[i % near.length], a, { small: true, magic: !!p.magic, v: 380 + i * 30 }));
      return true;
    },
    pinningArrow(S, h, p, foe) {
      S.shots.push(arrow(h, foe, { ...skillHit(h, p.dmg), inflict: { k: 'root', v: -1, t: p.secs } }, { big: true }));
      return true;
    },
    piercingRicochet(S, h, p, foe) {
      const a = { ...skillHit(h, p.dmg), arrow: true };
      S.shots.push(arrow(h, foe, a, { big: true, seen: [foe.id], bounce: { left: p.count, a, pierce: true } }));
      return true;
    },
    arrowRain(S, h, p) {
      const c = inRange(h, def(h), S.enemies.filter(e => e.hp > 0)), mid = c[Math.floor(rand(S) * c.length)];
      if (!mid) return false;
      const x = mid.x + (rand(S) - 0.5) * p.radius, y = mid.y + (rand(S) - 0.5) * p.radius;
      fx(S, { k: 'rain', x, y, r: p.radius });
      for (const e of S.enemies) if (e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= p.radius) hit(S, e, { ...skillHit(h, p.dmg), arrow: true, inflict: { k: 'speed', v: -p.slow, t: p.secs } });
      return true;
    },
    // ---- Fighter ----
    judgment(S, h, p) {
      const list = around(S, h, p.radius).filter(e => !ENEMIES[e.type].fly || e.held === h.id).sort((a, b) => dist(a, h) - dist(b, h)).slice(0, p.count);
      for (const e of list) { fx(S, { k: 'smite', x: e.x, y: e.y }); hit(S, e, power(h, p)); }
      return list.length > 0;
    },
    orbitSwords(S, h, p) {
      if (!around(S, h, p.radius).length) return false;
      h.orbit = { t: p.secs, n: p.count, r: p.radius, dps: p.count * power(h, p).dmg, next: 0.3 };
      return true;
    },
    holyShield(S, h, p) { h.guard = { left: p.count, t: p.secs }; return true; },
    swordWave(S, h, p, foe) {
      const l = dist(foe, h) || 1;
      S.shots.push({ k: 'gelombang', w: 24, x: h.x, y: h.y - 8, dx: (foe.x - h.x) / l, dy: (foe.y - h.y) / l, a: power(h, p), v: 360, seen: [] });
      return true;
    },
    bloodPool(S, h, p) {
      (S.fires = S.fires || []).push({ k: 'darah', x: h.x, y: h.y, r: p.radius, t: p.secs, dps: power(h, p).dmg, by: h.id, next: 0.1, inflict: [{ k: 'atk', v: -p.atk, t: 0.7 }, { k: 'speed', v: -p.slow, t: 0.7 }] });
      return true;
    },
    bloodEnergy(S, h, p, foe) {
      const list = [foe, ...around(S, h, 200).filter(e => e !== foe).sort((a, b) => dist(a, h) - dist(b, h))].filter(e => e.hp > 0);
      if (!list.length) return false;
      for (let i = 0; i < p.count; i++) { const e = list[i % list.length]; S.shots.push({ k: 'darah', x: h.x, y: h.y - 22, to: e.id, tx: e.x, ty: e.y, a: power(h, p), v: 300 + i * 40, splash: p.radius, col: '#d0213f' }); }
      return true;
    },
    summonBat(S, h, p) {
      if (mine(S, h, 'kelelawar') >= p.max) return false;
      summon(S, h, 'kelelawar', p.part, p.secs, h.x + (rand(S) - 0.5) * 50, h.y - 20);
      return true;
    },
    nova: (S, h, p) => strike(S, h, h, p.radius, p, '#d0213f'),
    mirrorImage(S, h, p) {
      for (let i = 0; i < p.count; i++) summon(S, h, 'klon', p.part, p.secs, h.x + (i ? 28 : -28), h.y + 6);
      return true;
    },
    flashAmbush(S, h, p) {
      const e = crowd(S, h, p.radius);
      if (!e) return false;
      blink(S, h, e); return strike(S, h, e, p.radius, p, '#c77dff');
    },
    magicRing(S, h, p) {
      if (!around(S, h, 140).length) return false;
      const cast = S.id++; // satu musuh hanya kena sekali per cincin
      for (let i = 0; i < p.count; i++) { const a = i / p.count * Math.PI * 2; S.shots.push({ k: 'jarum', w: 12, x: h.x, y: h.y - 8, dx: Math.cos(a), dy: Math.sin(a), a: { ...power(h, p), magic: true }, v: 300, seen: [], max: p.pierce, cast }); }
      return true;
    },
    soulDrain(S, h, p) {
      const ids = around(S, h, p.radius).sort((a, b) => dist(a, h) - dist(b, h)).slice(0, p.count).map(e => e.id);
      if (!ids.length) return false;
      h.drain = { ids, t: p.secs, dps: power(h, p).dmg, heal: p.heal, next: 0.5 };
      return true;
    },
    shadowStrike(S, h, p) {
      const e = crowd(S, h, p.radius);
      if (!e) return false;
      blink(S, h, e);
      const list = around(S, h, p.radius).sort((a, b) => dist(a, e) - dist(b, e));
      for (let i = 0; i < p.count; i++) S.shots.push(arrow(h, list[i % list.length], power(h, p), { k: 'bilah', v: 300 + i * 30 }));
      return true;
    },
    possess(S, h, p) {
      const ally = best(allies(S, h), o => def(o).dmg * def(o).aspd * (def(o).targets || 1));
      if (!ally) return false;
      heal(S, h, p.heal); h.retreat = false; h.hide = p.secs; h.into = ally.id;
      addEffect(ally, { k: 'atk', v: p.atk, t: p.secs });
      return true;
    },
    summonWraith(S, h, p, foe) {
      const at = foe || h;
      for (let i = 0; i < p.count; i++) summon(S, h, 'arwah', 0, p.secs, at.x + (i ? 16 : -16), at.y, { dps: power(h, p).dmg, radius: p.radius, speed: 90, ghost: true });
      return true;
    },
    smokeBomb(S, h, p) {
      if (!strike(S, h, h, p.radius, p, '#8f8a9c')) return false;
      for (const o of S.heroes) if (!o.ko && dist(o, h) <= p.radius) addEffect(o, { k: 'dodge', v: p.dodge, t: p.secs });
      return true;
    },
    decoy(S, h, p, foe) {
      const x = h.x, y = h.y, from = foe || { x, y: y - 1 }, l = dist(h, from) || 1;
      summon(S, h, 'tiruan', p.part, p.secs, x, y, { pull: def(h).pull + p.pull });
      const m = S.minions[S.minions.length - 1];
      for (const e of S.enemies) if (e.held === h.id) e.held = m.id;
      h.x = clamp(x + (x - from.x) / l * p.back, LEFT + 12, RIGHT - 12); h.y = clamp(y + Math.max(0.3, (y - from.y) / l) * p.back, limit(h.type), GATE - 20);
      return true;
    },
    flicker(S, h, p) {
      if (!around(S, h, p.radius).length) return false;
      h.flick = { left: p.count, next: 0, r: p.radius, dmg: { dmg: p.dmg } }; h.hide = p.count * FLICK;
      return true;
    },
    // ---- Mage ----
    chainExplosion: (S, h, p, foe) => strike(S, h, foe, p.radius, p, '#ff8a3c'),
    fireballRain(S, h, p) {
      const list = randomFoes(S, h, p.count);
      list.forEach((e, i) => S.shots.push(bolt(h, e, power(h, p), { ...blast(def(h)), v: 260 + i * 30 })));
      return list.length > 0;
    },
    fireBlast(S, h, p, foe) {
      const list = around(S, foe, p.radius);
      strike(S, h, foe, p.radius, p, '#ff8a3c');
      for (const e of list) if (e.hp > 0) addEffect(e, { k: 'stun', v: -1, t: p.secs });
      return true;
    },
    arcaneSalvo(S, h, p) { const list = randomFoes(S, h, p.count); list.forEach((e, i) => S.shots.push(missile(h, e, power(h, p), i))); return list.length > 0; },
    iceMissile(S, h, p, foe) { S.shots.push(bolt(h, foe, power(h, p), { k: 'misil', ice: true, shatter: { count: p.count, a: skillHit(h, p.shard) } })); return true; },
    fireMissile(S, h, p, foe) { S.shots.push(bolt(h, foe, power(h, p), { splash: p.radius, col: '#ff8a3c', burn: { t: p.secs, dps: power(h, { dmg: p.dps }).dmg, by: h.id } })); return true; },
    lightning(S, h, p, foe) {
      const pts = [[h.x, h.y - 30]], hitList = [];
      for (let e = foe; e && hitList.length < p.count; e = best(S.enemies.filter(o => o.hp > 0 && !hitList.includes(o) && dist(o, e) <= p.jump), o => -dist(o, e))) { hitList.push(e); pts.push([e.x, e.y - 10]); }
      fx(S, { k: 'bolt', x: h.x, y: h.y, pts, col: '#ffe66b' });
      for (const e of hitList) hit(S, e, power(h, p));
      if (foe.hp > 0 && rand(S) < p.stun) addEffect(foe, { k: 'stun', v: -1, t: p.secs });
      return true;
    },
    deathPulse(S, h, p, foe) { S.shots.push(line(h, foe, { ...power(h, p), inflict: { k: 'speed', v: -p.slow, t: p.secs } }, { k: 'denyut', w: 28, v: 260 })); return true; },
    destructionBeam(S, h, p, foe) {
      addEffect(foe, { k: 'root', v: -1, t: p.pin });
      h.drain = { ids: [foe.id], t: p.secs, dps: power(h, p).dmg, heal: 0, look: 'poison', next: 0.5 };
      return true;
    },
    skeleton(S, h, p) {
      if (mine(S, h, 'tengkorak') >= p.max) return false;
      summon(S, h, 'tengkorak', p.part, p.secs, h.x + (rand(S) - 0.5) * 50, h.y - 40);
      return true;
    },
    splitRay(S, h, p, foe) {
      const list = around(S, foe, p.radius).filter(e => e !== foe).sort((a, b) => dist(a, foe) - dist(b, foe)).slice(0, p.count);
      for (const e of list) {
        fx(S, { k: 'bolt', x: foe.x, y: foe.y, pts: [[foe.x, foe.y - 10], [e.x, e.y - 10]], col: '#8df07a' });
        hit(S, e, power(h, p)); if (e.hp > 0 && rand(S) < p.pin) addEffect(e, { k: 'root', v: -1, t: p.secs });
      }
      return list.length > 0;
    },
    shardStorm(S, h, p, foe) { S.shots.push(bolt(h, foe, power(h, p), { k: 'misil', ice: true, shatter: { count: p.count, a: power(h, p) } })); return true; },
    iceWind: (S, h, p, foe) => zone(S, { k: 'angin', x: foe.x, y: foe.y + 20, r: p.radius, t: p.secs, dps: power(h, p).dmg, by: h.id, air: true, look: 'blade' }),
    iceWall(S, h, p, foe) {
      const front = best(ground(S).filter(e => dist(e, h) <= def(h).range), e => e.y);
      if (!front) return false;
      return zone(S, { k: 'dinding', x: front.x, y: Math.min(front.y + 26, GATE - 40), r: p.radius, t: p.secs, dps: power(h, p).dmg, by: h.id, look: 'blade', freeze: p.freeze });
    },
    iceSpear(S, h, p, foe) { S.shots.push(line(h, foe, power(h, p), { k: 'tombak', w: 14, v: 460, max: p.pierce, first: { chance: p.chance, t: p.secs } })); return true; },
    rootTangle: (S, h, p, foe) => zone(S, { k: 'akar', x: foe.x, y: foe.y + 12, r: p.radius, t: p.secs, dps: power(h, p).dmg, by: h.id, look: 'poison', pin: p.pin }),
    thornArmor(S, h, p) {
      const ally = best(allies(S, h), o => -o.hp / o.maxHp);
      if (!ally) return false;
      mend(S, h, ally, h.maxHp * p.heal);
      ally.shield = { n: Math.max(ally.shield ? ally.shield.n : 0, Math.round(h.maxHp * p.shield)), t: p.secs };
      ally.spikes = { t: p.secs, dmg: power(h, p).dmg, by: h.id };
      return true;
    },
    garden(S, h, p, foe) { for (let i = 0; i < p.count; i++) plant(S, h, 'tanamanPlus', foe, p, i - (p.count - 2) / 2); return true; },
    tornado(S, h, p, foe) { summon(S, h, 'tornado', 0, p.secs, foe.x, foe.y, { dps: power(h, p).dmg, radius: p.radius, speed: 80, ghost: true }); return true; },
    firePotion(S, h, p, foe) {
      S.shots.push(bolt(h, foe, power(h, p), { k: 'botol', splash: p.radius, col: '#ff8a3c', leave: { k: 'api', r: p.radius, t: p.secs, dps: power(h, { dmg: p.dps }).dmg, by: h.id } }));
      return true;
    },
    frostPotion(S, h, p, foe) { S.shots.push(bolt(h, foe, { ...power(h, p), inflict: { k: 'speed', v: -p.slow, t: p.secs } }, { k: 'botol', splash: p.radius, col: '#9be4ff' })); return true; },
    healingPotion(S, h, p) {
      const list = [...wounded(S, h), ...allies(S, h).filter(o => o.hp >= o.maxHp)].slice(0, p.count);
      for (const o of list) { mend(S, h, o, power(h, { dmg: p.heal }).dmg); stack(o, 'potion', 'atk', p.atk, p.max, p.secs); }
      return list.length > 0;
    },
    slimePotion(S, h, p, foe) {
      if (mine(S, h, 'slime') >= p.max) return false;
      summon(S, h, 'slime', p.part, p.secs, foe.x, Math.min(foe.y + 60, h.y - 40), { pull: def(h).pull + p.pull });
      return true;
    },
    holyLightning(S, h, p, foe) {
      const list = [foe, ...seenBy(S, h).filter(e => e !== foe).sort((a, b) => b.y - a.y)].slice(0, p.count);
      for (const e of list) { fx(S, { k: 'smite', x: e.x, y: e.y }); hit(S, e, power(h, p)); }
      return true;
    },
    holyGround(S, h, p) {
      const e = best(seenBy(S, h), e => -dist(e, h));
      return !!e && zone(S, { k: 'suci', x: e.x, y: e.y + 10, r: p.radius, t: p.secs, dps: power(h, p).dmg, by: h.id, air: true, look: 'blade', heal: power(h, { dmg: p.heal }).dmg, inflict: [{ k: 'aspd', v: -p.aspd, t: 0.7 }] });
    },
    consecration(S, h, p) {
      const ally = wounded(S, h)[0];
      if (!ally || ally.hp >= ally.maxHp * p.below) return false;
      h.hp = Math.max(1, h.hp - h.maxHp * p.cost);
      mend(S, h, ally, h.maxHp * p.heal);
      for (const o of [h, ally]) addEffect(o, { k: 'atk', v: p.atk, t: p.secs });
      return true;
    },
    healingEnergy(S, h, p) {
      const list = [...wounded(S, h), ...allies(S, h).filter(o => o.hp >= o.maxHp)].slice(0, p.count);
      for (const o of list) { mend(S, h, o, power(h, { dmg: p.heal }).dmg); strike(S, h, o, p.radius, p, '#ffe9a0'); }
      return list.length > 0;
    },
    // ---- Guardian ----
    command(S, h, p) {
      const list = wounded(S, h);
      if (!list.length) return false; // ditahan sampai ada teman yang terluka
      for (const o of [...list, ...allies(S, h).filter(o => !list.includes(o))].slice(0, p.count)) { mend(S, h, o, h.maxHp * p.heal); addEffect(o, { k: 'speed', v: p.speed, t: p.secs }); }
      return true;
    },
    safeguard(S, h, p) {
      const ally = best(allies(S, h), o => -o.hp / o.maxHp);
      if (!ally) return false;
      addEffect(ally, { k: 'taken', v: -p.reduce, t: p.secs }); ally.shield = { n: Math.round(h.maxHp * p.shield), t: p.secs };
      return true;
    },
    charge(S, h, p) {
      const ally = best(allies(S, h), o => o.hp);
      if (!ally) return false;
      addEffect(ally, { k: 'atk', v: p.atk, t: p.secs }); addEffect(ally, { k: 'aspd', v: p.aspd, t: p.secs });
      return true;
    },
    summonSoldier(S, h, p) {
      if (mine(S, h, 'prajurit') >= p.max) return false;
      summon(S, h, 'prajurit', p.part, FOREVER, h.x + (rand(S) - 0.5) * 60, h.y + 16);
      return true;
    },
    ghoulWave(S, h, p, foe) {
      if (mine(S, h, 'ghoulPlus') >= p.max) return false;
      summon(S, h, 'ghoulPlus', p.part, p.secs, foe ? foe.x : h.x, (foe || h).y);
      return true;
    },
    riseAgain(S, h, p) {
      for (let i = 0; i < p.count; i++) summon(S, h, 'ghoul', p.part, p.secs, h.x + (i - 1.5) * 22, h.y + (i % 2) * 14);
      h.fx = (h.fx || []).filter(f => f.id === 'soul'); calm(h);
      h.hp = 1; h.target = 0; h.hide = p.back; h.rise = p.hp;
      return true;
    },
    rampage(S, h, p) { h.rampage = { t: p.secs, hp: p.hp, range: p.range }; addEffect(h, { k: 'aspd', v: p.aspd, t: p.secs }); return true; },
    deathScythe(S, h, p, foe) {
      const l = dist(foe, h) || 1;
      if (l > p.far) return false;
      S.shots.push({ k: 'sabit', w: 20, x: h.x, y: h.y - 8, dx: (foe.x - h.x) / l, dy: (foe.y - h.y) / l, a: power(h, p), v: 330, seen: [], far: p.far, home: h.id });
      return true;
    },
    aftershock(S, h, p) {
      const list = around(S, h, p.radius);
      if (!strike(S, h, h, p.radius, p, '#ff7a3c')) return false;
      for (const e of list) addEffect(e, { k: 'aspd', v: -p.aspd, t: p.secs });
      return true;
    },
    echo(S, h, p) {
      const list = S.enemies.filter(e => e.hp > 0 && e.y > TOP);
      for (let i = 0; i < p.count && list.length; i++) {
        const [e] = list.splice(Math.floor(rand(S) * list.length), 1), at = { x: e.x, y: e.y }, near = around(S, at, p.radius);
        strike(S, h, at, p.radius, p, '#ff7a3c');
        for (const o of near) if (o.hp > 0 && rand(S) < p.stun) addEffect(o, { k: 'stun', v: -1, t: p.secs });
      }
      return true;
    },
    summonImp(S, h, p) {
      for (let i = 0; i < p.count; i++) summon(S, h, 'imp', p.part, p.secs, h.x + (i - (p.count - 1) / 2) * 26, h.y - 12, { heal: p.heal });
      return true;
    },
    meteorShower(S, h, p) { // jatuh acak di sekitar Abyss Lord, jadi bisa meleset
      for (let i = 0; i < p.count; i++) {
        const a = rand(S) * Math.PI * 2, r = Math.sqrt(rand(S)) * p.spread, at = { x: clamp(h.x + Math.cos(a) * r, LEFT + 20, RIGHT - 20), y: clamp(h.y + Math.sin(a) * r, TOP + 20, GATE - 10) };
        fx(S, { k: 'smite', x: at.x, y: at.y, col: '#ff7a3c' });
        if (!strike(S, h, at, p.radius, p, '#ff7a3c')) fx(S, { k: 'boom', x: at.x, y: at.y, r: p.radius, col: '#ff7a3c' });
      }
      return true;
    },
    assassinate(S, h, p) {
      const e = best(ground(S).filter(e => engaged(h, e)), e => e.hp);
      if (!e) return false;
      blink(S, h, e); fx(S, { k: 'smite', x: e.x, y: e.y, col: '#b48cff' }); hit(S, e, power(h, p));
      return true;
    },
  };

  // ---- Skill aktif ----
  const AREA = 120;
  const known = h => Object.entries(h.skills || {}).map(([id, level]) => [tree(h).byId[id], level]).filter(([s]) => s && s.active && s.trigger);
  function cast(S, h, s, level, foe) {
    const secs = s.duration ? at(s.duration, level) : 5;
    let used = false;
    for (const e of s.effects) {
      const v = at(e.values, level);
      const near = foe || h; // area dihitung di sekitar sasaran
      const targets = e.target === 'self' ? [h] : e.target === 'ally' ? S.heroes.filter(o => !o.ko || e.stat === 'gateCost')
        : e.area ? S.enemies.filter(o => o.hp > 0 && dist(o, near) <= AREA) : foe && foe.hp > 0 ? [foe] : [];
      if (e.area && targets.length && e.stat === 'hit') fx(S, { k: 'boom', x: near.x, y: near.y, r: AREA });
      for (const u of targets) {
        used = true;
        if (e.stat === 'hit') hit(S, u, { ...attack(h, def(h).dmg * v), inflict: null, skill: true });
        else if (e.stat === 'hp') heal(S, u, v);
        else addEffect(u, e.stat === 'reduce' ? { k: 'taken', v: -v, t: secs } : { k: e.stat, v, t: secs });
      }
    }
    if (s.code) used = SPECIAL[s.code.name](S, h, argsAt(s.code, level), foe);
    if (used) (h.casts = h.casts || {})[s.id] = (h.casts[s.id] || 0) + 1;
    if (used && !(s.trigger.on === 'serang' && s.trigger.every === 1)) fx(S, { k: 'skill', x: h.x, y: h.y - 70, name: s.name });
    return used;
  }
  // Cooldown skill dalam detik; 0 berarti skill itu tidak memakai cooldown.
  const cooldown = s => (!s.trigger ? 0 : s.trigger.on === 'waktu' ? s.trigger.every : s.trigger.gap || 0);
  // Keadaan skill aktif untuk ditampilkan: sisa cooldown, atau hitungan menuju pemicunya.
  const skillStatus = h => known(h).map(([s]) => {
    const total = cooldown(s), every = s.trigger.every || 1;
    if (total) return { id: s.id, name: s.name, total, left: Math.max(0, h.timers[s.id] || 0) };
    if (s.trigger.on === 'hilang' || every > 1) return { id: s.id, name: s.name, every, count: Math.min(every, (h.counts || {})[s.id] || 0) };
    return null;
  }).filter(Boolean);
  // timers[id]: sisa cooldown. counts[id]: serangan (atau HP yang hilang) sejak terakhir aktif.
  function trigger(S, h, on, foe) {
    for (const [s, level] of known(h)) {
      const t = s.trigger;
      if (t.on !== on || (h.timers[s.id] || 0) > 0 || (t.above && h.hp <= h.maxHp * t.above)) continue;
      if (t.every) {
        h.counts = h.counts || {};
        h.counts[s.id] = (h.counts[s.id] || 0) + 1;
        if (h.counts[s.id] < t.every) continue;
        h.counts[s.id] = 0;
      }
      if (t.chance < 1 && rand(S) >= t.chance) continue;
      if (cast(S, h, s, level, foe)) h.timers[s.id] = t.gap;
    }
  }
  // Pemicu waktu dan HP. Skill hanya aktif saat karakter punya sasaran.
  // Kalau tidak ada yang bisa kena, skill ditahan dan cooldown-nya tidak terpakai.
  function tickSkills(S, h, dt) {
    const foe = S.enemies.find(e => e.id === h.target && e.hp > 0);
    for (const [s, level] of known(h)) {
      const t = s.trigger;
      if (h.timers[s.id] > 0) continue;
      if (t.on === 'hilang') { if ((h.counts?.[s.id] || 0) >= t.every && cast(S, h, s, level, foe)) h.counts[s.id] -= t.every; continue; }
      if (!foe || h.hide > 0) continue;
      if (t.on === 'waktu' && !h.retreat && cast(S, h, s, level, foe)) h.timers[s.id] = t.every;
      else if (t.on === 'hp' && h.hp < h.maxHp * t.below && cast(S, h, s, level, foe)) h.timers[s.id] = t.gap;
    }
  }

  function moveTo(h, x, y, speed, dt) {
    const x0 = h.x, y0 = h.y;
    const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy);
    if (d < 1.5) return false;
    const s = Math.min(d, speed * mult(h, 'speed') * dt);
    h.x = clamp(h.x + dx / d * s, LEFT + 12, RIGHT - 12);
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
  // Musuh terbang tidak bisa dikejar, tetapi bisa dibalas saat sedang menggigit karakter itu.
  const inReach = (h, d, live) => live.filter(e => (ENEMIES[e.type].fly ? biting(h, d, e) : e.y > TOP && e.y >= limit(h.type) - contact(d, e) + 2 && engaged(h, e)));
  const biting = (h, d, e) => e.held === h.id && dist(h, e) <= contact(d, e);
  // Garis maju Fighter. Musuh yang sudah menyerangnya selalu boleh dilawan; panggilan tidak ikut menunggu.
  const engageAt = type => GATE - (HEROES[type].engage || Infinity);
  const engaged = (h, e) => !!h.own || e.held === h.id || e.y >= engageAt(h.type);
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
    if (h.cool <= 0) { h.cool = 1 / d.aspd; h.swing = 0.25; hit(S, e, attack(h, dmg)); onSwing(S, h, e, d.codes); trigger(S, h, 'serang', e); }
  }

  const AI = {
    ksatria(S, h, d, dmg, live, dt) {
      if (h.rampage) { // Rampage: menyerang dari jauh, juga ke musuh terbang
        const e = best(live.filter(e => e.y > TOP && dist(e, h) <= h.rampage.range), e => e.y - dist(h, e) * 0.4 + (e.held === h.id ? 40 : 0));
        if (e) {
          h.target = e.id; h.act = 'Rampaging'; faceTo(h, e);
          if (h.cool <= 0) { const a = attack(h, dmg); a.dmg += h.maxHp * h.rampage.hp; h.cool = 1 / d.aspd; h.swing = 0.25; S.shots.push(arrow(h, e, a, { k: 'bilah', red: true, v: 420 })); onSwing(S, h, e, d.codes); trigger(S, h, 'serang', e); }
          return;
        }
      }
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
      const seen = inRange(h, d, live).sort((a, b) => b.y - a.y), e = seen[0];
      if (!e) { h.act = 'Waiting for enemies'; return; }
      h.target = e.id; faceTo(h, e); h.act = 'Shooting ' + ENEMIES[e.type].name;
      if (h.cool <= 0) { h.cool = 1 / d.aspd; h.swing = 0.2; shoot(S, h, d, seen.slice(0, d.targets)); trigger(S, h, 'serang', e); }
    },
    penyihir(S, h, d, dmg, live) {
      const seen = inRange(h, d, live);
      const worth = e => seen.filter(o => dist(o, e) <= d.splash).length * 100 + e.y * 0.1 + (d.codes.deathFocus && e.id === h.aim ? 150 : 0);
      const e = best(seen, worth);
      if (!e) { h.act = 'Waiting for enemies'; return; }
      h.target = e.id; faceTo(h, e); h.act = 'Casting at ' + ENEMIES[e.type].name;
      if (h.cool > 0) return;
      h.cool = 1 / d.aspd; h.swing = 0.35;
      const targets = [e];
      while (targets.length < d.targets) { // sasaran tambahan: utamakan yang di luar ledakan sasaran sebelumnya
        const next = best(seen.filter(o => !targets.includes(o)), o => worth(o) - (targets.some(t => dist(t, o) <= d.splash) ? 1000 : 0));
        if (!next) break;
        targets.push(next);
      }
      cast1(S, h, d, targets);
      trigger(S, h, 'serang', e);
      // Lindungi teman jarak dekat yang sedang bertarung dan paling banyak menarik musuh.
      const ally = best(S.heroes.filter(o => !isRange(o.type) && !o.ko && !o.retreat && o.target), o => pulledBy(S, o) * 1000 - dist(h, o));
      if (ally) addEffect(ally, d.ward);
    },
  };

  // ---- Tarikan: musuh meninggalkan jalurnya untuk menyerang karakter ----
  const pulledBy = (S, h) => S.enemies.filter(e => e.hp > 0 && e.held === h.id).length;
  const canPull = h => exposed(h) && !h.retreat;
  const stunned = e => (e.fx || []).some(f => f.k === 'stun' || f.k === 'freeze');
  const pace = e => ((e.fx || []).some(f => f.k === 'root' || f.k === 'stun' || f.k === 'freeze') ? 0 : mult(e, 'speed'));
  const pullMax = h => Math.max(0, Math.round(def(h).pull + plus(h, 'pull')));
  const passed = (h, e) => e.y > h.y + 10;
  function pull(S) {
    const count = {}, all = units(S);
    for (const e of S.enemies) {
      const h = e.held && all.find(h => h.id === e.held);
      if (!h || e.hp <= 0 || !canPull(h) || dist(h, e) > (passed(h, e) ? LURE_BACK : LURE) + 60) e.held = 0;
      else count[h.id] = (count[h.id] || 0) + 1;
    }
    // Musuh yang sudah lewat didahulukan mengisi jatah kosong, lalu yang baru datang.
    for (const back of [true, false]) for (const e of S.enemies) {
      if (e.held || e.hp <= 0 || e.y < TOP || e.y > GATE - 25) continue;
      // Tank didahulukan, lalu yang terdekat.
      const h = best(all.filter(h => canPull(h) && (back ? passed(h, e) && dist(h, e) <= LURE_BACK : dist(h, e) <= LURE) && (count[h.id] || 0) < pullMax(h)),
        h => pullMax(h) * 1000 - dist(h, e));
      if (h) { e.held = h.id; count[h.id] = (count[h.id] || 0) + 1; }
    }
  }

  // Area di tanah (S.fires). Musuh terbang hanya kena kalau areanya punya air.
  const inZone = (f, u) => (f.air || !ENEMIES[u.type]?.fly) && Math.hypot(u.x - f.x, u.y - f.y) <= f.r;

  // Berapa HP gate yang terpakai untuk tiap 1 HP yang terisi: bonus dan skill pasif lewat def, buff lewat fx.
  const gateCost = h => Math.max(0, def(h).gateCost + plus(h, 'gateCost'));
  // Gate selalu disisakan 1 HP: hanya musuh yang bisa merobohkannya. Kalau HP gate tidak cukup, pengisian berhenti
  // sampai gelombang selesai, lalu sisanya gratis supaya karakter tidak pingsan selamanya.
  function revive(S, h, dt) {
    const rate = gateCost(h), spare = Math.max(0, S.base - 1);
    let n = Math.min(h.maxHp - h.hp, h.maxHp * REVIVE * dt);
    if (n * rate > spare && S.phase !== 'prep') n = spare / rate;
    const cost = Math.min(spare, n * rate);
    h.hp += n; S.base -= cost; h.paid = (h.paid || 0) + cost;
    h.act = n > 0 ? 'Recovering' : 'Gate HP too low';
    const up = h.hp >= h.maxHp - 1e-6;
    if (h.paid >= 1 && (up || h.paid >= h.maxHp * REVIVE)) { fx(S, { k: 'paid', x: h.px, y: GATE, n: Math.round(h.paid) }); h.paid = 0; }
    if (up) { h.ko = 0; h.hp = h.maxHp; h.x = h.px; h.y = h.py; h.act = 'Guarding'; }
  }

  function step(S, dt) {
    S.t += dt;
    for (const f of S.fx) f.t += dt;
    S.fx = S.fx.filter(f => f.t < 0.6);
    if (S.phase === 'won' || S.phase === 'lost') return;

    countdown(S, dt);
    if (S.phase === 'wave') {
      S.waveT += dt;
      while (S.queue.length && S.queue[0].at <= S.waveT) { const q = S.queue.shift(); spawn(S, q.type, undefined, undefined, q.wave); }
    }

    const live = S.enemies;
    for (const h of S.heroes) {
      const d = def(h);
      tickEffects(h, dt); h.cool -= dt * mult(h, 'aspd'); h.swing = Math.max(0, h.swing - dt); h.hurt = Math.max(0, h.hurt - dt);
      for (const id in h.timers) if (h.timers[id] > 0) h.timers[id] -= dt; // cooldown tetap berjalan saat pingsan
      if (h.ko) {
        revive(S, h, dt);
        continue;
      }
      h.target = live.some(e => e.id === h.target && e.hp > 0) ? h.target : 0;
      if (S.phase === 'prep') { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.5 * dt); h.retreat = h.march = h.on = false; h.fx = (h.fx || []).filter(f => f.id === 'soul'); h.timers = {}; h.counts = {}; calm(h); goHome(h, d.speed, dt); continue; }
      if (d.codes.regrowth) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * d.codes.regrowth.heal / d.codes.regrowth.every * dt);
      h.on = !isRange(h.type);
      if (!busy(S, h, dt)) AI[h.type](S, h, d, d.dmg, live.filter(e => e.hp > 0), dt);
      tickSkills(S, h, dt);
    }

    for (const m of S.minions) if (!m.ko) minionStep(S, m, live, dt);
    S.minions = S.minions.filter(m => !m.ko);

    pull(S);

    for (const e of live) {
      if (e.hp <= 0) continue;
      const d = ENEMIES[e.type];
      tickEffects(e, dt); e.cool -= dt * mult(e, 'aspd'); e.hurt = Math.max(0, e.hurt - dt);
      const foe = e.held && units(S).find(h => h.id === e.held && exposed(h));
      const gap = foe ? dist(foe, e) : 0, hitAt = d.range || d.r + 16, y0 = e.y;
      if (!foe) { e.y += d.speed * pace(e) * dt; e.walk += d.speed * pace(e) * dt * 0.25; }
      else if (gap > hitAt) {
        const s = Math.min(d.speed * pace(e) * dt, gap - hitAt + 0.5);
        e.x += (foe.x - e.x) / gap * s; e.y += (foe.y - e.y) / gap * s; e.walk += s * 0.25;
      }
      if (!d.fly) for (const f of S.fires || []) if (f.k === 'dinding' && Math.abs(e.x - f.x) <= f.r && y0 <= f.y - 8 && e.y > f.y - 8) e.y = f.y - 8; // tertahan Ice Wall
      if (e.type === 'raja' && e.y > TOP && (e.summon -= dt) <= 0) {
        e.summon = 6;
        for (const s of [-1, 1]) spawn(S, 'lendir', clamp(e.x + s * 42, LEFT + 20, RIGHT - 20), e.y + 14);
        for (const o of live) if (o.hp > 0 && dist(o, e) < 130) addEffect(o, d.rally);
      }
      if (e.cool <= 0 && !stunned(e)) {
        if (d.range) { // pelempar juga menembak siapa pun yang terjangkau sambil lewat
          const h = foe && gap <= d.range + 2 ? foe : best(units(S).filter(h => exposed(h) && dist(h, e) < d.range), h => -dist(h, e));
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
    for (const list of [live, S.heroes.filter(h => !h.ko && !(h.hide > 0)), S.minions])
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], min = 22, l = dist(a, b);
        if (l >= min || l === 0) continue;
        const p = (min - l) * 0.5 * Math.min(1, dt * 8), ux = (a.x - b.x) / l;
        if (a.on !== false) a.x = clamp(a.x + ux * p, LEFT + 12, RIGHT - 12); // karakter yang menunggu tidak ikut terdorong
        if (b.on !== false) b.x = clamp(b.x - ux * p, LEFT + 12, RIGHT - 12);
      }

    for (const e of live) for (const k of ['burn', 'poison']) if (e[k] && e.hp > 0) {
      const b = e[k]; b.t -= dt; b.next -= dt;
      if (b.next <= 0) { b.next += 0.5; scorch(S, e, b.dps / 2, b.by, k === 'burn' ? 'fire' : 'poison'); }
      if (b.t <= 0) e[k] = null;
    }
    for (const f of S.fires || []) {
      f.t -= dt; f.next -= dt;
      if (f.t <= 0 && f.freeze) for (const e of live) if (e.hp > 0 && inZone(f, e)) addEffect(e, { k: 'freeze', v: -1, t: f.freeze });
      if (f.next > 0 || f.t <= 0) continue;
      if (f.heal) { const by = S.heroes.find(h => h.id === f.by); if (by) for (const h of S.heroes) if (exposed(h) && inZone(f, h)) mend(S, by, h, f.heal / 2); }
      f.next += 0.5;
      for (const e of [...live]) if (e.hp > 0 && inZone(f, e)) { scorch(S, e, f.dps / 2, f.by, f.look || (f.k === 'darah' ? 'blood' : 'fire')); if (f.pin && rand(S) < f.pin / 2) addEffect(e, { k: 'root', v: -1, t: 1 }); for (const i of f.inflict || []) addEffect(e, i); }
    }
    S.fires = (S.fires || []).filter(f => f.t > 0);

    for (const s of [...S.shots]) {
      if (s.dx != null) { // terbang lurus dan menembus musuh di jalurnya sampai keluar lapangan
        if (s.home) { // sabit: setelah sampai ujung, berbalik mengejar pemiliknya
          const h = S.heroes.find(h => h.id === s.home);
          if (!s.back && (s.far -= s.v * dt) <= 0) { s.back = true; s.seen = []; }
          if (s.back) {
            const l = h ? Math.hypot(h.x - s.x, h.y - 8 - s.y) : 0;
            if (l < 10) { s.done = true; continue; }
            s.dx = (h.x - s.x) / l; s.dy = (h.y - 8 - s.y) / l;
          }
        }
        s.x += s.dx * s.v * dt; s.y += s.dy * s.v * dt; s.dir = Math.atan2(s.dy, s.dx);
        for (const e of live) if (e.hp > 0 && !s.seen.includes(e.id) && Math.hypot(e.x - s.x, e.y - s.y) <= ENEMIES[e.type].r + s.w && !(s.cast && e.ring === s.cast)) {
          s.seen.push(e.id); if (s.cast) e.ring = s.cast;
          hit(S, e, s.a);
          if (s.first && s.seen.length === 1 && e.hp > 0 && rand(S) < s.first.chance) addEffect(e, { k: 'freeze', v: -1, t: s.first.t });
          if (s.max && s.seen.length >= s.max) { s.done = true; break; }
          if (s.burn && e.hp > 0) e.burn = { ...s.burn, next: 0.5 };
        }
        if (!s.home && (s.x < LEFT - 20 || s.x > RIGHT + 20 || s.y < TOP - 30 || s.y > H)) s.done = true;
        continue;
      }
      const o = (s.foe ? units(S).filter(h => !h.ko) : live.filter(e => e.hp > 0)).find(o => o.id === s.to);
      if (o) { s.tx = o.x; s.ty = o.y; }
      const dx = s.tx - s.x, dy = s.ty - s.y, l = Math.hypot(dx, dy), m = s.v * dt;
      s.dir = Math.atan2(dy, dx);
      if (l > m) { s.x += dx / l * m; s.y += dy / l * m; continue; }
      s.done = true;
      if (s.splash) {
        fx(S, { k: 'boom', x: s.tx, y: s.ty, r: s.splash, ...(s.col && { col: s.col }) });
        for (const e of live) if (e.hp > 0 && Math.hypot(e.x - s.tx, e.y - s.ty) <= s.splash) { hit(S, e, s.a); if (s.burn && e.hp > 0) e.burn = { ...s.burn, next: 0.5 }; }
        if (s.leave) zone(S, { x: s.tx, y: s.ty, ...s.leave });
      } else if (o) hit(S, o, s.a);
      if (s.shatter) {
        const from = { x: s.tx, y: s.ty }, near = live.filter(e => e.hp > 0 && e.id !== s.to && dist(e, from) <= BOUNCE).sort((a, b) => dist(a, from) - dist(b, from)).slice(0, s.shatter.count);
        for (const e of near) S.shots.push({ k: 'misil', ice: true, x: s.tx, y: s.ty, to: e.id, tx: e.x, ty: e.y, a: s.shatter.a, v: 380 });
      }
      if (s.bounce) {
        if (s.bounce.pierce && s.fromX != null) { // tiap pantulan menembus satu musuh lain di sekitar garisnya
          const from = { x: s.fromX, y: s.fromY }, end = { x: s.tx, y: s.ty };
          const extra = best(live.filter(e => e.hp > 0 && !s.seen.includes(e.id) && offLine(e, from, end, 80) < 34), e => -dist(e, end));
          if (extra) { s.seen.push(extra.id); hit(S, extra, s.a); }
        }
        bounceOn(S, s);
      }
    }
    S.shots = S.shots.filter(s => !s.done);
    S.enemies = S.enemies.filter(e => e.hp > 0);

    if (S.base <= 0) S.phase = 'lost';
    else if (S.phase === 'wave' && !S.queue.length && !S.enemies.length) {
      S.shots = []; S.fires = []; S.minions = S.minions.filter(m => m.t > FOREVER / 2);
      if (S.wave === WAVES.length) S.phase = 'won';
      else { S.phase = 'prep'; reward(S); }
    }
  }

  const Sim = { LEFT, RIGHT, TOP, H, GATE, MAX_HEROES, POINT, COST, GATE_HP, gateCost, HEROES, ENEMIES, WAVES, create, step, buy, chooseSub, subsOf, subTaken, classFull, learn, blocked, NO_GOLD, SPECIAL, cooldown, skillStatus, tree, def, pullMax, skillCount, plus, sell, movePost, startWave, postOk, sellValue, spawn, refresh, pulledBy, limit, engageAt, postTop, postAt, WAVE_TIME, freeSlots, isRange, SLOTS, MELEE_END, mult, addEffect, isBuff, hit, attack };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sim;
  else root.Sim = Sim;
})(typeof self !== 'undefined' ? self : this);
