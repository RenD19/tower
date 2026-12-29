// Semua isi game: kelas, skill, perlengkapan, daerah, musuh, peliharaan, dan misi. Angka penyeimbang ada di T.
const Data = (() => {
  const T = {
    foeHp: 17, foeHpGrow: 1.162, foeDmg: 2.7, foeDmgGrow: 1.147,
    stageTime: 75, trialTime: 45,
    bag: 60, maxOffline: 24,
  };

  // Urutan kelas: Warrior atau Mage, lalu dua cabang untuk masing-masing.
  const CLASSES = {
    warrior: { name: 'Warrior', tier: 1, line: 'pedang', atk: 1, hp: 1.15, aspd: 1.1, crit: .08, def: .08, range: 20, role: 'Petarung jarak dekat yang seimbang' },
    mage: { name: 'Mage', tier: 1, line: 'tongkat', atk: 1.15, hp: .92, aspd: .95, crit: .06, def: 0, range: 78, role: 'Penyihir jarak jauh dengan serangan area' },
    duelist: { name: 'Duelist', tier: 2, from: 'warrior', atk: 1.35, hp: 1.35, aspd: 1.3, crit: .18, def: .08, range: 20, role: 'Serangan cepat dan sering kritikal' },
    knight: { name: 'Knight', tier: 2, from: 'warrior', atk: 1.4, hp: 1.7, aspd: 1.05, crit: .08, def: .2, range: 20, role: 'Tahan pukul dengan perisai dan stun' },
    sorcerer: { name: 'Sorcerer', tier: 2, from: 'mage', atk: 1.6, hp: 1.12, aspd: 1, crit: .12, def: 0, range: 82, role: 'Damage area besar, tetapi rapuh' },
    sage: { name: 'Sage', tier: 2, from: 'mage', atk: 1.3, hp: 1.4, aspd: 1, crit: .06, def: .08, range: 78, role: 'Racun, penyembuhan, dan makhluk panggilan' },
    berserker: { name: 'Berserker', tier: 3, from: 'duelist', atk: 1.95, hp: 1.75, aspd: 1.4, crit: .22, def: .1, range: 20, role: 'Mengamuk dan menyedot darah' },
    paladin: { name: 'Paladin', tier: 3, from: 'knight', atk: 2.05, hp: 2.3, aspd: 1.1, crit: .1, def: .26, range: 20, role: 'Perisai suci dan penyembuhan' },
    archmage: { name: 'Archmage', tier: 3, from: 'sorcerer', atk: 2.35, hp: 1.45, aspd: 1.05, crit: .15, def: .02, range: 86, role: 'Badai yang mengenai seluruh lapangan' },
    arcanist: { name: 'Arcanist', tier: 3, from: 'sage', atk: 1.85, hp: 1.9, aspd: 1.05, crit: .08, def: .12, range: 80, role: 'Golem dan wabah yang terus menggerogoti' },
    conqueror: { name: 'Conqueror', tier: 4, from: 'berserker', atk: 2.8, hp: 2.4, aspd: 1.5, crit: .26, def: .12, range: 22, role: 'Rentetan tebasan tanpa henti' },
    guardian: { name: 'Guardian', tier: 4, from: 'paladin', atk: 3, hp: 3.1, aspd: 1.15, crit: .12, def: .32, range: 22, role: 'Benteng hidup yang nyaris tak tumbang' },
    destroyer: { name: 'Destroyer', tier: 4, from: 'archmage', atk: 3.4, hp: 2, aspd: 1.1, crit: .18, def: .04, range: 90, role: 'Menjatuhkan bintang ke semua musuh' },
    dominator: { name: 'Dominator', tier: 4, from: 'arcanist', atk: 2.65, hp: 2.65, aspd: 1.1, crit: .1, def: .15, range: 84, role: 'Naga roh dan kutukan yang menyebar' },
  };
  const TIER_LEVEL = [0, 1, 18, 42, 75];

  // dmg = pengali atk; area: 'satu' | 'dekat' | 'semua'; hits memukul sasaran acak berulang; burn = total dmg selama 4 detik.
  const s = (name, cls, icon, col, cd, o) => ({ name, cls, icon, col, cd, area: 'satu', ...o });
  const SKILLS = {
    tebas: s('Tebas Kilat', 'warrior', 'sword', '#ffd98a', 5, { dmg: 2.4 }),
    pusaran: s('Pusaran', 'warrior', 'swirl', '#9fd8ff', 7, { dmg: 1.7, area: 'dekat' }),
    hantam: s('Hantam Perisai', 'warrior', 'shield', '#ffb648', 8, { dmg: 1.7, stun: 1 }),
    napas: s('Napas Tempur', 'warrior', 'heart', '#ff8099', 12, { heal: .14 }),
    apibola: s('Bola Api', 'mage', 'flame', '#ff8a4c', 5, { dmg: 2.1, burn: .8 }),
    pakues: s('Paku Es', 'mage', 'ice', '#a5e8ff', 7, { dmg: 1.7, area: 'dekat', stun: .7 }),
    percik: s('Percik Petir', 'mage', 'bolt', '#ffe45e', 6, { dmg: .85, hits: 4 }),
    embun: s('Tetes Embun', 'mage', 'drop', '#7ee0b5', 12, { heal: .16 }),
    tikam: s('Tikam Beruntun', 'duelist', 'sword', '#ff9fb0', 6, { dmg: .8, hits: 5 }),
    angin: s('Langkah Angin', 'duelist', 'wind', '#b8f5d8', 12, { buff: { aspd: .45 }, time: 6 }),
    bulan: s('Belah Bulan', 'duelist', 'moon', '#e6dcff', 8, { dmg: 2.9, area: 'dekat' }),
    dinding: s('Dinding Baja', 'knight', 'shield', '#b9c9e8', 11, { shield: .24 }),
    tombak: s('Tusuk Tombak', 'knight', 'sword', '#ffd98a', 7, { dmg: 3.4, stun: .9 }),
    sumpah: s('Sumpah Penjaga', 'knight', 'heart', '#ffb648', 13, { heal: .14, buff: { def: .2, atk: .15 }, time: 7 }),
    bara: s('Hujan Bara', 'sorcerer', 'flame', '#ff6a3d', 7, { dmg: .85, hits: 6 }),
    rantai: s('Rantai Petir', 'sorcerer', 'bolt', '#ffe45e', 8, { dmg: 2.1, area: 'semua' }),
    fokus: s('Fokus Arkana', 'sorcerer', 'star', '#d6a8ff', 13, { buff: { atk: .4 }, time: 7 }),
    rimba: s('Roh Rimba', 'sage', 'leaf', '#8fe07a', 14, { summon: 1.1, time: 9 }),
    lumut: s('Racun Lumut', 'sage', 'skull', '#a8d94a', 9, { burn: 3, area: 'semua' }),
    mataair: s('Mata Air', 'sage', 'drop', '#7ee0b5', 12, { heal: .26 }),
    amuk: s('Amuk', 'berserker', 'axe', '#ff5a5a', 13, { buff: { atk: .5, aspd: .2 }, time: 7 }),
    darah: s('Haus Darah', 'berserker', 'heart', '#ff4d6d', 7, { dmg: 4.4, heal: .1 }),
    gempa: s('Gempa Kapak', 'berserker', 'axe', '#ffb648', 10, { dmg: 3.2, area: 'semua', stun: .6 }),
    cahaya: s('Cahaya Suci', 'paladin', 'sun', '#fff0a0', 11, { heal: .2, dmg: 1.8, area: 'semua' }),
    palu: s('Palu Fajar', 'paladin', 'hammer', '#ffd98a', 8, { dmg: 4, area: 'dekat', stun: 1 }),
    berkat: s('Zirah Berkat', 'paladin', 'shield', '#fff0a0', 13, { shield: .38 }),
    badai: s('Badai Salju', 'archmage', 'ice', '#c8f3ff', 11, { dmg: 3.1, area: 'semua', stun: .8 }),
    tpetir: s('Tombak Petir', 'archmage', 'bolt', '#fff27a', 7, { dmg: 5.6 }),
    lingkar: s('Lingkar Api', 'archmage', 'swirl', '#ff8a4c', 9, { dmg: 2.6, burn: 2.2, area: 'dekat' }),
    golem: s('Golem Batu', 'arcanist', 'golem', '#c9b79a', 15, { summon: 1.8, time: 10, shield: .15 }),
    wabah: s('Wabah Ungu', 'arcanist', 'skull', '#c77dff', 9, { burn: 4.6, area: 'semua' }),
    restu: s('Restu Hutan', 'arcanist', 'leaf', '#8fe07a', 13, { heal: .22, buff: { atk: .3 }, time: 7 }),
    seribu: s('Seribu Luka', 'conqueror', 'sword', '#ff5a7a', 9, { dmg: 1, hits: 11 }),
    titah: s('Titah Penakluk', 'conqueror', 'sun', '#ffb648', 12, { dmg: 5, area: 'semua', buff: { atk: .35 }, time: 6 }),
    benteng: s('Benteng Hidup', 'guardian', 'shield', '#8fc7ff', 14, { shield: .5, buff: { def: .25 }, time: 8 }),
    hukuman: s('Hukuman Langit', 'guardian', 'hammer', '#fff0a0', 11, { dmg: 5.2, area: 'semua', stun: 1.2 }),
    bintang: s('Bintang Jatuh', 'destroyer', 'star', '#ffe45e', 11, { dmg: 6.6, area: 'semua' }),
    surya: s('Surya Hitam', 'destroyer', 'sun', '#c77dff', 10, { dmg: 5.4, burn: 3.6, area: 'dekat' }),
    nagaroh: s('Naga Roh', 'dominator', 'golem', '#7ef0ff', 15, { summon: 3, time: 10 }),
    musim: s('Akhir Musim', 'dominator', 'leaf', '#ffb648', 11, { burn: 8, area: 'semua', heal: .15 }),
  };
  // Gambar ikon khusus; bentuk efek di lapangan tetap mengikuti icon.
  Object.entries({ tikam: 'cross', seribu: 'cross', gempa: 'quake', rimba: 'spirit', restu: 'spirit', wabah: 'flask', bintang: 'meteor', bara: 'meteor', nagaroh: 'dragon' }).forEach(([k, v]) => { SKILLS[k].art = v; });
  const SLOT_LEVEL = [1, 3, 8, 18, 35];           // level pembuka tiap slot skill
  const COPIES = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32]; // salinan untuk naik ke bintang berikutnya

  const RARITY = [
    { name: 'Biasa', col: '#a9b0c4', mult: 1, subs: 0 }, { name: 'Bagus', col: '#74d38f', mult: 1.18, subs: 1 },
    { name: 'Langka', col: '#62b6ff', mult: 1.4, subs: 2 }, { name: 'Epik', col: '#c48bff', mult: 1.7, subs: 2 },
    { name: 'Legenda', col: '#ffb648', mult: 2.1, subs: 3 }, { name: 'Mistis', col: '#ff6f91', mult: 2.6, subs: 4 },
  ];
  const GEAR = {
    senjata: { name: 'Senjata', stat: 'atk', base: 6, names: { pedang: ['Pedang Karat', 'Bilah Besi', 'Pedang Safir', 'Taring Malam', 'Pedang Surya', 'Bilah Meteor'], tongkat: ['Ranting Tua', 'Tongkat Ek', 'Tongkat Safir', 'Tongkat Senja', 'Tongkat Surya', 'Tongkat Meteor'] } },
    kiri: { name: 'Tangan kiri', stat: 'atk', base: 3.5, names: { pedang: ['Perisai Kayu', 'Perisai Besi', 'Perisai Safir', 'Perisai Malam', 'Perisai Surya', 'Perisai Meteor'], tongkat: ['Kitab Kusam', 'Kitab Besi', 'Kitab Safir', 'Kitab Senja', 'Kitab Surya', 'Kitab Meteor'] } },
    helm: { name: 'Kepala', stat: 'hp', base: 34, names: ['Topi Jerami', 'Helm Besi', 'Helm Safir', 'Helm Malam', 'Helm Surya', 'Helm Meteor'] },
    zirah: { name: 'Badan', stat: 'hp', base: 52, names: ['Rompi Goni', 'Zirah Besi', 'Zirah Safir', 'Zirah Malam', 'Zirah Surya', 'Zirah Meteor'] },
    sepatu: { name: 'Kaki', stat: 'hp', base: 30, names: ['Sandal Lusuh', 'Sepatu Besi', 'Sepatu Safir', 'Sepatu Malam', 'Sepatu Surya', 'Sepatu Meteor'] },
    cincin: { name: 'Cincin', stat: 'atk', base: 3.5, names: ['Cincin Tembaga', 'Cincin Besi', 'Cincin Safir', 'Cincin Malam', 'Cincin Surya', 'Cincin Meteor'] },
  };
  // Nilai sub stat untuk kelangkaan terendah sampai tertinggi.
  const SUBS = {
    atkp: { name: 'Atk', min: .03, max: .1 }, hpp: { name: 'HP', min: .03, max: .12 }, crit: { name: 'Peluang kritikal', min: .015, max: .05 },
    critd: { name: 'Dmg kritikal', min: .06, max: .22 }, aspd: { name: 'Kecepatan serang', min: .02, max: .07 },
    skill: { name: 'Dmg skill', min: .04, max: .14 }, leech: { name: 'Sedot darah', min: .004, max: .015 }, def: { name: 'Tahan dmg', min: .01, max: .035 },
  };

  const FOES = {
    slime: { hp: 1, dmg: .8, aspd: .7, speed: 26 }, jamur: { hp: 1.35, dmg: .9, aspd: .55, speed: 20 },
    babi: { hp: 1.2, dmg: 1.15, aspd: .75, speed: 42 }, kelelawar: { hp: .7, dmg: .75, aspd: 1.15, speed: 46, fly: 14 },
    kaktus: { hp: 1.1, dmg: .9, aspd: .6, speed: 18, range: 58 }, kadal: { hp: 1, dmg: 1.1, aspd: .9, speed: 38 },
    mata: { hp: .8, dmg: 1.05, aspd: .7, speed: 28, range: 64, fly: 10 }, hantu: { hp: .9, dmg: 1.05, aspd: .8, speed: 30, fly: 5 },
    tengkorak: { hp: 1.05, dmg: 1.2, aspd: .8, speed: 30 }, golem: { hp: 2, dmg: 1.4, aspd: .42, speed: 16 },
  };
  const REGIONS = [
    { name: 'Padang Lentera', foes: ['slime', 'babi', 'jamur'], boss: 'slime', bossName: 'Raja Lendir', hue: 0 },
    { name: 'Hutan Lumut', foes: ['jamur', 'kelelawar', 'slime'], boss: 'jamur', bossName: 'Ibu Jamur', hue: 1 },
    { name: 'Gurun Kaca', foes: ['kaktus', 'kadal', 'mata'], boss: 'kadal', bossName: 'Kadal Pasir Purba', hue: 2 },
    { name: 'Rawa Kabut', foes: ['hantu', 'slime', 'kelelawar'], boss: 'hantu', bossName: 'Ratu Kabut', hue: 3 },
    { name: 'Reruntuhan Batu', foes: ['tengkorak', 'golem', 'mata'], boss: 'golem', bossName: 'Penjaga Gerbang', hue: 4 },
    { name: 'Puncak Salju', foes: ['kelelawar', 'golem', 'hantu'], boss: 'babi', bossName: 'Babi Es Raksasa', hue: 5 },
    { name: 'Kawah Bara', foes: ['kadal', 'tengkorak', 'golem'], boss: 'tengkorak', bossName: 'Panglima Abu', hue: 6 },
    { name: 'Langit Retak', foes: ['mata', 'hantu', 'kadal'], boss: 'mata', bossName: 'Mata Senja', hue: 7 },
  ];
  const PER_REGION = 15;

  const PETS = {
    kucing: { name: 'Kucing Bara', r: 1, hit: 1.2, cd: 3, stat: 'atkp', v: .04, col: '#ff9d5c' },
    katak: { name: 'Katak Embun', r: 1, heal: .03, cd: 5, stat: 'hpp', v: .05, col: '#7ed98a' },
    burung: { name: 'Burung Kertas', r: 1, hit: .8, cd: 2, stat: 'aspd', v: .025, col: '#d8e6ff' },
    kura: { name: 'Kura-kura Batu', r: 2, shield: .07, cd: 8, stat: 'def', v: .02, col: '#a9b87a' },
    rubah: { name: 'Rubah Senja', r: 3, hit: 2.4, cd: 3, stat: 'crit', v: .03, col: '#ff7d5c' },
    kunang: { name: 'Ratu Kunang', r: 3, heal: .05, cd: 5, stat: 'skill', v: .08, col: '#ffe45e' },
    serigala: { name: 'Serigala Bulan', r: 4, hit: 4, cd: 3, stat: 'critd', v: .18, col: '#a9b8ff' },
    naga: { name: 'Naga Lentera', r: 5, hit: 3.6, area: 'semua', cd: 4, stat: 'atkp', v: .14, col: '#ff6f91' },
  };
  const PET_ODDS = [0, 60, 17, 16, 5.5, 1.5];

  // Ujian harian. Hadiahnya mengikuti tingkat yang sudah dikalahkan.
  const TRIALS = {
    brankas: { name: 'Brankas Tua', give: 'gold', level: 6, foe: 'mata', desc: 'Emas' },
    tambang: { name: 'Tambang Dalam', give: 'ore', level: 10, foe: 'golem', desc: 'Bijih untuk slot perlengkapan' },
    cekungan: { name: 'Cekungan Roh', give: 'ess', level: 14, foe: 'hantu', desc: 'Esensi untuk slot skill' },
    sarang: { name: 'Sarang Kadal', give: 'gear', level: 22, foe: 'kadal', desc: 'Perlengkapan Langka ke atas' },
  };
  const TOWER_LEVEL = 12, PET_LEVEL = 16;

  const RES = { gold: 'Emas', gem: 'Permata', ticket: 'Gulungan', wood: 'Kayu', stone: 'Batu', ore: 'Bijih', ess: 'Esensi', egg: 'Telur', exp: 'EXP', gear: 'Perlengkapan' };

  // Misi pemandu, berurutan. Setelah habis, misi tahap terus dibuat otomatis.
  const GUIDE = [
    { t: 'Kalahkan tahap 2', k: 'best', n: 2, r: { ticket: 3 }, tab: 'kemah' },
    { t: 'Panggil skill 3 kali', k: 'pulls', n: 3, r: { gold: 200 }, tab: 'skill' },
    { t: 'Naikkan slot perlengkapan 3 kali', k: 'gearUp', n: 3, r: { ore: 30 }, tab: 'karakter' },
    { t: 'Kalahkan tahap 5', k: 'best', n: 5, r: { gem: 300 }, tab: 'kemah' },
    { t: 'Naikkan Gerobak ke tingkat 2', k: 'cart', n: 2, r: { wood: 60, stone: 60 }, tab: 'kemah' },
    { t: 'Ambil isi gerobak 1 kali', k: 'claims', n: 1, r: { ticket: 5 }, tab: 'kemah' },
    { t: 'Naikkan slot skill 3 kali', k: 'skillUp', n: 3, r: { ess: 40 }, tab: 'skill' },
    { t: 'Kalahkan tahap 10', k: 'best', n: 10, r: { gem: 500 }, tab: 'kemah' },
    { t: 'Selesaikan Brankas Tua 1 kali', k: 'trials', n: 1, r: { ticket: 5 }, tab: 'jelajah' },
    { t: 'Naikkan Tenda ke tingkat 3', k: 'tent', n: 3, r: { wood: 150, stone: 150 }, tab: 'kemah' },
    { t: 'Kalahkan Raja Lendir di tahap 15', k: 'best', n: 15, r: { gem: 800 }, tab: 'kemah' },
    { t: 'Capai lantai 3 di Menara', k: 'tower', n: 3, r: { egg: 2 }, tab: 'jelajah' },
    { t: 'Tetaskan 2 telur', k: 'hatched', n: 2, r: { gem: 300 }, tab: 'hewan' },
    { t: 'Pilih kelas tingkat 2 (level 18)', k: 'tier', n: 2, r: { ticket: 20 }, tab: 'karakter' },
    { t: 'Naikkan Gerobak ke tingkat 6', k: 'cart', n: 6, r: { gem: 500 }, tab: 'kemah' },
  ];
  const DAILY = [
    { id: 'kill', t: 'Kalahkan 100 musuh', n: 100, r: { gem: 60 } }, { id: 'claim', t: 'Ambil isi gerobak 2 kali', n: 2, r: { gem: 60 } },
    { id: 'gear', t: 'Naikkan slot perlengkapan 5 kali', n: 5, r: { ore: 50 } }, { id: 'pull', t: 'Panggil skill 5 kali', n: 5, r: { ess: 50 } },
    { id: 'trial', t: 'Selesaikan 3 ujian harian', n: 3, r: { ticket: 3 } }, { id: 'all', t: 'Selesaikan 5 misi di atas', n: 5, r: { gem: 200, egg: 1 } },
  ];
  return { T, CLASSES, TIER_LEVEL, SKILLS, SLOT_LEVEL, COPIES, RARITY, GEAR, SUBS, FOES, REGIONS, PER_REGION, PETS, PET_ODDS, TRIALS, TOWER_LEVEL, PET_LEVEL, RES, GUIDE, DAILY };
})();
if (typeof module !== 'undefined') module.exports = Data;
