// Uji di Chromium: node test/browser.js (butuh playwright dan dist/jejak-lentera.html). Jaringan dimatikan.
const { chromium } = require('playwright'), assert = require('assert'), path = require('path'), out = process.argv[2];
(async () => {
  const b = await chromium.launch(), url = 'file://' + path.join(__dirname, '../dist/jejak-lentera.html'), errs = [];
  const c = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, offline: true }), p = await c.newPage(); let shot = 0;
  const snap = n => out && p.screenshot({ path: `${out}/${++shot}-${n}.png` }); p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) errs.push('permintaan jaringan ' + r.url()); });
  await p.clock.install({ time: new Date(2027, 0, 5, 20) }); await p.goto(url); await p.tap('[data-v=mage]');
  for (let i = 0; i < 40; i++) await p.clock.runFor(1000);
  const best = await p.evaluate(() => Lentera.S.best); assert(best >= 1, 'pertarungan tidak maju'); await snap('main');
  // Tutup game 5 jam, buka lagi
  const at = await p.evaluate(() => { saveNow(); return Lentera.S.afk.sec; }); await p.goto('about:blank'); await p.clock.setSystemTime(new Date(2027, 0, 6, 1, 0, 40)); await p.goto(url); await p.waitForSelector('#card h2');
  const r = await p.evaluate(() => ({ t: document.querySelector('#card').innerText, sec: Lentera.S.afk.sec, gold: Lentera.S.res.gold, best: Lentera.S.best })); assert(/Selamat datang kembali/.test(r.t)); assert(Math.abs(r.sec - at - 18000) < 60, 'AFK ' + r.sec); assert.equal(r.best, best); await snap('afk');
  await p.tap('#card [data-do=claim]'); const g = await p.evaluate(() => ({ gold: Lentera.S.res.gold, sec: Lentera.S.afk.sec, lv: Lentera.S.level })); assert(g.gold > r.gold + 1500 && g.sec < 5); await snap('klaim');
  // Di latar belakang 12 jam: berhenti di batas 8 jam, hari berganti
  await p.tap('#card [data-do=close]'); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.clock.setSystemTime(new Date(2027, 0, 6, 13)); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.match(await p.innerText('#card'), /penuh di 8 jam/); await p.tap('#card [data-do=claim]'); await p.tap('#card [data-do=close]');
  // Setiap tab dan tombol bisa ditekan tanpa galat, tanpa isi yang melebar
  await p.evaluate(() => { const S = Lentera.S; S.level = 80; S.best = 60; for (const k in S.res) S.res[k] = 5e6; S.res.egg = 12; for (let i = 0; i < 20; i++) Game.addGear(S, Game.makeGear(S, 50 + i, i % 6)); });
  for (const t of ['kemah', 'karakter', 'skill', 'jelajah', 'hewan']) {
    await p.tap(`nav [data-v=${t}]`); await p.clock.runFor(1200); await snap(t); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#panel').scrollWidth <= document.querySelector('#panel').clientWidth), 'melebar di ' + t);
    const n = await p.locator('#panel [data-do]:not([disabled])').count(); for (let i = 0; i < n; i++) { const e = p.locator('#panel [data-do]:not([disabled])').nth(i); if (!await e.count()) break; await e.evaluate(x => x.click()); await p.clock.runFor(60); assert(await p.evaluate(() => { const c = document.querySelector('#card'); return c.scrollWidth <= c.clientWidth + 1; }), 'lembar melebar di ' + t); const x = p.locator('#card [data-do=close]'); if (await x.count() && await x.isVisible()) await x.evaluate(y => y.click()); }
  }
  // Cadangkan, hapus, pulihkan
  const code = await p.evaluate(() => { document.querySelector('[data-v=menu]').click(); document.querySelector('[data-v=export]').click(); return document.querySelector('#code').value; }), lv = await p.evaluate(() => Lentera.S.level);
  await p.evaluate(() => { document.querySelector('#card [data-do=close]').click(); document.querySelector('[data-v=menu]').click(); document.querySelector('[data-v=reset]').click(); document.querySelector('#card [data-do=reset]').click(); document.querySelector('[data-do=start]').click(); }); assert.equal(await p.evaluate(() => Lentera.S.level), 1);
  await p.evaluate(c => { document.querySelector('[data-v=menu]').click(); document.querySelector('[data-v=import]').click(); document.querySelector('#code').value = c; document.querySelector('[data-do=restore]').click(); }, code); assert.equal(await p.evaluate(() => Lentera.S.level), lv);
  for (let i = 0; i < 20; i++) await p.clock.runFor(1000); await snap('jauh'); assert.deepEqual(errs, []); console.log('lulus: maju ke tahap', best, '| AFK 5 jam =', Math.round(r.sec / 360) / 10, 'jam | level setelah klaim', g.lv); await b.close();
})().catch(e => { console.error('GAGAL', e.message); process.exit(1); });
