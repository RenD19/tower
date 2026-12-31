// Semua isi game: kelas, skill, perlengkapan, daerah, musuh, peliharaan, dan misi. Angka penyeimbang ada di T.
const Data = (() => {
  const T = {
    foeHp: 17, foeHpGrow: 1.16, foeDmg: 9, foeDmgGrow: 1.147,
    foeDef: .12, boss: 7, mini: 3.2, stageRounds: 15, trialRounds: 14, // batas ronde tiap pertarungan
    teamHp: 2.5, teamDmg: 1.1, bossSpd: 1.3, comeback: .3, lateFrom: 75, lateHp: 1.02, lateDmg: 1.02, // penyesuaian untuk 3 tokoh; comeback = HP tokoh yang bangkit di gelombang berikutnya; late = musuh tumbuh lebih cepat setelah tahap itu
    resil: 100, resilTurns: 3, bag: 120, maxOffline: 24,
  };

  // Elemen seperti game acuannya: fisik ditambah lima elemen. Tidak ada segitiga; yang berlaku adalah Afinitas penyerang lawan ketahanan musuh.
  const ELEM = {
    fisik: { name: 'Physical', col: '#ffffff', icon: 'sword' }, api: { name: 'Fire', col: '#ff9a5c', icon: 'flame' }, air: { name: 'Water', col: '#8fd8ff', icon: 'drop' },
    angin: { name: 'Wind', col: '#a6ecb0', icon: 'wind' }, cahaya: { name: 'Light', col: '#ffe98a', icon: 'sun' }, gelap: { name: 'Dark', col: '#d3a0ff', icon: 'moon' },
  };
  // buff: true = menguntungkan pemiliknya. Lamanya dihitung dalam giliran pemilik. ail: ailment, peluangnya dibelah dua setiap kali kena lagi; angkanya = pengikis Resilience bos.
  const STATUS = {
    racun: { name: 'Erosion', col: '#a8d94a', icon: 'skull', text: 'takes Dark DMG at the start of each turn for 3 turns. The same skill from the same hero adds 3 turns; different skills deal their DMG separately' },
    beku: { name: 'Frozen', col: '#a5e8ff', icon: 'ice', text: 'cannot move or use skills', ail: 50 }, pingsan: { name: 'Stun', col: '#ffe45e', icon: 'star', text: 'cannot move or use skills, and cooldowns stop', ail: 50 }, diam: { name: 'Immobilize', col: '#a9b87a', icon: 'leaf', text: 'cannot move', ail: 30 },
    gila: { name: 'Frenzy', col: '#ff8ad0', icon: 'swirl', text: 'attacks anyone nearby, friend or foe', ail: 60 },
    lambat1: { name: 'Slow 1', col: '#b8c6e0', icon: 'swirl', text: 'SPD -15%' }, lambat: { name: 'Slow 2', col: '#9fb4d8', icon: 'swirl', text: 'SPD -30%' }, lemah1: { name: 'Weakened 1', col: '#d8b8b8', icon: 'axe', text: 'ATK -15%' }, lemah: { name: 'Weakened 2', col: '#c9a2a2', icon: 'axe', text: 'ATK -30%' }, pecah: { name: 'Armor Break 2', col: '#e0b080', icon: 'quake', text: 'DEF -30%' },
    rapuh: { name: 'Vulnerability', col: '#ff7d9c', icon: 'heart', text: 'DMG taken +25%' }, buta: { name: 'Blind', col: '#8d7fc0', icon: 'moon', text: 'the next damaging Technique has a 50% chance to miss' }, basah: { name: 'Wet', col: '#6fb4ff', icon: 'drop', text: 'Frozen chance +30%' },
    dingin: { name: 'Cold', col: '#bfeaff', icon: 'ice', text: 'Water DMG taken +5% per stack, up to 10 stacks' }, luka: { name: 'Laceration', col: '#8ff0d0', icon: 'wind', text: 'takes Wind DMG on every move, including knockback and pulls. It stacks' },
    sigil: { name: 'Shattering Sigil', col: '#ff9a5c', icon: 'cross', text: 'the next Technique hit deals +60% DMG' }, takut: { name: 'Fear', col: '#b58cff', icon: 'skull', text: 'does not prioritize attacking the one who inflicted it' },
    tantang: { name: 'Taunt', col: '#ff9a5c', icon: 'shield', text: 'must attack the one who used it' }, goyah: { name: 'Resilience Break', col: '#ff8b98', icon: 'quake', text: 'ATK -10%, and Frozen, Stun, Immobilize and Frenzy work again' },
    atk: { name: 'ATK Up', col: '#ffb648', icon: 'sword', buff: true, text: 'raises ATK' }, spd: { name: 'SPD Up', col: '#a6ecb0', icon: 'wind', buff: true, text: 'raises SPD, and Movement if the skill says so' }, def: { name: 'DEF Up', col: '#8fc7ff', icon: 'shield', buff: true, text: 'raises DEF' },
    boost: { name: 'DMG Boost', col: '#ffd24a', icon: 'star', buff: true, text: 'raises all DMG dealt' }, blok: { name: 'Block Up', col: '#8fc7ff', icon: 'kiri', buff: true, text: 'raises Block Rate and Block Efficiency' }, kritis: { name: 'Crit Up', col: '#ff9fb0', icon: 'cross', buff: true, text: 'raises Crit Rate and Crit DMG' },
    mhp: { name: 'Max HP Up', col: '#ff9fb0', icon: 'heart', buff: true, text: 'raises max HP; the current HP% stays the same' }, siaga: { name: 'Counter', col: '#ffe98a', icon: 'hammer', buff: true, text: 'strikes back at adjacent attackers unless airborne' }, vigil: { name: 'Vigil', col: '#8fc7ff', icon: 'kiri', buff: true, text: 'takes 50% of each hit; the guarding hero takes the rest' },
    restu: { name: 'Blessing', col: '#fff0a0', icon: 'sun', buff: true, text: 'raises DMG dealt. One Blessing per character' }, asura: { name: 'Demon Grip', col: '#d3a0ff', icon: 'moon', buff: true, text: 'the next damaging Technique deals Doom DMG and more DMG' }, energi: { name: 'Gathered Power', col: '#ffe98a', icon: 'star', buff: true, text: 'the next damaging Technique gains Accuracy and DMG +50%' },
    mantel: { name: 'Flame', col: '#ff8a4c', icon: 'flame', buff: true, text: 'deals Fire DMG in a 1-grid square around the bearer: when gained, at turn start, after moving, and when enemies come into range' }, requiem: { name: 'Hellfire Hymn', col: '#ff8a4c', icon: 'heart', buff: true, text: 'heals and dispels at the start of each turn' }, rune: { name: 'Warding Rune', col: '#fff0a0', icon: 'shield', buff: true, text: 'less Technique DMG taken' },
    spirit: { name: 'Spirit Mark', col: '#7ef0ff', icon: 'spirit', buff: true, text: 'a hit above 4% max HP spends 1 Mark to cut its DMG' }, siluman: { name: 'Stealth', col: '#b8b0d8', icon: 'moon', buff: true, text: 'cannot be the main target of attacks or heals while an ally can be' }, hindar: { name: 'Dodge', col: '#a6ecb0', icon: 'wind', buff: true, text: '50% chance to be immune to each attack' },
    tebal: { name: 'Indomitable', col: '#ffb648', icon: 'shield', buff: true, text: 'DMG taken -90%' }, segar: { name: 'Revitalization', col: '#7ee0b5', icon: 'heart', buff: true, text: 'DMG taken -90%' }, bayang: { name: 'Shadow Form', col: '#8d7fc0', icon: 'moon', buff: true, text: 'immune to DMG, cannot be healed, not a main target, deals more DMG' }, es: { name: 'Icebound', col: '#a5e8ff', icon: 'ice', buff: true, text: 'less DMG taken until the next turn starts' },
  };
  // Istilah lain yang disebut di kalimat skill.
  const WORDS = {
    bakar: { name: 'Burn', text: 'burning grids last 3 turns. They deal Fire DMG when set, when an enemy moves onto them, and at the start of the turn of an enemy standing there. Repeats from the same skill in one turn are 35% weaker each time, up to 3 times' },
    doom: { name: 'Doom DMG', text: '+100% DMG to enemy shields and to enemy summons' }, truedmg: { name: 'True DMG', text: 'fixed DMG that nothing raises or lowers' }, airborne: { name: 'airborne', text: 'cannot counterattack for a moment. Large targets are immune' }, orb: { name: 'Wind Orb', text: 'at the end of the turn each orb attacks an enemy within 4 grids. Up to 10 orbs' },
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

  // Skill ada di skills.js.
  const { SKILLS, CALLS } = typeof Skills !== 'undefined' ? Skills : require('./skills.js');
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

  // trick = jurus tambahan, dipakai setiap 3 giliran mulai tahap 8: buff, perisai, atau penyembuhan. Bos besar juga memanggil dua anak buah.
  // move dan range dalam petak. weak dan res = elemen yang lebih atau kurang mempan. st = [status, peluang, giliran] saat memukul.
  const FOES = {
    slime: { name: 'Slime', trick: ['perisai', 'Jelly Coat'], el: 'air', hp: 1, atk: .8, def: .8, spd: 80, move: 2, weak: 'api', res: 'air', st: ['lambat1', .25, 2] }, jamur: { name: 'Mushroom', trick: ['sembuh', 'Spore Mend'], el: 'gelap', hp: 1.35, atk: .85, def: 1, spd: 72, move: 2, weak: 'api', res: 'angin', st: ['racun', .3, 3] },
    babi: { name: 'Boar', trick: ['atk', 'Enrage'], el: 'fisik', hp: 1.2, atk: 1.1, def: 1, spd: 100, move: 4, weak: 'angin', res: 'fisik', knock: .3 }, kelelawar: { name: 'Bat', trick: ['spd', 'Swift Wings'], el: 'gelap', hp: .7, atk: .75, def: .5, spd: 150, move: 5, weak: 'cahaya', res: 'gelap', fly: 9, dodge: .15, st: ['buta', .2, 1] },
    kaktus: { name: 'Cactus', trick: ['siaga', 'Thorns'], el: 'angin', hp: 1.1, atk: .9, def: 1.2, spd: 75, move: 1, range: 4, weak: 'api', res: 'air', st: ['diam', .2, 1] }, kadal: { name: 'Lizard', trick: ['atk', 'Heat Up'], el: 'api', hp: 1, atk: 1, def: .9, spd: 118, move: 4, weak: 'air', res: 'api', st: ['rapuh', .2, 2] },
    mata: { name: 'Eye', trick: ['boost', 'Evil Focus'], el: 'cahaya', hp: .8, atk: 1, def: .6, spd: 90, move: 2, range: 4, weak: 'angin', res: 'gelap', fly: 7, st: ['rapuh', .3, 2] }, hantu: { name: 'Ghost', trick: ['boost', 'Haunting'], el: 'gelap', hp: .9, atk: 1, def: .6, spd: 100, move: 3, weak: 'cahaya', res: 'fisik', fly: 4, dodge: .1, st: ['lemah', .3, 2] },
    tengkorak: { name: 'Skeleton', trick: ['blok', 'Raise Guard'], el: 'fisik', hp: 1.05, atk: 1.15, def: 1.1, spd: 95, move: 3, weak: 'cahaya', res: 'gelap', block: .25, st: ['pecah', .3, 2] }, golem: { name: 'Golem', trick: ['perisai', 'Stone Coat'], el: 'fisik', hp: 1.9, atk: 1.35, def: 2, spd: 55, move: 2, weak: 'air', res: 'fisik', block: .15, st: ['pingsan', .15, 1] },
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
  return { T, ELEM, STATUS, WORDS, CALLS, CLASSES, TIER_LEVEL, SKILLS, SLOT_LEVEL, PASSIVE_LEVEL, COPIES, RARITY, GEAR, SUBS, FOES, REGIONS, PER_REGION, PETS, PET_ODDS, TRIALS, TOWER_LEVEL, PET_LEVEL, RES, GUIDE, DAILY };
})();
if (typeof module !== 'undefined') module.exports = Data;
