// Kelonggaran untuk versi percobaan (Lentera Trial). Tidak ada di index.html, sw.js, maupun build.js; hanya disisipkan oleh pembuat versi percobaan.
// Semua tahap terbuka, setiap kelompok musuh menaikkan level, dan persediaan selalu diisi lagi, juga untuk simpanan yang sudah ada.
const Percobaan = (() => {
  const RES = { gold: 1e9, gem: 1e6, ticket: 999, wood: 1e8, stone: 1e8, ore: 1e8, ess: 1e8, egg: 99 };
  Game.boost.open = 120; Game.boost.kill = .6;
  const fill = S => { for (const k in RES) if (!(S.res[k] >= RES[k])) S.res[k] = RES[k]; };
  function level(S, n) { let up = 0; for (let i = 0; i < n; i++) up += Game.addExp(S, Game.expNeed(S.level) - S.exp); return up; }
  const box = act => `<h2>Trial tools</h2><div class="box"><p>Only in Lentera Trial. All 120 stages are open, fights give fast levels, and supplies refill by themselves.</p><div class="acts two">${act('boost', 1, '+1 level', 'class="calm"')}${act('boost', 10, '+10 levels')}</div></div>`;
  return { fill, level, box };
})();
