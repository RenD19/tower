// Memainkan satu permainan penuh dengan urutan belanja tetap. Dipakai untuk mengecek keseimbangan.
const Sim = require('../src/sim.js');
const SPOTS = {
  ksatria: [[128, 362], [382, 362], [255, 435], [128, 478], [382, 478], [255, 246], [57, 420], [453, 420]],
  pemburu: [[184, 290], [326, 290], [85, 290], [425, 290], [255, 203], [142, 203], [368, 203], [255, 377]],
  pemanah: Sim.SLOTS.map(s => [s.x, s.y]),
  penyihir: Sim.SLOTS.map(s => [s.x, s.y]),
};
function play(order, seed) {
  const S = Sim.create(seed);
  let i = 0;
  const shop = () => {
    for (const h of S.heroes) if (!h.sub) { const free = Sim.subsOf(h.type).filter(t => !Sim.subTaken(S, t.key)); Sim.chooseSub(S, h.id, free[(seed >> 1) % free.length].key); }
    for (;;) {
      const type = order[i];
      if (type && S.heroes.length < Sim.MAX_HEROES) {
        if (S.gold < Sim.HEROES[type].cost) return;
        const spot = SPOTS[type].find(([x, y]) => Sim.postOk(S, type, x, y));
        if (!spot || Sim.classFull(S, type)) { i++; continue; }
        const made = Sim.buy(S, type, ...spot);
        if (!made) return;
        const free = Sim.subsOf(type).filter(t => !Sim.subTaken(S, t.key));
        Sim.chooseSub(S, made.id, free[(seed >> 1) % free.length].key);
        i++;
        continue;
      }
      // Belajar skill bergantian: karakter dengan skill paling sedikit dulu. Cabang awal tergantung benih.
      const want = S.heroes.flatMap(h => Object.keys(Sim.tree(h).byId).sort((a, b) => (b === 'ULT') - (a === 'ULT') || (a[0] === 'ABCD'[seed % 4] ? 0 : 1) - (b[0] === 'ABCD'[seed % 4] ? 0 : 1) || a.localeCompare(b)).filter(id => ['', Sim.NO_GOLD].includes(Sim.blocked(S, h, id))).slice(0, 1).map(id => ({ h, id }))).sort((a, b) => Sim.skillCount(a.h) - Sim.skillCount(b.h))[0];
      if (!want || !Sim.learn(S, want.h.id, want.id)) return;
    }
  };
  for (let n = 0; n < 60 * 60 * 60 && S.phase !== 'won' && S.phase !== 'lost'; n++) {
    if (S.shop) { if (process.env.NOBUFF !== '1') for (const id of S.shop.list) Sim.buyBuff(S, id); Sim.closeShop(S); }
    // Menabung untuk toko sejak satu gelombang sebelumnya.
    if (n % 60 === 0 && !(process.env.NOBUFF !== '1' && S.wave < 28 && S.wave % 7 >= 6 || S.wave % 7 === 0 && S.wave)) shop();
    if (!S.wave) Sim.startWave(S);
    Sim.step(S, 1 / 60);
  }
  return S;
}
module.exports = play;
if (require.main === module) {
  const K = 'ksatria', B = 'pemburu', A = 'pemanah', M = 'penyihir';
  const plans = {
    campuran: [K, A, M, B], 'mulai penyihir': [K, M, A, B], 'dua ksatria': [K, A, M, K], 'tiga jarak jauh': [K, A, M, M], 'tanpa sihir': [K, A, A, B], 'dua pemanah': [K, A, A, K],
    'tanpa jarak jauh lagi': [K, A, K, B], 'pemburu saja': [K, A, B, B], 'tanpa karakter': null,
  };
  // Beri nama strategi sebagai argumen untuk menjalankan satu saja.
  const only = process.argv.slice(2);
  for (const [name, p] of Object.entries(plans)) {
    if (only.length && !only.includes(name)) continue;
    const r = [];
    for (let s = 1; s <= 10; s++) {
      const S = p ? play(p, s) : (() => { const S = Sim.create(s); while (!/won|lost/.test(S.phase)) { if (!S.wave) Sim.startWave(S); Sim.step(S, 1 / 60); } return S; })();
      r.push((S.phase === 'won' ? 'M' : 'k') + S.wave + '/' + Math.round(S.base) + (process.env.GOLD ? ':' + S.gold : ''));
    }
    console.log(name.padEnd(18), r.join(' '));
  }
}
