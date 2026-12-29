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
      const x = hue % 2 * 340, y = (hue >> 1) * 256, big = canvas(704, H * 2), b = big.getContext('2d'), w = 352; b.imageSmoothingEnabled = false; b.drawImage(Sprites.sheets.bg, x, y, 340, 256, 0, 0, w, H * 2); b.translate(w * 2, 0); b.scale(-1, 1); b.drawImage(Sprites.sheets.bg, x, y, 340, 256, 0, 0, w, H * 2);
      big.w = w; // digambar separuh ukuran: 352 satuan untuk 704 piksel return bgs[hue] = big;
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

  let cv, cx, lx, W = 170, scale = 2, cam = 0, time = 0, shake = 0, walking = 0, lunge = 0, petHop = 0, flash = 0, banner = null, still = false;
  let nums = [], fx = [], bits = [], ghosts = [];
  const glow = {};
  function light(r, col) { return glow[r + col] || (glow[r + col] = (() => { const c = canvas(r * 2, r * 2), g = c.getContext('2d'); for (let k = 4; k > 0; k--) { g.fillStyle = col; g.globalAlpha = .075; const q = r * k / 4; for (let y = -q; y < q; y++) { const w = Math.round(Math.sqrt(q * q - y * y)); g.fillRect(r - w, Math.round(r + y), w * 2, 1); } } return c; })()); }
  function init(el) { cv = el; cx = lx = cv.getContext('2d'); still = matchMedia('(prefers-reduced-motion: reduce)').matches; size(); addEventListener('resize', size); }
  function size() { const r = cv.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1); if (!r.width) return; cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); scale = Math.max(1, Math.round(Math.max(cv.width / 178, cv.height / H))); W = Math.ceil(cv.width / scale); }
  const say = (x, y, text, col, big) => { if (nums.length > 40) nums.shift(); nums.push({ x, y, text, col, big, t: 0, vx: (Math.random() - .5) * 10 }); };
  const spark = (x, y, col, n, sp = 40) => { for (let i = 0; i < n && bits.length < 160; i++) { const a = Math.random() * 7, v = sp * (.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, col, t: .3 + Math.random() * .35 }); } };

  function events(B, fmt) {
    for (const e of B.ev) {
      const y = GY + 4 + (e.lane || 0), hy = GY + 5 + B.hero.lane;
      if (e.e === 'hit') { say(e.x, y - (e.boss === 2 ? 34 : 24), fmt(e.v), e.crit ? '#ffd24a' : e.kind === 'skill' ? '#ffb08a' : e.kind === 'pet' ? '#a5e8ff' : '#ffffff', e.crit); spark(e.x, y - 8, e.crit ? '#ffd24a' : '#fff', e.crit ? 5 : 2); if (e.crit && !still) shake = Math.max(shake, .8); }
      else if (e.e === 'burn') say(e.x + 5, y - 12, fmt(e.v), e.col);
      else if (e.e === 'kill') { spark(e.x, y - 7, Sprites.shade('#ffd98a', .1), e.boss ? 30 : 8, 60); fx.push({ k: 'coin', x: e.x, y: y - 6, t: 0, d: .6 }); if (e.boss && !still) shake = 3; }
      else if (e.e === 'heal') { if (B.hero.hp < B.hero.st.hp * .995 || e.v > B.hero.st.hp * .1) say(B.hero.x, hy - 30, '+' + fmt(e.v), '#7ee0b5'); spark(B.hero.x, hy - 8, '#7ee0b5', 3, 20); }
      else if (e.e === 'hurt') { say(B.hero.x - 6, hy - 26, fmt(e.v), '#ff6f7f'); if (e.far) fx.push({ k: 'shot', x: e.x, y: y - 10, x2: B.hero.x, y2: hy - 10, col: '#c77dff', t: 0, d: .18 }); }
      else if (e.e === 'attack') { if (e.far) fx.push({ k: 'shot', x: B.hero.x + 12, y: hy - 14, x2: e.x, y2: y - 8, col: Sprites.LOOK[B.cls].wc, t: 0, d: .16 }); else { lunge = 1; fx.push({ k: 'slash', x: e.x - 4, y: y - 9, col: Sprites.LOOK[B.cls].wc, t: 0, d: .16 }); } }
      else if (e.e === 'skill') { lunge = 1; for (const [x, l] of e.xs.length ? e.xs : [[B.hero.x, B.hero.lane]]) fx.push({ k: e.icon, x, y: GY + 4 + l, col: e.col, t: 0, d: .5 }); if (e.area === 'semua' && !still) { flash = .25; flashCol = e.col; shake = Math.max(shake, 1.6); } }
      else if (e.e === 'pet') petHop = 1;
      else if (e.e === 'wave' && e.boss) banner = { t: 0, text: B.region.bossName };
    }
  }
  let flashCol = '#fff';
  const tile = (img, off) => { let x = -(Math.round(off * 2) / 2 % img.w); for (; x < W; x += img.w) lx.drawImage(img, x, 0, img.w, H); };
  const shadow = (x, y, w) => { lx.fillStyle = '#1b143055'; lx.fillRect(Math.round(x - w / 2), y, w, 2); lx.fillRect(Math.round(x - w / 2) + 1, y - 1, w - 2, 4); };
  const half = v => Math.round(v * 2) / 2; // posisi kelipatan setengah, sama dengan piksel gambar lembar
  const put = (img, x, y) => { const w = img.w || img.width, h = img.h || img.height; lx.drawImage(img, half(x - w / 2), half(y - h), w, h); };

  function drawFx(f) {
    const k = f.t / f.d, x = Math.round(f.x), y = Math.round(f.y), g = lx; g.fillStyle = f.col;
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

  function draw(B, S, dt, fmt) {
    const raw = dt; dt = Math.min(dt, .05); time += dt; const h = B.hero, bg = background(B.region.hue), walk = B.phase === 'walk' && !h.dead;
    walking += ((walk ? 1 : 0) - walking) * Math.min(1, dt * 10); cam += 62 * dt * walking;
    lunge = Math.max(0, lunge - dt * 6); petHop = Math.max(0, petHop - dt * 4); flash = Math.max(0, flash - dt); shake = Math.max(0, shake - dt * 8);
    const oy = Math.round((cv.height - H * scale) * .75); // sisa tinggi dipotong dari langit
    lx.imageSmoothingEnabled = false; lx.setTransform(1, 0, 0, 1, 0, 0); lx.fillStyle = THEME[B.region.hue][0]; lx.fillRect(0, 0, cv.width, cv.height); lx.setTransform(scale, 0, 0, scale, 0, oy); 
    lx.save(); if (shake > .2) lx.translate(Math.round((Math.random() - .5) * shake * 2), Math.round((Math.random() - .5) * shake));
    tile(bg, cam);
    // Gerobak dan lentera: cahayanya adalah satu-satunya sumber hangat di layar.
    const cartImg = Sprites.cart(S.cart), wh = Sprites.wheel(), cxp = 17, cy = GY + 10, bob = walking > .3 ? Math.round(Math.abs(Math.sin(time * 9))) : 0, flick = Math.sin(time * 5) + Math.sin(time * 13) * .4;
    lx.globalCompositeOperation = 'lighter'; lx.drawImage(light(46, '#ffb648'), cxp + (cartImg.art ? 7 : 14) - 46, cy - (cartImg.art ? 14 : 20) - 46 + Math.round(flick)); lx.globalCompositeOperation = 'source-over';
    if (cartImg.art) { shadow(cxp - 2, cy, 24); put(cartImg, cxp - 3, cy + 2 - bob * .5); } else {
    shadow(cxp, cy, 20); put(cartImg, cxp, cy - 3 - bob);
    for (const o of [-5, 5]) { lx.save(); lx.translate(cxp + o, cy - 4); lx.rotate(Math.round(cam * .25 * 2) / 2); lx.drawImage(wh, -4, -4); lx.restore(); }
    lx.fillStyle = '#5a3a2a'; lx.fillRect(cxp + 11, cy - 27 - bob, 1, 18); lx.fillRect(cxp + 11, cy - 27 - bob, 5, 1); lx.fillStyle = Sprites.INK; lx.fillRect(cxp + 13, cy - 26 - bob, 5, 7); lx.fillStyle = flick > 0 ? '#ffe9a0' : '#ffc85a'; lx.fillRect(cxp + 14, cy - 25 - bob, 3, 5);
    }
    // Makhluk dan tokoh, dari belakang ke depan
    const list = B.foes.filter(f => f.hp > 0).map(f => ({ y: GY + 4 + f.lane, f })).concat([{ y: GY + 5 + h.lane, h }]).sort((a, b) => a.y - b.y);
    if (B.pet) { const p = Sprites.pet(B.pet.id), py = GY + 14 + h.lane * .6; shadow(h.x - 17, py, 9); put(p, h.x - 17 + petHop * 6, py - Math.round(Math.sin(petHop * 3.14) * 8 + (walk ? Math.abs(Math.sin(time * 11)) * 2 : 0))); }
    if (B.summon) { lx.globalAlpha = .85; const s = Sprites.summon(B.summon.id); put(s, h.x + 14, GY + 14 + h.lane - Math.round(Math.abs(Math.sin(time * 4)) * 2)); lx.globalAlpha = 1; }
    for (const o of list) {
      if (o.f) {
        const f = o.f, sp = Sprites.foe(f.k, B.region.hue, f.boss), hop = f.fly ? f.fly + Math.sin(time * 4 + f.id) * 2 : f.stun > 0 ? 0 : Math.abs(Math.sin(time * (f.boss ? 3 : 6) + f.id)) * 2, img = f.hurt > (f.boss ? .08 : 0) ? sp.hurt : sp.img;
        const iw = img.w, ih = img.h; shadow(f.x, o.y, Math.round(iw * .7)); const x = f.x - Math.sin(f.swing * 3.14) * 6, sq = f.fly ? 0 : Math.round(Math.sin(time * 6 + f.id) * (f.boss === 2 ? 1 : .6));
        lx.drawImage(img, half(x - iw / 2), half(o.y + 1 - hop - ih + sq), iw, ih - sq);
        if (f.stun > 0) { lx.fillStyle = '#ffe45e'; for (let i = 0; i < 3; i++) lx.fillRect(Math.round(f.x + Math.cos(time * 5 + i * 2.1) * 6), Math.round(o.y - ih - 4 - hop + Math.sin(time * 5 + i * 2.1) * 2), 2, 2); }
        if (f.burnT > 0 && Math.random() < .3) bits.push({ x: f.x + (Math.random() - .5) * 10, y: o.y - 4, vx: 0, vy: -26, col: f.burnCol || '#ff8a4c', t: .4 });
        if (f.boss !== 2) { const w = f.boss ? 24 : 14, y = Math.round(o.y - ih - hop - 3), bx = Math.round(f.x - w / 2); lx.fillStyle = Sprites.INK; lx.fillRect(bx - 1, y - 1, w + 2, 4); lx.fillStyle = '#ff6f7f'; lx.fillRect(bx, y, Math.max(1, Math.round(w * f.hp / f.max)), 2); }
      } else hero(B, S, walk);
    }
    fx = fx.filter(f => (f.t += dt) < f.d); fx.forEach(drawFx);
    bits = bits.filter(b => (b.t -= dt) > 0); for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 90 * dt; lx.fillStyle = b.col; lx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1); }
    if (flash > 0) { lx.globalAlpha = flash * .8; lx.fillStyle = flashCol; lx.fillRect(-4, -4, W + 8, H + 8); lx.globalAlpha = 1; }
    lx.restore();
    lx.setTransform(1, 0, 0, 1, 0, 0);
    const X = x => x * scale, Y = y => oy + y * scale, font = p => `800 ${Math.round(p * scale)}px Nunito, sans-serif`;
    cx.textAlign = 'center'; cx.lineJoin = 'round'; nums = nums.filter(n => (n.t += dt) < .8);
    for (const n of nums) { cx.font = font(n.big ? 10 : 7.5); cx.globalAlpha = Math.min(1, (0.8 - n.t) * 4); cx.lineWidth = scale * 1.8; cx.strokeStyle = Sprites.INK; const x = X(n.x + n.vx * n.t), y = Y(n.y - Math.min(1, n.t * 4) * 9 - n.t * 6); cx.strokeText(n.text, x, y); cx.fillStyle = n.col; cx.fillText(n.text, x, y); } cx.globalAlpha = 1;
    if (banner) { banner.t += raw; const k = Math.min(1, banner.t * 4) * Math.min(1, Math.max(0, (1.8 - banner.t) * 4)); cx.globalAlpha = k; cx.fillStyle = '#1b1430cc'; cx.fillRect(0, Y(38), cv.width, 24 * scale); cx.font = font(12); cx.fillStyle = '#ffd24a'; cx.fillText(banner.text, cv.width / 2, Y(54)); cx.globalAlpha = 1; if (banner.t > 1.8) banner = null; }
  }
  function hero(B, S, walk) {
    const h = B.hero, sp = Sprites.hero(S.cls), y = Math.round(GY + 5 + h.lane), sw = h.swing, far = h.st.range > 40, x = Math.round(h.x + (far ? 0 : Math.sin(lunge * 3.14) * 5)), step = walk ? Math.sin(time * 13) : 0, bob = walk ? Math.round(Math.abs(step) * 1.4) : Math.round((Math.sin(time * 3) + 1) * .5);
    shadow(x, y, 13);
    if (h.dead) { lx.save(); lx.translate(x, y - 5); lx.rotate(-1.57); if (sp.art) lx.drawImage(sp.art, -5, -sp.art.h / 2 - 2, sp.art.w, sp.art.h); else lx.drawImage(sp.body, -8, -9); lx.restore(); return; }
    if (B.hero.buffs.length) { lx.globalCompositeOperation = 'lighter'; lx.drawImage(light(18, '#ff8a4c'), x - 18, y - 28); lx.globalCompositeOperation = 'source-over'; }
    if (sp.art) { // satu gambar utuh: ayunan senjata menjadi condong badan
      const lean = far ? Math.sin(sw * 3.14) * -.1 : sw > .6 ? -.16 : Math.sin(sw / .6 * 3.14) * .26, im = h.hurt > 0 ? sp.hurt : sp.art, sq = walk ? 0 : Math.sin(time * 3) * .4 + .4;
      lx.save(); lx.translate(x, y + 1 - bob); lx.rotate(lean + (walk ? step * .04 : 0)); lx.drawImage(im, half(-im.w / 2 + 1), -im.h + sq, im.w, im.h - sq); lx.restore();
    } else {
    if (sp.cape) lx.drawImage(sp.cape, x - 11 - (walk ? 1 : 0), y - 13 - bob);
    lx.drawImage(sp.foot, x - 5 + Math.round(step * 2), y - 3 - Math.max(0, Math.round(step))); lx.drawImage(sp.foot, x - Math.round(step * 2), y - 3 - Math.max(0, Math.round(-step)));
    lx.drawImage(h.hurt > 0 ? sp.hurt : sp.body, x - 7, y - 1 - sp.body.height - bob);
    lx.save(); lx.translate(x + 5, y - 6 - bob); lx.rotate(far ? .15 + Math.sin(sw * 3.14) * .5 : .35 - .9 * (sw > .6 ? 1 : 0) + (sw > 0 && sw <= .6 ? 1.5 * sw / .6 : 0)); lx.drawImage(sp.weapon, -Math.round(sp.weapon.width / 2), -sp.weapon.height + 3); lx.restore();
    if (sp.shield) lx.drawImage(sp.shield, x + 1, y - 11 - bob);
    }
    if (h.shield > 0) { lx.strokeStyle = '#a5e8ff'; lx.globalAlpha = .55 + Math.sin(time * 8) * .2; lx.lineWidth = 1; lx.beginPath(); lx.arc(x + .5, y - 11, 17, 0, 7); lx.stroke(); lx.globalAlpha = 1; }
  }
  const clear = () => { nums = []; fx = []; };
  return { init, size, draw, events, clear };
})();
