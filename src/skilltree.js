// Membaca teks skill tree (skills-data.js) menjadi data untuk layar skill dan syarat belajar.
// Teksnya hanya tampilan dan syarat; aturan tiap skill ada di src/kits/, angka sementaranya di src/numbers.js.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const NUMBERS = node ? require('./numbers.js') : root.NUMBERS;

  // "A2 or A3" -> satu dari keduanya. "A1, cannot combine with A3". "27 team talent points".
  function parseNeeds(text) {
    const needs = [], not = [];
    let points = 0;
    for (const part of text.split(/,|;/)) {
      const ids = (part.match(/\b[A-Z]\d+\b/gi) || []).map(x => x.toUpperCase()), pts = part.match(/(\d+)\s+(?:poin|(?:team )?(?:talent |skill )?points?)/i);
      if (pts) points = +pts[1];
      else if (/tidak|\bnot\b|cannot|can't/i.test(part)) not.push(...ids);
      else if (ids.length) needs.push(ids);
    }
    return { needs, not, points };
  }
  // Untuk tampilan: cooldown dalam detik atau hitungan serangan.
  function parseTrigger(text) {
    const cd = text.match(/(\d+)s CD/i) || text.match(/every (\d+)s/i), hits = text.match(/every (\d+) attacks/i) || text.match(/hit (\d+) times/i);
    return { cooldown: cd ? +cd[1] : 0, every: hits ? +hits[1] : 0 };
  }
  // {burst%} dan {burst} di teks diganti angka dari numbers.js.
  function fill(text, key, problems, at) {
    return text.replace(/\{(\w+)(%?)\}/g, (_, k, pct) => {
      const v = (NUMBERS[key] || {})[k] ?? NUMBERS.all[k];
      if (v == null) { problems.push(`${at}: angka "${k}" tidak ada di numbers.js`); return '?'; }
      return pct ? +(v * 100).toFixed(1) + '%' : String(v);
    });
  }

  const FIELD = { tipe: 'type', syarat: 'requires', require: 'requires', biaya: 'cost', 'level maks': 'max level', efek: 'effect', pemicu: 'trigger' };
  // Hasil: { subs: { ranger: { key, name, tags, cls, bonus, branches: [{ id, name, skills }], ult, byId } }, problems }
  function parse(text) {
    const subs = {}, problems = [];
    let tree = null, skill = null, cls = '';
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      let m;
      if (!line || /^=+$/.test(line)) continue;
      if ((m = line.match(/^(?:KELAS|CLASS)\s*:\s*(.+)$/i))) { cls = m[1].trim(); tree = skill = null; continue; }
      if ((m = line.match(/^SUB\s*-?\s*(?:CLASS|KELAS)\s*:\s*([^(]+?)\s*(?:\((.*)\))?$/i))) {
        const name = m[1], key = name.toLowerCase();
        if (!cls) problems.push(`${name}: tulis CLASS sebelum SUBCLASS`);
        if (subs[key]) problems.push(`${name}: nama sub class dipakai dua kali`);
        tree = subs[key] = { key, name, tags: m[2] || '', cls: cls.toLowerCase(), bonus: '', names: {}, byId: {} }; skill = null; continue;
      }
      if (!tree) { problems.push(`Baris sebelum SUBCLASS: "${line}"`); continue; }
      if (!skill && (m = line.match(/^Bonus\s*:\s*(.*)$/i))) { tree.bonus = fill(m[1], tree.key, problems, tree.name); continue; }
      if ((m = line.match(/^(?:Cabang|Branch(?:es)?)\s*:\s*(.+)$/i))) { for (const p of m[1].split(',')) { const [k, v] = p.split('='); if (v) tree.names[k.trim().toUpperCase()] = v.trim(); } continue; }
      if ((m = line.match(/^\[([A-Z]\d+|ULT)\]\s*(.*)$/i))) {
        const id = m[1].toUpperCase();
        if (tree.byId[id]) problems.push(`${tree.name} ${id}: kode dipakai dua kali`);
        skill = tree.byId[id] = { id, branch: id === 'ULT' ? 'ULT' : id[0], order: +id.slice(1) || 0, name: m[2] || id, raw: {} };
        continue;
      }
      if (skill && (m = line.match(/^(Tipe|Syarat|Biaya|Level maks|Efek|Pemicu|Type|Requires?|Cost|Max level|Effect|Trigger)\s*:\s*(.*)$/i))) { const k = m[1].toLowerCase(); skill.raw[FIELD[k] || k] = m[2]; continue; }
      problems.push(`${tree.name}: baris tidak dikenali "${line}"`);
    }
    for (const t of Object.values(subs)) {
      for (const s of Object.values(t.byId)) {
        const at = `${t.name} ${s.id}`, r = s.raw;
        s.active = /aktif|\bactive/i.test(r.type || '');
        s.cost = Math.max(1, parseInt(r.cost, 10) || 1); s.max = Math.max(1, parseInt(r['max level'], 10) || 1);
        Object.assign(s, parseNeeds(r.requires || ''), parseTrigger(r.trigger || ''));
        s.text = fill(r.effect || '', t.key, problems, at); s.triggerText = fill(r.trigger || '', t.key, problems, at);
        if (!s.text) problems.push(`${at}: Effect kosong`);
        if (/\[\?\]/.test(s.text + s.triggerText)) problems.push(`${at}: masih ada [?]`);
        for (const id of [...s.needs.flat(), ...s.not]) if (!t.byId[id]) problems.push(`${at}: syarat ${id} tidak ada`);
      }
      const ids = [...new Set(Object.values(t.byId).map(s => s.branch))].filter(b => b !== 'ULT').sort();
      t.branches = ids.map(id => ({ id, name: t.names[id] || 'Branch ' + id, skills: Object.values(t.byId).filter(s => s.branch === id).sort((a, b) => a.order - b.order) }));
      t.ult = t.byId.ULT || null;
    }
    return { subs, problems };
  }

  const SkillTree = { parse };
  if (node) module.exports = SkillTree;
  else root.SkillTree = SkillTree;
})(typeof self !== 'undefined' ? self : this);
