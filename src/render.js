// Gambar lapangan dan karakter. Hanya membaca state, tidak pernah mengubahnya.
const Render = (() => {
  const { LEFT, RIGHT, TOP, H, GATE, HEROES, ENEMIES } = Sim;
  const MID = (LEFT + RIGHT) / 2;
  const ZOOM = 1.2; // karakter, musuh, dan tulisan digambar lebih besar supaya tetap terlihat jelas di HP; tidak memengaruhi aturan
  const LINE = '#2b1d2e', TAU = Math.PI * 2;
  let c;

  const dot = (x, y, rx, ry, fill, line) => { c.beginPath(); c.ellipse(x, y, rx, ry ?? rx, 0, 0, TAU); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = LINE; c.stroke(); } };
  const poly = (pts, fill, line) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = LINE; c.lineJoin = 'round'; c.stroke(); } };
  const box = (x, y, w, h, r, fill, line) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = LINE; c.stroke(); } };
  const stroke = (pts, col, w) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
  // Warna angka dmg terus-menerus.
  const LOOK = { fire: '#ffb04a', poison: '#a6e34d', blood: '#ff6b84', soul: '#8ff0dc', blade: '#cfe6ff' };
  const eyes = (x, y, gap, r = 1.7) => { dot(x - gap, y, r, r * 1.25, LINE); dot(x + gap, y, r, r * 1.25, LINE); };

  // Karakter digambar menghadap kanan dengan kaki di (0, 0).
  function body(col, walk, skin = '#f6c79b') {
    const s = Math.sin(walk) * 2.5;
    dot(-4, -1 + Math.min(0, s), 3.4, 2.6, LINE); dot(4, -1 - Math.max(0, s), 3.4, 2.6, LINE);
    box(-8, -15, 16, 14, 6, col, 1.8);
    dot(0, -20, 8.5, 8, skin, 1.8);
    eyes(2.5, -19.5, 3);
  }
  // Warna baju Hunter menandai sub class: belum memilih, sub class pertama, sub class kedua.
  const tint = (h, ...cols) => cols[Math.min(cols.length - 1, h.sub ? Sim.subsOf(h.type).findIndex(t => t.key === h.sub) + 1 : 0)];
  // Satu tampilan untuk tiap sub class Fighter, urutannya sama dengan skills-data.js.
  const held = (sw, draw, x = 8, y = -9) => { c.save(); c.translate(x, y); c.rotate(-0.5 + sw * 2.4); draw(); c.restore(); };
  const blade = (len, w, col) => { stroke([[0, 0], [0, -len]], LINE, w + 2.8); stroke([[0, -3], [0, -len]], col, w); };
  const FIGHTERS = [
    (h, sw) => { // Warrior: zirah biru muda, pedang besar, dan ikat kepala emas
      body('#e8edf2', h.walk); stroke([[-7, -14], [7, -4]], '#2f6fd0', 3.4);
      poly([[-9, -20], [-8, -28], [0, -30], [8, -28], [9, -20], [0, -24]], '#b5651d', 1.8); stroke([[-8, -23], [8, -23]], '#ffd35c', 2.6);
      held(sw, () => { blade(24, 4, '#eef7ff'); stroke([[-5, -3], [5, -3]], '#ffd35c', 3); });
    },
    (h, sw) => { // Vampire Lord: jubah merah berkerah dan cakar
      poly([[-13, -1], [-10, -22], [10, -22], [13, -1]], '#8f0f2a', 1.8);
      body('#2d2233', h.walk, '#f3e3e6');
      poly([[-9, -21], [-9, -28], [-3, -30], [3, -30], [9, -28], [9, -21], [5, -26], [0, -23], [-5, -26]], '#241a2b', 1.6);
      poly([[-12, -13], [-9, -21], [-4, -13]], '#c21a3a', 1.4); poly([[12, -13], [9, -21], [4, -13]], '#c21a3a', 1.4);
      held(sw, () => { for (const x of [-3, 1, 5]) stroke([[x, -1], [x + 1, -9]], '#ff6b84', 2.2); }, 9, -8);
    },
    (h, sw) => { // Witch: topi lancip ungu dan belati sihir
      body('#7a3fb0', h.walk);
      poly([[-14, -23], [14, -23], [7, -27], [9, -39], [2, -37], [-7, -27]], '#4a2478', 1.8); stroke([[-7, -26], [7, -26]], '#ff9ae0', 2.2);
      held(sw, () => blade(14, 3, '#ff9ae0'));
    },
    (h, sw) => { // Specter: tudung pucat kehijauan dan sabit
      body('#2f6b6a', h.walk, '#bff3e6');
      poly([[-11, -12], [-10, -26], [0, -33], [10, -26], [11, -12], [7, -24], [-6, -25]], '#1d4a50', 1.8);
      held(sw, () => { stroke([[0, 6], [0, -21]], LINE, 4.4); stroke([[0, 6], [0, -21]], '#7f8f96', 2); poly([[-1, -22], [9, -22], [15, -13], [8, -17], [-1, -18]], '#8ff0dc', 1.6); });
    },
    (h, sw) => { // Nightshade: topeng gelap dan dua belati beracun
      body('#3a3352', h.walk);
      poly([[-10, -16], [-9, -27], [0, -31], [9, -27], [10, -16], [8, -23], [-7, -23]], '#241f38', 1.8); stroke([[-6, -15], [7, -15]], '#5d8f3a', 4);
      held(sw, () => blade(12, 2.8, '#a6e34d')); held(-sw * .7, () => blade(11, 2.6, '#a6e34d'), -7, -8);
    },
  ];
  const shield = (col, mark) => { poly([[3, -16], [15, -16], [15, -6], [9, 0], [3, -6]], col, 1.8); dot(9, -10, 2.6, null, mark); };
  const GUARDIANS = [
    (h, sw) => { // Commander: jubah biru, helm berjambul emas, perisai panji
      poly([[-12, -1], [-9, -15], [2, -15], [0, -1]], '#1d4fa8', 1.6);
      body('#dfe5ea', h.walk);
      c.beginPath(); c.arc(0, -21, 9, Math.PI, 0); c.closePath(); c.fillStyle = '#ffd35c'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = LINE; c.stroke();
      stroke([[-8, -31], [0, -34], [6, -30]], '#2f6fd0', 5);
      held(sw, () => blade(19, 3.4, '#eef4f7'), -7); shield('#2f6fd0', '#ffd35c');
    },
    (h, sw) => { // Ghoul King: raja pucat bermahkota tulang dan bersabit
      poly([[-12, -1], [-9, -16], [9, -16], [12, -1]], '#3c2f4f', 1.6);
      body('#56703f', h.walk, '#c4d6a4');
      poly([[-9, -23], [-10, -34], [-5, -28], [0, -36], [5, -28], [10, -34], [9, -23]], '#efe6cf', 1.8);
      held(sw, () => { stroke([[0, 7], [0, -23]], LINE, 4.8); stroke([[0, 7], [0, -23]], '#6d4c33', 2.4); poly([[-1, -25], [11, -25], [18, -13], [9, -19], [-1, -20]], '#cfd8da', 1.8); });
    },
    (h, sw) => { // Abyss Lord: iblis bertanduk dengan palu membara
      body('#3b1620', h.walk, '#b5382c');
      poly([[-8, -25], [-14, -35], [-3, -28]], '#f2e2c4', 1.6); poly([[8, -25], [14, -35], [3, -28]], '#f2e2c4', 1.6);
      stroke([[-5, -11], [0, -6], [5, -11]], '#ff7a3c', 2.4);
      held(sw, () => { stroke([[0, 6], [0, -18]], LINE, 4.8); stroke([[0, 6], [0, -18]], '#6d4c33', 2.4); box(-8, -27, 16, 11, 3, '#4b4450', 1.8); stroke([[-5, -21.5], [5, -21.5]], '#ff7a3c', 2.6); });
    },
  ];
  // Tujuh sub class Mage: warna jubah, kulit, hiasan kepala, dan warna sihirnya.
  const cap = (col, band) => { poly([[-13, -23], [13, -23], [6, -27], [-3, -43], [-7, -27]], col, 1.8); stroke([[-7, -26], [6, -26]], band, 2.4); };
  const MAGES = [
    { robe: '#e8582a', gem: '#ff8a3c', head: () => { cap('#8f1d1d', '#ffd35c'); flame(-3, -40, .7, 0); } },
    { robe: '#4a3fb0', gem: '#b48cff', head: () => { cap('#2b2470', '#ffd35c'); for (const [x, y] of [[-2, -34], [3, -30]]) dot(x, y, 1.5, null, '#ffd35c'); } },
    { robe: '#2b3a34', skin: '#e6ecd8', gem: '#8df07a', head: () => { poly([[-11, -12], [-10, -26], [0, -34], [10, -26], [11, -12], [7, -24], [-6, -25]], '#1d2622', 1.8); poly([[-7, -28], [-7, -36], [-3, -31], [0, -38], [3, -31], [7, -36], [7, -28]], '#ffd35c', 1.5); } },
    { robe: '#8fd3f5', gem: '#9be4ff', head: () => { poly([[-10, -19], [-9, -29], [0, -33], [9, -29], [10, -19], [6, -24], [-6, -24]], '#eaf8ff', 1.8); for (const x of [-6, 0, 6]) poly([[x - 3, -29], [x, -38], [x + 3, -29]], '#9be4ff', 1.4); } },
    { robe: '#5f8f3a', gem: '#a6e34d', head: () => { poly([[-9, -21], [-8, -29], [8, -29], [9, -21], [0, -25]], '#7a4a22', 1.8); for (const s of [-1, 1]) { stroke([[s * 5, -28], [s * 9, -38], [s * 14, -40]], LINE, 4); stroke([[s * 5, -28], [s * 9, -38], [s * 14, -40]], '#b98a55', 2); } } },
    { robe: '#c79a2c', gem: '#ffd35c', head: () => { poly([[-9, -20], [-9, -28], [0, -31], [9, -28], [9, -20], [0, -25]], '#7a3416', 1.8); stroke([[-6, -27], [6, -27]], LINE, 3); dot(-3, -27, 3.4, null, '#bfe9ff', 1.5); dot(4, -27, 3.4, null, '#bfe9ff', 1.5); } },
    { robe: '#fbf7ea', gem: '#ffe9a0', head: () => { poly([[-9, -24], [-9, -33], [0, -43], [9, -33], [9, -24]], '#fff', 1.8); stroke([[0, -38], [0, -28]], '#ffb52e', 2.2); stroke([[-3.5, -34], [3.5, -34]], '#ffb52e', 2.2); } },
  ];
  function mage(h, sw, look) {
    body(look.robe, h.walk, look.skin); look.head();
    stroke([[10, 0], [10, -24]], LINE, 4.6); stroke([[10, 0], [10, -24]], '#8a5a30', 2.2); dot(10, -27, 4.5 + sw * 3, null, look.gem, 1.8);
  }
  const magicColor = (S, s) => { const h = S.heroes.find(h => h.id === s.a.by), i = h && h.sub ? Sim.subsOf('penyihir').findIndex(t => t.key === h.sub) : -1; return s.col || (s.ice ? '#9be4ff' : MAGES[i] ? MAGES[i].gem : '#5ff0e0'); };
  const SPRITES = {
    ksatria(h, sw) {
      const kind = h.sub ? Sim.subsOf('ksatria').findIndex(t => t.key === h.sub) : -1;
      if (kind >= 0) return GUARDIANS[kind](h, sw);
      body('#2f6fd0', h.walk);
      c.beginPath(); c.arc(0, -21, 9, Math.PI, 0); c.closePath(); c.fillStyle = '#c9d5de'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = LINE; c.stroke();
      stroke([[0, -30], [-6, -35]], '#e8492a', 4);
      c.save(); c.translate(-7, -9); c.rotate(-0.9 + sw * 2.2); stroke([[0, 0], [0, -17]], LINE, 5.5); stroke([[0, -4], [0, -17]], '#eef4f7', 2.8); c.restore();
      poly([[3, -15], [14, -15], [14, -6], [8.5, -1], [3, -6]], '#ffd35c', 1.8);
    },
    pemburu(h, sw) {
      const kind = h.sub ? Sim.subsOf('pemburu').findIndex(t => t.key === h.sub) : -1;
      if (kind >= 0) return FIGHTERS[kind](h, sw);
      body('#d9431f', h.walk);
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
      const kind = h.sub ? Sim.subsOf('penyihir').findIndex(t => t.key === h.sub) : -1;
      if (kind >= 0) return mage(h, sw, MAGES[kind]);
      body('#f4f1ea', h.walk);
      poly([[-13, -23], [13, -23], [6, -27], [-3, -43], [-7, -27]], '#0f8f8a', 1.8);
      stroke([[-7, -26], [6, -26]], '#ffd35c', 2.4);
      stroke([[10, 0], [10, -24]], LINE, 4.6); stroke([[10, 0], [10, -24]], '#8a5a30', 2.2);
      dot(10, -27, 4.5 + sw * 3, null, '#5ff0e0', 1.8);
    },
    lendir(e) { blob(e, 10, '#b23a86', '#d569ab'); },
    raja(e) { blob(e, 25, '#8c2470', '#c0519f'); poly([[-14, -40], [-17, -56], [-8, -48], [0, -60], [8, -48], [17, -56], [14, -40]], '#ffd35c', 2.2); },
    kaisar(e) { blob(e, 32, '#5a1c78', '#9a4fc0'); poly([[-20, -52], [-25, -72], [-13, -62], [-8, -76], [0, -64], [8, -76], [13, -62], [25, -72], [20, -52]], '#ffd35c', 2.4); dot(0, -57, 4, null, '#ff5fa8', 1.6); },
    panglima(e) {
      c.save(); c.scale(1.55, 1.55); SPRITES.raksasa(e); c.restore();
      poly([[-14, -46], [-28, -66], [-4, -52]], '#ffd35c', 2.2); poly([[14, -46], [28, -66], [4, -52]], '#ffd35c', 2.2); box(-15, -53, 30, 10, 4, '#b8341a', 2);
    },
    ratu(e, sw, t) {
      const y = (-22 + Math.sin(t * 4 + e.id) * 2) * 1.9;
      c.save(); c.scale(1.9, 1.9); SPRITES.kelelawar(e, sw, t); c.restore();
      poly([[-9, y - 14], [-12, y - 28], [-5, y - 21], [0, y - 31], [5, y - 21], [12, y - 28], [9, y - 14]], '#ffd35c', 2);
    },
    pengepung(e) {
      stroke([[-15, -8], [-19, -56]], LINE, 6); stroke([[-15, -8], [-19, -56]], '#8a5a30', 3); poly([[-19, -56], [-41, -49], [-19, -39]], '#ffd35c', 2);
      c.save(); c.scale(1.95, 1.95); SPRITES.pelempar(e); c.restore();
    },
    alfa(e) {
      c.save(); c.scale(2.05, 2.05);
      for (let i = 0; i < 7; i++) { const a = Math.PI * (1.02 + i * .16); poly([[Math.cos(a - .3) * 8, -13 + Math.sin(a - .3) * 8], [Math.cos(a) * 16, -13 + Math.sin(a) * 15], [Math.cos(a + .3) * 8, -13 + Math.sin(a + .3) * 8]], '#ff8a3c', 1.2); }
      SPRITES.pelari(e); c.restore();
    },
    pelari(e) {
      const s = Math.sin(e.walk) * 5;
      stroke([[-2, -6], [-4 + s, 0]], LINE, 3); stroke([[2, -6], [4 - s, 0]], LINE, 3);
      dot(0, -13, 8, 9, '#6a4bc4', 1.8); poly([[-7, -18], [-8, -28], [-1, -21]], '#6a4bc4', 1.8); poly([[7, -18], [8, -28], [1, -21]], '#6a4bc4', 1.8);
      dot(-3, -13, 2.4, null, '#fff'); dot(3, -13, 2.4, null, '#fff'); eyes(0, -12.5, 3, 1.1);
    },
    kelelawar(e, sw, t) {
      const dark = e.own ? '#7d0f28' : '#4b2d63', col = e.own ? '#c21a3a' : '#6d4589'; // yang dipanggil Vampire Lord berwarna merah
      const f = Math.sin(t * 14 + e.id) * 6, y = -22 + Math.sin(t * 4 + e.id) * 2;
      for (const s of [-1, 1]) poly([[s * 4, y], [s * 18, y - 7 - f], [s * 15, y + 3], [s * 10, y + 1], [s * 6, y + 6]], dark, 1.6);
      dot(0, y, 7, 7, col, 1.8); poly([[-6, y - 4], [-5, y - 12], [-1, y - 7]], col, 1.4); poly([[6, y - 4], [5, y - 12], [1, y - 7]], col, 1.4);
      dot(-2.6, y, 1.8, null, '#ffd35c'); dot(2.6, y, 1.8, null, '#ffd35c');
    },
    arwah(m, sw, t) {
      const y = -14 + Math.sin(t * 5 + m.id) * 3;
      poly([[-8, y], [-6, y - 9], [0, y - 13], [6, y - 9], [8, y], [8, y + 11], [4, y + 7], [0, y + 12], [-4, y + 7], [-8, y + 11]], '#8ff0dc', 1.6); eyes(0, y - 3, 3);
    },
    prajurit(m, sw) {
      body('#7fa6dc', m.walk);
      c.beginPath(); c.arc(0, -21, 9, Math.PI, 0); c.closePath(); c.fillStyle = '#c9d5de'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = LINE; c.stroke();
      held(sw, () => blade(16, 2.8, '#eef4f7'));
    },
    ghoul(m, sw, t) { ghoul(m, sw, '#7d9a55'); },
    ghoulPlus(m, sw, t) { ghoul(m, sw, '#4f8f86'); },
    imp(m, sw) {
      body('#d9482a', m.walk, '#f0683c');
      poly([[-6, -25], [-10, -33], [-2, -28]], '#3b1620', 1.4); poly([[6, -25], [10, -33], [2, -28]], '#3b1620', 1.4);
      stroke([[-7, -5], [-14, -9], [-13, -14]], '#d9482a', 2.4); held(sw, () => blade(11, 2.4, '#ffd35c'));
    },
    tengkorak(m, sw) {
      body('#e6e2d2', m.walk, '#f5f2e4'); dot(-.5, -20, 2.4, 2.8, LINE); dot(5.5, -20, 2.4, 2.8, LINE);
      for (const y of [-12, -9, -6]) stroke([[-4, y], [4, y]], LINE, 1.4);
      held(sw, () => blade(16, 2.8, '#cfd8da'));
    },
    kapten(m, sw) {
      SPRITES.tengkorak(m, sw); poly([[-9, -26], [-9, -34], [-4, -30], [0, -36], [4, -30], [9, -34], [9, -26]], '#ffd35c', 1.6);
    },
    malaikat(m, sw, t) {
      const f = Math.sin(t * 5) * 3;
      for (const s of [-1, 1]) poly([[s * 5, -14], [s * 22, -30 - f], [s * 24, -16], [s * 17, -10], [s * 8, -6]], '#fff', 1.8);
      body('#ffe9a0', m.walk); c.beginPath(); c.ellipse(0, -35, 8, 3, 0, 0, TAU); c.strokeStyle = '#ffd35c'; c.lineWidth = 2.6; c.stroke();
      held(sw, () => blade(20, 3.4, '#fff3d6'));
    },
    slime(m) { blob(m, 13, '#5fae3c', '#b9f08a'); },
    tanaman(m, sw) { sprout(sw, '#c2477f'); },
    tornado(m, sw, t) { for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(Math.sin(t * 9 + i) * 4, -4 - i * 8, 7 + i * 5, 3 + i * 1.4, 0, 0, TAU); c.strokeStyle = i % 2 ? '#e8f4ee' : '#8fb5a4'; c.lineWidth = 4; c.stroke(); } },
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
  function sprout(sw, col) {
    stroke([[0, 0], [-2, -9], [1, -16]], LINE, 5); stroke([[0, 0], [-2, -9], [1, -16]], '#5d9438', 2.8); dot(-7, -3, 6, 3, '#5d9438', 1.4); dot(7, -3, 6, 3, '#5d9438', 1.4);
    c.save(); c.translate(1 + sw * 7, -20); dot(0, 0, 8.5, null, col, 1.8); poly([[1, 0], [10, -5 + sw * 3], [10, 6 - sw * 3]], '#fff3d6', 1.4); dot(-1, -4, 1.6, null, LINE); c.restore();
  }
  function ghoul(m, sw, col) {
    body(col, m.walk, col); dot(-.5, -20, 2.4, 3, '#efe6cf'); dot(5.5, -20, 2.4, 3, '#efe6cf'); eyes(2.5, -19.5, 3, 1.2);
    held(sw, () => { for (const x of [-2, 2]) stroke([[x, 0], [x + 1, -8]], '#efe6cf', 2.2); });
  }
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
    const L = -ox / scale - 10, R = MID * 2 - L, T = -oy / scale - 10, B = cv.height / dpr / scale + T + 20;
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let y = TOP; y < H; y += 60) { c.fillStyle = '#8bbd57'; c.fillRect(L, y, R - L, 30); }
    // jalan tanah lebar dari hutan ke gerbang
    const wide = (RIGHT - LEFT) / 510, X = x => MID + (x - 255) * wide, Y = y => TOP + y * (GATE - TOP) / 646; // bentuk jalan dirancang di kisi 510 x 646
    poly([[X(95), T], [X(415), T], [X(448), Y(170)], [X(422), Y(370)], [X(456), Y(545)], [X(430), B], [X(80), B], [X(54), Y(545)], [X(88), Y(370)], [X(62), Y(170)]], '#e3c083');
    for (let i = 0; i < 120; i++) dot(X(105 + rnd() * 300), Y(80 + rnd() * 540), 2 + rnd() * 4, 1.2 + rnd() * 1.6, '#cfa665');
    for (let i = 0; i < 330; i++) {
      const x = L + rnd() * (R - L), y = TOP + 40 + rnd() * (H - TOP - 60);
      if (x > X(48) && x < X(462)) continue;
      if (rnd() > .25) stroke([[x - 3, y - 5], [x, y], [x + 3, y - 6]], '#5d9438', 1.6);
      else { dot(x, y, 2.6, null, rnd() > .5 ? '#fff3d6' : '#ff8f6b'); dot(x, y, 1, null, '#ffd35c'); }
    }
    // hutan di atas, tempat musuh muncul
    c.fillStyle = '#1d4a3a'; c.fillRect(L, T, R - L, TOP - T + 6);
    for (let row = 0; row < 2; row++) for (let x = L; x < R + 20; x += 32) {
      const y = TOP + row * 18 + rnd() * 8, r = 20 + rnd() * 7;
      dot(x, y + 5, r, r * .85, '#16382f'); dot(x, y, r, r * .85, row ? '#2f7350' : '#245c43'); dot(x - 5, y - 5, r * .4, r * .25, row ? '#449066' : '#2f7350');
    }
    for (const s of Sim.SLOTS) zoomed(s.x, s.y, () => platform(s.x, s.y));
    // tembok dan gerbang markas
    const y = GATE + 6;
    c.fillStyle = 'rgba(40,25,20,.25)'; c.fillRect(L, y - 3, R - L, 8);
    c.fillStyle = '#b9aea0'; c.fillRect(L, y, R - L, B - y);
    c.fillStyle = '#8d8174'; for (let x = L, i = 0; x < R; x += 24, i++) { c.fillRect(x, y + 13, 2, 11); c.fillRect(x + 12, y + 25, 2, 11); }
    c.fillRect(L, y + 12, R - L, 2); c.fillRect(L, y + 24, R - L, 2);
    for (let x = Math.floor(L / 24) * 24; x < R; x += 24) box(x + 3, y - 7, 15, 12, 2, '#d3c9ba', 1.6);
    box(MID - 50, y - 16, 100, B - y + 30, 6, '#8a5328', 2.4);
    for (let x = MID - 35; x < MID + 45; x += 14) stroke([[x, y - 14], [x, B]], '#5e3517', 2);
    for (const x of [MID - 64, MID + 44]) { box(x, y - 24, 20, B - y + 40, 4, '#d3c9ba', 2.2); poly([[x - 5, y - 24], [x + 10, y - 42], [x + 25, y - 24]], '#d9431f', 2.2); }
  }

  const bar = (x, y, w, p, col) => { c.fillStyle = LINE; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 6); c.fillStyle = col; c.fillRect(x - w / 2, y, w * Math.max(0, p), 4); };
  const shadow = (x, y, r) => dot(x, y, r, r * .38, 'rgba(43,29,46,.28)');
  let textZoom = ZOOM; // 1 di dalam zoomed(), karena kanvasnya sudah diperbesar
  function zoomed(x, y, draw) { c.save(); c.translate(x, y); c.scale(ZOOM, ZOOM); c.translate(-x, -y); textZoom = 1; draw(); textZoom = ZOOM; c.restore(); }
  const label = (s, x, y, size, col) => { c.font = `400 ${size * textZoom}px "Lilita One",Nunito,sans-serif`; c.textAlign = 'center'; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = LINE; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };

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
    const free = HEROES[type].advance >= GATE, y = free ? Sim.engageAt(type) : Sim.limit(type); // Fighter: garis mulai maju
    c.fillStyle = 'rgba(255,255,255,.17)'; c.fillRect(-2000, y, 4000, GATE - y);
    { c.lineCap = 'butt'; c.beginPath(); c.moveTo(-2000, y); c.lineTo(2000, y); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); label(HEROES[type].name + (free ? ' engage line' : ' advance limit'), MID, y + (free ? 22 : -7), 17, '#fff'); }
  }
  function flame(x, y, k, t) {
    const h = (13 + Math.sin(t) * 3) * k;
    poly([[x - 5 * k, y], [x - 4 * k, y - h * .5], [x, y - h], [x + 4 * k, y - h * .5], [x + 5 * k, y]], '#f0641e'); poly([[x - 2.4 * k, y], [x, y - h * .55], [x + 2.4 * k, y]], '#ffd35c');
  }
  // Lingkaran kecil di kiri bar HP: terisi seiring cooldown tiap skill, kuning kalau siap.
  function pies(h, top) {
    Sim.skillStatus(h).filter(s => s.total).forEach((s, i) => {
      const x = h.x - 24 - i * 13, y = top + 2, p = 1 - s.left / s.total;
      dot(x, y, 5, 5, '#24505a', 1.4);
      if (p >= 1) return dot(x, y, 4.2, 4.2, '#ffd35c');
      c.beginPath(); c.moveTo(x, y); c.arc(x, y, 4.4, -Math.PI / 2, -Math.PI / 2 + p * TAU); c.closePath(); c.fillStyle = '#bfe9ff'; c.fill();
    });
  }
  // Perisai, pedang yang mengitari, dan kerasukan.
  function aura(S, h) {
    for (const o of h.auras || []) { c.beginPath(); c.ellipse(h.x, h.y - 6, o.r, o.r * .7, 0, S.t * 4, S.t * 4 + 4.6); c.strokeStyle = LOOK[o.look] || '#fff'; c.lineWidth = 3; c.stroke(); }
    if ((h.fx || []).some(f => f.k === 'immune')) { dot(h.x, h.y - 18, 26, 32, 'rgba(255,255,255,.3)'); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); }
    if (h.shield) { dot(h.x, h.y - 18, 23, 28, 'rgba(143,199,255,.28)'); c.strokeStyle = '#8fc7ff'; c.lineWidth = 2.5; c.stroke(); }
    if (h.spikes) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + S.t, x = h.x + Math.cos(a) * 22, y = h.y - 16 + Math.sin(a) * 26; poly([[x - 3, y - 3], [x + Math.cos(a) * 9, y + Math.sin(a) * 9], [x + 3, y + 3]], '#7fbf45', 1.2); }
    if (h.rampage) { c.beginPath(); c.ellipse(h.x, h.y, 24, 10, 0, 0, TAU); c.strokeStyle = '#ff4d3d'; c.lineWidth = 3; c.stroke(); }
    if (h.guard) { dot(h.x, h.y - 18, 25, 30, 'rgba(255,211,92,.25)'); c.strokeStyle = '#ffd35c'; c.lineWidth = 2.5; c.stroke(); label(h.guard.left, h.x + 24, h.y + 4, 15, '#ffd35c'); }
    if (h.orbit) for (let i = 0; i < h.orbit.n; i++) {
      const a = S.t * 5 + i / h.orbit.n * TAU, x = h.x + Math.cos(a) * h.orbit.r * .8, y = h.y - 10 + Math.sin(a) * h.orbit.r * .55, u = -Math.sin(a) * 13, v = Math.cos(a) * 10;
      stroke([[x - u, y - v], [x + u, y + v]], LINE, 7); stroke([[x - u, y - v], [x + u, y + v]], '#cfe6ff', 3.6);
    }
    if (S.heroes.some(o => o.into === h.id && !o.ko)) { dot(h.x, h.y - 16, 22, 28, 'rgba(143,240,220,.35)'); c.strokeStyle = '#8ff0dc'; c.lineWidth = 2; c.stroke(); }
  }
  // Area di tanah milik Mage.
  const ZONES = {
    angin(f, t) { dot(f.x, f.y, f.r, f.r * .75, 'rgba(155,228,255,.3)'); for (let i = 0; i < 5; i++) { const a = t * 3 + i * 1.26; c.beginPath(); c.ellipse(f.x, f.y, f.r * (.25 + i * .15), f.r * (.18 + i * .11), 0, a, a + 1.6); c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.lineCap = 'round'; c.stroke(); } },
    akar(f, t) { dot(f.x, f.y, f.r, f.r * .75, 'rgba(70,110,40,.4)'); for (let i = 0; i < 9; i++) { const a = i * .7, r = f.r * (.35 + (i % 3) * .25), x = f.x + Math.cos(a) * r, y = f.y + Math.sin(a) * r * .75, w = Math.sin(t * 4 + i) * 3; stroke([[x - 6, y + 4], [x + w, y - 5], [x + 5, y - 13]], '#4a3216', 4.4); stroke([[x - 6, y + 4], [x + w, y - 5], [x + 5, y - 13]], '#8a6a35', 2.2); } },
    suci(f, t) { dot(f.x, f.y, f.r, f.r * .75, 'rgba(255,233,160,.4)'); c.beginPath(); c.ellipse(f.x, f.y, f.r * .9, f.r * .67, 0, 0, TAU); c.strokeStyle = '#ffd35c'; c.lineWidth = 2.6; c.stroke(); for (let i = 0; i < 6; i++) { const q = (t * .7 + i / 6) % 1; stroke([[f.x + Math.cos(i * 1.05) * f.r * .6, f.y + Math.sin(i * 1.05) * f.r * .4 - q * 26], [f.x + Math.cos(i * 1.05) * f.r * .6, f.y + Math.sin(i * 1.05) * f.r * .4 - q * 26 - 8]], 'rgba(255,255,255,' + (1 - q) + ')', 3); } },
    hujan(f, t) { dot(f.x, f.y, f.r, f.r * .7, 'rgba(255,255,255,.2)'); for (let i = 0; i < 9; i++) { const q = (t * 1.6 + i * .37) % 1, x = f.x + Math.cos(i * 2.4) * f.r * Math.sqrt(i / 9), y = f.y + Math.sin(i * 2.4) * f.r * .7 * Math.sqrt(i / 9) - (1 - q) * 60; stroke([[x, y - 16], [x, y]], LINE, 3); stroke([[x, y - 16], [x, y]], '#fff3d6', 1.5); } },
    dinding(f) { for (let i = -3; i <= 3; i++) { const x = f.x + i * f.r / 3.4, h = 34 + (i * i * 7) % 11; poly([[x - 13, f.y + 4], [x - 10, f.y - h * .7], [x, f.y - h], [x + 10, f.y - h * .6], [x + 13, f.y + 4]], '#a9e2f7', 1.8); stroke([[x - 4, f.y - h * .6], [x - 2, f.y - 8]], '#fff', 2.4); } },
  };
  const SMALL = { tengkorak: .82, prajurit: .82, ghoul: .72, ghoulPlus: .8, imp: .66, kapten: .9 }; // ukuran panggilan
  // Panggung kayu untuk karakter jarak jauh.
  function platform(x, y) {
    dot(x, y + 14, 36, 11, 'rgba(43,29,46,.28)');
    for (const s of [-24, 24]) stroke([[x + s, y], [x + s, y + 13]], '#5e3517', 6);
    box(x - 33, y - 9, 66, 18, 7, '#a9703c', 2.2);
    for (const s of [-16, 0, 16]) stroke([[x + s, y - 6], [x + s, y + 6]], '#7d4f26', 1.6);
  }

  function unit(S, { o, hero, mini }) {
    const r = hero ? 12 : ENEMIES[o.type].r;
    shadow(o.x, o.y, r);
    c.save(); c.translate(o.x, o.y);
    if (mini) { const k = (SMALL[o.kind] || 1) * (o.stat.size || 1); c.scale(k, k); }
    if (mini) c.globalAlpha = o.kind === 'klon' ? .6 : o.stat.ghost ? .8 : o.kind === 'tiruan' ? .85 : 1;
    if (hero) { c.scale(o.face * 1.32, 1.32); if (/^(Chasing|Returning|Retreating)/.test(o.act)) c.translate(0, -Math.abs(Math.sin(o.walk)) * 1.5); } else c.scale(1.2, 1.2);
    if (o.hurt > 0) c.translate(Math.sin(o.hurt * 90) * 1.6, 0);
    if (o.bite > 0) { // sentakan saat musuh memukul
      const h = S.heroes.find(h => h.id === o.held), l = h && Math.hypot(h.x - o.x, h.y - o.y);
      if (l) c.translate((h.x - o.x) / l * o.bite * 25, (h.y - o.y) / l * o.bite * 25);
    }
    sprite(c, mini && SPRITES[o.kind] ? o.kind : o.type, o, S.t);
    c.restore();
    if (mini) { if (!o.stat.ghost && !o.stat.hidden) bar(o.x, o.y - 50, 20, o.hp / o.maxHp, '#bfe9ff'); return; }
    if (hero) aura(S, o);
    if (o.poison) for (let i = 0; i < 3; i++) { const q = (S.t * 1.5 + i / 3) % 1; dot(o.x + (i - 1) * r * .6, o.y - 6 - q * 20, 3 * (1 - q) + 1, null, '#a6e34d', 1); }
    if ((o.fx || []).some(f => f.k === 'freeze')) { poly([[o.x - r - 4, o.y + 3], [o.x - r, o.y - r * 2 - 4], [o.x + r, o.y - r * 2 - 6], [o.x + r + 4, o.y + 3]], 'rgba(155,228,255,.55)', 1.6); }
    if (o.burn) { flame(o.x - r * .5, o.y + 2, .9, S.t * 10); flame(o.x + r * .5, o.y + 2, .9, S.t * 11 + 2); }
    if (hero) {
      const top = o.y - (o.type === 'penyihir' ? 64 : 52);
      bar(o.x, top, 30, o.hp / o.maxHp, o.hp < o.maxHp * .35 ? '#ff6a3d' : '#7ff06a');
      const n = Sim.skillCount(o); if (n || !o.sub) label(o.sub ? n : '?', o.x + 25, top + 7, o.sub ? 14 : 19, '#ffd35c'); pies(o, top); // jumlah level skill, atau ? kalau belum memilih sub class
    } else {
      const top = o.y - (ENEMIES[o.type].tall || r * 2 + 19);
      if (o.hp < o.maxHp) bar(o.x, top, Math.max(18, r * 2), o.hp / o.maxHp, '#ff5fa8');
      if (o.held) label('!', o.x + r + 6, top + 8, 18, '#ff8a3c'); // sedang tertarik ke karakter
    }
    const top = o.y - (hero ? (o.type === 'penyihir' ? 64 : 52) : (ENEMIES[o.type].tall || r * 2 + 19));
    [...new Map((o.fx || []).map(f => [(/^(atk|aspd|taken)$/.test(f.k) ? f.k : 'lain') + Sim.isBuff(f), f])).values()].forEach((f, i, all) => // satu ikon per jenis
      icon(o.x + (i - (all.length - 1) / 2) * 17, top - 11, f.k, Sim.isBuff(f)));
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
        c.setLineDash([7, 6]); c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(LEFT + 6, y, RIGHT - LEFT - 12, Sim.MELEE_END - y); c.setLineDash([]);
      }
      if (ui.at) { const p = at || ui.at; c.save(); c.globalAlpha = at ? .75 : .4; zoomed(p.x, p.y, () => { c.translate(p.x, p.y); c.scale(1.32, 1.32); sprite(c, type, { walk: 0, swing: 0, id: 0 }, 0); }); c.restore(); dot(p.x, p.y, 16, 7, at ? '#7ff06a' : '#ff6a3d', 1.6); }
    }
    for (const f of S.fires || []) { // api dari Ember Trail dan genangan Blood Pool
      c.globalAlpha = Math.min(1, f.t * 2);
      if (ZONES[f.k]) { ZONES[f.k](f, S.t); c.globalAlpha = 1; continue; }
      if (f.k === 'darah') {
        dot(f.x, f.y, f.r, f.r * .7, 'rgba(160,15,45,.5)');
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + 1, q = (S.t * 1.2 + i * .37) % 1; dot(f.x + Math.cos(a) * f.r * .6, f.y + Math.sin(a) * f.r * .4, 7 * q, 4 * q, 'rgba(255,107,132,' + (.8 - q * .8) + ')'); }
        c.globalAlpha = 1; continue;
      }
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
    for (const h of S.heroes) { // Death Beam milik Lich
      const e = h.beam && !h.ko && S.enemies.find(e => e.id === h.beam.id);
      if (e) { const pts = [[h.x + h.face * 14, h.y - 40], [e.x, e.y - 10]]; stroke(pts, 'rgba(120,230,90,.55)', 12 + Math.sin(S.t * 20) * 2); stroke(pts, '#d8ffc9', 3.4); }
    }
    for (const h of S.heroes) if (h.drain && !h.ko) for (const e of S.enemies) if (h.drain.ids.includes(e.id)) { stroke([[e.x, e.y - 10], [h.x, h.y - 16]], 'rgba(143,240,220,.4)', 6); stroke([[e.x, e.y - 10], [h.x, h.y - 16]], '#d8fff6', 1.6); }
    const all = [...S.heroes.filter(h => !h.ko && !(h.hide > 0)).map(o => ({ o, hero: true })), ...S.minions.map(o => ({ o, hero: true, mini: true })), ...S.enemies.map(o => ({ o }))].sort((a, b) => a.o.y - b.o.y);
    for (const u of all) zoomed(u.o.x, u.o.y, () => unit(S, u));
    for (const h of S.heroes) if (h.rise) zoomed(h.x, h.y, () => { shadow(h.x, h.y, 12); poly([[h.x - 9, h.y], [h.x - 9, h.y - 16], [h.x, h.y - 23], [h.x + 9, h.y - 16], [h.x + 9, h.y]], '#8d9a8a', 1.8); label(Math.ceil(h.hide), h.x, h.y - 4, 17, '#c9f08a'); });
    for (const h of S.heroes) if (h.ko) { // HP mengalir dari gate ke karakter yang pingsan
      const flow = h.act === 'Recovering' && S.base > 1, gy = GATE + 4, l = Math.hypot(h.px - MID, h.py - gy);
      if (flow) for (let i = 0; i < 5; i++) { const q = (S.t * .7 + i / 5) % 1; dot(MID + (h.px - MID) * q, gy + (h.py - 8 - gy) * q - Math.sin(q * Math.PI) * Math.min(26, l * .2), 4, null, '#8df07a', 1.4); }
      zoomed(h.px, h.py, () => { shadow(h.px, h.py, 12); bar(h.px, h.py - 16, 40, h.hp / h.maxHp, flow ? '#8df07a' : '#c4ccc6'); label(Math.floor(h.hp / h.maxHp * 100) + '%', h.px, h.py + 6, 17, '#fff'); });
    }
    for (const s of S.shots) {
      if (s.k === 'panah') { const k = s.big ? 1.7 : s.small ? .75 : 1, x = Math.cos(s.dir || 0) * 7 * k, y = Math.sin(s.dir || 0) * 7 * k; stroke([[s.x - x, s.y - y], [s.x + x, s.y + y]], LINE, 3.4 * k); stroke([[s.x - x, s.y - y], [s.x + x, s.y + y]], s.magic ? '#ff7ad9' : s.big ? '#ffd35c' : '#fff3d6', 1.6 * k); }
      else if (s.k === 'api') { const x = Math.cos(s.dir || 0), y = Math.sin(s.dir || 0); stroke([[s.x - x * 34, s.y - y * 34], [s.x, s.y]], 'rgba(240,100,30,.5)', 14); stroke([[s.x - x * 20, s.y - y * 20], [s.x + x * 6, s.y + y * 6]], '#ffd35c', 5); }
      else if (s.k === 'gelombang') { const a = Math.atan2(s.dy, s.dx); for (const [w, col] of [[10, LINE], [6.5, '#8fc7ff'], [2.5, '#fff']]) { c.beginPath(); c.arc(s.x - s.dx * 14, s.y - s.dy * 14, s.w, a - 1, a + 1); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); } }
      else if (s.k === 'jarum' || s.k === 'bilah') { const x = Math.cos(s.dir || 0) * 9, y = Math.sin(s.dir || 0) * 9; stroke([[s.x - x, s.y - y], [s.x + x, s.y + y]], LINE, 6); stroke([[s.x - x, s.y - y], [s.x + x, s.y + y]], s.red ? '#ff6b5a' : s.k === 'jarum' ? '#ff9ae0' : '#8ff0dc', 3); }
      else if (s.k === 'sabit') { c.save(); c.translate(s.x, s.y); c.rotate(S.t * 18); c.scale(s.size || 1, s.size || 1); poly([[-18, 4], [-8, -12], [10, -14], [20, 0], [8, -5], [-6, -2]], '#dfe9e4', 2); c.restore(); }
      else if (s.k === 'darah') { dot(s.x, s.y, 8, null, 'rgba(208,33,63,.45)'); dot(s.x, s.y, 5, null, '#d0213f', 1.6); }
      else if (s.k === 'sihir') { const col = magicColor(S, s), k = s.big ? 1.9 : 1; dot(s.x, s.y, 7.5 * k, null, col + '80'); dot(s.x, s.y, 4.4 * k, null, col, 1.6); }
      else if (s.k === 'misil') { const col = magicColor(S, s), x = Math.cos(s.dir || 0) * 8, y = Math.sin(s.dir || 0) * 8; stroke([[s.x - x * 1.6, s.y - y * 1.6], [s.x, s.y]], col + '80', 5); stroke([[s.x - x * .5, s.y - y * .5], [s.x + x * .5, s.y + y * .5]], LINE, 6); stroke([[s.x - x * .5, s.y - y * .5], [s.x + x * .5, s.y + y * .5]], col, 3); }
      else if (s.k === 'denyut') { const a = Math.atan2(s.dy, s.dx); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(s.x - s.dx * (30 + i * 12), s.y - s.dy * (30 + i * 12), s.w + 4, a - 1, a + 1); c.strokeStyle = ['#d8ffc9', '#8df07a', 'rgba(141,240,122,.45)'][i]; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); } }
      else if (s.k === 'tombak') { const x = s.dx, y = s.dy; stroke([[s.x - x * 34, s.y - y * 34], [s.x, s.y]], LINE, 9); stroke([[s.x - x * 34, s.y - y * 34], [s.x, s.y]], '#9be4ff', 5.4); stroke([[s.x - x * 12, s.y - y * 12], [s.x + x * 6, s.y + y * 6]], '#fff', 4); }
      else if (s.k === 'botol') { c.save(); c.translate(s.x, s.y); c.rotate(S.t * 10); box(-2.5, -11, 5, 6, 1, '#fff3d6', 1.4); dot(0, 0, 6.5, null, s.col, 1.8); c.restore(); }
      else dot(s.x, s.y, 4.5, null, '#8f8a86', 1.6);
    }
    for (const f of S.fx) {
      const p = f.t / .6; c.globalAlpha = 1 - p;
      if (f.k === 'num') label(f.crit ? f.n + '!' : f.n, f.x, f.y - p * 18, f.crit ? 25 : 15, f.look ? LOOK[f.look] : f.foe ? '#ff8a6b' : f.crit ? '#ffd35c' : '#fff');
      else if (f.k === 'rain') { dot(f.x, f.y, f.r, f.r * .7, 'rgba(255,255,255,.25)'); for (let i = 0; i < 14; i++) { const x = f.x + Math.cos(i * 2.4) * f.r * Math.sqrt(i / 14), y = f.y + Math.sin(i * 2.4) * f.r * .7 * Math.sqrt(i / 14) - (1 - Math.min(1, p * 2)) * 70; stroke([[x, y - 18], [x, y]], LINE, 3.4); stroke([[x, y - 18], [x, y]], '#fff3d6', 1.6); } }
      else if (f.k === 'skill') label(f.name, f.x, f.y - p * 14, 16, '#5ff0e0');
      else if (f.k === 'heal') label('+' + f.n, f.x, f.y - p * 18, 16, '#8df07a');
      else if (f.k === 'dodge') label('Dodge', f.x, f.y - p * 18, 16, '#bfe9ff');
      else if (f.k === 'miss') label('Miss', f.x, f.y - p * 18, 16, '#d8dfe0');
      else if (f.k === 'bolt') { const pts = f.pts.flatMap((q, i) => i ? [[(q[0] + f.pts[i - 1][0]) / 2 + (i % 2 ? 9 : -9), (q[1] + f.pts[i - 1][1]) / 2 + 5], q] : [q]); stroke(pts, f.col, 7 * (1 - p)); stroke(pts, '#fff', 2.6 * (1 - p)); }
      else if (f.k === 'block') label('Blocked', f.x, f.y - p * 18, 16, '#ffd35c');
      else if (f.k === 'puff') for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; dot(f.x + Math.cos(a) * (8 + p * 18), f.y + Math.sin(a) * (8 + p * 14), 7 * (1 - p) + 1, null, '#cdbbe8'); }
      else if (f.k === 'smite') { stroke([[f.x, f.y - 90], [f.x, f.y]], f.col || '#ffd35c', 16 * (1 - p)); stroke([[f.x, f.y - 90], [f.x, f.y]], '#fff', 6 * (1 - p)); }
      else if (f.k === 'paid') label('-' + f.n, MID + (f.x - MID) * .2, GATE - 8 - p * 14, 19, '#ffb39a');
      else if (f.k === 'leak') label('-' + f.n, f.x, f.y - 14 - p * 18, 30, '#ff8a6b');
      else if (f.k === 'boom') { dot(f.x, f.y, f.r * (.5 + p * .5), null, f.col ? f.col + '66' : 'rgba(95,240,224,.55)'); c.strokeStyle = f.col || '#0f8f8a'; c.lineWidth = 2.5; c.stroke(); }
      else for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; dot(f.x + Math.cos(a) * f.r * (.5 + p * 1.5), f.y - 8 + Math.sin(a) * f.r * (.5 + p * 1.2), 4 * (1 - p) + 1, null, '#fff3d6'); }
      c.globalAlpha = 1;
    }
  }
  return { background, frame, sprite, drawIcon };
})();
