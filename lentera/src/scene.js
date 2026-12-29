// Menggambar lapangan. Dunia digambar kecil (sekitar 170 piksel lebar) lalu diperbesar bulat, angka damage di atasnya.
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
  const H = 132, GY = 70, TILE = 264, PATH = [46, 108];
  const noise = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const bgs = {};
  // Satu petak TILE x H yang diulang ke samping.
  function background(hue) {
    if (bgs[hue]) return bgs[hue];
    const c = canvas(TILE, H), g = c.getContext('2d');
    if (Sprites.sheets.bg) { // lembar latar: petak dan cerminannya, supaya sambungannya tidak terlihat
      const w = 504, h = 376, x = hue % 2 * w, y = (hue >> 1) * h, big = canvas(w * 2, h), b = big.getContext('2d');
      b.drawImage(Sprites.sheets.bg, x, y, w, h, 0, 0, w, h); b.translate(w * 2, 0); b.scale(-1, 1); b.drawImage(Sprites.sheets.bg, x, y, w, h, 0, 0, w, h);
      big.w = w * 2 * H / h; return bgs[hue] = big;
    }
    const [edge, land, patch, path, rim, grass, leaf, tree] = THEME[hue], px = (x, y, w, h, col) => { g.fillStyle = col; x = Math.round(x); for (const o of [0, -TILE, TILE]) g.fillRect(x + o, Math.round(y), w, h); };
    const blob = (x, y, rx, ry, col) => { for (let r = -ry; r <= ry; r++) { const w = Math.round(rx * Math.sqrt(1 - r * r / (ry * ry + 1)) + noise(x + r) * 2); px(x - w, y + r, w * 2, 1, col); } };
    g.fillStyle = land; g.fillRect(0, 0, TILE, H);
    for (let i = 0; i < 26; i++) blob(noise(i + hue) * TILE, noise(i + 40) * H, 8 + noise(i + 9) * 14, 3 + Math.floor(noise(i + 3) * 5), patch);
    const wave = (x, s) => Math.round(Math.sin(x * Math.PI * 4 / TILE + s) * 3 + Math.sin(x * Math.PI * 14 / TILE + s) * 1.2);
    for (let x = 0; x < TILE; x++) { const a = PATH[0] + wave(x, 1), b = PATH[1] + wave(x, 4); px(x, a, 1, b - a, path); px(x, a, 1, 2, rim); px(x, b - 1, 1, 1, shade(path, .18)); px(x, b, 1, 2, rim); }
    for (let i = 0; i < 70; i++) px(noise(i + 7) * TILE, PATH[0] + 6 + noise(i + 99) * (PATH[1] - PATH[0] - 12), 2 + Math.floor(noise(i * 5) * 4), 1, i % 3 ? shade(path, -.09) : shade(path, .14));
    for (let i = 0; i < 90; i++) { const x = noise(i + 31) * TILE, y = i % 2 ? noise(i + 77) * (PATH[0] - 6) : PATH[1] + 5 + noise(i + 77) * 22; px(x, y, 1, 2, grass); px(x + 2, y + 1, 1, 1, grass); if (i % 7 === 0) px(x + 1, y - 1, 1, 1, '#fff'); }
    const plant = (x, y, h) => {
      const c1 = shade(leaf, -.25), c2 = shade(leaf, .16); blob(x + 2, y, 8, 2, edge);
      if (tree === 'pohon') { px(x - 1, y - 6, 3, 6, '#7a5236'); blob(x, y - 13, 9, 8, c1); blob(x - 1, y - 14, 8, 6, leaf); blob(x - 3, y - 16, 4, 3, c2); }
      else if (tree === 'pinus' || tree === 'salju') { px(x - 1, y - 3, 3, 3, '#6b4a36'); for (let r = 0; r < h; r++) { const w = 1 + Math.floor((r % 7) * .8 + r * .22); px(x - w, y - h - 3 + r, w, 1, tree === 'salju' && r % 7 < 3 ? '#ffffff' : leaf); px(x, y - h - 3 + r, w, 1, tree === 'salju' && r % 7 < 2 ? '#dcecfa' : c1); } }
      else if (tree === 'kaktus') { px(x, y - h, 5, h, leaf); px(x, y - h, 1, h, c2); px(x - 5, y - h + 5, 3, 6, leaf); px(x - 5, y - h + 10, 5, 2, leaf); px(x + 7, y - h + 2, 3, 6, c1); px(x + 5, y - h + 7, 5, 2, c1); }
      else if (tree === 'mati') { px(x, y - h, 3, h, leaf); px(x, y - h, 1, h, c2); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) px(x + 1 + (i % 2 ? j : -j), y - h + 5 + i * 3 - j, 1, 2, leaf); }
      else if (tree === 'tiang') { px(x - 4, y - 3, 10, 3, c1); px(x - 3, y - h, 8, h - 2, leaf); px(x - 3, y - h, 2, h - 2, c2); px(x + 3, y - h, 2, h - 2, c1); if (h > 17) px(x - 5, y - h - 2, 12, 3, c2); }
      else if (tree === 'batu') { for (let r = 0; r < h - 5; r++) { const w = 2 + Math.floor(r * .55); px(x - w, y - h + 5 + r, w, 1, c2); px(x, y - h + 5 + r, w, 1, c1); } px(x - 6, y + 2, 9, 1, '#ff7a3c'); px(x + 1, y + 3, 7, 1, '#ffc85a'); }
      else for (let r = 0; r < h; r++) { const w = r < 5 ? 1 + Math.floor(r * .8) : 4; px(x - w, y - h + r, w, 1, c2); px(x, y - h + r, w, 1, c1); }
    };
    const spots = []; for (let i = 0; i < 13; i++) spots.push([i * TILE / 13 + noise(i + hue * 5) * 12, 24 + noise(i + 60) * 18, 14 + Math.floor(noise(i + 11) * 8)], [i * TILE / 13 + 8 + noise(i + hue * 3) * 12, 124 + noise(i + 20) * 12, 13 + Math.floor(noise(i + 17) * 6)]);
    for (const [x, y, h] of spots.sort((a, b) => a[1] - b[1])) plant(Math.round(x), Math.round(y), h);
    c.w = TILE; return bgs[hue] = c;
  }

  let cv, cx, lx, W = 170, scale = 2, cam = 0, time = 0, shake = 0, walking = 0, petHop = 0, flash = 0, flashCol = '#fff', banner = null, still = false, cartX = 17, floor = 0;
  let nums = [], fx = [], bits = [], queue = [], clock = 0, V = new Map(), cur = null, tiles = [];
  const glow = {}, CW = 20, CH = 15, TOP = 43; // ukuran petak di layar
  function light(r, col) { return glow[r + col] || (glow[r + col] = (() => { const c = canvas(r * 2, r * 2), g = c.getContext('2d'); for (let k = 4; k > 0; k--) { g.fillStyle = col; g.globalAlpha = .075; const q = r * k / 4; for (let y = -q; y < q; y++) { const w = Math.round(Math.sqrt(q * q - y * y)); g.fillRect(r - w, Math.round(r + y), w * 2, 1); } } return c; })()); }
  function init(el) { cv = el; cx = lx = cv.getContext('2d'); still = matchMedia('(prefers-reduced-motion: reduce)').matches; size(); addEventListener('resize', size); }
  function size() { const r = cv.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1); if (!r.width) return; cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); scale = Math.max(1, Math.round(Math.max(cv.width / 178, cv.height / H))); W = Math.ceil(cv.width / scale); }
  const say = (x, y, text, col, big) => { if (nums.length > 40) nums.shift(); const pile = nums.filter(n => n.t < .25 && Math.abs(n.x - x) < 12).length; nums.push({ x, y: y - pile * 6, text, col, big, t: 0, vx: (Math.random() - .5) * 8 }); };
  const spark = (x, y, col, n, sp = 40) => { for (let i = 0; i < n && bits.length < 160; i++) { const a = Math.random() * 7, v = sp * (.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, col, t: .3 + Math.random() * .35 }); } };
  const left = () => (W - Battle.COLS * CW) / 2, cellX = (c, s = 1) => left() + (c + s / 2) * CW, cellY = (r, s = 1) => TOP + (r + s) * CH - 3;

  // Layar menyimpan salinan tiap petarung (V), yang berubah tepat saat kejadiannya tampil. Aturan sudah lebih dulu selesai di Battle.
  const view = (B, u) => ({ u, x: cellX(u.c, u.s), y: cellY(u.r, u.s), fx: 0, fy: 0, mt: 1, md: 1, hp: u.hp, max: u.max || u.a.hp, sh: u.shield, hurt: 0, swing: 0, dir: 0, gone: false });
  function reset(B) { cur = B; V = new Map([[0, view(B, B.hero)]]); queue = []; clock = 0; nums = []; fx = []; tiles = []; banner = null; }
  function events(B) { if (cur !== B) reset(B); for (const e of B.ev) { if (e.e === 'turn') { if (queue.length) flushTo(B, Infinity); clock = 0; } queue.push(e); } }
  let show = String;
  function flushTo(B, t) { queue = queue.filter(e => { if ((e.at || 0) > t) return true; play(B, e); return false; }); }
  // Cara gambar awal bergerak dan apakah gambarnya berdiri di tanah (1). 'panggil' muncul di depan tokoh.
  const VFX = Object.fromEntries(Object.entries({
    terbang0: 'apibola tikam bulan tombak rantai tpetir surya', terbang1: 'pusaran lumut badai wabah', jatuh0: 'percik', jatuh1: 'bara palu hukuman bintang',
    tempat0: 'tebas hantam napas dinding sumpah fokus darah berkat seribu titah musim', tempat1: 'pakues embun angin mataair amuk gempa cahaya lingkar restu benteng', panggil0: 'nagaroh', panggil1: 'rimba golem',
  }).flatMap(([k, v]) => v.split(' ').map(id => [id, [k.slice(0, -1), +k.slice(-1)]]))), AIM = new Set(['apibola', 'tikam', 'tombak']);
  const act = (v, name) => { v.act = name; v.at = 0; };
  const color = (e) => e.kind === 'foe' || e.id === 0 ? '#ff7f8c' : e.k === 'racun' ? '#b9e65a' : Data.ELEM[e.el] ? Data.ELEM[e.el].col : '#fff';
  function play(B, e) {
    if (e.e === 'spawn') { const v = view(B, e.u); v.fx = 50; v.mt = 0; v.md = .35; V.set(e.u.id, v); return; }
    const v = V.get(e.id), H0 = V.get(0), size = v ? (v.u.s === 2 ? 30 : 22) : 0;
    if (e.e === 'move') { if (!v) return; const x = cellX(e.c, v.u.s), y = cellY(e.r, v.u.s), p = pos(v); v.fx = p.x - x; v.fy = p.y - y; v.x = x; v.y = y; v.mt = 0; v.md = e.d; }
    else if (e.e === 'attack') { const a = V.get(e.id), t = V.get(e.to); if (!a || !t) return; a.swing = 1; a.dir = Math.sign(t.x - a.x) || (e.id ? -1 : 1); a.ty = Math.sign(t.y - a.y); const col = e.id ? '#d3a0ff' : Sprites.LOOK[B.cls].wc; if (!e.id) act(a, e.far ? 'tembakBiasa' : 'tebasBiasa'); if (e.far) fx.push({ k: 'shot', x: a.x + a.dir * 9, y: a.y - 11, x2: t.x, y2: t.y - 9, col, t: e.id ? 0 : -.08, d: .14 }); else if (!e.id) fx.push({ k: 'slash', x: t.x - 4, y: t.y - 9, col, t: -.1, d: .16 }); else fx.push({ k: 'slash', x: t.x + 4, y: t.y - 9, col: '#ffb0b8', t: 0, d: .16 }); }
    else if (e.e === 'skill') {
      H0.swing = 1; const list = e.to.map(id => V.get(id)).filter(Boolean); H0.dir = list[0] ? Math.sign(list[0].x - H0.x) || 1 : 1; say(H0.x, H0.y + 17, Data.SKILLS[e.sk].name, e.col, true);
      act(H0, e.sk); const own = Sprites.vfx(e.sk), self = !list.length, [how, base] = VFX[e.sk], wide = { satu: 1.1, dekat: 1.15, baris: 1.1, semua: 1 }[e.area], flip = H0.dir < 0;
      // Gambar awal terbang, jatuh, atau tumbuh di sasaran; gambar benturan muncul bersama angka damage. Efek milik tokoh sendiri digambar di belakangnya.
      for (const o of self ? [H0] : list) {
        tiles.push({ c: o.u.c, r: o.u.r, s: o.u.s, col: e.col, t: .6 }); if (!own) { fx.push({ k: e.icon, x: o.x, y: o.y, col: e.col, t: .1 - Rig.HIT, d: .5 }); continue; }
        const [im, im2] = own, z = wide * (o.u.s === 2 ? 1.35 : 1), x = o.x + (how === 'panggil' ? 13 * H0.dir : 0), y = i => base ? o.y + 3 - i.h * z / 2 : o.y - 10, fly = how === 'terbang' && !self, from = fly ? [H0.x + H0.dir * 12, H0.y - 11] : how === 'jatuh' ? [x - 14 * H0.dir, y(im) - 34] : [x, y(im)];
        fx.push({ im, x: from[0], y: from[1], x2: x, y2: y(im), flip, z, back: self, rot: how === 'terbang' && AIM.has(e.sk) ? Math.atan2(y(im) - from[1], Math.abs(x - from[0])) : 0, t: -.1, d: Rig.HIT - .12 }, { im: im2, x, y: y(im2), x2: x, y2: y(im2) - (self && !base ? 5 : 0), base, flip, z, hit: true, back: self, t: .02 - Rig.HIT, d: self ? .62 : .46 });
      }
      if (e.area === 'semua' && list.length && !still) { flash = .22; flashCol = e.col; shake = Math.max(shake, 1.6); }
    }
    else if (e.e === 'hit') {
      if (!v) return; v.hp = e.hp; v.sh = e.sh; v.hurt = .16; if (!v.u.id && e.kind !== 'dot' && !(v.act && Rig.CLIPS[v.act] && v.at < Rig.CLIPS[v.act].d)) act(v, e.block ? 'tangkis' : 'kena'); const y = v.y - size, tail = e.weak ? '!' : ''; const big = e.crit || e.kind === 'slam';
      say(v.x, y, (e.block ? 'Block ' : '') + show(e.v) + tail, e.block ? '#b9c9e8' : e.crit ? '#ffd24a' : color(e), big || e.weak); spark(v.x, v.y - 8, color(e), e.crit ? 7 : 3); if (big && !still) shake = Math.max(shake, e.kind === 'slam' ? 3 : 1);
    }
    else if (e.e === 'miss') { if (v) { say(v.x, v.y - size, 'Meleset', '#cfc8ee'); if (v.u.id) { v.fx = 5; v.mt = 0; v.md = .2; } else act(v, 'menghindar'); } }
    else if (e.e === 'kill') { if (!v) return; v.gone = true; v.hp = 0; spark(v.x, v.y - 7, '#ffe6b0', e.boss ? 30 : 8, 60); fx.push({ k: 'coin', x: v.x, y: v.y - 6, t: 0, d: .6 }); if (e.boss && !still) shake = 3; }
    else if (e.e === 'heal' || e.e === 'revive') { H0.hp = e.hp; if (e.e === 'revive') say(H0.x, H0.y - 34, 'Bangkit!', '#ffe98a', true); else if (e.v > H0.max * .02) say(H0.x, H0.y - 24, '+' + show(e.v), '#7ee0b5'); spark(H0.x, H0.y - 6, '#7ee0b5', 4, 24); }
    else if (e.e === 'sync') { H0.hp = e.hp; H0.max = B.hero.a.hp; if (e.sh !== undefined) H0.sh = e.sh; }
    else if (e.e === 'status') { if (v && !Data.STATUS[e.k].buff && e.k !== 'dingin') say(v.x, v.y - size + 8, Data.STATUS[e.k].name, Data.STATUS[e.k].col); }
    else if (e.e === 'skip') { if (v) say(v.x, v.y - size, 'Lewat', '#ffe45e'); }
    else if (e.e === 'summon') { const t = V.get(e.to); if (t) fx.push({ k: 'shot', x: H0.x + 12, y: H0.y - 8, x2: t.x, y2: t.y - 8, col: B.summon ? B.summon.col : '#8fe07a', t: 0, d: .13 }); }
    else if (e.e === 'pet') petHop = 1;
    else if (e.e === 'slam') { for (const [c, r] of e.cells) { tiles.push({ c, r, s: 1, col: '#ff5a5a', t: .5 }); fx.push({ k: 'hammer', x: cellX(c), y: cellY(r), col: '#ff9a7a', t: .25, d: .5 }); } if (v) v.swing = 1; if (!still) shake = 4; }
    else if (e.e === 'aim') { if (v) say(v.x, v.y - size, 'Ancang-ancang!', '#ff8b98', true); }
    else if (e.e === 'wave' && e.boss) banner = { t: 0, text: B.region.bossName };
  }
  const ease = k => 1 - (1 - k) * (1 - k), pos = v => { const k = 1 - ease(Math.min(1, v.mt / v.md)); return { x: v.x + v.fx * k, y: v.y + v.fy * k, moving: v.mt < v.md }; };
  const tile = (img, off) => { let x = -(Math.round(off * 2) / 2 % img.w); for (; x < W; x += img.w) lx.drawImage(img, x, 0, img.w, H); };
  const shadow = (x, y, w) => { lx.fillStyle = '#1b143055'; lx.fillRect(Math.round(x - w / 2), Math.round(y), w, 2); lx.fillRect(Math.round(x - w / 2) + 1, Math.round(y) - 1, w - 2, 4); };
  const half = v => Math.round(v * 2) / 2; // posisi kelipatan setengah, sama dengan piksel gambar lembar
  const put = (img, x, y) => { const w = img.w || img.width, h = img.h || img.height; lx.drawImage(img, half(x - w / 2), half(y - h), w, h); };
  const cellBox = (c, r, s, col, a) => { lx.globalAlpha = a; lx.fillStyle = col; lx.fillRect(left() + c * CW + 1, TOP + r * CH + 1, s * CW - 2, s * CH - 2); lx.globalAlpha = 1; };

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

  function draw(B, S, real, fmt, speed = 1) {
    show = fmt; const raw = Math.min(real, .05), dt = raw * speed; time += raw; clock += dt; if (cur !== B) reset(B); flushTo(B, clock);
    const bg = background(B.region.hue), walk = B.phase === 'walk' && !B.hero.dead;
    walking += ((walk ? 1 : 0) - walking) * Math.min(1, dt * 8); cam += 62 * dt * walking; floor += ((walk ? 0 : 1) - floor) * Math.min(1, dt * 6);
    petHop = Math.max(0, petHop - dt * 4); flash = Math.max(0, flash - raw); shake = Math.max(0, shake - raw * 9); tiles = tiles.filter(t => (t.t -= dt) > 0);
    for (const v of V.values()) { v.mt += dt; v.at = (v.at || 0) + dt; v.hurt = Math.max(0, v.hurt - raw); v.swing = Math.max(0, v.swing - dt * 3.4); }
    const oy = Math.round((cv.height - H * scale) * .75); // sisa tinggi dipotong dari atas
    lx.imageSmoothingEnabled = false; lx.setTransform(1, 0, 0, 1, 0, 0); lx.fillStyle = THEME[B.region.hue][0]; lx.fillRect(0, 0, cv.width, cv.height); lx.setTransform(scale, 0, 0, scale, 0, oy);
    lx.save(); if (shake > .2) lx.translate(Math.round((Math.random() - .5) * shake * 2), Math.round((Math.random() - .5) * shake));
    tile(bg, cam);
    // Petak: garis tipis saat bertarung, merah berdenyut untuk jurus bos yang akan jatuh
    if (floor > .05) { lx.fillStyle = Sprites.INK; lx.globalAlpha = .13 * floor; for (let c = 0; c <= Battle.COLS; c++) lx.fillRect(Math.round(left() + c * CW), TOP, .5, Battle.ROWS * CH); for (let r = 0; r <= Battle.ROWS; r++) lx.fillRect(left(), TOP + r * CH, Battle.COLS * CW, .5); lx.globalAlpha = 1; }
    if (B.mark) for (const [c, r] of B.mark.cells) cellBox(c, r, 1, '#ff3b4e', .3 + Math.sin(time * 9) * .14); for (const t of tiles) cellBox(t.c, t.r, t.s, t.col, t.t * .8);
    const actor = V.get(B.actor); if (actor && !actor.gone && B.phase === 'fight') cellBox(actor.u.c, actor.u.r, actor.u.s, actor.u.id ? '#ff8b98' : '#ffe98a', .28);
    // Gerobak lentera menepi selama pertarungan
    cartX += ((walk ? 17 : -24) - cartX) * Math.min(1, dt * 4);
    if (cartX > -22) {
      const cartImg = Sprites.cart(S.cart), wh = Sprites.wheel(), cy = GY + 14, bob = walking > .3 ? Math.round(Math.abs(Math.sin(time * 9))) : 0, x = Math.round(cartX);
      lx.globalCompositeOperation = 'lighter'; lx.drawImage(light(46, '#ffb648'), x - 39, cy - 60); lx.globalCompositeOperation = 'source-over';
      shadow(x - 2, cy, 24); put(cartImg, x - 3, cy + 2 - bob * .5); if (!cartImg.art) for (const o of [-5, 5]) lx.drawImage(wh, x + o - 4, cy - 6);
    }
    const h0 = V.get(0), hp = pos(h0);
    if (B.pet) { const im = Sprites.pet(B.pet.id), py = hp.y + 5; shadow(hp.x - 14, py, 9); put(im, hp.x - 14 + petHop * 6, py + 1 - Math.round(Math.sin(petHop * 3.14) * 8 + (walk ? Math.abs(Math.sin(time * 11)) * 2 : 0))); }
    if (B.summon) { lx.globalAlpha = .9; put(Sprites.summon(B.summon.id), hp.x - 2, hp.y - 8 - Math.abs(Math.sin(time * 4)) * 2); lx.globalAlpha = 1; }
    for (const f of fx) if (f.t >= 0 && f.back) drawFx(f);
    for (const [id, v] of V) if (v.gone && v.hurt <= 0) V.delete(id);
    for (const v of [...V.values()].sort((a, b) => a.y - b.y)) if (v.u.id) foe(B, v); else hero(B, S, v, walk);
    fx = fx.filter(f => (f.t += dt) < f.d); for (const f of fx) if (f.t >= 0 && !f.back) drawFx(f);
    bits = bits.filter(b => (b.t -= raw) > 0); for (const b of bits) { b.x += b.vx * raw; b.y += b.vy * raw; b.vy += 90 * raw; lx.fillStyle = b.col; lx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1); }
    if (flash > 0) { lx.globalAlpha = flash; lx.fillStyle = flashCol; lx.fillRect(-4, -9, W + 8, H + 18); lx.globalAlpha = 1; }
    lx.restore(); lx.setTransform(1, 0, 0, 1, 0, 0);
    const X = x => x * scale, Y = y => oy + y * scale, font = p => `800 ${Math.round(p * scale)}px Nunito, sans-serif`;
    cx.textAlign = 'center'; cx.lineJoin = 'round'; nums = nums.filter(n => (n.t += raw * Math.sqrt(speed)) < .85);
    for (const n of nums) { cx.font = font(n.big ? 8.5 : 6.6); cx.globalAlpha = Math.min(1, (.85 - n.t) * 4); cx.lineWidth = scale * 1.6; cx.strokeStyle = Sprites.INK; const w = cx.measureText(n.text).width / 2 + 4, x = Math.max(w, Math.min(cv.width - w, X(n.x + n.vx * n.t))), y = Math.max(Y(TOP + 3), Y(n.y - Math.min(1, n.t * 4) * 7 - n.t * 6)); cx.strokeText(n.text, x, y); cx.fillStyle = n.col; cx.fillText(n.text, x, y); } cx.globalAlpha = 1;
    if (banner) { banner.t += real; const k = Math.min(1, banner.t * 4) * Math.min(1, Math.max(0, (1.6 - banner.t) * 4)); cx.globalAlpha = k; cx.fillStyle = '#1b1430cc'; cx.fillRect(0, Y(58), cv.width, 22 * scale); cx.font = font(12).replace('Nunito', 'Pixelify'); cx.fillStyle = '#ffd24a'; cx.fillText(banner.text, cv.width / 2, Y(73)); cx.globalAlpha = 1; if (banner.t > 1.6) banner = null; }
  }
  // Batang HP dan tanda status di atas kepala
  function bar(v, x, y, w, col) {
    lx.fillStyle = Sprites.INK; lx.fillRect(half(x - w / 2) - .5, y - .5, w + 1, 3); lx.fillStyle = col; lx.fillRect(half(x - w / 2), y, w * Math.max(0, Math.min(1, v.hp / v.max)), 2); if (v.sh > 0) { lx.fillStyle = '#a5e8ff'; lx.fillRect(half(x - w / 2), y, Math.min(w, w * v.sh / v.max), .8); }
    const list = Object.keys(v.u.st).filter(k => v.u.st[k].t > 0).slice(0, 5); list.forEach((k, i) => { const im = Sprites.pip(k); lx.drawImage(im, half(x - list.length * 3.5 + i * 7), y - 7.5, 6.5, 6.5); });
  }
  function foe(B, v) {
    const f = v.u, sp = Sprites.foe(f.k, B.region.hue, f.boss), p = pos(v), stop = Battle.has(f, 'beku') || Battle.has(f, 'pingsan'), fly = f.f.fly || 0, img = v.hurt > (f.boss ? .08 : 0) ? sp.hurt : sp.img, iw = img.w, ih = img.h;
    const hop = fly ? fly + (stop ? 0 : Math.sin(time * 4 + f.id) * 1.5) : p.moving ? Math.abs(Math.sin(time * 14)) * 3 : 0, sq = fly || stop ? 0 : (Math.sin(time * 4 + f.id) + 1) * .5, k = Math.sin(v.swing * 3.14) * 7;
    shadow(p.x, p.y, Math.round(iw * .7)); lx.drawImage(img, half(p.x - iw / 2 + (v.dir || -1) * k), half(p.y + 1 - hop - ih + sq + (v.ty || 0) * k * .5), iw, ih - sq);
    if (Battle.has(f, 'beku')) { lx.globalAlpha = .55; lx.fillStyle = '#bfeaff'; lx.fillRect(half(p.x - iw * .4), half(p.y - ih * .8), iw * .8, ih * .8 + 1); lx.globalAlpha = 1; }
    bar(v, p.x, Math.round(p.y - ih - fly - 3), f.boss === 2 ? 44 : f.boss ? 26 : 15, '#ff6f7f');
  }
  function hero(B, S, v, walk) {
    const sp = Sprites.hero(S.cls), p = pos(v), far = B.hero.a.range > 1, sw = v.swing, run = walk || p.moving, step = run ? Math.sin(time * 14) : 0, bob = run ? Math.round(Math.abs(step) * 1.5) : 0, y = Math.round(p.y), x = half(p.x + (far ? 0 : Math.sin(sw * 3.14) * 9 * (v.dir || 1))), flip = v.dir < 0 && !walk && sw > 0;
    shadow(x, y, 14); const im0 = sp.art || sp.body;
    if (B.hero.dead && v.hp <= 0) { lx.save(); lx.translate(x, y - 5); lx.rotate(-1.57); const w = im0.w || im0.width, h = im0.h || im0.height; lx.drawImage(im0, -5, -h / 2 - 2, w, h); lx.restore(); return; }
    if (Object.keys(v.u.st).some(k => v.u.st[k].t > 0 && Data.STATUS[k].buff)) { lx.globalCompositeOperation = 'lighter'; lx.drawImage(light(18, '#ff8a4c'), x - 18, y - 28); lx.globalCompositeOperation = 'source-over'; }
    lx.save(); lx.translate(sp.rig ? half(p.x) : x, sp.rig ? y + 1 : y + 1 - bob); const busy = v.act && Rig.CLIPS[v.act] && v.at < Rig.CLIPS[v.act].d; if (sp.rig ? v.dir < 0 && !walk && busy : flip) lx.scale(-1, 1);
    if (sp.rig) { // gerakan dasar (diam atau lari) ditambah gerakan skill yang sedang dipakai
      if (B.phase === 'won' && !busy) act(v, 'menang'); const q = Rig.pose(v.act, v.at || 0), s1 = Math.sin(time * 3), r1 = Math.sin(time * 14);
      if (run) Rig.add(q, { f: r1 * 32, b: -r1 * 32, a: -r1 * 14, l: 7, h: -r1 * 2, y: -Math.abs(r1) * 1.6, flow: 14 + r1 * 4 }); else Rig.add(q, { h: s1 * 2, a: s1 * 3, y: 0, q: (s1 + 1) * .012, flow: s1 * 3 });
      Rig.draw(lx, sp.rig, q, v.hurt > 0);
    } else if (sp.art) { // badan condong mengikuti ayunan
      const im = v.hurt > 0 ? sp.hurt : sp.art, sq = run ? 0 : Math.sin(time * 3) * .4 + .4; lx.rotate((far ? Math.sin(sw * 3.14) * -.1 : sw > .6 ? -.16 : Math.sin(sw / .6 * 3.14) * .26) + step * .04); lx.drawImage(im, half(-im.w / 2 + 1), -im.h + sq, im.w, im.h - sq);
    } else {
      if (sp.cape) lx.drawImage(sp.cape, -11, -14); lx.drawImage(sp.foot, -5 + Math.round(step * 2), -4); lx.drawImage(sp.foot, -Math.round(step * 2), -4); lx.drawImage(v.hurt > 0 ? sp.hurt : sp.body, -7, -2 - sp.body.height);
      lx.save(); lx.translate(5, -7); lx.rotate(.35 + Math.sin(sw * 3.14) * (far ? .5 : 1.3)); lx.drawImage(sp.weapon, -Math.round(sp.weapon.width / 2), -sp.weapon.height + 3); lx.restore(); if (sp.shield) lx.drawImage(sp.shield, 1, -12);
    }
    lx.restore();
    if (v.sh > 0) { lx.strokeStyle = '#a5e8ff'; lx.globalAlpha = .5 + Math.sin(time * 8) * .2; lx.lineWidth = 1; lx.beginPath(); lx.arc(x + .5, y - 11, 16, 0, 7); lx.stroke(); lx.globalAlpha = 1; }
    if (!walk) bar(v, x, y - 30, 18, '#5fd39a');
  }
  return { init, size, draw, events, get hero() { return V.get(0); } };
})();
