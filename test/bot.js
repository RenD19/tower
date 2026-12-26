// Memainkan satu permainan penuh dengan urutan belanja tetap. Dipakai untuk mengecek keseimbangan.
const Sim = require('../src/sim.js');
const SPOTS = {
  ksatria: [[90, 250], [270, 250], [180, 300], [90, 330], [270, 330], [180, 170], [40, 290], [320, 290]],
  pemburu: [[130, 200], [230, 200], [60, 200], [300, 200], [180, 140], [100, 140], [260, 140], [180, 260]],
  pemanah: [[90, 370], [270, 370], [140, 390], [220, 390], [50, 340], [310, 340], [180, 405], [110, 410]],
  penyihir: [[180, 385], [120, 350], [240, 350], [60, 390], [300, 390], [150, 415], [210, 415], [90, 410]],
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
