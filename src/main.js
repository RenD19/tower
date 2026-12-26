// Masukan, tampilan angka, dan putaran waktu.
(() => {
  const { W, H, HEROES, ENEMIES, WAVES } = Sim;
  const $ = id => document.getElementById(id);
  const KEY = 'tower-prototipe-1';
  let S, speed = 1, paused = false, over = false, note = '', noteT = 0;
  const ui = { sel: 0, place: null, moving: false, at: null };

  const cv = $('field'), ctx = cv.getContext('2d'), bg = document.createElement('canvas');
  let scale = 1, ox = 0, oy = 0, dpr = 1;
  function resize() {
    const w = $('stage').clientWidth, h = $('stage').clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    scale = Math.min(w / W, h / H); ox = (w - W * scale) / 2; oy = (h - H * scale) / 2;
    cv.width = bg.width = Math.round(w * dpr); cv.height = bg.height = Math.round(h * dpr);
    Render.background(bg, scale, ox, oy, dpr);
  }
  const ro = new ResizeObserver(resize); ro.observe($('stage'));

  $('cards').innerHTML = Object.entries(HEROES).map(([k, d]) =>
    `<button class="card" id="card-${k}" data-type="${k}" aria-pressed="false"><canvas width="162" height="150"></canvas><b>${d.name}</b><small>${d.kind === 'melee' ? 'Jarak dekat' : 'Jarak jauh'}</small><i>${d.cost}</i></button>`).join('');
  document.querySelectorAll('.card').forEach(b => {
    const c = b.querySelector('canvas').getContext('2d');
    c.setTransform(3, 0, 0, 3, 76, 143);
    Render.sprite(c, b.dataset.type, { walk: 0, swing: 0, id: 0 }, 0);
    b.onclick = () => {
      const t = b.dataset.type;
      if (S.heroes.length >= Sim.MAX_HEROES) return say('Tim penuh. Maksimal ' + Sim.MAX_HEROES + ' karakter. Jual satu dulu kalau mau mengganti.');
      if (Sim.classFull(S, t)) return say(`Semua sub class ${HEROES[t].name} sudah terpakai. Pilih kelas lain.`);
      if (Sim.isRange(t) && !Sim.freeSlots(S).length) return say('Ketiga panggung jarak jauh sudah terisi.');
      if (S.gold < HEROES[t].cost) return say(`${HEROES[t].name}: ${HEROES[t].rule} Emas belum cukup.`);
      ui.place = ui.place === t ? null : t;
    };
  });

  document.querySelectorAll('#legend canvas').forEach(el => {
    const g = el.getContext('2d'); g.setTransform(3, 0, 0, 3, 0, 0);
    Render.drawIcon(g, 10, 10, el.dataset.k, true); Render.drawIcon(g, 30, 10, el.dataset.k, false);
  });

  const badSpot = t => Sim.isRange(t) ? 'Pilih panggung yang masih kosong: kiri, tengah, atau kanan.' : 'Tidak bisa di situ. Pilih tempat kosong di dalam garis putus-putus.';
  const say = (s, sec = 4) => { note = s; noteT = sec; };
  const put = (id, s) => { const e = $(id); if (e.textContent !== String(s)) e.textContent = s; };

  function save() { try { S.phase === 'prep' ? localStorage.setItem(KEY, JSON.stringify(S)) : /won|lost/.test(S.phase) && localStorage.removeItem(KEY); } catch {} }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v >= 1 && s.v <= 5 && s.phase === 'prep' ? s : null; } catch { return null; } }
  function reset() { S = Sim.create(Date.now() | 0); ui.sel = 0; ui.place = null; ui.moving = false; paused = over = menu = false; $('tree').hidden = true; note = ''; $('dialog').hidden = true; save(); }

  function dialog(title, text, main, alt) {
    put('dtitle', title); put('dtext', text); put('dmain', main);
    $('dalt').hidden = $('legend').hidden = !alt; $('dialog').hidden = false; $('dmain').focus();
  }
  $('dmain').onclick = () => { if (over) reset(); else { paused = false; $('dialog').hidden = true; } };
  $('dalt').onclick = reset;
  const pause = () => { if (over || paused) return; paused = true; dialog('Jeda', 'Permainan berhenti sementara.', 'Lanjutkan', true); };
  $('pause').onclick = pause;
  document.addEventListener('visibilitychange', () => { if (document.hidden && S && S.phase === 'wave') pause(); });
  $('speed').onclick = () => { speed = speed === 1 ? 2 : 1; };
  $('start').onclick = () => { ui.place = null; ui.moving = false; Sim.startWave(S); note = ''; const t = newTip(S.wave); if (t) say(t, 7); };

  const newTip = n => {
    const seen = new Set(WAVES.slice(0, n - 1).flat().map(g => g[0]));
    const g = (WAVES[n - 1] || []).find(g => !seen.has(g[0]) && ENEMIES[g[0]].tip);
    return g && ENEMIES[g[0]].tip;
  };

  const hero = () => S.heroes.find(h => h.id === ui.sel);
  $('up').onclick = () => openTree();

  // ---- Layar skill tree. Permainan berhenti selama layar ini terbuka. ----
  let menu = false, picked = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function openTree() { const h = hero(); if (!h) return; menu = true; picked = h.sub ? Sim.tree(h).branches[0]?.skills[0]?.id || '' : ''; $('tree').hidden = false; drawTree(); $('tclose').focus(); }
  function closeTree() { menu = false; $('tree').hidden = true; }
  function drawTree() {
    const h = hero(), t = Sim.tree(h), box = $('tcols');
    put('tgold', S.gold + ' emas');
    if (!h.sub) return drawSubs(h, box);
    put('ttitle', 'Skill ' + t.name); put('tnote', `Sub class ${HEROES[h.type].name}. Bonus: ${t.bonus}. Isinya masih placeholder.`);
    box.replaceChildren(...t.branches.map(b => {
      const col = el('div', 'col'); col.append(el('h2', '', b.name));
      for (const s of b.skills) {
        const lv = h.skills[s.id] || 0, why = Sim.blocked(S, h, s.id);
        const n = el('button', 'node' + (lv ? ' own' : why && why !== 'Emas belum cukup' ? ' lock' : '')); n.id = 'node-' + s.id;
        n.setAttribute('aria-pressed', picked === s.id);
        n.append(el('b', '', s.name), el('span', '', `Level ${lv}/${s.max}`));
        n.onclick = () => { picked = s.id; drawTree(); $('node-' + s.id).focus(); };
        col.append(n);
      }
      return col;
    }));
    box.style.gridTemplateColumns = `repeat(${Math.max(1, t.branches.length)}, minmax(0, 1fr))`;
    const s = t.byId[picked]; $('tinfo').hidden = !s;
    if (!s) return;
    const why = Sim.blocked(S, h, s.id);
    put('tname', s.name); put('ttype', s.active ? 'Aktif, ' + s.triggerText : 'Pasif'); put('teffect', s.text);
    put('tlearn', why || `Pelajari, ${s.cost * Sim.POINT} emas`); $('tlearn').disabled = !!why;
  }
  // Pilihan sub class, muncul setelah karakter di-deploy.
  function drawSubs(h, box) {
    put('ttitle', 'Sub class ' + HEROES[h.type].name);
    put('tnote', 'Pilih satu. Pilihan ini tetap sampai karakter dijual, dan tidak boleh sama dalam satu tim.');
    const subs = Sim.subsOf(h.type);
    box.style.gridTemplateColumns = `repeat(${Math.min(3, subs.length)}, minmax(0, 1fr))`;
    box.replaceChildren(...subs.map((t, i) => {
      const used = Sim.subTaken(S, t.key), n = el('button', 'node sub' + (used ? ' lock' : '')), c = el('canvas');
      n.id = 'sub-' + i; c.width = 216; c.height = 200; n.setAttribute('aria-pressed', picked === t.key);
      const g = c.getContext('2d'); g.setTransform(4, 0, 0, 4, 101, 190);
      Render.sprite(g, h.type, { type: h.type, sub: t.key, walk: 0, swing: 0, id: 0 }, 0);
      n.append(c, el('b', '', t.name), el('span', '', used ? 'Sudah dipakai di tim' : t.bonus));
      n.onclick = () => { picked = t.key; drawTree(); $('sub-' + i).focus(); };
      return n;
    }));
    const t = subs.find(t => t.key === picked); $('tinfo').hidden = !t;
    if (!t) return;
    const used = Sim.subTaken(S, t.key);
    put('tname', t.name); put('ttype', 'Bonus: ' + t.bonus);
    put('teffect', t.branches.map(b => `${b.name}: ${b.skills.map(s => s.name).join(', ')}`).join('. '));
    put('tlearn', used ? 'Sudah dipakai di tim' : 'Pilih ' + t.name); $('tlearn').disabled = used;
  }
  $('tlearn').onclick = () => {
    const h = hero(), ok = h.sub ? Sim.learn(S, h.id, picked) : Sim.chooseSub(S, h.id, picked);
    if (!ok) return;
    save(); h.sub && !Sim.tree(h).byId[picked] ? openTree() : drawTree();
  };
  $('tclose').onclick = closeTree;
  $('sell').onclick = () => { Sim.sell(S, ui.sel); ui.sel = 0; ui.moving = false; save(); };
  $('move').onclick = () => { ui.moving = !ui.moving; };
  $('close').onclick = () => { ui.sel = 0; ui.moving = false; };

  const point = ev => { const b = cv.getBoundingClientRect(); return { x: (ev.clientX - b.left - ox) / scale, y: (ev.clientY - b.top - oy) / scale }; };
  // Tekan untuk melihat area gerak, geser untuk menyesuaikan, lepas untuk memasang.
  cv.addEventListener('pointerdown', ev => {
    if (paused || over) return;
    if (ui.place || ui.moving) { ui.at = point(ev); cv.setPointerCapture(ev.pointerId); return; }
    pick(point(ev));
  });
  cv.addEventListener('pointermove', ev => { if (ui.at) ui.at = point(ev); });
  cv.addEventListener('pointercancel', () => { ui.at = null; });
  cv.addEventListener('pointerup', ev => {
    if (!ui.at) return;
    ui.at = null;
    if (paused || over) return;
    const { x, y } = point(ev);
    if (ui.place) {
const made = Sim.buy(S, ui.place, x, y);
      if (made) { ui.place = null; ui.sel = made.id; save(); openTree(); }
      else say(S.gold < HEROES[ui.place].cost ? 'Emas belum cukup.' : badSpot(ui.place));
      return;
    }
    if (ui.moving) {
      if (Sim.movePost(S, ui.sel, x, y)) { ui.moving = false; save(); } else say(badSpot(hero().type));
    }
  });
  function pick({ x, y }) {
    let near = null, nd = 40;
    for (const h of S.heroes) { const d = h.ko ? Math.hypot(h.px - x, h.py - y) : Math.hypot(h.x - x, h.y - 18 - y); if (d < nd) { nd = d; near = h; } }
    ui.sel = near ? near.id : 0;
  }

  const num = (n, d) => n.toFixed(d).replace('.', ',');
  // Angka tempur saat ini: hijau kalau sedang terbantu buff, merah kalau terkena debuff.
  function battle(h) {
    const d = Sim.def(h), crit = Sim.plus(h, 'crit'), dodge = Sim.plus(h, 'dodge'), atk = Sim.mult(h, 'atk'), aspd = Sim.mult(h, 'aspd'), taken = d.taken * Sim.mult(h, 'taken');
    const set = (id, s, m) => { put(id, s); $(id).className = Math.abs(m) < 0.001 ? '' : m > 0 ? 'good' : 'bad'; };
    set('satk', 'Atk ' + Math.round(d.dmg * atk), atk - 1);
    set('saspd', 'Aspd ' + num(d.aspd * aspd, 2), aspd - 1);
    set('scrit', `Crit ${Math.round((d.crit + crit) * 100)}% x${num(d.critDmg + Sim.plus(h, 'critDmg'), 1)}`, crit);
    set('sdodge', `Dodge ${Math.round((d.dodge + dodge) * 100)}%`, dodge);
    set('staken', Math.abs(taken - 1) < 0.001 ? '' : `Dmg diterima ${Math.round(taken * 100)}%`, 1 - taken);
  }
  const reachText = (t, d = HEROES[t]) => d.range ? 'attack range ' + Math.round(d.range) : HEROES[t].advance === Infinity ? 'gerak bebas' : 'batas maju ' + HEROES[t].advance;
  function hud() {
    put('base', S.base); put('gold', S.gold); put('wave', S.wave + '/' + WAVES.length); put('speed', speed + 'x');
    const h = hero(), prep = S.phase === 'prep';
    $('detail').hidden = !h || !!ui.place; $('cards').hidden = !$('detail').hidden;
    if (h) {
      put('hname', h.sub ? Sim.tree(h).name : HEROES[h.type].name); put('hact', h.act); put('hrule', HEROES[h.type].skill); battle(h);
      put('hstat', `HP ${Math.ceil(h.hp)}/${h.maxHp}, tarikan ${Sim.pulledBy(S, h)}/${Sim.pullMax(h)}, ${reachText(h.type, Sim.def(h))}`);
      put('up', h.sub ? 'Skill tree' : 'Pilih sub class');
      put('sell', `Jual ${Sim.sellValue(h)}`); put('move', ui.moving ? 'Batal' : 'Pindah pos'); $('move').disabled = !Sim.canMove(S, h);
    }
    document.querySelectorAll('.card').forEach(b => {
      b.classList.toggle('poor', S.gold < HEROES[b.dataset.type].cost || S.heroes.length >= Sim.MAX_HEROES || Sim.classFull(S, b.dataset.type) || (Sim.isRange(b.dataset.type) && !Sim.freeSlots(S).length));
      b.setAttribute('aria-pressed', ui.place === b.dataset.type);
    });
    $('start').hidden = !prep || !!ui.place || ui.moving || paused;
    put('start', 'Mulai gelombang ' + (S.wave + 1));
    let hint = noteT > 0 ? note : '';
    if (!hint && ui.place) hint = `${HEROES[ui.place].name}: ${HEROES[ui.place].rule} HP ${HEROES[ui.place].hp}, menarik ${HEROES[ui.place].pull} musuh, ${reachText(ui.place)}. ${HEROES[ui.place].range ? 'Pilih salah satu panggung.' : 'Tekan lapangan, geser, lalu lepas untuk memasang.'}`;
    else if (!hint && ui.moving) hint = Sim.isRange(h.type) ? 'Pilih panggung lain yang kosong.' : 'Tekan lapangan, geser ke pos baru, lalu lepas.';
    else if (!hint && prep) {
      const n = {}; for (const [t, k] of WAVES[S.wave]) n[t] = (n[t] || 0) + k;
      hint = 'Berikutnya: ' + Object.entries(n).map(([t, k]) => `${k} ${ENEMIES[t].name}`).join(', ') + `. Tim ${S.heroes.length}/${Sim.MAX_HEROES}.` + (S.heroes.some(h => !h.sub) ? ' Ketuk karakter bertanda ? untuk memilih sub class.' : '');
    }
    put('hint', hint);
  }

  let last = 0, acc = 0;
  function tick(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (!paused && !over && !menu) {
      noteT -= dt; acc += dt * speed;
      while (acc >= 1 / 60) { const was = S.phase; Sim.step(S, 1 / 60); acc -= 1 / 60; if (was !== S.phase) save(); }
      if (S.phase === 'won' || S.phase === 'lost') {
        over = true; ui.sel = 0; ui.place = null; ui.moving = false; noteT = 0;
        S.phase === 'won' ? dialog('Gerbang selamat!', `Semua ${WAVES.length} gelombang tertahan. Sisa gerbang ${S.base} dari 20, ${S.kills} musuh kalah.`, 'Main lagi')
          : dialog('Gerbang jatuh', `Kamu bertahan sampai gelombang ${S.wave}. ${S.kills} musuh kalah.`, 'Coba lagi');
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);
    Render.frame(ctx, S, ui); hud();
    requestAnimationFrame(tick);
  }

  // Permainan yang sedang berjalan tetap lanjut saat halaman artifact diperbarui.
  const hot = window.claude?.hot;
  function boot(d) { S = d?.S || load(); if (!S) reset(); const old = S.v < 5; Sim.refresh(S); if (old) say('Sekarang ada sub class. Emas skill lamamu dikembalikan, silakan pilih sub class tiap karakter.', 8); if (d?.S) { speed = d.speed; if (S.phase === 'wave') pause(); } resize(); requestAnimationFrame(tick); }
  hot?.snapshot?.(() => ({ S, speed }));
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
  window.__game = { get S() { return S; }, ui };
})();
