// Tampilan, sentuhan, simpanan, dan putaran waktu.
(() => {
  const D = Data, G = Game, $ = id => document.getElementById(id), KEY = 'jejak-lentera', app = window.Android; // Android = jembatan APK, boleh tidak ada
  let hudT = 0, S = null, B = null, tab = 'kemah', stats = null, speed = 1, dirty = true, last = 0, saveT = 0, uiT = 0, pressing = false, sheet = null, wait = 0, frame = '', hi = 0, sub = '', moving = -1, prev = null, draft = null, sel = 0, extra = typeof Percobaan !== 'undefined' ? Percobaan : null, haul = null, next = 0; // sel = tahap yang dipilih di Campaign, haul = hasil peti selama penjelajahan ini, next = hitung mundur ke tahap berikutnya
  // hi = tokoh yang sedang dilihat, sub = 'gear' di tab Team, moving = posisi formasi yang dipilih

  // ---- Tulisan
  const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
  function fmt(v) { v = Math.floor(v); if (v < 10000) return v.toLocaleString('en-US'); let i = 0; while (v >= 1000 && i < UNITS.length - 1) { v /= 1000; i++; } return (v < 100 ? (Math.floor(v * 10) / 10).toString() : Math.floor(v)) + UNITS[i]; }
  const pct = v => (v * 100).toFixed(v < .1 ? 1 : 0).replace('.0', '') + '%';
  const span = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} h ${m} min` : m ? `${m} min` : `${s} sec`; };
  const ic = (n, col) => `<img src="${Sprites.icon(n, col)}" alt="${D.RES[n] || ''}">`;
  const own = k => k.pas ? 'p_' + k.id : k.id + 2, sic = k => ic(Sprites.has(own(k)) ? own(k) : k.art || k.icon, k.col), el = e => `<span class="tag">${ic(Sprites.has(e) ? e : D.ELEM[e].icon, D.ELEM[e].col)}${D.ELEM[e].name}</span>`;
  const resList = r => '<div class="res">' + Object.keys(r).filter(k => D.RES[k] && k !== 'items' && r[k] >= 1).map(k => `<span>${ic(k)}${fmt(r[k])}</span>`).join('') + '</div>';
  const cost = c => '<span class="stack">' + Object.keys(c).filter(k => c[k]).map(k => `<span class="cost ${S.res[k] < c[k] ? 'short' : ''}">${ic(k)}${fmt(c[k])}</span>`).join('') + '</span>';
  const act = (d, v, label, o = '') => `<button data-do="${d}" data-v="${v}" ${o}>${label}</button>`;
  const stars = n => n > 5 ? `★${n}` : '★'.repeat(n);
  const H = () => S.heroes[hi], face = h => Sprites.portrait(h), upg = lv => lv < S.level + 10;
  // Senjata dan tangan kiri mengikuti jalur kelas pemakainya: pedang dan perisai, atau tongkat dan kitab.
  const kind = (h = H()) => G.lineOf(h.cls);
  const slotIcon = (k, h) => k === 'senjata' ? kind(h) === 'pedang' ? 'sword' : 'staff' : k === 'kiri' && kind(h) !== 'pedang' ? 'book' : k, gearIcon = (g, h) => slotIcon(g.slot, h);
  const gearName = (g, h) => { const n = D.GEAR[g.slot].names; return (Array.isArray(n) ? n : n[kind(h)])[g.r]; };
  const kw = k => `<button class="kw" data-do="open" data-v="word:${k}">${D.STATUS[k].name}</button>`;
  const who = () => `<div class="who">${S.heroes.map((h, i) => `<button data-do="hero" data-v="${i}" aria-pressed="${i === hi}"><img src="${face(h)}" alt="">${esc(h.name)}</button>`).join('')}</div>`;
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let toastT; function toast(t) { $('toast').textContent = t; $('toast').className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').className = ''; }, 2200); }

  // ---- Suara pendek dari osilator
  let ac; function beep(notes) { if (!S || !S.opt.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .07; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.035, t); g.gain.exponentialRampToValueAtTime(.0001, t + .12); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .13); }); } catch (e) { /* tanpa suara */ } }
  const TAP = [440], GOOD = [523, 659, 784], WOW = [523, 659, 784, 1047, 1319];

  // ---- Simpanan. Di APK juga ditulis ke berkas aplikasi, jadi tidak bergantung pada penyimpanan WebView saja.
  function save() { if (!S) return; note(); G.accrue(S, Date.now()); const t = JSON.stringify(S); try { localStorage.setItem(KEY, t); } catch (e) { /* penuh atau dilarang */ } if (app && app.save) app.save(t); }
  function read() {
    let t = null; try { t = localStorage.getItem(KEY); } catch (e) { /* dilarang */ } const f = app && app.load ? app.load() : null, list = [t, f].filter(Boolean).map(x => { try { return G.load(x, Date.now()); } catch (e) { return null; } }).filter(Boolean); const best = list.sort((a, b) => b.playSec - a.playSec)[0] || null;
    // Simpanan satu tokoh dicadangkan dulu sebelum diubah menjadi tim.
    if (best && best.joined) try { const old = [t, f].filter(Boolean).filter(x => JSON.parse(x).v === 1).sort((a, b) => JSON.parse(b).playSec - JSON.parse(a).playSec)[0]; if (old && !localStorage.getItem(KEY + '-v1')) localStorage.setItem(KEY + '-v1', old); } catch (e) { /* penuh atau dilarang */ }
    return best; }
  const pack = t => btoa(unescape(encodeURIComponent(t))), encode = () => pack(JSON.stringify(S)), decode = t => G.load(decodeURIComponent(escape(atob(t.trim()))), Date.now());

  // ---- Pertarungan
  const onMap = () => !!B && tab === 'arena', isStage = () => !!B && B.mode.type === 'stage';
  function note() { if (isStage() && B.phase === 'walk') S.run = Battle.place(B); } // tempat terakhir di tahap ini
  function enter(mode) {
    note(); const old = mode.type === 'stage' && S.run && S.run.n === mode.n ? S.run : null; if (mode.type === 'stage') { sel = S.stage = mode.n; S.run = null; }
    B = old ? Battle.resume(S, old) : Battle.start(S, mode); B.auto = mode.type !== 'stage' || !!S.opt.auto; wait = 0; next = 0; haul = {}; if (sheet) shut(); DO.tab('arena'); render(); Scene.size(); hud();
  }
  function leave(to = 'arena') { note(); B = null; next = 0; DO.tab(to); render(); }
  function changed() { stats = null; if (B && B.phase !== 'lost' && B.phase !== 'won') Battle.refresh(S, B); dirty = true; }
  function levelUp(n) { if (!n) return; changed(); beep(WOW); if (S.heroes.some(h => { const c = G.classChoices(S, h); return c.up.length && S.level >= c.need && S.level - n < c.need; })) toast(`Level ${S.level}! Your heroes can pick new classes`); else if ([...D.SLOT_LEVEL, ...D.PASSIVE_LEVEL].some(l => l > S.level - n && l <= S.level)) toast(`Level ${S.level}! New skill slot unlocked`); }
  const gather = r => { for (const k in r) haul[k] = k === 'items' ? [...(haul.items || []), ...r.items] : (haul[k] || 0) + r[k]; };
  const FOUND = { kayu: 'Wooden chest', emas: 'Golden chest', bijih: 'Ore', kayubakar: 'Wood', esensi: 'Essence flower' };
  function found(e) {
    if (e.k === 'kuil') { beep(GOOD); toast('Lantern shrine: the team recovers 30% HP'); return; } const r = G.openChest(S, B.n, e.k); if (!r) return; beep(GOOD); gather(r);
    toast(FOUND[e.k] + ': ' + Object.keys(r).map(k => k === 'items' ? `${D.RARITY[r.items[0].r].name} ${D.GEAR[r.items[0].slot].name.toLowerCase()}` : `+${fmt(r[k])} ${D.RES[k].toLowerCase()}`).join(', '));
  }
  const three = n => `<span class="stars">${[1, 2, 4].map(b => `<i class="${G.note(S, n) & b ? 'on' : ''}">★</i>`).join('')}</span>`, GOALS = [[1, 'Reach the exit'], [2, 'Open both chests'], [4, 'No hero falls']];
  function ended() {
    const m = B.mode, won = B.phase === 'won', late = B.late; dirty = true;
    if (m.type === 'stage') {
      S.run = null; const n = m.n; if (!won) { B.done = 1; open({ must: true, html: () => `<h2>${late ? 'Out of rounds' : 'Defeated'}</h2><p>The stage starts again from the entrance. Chests you opened stay yours.</p><p>Upgrade gear slots, skills or the Cart in Camp to get stronger.</p><div class="acts">${act('go', n, 'Try again')}${act('leave', '', 'Campaign', 'class="calm"')}</div>` }); save(); return; }
      const r = G.winStage(S, n, !B.fell); gather(r.r); beep(r.first ? WOW : GOOD); B.done = 1; next = B.auto ? 4 : 0;
      open({ must: true, html: () => `<h2>Stage ${n} cleared</h2><div class="goals">${GOALS.map(([b, t]) => `<div class="${G.note(S, n) & b ? 'on' : ''}"><i>★</i>${t}</div>`).join('')}</div>${resList(haul)}${haul.items ? items(haul.items) : ''}${r.first && n % D.PER_REGION === 0 ? `<p style="margin-top:12px">New region unlocked: ${Battle.regionOf(n + 1).name}</p>` : ''}<div class="acts">${act('go', n + 1, next ? `Next stage (${Math.ceil(next)})` : 'Next stage')}${act('leave', '', 'Campaign', 'class="calm"')}</div>` });
    } else { B = null; DO.tab('jelajah'); if (m.type === 'trial') { if (won) reward(D.TRIALS[m.key].name + ' level ' + m.lv, G.payTrial(S, m.key, m.lv)); else toast('Trial failed. No entry was used'); } else if (won) reward('Tower floor ' + m.f, G.winTower(S)); else toast('Floor ' + m.f + ' not cleared yet'); render(); }
    save();
  }
  function reward(title, r) { if (!r) return; beep(GOOD); open({ html: () => `<h2>${title}</h2><p>You received</p>${resList(r)}${r.items ? items(r.items) : ''}<div class="acts">${act('close', '', 'Continue')}</div>` }); }
  const items = list => '<div class="grid" style="margin-top:12px">' + list.slice().sort((a, b) => b.r - a.r || b.il - a.il).slice(0, 12).map(g => `<div class="tile" style="--r:${D.RARITY[g.r].col}">${ic(gearIcon(g), D.RARITY[g.r].col)}${D.RARITY[g.r].name}<small>Lv ${g.il}</small></div>`).join('') + '</div>';

  // ---- Panel
  const TABS = { kemah: ['Camp', 'tent'], arena: ['Campaign', 'map'], karakter: ['Team', 'helm'], skill: ['Skills', 'book'], jelajah: ['Trials', 'tower'], hewan: ['Pets', 'paw'] };
  const dots = () => ({ kemah: S.afk.sec >= G.capHours(S) * 1800 || ['cart', 'tent'].some(k => G.can(S, G.buildCost(S, k))), karakter: S.heroes.some(h => G.canAdvance(S, h) || G.better(S, h)) || Object.keys(D.GEAR).some(k => S.gearLv[k] < S.level + 10 && G.can(S, G.gearCost(S.gearLv[k]))),
    skill: S.res.ticket >= 1 || S.slotLv.some((lv, i) => i < G.openSlots(S) && lv < S.level + 10 && G.can(S, G.slotCost(lv))) || S.pasLv.some((lv, i) => i < G.openPas(S) && lv < S.level + 10 && G.can(S, G.slotCost(lv))), jelajah: Object.keys(D.TRIALS).some(k => S.level >= D.TRIALS[k].level && G.trialLeft(S, k) > 0), hewan: S.level >= D.PET_LEVEL && S.res.egg > 0 });
  const PANEL = {
    arena() {
      if (B) return ''; const top = G.topStage(S); if (!sel || sel > top) sel = Math.min(top, S.run ? S.run.n : S.best + 1); const per = D.PER_REGION, ch = Math.floor((sel - 1) / per), n0 = ch * per, reg = Battle.regionOf(sel), w = Battle.wavesOf({ type: 'stage', n: sel }).waves, kinds = [...new Set(w.flat().map(x => x.k))], bits = G.note(S, sel), run = S.run && S.run.n === sel, left = G.QUICK - S.quick, cleared = !!(bits & 1);
      const total = Array.from({ length: per }, (_, i) => G.stars(S, n0 + i + 1)).reduce((a, b) => a + b, 0), bg = Sprites.toon('bg.' + reg.hue);
      return `<div class="chapter"${bg ? ` style="background-image:linear-gradient(#1b143000,#1b1430c0),url(${Sprites.url(bg)})"` : ''}><button class="calm" data-do="chapter" data-v="${ch - 1}" aria-label="Previous chapter" ${ch ? '' : 'disabled'}>◀</button><div><h2>${reg.name}</h2><p>Chapter ${ch + 1}, ${total}/${per * 3} stars</p></div><img src="${Sprites.url(Sprites.foe(reg.boss, reg.hue, 2).img)}" alt="${reg.bossName}"><button class="calm" data-do="chapter" data-v="${ch + 1}" aria-label="Next chapter" ${(ch + 1) * per < top ? '' : 'disabled'}>▶</button></div>
        <div class="stages">${Array.from({ length: per }, (_, i) => n0 + i + 1).map(n => `<button data-do="stage" data-v="${n}" aria-pressed="${n === sel}" class="${n % per === 0 ? 'boss' : n % 5 === 0 ? 'mid' : ''} ${n === S.best + 1 ? 'new' : ''}" ${n > top ? 'disabled' : ''}>${n > top ? ic('lock') : `<b>${n}</b>`}${three(n)}</button>`).join('')}</div>
        <div class="box"><div class="row between"><h3>${reg.name} ${sel}${sel % per === 0 ? ': ' + reg.bossName : sel % 5 === 0 ? ': mini-boss' : ''}</h3>${act('open', 'enemies', 'Enemies', 'class="calm"')}</div>
          <div class="row foes">${kinds.map(k => `<img src="${Sprites.url(Sprites.foe(k, reg.hue, 0).img)}" alt="${D.FOES[k].name}">`).join('')}<span class="grow"></span><span class="loot2">${[['kayu', 8], ['emas', 16]].map(([k, b]) => { const im = Sprites.toon('obj.' + k + (bits & b ? '2' : '')); return im ? `<img class="${bits & b ? 'got' : ''}" src="${Sprites.url(im)}" alt="${FOUND[k]} ${bits & b ? 'opened' : 'closed'}">` : ''; }).join('')}</span></div>
          <div class="goals">${GOALS.map(([b, t]) => `<div class="${bits & b ? 'on' : ''}"><i>★</i>${t}</div>`).join('')}</div>
          <div class="acts ${cleared || run ? 'two' : ''}">${act('go', sel, run ? 'Continue' : 'Explore')}${run ? act('fresh', sel, 'Start over', 'class="calm"') : cleared ? act('quick', sel, 'Quick Explore', `class="calm" ${left > 0 ? '' : 'disabled'}`) : ''}</div>${cleared ? `<p style="margin-top:8px">Quick Explore finishes a cleared stage at once. ${left} left today.</p>` : ''}</div>`;
    },
    kemah() {
      const cap = G.capHours(S) * 3600, r = G.rates(S), loot = S.afk.loot, full = S.afk.sec >= cap - 1;
      const build = (k, name, icon, now, next) => { const c = G.buildCost(S, k), ok = G.can(S, c); return `<div class="box row"><img class="big" src="${Sprites.icon(icon)}" alt=""><div class="grow"><h3>${name} level ${S[k]}</h3><p>${now}</p><p class="up">${next}</p></div>${act('build', k, cost(c), ok ? '' : 'disabled')}</div>`; };
      const cartNext = S.cart === 2 ? 'Next: starts collecting ore and essence' : S.cart === 4 ? 'Next: starts collecting gear' : 'Next: collects more';
      return `<div class="box loot"><div class="row between"><h3>${full ? 'Cart full' : 'Cart contents'}</h3><span>${span(S.afk.sec)} of ${G.capHours(S)} h</span></div>
        <div class="meter"><i style="width:${Math.min(100, S.afk.sec / cap * 100)}%"></i></div>${Object.keys(loot).some(k => loot[k] >= 1) ? resList(loot) : '<p>The cart keeps filling, even while the game is closed.</p>'}
        <p class="note" style="margin-top:8px">${fmt(G.SUMMON.gem)} gems and ${G.SUMMON.ticket} scrolls per day, enough for 20 summons. Both add up for ${G.SUMMON.hours} h, even when the cart is full.</p>
        <div class="acts">${act('claim', '', 'Claim all', S.afk.sec < 60 ? 'disabled' : '')}</div></div>
        <h2>Buildings</h2>
        ${build('cart', 'Cart', 'cart', `${fmt(r.gold)} gold and ${fmt(r.wood)} wood per hour`, cartNext)}
        ${build('tent', 'Tent', 'tent', `${fmt(r.exp)} EXP per hour, holds ${G.capHours(S)} h`, G.capHours(S) < D.T.maxOffline ? 'Next: +1 h and +10% EXP' : 'Next: +10% EXP')}
        ${extra ? extra.box(act) : ''}<h2>Supplies</h2><div class="box">${resList({ wood: S.res.wood, stone: S.res.stone, ore: S.res.ore, ess: S.res.ess, ticket: S.res.ticket, egg: S.res.egg })}</div>`;
    },
    karakter() {
      if (sub === 'gear') return gearPage();
      const at = [0, 1, 2].map(p => S.heroes.findIndex(h => h.pos === p));
      return `<div class="row between"><h2>Your team</h2>${act('teamBest', '', 'Equip best')}</div>
        ${S.heroes.map((h, i) => { const adv = G.canAdvance(S, h), ids = [...h.slots, ...h.pas]; return `<div class="box hero"><img src="${face(h)}" alt=""><div><h3>${esc(h.name)}</h3><p>${D.CLASSES[h.cls].name}, Power ${fmt(G.power(S, h))}</p><div class="mini">${ids.map(id => id ? sic(D.SKILLS[id]) : '<span></span>').join('')}</div></div>
          <div class="quick" style="grid-column:1/3;margin-top:7px">${act('look', i, 'Look', 'class="calm"')}${act('pick', i, 'Class' + (adv ? '<em></em>' : ''), adv ? '' : 'class="calm"')}${act('skills', i, 'Skills', 'class="calm"')}${act('gear', i, 'Gear' + (G.better(S, h) ? '<em></em>' : ''), 'class="calm"')}</div></div>`; }).join('')}
        <h2>Formation</h2><p>${moving < 0 ? 'Tap two positions to swap them. Enemies attack the nearest hero.' : 'Now tap the position to swap with.'}</p>
        <div class="form3">${at.map((i, p) => `<button data-do="form" data-v="${p}" aria-pressed="${moving === p}">${['Front', 'Middle', 'Back'][p]}<img src="${face(S.heroes[i])}" alt=""><small>${esc(S.heroes[i].name)}</small></button>`).join('')}</div>`;
    },
    skill() {
      const h = H(), open = G.openSlots(S), pool = G.pool(h), c1 = G.pullCost(S, 1), c10 = G.pullCost(S, 10);
      const row = pas => { const ids = pas ? h.pas : h.slots, lvs = pas ? S.pasLv : S.slotLv, n = pas ? G.openPas(S) : open, need = pas ? D.PASSIVE_LEVEL : D.SLOT_LEVEL; return `<div class="grid four">${ids.map((id, i) => i >= n ? `<div class="tile off">${ic('lock')}<small>Level ${need[i]}</small></div>` : `<button class="tile" data-do="open" data-v="${pas ? 'pslot' : 'sslot'}:${i}" style="--r:${id ? D.SKILLS[id].col : '#5a4c96'}">${lvs[i] < S.level + 10 && G.can(S, G.slotCost(lvs[i])) ? '<span class="new">+</span>' : ''}${id ? sic(D.SKILLS[id]) : ic('book', '#6b5fa0')}<small>Slot +${lvs[i]}</small></button>`).join('')}</div>`; };
      return `${who()}<h2>Techniques</h2><p>Cast from left to right as soon as they are off cooldown. Slot upgrades are shared by all three heroes.</p>${row(false)}<h2>Charms</h2>${row(true)}
        <div class="acts two" style="margin:0 0 4px">${act('autoSkills', '', 'Auto arrange', 'class="calm"')}${act('open', 'odds', 'See odds', 'class="calm"')}</div>
        <h2>Summon skills</h2><p>Results come from ${esc(h.name)}'s class line (${D.CLASSES[h.cls].name}), and the whole team can share them. Duplicates raise the star rank. Every 10th summon is a skill from the highest class.</p>
        <div class="acts two" style="margin:0">${act('pull', 1, `1 time ${cost(c1)}`, S.res.gem >= c1.gem ? '' : 'disabled')}${act('pull', 10, `10 times ${cost(c10)}`, S.res.gem >= c10.gem ? '' : 'disabled')}</div>
        <h2>Collection ${pool.filter(id => S.skills[id]).length}/${pool.length}</h2><p>Each star adds 0.8% ATK, 1% DMG with its element and 0.5% resistance to it, equipped or not.</p>
        <div class="grid">${pool.map(id => { const k = D.SKILLS[id], o = S.skills[id]; return `<button class="tile ${o ? '' : 'off'} ${h.slots.includes(id) || h.pas.includes(id) ? 'on' : ''}" data-do="open" data-v="skill:${id}" style="--r:${k.col}"><span class="users">${S.heroes.filter(x => x.slots.includes(id) || x.pas.includes(id)).map(x => `<img src="${face(x)}" alt="${esc(x.name)}">`).join('')}</span>${sic(k)}${k.name}<small>${k.pas ? 'Charm' : D.ELEM[k.el].name}</small><small>${o ? stars(o.star) : 'Not owned'}</small></button>`; }).join('')}</div>`;
    },
    jelajah() {
      const lock = S.level < D.TOWER_LEVEL, f = S.tower + 1;
      return `<h2>Dusk Tower</h2><div class="box row"><img class="big" src="${Sprites.icon('tower')}" alt=""><div class="grow"><h3>${lock ? 'Unlocks at level ' + D.TOWER_LEVEL : 'Floor ' + f}</h3><p>Equal to stage ${G.towerStage(f)}, unlimited tries</p>${resList(G.towerReward(f))}</div>${act('tower', '', 'Climb', lock ? 'disabled' : '')}</div>
        <h2>Daily trials</h2><p>Two free entries per trial. A loss does not use one. Entries reset when the date on your phone changes.</p>
        ${Object.keys(D.TRIALS).map(k => { const d = D.TRIALS[k], shut = S.level < d.level, t = S.trials[k] || { best: 0, used: 0 }, left = 2 + (S.extra[k] || 0) - t.used, nb = S.extra[k] || 0, lv = t.best + 1;
          return `<div class="box"><div class="row"><img class="big" src="${Sprites.icon(d.give)}" alt=""><div class="grow"><h3>${d.name}</h3><p>${d.desc}. ${shut ? 'Unlocks at level ' + d.level : left + (left === 1 ? ' entry left' : ' entries left')}</p>${shut ? '' : resList(G.trialReward(S, k, lv))}</div></div>${k === 'sarang' && !shut ? `<p style="margin-top:8px">Gear slot to hunt</p><div class="chips" style="margin-top:4px">${['', ...Object.keys(D.GEAR)].map(x => act('hunt', x, x ? D.GEAR[x].name : 'Any', (S.hunt || '') === x ? '' : 'class="calm"')).join('')}</div>` : ''}${shut ? '' : left > 0 ? `<div class="acts two">${act('trial', k, 'Fight level ' + lv)}${act('sweep', k, t.best ? 'Sweep level ' + t.best : 'Sweep', `class="calm" ${t.best ? '' : 'disabled'}`)}</div>` : nb < G.EXTRA.length ? `<div class="acts">${act('entry', k, 'Buy 1 entry ' + cost({ gem: G.EXTRA[nb] }), S.res.gem >= G.EXTRA[nb] ? '' : 'disabled')}</div>` : '<p style="margin-top:8px">No entries left today.</p>'}</div>`; }).join('')}`;
    },
    hewan() {
      if (S.level < D.PET_LEVEL) return `<h2>Pets</h2><p>Unlocks at level ${D.PET_LEVEL}. Eggs from region bosses, the tower and daily quests are kept until then. Your eggs: ${S.res.egg}.</p>`;
      const n = Math.min(10, S.res.egg);
      return `<h2>Hatch eggs</h2><p>One pet joins the team in battle and stays near the front hero. The others still give 35% of their stat bonus.</p><div class="acts two" style="margin:0">${act('hatch', 1, `1 egg`, S.res.egg ? '' : 'disabled')}${act('hatch', n, n > 1 ? `${n} eggs` : 'All eggs', n > 1 ? '' : 'disabled')}</div><p class="note" style="margin-top:8px">Eggs stored: ${S.res.egg}</p>
        <h2>Collection</h2><div class="grid slots">${Object.keys(D.PETS).map(id => { const p = D.PETS[id], o = S.pets[id]; return `<button class="tile ${o ? '' : 'off'} ${S.pet === id ? 'on' : ''}" data-do="${o ? 'pet' : 'none'}" data-v="${id}" style="--r:${D.RARITY[p.r].col}"><img style="width:auto;height:36px" src="${Sprites.url(Sprites.pet(id))}" alt="">${p.name}<small>${o ? stars(o.star) : D.RARITY[p.r].name}</small><small>${D.SUBS[p.stat].name} +${pct(p.v * (o ? G.starMult(o.star) : 1))}</small>${S.pet === id ? '<small class="up">In battle</small>' : ''}</button>`; }).join('')}</div>`;
    },
  };
  function gearPage() {
    const h = H(), a = stats, others = S.heroes.flatMap((o, i) => i === hi ? [] : Object.values(o.gear).map(g => ({ g, i }))), bag = [...S.bag.map(g => ({ g, i: -1 })), ...others].sort((x, y) => y.g.r - x.g.r || y.g.il - x.g.il);
    const st = (n, v) => `<span>${n}</span><b>${v}</b>`;
    return `${who()}<div class="row between"><h2>Gear</h2><div class="row" style="gap:6px">${act('team', '', 'Team', 'class="calm"')}${act('best', '', 'Equip best', G.better(S, h) ? '' : 'disabled')}</div></div>
      <p class="note">Slot upgrades are shared by all three heroes. Each item can be worn by one hero only.</p>
      <div class="grid slots">${Object.keys(D.GEAR).map(k => { const g = h.gear[k], up = upg(S.gearLv[k]) && G.can(S, G.gearCost(S.gearLv[k])); return `<button class="tile" data-do="open" data-v="slot:${k}" style="--r:${g ? D.RARITY[g.r].col : '#5a4c96'}">${up ? '<span class="new">+</span>' : ''}${ic(slotIcon(k), g ? D.RARITY[g.r].col : '#6b5fa0')}${g ? gearName(g) : 'Empty'}<small>Slot +${S.gearLv[k]}</small></button>`; }).join('')}</div>
      <div class="row between"><h2>Bag ${S.bag.length}/${D.T.bag}</h2>${act('meltAll', '', 'Melt weak items', `class="calm" ${S.bag.length ? '' : 'disabled'}`)}</div>
      ${bag.length ? `<div class="grid">${bag.map(({ g, i }) => `<button class="tile" data-do="open" data-v="${i < 0 ? 'gear:' + g.id : `worn:${i}:${g.slot}`}" style="--r:${D.RARITY[g.r].col}">${i >= 0 ? `<img class="wear" src="${face(S.heroes[i])}" alt="Worn by ${esc(S.heroes[i].name)}">` : bagBetter.has(g.id) ? '<span class="new">▲</span>' : ''}${g.lock ? `<img class="key" src="${Sprites.icon('lock')}" alt="Locked">` : ''}${ic(gearIcon(g), D.RARITY[g.r].col)}<small>Lv ${g.il}</small></button>`).join('')}</div>` : '<p class="note">Your bag is empty. Items drop from stages, the Lizard Nest trial and a level 5 Cart.</p>'}
      <h2>${esc(h.name)}'s stats</h2><div class="box dl">${[['ATK', fmt(a.atk)], ['HP', fmt(a.hp)], ['DEF', fmt(a.def)], ['SPD', fmt(a.spd)], ['Crit Rate', pct(a.crit)], ['Crit DMG', pct(a.critd)], ['Crit RES', pct(a.critres)], ['Accuracy', pct(a.acc)], ['Block Rate', pct(a.block)], ['Block Eff.', pct(a.beff)], ['Dodge', pct(a.dodge)], ['Lifesteal', pct(a.leech)], ['Tech. DMG', '+' + pct(a.skill)], ['DMG RES', pct(a.dres)], ['Elem. Mastery', '+' + pct(a.mast)], ['Phys. Mastery', '+' + pct(a.mastp)], ['Effect Hit', '+' + pct(a.eh)], ['Effect RES', '+' + pct(a.er)], ['Healing', '+' + pct(a.healb)]].map(x => st(...x)).join('')}</div>
      <div class="box"><h3>Elements</h3><div class="dl" style="grid-template-columns:1fr auto auto;margin-top:6px"><span></span><b>Affinity</b><b>RES</b>${Object.keys(a.aff).map(e => `<span>${el(e)}</span><b>+${pct(a.aff[e])}</b><b>${pct(a.resist[e])}</b>`).join('')}</div><p style="margin-top:6px">Both rise with the stars of skills of that element. Physical attacks use the average Affinity.</p></div>`;
  }
  let bagBetter = new Set();

  // ---- Lembar di atas layar
  function skillText(id) {
    const d = D.SKILLS[id], h = H(), pi = h.pas.indexOf(id), i = h.slots.indexOf(id), star = S.skills[id] ? G.starMult(S.skills[id].star) : 1, st = D.STATUS;
    if (d.pas) { const m = pi >= 0 ? G.pasMult(S, h, pi) : star, val = { ...d.add, ...d.trig, aff: d.aff && Object.values(d.aff)[0] }; return d.text.replace(/\{(\w+)\}/g, (_, k) => pct(val[k] * m)) + '.'; }
    const m = star * (i >= 0 ? 1 + .05 * S.slotLv[i] : 1), soft = 1 + (m - 1) * .25, t = [], turns = n => n + (n > 1 ? ' turns' : ' turn'), foes = { satu: '1 enemy', dekat: d.r ? `enemies within ${d.r} grids of the target` : 'enemies in a 3x3 area', diri: `enemies within ${d.r} ${d.r > 1 ? 'grids' : 'grid'} of the caster`, baris: 'all enemies in a line', semua: 'all enemies' }[d.area];
    const WORD = { atk: 'ATK', spd: 'SPD', def: 'DEF', boost: 'DMG Boost', crit: 'Crit Rate', acc: 'Accuracy' }, buffs = b => Object.keys(b).map(k => k === 'move' ? `Movement +${b[k]}` : k === 'reflect' ? `reflects ${pct(b[k])} of DMG taken while shielded` : k === 'siaga' ? `counters adjacent attackers for ${pct(b[k])} Light DMG` : k === 'vigil' ? `${kw('vigil')}: they take ${pct(1 - b[k])} of each hit and the caster takes the rest` : `${WORD[k]} +${pct(b[k] * (k === 'atk' || k === 'boost' ? soft : 1))}`).join(', ');
    if (d.leap) t.push(`Leaps up to ${d.leap} grids`);
    if (d.detonate) t.push(`Triggers all remaining ${kw('racun')} at once`);
    if (d.dmg) t.push(d.hits ? `${d.hits} hits of ${pct(d.dmg * m)} DMG ${d.single ? 'to 1 enemy' : 'to the target and nearby enemies'}` : d.multi ? `${d.multi} hits of ${pct(d.dmg * m)} DMG to ${foes}` : `${pct(d.dmg * m)} DMG to ${foes}`);
    if (d.dot) t.push(`Inflicts ${kw(d.dot[0])} for ${pct(d.dot[1] * m)} DMG over 3 turns${d.dmg ? '' : ' on ' + foes}`); if (d.burnp) t.push(`Each hit has a ${pct(d.burnp)} chance of ${kw('bakar')} for ${pct(d.burn * m)} DMG`); if (d.shat) t.push(`Each hit has a ${pct(d.shat)} chance of 1 ${kw('retak')} stack`);
    if (d.st) t.push(`${pct(d.st[1])} base chance of ${kw(d.st[0])} for ${turns(d.st[2])}`); if (d.cold) t.push(`Adds ${d.cold} ${kw('dingin')} stacks`); if (d.knock) t.push(`Knocks back ${d.knock} ${d.knock > 1 ? 'grids' : 'grid'}`); if (d.ls) t.push(`Lifesteal: heals ${pct(d.ls)} of DMG dealt, up to 20% max HP`);
    if (d.el === 'cahaya' && d.dmg) t.push(`Triggers ${kw('elek')}`);
    if (d.heal) t.push(`Heals ${d.healTo === 'all' ? 'all allies' : d.healTo === 'low' ? 'the ally with the lowest HP%' : 'the caster'} for ${pct(d.heal * soft)} of the caster's max HP`); if (d.dispel) t.push(`Removes ${d.dispel} debuff from that ally`); if (d.cleanse) t.push(`Removes ${d.cleanse} debuff from every ally`);
    if (d.shield || d.shieldDef) t.push(`Shields ${d.shieldTo === 'low' ? 'the ally with the lowest HP%' : d.shieldTo === 'both' ? 'the caster and the ally with the lowest HP%' : 'the caster'} for ${d.shield ? pct(d.shield * soft) + " of the caster's max HP" : pct(d.shieldDef * soft) + ' DEF'}, 3 turns`);
    if (d.taunt) t.push(`${kw('tantang')} on enemies within ${d.taunt} grids for 1 turn`);
    if (d.buff) t.push(`Caster: ${buffs(d.buff)} for ${turns(d.time)}`); if (d.ally) t.push(`Other allies: ${buffs(d.ally)} for ${turns(d.time)}`); if (d.top) t.push(`Ally with the highest ATK: ${buffs(d.top)} for ${turns(d.time)}`);
    if (d.summon) t.push(`Summons a companion that hits for ${pct(d.summon * m)} DMG each turn, ${turns(d.time)}`); if (d.hurt) t.push('Used below 70% HP');
    return t.join('. ') + `. Cooldown: ${turns(d.cd)}.`;
  }
  const gearText = g => `<div class="box dl" style="grid-template-columns:1fr auto"><span>${D.GEAR[g.slot].stat === 'atk' ? 'ATK' : 'HP'}</span><b>${fmt(G.gearMain(S, g))}</b>${g.sub.map(([k, v]) => `<span>${D.SUBS[k].name}</span><b>+${pct(v)}</b>`).join('')}</div>`;
  const close = act('close', '', 'Close', 'class="calm"');
  const SHEETS = {
    class() {
      const h = H(), c = G.classChoices(S, h), row = (id, on, label) => `<div class="box row"><img class="big" style="width:64px;height:64px" src="${face({ ...h, cls: id })}" alt=""><div class="grow"><h3>${D.CLASSES[id].name}</h3><p>${D.CLASSES[id].role}</p></div>${act('class', id, label, on ? '' : 'disabled')}</div>`;
      return `<h2>${esc(h.name)}'s class</h2>${c.up.length ? `<p>${S.level >= c.need ? 'Pick the next class.' : 'The next class unlocks at level ' + c.need + '.'}</p>${c.up.map(id => row(id, S.level >= c.need, 'Choose')).join('')}` : ''}${c.same.length ? `<p style="margin-top:14px">Switching to a class of the same tier is always free. Skills stay in your collection, but each hero can only use skills from their own class line. Two heroes may share a class.</p>${c.same.map(id => row(id, true, 'Switch')).join('')}` : ''}<div class="acts">${close}</div>`;
    },
    look() {
      const h = H(), soft = Sprites.smooth; return `<h2>${esc(h.name)}'s look</h2><img style="width:120px;height:120px;margin:0 auto 10px" src="${face(h)}" alt=""><input type="text" id="name" maxlength="12" value="${esc(h.name)}" aria-label="Hero name"><div class="acts">${act('name', '', 'Save name', 'class="calm"')}</div>${soft ? `<p style="margin:12px 0 6px">Body</p><div class="acts two" style="margin:0">${[['wanita', 'Female'], ['pria', 'Male']].map(([v, n]) => act('sex', v, n, h.sex === v ? '' : 'class="calm"')).join('')}</div><p style="margin:12px 0 6px">Hair</p><div class="hairs">${G.HAIRS.map((v, i) => `<button data-do="hair" data-v="${v}" aria-pressed="${h.hair === v}" aria-label="Hair ${i + 1}"><img src="${face({ ...h, hair: v })}" alt=""></button>`).join('')}</div>` : ''}<p style="margin-top:12px">Clothes follow the hero's class.</p><div class="acts">${close}</div>`;
    },
    slot(k) {
      const h = H(), g = h.gear[k], lv = S.gearLv[k], c = G.gearCost(lv), max = !upg(lv), reso = Math.floor(Math.min(...Object.values(S.gearLv)) / 5);
      return `<h2>${g ? gearName(g) : D.GEAR[k].name}</h2><p>${g ? `${D.RARITY[g.r].name}, item level ${g.il}` : 'No item in this slot yet'}</p>${g ? gearText(g) : ''}<div class="box"><h3>Slot +${lv}</h3><p>${max ? 'The slot limit is your team level + 10.' : 'Upgrading a slot strengthens this slot on all three heroes.'}</p><p>Resonance ${reso}: ATK and HP +${reso * 3}%. It rises again when all slots reach +${(reso + 1) * 5}.</p></div>
        <div class="acts two">${act('upGear', k, `Upgrade ${cost(c)}`, !max && G.can(S, c) ? '' : 'disabled')}${act('upGear10', k, 'Upgrade 10 times', !max && G.can(S, c) ? '' : 'disabled')}</div><div class="acts ${g ? 'two' : ''}">${g ? act('unequip', k, 'Take off', 'class="calm"') : ''}${close}</div>`;
    },
    gear(id) {
      const h = H(), g = S.bag.find(x => x.id === +id); if (!g) return null; const now = h.gear[g.slot];
      return `<h2>${gearName(g)}</h2><p>${D.RARITY[g.r].name} ${D.GEAR[g.slot].name}, item level ${g.il}</p>${gearText(g)}<p style="margin-top:10px">Power change by hero</p><div class="acts" style="margin-top:0">${S.heroes.map((o, i) => { const d = G.power(S, o, g) - G.power(S, o); return act('equip', i + ':' + g.id, `Equip on ${esc(o.name)}: ${d >= 0 ? '+' : '-'}${fmt(Math.abs(d))}`, d > 0 ? '' : 'class="calm"'); }).join('')}</div>${now ? `<p style="color:var(--mist);text-align:left;margin:10px 0 4px">${esc(h.name)} wears: ${gearName(now)}, level ${now.il}</p>${gearText(now)}` : ''}<div class="acts two">${act('lock', g.id, g.lock ? 'Unlock' : 'Lock', 'class="calm"')}${act('melt', g.id, `Melt +${G.meltValue(g)} ore`, `class="calm" ${g.lock ? 'disabled' : ''}`)}</div><div class="acts">${close}</div>`;
    },
    worn(v) {
      const [i, k] = v.split(':'), o = S.heroes[+i], h = H(), g = o && o !== h && o.gear[k]; if (!g) return null; const spare = S.bag.filter(x => x.slot === k && x.r === g.r).sort((a, b) => b.il - a.il)[0], mine = h.gear[k];
      return `<h2>${gearName(g, o)}</h2><p>${D.RARITY[g.r].name} ${D.GEAR[k].name}, item level ${g.il}</p>${gearText(g)}<p style="margin-top:10px">${esc(o.name)} is wearing this item. ${spare ? `You also have a free copy, level ${spare.il}.` : `To give both heroes one, you need a second copy.`}</p>${mine ? `<p style="color:var(--mist);text-align:left;margin:8px 0 4px">${esc(h.name)} wears: ${gearName(mine)}, level ${mine.il}</p>${gearText(mine)}` : ''}<div class="acts ${spare ? 'two' : ''}">${spare ? act('equip', hi + ':' + spare.id, 'Use the free copy') : ''}${act('swap', v, `${mine ? 'Swap with' : 'Take from'} ${esc(o.name)}`, spare ? 'class="calm"' : '')}</div><div class="acts">${close}</div>`;
    },
    sslot(i, pas) {
      const h = H(); i = +i; const ids = pas ? h.pas : h.slots, id = ids[i], lv = (pas ? S.pasLv : S.slotLv)[i], c = G.slotCost(lv), max = !upg(lv), own = G.pool(h).filter(x => S.skills[x] && x !== id && !!D.SKILLS[x].pas === !!pas), up = pas ? 'upPas' : 'upSlot';
      return `<h2>${id ? D.SKILLS[id].name : 'Empty slot'}</h2><p>${id ? skillText(id) : own.length ? 'Pick a skill below.' : 'No skill for this slot yet. Get one from Summon skills.'}</p><div class="box"><h3>Slot +${lv}</h3><p>${max ? 'The slot limit is your team level + 10.' : `Each level adds ${pas ? '2.5' : '5'}% to the skill in this slot, on all three heroes.`}</p></div><div class="acts two">${act(up, i, `Upgrade ${cost(c)}`, !max && G.can(S, c) ? '' : 'disabled')}${act(up + '10', i, 'Upgrade 10 times', !max && G.can(S, c) ? '' : 'disabled')}</div>
        ${own.length ? `<h2 style="margin-top:16px">${id ? 'Replace with' : 'Equip'}</h2><div class="grid">${own.map(x => `<button class="tile ${ids.includes(x) ? 'on' : ''}" data-do="equipSkill" data-v="${i}:${x}" style="--r:${D.SKILLS[x].col}">${sic(D.SKILLS[x])}${D.SKILLS[x].name}</button>`).join('')}</div>` : ''}<div class="acts">${close}</div>`;
    },
    pslot(i) { return SHEETS.sslot(i, true); },
    skill(id) { const o = S.skills[id], k = D.SKILLS[id], need = o && D.COPIES[o.star], ids = k.pas ? H().pas : H().slots, n = k.pas ? G.openPas(S) : G.openSlots(S); return `<h2>${k.name}</h2><p>${D.CLASSES[k.cls].name} ${k.pas ? 'Charm' : 'Technique'}${k.el ? ' ' + el(k.el) : ''}</p><div class="box"><p style="font-size:15px">${skillText(id)}</p></div><p style="margin-top:10px">${o ? `${stars(o.star)}${need ? `, ${o.n}/${need} copies to the next star` : ', max stars'}` : 'Not owned. Get it from Summon skills.'}</p>${o ? n ? `<div class="grid four">${ids.map((x, i) => i < n ? act('equipSkill', i + ':' + id, x === id ? 'Here' : 'Slot ' + (i + 1), `style="padding:4px 2px 7px;font-size:14px" ${x === id ? 'disabled' : ''}`) : '').join('')}</div>` : `<p>The first Charm slot unlocks at level ${D.PASSIVE_LEVEL[0]}.</p>` : ''}<div class="acts">${close}</div>`; },
    enemies() { const at = B || (w => ({ waves: w.waves, region: w.reg }))(Battle.wavesOf({ type: 'stage', n: sel })), kinds = [...new Set(at.waves.flat().map(w => w.k))], basic = S.heroes.map(h => `${esc(h.name)} ${D.ELEM[D.CLASSES[h.cls].el].name}`).join(', '); return `<h2>Enemies here</h2><p>Hitting a weakness deals 33% more DMG. Basic attacks: ${basic}.</p>${kinds.map(k => { const f = D.FOES[k]; return `<div class="box row"><img class="big" style="object-fit:contain" src="${Sprites.url(Sprites.foe(k, at.region.hue, 0).img)}" alt=""><div class="grow"><h3>${f.name}</h3><p>Weak to ${el(f.weak)}</p><p>Resists ${el(f.res)}</p><p>Attacks with ${el(f.el)}</p>${f.st ? `<p>Can inflict ${kw(f.st[0])}: ${D.STATUS[f.st[0]].text}</p>` : f.knock ? '<p>Can knock you back</p>' : ''}</div></div>`; }).join('')}<p style="margin-top:10px">Red tiles mark where the boss will strike next turn, around the hero who dealt the most DMG. Mini-bosses and bosses resist Frozen, Stun and Immobilize until their Resilience breaks. After each fight a fallen hero returns with ${pct(D.T.comeback)} HP.</p><div class="acts">${close}</div>`; },
    odds() { const h = H(), t = D.CLASSES[h.cls].tier; return `<h2>Summon odds</h2><p>Only skills from ${esc(h.name)}'s class line can appear.</p><div class="box dl" style="grid-template-columns:1fr auto">${[1, 2, 3, 4].filter(x => x <= t).map(x => `<span>${D.CLASSES[G.pathOf(h.cls)[x - 1]].name} skills</span><b>${t === 1 ? '100%' : x === t ? '22%' : pct(.78 / (t - 1))}</b>`).join('')}</div><p style="margin-top:10px">A ${D.CLASSES[h.cls].name} skill is guaranteed within ${Math.max(1, 10 - S.pity)} summons.</p><div class="acts">${close}</div>`; },
    daily() { return `<h2>Daily quests</h2><p>They reset when the date on your phone changes.</p>${D.DAILY.map(m => { const v = G.dailyProgress(S, m), got = S.dailyDone[m.id]; return `<div class="box row"><div class="grow"><h3 style="font:700 15px/1.2 Nunito">${m.t}</h3><p>${fmt(v)}/${m.n}</p>${resList(m.r)}</div>${got ? ic('check').replace('<img', '<img class="big" style="width:28px;height:28px"') : act('daily', m.id, 'Claim', v >= m.n ? '' : 'disabled')}</div>`; }).join('')}<div class="acts">${close}</div>`; },
    menu() {
      return `<h2>Settings</h2><div class="acts">${act('opt', 'sound', `Sound: ${S.opt.sound ? 'on' : 'off'}`, 'class="calm"')}${act('opt', 'fps', `Show FPS: ${S.opt.fps ? 'on' : 'off'}`, 'class="calm"')}${app && app.awake ? act('opt', 'awake', `Keep screen on: ${S.opt.awake ? 'yes' : 'no'}`, 'class="calm"') : ''}${act('opt', 'melt', `Auto melt: ${S.melt < 0 ? 'off' : D.RARITY[S.melt].name + ' and below'}`, 'class="calm"')}${act('opt', 'cut', `Battle cut-in: ${['full', 'short', 'off'][S.opt.cut || 0]}`, 'class="calm"')}${act('open', 'words', 'Glossary', 'class="calm"')}${act('open', 'export', 'Back up save', 'class="calm"')}${hasOld() ? act('open', 'oldsave', 'Single-hero save', 'class="calm"') : ''}${act('open', 'import', 'Restore save', 'class="calm"')}${act('open', 'reset', 'Start over', 'class="calm"')}${act('close', '', 'Back to game')}</div><p style="margin-top:12px">Your save is only on this device. Back it up before you remove the game or change phones.</p>`;
    },
    word(k) { const w = D.STATUS[k]; return `<h2>${w.name}</h2><div class="box row"><img class="big" src="${Sprites.url(Sprites.pip(k))}" alt=""><p style="font-size:15px">${w.text[0].toUpperCase() + w.text.slice(1)}.</p></div><div class="acts two">${act('open', 'words', 'All terms', 'class="calm"')}${prev ? act('backTo', '', 'Back') : close}</div>`; },
    words() { const list = (t, f) => `<h2 style="font-size:19px;margin-top:14px">${t}</h2>${Object.keys(D.STATUS).filter(f).map(k => `<div class="term"><img src="${Sprites.url(Sprites.pip(k))}" alt=""><span><b>${D.STATUS[k].name}</b>: ${D.STATUS[k].text}</span></div>`).join('')}`, R = [['Base Chance', 'the final chance is raised by Effect Hit Rate and lowered by the target\'s Effect RES. Each repeat of Frozen, Stun or Immobilize on the same target halves the chance'], ['Resilience', `mini-bosses and bosses have ${D.T.resil}. Frozen and Stun remove 50, Immobilize 30. At 0 it breaks for ${D.T.resilTurns} turns`], ['Unique', 'the same aura from two heroes does not stack. The stronger one applies'], ['Knockback', 'hitting an obstacle deals 10% max HP, up to 60% ATK of the attacker'], ['Technique and Charm', 'Techniques are cast in battle. Charms are always on']]; return `<h2>Glossary</h2>${list('Debuffs', k => !D.STATUS[k].buff)}${list('Buffs', k => D.STATUS[k].buff)}<h2 style="font-size:19px;margin-top:14px">Rules</h2>${R.map(([n, t]) => `<p style="margin-bottom:7px"><b>${n}</b>: ${t}.</p>`).join('')}<div class="acts">${close}</div>`; },
    joined() { return `<h2>Two heroes joined you</h2><p>The game now has a team of three. Your hero kept everything: class, gear, skills and progress.</p><div class="who">${S.heroes.map(h => `<div class="box" style="text-align:center;margin:0"><img style="margin:0 auto;width:72px;height:72px" src="${face(h)}" alt=""><b>${esc(h.name)}</b><p>${D.CLASSES[h.cls].name}</p></div>`).join('')}</div><p>The newcomers wear full Rare gear, and you received 30 scrolls. You can change any hero's name, look and class for free in Team.</p><div class="acts">${act('meet', '', 'Meet the team')}</div>`; },
    oldsave() { let t = ''; try { t = localStorage.getItem(KEY + '-v1') || ''; } catch (e) { /* dilarang */ } return `<h2>Single-hero save</h2><p>This is your save from before the team update. Keep the code if you want to use it in an older version.</p><textarea id="code" readonly>${t && pack(t)}</textarea><div class="acts two">${act('copy', '', 'Copy code')}${close}</div>`; },
    export() { return `<h2>Back up save</h2><p>Copy this code and keep it in your notes.</p><textarea id="code" readonly>${encode()}</textarea><div class="acts two">${act('copy', '', 'Copy code')}${close}</div>`; },
    import() { return `<h2>Restore save</h2><p>Paste your backup code. It replaces your current game.</p><textarea id="code" placeholder="Paste the code here"></textarea><div class="acts two">${act('restore', '', 'Restore')}${close}</div>`; },
    reset() { return `<h2>Start over?</h2><p>All progress on this device will be deleted. You can only get it back with a backup code.</p><div class="acts two">${act('reset', '', 'Delete progress')}${close}</div>`; },
  };
  const hasOld = () => { try { return !!localStorage.getItem(KEY + '-v1'); } catch (e) { return false; } };
  function open(o) { sheet = o; drawSheet(); }
  function drawSheet() { const html = sheet && (sheet.html ? sheet.html() : SHEETS[sheet.k](sheet.v)); if (!html) { sheet = null; $('sheet').hidden = true; return; } const y = $('card').scrollTop, fresh = $('sheet').hidden; $('sheet').hidden = false; $('card').innerHTML = html; $('card').scrollTop = fresh ? 0 : y; }
  const shut2 = () => { sheet = null; next = 0; $('sheet').hidden = true; };
  const shut = () => { if (sheet && sheet.must) return; sheet = null; $('sheet').hidden = true; dirty = true; };

  function afkSheet(gap) {
    const h = S.afk.sec, loot = S.afk.loot, full = h >= G.capHours(S) * 3600 - 1;
    open({ html: () => `<h2>Welcome back</h2><p>You were away for ${span(gap)}. ${full ? `The cart was full at ${G.capHours(S)} h. Gems and scrolls add up for ${G.SUMMON.hours} h.` : 'The cart kept working.'}</p><div class="box">${resList(loot)}</div><div class="acts">${act('claim', '', 'Claim all')}</div>` });
  }

  // ---- Tombol
  const many = (n, f) => { let k = 0; while (k < n && f()) k++; return k; };
  const DO = {
    boost(v) { const up = extra ? extra.level(S, +v) : 0; levelUp(up); if (up) toast(`Level ${S.level}`); }, none() { toast('Not owned. Hatch eggs to get it'); }, tab(v) { sub = ''; tab = v; moving = -1; $('panel').scrollTop = 0; frame = ''; },
    stage(v) { sel = +v; }, chapter(v) { const a = +v * D.PER_REGION + 1; sel = Math.max(a, Math.min(a + D.PER_REGION - 1, S.best + 1)); }, go(v) { shut2(); enter({ type: 'stage', n: Math.min(+v, G.topStage(S)) }); }, fresh(v) { S.run = null; DO.go(v); }, leave() { shut2(); if (B && !isStage()) leave('jelajah'); else leave(); },
    auto() { B.auto = !B.auto; if (isStage()) S.opt.auto = B.auto; if (B.auto) { B.path = null; toast('Auto: chests first, then the exit'); } },
    quick(v) { const n = +v, q = G.quick(S, n, Battle.wavesOf({ type: 'stage', n }).waves); if (!q) { toast('No Quick Explore left today'); return; } levelUp(q.up); beep(GOOD); const left = G.QUICK - S.quick; open({ html: () => `<h2>Quick Explore</h2><p>Stage ${n}${q.up ? `. Your team is now level ${S.level}` : ''}</p>${resList(q.r)}${q.r.items ? items(q.r.items) : ''}<div class="acts two">${act('quick', n, `Again (${left})`, left > 0 ? '' : 'disabled')}${act('close', '', 'Close', 'class="calm"')}</div>` }); },
    hero(v) { hi = +v; stats = null; }, team() { sub = ''; $('panel').scrollTop = 0; }, look(v) { hi = +v; open({ k: 'look' }); }, pick(v) { hi = +v; open({ k: 'class' }); }, skills(v) { hi = +v; DO.tab('skill'); }, gear(v) { hi = +v; DO.tab('karakter'); sub = 'gear'; }, visit(v) { hi = +v; if (tab !== 'karakter') DO.tab('karakter'); },
    form(v) { v = +v; if (moving < 0) { moving = v; return; } if (moving !== v) { G.place(S, S.heroes.findIndex(h => h.pos === moving), v); beep(TAP); toast('Formation changed'); } moving = -1; },
    name() { const n = $('name').value.trim().slice(0, 12); if (n) { H().name = n; toast('Name saved'); } }, sex(v) { H().sex = v; }, hair(v) { H().hair = v; }, hunt(v) { S.hunt = v || null; }, meet() { delete S.joined; sheet = null; $('sheet').hidden = true; DO.tab('karakter'); sub = ''; save(); }, backTo() { const p = prev; prev = null; if (p) open(p); else shut(); },
    lock(v) { const g = S.bag.find(x => x.id === +v); if (g) g.lock = g.lock ? 0 : 1; }, unequip(v) { if (G.unequip(S, H(), v)) { shut(); beep(TAP); } else toast('Your bag is full'); }, swap(v) { const [i, k] = v.split(':'); G.swapGear(H(), S.heroes[+i], k); shut(); beep(TAP); toast('Gear swapped'); },
    teamBest() { const n = G.teamBest(S); if (n) beep(GOOD); toast(n ? 'The whole team is wearing its best gear' : 'Your team already wears its best gear'); },
    open(v) { if (v.startsWith('word:') && sheet && sheet.k !== 'word') prev = sheet; else if (!v.startsWith('word:')) prev = null; const i = v.indexOf(':'); open(i < 0 ? { k: v } : { k: v.slice(0, i), v: v.slice(i + 1) }); }, close: shut,
    claim() { const r = G.claim(S, Date.now()); if (!r) return; const o = { ...r.got }; shut(); levelUp(r.up); beep(GOOD); open({ html: () => `<h2>Cart claimed</h2><p>${span(r.sec)} of rewards${r.up ? `. You gained ${r.up} ${r.up > 1 ? 'levels' : 'level'} and are now level ${S.level}` : ''}</p>${resList(o)}${o.items ? items(o.items) : ''}<div class="acts">${act('close', '', 'Continue')}</div>` }); },
    build(v) { if (G.build(S, v, Date.now())) { beep(GOOD); toast(`${v === 'cart' ? 'Cart' : 'Tent'} is now level ${S[v]}`); } },
    best() { const n = G.equipBest(S, H()); if (n) { beep(GOOD); toast(`${n} ${n > 1 ? 'items' : 'item'} swapped`); } }, equip(v) { const [i, id] = v.split(':'); G.equip(S, S.heroes[+i], +id); shut(); beep(TAP); }, melt(v) { toast(`+${G.melt(S, +v)} ore`); shut(); }, meltAll() { const v = G.meltAll(S); toast(v ? `+${fmt(v)} ore. Locked and useful items were kept` : 'Every item left in your bag is locked or helps a hero'); },
    upGear(v) { G.upGear(S, v) && beep(TAP); }, upGear10(v) { const n = many(10, () => G.upGear(S, v)); if (n) { beep(GOOD); toast(`Slot +${n}`); } }, upSlot(v) { G.upSlot(S, +v) && beep(TAP); }, upSlot10(v) { const n = many(10, () => G.upSlot(S, +v)); if (n) { beep(GOOD); toast(`Slot +${n}`); } },
    upPas(v) { G.upPas(S, +v) && beep(TAP); }, upPas10(v) { const n = many(10, () => G.upPas(S, +v)); if (n) { beep(GOOD); toast(`Slot +${n}`); } },
    speed() { S.opt.speed = (S.opt.speed || 1) % 3 + 1; },
    autoSkills() { G.autoSkills(S, H()); toast('Skills rearranged'); }, equipSkill(v) { const [i, id] = v.split(':'); G.equipSkill(S, H(), +i, id); shut(); beep(TAP); },
    pull(v) { S.focus = hi; const out = G.pull(S, +v); if (!out) return; beep(out.some(o => o.fresh) ? WOW : GOOD); open({ html: () => `<h2>Skills gained</h2><div class="grid" style="margin-top:12px">${out.map(o => { const k = D.SKILLS[o.id]; return `<div class="tile" style="--r:${k.col}">${sic(k)}${k.name}<small class="${o.fresh ? 'up' : ''}">${o.fresh ? 'New' : stars(S.skills[o.id].star)}</small></div>`; }).join('')}</div><div class="acts two">${act('pull', v, `${v} more ${cost(G.pullCost(S, +v))}`, S.res.gem >= G.pullCost(S, +v).gem ? '' : 'disabled')}${close}</div>` }); },
    hatch(v) { const out = G.hatch(S, +v); if (!out) return; beep(WOW); open({ html: () => `<h2>Eggs hatched</h2><div class="grid slots" style="margin-top:12px">${out.map(o => { const p = D.PETS[o.id]; return `<div class="tile" style="--r:${D.RARITY[p.r].col}"><img style="width:auto;height:36px" src="${Sprites.url(Sprites.pet(o.id))}" alt="">${p.name}<small class="${o.fresh ? 'up' : ''}">${o.fresh ? 'New' : stars(S.pets[o.id].star)}</small></div>`; }).join('')}</div><div class="acts">${close}</div>` }); }, pet(v) { S.pet = v; toast(D.PETS[v].name + ' joins the fight'); },
    trial(v) { if (G.trialLeft(S, v) > 0) { enter({ type: 'trial', key: v, lv: G.trial(S, v).best + 1 }); } }, sweep(v) { const lv = G.trial(S, v).best; if (lv) reward(D.TRIALS[v].name + ' level ' + lv, G.payTrial(S, v, lv)); }, entry(v) { G.buyEntry(S, v); }, tower() { enter({ type: 'tower', f: S.tower + 1 }); },
    class(v) { if (G.setClass(S, H(), v)) { beep(WOW); shut(); toast(`${H().name} is now a ${D.CLASSES[v].name}`); } }, daily(v) { if (G.takeDaily(S, v)) beep(GOOD); },
    guide() { const g = G.guide(S); if (g.done) { G.takeGuide(S); beep(GOOD); toast('Quest reward: ' + Object.keys(g.r).map(k => fmt(g.r[k]) + ' ' + D.RES[k].toLowerCase()).join(', ')); } else DO.tab(g.tab); },
    opt(v) { if (v === 'melt') S.melt = S.melt >= 2 ? -1 : S.melt + 1; else if (v === 'cut') { S.opt.cut = ((S.opt.cut || 0) + 1) % 3; Scene.cut = S.opt.cut; } else S.opt[v] = !S.opt[v]; if (app && app.awake) app.awake(S.opt.awake); },
    copy() { const t = $('code'); t.focus(); t.select(); let ok = false; if (app && app.copy) { app.copy(t.value); ok = true; } else try { ok = document.execCommand('copy'); } catch (e) { /* salin manual */ } toast(ok ? 'Code copied' : 'Press and hold the code to copy it'); },
    restore() { try { S = decode($('code').value); } catch (e) { toast('This code cannot be read. Copy the whole code and try again'); return; } hi = 0; sel = 0; B = null; save(); shut(); DO.tab('kemah'); Scene.cut = S.opt.cut || 0; toast('Save restored'); if (S.joined) open({ k: 'joined', must: true }); },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { /* dilarang */ } if (app && app.save) app.save(''); S = null; B = null; shut(); $('app').className = 'empty'; choose(); },
    draft(v) { const [i, k] = v.split(':'), h = draft[+i]; if (k === 'cls') h.cls = h.cls === 'warrior' ? 'mage' : 'warrior'; else if (k === 'sex') h.sex = h.sex === 'pria' ? 'wanita' : 'pria'; else h.hair = G.HAIRS[(G.HAIRS.indexOf(h.hair) + 1) % 5]; drawSheet(); },
    start() { S = G.create(draft.map(h => h.cls), Date.now()); S.heroes.forEach((h, i) => { h.sex = draft[i].sex; h.hair = draft[i].hair; }); hi = 0; sub = ''; sheet = null; $('sheet').hidden = true; if (app && app.awake) app.awake(S.opt.awake); sel = 0; B = null; enter({ type: 'stage', n: 1 }); save(); toast('Tap a tile to walk. A fight starts when you enter a guarded room'); },
  };
  document.addEventListener('click', e => { if (e.target === $('sheet')) { shut(); return; } const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; DO[b.dataset.do](b.dataset.v); if (!S) return; changed(); if (sheet && !sheet.html) drawSheet(); render(); });
  addEventListener('pointerdown', () => { pressing = true; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { pressing = false; }, 60));
  // Menyentuh peta: berjalan ke petak, monster, atau peti itu. Saat cut-in tampil, sentuhan melewatinya.
  let from = null; $('field').addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; }); $('field').addEventListener('pointerup', e => {
    if (!from || !onMap() || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 24) return; if (Scene.busy) { Scene.skipCut(); return; } if (B.phase !== 'walk') return;
    const [c, r] = Scene.tile(e.clientX, e.clientY), g = B.map.g, foe = Battle.waiting(B).find(f => f.boss === 2 && c >= f.c && c < f.c + 3 && r === f.r - 1), gate = B.map.objs.find(o => o.k === 'gerbang' && c >= o.c && c < o.c + 2 && (r === o.r || r === o.r - 1)), at = foe ? [foe.c + 1, foe.r + 2] : gate ? [Math.min(gate.c + 1, c), gate.r] : [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]].map(([a, b]) => [c + a, r + b]).find(([x, y]) => g[y] && (g[y][x] === 1 || g[y][x] === 3));
    if (at && Battle.visit(B, at)) { if (B.auto) { B.auto = false; if (isStage()) S.opt.auto = false; toast('Auto off'); } }
  });
  // Tombol kembali Android: tutup lembar dulu, baru keluar.
  window.goBack = () => { if (sheet && !sheet.must) { shut(); return true; } if (S && onMap() && !sheet) { DO.leave(); return true; } if (S && !sheet && tab !== 'kemah') { DO.tab('kemah'); render(); return true; } return false; };

  function choose() {
    draft = G.create('warrior', 0).heroes.map(h => ({ name: h.name, cls: h.cls, sex: h.sex, hair: h.hair })); const soft = Sprites.smooth, calm = 'class="calm"';
    open({ must: true, html: () => `<h2>Jejak Lentera</h2><p>Choose the three heroes who carry the lantern. Classes branch out from level 18, and you can change looks at any time.</p>${draft.map((h, i) => `<div class="box row"><img class="big" style="width:76px;height:76px" src="${face(h)}" alt=""><div class="grow"><h3>${h.name}, ${D.CLASSES[h.cls].name}</h3><p>${D.CLASSES[h.cls].role}</p><div class="chips">${act('draft', i + ':cls', 'Class')}${soft ? act('draft', i + ':sex', h.sex === 'pria' ? 'Male' : 'Female', calm) + act('draft', i + ':hair', 'Hair', calm) : ''}</div></div></div>`).join('')}<div class="acts">${act('start', '', 'Start the journey')}</div>` });
  }

  // ---- Gambar ulang
  const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  function render() {
    if (!S) return; $('app').classList.remove('empty'); stats = G.stats(S, H()); dirty = false;
    const h = H(), p = G.power(S, h); bagBetter = new Set(tab === 'karakter' && sub === 'gear' ? S.bag.filter(g => G.power(S, h, g) > p).map(g => g.id) : []);
    text('lvl', 'Lv ' + S.level); $('expbar').firstChild.style.width = Math.min(100, S.exp / G.expNeed(S.level) * 100) + '%'; text('power', fmt(G.teamPower(S))); text('gold', fmt(S.res.gold)); text('gem', fmt(S.res.gem));
    const f = face(S.heroes[0]); if ($('face').src !== f) $('face').src = f;
    $('dailydot').hidden = !D.DAILY.some(m => !S.dailyDone[m.id] && G.dailyProgress(S, m) >= m.n);
    const g = G.guide(S), ge = $('guide'); ge.className = g.done ? 'done' : ''; ge.children[1].textContent = g.t; ge.children[2].textContent = g.done ? 'Claim reward' : `${fmt(g.v)}/${g.n}`;
    const d = dots(), nav = Object.keys(TABS).map(k => `<button data-do="tab" data-v="${k}" aria-current="${k === tab}">${ic(TABS[k][1])}${TABS[k][0]}${d[k] ? '<em></em>' : ''}</button>`).join(''); if ($('nav').last !== nav) { $('nav').last = nav; $('nav').innerHTML = nav; }
    $('app').dataset.tab = onMap() ? 'peta' : tab; const page = PANEL[tab] ? PANEL[tab]() : ''; if (page !== frame) { frame = page; const y = $('panel').scrollTop; $('panel').innerHTML = page; $('panel').scrollTop = y; }
  }
  let skKey = '', ordKey = ''; const LAYER = ['#8a6ae0', '#f2647c', '#f0a04a'], text2 = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  // Garis waktu: makin ke kanan makin dekat gilirannya. Satu potret untuk tiap petarung.
  function timeline() {
    const list = B.phase === 'fight' ? [...B.team, ...B.foes].filter(f => f.hp > 0) : [], box = $('order'), key = list.map(u => u.id).join() + B.n + B.team.map(u => Object.values(u.look)).join() + B.mode.type; box.hidden = !list.length; if (!list.length) return;
    if (key !== ordKey) { ordKey = key; const old = {}; for (const e of [...box.children]) old[e.dataset.id + e.dataset.k] = e; box.replaceChildren(...list.map(u => { const us = Battle.mine(u), k = us ? Object.values(u.look).join() : u.k + u.boss + B.region.hue, e = old[u.id + k] || document.createElement('i'); e.dataset.id = u.id; e.dataset.k = k; e.className = us ? 'me' : ''; e.style.backgroundImage = `url(${us ? face(u.look) : Sprites.url(Sprites.foe(u.k, B.region.hue, u.boss).img)})`; return e; })); }
    const t = list.map(u => u.next - B.now), first = Math.min(...t), span = Math.max(...t.map((x, i) => Math.max(x, Battle.delay(list[i])))) - first || 1;
    list.forEach((u, i) => { const e = box.children[i], p = Math.round((1 - (t[i] - first) / span) * 100); if (e.p !== p) { e.p = p; e.style.left = p + '%'; e.style.zIndex = p + (Battle.mine(u) ? 1 : 0); } e.classList.toggle('now', t[i] === first); });
  }
  // Peta kecil: ruangan yang sudah dilihat terang, sisanya gelap.
  let miniKey = '';
  function mini() {
    const m = B.map, l = Battle.leader(B), here = Peta.roomAt(m, l.c, l.r), key = [m.W, B.n, [...B.seen], [...B.got], [...B.beat], here && here.id].join('|'); if (key === miniKey) return; miniKey = key;
    const c = $('mini'), K = 18, w = m.BW * (K + 4) + 8, h = m.BH * (K + 6) + 6; c.width = w * 2; c.height = h * 2; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(2, 2);
    for (const r of m.rooms) for (const q of r.links) if (B.seen.has(r.id) || B.seen.has(q.id)) { g.fillStyle = '#7a6bb8'; const x = 6 + r.x * (K + 4), y = 5 + r.y * (K + 6); if (q.x > r.x) g.fillRect(x + K - 1, y + 8, 6, 5); if (q.y > r.y) g.fillRect(x + 7, y + K, 5, 8); }
    for (const r of m.rooms) { const x = 6 + r.x * (K + 4), y = 5 + r.y * (K + 6), seen = B.seen.has(r.id), close = r.links.some(q => B.seen.has(q.id)); g.fillStyle = r === here ? '#ffc85a' : seen ? '#8fc27a' : close ? '#5a4c96' : '#3d3270'; g.beginPath(); g.roundRect(x, y, K, K + 1, 4); g.fill();
      const o = m.objs.find(o => o.room === r), done = o && (o.k === 'gerbang' ? B.beat.has(2) : B.got.has(o.id)); if (seen && o) { g.fillStyle = done ? '#1b143060' : o.k === 'gerbang' ? '#4f7fd1' : '#a5562f'; g.beginPath(); g.arc(x + K / 2, y + K / 2 + .5, 4.2, 0, 7); g.fill(); } }
  }
  function hud() {
    if (!onMap()) return;
    const m = B.mode, fight = B.phase === 'fight', chests = B.map.objs.filter(o => o.k === 'kayu' || o.k === 'emas'); text('stage', m.type === 'stage' ? `${B.region.name} ${m.n}` : m.type === 'tower' ? `Tower floor ${m.f}` : `${D.TRIALS[m.key].name} level ${m.lv}`);
    text('clock', fight ? `Round ${Math.min(B.round, B.max)}/${B.max}` : m.type !== 'stage' ? `Groups ${B.beat.size}/${B.groups.length}` : B.beat.has(2) ? `Exit open, chests ${chests.filter(o => B.got.has(o.id)).length}/2` : `Chests ${chests.filter(o => B.got.has(o.id)).length}/2`); $('clock').className = fight && B.max - B.round < 4 ? 'soon' : ''; text('speed', (S.opt.speed || 1) + 'x');
    $('auto').setAttribute('aria-pressed', B.auto); $('mini').hidden = fight || m.type !== 'stage'; if (!$('mini').hidden) mini();
    timeline(); const big = B.phase === 'fight' && B.foes.find(f => f.boss === 2), bv = big && Scene.view(big.id); $('boss').hidden = !bv;
    if (bv) { const N = 10, k = Math.max(0, bv.hp / bv.max) * N, n = Math.ceil(k), e = $('boss').children; text2(e[0], B.region.bossName); text2(e[1], n > 1 ? '×' + n : ''); e[2].style.width = (n ? (k - n + 1) * 100 : 0) + '%'; $('boss').style.setProperty('--a', LAYER[n % 3]); $('boss').style.setProperty('--b', n > 1 ? LAYER[(n + 2) % 3] : 'var(--ink)'); e[3].style.width = Math.max(0, bv.resil ?? big.resil) / D.T.resil * 100 + '%'; }
    const n = G.openSlots(S), key = S.heroes.map(h => h.name + h.cls + h.sex + h.hair + h.slots).join() + n;
    if (key !== skKey) { skKey = key; $('party').innerHTML = S.heroes.map((h, i) => `<button class="pc" data-do="visit" data-v="${i}" aria-label="${esc(h.name)}"><span class="top"><img src="${face(h)}" alt=""><span>${esc(h.name)}<b class="hp"><i></i><i></i></b></span></span><span class="sks">${h.slots.map((id, k) => k >= n ? `<span class="sk lock">${ic('lock')}</span>` : id ? `<span class="sk" style="box-shadow:inset 0 -2px 0 ${D.SKILLS[id].col}">${sic(D.SKILLS[id])}<i></i></span>` : '<span class="sk"></span>').join('')}</span></button>`).join(''); }
    B.team.forEach((u, i) => {
      const e = $('party').children[i], v = Scene.view(i); if (!e || !v) return; const b = e.querySelectorAll('.hp i'); b[0].style.width = Math.max(0, v.hp / u.a.hp * 100) + '%'; b[1].style.width = Math.min(100, Math.max(0, v.sh || 0) / u.a.hp * 100) + '%'; e.classList.toggle('down', !!v.down); e.classList.toggle('act', B.phase === 'fight' && B.actor === i);
      for (const s of u.skills) { const x = e.querySelector('.sks').children[s.slot], q = x && x.querySelector('i'); if (q) { q.hidden = s.cd <= 0; if (q.textContent !== String(s.cd)) q.textContent = s.cd; } }
    });
  }
  function tick(t) {
    requestAnimationFrame(tick); if (t - last < 10) return; /* layar 120 Hz: cukup 60 gambar per detik */ const real = Math.min(5, (t - last) / 1000 || 0); last = t; if (!S || document.hidden) return;
    let left = Math.min(real, .25), up = 0; S.playSec += left; const rate = speed * (S.opt.speed || 1);
    if (onMap()) { // di tab lain atau saat ada lembar terbuka, penjelajahan berhenti menunggu
      if (!sheet && !B.done) while (left > 0 && !Scene.busy) { const dt = Math.min(1 / 30, left); left -= dt; Battle.step(B, dt * rate); const ev = B.ev.slice(); Scene.events(B); B.ev.length = 0; for (const e of ev) { if (e.e === 'kill' && isStage()) up += G.onKill(S, B.n, e.boss, e.part); else if (e.e === 'open') found(e); else if (e.e === 'wave' && isStage()) S.run = Battle.place(B); } }
      levelUp(up); if (Scene.busy !== $('app').cut) $('app').classList.toggle('cut', $('app').cut = Scene.busy); Scene.draw(B, S, real, fmt, Scene.busy ? 0 : rate); if ((hudT += real) > .05) { hudT = 0; hud(); }
      if ((B.phase === 'won' || B.phase === 'lost') && !B.done) { wait += real; if (wait > (B.phase === 'won' ? .9 / rate : 1.4)) ended(); } if (next > 0 && B) { const was = Math.ceil(next); if ((next -= real) <= 0) DO.go(B.n + 1); else if (Math.ceil(next) !== was) drawSheet(); }
    }
    if ((uiT += real) > 1 && !pressing) { uiT = 0; const now = Date.now(); G.accrue(S, now); if (extra) extra.fill(S); if (G.newDay(S, now)) toast('New day: trial entries are back, plus 2 free scrolls'); render(); if (sheet && sheet.k === 'daily') drawSheet(); }
    if ((saveT += real) > 10) { saveT = 0; save(); }
  }
  // Waktu tertutup atau di latar belakang dihitung dari jam HP saat kembali.
  function back() { if (!S) return; const gap = G.accrue(S, Date.now()); if (G.newDay(S, Date.now())) toast('New day: trial entries are back, plus 2 free scrolls'); if (gap > 120 && !(sheet && sheet.must)) afkSheet(gap); dirty = true; render(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else { last = performance.now(); back(); } });
  addEventListener('pagehide', save); window.saveNow = save;

  Promise.all([Sprites.ready(), typeof Tokoh !== 'undefined' && Tokoh.ready(), typeof VFX !== 'undefined' && VFX.ready()]).then(() => {
    document.body.classList.toggle('halus', Sprites.smooth);
    document.querySelectorAll('[data-icon]').forEach(e => { e.src = Sprites.icon(e.dataset.icon); });
    Scene.init($('field')); S = read(); if (S) { if (app && app.awake) app.awake(S.opt.awake); Scene.cut = S.opt.cut || 0; render(); back(); if (S.joined) open({ k: 'joined', must: true }); } else choose();
    requestAnimationFrame(tick);
  });
  if (location.protocol.startsWith('http') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); // versi web: bisa dibuka tanpa internet
  window.Lentera = { get S() { return S; }, get B() { return B; }, set speed(v) { speed = v; } }; // untuk pengujian
})();
