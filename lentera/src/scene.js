// Menggambar arena tegak satu layar penuh. Dunia digambar kecil (sekitar 170 satuan lebar) lalu diperbesar, angka damage di atasnya.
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

  let cv, cx, lx, W = 170, H = 280, scale = 2, cam = 0, time = 0, shake = 0, walking = 0, petHop = 0, flash = 0, flashCol = '#fff', banner = null, still = false, cartY = 0, floor = 0, cxHero = 0;
  let nums = [], fx = [], bits = [], queue = [], clock = 0, V = new Map(), cur = null, tiles = [];
  const glow = {}, CW = 20, CH = 20, HEAD = 96, FOOT = 94; // ukuran petak; ruang tombol di atas dan bawah dalam piksel layar
  let TOP = 43, level = 0, slow = 0, seen = 0, spent = 0;
  // Gambar dipotret sekali dalam ukuran piksel layar, lalu ditempel satu banding satu. Memperkecil gambar besar tiap frame adalah beban terberat di HP.
  let sharps = new WeakMap();
  function sharp(img, w, h) {
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale)); if (img.width === cw && img.height === ch || !Sprites.smooth) return img;
    let m = sharps.get(img); if (!m) sharps.set(img, m = {}); const k = cw + 'x' + ch; if (m[k]) return m[k];
    const c = canvas(cw, ch), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, cw, ch); return m[k] = c;
  }
  const paste = (img, x, y, w, h) => lx.drawImage(sharp(img, w, h), x, y, w, h);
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
  function init(el) { cv = el; cx = lx = cv.getContext('2d', { alpha: false }); still = matchMedia('(prefers-reduced-motion: reduce)').matches; size(); addEventListener('resize', size); }
  function size() { const r = cv.getBoundingClientRect(), dpr = Math.min(SHARP[level], devicePixelRatio || 1); if (!r.width) return; sharps = new WeakMap(); plate = null; cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); const bw = Battle.COLS * CW, bh = Battle.ROWS * CH;
    scale = Math.max(1, Math.floor(Math.min(cv.width / (bw + 5), (cv.height - (HEAD + FOOT) * dpr) / (bh + 6)) * 2) / 2); W = Math.ceil(cv.width / scale); H = Math.ceil(cv.height / scale); TOP = Math.round((HEAD * dpr / scale + H - FOOT * dpr / scale - bh) / 2) + 4; }
  const say = (x, y, text, col, big) => { if (nums.length > 40) nums.shift(); const pile = nums.filter(n => n.t < .25 && Math.abs(n.x - x) < 12).length; nums.push({ x, y: y - pile * 6, text, col, big, t: 0, vx: (Math.random() - .5) * 8 }); };
  const spark = (x, y, col, n, sp = 40) => { for (let i = 0; i < n && bits.length < 160; i++) { const a = Math.random() * 7, v = sp * (.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, col, t: .3 + Math.random() * .35 }); } };
  const left = () => (W - Battle.COLS * CW) / 2, cellX = (c, s = 1) => left() + (c + s / 2) * CW, cellY = (r, s = 1) => TOP + (r + s) * CH - 3;

  // Layar menyimpan salinan tiap petarung (V), yang berubah tepat saat kejadiannya tampil. Aturan sudah lebih dulu selesai di Battle.
  const view = (B, u) => ({ u, x: cellX(u.c, u.s), y: cellY(u.r, u.s), fx: 0, fy: 0, mt: 1, md: 1, hp: u.hp, max: u.max || u.a.hp, sh: u.shield, hurt: 0, swing: 0, dir: 0, gone: false });
  function reset(B) { cur = B; V = new Map(B.team.map(u => [u.id, view(B, u)])); queue = []; clock = 0; nums = []; fx = []; tiles = []; banner = null; }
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
  const act = (v, name) => { v.act = name; v.at = 0; };
  const color = (e) => e.id < 10 ? '#ff7f8c' : e.k === 'racun' ? '#b9e65a' : Data.ELEM[e.el] ? Data.ELEM[e.el].col : '#fff';
  // Tokoh hanya digambar menghadap kiri atau kanan; ke atas dan bawah badannya ikut maju ke arah sasaran.
  const aim = (a, t) => { const x = t.x - a.x, y = t.y - a.y; a.dir = a.face = Math.abs(x) > 4 ? Math.sign(x) : a.face || (ours(a) ? 1 : -1); a.tx = Math.abs(x) >= Math.abs(y) ? Math.sign(x) : 0; a.ty = a.tx ? 0 : Math.sign(y); };
  // Tokoh kartun selalu menghadap pemain; punggungnya hanya terlihat selama gerakan ke atas ('.atas') yang memang membutuhkannya.
  const ours = v => v.u.id < 10, back = a => ours(a) && Sprites.smooth && a.act && a.act.endsWith('.atas') && a.at < Rig.CLIPS[a.act].d;
  // Tokoh dicerminkan bila menghadap kiri; gambar punggung aslinya menghadap kiri atas, jadi kebalikannya. Efek ke atas dan bawah ikut dicerminkan supaya keluar dari tangan yang benar.
  const cermin = (a, arah) => ours(a) && (arah === 'atas' ? a.dir > 0 : a.dir < 0), tegak = arah => arah === 'atas' || arah === 'bawah';
  const arahKe = (a, t) => { const x = t.x - a.x, y = t.y - a.y; return Math.abs(y) > Math.abs(x) ? y < 0 ? 'atas' : 'bawah' : x < 0 ? 'kiri' : 'kanan'; };
  function play(B, e) {
    if (e.e === 'spawn') { const v = view(B, e.u); v.fx = e.u.c < 1 ? -50 : e.u.c > 6 ? 50 : 0; v.fy = v.fx ? 0 : -70; v.mt = 0; v.md = .35; V.set(e.u.id, v); return; }
    const v = V.get(e.id), H0 = v && ours(v) ? v : null, me = !!H0, size = v ? (v.u.s > 1 ? 46 : 22) : 0;
    if (e.e === 'move') { if (!v) return; const x = cellX(e.c, v.u.s), y = cellY(e.r, v.u.s), p = pos(v); v.fx = p.x - x; v.fy = p.y - y; if (Math.abs(p.x - x) > 2) v.face = Math.sign(x - p.x); v.x = x; v.y = y; v.mt = 0; v.md = e.d; v.leap = e.leap || 0; }
    else if (e.e === 'attack') { const a = V.get(e.id), t = V.get(e.to); if (!a || !t) return; a.swing = 1; aim(a, t); const biasa = coded('tebasBiasa') && VFX.BIASA[me ? a.u.cls : e.far ? 'musuhJauh' : 'musuh']; const col = me ? Sprites.LOOK[a.u.cls].wc : '#d3a0ff'; if (me) act(a, Rig.arah(e.far ? 'tembakBiasa' : biasa ? biasa[0] : 'tebasBiasa', t.x - a.x, t.y - a.y));
      if (biasa) { // serangan biasa bergaya kartun: ayunan di penyerang, benturan atau peluru di sasaran
        const [code, pal] = biasa, arah = arahKe(a, t), n = { code, pal, arah, musuh: me ? 0 : 1, from: a, t: me ? 0 : .08, d: VFX.FX[code].d }, mundur = !me || !/^t(ebas|usuk)/.test(code) || tegak(arah) ? 0 : a.dir * (code === 'tusukBiasa' ? 9 : 6);
        fx.push({ ...n, at: 'diri', flip: tegak(arah) && cermin(a, arah), x: a.x - mundur, y: a.y, z: a.u.s > 1 ? 1.8 : 1 }, { ...n, at: 'sasaran', flip: tegak(arah) && cermin(a, arah), x: t.x, y: t.y - (t.u.s > 1 ? 16 : 7), z: t.u.s > 1 ? 1.8 : 1 });
      } else if (e.far) fx.push({ k: 'shot', x: a.x + a.dir * 9, y: a.y - 11, x2: t.x, y2: t.y - 9, col, t: me ? -.08 : 0, d: .14 }); else if (me) fx.push({ k: 'slash', x: t.x - 4, y: t.y - 9, col, t: -.1, d: .16 }); else fx.push({ k: 'slash', x: t.x + 4, y: t.y - 9, col: '#ffb0b8', t: 0, d: .16 }); }
    else if (e.e === 'skill') {
      if (!H0) return; H0.swing = 1; const list = e.to.map(id => V.get(id)).filter(Boolean); H0.ty = 0; if (list[0]) aim(H0, list[0]); else H0.dir = H0.face || 1; say(H0.x, H0.y + 17, Data.SKILLS[e.sk].name, e.col, true);
      act(H0, list[0] ? Rig.arah(e.sk, list[0].x - H0.x, list[0].y - H0.y) : e.sk); const own = Sprites.vfx(e.sk), self = !list.length, [how, base] = CARA[e.sk], wide = { satu: 1.1, dekat: 1.15, diri: 1.1, baris: 1.1, semua: 1 }[e.area], flip = H0.dir < 0;
      // Gambar awal terbang, jatuh, atau tumbuh di sasaran; gambar benturan muncul bersama angka damage. Efek milik tokoh sendiri digambar di belakangnya.
      const code = coded(e.sk); if (code) { const arah = list[0] && arahKe(H0, list[0]); fx.push({ code: e.sk, arah, at: 'diri', x: H0.x, y: H0.y, from: H0, z: 1, flip: cermin(H0, arah), t: 0, d: code.d }); const g = list.length > 2 && list.every(o => o.u.s === list[0].u.s) && !code.L.some(l => l[3].dari || l[2] === 'peluru') ? {} : null; for (const o of list) { tiles.push({ c: o.u.c, r: o.u.r, s: o.u.s, col: e.col, t: .6 }); fx.push({ code: e.sk, arah, at: 'sasaran', flip: tegak(arah) && cermin(H0, arah), x: o.x, y: o.y - (o.u.s > 1 ? 16 : 7), from: H0, g, z: o.u.s > 1 ? 1.8 : list.length > 4 ? .85 : 1, t: 0, d: code.d }); } }
      for (const o of code ? [] : self ? [H0] : list) {
        tiles.push({ c: o.u.c, r: o.u.r, s: o.u.s, col: e.col, t: .6 }); if (!own) { fx.push({ k: e.icon, x: o.x, y: o.y, col: e.col, t: .1 - Rig.HIT, d: .5 }); continue; }
        const [im, im2] = own, z = wide * (o.u.s > 1 ? 1.9 : 1), x = o.x + (how === 'panggil' ? 13 * H0.dir : 0), y = i => base ? o.y + 3 - i.h * z / 2 : o.y - 10, fly = how === 'terbang' && !self, from = fly ? [H0.x + H0.dir * 12, H0.y - 11] : how === 'jatuh' ? [x - 14 * H0.dir, y(im) - 34] : [x, y(im)];
        const rot = fly && AIM.has(e.sk) ? Math.atan2(y(im) - from[1], Math.abs(x - from[0])) : 0;
        fx.push({ im, x: from[0], y: from[1], x2: x, y2: y(im), flip, z, back: self, rot, t: -.1, d: Rig.HIT - .12 }, { im: im2, x, y: y(im2), x2: x, y2: y(im2) - (self && !base ? 5 : 0), base, rot: e.sk === 'apibola' ? 0 : rot, flip, z, hit: true, back: self, t: .02 - Rig.HIT, d: self ? .62 : .46 });
      }
      if (e.area === 'semua' && list.length && !still) { flash = code ? .1 : .22; flashCol = e.col; shake = Math.max(shake, 1.6); }
    }
    else if (e.e === 'hit') {
      if (!v) return; v.hp = e.hp; v.sh = e.sh; v.hurt = .16; if (me && e.kind !== 'dot' && !(v.act && Rig.CLIPS[v.act] && v.at < Rig.CLIPS[v.act].d)) act(v, e.block ? 'tangkis' : 'kena'); const y = v.y - size, tail = e.weak ? '!' : ''; const big = e.crit || e.kind === 'slam';
      say(v.x, y, (e.block ? 'Block ' : '') + show(e.v) + tail, e.block ? '#b9c9e8' : e.crit ? '#ffd24a' : color(e), big || e.weak); spark(v.x, v.y - 8, color(e), e.arc ? 9 : e.crit ? 7 : 3); if (e.arc) fx.push({ k: 'bolt', x: v.x, y: v.y - 6, col: '#ffe45e', t: 0, d: .22 }); if (e.kind === 'counter' && !me) fx.push({ k: 'shield', x: v.x, y: v.y, col: '#ffe98a', t: 0, d: .3 }); if (big && !still) shake = Math.max(shake, e.kind === 'slam' ? 3 : 1);
    }
    else if (e.e === 'miss') { if (v) { say(v.x, v.y - size, 'Miss', '#cfc8ee'); if (!me) { v.fx = 5; v.mt = 0; v.md = .2; } else act(v, 'menghindar'); } }
    else if (e.e === 'kill') { if (!v) return; v.gone = true; v.hp = 0; spark(v.x, v.y - 7, '#ffe6b0', e.boss ? 30 : 8, 60); fx.push({ k: 'coin', x: v.x, y: v.y - 6, t: 0, d: .6 }); if (e.boss && !still) shake = 3; }
    else if (e.e === 'heal' || e.e === 'revive') { if (!v) return; v.hp = e.hp; if (e.e === 'revive') { v.down = false; say(v.x, v.y - 34, 'Revived!', '#ffe98a', true); } else if (e.v > v.max * .02) say(v.x, v.y - 24, '+' + show(e.v), '#7ee0b5'); spark(v.x, v.y - 6, '#7ee0b5', 4, 24); }
    else if (e.e === 'down') { if (v) { v.down = true; v.hp = v.sh = 0; say(v.x, v.y - 26, 'Down!', '#ff8b98', true); } }
    else if (e.e === 'resil') { if (v) { v.resil = e.v; if (e.v <= 0) { say(v.x, v.y - size - 6, 'Resilience Break!', '#ffd24a', true); if (!still) shake = Math.max(shake, 2); } } }
    else if (e.e === 'sync') { if (!v) return; v.hp = e.hp; v.max = v.u.a.hp; if (e.sh !== undefined) v.sh = e.sh; }
    else if (e.e === 'status') { if (v && !Data.STATUS[e.k].buff && e.k !== 'dingin') say(v.x, v.y - size + 8, Data.STATUS[e.k].name, Data.STATUS[e.k].col); }
    else if (e.e === 'skip') { if (v) say(v.x, v.y - size, 'Skipped', '#ffe45e'); }
    else if (e.e === 'summon') { const t = V.get(e.to); if (t && v) fx.push({ k: 'shot', x: v.x + 12, y: v.y - 8, x2: t.x, y2: t.y - 8, col: v.u.summon ? v.u.summon.col : '#8fe07a', t: 0, d: .13 }); }
    else if (e.e === 'pet') petHop = 1;
    else if (e.e === 'slam') { for (const [c, r] of e.cells) { tiles.push({ c, r, s: 1, col: '#ff5a5a', t: .5 }); fx.push({ k: 'hammer', x: cellX(c), y: cellY(r), col: '#ff9a7a', t: .25, d: .5 }); } if (v) v.swing = 1; if (!still) shake = 4; }
    else if (e.e === 'aim') { if (v) say(v.x, v.y - size, 'Winding up!', '#ff8b98', true); }
    else if (e.e === 'wave' && e.boss) banner = { t: 0, text: B.region.bossName };
  }
  const ease = k => 1 - (1 - k) * (1 - k), pos = v => { const k = 1 - ease(Math.min(1, v.mt / v.md)); return { x: v.x + v.fx * k, y: v.y + v.fy * k, moving: v.mt < v.md }; };
  // Tanah ditambah petak catur samar yang ikut bergeser saat berjalan.
  // Tanah dan petaknya dipotret; saat diam hanya satu tempelan, saat berjalan potongan yang sama digeser.
  let plate = null;
  const ground = (img, off, hue) => {
    const w = img.wide ? Math.max(W, Battle.COLS * CW) : img.w, h = Math.round((img.wide ? w * img.height / img.width : img.h) * scale) / scale, o = Math.round(off * scale) / scale, id = hue + '|' + cv.width + '|' + cv.height;
    if (!plate || plate.id !== id) { // petak: dua baris lebih tinggi dari layar supaya bisa digeser
      const c = canvas(cv.width, Math.ceil((H + CH * 2) * scale)), g = c.getContext('2d'); g.scale(scale, scale); g.fillStyle = THEME[hue][0]; g.globalAlpha = img.wide ? .13 : .2; const y0 = TOP % (CH * 2) - CH * 2;
      for (let r = 0; r * CH < H + CH * 5; r++) for (let q = -2; q < Battle.COLS + 2; q++) if ((r + q) & 1) g.fillRect(left() + q * CW, y0 + r * CH, CW, CH); plate = { id, grid: c, still: canvas(cv.width, cv.height), at: null };
    }
    const lay = g => { const im = sharp(img, w, h), x0 = Math.round((W - w) / 2 * scale), hh = Math.round(h * scale), oo = Math.round(o * scale), two = Math.round(CH * 2 * scale); for (let y = oo % hh - hh; y < cv.height; y += hh) g.drawImage(im, x0, y, Math.round(w * scale), hh); g.drawImage(plate.grid, 0, oo % two - two); };
    if (shake > .2) { lx.save(); const m = lx.getTransform(); lx.setTransform(1, 0, 0, 1, m.e, m.f); } else { lx.save(); lx.setTransform(1, 0, 0, 1, 0, 0); }
    if (walking > .05) lay(lx); else { if (plate.at !== o) { plate.at = o; lay(plate.still.getContext('2d')); } lx.drawImage(plate.still, 0, 0); } lx.restore();
  };
  const blots = {}, blot = w => blots[w] || (blots[w] = (() => { const c = canvas(Math.ceil(w * 1.2 * 4), Math.ceil(w * .34 * 4)), g = c.getContext('2d'); g.fillStyle = '#1b143055'; g.beginPath(); g.ellipse(c.width / 2, c.height / 2, c.width / 2, c.height / 2, 0, 0, 7); g.fill(); return c; })());
  const shadow = (x, y, w) => { lx.fillStyle = '#1b143055'; if (Sprites.smooth) return paste(blot(w), x - w * .6, y + .5 - w * .17, w * 1.2, w * .34); lx.fillRect(Math.round(x - w / 2), Math.round(y), w, 2); lx.fillRect(Math.round(x - w / 2) + 1, Math.round(y) - 1, w - 2, 4); };
  const half = v => Math.round(v * 2) / 2; // posisi kelipatan setengah, sama dengan piksel gambar lembar
  const put = (img, x, y) => { const w = img.w || img.width, h = img.h || img.height; paste(img, half(x - w / 2), half(y - h), w, h); };
  const cellBox = (c, r, s, col, a) => { lx.globalAlpha = a; lx.fillStyle = col; lx.fillRect(left() + c * CW + 1, TOP + r * CH + 1, s * CW - 2, s * CH - 2); lx.globalAlpha = 1; };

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
    else if (f.k === 'bolt') { let bx = x; for (let q = 0; q < y; q += 5) { const n = x + Math.round((noise(q + Math.floor(time * 24) + x) - .5) * 12); g.fillRect(Math.min(bx, n), q, Math.abs(n - bx) + 2, 1); g.fillRect(n, q, 2, 5); bx = n; } }
    else if (f.k === 'star' || f.k === 'hammer') { const q = Math.min(1, k * 2), a = x + (1 - q) * 30, b = y - 6 - (1 - q) * 80; if (q < 1) { g.fillRect(Math.round(a - 3), Math.round(b - 3), 7, 7); g.fillStyle = '#fff'; g.fillRect(Math.round(a - 1), Math.round(b - 1), 3, 3); } else ring((k - .5) * 34); }
    else if (f.k === 'ice') { for (let i = -2; i <= 2; i++) { const h = Math.round((14 - Math.abs(i) * 4) * Math.min(1, k * 4) * (k > .7 ? (1 - k) * 3 : 1)); g.fillRect(x + i * 4 - 1, y - h, 3, h); g.fillStyle = '#fff'; g.fillRect(x + i * 4, y - h, 1, Math.max(0, h - 3)); g.fillStyle = f.col; } }
    else if (f.k === 'flame') { for (let i = 0; i < 12; i++) { const a = i * .52 + x, r = 4 + k * 12; g.fillStyle = i % 3 ? f.col : '#ffe45e'; const s = Math.ceil(4 * (1 - k)); g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y - 8 + Math.sin(a) * r * .7 - k * 8), s, s); } }
    else if (f.k === 'shield' || f.k === 'heart' || f.k === 'drop' || f.k === 'wind') { for (let i = 0; i < 6; i++) g.fillRect(Math.round(x - 10 + i * 4), Math.round(y - k * 26 - (i % 3) * 4), 1, 4); }
    else ring(5 + k * 18);
  }

  // Arena tertutup tab lain: kejadian tetap diikuti, tanpa menggambar.
  function skip(B, dt) {
    clock += dt; if (cur !== B) reset(B); flushTo(B, clock); nums = []; fx = []; bits = []; tiles = []; shake = flash = 0;
    for (const [id, v] of V) if (v.gone) V.delete(id); else { v.mt += dt; v.at = (v.at || 0) + dt; v.hurt = 0; }
  }
  function draw(B, S, real, fmt, speed = 1) {
    show = fmt; const raw = Math.min(real, .05), dt = raw * speed; time += raw; clock += dt; pace(real); if (cur !== B) reset(B); flushTo(B, clock);
    const bg = background(B.region.hue), walk = B.phase === 'walk';
    walking += ((walk ? 1 : 0) - walking) * Math.min(1, dt * 8); cam += 62 * dt * walking; if (walking < .05 && !walk) cam += (Math.round(cam / (CH * 2)) * CH * 2 - cam) * Math.min(1, dt * 8); floor += ((walk ? 0 : 1) - floor) * Math.min(1, dt * 6);
    petHop = Math.max(0, petHop - dt * 4); flash = Math.max(0, flash - raw); shake = Math.max(0, shake - raw * 9); tiles = tiles.filter(t => (t.t -= dt) > 0);
    for (const v of V.values()) { v.mt += dt; v.at = (v.at || 0) + dt; v.hurt = Math.max(0, v.hurt - raw); v.swing = Math.max(0, v.swing - dt * 3.4); }
    const oy = 0;
    lx.imageSmoothingEnabled = Sprites.smooth; lx.imageSmoothingQuality = 'low'; lx.setTransform(1, 0, 0, 1, 0, 0); lx.fillStyle = THEME[B.region.hue][0]; if (shake > .2) lx.fillRect(0, 0, cv.width, cv.height); lx.setTransform(scale, 0, 0, scale, 0, oy);
    lx.save(); if (shake > .2) lx.translate(Math.round((Math.random() - .5) * shake * 2), Math.round((Math.random() - .5) * shake));
    ground(bg, cam, B.region.hue);
    // Petak merah berdenyut untuk jurus bos yang akan jatuh
    if (B.mark) for (const [c, r] of B.mark.cells) cellBox(c, r, 1, '#ff3b4e', .3 + Math.sin(time * 9) * .14); for (const t of tiles) cellBox(t.c, t.r, t.s, t.col, t.t * .8);
    const actor = V.get(B.actor); if (actor && !actor.gone && B.phase === 'fight') cellBox(actor.u.c, actor.u.r, actor.u.s, ours(actor) ? '#ffe98a' : '#ff8b98', .28);
    // Gerobak lentera menyusul dari bawah saat berjalan
    cartY += ((walk ? 1 : 0) - cartY) * Math.min(1, dt * 4);
    if (cartY > .02) {
      const cartImg = Sprites.cart(S.cart), wh = Sprites.wheel(), bob = walking > .3 ? Math.round(Math.abs(Math.sin(time * 9))) : 0, x = Math.round(left() + 26), cy = Math.round(TOP + Battle.ROWS * CH + 60 - cartY * 66);
      lx.globalCompositeOperation = 'lighter'; lx.drawImage(light(46, '#ffb648'), x - 39, cy - 60); lx.globalCompositeOperation = 'source-over';
      shadow(x - 2, cy, 24); put(cartImg, x - 3, cy + 2 - bob * .5); if (!cartImg.art) for (const o of [-5, 5]) lx.drawImage(wh, x + o - 4, cy - 6);
    }
    const front = Battle.lead(B); if (B.pet && front) { const hp = pos(V.get(front.id)), im = Sprites.pet(B.pet.id), py = hp.y + 5; shadow(hp.x - 14, py, 9); put(im, hp.x - 14 + petHop * 6, py + 1 - Math.round(Math.sin(petHop * 3.14) * 8 + (walk ? Math.abs(Math.sin(time * 11)) * 2 : 0))); }
    for (const u of B.team) if (u.summon && V.has(u.id)) { const hp = pos(V.get(u.id)); lx.globalAlpha = .9; put(Sprites.summon(u.summon.id), hp.x + 12, hp.y - 10 - Math.abs(Math.sin(time * 4 + u.id)) * 2); lx.globalAlpha = 1; }
    for (const f of fx) if (f.code) drawCode(f, -1); else if (f.t >= 0 && f.back) drawFx(f);
    { const l = [...V.values()].filter(v => ours(v) && !v.down); cxHero = l.length ? l.reduce((n, v) => n + v.x, 0) / l.length : 0; }
    for (const [id, v] of V) if (v.gone && v.hurt <= 0) V.delete(id);
    for (const v of [...V.values()].sort((a, b) => !!b.down - !!a.down || a.y + ours(a) - b.y - ours(b))) if (ours(v)) hero(B, v, walk); else foe(B, v);
    fx = fx.filter(f => (f.t += dt) < f.d); for (const f of fx) if (f.code) drawCode(f, 1); else if (f.t >= 0 && !f.back) drawFx(f);
    bits = bits.filter(b => (b.t -= raw) > 0); for (const b of bits) { b.x += b.vx * raw; b.y += b.vy * raw; b.vy += 90 * raw; lx.fillStyle = b.col; lx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1); }
    if (flash > 0) { lx.globalAlpha = flash; lx.fillStyle = flashCol; lx.fillRect(-9, -9, W + 18, H + 18); lx.globalAlpha = 1; }
    lx.restore(); lx.setTransform(1, 0, 0, 1, 0, 0);
    const X = x => x * scale, Y = y => oy + y * scale, font = p => `800 ${Math.round(p * scale)}px Nunito, sans-serif`;
    cx.textAlign = 'center'; cx.lineJoin = 'round'; nums = nums.filter(n => (n.t += raw * Math.sqrt(speed)) < .85);
    for (const n of nums) { const im = n.im || (n.im = label(n.text, n.col, font(n.big ? 8.5 : 6.6))); cx.globalAlpha = Math.min(1, (.85 - n.t) * 4); const w = im.width / 2, x = Math.max(w, Math.min(cv.width - w, X(n.x + n.vx * n.t))), y = Math.max(Y(TOP - 6), Y(n.y - Math.min(1, n.t * 4) * 7 - n.t * 6)); cx.drawImage(im, Math.round(x - w), Math.round(y - im.base)); } cx.globalAlpha = 1;
    if (S.opt.fps && rate2) { cx.font = font(6); cx.textAlign = 'left'; cx.fillStyle = '#1b1430cc'; cx.fillRect(0, Y(TOP - 14), cx.measureText(rate2).width + 6 * scale, 9 * scale); cx.fillStyle = '#ffe98a'; cx.fillText(rate2, 3 * scale, Y(TOP - 7.5)); cx.textAlign = 'center'; }
    if (banner) { banner.t += real; const k = Math.min(1, banner.t * 4) * Math.min(1, Math.max(0, (1.6 - banner.t) * 4)); cx.globalAlpha = k; cx.fillStyle = '#1b1430cc'; cx.fillRect(0, Y(H * .42), cv.width, 22 * scale); cx.font = font(12).replace('Nunito', 'Pixelify'); cx.fillStyle = '#ffd24a'; cx.fillText(banner.text, cv.width / 2, Y(H * .42 + 15)); cx.globalAlpha = 1; if (banner.t > 1.6) banner = null; }
  }
  // Batang HP dan tanda status di atas kepala
  function bar(v, x, y, w, col) {
    lx.fillStyle = Sprites.INK; lx.fillRect(half(x - w / 2) - .5, y - .5, w + 1, 3); lx.fillStyle = col; lx.fillRect(half(x - w / 2), y, w * Math.max(0, Math.min(1, v.hp / v.max)), 2); if (v.sh > 0) { lx.fillStyle = '#a5e8ff'; lx.fillRect(half(x - w / 2), y, Math.min(w, w * v.sh / v.max), .8); }
    const list = Object.keys(v.u.st).filter(k => v.u.st[k].t > 0).slice(0, 5); list.forEach((k, i) => { const im = Sprites.pip(k); paste(im, half(x - list.length * 3.5 + i * 7), y - 7.5, 6.5, 6.5); });
  }
  function foe(B, v) {
    const f = v.u, sp = Sprites.foe(f.k, B.region.hue, f.boss), p = pos(v), stop = Battle.has(f, 'beku') || Battle.has(f, 'pingsan'), fly = f.f.fly || 0, img = v.hurt > (f.boss ? .08 : 0) ? sp.hurt : sp.img, iw = img.w, ih = img.h;
    const hop = fly ? fly + (stop ? 0 : Math.sin(time * 4 + f.id) * 1.5) : p.moving ? Math.abs(Math.sin(time * 14)) * 3 : 0, sq = fly || stop ? 0 : (Math.sin(time * 4 + f.id) + 1) * .5, k = Math.sin(v.swing * 3.14) * 7, face = v.u.s > 1 || !v.face ? (cxHero > p.x + 4 ? 1 : -1) : v.face, dx = half(p.x + (v.tx || 0) * k), dy = half(p.y + 1 - hop - ih + sq + (v.ty || 0) * k);
    shadow(p.x, p.y, Math.round(iw * .7)); lx.save(); lx.translate(dx, dy); if (face > 0) lx.scale(-1, 1); lx.drawImage(sharp(img, iw, ih), half(-iw / 2), 0, iw, ih - sq); lx.restore();
    if (Battle.has(f, 'beku')) { lx.globalAlpha = .55; lx.fillStyle = '#bfeaff'; lx.fillRect(half(p.x - iw * .4), half(p.y - ih * .8), iw * .8, ih * .8 + 1); lx.globalAlpha = 1; }
    bar(v, p.x, Math.max(TOP - 8, Math.round(p.y - ih - fly - 3)), f.boss === 2 ? 44 : f.boss ? 26 : 15, '#ff6f7f');
  }
  function hero(B, v, walk) {
    const sp = Sprites.hero(v.u.look), p = pos(v), far = v.u.a.range > 1, sw = v.swing, run = walk || p.moving, step = run ? Math.sin(time * 14) : 0, bob = run ? Math.round(Math.abs(step) * 1.5) : 0, toon = sp.rig && sp.rig.draw, lunge = far || toon ? 0 : Math.sin(sw * 3.14) * 9, y = Math.round(p.y + (v.ty || 0) * lunge), x = half(p.x + (v.tx || 0) * lunge), up = back(v), flip = up ? v.face > 0 : v.face < 0 && !walk; // punggung digambar menghadap kiri atas
    const busy = v.act && Rig.CLIPS[v.act] && v.at < Rig.CLIPS[v.act].d; if (B.phase === 'won' && !busy && !v.down) act(v, 'menang'); const at = toon && busy ? Math.floor(v.at * 24) / 24 : v.at || 0, q = sp.rig && Rig.pose(v.act, at); if (up) { q.v = 1; q.x = -q.x; } const maju = toon ? q.x * (flip ? -1 : 1) : 0; // tokoh kartun hanya maju kurang dari setengah petak supaya tidak tertutup lawan
    shadow(x + maju * .4, toon ? y + (/^(tebas|tusuk|tikam|tombak).*\./.test(v.act) && busy ? q.y : 0) : y, 14); const im0 = sp.art || sp.body;
    if (v.down) { if (walk) return; /* naik gerobak sampai gelombang berikutnya */ if (sp.rig && toon) { lx.save(); lx.globalAlpha = .75; lx.translate(x - 12, y - 3); lx.rotate(-1.57); lx.scale(.95, .95); Rig.draw(lx, sp.rig, Rig.zero()); lx.restore(); return; } lx.save(); lx.translate(x, y - 5); lx.rotate(-1.57); const w = im0.w || im0.width, h = im0.h || im0.height; lx.drawImage(im0, -5, -h / 2 - 2, w, h); lx.restore(); return; }
    if (Object.keys(v.u.st).some(k => v.u.st[k].t > 0 && Data.STATUS[k].buff)) { lx.globalCompositeOperation = 'lighter'; lx.drawImage(light(18, '#ff8a4c'), x - 18, y - 28); lx.globalCompositeOperation = 'source-over'; }
    lx.save(); lx.translate(sp.rig ? half(p.x - maju * .6) : x, (sp.rig ? y + 1 : y + 1 - bob) - (v.leap && p.moving ? Math.sin(Math.min(1, v.mt / v.md) * 3.14) * 22 : 0)); if (flip) lx.scale(-1, 1);
    if (sp.rig) { // gerakan dasar (diam atau lari) ditambah gerakan skill yang sedang dipakai
      const step = Math.floor(time * 13 / 6.2832 * 14) % 14, s1 = !toon ? Math.sin(time * 3) : busy ? 0 : Math.round(Math.sin(time * 3) * 6) / 6, r1 = toon ? Math.sin(step / 14 * 6.2832) : Math.sin(time * 14);
      if (run && sp.rig.draw) { q.run = step / 14 * 6.2832; q.flow = 16 + r1 * 4; } else if (run) Rig.add(q, { f: r1 * 32, b: -r1 * 32, a: -r1 * 14, l: 7, h: -r1 * 2, y: -Math.abs(r1) * 1.6, flow: 14 + r1 * 4 }); else Rig.add(q, { h: s1 * 2, a: s1 * 3, y: 0, q: (s1 + 1) * .012, flow: s1 * 3 });
      if (!toon) Rig.draw(lx, sp.rig, q, v.hurt > 0);
      else lx.drawImage(posed([Object.values(v.u.look), run ? 'lari' + step : 'diam' + s1, busy ? v.act + at : '', up, v.hurt > 0].join(), g => { Rig.draw(g, sp.rig, q); if (v.hurt > 0) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .6; g.fillStyle = '#fff'; g.fillRect(-BOX[2], -BOX[3], BOX[0], BOX[1]); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } }), -BOX[2], -BOX[3], BOX[0], BOX[1]);
    } else if (sp.art) { // badan condong mengikuti ayunan
      const im = v.hurt > 0 ? sp.hurt : sp.art, sq = run ? 0 : Math.sin(time * 3) * .4 + .4; lx.rotate((far ? Math.sin(sw * 3.14) * -.1 : sw > .6 ? -.16 : Math.sin(sw / .6 * 3.14) * .26) + step * .04); lx.drawImage(im, half(-im.w / 2 + 1), -im.h + sq, im.w, im.h - sq);
    } else {
      if (sp.cape) lx.drawImage(sp.cape, -11, -14); lx.drawImage(sp.foot, -5 + Math.round(step * 2), -4); lx.drawImage(sp.foot, -Math.round(step * 2), -4); lx.drawImage(v.hurt > 0 ? sp.hurt : sp.body, -7, -2 - sp.body.height);
      lx.save(); lx.translate(5, -7); lx.rotate(.35 + Math.sin(sw * 3.14) * (far ? .5 : 1.3)); lx.drawImage(sp.weapon, -Math.round(sp.weapon.width / 2), -sp.weapon.height + 3); lx.restore(); if (sp.shield) lx.drawImage(sp.shield, 1, -12);
    }
    lx.restore();
    if (v.sh > 0) { lx.strokeStyle = '#a5e8ff'; lx.globalAlpha = .5 + Math.sin(time * 8) * .2; lx.lineWidth = 1; lx.beginPath(); lx.arc(x + .5, y - 11, 16, 0, 7); lx.stroke(); lx.globalAlpha = 1; }
    if (!walk) bar(v, x, Math.round(p.y) - 30, 18, '#5fd39a');
  }
  return { init, size, draw, skip, events, view: id => V.get(id) };
})();
