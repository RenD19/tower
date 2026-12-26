// Memainkan satu permainan penuh dengan urutan belanja tetap. Dipakai untuk mengecek keseimbangan.
const Sim = require('../src/sim.js');
const SPOTS = {
  ksatria: [[128, 362], [382, 362], [255, 435], [128, 478], [382, 478], [255, 246], [57, 420], [453, 420]],
  pemburu: [[184, 290], [326, 290], [85, 290], [425, 290], [255, 203], [142, 203], [368, 203], [255, 377]],
  pemanah: [[128, 536], [382, 536], [198, 565], [312, 565], [71, 492], [439, 492], [255, 587], [156, 594]],
  penyihir: [[255, 558], [170, 507], [340, 507], [85, 565], [425, 565], [212, 601], [298, 601], [128, 594]],
};
function play(order, seed) {
  const S = Sim.create(seed), used = {};
  let i = 0;
  const shop = () => {
    for (;;) {
      const type = order[i];
      if (type && S.heroes.length < Sim.MAX_HEROES) {
        if (S.gold < Sim.HEROES[type].cost) return;
        const spot = SPOTS[type].slice(used[type] || 0).find(([x, y]) => Sim.postOk(S, type, x, y));
        used[type] = SPOTS[type].indexOf(spot) + 1;
        if (!Sim.buy(S, type, ...spot)) return;
        i++;
        continue;
      }
      const h = S.heroes.filter(Sim.upgradeCost).sort((a, b) => Sim.upgradeCost(a) - Sim.upgradeCost(b))[0];
      if (!h || !Sim.upgrade(S, h.id)) return;
    }
  };
  for (let n = 0; n < 60 * 60 * 30 && S.phase !== 'won' && S.phase !== 'lost'; n++) {
    if (n % 60 === 0) shop();
    if (S.phase === 'prep') Sim.startWave(S);
    Sim.step(S, 1 / 60);
  }
  return S;
}
module.exports = play;
if (require.main === module) {
  const K = 'ksatria', B = 'pemburu', A = 'pemanah', M = 'penyihir';
  const plans = {
    campuran: [A, K, M, B, A, M], 'jarak dekat dulu': [K, B, A, B, M, A], 'tanpa sihir': [A, K, B, A, B, A],
    'ksatria saja': [K, K, K, K, K, K], 'pemburu saja': [B, B, B, B, B, B], 'pemanah saja': [A, A, A, A, A, A], 'penyihir saja': [M, M, M, M, M, M], 'tanpa belanja': null,
  };
  // Beri nama strategi sebagai argumen untuk menjalankan satu saja.
  const only = process.argv.slice(2);
  for (const [name, p] of Object.entries(plans)) {
    if (only.length && !only.includes(name)) continue;
    const r = [];
    for (let s = 1; s <= 10; s++) {
      const S = p ? play(p, s) : (() => { const S = Sim.create(s); while (!/won|lost/.test(S.phase)) { Sim.startWave(S); Sim.step(S, 1 / 60); } return S; })();
      r.push((S.phase === 'won' ? 'M' : 'k') + S.wave + '/' + S.base);
    }
    console.log(name.padEnd(18), r.join(' '));
  }
}
