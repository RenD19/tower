// Gambar lapangan dan karakter. Hanya membaca state, tidak pernah mengubahnya.
const Render = (() => {
  const { W, H, GATE, HEROES, ENEMIES } = Sim;
  const LINE = '#2b1d2e', TAU = Math.PI * 2;
  let c;

  const dot = (x, y, rx, ry, fill, line) => { c.beginPath(); c.ellipse(x, y, rx, ry ?? rx, 0, 0, TAU); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = LINE; c.stroke(); } };
  const poly = (pts, fill, line) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = LINE; c.lineJoin = 'round'; c.stroke(); } };
  const box = (x, y, w, h, r, fill, line) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = LINE; c.stroke(); } };
  const stroke = (pts, col, w) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
  const eyes = (x, y, gap, r = 1.7) => { dot(x - gap, y, r, r * 1.25, LINE); dot(x + gap, y, r, r * 1.25, LINE); };

  // Karakter digambar menghadap kanan dengan kaki di (0, 0).
  function body(col, walk, skin = '#f6c79b') {
    const s = Math.sin(walk) * 2.5;
    dot(-4, -1 + Math.min(0, s), 3.4, 2.6, LINE); dot(4, -1 - Math.max(0, s), 3.4, 2.6, LINE);
    box(-8, -15, 16, 14, 6, col, 1.8);
    dot(0, -20, 8.5, 8, skin, 1.8);
    eyes(2.5, -19.5, 3);
  }
  // Warna baju menandai sub class: belum memilih, sub class pertama, sub class kedua.
  const tint = (h, ...cols) => cols[Math.min(cols.length - 1, h.sub ? Sim.subsOf(h.type).findIndex(t => t.key === h.sub) + 1 : 0)];
  const SPRITES = {
    ksatria(h, sw) {
      body(tint(h, '#2f6fd0', '#1f7a6b', '#e9dfc3'), h.walk);
      c.beginPath(); c.arc(0, -21, 9, Math.PI, 0); c.closePath(); c.fillStyle = '#c9d5de'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = LINE; c.stroke();
      stroke([[0, -30], [-6, -35]], '#e8492a', 4);
      c.save(); c.translate(-7, -9); c.rotate(-0.9 + sw * 2.2); stroke([[0, 0], [0, -17]], LINE, 5.5); stroke([[0, -4], [0, -17]], '#eef4f7', 2.8); c.restore();
      poly([[3, -15], [14, -15], [14, -6], [8.5, -1], [3, -6]], '#ffd35c', 1.8);
    },
    pemburu(h, sw) {
      body(tint(h, '#d9431f', '#8f1d1d', '#54427a'), h.walk);
      poly([[-9, -20], [-7, -29], [-2, -26], [1, -31], [4, -26], [9, -28], [9, -21], [0, -24]], '#7a3416', 1.8);
      stroke([[-1, -14.5], [6, -14.5]], '#7a3416', 3);
      c.save(); c.translate(8, -9); c.rotate(-0.5 + sw * 2.4); stroke([[0, 5], [0, -18]], '#7a4a22', 3.4); poly([[-1, -20], [9, -23], [11, -14], [8, -8], [-1, -11]], '#dfe8ec', 1.8); c.restore();
    },
    pemanah(h, sw) {
      body(tint(h, '#f0a51e', '#8a1f2e', '#3f8f3a'), h.walk);
      poly([[-10, -19], [-7, -29], [2, -32], [10, -22], [3, -25], [-3, -23]], '#c26d0c', 1.8);
      c.save(); c.translate(9, -10);
      c.beginPath(); c.arc(-3, 0, 11, -1.15, 1.15); c.strokeStyle = LINE; c.lineWidth = 4.4; c.stroke(); c.strokeStyle = '#8a4b1d'; c.lineWidth = 2.2; c.stroke();
      const p = sw > 0 ? 0 : -4; stroke([[1.5, -10], [p, 0], [1.5, 10]], '#fff', 1); if (!(sw > 0)) stroke([[-4, 0], [9, 0]], LINE, 1.6);
      c.restore();
    },
    penyihir(h, sw) {
      body(tint(h, '#f4f1ea', '#f07a2a', '#8fd3f5'), h.walk);
      poly([[-13, -23], [13, -23], [6, -27], [-3, -43], [-7, -27]], '#0f8f8a', 1.8);
      stroke([[-7, -26], [6, -26]], '#ffd35c', 2.4);
      stroke([[10, 0], [10, -24]], LINE, 4.6); stroke([[10, 0], [10, -24]], '#8a5a30', 2.2);
      dot(10, -27, 4.5 + sw * 3, null, '#5ff0e0', 1.8);
    },
    lendir(e) { blob(e, 10, '#b23a86', '#d569ab'); },
    raja(e) { blob(e, 25, '#8c2470', '#c0519f'); poly([[-14, -40], [-17, -56], [-8, -48], [0, -60], [8, -48], [17, -56], [14, -40]], '#ffd35c', 2.2); },
    pelari(e) {
      const s = Math.sin(e.walk) * 5;
      stroke([[-2, -6], [-4 + s, 0]], LINE, 3); stroke([[2, -6], [4 - s, 0]], LINE, 3);
      dot(0, -13, 8, 9, '#6a4bc4', 1.8); poly([[-7, -18], [-8, -28], [-1, -21]], '#6a4bc4', 1.8); poly([[7, -18], [8, -28], [1, -21]], '#6a4bc4', 1.8);
      dot(-3, -13, 2.4, null, '#fff'); dot(3, -13, 2.4, null, '#fff'); eyes(0, -12.5, 3, 1.1);
    },
    kelelawar(e, sw, t) {
      const f = Math.sin(t * 14 + e.id) * 6, y = -22 + Math.sin(t * 4 + e.id) * 2;
      for (const s of [-1, 1]) poly([[s * 4, y], [s * 18, y - 7 - f], [s * 15, y + 3], [s * 10, y + 1], [s * 6, y + 6]], '#4b2d63', 1.6);
      dot(0, y, 7, 7, '#6d4589', 1.8); poly([[-6, y - 4], [-5, y - 12], [-1, y - 7]], '#6d4589', 1.4); poly([[6, y - 4], [5, y - 12], [1, y - 7]], '#6d4589', 1.4);
      dot(-2.6, y, 1.8, null, '#ffd35c'); dot(2.6, y, 1.8, null, '#ffd35c');
    },
    raksasa(e) {
      const s = Math.sin(e.walk * 1.5) * 2;
      dot(-7, -2 + s, 5, 4, LINE); dot(7, -2 - s, 5, 4, LINE);
      box(-15, -30, 30, 28, 11, '#7b5a86', 2); box(-15, -20, 30, 11, 3, '#8f9aa3', 1.8);
      dot(-17, -14 - s, 5.5, null, '#7b5a86', 1.8); dot(17, -14 + s, 5.5, null, '#7b5a86', 1.8);
      eyes(0, -24, 4.5); poly([[-7, -30], [-10, -38], [-3, -31]], '#fff3d6', 1.4); poly([[7, -30], [10, -38], [3, -31]], '#fff3d6', 1.4);
    },
    pelempar(e) {
      const s = Math.sin(e.walk) * 2;
      dot(-4, -1 + s, 3, 2.4, LINE); dot(4, -1 - s, 3, 2.4, LINE);
      box(-9, -20, 18, 18, 7, '#a8325a', 1.8); dot(0, -13, 4.6, null, '#fff', 1.2); dot(0, -12, 2, null, LINE);
      stroke([[8, -13], [13, -22]], LINE, 3.4); dot(14, -25, 5, null, '#8f8a86', 1.6);
    },
  };
  function blob(e, r, col, light) {
    const q = 1 + Math.sin(e.walk * 1.6) * 0.09;
    c.beginPath(); c.moveTo(-r / q, 0); c.bezierCurveTo(-r * 1.2 / q, -r * 2.2 * q, r * 1.2 / q, -r * 2.2 * q, r / q, 0); c.closePath();
    c.fillStyle = col; c.fill(); c.lineWidth = 1.8; c.strokeStyle = LINE; c.stroke();
    dot(-r * .35, -r * 1.15, r * .22, r * .15, light); eyes(0, -r * .7, r * .35, r * .16);
  }

  function sprite(ctx, type, o, t) {
    c = ctx;
    const max = { ksatria: .25, pemburu: .25, pemanah: .2, penyihir: .35 }[type];
    SPRITES[type](o, max ? o.swing / max : 0, t);
  }

  function background(cv, scale, ox, oy, dpr) {
    c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#7fb34d'; c.fillRect(0, 0, cv.width, cv.height);
    c.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);
    const L = -ox / scale - 10, R = W - L, T = -oy / scale - 10, B = cv.height / dpr / scale + T + 20;
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < H; y += 60) { c.fillStyle = '#8bbd57'; c.fillRect(L, y, R - L, 30); }
    // jalan tanah lebar dari hutan ke gerbang
    poly([[95, T], [415, T], [448, 170], [422, 370], [456, 545], [430, B], [80, B], [54, 545], [88, 370], [62, 170]], '#e3c083');
    for (let i = 0; i < 80; i++) dot(105 + rnd() * 300, 80 + rnd() * 540, 2 + rnd() * 4, 1.2 + rnd() * 1.6, '#cfa665');
    for (let i = 0; i < 220; i++) {
      const x = L + rnd() * (R - L), y = 40 + rnd() * (H - 60);
      if (x > 48 && x < 462) continue;
      if (rnd() > .25) stroke([[x - 3, y - 5], [x, y], [x + 3, y - 6]], '#5d9438', 1.6);
      else { dot(x, y, 2.6, null, rnd() > .5 ? '#fff3d6' : '#ff8f6b'); dot(x, y, 1, null, '#ffd35c'); }
    }
    // hutan di atas, tempat musuh muncul
    c.fillStyle = '#1d4a3a'; c.fillRect(L, T, R - L, -T + 6);
    for (let row = 0; row < 2; row++) for (let x = L; x < R + 20; x += 32) {
      const y = row * 18 + rnd() * 8, r = 20 + rnd() * 7;
      dot(x, y + 5, r, r * .85, '#16382f'); dot(x, y, r, r * .85, row ? '#2f7350' : '#245c43'); dot(x - 5, y - 5, r * .4, r * .25, row ? '#449066' : '#2f7350');
    }
    for (const s of Sim.SLOTS) platform(s.x, s.y);
    // tembok dan gerbang markas
    const y = GATE + 6;
    c.fillStyle = 'rgba(40,25,20,.25)'; c.fillRect(L, y - 3, R - L, 8);
    c.fillStyle = '#b9aea0'; c.fillRect(L, y, R - L, B - y);
    c.fillStyle = '#8d8174'; for (let x = L, i = 0; x < R; x += 24, i++) { c.fillRect(x, y + 13, 2, 11); c.fillRect(x + 12, y + 25, 2, 11); }
    c.fillRect(L, y + 12, R - L, 2); c.fillRect(L, y + 24, R - L, 2);
    for (let x = Math.floor(L / 24) * 24; x < R; x += 24) box(x + 3, y - 7, 15, 12, 2, '#d3c9ba', 1.6);
    box(W / 2 - 50, y - 16, 100, B - y + 30, 6, '#8a5328', 2.4);
    for (let x = W / 2 - 35; x < W / 2 + 45; x += 14) stroke([[x, y - 14], [x, B]], '#5e3517', 2);
    for (const x of [W / 2 - 64, W / 2 + 44]) { box(x, y - 24, 20, B - y + 40, 4, '#d3c9ba', 2.2); poly([[x - 5, y - 24], [x + 10, y - 42], [x + 25, y - 24]], '#d9431f', 2.2); }
  }

  const bar = (x, y, w, p, col) => { c.fillStyle = LINE; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 6); c.fillStyle = col; c.fillRect(x - w / 2, y, w * Math.max(0, p), 4); };
  const shadow = (x, y, r) => dot(x, y, r, r * .38, 'rgba(43,29,46,.28)');
  const label = (s, x, y, size, col) => { c.font = `400 ${size}px "Lilita One",Nunito,sans-serif`; c.textAlign = 'center'; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = LINE; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };

  // Ikon efek: hijau = buff, merah = debuff. Pedang = atk, kilat = aspd, perisai = dmg diterima.
  function icon(x, y, k, good) {
    c.save(); c.translate(x, y);
    dot(0, 0, 8, 8, good ? '#2f9e44' : '#d0312d', 1.6);
    if (k === 'atk') { stroke([[-3.2, 3.2], [3.4, -3.4]], '#fff', 2.2); stroke([[-3.6, -.2], [.2, 3.6]], '#fff', 1.6); }
    else if (k === 'aspd') poly([[1.6, -5.4], [-3.6, .8], [-.4, .8], [-1.6, 5.4], [3.6, -1], [.4, -1]], '#fff');
    else if (k !== 'taken') { const u = good ? 1 : -1; poly([[0, -5 * u], [4.6, .4 * u], [1.7, .4 * u], [1.7, 5 * u], [-1.7, 5 * u], [-1.7, .4 * u], [-4.6, .4 * u]], '#fff'); }
    else poly([[-4, -4], [0, -5.2], [4, -4], [3.4, 1.6], [0, 5], [-3.4, 1.6]], '#fff');
    c.restore();
  }
  const drawIcon = (ctx, x, y, k, good) => { c = ctx; icon(x, y, k, good); };

  // Jarak dekat: garis penuh = batas maju dari gerbang. Jarak jauh: lingkaran = attack range dari titik at.
  function zone(type, at) {
    const r = HEROES[type].range;
    if (r) {
      if (!at) return;
      c.beginPath(); c.arc(at.x, at.y, r, 0, TAU); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.setLineDash([9, 7]); c.stroke(); c.setLineDash([]);
      return;
    }
    const y = Sim.limit(type);
    c.fillStyle = 'rgba(255,255,255,.17)'; c.fillRect(-W, y, W * 3, GATE - y);
    if (HEROES[type].advance < GATE) { c.lineCap = 'butt'; c.beginPath(); c.moveTo(-W, y); c.lineTo(W * 2, y); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); label(HEROES[type].name + ' advance limit', W / 2, y - 7, 17, '#fff'); }
  }
  function flame(x, y, k, t) {
    const h = (13 + Math.sin(t) * 3) * k;
    poly([[x - 5 * k, y], [x - 4 * k, y - h * .5], [x, y - h], [x + 4 * k, y - h * .5], [x + 5 * k, y]], '#f0641e'); poly([[x - 2.4 * k, y], [x, y - h * .55], [x + 2.4 * k, y]], '#ffd35c');
  }
  // Panggung kayu untuk karakter jarak jauh.
  function platform(x, y) {
    dot(x, y + 14, 36, 11, 'rgba(43,29,46,.28)');
    for (const s of [-24, 24]) stroke([[x + s, y], [x + s, y + 13]], '#5e3517', 6);
    box(x - 33, y - 9, 66, 18, 7, '#a9703c', 2.2);
    for (const s of [-16, 0, 16]) stroke([[x + s, y - 6], [x + s, y + 6]], '#7d4f26', 1.6);
  }

  // ui: { sel: id karakter terpilih, place: jenis yang akan dipasang, moving: bool, at: titik yang sedang ditekan }
  function frame(ctx, S, ui) {
    c = ctx;
    const sel = S.heroes.find(h => h.id === ui.sel);
    const type = ui.place || (ui.moving && sel && sel.type);
    if (type) {
      const at = ui.at && Sim.postAt(S, type, ui.at.x, ui.at.y, ui.moving ? ui.sel : 0);
      zone(type, at);
      if (Sim.isRange(type)) {
        for (const s of Sim.SLOTS) {
          const free = Sim.postOk(S, type, s.x, s.y, ui.moving ? ui.sel : 0);
          c.beginPath(); c.ellipse(s.x, s.y, 46, 24, 0, 0, TAU); c.fillStyle = free ? 'rgba(127,240,106,.35)' : 'rgba(208,49,45,.3)'; c.fill(); c.strokeStyle = free ? '#fff' : '#d0312d'; c.lineWidth = 3; c.stroke();
        }
      } else {
        const y = Sim.postTop(type);
        c.setLineDash([7, 6]); c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(6, y, W - 12, Sim.MELEE_END - y); c.setLineDash([]);
      }
      if (ui.at) { const p = at || ui.at; dot(p.x, p.y, 16, 7, at ? '#7ff06a' : '#ff6a3d', 1.6); }
    }
    for (const f of S.fires || []) { // api dari Ember Trail
      c.globalAlpha = Math.min(1, f.t * 2);
      dot(f.x, f.y, f.r, f.r * .55, 'rgba(240,106,30,.4)');
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; flame(f.x + Math.cos(a) * f.r * .55, f.y + Math.sin(a) * f.r * .3, 1, S.t * 9 + i * 2); }
      c.globalAlpha = 1;
    }
    for (const h of S.heroes) { // penanda pos
      const on = h === sel;
      if (Sim.isRange(h.type) && !on) continue;
      c.beginPath(); c.ellipse(h.px, h.py, 16, 7, 0, 0, TAU); c.strokeStyle = on ? '#fff' : 'rgba(43,29,46,.4)'; c.lineWidth = on ? 2.4 : 1.5; c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]);
    }
    if (sel) {
      if (!type) zone(sel.type, sel.ko ? null : sel);
      const t = S.enemies.find(e => e.id === sel.target);
      for (const e of S.enemies) if (e.held === sel.id && !sel.ko) stroke([[e.x, e.y - 6], [sel.x, sel.y - 6]], 'rgba(217,67,31,.75)', 2);
      if (t && !sel.ko) { c.setLineDash([3, 5]); stroke([[sel.x, sel.y - 10], [t.x, t.y - 10]], '#fff', 2); c.setLineDash([]); }
    }
    const all = [...S.heroes.filter(h => !h.ko).map(o => ({ o, hero: true })), ...S.enemies.map(o => ({ o }))].sort((a, b) => a.o.y - b.o.y);
    for (const { o, hero } of all) {
      const r = hero ? 12 : ENEMIES[o.type].r;
      shadow(o.x, o.y, r);
      c.save(); c.translate(o.x, o.y);
      if (hero) { c.scale(o.face * 1.32, 1.32); if (/^(Chasing|Returning|Retreating)/.test(o.act)) c.translate(0, -Math.abs(Math.sin(o.walk)) * 1.5); } else c.scale(1.2, 1.2);
      if (o.hurt > 0) c.translate(Math.sin(o.hurt * 90) * 1.6, 0);
      if (o.bite > 0) { // sentakan saat musuh memukul
        const h = S.heroes.find(h => h.id === o.held), l = h && Math.hypot(h.x - o.x, h.y - o.y);
        if (l) c.translate((h.x - o.x) / l * o.bite * 25, (h.y - o.y) / l * o.bite * 25);
      }
      sprite(c, o.type, o, S.t);
      c.restore();
      if (o.burn) { flame(o.x - r * .5, o.y + 2, .9, S.t * 10); flame(o.x + r * .5, o.y + 2, .9, S.t * 11 + 2); }
      if (hero) {
        const top = o.y - (o.type === 'penyihir' ? 64 : 52);
        bar(o.x, top, 30, o.hp / o.maxHp, o.hp < o.maxHp * .35 ? '#ff6a3d' : '#7ff06a');
        const n = Sim.skillCount(o); if (n || !o.sub) label(o.sub ? n : '?', o.x + 25, top + 7, o.sub ? 14 : 19, '#ffd35c'); // jumlah level skill, atau ? kalau belum memilih sub class
      } else {
        const top = o.y - (o.type === 'raja' ? 82 : r * 2 + 19);
        if (o.hp < o.maxHp) bar(o.x, top, Math.max(18, r * 2), o.hp / o.maxHp, '#ff5fa8');
        if (o.held) label('!', o.x + r + 6, top + 8, 18, '#ff8a3c'); // sedang tertarik ke karakter
      }
      const top = o.y - (hero ? (o.type === 'penyihir' ? 64 : 52) : (o.type === 'raja' ? 82 : r * 2 + 19));
      (o.fx || []).forEach((f, i, all) => icon(o.x + (i - (all.length - 1) / 2) * 17, top - 11, f.k, Sim.isBuff(f)));
    }
    for (const h of S.heroes) if (h.ko) { shadow(h.px, h.py, 9); label(Math.ceil(h.ko), h.px, h.py + 6, 22, '#fff'); }
    for (const s of S.shots) {
      if (s.k === 'panah') { const k = s.big ? 1.7 : s.small ? .75 : 1, x = Math.cos(s.dir || 0) * 7 * k, y = Math.sin(s.dir || 0) * 7 * k; stroke([[s.x - x, s.y - y], [s.x + x, s.y + y]], LINE, 3.4 * k); stroke([[s.x - x, s.y - y], [s.x + x, s.y + y]], s.magic ? '#ff7ad9' : s.big ? '#ffd35c' : '#fff3d6', 1.6 * k); }
      else if (s.k === 'api') { const x = Math.cos(s.dir || 0), y = Math.sin(s.dir || 0); stroke([[s.x - x * 34, s.y - y * 34], [s.x, s.y]], 'rgba(240,100,30,.5)', 14); stroke([[s.x - x * 20, s.y - y * 20], [s.x + x * 6, s.y + y * 6]], '#ffd35c', 5); }
      else if (s.k === 'sihir') { dot(s.x, s.y, 7, null, 'rgba(95,240,224,.5)'); dot(s.x, s.y, 4.2, null, '#5ff0e0', 1.6); }
      else dot(s.x, s.y, 4.5, null, '#8f8a86', 1.6);
    }
    for (const f of S.fx) {
      const p = f.t / .6; c.globalAlpha = 1 - p;
      if (f.k === 'num') label(f.crit ? f.n + '!' : f.n, f.x, f.y - p * 18, f.crit ? 25 : 15, f.fire ? '#ffb04a' : f.foe ? '#ff8a6b' : f.crit ? '#ffd35c' : '#fff');
      else if (f.k === 'rain') { dot(f.x, f.y, f.r, f.r * .7, 'rgba(255,255,255,.25)'); for (let i = 0; i < 14; i++) { const x = f.x + Math.cos(i * 2.4) * f.r * Math.sqrt(i / 14), y = f.y + Math.sin(i * 2.4) * f.r * .7 * Math.sqrt(i / 14) - (1 - Math.min(1, p * 2)) * 70; stroke([[x, y - 18], [x, y]], LINE, 3.4); stroke([[x, y - 18], [x, y]], '#fff3d6', 1.6); } }
      else if (f.k === 'skill') label(f.name, f.x, f.y - p * 14, 16, '#5ff0e0');
      else if (f.k === 'heal') label('+' + f.n, f.x, f.y - p * 18, 16, '#8df07a');
      else if (f.k === 'dodge') label('Dodge', f.x, f.y - p * 18, 16, '#bfe9ff');
      else if (f.k === 'leak') label('-' + f.n, f.x, f.y - 14 - p * 18, 30, '#ff8a6b');
      else if (f.k === 'boom') { dot(f.x, f.y, f.r * (.5 + p * .5), null, 'rgba(95,240,224,.55)'); c.strokeStyle = '#0f8f8a'; c.lineWidth = 2.5; c.stroke(); }
      else for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; dot(f.x + Math.cos(a) * f.r * (.5 + p * 1.5), f.y - 8 + Math.sin(a) * f.r * (.5 + p * 1.2), 4 * (1 - p) + 1, null, '#fff3d6'); }
      c.globalAlpha = 1;
    }
  }
  return { background, frame, sprite, drawIcon };
})();
