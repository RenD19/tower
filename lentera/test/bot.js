// Pemain simulasi: 4 sesi per hari, masing-masing 12 menit aktif. Menunjukkan tempo progres tiap kelas.
const G = require('../src/game.js'), B = require('../src/battle.js'), D = require('../src/data.js');
const seed = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
function spend(S, now) {
  let go = true; while (G.takeGuide(S)); for (const m of D.DAILY) G.takeDaily(S, m.id);
  S.heroes.forEach((h, i) => { const c = G.classChoices(S, h); if (c.up.length && S.level >= c.need) G.setClass(S, h, S.plan[i].find(x => c.up.includes(x))); });
  while (S.res.ticket >= 1 || S.res.gem >= 700) { S.focus = S.n.pulls % 3; if (!G.pull(S, 1)) break; }
  for (const h of S.heroes) G.autoSkills(S, h); if (S.level >= D.PET_LEVEL && S.res.egg) G.hatch(S, S.res.egg); if (Object.keys(S.pets).length) S.pet = Object.keys(S.pets).sort((a, b) => D.PETS[b].r - D.PETS[a].r)[0];
  G.teamBest(S); G.meltAll(S);
  while (go) { go = false; for (const k of ['cart', 'tent']) if (G.build(S, k, now)) go = true;
    const k = Object.keys(S.gearLv).sort((a, b) => S.gearLv[a] - S.gearLv[b])[0]; if (G.upGear(S, k)) go = true;
    const all = [0, 1, 2, 3].flatMap(i => [[S.slotLv[i] - 4, G.upSlot, i], [S.pasLv[i], G.upPas, i]]).filter(([, f, i]) => i < (f === G.upSlot ? G.openSlots(S) : G.openPas(S))).sort((a, b) => a[0] - b[0])[0]; if (all[1](S, all[2])) go = true; }
}
const SPEED = 2; // pemain simulasi memakai kecepatan 2x
const CUT = 4; // cut-in dan layar hasil, detik per tahap
// Pemain simulasi memakai Auto: semua peti dibuka dulu, baru ke gerbang.
function fight(S, mode) {
  const b = B.start(S, mode); b.t = B.simulate(b, e => { if (mode.type !== 'stage') return; if (e.e === 'kill') G.onKill(S, b.n, e.boss, e.part); else if (e.e === 'open') G.openChest(S, b.n, e.k); }) / SPEED + CUT; rounds.push(b.round); return b;
}
const rounds = [];
function run(plan, days, sd = 7, log = true) {
  G.setRng(seed(sd)); B.setRng(seed(sd + 1)); let now = new Date(2027, 0, 1, 7).getTime(); const S = G.create(plan.map(p => p[0]), now); S.plan = plan; const marks = [];
  for (let d = 1; d <= days; d++) for (let s = 0; s < 4; s++) {
    G.newDay(S, now); G.claim(S, now); spend(S, now); let left = 720;
    for (const k in D.TRIALS) if (S.level >= D.TRIALS[k].level) while (G.trialLeft(S, k) > 0) { const t = G.trial(S, k); const b = fight(S, { type: 'trial', key: k, lv: t.best + 1 }); left -= b.t; if (b.phase === 'won') G.payTrial(S, k, t.best + 1); else if (t.best) G.payTrial(S, k, t.best); else break; }
    if (S.level >= D.TOWER_LEVEL) for (;;) { const b = fight(S, { type: 'tower', f: S.tower + 1 }); left -= b.t; if (b.phase === 'won') G.winTower(S); else break; }
    let clock = 0, lost = 0;
    while (left > 0) { const n = S.best + 1;
      if (lost && G.teamPower(S) < lost * 1.04) { while (S.quick < G.QUICK && S.best) { G.quick(S, S.best, B.wavesOf({ type: 'stage', n: S.best }).waves); left -= 2; } spend(S, now); if (G.teamPower(S) < lost * 1.04) break; } // tertahan: Quick Explore, lalu menunggu lebih kuat
      const b = fight(S, { type: 'stage', n }); left -= b.t; clock += b.t; if (b.phase === 'won') { G.winStage(S, n, !b.fell); lost = 0; } else lost = G.teamPower(S); if (clock > 60) { clock = 0; spend(S, now); }
      if (d === 1 && s === 0) for (const m of [120, 300, 600]) if (720 - left >= m && !marks.includes(m)) { marks.push(m); if (log) console.log(`  menit ${m / 60}: tahap ${S.best}, level ${S.level}`); } }
    now += 720e3; G.accrue(S, now); if (d === 1 && log) console.log(`  sesi ${s + 1}: tahap ${S.best}, level ${S.level}, kekuatan ${G.teamPower(S)}, gerobak ${S.cart}`);
    now += (s === 3 ? 9 : 4.8) * 3600e3; G.accrue(S, now);
  }
  return S;
}
module.exports = { run };
const LINES = { C: ['warrior', 'duelist', 'berserker', 'conqueror'], G: ['warrior', 'knight', 'paladin', 'guardian'], D: ['mage', 'sorcerer', 'archmage', 'destroyer'], N: ['mage', 'sage', 'arcanist', 'dominator'] };
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
if (require.main === module) {
  // node test/bot.js [tim] [benih] [hari]; tim = tiga huruf jalur: C(onqueror) G(uardian) D(estroyer) N (Dominator), mis. GCN.
  for (const t of process.argv[2] ? [process.argv[2]] : ['GCN', 'CCD', 'NNN']) for (const d of process.argv[4] ? process.argv[4].split(',').map(Number) : [1, 3, 7, 14, 30]) {
    const S = run([...t].map(c => LINES[c]), d, +process.argv[3] || 7, d === 1); console.log(`${t} hari ${d}: tahap ${S.best}, level ${S.level}, menara ${S.tower}, slot ${S.gearLv.senjata}/${S.slotLv[0]}, gerobak ${S.cart}, tenda ${S.tent}, tas ${S.bag.length}, bijih ${S.res.ore}, ronde ${med(rounds)}, skill ${Object.keys(S.skills).length}`); rounds.length = 0; }
}
