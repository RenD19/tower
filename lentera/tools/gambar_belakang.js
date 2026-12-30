// Menggambar lembar tampak belakang (art/kartun 1e) di atas lembar manekin 1d: kotak dan urutannya sama, 5 kolom x 3 baris.
//   node tools/gambar_belakang.js <1d-manekin-pose.png> <keluaran 1e-manekin-belakang.png>
// Lembar buatan ChatGPT dengan kotak yang sama boleh menggantikan keluarannya; tools/slice_kartun.py tidak perlu diubah.
const fs = require('fs'), { chromium } = require('playwright');
const [src, out] = process.argv.slice(2), INK = '#130c3c', BG = '#ff00ff';

// Titik nol tiap rambut = pusat kepala polos (jari-jari 88). Rambut depan dicerminkan: tokoh berputar 180 derajat.
const shape = (d, fill, w = 8) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
// Helai: sabit tipis yang meruncing di kedua ujung, dari (x0, y0) lewat (cx, cy) ke (x1, y1).
const lock = (col, w, ...L) => L.map(([x0, y0, cx, cy, x1, y1, k = 1]) => `<path d="M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}Q${cx + w * k} ${cy + w * .4} ${x0} ${y0}Z" fill="${col}" stroke="${col}" stroke-width="1.6" stroke-linejoin="round"/>`).join('');
let id = 0; const clip = (d, inner) => { const n = 'c' + id++; return `<clipPath id="${n}"><path d="${d}"/></clipPath><g clip-path="url(#${n})">${inner}</g>`; };
const wig = (d, fill, inner, w = 8) => shape(d, fill, w) + clip(d, inner) + shape(d, 'none', w);

const HAIR = [
  () => { // pendek
    const d = 'M-6-92C-14-102-20-112-20-126C-4-118 14-108 20-93C44-92 62-84 76-70C90-68 104-72 118-82C118-62 112-50 104-42C112-32 124-28 136-28C132-10 122 2 108 6C112 18 122 26 134 30C120 44 106 46 96 42C94 56 98 66 106 76C90 76 78 72 70 64C66 78 58 90 46 98C42 88 38 82 34 76C28 90 16 102 2 108C0 96-4 88-8 80C-18 92-30 98-42 100C-42 88-44 80-48 72C-60 80-76 82-92 78C-84 66-82 56-84 46C-96 50-110 46-122 36C-110 30-102 20-100 8C-112 6-124-4-130-20C-118-20-106-26-100-36C-108-46-114-60-112-78C-100-70-88-68-76-70C-58-84-36-92-6-92Z';
    return wig(d, '#a46c58', lock('#7b4a40', 13, [-84, 46, -50, 40, -40, -2], [-48, 72, -20, 52, -18, 8], [-8, 80, 10, 54, 6, 10], [34, 76, 40, 48, 28, 6, -1], [70, 64, 66, 36, 48, 0, -1], [96, 42, 88, 14, 66, -14, -1], [-100, 8, -76, 0, -60, -26], [104, -42, 86, -46, 64, -54, -1], [-100, -36, -80, -40, -62, -54]) + lock('#5d3336', 5, [4, -70, -24, -62, -38, -36], [4, -70, 30, -64, 44, -40, -1]));
  },
  () => { // panjang, sebagian diikat ke belakang
    const d = 'M0-104C58-104 100-66 101-8C102 36 110 66 122 100C130 124 134 140 126 166C118 160 112 152 108 144C106 160 96 174 80 182C78 170 74 162 70 154C62 172 46 184 28 190C28 176 26 168 22 160C12 176-4 186-22 188C-20 174-22 166-26 158C-38 172-54 180-72 180C-66 168-66 160-68 150C-82 160-98 162-114 156C-104 146-102 138-102 130C-112 132-122 128-130 120C-114 96-104 40-101-8C-100-66-58-104 0-104Z';
    return wig(d, '#ced6e6', `<path d="M-104-24C-70 10-34 26 2 26C40 26 74 10 106-24L104 0C72 34 44 52 22 62L4 92L-18 62C-44 52-74 34-102 0Z" fill="#a9b6d4"/>` + lock('#7f90ba', 15, [-26, 158, -6, 110, -8, 52], [-68, 150, -50, 110, -46, 54], [-102, 130, -78, 100, -78, 50], [22, 160, 38, 110, 30, 52, -1], [70, 154, 78, 110, 64, 52, -1], [108, 144, 104, 96, 88, 46, -1])
      + `<path d="M-106-46C-72-8-36 14 2 18C40 14 76-8 108-46L108-20C76 16 40 36 2 38C-36 36-74 16-106-20Z" fill="#dbe2ef" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` + lock('#7f90ba', 5, [-100, -28, -54, 14, -8, 27], [104, -28, 58, 14, 12, 27, -1])
      + lock('#7f90ba', 7, [4, -92, -40, -70, -54, -24], [4, -92, -12, -50, -14, 6], [4, -92, 34, -60, 34, 0, -1], [4, -92, 66, -74, 74, -34, -1])) + `<path d="M-10 15Q2 11 14 15L11 42Q2 46-7 42Z" fill="#7f90ba" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
  },
  () => { // kuncir kuda
    const cap = 'M0-102C60-102 98-60 98-4C98 40 102 70 94 102C80 98 70 90 62 78C48 90 30 95 8 95C-14 95-42 92-60 78C-68 90-80 98-94 102C-102 70-98 40-98-4C-98-60-60-102 0-102Z', tail = 'M22-80C20-116 54-142 94-134C88-130 84-126 82-121C114-116 142-88 140-48C134-55 129-57 123-57C138-22 138 22 122 58C120 48 116 41 110 37C108 76 88 106 56 124C61 105 58 90 48 77C43 86 36 92 27 96C38 44 52 4 45-38C43-52 40-60 36-66Z';
    return wig(cap, '#5b5a6b', lock('#393548', 9, [20, -66, -60, -56, -92, 0], [18, -62, -44, -24, -84, 64], [20, -58, -16, 4, -46, 86], [24, -56, 8, 10, -6, 94], [30, -56, 78, -30, 90, 40, -1]) + `<path d="M22-60C44 0 34 60 14 100L70 100L70-60Z" fill="#454153"/>`) + wig(tail, '#53515f', `<path d="M36-66C56 0 40 60 20 100L58 128C70 80 78 0 54-70Z" fill="#393548"/>` + lock('#393548', 11, [82, -121, 58, -112, 40, -84], [123, -57, 104, -90, 62, -92, -1], [110, 37, 112, -20, 72, -72, -1])) + `<path d="M10-84Q24-98 46-88Q54-76 48-62Q30-68 14-60Q6-72 10-84Z" fill="#e4413f" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`;
  },
  () => { // dua kepang, belahan di tengah
    const cap = 'M0-103C60-103 102-64 104-4C105 26 102 48 94 64C82 74 66 74 54 66C40 80 20 88 0 88C-20 88-40 80-54 66C-66 74-82 74-94 64C-102 48-105 26-104-4C-102-64-60-103 0-103Z', C = '#e56a52', S = '#ad3f3c';
    const seg = (x, y, w, h) => { const d = `M${x} ${y + 6}C${x - w * .5} ${y - 8} ${x - w * 1.2} ${y + 2} ${x - w} ${y + h * .5}C${x - w * .8} ${y + h * .9} ${x - w * .3} ${y + h} ${x} ${y + h + 6}C${x + w * .3} ${y + h} ${x + w * .8} ${y + h * .9} ${x + w} ${y + h * .5}C${x + w * 1.2} ${y + 2} ${x + w * .5} ${y - 8} ${x} ${y + 6}Z`; return wig(d, C, lock(S, 5, [x - w * .8, y + h * .7, x - 4, y + h * .7, x, y + 8], [x + w * .8, y + h * .7, x + 4, y + h * .7, x, y + 8, -1]), 7); };
    const braid = x => { const t = `M${x - 11} 140C${x - 24} 152 ${x - 24} 166 ${x - 14} 180C${x - 10} 178 ${x - 8} 176 ${x - 6} 173C${x - 3} 179 ${x + 1} 183 ${x + 6} 185C${x + 8} 181 ${x + 9} 178 ${x + 10} 174C${x + 24} 164 ${x + 22} 152 ${x + 11} 140Z`; return wig(t, C, lock(S, 5, [x - 6, 173, x - 6, 158, x - 2, 146], [x + 10, 174, x + 8, 158, x + 5, 146, -1]), 8) + seg(x, 104, 21, 24) + seg(x, 79, 25, 28) + seg(x, 52, 29, 30) + `<rect x="${x - 15}" y="129" width="30" height="13" rx="3" fill="#ffd93b" stroke="${INK}" stroke-width="6"/>`; };
    return braid(-84) + braid(84) + wig(cap, C, lock(S, 10, [2, -80, -66, -60, -84, 60], [0, -40, -40, -10, -70, 68], [0, 10, -18, 40, -50, 68], [2, -80, 70, -60, 86, 60, -1], [4, -40, 44, -10, 72, 68, -1], [4, 10, 22, 40, 52, 68, -1])) + `<path d="M0-99Q7-10 1 84" fill="none" stroke="#7a2430" stroke-width="4" stroke-linecap="round"/>`;
  },
  () => { // bob
    const d = 'M0-100C62-100 100-62 106-6C112 26 124 44 128 62C122 74 110 84 96 88C94 82 92 78 90 74C84 90 66 98 46 100C46 94 44 88 42 84C30 98 4 104-20 100C-18 94-18 90-20 84C-34 96-56 98-74 92C-72 86-72 82-74 76C-88 84-106 82-122 68C-116 50-108 26-105-6C-100-62-62-100 0-100Z', a = 'M-4-94C-22-112-18-140 14-143C32-144 46-138 54-128C38-132 20-130 14-122C8-114 10-104 14-96Z';
    return shape(a, '#fcdc80', 8) + wig(d, '#fcdc80', lock('#d9a05c', 14, [-74, 76, -70, 20, -34, -50], [-20, 84, -30, 20, -10, -50], [42, 84, 46, 20, 18, -50, -1], [90, 74, 88, 10, 44, -54, -1]) + lock('#d9a05c', 6, [-98, 40, -88, -20, -40, -66], [106, 36, 98, -24, 48, -66, -1])) + `<path d="M-2-98L12-98L9-90L1-90Z" fill="#fcdc80"/>`;
  },
];
const head = (x, y, r, w) => `<rect x="${x - r - 14}" y="${y - r - 14}" width="${r * 2 + 28}" height="${r + 14}" fill="${BG}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.01}" fill="#fce3d3" stroke="${INK}" stroke-width="${w}"/><path d="M${x - r * .72} ${y + r * .66}Q${x} ${y + r * 1.16} ${x + r * .72} ${y + r * .66}Q${x + r * .4} ${y + r} ${x} ${y + r}Q${x - r * .4} ${y + r} ${x - r * .72} ${y + r * .66}Z" fill="#f0c4b4"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.01}" fill="none" stroke="${INK}" stroke-width="${w}"/>`;
// Badan dari belakang: kerah depan dihapus, lalu tengkuk, tulang belikat, dan garis punggung yang samar.
const back = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="#9aa1b1" stroke-width="3" stroke-linecap="round"><path d="M-14 12H14V27L21 34V39H-21V34L-14 27Z" fill="#c9ccd5" stroke="none"/><path d="M-13 30Q0 24 13 30"/><path d="M-27 52Q-24 70-12 76M27 52Q24 70 12 76"/><path d="M0 84Q-1 110 0 140"/></g>`;
// Sisa pipi dari kepala depan di luar lingkaran.
const cheek = y => `<path d="M190 ${100 + y}H229V${142 + y}L215 ${157 + y}L207 ${168 + y}L193 ${164 + y}Z" fill="${BG}"/><rect x="370" y="${80 + y}" width="200" height="196" fill="${BG}"/>`;
let s = `<rect y="684" width="1536" height="340" fill="${BG}"/>`;
for (const y of [0, 341]) {
  s += cheek(y) + head(166, 99 + y, 63.5, 7) + head(470, 177 + y, 84.5, 8.5) + back(781.5, 104 + y);
  s += `<circle cx="234" cy="${190.5 + y}" r="13" fill="#fce3d3"/><path d="M238 ${182 + y}q5 3 5 8M231 ${181 + y}q4 1 6 4" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>` + `<g fill="none" stroke="#9aa1b1" stroke-width="2" stroke-linecap="round"><path d="M157 ${196 + y}q2 11 8 14M191 ${196 + y}q-2 11-8 14M174 ${216 + y}v26"/></g><path d="M158 ${171 + y}h19v8h-19z" fill="#c9ccd5"/><path d="M160 ${177 + y}q9-4 17 0" fill="none" stroke="#9aa1b1" stroke-width="2"/>`;
}
HAIR.forEach((f, i) => { s += `<g transform="translate(${154 + 307 * i - [3, 2, 20, 0, 4][i]} ${[846, 824, 852, 822, 862][i]})">${f()}</g>`; });
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1536, height: 1024 } });
  await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024" style="display:block"><image href="data:image/png;base64,${fs.readFileSync(src).toString('base64')}" width="1536" height="1024"/>${s}</svg>`);
  await p.waitForTimeout(300); await p.screenshot({ path: out }); await b.close();
})();
