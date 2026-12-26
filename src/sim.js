// Logika permainan murni (tanpa DOM). State selalu berupa JSON biasa, jadi bisa
// disimpan, dimuat ulang, dan diuji di Node.
(function (root) {
  const W = 510, H = 680, GATE = 646, MAX_HEROES = 10, MAX_LEVEL = 3;
  const LURE = 85; // jarak saat musuh mulai tertarik ke karakter

  // ---- Buff dan debuff ----
  // Efek pada satu unit: { k, v, t }. v menambah pengali stat (0.25 = +25%), t sisa detik.
  //   atk   : dmg yang diberikan     (+ buff, - debuff)
  //   aspd  : kecepatan serang       (+ buff, - debuff)
  //   taken : dmg yang diterima      (- buff, + debuff)
  // Efek sejenis dan searah tidak bertumpuk: diambil yang terkuat dan waktunya diperbarui.
  // Buff dan debuff pada stat yang sama saling mengurangi.
  const isBuff = f => (f.k === 'taken' ? f.v < 0 : f.v > 0);

  // aspd: serangan per detik. dodge/crit: peluang 0..1. critDmg: pengali dmg saat crit.
  // inflict: efek pada sasaran yang kena. onCrit: efek pada diri sendiri saat crit. ward: efek pada pelindungnya.
  // pull: jumlah musuh yang bisa ditarik sekaligus. Musuh lain lewat saja menuju gerbang.
  // advance: jarak terjauh dari gerbang yang boleh didatangi. Ke samping selalu bebas.
  // Pos adalah tempat berdiri di awal gelombang.
  const HEROES = {
    ksatria: {
      name: 'Ksatria', kind: 'melee', cost: 60, hp: 220, dmg: 11, aspd: 1.25, dodge: 0.05, crit: 0.1, critDmg: 1.5,
      speed: 70, reach: 28, pull: 5, advance: 400, inflict: { k: 'atk', v: -0.25, t: 3 },
      rule: 'Tank. Mencegat musuh terdepan dalam batas majunya dan menarik paling banyak musuh.',
      skill: 'Pukulannya menurunkan atk musuh 25% selama 3 detik.',
    },
    pemburu: {
      name: 'Pemburu', kind: 'melee', cost: 90, hp: 130, dmg: 26, aspd: 1, dodge: 0.15, crit: 0.25, critDmg: 2,
      speed: 88, reach: 30, pull: 2, advance: Infinity, onCrit: { k: 'aspd', v: 0.4, t: 3 },
      rule: 'Mengejar musuh darat ber-HP terbesar di mana pun. Pulih di pos saat HP di bawah 35%.',
      skill: 'Setiap crit menaikkan aspd dirinya 40% selama 3 detik.',
    },
    pemanah: {
      name: 'Pemanah', kind: 'range', cost: 50, hp: 70, dmg: 9, aspd: 1.35, dodge: 0.2, crit: 0.2, critDmg: 1.8,
      speed: 74, range: 175, pull: 1, advance: 280, fear: 72, inflict: { k: 'aspd', v: -0.25, t: 2 },
      rule: 'Menembak musuh yang paling dekat ke gerbang. Menjauh kalau didekati.',
      skill: 'Panahnya menurunkan aspd musuh 25% selama 2 detik.',
    },
    penyihir: {
      name: 'Penyihir', kind: 'range', cost: 100, hp: 55, dmg: 21, aspd: 0.53, dodge: 0.1, crit: 0.1, critDmg: 1.5,
      speed: 58, range: 160, splash: 46, magic: true, pull: 1, advance: 210,
      inflict: { k: 'taken', v: 0.25, t: 4 }, ward: { k: 'taken', v: -0.2, t: 4 },
      rule: 'Berlindung di belakang karakter jarak dekat. Meledakkan kerumunan terpadat dan menembus zirah.',
      skill: 'Musuh yang meledak menerima dmg 25% lebih besar. Pelindungnya menerima dmg 20% lebih kecil.',
    },
  };

  const ENEMIES = {
    lendir: { name: 'Lendir', hp: 34, dmg: 6, aspd: 1, crit: 0.05, speed: 29, gold: 6, r: 12, leak: 1 },
    pelari: { name: 'Pelari', hp: 26, dmg: 5, aspd: 1.4, dodge: 0.25, crit: 0.1, speed: 60, gold: 6, r: 11, leak: 1, tip: 'Pelari sangat cepat dan sering dodge. Jaga dekat gerbang.' },
    kelelawar: { name: 'Kelelawar', hp: 30, dmg: 5, aspd: 1.2, dodge: 0.15, crit: 0.1, speed: 38, gold: 7, r: 11, leak: 1, fly: true, inflict: { k: 'aspd', v: -0.2, t: 3 }, tip: 'Kelelawar terbang, jadi kebal jarak dekat. Gigitannya menurunkan aspd.' },
    raksasa: { name: 'Raksasa', hp: 170, dmg: 24, aspd: 0.8, crit: 0.1, speed: 19, gold: 18, r: 18, leak: 3, armor: 8, inflict: { k: 'taken', v: 0.25, t: 3 }, tip: 'Raksasa berzirah. Hantamannya membuat korban menerima dmg lebih besar.' },
    pelempar: { name: 'Pelempar', hp: 48, dmg: 11, aspd: 0.6, crit: 0.1, speed: 24, gold: 10, r: 12, leak: 1, range: 130, inflict: { k: 'atk', v: -0.2, t: 3 }, tip: 'Pelempar menyerang dari jauh dan menurunkan atk. Pemburu bisa mendatanginya.' },
    raja: { name: 'Raja Lendir', hp: 2000, dmg: 45, aspd: 0.9, crit: 0.15, speed: 14, gold: 100, r: 31, leak: 20, armor: 5, rally: { k: 'atk', v: 0.3, t: 5 }, tip: 'Raja Lendir memanggil anak buah dan menaikkan atk mereka. Jangan sampai lolos!' },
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
  const hpScale = n => Math.pow(1.18, n - 1);

  // Garis batas maju tiap kelas (koordinat y; makin kecil makin jauh dari gerbang).
  const limit = type => Math.max(20, GATE - HEROES[type].advance);

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function rand(S) { // mulberry32: benih ada di state
    let t = (S.seed = (S.seed + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function stats(type, level) {
    const d = HEROES[type], m = Math.pow(1.5, level - 1);
    return { hp: Math.round(d.hp * m), dmg: Math.round(d.dmg * m) };
  }
  const upgradeCost = h => h.level >= MAX_LEVEL ? null : Math.round(HEROES[h.type].cost * (h.level === 1 ? 0.9 : 1.6) / 5) * 5;
  const sellValue = h => Math.round(h.spent * 0.6);

  function create(seed) {
    const S = { v: 2, seed: seed | 0, t: 0, id: 1, phase: 'prep', wave: 0, base: 20, gold: 80, kills: 0, heroes: [], enemies: [], shots: [], fx: [], queue: [] };
    addHero(S, 'ksatria', 255, 380, 0);
    addHero(S, 'pemanah', 255, 510, 0);
    return S;
  }

  function addHero(S, type, x, y, paid) {
    const hp = stats(type, 1).hp;
    const h = { id: S.id++, type, level: 1, spent: paid, x, y, px: x, py: y, hp, maxHp: hp, cool: 0, ko: 0, retreat: false, target: 0, act: 'Berjaga', face: 1, swing: 0, hurt: 0, walk: 0 };
    S.heroes.push(h);
    return h;
  }

  const postTop = type => Math.max(110, limit(type));
  function postOk(S, type, x, y, ignoreId) {
    return x >= 18 && x <= W - 18 && y >= postTop(type) && y <= GATE - 22 &&
      !S.heroes.some(h => h.id !== ignoreId && Math.hypot(h.px - x, h.py - y) < 26);
  }
  function buy(S, type, x, y) {
    const c = HEROES[type].cost;
    if (S.gold < c || S.heroes.length >= MAX_HEROES || !postOk(S, type, x, y)) return null;
    S.gold -= c;
    return addHero(S, type, x, y, c);
  }
  function upgrade(S, id) {
    const h = S.heroes.find(h => h.id === id), c = h && upgradeCost(h);
    if (!c || S.gold < c) return false;
    S.gold -= c; h.spent += c; h.level++;
    const m = stats(h.type, h.level).hp;
    if (!h.ko) h.hp += m - h.maxHp;
    h.maxHp = m;
    return true;
  }
  function sell(S, id) {
    const h = S.heroes.find(h => h.id === id);
    if (!h) return;
    S.gold += sellValue(h);
    S.heroes = S.heroes.filter(o => o !== h);
  }
  function movePost(S, id, x, y) {
    const h = S.heroes.find(h => h.id === id);
    if (!h || !postOk(S, h.type, x, y, id)) return false;
    h.px = x; h.py = y; h.march = true;
    return true;
  }

  function startWave(S) {
    if (S.phase !== 'prep') return false;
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
    if (S.v === 1) { // arena lama 360 x 480
      const sx = W / 360, sy = GATE / 446;
      for (const o of [...S.heroes, ...S.enemies]) { o.x *= sx; o.y *= sy; if (o.px) { o.px *= sx; o.py *= sy; } }
      S.shots = []; S.fx = []; S.v = 2;
    }
    for (const h of S.heroes) {
      const m = stats(h.type, h.level).hp;
      if (m !== h.maxHp) { h.hp = h.hp / h.maxHp * m; h.maxHp = m; }
      h.py = Math.max(h.py, postTop(h.type)); h.y = Math.max(h.y, limit(h.type));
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
  const defOf = u => HEROES[u.type] || ENEMIES[u.type];
  // Isi serangan dikunci saat dilepaskan, jadi buff yang habis saat panah melayang tetap dihitung.
  const attack = (u, dmg) => {
    const d = defOf(u);
    return { dmg: dmg * mult(u, 'atk'), crit: d.crit || 0, critDmg: d.critDmg || 1.5, magic: !!d.magic, inflict: d.inflict || null, by: u.id };
  };
  // Urutan: dodge -> crit -> zirah -> pengali dmg yang diterima.
  function hit(S, u, a) {
    const hero = !!HEROES[u.type], d = defOf(u);
    if (u.ko || u.hp <= 0) return;
    const top = u.y - (hero ? 34 : d.r * 1.2 + 8);
    if (rand(S) < (d.dodge || 0)) { fx(S, { k: 'dodge', x: u.x, y: top }); return; }
    const crit = rand(S) < a.crit;
    let n = a.dmg * (crit ? a.critDmg : 1);
    if (!a.magic) n = Math.max(2, n - (d.armor || 0));
    n = Math.max(1, Math.round(n * mult(u, 'taken')));
    u.hp -= n; u.hurt = 0.14;
    if (!hero || crit) fx(S, { k: 'num', x: u.x, y: top, n, crit, foe: hero });
    if (a.inflict) addEffect(u, a.inflict);
    if (crit) {
      const by = S.heroes.find(h => h.id === a.by);
      if (by && !by.ko && HEROES[by.type].onCrit) addEffect(by, HEROES[by.type].onCrit);
    }
    if (u.hp > 0) return;
    fx(S, { k: 'pop', x: u.x, y: u.y, r: hero ? 14 : d.r });
    if (hero) { u.hp = 0; u.ko = 10; u.retreat = false; u.target = 0; u.fx = []; u.act = 'Pingsan'; }
    else { S.gold += d.gold; S.kills++; }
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
  const goHome = (h, speed, dt) => { h.act = moveTo(h, h.px, h.py, speed, dt) ? 'Kembali ke pos' : 'Berjaga'; };

  // ---- Aturan tiap karakter ----
  const contact = (d, e) => d.reach + ENEMIES[e.type].r - 8;
  // Jarak serang kelas = batas maju + jangkauan serangan. Karakter hanya bergerak kalau ada musuh di dalamnya.
  function inReach(h, d, live) {
    const top = limit(h.type);
    return live.filter(e => d.range ? e.y > -5 && e.y >= top - d.range
      : !ENEMIES[e.type].fly && e.y > 0 && e.y >= top - contact(d, e) + 2);
  }
  // Tidak ada musuh dalam jarak serang: diam di tempat, kecuali pemain baru memindahkan posnya.
  function hold(h, d, dt) {
    h.on = false;
    if (h.march) { goHome(h, d.speed, dt); if (h.act === 'Berjaga') h.march = false; }
    else h.act = 'Menunggu musuh';
  }
  // Mendekat sampai musuh terdepan masuk jangkauan tembak.
  function seek(h, d, foes, dt) {
    const lead = best(foes, e => e.y);
    h.act = 'Mencari posisi tembak';
    moveTo(h, lead.x, lead.y + d.range - 20, d.speed, dt);
  }
  function fight(S, h, e, d, dmg, dt) {
    h.target = e.id;
    if (dist(h, e) > contact(d, e)) { h.act = 'Mengejar ' + ENEMIES[e.type].name; moveTo(h, e.x, e.y, d.speed, dt); return; }
    h.act = 'Melawan ' + ENEMIES[e.type].name; faceTo(h, e);
    if (h.cool <= 0) { h.cool = 1 / d.aspd; h.swing = 0.25; hit(S, e, attack(h, dmg)); }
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
        h.act = 'Mundur memulihkan diri';
        if (!moveTo(h, h.px, h.py, d.speed * 1.25, dt)) { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.16 * dt); h.act = 'Memulihkan diri'; }
        if (h.hp >= h.maxHp * 0.85) h.retreat = false;
        return;
      }
      const e = best(inReach(h, d, live), e => e.hp - dist(h, e) * 0.15 + (e.id === h.target ? 25 : 0));
      e ? fight(S, h, e, d, dmg, dt) : hold(h, d, dt);
    },
    pemanah(S, h, d, dmg, live, dt) {
      const seen = inReach(h, d, live);
      if (!seen.length) return hold(h, d, dt);
      const threat = best(seen.filter(e => !ENEMIES[e.type].fly && dist(h, e) < d.fear), e => -dist(h, e));
      const e = best(seen.filter(e => dist(h, e) <= d.range), e => e.y);
      if (threat) {
        // Menjauh; kalau terpojok di tepi, geser ke samping menuju tengah.
        const l = dist(h, threat) || 1, ax = (h.x - threat.x) / l, ay = (h.y - threat.y) / l;
        const tx = h.x + ax * 30, ty = h.y + ay * 30;
        const wall = tx < 14 || tx > W - 14 || ty > GATE;
        h.act = 'Menjaga jarak';
        moveTo(h, wall ? h.x + (h.x < W / 2 ? 30 : -30) : tx, wall ? h.y - 4 : ty, d.speed, dt);
      } else if (!e) seek(h, d, seen, dt);
      else h.act = 'Menembak ' + ENEMIES[e.type].name;
      if (e) {
        h.target = e.id; faceTo(h, e);
        if (h.cool <= 0) { h.cool = 1 / d.aspd; h.swing = 0.2; S.shots.push({ k: 'panah', x: h.x, y: h.y - 10, to: e.id, tx: e.x, ty: e.y, a: attack(h, dmg), v: 390 }); }
      }
    },
    penyihir(S, h, d, dmg, live, dt) {
      const seen = inReach(h, d, live);
      if (!seen.length) return hold(h, d, dt);
      const e = best(seen.filter(e => dist(h, e) <= d.range), e => seen.filter(o => dist(o, e) <= d.splash).length * 100 + e.y * 0.1);
      // Pelindung: karakter jarak dekat terdekat yang lawannya juga terjangkau penyihir ini.
      const guard = best(S.heroes.filter(o => HEROES[o.type].kind === 'melee' && !o.ko && !o.retreat && seen.some(e => e.id === o.target)), o => -dist(h, o));
      const moving = guard && moveTo(h, guard.x, Math.min(GATE - 6, guard.y + 70), d.speed, dt);
      if (moving) h.act = 'Berlindung di belakang ' + HEROES[guard.type].name;
      else if (!guard && !e) seek(h, d, seen, dt);
      else h.act = 'Bersiap';
      if (e) {
        h.target = e.id; faceTo(h, e);
        if (!moving) h.act = 'Merapal ke ' + ENEMIES[e.type].name;
        if (h.cool <= 0) {
          h.cool = 1 / d.aspd; h.swing = 0.35;
          S.shots.push({ k: 'sihir', x: h.x, y: h.y - 17, to: e.id, tx: e.x, ty: e.y, a: attack(h, dmg), v: 250, splash: d.splash });
          if (guard) addEffect(guard, d.ward);
        }
      }
    },
  };

  // ---- Tarikan: musuh meninggalkan jalurnya untuk menyerang karakter ----
  const pulledBy = (S, h) => S.enemies.filter(e => e.hp > 0 && e.held === h.id).length;
  const canPull = (h, e) => !h.ko && !h.retreat && !(ENEMIES[e.type].fly && HEROES[h.type].kind === 'melee');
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
      const h = best(S.heroes.filter(h => canPull(h, e) && dist(h, e) <= LURE && (count[h.id] || 0) < HEROES[h.type].pull),
        h => HEROES[h.type].pull * 1000 - dist(h, e));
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
      const d = HEROES[h.type];
      tickEffects(h, dt); h.cool -= dt * mult(h, 'aspd'); h.swing = Math.max(0, h.swing - dt); h.hurt = Math.max(0, h.hurt - dt);
      if (h.ko) {
        h.ko -= dt;
        if (h.ko <= 0 || S.phase === 'prep') { h.ko = 0; h.hp = h.maxHp; h.x = h.px; h.y = h.py; }
        continue;
      }
      h.target = live.some(e => e.id === h.target && e.hp > 0) ? h.target : 0;
      if (S.phase === 'prep') { h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.5 * dt); h.retreat = h.march = h.on = false; h.fx = []; goHome(h, d.speed, dt); continue; }
      h.on = true;
      AI[h.type](S, h, d, stats(h.type, h.level).dmg, live.filter(e => e.hp > 0), dt);
    }

    pull(S);

    for (const e of live) {
      if (e.hp <= 0) continue;
      const d = ENEMIES[e.type];
      tickEffects(e, dt); e.cool -= dt * mult(e, 'aspd'); e.hurt = Math.max(0, e.hurt - dt);
      const foe = e.held && S.heroes.find(h => h.id === e.held && !h.ko);
      const gap = foe ? dist(foe, e) : 0, hitAt = d.range || d.r + 16;
      if (!foe) { e.y += d.speed * dt; e.walk += d.speed * dt * 0.25; }
      else if (gap > hitAt) {
        const s = Math.min(d.speed * dt, gap - hitAt + 0.5);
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

  const Sim = { W, H, GATE, MAX_HEROES, MAX_LEVEL, HEROES, ENEMIES, WAVES, create, step, buy, upgrade, sell, movePost, startWave, postOk, stats, upgradeCost, sellValue, spawn, refresh, pulledBy, limit, postTop, mult, addEffect, isBuff, hit, attack };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sim;
  else root.Sim = Sim;
})(typeof self !== 'undefined' ? self : this);
