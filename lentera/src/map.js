// Peta adventure yang disusun oleh game. Nomor tahap adalah benihnya, jadi satu tahap selalu punya peta yang sama dan simpanan tidak perlu menyimpannya.
// Petak: 0 di luar ruangan, 1 lantai, 2 rintangan, 3 benda (peti, kuil, gerbang). Tidak menyentuh layar, jadi bisa diuji dengan Node.
const Peta = (() => {
  const IW = 12, IH = 14, RW = IW + 2, RH = IH + 2, GAP = 2, COLS = 3, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // ruangan 12 x 14 petak di dalam blok 14 x 16; GAP 2 = satu petak kosong di antara penjaga
  const rand = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tools = seed => { const R = rand(seed), int = n => Math.floor(R() * n); return { R, int, pick: a => a[int(a.length)] }; };
  const blank = rooms => {
    const x0 = Math.min(...rooms.map(r => r.x)), y0 = Math.min(...rooms.map(r => r.y)); for (const r of rooms) { r.x -= x0; r.y -= y0; }
    const BW = Math.max(...rooms.map(r => r.x)) + 1, BH = Math.max(...rooms.map(r => r.y)) + 1, W = BW * RW, H = BH * RH, g = Array.from({ length: H }, () => Array(W).fill(0));
    rooms.forEach((r, i) => { r.id = i; r.ox = r.x * RW + 1; r.oy = r.y * RH + 1; r.doors = []; for (let j = 0; j < IH; j++) for (let k = 0; k < IW; k++) g[r.oy + j][r.ox + k] = 1; }); return { BW, BH, W, H, g, rooms, objs: [], foes: [], RW, RH };
  };
  const far = (r, c, l) => Math.min(99, ...r.doors.map(([a, b]) => Math.abs(a - c) + Math.abs(b - l)));
  const cellsOf = r => { const o = []; for (let j = 0; j < IH; j++) for (let i = 0; i < IW; i++) o.push([r.ox + i, r.oy + j]); return o; };
  const near = (f, p) => Math.max(f.c - p[0], p[0] - f.c - f.s + 1, f.r - p[1], p[1] - f.r - f.s + 1);
  // Penjaga berdiri mengelilingi titik tengahnya, minimal tiga langkah dari setiap bukaan. big: yang pertama bos 3x3 di titik itu.
  function guards(m, r, group, n, centre, big, R) {
    const used = r.keep; if (big) { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) used.push([centre[0] - 1 + i, centre[1] - 1 + j]); m.foes.push({ c: centre[0] - 1, r: centre[1] - 1, s: 3, room: r, group }); n--; }
    const ring = cellsOf(r).filter(([c, l]) => far(r, c, l) >= 3).map(p => ({ p, d: Math.hypot(p[0] - centre[0], p[1] - centre[1]) + R() * .9 })).sort((a, b) => a.d - b.d);
    for (let gap = GAP; gap > 0 && n; gap--) for (const { p } of ring) { if (!n) break; if (used.some(u => u[0] === p[0] && u[1] === p[1]) || m.foes.some(f => f.room === r && near(f, p) < gap)) continue; m.foes.push({ c: p[0], r: p[1], s: 1, room: r, group }); used.push(p); n--; }
  }
  // Rintangan ditambah satu per satu, dan hanya dipertahankan kalau semua petak kosong di ruangan itu tetap tersambung.
  function clutter(m, r, n, room, T) {
    for (let t = 0; n && t < 80; t++) { const c = r.ox + T.int(IW), l = r.oy + T.int(IH); if (m.g[l][c] !== 1 || far(r, c, l) < 2 || r.keep.some(k => Math.abs(k[0] - c) + Math.abs(k[1] - l) < room) || Math.abs(c - m.start[0]) < 2 && l >= m.start[1] - 1 && r === m.rooms[0]) continue; m.g[l][c] = 2; if (whole(m.g, r)) n--; else m.g[l][c] = 1; }
  }
  function whole(g, r) { let n = 0, q = null; const seen = new Set(); for (const [c, l] of cellsOf(r)) if (g[l][c] === 1) { n++; q = q || [[c, l]]; } seen.add(q[0] + ''); for (const [c, l] of q) for (const [a, b] of DIRS) { const x = c + a, y = l + b, k = x + ',' + y; if (x < r.ox || y < r.oy || x >= r.ox + IW || y >= r.oy + IH || g[y][x] !== 1 || seen.has(k)) continue; seen.add(k); q.push([x, y]); } return q.length === n; }
  const thing = (m, k, c, r, room, group, w = 1) => { m.objs.push({ id: m.objs.length, k, c, r, w, room, group }); for (let i = 0; i < w; i++) m.g[r][c + i] = 3; };

  // counts: jumlah musuh tiap kelompok [penjaga jalan, ruang harta, gerbang]; big: bos 3x3 di gerbang
  function make(stage, counts, big, salt = 0) {
    const T = tools(stage * 7919 + salt * 104729), { R, int, pick } = T;
    // 1. Jalan utama naik dari bawah, kadang berbelok
    const main = stage < 4 ? 3 : 4 + (stage % 5 === 0 ? 1 : 0), rooms = [{ x: 1, y: 0, kind: 'start', links: [] }], at = (x, y) => rooms.find(r => r.x === x && r.y === y);
    while (rooms.length < main) {
      const p = rooms[rooms.length - 1], last = rooms.length === main - 1, side = [-1, 1].map(a => p.x + a).filter(v => v >= 0 && v < COLS && !at(v, p.y)), up = last || !side.length || R() < .6, q = up ? { x: p.x, y: p.y - 1 } : { x: pick(side), y: p.y };
      Object.assign(q, { links: [p], kind: 'road' }); rooms.push(q); p.links.push(q);
    }
    const gate = rooms[main - 1]; gate.kind = 'gate'; rooms[main - 2].kind = 'guard';
    // 2. Ruang samping: satu berisi peti emas yang dijaga, mulai tahap 4 satu lagi berisi temuan gratis
    for (let i = 0; i < (stage < 4 ? 1 : 2); i++) {
      const spots = rooms.slice(0, main - 1).flatMap(p => DIRS.map(([a, b]) => ({ p, x: p.x + a, y: p.y + b }))).filter(s => s.x >= 0 && s.x < COLS && s.y <= 1 && !at(s.x, s.y) && !(s.x === gate.x && s.y === gate.y - 1));
      const s = pick(spots), q = { x: s.x, y: s.y, kind: i ? 'find' : 'treasure', links: [s.p] }; s.p.links.push(q); rooms.push(q);
    }
    const m = blank(rooms), { g } = m;
    // 3. Bukaan selebar dua petak
    for (const r of rooms) for (const q of r.links) if (q.x > r.x || q.y > r.y) { const h = q.x > r.x, k = 2 + int(h ? IH - 5 : IW - 5); for (let w = 0; w < 2; w++) { for (let d = 0; d < 2; d++) g[h ? r.oy + k + w : r.oy + IH + d][h ? r.ox + IW + d : r.ox + k + w] = 1; r.doors.push(h ? [r.ox + IW - 1, r.oy + k + w] : [r.ox + k + w, r.oy + IH - 1]); q.doors.push(h ? [q.ox, r.oy + k + w] : [r.ox + k + w, q.oy]); } }
    const s0 = rooms[0]; m.start = [s0.ox + (IW >> 1) - 1, s0.oy + IH - 3];
    // 4. Harta di tengah ruangan, penjaga di sekelilingnya
    for (const r of rooms) {
      r.keep = []; if (r.kind === 'gate') { const c = r.ox + (IW >> 1) - 1; thing(m, 'gerbang', c, r.oy - 1, r, 2, 2); r.keep.push([c, r.oy], [c + 1, r.oy], [c, r.oy + 1], [c + 1, r.oy + 1]); }
      if (r.kind === 'start' || r.kind === 'road') continue; const boss = big && r.kind === 'gate', mid = cellsOf(r).filter(([c, l]) => far(r, c, l) >= 5 && c > r.ox + 2 && c < r.ox + IW - 3 && l > r.oy + 3 && l < r.oy + IH - 4);
      const spot = boss ? [r.ox + (IW >> 1) - 1, r.oy + 4] : mid.length ? pick(mid) : [r.ox + (IW >> 1) - 1, r.oy + (IH >> 1) - 1], group = { guard: 0, treasure: 1, gate: 2 }[r.kind];
      if (r.kind !== 'gate') { r.keep.push(spot); thing(m, { guard: 'kayu', treasure: 'emas' }[r.kind] || pick(['kuil', 'bijih', 'kayubakar', 'esensi']), spot[0], spot[1], r, group); }
      if (group !== undefined) guards(m, r, group, counts[group], spot, boss, R);
    }
    // 5. Rintangan
    for (const r of rooms) clutter(m, r, big && r === gate ? 2 : Math.round(IW * IH / 20) + int(4), big && r === gate ? 2 : 1, T);
    return m;
  }
  // Ujian dan menara: satu ruangan, kelompok pertama di tengah dan yang terkuat di ujung atas.
  function single(seed, counts, big) {
    const T = tools(seed * 6271 + 17), r = { x: 0, y: 0, kind: 'gate', links: [] }, m = blank([r]), c = r.ox + (IW >> 1) - 1; m.start = [c, r.oy + IH - 3]; r.keep = [];
    guards(m, r, 1, counts[1], [c, r.oy + 2], big, T.R); guards(m, r, 0, counts[0], [c, r.oy + 6], false, T.R); clutter(m, r, 5, 1, T); return m;
  }
  // Jalan terpendek. block(c, r) = petak lain yang tertutup. Petak tujuan boleh tertutup, supaya bisa berjalan ke monster atau peti.
  function path(m, a, b, block) {
    const W = m.W, from = new Map([[a[1] * W + a[0], null]]), q = [a], end = b[1] * W + b[0];
    for (const p of q) { const k = p[1] * W + p[0]; if (k === end) { const o = []; for (let x = p; x; x = from.get(x[1] * W + x[0])) o.unshift(x); return o; }
      if (p !== a && k !== end && m.g[p[1]][p[0]] !== 1) continue;
      for (const [x, y] of DIRS) { const c = p[0] + x, r = p[1] + y, n = r * W + c; if (c < 0 || r < 0 || c >= W || r >= m.H || from.has(n) || n !== end && (m.g[r][c] !== 1 || block && block(c, r))) continue; from.set(n, p); q.push([c, r]); } }
    return null;
  }
  const roomAt = (m, c, r) => m.rooms.find(q => c >= q.ox - 1 && c < q.ox + IW + 1 && r >= q.oy - 1 && r < q.oy + IH + 1);
  return { make, single, path, roomAt, IW, IH, RW, RH };
})();
if (typeof module !== 'undefined') module.exports = Peta;
