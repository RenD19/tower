// Logika permainan murni (tanpa DOM). State selalu berupa JSON biasa, jadi bisa
// disimpan, dimuat ulang, dan diuji di Node.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const SkillTree = node ? require('./skilltree.js') : root.SkillTree;
  const SKILL_TEXT = node ? require('./skills-data.js') : root.SKILL_TEXT;
  const NUMBERS = node ? require('./numbers.js') : root.NUMBERS;
  const Buffs = node ? require('./buffs.js') : root.Buffs, { BUFFS, N } = Buffs;
  const KIT_FILES = node ? ['hunter', 'fighter', 'guardian', 'mage'].map(f => require('./kits/' + f + '.js')) : root.KITS;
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
  //   fear  : lari menjauh dari gerbang
  //   miss  : peluang serangannya meleset
  //   immune, stealth : kebal dmg; tidak bisa dijadikan sasaran
  //   mend, regen, vamp : HP terisi per detik; HP Regen bertambah; lifesteal
  // Tumpukan (punya id) dihitung terpisah dari efek biasa. keep: bertahan antar gelombang, hilang saat pingsan.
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
      speed: 88, reach: 30, pull: 4, advance: Infinity, engage: 550, onCrit: { k: 'aspd', v: 0.4, t: 3 },
      rule: 'Waits until enemies cross its engage line, then chases the one with the most HP. Recovers at its post when HP drops below 35%.',
      skill: 'Each crit raises its own aspd by 40% for 3s.',
    },
    pemanah: {
      name: 'Hunter', kind: 'range', cost: COST, hp: 70, dmg: 9, aspd: 1.35, dodge: 0.2, crit: 0.2, critDmg: 1.8,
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
    lendir: { name: 'Slime', hp: 34, dmg: 6, aspd: 1, crit: 0.05, speed: 14.5, gold: 2, r: 12, leak: 100 },
    pelari: { name: 'Runner', hp: 26, dmg: 5, aspd: 1.4, dodge: 0.25, crit: 0.1, speed: 30, gold: 2, r: 11, leak: 100, tip: 'Runners are very fast and dodge often. Guard the gate closely.' },
    kelelawar: { name: 'Bat', hp: 30, dmg: 5, aspd: 1.2, dodge: 0.15, crit: 0.1, speed: 19, gold: 3, r: 11, leak: 100, fly: true, inflict: { k: 'aspd', v: -0.2, t: 3 }, tip: 'Bats bite anyone and lower aspd. They fly, so melee can only hit back at bats that attack them.' },
    raksasa: { name: 'Brute', hp: 170, dmg: 24, aspd: 0.8, crit: 0.1, speed: 9.5, gold: 6, r: 18, leak: 300, armor: 8, inflict: { k: 'taken', v: 0.25, t: 3 }, tip: 'Brutes are armored. Their slams make the target take more dmg.' },
    pelempar: { name: 'Thrower', hp: 48, dmg: 11, aspd: 0.6, crit: 0.1, speed: 12, gold: 3, r: 12, leak: 100, range: 130, inflict: { k: 'atk', v: -0.2, t: 3 }, tip: 'Throwers attack from afar and lower atk. The Fighter can reach them.' },
    // Boss menahan gelombang berikutnya sampai kalah. act: kemampuannya (lihat BOSS), every: jedanya dalam detik, tall: tinggi gambarnya.
    panglima: { name: 'Brute Warlord', boss: true, hp: 620, dmg: 30, aspd: 0.7, crit: 0.1, speed: 8, gold: 40, r: 27, tall: 84, leak: GATE_HP, armor: 6, act: 'slam', every: 7, inflict: { k: 'taken', v: 0.25, t: 3 }, tip: 'Boss: the Brute Warlord slams the ground and stuns everyone nearby. No new wave comes until it falls.' },
    raja: { name: 'Slime King', boss: true, hp: 700, dmg: 45, aspd: 0.9, crit: 0.15, speed: 7, gold: 60, r: 31, tall: 82, leak: GATE_HP, armor: 5, act: 'court', every: 6, rally: { k: 'atk', v: 0.3, t: 5 }, tip: 'Boss: the Slime King summons minions and raises their atk. No new wave comes until it falls.' },
    ratu: { name: 'Bat Queen', boss: true, hp: 620, dmg: 26, aspd: 1.1, dodge: 0.1, crit: 0.15, speed: 9, gold: 70, r: 25, tall: 92, leak: GATE_HP, fly: true, act: 'brood', every: 7, inflict: { k: 'aspd', v: -0.3, t: 3 }, tip: 'Boss: the Bat Queen flies, calls more bats, and screeches to lower aspd. No new wave comes until it falls.' },
    pengepung: { name: 'Siege Master', boss: true, hp: 620, dmg: 28, aspd: 0.55, crit: 0.1, speed: 7, gold: 80, r: 26, tall: 80, leak: GATE_HP, armor: 4, range: 190, act: 'barrage', every: 6, inflict: { k: 'atk', v: -0.25, t: 3 }, tip: 'Boss: the Siege Master throws rocks at your whole team from afar. No new wave comes until it falls.' },
    alfa: { name: 'Runner Alpha', boss: true, hp: 640, dmg: 30, aspd: 1.6, dodge: 0.3, crit: 0.2, speed: 13, gold: 90, r: 24, tall: 84, leak: GATE_HP, act: 'howl', every: 7, rally: { k: 'speed', v: 0.5, t: 4 }, tip: 'Boss: the Runner Alpha dodges often, calls runners, and speeds up its pack. No new wave comes until it falls.' },
    kaisar: { name: 'Slime Emperor', boss: true, hp: 620, dmg: 50, aspd: 0.9, crit: 0.15, speed: 6.5, gold: 120, r: 38, tall: 104, leak: GATE_HP, armor: 6, act: 'court', every: 6, rally: { k: 'atk', v: 0.3, t: 5 }, split: ['raja', 2, 0.4], tip: 'Final boss: the Slime Emperor splits into two Slime Kings when it falls. Defeat them all to win.' },
  };

  // [jenis, jumlah, jeda antar musuh, mulai detik ke-]
  const WAVES = [
    [['lendir', 14, 1.6, 0]],
    [['lendir', 26, 1.0, 0]],
    [['lendir', 20, 1.1, 0], ['pelari', 12, 1.0, 6]],
    [['lendir', 20, 1.1, 0], ['kelelawar', 16, 1.1, 5]],
    [['panglima', 1, 1, 4], ['raksasa', 2, 4, 6], ['lendir', 22, 0.9, 0]],
    [['pelempar', 11, 1.5, 0], ['pelari', 20, 0.6, 6]],
    [['kelelawar', 24, 0.7, 0], ['raksasa', 5, 3, 3]],
    [['lendir', 32, 0.5, 0], ['pelempar', 7, 1.8, 4], ['pelari', 12, 0.7, 9]],
    [['raksasa', 6, 2.6, 0], ['kelelawar', 18, 0.8, 3], ['pelempar', 6, 1.8, 6]],
    [['raja', 1, 1, 4], ['lendir', 24, 0.7, 0], ['raksasa', 4, 3, 5], ['kelelawar', 12, 0.8, 7]],
    [['lendir', 30, 0.6, 0], ['pelari', 16, 1.0, 4]],
    [['pelempar', 18, 1.0, 0], ['kelelawar', 24, 0.7, 3]],
    [['raksasa', 14, 1.3, 0], ['lendir', 24, 0.7, 3]],
    [['pelari', 44, 0.4, 0], ['kelelawar', 18, 0.8, 5]],
    [['ratu', 1, 1, 4], ['kelelawar', 20, 0.8, 0], ['pelempar', 12, 1.2, 3], ['lendir', 20, 0.8, 4]],
    [['kelelawar', 44, 0.4, 0], ['pelari', 18, 0.8, 5]],
    [['lendir', 54, 0.33, 0], ['pelempar', 16, 1.0, 4]],
    [['raksasa', 18, 1.0, 0], ['pelari', 26, 0.6, 5]],
    [['pelempar', 24, 0.75, 0], ['kelelawar', 26, 0.6, 3], ['raksasa', 8, 2, 4]],
    [['pengepung', 1, 1, 4], ['lendir', 30, 0.6, 0], ['pelempar', 14, 1, 5], ['raksasa', 5, 2.5, 6]],
    [['lendir', 40, 0.45, 0], ['kelelawar', 24, 0.7, 3]],
    [['pelari', 56, 0.32, 0], ['raksasa', 8, 2, 3]],
    [['raksasa', 20, 0.9, 0], ['kelelawar', 26, 0.6, 3]],
    [['pelempar', 32, 0.55, 0], ['lendir', 32, 0.5, 2]],
    [['alfa', 1, 1, 4], ['pelari', 30, 0.55, 0], ['kelelawar', 24, 0.6, 3], ['raksasa', 8, 1.8, 3]],
    [['lendir', 60, 0.3, 0], ['pelari', 24, 0.6, 4]],
    [['raksasa', 24, 0.75, 0], ['pelempar', 20, 0.8, 3]],
    [['pelari', 40, 0.45, 0], ['kelelawar', 34, 0.5, 2]],
    [['raksasa', 20, 0.9, 0], ['pelempar', 22, 0.7, 2], ['lendir', 34, 0.5, 1]],
    [['kaisar', 1, 1, 5], ['lendir', 40, 0.6, 0], ['raksasa', 12, 2, 10], ['kelelawar', 30, 0.8, 12], ['pelempar', 12, 1.6, 16]],
  ];
  // Tiap gelombang mendapat WAVE_TIME detik sejak dimulai, lalu gelombang berikutnya masuk walaupun musuh sebelumnya masih ada.
  // Semua musuhnya sudah keluar SPARE detik sebelum itu. Gelombang terakhir tidak dibatasi.
  // Gelombang boss adalah checkpoint: gelombang berikutnya baru masuk setelah boss kalah, paling cepat BREAK detik sesudahnya.
  const WAVE_TIME = 30, SPARE = 2, BREAK = 5;
  const isBossWave = n => WAVES[n - 1].some(g => ENEMIES[g[0]].boss);
  const bossAlive = S => S.enemies.some(e => e.hp > 0 && ENEMIES[e.type].boss) || S.queue.some(q => ENEMIES[q.type].boss);
  // Musuh berlari RUSH kali lebih cepat sampai masuk daerah serang: melewati garis ZONE_Y, atau terjangkau seorang karakter.
  const RUSH = 3, ZONE_Y = GATE - 550;
  // Dmg musuh mulai rendah lalu naik tiap gelombang.
  const dmgScale = n => 0.55 * Math.pow(1.07, n - 1);
  const hpScale = n => Math.pow(1.105, n - 1) * Math.pow(1.05, Math.max(0, n - 14)); // lebih cepat setelah gelombang 14, mengimbangi buff toko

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
  const MAX_SKILLS = 13; // batas skill per karakter, termasuk Ultimate
  const POINT = 60; // harga 1 poin Biaya dalam emas
  const SUBS = SkillTree.parse(SKILL_TEXT).subs;
  const NO_TREE = { name: '', bonus: '', branches: [], byId: {}, ult: null };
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
  const KITS = {}; // aturan tiap sub class, diisi dari src/kits/ setelah semua alatnya siap (lihat T)
  const NO_KIT = {};
  const kit = h => (!h.own && KITS[h.sub]) || NO_KIT;
  const cache = new Map();
  // Angka dasar kelas ditambah bonus sub class dan semua skill yang sudah dipelajari.
  // atkUp, hpUp, aspdUp dijumlahkan dulu, baru dikalikan. healing: HP yang diberikan, healTaken: HP yang diterima.
  function def(h) {
    if (!HEROES[h.type]) return ENEMIES[h.type];
    if (h.stat) return h.stat; // panggilan membawa angkanya sendiri
    const key = h.type + '|' + (h.sub || '') + '|' + Object.keys(h.skills || {}).filter(id => h.skills[id]).sort();
    if (cache.has(key)) return cache.get(key);
    const all = NUMBERS.all, d = { taken: 1, gateCost: 1, armor: 0, lifesteal: 0, healing: 0, healTaken: 1, killHeal: 0, targets: 1, skillCrit: 0, attackHp: 0, regen: all.regen, boostDelay: all.boostDelay, atkUp: 0, hpUp: 0, aspdUp: 0, ...HEROES[h.type] };
    if (kit(h).stats) kit(h).stats(d, h.skills || {});
    if (h.sub) d.splash = 0; // serangan sub class Mage punya aturannya sendiri
    d.dmg *= 1 + d.atkUp; d.aspd *= 1 + d.aspdUp; d.hp = Math.round(d.hp * (1 + d.hpUp));
    cache.set(key, d);
    return d;
  }
  // Kenapa skill ini belum bisa dipelajari; string kosong berarti bisa.
  const NO_GOLD = 'Not enough gold';
  function blocked(S, h, id) {
    const s = tree(h).byId[id], has = h.skills;
    if (!s) return 'Unknown skill';
    if ((has[id] || 0) >= s.max) return 'Max level';
    if (skillCount(h) >= MAX_SKILLS) return `Skill limit reached (${MAX_SKILLS}/${MAX_SKILLS})`;
    const no = s.not.find(x => has[x]) || Object.keys(has).find(x => has[x] && tree(h).byId[x]?.not.includes(id));
    if (no) return 'Cannot combine with ' + tree(h).byId[no].name;
    const need = s.needs.find(any => !any.some(x => has[x])); // cukup salah satu dari any
    if (need) return 'Requires ' + need.map(x => tree(h).byId[x].name).join(' or ');
    if (skillCount(h) < s.points) return `Requires ${s.points} talent points (${skillCount(h)}/${s.points})`;
    if (S.gold < price(h, id)) return NO_GOLD;
    return '';
  }
  const isFree = (h, id) => !!(kit(h).free && kit(h).free(h, id, skillCount(h)));
  const price = (h, id) => (isFree(h, id) ? 0 : tree(h).byId[id].cost * POINT);
  function learn(S, heroId, id) {
    const h = S.heroes.find(h => h.id === heroId);
    if (!h || blocked(S, h, id)) return false;
    const c = price(h, id);
    if (h.skills.ULT && isFree(h, id)) h.gift = true;
    S.gold -= c; h.spent += c; h.skills[id] = (h.skills[id] || 0) + 1;
    syncHp(h, true);
    return true;
  }
  // grown: tambahan HP maksimal sampai karakter pingsan (part = bagian HP dasar, flat = angka tetap).
  function syncHp(h, grow) {
    const g = h.grown || { part: 0, flat: 0 }, m = Math.round(def(h).hp * (1 + g.part + (h.core || 0)) + g.flat + (h.gather || 0)); // core dan gather: buff toko, tetap setelah pingsan
    if (m === h.maxHp) return;
    if (!h.ko) h.hp = grow ? h.hp + m - h.maxHp : h.hp / h.maxHp * m;
    h.maxHp = m;
  }
  const sellValue = h => Math.round(h.spent * 0.6);

  function create(seed) {
    const S = { v: 11, seed: seed | 0, t: 0, id: 1, phase: 'prep', wave: 0, next: 0, base: GATE_HP, gold: COST * 2, kills: 0, heroes: [], enemies: [], minions: [], shots: [], fx: [], queue: [] };
    return S;
  }

  function addHero(S, type, x, y, paid) {
    const hp = HEROES[type].hp;
    const h = { id: S.id++, type, sub: '', skills: {}, k: {}, timers: {}, spent: paid, x, y, px: x, py: y, hp, maxHp: hp, cool: 0, ko: 0, retreat: false, target: 0, act: 'Guarding', face: 1, swing: 0, hurt: 0, walk: 0 };
    if (has(S, 'core')) { h.core = N.core; syncHp(h, true); }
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
    const boss = !last && isBossWave(S.wave);
    S.hold = boss ? WAVE_TIME : 0; S.next = last || boss ? 0 : WAVE_TIME;
  }
  const reward = S => { S.gold += 70; openShop(S); }; // sekali per gelombang: saat lapangan bersih, atau saat gelombang berikutnya masuk
  function countdown(S, dt) {
    if (S.hold) { // checkpoint: sisa waktu gelombang tetap berjalan, tetapi menunggu boss kalah
      S.hold = Math.max(BREAK, S.hold - dt);
      if (bossAlive(S)) return;
      S.next = S.hold; S.hold = 0;
    }
    if (!(S.next > 0) || (S.next -= dt) > 0) return;
    if (S.phase === 'prep') return void startWave(S);
    reward(S); enter(S);
  }

  // ---- Toko buff ----
  // Terbuka setiap SHOP_EVERY gelombang, bersamaan dengan hadiah gelombang. Permainan berhenti sampai pemain menutupnya.
  const SHOP_EVERY = 7, SHOP_PRICE = 120;
  const has = (S, id) => !!S.buffs && S.buffs.includes(id);
  // Yang bisa muncul: belum dimiliki, dan elemennya dipakai tim saat ini.
  function buffPool(S) {
    const els = new Set(S.heroes.flatMap(Buffs.elementsOf));
    return Object.keys(BUFFS).filter(id => { const b = BUFFS[id]; return (b.again ? S.base < GATE_HP : !has(S, id)) && (!b.el || els.has(b.el)) && (!b.summon || S.heroes.some(Buffs.canSummon)); });
  }
  function openShop(S) {
    if (S.wave % SHOP_EVERY || S.wave >= WAVES.length) return;
    const pool = T.shuffle(S, buffPool(S)), own = pool.filter(id => BUFFS[id].el), rest = pool.filter(id => !BUFFS[id].el);
    const list = own.splice(0, 2).concat(rest.splice(0, 1)); // dua buff elemen dan satu umum; kalau kurang, diisi dari yang lain
    while (list.length < 3 && own.length + rest.length) list.push((own.length ? own : rest).shift());
    if (list.length) S.shop = { wave: S.wave, price: SHOP_PRICE * S.wave / SHOP_EVERY, list, sold: [] };
  }
  function buyBuff(S, id) {
    const q = S.shop;
    if (!q || !q.list.includes(id) || q.sold.includes(id) || S.gold < q.price) return false;
    S.gold -= q.price; q.sold.push(id);
    if (BUFFS[id].again) { S.base = Math.min(GATE_HP, S.base + GATE_HP * N.repair); return true; }
    (S.buffs = S.buffs || []).push(id);
    if (id === 'core') for (const h of S.heroes) { h.core = N.core; syncHp(h, true); }
    return true;
  }
  const closeShop = S => { S.shop = null; };

  function spawn(S, type, x, y, wave = S.wave) {
    const d = ENEMIES[type], hp = Math.round(d.hp * hpScale(wave));
    S.enemies.push({ id: S.id++, type, x: x ?? (d.boss ? 195 + rand(S) * 120 : LEFT + 50 + rand(S) * (RIGHT - LEFT - 100)), y: y ?? TOP - 20, hp, maxHp: hp, cool: 0.4, held: 0, hurt: 0, walk: rand(S) * 6, summon: d.every || 0, pow: dmgScale(wave) });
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
    S.minions = S.minions || [];
    const old = S.v < 11; // pohon skill diganti seluruhnya: emas skill dikembalikan, panggilan dan peluru lama dibuang
    if (old) { S.minions = []; S.shots = []; S.fires = []; S.v = 11; }
    for (const h of S.heroes) {
      if (!SUBS[h.sub]) h.sub = '';
      h.k = h.k || {};
      // Skill yang sudah tidak ada di pohon juga dihapus dan seluruh emas skill-nya dikembalikan.
      if (old || Object.entries(h.skills).some(([id, n]) => !(tree(h).byId[id]?.max >= n))) {
        const base = Math.min(h.spent, HEROES[h.type].cost);
        S.gold += h.spent - (h.free ? 0 : base); h.spent = h.free ? 0 : base; h.skills = {}; h.timers = {}; h.gift = false;
        h.fx = []; h.grown = null; calm(h);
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
  // spell: dmg sihir, menembus zirah dan ikut Spell Power. tag: nama serangan untuk aturan di kits.
  const attack = (u, dmg, more = {}) => {
    const d = def(u);
    return { dmg: dmg * mult(u, 'atk') * (more.spell ? 1 + plus(u, 'spell') : 1), crit: (d.crit || 0) + plus(u, 'crit'), critDmg: (d.critDmg || 1.5) + plus(u, 'critDmg'), miss: -plus(u, 'miss'), magic: !!(d.magic || more.spell), inflict: d.inflict || null, by: u.id, basic: true, ...more };
  };
  // Catatan untuk tracker: dealt, taken, healed per karakter sepanjang permainan. Milik panggilan dihitung ke pemiliknya.
  // Hanya HP yang benar-benar berubah; pulih di pos, antar gelombang, dan dari gate tidak dihitung.
  function count(S, id, key, n) {
    const m = S.minions.find(m => m.id === id), h = S.heroes.find(h => h.id === (m ? m.own : id));
    if (h && n > 0) (h.tally = h.tally || { dealt: 0, taken: 0, healed: 0 })[key] += n;
  }
  // ---- Buff toko saat bertarung ----
  const dealer = (S, id) => { const m = S.minions.find(m => m.id === id); return S.heroes.find(h => h.id === (m ? m.own : id)); };
  // Pengali dmg dari buff toko untuk dmg tim berelemen el ke musuh u.
  function amp(S, u, el) {
    if (!S.buffs || !S.buffs.length) return 1;
    let n = has(S, el + 'Boost') ? 1 + N.boost : 1;
    if (has(S, 'drums')) n *= 1 + N.drums;
    if (has(S, 'harmony')) n *= 1 + N.harmony * new Set(S.heroes.flatMap(Buffs.elementsOf)).size;
    if (has(S, 'titan') && (def(u).boss || u.type === 'raksasa')) n *= 1 + N.titan;
    return n;
  }
  // Dmg tambahan dari buff: tidak memicu buff lagi.
  function extra(S, e, n, h, look) {
    if (e.hp <= 0) return;
    n = Math.max(1, Math.round(n)); count(S, h.id, 'dealt', Math.min(n, e.hp)); e.hp -= n;
    fx(S, { k: 'num', x: e.x, y: e.y - def(e).r - 8, n, look });
    if (e.hp <= 0) fall(S, e, h.ko ? null : h, 'buff');
  }
  // Setelah dmg n (HP yang benar-benar hilang) berelemen el dari karakter h mengenai musuh e.
  function proc(S, h, e, n, el, killed) {
    if (!h || !el || !S.buffs || !S.buffs.length) return;
    const team = () => S.heroes.filter(o => !o.ko), low = ok => best(team().filter(ok), o => -o.hp / o.maxHp);
    if (el === 'dark' && has(S, 'gathering') && !h.ko) { h.gather = Math.min(def(h).hp * N.gatherMax, (h.gather || 0) + n * N.gather); syncHp(h, true); }
    if (el === 'ground' && has(S, 'fortress')) for (const o of team()) stack(o, 'fortress', 'taken', -N.fortress, N.stacks, N.secs);
    if (el === 'wind' && has(S, 'blessing')) for (const o of team()) stack(o, 'blessing', 'aspd', N.blessing, N.stacks, N.secs);
    if (el === 'arcane' && has(S, 'surge') && !h.ko) { stack(h, 'surge', 'crit', N.surgeCrit, N.stacks, N.secs); stack(h, 'surge', 'critDmg', N.surgeDmg, N.stacks, N.secs); }
    if (el === 'ice' && has(S, 'frostbite') && !killed) stack(e, 'frostbite', 'speed', -N.frostbite, N.stacks, N.secs);
    if (el === 'nature' && has(S, 'bloom')) { const u = low(o => o.hp < o.maxHp); if (u) mend(S, h, u, n * N.bloom, true); }
    if (el === 'holy' && has(S, 'aegis')) { const u = low(() => true); if (u) u.shield = { n: Math.max(u.shield ? u.shield.n : 0, Math.min(u.maxHp * N.aegisMax, (u.shield ? u.shield.n : 0) + n * N.aegis)), t: Math.max(u.shield ? u.shield.t : 0, N.aegisSecs) }; }
    if (el === 'fire' && has(S, 'wildfire') && killed) { fx(S, { k: 'boom', x: e.x, y: e.y - 6, r: N.wildfireRadius, col: '#ff8a3c' }); for (const o of around(S, e, N.wildfireRadius)) extra(S, o, e.maxHp * N.wildfire, h, 'fire'); }
    if (el === 'lightning' && has(S, 'arc') && rand(S) < N.arc) {
      const o = best(around(S, e, N.arcReach).filter(o => o !== e), o => -dist(o, e));
      if (o) { fx(S, { k: 'bolt', x: e.x, y: e.y, pts: [[e.x, e.y - 10], [o.x, o.y - 10]], col: '#ffe66b' }); extra(S, o, n * N.arcDmg, h, 'blade'); }
    }
  }
  const owner = (S, id) => S.heroes.find(h => h.id === id && !h.ko);
  // Urutan: meleset -> kebal -> dodge -> blok -> crit -> zirah -> pengali dmg yang diterima -> shield.
  function hit(S, u, a, shot) {
    const hero = !!HEROES[u.type], d = def(u);
    if (u.ko || u.hp <= 0 || u.hide > 0) return;
    const top = u.y - (hero ? 34 : d.r * 1.2 + 8), by = owner(S, a.by), foe = hero && S.enemies.find(e => e.id === a.by && e.hp > 0);
    if (a.miss > 0 && rand(S) < a.miss) return void fx(S, { k: 'miss', x: u.x, y: top });
    if (plus(u, 'immune') > 0) return void fx(S, { k: 'block', x: u.x, y: top });
    if (rand(S) < (d.dodge || 0) + plus(u, 'dodge')) {
      fx(S, { k: 'dodge', x: u.x, y: top });
      if (hero && kit(u).dodge) kit(u).dodge(S, u, foe);
      return;
    }
    if (u.guard && u.guard.left > 0) { u.guard.left--; fx(S, { k: 'block', x: u.x, y: top }); return; }
    const crit = rand(S) < a.crit;
    let n = a.dmg * (crit ? a.critDmg : 1);
    if (!a.magic) n = Math.max(Math.min(2, n), n - (d.armor || 0));
    const from = !hero && S.buffs && dealer(S, a.by), el = from ? Buffs.elementOf(from, a.tag) : '';
    n = Math.max(1, Math.round(n * Math.max(0.1, d.taken ?? 1) * mult(u, 'taken') * (from ? amp(S, u, el) : 1)));
    count(S, hero ? u.id : a.by, hero ? 'taken' : 'dealt', Math.min(n, u.hp + (u.shield ? u.shield.n : 0)));
    if (u.shield) { // menyerap dmg sampai habis
      const eat = Math.min(u.shield.n, n); u.shield.n -= eat; n -= eat;
      if (u.shield.n <= 0) u.shield = null;
      if (!n) { fx(S, { k: 'block', x: u.x, y: top }); return; }
    }
    if (hero && !u.own && has(S, 'resonance')) { // sebagian dmg dibagi rata ke panggilannya
      const pack = S.minions.filter(m => m.own === u.id && !m.ko && !m.stat.ghost), part = n * N.resonance / pack.length;
      for (const m of pack) { m.hp -= part; m.hurt = 0.14; if (m.hp <= 0) endMinion(S, m, true); }
      if (pack.length) n = Math.max(1, Math.round(n * (1 - N.resonance)));
    }
    if (by && !hero) drink(S, by, Math.min(n, u.hp) * (def(by).lifesteal + plus(by, 'vamp') + (a.leech || 0)));
    const real = Math.min(n, u.hp), killed = n >= u.hp;
    u.hp -= n; u.hurt = 0.14;
    if (!hero || crit) fx(S, { k: 'num', x: u.x, y: top, n, crit, foe: hero });
    if (a.inflict) addEffect(u, a.inflict);
    if (by && !hero && a.basic && crit && def(by).onCrit) addEffect(by, def(by).onCrit);
    if (by && !hero && u.hp > 0 && kit(by).land) kit(by).land(S, by, u, a, shot);
    if (!hero) { if (u.hp <= 0 && !u.dead) fall(S, u, by, a.tag); proc(S, from, u, real, el, killed); return; }
    u.sinceHurt = 0;
    if (foe && u.spikes) scorch(S, foe, u.spikes.dmg, u.spikes.by, 'poison');
    if (u.own) { const h = owner(S, u.own); if (h && kit(h).minionHurt) kit(h).minionHurt(S, h, u, foe); if (u.hp <= 0) endMinion(S, u, true); return; }
    if (u.hp > 0) lose(S, u, n / u.maxHp);
    if (u.hp > 0 && kit(u).hurt) kit(u).hurt(S, u, foe, n);
    if (u.hp <= 0 && !(kit(u).lethal && kit(u).lethal(S, u))) knock(S, u);
  }
  // Dmg terus-menerus dan balasan: tidak bisa di-dodge atau crit dan menembus zirah.
  function scorch(S, u, n, byId, look, leech = 0, tag = '') {
    if (u.hp <= 0) return;
    const by = owner(S, byId), from = S.buffs && dealer(S, byId), el = from ? Buffs.elementOf(from, tag, look || 'fire') : '';
    n = Math.max(1, Math.round(n * mult(u, 'taken') * (from ? amp(S, u, el) : 1)));
    if (by) drink(S, by, Math.min(n, u.hp) * (def(by).lifesteal + plus(by, 'vamp') + leech));
    const real = Math.min(n, u.hp), killed = n >= u.hp;
    count(S, byId, 'dealt', real); u.hp -= n;
    fx(S, { k: 'num', x: u.x, y: u.y - def(u).r - 8, n, look: look || 'fire' });
    if (u.hp <= 0) fall(S, u, by, tag);
    proc(S, from, u, real, el, killed);
  }
  // Musuh kalah. tag: serangan yang mengalahkannya.
  function fall(S, e, by, tag) {
    e.hp = 0; e.dead = true; S.gold += def(e).gold; S.kills++;
    fx(S, { k: 'pop', x: e.x, y: e.y, r: def(e).r });
    if (def(e).split) { const [type, n, part] = def(e).split; for (let i = 0; i < n; i++) { spawn(S, type, clamp(e.x + (i - (n - 1) / 2) * 90, LEFT + 30, RIGHT - 30), e.y); const o = S.enemies[S.enemies.length - 1]; o.hp = o.maxHp = Math.round(e.maxHp * part); } }
    if (by) {
      if (def(by).killHeal) mend(S, by, by, by.maxHp * def(by).killHeal);
      if (kit(by).kill) kit(by).kill(S, by, e, tag);
    }
    anyDeath(S);
  }
  const anyDeath = S => { for (const h of S.heroes) if (!h.ko && kit(h).anyDeath) kit(h).anyDeath(S, h); };
  // Karakter kehabisan HP. Semua tumpukan "sampai mati" hilang di sini.
  function knock(S, u) {
    fx(S, { k: 'pop', x: u.x, y: u.y, r: 14 });
    u.fx = (u.fx || []).filter(f => f.k === 'gateCost'); calm(u);
    u.grown = null; u.commands = u.eaten = u.reaped = 0; syncHp(u);
    u.hp = 0; u.ko = 1; u.paid = 0; u.retreat = false; u.target = 0; u.act = 'Knocked out';
    anyDeath(S);
  }
  // Menghentikan semua skill yang sedang berjalan pada karakter ini.
  function calm(h) { h.guard = h.orbit = h.drain = h.shield = h.rampage = h.spikes = h.beam = h.auras = null; h.hide = h.into = h.rise = h.channel = h.away = 0; h.k = {}; }
  // HP yang hilang (bagian dari HP maksimal) dihitung untuk skill "every N% HP lost".
  const lose = (S, h, part) => { if (kit(h).lost) kit(h).lost(S, h, part); };
  const drink = (S, h, n) => { if (n > 0 && !h.ko && h.hp > 0) gain(S, h, n * (def(h).healTaken || 1), h.id); };
  function gain(S, u, n, byId) { const was = u.hp; u.hp = Math.min(u.maxHp, u.hp + n); count(S, byId, 'healed', u.hp - was); }
  // h menyembuhkan u sebanyak n HP.
  function mend(S, h, u, n, quiet) {
    if (u.ko || u.hp >= u.maxHp) return;
    n *= (1 + (def(h).healing || 0)) * (def(u).healTaken || 1);
    gain(S, u, n, h.id);
    if (!quiet) fx(S, { k: 'heal', x: u.x, y: u.y - 40, n: Math.max(1, Math.round(n)) });
  }
  // HP Regen per detik. Regen Boost hilang saat kena dmg dan kembali setelah boostDelay detik.
  const regen = h => h.maxHp * def(h).regen * (1 + plus(h, 'regen')) * ((h.sinceHurt ?? 99) >= def(h).boostDelay ? NUMBERS.all.regenBoost : 1);

  // Tumpukan yang bertambah setiap kali dipicu, sampai max.
  function stack(u, id, k, per, max, secs, keep) {
    const old = (u.fx || []).find(f => f.id === id && f.k === k), v = (old ? old.v : 0) + per, most = max * per;
    addEffect(u, { k, v: Math.abs(v) > Math.abs(most) ? most : v, t: secs, id, ...(keep && { keep: true }) });
  }

  // ---- Panggilan: klon, ghoul, tanaman, dan lainnya ----
  // part = bagian HP dan atk pemiliknya (hpPart dan atkPart untuk angka yang berbeda). Aspd, crit, dodge, dan kecepatan sama dengan pemiliknya.
  // ghost: melayang dan melukai di sekitarnya. hidden: tidak bisa diserang. fixed: diam di tempat. secs = FOREVER: sampai mati, juga antar gelombang.
  const FOREVER = 1e9;
  const mine = (S, h, kind) => S.minions.filter(m => m.own === h.id && m.kind === kind && !m.ko).length;
  function summon(S, h, kind, part, secs, x, y, { hpPart = part, atkPart = part, ...more } = {}) {
    const d = def(h), hp = Math.max(1, Math.round(h.maxHp * hpPart));
    const stat = { name: kind, hp, dmg: d.dmg * atkPart, aspd: d.aspd, dodge: d.dodge, crit: d.crit, critDmg: d.critDmg, taken: d.taken, armor: 0, lifesteal: 0, speed: d.speed, reach: d.reach || 30, pull: 1, ...more };
    x = clamp(x, LEFT + 14, RIGHT - 14); y = clamp(y, TOP + 20, GATE - 10);
    const m = { id: S.id++, type: isRange(h.type) ? 'pemburu' : h.type, kind, sub: h.sub, own: h.id, stat, skills: {}, timers: {}, x, y, px: x, py: y, hp, maxHp: hp, t: secs, cool: 0.3, ko: 0, retreat: false, target: 0, act: '', face: h.face, swing: 0, hurt: 0, walk: 0, next: 0.5 };
    S.minions.push(m);
    fx(S, { k: 'puff', x, y: y - 14 });
    return m;
  }
  // slain: dikalahkan atau dikorbankan, bukan habis waktu.
  function endMinion(S, m, slain) {
    if (m.ko) return;
    m.ko = 1; m.hp = 0; fx(S, { k: 'puff', x: m.x, y: m.y - 14 });
    const h = owner(S, m.own);
    if (h && kit(h).minionEnd) kit(h).minionEnd(S, h, m, slain);
    if (slain) anyDeath(S);
  }
  const units = S => (S.minions.length ? S.heroes.concat(S.minions) : S.heroes);
  const exposed = u => !u.ko && !(u.hide > 0) && !(u.stat && (u.stat.ghost || u.stat.hidden)) && !(plus(u, 'stealth') > 0); // bisa dijadikan sasaran musuh
  function minionStep(S, m, live, dt) {
    m.t -= dt;
    if (m.t <= 0) return endMinion(S, m, false);
    tickEffects(m, dt); m.cool -= dt * mult(m, 'aspd'); m.swing = Math.max(0, m.swing - dt); m.hurt = Math.max(0, m.hurt - dt);
    if (m.shield && (m.shield.t -= dt) <= 0) m.shield = null;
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
    else if (m.cool <= 0) {
      m.cool = 1 / d.aspd; m.swing = 0.25; hit(S, e, attack(m, d.dmg));
      const h = owner(S, m.own);
      if (h && kit(h).minionHit) kit(h).minionHit(S, h, m, e);
    }
  }

  // ---- Alat untuk aturan skill di src/kits/ ----
  const skillCount = h => Object.values(h.skills || {}).reduce((a, b) => a + b, 0);
  const around = (S, at, r) => S.enemies.filter(e => e.hp > 0 && e.y > TOP && Math.hypot(e.x - at.x, e.y - at.y) <= r);
  const seenBy = (S, h) => inRange(h, def(h), S.enemies.filter(e => e.hp > 0));
  const allies = (S, h) => S.heroes.filter(o => o !== h && !o.ko && !(o.hide > 0));
  const pick = (S, list) => list[Math.floor(rand(S) * list.length)];
  const popup = (S, h, id) => { (h.casts = h.casts || {})[id] = (h.casts[id] || 0) + 1; fx(S, { k: 'skill', x: h.x, y: h.y - 70, name: tree(h).byId[id].name.replace(/ \(.*/, '') }); };
  // Dmg skill: part = bagian atk, hp = bagian HP maksimal, regen = berapa detik HP Regen, flat = angka tetap.
  // Skill tidak bisa crit kecuali disebut (crit) atau punya skillCrit (bagian dari crit biasa).
  const power = (h, part, o = {}) => def(h).dmg * part * mult(h, 'atk') + h.maxHp * (o.hp || 0) + (o.regen ? regen(h) * o.regen : 0) + (o.flat || 0);
  function skill(h, part, { hp, regen: secs, flat, crit, ...more } = {}) {
    const a = attack(h, 0, { inflict: null, basic: false, ...more }), c = crit ? 1 : def(h).skillCrit;
    a.dmg = power(h, part, { hp, regen: secs, flat }) * (more.spell ? 1 + plus(h, 'spell') : 1);
    a.crit *= c; a.critDmg = 1 + (a.critDmg - 1) * c;
    return a;
  }
  function line(S, h, to, a, { low, ...more } = {}) { // terbang lurus dan menembus
    const y = h.y - (low ? 8 : 24), ang = typeof to === 'number' ? to : Math.atan2(to.y - y, to.x - h.x);
    S.shots.push({ x: h.x, y, dx: Math.cos(ang), dy: Math.sin(ang), a, seen: [], ...more });
    return ang;
  }
  // Dmg area di sekitar titik at; mengembalikan musuh yang kena.
  function strike(S, h, at, r, a, { quiet, col, inflict, stun } = {}) {
    const list = around(S, at, r);
    if (!quiet && (list.length || col)) fx(S, { k: 'boom', x: at.x, y: at.y - 6, r, col });
    for (const e of list) {
      hit(S, e, a);
      if (e.hp <= 0) continue;
      for (const [k, v, t] of inflict || []) addEffect(e, { k, v, t });
      if (stun && rand(S) < stun[0]) addEffect(e, { k: 'stun', v: -1, t: stun[1] });
    }
    return list;
  }
  const ground = S => S.enemies.filter(e => e.hp > 0 && e.y > 10 && !ENEMIES[e.type].fly);
  function jump(S, h, x, y) {
    fx(S, { k: 'puff', x: h.x, y: h.y - 14 });
    h.x = clamp(x, LEFT + 12, RIGHT - 12); h.y = clamp(y, limit(h.type), GATE - 20);
    fx(S, { k: 'puff', x: h.x, y: h.y - 14 });
  }
  const T = {
    NUMBERS, GATE, FOREVER, rand, dist, def, isRange, fx, hit, scorch, attack, skill, line, strike, around, ground, allies, mend, regen, stack, summon, mine, endMinion, knock, lose, pick, popup, skillCount, seen: seenBy,
    of: h => ({ L: h.skills, k: h.k }),
    dps: power,
    best: (list, score) => best(list, score),
    engaged: (h, e) => engaged(h, e),
    chance: (S, p) => rand(S) < p,
    shuffle: (S, list) => list.map(o => [rand(S), o]).sort((a, b) => a[0] - b[0]).map(p => p[1]),
    // Berapa cepat aspd dibanding dasar kelasnya: 0.5 = +50%.
    haste: h => Math.max(0, mult(h, 'aspd') - 1 + def(h).aspdUp),
    pay(S, h, part) { const n = Math.min(h.hp - 1, h.maxHp * part); if (n > 0) { h.hp -= n; lose(S, h, n / h.maxHp); } },
    wound(S, u, n) { n = Math.min(u.hp - 1, n); if (n > 0) { u.hp -= n; u.hurt = 0.2; lose(S, u, n / u.maxHp); } },
    slay(S, h, e) { if (e.hp > 0) { count(S, h.id, 'dealt', e.hp); fx(S, { k: 'num', x: e.x, y: e.y - 20, n: Math.round(e.hp), crit: true }); fall(S, e, h, 'slay'); } },
    // Skill dengan cooldown: fn mengembalikan true kalau jadi dipakai; kalau tidak, cooldown-nya tidak terpakai.
    cd(S, h, id, secs, fn, quiet) {
      if (h.timers[id] > 0 || h.hide > 0 || h.ko || h.channel > 0 || stunned(h) || !fn()) return;
      h.timers[id] = secs; if (!quiet) popup(S, h, id);
    },
    every(h, key, n) { const c = (h.k.n = h.k.n || {}); c[key] = (c[key] || 0) + 1; if (c[key] < n) return false; c[key] = 0; return true; },
    later(h, t, what, data) { (h.k.later = h.k.later || []).push({ ...data, t, do: what }); },
    effect: (u, k, v, t, by) => addEffect(u, { k, v, t, ...(by && { by }) }), // by: pemberi, untuk tracker
    keep: (u, id, k, per, max = 1e6) => stack(u, id, k, per, max, FOREVER, true),
    chill(e, secs) { for (const k of ['speed', 'aspd']) addEffect(e, { k, v: -NUMBERS.all.chill, t: secs }); },
    cleanse(u) { u.fx = (u.fx || []).filter(f => isBuff(f) || f.keep); },
    grow(h, part, flat = 0) { h.grown = h.grown || { part: 0, flat: 0 }; h.grown.part += part; h.grown.flat += flat; syncHp(h, true); },
    guard(u, left, t) { u.guard = { left, t }; },
    shield(u, n, t) { u.shield = { n: Math.max(u.shield ? u.shield.n : 0, Math.round(n)), t }; },
    aura(u, o) { (u.auras = u.auras || []).push({ by: u.id, next: 0.1, ...o }); },
    vanish(S, h, secs) { h.fx = (h.fx || []).filter(f => f.keep); calm(h); h.hp = 1; h.target = 0; h.retreat = false; h.hide = secs; h.rise = 1; },
    fire: (h, secs) => ({ t: secs, dps: power(h, NUMBERS.all.ignite), by: h.id }),
    ignite(h, e, secs) { e.burn = { ...T.fire(h, secs), next: 0.5 }; },
    poison(h, e, secs) { e.poison = { t: secs, dps: power(h, NUMBERS.all.poison), by: h.id, next: 0.5 }; },
    zone(S, o) { (S.fires = S.fires || []).push({ next: 0.1, ...o }); return true; },
    arrow(S, h, e, a, more) { S.shots.push({ k: 'panah', x: h.x, y: h.y - 24, to: e.id, tx: e.x, ty: e.y, a, v: 480, ...more }); },
    bolt(S, h, e, a, more) { if (e) S.shots.push({ k: 'sihir', x: h.x, y: h.y - 30, to: e.id, tx: e.x, ty: e.y, a, v: 340, ...more }); },
    // Beberapa peluru lurus menyebar di sekitar arah sasaran.
    volley(S, h, foe, count, a, more) { const ang = Math.atan2(foe.y - h.y + (more.low ? 8 : 24), foe.x - h.x); for (let i = 0; i < count; i++) line(S, h, ang + Math.ceil(i / 2) * (i % 2 ? 0.17 : -0.17), a, more); },
    // n sasaran terdepan; diulang kalau musuhnya kurang.
    spread(S, h, n) { const list = seenBy(S, h).sort((a, b) => b.y - a.y).slice(0, n); return list.length ? Array.from({ length: n }, (_, i) => list[i % list.length]) : []; },
    // Sasaran yang saling berjauhan, dimulai dari first.
    apart(list, first, count, gap) {
      const out = first ? [first] : [];
      for (const e of list) if (out.length < count && out.every(o => dist(o, e) > gap)) out.push(e);
      for (const e of list) if (out.length < count && !out.includes(e)) out.push(e);
      return out;
    },
    nearest: (S, h, r) => best(r ? around(S, h, r) : seenBy(S, h), e => -dist(e, h)),
    dense: (S, h, r) => best(seenBy(S, h), e => around(S, e, r).length * 1000 + e.y),
    crowd: (S, h, r) => best(ground(S).filter(e => engaged(h, e)), e => around(S, e, r).length * 1000 + e.y),
    lowest: (S, h, self, ok = () => true) => best((self ? [h] : []).concat(allies(S, h)).filter(o => !o.ko && ok(o)), o => -o.hp / o.maxHp),
    strongest: (S, h) => best(allies(S, h), o => def(o).dmg * def(o).aspd * def(o).targets),
    jump,
    blink(S, h, e) { jump(S, h, e.x + (h.x < e.x ? -1 : 1) * 26, e.y + 4); h.target = e.id; faceTo(h, e); }, // ke samping musuh
    // Bertukar tempat dengan teman. Karakter jarak jauh kembali ke panggungnya setelah 5 detik.
    swap(S, h, u) { const p = { x: h.x, y: h.y }; for (const [a, at] of [[h, { x: u.x, y: u.y }], [u, p]]) { a.x = at.x; a.y = at.y; if (isRange(a.type)) a.away = 5; fx(S, { k: 'puff', x: a.x, y: a.y - 14 }); } },
    chain(S, h, from, first, count, a) {
      const pts = [[from.x, from.y - 10]], done = first ? [first] : [];
      let at = from;
      for (let i = 0; i < count; i++) {
        const e = best(S.enemies.filter(o => o.hp > 0 && !done.includes(o) && dist(o, at) <= 130), o => -dist(o, at));
        if (!e) break;
        done.push(e); at = { x: e.x, y: e.y }; pts.push([e.x, e.y - 10]); hit(S, e, a);
      }
      if (pts.length > 1) fx(S, { k: 'bolt', x: from.x, y: from.y, pts, col: '#ffe66b' });
    },
  };
  for (const add of KIT_FILES) Object.assign(KITS, add(T));

  // Skill yang sedang berjalan. true berarti karakter tidak bertindak sendiri saat ini.
  function busy(S, h, dt) {
    if (h.guard && ((h.guard.t -= dt) <= 0 || h.guard.left <= 0)) h.guard = null;
    if (h.orbit) {
      const o = h.orbit; o.t -= dt; o.next -= dt;
      if (o.next <= 0) { o.next += 0.5; for (const e of around(S, h, o.r)) scorch(S, e, o.dps / 2, h.id, 'blade', o.leech); }
      if (o.t <= 0) h.orbit = null;
    }
    if (h.auras) {
      for (const o of h.auras) if ((o.t -= dt) > 0 && (o.next -= dt) <= 0) { o.next += 0.5; for (const e of around(S, h, o.r)) scorch(S, e, o.dps / 2, o.by, o.look); }
      h.auras = h.auras.filter(o => o.t > 0);
      if (!h.auras.length) h.auras = null;
    }
    if (h.drain) {
      const q = h.drain; q.t -= dt; q.next -= dt;
      if (q.next <= 0) { q.next += 0.5; for (const e of S.enemies) if (q.ids.includes(e.id)) scorch(S, e, q.dps / 2, h.id, 'soul', q.heal, q.tag); }
      if (q.t <= 0) h.drain = null;
    }
    if (h.shield && (h.shield.t -= dt) <= 0) h.shield = null;
    if (h.spikes && (h.spikes.t -= dt) <= 0) h.spikes = null;
    if (h.rampage && (h.rampage.t -= dt) <= 0) h.rampage = null;
    if (h.away > 0 && (h.away -= dt) <= 0) jump(S, h, h.px, h.py);
    for (const j of h.k.later || []) if ((j.t -= dt) <= 0) kit(h).later(S, h, j);
    if (h.k.later) h.k.later = h.k.later.filter(j => j.t > 0);
    if (h.channel > 0) { h.channel -= dt; h.act = 'Channeling'; if (!(h.hide > 0)) return true; }
    if (!(h.hide > 0)) { if (stunned(h)) h.act = 'Frozen'; return stunned(h); }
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
    return true;
  }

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

  // Keadaan skill aktif untuk ditampilkan: sisa cooldown, atau hitungan serangan menuju pemicunya.
  const skillStatus = h => Object.keys(h.skills || {}).map(id => tree(h).byId[id]).filter(s => s && s.active).map(s => {
    const name = s.name.replace(/ \(.*/, '');
    if (s.cooldown) return { id: s.id, name, total: s.cooldown, left: Math.max(0, h.timers[s.id] || 0) };
    if (s.every > 1) return { id: s.id, name, every: s.every, count: Math.min(s.every, (h.k?.n || {})[s.id] || 0) };
    return null;
  }).filter(Boolean);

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
  const inRange = (h, d, live) => live.filter(e => e.y > 5 && dist(h, e) <= d.range + plus(h, 'reach'));
  // Tidak ada musuh terjangkau: diam di tempat, kecuali pemain baru memindahkan posnya.
  function hold(h, d, dt) {
    h.on = false;
    if (h.march) { goHome(h, d.speed, dt); if (h.act === 'Guarding') h.march = false; }
    else h.act = 'Waiting for enemies';
  }
  const swing = (S, h, e) => { if (kit(h).swing) kit(h).swing(S, h, e); };
  function fight(S, h, e, d, dmg, dt) {
    h.target = e.id;
    if (dist(h, e) > contact(d, e)) { h.act = 'Chasing ' + ENEMIES[e.type].name; moveTo(h, e.x, e.y, d.speed, dt); return; }
    h.act = 'Fighting ' + ENEMIES[e.type].name; faceTo(h, e);
    if (h.cool <= 0) { h.cool = 1 / d.aspd; h.swing = 0.25; const a = attack(h, dmg, { tag: 'basic' }); a.dmg += h.maxHp * d.attackHp; hit(S, e, a); swing(S, h, e); }
  }

  const AI = {
    ksatria(S, h, d, dmg, live, dt) {
      if (h.rampage) { // frenzy Ghoul King: menyerang dari jauh, juga ke musuh terbang
        const list = live.filter(e => e.y > TOP && dist(e, h) <= h.rampage.range).map(e => [e.y - dist(h, e) * 0.4 + (e.held === h.id ? 40 : 0), e]).sort((a, b) => b[0] - a[0]).slice(0, h.rampage.max).map(p => p[1]), e = list[0];
        if (e) {
          h.target = e.id; h.act = 'Frenzied'; faceTo(h, e);
          if (h.cool <= 0) { const a = attack(h, dmg, { tag: 'basic' }); a.dmg += h.maxHp * h.rampage.hp; h.cool = 1 / d.aspd; h.swing = 0.25; for (const o of list) T.arrow(S, h, o, a, { k: 'bilah', red: true, v: 420 }); swing(S, h, e); }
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
      if (h.cool > 0) return;
      h.cool = 1 / d.aspd; h.swing = 0.2;
      const targets = seen.slice(0, d.targets + plus(h, 'targets'));
      if (kit(h).fire) kit(h).fire(S, h, d, targets, seen); else for (const o of targets) T.arrow(S, h, o, attack(h, dmg));
      swing(S, h, e);
    },
    penyihir(S, h, d, dmg, live, dt) {
      const seen = inRange(h, d, live);
      if (!seen.length) { h.act = 'Waiting for enemies'; if (kit(h).idle) kit(h).idle(S, h); return; }
      if (kit(h).act) kit(h).act(S, h, d, seen, dt);
      else {
        const e = best(seen, e => seen.filter(o => dist(o, e) <= HEROES.penyihir.splash).length * 100 + e.y * 0.1);
        h.target = e.id; faceTo(h, e); h.act = 'Casting at ' + ENEMIES[e.type].name;
        if (h.cool > 0) return;
        h.cool = 1 / d.aspd; h.swing = 0.35;
        if (kit(h).fire) kit(h).fire(S, h, d, [e], seen); else T.bolt(S, h, e, attack(h, dmg), { splash: d.splash });
        swing(S, h, e);
      }
      // Lindungi teman jarak dekat yang sedang bertarung dan paling banyak menarik musuh.
      const ally = best(S.heroes.filter(o => !isRange(o.type) && !o.ko && !o.retreat && o.target), o => pulledBy(S, o) * 1000 - dist(h, o));
      if (ally) addEffect(ally, d.ward);
    },
  };

  // ---- Tarikan: musuh meninggalkan jalurnya untuk menyerang karakter ----
  const pulledBy = (S, h) => S.enemies.filter(e => e.hp > 0 && e.held === h.id).length;
  const canPull = h => exposed(h) && !h.retreat;
  const stunned = e => (e.fx || []).some(f => f.k === 'stun' || f.k === 'freeze' || f.k === 'fear');
  const scared = e => (e.fx || []).some(f => f.k === 'fear');
  // Kemampuan boss, dipakai tiap `every` detik setelah masuk lapangan.
  const call = (S, e, type, n) => { for (let i = 0; i < n; i++) spawn(S, type, clamp(e.x + (i - (n - 1) / 2) * 60, LEFT + 20, RIGHT - 20), e.y + 14); };
  const nearHeroes = (S, e, r) => units(S).filter(h => exposed(h) && dist(h, e) <= r);
  const BOSS = {
    court(S, e, d) { call(S, e, 'lendir', 2); rally(S, e, d, 130); },
    slam(S, e, d) {
      const list = nearHeroes(S, e, 110); if (!list.length) return false;
      fx(S, { k: 'boom', x: e.x, y: e.y, r: 110, col: '#e8b04a' });
      for (const h of list) { hit(S, h, attack(e, d.dmg * (e.pow || 1))); if (h.hp > 0) addEffect(h, { k: 'stun', v: -1, t: 1.2 }); }
    },
    brood(S, e) { call(S, e, 'kelelawar', 3); fx(S, { k: 'boom', x: e.x, y: e.y, r: 170, col: '#b98cff' }); for (const h of nearHeroes(S, e, 170)) addEffect(h, { k: 'aspd', v: -0.3, t: 4 }); },
    barrage(S, e, d) {
      const list = nearHeroes(S, e, 480); if (!list.length) return false;
      for (const h of list) S.shots.push({ k: 'batu', x: e.x, y: e.y - 30, to: h.id, tx: h.x, ty: h.y, a: attack(e, d.dmg * (e.pow || 1) * 0.8), v: 260, foe: true });
    },
    howl(S, e, d) { call(S, e, 'pelari', 3); rally(S, e, d, 220); },
  };
  const rally = (S, e, d, r) => { for (const o of S.enemies) if (o.hp > 0 && dist(o, e) < r) addEffect(o, d.rally); };
  // Sekali masuk daerah serang, musuh tidak berlari lagi.
  const inFight = (S, e) => e.y >= ZONE_Y || e.held > 0 || S.heroes.some(h => !h.ko && dist(h, e) <= (isRange(h.type) ? def(h).range + plus(h, 'reach') : LURE));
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
  const gateCost = (h, S) => Math.max(0, def(h).gateCost + plus(h, 'gateCost')) * (S && has(S, 'medic') ? 1 - N.medic : 1);
  // Gate selalu disisakan 1 HP: hanya musuh yang bisa merobohkannya. Kalau HP gate tidak cukup, pengisian berhenti
  // sampai gelombang selesai, lalu sisanya gratis supaya karakter tidak pingsan selamanya.
  function revive(S, h, dt) {
    const rate = gateCost(h, S), spare = Math.max(0, S.base - 1);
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
    if (S.shop) return; // berhenti sampai toko ditutup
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
      h.k = h.k || {}; h.sinceHurt = (h.sinceHurt ?? 99) + dt;
      if (S.phase === 'prep') { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.5 * dt); h.retreat = h.march = h.on = false; h.fx = (h.fx || []).filter(f => f.keep); h.timers = {}; if (h.away) { h.x = h.px; h.y = h.py; } calm(h); goHome(h, d.speed, dt); continue; }
      if (!(h.hide > 0)) { gain(S, h, regen(h) * d.healTaken * dt, h.id); for (const f of h.fx || []) if (f.k === 'mend') gain(S, h, h.maxHp * f.v * dt, f.by || h.id); }
      h.on = !isRange(h.type);
      if (!busy(S, h, dt)) AI[h.type](S, h, d, d.dmg, live.filter(e => e.hp > 0), dt);
      if (kit(h).tick) kit(h).tick(S, h, dt, h.hide > 0 ? null : S.enemies.find(e => e.id === h.target && e.hp > 0));
    }

    for (const m of S.minions) if (!m.ko) minionStep(S, m, live, dt);
    S.minions = S.minions.filter(m => !m.ko);

    pull(S);

    for (const e of live) {
      if (e.hp <= 0) continue;
      const d = ENEMIES[e.type];
      tickEffects(e, dt); e.cool -= dt * mult(e, 'aspd'); e.hurt = Math.max(0, e.hurt - dt);
      const foe = e.held && !scared(e) && units(S).find(h => h.id === e.held && exposed(h));
      if (!e.near) e.near = inFight(S, e);
      const run = e.near ? 1 : RUSH, gap = foe ? dist(foe, e) : 0, hitAt = d.range || d.r + 16, y0 = e.y;
      if (scared(e)) { if (pace(e)) e.y = Math.max(TOP + 5, e.y - d.speed * 1.5 * dt); }
      else if (!foe) { e.y += d.speed * run * pace(e) * dt; e.walk += d.speed * run * pace(e) * dt * 0.25; }
      else if (gap > hitAt) {
        const s = Math.min(d.speed * pace(e) * dt, gap - hitAt + 0.5);
        e.x += (foe.x - e.x) / gap * s; e.y += (foe.y - e.y) / gap * s; e.walk += s * 0.25;
      }
      if (!d.fly) for (const f of S.fires || []) if (f.k === 'dinding' && Math.abs(e.x - f.x) <= f.r && y0 <= f.y - 8 && e.y > f.y - 8) e.y = f.y - 8; // tertahan Ice Wall
      if (d.boss && e.y > TOP && !stunned(e) && (e.summon -= dt) <= 0) e.summon = BOSS[d.act](S, e, d) === false ? 0.5 : d.every; // tidak ada sasaran: coba lagi sebentar lagi
      if (e.cool <= 0 && !stunned(e)) {
        if (d.range) { // pelempar juga menembak siapa pun yang terjangkau sambil lewat
          const h = foe && gap <= d.range + 2 ? foe : best(units(S).filter(h => exposed(h) && dist(h, e) < d.range), h => -dist(h, e));
          if (h) { e.cool = 1 / d.aspd; S.shots.push({ k: 'batu', x: e.x, y: e.y - 8, to: h.id, tx: h.x, ty: h.y, a: attack(e, d.dmg * (e.pow || 1)), v: 200, foe: true }); }
        } else if (foe && gap <= hitAt + 4) { e.cool = 1 / d.aspd; e.bite = 0.2; hit(S, foe, attack(e, d.dmg * (e.pow || 1))); }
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
      if (f.t <= 0 && f.tag) { const h = owner(S, f.by); if (h && kit(h).zoneEnd) kit(h).zoneEnd(S, h, f); }
      if (f.next > 0 || f.t <= 0) continue;
      if (f.heal) { const by = S.heroes.find(h => h.id === f.by); if (by) for (const h of S.heroes) if (exposed(h) && inZone(f, h)) mend(S, by, h, f.heal / 2, true); }
      f.next += 0.5;
      for (const e of [...live]) if (e.hp > 0 && inZone(f, e)) { scorch(S, e, f.dps / 2, f.by, f.look || (f.k === 'darah' ? 'blood' : 'fire'), 0, f.tag); if (f.pin && rand(S) < f.pin / 2) addEffect(e, { k: 'root', v: -1, t: 1 }); for (const i of f.inflict || []) addEffect(e, i); }
    }
    S.fires = (S.fires || []).filter(f => f.t > 0);

    for (const s of [...S.shots]) {
      if (s.dx != null) { // terbang lurus dan menembus musuh di jalurnya sampai keluar lapangan
        if (s.far != null) { // jangkauan terbatas; yang punya home berbalik mengejar pemiliknya
          const h = s.home && S.heroes.find(h => h.id === s.home);
          if (!s.back && (s.far -= s.v * dt) <= 0) {
            if (!h) { s.done = true; continue; }
            s.back = true; s.seen = []; if (s.a2) s.a = s.a2;
            if (kit(h).apex) kit(h).apex(S, h, s);
          }
          if (s.back) {
            const l = h ? Math.hypot(h.x - s.x, h.y - 8 - s.y) : 0;
            if (l < 10) { s.done = true; if (h && !h.ko && kit(h).home) kit(h).home(S, h, s); continue; }
            s.dx = (h.x - s.x) / l; s.dy = (h.y - 8 - s.y) / l;
          }
        }
        s.x += s.dx * s.v * dt; s.y += s.dy * s.v * dt; s.dir = Math.atan2(s.dy, s.dx);
        for (const e of live) if (e.hp > 0 && !s.seen.includes(e.id) && Math.hypot(e.x - s.x, e.y - s.y) <= ENEMIES[e.type].r + s.w) {
          s.seen.push(e.id);
          hit(S, e, s.a, s);
          if (s.burn && e.hp > 0) e.burn = { ...s.burn, next: 0.5 };
          if (s.max && s.seen.length >= s.max) { if (!s.home || s.back) s.done = true; else s.far = 0; break; }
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
        for (const e of live) if (e.hp > 0 && Math.hypot(e.x - s.tx, e.y - s.ty) <= s.splash) hit(S, e, s.a, s);
      } else if (o && s.a.dmg > 0) hit(S, o, s.a, s);
      const by = !s.foe && owner(S, s.a.by);
      if (by && kit(by).arrive) kit(by).arrive(S, by, s);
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

  const Sim = { LEFT, RIGHT, TOP, H, GATE, MAX_HEROES, MAX_SKILLS, POINT, COST, GATE_HP, gateCost, HEROES, ENEMIES, WAVES, create, step, buy, chooseSub, subsOf, subTaken, classFull, learn, blocked, price, NO_GOLD, KITS, regen, summon, skillStatus, tree, def, pullMax, skillCount, plus, sell, movePost, startWave, postOk, sellValue, spawn, refresh, pulledBy, limit, engageAt, postTop, postAt, WAVE_TIME, ZONE_Y, RUSH, isBossWave, bossAlive, dmgScale, SHOP_EVERY, Buffs, buffPool, buyBuff, closeShop, freeSlots, isRange, SLOTS, MELEE_END, mult, addEffect, isBuff, hit, attack };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sim;
  else root.Sim = Sim;
})(typeof self !== 'undefined' ? self : this);
