// Membaca teks skill tree (lihat README) menjadi data yang dipakai sim.js.
(function (root) {
  const num = s => parseFloat(String(s).replace(',', '.'));

  // Urutan penting: yang lebih spesifik diperiksa lebih dulu.
  const STATS = [
    ['gateCost', /gate (hp )?cost|biaya (hp )?gate/],
    ['reduce', /(dmg|damage) reduction|reduksi (dmg|damage)/],
    ['lifesteal', /(heal|pulih).*(dmg|damage) (dealt|yang diberikan)/],
    ['healing', /healing given|penyembuhan yang diberikan/],
    ['taken', /dmg (yang )?diterima|damage (yang )?diterima|(dmg|damage) taken/],
    ['crit', /crit(ical)?( hit)? (chance|rate)|(peluang|chance) crit/],
    ['critDmg', /crit(ical)?( hit)? (dmg|damage)|(dmg|damage) crit/],
    ['killHeal', /(heal|pulih).*(kill|membunuh)/],
    ['targets', /\btargets?\b/],
    ['range', /attack range|jarak serang|jangkauan|\brange\b/],
    ['pull', /tarikan( musuh)?|\baggro\b/],
    ['aspd', /\baspd\b|attack speed|kecepatan serang/],
    ['dodge', /\bdodge\b/],
    ['armor', /\bzirah\b|\barmor\b/],
    ['speed', /kecepatan gerak|move(ment)? speed|\bgerak\b/],
    ['hit', /^(dmg|damage|deal)\s+[\d.,%\s/]+(dari\s+|of\s+)?(atk|attack)\b/],
    ['atk', /\batk\b|\battack\b|\bdmg\b|\bdamage\b/],
    ['hp', /\bhp\b|\bpulih|\bheal/],
  ];
  const ADDITIVE = ['pull', 'armor', 'targets']; // ditulis sebagai angka biasa, bukan persen

  // "atk +10% / +20%, aspd musuh -15%, selama 5 detik" -> daftar { stat, target, area, values }
  function parseEffect(text) {
    const out = { effects: [], duration: null, unknown: [] };
    const clean = text.toLowerCase().replace(/(?:selama|\bfor)\s+([\d.,\s/]+?)\s*(detik|dtk|seconds?|secs?|s\b)/, (_, n) => { out.duration = n.split('/').map(num); return ''; });
    for (const raw of clean.split(/,(?!\d)|;|\s+(?:dan|and)\s+/)) {
      const clause = raw.trim();
      if (!clause) continue;
      const stat = STATS.find(([, re]) => re.test(clause));
      const nums = [...clause.matchAll(/([+-]?)\s*(\d+(?:[.,]\d+)?)\s*(%?)/g)];
      if (!stat || !nums.length) { out.unknown.push(clause); continue; }
      const [key, re] = stat, down = /turun|berkurang|lebih kecil|reduced|decreased|lower/.test(clause);
      const flat = key === 'range' && !nums[0][3]; // "range +50" berarti +50 satuan, bukan persen
      const values = nums.map(([, sign, n, pct]) => {
        let v = num(n);
        if (pct || !(ADDITIVE.includes(key) || key === 'critDmg' || flat)) v /= 100;
        return sign === '-' || (!sign && down) ? -v : v;
      });
      const rest = clause.replace(re, ' ');
      const target = key === 'hit' || /musuh|enem(y|ies)/.test(rest) ? 'foe' : /teman|sekutu|\btim\b|\ball(y|ies)\b|\bteam\b/.test(rest) ? 'ally' : 'self';
      out.effects.push({ stat: key, ...(flat && { flat }), target, area: /sekitar|\barea\b|semua musuh|nearby|all enemies/.test(rest), values });
    }
    return out;
  }

  function parseTrigger(text) {
    // Istilah Inggris disamakan dulu dengan istilah Indonesia.
    const t = text.toLowerCase().replace(/\bevery\b/g, 'tiap').replace(/(\d)\s*(?:seconds?|secs?|s)\b/g, '$1 detik').replace(/\battack(s|ing)?\b/g, 'serang')
      .replace(/\bbelow\b/g, 'di bawah').replace(/\babove\b/g, 'di atas').replace(/\bcooldown\b/g, 'jeda').replace(/([\d.,]+)\s*%\s*chance/g, 'peluang $1%');
    const m = re => (t.match(re) || [])[1];
    const above = m(/hp\s+(?:di\s*atas|>)\s*([\d.,]+)/); // syarat tambahan
    const extra = { ...(above && { above: num(above) / 100 }), gap: num(m(/jeda\s+([\d.,]+)/) || 0), chance: num(m(/peluang\s+([\d.,]+)\s*%/) || 100) / 100 };
    const lost = m(/hp.*hilang\D*([\d.,]+)\s*%/) || m(/([\d.,]+)\s*%\s*(?:of\s+)?hp\s+lost/);
    if (lost) return { on: 'hilang', every: num(lost) / 100, ...extra };
    if (/mematikan|lethal/.test(t)) return { on: 'mati', ...extra };
    if (/terkena|when hit|taking/.test(t)) return { on: 'kena', every: parseInt(m(/(\d+)\s*(?:serang|hits)/) || 1, 10), ...extra };
    if (/membunuh|\bkill/.test(t)) return { on: 'bunuh', ...extra };
    if (m(/(?:se)?tiap\s+(\d+)\s+(?:kali\s+)?serang/)) return { on: 'serang', every: num(m(/(?:se)?tiap\s+(\d+)/)), ...extra };
    if (m(/hp\s+(?:di\s*bawah|<)\s*([\d.,]+)/)) return { on: 'hp', below: num(m(/hp\s+(?:di\s*bawah|<)\s*([\d.,]+)/)) / 100, ...extra, gap: extra.gap || 10 };
    if (m(/tiap\s+([\d.,]+)\s*(?:detik|dtk)/)) return { on: 'waktu', every: num(m(/tiap\s+([\d.,]+)/)), ...extra };
    if (/crit/.test(t)) return { on: 'crit', ...extra };
    if (/dodge/.test(t)) return { on: 'dodge', ...extra };
    if (/serang|pukul|tembak/.test(t)) return { on: 'serang', every: 1, ...extra };
    if (extra.gap) return { on: 'waktu', every: extra.gap, ...extra }; // hanya "cooldown 12s"
    return null;
  }

  function parseNeeds(text) {
    const needs = [], not = [];
    for (const part of text.split(/,|;|\s+(?:dan|and)\s+/)) {
      const id = (part.match(/\b([A-Z]\d+)\b/i) || [])[1];
      if (!id) continue;
      if (/tidak|\bnot\b|cannot|can't/i.test(part)) not.push(id.toUpperCase());
      else needs.push({ id: id.toUpperCase(), level: parseInt((part.match(/level\s+(\d+)/i) || [])[1] || 1, 10) });
    }
    return { needs, not };
  }

  const FIELD = { type: 'tipe', require: 'syarat', requires: 'syarat', cost: 'biaya', 'max level': 'level maks', effect: 'efek', trigger: 'pemicu' };

  // "extraArrows count=4/5 dmg=20%/30%" -> { name, args: { count: [4, 5], dmg: [0.2, 0.3] } }
  function parseCode(text) {
    const [name, ...rest] = text.trim().split(/\s+/);
    return { name, args: Object.fromEntries(rest.map(p => { const [k, v] = p.split('='); return [k, v.split('/').map(x => num(x) / (x.includes('%') ? 100 : 1))]; })) };
  }

  // Kata kunci boleh berbahasa Inggris (CLASS, SUBCLASS, Effect, ...) atau Indonesia (KELAS, SUB CLASS, Efek, ...).
  // Hasil: { subs: { benteng: { key, name, cls, bonus, effects, branches: [{ id, name, skills }], byId } }, problems: [teks] }
  function parse(text) {
    const subs = {}, problems = [];
    let tree = null, skill = null, cls = '', last = '';
    for (const lineRaw of text.split('\n')) {
      const line = lineRaw.trim();
      let m;
      if (!line || line.startsWith('```')) continue;
      if ((m = line.match(/^(?:KELAS|CLASS)\s*:\s*(.+)$/i))) { cls = m[1].trim(); tree = null; skill = null; continue; }
      if ((m = line.match(/^SUB\s*-?\s*(?:CLASS|KELAS)\s*:\s*(.+)$/i))) {
        const name = m[1].trim(), key = name.toLowerCase();
        if (!cls) problems.push(`${name}: tulis KELAS sebelum SUB CLASS`);
        if (subs[key]) problems.push(`${name}: nama sub class dipakai dua kali`);
        tree = subs[key] = { key, name, cls: cls.toLowerCase(), bonus: '', effects: [], names: {}, byId: {} }; skill = null; continue;
      }
      if (!tree) { problems.push(`Baris sebelum SUB CLASS: "${line}"`); continue; }
      if (!skill && (m = line.match(/^Status\s*:\s*(.*)$/i))) { tree.placeholder = /placeholder/i.test(m[1]); continue; }
      if (!skill && (m = line.match(/^Bonus\s*:\s*(.*)$/i))) { tree.bonus = m[1].trim(); continue; }
      if (!skill && (m = line.match(/^Code\s*:\s*(.+)$/i))) { tree.code = parseCode(m[1]); continue; }
      if ((m = line.match(/^(?:Cabang|Branch(?:es)?)\s*:\s*(.+)$/i))) { for (const p of m[1].split(',')) { const [k, v] = p.split('='); if (v) tree.names[k.trim().toUpperCase()] = v.trim(); } continue; }
      if ((m = line.match(/^\[([A-Z])(\d+)\]\s*(.*)$/i))) {
        const id = (m[1] + m[2]).toUpperCase();
        if (tree.byId[id]) problems.push(`${tree.name} ${id}: kode dipakai dua kali`);
        skill = tree.byId[id] = { id, branch: m[1].toUpperCase(), order: +m[2], name: m[3].trim() || id, raw: {} };
        continue;
      }
      if (!skill) { problems.push(`${tree.name}: baris tidak dikenali "${line}"`); continue; }
      if ((m = line.match(/^(Tipe|Syarat|Biaya|Level maks|Efek|Pemicu|Type|Requires?|Cost|Max level|Effect|Trigger|Code)\s*:\s*(.*)$/i))) { last = m[1].toLowerCase(); skill.raw[last = FIELD[last] || last] = m[2].trim(); }
      else if (last) skill.raw[last] += ' ' + line; // sambungan baris sebelumnya
    }
    for (const t of Object.values(subs)) {
      const b = parseEffect(t.code ? t.bonus.split(';')[0] : t.bonus); // dengan Code, bagian setelah titik koma hanya teks tampilan
      t.effects = b.effects;
      b.unknown.forEach(u => problems.push(`${t.name}: bonus belum dikenali "${u}"`));
      if (b.effects.some(x => x.target !== 'self' || x.stat === 'hit')) problems.push(`${t.name}: bonus hanya bisa mengubah diri sendiri`);
      for (const s of Object.values(t.byId)) {
        const at = `${t.name} ${s.id}`, r = s.raw, e = r.code ? { effects: [], duration: null, unknown: [] } : parseEffect(r.efek || '');
        s.code = r.code ? parseCode(r.code) : null;
        s.active = /aktif|\bactive/i.test(r.tipe || '');
        s.cost = Math.max(1, parseInt(r.biaya, 10) || 1);
        s.max = Math.max(1, parseInt(r['level maks'], 10) || 1);
        Object.assign(s, parseNeeds(r.syarat || ''), { text: r.efek || '', effects: e.effects, duration: e.duration });
        s.trigger = s.active ? parseTrigger(r.pemicu || '') : null;
        s.triggerText = s.active ? r.pemicu || '' : '';
        if (!r.efek) problems.push(`${at}: Efek kosong`);
        e.unknown.forEach(u => problems.push(`${at}: efek belum dikenali "${u}"`));
        if (s.active && s.effects.some(x => ['lifesteal', 'killHeal', 'targets', 'healing'].includes(x.stat))) problems.push(`${at}: efek ini hanya bisa dipakai pada skill pasif`);
        if (s.active && !s.trigger) problems.push(`${at}: Pemicu belum dikenali "${r.pemicu || ''}"`);
        if (!s.active) for (const x of s.effects) if (x.target !== 'self' || x.stat === 'hit') problems.push(`${at}: skill pasif hanya bisa mengubah diri sendiri`);
        for (const id of [...s.needs.map(n => n.id), ...s.not]) if (!t.byId[id]) problems.push(`${at}: syarat ${id} tidak ada`);
      }
      const ids = [...new Set(Object.values(t.byId).map(s => s.branch))].sort();
      t.branches = ids.map(id => ({ id, name: t.names[id] || 'Branch ' + id, skills: Object.values(t.byId).filter(s => s.branch === id).sort((a, b) => a.order - b.order) }));
    }
    return { subs, problems };
  }
  const at = (list, level) => list[Math.min(level, list.length) - 1];

  const SkillTree = { parse, at };
  if (typeof module !== 'undefined' && module.exports) module.exports = SkillTree;
  else root.SkillTree = SkillTree;
})(typeof self !== 'undefined' ? self : this);
