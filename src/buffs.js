// Elemen dmg tiap sub class dan buff di toko. Teks ini tampil di game; aturannya dijalankan sim.js, angkanya semua di sini.
// Dark Boost dan kawan-kawan, Dark Gathering, Ground Fortress, Wind Blessing, dan Resonance dari pemilik proyek; sisanya sementara dari Claude.
(function (root) {
  const ELEMENTS = {
    fire: { name: 'Fire', col: '#ff8a3c' }, ice: { name: 'Ice', col: '#9be4ff' }, wind: { name: 'Wind', col: '#7ff0c4' },
    ground: { name: 'Ground', col: '#d9a45c' }, lightning: { name: 'Lightning', col: '#ffe66b' }, nature: { name: 'Nature', col: '#8fdc6a' },
    dark: { name: 'Dark', col: '#b98cff' }, holy: { name: 'Holy', col: '#ffe9a0' }, arcane: { name: 'Arcane', col: '#f29be0' },
  };
  // main: elemen serangan biasa dan semua yang tidak disebut lain.
  // more: elemen tambahan dan skill yang membukanya. of: elemen satu dmg menurut tag serangan atau jenis dmg terus-menerus (look).
  // none: true berarti main hanya ada selama belum ada elemen tambahan.
  const start = (s, list) => list.find(([k]) => s && s.startsWith(k))?.[1];
  const SUB_ELEMENTS = {
    'inferno hunter': { main: 'fire' }, ranger: { main: 'wind' },
    warrior: { main: 'holy' }, 'vampire lord': { main: 'dark' }, witch: { main: 'dark' }, specter: { main: 'dark' },
    nightshade: { main: 'dark', more: { nature: '' }, of: (tag, look) => look === 'poison' && 'nature' },
    commander: { main: 'ground' }, 'ghoul king': { main: 'dark' },
    'abyss lord': { main: 'ground', more: { fire: 'C4 D1 ULT' }, of: (tag, look) => (tag === 'meteor' || look === 'fire') && 'fire' },
    pyromancer: { main: 'fire' }, lich: { main: 'dark' }, 'frost mage': { main: 'ice' }, bishop: { main: 'holy' },
    archmage: { main: 'arcane', more: { ice: 'B1', fire: 'C1 ULT', lightning: 'D1' }, of: (tag, look) => (look === 'fire' ? 'fire' : start(tag, [['frost', 'ice'], ['flame', 'fire'], ['lightning', 'lightning']])) },
    druid: { main: 'nature', more: { wind: 'D1' }, of: (tag, look) => look === 'blade' && 'wind' },
    alchemist: { main: 'nature', none: true, more: { fire: 'A1', ice: 'B1', nature: 'D1' }, of: tag => start(tag, [['ignite', 'fire'], ['last', 'fire'], ['freeze', 'ice']]) },
  };
  // Sub class yang bisa memanggil makhluk yang punya HP, dan skill yang membukanya.
  const SUMMONERS = { witch: '', 'ghoul king': '', druid: '', 'vampire lord': 'C1', nightshade: 'B1', commander: 'D1', 'abyss lord': 'C1', lich: 'C1', alchemist: 'D1', bishop: 'C4' };
  const knows = (h, ids) => !ids || ids.split(' ').some(id => h.skills && h.skills[id]);
  const elementOf = (h, tag, look) => { const e = SUB_ELEMENTS[h.sub]; return e ? (e.of && e.of(tag, look)) || e.main : ''; };
  function elementsOf(h) {
    const e = SUB_ELEMENTS[h.sub];
    if (!e) return [];
    const more = Object.keys(e.more || {}).filter(k => knows(h, e.more[k]));
    return e.none && more.length ? more : [e.main, ...more.filter(k => k !== e.main)];
  }

  const N = {
    boost: 1, // elemen itu +100%, pengali terpisah
    gather: 0.01, gatherMax: 4, // bagian dmg dark jadi Max HP, sampai 400% HP dasar
    fortress: 0.03, blessing: 0.1, stacks: 10, secs: 10,
    wildfire: 0.15, wildfireRadius: 70, // ledakan: bagian Max HP musuh yang kalah
    frostbite: 0.05, // Move SPD turun per tumpukan
    arc: 0.2, arcDmg: 0.5, arcReach: 130,
    bloom: 0.03, aegis: 0.05, aegisMax: 0.3, aegisSecs: 8,
    surgeCrit: 0.02, surgeDmg: 0.05,
    resonance: 0.25, harmony: 0.08, drums: 0.25, core: 0.3, titan: 0.5, medic: 0.5, repair: 0.4,
  };
  const p = n => +(n * 100).toFixed(1) + '%';
  const each = (el, what) => `Each instance of ${el} dmg ${what} for ${N.secs}s, max ${N.stacks} stacks.`;
  const BUFFS = {};
  for (const [k, e] of Object.entries(ELEMENTS)) BUFFS[k + 'Boost'] = { name: e.name + ' Boost', el: k, text: `${e.name} dmg +${p(N.boost)}, as a separate multiplier.` };
  Object.assign(BUFFS, {
    gathering: { name: 'Dark Gathering', el: 'dark', text: `${p(N.gather)} of dark dmg dealt becomes Max HP for the character who dealt it, up to ${p(N.gatherMax)} of its base HP.` },
    fortress: { name: 'Ground Fortress', el: 'ground', text: each('ground', `gives all allies ${p(N.fortress)} dmg reduction`) },
    blessing: { name: 'Wind Blessing', el: 'wind', text: each('wind', `gives all allies ${p(N.blessing)} aspd`) },
    wildfire: { name: 'Wildfire', el: 'fire', text: `Enemies defeated by fire dmg explode for ${p(N.wildfire)} of their Max HP.` },
    frostbite: { name: 'Frostbite', el: 'ice', text: each('ice', `slows the enemy by ${p(N.frostbite)}`) },
    arc: { name: 'Static Arc', el: 'lightning', text: `Lightning dmg has a ${p(N.arc)} chance to jump to a nearby enemy for ${p(N.arcDmg)} of the dmg.` },
    bloom: { name: 'Verdant Bloom', el: 'nature', text: `${p(N.bloom)} of nature dmg dealt heals the ally with the lowest HP.` },
    aegis: { name: 'Holy Aegis', el: 'holy', text: `${p(N.aegis)} of holy dmg dealt becomes a shield on the ally with the lowest HP, up to ${p(N.aegisMax)} of its Max HP.` },
    surge: { name: 'Arcane Surge', el: 'arcane', text: each('arcane', `gives the caster ${p(N.surgeCrit)} crit rate and ${p(N.surgeDmg)} crit dmg`) },
    resonance: { name: 'Resonance', summon: true, text: `${p(N.resonance)} of the dmg a character takes is shared equally among its summoned creatures.` },
    harmony: { name: 'Elemental Harmony', text: `All allies deal ${p(N.harmony)} more dmg for each different element on the team.` },
    drums: { name: 'War Drums', text: `All allies deal ${p(N.drums)} more dmg.` },
    core: { name: 'Vital Core', text: `All characters gain ${p(N.core)} Max HP.` },
    titan: { name: 'Giant Slayer', text: `Brutes and the Slime King take ${p(N.titan)} more dmg.` },
    medic: { name: 'Field Medic', text: `Reviving a character costs ${p(N.medic)} less gate HP.` },
    repair: { name: 'Gate Repair', again: true, text: `Restore ${p(N.repair)} of the gate's HP right now. Can appear again.` },
  });
  const Buffs = { ELEMENTS, SUB_ELEMENTS, BUFFS, N, elementOf, elementsOf, canSummon: h => h.sub in SUMMONERS && knows(h, SUMMONERS[h.sub]) };
  if (typeof module !== 'undefined' && module.exports) module.exports = Buffs;
  else root.Buffs = Buffs;
})(typeof self !== 'undefined' ? self : this);
