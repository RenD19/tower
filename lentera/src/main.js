// Tampilan, sentuhan, simpanan, dan putaran waktu.
(() => {
  const D = Data, G = Game, $ = id => document.getElementById(id), KEY = 'jejak-lentera', app = window.Android; // Android = jembatan APK, boleh tidak ada
  let S = null, B = null, tab = 'kemah', stats = null, speed = 1, dirty = true, last = 0, saveT = 0, uiT = 0, pressing = false, sheet = null, wait = 0, frame = '';

  // ---- Tulisan
  const UNITS = ['', 'rb', 'jt', 'M', 'T', 'Kd', 'Kt'];
  function fmt(v) { v = Math.floor(v); if (v < 10000) return v.toLocaleString('id-ID'); let i = 0; while (v >= 1000 && i < UNITS.length - 1) { v /= 1000; i++; } return (v < 100 ? (Math.floor(v * 10) / 10).toString().replace('.', ',') : Math.floor(v)) + UNITS[i]; }
  const pct = v => (v * 100).toFixed(v < .1 ? 1 : 0).replace('.', ',').replace(',0', '') + '%';
  const span = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h} jam ${m} mnt` : m ? `${m} mnt` : `${s} dtk`; };
  const ic = (n, col) => `<img src="${Sprites.icon(n, col)}" alt="${D.RES[n] || ''}">`;
  const sic = k => ic(k.art || k.icon, k.col);
  const resList = r => '<div class="res">' + Object.keys(r).filter(k => D.RES[k] && k !== 'items' && r[k] >= 1).map(k => `<span>${ic(k)}${fmt(r[k])}</span>`).join('') + '</div>';
  const cost = c => '<span class="stack">' + Object.keys(c).filter(k => c[k]).map(k => `<span class="cost ${S.res[k] < c[k] ? 'short' : ''}">${ic(k)}${fmt(c[k])}</span>`).join('') + '</span>';
  const act = (d, v, label, o = '') => `<button data-do="${d}" data-v="${v}" ${o}>${label}</button>`;
  const stars = n => n > 5 ? `★${n}` : '★'.repeat(n);
  const kind = () => D.CLASSES[S.cls].line || D.CLASSES[G.pathOf(S.cls)[0]].line;
  const slotIcon = k => k === 'senjata' ? kind() === 'pedang' ? 'sword' : 'staff' : k === 'kiri' && kind() !== 'pedang' ? 'book' : k, gearIcon = g => slotIcon(g.slot);
  const gearName = g => { const n = D.GEAR[g.slot].names; return (Array.isArray(n) ? n : n[kind()])[g.r]; };
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let toastT; function toast(t) { $('toast').textContent = t; $('toast').className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').className = ''; }, 2200); }

  // ---- Suara pendek dari osilator
  let ac; function beep(notes) { if (!S || !S.opt.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .07; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.035, t); g.gain.exponentialRampToValueAtTime(.0001, t + .12); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .13); }); } catch (e) { /* tanpa suara */ } }
  const TAP = [440], GOOD = [523, 659, 784], WOW = [523, 659, 784, 1047, 1319];

  // ---- Simpanan. Di APK juga ditulis ke berkas aplikasi, jadi tidak bergantung pada penyimpanan WebView saja.
  function save() { if (!S) return; G.accrue(S, Date.now()); const t = JSON.stringify(S); try { localStorage.setItem(KEY, t); } catch (e) { /* penuh atau dilarang */ } if (app && app.save) app.save(t); }
  function read() { let t = null; try { t = localStorage.getItem(KEY); } catch (e) { /* dilarang */ } const f = app && app.load ? app.load() : null, list = [t, f].filter(Boolean).map(x => { try { return G.load(x, Date.now()); } catch (e) { return null; } }).filter(Boolean); return list.sort((a, b) => b.playSec - a.playSec)[0] || null; }
  const encode = () => btoa(unescape(encodeURIComponent(JSON.stringify(S)))), decode = t => G.load(decodeURIComponent(escape(atob(t.trim()))), Date.now());

  // ---- Pertarungan
  const startBattle = mode => { B = Battle.start(S, mode); B.cls = S.cls; Scene.clear(); wait = 0; };
  const backToStage = () => { $('app').className = ''; startBattle({ type: 'stage', n: S.stage }); };
  function changed() { stats = null; if (B && B.phase !== 'lost' && B.phase !== 'won') { Battle.refresh(S, B); B.cls = S.cls; } dirty = true; }
  function levelUp(n) { if (!n) return; changed(); beep(WOW); const c = G.classChoices(S); if (c.up.length && S.level >= c.need && S.level - n < c.need) toast(`Level ${S.level}! Kelas baru sudah bisa dipilih`); else if (D.SLOT_LEVEL.some(l => l > S.level - n && l <= S.level)) toast(`Level ${S.level}! Slot skill baru terbuka`); }
  function ended() {
    const m = B.mode, won = B.phase === 'won';
    if (m.type === 'stage') { if (won) { const r = G.winStage(S, m.n); if (r.first && m.n % D.PER_REGION === 0) { beep(WOW); toast('Daerah baru terbuka: ' + Battle.regionOf(m.n + 1).name); } } else { G.loseStage(S, m.n); toast(B.late ? 'Waktu habis. Perkuat diri, nanti dicoba lagi otomatis' : 'Kalah. Perkuat diri, nanti dicoba lagi otomatis'); } G.retry(S); }
    else if (m.type === 'trial') { if (won) reward(D.TRIALS[m.key].name + ' tingkat ' + m.lv, G.payTrial(S, m.key, m.lv)); else toast('Ujian gagal. Jatah hari ini tidak berkurang'); }
    else if (won) { reward('Menara lantai ' + m.f, G.winTower(S)); } else toast('Lantai ' + m.f + ' belum tertembus');
    dirty = true; save(); backToStage();
  }
  function reward(title, r) { if (!r) return; beep(GOOD); open({ html: () => `<h2>${title}</h2><p>Kamu mendapat</p>${resList(r)}${r.items ? items(r.items) : ''}<div class="acts">${act('close', '', 'Lanjut')}</div>` }); }
  const items = list => '<div class="grid" style="margin-top:12px">' + list.slice().sort((a, b) => b.r - a.r || b.il - a.il).slice(0, 12).map(g => `<div class="tile" style="--r:${D.RARITY[g.r].col}">${ic(gearIcon(g), D.RARITY[g.r].col)}${D.RARITY[g.r].name}<small>Tk ${g.il}</small></div>`).join('') + '</div>';

  // ---- Panel
  const TABS = { kemah: ['Kemah', 'tent'], karakter: ['Karakter', 'helm'], skill: ['Skill', 'book'], jelajah: ['Jelajah', 'map'], hewan: ['Hewan', 'paw'] };
  const dots = () => ({ kemah: S.afk.sec >= G.capHours(S) * 1800 || ['cart', 'tent'].some(k => G.can(S, G.buildCost(S, k))), karakter: G.better(S) || (c => c.up.length && S.level >= c.need)(G.classChoices(S)) || Object.keys(D.GEAR).some(k => S.gearLv[k] < S.level + 10 && G.can(S, G.gearCost(S.gearLv[k]))),
    skill: S.res.ticket >= 1 || S.slotLv.some((lv, i) => i < G.openSlots(S) && lv < S.level + 10 && G.can(S, G.slotCost(lv))), jelajah: Object.keys(D.TRIALS).some(k => S.level >= D.TRIALS[k].level && G.trialLeft(S, k) > 0), hewan: S.level >= D.PET_LEVEL && S.res.egg > 0 });
  const PANEL = {
    kemah() {
      const cap = G.capHours(S) * 3600, r = G.rates(S), loot = S.afk.loot, full = S.afk.sec >= cap - 1;
      const build = (k, name, icon, now, next) => { const c = G.buildCost(S, k), ok = G.can(S, c); return `<div class="box row"><img class="big" src="${Sprites.icon(icon)}" alt=""><div class="grow"><h3>${name} tingkat ${S[k]}</h3><p>${now}</p><p class="up">${next}</p></div>${act('build', k, cost(c), ok ? '' : 'disabled')}</div>`; };
      const cartNext = S.cart === 2 ? 'Berikutnya: mulai mengumpulkan bijih dan esensi' : S.cart === 4 ? 'Berikutnya: mulai mengumpulkan perlengkapan' : 'Berikutnya: hasil lebih banyak';
      return `<div class="box loot"><div class="row between"><h3>${full ? 'Gerobak penuh' : 'Isi gerobak'}</h3><span>${span(S.afk.sec)} dari ${G.capHours(S)} jam</span></div>
        <div class="meter"><i style="width:${Math.min(100, S.afk.sec / cap * 100)}%"></i></div>${Object.keys(loot).some(k => loot[k] >= 1) ? resList(loot) : '<p>Gerobak terus terisi, juga saat game ditutup.</p>'}
        <div class="acts">${act('claim', '', 'Ambil semua', S.afk.sec < 60 ? 'disabled' : '')}</div></div>
        <h2>Bangunan</h2>
        ${build('cart', 'Gerobak', 'cart', `${fmt(r.gold)} emas dan ${fmt(r.wood)} kayu per jam`, cartNext)}
        ${build('tent', 'Tenda', 'tent', `${fmt(r.exp)} EXP per jam, menampung ${G.capHours(S)} jam`, G.capHours(S) < D.T.maxOffline ? 'Berikutnya: +1 jam dan +10% EXP' : 'Berikutnya: +10% EXP')}
        <h2>Persediaan</h2><div class="box">${resList({ wood: S.res.wood, stone: S.res.stone, ore: S.res.ore, ess: S.res.ess, ticket: S.res.ticket, egg: S.res.egg })}</div>`;
    },
    karakter() {
      const a = stats, c = D.CLASSES[S.cls], ch = G.classChoices(S), can = ch.up.length && S.level >= ch.need;
      return `<div class="box row"><img class="big" style="width:78px;height:78px" src="${Sprites.portrait(S.cls)}" alt=""><div class="grow"><h3>${c.name}</h3><p>${c.role}</p><p>${ch.up.length ? can ? '<span class="up">Kelas berikutnya siap dipilih</span>' : `Kelas berikutnya di level ${ch.need}` : 'Kelas tertinggi'}</p></div>${act('open', 'class', can ? 'Naik kelas' : 'Ganti', can ? '' : 'class="calm"')}</div>
        <div class="row between"><h2>Perlengkapan</h2>${act('best', '', 'Pasang terbaik', G.better(S) ? '' : 'disabled')}</div>
        <p class="note">Yang naik tingkat adalah slotnya, jadi barang bebas diganti.</p>
        <div class="grid slots">${Object.keys(D.GEAR).map(k => { const g = S.gear[k], up = S.gearLv[k] < S.level + 10 && G.can(S, G.gearCost(S.gearLv[k])); return `<button class="tile" data-do="open" data-v="slot:${k}" style="--r:${g ? D.RARITY[g.r].col : '#5a4c96'}">${up ? '<span class="new">+</span>' : ''}${ic(slotIcon(k), g ? D.RARITY[g.r].col : '#6b5fa0')}${g ? gearName(g) : 'Kosong'}<small>Slot +${S.gearLv[k]}</small></button>`; }).join('')}</div>
        <div class="box dl"><span>Atk</span><b>${fmt(a.atk)}</b><span>HP</span><b>${fmt(a.hp)}</b><span>Serangan/dtk</span><b>${a.aspd.toFixed(2).replace('.', ',')}</b><span>Tahan dmg</span><b>${pct(a.def)}</b><span>Peluang kritikal</span><b>${pct(a.crit)}</b><span>Dmg kritikal</span><b>${pct(a.critd)}</b><span>Dmg skill</span><b>${pct(a.skill)}</b><span>Sedot darah</span><b>${pct(a.leech)}</b></div>
        <div class="row between"><h2>Tas ${S.bag.length}/${D.T.bag}</h2>${act('meltAll', '', 'Lebur yang lemah', `class="calm" ${S.bag.length ? '' : 'disabled'}`)}</div>
        ${S.bag.length ? `<div class="grid">${S.bag.slice().sort((x, y) => y.r - x.r || y.il - x.il).map(g => `<button class="tile" data-do="open" data-v="gear:${g.id}" style="--r:${D.RARITY[g.r].col}">${bagBetter.has(g.id) ? '<span class="new">▲</span>' : ''}${ic(gearIcon(g), D.RARITY[g.r].col)}<small>Tk ${g.il}</small></button>`).join('')}</div>` : '<p class="note">Tas kosong. Barang jatuh dari tahap, ujian Sarang Kadal, dan Gerobak tingkat 5.</p>'}`;
    },
    skill() {
      const open = G.openSlots(S), pool = G.pool(S), c1 = G.pullCost(S, 1), c10 = G.pullCost(S, 10);
      return `<h2>Skill terpasang</h2><div class="grid five">${S.slots.map((id, i) => i >= open ? `<div class="tile off">${ic('lock')}<small>Level ${D.SLOT_LEVEL[i]}</small></div>` : `<button class="tile" data-do="open" data-v="sslot:${i}" style="--r:${id ? D.SKILLS[id].col : '#5a4c96'}">${S.slotLv[i] < S.level + 10 && G.can(S, G.slotCost(S.slotLv[i])) ? '<span class="new">+</span>' : ''}${id ? sic(D.SKILLS[id]) : ic('book', '#6b5fa0')}<small>Slot +${S.slotLv[i]}</small></button>`).join('')}</div>
        <div class="acts two" style="margin:0 0 4px">${act('autoSkills', '', 'Susun otomatis', 'class="calm"')}${act('open', 'odds', 'Lihat peluang', 'class="calm"')}</div>
        <h2>Panggil skill</h2><p>Salinan yang sama menaikkan bintang. Panggilan ke-10 pasti skill tingkat kelas tertinggimu.</p>
        <div class="acts two" style="margin:0">${act('pull', 1, `1 kali ${cost(c1)}`, S.res.gem >= c1.gem ? '' : 'disabled')}${act('pull', 10, `10 kali ${cost(c10)}`, S.res.gem >= c10.gem ? '' : 'disabled')}</div>
        <h2>Koleksi ${pool.filter(id => S.skills[id]).length}/${pool.length}</h2><p>Setiap bintang menambah Atk 0,8%, dipasang atau tidak.</p>
        <div class="grid">${pool.map(id => { const k = D.SKILLS[id], o = S.skills[id]; return `<button class="tile ${o ? '' : 'off'} ${S.slots.includes(id) ? 'on' : ''}" data-do="open" data-v="skill:${id}" style="--r:${k.col}">${sic(k)}${k.name}<small>${o ? stars(o.star) : 'Belum ada'}</small></button>`; }).join('')}</div>`;
    },
    jelajah() {
      const lock = S.level < D.TOWER_LEVEL, f = S.tower + 1;
      return `<h2>Menara Senja</h2><div class="box row"><img class="big" src="${Sprites.icon('tower')}" alt=""><div class="grow"><h3>${lock ? 'Terbuka di level ' + D.TOWER_LEVEL : 'Lantai ' + f}</h3><p>Setara tahap ${G.towerStage(f)}, tanpa batas percobaan</p>${resList(G.towerReward(f))}</div>${act('tower', '', 'Panjat', lock ? 'disabled' : '')}</div>
        <h2>Ujian harian</h2><p>Dua kali gratis per ujian. Kalah tidak mengurangi jatah. Jatah kembali saat tanggal di HP berganti.</p>
        ${Object.keys(D.TRIALS).map(k => { const d = D.TRIALS[k], shut = S.level < d.level, t = S.trials[k] || { best: 0, used: 0 }, left = 2 + (S.extra[k] || 0) - t.used, nb = S.extra[k] || 0, lv = t.best + 1;
          return `<div class="box"><div class="row"><img class="big" src="${Sprites.icon(d.give)}" alt=""><div class="grow"><h3>${d.name}</h3><p>${d.desc}. ${shut ? 'Terbuka di level ' + d.level : 'Sisa ' + left + ' kali'}</p>${shut ? '' : resList(G.trialReward(S, k, lv))}</div></div>${shut ? '' : left > 0 ? `<div class="acts two">${act('trial', k, 'Lawan tingkat ' + lv)}${act('sweep', k, t.best ? 'Sapu tingkat ' + t.best : 'Sapu bersih', `class="calm" ${t.best ? '' : 'disabled'}`)}</div>` : nb < G.EXTRA.length ? `<div class="acts">${act('entry', k, 'Tambah 1 jatah ' + cost({ gem: G.EXTRA[nb] }), S.res.gem >= G.EXTRA[nb] ? '' : 'disabled')}</div>` : '<p style="margin-top:8px">Jatah hari ini habis.</p>'}</div>`; }).join('')}`;
    },
    hewan() {
      if (S.level < D.PET_LEVEL) return `<h2>Peliharaan</h2><p>Terbuka di level ${D.PET_LEVEL}. Telur dari bos daerah, menara, dan misi harian tersimpan sampai saat itu. Telurmu: ${S.res.egg}.</p>`;
      const n = Math.min(10, S.res.egg);
      return `<h2>Tetaskan telur</h2><p>Satu peliharaan ikut bertarung. Yang lain tetap memberi 35% bonus statnya.</p><div class="acts two" style="margin:0">${act('hatch', 1, `1 telur`, S.res.egg ? '' : 'disabled')}${act('hatch', n, n > 1 ? `${n} telur` : 'Semua telur', n > 1 ? '' : 'disabled')}</div><p class="note" style="margin-top:8px">Telur tersimpan: ${S.res.egg}</p>
        <h2>Koleksi</h2><div class="grid slots">${Object.keys(D.PETS).map(id => { const p = D.PETS[id], o = S.pets[id]; return `<button class="tile ${o ? '' : 'off'} ${S.pet === id ? 'on' : ''}" data-do="${o ? 'pet' : 'none'}" data-v="${id}" style="--r:${D.RARITY[p.r].col}"><img style="width:auto;height:36px" src="${Sprites.url(Sprites.pet(id))}" alt="">${p.name}<small>${o ? stars(o.star) : D.RARITY[p.r].name}</small><small>${D.SUBS[p.stat].name} +${pct(p.v * (o ? G.starMult(o.star) : 1))}</small>${S.pet === id ? '<small class="up">Ikut bertarung</small>' : ''}</button>`; }).join('')}</div>`;
    },
  };
  let bagBetter = new Set();

  // ---- Lembar di atas layar
  function skillText(id) {
    const d = D.SKILLS[id], i = S.slots.indexOf(id), m = (S.skills[id] ? G.starMult(S.skills[id].star) : 1) * (i >= 0 ? 1 + .05 * S.slotLv[i] : 1), soft = 1 + (m - 1) * .25, who = { satu: 'musuh terdepan', dekat: 'musuh yang berdekatan', semua: 'semua musuh' }[d.area], t = [];
    if (d.dmg) t.push(d.hits ? `${d.hits} pukulan acak, masing-masing ${pct(d.dmg * m)} Atk` : `${pct(d.dmg * m)} Atk ke ${who}`);
    if (d.burn) t.push(`${pct(d.burn * m)} Atk selama 4 detik ke ${who}`); if (d.stun) t.push(`Stun ${String(d.stun).replace('.', ',')} detik`); if (d.heal) t.push(`Pulih ${pct(d.heal * soft)} HP`); if (d.shield) t.push(`Perisai ${pct(d.shield * soft)} HP`);
    if (d.buff) t.push(Object.keys(d.buff).map(k => `${{ atk: 'Atk', aspd: 'Kecepatan serang', def: 'Tahan dmg' }[k]} +${pct(d.buff[k] * (k === 'atk' ? soft : 1))}`).join(', ') + ` selama ${d.time} detik`); if (d.summon) t.push(`Memanggil teman yang memukul ${pct(d.summon * m)} Atk tiap detik selama ${d.time} detik`);
    return t.join('. ') + `. Jeda ${d.cd} detik.`;
  }
  const gearText = g => `<div class="box dl" style="grid-template-columns:1fr auto"><span>${D.GEAR[g.slot].stat === 'atk' ? 'Atk' : 'HP'}</span><b>${fmt(G.gearMain(S, g))}</b>${g.sub.map(([k, v]) => `<span>${D.SUBS[k].name}</span><b>+${pct(v)}</b>`).join('')}</div>`;
  const close = act('close', '', 'Tutup', 'class="calm"');
  const SHEETS = {
    class() {
      const c = G.classChoices(S), row = (id, on, label) => `<div class="box row"><img class="big" style="width:64px;height:64px" src="${Sprites.portrait(id)}" alt=""><div class="grow"><h3>${D.CLASSES[id].name}</h3><p>${D.CLASSES[id].role}</p></div>${act('class', id, label, on ? '' : 'disabled')}</div>`;
      return `<h2>Pilih kelas</h2>${c.up.length ? `<p>${S.level >= c.need ? 'Pilih lanjutan kelasmu.' : 'Lanjutan kelas terbuka di level ' + c.need + '.'}</p>${c.up.map(id => row(id, S.level >= c.need, 'Pilih')).join('')}` : ''}${c.same.length ? `<p style="margin-top:14px">Pindah ke kelas setingkat gratis kapan saja. Skill kelas lama tetap tersimpan, tetapi hanya skill di jalur kelasmu yang bisa dipakai.</p>${c.same.map(id => row(id, true, 'Pindah')).join('')}` : ''}<div class="acts">${close}</div>`;
    },
    slot(k) {
      const g = S.gear[k], lv = S.gearLv[k], c = G.gearCost(lv), max = lv >= S.level + 10, reso = Math.floor(Math.min(...Object.values(S.gearLv)) / 5);
      return `<h2>${g ? gearName(g) : D.GEAR[k].name}</h2><p>${g ? `${D.RARITY[g.r].name}, tingkat barang ${g.il}` : 'Belum ada barang di slot ini'}</p>${g ? gearText(g) : ''}<div class="box"><h3>Slot +${lv}</h3><p>${max ? 'Batas slot adalah level karakter + 10.' : 'Menaikkan slot memperkuat barang apa pun yang dipasang.'}</p><p>Resonansi ${reso}: Atk dan HP +${reso * 3}%. Naik lagi saat semua slot mencapai +${(reso + 1) * 5}.</p></div>
        <div class="acts two">${act('upGear', k, `Naikkan ${cost(c)}`, !max && G.can(S, c) ? '' : 'disabled')}${act('upGear10', k, 'Naikkan 10 kali', !max && G.can(S, c) ? '' : 'disabled')}</div><div class="acts">${close}</div>`;
    },
    gear(id) {
      const g = S.bag.find(x => x.id === +id); if (!g) return null; const d = G.power(S, g) - G.power(S), now = S.gear[g.slot];
      return `<h2>${gearName(g)}</h2><p>${D.RARITY[g.r].name}, tingkat barang ${g.il}</p>${gearText(g)}<p class="${d > 0 ? 'up' : ''}" style="margin-top:10px">Kekuatan ${d >= 0 ? '+' : '-'}${fmt(Math.abs(d))} dibanding yang dipasang</p>${now ? `<p style="color:var(--mist);text-align:left;margin:8px 0 4px">Dipasang: ${gearName(now)}, tingkat ${now.il}</p>${gearText(now)}` : ''}<div class="acts two">${act('equip', g.id, 'Pasang')}${act('melt', g.id, `Lebur ${cost({ ore: 0 })} +${G.meltValue(g)} bijih`, 'class="calm"')}</div><div class="acts">${close}</div>`;
    },
    sslot(i) {
      i = +i; const id = S.slots[i], lv = S.slotLv[i], c = G.slotCost(lv), max = lv >= S.level + 10, own = G.pool(S).filter(x => S.skills[x] && x !== id);
      return `<h2>${id ? D.SKILLS[id].name : 'Slot kosong'}</h2><p>${id ? skillText(id) : 'Pilih skill di bawah.'}</p><div class="box"><h3>Slot +${lv}</h3><p>${max ? 'Batas slot adalah level karakter + 10.' : 'Setiap tingkat menambah 5% pada skill apa pun di slot ini.'}</p></div><div class="acts two">${act('upSlot', i, `Naikkan ${cost(c)}`, !max && G.can(S, c) ? '' : 'disabled')}${act('upSlot10', i, 'Naikkan 10 kali', !max && G.can(S, c) ? '' : 'disabled')}</div>
        ${own.length ? `<h2 style="margin-top:16px">Ganti dengan</h2><div class="grid">${own.map(x => `<button class="tile ${S.slots.includes(x) ? 'on' : ''}" data-do="equipSkill" data-v="${i}:${x}" style="--r:${D.SKILLS[x].col}">${sic(D.SKILLS[x])}${D.SKILLS[x].name}</button>`).join('')}</div>` : ''}<div class="acts">${close}</div>`;
    },
    skill(id) { const o = S.skills[id], k = D.SKILLS[id], need = o && D.COPIES[o.star]; return `<h2>${k.name}</h2><p>Skill ${D.CLASSES[k.cls].name}</p><div class="box"><p style="font-size:15px">${skillText(id)}</p></div><p style="margin-top:10px">${o ? `${stars(o.star)}${need ? `, ${o.n}/${need} salinan ke bintang berikutnya` : ', bintang penuh'}` : 'Belum dimiliki. Didapat dari Panggil skill.'}</p>${o ? `<div class="grid five">${S.slots.map((x, i) => i < G.openSlots(S) ? act('equipSkill', i + ':' + id, x === id ? 'Di sini' : 'Slot ' + (i + 1), `style="padding:4px 2px 7px;font-size:14px" ${x === id ? 'disabled' : ''}`) : '').join('')}</div>` : ''}<div class="acts">${close}</div>`; },
    odds() { const t = D.CLASSES[S.cls].tier; return `<h2>Peluang panggilan</h2><p>Hanya skill di jalur kelasmu yang keluar.</p><div class="box dl" style="grid-template-columns:1fr auto">${[1, 2, 3, 4].filter(x => x <= t).map(x => `<span>Skill ${D.CLASSES[G.pathOf(S.cls)[x - 1]].name}</span><b>${t === 1 ? '100%' : x === t ? '22%' : pct(.78 / (t - 1))}</b>`).join('')}</div><p style="margin-top:10px">Paling lambat ${Math.max(1, 10 - S.pity)} panggilan lagi sampai skill ${D.CLASSES[S.cls].name}.</p><div class="acts">${close}</div>`; },
    daily() { return `<h2>Misi harian</h2><p>Berganti saat tanggal di HP berganti.</p>${D.DAILY.map(m => { const v = G.dailyProgress(S, m), got = S.dailyDone[m.id]; return `<div class="box row"><div class="grow"><h3 style="font:700 15px/1.2 Nunito">${m.t}</h3><p>${fmt(v)}/${m.n}</p>${resList(m.r)}</div>${got ? ic('check').replace('<img', '<img class="big" style="width:28px;height:28px"') : act('daily', m.id, 'Ambil', v >= m.n ? '' : 'disabled')}</div>`; }).join('')}<div class="acts">${close}</div>`; },
    menu() {
      return `<h2>Pengaturan</h2><div class="acts">${act('opt', 'sound', `Suara: ${S.opt.sound ? 'nyala' : 'mati'}`, 'class="calm"')}${app && app.awake ? act('opt', 'awake', `Layar tetap menyala: ${S.opt.awake ? 'ya' : 'tidak'}`, 'class="calm"') : ''}${act('opt', 'melt', `Lebur otomatis: ${S.melt < 0 ? 'mati' : D.RARITY[S.melt].name + ' ke bawah'}`, 'class="calm"')}${act('open', 'export', 'Cadangkan simpanan', 'class="calm"')}${act('open', 'import', 'Pulihkan simpanan', 'class="calm"')}${act('open', 'reset', 'Mulai dari awal', 'class="calm"')}${act('close', '', 'Kembali bermain')}</div><p style="margin-top:12px">Simpanan hanya ada di perangkat ini. Cadangkan sebelum menghapus game atau ganti HP.</p>`;
    },
    export() { return `<h2>Cadangkan simpanan</h2><p>Salin kode ini dan simpan di catatanmu.</p><textarea id="code" readonly>${encode()}</textarea><div class="acts two">${act('copy', '', 'Salin kode')}${close}</div>`; },
    import() { return `<h2>Pulihkan simpanan</h2><p>Tempel kode cadangan. Permainan sekarang akan diganti.</p><textarea id="code" placeholder="Tempel kode di sini"></textarea><div class="acts two">${act('restore', '', 'Pulihkan')}${close}</div>`; },
    reset() { return `<h2>Mulai dari awal?</h2><p>Semua progres di perangkat ini akan dihapus dan tidak bisa dikembalikan, kecuali kamu punya kode cadangan.</p><div class="acts two">${act('reset', '', 'Hapus progres')}${close}</div>`; },
  };
  function open(o) { sheet = o; drawSheet(); }
  function drawSheet() { const html = sheet && (sheet.html ? sheet.html() : SHEETS[sheet.k](sheet.v)); if (!html) { sheet = null; $('sheet').hidden = true; return; } const y = $('card').scrollTop, fresh = $('sheet').hidden; $('sheet').hidden = false; $('card').innerHTML = html; $('card').scrollTop = fresh ? 0 : y; }
  const shut = () => { if (sheet && sheet.must) return; sheet = null; $('sheet').hidden = true; dirty = true; };

  function afkSheet(gap) {
    const h = S.afk.sec, loot = S.afk.loot, full = h >= G.capHours(S) * 3600 - 1;
    open({ html: () => `<h2>Selamat datang kembali</h2><p>Kamu pergi ${span(gap)}. ${full ? `Gerobak penuh di ${G.capHours(S)} jam.` : 'Gerobak terus bekerja.'}</p><div class="box">${resList(loot)}</div><div class="acts">${act('claim', '', 'Ambil semua')}</div>` });
  }

  // ---- Tombol
  const many = (n, f) => { let k = 0; while (k < n && f()) k++; return k; };
  const DO = {
    none() { toast('Belum dimiliki. Tetaskan telur untuk mendapatkannya'); }, tab(v) { tab = v; $('panel').scrollTop = 0; frame = ''; }, open(v) { const i = v.indexOf(':'); open(i < 0 ? { k: v } : { k: v.slice(0, i), v: v.slice(i + 1) }); }, close: shut,
    claim() { const r = G.claim(S, Date.now()); if (!r) return; const o = { ...r.got }; shut(); levelUp(r.up); beep(GOOD); open({ html: () => `<h2>Isi gerobak diambil</h2><p>Hasil ${span(r.sec)}${r.up ? `. Naik ${r.up} level, sekarang level ${S.level}` : ''}</p>${resList(o)}${o.items ? items(o.items) : ''}<div class="acts">${act('close', '', 'Lanjut')}</div>` }); },
    build(v) { if (G.build(S, v, Date.now())) { beep(GOOD); toast(`${v === 'cart' ? 'Gerobak' : 'Tenda'} naik ke tingkat ${S[v]}`); } },
    best() { const n = G.equipBest(S); if (n) { beep(GOOD); toast(`${n} barang diganti`); } }, equip(v) { G.equip(S, +v); shut(); beep(TAP); }, melt(v) { toast(`+${G.melt(S, +v)} bijih`); shut(); }, meltAll() { const v = G.meltAll(S); toast(v ? `+${fmt(v)} bijih. Barang yang lebih kuat disimpan` : 'Semua barang di tas lebih kuat dari yang dipasang'); },
    upGear(v) { G.upGear(S, v) && beep(TAP); }, upGear10(v) { const n = many(10, () => G.upGear(S, v)); if (n) { beep(GOOD); toast(`Slot naik ${n} tingkat`); } }, upSlot(v) { G.upSlot(S, +v) && beep(TAP); }, upSlot10(v) { const n = many(10, () => G.upSlot(S, +v)); if (n) { beep(GOOD); toast(`Slot naik ${n} tingkat`); } },
    autoSkills() { G.autoSkills(S); toast('Skill disusun ulang'); }, equipSkill(v) { const [i, id] = v.split(':'); G.equipSkill(S, +i, id); shut(); beep(TAP); },
    pull(v) { const out = G.pull(S, +v); if (!out) return; beep(out.some(o => o.fresh) ? WOW : GOOD); open({ html: () => `<h2>Skill didapat</h2><div class="grid" style="margin-top:12px">${out.map(o => { const k = D.SKILLS[o.id]; return `<div class="tile" style="--r:${k.col}">${sic(k)}${k.name}<small class="${o.fresh ? 'up' : ''}">${o.fresh ? 'Baru' : stars(S.skills[o.id].star)}</small></div>`; }).join('')}</div><div class="acts two">${act('pull', v, `${v} kali lagi ${cost(G.pullCost(S, +v))}`, S.res.gem >= G.pullCost(S, +v).gem ? '' : 'disabled')}${close}</div>` }); },
    hatch(v) { const out = G.hatch(S, +v); if (!out) return; beep(WOW); open({ html: () => `<h2>Telur menetas</h2><div class="grid slots" style="margin-top:12px">${out.map(o => { const p = D.PETS[o.id]; return `<div class="tile" style="--r:${D.RARITY[p.r].col}"><img style="width:auto;height:36px" src="${Sprites.url(Sprites.pet(o.id))}" alt="">${p.name}<small class="${o.fresh ? 'up' : ''}">${o.fresh ? 'Baru' : stars(S.pets[o.id].star)}</small></div>`; }).join('')}</div><div class="acts">${close}</div>` }); }, pet(v) { S.pet = v; toast(D.PETS[v].name + ' ikut bertarung'); },
    trial(v) { if (G.trialLeft(S, v) > 0) { startBattle({ type: 'trial', key: v, lv: G.trial(S, v).best + 1 }); toast(D.TRIALS[v].name + ' dimulai'); } }, sweep(v) { const lv = G.trial(S, v).best; if (lv) reward(D.TRIALS[v].name + ' tingkat ' + lv, G.payTrial(S, v, lv)); }, entry(v) { G.buyEntry(S, v); }, tower() { startBattle({ type: 'tower', f: S.tower + 1 }); toast('Menara lantai ' + (S.tower + 1) + ' dimulai'); },
    push() { if (B.mode.type !== 'stage') { backToStage(); return; } S.push = true; S.stage = S.best + 1; backToStage(); },
    class(v) { if (G.setClass(S, v)) { beep(WOW); shut(); toast('Sekarang kamu ' + D.CLASSES[v].name); B.cls = v; } }, daily(v) { if (G.takeDaily(S, v)) beep(GOOD); },
    guide() { const g = G.guide(S); if (g.done) { G.takeGuide(S); beep(GOOD); toast('Hadiah misi: ' + Object.keys(g.r).map(k => fmt(g.r[k]) + ' ' + D.RES[k].toLowerCase()).join(', ')); } else DO.tab(g.tab); },
    opt(v) { if (v === 'melt') S.melt = S.melt >= 2 ? -1 : S.melt + 1; else S.opt[v] = !S.opt[v]; if (app && app.awake) app.awake(S.opt.awake); },
    copy() { const t = $('code'); t.focus(); t.select(); let ok = false; if (app && app.copy) { app.copy(t.value); ok = true; } else try { ok = document.execCommand('copy'); } catch (e) { /* salin manual */ } toast(ok ? 'Kode disalin' : 'Tekan lama pada kode untuk menyalin'); },
    restore() { try { S = decode($('code').value); } catch (e) { toast('Kode tidak terbaca. Salin seluruh kodenya, lalu coba lagi'); return; } save(); shut(); backToStage(); toast('Simpanan dipulihkan'); },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { /* dilarang */ } if (app && app.save) app.save(''); S = null; B = null; shut(); $('app').className = 'empty'; choose(); },
    start(v) { S = G.create(v, Date.now()); sheet = null; $('sheet').hidden = true; if (app && app.awake) app.awake(S.opt.awake); backToStage(); save(); },
  };
  document.addEventListener('click', e => { if (e.target === $('sheet')) { shut(); return; } const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; DO[b.dataset.do](b.dataset.v); if (!S) return; changed(); if (sheet && !sheet.html) drawSheet(); render(); });
  addEventListener('pointerdown', () => { pressing = true; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { pressing = false; }, 60));
  $('push').dataset.do = 'push';
  // Tombol kembali Android: tutup lembar dulu, baru keluar.
  window.goBack = () => { if (sheet && !sheet.must) { shut(); return true; } return false; };

  function choose() { open({ must: true, html: () => `<h2>Jejak Lentera</h2><p>Siapa yang membawa lentera? Kelas ini bercabang mulai level 18.</p><div class="pick">${['warrior', 'mage'].map(c => `<button data-do="start" data-v="${c}"><img src="${Sprites.portrait(c)}" alt=""><b>${D.CLASSES[c].name}</b>${D.CLASSES[c].role}</button>`).join('')}</div>` }); }

  // ---- Gambar ulang
  const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  function render() {
    if (!S || !B) return; stats = stats || G.stats(S); dirty = false;
    const p = G.power(S); bagBetter = new Set(tab === 'karakter' ? S.bag.filter(g => G.power(S, g) > p).map(g => g.id) : []);
    text('lvl', 'Lv ' + S.level); $('expbar').firstChild.style.width = Math.min(100, S.exp / G.expNeed(S.level) * 100) + '%'; text('power', fmt(p)); text('gold', fmt(S.res.gold)); text('gem', fmt(S.res.gem));
    const f = Sprites.portrait(S.cls); if ($('face').src !== f) $('face').src = f;
    $('dailydot').hidden = !D.DAILY.some(m => !S.dailyDone[m.id] && G.dailyProgress(S, m) >= m.n);
    const g = G.guide(S), ge = $('guide'); ge.className = g.done ? 'done' : ''; ge.children[1].textContent = g.t; ge.children[2].textContent = g.done ? 'Ambil hadiah' : `${fmt(g.v)}/${g.n}`;
    const d = dots(), nav = Object.keys(TABS).map(k => `<button data-do="tab" data-v="${k}" aria-current="${k === tab}">${ic(TABS[k][1])}${TABS[k][0]}${d[k] ? '<em></em>' : ''}</button>`).join(''); if ($('nav').last !== nav) { $('nav').last = nav; $('nav').innerHTML = nav; }
    const html = PANEL[tab](); if (html !== frame) { frame = html; const y = $('panel').scrollTop; $('panel').innerHTML = html; $('panel').scrollTop = y; }
  }
  let skKey = '';
  function hud() {
    const m = B.mode, h = B.hero; text('stage', m.type === 'stage' ? `${B.region.name} ${m.n}` : m.type === 'tower' ? `Menara lantai ${m.f}` : `${D.TRIALS[m.key].name} tingkat ${m.lv}`);
    const w = B.waves.map((v, i) => `<i class="${i <= B.wave ? 'on' : ''} ${v.some(x => x.boss) ? 'boss' : ''}"></i>`).join(''); if ($('waves').last !== w) { $('waves').last = w; $('waves').innerHTML = w; }
    text('clock', Math.ceil(Math.max(0, B.left)) + ' dtk'); $('clock').className = B.left < 10 ? 'soon' : '';
    const boss = B.foes.find(f => f.boss === 2); $('boss').hidden = !boss; if (boss) $('boss').firstChild.style.width = Math.max(0, boss.hp / boss.max * 100) + '%';
    const farm = m.type === 'stage' && !S.push; $('push').hidden = !(farm || m.type !== 'stage'); text('push', farm ? `Tantang tahap ${S.best + 1}` : 'Keluar');
    $('hpf').style.width = Math.max(0, h.hp / h.st.hp * 100) + '%'; $('hpf').style.maxWidth = 'calc(100% - 4px)'; $('sh').style.width = Math.min(96, h.shield / h.st.hp * 100) + '%'; text('hpt', fmt(Math.max(0, h.hp)));
    const key = S.slots.join() + G.openSlots(S); if (key !== skKey) { skKey = key; $('skills').innerHTML = S.slots.map((id, i) => i >= G.openSlots(S) ? `<div class="sk lock">${ic('lock')}</div>` : id ? `<div class="sk" style="box-shadow:inset 0 -3px 0 ${D.SKILLS[id].col}">${sic(D.SKILLS[id])}<i></i></div>` : '<div class="sk"></div>').join(''); }
    for (const s of B.skills) { const e = $('skills').children[s.slot], i = e && e.querySelector('i'); if (i) i.style.height = Math.min(100, s.cd / s.def.cd * 100) + '%'; }
  }
  function tick(t) {
    requestAnimationFrame(tick); const real = Math.min(5, (t - last) / 1000 || 0); last = t; if (!S || !B || document.hidden) return;
    let left = Math.min(real, .25); S.playSec += left;
    while (left > 0) { const dt = Math.min(1 / 30, left); left -= dt; Battle.step(B, dt * speed); }
    for (const e of B.ev) if (e.e === 'kill' && B.mode.type === 'stage') levelUp(G.onKill(S, B.n, e.boss));
    Scene.events(B, fmt); B.ev.length = 0; Scene.draw(B, S, real, fmt); hud();
    if (B.phase === 'won' || B.phase === 'lost') { wait += real; if (wait > (B.phase === 'won' ? .7 : 1.3)) ended(); }
    if ((uiT += real) > 1 && !pressing) { uiT = 0; const now = Date.now(); G.accrue(S, now); if (G.newDay(S, now)) toast('Hari baru: jatah ujian kembali dan 2 gulungan gratis'); if (B.mode.type === 'stage' && G.retry(S)) toast('Kekuatanmu naik. Menantang tahap ' + S.stage); render(); if (sheet && sheet.k === 'daily') drawSheet(); }
    if ((saveT += real) > 10) { saveT = 0; save(); }
  }
  // Waktu tertutup atau di latar belakang dihitung dari jam HP saat kembali.
  function back() { if (!S) return; const gap = G.accrue(S, Date.now()); if (G.newDay(S, Date.now())) toast('Hari baru: jatah ujian kembali dan 2 gulungan gratis'); if (gap > 120 && !(sheet && sheet.must)) afkSheet(gap); dirty = true; render(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else { last = performance.now(); back(); } });
  addEventListener('pagehide', save); window.saveNow = save;

  Sprites.ready().then(() => {
    document.querySelectorAll('[data-icon]').forEach(e => { e.src = Sprites.icon(e.dataset.icon); });
    Scene.init($('field')); S = read(); if (S) { if (app && app.awake) app.awake(S.opt.awake); backToStage(); render(); back(); } else choose();
    requestAnimationFrame(tick);
  });
  if (location.protocol.startsWith('http') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); // versi web: bisa dibuka tanpa internet
  window.Lentera = { get S() { return S; }, get B() { return B; }, set speed(v) { speed = v; } }; // untuk pengujian
})();
