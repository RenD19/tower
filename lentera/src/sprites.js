// Semua gambar dibuat dari kode: kotak huruf menjadi piksel, lalu garis tepi dan bayangan ditambahkan otomatis.
const Sprites = (() => {
  const INK = '#1b1430';
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const shade = (c, k) => { const t = k > 0 ? 255 : 0, a = Math.abs(k); return '#' + hex(c).map(v => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join(''); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // rows: huruf = warna di pal, titik = kosong. mirror melengkapi separuh kanan. big memperbesar sebelum diberi garis tepi.
  function make(rows, pal, { mirror = false, big = 1, line = INK, flat = false } = {}) {
    if (typeof rows === 'string') rows = rows.trim().split(/\s+/);
    if (mirror) rows = rows.map(r => r + [...r].reverse().join(''));
    const w0 = Math.max(...rows.map(r => r.length)), at = (x, y) => (rows[y] || '')[x] || '.', solid = (x, y) => at(x, y) !== '.';
    const w = w0 * big, h = rows.length * big, c = canvas(w + 2, h + 2), g = c.getContext('2d');
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && solid(Math.floor(x / big), Math.floor(y / big));
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      if (on(x, y)) {
        const ch = at(Math.floor(x / big), Math.floor(y / big)); let col = pal[ch] || '#ff00ff';
        if (!flat && ch !== 'k' && ch !== 'w') { if (!on(x, y - 1) || !on(x - 1, y - 1) && !on(x - 1, y)) col = shade(col, .28); else if (!on(x, y + 1) || !on(x + 1, y) || big > 1 && (!on(x, y + 2) || !on(x + 2, y))) col = shade(col, -.26); }
        g.fillStyle = col; g.fillRect(x + 1, y + 1, 1, 1);
      } else if (line && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) { g.fillStyle = line; g.fillRect(x + 1, y + 1, 1, 1); }
    }
    return c;
  }
  // ---- Lembar gambar (src/art.js). Kalau sebuah lembar tidak ada, gambar buatan kode di bawah yang dipakai.
  const sheets = {}, hasArt = typeof Art !== 'undefined' ? Art : {};
  const ready = () => Promise.all(Object.keys(hasArt).map(k => new Promise(ok => { const i = new Image(); i.onload = () => { sheets[k] = i; ok(); }; i.onerror = ok; i.src = hasArt[k].src; })));
  const cut = (k, name) => { const p = sheets[k] && hasArt[k].pos[name]; if (!p) return null; const c = canvas(p[2], p[3]); c.getContext('2d').drawImage(sheets[k], ...p, 0, 0, p[2], p[3]); return c; };
  const tint = (src, col, a) => { const c = canvas(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0); return c; };
  // Ukuran sprite di lapangan: gambar lembar dua kali lebih rapat daripada gambar buatan kode.
  const sized = (img, k) => { img.w = img.width * k; img.h = img.height * k; return img; };
  const cache = {}, memo = (k, f) => cache[k] || (cache[k] = f());
  const white = src => { const c = canvas(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .6; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); return c; };

  // ---- Tokoh utama, menghadap kanan
  const BODY = `
    ...hhhhhh...
    ..hhhhhhhh..
    ..hhhhhsss..
    ..hhssssss..
    ..hhsskssk..
    ..hhsskssk..
    ...sssssss..
    ...bbbbbb...
    ..bbbccbbb..
    ..bbbccbbb..
    ..bbbbbbbb..
    ...dddddd...`;
  // Hiasan kepala digambar menimpa BODY; dy = baris yang menjorok ke atas kepala.
  const HATS = {
    band: { dy: 0, rows: '............ ............ ..aaaaaaaa.. a........... a...........' },
    feather: { dy: 3, rows: '.ff......... .fff........ ..fff....... ..aaaaaaaa.. .aaaaaaaaaa. ............' },
    helm: { dy: 2, rows: '....ff...... ...fff...... ..aaaaaaaa.. .aaaaaaaaaa. .aaaaaaaaaa. .aaa........ .aaa........ .aaa........' },
    horns: { dy: 3, rows: 'f..........f ff........ff .ff......ff. ..aaaaaaaa.. .aaaaaaaaaa. .aaa........ .aa.........' },
    wings: { dy: 3, rows: 'ff.......... fff......... .fffaaaaa... ..faaaaaaaa. .aaaaaaaaaa. .aaa........ .aaa........ .aaa........' },
    crown: { dy: 3, rows: '..f..f..f... ..f.fff.f... ..ffffffff.. ..aaaaaaaa.. ............ ' },
    wizard: { dy: 6, rows: '...aa....... ..aaaa...... ..aaaaa..... ...aaaaa.... ...aaaaaa... ..ffffffff.. aaaaaaaaaaaa ............' },
    hood: { dy: 2, rows: '....aaaa.... ..aaaaaaaa.. .aaaaaaaaaa. .aaaaa...... .aaa........ .aaa........ .aaa........ .aaaa....... ..aaaaaaaa..' },
    leafy: { dy: 4, rows: '.f...ff..... .ff.ff...f.. ..fff...ff.. ...ff..ff... .aaaaaaaaaa. .aaaaa...... .aaa........ .aaa........ .aaa........' },
    starry: { dy: 7, rows: '......ff.... .....ffff... ...aa.ff.... ..aaaa...... ..aaaaaa.... ..aaaaaaa... .ffffffffff. aaaaaaaaaaaa ............' },
  };
  const LOOK = {
    warrior: { h: '#8a4b2d', b: '#4f7fd1', c: '#ffd98a', hat: 'band', a: '#f2647c', f: '#fff', w: 'sword', wc: '#dfe8f7' },
    duelist: { h: '#d9a14a', b: '#c23d5c', c: '#ffe9c2', hat: 'feather', a: '#5b2747', f: '#ffb648', w: 'rapier', wc: '#ffe9c2', cape: '#5b2747' },
    berserker: { h: '#b03a2e', b: '#5a3a3a', c: '#ff8a4c', hat: 'horns', a: '#7b5146', f: '#ffeccc', w: 'axe', wc: '#ff9a7a', cape: '#8f2333' },
    conqueror: { h: '#40244d', b: '#8f1f4d', c: '#ffb648', hat: 'crown', a: '#8f1f4d', f: '#ffd24a', w: 'great', wc: '#ff8fae', cape: '#ff5a7a' },
    knight: { h: '#5a4632', b: '#8fa2c7', c: '#4f7fd1', hat: 'helm', a: '#a9b9d9', f: '#f2647c', w: 'sword', wc: '#e8f0ff', shield: '#4f7fd1' },
    paladin: { h: '#e8c36a', b: '#f0e6d2', c: '#ffb648', hat: 'wings', a: '#e6dcc6', f: '#ffffff', w: 'hammer', wc: '#ffd24a', shield: '#ffb648', cape: '#5a78c9' },
    guardian: { h: '#e8c36a', b: '#4a6fc0', c: '#fff0a0', hat: 'wings', a: '#6f95e6', f: '#ffd24a', w: 'hammer', wc: '#bfe4ff', shield: '#ffd24a', cape: '#fff0a0' },
    mage: { h: '#6a4a9c', b: '#7a5cc9', c: '#ffd98a', hat: 'wizard', a: '#5a3fa8', f: '#ffb648', w: 'staff', wc: '#ffb648' },
    sorcerer: { h: '#3a2a4d', b: '#d1503f', c: '#ffd24a', hat: 'wizard', a: '#a02d3a', f: '#ffd24a', w: 'staff', wc: '#ff8a4c' },
    archmage: { h: '#e6e6f5', b: '#3f6fc9', c: '#c8f3ff', hat: 'starry', a: '#2d4fa8', f: '#c8f3ff', w: 'orb', wc: '#a5e8ff', cape: '#2d4fa8' },
    destroyer: { h: '#f2647c', b: '#3d2159', c: '#ffb648', hat: 'starry', a: '#552a80', f: '#ffd24a', w: 'orb', wc: '#ffe45e', cape: '#c23d9c' },
    sage: { h: '#7a5a3a', b: '#4f9a6a', c: '#ffe9c2', hat: 'hood', a: '#3d7d58', f: '#fff', w: 'staff', wc: '#8fe07a' },
    arcanist: { h: '#d6cfe6', b: '#7f4fb0', c: '#a8d94a', hat: 'leafy', a: '#5d3a8a', f: '#8fe07a', w: 'orb', wc: '#c77dff', cape: '#5d3a8a' },
    dominator: { h: '#e6fff5', b: '#1f7f86', c: '#ffb648', hat: 'leafy', a: '#17606b', f: '#ffb648', w: 'orb', wc: '#7ef0ff', cape: '#ffb648' },
  };
  const WEAPONS = { // tegak, pegangan di bawah
    sword: '..a.. .aaa. .aaa. .aaa. .aaa. .aaa. .aaa. .aaa. ggggg ..h.. ..h..',
    rapier: '..a.. ..a.. ..a.. ..a.. ..a.. ..a.. ..a.. ..a.. .ggg. .ggg. ..h..',
    great: '...a... ..aaa.. .aaaaa. .aaaaa. .aawaa. .aawaa. .aawaa. .aawaa. .aawaa. .aaaaa. ggggggg ...h... ...h...',
    axe: '.aa.h.aa. aaaaaaaaa aaaaaaaaa aaaahaaaa .aa.h.aa. ....h.... ....h.... ....h.... ....h.... ....h....',
    hammer: 'aaaaaaa aaaaaaa aaaaaaa aaaaaaa ...h... ...h... ...h... ...h... ...h... ...h...',
    staff: '.aaa. aaaaa aaaaa .aaa. ..h.. ..h.. ..h.. ..h.. ..h.. ..h.. ..h.. ..h..',
    orb: 'g.....g g.aaa.g gaawaag gaaaaag .gaaag. ..ggg.. ...h... ...h... ...h... ...h... ...h... ...h...',
  };
  // Gambar gaya kartun (src/tokoh.js dan src/art-kartun.js) dipakai bila dimuat; yang belum ada memakai gambar lama.
  const toon = name => typeof Tokoh !== 'undefined' ? Tokoh.cut(name) : null, fit = (img, n) => sized(img, n / Math.max(img.width, img.height));
  // o: { cls, sex, hair } milik satu tokoh, jadi dua tokoh sekelas tetap bisa berbeda. Gambar lama hanya mengikuti kelas.
  const lookKey = o => [o.cls, o.sex, o.hair].join();
  function hero(o) {
    const { cls, sex = 'pria', hair = 'pendek' } = o; return memo('hero' + lookKey(o), () => {
      const T = toon('pria.head') && Tokoh.get({ sex, hair, set: cls, wpn: cls }); if (T) return { art: null, body: canvas(1, 1), rig: T };
      const art = cut('hero', cls); if (art) return { art: sized(art, .5), hurt: sized(white(art), .5), rig: Rig.get(cls) };
      const L = LOOK[cls], hat = HATS[L.hat], base = BODY.trim().split(/\s+/), over = hat.rows.trim().split(/\s+/), rows = Array.from({ length: hat.dy }, () => '............').concat(base);
      over.forEach((r, y) => { rows[y] = [...rows[y]].map((ch, x) => r[x] && r[x] !== '.' ? r[x] : ch).join(''); });
      const pal = { h: L.h, s: '#ffd0a6', k: INK, b: L.b, c: L.c, d: shade(L.b, -.35), a: L.a, f: L.f };
      const body = make(rows, pal), cape = L.cape && make('..aaaa ..aaaa .aaaaa .aaaaa aaaaaa aaaaa.', { a: L.cape }), weapon = make(WEAPONS[L.w], { a: L.wc, w: '#ffffff', g: '#ffc85a', h: '#7a5236' });
      return { body, hurt: white(body), cape, weapon, shield: L.shield && make('aaaaaa aawwaa aawwaa aaaaaa .aaaa. ..aa..', { a: L.shield, w: '#fff' }), foot: make('ddd', { d: '#4a3328' }) };
    });
  }

  // ---- Musuh (separuh kiri, dicerminkan) atau tampak samping
  const FOE = {
    slime: { m: 1, r: '.....aa ...aaaa ..aaaaa .aawaaa .aakaaa aaakaaa aaaaaak aaaaaaa .aaaaaa', c: ['#6fd08c', '#7fc25a', '#e8b45a', '#8a78d6', '#a9a2b8', '#a5dcf5', '#ff7d4c', '#d68cf0'] },
    jamur: { m: 1, r: '....aaa ..aaaaa .aawwaa .aawwaa aaaaaaa aaaaaww ..sssss ..sksss ..sksss ..sssss ...ssss', c: ['#e2596b', '#c98a3a', '#d9a05a', '#7a6fd1', '#9a90ad', '#7fc4ec', '#e85a35', '#c063dc'], s: '#ffe6c9' },
    babi: { m: 0, r: '...a........... ..aaa..aaaaaa.. ..aaaaaaaaaaaa. .akaaaaaaaaaaaa saaaaaaaaaaaaaa sswaaaaaaaaaaa. ..waaaaaaaaaaa. ...aaaaaaaaaa.. ...dd.dd..dd.dd', c: ['#a8705a', '#8a7a4a', '#c98f5a', '#7a6a8f', '#8d8a9c', '#dcecf7', '#c2503a', '#a05fb8'], s: '#f0a9a0' },
    kelelawar: { m: 1, r: 'a.....a aa...aa aaa.aaa aaaaaaa aaaakaa aaaaaaa .a.aawa ....aaa .....a.', c: ['#7a62b8', '#6a55a8', '#b87a4a', '#5f7f9f', '#7d7590', '#6fa8d8', '#b8403a', '#b34fd0'] },
    kaktus: { m: 0, r: '......ff..... .....aaaa.... ....aaaaaa... .a..akaaka..a aa..akaaka.aa aa..aaaaaa.aa aaaaaawwaaaa. .aaaaaaaaaa.. ....aaaaaa... ....aaaaaa... ....aaaaaa... .....aaaa....', c: ['#6fb86a', '#5fae5a', '#7dbb62', '#5f9f8f', '#8a9f7a', '#8fd0c8', '#c9803a', '#b87fd8'], f: '#ff7d9c' },
    kadal: { m: 0, r: '..aaaa......... .aakaaa........ aaaaaaa......a. wawaaaa.....aa. ..aaaaaa..aaa.. .a.aassaaaaa... ...aassaaaa.... ...aassaaa..... ...aa..aa...... ..aa...aa......', c: ['#7fb85a', '#5fa86a', '#e0a04a', '#6f8fb8', '#a09aa8', '#8fc8e8', '#e8523a', '#c25fe0'], s: '#ffe0a8' },
    mata: { m: 1, r: '...aaaa ..aaaaa .aawwww aawwwii aawwiii aawwiik aawwiik .aawwii .aaawww ..aaaaa .a..a.a a..a..a', c: ['#c2566b', '#b86a4a', '#d9854a', '#6a8f8a', '#8d7fa8', '#6fa0dc', '#c23a35', '#8f4fd8'], i: '#ffb648' },
    hantu: { m: 1, r: '....aaa ..aaaaa .aaaaaa .aaaaaa .aakkaa .aakkaa aaaaaaa aaaaakk .aaaakk .aaaaaa .aaaaaa .aa.aa. .a...a.', c: ['#dfe6ff', '#cfe8c8', '#ffe2b8', '#a8c8d8', '#cfc8e0', '#e6f6ff', '#ffb09a', '#e8c2ff'] },
    tengkorak: { m: 1, r: '...aaaa ..aaaaa ..akkaa ..akkaa ..aaaak ...aaaa ...akak .....aa .aaaaaa .a..aaa .a.aaaa .s..aaa ...aaaa ...aa.. ...aa..', c: ['#e8dfc8', '#d6dfb8', '#f0d8a8', '#c8d0e0', '#ddd6e8', '#e6f4ff', '#ffc2a0', '#ecd0ff'], s: '#8a5a3a' },
    golem: { m: 1, r: '....aaa ...aaaa ...akka ...aaaa .aaaaaa aaaaaaa aaaaass aa.aass aa.aaaa aa.aaaa .a.aaaa ...aaa. ..aaaa. ..aaaa.', c: ['#9a8f7a', '#7f9a6a', '#c9a06a', '#6f8088', '#8f88a0', '#a8d4ec', '#7a4a48', '#9a78c8'], s: '#ffb648' },
  };
  const CROWN_AT = { slime: [.42, .16], jamur: [.5, 0], babi: [.4, .02], kadal: [.27, .1], hantu: [.4, 0], tengkorak: [.5, 0], golem: [.45, 0], mata: [.3, .02] };
  const CROWN = 'f..f..f fffffff fffffff';
  const HOME = { slime: [0, 1], jamur: [0, 1], babi: [0], kelelawar: [1], kaktus: [2], kadal: [2], mata: [2, 7], hantu: [3, 5], tengkorak: [4], golem: [4] }; // daerah dengan warna asli
  const TINT = ['#ffe0c0', '#b0e8b0', '#ffc890', '#9fc8e8', '#c0b0dc', '#a0d8ff', '#ff8a60', '#c890ff'];
  function foe(k, hue, boss) {
    return memo('foe' + k + hue + boss, () => {
      const big = boss === 2 && toon('boss.' + k); if (big) return { img: fit(big, 72), hurt: fit(white(big), 72) };
      const own = toon('foe.' + k); if (own) { const c = HOME[k].includes(hue) || boss === 2 ? own : tint(own, TINT[hue], .5), n = boss === 2 ? 62 : boss ? 38 : 27; return { img: fit(c, n), hurt: fit(white(c), n) }; }
      const art = cut('foe', k); if (art) { const c = HOME[k].includes(hue) ? art : tint(art, TINT[hue], .75), z = boss === 2 ? 1.15 : boss ? .75 : .5; let img = sized(c, z); if (boss === 2) { const cr = make(CROWN, { f: '#ffd24a' }, { big: 2 }), t = canvas(c.width, c.height + 9), g = t.getContext('2d'), at = CROWN_AT[k]; g.drawImage(c, 0, 9); g.drawImage(cr, 0, 0, cr.width, cr.height, Math.round(c.width * at[0] - 8), Math.round(c.height * at[1]), 16, 8); img = sized(t, z); } return { img, hurt: sized(white(img), z) }; }
      const F = FOE[k], a = F.c[hue], pal = { a, s: F.s || shade(a, .4), i: F.i, f: F.f || '#ffd24a', w: '#fff', k: INK, d: shade(a, -.45) };
      const o = { mirror: !!F.m, big: boss === 2 ? 3 : boss ? 2 : 1 }; let c = make(F.r, pal, o);
      if (boss === 2) { const cr = make(CROWN, { f: '#ffd24a' }, { big: 2 }), t = canvas(c.width, c.height + 5), g = t.getContext('2d'), x = F.m ? (c.width - cr.width) / 2 : 6; g.drawImage(c, 0, 5); g.drawImage(cr, Math.round(x), 0); c = t; }
      return { img: sized(c, 1), hurt: sized(white(c), 1) };
    });
  }
  const PET = {
    kucing: '.....a..a. a....aaaa. a....akak. a....aaaaw aaaaaaaaa. .aaaaaaa.. .aaaaaaa.. .a.a.a.a..', katak: '....aa.aa. ....ak.ak. ..aaaaaaaa .aaaaaaaaa aaaaawwww. aaaaaaaa.. aa.aa.aa..',
    burung: '......aa.. aa...akaa. .aaaaaaawf ..aaaaaa.. ...aaaaa.. ....aaa... .....f....', kura: '..dddd.... .dddddd.a. ddwddwdaka dddddddaaa .aaaaaaaa. .aa...aa..',
    rubah: '......a..a aa....aaaa aaa...akak .aaa..aaaw .aaaaaaaa. ..aaaaaw.. ..aaaaaa.. ..a.a.a.a.', kunang: '.ww....... wwww.aa... .wwwaakaa. ...aaaaaa. .ffffaa... ffff...... .ff.......',
    serigala: '......a.a. .....aaaa. a....akaaa aa...aaaaw .aaaaaaaa. .aaaaaaa.. .aaaaaaa.. .aa.a.aa..', naga: '.dd....aa. dddd..akaa .dddd.aaaa ..aaaaaaf. aaaaaaa... a.aaaaa... ..aa.aa...',
  };
  const summon = id => memo('sum' + id, () => { const k = { golem: ['hero', 'summon'], rimba: ['foe', 'rimba'], nagaroh: ['foe', 'nagaroh'] }[id], own = toon('foe.' + id) || toon(id); if (own) return fit(own, 28); const a = cut(...k); return a ? sized(a, .5) : foe('golem', id === 'nagaroh' ? 5 : id === 'rimba' ? 1 : 0, 0).img; });
  // Panggilan di petak. Totem belum punya gambar sendiri, jadi digambar di sini.
  function ally(id) { return memo('ally' + id, () => { const c = id === 'totem' ? totem() : summon(id); const h = white(c); h.w = c.w; h.h = c.h; return { img: c, hurt: h }; }); }
  function totem() {
    const c = canvas(96, 150), g = c.getContext('2d'); g.lineWidth = 6; g.strokeStyle = INK; g.lineJoin = 'round'; const box = (x, y, w, h, f) => { g.beginPath(); g.roundRect(x, y, w, h, 9); g.fillStyle = f; g.fill(); g.stroke(); }, tri = (a, f) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[2], a[3]); g.lineTo(a[4], a[5]); g.closePath(); g.fillStyle = f; g.fill(); g.stroke(); };
    tri([22, 66, 4, 40, 34, 48], '#ffb648'); tri([74, 66, 92, 40, 62, 48], '#ffb648'); box(20, 100, 56, 44, '#8a4a2a'); box(16, 56, 64, 48, '#c2503a'); box(24, 22, 48, 38, '#e8803c'); tri([34, 24, 48, 3, 62, 24], '#ffe45e');
    g.fillStyle = '#fff6c8'; for (const [x, y] of [[32, 72], [54, 72], [33, 36], [53, 36]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 11, y + 4); g.lineTo(x + 9, y + 10); g.lineTo(x + 1, y + 8); g.fill(); } g.fillStyle = INK; g.fillRect(34, 90, 28, 6); g.fillRect(38, 51, 20, 4); g.fillStyle = '#ffb648'; g.fillRect(30, 116, 36, 6); g.fillRect(42, 126, 12, 10);
    c.w = 19; c.h = 30; return c;
  }
  const pet = id => memo('pet' + id, () => { const own = toon('foe.' + id); if (own) return fit(own, 17); const a = cut('foe', id); if (a) return sized(a, .36); const col = Data.PETS[id].col; return sized(make(PET[id], { a: col, w: '#fff', k: INK, f: '#ffb648', d: shade(col, -.35) }), 1); });
  // Gerobak lentera yang mengikuti tokoh utama.
  const cart = lv => memo('cart' + Math.min(3, Math.ceil(lv / 6)), () => { const own = toon('cart'); if (own) { const c = fit(own, 34); c.art = true; return c; } const a = cut('hero', 'cart'); if (a) { a.art = true; return sized(a, .5); } const t = Math.min(3, Math.ceil(lv / 6)); return make([
    '......aaaaaaa....', '....aaawwaaaaa...', '...aawwaaawwaaa..', '...aaaaaaaaaaaa..', t > 1 ? '..gggggggggggggg.' : '..bbbbbbbbbbbbbb.', '..bbbbbbbbbbbbbb.', t > 2 ? '..bggbbggbbggbbhh' : '..bdbbbdbbbdbbbhh', '..bbbbbbbbbbbbbb.', '..bbbbbbbbbbbbbb.'],
    { a: ['', '#c98f5a', '#5a8fc9', '#c23d5c'][t], w: '#ffe9c2', b: '#8a5a3a', d: '#6b4029', g: '#ffc85a', h: '#6b4029' }); });
  const wheel = () => memo('wheel', () => make('.aaaa. aa..aa a.ba.a a.ab.a aa..aa .aaaa.', { a: '#5a3a2a', b: '#c98f5a' }));

  // ---- Ikon 10x10
  const ICON = {
    gold: ['...aaaa... ..aaaaaa.. .aaawwaaa. .aawaaaaa. .aawaaaaa. .aawaaaaa. .aaawwaaa. ..aaaaaa.. ...aaaa...', '#ffc83d'], gem: ['..aaaaaa.. .awwaaaaa. awwaaaaaaa aaaaaaaaaa .aaaaaaaa. ..aaaaaa.. ...aaaa... ....aa....', '#5fd0ff'],
    ticket: ['.aaaaaaaa. .aaaaaaaaa ..bbbbbb.. ..bkkkkb.. ..bbbbbb.. ..bkkkbb.. ..bbbbbb.. .aaaaaaaa. .aaaaaaaaa', '#e58aa8', { b: '#fff0d6' }], wood: ['.......aa. .....aaaab ...aaaaabb .aaaaaabb. aaaaaabb.. bwbaabb... bbwbab.... .bbbb.....', '#a8693f', { b: '#e8b67a' }],
    stone: ['...aaaa... ..aaaaaa.. .aawaaaaa. aawaaaaaaa aaaaaaaaaa aaaaaaaaaa .aaaaaaaa.', '#a9b0c4'], ore: ['....b..... ...bbb..a. .a.bbb.aaa aaabbbaaaa aaaabaabba abbaaaabba abbaaaaaaa .aaaaaaaa.', '#7a7f99', { b: '#ff9d5c' }],
    ess: ['....a..... ....aa.... ...aaa..a. .a.aaaa.aa aaaaaaaaaa aaaawwaaa. .aawwwwaa. .aawwwwaa. ..aaaaaa..', '#9f7bff'], egg: ['...aaaa... ..aaaaaa.. ..abaaaa.. .aaaaabaa. .aabaaaaa. .aaaaabba. .aabaabba. ..aaaaaa.. ...aaaa...', '#fff0d6', { b: '#7ee0b5' }],
    exp: ['....aa.... ...aaaa... ..aaaaaa.. .aaaaaaaa. ...aaaa... ...aaaa... ...aaaa... ...bbbb... ...bbbb...', '#7ee0b5', { b: '#4aa884' }], gear: ['..aa..aa.. .aaaaaaaa. aaaaaaaaaa aa.aaaa.aa ...abba... ...abba... ...aaaa... ...aaaa...', '#8fa2c7', { b: '#ffc83d' }],
    sword: ['.......aaa ......aaaa .....aaaa. ....aaaa.. b..aaaa... bbaaaa.... .bbaa..... .bbbb..... hh..bb.... hh........', 0], swirl: ['...aaaa... .aaaaaaaa. aaa....aa. aa..aa..aa aa.aaaa.aa aa.a.aa.aa aa....aaa. .aaaaaaa.. ..aaaa....', 0], heart: ['.aaa..aaa. aawaaaaaaa awwaaaaaaa aaaaaaaaaa .aaaaaaaa. ..aaaaaa.. ...aaaa... ....aa....', 0],
    shield: ['aaaaaaaaaa aawwaaaaaa aawwaaaaaa aawwaaaaaa aaaaaaaaaa .aaaaaaaa. .aaaaaaaa. ..aaaaaa.. ...aaaa...', 0], wind: ['....aaaa.. .......aa. aaaaaaaaa. .......... aaaaaaaaaa .........a .aaaaa..aa .....aa... ....aa....', 0], moon: ['...aaaa... .aaaa..... .aaa...... aaa....... aaa....... aaaa....a. .aaaaaaaa. .aaaaaaa.. ...aaaa...', 0],
    axe: ['.aaa..hh.. aaaaahh... aaaaahaa.. aaaahhaaa. .aahhaaaa. ..hh..aa.. .hh....... hh........ h.........', 0], flame: ['.....a.... ....aa.... ...aaa..a. .a.aaaa.aa aaaaaaaaaa aaaawwaaaa aaawwwwaaa .aawwwwaa. ..aaaaaa..', 0], ice: ['....aa.... a...aa...a .aa.aa.aa. ..aaaaaa.. aaaawwaaaa aaaawwaaaa ..aaaaaa.. .aa.aa.aa. a...aa...a ....aa....', 0],
    bolt: ['....aaaa.. ...aaaa... ..aaaa.... .aaaaaaa.. ....aaa... ...aaa.... ..aaa..... ..aa...... .a........', 0], drop: ['....aa.... ....aa.... ...aaaa... ..aaaaaa.. .aawaaaaa. .awwaaaaa. .awwaaaaa. .aawwaaaa. ..aaaaaa..', 0], star: ['....aa.... ....aa.... ...aaaa... aaaaaaaaaa .aaawwaaa. ..aaaaaa.. ..aaaaaa.. .aaa..aaa. .a......a.', 0],
    leaf: ['......aaaa ...aaaaaaa ..aaaaaaba .aaaaaabaa .aaaaabaa. .aaaabaaa. .aaabaaa.. ..abaaa... .b........ b.........', 0], skull: ['..aaaaaa.. .aaaaaaaa. .akkaakka. .akkaakka. .aaaaaaaa. ..aakkaa.. ..aaaaaa.. ..a.aa.a..', 0], golem: ['..aaaaaa.. ..akaaka.. ..aaaaaa.. aaaaaaaaaa aaaaaaaaaa aa.aaaa.aa aa.aaaa.aa ..aaaaaa.. ..aa..aa..', 0],
    hammer: ['..aaaaaaa. ..aaaaaaaa ..aaaaaaaa ..aaaaaaa. .....hh... ....hh.... ...hh..... ..hh...... .hh.......', 0], sun: ['....aa.... .a......a. ...aaaa... ..aawwaa.. a.awwwwa.a a.awwwwa.a ..aawwaa.. ...aaaa... .a......a. ....aa....', 0],
    kiri: ['aaaaaaaa.. aabbbbaa.. aabaabaa.. aabaabaa.. aabbbbaa.. .aaaaaa... ..aaaa.... ...aa.....', '#4f7fd1', { b: '#ffd98a' }], helm: ['...aaaa... ..aaaaaa.. .aaaaaaaa. .aaaaaaaa. .aabbbbaa. .aab..baa. .aa....aa. .aa....aa.', '#a9b9d9', { b: '#5a6b94' }], zirah: ['aaa....aaa aaaa..aaaa aaaaaaaaaa .aaabbaaa. ..aabbaa.. ..aabbaa.. ..aaaaaa.. ..aaaaaa..', '#8fa2c7', { b: '#ffc83d' }],
    sepatu: ['..aaa..... ..aaa..... ..aaa..... ..aaa..... ..aaaa.... ..aaaaaaa. ..aaaaaaaa ..bbbbbbbb', '#a8693f', { b: '#5a3a2a' }], cincin: ['....bb.... ...bbbb... ....bb.... ...aaaa... ..aa..aa.. ..a....a.. ..a....a.. ..aa..aa.. ...aaaa...', '#ffc83d', { b: '#5fd0ff' }],
    tent: ['....aa.... ....aa.... ...aaaa... ...aaaa... ..aaabaa.. ..aabbaa.. .aabbbbaa. .aabbbbaa. aaabbbbaaa', '#f2647c', { b: '#5b2747' }], cart: ['..aaaaaa.. .aaaaaaaa. .bbbbbbbb. .bbbbbbbbb .bbbbbbbb. .bbbbbbbb. ..kk..kk.. ..kk..kk..', '#ffb648', { b: '#a8693f' }], map: ['aaa.bbbaaa aaaabbbaaa araabbbaaa aarabbraaa aaarbrbaaa aaaarbbaaa aaaabbbaaa aaa.bbbaaa', '#ffe9c2', { b: '#e0bf8a', r: '#e2596b' }],
    paw: ['..aa..aa.. ..aa..aa.. aa.a..a.aa aa......aa ...aaaa... ..aaaaaa.. .aaaaaaaa. .aaa..aaa. ..a....a..', '#ffb08a'], book: ['.aaaaaaaa. aaaaaaaaaa aabbbbbbba aabkkkkbba aabbbbbbba aabkkkbbba aabbbbbbba aaaaaaaaaa .aaaaaaaa.', '#9f7bff', { b: '#fff0d6' }], tower: ['.a.aa.aa.a .aaaaaaaa. ..aaaaaa.. ..aabbaa.. ..aaaaaa.. ..aaaaaa.. ..aabbaa.. ..aabbaa.. .aaaaaaaa.', '#a9a2c8', { b: '#ffc83d' }],
    cog: ['....aa.... .a.aaaa.a. ..aaaaaa.. .aaa..aaa. aaa....aaa aaa....aaa .aaa..aaa. ..aaaaaa.. .a.aaaa.a. ....aa....', '#cfc8e6'], check: ['.........a ........aa .......aa. a.....aa.. aa...aa... .aa.aa.... ..aaa..... ...a......', '#7ee0b5'], lock: ['...aaaa... ..a....a.. ..a....a.. .bbbbbbbb. .bbbkkbbb. .bbbkkbbb. .bbbbbbbb. .bbbbbbbb.', '#cfc8e6', { b: '#8a80b0' }],
    list: ['.aaaaaaaa. aabbbbbbaa abkbkkkkba abbbbbbbba abkbkkkkba abbbbbbbba abkbkkkkba aabbbbbbaa .aaaaaaaa.', '#ffb648', { b: '#fff0d6' }],
  };
  const DIM = '#6b5fa0'; // ikon untuk slot kosong
  // Lembar 8 dan 9: dua gambar tiap skill, awal lalu benturan. Lembar 5: ikon elemen, status, dan skill pasif.
  const vfx = id => memo('vfx' + id, () => { const f = [1, 2].map(i => cut('vfx1', id + i) || cut('vfx2', id + i)); return f[0] && f[1] ? f.map(c => sized(c, .62)) : null; });
  const square = a => { const n = Math.max(a.width, a.height), c = canvas(n, n); c.getContext('2d').drawImage(a, (n - a.width) >> 1, (n - a.height) >> 1); return c; };
  const pip = k => memo('pip' + k, () => toon('st_' + k) ? square(toon('st_' + k)) : cut('extra', 'st_' + k) || (() => { const c = canvas(13, 13), g = c.getContext('2d'), st = Data.STATUS[k]; g.fillStyle = INK; g.fillRect(1, 0, 11, 13); g.fillRect(0, 1, 13, 11); g.fillStyle = st.col; g.fillRect(1, 1, 11, 11); const a = cut('icon', st.icon); g.fillStyle = INK; if (a) { g.imageSmoothingEnabled = true; g.drawImage(a, 1, 1, 11, 11); } else g.fillRect(4, 4, 5, 5); return c; })());
  const has = name => !!(toon(name) || cut('extra', name) || cut('vfx1', name) || cut('vfx2', name));
  // Ikon skill yang efeknya dibuat dari kode: satu bingkai efeknya, tepat setelah pukulan.
  const SHOT = { pusaran: .46, napas: .4, embun: .38, angin: .5, bara: .84, fokus: .5, amuk: .5, rantai: .4, gempa: .5, titah: .62, cahaya: .62, seribu: .6, surya: .6, tikam: .6 }; // saat terbaiknya, bila bukan .42
  const shot = (name, pal) => {
    if (!toon('pria.head') || typeof VFX === 'undefined' || !VFX.FX[name]) return null; if (VFX.benda[name]) return square(sized(VFX.benda[name].a, 1)); const N = 400, c = canvas(N, N), g = c.getContext('2d'), side = ['ledak', 'percik', 'gelap', 'angka', 'kena', 'asap'], aim = VFX.FX[name].L.some(l => l[3].at === 'sasaran' && !side.includes(l[2]));
    g.translate(N / 2, N / 2); g.scale(.25, .25); for (const z of [-1, 1]) VFX.draw(g, name, SHOT[name] || .42, { x: aim ? -330 : 0, y: aim ? 250 : 0, tx: 0, ty: 0 }, z, { pal, skip: (k, o) => k === 'angka' || k === 'gelap' || k === 'kena' || ((o.at || 'diri') === 'sasaran') !== aim });
    const d = g.getImageData(0, 0, N, N).data; let l = N, r = 0, t = N, b = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 110) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    const n = Math.max(r - l, b - t, 40) * 1.06, o = canvas(96, 96), q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, (l + r - n) / 2, (t + b - n) / 2, n, n, 0, 0, 96, 96); return o; };
  const icon = (name, col) => memo('i' + name + (col || ''), () => {
    const a = toon('ic.' + name) || toon(name) || shot(name.replace(/2$/, '')) || cut('extra', name) || cut('icon', name) || cut('vfx1', name) || cut('vfx2', name); if (a) { const n = Math.max(a.width, a.height), c = canvas(n, n), g = c.getContext('2d'); if (col === DIM) g.globalAlpha = .3; g.drawImage(a, (n - a.width) >> 1, (n - a.height) >> 1); return c.toDataURL(); }
    if (name === 'staff') return make(WEAPONS.staff.replace(/^/, '...').replace(/ /g, '... ...') + '...', { a: '#b98cff', h: '#a8693f' }).toDataURL();
    name = { cross: 'sword', quake: 'axe', spirit: 'leaf', flask: 'skull', meteor: 'star', dragon: 'golem' }[name] || name; const [r, c, p] = ICON[name], base = col || c || '#cfc8e6'; return make(r, { a: base, b: shade(base, -.4), h: '#a8693f', w: '#ffffff', k: INK, ...p }).toDataURL(); });
  // Ikon Technique: efeknya sendiri dalam warna elemen skill itu.
  const skill = k => memo('sk' + k.look + k.el, () => { const c = shot(k.look, k.el); return c ? c.toDataURL() : icon(has(k.look + 2) ? k.look + 2 : k.icon, Data.ELEM[k.el].col); });
  const url = c => c.url || (c.url = c.toDataURL());
  const portrait = o => memo('p' + lookKey(o), () => { const h = hero(o); if (h.rig && h.rig.grip) { const c = canvas(180, 180), g = c.getContext('2d'); g.translate(84, 177); g.scale(6.4, 6.4); Rig.draw(g, h.rig, Rig.zero()); return c.toDataURL(); } if (h.rig) { const c = canvas(58, 58), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.translate(26, 57); g.scale(2, 2); Rig.draw(g, h.rig, Rig.zero()); return c.toDataURL(); } if (h.art) { const n = Math.max(h.art.width, h.art.height), c = canvas(n, n); c.getContext('2d').drawImage(h.art, (n - h.art.width) >> 1, n - h.art.height); return c.toDataURL(); } const c = canvas(26, 26), g = c.getContext('2d'); if (h.cape) g.drawImage(h.cape, 3, 15); g.drawImage(h.weapon, 26 - h.weapon.width, 24 - h.weapon.height); g.drawImage(h.foot, 7, 23); g.drawImage(h.foot, 12, 23); g.drawImage(h.body, 4, 24 - h.body.height); if (h.shield) g.drawImage(h.shield, 1, 15); return c.toDataURL(); });
  return { ready, toon, get smooth() { return !!toon('pria.head'); }, cut, white, vfx, pip, has, summon, ally, skill, sheets, make, shade, canvas, hero, foe, pet, cart, wheel, icon, url, portrait, INK, LOOK };
})();
