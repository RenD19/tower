// Masukan, tampilan angka, dan putaran waktu.
(() => {
  const { LEFT, RIGHT, TOP, H, HEROES, ENEMIES, WAVES } = Sim;
  const { BUFFS, ELEMENTS, elementsOf, SUB_ELEMENTS } = Sim.Buffs;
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
    scale = Math.min(w / (RIGHT - LEFT), h / (H - TOP)); ox = (w - (LEFT + RIGHT) * scale) / 2; oy = (h - (TOP + H) * scale) / 2;
    cv.width = bg.width = Math.round(w * dpr); cv.height = bg.height = Math.round(h * dpr);
    Render.background(bg, scale, ox, oy, dpr);
  }
  const ro = new ResizeObserver(resize); ro.observe($('stage'));

  $('cards').innerHTML = Object.entries(HEROES).map(([k, d]) =>
    `<button class="card" id="card-${k}" data-type="${k}" aria-pressed="false"><canvas width="162" height="150"></canvas><b>${d.name}</b><small>${d.kind === 'melee' ? 'Melee' : 'Ranged'}</small><i>${d.cost}</i></button>`).join('');
  document.querySelectorAll('.card').forEach(b => {
    const c = b.querySelector('canvas').getContext('2d');
    c.setTransform(3, 0, 0, 3, 76, 143);
    Render.sprite(c, b.dataset.type, { walk: 0, swing: 0, id: 0 }, 0);
    b.onclick = () => {
      const t = b.dataset.type;
      if (S.heroes.length >= Sim.MAX_HEROES) return say('Team full. Up to ' + Sim.MAX_HEROES + ' characters. Sell one first to swap.');
      if (Sim.classFull(S, t)) return say(`Every ${HEROES[t].name} subclass is taken. Pick another class.`);
      if (Sim.isRange(t) && !Sim.freeSlots(S).length) return say('All three ranged platforms are taken.');
      if (S.gold < HEROES[t].cost) return say(`${HEROES[t].name}: ${HEROES[t].rule} Not enough gold.`);
      ui.place = ui.place === t ? null : t;
    };
  });

  document.querySelectorAll('#legend canvas').forEach(el => {
    const g = el.getContext('2d'); g.setTransform(3, 0, 0, 3, 0, 0);
    Render.drawIcon(g, 10, 10, el.dataset.k, true); Render.drawIcon(g, 30, 10, el.dataset.k, false);
  });

  const badSpot = t => Sim.isRange(t) ? 'Pick an empty platform: left, center or right.' : 'Not there. Pick a free spot inside the dashed line.';
  const say = (s, sec = 4) => { note = s; noteT = sec; };
  const put = (id, s) => { const e = $(id); if (e.textContent !== String(s)) e.textContent = s; };

  function save() { try { /won|lost/.test(S.phase) ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v >= 1 && s.v <= 11 && /prep|wave/.test(s.phase) ? s : null; } catch { return null; } }
  function reset() { S = Sim.create(Date.now() | 0); ui.sel = 0; ui.place = null; ui.moving = false; paused = over = menu = false; $('tree').hidden = true; $('shop').hidden = true; note = ''; $('dialog').hidden = true; save(); }

  function dialog(title, text, main, alt, legend) {
    put('dtitle', title); put('dtext', text); put('dmain', main); put('dalt', alt || '');
    $('dalt').hidden = !alt; buffList(legend); $('legend').hidden = $('cheat').hidden = !legend; $('dialog').hidden = false; $('dmain').focus();
  }
  // Buff toko yang sudah dibeli, tampil di menu Pause.
  function buffList(on) { const ids = on && S.buffs || []; $('dbuffs').hidden = !ids.length; $('dbuffs').replaceChildren(...ids.map(id => { const li = el('li'); li.append(el('b', '', BUFFS[id].name), ' ' + BUFFS[id].text); return li; })); }
  const resume = () => { paused = asking = false; $('dialog').hidden = true; };
  let asking = false; // dialog konfirmasi mengulang dari gelombang 1 sedang terbuka
  function askRestart() { paused = asking = true; dialog('Start over?', 'You go back to wave 1. Your team, gold and skills will be reset.', 'Restart', 'Cancel'); $('dalt').focus(); }
  $('dmain').onclick = () => { if (over || asking) { asking = false; reset(); } else resume(); };
  $('dalt').onclick = () => (asking ? resume() : askRestart());
  $('restart').onclick = () => (over ? reset() : askRestart());
  const pause = () => { if (over || paused) return; paused = true; save(); dialog('Paused', 'The game is on hold.', 'Resume', 'Restart', true); };
  document.querySelectorAll('#cheat button').forEach(b => { b.onclick = () => { S.gold += +b.dataset.gold; save(); }; }); // untuk playtest
  $('pause').onclick = pause;
  document.addEventListener('visibilitychange', () => { if (document.hidden && S && S.wave) pause(); });
  $('speed').onclick = () => { speed = speed === 1 ? 2 : 1; };
  $('start').onclick = () => {
    if (!S.heroes.length && S.gold >= Sim.COST) return say('Deploy a character first. Pick a class below.');
    ui.place = null; ui.moving = false; Sim.startWave(S); save();
  };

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
    put('tgold', S.gold + ' gold');
    if (!h.sub) return drawSubs(h, box);
    const total = Sim.skillCount(h), clean = b => b.replace(/\.$/, '') + '.';
    put('ttitle', t.name); put('tnote', `Skills ${total}/${Sim.MAX_SKILLS}. Element: ${elementsOf(h).map(k => ELEMENTS[k].name).join(', ')}. ${clean(t.bonus)}`);
    const node = (s, label) => {
      const has = !!h.skills[s.id], why = Sim.blocked(S, h, s.id), cost = Sim.price(h, s.id);
      const n = el('button', 'node' + (has ? ' own' : why && why !== Sim.NO_GOLD ? ' lock' : '')); n.id = 'node-' + s.id;
      n.setAttribute('aria-pressed', picked === s.id);
      n.append(el('b', '', label), el('span', '', has ? 'Learned' : s.points ? `${Math.min(total, s.points)}/${s.points} points` : cost ? cost + ' gold' : 'Free'));
      n.onclick = () => { picked = s.id; drawTree(); $('node-' + s.id).focus(); };
      return n;
    };
    // Tiap cabang: skill dasar, lalu upgrade A dan B, lalu upgrade ketiga.
    box.replaceChildren(...t.branches.map(b => {
      const col = el('div', 'col'), pair = el('div', 'pair'), [base, a, c, third] = b.skills;
      pair.append(node(a, 'Upgrade A'), el('i', '', '+'), node(c, 'Upgrade B'));
      col.append(node(base, base.name), pair, node(third, 'Third upgrade'));
      return col;
    }), ...(t.ult ? [node(t.ult, 'Ultimate talent')] : []));
    box.classList.remove('many'); box.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))'; // 4 cabang jadi 2 x 2 supaya muat di HP
    const s = t.byId[picked]; $('tinfo').hidden = !s;
    if (!s) return;
    const why = Sim.blocked(S, h, s.id), cost = Sim.price(h, s.id);
    put('tname', s.name); put('ttype', s.active ? 'Active: ' + s.triggerText : 'Passive'); put('teffect', clean(s.text));
    put('tlearn', h.skills[s.id] ? 'Learned' : why || (cost ? `Learn for ${cost} gold` : 'Learn for free')); $('tlearn').disabled = !!why;
  }
  // Pilihan sub class, muncul setelah karakter di-deploy.
  function drawSubs(h, box) {
    put('ttitle', HEROES[h.type].name + ' subclass');
    put('tnote', 'Pick one. It stays until the character is sold, and no two teammates can share a subclass.');
    const subs = Sim.subsOf(h.type);
    box.style.gridTemplateColumns = `repeat(${Math.min(3, subs.length)}, minmax(0, 1fr))`;
    box.classList.toggle('many', subs.length > 6);
    box.replaceChildren(...subs.map((t, i) => {
      const used = Sim.subTaken(S, t.key), n = el('button', 'node sub' + (used ? ' lock' : '')), c = el('canvas');
      n.id = 'sub-' + i; c.width = 216; c.height = 200; n.setAttribute('aria-pressed', picked === t.key);
      const g = c.getContext('2d'); g.setTransform(4, 0, 0, 4, 101, 190);
      Render.sprite(g, h.type, { type: h.type, sub: t.key, walk: 0, swing: 0, id: 0 }, 0);
      n.append(c, el('b', '', t.name), el('span', '', used ? 'Already on your team' : `${ELEMENTS[SUB_ELEMENTS[t.key].main].name}, ${t.tags.split(', ').pop()}`));
      n.onclick = () => { picked = t.key; drawTree(); $('sub-' + i).focus(); };
      return n;
    }));
    const t = subs.find(t => t.key === picked); $('tinfo').hidden = !t;
    if (!t) return;
    const used = Sim.subTaken(S, t.key);
    put('tname', t.name); put('ttype', `Element: ${ELEMENTS[SUB_ELEMENTS[t.key].main].name}. Bonus: ${t.bonus}`);
    put('teffect', 'Skills: ' + t.branches.map(b => b.name).join(', ') + '.');
    put('tlearn', used ? 'Already on your team' : 'Choose ' + t.name); $('tlearn').disabled = used;
  }
  $('tlearn').onclick = () => {
    const h = hero(), ok = h.sub ? Sim.learn(S, h.id, picked) : Sim.chooseSub(S, h.id, picked);
    if (!ok) return;
    save(); h.sub && !Sim.tree(h).byId[picked] ? openTree() : drawTree();
  };
  // ---- Toko buff: terbuka sendiri setiap Sim.SHOP_EVERY gelombang, permainan berhenti sampai ditutup. ----
  function drawShop() {
    const q = S.shop; $('shop').hidden = !q;
    if (!q) return;
    put('sgold', S.gold + ' gold'); put('snote', `Wave ${q.wave} is over. Buffs last for the whole game, and you can buy as many as you can afford.`);
    $('slist').replaceChildren(...q.list.map(id => {
      const b = BUFFS[id], sold = q.sold.includes(id), n = el('button', 'offer' + (sold ? ' own' : '')), e = ELEMENTS[b.el];
      const tag = el('i', '', e ? e.name : b.summon ? 'Summons' : 'Team'); tag.style.background = e ? e.col : '';
      n.disabled = sold || S.gold < q.price;
      n.append(tag, el('b', '', b.name), el('span', '', b.text), el('strong', '', sold ? 'Bought' : S.gold < q.price ? `${q.price} gold, not enough` : `Buy for ${q.price} gold`));
      n.onclick = () => { if (Sim.buyBuff(S, id)) { save(); drawShop(); $('sclose').focus(); } };
      return n;
    }));
    const own = (S.buffs || []).map(id => BUFFS[id].name); $('sowned').hidden = !own.length; put('sowned', 'Owned: ' + own.join(', '));
  }
  $('sclose').onclick = () => { Sim.closeShop(S); drawShop(); save(); };
  $('tclose').onclick = closeTree;
  $('sell').onclick = () => { Sim.sell(S, ui.sel); ui.sel = 0; ui.moving = false; save(); };
  $('move').onclick = () => { ui.moving = !ui.moving; };
  $('close').onclick = () => { ui.sel = 0; ui.moving = false; };

  const point = ev => { const b = cv.getBoundingClientRect(); return { x: (ev.clientX - b.left - ox) / scale, y: (ev.clientY - b.top - oy) / scale }; };
  // Tekan untuk melihat area gerak, geser untuk menyesuaikan, lepas untuk memasang.
  // Karakter yang sudah terpasang bisa langsung diseret ke pos baru; ketukan tanpa menyeret hanya memilihnya.
  let grab = null; // { px, py: titik tekan di layar, dx, dy: jarak dari jari ke kaki karakter, on: sudah mulai diseret }
  cv.addEventListener('pointerdown', ev => {
    if (paused || over) return;
    if (ui.place || ui.moving) { ui.at = point(ev); cv.setPointerCapture(ev.pointerId); return; }
    const p = point(ev); pick(p);
    const h = hero();
    if (h) { grab = { px: ev.clientX, py: ev.clientY, dx: (h.ko ? h.px : h.x) - p.x, dy: (h.ko ? h.py : h.y) - p.y, on: false }; cv.setPointerCapture(ev.pointerId); }
  });
  const held = ev => { const p = point(ev); return { x: p.x + grab.dx, y: p.y + grab.dy }; };
  cv.addEventListener('pointermove', ev => {
    if (grab && !grab.on && Math.hypot(ev.clientX - grab.px, ev.clientY - grab.py) > 10) {
      if (paused || over || !hero()) grab = null;
      else { grab.on = ui.moving = true; note = ''; }
    }
    if (grab) { if (grab.on) ui.at = held(ev); } else if (ui.at) ui.at = point(ev);
  });
  const letGo = () => { if (grab && grab.on) ui.moving = false; grab = null; ui.at = null; };
  cv.addEventListener('pointercancel', letGo);
  cv.addEventListener('pointerup', ev => {
    if (grab) {
      const at = grab.on && held(ev);
      letGo();
      if (at && !paused && !over && hero()) { if (Sim.movePost(S, ui.sel, at.x, at.y)) save(); else say(badSpot(hero().type)); }
      return;
    }
    if (!ui.at) return;
    ui.at = null;
    if (paused || over) return;
    const { x, y } = point(ev);
    if (ui.place) {
      const made = Sim.buy(S, ui.place, x, y);
      if (made) { ui.place = null; ui.sel = made.id; save(); openTree(); }
      else say(S.gold < HEROES[ui.place].cost ? 'Not enough gold.' : badSpot(ui.place));
      return;
    }
    if (ui.moving) {
      if (Sim.movePost(S, ui.sel, x, y)) { ui.moving = false; save(); } else say(badSpot(hero().type));
    }
  });
  function pick({ x, y }) {
    let near = null, nd = 48;
    for (const h of S.heroes) { const d = h.ko ? Math.hypot(h.px - x, h.py - y) : Math.hypot(h.x - x, h.y - 22 - y); if (d < nd) { nd = d; near = h; } }
    ui.sel = near ? near.id : 0;
  }

  const num = (n, d) => n.toFixed(d);
  // Angka tempur saat ini: hijau kalau sedang terbantu buff, merah kalau terkena debuff.
  function battle(h) {
    const d = Sim.def(h), crit = Sim.plus(h, 'crit'), dodge = Sim.plus(h, 'dodge'), atk = Sim.mult(h, 'atk'), aspd = Sim.mult(h, 'aspd'), taken = d.taken * Sim.mult(h, 'taken');
    const set = (id, s, m) => { put(id, s); $(id).className = Math.abs(m) < 0.001 ? '' : m > 0 ? 'good' : 'bad'; };
    set('satk', 'Atk ' + Math.round(d.dmg * atk), atk - 1);
    set('saspd', 'Aspd ' + num(d.aspd * aspd, 2), aspd - 1);
    set('scrit', `Crit ${Math.round((d.crit + crit) * 100)}% x${num(d.critDmg + Sim.plus(h, 'critDmg'), 1)}`, crit);
    set('sdodge', `Dodge ${Math.round((d.dodge + dodge) * 100)}%`, dodge);
    set('staken', Math.abs(taken - 1) < 0.001 ? '' : `Dmg taken ${Math.round(taken * 100)}%`, 1 - taken);
    const gate = Sim.gateCost(h, S); // tampil hanya kalau ada skill atau buff yang mengubahnya
    set('sgate', Math.abs(gate - 1) < 0.001 ? '' : `Gate cost ${Math.round(gate * 100)}%`, 1 - gate);
  }
  // Skill aktif karakter ini: sisa cooldown, atau hitungan menuju pemicunya.
  function skillRow(h) {
    const list = Sim.skillStatus(h), box = $('hskills'); box.hidden = !list.length;
    while (box.children.length > list.length) box.lastChild.remove();
    list.forEach((s, i) => {
      const e = box.children[i] || box.appendChild(el('span', 'chip')), part = s.total ? 1 - s.left / s.total : s.count / s.every;
      const text = s.name + ' ' + (s.total ? (s.left > 0 ? Math.ceil(s.left) + 's' : 'ready') : `${Math.floor(s.count)}/${s.every}`);
      if (e.textContent !== text) e.textContent = text;
      e.style.setProperty('--p', Math.round(part * 100) + '%'); e.classList.toggle('on', part >= 1);
    });
  }
  // Tracker: dmg diberikan, dmg diterima, dan penyembuhan tiap karakter. Batang dibandingkan dengan yang tertinggi di kolomnya.
  $('stats').onclick = () => { const open = $('tally').hidden; $('tally').hidden = !open; $('stats').setAttribute('aria-expanded', open); };
  const short = n => n < 1e4 ? String(Math.round(n)) : n < 1e6 ? (n / 1e3).toFixed(1) + 'k' : (n / 1e6).toFixed(1) + 'M';
  function tally() {
    if ($('tally').hidden) return;
    const body = $('tally').tBodies[0], keys = ['dealt', 'taken', 'healed'], of = (h, k) => (h.tally ? h.tally[k] : 0), top = keys.map(k => Math.max(1, ...S.heroes.map(h => of(h, k))));
    while (body.rows.length > S.heroes.length) body.lastChild.remove();
    S.heroes.forEach((h, i) => {
      let row = body.rows[i];
      if (!row) { row = body.insertRow(); const th = el('th'); th.scope = 'row'; row.append(th, el('td'), el('td'), el('td')); }
      const set = (c, text) => { if (c.textContent !== text) c.textContent = text; };
      set(row.cells[0], h.sub ? Sim.tree(h).name : HEROES[h.type].name);
      keys.forEach((k, j) => { const c = row.cells[j + 1]; set(c, short(of(h, k))); c.style.setProperty('--p', Math.round(of(h, k) / top[j] * 100) + '%'); });
    });
  }
  const reachText = (t, d = HEROES[t]) => d.range ? 'attack range ' + Math.round(d.range) : HEROES[t].advance === Infinity ? 'engages at ' + HEROES[t].engage : 'advance limit ' + HEROES[t].advance;
  function hud() {
    put('base', Math.ceil(S.base)); $('base').classList.toggle('low', S.base < Sim.GATE_HP * .25); put('gold', S.gold); put('wave', S.wave + '/' + WAVES.length); put('timer', S.wave && choosing() ? 'On hold' : S.hold && Sim.bossAlive(S) ? 'Boss' : S.next > 0 ? `Next ${Math.ceil(S.next)}s` : 'Wave'); $('timer').classList.toggle('soon', S.hold > 0 || S.next > 0 && S.next <= 5); put('speed', speed + 'x');
    const h = hero(), prep = S.phase === 'prep'; tally();
    $('detail').hidden = !h || !!ui.place; $('cards').hidden = !$('detail').hidden;
    if (h) {
      put('hname', h.sub ? Sim.tree(h).name : HEROES[h.type].name); put('hact', h.act); put('hrule', HEROES[h.type].skill); battle(h); skillRow(h);
      put('hstat', `HP ${Math.ceil(h.hp)}/${h.maxHp}, aggro ${Sim.pulledBy(S, h)}/${Sim.pullMax(h)}, ${reachText(h.type, Sim.def(h))}${Sim.def(h).targets > 1 ? `, ${Sim.def(h).targets} targets` : ''}`);
      put('up', h.sub ? 'Skill tree' : 'Pick subclass');
      put('sell', `Sell ${Sim.sellValue(h)}`); put('move', ui.moving ? 'Cancel' : 'Move post');
    }
    document.querySelectorAll('.card').forEach(b => {
      b.classList.toggle('poor', S.gold < HEROES[b.dataset.type].cost || S.heroes.length >= Sim.MAX_HEROES || Sim.classFull(S, b.dataset.type) || (Sim.isRange(b.dataset.type) && !Sim.freeSlots(S).length));
      b.setAttribute('aria-pressed', ui.place === b.dataset.type);
    });
    $('start').hidden = !prep || !!ui.place || ui.moving || paused;
    put('start', 'Start wave ' + (S.wave + 1));
    let hint = noteT > 0 ? note : '';
    if (!hint && ui.place) hint = `${HEROES[ui.place].name}: ${HEROES[ui.place].rule} HP ${HEROES[ui.place].hp}, aggro ${HEROES[ui.place].pull}, ${reachText(ui.place)}. ${HEROES[ui.place].range ? 'Pick a platform.' : 'Press the field, drag, then release to deploy.'}`;
    else if (!hint && ui.moving) hint = grab ? 'Release to set the new post.' : Sim.isRange(h.type) ? 'Pick another empty platform.' : 'Press the field, drag to a new post, then release.';
    else if (!hint && prep) {
      const n = {}; for (const [t, k] of WAVES[S.wave]) n[t] = (n[t] || 0) + k;
      if (!S.heroes.length && S.gold >= Sim.COST) hint = `Pick a class below to deploy your first character. Each costs ${Sim.COST} gold.`;
      else hint = 'Next: ' + Object.entries(n).map(([t, k]) => `${k} ${ENEMIES[t].name}`).join(', ') + `. Team ${S.heroes.length}/${Sim.MAX_HEROES}.` + (S.heroes.length && !S.wave ? ` After this, a new wave enters every ${Sim.WAVE_TIME}s, except after a boss: it has to fall first.` : '') + (S.heroes.some(h => !h.sub) ? ' Tap a character marked ? to pick its subclass.' : S.heroes.length ? ' Drag a character to move its post.' : '');
    }
    put('hint', hint);
  }

  let last = 0, acc = 0, seenWave = 0; // seenWave: gelombang yang tipnya sudah ditampilkan
  // Permainan dan hitungan gelombang berhenti selama pemain memasang atau memindahkan karakter (layar sub class dan skill: menu).
  const choosing = () => !!ui.place || ui.moving;
  function tick(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (!paused && !over && !menu) noteT -= dt;
    if (!paused && !over && !menu && !choosing()) {
      acc += dt * speed;
      while (acc >= 1 / 60 && !S.shop) { const was = S.phase, wave = S.wave; Sim.step(S, 1 / 60); acc -= 1 / 60; if (was !== S.phase || wave !== S.wave) save(); }
      if (S.wave !== seenWave) { seenWave = S.wave; const t = S.wave && newTip(S.wave); if (t) say(t, 7); else if (S.wave % Sim.SHOP_EVERY === Sim.SHOP_EVERY - 1 && S.wave < WAVES.length - 2) say(`The buff shop opens after wave ${S.wave + 1}. Save some gold for it.`, 7); }
      if (S.shop && $('shop').hidden) drawShop();
      const down = !S.told && S.heroes.find(h => h.ko);
      if (down) { S.told = true; say(`The ${HEROES[down.type].name} is down. Gate HP refills its HP, then it returns.`, 6); }
      if (S.phase === 'won' || S.phase === 'lost') {
        over = true; ui.sel = 0; ui.place = null; ui.moving = false; noteT = 0;
        S.phase === 'won' ? dialog('The gate stands!', `You held all ${WAVES.length} waves. Gate HP ${Math.ceil(S.base)} of ${Sim.GATE_HP}, ${S.kills} enemies defeated.`, 'Play again')
          : dialog('The gate has fallen', `You made it to wave ${S.wave}. ${S.kills} enemies defeated.`, 'Try again');
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);
    Render.frame(ctx, S, ui); hud();
    requestAnimationFrame(tick);
  }

  // Permainan yang sedang berjalan tetap lanjut saat halaman artifact diperbarui.
  const hot = window.claude?.hot;
  function boot(d) { S = d?.S || load(); if (!S) reset(); const old = S.v < 5, had = S.heroes.filter(h => h.sub); Sim.refresh(S); const lost = had.find(h => !h.sub); if (lost) say(`The ${HEROES[lost.type].name} has new subclasses. Your skill gold was refunded, so pick again.`, 8); if (old) say('Subclasses are here. Your skill gold was refunded, so pick a subclass for each character.', 8); if (d?.S) speed = d.speed; seenWave = S.wave; if (S.wave) pause(); drawShop(); resize(); requestAnimationFrame(tick); }
  hot?.snapshot?.(() => ({ S, speed }));
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
  window.__game = { get S() { return S; }, ui };
})();
