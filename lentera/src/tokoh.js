// Tokoh modular: satu tubuh pria dan satu tubuh wanita. Rambut, pakaian (per kelas), dan senjata adalah lapisan yang bebas dicampur.
// Lapisan baru cukup ditambahkan sebagai gambar di tools/slice_kartun.py; letak bawaannya ada di SLOT, dan ADJUST hanya untuk yang perlu digeser.
const Tokoh = (() => {
  // Letak dalam piksel gambar acuan (manekin di lembar 1d, tinggi 307, telapak kaki di y = 312, tengah badan di x = 177).
  const K = .18, MID = 24, H = 54, X = x => MID + (x - 177) * K, Y = y => H + (y - 312) * K;
  const NECK = [179, 122], NEAR = [156, 139], FAR = [199, 139], HIPS = [165, 195], HIPY = 216, SOLE = 313, BEND = 9; // BEND: kemiringan lengan di gambarnya sendiri
  // ax, ay = titik pegang di gambar (bagian lebar dan tinggi); x, y = letaknya di acuan; s = skala.
  const SLOT = {
    head: { ax: .5, ay: 1, x: 179, y: 124, s: .642 }, body: { ax: .5, ay: 0, x: 177, y: 111, s: .554, sx: 1.14 },
    // Anggota gerak: ax, ay = pangkal; joint = siku atau lutut; tip = genggaman atau telapak (bagian tinggi gambar); sx = pelebaran.
    arm: { ax: .67, ay: .13, joint: .47, tip: .81, tilt: -BEND, s: .527 }, leg: { ax: .5, ay: .2, joint: .58, tip: .99, tilt: 0, s: .55, sx: .95 },
cape: { ax: .5, ay: 0, x: 176, y: 122, s: .9 }, off: { ax: .5, ay: .5, s: .72 }, wpn: { ax: .5, ay: .84, s: .95 }, scarf: { ax: .64, ay: .2, x: 178, y: 124, s: .56 },
  };
  // Rambut: sudut kiri atas dan skala supaya pas di kepala polos.
  const HAIR = { pendek: { x: 92, y: -17, s: .65 }, panjang: { x: 87, y: -6, s: .668 }, kuncir: { x: 75, y: -28, s: .665 }, kepang: { x: 101, y: -6, s: .66 }, bob: { x: 91, y: -30, s: .665 } };
  // Rambut di lembar tampak belakang (nama 'back.hair.<nama>').
  const HAIR_BACK = { pendek: { x: 90, y: -24, s: .66 }, panjang: { x: 88, y: -8, s: .66 }, kuncir: { x: 109, y: -30, s: .66 }, kepang: { x: 100, y: -8, s: .66 }, bob: { x: 91, y: -34, s: .66 } };
  // Pakaian digambar lebih kecil dari manekin, jadi punya ukuran sendiri. NECKS: letak tengah kerah di gambar baju (bagian lebarnya).
  const WEAR = { body: { ay: .03, x: 178, y: 113, s: .8, sx: 1 }, arm: { ax: .62, ay: .16, joint: .5, tip: .84, s: .66, tilt: -10 }, leg: { ay: .16, joint: .56, s: .82, sx: .88 } };
  const NECKS = { warrior: .54, duelist: .53, berserker: .56, conqueror: .545, knight: .56, paladin: .53, guardian: .52, mage: .55, sorcerer: .53, archmage: .53, destroyer: .55, sage: .555, arcanist: .515, dominator: .53 };
  // Topi: titik (x, y) dalam piksel gambarnya ditaruh di titik (ke[0], ke[1]) pada kepala, lalu skala. tutup = rambut yang menonjol di atasnya disembunyikan.
  const HATS = {
    warrior: [115, 45, 182, 30, 1.28], duelist: [108, 105, 180, 38, 1.06, 1], berserker: [95, 90, 182, 44, 1.12, 1], conqueror: [80, 105, 178, 16, .88], knight: [125, 95, 185, 42, 1.28, 1], paladin: [115, 80, 185, 36, 1.2, 1], guardian: [100, 95, 183, 40, 1.24, 1],
    mage: [125, 90, 180, 37, 1.1, 1], sorcerer: [85, 75, 183, 30, .95], archmage: [110, 110, 180, 40, 1.1, 1], destroyer: [95, 80, 184, 33, 1.14, 1], sage: [90, 75, 184, 33, 1.14, 1], arcanist: [92, 90, 183, 28, 1.05], dominator: [95, 45, 182, 0, .9],
  };
  const hatSlot = (set, img) => { const [px, py, x, y, s] = HATS[set] || [img.width / 2, img.height * .8, 180, 35, 1.2]; return { ax: px / img.width, ay: py / img.height, x, y, s }; };
  // Membuang rambut yang berada di atas atau di samping atas topi tertutup, supaya tidak menembus.
  function under(hair, o, hat, h) {
    const c = Sprites.canvas(hair.width, hair.height), g = c.getContext('2d'); g.drawImage(hair, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data, H1 = hat.getContext('2d').getImageData(0, 0, hat.width, hat.height).data, top = [];
    for (let x = 0; x < hat.width; x++) { let y = 0; while (y < hat.height && H1[(y * hat.width + x) * 4 + 3] < 128) y++; top[x] = y < hat.height ? y : -1; } const l = top.findIndex(v => v >= 0), r = top.length - 1 - [...top].reverse().findIndex(v => v >= 0);
    for (let x = 0; x < c.width; x++) { const hx = Math.round((o.x + x * o.s - h.x) / h.s + h.ax * hat.width), lim = top[Math.max(l + 3, Math.min(r - 3, hx))]; for (let y = 0; y < c.height; y++) { const hy = (o.y + y * o.s - h.y) / h.s + h.ay * hat.height; if (hy < lim + 3) a[(y * c.width + x) * 4 + 3] = 0; else break; } }
    g.putImageData(d, 0, 0); return c;
  }
  const HAIR_ANY = { x: 101, y: -6, s: .66 }, ADJUST = {}, SHIELD = ['knight', 'guardian'], SCARF = ['warrior'], STAFF = ['mage', 'sorcerer', 'archmage', 'destroyer', 'sage', 'arcanist', 'dominator'];
  const art = typeof ArtKartun !== 'undefined' ? ArtKartun : {}, sheets = {}, cache = {}, pieces = {};
  const ready = () => Promise.all(Object.keys(art).map(k => new Promise(ok => { const i = new Image(); i.onload = () => { sheets[k] = i; ok(); }; i.onerror = ok; i.src = art[k].src; })));
  function cut(name) {
    if (name in pieces) return pieces[name]; for (const k in sheets) { const p = art[k].pos[name]; if (p) { const c = Sprites.canvas(p[2], p[3]); c.getContext('2d').drawImage(sheets[k], ...p, 0, 0, p[2], p[3]); return pieces[name] = c; } } return pieces[name] = null;
  }
  const flip = img => { if (!img) return null; const c = Sprites.canvas(img.width, img.height), g = c.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(img, 0, 0); return c; };
  const names = prefix => Object.values(art).flatMap(a => Object.keys(a.pos)).filter(n => n.startsWith(prefix)).map(n => n.slice(prefix.length));
  const squeeze = (img, sx) => { if (!sx || sx === 1) return img; const c = Sprites.canvas(Math.round(img.width * sx), img.height), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c; };
  const place = (img, o, rot = 0, x = o.x, y = o.y) => { const s = o.s * K; img = squeeze(img, o.sx); return { img, white: Sprites.white(img), x: X(x) - img.width * s * o.ax, y: Y(y) - img.height * s * o.ay, ox: X(x), oy: Y(y), rot, s }; };
  // look: { sex: 'pria' | 'wanita', hair, set: kelas pakaian, wpn: senjata }. Pakaian yang belum ada gambarnya memakai baju dasar.
  function get(look) {
    const key = [look.sex, look.hair, look.set, look.wpn].join(); if (cache[key]) return cache[key];
    const base = k => cut(look.sex + '.' + k), wear = k => look.set && cut(look.set + '.' + k), slot = (k, n = look.set) => ({ ...SLOT[k], ...(k !== 'wpn' && wear(k) && WEAR[k] || {}), ...(k === 'body' && wear(k) ? { ax: NECKS[n] || .54 } : {}), ...(ADJUST[n + '.' + k] || {}) }), P = {}; if (!base('head')) return null;
    P.head = place(base('head'), slot('head')); P.body = place(wear('body') || base('body'), slot('body'));
    const arm = limb(wear('arm') || base('arm'), slot('arm')), legs = wear('leg') || base('leg'), leg = limb(legs, slot('leg')), armFar = limb(wear('arm') ? shaded(wear('arm')) : base('arm'), slot('arm')), legFar = limb(wear('leg') ? shaded(legs) : legs, slot('leg'));
    const hat = wear('hat'), hs = hat && hatSlot(look.set, hat);
    const hair = (P, hr, at) => { if (!hr) return; const o = { ax: 0, ay: 0, ...(at || HAIR_ANY) }; if (hat && (HATS[look.set] || [])[5]) hr = under(hr, o, hat, hs); const cutY = Math.round((NECK[1] - 1 - o.y) / o.s), top = Sprites.canvas(hr.width, Math.min(hr.height, cutY)); top.getContext('2d').drawImage(hr, 0, 0); P.hair = place(top, o); P.hairB = limb(hr, { ...o, ax: (NECK[0] - o.x) / o.s / hr.width, ay: 0, tilt: 0, joint: cutY / hr.height, tip: 1, sway: true }); P.hairB.y = o.y; }; hair(P, cut('hair.' + look.hair), HAIR[look.hair]);
    if (hat) P.hat = place(hat, hs); if (wear('pad') && wear('body')) { P.pad = place(wear('pad'), slot('body')); } const off = wear('off'); if (off) { const k = SHIELD.includes(look.set) ? 'off' : SCARF.includes(look.set) ? 'scarf' : 'cape'; P[k] = place(off, slot(k), 0, k === 'off' ? 177 : undefined, k === 'off' ? 312 : undefined); }
    const w = cut('wpn.' + look.wpn), far = STAFF.includes(look.wpn); if (w) P.wpn = place(w, { ...slot('wpn', look.wpn), ...(far ? { ay: .64, s: 1.2 } : {}) }, 0, 177, 312); // digambar di genggaman
    const skin = wear('leg') || wear('body') ? null : { leg: limb(inner(legs, .62), slot('leg')), arm: limb(inner(base('arm'), .34), slot('arm')), body: place(inner(base('body'), 1), slot('body')) }; // manekin polos: garis tepi di sambungan bahu dan pinggul dihapus
    // Tampak belakang: kepala, badan, rambut, dan topi punya gambar sendiri ('back.<nama>'); yang belum ada memakai gambar depan yang dicerminkan.
    const behind = n => cut('back.' + n) || flip(cut(n)), bodyName = (wear('body') ? look.set : look.sex) + '.body', B = { head: place(behind(look.sex + '.head'), slot('head')), body: place(behind(bodyName), slot('body')) };
    // Pakaian belakang digambar dengan ukuran berbeda, jadi tingginya disamakan dengan gambar depan.
    const rear = (k, o) => { const img = wear(k) && cut('back.' + look.set + '.' + k); return img ? [img, { ...o, s: o.s * wear(k).height / img.height }] : null; };
    const rb = rear('body', { ...slot('body'), ax: .5, x: 177 }), rl = rear('leg', slot('leg')), ro = P.cape ? rear('off', { ...slot('cape'), ax: .5 }) : P.scarf ? rear('off', slot('scarf')) : P.off ? rear('off', { ...slot('off'), x: 177, y: 312 }) : null;
    if (rb) B.body = place(...rb); if (rl) { B.leg = limb(...rl); B.legFar = limb(shaded(rl[0]), rl[1]); } B[P.cape ? 'cape' : P.scarf ? 'scarf' : 'off'] = ro ? place(...ro) : P.cape || P.scarf || P.off;
    hair(B, behind('hair.' + look.hair), cut('back.hair.' + look.hair) ? HAIR_BACK[look.hair] : HAIR[look.hair]); if (hat) { const own = cut('back.' + look.set + '.hat'); B.hat = place(own || flip(hat), own ? { ...hatSlot(look.set, own), ax: .5 } : { ...hs, ax: 1 - hs.ax, x: 358 - hs.x }); }; if (skin) B.skin = place(inner(B.body.img, 1), { ...slot('body'), sx: 1 });
    const r = { skin, back: B, h: H, part: P, arm, leg, armFar, legFar, tilt: far ? 28 : 45, grip: true }; r.draw = (g, p, hurt) => draw(g, r, p, hurt); return cache[key] = r;
  }

  // ---- Sendi. Gambar lengan dan kaki dilengkungkan di siku dan lutut, jadi satu gambar utuh tetap tersambung mulus.
  const RES = .6, STEP = 3, rad = d => d * Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const shaded = img => { const c = Sprites.canvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#3a1f5a1a'; g.fillRect(0, 0, c.width, c.height); return c; }; // sisi jauh sedikit lebih gelap
  // Isi bagian atas gambar (sebesar part) tanpa garis tepinya.
  function inner(img, part) {
    const c = Sprites.canvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data, h = Math.round(c.height * part);
    for (let i = 0; i < a.length; i += 4) if (i / 4 / c.width > h || a[i + 3] < 250 || a[i] + a[i + 1] + a[i + 2] < 480) a[i + 3] = 0; g.putImageData(d, 0, 0); return c;
  }
  function limb(img, o) {
    img = squeeze(img, o.sx); const w = img.width * RES, h = img.height * RES, pad = Math.ceil(Math.max(w, h) * 1.05), c = Sprites.canvas(pad * 2, pad * 2), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.translate(pad, pad); g.rotate(rad(o.tilt)); g.drawImage(img, -w * o.ax, -h * o.ay, w, h); // pangkal di tengah kanvas, arah lurus ke bawah
    const cos = Math.cos(rad(o.tilt)); return { src: c, d: null, pad, joint: (o.joint - o.ay) * h / cos, tip: (o.tip - o.ay) * h / cos, soft: (o.soft || 34) * RES, s: o.s / RES, sway: o.sway, bent: {} };
  }
  // Melengkungkan gambar sebesar deg (positif = searah jarum jam) di sekitar sendi, dengan busur halus sepanjang 2 * soft.
  function bend(m, deg, hurt) {
    const n = Math.round(deg / STEP), k = n + (hurt ? 'w' : ''); if (m.bent[k]) return m.bent[k]; if (hurt) return m.bent[k] = Sprites.white(bend(m, deg)); if (!n) return m.bent[k] = m.src;
    const S = m.pad * 2, P = m.pad, c = Sprites.canvas(S, S), g = c.getContext('2d'), out = g.createImageData(S, S), D = m.d || (m.d = m.src.getContext('2d').getImageData(0, 0, S, S).data), O = out.data;
    const th = rad(Math.abs(n * STEP)), sg = n > 0 ? -1 : 1, y0 = m.joint - m.soft, R = 2 * m.soft / th, ct = Math.cos(th), st = Math.sin(th);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      let x = (i - P) * sg, y = j - P; // dalam cermin ini selalu melengkung ke arah x positif, pusat busur di (R, y0)
      if (m.sway) { const v = y - m.joint; if (v > 0) x -= Math.tan(th) * v * v / (v + 40 * RES); } // rambut: ujungnya melambai, pangkalnya diam
      else if (y > y0 || x > R) {
        const dx = R - x, dy = y - y0, f = Math.atan2(dy, dx);
        if (f >= 0 && f <= th) { x = R - Math.hypot(dx, dy); y = y0 + f * R; }
        else if (f > th || f < -1.6) { const u = dx * ct + dy * st, v = dy * ct - dx * st; if (v < 0) continue; x = R - u; y = y0 + th * R + v; }
        else if (y > y0) continue;
      }
      x = x * sg + P; y += P; const xi = Math.floor(x), yi = Math.floor(y); if (xi < 0 || yi < 0 || xi >= S - 1 || yi >= S - 1) continue; const q = (yi * S + xi) * 4, q2 = q + S * 4, a0 = D[q + 3], a1 = D[q + 7], a2 = D[q2 + 3], a3 = D[q2 + 7]; if (!(a0 | a1 | a2 | a3)) continue; // kosong
      const fx = x - xi, fy = y - yi, w0 = (1 - fx) * (1 - fy) * a0, w1 = fx * (1 - fy) * a1, w2 = (1 - fx) * fy * a2, w3 = fx * fy * a3, A = w0 + w1 + w2 + w3;
      const r = D[q] * w0 + D[q + 4] * w1 + D[q2] * w2 + D[q2 + 4] * w3, gg = D[q + 1] * w0 + D[q + 5] * w1 + D[q2 + 1] * w2 + D[q2 + 5] * w3, b = D[q + 2] * w0 + D[q + 6] * w1 + D[q2 + 2] * w2 + D[q2 + 6] * w3;
      if (A > 0) { const t = (j * S + i) * 4; O[t] = r / A; O[t + 1] = gg / A; O[t + 2] = b / A; O[t + 3] = A; }
    }
    g.putImageData(out, 0, 0); return m.bent[k] = c;
  }
  // Letak ujung anggota gerak (acuan, relatif ke pangkal) setelah diputar rot dan ditekuk deg.
  function end(m, rot, deg, x = 0, y = m.tip) {
    const n = Math.round(deg / STEP) * STEP, th = rad(Math.abs(n)), sg = n > 0 ? -1 : 1, y0 = m.joint - m.soft; let X1 = x, Y1 = y;
    if (n) { const R = 2 * m.soft / th, u = R - x * sg, v = y - y0 - 2 * m.soft; X1 = sg * (R - (u * Math.cos(th) - v * Math.sin(th))); Y1 = y0 + u * Math.sin(th) + v * Math.cos(th); }
    const c = Math.cos(rad(rot)), s = Math.sin(rad(rot)); return [(X1 * c - Y1 * s) * m.s, (X1 * s + Y1 * c) * m.s];
  }

  // Sikap: menerjemahkan kunci gerakan di rig.js menjadi sudut bahu, siku, paha, dan lutut. p.run = fase langkah saat berlari.
  function joints(p, armed) {
    const J = {}, run = p.run !== undefined, lunge = clamp(p.x / 9, 0, 1), sq = clamp(p.q, 0, .3) * 250;
    if (run) {
      const leg = f => { const fwd = Math.cos(f), lift = Math.max(0, -Math.sin(f + .35)); return [-fwd * 40 - 10 - lift * 12, 12 + lift * 82]; };
      [J.near, J.nearK] = leg(p.run); [J.far, J.farK] = leg(p.run + Math.PI); const s = Math.cos(p.run);
      J.arm = armed ? 24 + s * 14 : s * 44 + 6; J.elbow = armed ? -70 : -78 + s * 14; J.armF = -s * (s < 0 ? 72 : 44) + 6; J.elbowF = -78 - s * 14; J.hip = .85; J.lean = 9; J.out = 34; J.hop = -Math.abs(Math.sin(p.run)) * 7; return J;
    }
    // b = kaki dekat (kiri di gambar), f = kaki jauh; ke depan = negatif. Lutut depan menekuk supaya tulang kering tegak.
    const calm = v => 1 - clamp(Math.abs(v) / 24, 0, 1), cb = calm(p.b), cf = calm(p.f), leg = (v, c, o, k) => [v - sq * .52 + o * c, (v < 0 ? -v * .95 : v * .3) + sq + k * c]; [J.near, J.nearK] = leg(p.b, cb, 26, -14); [J.far, J.farK] = leg(p.f, cf, -10, 5);
// Lengan dekat punya tiga sikap: diam menggenggam, merapal (tangan diulurkan ke depan wajah), dan ancang-ancang (tangan di belakang kepala).
    const u = clamp(Math.abs(p.a) / 25, 0, 1), up = clamp((-p.a - 92) / 20, 0, 1), cast = clamp((-p.a - 8) / 34, 0, 1) * (1 - up), rot = -62 + (p.a > 0 ? p.a * .1 - Math.max(0, p.l) * .8 : p.a) - up * 22, flex = mix(mix(74, 62, up), 12, Math.max(lunge * (1 - up), clamp(p.a / 45, 0, 1)));
    J.arm = mix(mix(20, rot + flex * .6, u), -66 + p.a * .15, cast); J.elbow = mix(mix(-16, -flex, u), -14, cast); J.sx = up * 4 + cast * 9 + clamp(p.a / 45, 0, 1) * 14; J.sy = -up * 3 + cast * 4; J.armF = mix(-36, -20 + p.a * .42 + lunge * 42, u); J.elbowF = mix(-84 - p.a * .2, -12 - Math.abs(p.a) * .32, u); J.calm = 1 - u; J.out = cast * 62; J.hip = 1; J.lean = 0; J.hop = 0;
    // p.j (0..1): sikap dasar dengan sudut layar yang ditulis langsung (Rig.DASAR). 0 = lurus ke bawah, negatif = ke depan, 180 = ke atas.
    if (p.j) { const to = (k, v) => J[k] = mix(J[k], v, p.j); to('arm', p.aN - p.l); to('elbow', p.eN - p.aN); to('armF', p.aF - p.l); to('elbowF', p.eF - p.aF); to('near', p.tN); to('nearK', p.kN - p.tN); to('far', p.tF); to('farK', p.kF - p.tF); to('sx', 4); to('sy', 0); } return J;
  }
  const turnX = s => { const c = Math.cos(s * 2 * Math.PI); return s % 1 ? (c < 0 ? -1 : 1) * Math.max(.3, Math.abs(c)) : 1; };
  // p.v lebih dari setengah = membelakangi layar. Saat berputar (p.s), separuh putaran juga memperlihatkan punggung.
  // Dari belakang seluruh pose tercermin seperti orang yang berbalik 180 derajat: senjata di kanan layar, tangan bebas di kiri, kaki dan condong badan ikut. p.x dan p.y tetap arah layar.
  // Digambar dalam piksel acuan; (0, 0) di g = tanah di antara kaki.
  function draw(g, r, p, hurt) {
    const P = r.part, J = joints(p, !!P.wpn), spin = d => g.rotate(rad(d)), pv = (x, y, d) => { g.translate(x, y); spin(d); g.translate(-x, -y); };
    const put = q => { if (!q) return; const im = hurt ? q.white : q.img; if (q.rot) { g.save(); pv(q.ox, q.oy, q.rot); } g.drawImage(im, q.x, q.y, im.width * q.s, im.height * q.s); if (q.rot) g.restore(); };
    const part = m => m && put.call(null, m), bone = (m, x, y, rot, deg) => { const im = bend(m, deg, hurt), s = m.s * K; g.save(); g.translate(X(x), Y(y)); spin(rot); g.drawImage(im, -m.pad * s, -m.pad * s, im.width * s, im.height * s); g.restore(); };
    // Badan turun atau naik supaya telapak yang paling rendah selalu menapak.
    const low = (m, rot, deg) => Math.max(end(m, rot, deg, -22 * RES)[1], end(m, rot, deg, 19 * RES)[1]), drop = SOLE - HIPY - Math.max(low(r.leg, J.near, J.nearK), low(r.legFar, J.far, J.farK)) + J.hop;
    const wide = turnX(p.s), back = (p.v > .5) !== (wide < 0), m = back ? -1 : 1, bow = p.l + J.lean, nod = p.h - bow * .6, lean = m * bow, head = m * nod;
    const hx = i => mix(177, HIPS[i], J.hip), hang = m * clamp(-(bow + nod) * .7 + (p.flow || 0) * 1.1 + m * p.x * 1.2, -30, 36), mirror = x => { if (back) { g.translate(X(x) * 2, 0); g.scale(-1, 1); } };
    g.save(); g.scale(.5 * Math.abs(wide), .5); g.translate(-MID + p.x * 2, -H + p.y * 2 + drop * K);
    const top = () => pv(MID, Y(234), lean), up = () => { top(); pv(X(NECK[0]), Y(NECK[1]), head); };
    const hands = () => { top(); mirror(174); };
    const cape = () => { const c = back ? r.back.cape : P.cape; if (c) { g.save(); top(); pv(c.ox, c.oy, m * Math.max(-6, m * p.x * 1.6 + bow * .5 + (p.flow || 0))); part(c); g.restore(); } };
    const off = () => { if (P.off) { const [ex, ey] = end(r.armFar, J.armF, J.elbowF); g.save(); hands(); g.translate(X(FAR[0] + ex) - MID + p.o * .6, Y(FAR[1] + ey) - H); part(back ? r.back.off : P.off); g.restore(); } }, sx = NEAR[0] + (J.sx || 0) - (back ? 9 : 0), sy = NEAR[1] + (J.sy || 0);
    const wpn = () => { if (P.wpn) { const [ex, ey] = end(r.arm, J.arm, J.elbow); g.save(); hands(); g.translate(X(sx + ex) - MID, Y(sy + ey) - H); pv(MID, H, mix(mix(r.tilt, r.tilt < 40 ? -24 : 105, (J.calm || 0) * (1 - clamp(Math.abs(p.w) / 30, 0, 1))) + p.a * .5 + p.w + (J.out || 0), p.W - p.l, p.j || 0)); part(P.wpn); g.restore(); } };
    if (back) { // urutan terbalik: senjata, perisai, dan lengan di depan badan tokoh, jadi tertutup badannya; jubah dan rambut paling dekat ke layar
      const B = r.back; wpn(); g.save(); hands(); bone(r.armFar, ...FAR, J.armF, J.elbowF); bone(r.arm, sx, sy, J.arm, J.elbow); g.restore(); off();
      const legs = (far, near) => { g.save(); mirror(177); bone(far, hx(1), HIPY, J.far, J.farK); bone(near, hx(0), HIPY, J.near, J.nearK); g.restore(); };
      legs(B.legFar || r.legFar, B.leg || r.leg); g.save(); top(); part(B.body); part(B.scarf); g.restore();
      if (r.skin) { legs(r.skin.leg, r.skin.leg); g.save(); top(); part(B.skin); g.restore(); }
      cape(); g.save(); up(); part(B.head); if (B.hairB) bone(B.hairB, NECK[0], B.hairB.y, 0, hang); part(B.hair); part(B.hat); g.restore(); g.restore(); return;
    }
    bone(r.legFar, hx(1), HIPY, J.far, J.farK); cape();
    if (P.hairB) { g.save(); up(); bone(P.hairB, NECK[0], P.hairB.y, 0, hang); g.restore(); }
    g.save(); top(); bone(r.armFar, ...FAR, J.armF, J.elbowF); g.restore();
    bone(r.leg, hx(0), HIPY, J.near, J.nearK);
    g.save(); top(); part(P.body); part(P.scarf); g.restore(); if (r.skin) { bone(r.skin.leg, hx(1), HIPY, J.far, J.farK); bone(r.skin.leg, hx(0), HIPY, J.near, J.nearK); g.save(); top(); part(r.skin.body); g.restore(); } g.save(); up(); part(P.head); part(P.hair); part(P.hat); g.restore();
    off(); wpn(); g.save(); top();
    bone(r.arm, sx, sy, J.arm, J.elbow);
    if (r.skin) { g.save(); g.beginPath(); g.arc(X(sx + 5), Y(sy + 3), 21 * K, 0, 7); g.clip(); part(r.skin.body); g.restore(); bone(r.skin.arm, sx, sy, J.arm, J.elbow); }
    part(P.pad);
    g.restore(); g.restore();
  }
  if (typeof Rig !== 'undefined') Rig.kartun();
  return { ready, get, cut, names, SLOT, WEAR, HATS, HAIR, HAIR_BACK, ADJUST };
})();
