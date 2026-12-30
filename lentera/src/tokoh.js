// Tokoh modular: satu tubuh pria dan satu tubuh wanita. Rambut, pakaian (per kelas), dan senjata adalah lapisan yang bebas dicampur.
// Lapisan baru cukup ditambahkan sebagai gambar di tools/slice_kartun.py; letak bawaannya ada di SLOT, dan ADJUST hanya untuk yang perlu digeser.
const Tokoh = (() => {
  // Letak dalam piksel gambar acuan (tubuh penuh di lembar 1, tinggi 300, telapak kaki di y = 312, tengah badan di x = 177).
  const K = .18, MID = 24, H = 54, X = x => MID + (x - 177) * K, Y = y => H + (y - 312) * K;
  const NECK = [190, 161], NEAR = [153, 177], FAR = [205, 178], REACH = 66, TILT = 62, BEND = 11; // BEND: kemiringan lengan di gambarnya sendiri
  // ax, ay = titik pegang di gambar (bagian lebar dan tinggi); x, y = letaknya di acuan; s = skala.
  const SLOT = {
    head: { ax: .5, ay: 1, x: 170, y: 165, s: .605 }, body: { ax: .5, ay: 0, x: 178, y: 158, s: .445 }, arm: { ax: .68, ay: .13, s: .42 }, legB: { ax: .4, ay: 1, x: 147, y: 314, s: .42 }, legF: { ax: .4, ay: 1, x: 202, y: 314, s: .42 },
    hat: { ax: .5, ay: 1, x: 172, y: 94, s: .62 }, cape: { ax: .6, ay: 0, x: 176, y: 166, s: .5 }, off: { ax: .5, ay: .5, x: 138, y: 228, s: .5 }, wpn: { ax: .5, ay: .86, s: .6 },
  };
  // Rambut: sudut kiri atas dan skala supaya pas di kepala polos.
  const HAIR = { pendek: { x: 74, y: 7, s: .77 }, panjang: { x: 52, y: 15, s: .84 }, kuncir: { x: 21, y: 9, s: .83 }, kepang: { x: 71, y: 12, s: .85 } };
  const HAIR_ANY = { x: 71, y: 13, s: .84 }, ADJUST = {}, SHIELD = ['knight', 'guardian'], STAFF = ['mage', 'sorcerer', 'archmage', 'destroyer', 'sage', 'arcanist', 'dominator'];
  const art = typeof ArtKartun !== 'undefined' ? ArtKartun : {}, sheets = {}, cache = {}, pieces = {};
  const ready = () => Promise.all(Object.keys(art).map(k => new Promise(ok => { const i = new Image(); i.onload = () => { sheets[k] = i; ok(); }; i.onerror = ok; i.src = art[k].src; })));
  function cut(name) {
    if (name in pieces) return pieces[name]; for (const k in sheets) { const p = art[k].pos[name]; if (p) { const c = Sprites.canvas(p[2], p[3]); c.getContext('2d').drawImage(sheets[k], ...p, 0, 0, p[2], p[3]); return pieces[name] = c; } } return pieces[name] = null;
  }
  const names = prefix => Object.values(art).flatMap(a => Object.keys(a.pos)).filter(n => n.startsWith(prefix)).map(n => n.slice(prefix.length));
  const place = (img, o, rot = 0, x = o.x, y = o.y) => { const s = o.s * K; return { img, white: Sprites.white(img), x: X(x) - img.width * s * o.ax, y: Y(y) - img.height * s * o.ay, ox: X(x), oy: Y(y), rot, s }; };
  // look: { sex: 'pria' | 'wanita', hair, set: kelas pakaian, wpn: senjata }. Pakaian yang belum ada gambarnya memakai baju dasar.
  function get(look) {
    const key = [look.sex, look.hair, look.set, look.wpn].join(); if (cache[key]) return cache[key];
    const base = k => cut(look.sex + '.' + k), wear = k => look.set && cut(look.set + '.' + k), slot = (k, n = look.set) => ({ ...SLOT[k], ...(ADJUST[n + '.' + k] || {}) }), P = {}; if (!base('head')) return null;
    const rad = Math.PI / 180, hand = [NEAR[0] + REACH * Math.sin(TILT * rad), NEAR[1] + REACH * Math.cos(TILT * rad)], arm = wear('arm') || base('arm'), leg = wear('leg') || base('leg');
    P.head = place(base('head'), slot('head')); P.body = place(wear('body') || base('body'), slot('body')); P.legB = place(leg, slot('legB')); P.legF = place(leg, slot('legF'));
    P.arm = place(arm, slot('arm'), -TILT - BEND, ...NEAR); P.armB = place(arm, slot('arm'), -18 - BEND, ...FAR);
    const hr = cut('hair.' + look.hair); if (hr) { const o = { ax: 0, ay: 0, ...(HAIR[look.hair] || HAIR_ANY) }, cutY = Math.round((NECK[1] - 1 - o.y) / o.s), top = Sprites.canvas(hr.width, Math.min(hr.height, cutY)); top.getContext('2d').drawImage(hr, 0, 0); P.hair = place(top, o); P.hairB = place(hr, o); }
    const hat = wear('hat'); if (hat) P.hat = place(hat, slot('hat')); const off = wear('off'); if (off) { const k = SHIELD.includes(look.set) ? 'off' : 'cape'; P[k] = place(off, slot(k)); }
    const w = cut('wpn.' + look.wpn), far = STAFF.includes(look.wpn); if (w) P.wpn = place(w, { ...slot('wpn', look.wpn), ...(far ? { ay: .7 } : {}) }, far ? 28 : 45, ...hand);
    return cache[key] = { w: 48, h: H, mid: MID, neck: [X(NECK[0]), Y(NECK[1])], hip: [MID, Y(234)], sh: [X(NEAR[0]), Y(NEAR[1])], hand: [X(hand[0]), Y(hand[1])], grip: true, part: P };
  }
  return { ready, get, cut, names, SLOT, HAIR, ADJUST };
})();
