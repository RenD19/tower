// Semua isi game: kelas, skill, perlengkapan, daerah, musuh, peliharaan, dan misi. Angka penyeimbang ada di T.
const Data = (() => {
  const T = {
    foeHp: 17, foeHpGrow: 1.162, foeDmg: 9, foeDmgGrow: 1.147,
    foeDef: .12, boss: 7, mini: 3.2, stageRounds: 15, trialRounds: 14, // batas ronde tiap pertarungan
    teamHp: 2.5, teamDmg: 1.1, bossSpd: 1.3, comeback: .3, lateFrom: 75, lateHp: 1.033, lateDmg: 1.025, // penyesuaian untuk 3 tokoh; comeback = HP tokoh yang bangkit di gelombang berikutnya; late = musuh tumbuh lebih cepat setelah tahap itu
    resil: 100, resilTurns: 3, bag: 120, maxOffline: 24,
  };

  // Elemen seperti game acuannya: fisik ditambah lima elemen. Tidak ada segitiga; yang berlaku adalah Afinitas penyerang lawan ketahanan musuh.
  const ELEM = {
    fisik: { name: 'Physical', col: '#ffffff', icon: 'sword' }, api: { name: 'Fire', col: '#ff9a5c', icon: 'flame' }, air: { name: 'Water', col: '#8fd8ff', icon: 'drop' },
    angin: { name: 'Wind', col: '#a6ecb0', icon: 'wind' }, cahaya: { name: 'Light', col: '#ffe98a', icon: 'sun' }, gelap: { name: 'Dark', col: '#d3a0ff', icon: 'moon' },
  };
  // buff: true = menguntungkan pemiliknya. Lamanya dihitung dalam giliran pemilik. ail: ailment, peluangnya dibelah dua setiap kali kena lagi; angkanya = pengikis Resilience bos.
  const STATUS = {
    bakar: { name: 'Burn', col: '#ff8a4c', icon: 'flame', text: 'takes Fire DMG every turn' }, racun: { name: 'Erosion', col: '#a8d94a', icon: 'skull', text: 'takes Dark DMG every turn; new Erosion extends it, up to 6 turns' },
    lambat1: { name: 'Slow 1', col: '#b8c6e0', icon: 'swirl', text: 'SPD -15%' }, lambat: { name: 'Slow 2', col: '#9fb4d8', icon: 'swirl', text: 'SPD -30%' }, lemah1: { name: 'Weakened 1', col: '#d8b8b8', icon: 'axe', text: 'ATK -15%' }, lemah: { name: 'Weakened 2', col: '#c9a2a2', icon: 'axe', text: 'ATK -30%' }, pecah: { name: 'Armor Break 2', col: '#e0b080', icon: 'quake', text: 'DEF -30%' },
    rapuh: { name: 'Vulnerability', col: '#ff7d9c', icon: 'heart', text: 'DMG taken +25%' }, retak: { name: 'Shatter', col: '#ffb0c0', icon: 'cross', text: 'DMG taken +5% per stack, up to 3 stacks' }, buta: { name: 'Blind', col: '#8d7fc0', icon: 'moon', text: 'the next action has a 50% chance to miss' }, basah: { name: 'Wet', col: '#6fb4ff', icon: 'drop', text: 'Frozen chance +30%' },
    dingin: { name: 'Cold', col: '#bfeaff', icon: 'ice', text: 'Water DMG taken +5% per stack, up to 10 stacks' }, elek: { name: 'Electro', col: '#ffe45e', icon: 'bolt', text: 'the next Light Technique hit removes it for 50% extra Light DMG, plus the same to 1 enemy within 2 grids' },
    beku: { name: 'Frozen', col: '#a5e8ff', icon: 'ice', text: 'loses the turn', ail: 50 }, pingsan: { name: 'Stun', col: '#ffe45e', icon: 'star', text: 'loses the turn', ail: 50 }, diam: { name: 'Immobilize', col: '#a9b87a', icon: 'leaf', text: 'cannot move', ail: 30 },
    tantang: { name: 'Taunt', col: '#ff9a5c', icon: 'shield', text: 'must attack the hero who used it' }, goyah: { name: 'Resilience Break', col: '#ff8b98', icon: 'quake', text: 'ATK -10%, and Frozen, Stun and Immobilize work again' },
    atk: { name: 'ATK Up', col: '#ffb648', icon: 'sword', buff: true, text: 'raises ATK' }, spd: { name: 'SPD Up', col: '#a6ecb0', icon: 'wind', buff: true, text: 'raises SPD' }, def: { name: 'DEF Up', col: '#8fc7ff', icon: 'shield', buff: true, text: 'raises DEF' },
    boost: { name: 'DMG Boost', col: '#ffd24a', icon: 'star', buff: true, text: 'raises all DMG dealt' }, crit: { name: 'Crit Up', col: '#ff9fb0', icon: 'cross', buff: true, text: 'raises Crit Rate' }, acc: { name: 'Accuracy Up', col: '#ffe98a', icon: 'sun', buff: true, text: 'raises Accuracy' }, move: { name: 'Movement Up', col: '#a6ecb0', icon: 'sepatu', buff: true, text: 'moves farther each turn' },
    reflect: { name: 'Reflect', col: '#fff0a0', icon: 'shield', buff: true, text: 'returns part of DMG taken while shielded' }, siaga: { name: 'Counter', col: '#ffe98a', icon: 'hammer', buff: true, text: 'strikes back at adjacent attackers' }, vigil: { name: 'Vigil', col: '#8fc7ff', icon: 'kiri', buff: true, text: 'takes 50% of a hit; the guarding hero takes the rest' },
  };

  // Urutan kelas: Warrior atau Mage, lalu dua cabang untuk masing-masing. range dan move dalam petak.
  const cl = (name, tier, from, el, atk, hp, spd, crit, def, block, dodge, acc, range, move, role) => ({ name, tier, from, el, atk, hp, spd, crit, def, block, dodge, acc, range, move, role });
  const CLASSES = {
    warrior: { ...cl('Warrior', 1, null, 'fisik', 1, 1.15, 105, .08, .1, .1, .04, .05, 1, 4, 'A balanced close-range fighter'), line: 'pedang' },
    mage: { ...cl('Mage', 1, null, 'api', 1.1, .95, 98, .06, 0, .02, .04, .08, 4, 3, 'A ranged caster with area attacks'), line: 'tongkat' },
    duelist: cl('Duelist', 2, 'warrior', 'fisik', 1.4, 1.4, 135, .16, .1, .06, .12, .12, 1, 5, 'Fast and nimble, with frequent crits'),
    knight: cl('Knight', 2, 'warrior', 'cahaya', 1.35, 1.65, 98, .06, .3, .28, .02, .06, 1, 4, 'Blocks attacks and stuns enemies'),
    sorcerer: cl('Sorcerer', 2, 'mage', 'api', 1.45, 1.15, 102, .1, .02, .02, .05, .1, 4, 3, 'Big area DMG, but fragile'),
    sage: cl('Sage', 2, 'mage', 'angin', 1.3, 1.4, 100, .06, .1, .05, .05, .1, 4, 3, 'Erosion, healing and summons'),
    berserker: cl('Berserker', 3, 'duelist', 'fisik', 2, 1.85, 145, .2, .12, .06, .1, .14, 1, 5, 'Deadlier with every wound'),
    paladin: cl('Paladin', 3, 'knight', 'cahaya', 1.95, 2.3, 102, .08, .4, .34, .02, .1, 1, 4, 'Holy shields and healing'),
    archmage: cl('Archmage', 3, 'sorcerer', 'air', 2.05, 1.5, 106, .13, .05, .03, .06, .14, 5, 3, 'Freezes the whole field'),
    arcanist: cl('Arcanist', 3, 'sage', 'gelap', 1.8, 1.9, 104, .08, .14, .06, .06, .12, 4, 3, 'Golems and plagues that wear enemies down'),
    conqueror: cl('Conqueror', 4, 'berserker', 'fisik', 2.9, 2.5, 155, .24, .15, .08, .12, .18, 1, 5, 'A relentless flurry of cuts'),
    guardian: cl('Guardian', 4, 'paladin', 'cahaya', 2.8, 3.1, 106, .1, .5, .4, .02, .14, 1, 4, 'A living fortress that guards the team'),
    destroyer: cl('Destroyer', 4, 'archmage', 'cahaya', 2.95, 2, 110, .16, .06, .04, .07, .18, 5, 3, 'Drops stars on every enemy'),
    dominator: cl('Dominator', 4, 'arcanist', 'angin', 2.6, 2.6, 108, .1, .18, .08, .07, .16, 5, 3, 'A spirit dragon and spreading curses'),
  };
  const TIER_LEVEL = [0, 1, 18, 42, 75];

  // cd dan time dalam giliran sendiri. dmg = pengali ATK. area: 'satu' | 'dekat' (3x3, atau r petak) | 'diri' (r petak di sekitar tokoh) | 'baris' | 'semua'; hits memukul sasaran acak berulang (single: sasaran sama), multi mengulang ke semua sasaran.
  // dot: [jenis, total pengali selama 3 giliran]. st: [status, peluang, giliran]. knock = petak terdorong. leap = lompat sejauh itu. ls = Lifesteal dari dmg.
  // Efek tim: healTo dan shieldTo 'all' | 'low' (sekutu dengan HP% terendah) | 'both' (diri dan 'low'); ally = buff untuk sekutu lain; top = buff untuk sekutu ber-ATK tertinggi; taunt = radius; cleanse = dispel semua sekutu.
  const s = (name, cls, icon, col, el, cd, o) => ({ name, cls, icon, col, el, cd, area: 'satu', ...o });
  const SKILLS = {
    tebas: s('Flash Slash', 'warrior', 'sword', '#ffd98a', 'fisik', 2, { dmg: 2 }),
    pusaran: s('Whirlwind', 'warrior', 'swirl', '#9fd8ff', 'fisik', 3, { dmg: .44, multi: 4, area: 'diri', r: 1 }),
    hantam: s('Shield Bash', 'warrior', 'shield', '#ffb648', 'fisik', 3, { dmg: 1.7, knock: 1, st: ['pingsan', .4, 1] }),
    napas: s('Battle Breath', 'warrior', 'heart', '#ff8099', 'cahaya', 5, { hurt: 1, heal: .18, buff: { crit: .1 }, time: 3 }),
    apibola: s('Fireball', 'mage', 'flame', '#ff8a4c', 'api', 2, { dmg: 1.1, dot: ['bakar', .5], area: 'dekat' }),
    pakues: s('Ice Spike', 'mage', 'ice', '#a5e8ff', 'air', 3, { dmg: 1.6, area: 'baris', st: ['beku', .4, 1], cold: 2 }),
    percik: s('Spark Volley', 'mage', 'bolt', '#ffe45e', 'angin', 3, { dmg: .62, hits: 5, single: 1 }),
    embun: s('Dewdrop', 'mage', 'drop', '#7ee0b5', 'air', 5, { heal: .22, healTo: 'low', dispel: 1 }),
    tikam: s('Rapid Thrusts', 'duelist', 'sword', '#ff9fb0', 'fisik', 3, { dmg: .8, hits: 5 }),
    angin: s('Wind Step', 'duelist', 'wind', '#b8f5d8', 'angin', 5, { buff: { spd: .5, atk: .15, move: 2 }, ally: { spd: .25, move: 1 }, time: 3 }),
    bulan: s('Moon Cleave', 'duelist', 'moon', '#e6dcff', 'gelap', 3, { dmg: 2.4, area: 'dekat', leap: 5, st: ['pecah', .5, 2] }),
    dinding: s('Steel Wall', 'knight', 'shield', '#b9c9e8', 'fisik', 4, { shieldDef: 5, taunt: 3 }),
    tombak: s('Spear Thrust', 'knight', 'sword', '#ffd98a', 'cahaya', 3, { dmg: 2.6, area: 'baris', st: ['pecah', .7, 2] }),
    sumpah: s("Guardian's Oath", 'knight', 'heart', '#ffb648', 'cahaya', 5, { heal: .16, cleanse: 1, buff: { def: .5, boost: .25 }, ally: { boost: .25 }, time: 3 }),
    bara: s('Ember Rain', 'sorcerer', 'flame', '#ff6a3d', 'api', 3, { dmg: .66, hits: 6, burnp: .2, burn: .4 }),
    rantai: s('Chain Lightning', 'sorcerer', 'bolt', '#ffe45e', 'cahaya', 3, { dmg: 1.5, area: 'semua', st: ['elek', .65, 3] }),
    fokus: s('Arcane Focus', 'sorcerer', 'star', '#d6a8ff', 'gelap', 5, { buff: { boost: .5, acc: .2 }, ally: { boost: .15 }, time: 3 }),
    rimba: s('Forest Spirit', 'sage', 'leaf', '#8fe07a', 'angin', 5, { summon: 1.15, time: 5 }),
    lumut: s('Moss Venom', 'sage', 'skull', '#a8d94a', 'gelap', 3, { dmg: .6, dot: ['racun', 2.2], area: 'dekat', r: 2 }),
    mataair: s('Healing Spring', 'sage', 'drop', '#7ee0b5', 'air', 5, { heal: .18, healTo: 'all', cleanse: 1, dmg: .7, area: 'semua', st: ['basah', 1, 3] }),
    amuk: s('Rampage', 'berserker', 'axe', '#ff5a5a', 'fisik', 5, { buff: { atk: .5, spd: .25, crit: .1 }, time: 3 }),
    darah: s('Bloodthirst', 'berserker', 'heart', '#ff4d6d', 'gelap', 3, { dmg: 3.8, ls: .3 }),
    gempa: s('Axe Quake', 'berserker', 'axe', '#ffb648', 'fisik', 4, { dmg: 2.9, area: 'diri', r: 2, knock: 1, st: ['pingsan', .35, 1] }),
    cahaya: s('Holy Light', 'paladin', 'sun', '#fff0a0', 'cahaya', 4, { heal: .12, healTo: 'all', dmg: 1.8, area: 'semua', st: ['buta', .5, 2] }),
    palu: s('Dawn Hammer', 'paladin', 'hammer', '#ffd98a', 'cahaya', 3, { dmg: 3.4, area: 'dekat', knock: 2, st: ['pingsan', .5, 1] }),
    berkat: s('Blessed Armor', 'paladin', 'shield', '#fff0a0', 'cahaya', 5, { shieldDef: 6.5, shieldTo: 'both', buff: { reflect: .2 }, time: 3 }),
    badai: s('Blizzard', 'archmage', 'ice', '#c8f3ff', 'air', 4, { dmg: 2.3, area: 'semua', st: ['beku', .35, 1], cold: 3 }),
    tpetir: s('Lightning Spear', 'archmage', 'bolt', '#fff27a', 'cahaya', 3, { dmg: 1.8, multi: 2, area: 'baris' }),
    lingkar: s('Ring of Fire', 'archmage', 'swirl', '#ff8a4c', 'api', 3, { dmg: 2, dot: ['bakar', 1.8], area: 'diri', r: 3 }),
    golem: s('Stone Golem', 'arcanist', 'golem', '#c9b79a', 'fisik', 6, { summon: 1.9, time: 4, shield: .16, shieldTo: 'low' }),
    wabah: s('Violet Plague', 'arcanist', 'skull', '#c77dff', 'gelap', 3, { dmg: .8, dot: ['racun', 3.4], area: 'dekat', r: 2, st: ['lemah1', .6, 2] }),
    restu: s("Forest's Blessing", 'arcanist', 'leaf', '#8fe07a', 'angin', 5, { heal: .24, healTo: 'low', top: { boost: .4 }, time: 3 }),
    seribu: s('Thousand Cuts', 'conqueror', 'sword', '#ff5a7a', 'fisik', 4, { dmg: .9, hits: 11, shat: .3 }),
    titah: s("Conqueror's Decree", 'conqueror', 'sun', '#ffb648', 'api', 5, { dmg: 4.2, area: 'semua', buff: { atk: .35 }, ally: { atk: .2 }, time: 3 }),
    benteng: s('Living Fortress', 'guardian', 'shield', '#8fc7ff', 'cahaya', 5, { shieldDef: 6.5, buff: { def: .6, siaga: .6 }, ally: { vigil: .5 }, time: 3 }),
    hukuman: s("Heaven's Judgment", 'guardian', 'hammer', '#fff0a0', 'cahaya', 4, { dmg: 4.4, area: 'semua', st: ['pingsan', .5, 1] }),
    bintang: s('Falling Star', 'destroyer', 'star', '#ffe45e', 'cahaya', 4, { dmg: 4.4, area: 'semua', st: ['rapuh', .5, 2] }),
    surya: s('Black Sun', 'destroyer', 'sun', '#c77dff', 'api', 4, { dmg: 3.8, dot: ['bakar', 2.8], area: 'dekat', r: 2 }),
    nagaroh: s('Spirit Dragon', 'dominator', 'golem', '#7ef0ff', 'air', 6, { summon: 3, time: 4 }),
    musim: s("Season's End", 'dominator', 'leaf', '#ffb648', 'gelap', 4, { dot: ['racun', 5.4], detonate: 1, area: 'semua', heal: .07, healTo: 'all', st: ['rapuh', .5, 2] }),
  };
  // Charm (skill pasif). add = stat tetap; trig = kejadian di pertarungan; v = perkiraan nilainya untuk angka Kekuatan.
  const p = (name, cls, icon, col, text, o) => { return { name, cls, icon, col, text, pas: true, add: {}, trig: {}, ...o }; };
  Object.assign(SKILLS, {
    otot: p('Iron Muscle', 'warrior', 'zirah', '#b9c9e8', 'HP +{hpp}, DEF +{def}. Allies within 3 grids gain DEF +{bulwark}', { add: { hpp: .1, def: .15 }, trig: { bulwark: .045 }, v: .05 }),
    insting: p('Sword Instinct', 'warrior', 'sword', '#ffd98a', 'Crit Rate +{crit}, Accuracy +{acc}', { add: { crit: .07, acc: .05 }, v: .05 }),
    sirkuit: p('Mana Circuit', 'mage', 'ess', '#c77dff', 'Elemental Mastery +{mast}', { add: { mast: .14 }, v: .06 }),
    selubung: p('Dew Veil', 'mage', 'shield', '#8fd8ff', 'Gains a Shield of {ward} max HP at the start of each wave. When it breaks, adjacent enemies take 100% Wind DMG and are knocked back 1 grid', { trig: { ward: .14 }, v: .06 }),
    tapak: p('Wind Tread', 'duelist', 'sepatu', '#a6ecb0', 'SPD +{spd}, Dodge +{dodge}', { add: { spd: .15, dodge: .05 }, v: .08 }),
    celah: p('Opening Seeker', 'duelist', 'star', '#ff9fb0', 'Crit DMG +{critd}', { add: { critd: .35 }, v: .06 }),
    tameng: p('Living Wall', 'knight', 'kiri', '#8fc7ff', 'Block Rate +{block}, Block Efficiency +{beff}', { add: { block: .12, beff: .08 }, v: .08 }),
    balas: p('Counter Slam', 'knight', 'hammer', '#ffb648', 'After a Block, counters for {counter} DMG', { trig: { counter: .9 }, v: .09 }),
    membara: p('Burning Soul', 'sorcerer', 'flame', '#ff6a3d', 'Fire and Light Affinity +{aff}', { aff: { api: .22, cahaya: .22 }, v: .08 }),
    gema: p('Arcane Echo', 'sorcerer', 'swirl', '#d6a8ff', 'After a Technique, {echo} chance to cut other cooldowns by 1 turn', { trig: { echo: .4 }, v: .09 }),
    akar: p('Root of Life', 'sage', 'leaf', '#8fe07a', 'Heals {regen} max HP each turn. Once per battle, revives the first fallen ally at 30% HP', { trig: { regen: .035 }, v: .1 }),
    spora: p('Spores', 'sage', 'skull', '#a8d94a', 'Basic attacks inflict Erosion for {spore} DMG over 3 turns', { trig: { spore: 1 }, v: .08 }),
    didih: p('Boiling Blood', 'berserker', 'heart', '#ff4d6d', 'ATK +{rage} for every 15% HP lost, up to 5 stacks', { trig: { rage: .12 }, v: .12 }),
    doa: p('Dawn Prayer', 'paladin', 'sun', '#fff0a0', 'Once per battle, survives lethal DMG with {revive} HP and removes all debuffs', { trig: { revive: .4 }, v: .16 }),
    hawa: p('Freezing Aura', 'archmage', 'ice', '#c8f3ff', 'Water Affinity +{aff}. Every hit adds 1 Cold stack', { aff: { air: .2 }, trig: { chill: 1 }, v: .12 }),
    panen: p('Soul Harvest', 'arcanist', 'ess', '#c77dff', 'Heals {reap} max HP for each enemy this hero kills', { trig: { reap: .08 }, v: .12 }),
    takluk: p('Thirst for Victory', 'conqueror', 'axe', '#ff5a7a', 'ATK +{zeal} for each enemy the team kills, up to 5 stacks', { trig: { zeal: .1 }, v: .18 }),
    kokoh: p('Fortress Oath', 'guardian', 'tower', '#8fc7ff', 'DMG taken -{guard}, Block Rate +{block}. Allies take {oath} less DMG while this hero stands', { add: { block: .1 }, trig: { guard: .16, oath: .08 }, v: .18 }),
    sisa: p('Stardust', 'destroyer', 'star', '#ffe45e', 'Technique DMG +{skill}, DMG to bosses +{slayer}', { add: { skill: .22 }, trig: { slayer: .2 }, v: .18 }),
    ikatan: p('Spirit Bond', 'dominator', 'paw', '#7ef0ff', 'Summon and pet DMG +{bond}, Erosion DMG +{venom}', { trig: { bond: .5, venom: .3 }, v: .18 }),
  });
  // Gambar ikon khusus; bentuk efek di lapangan tetap mengikuti icon.
  Object.entries({ tikam: 'cross', seribu: 'cross', gempa: 'quake', rimba: 'spirit', restu: 'spirit', wabah: 'flask', bintang: 'meteor', bara: 'meteor', nagaroh: 'dragon' }).forEach(([k, v]) => { SKILLS[k].art = v; });
  for (const id in SKILLS) { SKILLS[id].id = id; if (!SKILLS[id].el) SKILLS[id].el = null; }
  const SLOT_LEVEL = [1, 3, 8, 18], PASSIVE_LEVEL = [5, 12, 24, 40]; // level pembuka tiap slot
  const COPIES = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32]; // salinan untuk naik ke bintang berikutnya

  const RARITY = [
    { name: 'Common', col: '#a9b0c4', mult: 1, subs: 0 }, { name: 'Uncommon', col: '#74d38f', mult: 1.18, subs: 1 },
    { name: 'Rare', col: '#62b6ff', mult: 1.4, subs: 2 }, { name: 'Epic', col: '#c48bff', mult: 1.7, subs: 2 },
    { name: 'Legendary', col: '#ffb648', mult: 2.1, subs: 3 }, { name: 'Mythic', col: '#ff6f91', mult: 2.6, subs: 4 },
  ];
  const MAT = ['Rusty', 'Iron', 'Sapphire', 'Night', 'Sun', 'Meteor'], set = (item, first) => MAT.map((m, i) => i ? m + ' ' + item : first);
  const GEAR = {
    senjata: { name: 'Weapon', stat: 'atk', base: 6, names: { pedang: set('Blade', 'Rusty Blade'), tongkat: set('Staff', 'Old Branch') } },
    kiri: { name: 'Off-hand', stat: 'atk', base: 3.5, names: { pedang: set('Shield', 'Wooden Shield'), tongkat: set('Tome', 'Worn Tome') } },
    helm: { name: 'Head', stat: 'hp', base: 34, names: set('Helm', 'Straw Hat') },
    zirah: { name: 'Body', stat: 'hp', base: 52, names: set('Armor', 'Burlap Vest') },
    sepatu: { name: 'Feet', stat: 'hp', base: 30, names: set('Boots', 'Worn Sandals') },
    cincin: { name: 'Ring', stat: 'atk', base: 3.5, names: set('Ring', 'Copper Ring') },
  };
  // Nilai sub stat untuk kelangkaan terendah sampai tertinggi.
  const SUBS = {
    atkp: { name: 'ATK', min: .03, max: .1 }, hpp: { name: 'HP', min: .03, max: .12 }, crit: { name: 'Crit Rate', min: .015, max: .05 },
    critd: { name: 'Crit DMG', min: .06, max: .22 }, critres: { name: 'Crit RES', min: .015, max: .05 }, spd: { name: 'SPD', min: .02, max: .08 },
    skill: { name: 'Technique DMG', min: .04, max: .14 }, leech: { name: 'Lifesteal', min: .016, max: .06 }, def: { name: 'DEF', min: .04, max: .14 },
    block: { name: 'Block Rate', min: .015, max: .05 }, beff: { name: 'Block Efficiency', min: .015, max: .05 }, acc: { name: 'Accuracy', min: .015, max: .05 }, dodge: { name: 'Dodge', min: .008, max: .025 },
    mast: { name: 'Elemental Mastery', min: .02, max: .08 }, mastp: { name: 'Physical Mastery', min: .02, max: .08 }, eh: { name: 'Effect Hit Rate', min: .04, max: .14 }, er: { name: 'Effect RES', min: .04, max: .14 }, healb: { name: 'Healing Boost', min: .03, max: .12 },
  };

  // move dan range dalam petak. weak dan res = elemen yang lebih atau kurang mempan. st = [status, peluang, giliran] saat memukul.
  const FOES = {
    slime: { name: 'Slime', el: 'air', hp: 1, atk: .8, def: .8, spd: 80, move: 2, weak: 'api', res: 'air', st: ['lambat1', .25, 2] }, jamur: { name: 'Mushroom', el: 'gelap', hp: 1.35, atk: .85, def: 1, spd: 72, move: 2, weak: 'api', res: 'angin', st: ['racun', .3, 3] },
    babi: { name: 'Boar', el: 'fisik', hp: 1.2, atk: 1.1, def: 1, spd: 100, move: 4, weak: 'angin', res: 'fisik', knock: .3 }, kelelawar: { name: 'Bat', el: 'gelap', hp: .7, atk: .75, def: .5, spd: 150, move: 5, weak: 'cahaya', res: 'gelap', fly: 9, dodge: .15, st: ['buta', .2, 1] },
    kaktus: { name: 'Cactus', el: 'angin', hp: 1.1, atk: .9, def: 1.2, spd: 75, move: 1, range: 4, weak: 'api', res: 'air', st: ['diam', .2, 1] }, kadal: { name: 'Lizard', el: 'api', hp: 1, atk: 1, def: .9, spd: 118, move: 4, weak: 'air', res: 'api', st: ['bakar', .3, 3] },
    mata: { name: 'Eye', el: 'cahaya', hp: .8, atk: 1, def: .6, spd: 90, move: 2, range: 4, weak: 'angin', res: 'gelap', fly: 7, st: ['rapuh', .3, 2] }, hantu: { name: 'Ghost', el: 'gelap', hp: .9, atk: 1, def: .6, spd: 100, move: 3, weak: 'cahaya', res: 'fisik', fly: 4, dodge: .1, st: ['lemah', .3, 2] },
    tengkorak: { name: 'Skeleton', el: 'fisik', hp: 1.05, atk: 1.15, def: 1.1, spd: 95, move: 3, weak: 'cahaya', res: 'gelap', block: .25, st: ['pecah', .3, 2] }, golem: { name: 'Golem', el: 'fisik', hp: 1.9, atk: 1.35, def: 2, spd: 55, move: 2, weak: 'air', res: 'fisik', block: .15, st: ['pingsan', .15, 1] },
  };
  const REGIONS = [
    { name: 'Lantern Fields', foes: ['slime', 'babi', 'jamur'], boss: 'slime', bossName: 'Slime King', hue: 0 },
    { name: 'Moss Forest', foes: ['jamur', 'kelelawar', 'slime'], boss: 'jamur', bossName: 'Mushroom Mother', hue: 1 },
    { name: 'Glass Desert', foes: ['kaktus', 'kadal', 'mata'], boss: 'kadal', bossName: 'Ancient Sand Lizard', hue: 2 },
    { name: 'Mist Marsh', foes: ['hantu', 'slime', 'kelelawar'], boss: 'hantu', bossName: 'Mist Queen', hue: 3 },
    { name: 'Stone Ruins', foes: ['tengkorak', 'golem', 'mata'], boss: 'golem', bossName: 'Gatekeeper', hue: 4 },
    { name: 'Snow Peak', foes: ['kelelawar', 'golem', 'hantu'], boss: 'babi', bossName: 'Giant Ice Boar', hue: 5 },
    { name: 'Ember Crater', foes: ['kadal', 'tengkorak', 'golem'], boss: 'tengkorak', bossName: 'Ash Warlord', hue: 6 },
    { name: 'Shattered Sky', foes: ['mata', 'hantu', 'kadal'], boss: 'mata', bossName: 'Dusk Eye', hue: 7 },
  ];
  const PER_REGION = 15;

  const PETS = {
    kucing: { name: 'Ember Cat', r: 1, hit: 1.2, cd: 3, stat: 'atkp', v: .04, col: '#ff9d5c' },
    katak: { name: 'Dew Frog', r: 1, heal: .03, cd: 5, stat: 'hpp', v: .05, col: '#7ed98a' },
    burung: { name: 'Paper Bird', r: 1, hit: .8, cd: 2, stat: 'spd', v: .04, col: '#d8e6ff' },
    kura: { name: 'Stone Turtle', r: 2, shield: .07, cd: 8, stat: 'def', v: .08, col: '#a9b87a' },
    rubah: { name: 'Dusk Fox', r: 3, hit: 2.4, cd: 3, stat: 'crit', v: .03, col: '#ff7d5c' },
    kunang: { name: 'Firefly Queen', r: 3, heal: .05, cd: 5, stat: 'skill', v: .08, col: '#ffe45e' },
    serigala: { name: 'Moon Wolf', r: 4, hit: 4, cd: 3, stat: 'critd', v: .18, col: '#a9b8ff' },
    naga: { name: 'Lantern Dragon', r: 5, hit: 3.6, area: 'semua', cd: 4, stat: 'atkp', v: .14, col: '#ff6f91' },
  };
  const PET_ODDS = [0, 60, 17, 16, 5.5, 1.5];

  // Ujian harian. Hadiahnya mengikuti tingkat yang sudah dikalahkan.
  const TRIALS = {
    brankas: { name: 'Old Vault', give: 'gold', level: 6, foe: 'mata', desc: 'Gold' },
    tambang: { name: 'Deep Mine', give: 'ore', level: 10, foe: 'golem', desc: 'Ore for gear slots' },
    cekungan: { name: 'Spirit Hollow', give: 'ess', level: 14, foe: 'hantu', desc: 'Essence for skill slots' },
    sarang: { name: 'Lizard Nest', give: 'gear', level: 22, foe: 'kadal', desc: 'Rare gear or better' },
  };
  const TOWER_LEVEL = 12, PET_LEVEL = 16;

  const RES = { gold: 'Gold', gem: 'Gems', ticket: 'Scrolls', wood: 'Wood', stone: 'Stone', ore: 'Ore', ess: 'Essence', egg: 'Eggs', exp: 'EXP', gear: 'Gear' };

  // Misi pemandu, berurutan. Setelah habis, misi tahap terus dibuat otomatis.
  const GUIDE = [
    { t: 'Clear stage 2', k: 'best', n: 2, r: { ticket: 3 }, tab: 'arena' },
    { t: 'Summon skills 3 times', k: 'pulls', n: 3, r: { gold: 200 }, tab: 'skill' },
    { t: 'Upgrade gear slots 3 times', k: 'gearUp', n: 3, r: { ore: 30 }, tab: 'karakter' },
    { t: 'Clear stage 5', k: 'best', n: 5, r: { gem: 300 }, tab: 'arena' },
    { t: 'Upgrade the Cart to level 2', k: 'cart', n: 2, r: { wood: 60, stone: 60 }, tab: 'kemah' },
    { t: 'Claim the cart once', k: 'claims', n: 1, r: { ticket: 5 }, tab: 'kemah' },
    { t: 'Upgrade skill slots 3 times', k: 'skillUp', n: 3, r: { ess: 40 }, tab: 'skill' },
    { t: 'Clear stage 10', k: 'best', n: 10, r: { gem: 500 }, tab: 'arena' },
    { t: 'Clear the Old Vault once', k: 'trials', n: 1, r: { ticket: 5 }, tab: 'jelajah' },
    { t: 'Upgrade the Tent to level 3', k: 'tent', n: 3, r: { wood: 150, stone: 150 }, tab: 'kemah' },
    { t: 'Beat the Slime King at stage 15', k: 'best', n: 15, r: { gem: 800 }, tab: 'arena' },
    { t: 'Reach Tower floor 3', k: 'tower', n: 3, r: { egg: 2 }, tab: 'jelajah' },
    { t: 'Hatch 2 eggs', k: 'hatched', n: 2, r: { gem: 300 }, tab: 'hewan' },
    { t: 'Pick a tier 2 class (level 18)', k: 'tier', n: 2, r: { ticket: 20 }, tab: 'karakter' },
    { t: 'Upgrade the Cart to level 6', k: 'cart', n: 6, r: { gem: 500 }, tab: 'kemah' },
  ];
  const DAILY = [
    { id: 'kill', t: 'Defeat 100 enemies', n: 100, r: { gem: 60 } }, { id: 'claim', t: 'Claim the cart 2 times', n: 2, r: { gem: 60 } },
    { id: 'gear', t: 'Upgrade gear slots 5 times', n: 5, r: { ore: 50 } }, { id: 'pull', t: 'Summon skills 5 times', n: 5, r: { ess: 50 } },
    { id: 'trial', t: 'Finish 3 daily trials', n: 3, r: { ticket: 3 } }, { id: 'all', t: 'Finish the 5 quests above', n: 5, r: { gem: 200, egg: 1 } },
  ];
  return { T, ELEM, STATUS, CLASSES, TIER_LEVEL, SKILLS, SLOT_LEVEL, PASSIVE_LEVEL, COPIES, RARITY, GEAR, SUBS, FOES, REGIONS, PER_REGION, PETS, PET_ODDS, TRIALS, TOWER_LEVEL, PET_LEVEL, RES, GUIDE, DAILY };
})();
if (typeof module !== 'undefined') module.exports = Data;
