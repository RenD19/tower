// Rig tokoh: kepala, badan, dua kaki, lengan, senjata, dan perisai/jubah digerakkan terpisah.
// Bagian tubuh diambil dari lembar 6 dan 7 bila ada. Tanpa lembar itu, gambar lembar 1 dipotong menurut CUTS.
// Semua koordinat dalam piksel gambar; titik asal lapangan ada di antara kedua kaki. Sudut dalam derajat, positif = searah jarum jam.
const Rig = (() => {
  // chin dan hip = baris batas kepala dan kaki; mid = kolom pemisah kaki; hand = titik genggam; wpn dan off = kotak [x0, y0, x1, y1] milik senjata dan perisai.
  const CUTS = {
    warrior: { chin: 26, hip: 40, mid: 24, hand: [33, 37], sleeve: '#2d2a4a', wpn: [[32, 22, 47, 42]] },
    duelist: { chin: 27, hip: 41, mid: 25, hand: [34, 37], sleeve: '#6b2440', wpn: [[33, 27, 52, 42]] },
    berserker: { chin: 30, hip: 43, mid: 24, hand: [34, 36], sleeve: '#d9a07a', wpn: [[33, 21, 50, 45]] },
    conqueror: { chin: 26, hip: 42, mid: 20, hand: [32, 38], sleeve: '#a3242e', wpn: [[31, 22, 52, 43]] },
    knight: { chin: 29, hip: 43, mid: 23, hand: [35, 38], sleeve: '#8f8a9e', wpn: [[33, 23, 49, 43]], off: [[5, 24, 23, 49]] },
    paladin: { chin: 26, hip: 42, mid: 24, hand: [34, 37], sleeve: '#e6dcd0', wpn: [[36, 20, 53, 41], [31, 33, 36, 41]] },
    guardian: { chin: 25, hip: 42, mid: 26, hand: [37, 35], sleeve: '#31449c', wpn: [[37, 15, 53, 40], [33, 31, 37, 40]], off: [[0, 15, 23, 47]] },
    mage: { chin: 29, hip: 44, mid: 22, hand: [35, 33], sleeve: '#5b2a86', wpn: [[42, 13, 49, 36], [37, 20, 42, 38], [33, 30, 37, 42]] },
    sorcerer: { chin: 26, hip: 44, mid: 23, hand: [34, 33], sleeve: '#8f1d2a', wpn: [[36, 4, 51, 40], [33, 29, 36, 46]] },
    archmage: { chin: 27, hip: 45, mid: 23, hand: [33, 34], sleeve: '#3450ad', wpn: [[37, 5, 52, 40], [31, 30, 37, 45]] },
    destroyer: { chin: 26, hip: 44, mid: 22, hand: [32, 33], sleeve: '#43205f', wpn: [[33, 5, 51, 40], [30, 31, 33, 44]] },
    sage: { chin: 27, hip: 41, mid: 23, hand: [33, 31], sleeve: '#4c6b2c', wpn: [[34, 0, 51, 40], [32, 28, 34, 42]] },
    arcanist: { chin: 26, hip: 45, mid: 23, hand: [34, 33], sleeve: '#4d2470', wpn: [[37, 7, 50, 40], [32, 29, 37, 45]] },
    dominator: { chin: 26, hip: 44, mid: 23, hand: [35, 33], sleeve: '#1c5b66', wpn: [[37, 7, 53, 40], [32, 29, 37, 45]] },
  };
  const FRONT = ['warrior', 'duelist', 'berserker', 'conqueror', 'knight', 'paladin', 'guardian'], SHIELD = ['knight', 'guardian'];
  const cache = {}, rad = v => v * Math.PI / 180;

  // Hasil: { w, h, mid, neck, hip, sh, hand, part: { nama: { img, white, x, y, px, py, rot } } }; px, py = titik putar di dalam rangka, rot = putaran awal gambarnya.
  function get(cls) { return cache[cls] !== undefined ? cache[cls] : (cache[cls] = fromSheet(cls) || fromArt(cls)); }
  const wrap = (img, x, y, rot = 0, s = 1) => ({ img, white: Sprites.white(img), x, y, rot, s });
  // Membuang serpihan kecil yang tertinggal di sekitar garis potong.
  function tidy(c) {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), w = c.width, n = w * c.height, seen = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (!seen[i] && d.data[i * 4 + 3]) {
      const q = [i]; seen[i] = 1; for (let j = 0; j < q.length; j++) { const x = q[j] % w, y = (q[j] - x) / w; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = (y + b) * w + x + a; if (x + a >= 0 && x + a < w && k >= 0 && k < n && !seen[k] && d.data[k * 4 + 3]) { seen[k] = 1; q.push(k); } } }
      if (q.length < 24) for (const k of q) d.data[k * 4 + 3] = 0;
    }
    g.putImageData(d, 0, 0); return c;
  }
  function fromArt(cls) {
    const src = Sprites.cut('hero', cls), c = CUTS[cls]; if (!src) return null; const w = src.width, h = src.height, body = Sprites.canvas(w, h), g = body.getContext('2d'); g.drawImage(src, 0, 0);
    const take = (boxes, keep = 0, under = 0) => { const p = Sprites.canvas(w, h), q = p.getContext('2d'); for (const [x0, y0, x1, y1] of boxes) { q.clearRect(x0, y0, x1 - x0, y1 - y0); q.drawImage(body, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); g.clearRect(x0, y0 + keep, x1 - x0, y1 - y0 - keep - under); } return wrap(tidy(p), 0, 0); }; // keep dan under: baris yang tetap ada di badan supaya sambungan tidak berlubang
    const part = { wpn: take(c.wpn) }; if (c.off) part.off = take(c.off); part.head = take([[0, 0, w, c.chin]], 0, 2);
    part.legB = take([[0, c.hip - 2, c.mid, h]], 2); part.legF = take([[c.mid, c.hip - 2, w, h]], 2); tidy(body);
    if (c.off) { g.globalCompositeOperation = 'destination-over'; for (const [col, e] of [[c.sleeve, 1], [Sprites.INK, 0]]) { g.fillStyle = col; g.fillRect(c.mid - 9 + e, c.chin - 1, 11 - e, c.hip - c.chin + 1 - e); } } // badan di balik perisai
    part.body = wrap(body, 0, 0);
    return { cls, w, h, mid: c.mid, neck: [c.mid, c.chin], hip: [c.mid, c.hip], sh: [c.mid + 3, c.chin + 5], hand: c.hand, sleeve: c.sleeve, part };
  }
  // Titik dagu di gambar kepala dan tengah kerah di gambar badan, sebagai bagian dari lebar dan tinggi gambarnya: [dagu x, dagu y, kerah x].
  const FIT = {
    warrior: [.66, .87, .52], duelist: [.64, .96, .56], berserker: [.62, .96, .5], conqueror: [.64, 1, .6], knight: [.68, 1, .5], paladin: [.64, 1, .52], guardian: [.64, 1, .5],
    mage: [.62, 1, .57], sorcerer: [.67, 1, .55], archmage: [.7, .94, .57], destroyer: [.69, .94, .61], sage: [.72, .88, .55], arcanist: [.66, .94, .55], dominator: [.72, .87, .59],
  };
  // Lembar rig: bagian lepas disusun dari tanah ke atas. Badan menutupi sebagian besar kaki dan dagu menutupi kerah, seperti gambar aslinya.
  function fromSheet(cls) {
    const p = {}; for (const k of ['head', 'body', 'arm', 'leg', 'wpn', 'off']) if (!(p[k] = Sprites.cut('rig1', cls + '.' + k) || Sprites.cut('rig2', cls + '.' + k))) return null;
    const [cx, cy, bx] = FIT[cls], melee = FRONT.includes(cls), shield = SHIELD.includes(cls), mid = 24, h = 50, top = h - 7 - p.body.height, sh = [mid + 3, top + 6], A = .82, reach = p.arm.height * A - 5, tilt = 62, hand = [sh[0] + reach * Math.sin(rad(tilt)), sh[1] + reach * Math.cos(rad(tilt))];
    const at = (img, ax, ay, x, y, rot = 0, s = 1) => Object.assign(wrap(img, x - img.width * s * ax, y - img.height * s * ay, rot, s), { ox: x, oy: y });
    return { cls, w: 48, h, mid, neck: [mid + 1, top + 3], hip: [mid, h - 12], sh, hand, part: {
      head: at(p.head, cx, cy, mid + 2, top + 4), body: at(p.body, bx, 0, mid, top), legB: at(p.leg, .5, 1, mid - 5, h), legF: at(p.leg, .5, 1, mid + 5, h),
      arm: at(p.arm, .5, 3 / p.arm.height, sh[0], sh[1], -tilt, A), wpn: at(p.wpn, .5, melee ? .86 : .74, hand[0], hand[1], melee ? 45 : 28),
      [shield ? 'off' : 'cape']: shield ? at(p.off, .5, .5, mid - 9, top + p.body.height * .6) : at(p.off, .62, 0, mid, top + 1, 12) } };
  }

  // ---- Gerakan. Kunci: [detik, pose]; yang tidak disebut kembali ke 0. Setiap gerakan kembali ke posisi diam di detik terakhir (d).
  // a lengan, w senjata, l condong badan, h kepala, f dan b kaki depan dan belakang, o perisai maju, x maju, y naik (negatif), q jongkok, s putaran badan.
  const HIT = .34, T = HIT;
  const clip = (d, ...keys) => ({ d, keys: [[0, {}], ...keys, [d, {}]] });
  const flurry = (n, from, gap, A, B2) => Array.from({ length: n }, (_, i) => [from + i * gap, i % 2 ? B2 : A]);
  const stance = { f: -24, b: 24 };
  // Gerakan dasar untuk banyak skill. aN dan eN lengan atas dan bawah yang memegang senjata, aF dan eF lengan jauh, tN dan kN paha dan betis dekat, tF dan kF kaki jauh, W arah senjata (0 = ke atas, 90 = ke depan, -90 = ke belakang).
  const DASAR = {
    angkat: { j: 1, l: -5, h: -10, aN: 124, eN: 174, W: 4, aF: -34, eF: -72, tN: 14, kN: 18, tF: -16, kF: -2 },
    rendah: { j: 1, l: 46, h: -16, x: -5, aN: 66, eN: 92, W: -104, aF: -40, eF: -84, tN: -14, kN: 58, tF: -66, kF: 6 },
    sapu: { j: 1, l: 32, h: -8, x: 12, aN: -66, eN: -82, W: 96, aF: 40, eF: 20, tN: 40, kN: 62, tF: -64, kF: 2 },
    berat: { j: 1, l: -30, h: 6, x: -4, aN: 112, eN: 146, W: -66, aF: -98, eF: -106, tN: -4, kN: 40, tF: -42, kF: -12 },
    hantam: { j: 1, l: 36, h: -8, x: 12, aN: -58, eN: -64, W: 112, aF: 30, eF: 4, tN: 38, kN: 60, tF: -60, kF: 2 },
  }, D = DASAR, naik = { q: .1, l: 6, h: 8 };
  // lewat: arah ayunan. Sudut yang sama ditulis satu putaran lebih jauh, supaya sapuan lewat bawah dan hantaman lewat atas kepala.
  D.sapu.lewat = { W: D.sapu.W - 360 }; D.hantam.lewat = { aN: D.hantam.aN + 360, eN: D.hantam.eN + 360 };
  // Aba-aba dicapai cepat, ditahan sampai .27 detik, lalu pukulan jatuh tepat di HIT.
  const aba = (p, o = {}) => [[.17, { ...p, ...o }], [.27, { ...p, ...o, l: p.l * 1.08 }]], tahan = (p, t, o = {}) => [[T, { ...p, ...o, ...p.lewat }], [T + 1e-4, { ...p, ...o }], [t, { ...p, ...o, l: p.l * .9 }]];
  // Tebas dan tusuk ke arah sasaran: [aba-aba, kena]. Kanan dilihat dari samping (kiri = dicerminkan oleh scene), atas membelakangi layar, bawah menghadap layar.
  const KUDA = { tN: 34, kN: -4, tF: -34, kF: 6 }, ARAH = {
    tebas: {
      kanan: [{ j: 1, l: -14, h: 4, x: -4, aN: 96, eN: 128, W: -78, aF: -70, eF: -100, tN: 6, kN: 36, tF: -34, kF: -6 }, { j: 1, l: 24, h: -6, x: 10, aN: -70, eN: -76, W: 104, aF: 34, eF: 10, tN: 36, kN: 52, tF: -50, kF: 0, lewat: { aN: 290, eN: 284 } }],
      atas: [{ j: 1, v: 1, l: 10, y: 2, aN: 70, eN: 80, W: -100, aF: -50, eF: -80, ...KUDA }, { j: 1, v: 1, l: -16, h: -4, y: -10, aN: 218, eN: 244, W: 72, aF: -30, eF: -40, tN: 20, kN: 34, tF: -14, kF: -4 }],
      bawah: [{ j: 1, l: -8, h: -4, y: -4, aN: 80, eN: 100, W: -80, aF: -60, eF: -100, tN: 14, kN: 18, tF: -16, kF: -2 }, { j: 1, l: 10, h: 4, y: 8, aN: -36, eN: -46, W: 138, aF: 34, eF: 20, ...KUDA, lewat: { W: -222 } }],
    },
    tusuk: {
      kanan: [{ j: 1, l: 14, h: -4, x: -6, aN: 64, eN: -40, W: 90, aF: -70, eF: -84, tN: 6, kN: 50, tF: -46, kF: 4 }, { j: 1, l: 26, h: -8, x: 16, aN: -82, eN: -86, W: 92, aF: 70, eF: 76, tN: 46, kN: 66, tF: -62, kF: 2 }],
      atas: [{ j: 1, v: 1, l: 6, y: 4, aN: 56, eN: 128, W: -4, aF: -50, eF: -80, ...KUDA }, { j: 1, v: 1, l: 12, h: 2, y: -14, aN: 126, eN: 170, W: -3, aF: -24, eF: -14, tN: 24, kN: 44, tF: -8, kF: -2 }],
      bawah: [{ j: 1, l: -6, h: -4, y: -4, aN: 110, eN: 150, W: 180, aF: -60, eF: -100, tN: 14, kN: 18, tF: -16, kF: -2 }, { j: 1, l: 8, h: 6, y: 10, aN: -16, eN: -20, W: 180, aF: 60, eF: 80, ...KUDA }],
    },
    // Hanya atas dan bawah; ke samping memakai gerakan skillnya sendiri.
    tembak: {
      atas: [{ j: 1, v: 1, l: -6, y: 2, aN: 64, eN: 104, W: -44, aF: -50, eF: -80, ...KUDA }, { j: 1, v: 1, l: 10, h: 2, y: -6, aN: 122, eN: 168, W: 0, aF: -34, eF: -30, tN: 18, kN: 28, tF: -14, kF: -4 }],
      bawah: [{ j: 1, l: -10, h: -4, y: -2, aN: 116, eN: 156, W: -16, aF: -60, eF: -100, tN: 14, kN: 18, tF: -16, kF: -2 }, { j: 1, l: 10, h: 6, y: 5, aN: -34, eN: -50, W: 150, aF: 34, eF: 20, ...KUDA, lewat: { aN: 326, eN: 310 } }],
    },
    berat: {
      atas: [{ j: 1, v: 1, l: -22, h: 4, y: 3, aN: 104, eN: 128, W: -80, aF: -90, eF: -104, tN: 24, kN: 8, tF: -34, kF: 4 }, { j: 1, v: 1, l: 18, h: -2, y: -12, aN: 206, eN: 232, W: 64, aF: -20, eF: -30, tN: 26, kN: 42, tF: -20, kF: -4 }],
      bawah: [{ j: 1, l: -24, h: 6, y: -6, aN: 124, eN: 160, W: -46, aF: -94, eF: -106, tN: 4, kN: 34, tF: -32, kF: -8 }, { j: 1, l: 16, h: 6, y: 10, aN: -20, eN: -28, W: 170, aF: 44, eF: 30, tN: 42, kN: -6, tF: -42, kF: 8, lewat: { aN: 340, eN: 332 } }],
    },
  };
  // Satu pukulan yang jatuh di detik hit, ditahan sampai tahanan, selesai di d. Yang membelakangi layar berbalik dulu dan kembali di akhir.
  const pukul = ([siap, kena], d, hit = T, tahanan = hit + .2) => { const b = siap.v ? [[.03, { v: 1 }]] : [], e = siap.v ? [[d - .03, { v: 1 }]] : []; return clip(d, ...b, [hit * .5, siap], [hit * .8, { ...siap, l: siap.l * 1.1 }], [hit, { ...kena, ...kena.lewat }], [hit + 1e-4, kena], [tahanan, { ...kena, l: kena.l * .9 }], ...e); };
  // Tusukan beruntun: n kali, bergantian antara tusukan penuh dan setengah tarikan.
  const beruntun = ([siap, kena], d, n = 7, ayun = 0) => { const v = siap.v ? { v: 1 } : null, tarik = { ...kena }; for (const k of ['l', 'x', 'y', 'aN', 'eN', 'aF', 'eF']) tarik[k] = (kena[k] || 0) * .55 + (siap[k] || 0) * .45; if (ayun) tarik.W = (kena.W + siap.W + (kena.lewat && kena.lewat.W ? 360 : 0)) / 2; return clip(d, ...(v ? [[.03, v]] : []), [.17, siap], [.27, siap], ...flurry(n, .3, .055, kena, tarik), ...(v ? [[d - .03, v]] : [])); };
  // Nama gerakan untuk arah sasaran di layar (dx, dy). Kiri dan kanan memakai nama biasa; gerakan tanpa versi atas atau bawah tetap memakai nama biasa.
  const arah = (name, dx, dy) => { const n = name + (Math.abs(dy) > Math.abs(dx) ? dy < 0 ? '.atas' : '.bawah' : ''); return CLIPS[n] ? n : name; };
  const loncat = ([siap, kena], y) => [{ ...siap, y: siap.y - y }, kena]; // aba-aba di udara
  const CLIPS = {
    angkat: clip(.95, [.12, naik], [.3, D.angkat], [.72, { ...D.angkat, h: -13, W: 2 }]),
    rendah: clip(.8, ...aba(D.rendah), ...tahan(D.sapu, .54)),
    berat: clip(.88, ...aba(D.berat), ...tahan(D.hantam, .6)),
    // Serangan biasa dan reaksi
    tebasBiasa: clip(.46, [.1, { a: -80, w: -30, l: -8 }], [.2, { a: 40, w: 45, l: 14, x: 7, ...stance }], [.3, { a: 48, w: 50, l: 10, x: 5, ...stance }]),
    tembakBiasa: clip(.46, [.1, { a: -30, w: -30, l: -8 }], [.2, { a: 12, w: 38, l: 9, x: 2 }], [.3, { a: 10, w: 30, l: 6 }]),
    kena: clip(.28, [.06, { l: -14, h: -12, x: -4, a: -14, f: -12 }]),
    tangkis: clip(.34, [.06, { o: 7, l: 8, x: -3, a: -50, w: 40, q: .06, f: -16, b: 16 }], [.2, { o: 5, l: 6, a: -45, w: 35, q: .04 }]),
    menghindar: clip(.36, [.1, { x: -9, y: -4, l: -18, f: -30, b: -20 }]),
    menang: clip(1.2, [.2, { a: -75, w: -10, h: -10, y: -5, f: -20, b: 20 }], [.4, { a: -80, w: -12, h: -8 }], [.6, { a: -75, w: -10, h: -10, y: -4 }], [.95, { a: -80, w: -12, h: -8 }]),
    // Warrior
    tebas: clip(.72, [.2, { a: -120, w: -40, l: -12, x: -3, b: 14 }], [T, { a: 50, w: 60, l: 18, x: 11, f: -32, b: 32 }], [.52, { a: 58, w: 68, l: 14, x: 10, f: -30, b: 30 }]),
    pusaran: clip(.85, [.18, { a: -20, w: 50, l: -8, q: .1 }], [.62, { a: -12, w: 55, s: 3, x: 6, y: -2 }], [.7, { a: 10, w: 50, s: 3, l: 10, q: .08 }]),
    hantam: clip(.75, [.2, { x: -6, l: -14, a: 30, o: -3, q: .06 }], [T, { x: 16, l: 26, a: 50, w: 20, o: 9, f: -42, b: 40 }], [.5, { x: 13, l: 18, a: 40, o: 7, f: -34, b: 34 }]),
    napas: clip(.95, [.25, { q: .1, l: 10, h: 12, a: 20 }], [.5, { l: -8, h: -16, a: -60, w: -20, y: -2 }], [.75, { l: -6, h: -12, a: -55, w: -20 }]),
    // Mage
    apibola: clip(.72, [.2, { a: -65, w: -45, l: -14, x: -3, h: -6 }], [T, { a: 14, w: 48, l: 16, x: 5, ...stance }], [.52, { a: 12, w: 42, l: 12, x: 4, ...stance }]),
    pakues: clip(.78, [.2, { a: -75, w: -45, y: -8, f: -18, b: 18 }], [T, { a: 38, w: -40, l: 14, q: .16 }], [.58, { a: 36, w: -38, l: 12, q: .13 }]),
    percik: clip(.78, [.22, { a: -40, w: 0, l: -6 }], ...flurry(6, .3, .055, { a: -6, w: 44, l: 7, x: 2 }, { a: -20, w: 22, l: 2, x: -1 })),
    embun: clip(.95, [.3, { a: -48, w: -45, h: -14, y: -2 }], [.5, { a: -56, w: -10, h: -16, y: -3 }], [.72, { a: -48, w: -60, h: -12, y: -2 }]),
    // Duelist dan Knight
    tikam: clip(.82, [.2, { a: -20, w: 40, l: -10, x: -5 }], ...flurry(7, .3, .055, { a: -4, w: 48, l: 18, x: 13, f: -36, b: 34 }, { a: -30, w: 46, l: 6, x: 5, f: -20, b: 20 })),
    angin: clip(.8, [.15, { q: .14, l: 12 }], [.35, { y: -13, s: 1, a: -40, f: -30, b: 30 }], [.55, { s: 1, a: -30, w: 20, l: 14, x: 5, q: .06 }]),
    bulan: clip(.85, [.18, { a: -130, w: -50, l: -16, y: -15, x: 2, f: 30, b: -20 }], [T, { a: 62, w: 75, l: 24, x: 13, f: -38, b: 34 }], [.6, { a: 66, w: 80, l: 18, x: 12, q: .1, f: -36, b: 32 }]),
    dinding: clip(.85, [.18, { y: -4, o: -2, a: -30 }], [T, { q: .16, o: 9, l: 10, a: -40, w: 30, f: -30, b: 28 }], [.65, { q: .14, o: 8, l: 9, a: -38, w: 28, f: -30, b: 28 }]),
    tombak: clip(.78, [.22, { a: -34, w: 44, l: -14, x: -8, b: 24, f: 8 }], [T, { a: -6, w: 46, l: 22, x: 20, f: -46, b: 42 }], [.54, { a: -6, w: 46, l: 20, x: 18, f: -44, b: 40 }]),
    sumpah: clip(1, [.3, { q: .18, l: 10, h: 16, a: 24, w: -60, b: 46 }], [.55, { q: .16, h: 12, l: 8, a: 20, w: -58, b: 44 }], [.75, { a: -80, w: -20, h: -12, y: -2 }]),
    // Sorcerer dan Sage
    bara: clip(.95, [.22, { a: -78, w: -50, h: -16, l: -8, y: -3 }], [T, { a: -70, w: 10, h: -12 }], [.46, { a: -80, w: -60, h: -14 }], [.58, { a: -70, w: 12, h: -12 }], [.72, { a: 6, w: 40, l: 14, x: 3 }]),
    rantai: clip(.85, [.2, { a: -50, w: -30, l: -12 }], [T, { a: -8, w: 50, l: 14, x: 6, ...stance }], [.42, { a: -14, w: 44, l: 12, x: 4, ...stance }], [.5, { a: -4, w: 52, l: 15, x: 7, ...stance }], [.62, { a: -10, w: 48, l: 13, x: 5, ...stance }]),
    fokus: clip(1.05, [.3, { y: -9, l: -6, h: -12, a: -20, w: -40, f: 16, b: 10 }], [.75, { y: -11, l: -8, h: -16, a: -30, w: -45, f: 18, b: 14 }]),
    rimba: clip(.95, [.2, { a: -60, w: -45, y: -4 }], [T, { a: 34, w: -45, q: .14, h: 12, l: 8 }], [.7, { a: -36, w: -40, h: -14, l: -6 }]),
    lumut: clip(.85, [.22, { a: 60, w: 70, l: 20, x: -5, q: .12 }], [T + .06, { a: -30, w: 20, l: -8, x: 5, ...stance }], [.62, { a: -44, w: 0, l: -10, x: 4, ...stance }]),
    mataair: clip(.95, [.22, { a: 50, w: 20, q: .18, l: 16, h: 10 }], [T + .04, { a: -76, w: -40, y: -9, h: -14, l: -6 }], [.7, { a: -70, w: -36, y: -3, h: -12 }]),
    // Berserker dan Paladin
    amuk: clip(1, [.2, { q: .16, l: 20, h: 14, a: 30 }], [.36, { l: -14, h: -26, a: -70, w: -20, y: -3, f: -22, b: 22 }], ...flurry(6, .44, .06, { l: -16, h: -24, a: -76, w: -26, x: 1, f: -22, b: 22 }, { l: -12, h: -28, a: -66, w: -14, x: -1, f: -22, b: 22 })),
    darah: clip(.85, [.18, { a: -120, w: -40, l: -12, x: -3 }], [T, { a: 50, w: 60, l: 20, x: 12, f: -34, b: 32 }], [.44, { a: 70, w: 90, l: 16, x: 10, f: -30, b: 30 }], [.58, { a: -70, w: -20, l: -10, x: 14, h: -14, ...stance }]),
    gempa: clip(.95, [.14, { q: .16, a: -40 }], [.25, { y: -24, a: -135, w: -50, l: -16, f: 34, b: -20 }], [T, { a: 60, w: 50, l: 28, x: 9, q: .22, f: -34, b: 30 }], [.7, { a: 58, w: 48, l: 24, x: 9, q: .18, f: -34, b: 30 }]),
    cahaya: clip(1, [.24, { q: .12, h: 14, a: 20 }], [T, { y: -10, a: -84, w: -20, h: -18, l: -6, f: 14, b: 8 }], [.75, { y: -12, a: -88, w: -24, h: -20, l: -8, f: 16, b: 10 }]),
    palu: clip(.95, [.14, { a: 60, w: 40, l: 12, x: -6 }], [.24, { a: -140, w: -60, y: -12, l: -20, x: 2, f: 24, b: -14 }], [T, { a: 58, w: 62, l: 28, x: 15, q: .18, f: -38, b: 36 }], [.68, { a: 58, w: 62, l: 24, x: 14, q: .14, f: -36, b: 34 }]),
    berkat: clip(1, [.25, { a: 14, w: -80, q: .1, h: 14 }], [T + .04, { a: 4, w: -50, l: -8, h: -10, o: 5, y: -3 }], [.75, { a: 0, w: -50, l: -6, h: -8, o: 5, y: -4 }]),
    // Archmage dan Arcanist
    badai: clip(1.05, [.2, { y: -8, a: -40, w: 0, h: -10, f: 14, b: 10 }], [.7, { y: -12, a: -46, w: 720, h: -14, l: -6, f: 16, b: 12 }], [.8, { y: -3, a: 10, w: 760, l: 12, x: 3 }], [1.04, { w: 720 }]),
    tpetir: clip(.8, [.24, { a: -125, w: 95, l: -22, x: -7, b: 26, f: -10 }], [T, { a: 10, w: 45, l: 24, x: 13, f: -42, b: 38 }], [.54, { a: 26, w: 48, l: 20, x: 12, f: -38, b: 34 }]),
    lingkar: clip(.9, [.18, { a: 30, w: 50, q: .14, l: 12 }], [.6, { a: 24, w: 56, q: .06, s: 2, l: 6 }], [.7, { a: -50, w: -20, s: 2, y: -4 }]),
    golem: clip(1, [.2, { f: -60, l: -12, a: -60, w: -40, h: -8 }], [T, { f: 0, q: .18, a: 34, w: -44, l: 12 }], [.68, { a: -64, w: -30, h: -14, l: -8, y: -2 }]),
    wabah: clip(.95, [.22, { a: -100, w: -60, l: -16, x: -4 }], [T + .04, { a: 30, w: 80, l: 18, x: 6, ...stance }], [.56, { a: -20, w: 40, l: 6, x: 4, ...stance }], [.72, { a: 34, w: 84, l: 16, x: 6, ...stance }]),
    restu: clip(1.05, [.25, { a: -50, w: -60, l: -10, h: -8, y: -2 }], [.5, { a: -50, w: 10, l: 10, h: 8, y: -4 }], [.78, { a: -56, w: -50, l: -8, h: -12, y: -3 }]),
    // Conqueror dan Guardian
    seribu: clip(1.05, [.2, { a: -120, w: -40, l: -12, x: -6 }], ...flurry(11, .3, .055, { a: 52, w: 62, l: 20, x: 16, f: -38, b: 34 }, { a: -90, w: -10, l: -4, x: 9, f: -20, b: 24 })),
    titah: clip(1.05, [.2, { a: -84, w: -20, h: -14, l: -8, y: -3 }], [T, { a: -8, w: 46, l: 14, x: 8, h: -6, f: -34, b: 28 }], [.8, { a: -10, w: 46, l: 10, x: 7, h: -10, f: -30, b: 26 }]),
    benteng: clip(1.05, [.2, { y: -8, a: -80, w: -30, o: -3 }], [T, { q: .2, a: 34, w: -45, o: 10, l: 10, f: -32, b: 32 }], [.82, { q: .18, a: 32, w: -45, o: 10, l: 9, f: -32, b: 32 }]),
    hukuman: clip(1.05, [.24, { y: -16, a: -92, w: -30, h: -20, l: -10, f: 20, b: 10 }], [T, { a: 60, w: 55, l: 26, x: 7, q: .2, f: -34, b: 32 }], [.76, { a: 58, w: 52, l: 22, x: 7, q: .16, f: -34, b: 32 }]),
    // Destroyer dan Dominator
    bintang: clip(1, [.2, { a: -84, w: -45, h: -22, l: -12, y: -6 }], [T, { a: 44, w: 20, h: 12, l: 18, q: .12, x: 3 }], [.7, { a: 40, w: 18, h: 8, l: 14, q: .1, x: 3 }]),
    surya: clip(1.05, [.26, { y: -14, a: -70, w: -45, h: -18, l: -10, f: 20, b: 14 }], [T, { y: -14, a: -10, w: 50, h: 4, l: 14, f: 10, b: 24 }], [.78, { y: -10, a: -12, w: 46, l: 12, f: 10, b: 22 }]),
    nagaroh: clip(1.05, [.2, { a: -40, w: -90, l: -10, q: .08 }], [.32, { a: -66, w: 180, h: -12, y: -4 }], [.44, { a: -4, w: 405, l: 20, x: 9, ...stance }], [.78, { a: -4, w: 402, l: 16, x: 8, ...stance }], [1.04, { w: 360 }]),
    musim: clip(1.1, [.2, { a: -50, w: -40, q: .06 }], [.65, { a: -30, w: 30, s: 2, y: -6, h: -8 }], [.85, { a: 20, w: 50, s: 2, l: 14, x: 3 }]),
  };
  // Pengganti untuk tokoh kartun, dipasang oleh tokoh.js. Tokoh piksel lama tidak mengenal sudut sendi, jadi tetap memakai gerakan di atas.
  const KARTUN = {
    tebasBiasa: pukul(ARAH.tebas.kanan, .5, .2, .32),
    'tebasBiasa.atas': pukul(ARAH.tebas.atas, .5, .2, .32),
    'tebasBiasa.bawah': pukul(ARAH.tebas.bawah, .5, .2, .32),
    tusukBiasa: pukul(ARAH.tusuk.kanan, .5, .2, .32),
    'tusukBiasa.atas': pukul(ARAH.tusuk.atas, .5, .2, .32),
    'tusukBiasa.bawah': pukul(ARAH.tusuk.bawah, .5, .2, .32),
    tebas: pukul(ARAH.tebas.kanan, .76),
    'tebas.atas': pukul(ARAH.tebas.atas, .76),
    'tebas.bawah': pukul(ARAH.tebas.bawah, .76),
    hantam: clip(.78, ...aba(D.rendah), [T, { x: 16, l: 26, a: 50, w: 20, o: 9, f: -42, b: 40 }], [.5, { x: 13, l: 18, a: 40, o: 7, f: -34, b: 34 }]),
    tikam: beruntun(ARAH.tusuk.kanan, .82),
    'tikam.atas': beruntun(ARAH.tusuk.atas, .82),
    'tikam.bawah': beruntun(ARAH.tusuk.bawah, .82),
    bulan: clip(.88, ...aba(D.berat, { y: -15 }), ...tahan(D.hantam, .62)),
    tombak: pukul(ARAH.tusuk.kanan, .8),
    'tombak.atas': pukul(ARAH.tusuk.atas, .8),
    'tombak.bawah': pukul(ARAH.tusuk.bawah, .8),
    bara: clip(.95, [.12, naik], [.3, D.angkat], [.62, { ...D.angkat, h: -13, W: 2 }], [.74, { a: 6, w: 40, l: 14, x: 3 }]),
    darah: clip(.85, ...aba(D.berat), ...tahan(D.hantam, .6)),
    gempa: clip(.95, ...aba(D.berat, { y: -20 }), ...tahan(D.hantam, .7)),
    cahaya: clip(1, [.12, naik], [T, { ...D.angkat, y: -8 }], [.75, { ...D.angkat, y: -10, h: -14 }]),
    palu: clip(.95, ...aba(D.berat, { y: -12 }), ...tahan(D.hantam, .68)),
    lingkar: clip(.95, [.12, naik], [.3, D.angkat], [.72, { ...D.angkat, h: -13, W: 2 }]),
    hukuman: clip(1.05, ...aba(D.berat, { y: -16 }), ...tahan(D.hantam, .76)),
    musim: clip(1.1, [.12, naik], [.3, D.angkat], [.8, { ...D.angkat, h: -13, W: 2 }]),
    'tembakBiasa.atas': pukul(ARAH.tembak.atas, .5, .2, .32),
    'tembakBiasa.bawah': pukul(ARAH.tembak.bawah, .5, .2, .32),
    'apibola.atas': pukul(ARAH.tembak.atas, .72),
    'apibola.bawah': pukul(ARAH.tembak.bawah, .72),
    'rantai.atas': pukul(ARAH.tembak.atas, .85, T, .62),
    'rantai.bawah': pukul(ARAH.tembak.bawah, .85, T, .62),
    'tpetir.atas': pukul(ARAH.tembak.atas, .8),
    'tpetir.bawah': pukul(ARAH.tembak.bawah, .8),
    'darah.atas': pukul(ARAH.berat.atas, .85, T, .6),
    'darah.bawah': pukul(ARAH.berat.bawah, .85, T, .6),
    'seribu.atas': beruntun(ARAH.tebas.atas, 1.05, 11, 1),
    'seribu.bawah': beruntun(ARAH.tebas.bawah, 1.05, 11, 1),
    'bulan.atas': pukul(loncat(ARAH.berat.atas, 15), .88, T, .62),
    'bulan.bawah': pukul(loncat(ARAH.berat.bawah, 15), .88, T, .62),
    'gempa.atas': pukul(loncat(ARAH.berat.atas, 20), .95, T, .7),
    'gempa.bawah': pukul(loncat(ARAH.berat.bawah, 20), .95, T, .7),
    'palu.atas': pukul(loncat(ARAH.berat.atas, 12), .95, T, .68),
    'palu.bawah': pukul(loncat(ARAH.berat.bawah, 12), .95, T, .68),
    'hukuman.atas': pukul(loncat(ARAH.berat.atas, 16), 1.05, T, .76),
    'hukuman.bawah': pukul(loncat(ARAH.berat.bawah, 16), 1.05, T, .76),
  }, kartun = () => Object.assign(CLIPS, KARTUN);
  const SUDUT = ['aN', 'eN', 'W', 'aF', 'eF', 'tN', 'kN', 'tF', 'kF'], KEYS = [...'awlhfboxyqsvj', ...SUDUT], zero = () => Object.fromEntries(KEYS.map(k => [k, 0]));
  function pose(name, t) {
    const c = CLIPS[name], out = zero(); if (!c || t >= c.d) return out; let i = 1; while (c.keys[i][0] < t) i++;
    const [t0, p] = c.keys[i - 1], [t1, q] = c.keys[i], k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1))), e = k * k * (3 - 2 * k); for (const f of KEYS) { const s = SUDUT.includes(f), a = (s && !p.j ? q[f] : p[f]) || 0, b = (s && !q.j ? p[f] : q[f]) || 0; out[f] = a + (b - a) * e; }
    if (!out.j) for (const f of SUDUT) out[f] = 0;
    // Putaran penuh di akhir gerakan sama dengan posisi diam, jadi jangan diputar balik.
    if (i === c.keys.length - 1) { out.s = 0; if (Math.abs(p.w || 0) >= 360) out.w = 0; } return out;
  }
  const add = (p, q) => { for (const k in q) p[k] += q[k]; return p; };

  // Menggambar rangka di (0, 0) = tanah di antara kaki, menghadap kanan. g sudah digeser ke posisinya; satu piksel gambar = .5 satuan lapangan.
  const turnX = s => { const c = Math.cos(s * 2 * Math.PI); return s % 1 ? (c < 0 ? -1 : 1) * Math.max(.3, Math.abs(c)) : 1; }; // berputar tanpa pernah setipis garis
  function draw(g, r, p, hurt) {
    if (r.draw) return r.draw(g, p, hurt); // tokoh kartun (src/tokoh.js) punya sendi sendiri
    const P = r.part, turn = (x, y, d) => { g.translate(x, y); g.rotate(rad(d)); g.translate(-x, -y); };
    const put = q => { if (!q) return; const im = hurt ? q.white : q.img; if (q.rot) { g.save(); turn(q.ox, q.oy, q.rot); } g.drawImage(im, q.x, q.y, im.width * q.s, im.height * q.s); if (q.rot) g.restore(); };
    g.save(); g.scale(.5 * turnX(p.s), .5); g.translate(-r.mid + p.x * 2, -r.h + p.y * 2);
    const drop = p.q * r.h * .6; // jongkok: badan turun, kaki memendek
    for (const [k, d] of [['legB', p.b], ['legF', p.f]]) { g.save(); g.translate(0, r.h); g.scale(1, 1 - p.q * 1.6); g.translate(0, -r.h); turn(r.hip[0] + (k === 'legB' ? -3 : 3), r.hip[1], d); put(P[k]); g.restore(); }
    g.translate(0, drop); turn(r.hip[0], r.hip[1], p.l);
    if (P.cape) { g.save(); turn(P.cape.ox, P.cape.oy, Math.max(-6, p.x * 1.6 + p.l * .5 + (p.flow || 0))); put(P.cape); g.restore(); }
    const headTurn = p.h - p.l * .5;
    put(P.body); if (!P.arm) { g.fillStyle = Sprites.INK; g.fillRect(r.neck[0] - 5, r.neck[1] - 2, 9, 4); }
    g.save(); turn(r.neck[0], r.neck[1], headTurn); put(P.head); g.restore();
    if (P.off) { g.save(); g.translate(p.o * 1.3, 0); put(P.off); g.restore(); }
    // Lengan: gambar sendiri bila ada; kalau tidak, lengan kotak-kotak dari bahu ke genggaman.
    const a = rad(p.a), dx = r.hand[0] - r.sh[0], dy = r.hand[1] - r.sh[1], hx = r.sh[0] + dx * Math.cos(a) - dy * Math.sin(a), hy = r.sh[1] + dx * Math.sin(a) + dy * Math.cos(a);
    const arm = () => { if (P.arm) { g.save(); turn(r.sh[0], r.sh[1], p.a); put(P.arm); g.restore(); } }; if (P.arm) arm();
    else if (Math.abs(p.a) > 6) for (const [col, w] of [[Sprites.INK, 6], [hurt ? '#fff' : r.sleeve, 4]]) { g.fillStyle = col; for (let i = 0; i <= 8; i++) g.fillRect(Math.round(r.sh[0] + (hx - r.sh[0]) * i / 8 - w / 2), Math.round(r.sh[1] + (hy - r.sh[1]) * i / 8 - w / 2), w, w); }
    g.save(); g.translate(hx - r.hand[0], hy - r.hand[1]); turn(r.hand[0], r.hand[1], p.a * .5 + p.w); put(P.wpn); g.restore();
    g.restore();
  }
  return { get, pose, add, draw, zero, CLIPS, DASAR, ARAH, arah, kartun, CUTS, HIT };
})();
if (typeof module !== 'undefined') module.exports = Rig;
