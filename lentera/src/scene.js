// Menggambar arena tegak: peta adventure, barisan tokoh, dan pertarungan di petak yang sama, dengan satu ukuran perbesaran.
// Satuan dunia: satu petak = 20. Tiap ruangan dipotret sekali dalam piksel layar lalu ditempel; kamera hanya menggeser tempelannya.
const Scene = (() => {
  const { canvas, shade } = Sprites;
  // Lapangan dilihat dari atas agak miring. Urutan warna: tepi, tanah, bercak, jalan, tepi jalan, rumput, pohon, jenis pohon
  const THEME = [
    ['#3f6f4a', '#5f9a58', '#6fab60', '#c9a877', '#a5855c', '#a8d67a', '#3f8a52', 'pohon'],
    ['#1f4a44', '#38705a', '#437f62', '#8a8f66', '#6b7352', '#9fd07a', '#22584a', 'pinus'],
    ['#a8683f', '#d99a58', '#e3a964', '#f0c98c', '#d0a068', '#fff0c0', '#5f9a62', 'kaktus'],
    ['#2f465c', '#4a667a', '#557488', '#7f93a0', '#62788a', '#9fd0c8', '#3a4a5c', 'mati'],
    ['#4c4258', '#6d6278', '#786d84', '#9a90a0', '#7f7488', '#a8b88a', '#8f86a0', 'tiang'],
    ['#8fb4d6', '#cfe2f2', '#dfeefa', '#b8cfe4', '#9fbcd8', '#ffffff', '#4f7f9a', 'salju'],
    ['#38202c', '#5a3438', '#66403f', '#7f5a50', '#63433f', '#ff9a4c', '#4a2a34', 'batu'],
    ['#33246a', '#5a4596', '#6853a6', '#8a78c4', '#7060ac', '#e0c0ff', '#a070e0', 'kristal'],
  ];

  const noise = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const bgs = {};
  // Tanah yang diulang ke atas saat tokoh berjalan.
  function background(hue) {
    if (bgs[hue]) return bgs[hue];
    const own = Sprites.toon('bg.' + hue); if (own) { own.wide = true; return bgs[hue] = own; } // lembar kartun: selebar arena, sudah bisa diulang
    const land = canvas(504, 300), g = land.getContext('2d');
    if (Sprites.sheets.bg) g.drawImage(Sprites.sheets.bg, hue % 2 * 504, (hue >> 1) * 376 + 152, 504, 100, 0, 0, 504, 150); // hanya tanah di tengah lembar lama
    else { g.fillStyle = THEME[hue][3]; g.fillRect(0, 0, 504, 150); for (let i = 0; i < 160; i++) { g.fillStyle = shade(THEME[hue][3], i % 3 ? -.07 : .1); g.fillRect(noise(i) * 490, noise(i + 50) * 146, 6 + noise(i + 9) * 16, 3); } }
    g.translate(0, 300); g.scale(1, -1); g.drawImage(land, 0, 0, 504, 150, 0, 0, 504, 150); // cerminan, supaya sambungannya tidak terlihat
    land.w = 252; land.h = 150; return bgs[hue] = land;
  }

  let cv, cx, lx, W = 200, H = 380, scale = 2, dpr = 1, camX = 0, camY = 0, aimed = false, time = 0, shake = 0, petHop = 0, flash = 0, flashCol = '#fff', still = false, cxHero = 0;
  let nums = [], fx = [], bits = [], queue = [], clock = 0, V = new Map(), cur = null, tiles = [];
  const glow = {}, CW = 20, CH = 20, HEAD = 58, FOOT = 98; // ukuran petak; ruang tombol di atas dan bawah dalam piksel layar
  let level = 0, slow = 0, seen = 0, spent = 0;
  // Gambar dipotret sekali dalam ukuran piksel layar, lalu ditempel satu banding satu. Memperkecil gambar besar tiap frame adalah beban terberat di HP.
  let sharps = new WeakMap();
  function sharp(img, w, h) {
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale)); if (img.width === cw && img.height === ch || !Sprites.smooth) return img;
    let m = sharps.get(img); if (!m) sharps.set(img, m = {}); const k = cw + 'x' + ch; if (m[k]) return m[k];
    const c = canvas(cw, ch), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, cw, ch); return m[k] = c;
  }
  const paste = (img, x, y, w, h) => { const m = sharp(img, w, h); if (m === img) lx.drawImage(m, x, y, w, h); else lx.drawImage(m, half(x), half(y), m.width / scale, m.height / scale); };
  // Potret pose tokoh. Pose yang sama dipakai lagi, yang paling lama tidak dipakai diganti (kanvasnya didaur ulang).
  const BOX = [80, 76, 40, 60], POSES = 120, poses = new Map(); let poseZ = 0;
  function posed(key, make) {
    const z = Math.min(scale, 4); if (z !== poseZ) { poses.clear(); poseZ = z; } let c = poses.get(key); if (c) { poses.delete(key); poses.set(key, c); return c; }
    if (poses.size >= POSES) { const old = poses.keys().next().value; c = poses.get(old); poses.delete(old); } else c = canvas(Math.ceil(BOX[0] * z), Math.ceil(BOX[1] * z));
    const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'medium'; g.setTransform(z, 0, 0, z, BOX[2] * z, BOX[3] * z); make(g); poses.set(key, c); return c;
  }
  // Kalau HP tetap berat, ketajaman arena diturunkan bertahap. Diukur dari jarak antar frame selama arena tampil.
  const SHARP = [2, 1.6, 1.25]; let before = 0, fixed = false, rate2 = '', worst = 0;
  function pace(real) {
    if (real > .25) return; seen += real; spent++; worst = Math.max(worst, real); if (seen < 2) return; const ms = seen / spent * 1000; rate2 = Math.round(1000 / ms) + ' fps, worst ' + Math.round(worst * 1000) + ' ms, ' + cv.width + ' px'; worst = 0; seen = spent = 0; slow = ms > 21 ? slow + 1 : 0; if (fixed) return;
    if (before && slow) { if (Math.abs(ms - before) < 1.2) { level--; fixed = true; before = 0; size(); return; } before = 0; } // tidak menolong (misalnya mode hemat baterai): kembalikan
    if (slow >= 2 && level < SHARP.length - 1) { before = ms; level++; slow = 0; size(); }
  }
  function light(r, col) { return glow[r + col] || (glow[r + col] = (() => { const c = canvas(r * 2, r * 2), g = c.getContext('2d'); for (let k = 4; k > 0; k--) { g.fillStyle = col; g.globalAlpha = .075; const q = r * k / 4; for (let y = -q; y < q; y++) { const w = Math.round(Math.sqrt(q * q - y * y)); g.fillRect(r - w, Math.round(r + y), w * 2, 1); } } return c; })()); }
  function roomOf(B, v) { return B.map.foes.find(f => f.group === v.u.group).room.id; }
  function init(el) { cv = el; cx = lx = cv.getContext('2d', { alpha: false }); still = matchMedia('(prefers-reduced-motion: reduce)').matches; size(); addEventListener('resize', size); }
  function size() {
    const r = cv.getBoundingClientRect(); if (!r.width) return; dpr = Math.min(SHARP[level], devicePixelRatio || 1); sharps = new WeakMap(); blocks.clear(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    scale = Math.round(Math.max(26, Math.min(r.width / 10, (r.height - HEAD - FOOT) / 15.2)) * dpr) / CW; W = cv.width / scale; H = cv.height / scale; aimed = false; // sekitar 10 petak selebar layar; satu petak selalu bulat dalam piksel
  }
  const say = (x, y, text, col, big) => { if (nums.length > 40) nums.shift(); const pile = nums.filter(n => n.t < .25 && Math.abs(n.x - x) < 12).length; nums.push({ x, y: y - pile * 6, text, col, big, t: 0, vx: (Math.random() - .5) * 8 }); };
  const spark = (x, y, col, n, sp = 40) => { for (let i = 0; i < n && bits.length < 160; i++) { const a = Math.random() * 7, v = sp * (.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, col, t: .3 + Math.random() * .35 }); } };
  const cellX = (c, s = 1) => (c + s / 2) * CW, cellY = (r, s = 1) => (r + s) * CH - 3;

  // Layar menyimpan salinan tiap petarung (V), yang berubah tepat saat kejadiannya tampil. Aturan sudah lebih dulu selesai di Battle.
  const view = (B, u) => ({ u, x: cellX(u.c, u.s), y: cellY(u.r, u.s), fx: 0, fy: 0, mt: 1, md: 1, hp: u.hp, max: Battle.top(u), sh: u.shield, hurt: 0, swing: 0, dir: 0, gone: false });
  function reset(B) { if (!cur || cur.map !== B.map) blocks.clear(); cur = B; V = new Map([...B.team, ...Battle.waiting(B), ...B.foes, ...B.sums].map(u => [u.id, view(B, u)])); queue = []; clock = 0; nums = []; fx = []; tiles = []; cutin = null; aimed = false; dark = B.map.rooms.map(r => B.seen.has(r.id) ? 0 : 1); }
  function events(B) { if (cur !== B) reset(B); for (const e of B.ev) { if (e.e === 'turn') { if (queue.length) flushTo(B, Infinity); clock = 0; } queue.push(e); } }
  let show = String;
  function flushTo(B, t) { queue = queue.filter(e => { if ((e.at || 0) > t) return true; play(B, e); return false; }); }
  // Cara gambar awal bergerak dan apakah gambarnya berdiri di tanah (1). 'panggil' muncul di depan tokoh.
  const CARA = Object.fromEntries(Object.entries({
    terbang0: 'apibola tikam bulan tombak rantai tpetir surya', terbang1: 'pusaran lumut badai wabah', jatuh0: 'percik', jatuh1: 'bara palu hukuman bintang',
    tempat0: 'tebas hantam napas dinding sumpah fokus darah berkat seribu titah musim', tempat1: 'pakues embun angin mataair amuk gempa cahaya lingkar restu benteng', panggil0: 'nagaroh', panggil1: 'rimba golem',
  }).flatMap(([k, v]) => v.split(' ').map(id => [id, [k.slice(0, -1), +k.slice(-1)]]))), AIM = new Set(['apibola', 'tikam', 'tombak']);
  // Efek dari kode (vfx.js) dipakai bersama gambar kartun. Satu petak = VFX.T satuan.
  const coded = id => Sprites.smooth && typeof VFX !== 'undefined' && VFX.FX[id];
  // Bila banyak sasaran, efeknya digambar sekali ke lembar bantu lalu ditempel ke tiap sasaran (g), supaya ringan di HP.
  const drawCode = (f, z) => {
    const k = CW / VFX.T * f.z, S = { x: (f.from.x - f.x) / k, y: (f.from.y - f.y) / k, tx: 0, ty: 0, arah: f.arah === 'kiri' && f.flip ? 'kanan' : f.arah, musuh: f.musuh }, o = { pal: f.pal, skip: (kind, l) => kind === 'angka' || (l.at || 'diri') !== f.at }; if (f.at === 'diri') S.x = S.y = 0; else if (f.flip) S.x = -S.x;
    if (f.g) { const R = CW * 2.6 * f.z, n = Math.ceil(R * 2 * scale), m = Math.ceil(n * .6), b = f.g[z] || (f.g[z] = { c: canvas(m, m), t: -1 }), tick = Math.floor(f.t * 30); if (b.t !== tick) { b.t = tick; const q = b.c.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, m, m); q.setTransform(k * scale * .6, 0, 0, k * scale * .6, m / 2, m / 2); VFX.draw(q, f.code, f.t, S, z, o); } lx.drawImage(b.c, f.x - n / scale / 2, f.y - n / scale / 2, n / scale, n / scale); return; }
    lx.save(); lx.translate(f.x, f.y); lx.scale(f.flip ? -k : k, k); VFX.draw(lx, f.code, f.t, S, z, o); lx.restore();
  };
  const STATE = new Set(['asura', 'bayang', 'tebal', 'segar', 'mantel', 'siluman']); // buff yang mengubah jalannya pertarungan ikut diberi nama
  const act = (v, name) => { v.act = name; v.at = 0; };
  const color = (e) => Battle.mine(e) ? '#ff7f8c' : e.k === 'racun' ? '#b9e65a' : Data.ELEM[e.el] ? Data.ELEM[e.el].col : '#fff';
  // Tokoh hanya digambar menghadap kiri atau kanan; ke atas dan bawah badannya ikut maju ke arah sasaran.
  const aim = (a, t) => { const x = t.x - a.x, y = t.y - a.y; a.dir = a.face = Math.abs(x) > 4 ? Math.sign(x) : a.face || (ours(a) ? 1 : -1); a.tx = Math.abs(x) >= Math.abs(y) ? Math.sign(x) : 0; a.ty = a.tx ? 0 : Math.sign(y); };
  // Tokoh kartun selalu menghadap pemain; punggungnya hanya terlihat selama gerakan ke atas ('.atas') yang memang membutuhkannya.
  const ours = v => v.u.id < 10, back = a => ours(a) && Sprites.smooth && a.act && a.act.endsWith('.atas') && a.at < Rig.CLIPS[a.act].d;
  // Tokoh dicerminkan bila menghadap kiri; gambar punggung aslinya menghadap kiri atas, jadi kebalikannya. Efek ke atas dan bawah ikut dicerminkan supaya keluar dari tangan yang benar.
  const cermin = (a, arah) => ours(a) && (arah === 'atas' ? a.dir > 0 : a.dir < 0), tegak = arah => arah === 'atas' || arah === 'bawah';
  const arahKe = (a, t) => { const x = t.x - a.x, y = t.y - a.y; return Math.abs(y) > Math.abs(x) ? y < 0 ? 'atas' : 'bawah' : x < 0 ? 'kiri' : 'kanan'; };
  function play(B, e) {
    if (e.e === 'spawn') { const n = view(B, e.u); n.x = cellX(e.c, e.u.s); n.y = cellY(e.r, e.u.s); n.hp = e.hp; V.set(e.id, n); spark(n.x, n.y - 8, Battle.mine(e) ? '#a8d67a' : '#d3a0ff', 12, 45); fx.push({ k: 'ring', x: n.x, y: n.y + 5, col: Battle.mine(e) ? '#ffe98a' : '#d3a0ff', t: 0, d: .35 }); return; }
    if (e.e === 'fire') { for (const [c, r] of e.cells) spark(cellX(c), cellY(r) - 4, '#ff9d5c', 2, 30); return; }
    if (e.e === 'open') { spark(cellX(e.c), cellY(e.r) - 8, '#ffd76a', 14, 50); if (e.k === 'kuil') flash = .12, flashCol = '#ffd76a'; return; }
    const v = V.get(e.id), H0 = v && ours(v) ? v : null, me = !!H0, size = v ? (v.u.s > 1 ? 46 : 22) : 0;
    if (e.e === 'move') { if (!v) return; const x = cellX(e.c, v.u.s), y = cellY(e.r, v.u.s), p = pos(v); v.fx = p.x - x; v.fy = p.y - y; if (Math.abs(p.x - x) > 2) v.face = Math.sign(x - p.x); v.x = x; v.y = y; v.mt = 0; v.md = e.d; v.leap = e.leap || 0; v.even = e.walk || 0; }
    else if (e.e === 'attack') { const a = V.get(e.id), t = V.get(e.to); if (!a || !t) return; a.swing = 1; aim(a, t); const biasa = coded('tebasBiasa') && VFX.BIASA[me ? a.u.cls : e.far ? 'musuhJauh' : 'musuh']; const col = me ? Sprites.LOOK[a.u.cls].wc : '#d3a0ff'; if (me) act(a, Rig.arah(e.far ? 'tembakBiasa' : biasa ? biasa[0] : 'tebasBiasa', t.x - a.x, t.y - a.y));
      if (biasa) { // serangan biasa bergaya kartun: ayunan di penyerang, benturan atau peluru di sasaran
        const [code, pal] = biasa, arah = arahKe(a, t), n = { code, pal, arah, musuh: me ? 0 : 1, from: a, t: me ? 0 : .08, d: VFX.FX[code].d }, mundur = !me || !/^t(ebas|usuk)/.test(code) || tegak(arah) ? 0 : a.dir * (code === 'tusukBiasa' ? 9 : 6);
        fx.push({ ...n, at: 'diri', flip: tegak(arah) && cermin(a, arah), x: a.x - mundur, y: a.y, z: a.u.s > 1 ? 1.8 : 1 }, { ...n, at: 'sasaran', flip: tegak(arah) && cermin(a, arah), x: t.x, y: t.y - (t.u.s > 1 ? 16 : 7), z: t.u.s > 1 ? 1.8 : 1 });
      } else if (e.far) fx.push({ k: 'shot', x: a.x + a.dir * 9, y: a.y - 11, x2: t.x, y2: t.y - 9, col, t: me ? -.08 : 0, d: .14 }); else if (me) fx.push({ k: 'slash', x: t.x - 4, y: t.y - 9, col, t: -.1, d: .16 }); else fx.push({ k: 'slash', x: t.x + 4, y: t.y - 9, col: '#ffb0b8', t: 0, d: .16 }); }
    else if (e.e === 'skill') {
      if (!H0) return; const K = Data.SKILLS[e.sk], sk = K.look, col = Data.ELEM[e.el].col; H0.swing = 1; const list = e.to.map(id => V.get(id)).filter(Boolean); H0.ty = 0; if (list[0]) aim(H0, list[0]); else H0.dir = H0.face || 1; say(H0.x, H0.y + 17, K.name, col, true);
      act(H0, list[0] ? Rig.arah(sk, list[0].x - H0.x, list[0].y - H0.y) : sk); const own = Sprites.vfx(sk), self = !list.length, [how, base] = CARA[sk], wide = 1.1, flip = H0.dir < 0;
      // Gambar awal terbang, jatuh, atau tumbuh di sasaran; gambar benturan muncul bersama angka damage. Efek milik tokoh sendiri digambar di belakangnya.
      const code = coded(sk); if (code) { const arah = list[0] && arahKe(H0, list[0]); fx.push({ code: sk, pal: e.el, arah, at: 'diri', x: H0.x, y: H0.y, from: H0, z: 1, flip: cermin(H0, arah), t: 0, d: code.d }); const g = list.length > 2 && list.every(o => o.u.s === list[0].u.s) && !code.L.some(l => l[3].dari || l[2] === 'peluru') ? {} : null; for (const o of list) { tiles.push({ c: o.u.c, r: o.u.r, s: o.u.s, col, t: .6 }); fx.push({ code: sk, pal: e.el, arah, at: 'sasaran', flip: tegak(arah) && cermin(H0, arah), x: o.x, y: o.y - (o.u.s > 1 ? 16 : 7), from: H0, g, z: o.u.s > 1 ? 1.8 : list.length > 4 ? .85 : 1, t: 0, d: code.d }); } }
      for (const o of code ? [] : self ? [H0] : list) {
        tiles.push({ c: o.u.c, r: o.u.r, s: o.u.s, col, t: .6 }); if (!own) { fx.push({ k: K.icon, x: o.x, y: o.y, col, t: .1 - Rig.HIT, d: .5 }); continue; }
        const [im, im2] = own, z = wide * (o.u.s > 1 ? 1.9 : 1), x = o.x + (how === 'panggil' ? 13 * H0.dir : 0), y = i => base ? o.y + 3 - i.h * z / 2 : o.y - 10, fly = how === 'terbang' && !self, from = fly ? [H0.x + H0.dir * 12, H0.y - 11] : how === 'jatuh' ? [x - 14 * H0.dir, y(im) - 34] : [x, y(im)];
        const rot = fly && AIM.has(sk) ? Math.atan2(y(im) - from[1], Math.abs(x - from[0])) : 0;
        fx.push({ im, x: from[0], y: from[1], x2: x, y2: y(im), flip, z, back: self, rot, t: -.1, d: Rig.HIT - .12 }, { im: im2, x, y: y(im2), x2: x, y2: y(im2) - (self && !base ? 5 : 0), base, rot: sk === 'apibola' ? 0 : rot, flip, z, hit: true, back: self, t: .02 - Rig.HIT, d: self ? .62 : .46 });
      }
      if (!e.ally && !e.again && list.length > 2 && K.rar === 4 && !still) { flash = code ? .1 : .22; flashCol = col; shake = Math.max(shake, 1.6); }
    }
    else if (e.e === 'hit') {
      if (!v) return; v.hp = e.hp; v.sh = e.sh; v.max = e.max || v.max; v.hurt = .16; if (me && e.kind !== 'dot' && !(v.act && Rig.CLIPS[v.act] && v.at < Rig.CLIPS[v.act].d)) act(v, e.block ? 'tangkis' : 'kena'); const y = v.y - size, tail = e.weak ? '!' : ''; const big = e.crit || e.kind === 'slam';
      say(v.x, y, (e.block ? 'Block ' : '') + show(e.v) + tail, e.block ? '#b9c9e8' : e.crit ? '#ffd24a' : color(e), big || e.weak); spark(v.x, v.y - 8, color(e), e.arc ? 9 : e.crit ? 7 : 3); if (e.arc) fx.push({ k: 'bolt', x: v.x, y: v.y - 6, col: '#ffe45e', t: 0, d: .22 }); if (e.kind === 'counter' && !me) fx.push({ k: 'shield', x: v.x, y: v.y, col: '#ffe98a', t: 0, d: .3 }); if (big && !still) shake = Math.max(shake, e.kind === 'slam' ? 3 : 1);
    }
    else if (e.e === 'miss') { if (v) { say(v.x, v.y - size, e.t || 'Miss', '#cfc8ee'); if (!me) { v.fx = 5; v.mt = 0; v.md = .2; } else act(v, 'menghindar'); } }
    else if (e.e === 'kill') { if (!v) return; v.gone = true; v.hp = 0; spark(v.x, v.y - 7, '#ffe6b0', e.boss ? 30 : 8, 60); fx.push({ k: 'coin', x: v.x, y: v.y - 6, t: 0, d: .6 }); if (e.boss && !still) shake = 3; }
    else if (e.e === 'gone') { if (v && !v.gone) { v.gone = true; v.hp = 0; spark(v.x, v.y - 7, '#cfc8ee', 8, 40); } }
    else if (e.e === 'heal' || e.e === 'revive') { if (!v) return; v.hp = e.hp; if (e.e === 'revive') { v.down = false; say(v.x, v.y - 34, 'Revived!', '#ffe98a', true); } else if (e.v > v.max * .02) say(v.x, v.y - 24, '+' + show(e.v), '#7ee0b5'); spark(v.x, v.y - 6, '#7ee0b5', 4, 24); }
    else if (e.e === 'down') { if (v) { v.down = true; v.hp = v.sh = 0; say(v.x, v.y - 26, 'Down!', '#ff8b98', true); } }
    else if (e.e === 'resil') { if (v) { v.resil = e.v; if (e.v <= 0) { say(v.x, v.y - size - 6, 'Resilience Break!', '#ffd24a', true); if (!still) shake = Math.max(shake, 2); } } }
    else if (e.e === 'sync') { if (!v) return; v.hp = e.hp; v.max = e.max || v.max; if (e.sh !== undefined) v.sh = e.sh; }
    else if (e.e === 'status') { if (v && (!Data.STATUS[e.k].buff && e.k !== 'dingin' || STATE.has(e.k))) say(v.x, v.y - size + 8, Data.STATUS[e.k].name, Data.STATUS[e.k].col); }
    else if (e.e === 'skip') { if (v) say(v.x, v.y - size, 'Skipped', '#ffe45e'); }
    else if (e.e === 'call') { if (!v) return; const col = Data.ELEM[e.el || 'api'].col; v.swing = 1; if (!e.to.length) fx.push({ k: 'ring', x: v.x, y: v.y, col, t: 0, d: .4 }); for (const id of e.to) { const t = V.get(id); if (!t) continue; aim(v, t); fx.push(e.far ? { k: 'shot', x: v.x + v.dir * 7, y: v.y - 9, x2: t.x, y2: t.y - 8, col, t: 0, d: .12 } : { k: 'slash', x: t.x, y: t.y - 9, col, t: 0, d: .18 }); } }
    else if (e.e === 'trick') { if (v) { say(v.x, v.y - size - 4, e.name, '#ffd98a', true); fx.push({ k: 'shield', x: v.x, y: v.y, col: '#ffd98a', t: 0, d: .4 }); } }
    else if (e.e === 'pet') petHop = 1;
    else if (e.e === 'slam') { for (const [c, r] of e.cells) { tiles.push({ c, r, s: 1, col: '#ff5a5a', t: .5 }); fx.push({ k: 'hammer', x: cellX(c), y: cellY(r), col: '#ff9a7a', t: .25, d: .5 }); } if (v) v.swing = 1; if (!still) shake = 4; }
    else if (e.e === 'aim') { if (v) say(v.x, v.y - size, 'Winding up!', '#ff8b98', true); }
    else if (e.e === 'wave') startCut(B, e);
  }
  const ease = k => 1 - (1 - k) * (1 - k), pos = v => { const q = Math.min(1, v.mt / v.md), k = 1 - (v.even ? q : ease(q)); return { x: v.x + v.fx * k, y: v.y + v.fy * k, moving: v.mt < v.md }; };

  // ---- Peta. Satu blok = satu ruangan beserta tepinya.
  // Warna tepi tiap daerah, dan bagian tengah gambar latar yang dijadikan lantai (dicerminkan supaya menyambung).
  const EDGE = ['#4d7d33', '#27463f', '#b57a45', '#3d5358', '#7d7280', '#9db9dc', '#3f2c3a', '#7a63b8'], blocks = new Map(), floors = {}, KEEP = 6; let dark = [];
  function floorOf(hue) {
    if (floors[hue]) return floors[hue]; const bg = background(hue); if (!bg.wide) { const c = canvas(bg.width, bg.height); c.getContext('2d').drawImage(bg, 0, 0); c.w = bg.w; c.h = bg.h; return floors[hue] = c; }
    const sx = bg.width * .34, sw = bg.width * .3, sy = bg.height * .14, sh = bg.height * .7, c = canvas(Math.round(sw) * 2, Math.round(sh) * 2), g = c.getContext('2d'), a = c.width / 2, b = c.height / 2;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.save(); g.translate(i ? a * 2 : 0, j ? b * 2 : 0); g.scale(i ? -1 : 1, j ? -1 : 1); g.drawImage(bg, sx, sy, sw, sh, 0, 0, a, b); g.restore(); } const z = 8.25 * CW / bg.width; c.w = c.width * z; c.h = c.height * z; return floors[hue] = c;
  }
  // Gambar benda peta (lembar 12 dan 13), dengan pengganti sederhana bila lembar kartun tidak dimuat.
  const props = {}, SIZE = { tinggi: 30, lebar: 23, hal1: 20, hal2: 20, hias: 13, gerbang: 45, portal: 45, kayu: 20, kayu2: 21, emas: 21, emas2: 23, kuil: 27, kuil2: 27, bijih: 20, kayubakar: 20, esensi: 19, api: 19 };
  function prop(k, hue) {
    const id = k + (k in LOW ? hue : ''); if (props[id]) return props[id]; const own = Sprites.toon(k in LOW ? `map.${hue}.${k}` : 'obj.' + k), n = SIZE[k]; if (own) { const z = n / Math.max(own.width, own.height); return props[id] = { im: own, w: own.width * z, h: own.height * z }; }
    const c = canvas(n, n), g = c.getContext('2d'); g.fillStyle = Sprites.INK; g.fillRect(1, 2, n - 2, n - 2); g.fillStyle = k in LOW ? THEME[hue][6] : /2|portal/.test(k) ? '#ffe98a' : '#a5673f'; g.fillRect(2, 3, n - 4, n - 5); return props[id] = { im: c, w: n, h: n };
  }
  const LOW = { tinggi: 0, lebar: 1, hal1: 1, hal2: 1, hias: 1 }, isOpen = (m, c, r) => !!m.g[r] && m.g[r][c] > 0;
  // Isi satu petak: pohon atau tebing di luar ruangan, rintangan, atau hiasan kecil di lantai. Selalu sama untuk petak yang sama.
  function dress(m, hue, c, r) {
    const n = c * 73 + r * 151 + 7, q = noise(n), v = m.g[r] ? m.g[r][c] : 0, at = (k, jx = 0) => { const p = prop(k, hue); return { ...p, k, x: (c + .5) * CW + jx, y: (r + 1) * CH - 3 }; };
    if (v === 2) return at(q < .5 ? 'hal1' : 'hal2'); if (v === 1) return q < .055 && !m.objs.some(o => o.r === r && Math.abs(o.c - c) < 2) ? at('hias') : null; if (v === 3) return null;
    if (m.objs.some(o => o.k === 'gerbang' && (o.r === r || o.r === r + 1) && c >= o.c - 1 && c <= o.c + 2)) return null; // tempat gerbang
    return at(isOpen(m, c, r - 1) || q < .3 ? 'lebar' : 'tinggi', (noise(n + 3) - .5) * 5); // di bawah lantai selalu yang rendah, supaya petak paling bawah tidak tertutup
  }
  const stamp = (g, p) => { const m = sharp(p.im, p.w, p.h); g.drawImage(m, Math.round(p.x * scale - m.width / 2), Math.round(p.y * scale) + 2 - m.height, m.width, m.height); };
  function bake(B, bx, by) {
    const m = B.map, hue = B.region.hue, x0 = bx * m.RW, y0 = by * m.RH, px = Math.round(CW * scale), c = canvas(m.RW * px, m.RH * px), g = c.getContext('2d'), fl = floorOf(hue), f = sharp(fl, fl.w, fl.h); g.imageSmoothingQuality = 'high';
    g.fillStyle = Sprites.smooth ? EDGE[hue] : THEME[hue][0]; g.fillRect(0, 0, c.width, c.height); g.translate(-x0 * px, -y0 * px); const pad = Math.round(px * .35), each = (e, fn) => { for (let r = y0 - e; r < y0 + m.RH + e; r++) for (let q = x0 - e; q < x0 + m.RW + e; q++) fn(q, r); };
    g.save(); g.beginPath(); each(1, (q, r) => { if (isOpen(m, q, r) && m.objs.every(o => o.k !== 'gerbang' || o.r !== r)) g.rect(q * px - pad, r * px - pad, px + pad * 2, px + pad * 2); }); g.clip();
    for (let y = Math.floor(y0 * px / f.height) * f.height; y < (y0 + m.RH) * px; y += f.height) for (let x = Math.floor(x0 * px / f.width) * f.width; x < (x0 + m.RW) * px; x += f.width) g.drawImage(f, x, y); g.restore();
    g.fillStyle = THEME[hue][0]; g.globalAlpha = .12; each(0, (q, r) => { if (isOpen(m, q, r) && (q + r) & 1) g.fillRect(q * px, r * px, px, px); }); g.globalAlpha = 1;
    const list = []; each(2, (q, r) => { const p = dress(m, hue, q, r); if (p) list.push(p); }); list.sort((a, b) => (a.k === 'hias' ? -1e6 : 0) + a.y - (b.k === 'hias' ? -1e6 : 0) - b.y);
    for (const p of list) { if (p.k !== 'hias') { const b = sharp(blot(14), 14 * 1.2, 14 * .34); g.drawImage(b, Math.round(p.x * scale - b.width / 2), Math.round(p.y * scale - b.height / 2)); } stamp(g, p); } return c;
  }
  // Blok yang terlihat dipotret saat dibutuhkan; ruangan tetangga dicicil satu per frame sebelum dimasuki.
  function ground(B) {
    const m = B.map, bw = m.RW * CW, bh = m.RH * CH, x0 = Math.floor(camX / bw), x1 = Math.floor((camX + W) / bw), y0 = Math.floor(camY / bh), y1 = Math.floor((camY + H) / bh), need = new Set(); let baked = false;
    const get = (x, y) => { const k = x + ',' + y; let c = blocks.get(k); if (c) blocks.delete(k); else { c = bake(B, x, y); baked = true; } blocks.set(k, c); need.add(k); return c; };
    lx.save(); lx.setTransform(1, 0, 0, 1, 0, 0); const jit = shake > .2 ? [Math.round((Math.random() - .5) * shake * 2 * scale), Math.round((Math.random() - .5) * shake * scale)] : [0, 0];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) lx.drawImage(get(x, y), Math.round((x * bw - camX) * scale) + jit[0], Math.round((y * bh - camY) * scale) + jit[1]);
    lx.restore(); if (!baked) { const l = Battle.leader(B), q = Peta.roomAt(m, l.c, l.r); for (const t of q ? q.links : []) if (!blocks.has(t.x + ',' + t.y)) { blocks.set(t.x + ',' + t.y, bake(B, t.x, t.y)); need.add(t.x + ',' + t.y); break; } else need.add(t.x + ',' + t.y); }
    for (const k of [...blocks.keys()]) if (blocks.size > KEEP && !need.has(k)) blocks.delete(k);
  }
  // Benda di depan tokoh (y lebih besar) digambar ulang hanya di kotak tokoh itu, jadi pohon dan batu tetap menutupi yang berdiri di belakangnya.
  function cover(B, x, y, w, h, r) {
    const list = [], hue = B.region.hue, c0 = Math.floor((x - w / 2) / CW) - 1, c1 = Math.floor((x + w / 2) / CW) + 1; for (let q = r + 1; q <= r + 2; q++) for (let c = c0; c <= c1; c++) { const p = dress(B.map, hue, c, q); if (p && p.k !== 'hias' && p.y - p.h < y + 3 && p.x + p.w / 2 > x - w / 2 && p.x - p.w / 2 < x + w / 2) list.push(p); }
    if (!list.length) return; lx.save(); lx.beginPath(); lx.rect(half(x - w / 2), half(y - h), w, h + 4); lx.clip(); for (const p of list) { const m = sharp(p.im, p.w, p.h); lx.drawImage(m, half(half(p.x) - Math.round(m.width / 2) / scale), (Math.round(p.y * scale) + 2 - m.height) / scale, m.width / scale, m.height / scale); } lx.restore();
  }
  function thing(B, o) {
    const open = !Battle.guarded(B, o), used = B.got.has(o.id), k = o.k === 'gerbang' ? open ? 'portal' : 'gerbang' : o.k === 'kayu' || o.k === 'emas' ? o.k + (used ? '2' : '') : o.k === 'kuil' ? used ? 'kuil' : 'kuil2' : used ? null : o.k; if (!k) return;
    const p = prop(k, 0), x = (o.c + o.w / 2) * CW, y = (o.r + 1) * CH - (o.k === 'gerbang' ? 0 : 3); if (open && !used && o.k !== 'gerbang' && !still) { lx.globalCompositeOperation = 'lighter'; lx.globalAlpha = .7 + Math.sin(time * 3) * .3; lx.drawImage(light(18, '#ffd76a'), x - 18, y - 26); lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over'; }
    shadow(x, y, p.w * .8); paste(p.im, x - p.w / 2, y + 1 - p.h, p.w, p.h); cover(B, x, y, p.w, p.h, o.r);
  }
  // Kamera: ruangan tempat barisan berada, digeser ke samping mengikuti pemimpin atau yang sedang beraksi.
  function follow(B, dt) {
    const l = Battle.leader(B), room = Peta.roomAt(B.map, l.c, l.r), v = B.phase === 'fight' && V.get(B.actor) || V.get(l.id), p = v ? pos(v) : { x: cellX(l.c), y: cellY(l.r) }, wide = Peta.RW * CW, usable = H - (HEAD + FOOT) * dpr / scale, mid = HEAD * dpr / scale + usable / 2, clamp = (x, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, x));
    if (!room) return; const x0 = (room.ox - 1) * CW, y0 = (room.oy - 1) * CH, x = clamp(p.x, x0 + W / 2, x0 + wide - W / 2) - W / 2, y = clamp(p.y, y0 + usable / 2 + 8, y0 + Peta.RH * CH - usable / 2 - 4) - mid, k = aimed ? 1 - Math.exp(-dt * 4.5) : 1; camX += (x - camX) * k; camY += (y - camY) * k; aimed = true;
  }
  const blots = {}, blot = w => blots[w] || (blots[w] = (() => { const c = canvas(Math.ceil(w * 1.2 * 4), Math.ceil(w * .34 * 4)), g = c.getContext('2d'); g.fillStyle = '#1b143055'; g.beginPath(); g.ellipse(c.width / 2, c.height / 2, c.width / 2, c.height / 2, 0, 0, 7); g.fill(); return c; })());
  const shadow = (x, y, w) => { lx.fillStyle = '#1b143055'; if (Sprites.smooth) return paste(blot(w), x - w * .6, y + .5 - w * .17, w * 1.2, w * .34); lx.fillRect(Math.round(x - w / 2), Math.round(y), w, 2); lx.fillRect(Math.round(x - w / 2) + 1, Math.round(y) - 1, w - 2, 4); };
  const half = v => Math.round(v * scale) / scale; // tepat di piksel layar
  const put = (img, x, y) => { const w = img.w || img.width, h = img.h || img.height; paste(img, half(x - w / 2), half(y - h), w, h); };
  // Empat bingkai api kecil untuk petak terbakar.
  const embers = [], ember = i => embers[i] || (embers[i] = (() => { const c = canvas(64, 64), g = c.getContext('2d'); for (const [col, z] of [['#e2482a', 1], ['#ff9c1c', .68], ['#fff04a', .36]]) { g.fillStyle = col; for (const [x, h, k] of [[17, 32, 0], [33, 50, 1], [48, 34, 2]]) { const t = h * z * (.82 + .18 * Math.sin(i * 1.57 + k * 2)), w = 11 * z, s = Math.sin(i * 1.57 + k) * 4 * z; g.beginPath(); g.moveTo(x - w, 58); g.quadraticCurveTo(x - w, 58 - t * .5, x + s, 58 - t); g.quadraticCurveTo(x + w, 58 - t * .5, x + w, 58); g.quadraticCurveTo(x, 64, x - w, 58); g.fill(); } } return c; })());
  const cellBox = (c, r, s, col, a) => { lx.globalAlpha = a; lx.fillStyle = col; lx.fillRect(c * CW + 1, r * CH + 1, s * CW - 2, s * CH - 2); lx.globalAlpha = 1; };

  // Tulisan bergaris tepi dipotret sekali; angka yang sama dipakai lagi.
  const labels = new Map();
  function label(text, col, font) {
    const k = text + col + font; let c = labels.get(k); if (c) return c; if (labels.size > 80) labels.delete(labels.keys().next().value);
    cx.font = font; const px = parseFloat(font.slice(4)), line = scale * 1.6, w = Math.ceil(cx.measureText(text).width + line * 2 + 2); c = canvas(w, Math.ceil(px * 1.5 + line)); c.base = Math.round(px * 1.1 + line / 2);
    const g = c.getContext('2d'); g.font = font; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = line; g.strokeStyle = Sprites.INK; g.strokeText(text, w / 2, c.base); g.fillStyle = col; g.fillText(text, w / 2, c.base); labels.set(k, c); return c;
  }
  function drawFx(f) {
    const k = f.t / f.d; if (f.im) { const im = f.im, e = f.hit ? k : k * k, z = f.z * (f.hit ? .7 + .3 * Math.min(1, k * 5) : .5 + .5 * Math.min(1, k * 3)), y = f.y + (f.y2 - f.y) * e + (f.base ? im.h * (f.z - z) / 2 : 0);
      lx.save(); lx.globalAlpha = f.hit ? Math.min(1, (1 - k) * 3) : 1; lx.translate(half(f.x + (f.x2 - f.x) * e), half(y)); lx.scale(f.flip ? -z : z, z); if (f.rot) lx.rotate(f.rot); lx.drawImage(im, -im.w / 2, -im.h / 2, im.w, im.h); lx.restore(); return; }
    const x = Math.round(f.x), y = Math.round(f.y), g = lx; g.fillStyle = f.col;
    const ring = (r, w = 2) => { for (let a = 0; a < 6.28; a += .16) g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y - 6 + Math.sin(a) * r * .5), w, w); };
    if (f.k === 'coin') { g.fillStyle = '#ffc83d'; g.fillRect(x, Math.round(y - Math.sin(k * 3.14) * 16), 2, 3); }
    else if (f.k === 'shot') { const a = Math.round(f.x + (f.x2 - f.x) * k), b = Math.round(f.y + (f.y2 - f.y) * k), s = Math.sign(f.x2 - f.x); g.fillRect(a - 2, b - 1, 5, 3); g.fillStyle = '#fff'; g.fillRect(a, b, 2, 1); g.globalAlpha = .5; g.fillStyle = f.col; g.fillRect(a - s * 8, b, 6, 1); g.globalAlpha = 1; }
    else if (f.k === 'slash' || f.k === 'sword' || f.k === 'axe' || f.k === 'moon') { const r = f.k === 'slash' ? 9 : 15; for (let a = -1.3; a < 1.3; a += .09) { const w = Math.max(0, (1.3 - Math.abs(a)) * 3 * (1 - k)); g.fillRect(Math.round(x - 4 + Math.cos(a + k) * r), Math.round((f.k === 'slash' ? y : y - 8) + Math.sin(a + k) * r), Math.ceil(w), 1); } }
    else if (f.k === 'bolt') { let bx = x; for (let q = y - 90; q < y; q += 5) { const n = x + Math.round((noise(q + Math.floor(time * 24) + x) - .5) * 12); g.fillRect(Math.min(bx, n), q, Math.abs(n - bx) + 2, 1); g.fillRect(n, q, 2, 5); bx = n; } }
    else if (f.k === 'star' || f.k === 'hammer') { const q = Math.min(1, k * 2), a = x + (1 - q) * 30, b = y - 6 - (1 - q) * 80; if (q < 1) { g.fillRect(Math.round(a - 3), Math.round(b - 3), 7, 7); g.fillStyle = '#fff'; g.fillRect(Math.round(a - 1), Math.round(b - 1), 3, 3); } else ring((k - .5) * 34); }
    else if (f.k === 'ice') { for (let i = -2; i <= 2; i++) { const h = Math.round((14 - Math.abs(i) * 4) * Math.min(1, k * 4) * (k > .7 ? (1 - k) * 3 : 1)); g.fillRect(x + i * 4 - 1, y - h, 3, h); g.fillStyle = '#fff'; g.fillRect(x + i * 4, y - h, 1, Math.max(0, h - 3)); g.fillStyle = f.col; } }
    else if (f.k === 'flame') { for (let i = 0; i < 12; i++) { const a = i * .52 + x, r = 4 + k * 12; g.fillStyle = i % 3 ? f.col : '#ffe45e'; const s = Math.ceil(4 * (1 - k)); g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y - 8 + Math.sin(a) * r * .7 - k * 8), s, s); } }
    else if (f.k === 'shield' || f.k === 'heart' || f.k === 'drop' || f.k === 'wind') { for (let i = 0; i < 6; i++) g.fillRect(Math.round(x - 10 + i * 4), Math.round(y - k * 26 - (i % 3) * 4), 1, 4); }
    else ring(5 + k * 18);
  }

  function draw(B, S, real, fmt, speed = 1) {
    show = fmt; const raw = Math.min(real, .05), dt = raw * speed; time += raw; clock += dt; pace(real); if (cur !== B) reset(B); flushTo(B, clock);
    const walk = B.phase === 'walk'; follow(B, raw); const sx = Math.round(camX * scale) / scale, sy = Math.round(camY * scale) / scale, seen = (x, y, m = 30) => x > sx - m && x < sx + W + m && y > sy - 6 && y < sy + H + m * 1.6; B.map.rooms.forEach((r, i) => { if (B.seen.has(r.id)) dark[i] = Math.max(0, dark[i] - raw * 2.5); });
    petHop = Math.max(0, petHop - dt * 4); flash = Math.max(0, flash - raw); shake = Math.max(0, shake - raw * 9); tiles = tiles.filter(t => (t.t -= dt) > 0);
    for (const v of V.values()) { v.mt += dt; v.at = (v.at || 0) + dt; v.hurt = Math.max(0, v.hurt - raw); v.swing = Math.max(0, v.swing - dt * 3.4); }
    lx.imageSmoothingEnabled = Sprites.smooth; lx.imageSmoothingQuality = 'low'; lx.setTransform(scale, 0, 0, scale, 0, 0);
    ground(B); lx.save(); lx.translate(-sx, -sy); if (shake > .2) lx.translate(Math.round((Math.random() - .5) * shake * 2), Math.round((Math.random() - .5) * shake));
    if (B.path && B.path.length) { // jejak menuju tujuan
      const end = B.path[B.path.length - 1], red = Battle.waiting(B).some(f => end[0] >= f.c && end[0] < f.c + f.s && end[1] >= f.r && end[1] < f.r + f.s); cellBox(end[0], end[1], 1, red ? '#ff5a5a' : '#ffe98a', .4); lx.fillStyle = '#fff6c8'; for (const [c, r] of B.path.slice(0, -1)) { lx.globalAlpha = .75; lx.fillRect(half(cellX(c) - 1.5), half(r * CH + 8.5), 3, 3); } lx.globalAlpha = 1;
    }
    for (const f of B.fire.values()) { cellBox(f.c, f.r, 1, '#ff7a2e', .3); paste(ember((Math.floor(time * 8) + f.c * 3 + f.r) & 3), cellX(f.c) - 8, cellY(f.r) - 13, 16, 16); }
    // Petak merah berdenyut untuk jurus bos yang akan jatuh
    if (B.mark) for (const [c, r] of B.mark.cells) cellBox(c, r, 1, '#ff3b4e', .3 + Math.sin(time * 9) * .14); for (const t of tiles) cellBox(t.c, t.r, t.s, t.col, t.t * .8);
    const actor = V.get(B.actor); if (actor && !actor.gone && B.phase === 'fight') cellBox(actor.u.c, actor.u.r, actor.u.s, Battle.mine(actor.u) ? '#ffe98a' : '#ff8b98', .28);
    const front = Battle.lead(B); if (B.pet && front) { const hp = pos(V.get(front.id)), im = Sprites.pet(B.pet.id), py = hp.y + 5; shadow(hp.x - 14, py, 9); put(im, hp.x - 14 + petHop * 6, py + 1 - Math.round(Math.sin(petHop * 3.14) * 8 + (pos(V.get(front.id)).moving ? Math.abs(Math.sin(time * 11)) * 2 : 0))); }
    for (const f of fx) if (f.code) drawCode(f, -1); else if (f.t >= 0 && f.back) drawFx(f);
    { const l = [...V.values()].filter(v => ours(v) && !v.down); cxHero = l.length ? l.reduce((n, v) => n + v.x, 0) / l.length : 0; }
    for (const [id, v] of V) if (v.gone && v.hurt <= 0) V.delete(id);
    const list = [...V.values()].filter(v => seen(v.x, v.y, 45) && (Battle.mine(v.u) || dark[roomOf(B, v)] < .5)).map(v => ({ y: (v.down ? -1e5 : 0) + pos(v).y + ours(v) * .1, v })); for (const o of B.map.objs) if (dark[o.room.id] < .5 && seen(cellX(o.c), cellY(o.r), 45)) list.push({ y: cellY(o.r), o });
    for (const { v, o } of list.sort((a, b) => a.y - b.y)) if (o) thing(B, o); else { const p = pos(v), r = Math.floor((p.y - 1) / CH); if (ours(v)) { hero(B, v); cover(B, p.x, p.y, 34, 38, r); } else { foe(B, v); const w = v.w || 30; cover(B, p.x, p.y, w, v.h || 30, r); } }
    // Ruangan yang belum dilihat masih gelap
    B.map.rooms.forEach((r, i) => { if (dark[i] > 0 && r.ox * CW < sx + W && (r.ox + Peta.RW) * CW > sx && r.oy * CH < sy + H && (r.oy + Peta.RH) * CH > sy) { lx.globalAlpha = dark[i] * .72; lx.fillStyle = '#120d26'; lx.fillRect((r.ox - 1) * CW, (r.oy - 1) * CH, Peta.RW * CW, Peta.RH * CH); lx.globalAlpha = 1; } });
    fx = fx.filter(f => (f.t += dt) < f.d); for (const f of fx) if (f.code) drawCode(f, 1); else if (f.t >= 0 && !f.back) drawFx(f);
    bits = bits.filter(b => (b.t -= raw) > 0); for (const b of bits) { b.x += b.vx * raw; b.y += b.vy * raw; b.vy += 90 * raw; lx.fillStyle = b.col; lx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1); }
    if (flash > 0) { lx.globalAlpha = flash; lx.fillStyle = flashCol; lx.fillRect(sx - 9, sy - 9, W + 18, H + 18); lx.globalAlpha = 1; }
    lx.restore(); lx.setTransform(1, 0, 0, 1, 0, 0);
    const X = x => (x - sx) * scale, Y = y => (y - sy) * scale, low = (HEAD + 6) * dpr, font = p => `800 ${Math.round(p * scale)}px Nunito, sans-serif`;
    cx.textAlign = 'center'; cx.lineJoin = 'round'; nums = nums.filter(n => (n.t += raw * Math.sqrt(speed)) < .85);
    for (const n of nums) { const im = n.im || (n.im = label(n.text, n.col, font(n.big ? 8.5 : 6.6))); cx.globalAlpha = Math.min(1, (.85 - n.t) * 4); const w = im.width / 2, x = Math.max(w, Math.min(cv.width - w, X(n.x + n.vx * n.t))), y = Math.max(low, Y(n.y - Math.min(1, n.t * 4) * 7 - n.t * 6)); cx.drawImage(im, Math.round(x - w), Math.round(y - im.base)); } cx.globalAlpha = 1;
    if (S.opt.fps && rate2) { cx.font = font(6); cx.textAlign = 'left'; cx.fillStyle = '#1b1430cc'; cx.fillRect(0, cv.height - (FOOT + 24) * dpr, cx.measureText(rate2).width + 6 * scale, 9 * scale); cx.fillStyle = '#ffe98a'; cx.fillText(rate2, 3 * scale, cv.height - (FOOT + 24) * dpr + 6.6 * scale); cx.textAlign = 'center'; }
    if (cutin) drawCut(real);
  }
  // Batang HP dan tanda status di atas kepala
  function bar(v, x, y, w, col) {
    lx.fillStyle = Sprites.INK; lx.fillRect(half(x - w / 2) - .5, y - .5, w + 1, 3); lx.fillStyle = col; lx.fillRect(half(x - w / 2), y, w * Math.max(0, Math.min(1, v.hp / v.max)), 2); if (v.sh > 0) { lx.fillStyle = '#a5e8ff'; lx.fillRect(half(x - w / 2), y, Math.min(w, w * v.sh / v.max), .8); }
    const list = Object.keys(v.u.st).filter(k => v.u.st[k].t > 0).slice(0, 5); list.forEach((k, i) => { const im = Sprites.pip(k); paste(im, half(x - list.length * 3.5 + i * 7), y - 7.5, 6.5, 6.5); });
  }
  function foe(B, v) {
    const f = v.u, friend = !!f.call, sp = friend ? Sprites.ally(f.call.art) : Sprites.foe(f.k, B.region.hue, f.boss), dim = f.link !== undefined || Battle.has(f, 'siluman'), p = pos(v), stop = Battle.has(f, 'beku') || Battle.has(f, 'pingsan'), fly = f.f && f.f.fly || 0, img = v.hurt > (f.boss ? .08 : 0) ? sp.hurt : sp.img, iw = img.w, ih = img.h;
    const hop = fly ? fly + (stop ? 0 : Math.sin(time * 4 + f.id) * 1.5) : p.moving ? Math.abs(Math.sin(time * 14)) * 3 : 0, sq = fly || stop ? 0 : (Math.sin(time * 4 + f.id) + 1) * .5, k = Math.sin(v.swing * 3.14) * 7, face = v.u.s > 1 || !v.face && !friend ? (cxHero > p.x + 4 ? 1 : -1) : v.face, dx = half(p.x + (v.tx || 0) * k), dy = half(p.y + 1 - hop - ih + sq + (v.ty || 0) * k);
    v.w = iw + 14; v.h = ih + fly + 8; shadow(p.x, p.y, Math.round(iw * .7)); lx.save(); if (dim) lx.globalAlpha = .6; lx.translate(dx, dy); if (face > 0) lx.scale(-1, 1); { const im = sharp(img, iw, ih); if (im === img) lx.drawImage(im, half(-iw / 2), 0, iw, ih - sq); else lx.drawImage(im, half(-iw / 2), 0, im.width / scale, im.height / scale - sq); } lx.restore();
    if (Battle.has(f, 'beku')) { lx.globalAlpha = .55; lx.fillStyle = '#bfeaff'; lx.fillRect(half(p.x - iw * .4), half(p.y - ih * .8), iw * .8, ih * .8 + 1); lx.globalAlpha = 1; }
    if (B.phase === 'fight' && (friend || B.foes.includes(f)) || v.hp < v.max) bar(v, p.x, half(p.y - ih - fly - 3), f.boss === 2 ? 44 : f.boss ? 26 : 15, friend ? '#5fd39a' : '#ff6f7f');
  }
  function hero(B, v) {
    const sp = Sprites.hero(v.u.look), p = pos(v), far = v.u.a.range > 1, sw = v.swing, run = p.moving || v.even && v.mt < v.md + .07, step = run ? Math.sin(time * 14) : 0, bob = run ? Math.round(Math.abs(step) * 1.5) : 0, toon = sp.rig && sp.rig.draw, lunge = far || toon ? 0 : Math.sin(sw * 3.14) * 9, y = half(p.y + (v.ty || 0) * lunge), x = half(p.x + (v.tx || 0) * lunge), up = back(v), flip = up ? v.face > 0 : v.face < 0; // punggung digambar menghadap kiri atas
    const busy = v.act && Rig.CLIPS[v.act] && v.at < Rig.CLIPS[v.act].d; if (B.phase === 'won' && !busy && !v.down) act(v, 'menang'); const at = toon && busy ? Math.floor(v.at * 24) / 24 : v.at || 0, q = sp.rig && Rig.pose(v.act, at); if (up) { q.v = 1; q.x = -q.x; } const maju = toon ? q.x * (flip ? -1 : 1) : 0; // tokoh kartun hanya maju kurang dari setengah petak supaya tidak tertutup lawan
    shadow(x + maju * .4, toon ? y + (/^(tebas|tusuk|tikam|tombak).*\./.test(v.act) && busy ? q.y : 0) : y, 14); const im0 = sp.art || sp.body;
    if (v.down) { if (sp.rig && toon) { lx.save(); lx.globalAlpha = .75; lx.translate(x - 12, y - 3); lx.rotate(-1.57); lx.scale(.95, .95); Rig.draw(lx, sp.rig, Rig.zero()); lx.restore(); return; } lx.save(); lx.translate(x, y - 5); lx.rotate(-1.57); const w = im0.w || im0.width, h = im0.h || im0.height; lx.drawImage(im0, -5, -h / 2 - 2, w, h); lx.restore(); return; }
    if (Object.keys(v.u.st).some(k => v.u.st[k].t > 0 && Data.STATUS[k].buff)) { lx.globalCompositeOperation = 'lighter'; lx.drawImage(light(18, '#ff8a4c'), x - 18, y - 28); lx.globalCompositeOperation = 'source-over'; }
    lx.save(); lx.translate(sp.rig ? half(p.x - maju * .6) : x, (sp.rig ? y + 1 : y + 1 - bob) - (v.leap && p.moving ? Math.sin(Math.min(1, v.mt / v.md) * 3.14) * 22 : 0)); if (flip) lx.scale(-1, 1);
    if (sp.rig) { // gerakan dasar (diam atau lari) ditambah gerakan skill yang sedang dipakai
      const step = Math.floor(time * 13 / 6.2832 * 14) % 14, s1 = !toon ? Math.sin(time * 3) : busy ? 0 : Math.round(Math.sin(time * 3) * 6) / 6, r1 = toon ? Math.sin(step / 14 * 6.2832) : Math.sin(time * 14);
      if (run && sp.rig.draw) { q.run = step / 14 * 6.2832; q.flow = 16 + r1 * 4; } else if (run) Rig.add(q, { f: r1 * 32, b: -r1 * 32, a: -r1 * 14, l: 7, h: -r1 * 2, y: -Math.abs(r1) * 1.6, flow: 14 + r1 * 4 }); else Rig.add(q, { h: s1 * 2, a: s1 * 3, y: 0, q: (s1 + 1) * .012, flow: s1 * 3 });
      if (!toon) Rig.draw(lx, sp.rig, q, v.hurt > 0);
      else lx.drawImage(posed([Object.values(v.u.look), run ? 'lari' + step : 'diam' + s1, busy ? v.act + at : '', up, v.hurt > 0].join(), g => { Rig.draw(g, sp.rig, q); if (v.hurt > 0) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .6; g.fillStyle = '#fff'; g.fillRect(-BOX[2], -BOX[3], BOX[0], BOX[1]); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } }), -BOX[2], -BOX[3], Math.ceil(BOX[0] * poseZ) / poseZ, Math.ceil(BOX[1] * poseZ) / poseZ);
    } else if (sp.art) { // badan condong mengikuti ayunan
      const im = v.hurt > 0 ? sp.hurt : sp.art, sq = run ? 0 : Math.sin(time * 3) * .4 + .4; lx.rotate((far ? Math.sin(sw * 3.14) * -.1 : sw > .6 ? -.16 : Math.sin(sw / .6 * 3.14) * .26) + step * .04); lx.drawImage(im, half(-im.w / 2 + 1), -im.h + sq, im.w, im.h - sq);
    } else {
      if (sp.cape) lx.drawImage(sp.cape, -11, -14); lx.drawImage(sp.foot, -5 + Math.round(step * 2), -4); lx.drawImage(sp.foot, -Math.round(step * 2), -4); lx.drawImage(v.hurt > 0 ? sp.hurt : sp.body, -7, -2 - sp.body.height);
      lx.save(); lx.translate(5, -7); lx.rotate(.35 + Math.sin(sw * 3.14) * (far ? .5 : 1.3)); lx.drawImage(sp.weapon, -Math.round(sp.weapon.width / 2), -sp.weapon.height + 3); lx.restore(); if (sp.shield) lx.drawImage(sp.shield, 1, -12);
    }
    lx.restore();
    if (v.sh > 0) { lx.strokeStyle = '#a5e8ff'; lx.globalAlpha = .5 + Math.sin(time * 8) * .2; lx.lineWidth = 1; lx.beginPath(); lx.arc(x + .5, y - 11, 16, 0, 7); lx.stroke(); lx.globalAlpha = 1; }
    if (B.phase === 'fight' || v.hp < v.max * .995) bar(v, x, half(p.y - 34), 18, '#5fd39a');
  }

  // ---- Cut-in saat pertarungan dimulai. Selama tampil, waktu permainan berhenti.
  let cutin = null, cutMode = 0; const CUTS = [[.95, 1.15, 2.3], [.5, .6, 1.1]];
  function startCut(B, e) {
    if (cutMode === 2) return; const t = CUTS[cutMode][e.boss], w = cv.width, z = Math.min(w / 360, cv.height / 700), look = u => { const c = canvas(Math.ceil(150 * z), Math.ceil(230 * z)), sp = Sprites.hero(u.look), g = c.getContext('2d'); g.translate(c.width / 2, c.height - 12 * z); g.scale(5.2 * z, 5.2 * z); g.imageSmoothingQuality = 'high'; if (sp.rig) Rig.draw(g, sp.rig, Rig.zero()); else { const im = sp.art || sp.body; g.drawImage(im, -(im.w || im.width) / 2, -(im.h || im.height), im.w || im.width, im.h || im.height); } return c; };
    const kinds = B.groups[e.w], main = kinds[0], foes = e.boss ? [main] : [...new Set(kinds.map(f => f.k))].map(k => kinds.find(f => f.k === k)); while (!e.boss && foes.length < 3 && foes.length < kinds.length) foes.push(foes[foes.length - 2] || foes[0]);
    cutin = { t: 0, d: t, z, boss: e.boss, hue: B.region.hue, name: e.boss === 2 && B.mode.type !== 'trial' ? B.region.bossName : main.f.name, title: e.boss === 2 ? B.mode.type === 'trial' ? 'Trial guardian' : 'Boss of ' + B.region.name : 'Mini-boss', weak: main.weak, team: e.boss === 2 ? [] : [...B.team].sort((a, b) => b.pos - a.pos).map(look), foes: foes.map(f => { const im = Sprites.foe(f.k, B.region.hue, f.boss).img, h = (e.boss === 2 ? 330 : e.boss ? 190 : 128) * z, c = canvas(Math.ceil(h * im.width / im.height), Math.ceil(h)), g = c.getContext('2d'); g.imageSmoothingEnabled = Sprites.smooth; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return c; }) };
  }
  const words = (t, x, y, px, col, al = 'center', face = 'Pixelify', line = .18) => { cx.font = `800 ${Math.round(px)}px ${face}, sans-serif`; cx.textAlign = al; cx.lineJoin = 'round'; cx.lineWidth = px * line; cx.strokeStyle = Sprites.INK; cx.strokeText(t, x, y); cx.fillStyle = col; cx.fillText(t, x, y); };
  function drawCut(real) {
    const c = cutin, w = cv.width, h = cv.height, z = c.z; c.t += Math.min(real, .05); if (c.t >= c.d) { cutin = null; return; } const k = c.t / c.d, go = ease(Math.min(1, k * 4)), out = Math.max(0, (k - .86) / .14), fade = 1 - out; cx.save();
    if (c.boss === 2) {
      const T = THEME[c.hue]; cx.globalAlpha = Math.min(1, k * 9) * fade; cx.fillStyle = shade(T[0], -.45); cx.fillRect(0, 0, w, h); const ox = w / 2, oy = h * .43; cx.fillStyle = T[2]; cx.globalAlpha *= .4; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832 + (still ? 0 : c.t * .25), r = Math.hypot(w, h); cx.beginPath(); cx.moveTo(ox, oy); cx.lineTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r); cx.lineTo(ox + Math.cos(a + .2) * r, oy + Math.sin(a + .2) * r); cx.fill(); }
      cx.globalAlpha = fade; const im = c.foes[0], up = ease(Math.min(1, k * 3.2)), hit = !still && k > .3 && k < .5 ? (Math.random() - .5) * 14 * z : 0, s = .8 + .2 * up + k * .05, iw = im.width * s, ih = im.height * s; cx.fillStyle = '#0c081c80'; cx.beginPath(); cx.ellipse(ox, h * .43 + 160 * z, iw * .45 * up, 18 * z, 0, 0, 7); cx.fill(); cx.drawImage(im, ox - iw / 2 + hit, h * .43 + 165 * z - ih + (1 - up) * h * .5 + hit * .6, iw, ih);
      const s2 = Math.max(0, Math.min(1, (k - .3) * 9)); if (s2) { cx.globalAlpha = fade * s2; const y = h * .43 + 185 * z; cx.fillStyle = '#0c081cd0'; cx.beginPath(); cx.moveTo(0, y + 8 * z); cx.lineTo(w, y - 8 * z); cx.lineTo(w, y + 112 * z); cx.lineTo(0, y + 128 * z); cx.fill(); words(c.name, w / 2, y + 52 * z, (c.name.length > 14 ? 36 : 44) * z * (1.5 - .5 * s2), '#ffd24a'); words(c.title, w / 2, y + 80 * z, 17 * z, '#fff6e6', 'center', 'Nunito'); words('Weak to ' + Data.ELEM[c.weak].name, w / 2, y + 106 * z, 16 * z, Data.ELEM[c.weak].col, 'center', 'Nunito'); }
      cx.restore(); return;
    }
    cx.globalAlpha = .62 * Math.min(1, k * 8) * fade; cx.fillStyle = '#120d26'; cx.fillRect(0, 0, w, h); cx.globalAlpha = 1; const mid = h * .46, sl = 14 * z, dx = (1 - go) * w + out * w;
    const band = (y, hh, a, b, off, fn) => { cx.save(); cx.translate(off, 0); cx.beginPath(); cx.moveTo(0, y + sl); cx.lineTo(w, y - sl); cx.lineTo(w, y + hh - sl); cx.lineTo(0, y + hh + sl); cx.closePath(); const q = cx.createLinearGradient(0, y, 0, y + hh); q.addColorStop(0, a); q.addColorStop(1, b); cx.fillStyle = q; cx.fill(); cx.save(); cx.clip(); cx.fillStyle = '#ffffff24'; for (let i = 0; i < 12; i++) cx.fillRect((noise(i) * 1.6 + c.t * (off < 0 ? 1 : -1) * .8 + 2) % 1.4 * w - w * .2, y - sl + noise(i + 40) * (hh + sl * 2), (60 + noise(i + 7) * 90) * z, 2 * z); fn(); cx.restore(); cx.strokeStyle = '#fff6e6'; cx.lineWidth = 4 * z; for (const e of [y, y + hh]) { cx.beginPath(); cx.moveTo(0, e + sl); cx.lineTo(w, e - sl); cx.stroke(); } cx.restore(); };
    band(mid - 178 * z, 164 * z, '#e2596b', '#8f2f55', -dx, () => { const n = c.foes.length; c.foes.forEach((im, i) => cx.drawImage(im, w * (n === 1 ? .5 : (i + .5) / n) - im.width / 2 + (1 - k) * 14 * z, mid - 96 * z - im.height / 2 - (c.boss ? -8 * z : (i - 1) * 6 * z))); });
    band(mid + 16 * z, 174 * z, '#4f7fd1', '#2b3f86', dx, () => c.team.forEach((im, i) => cx.drawImage(im, w * [.82, .5, .18][i] - im.width / 2 - (1 - k) * 14 * z, mid + (i === 1 ? 20 : 34) * z)));
    const s = Math.max(0, Math.min(1, (k - .16) * 9)); if (s) { cx.globalAlpha = s * fade; words(c.boss ? c.name : 'BATTLE!', w / 2, mid + 18 * z, (c.boss && c.name.length > 12 ? 38 : 48) * z * (1.7 - .7 * s), '#ffd24a'); if (c.boss) words('Mini-boss', w / 2, mid + 40 * z, 16 * z, '#fff6e6', 'center', 'Nunito'); } cx.restore();
  }
  // Petak yang disentuh.
  function tile(px, py) { const r = cv.getBoundingClientRect(); return [Math.floor((camX + (px - r.left) * dpr / scale) / CW), Math.floor((camY + (py - r.top) * dpr / scale) / CH)]; }
  const float = (id, text, col) => { const v = V.get(id); if (v) say(v.x, v.y - 34, text, col, true); };
  return { init, size, draw, events, tile, float, view: id => V.get(id), get busy() { return !!cutin; }, skipCut() { if (cutin) cutin.t = Math.max(cutin.t, cutin.d * .86); }, set cut(v) { cutMode = v; } };
})();
