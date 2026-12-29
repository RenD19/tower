// Semua isi game: kelas, skill, perlengkapan, daerah, musuh, peliharaan, dan misi. Angka penyeimbang ada di T.
const Data = (() => {
  const T = {
    foeHp: 17, foeHpGrow: 1.162, foeDmg: 9, foeDmgGrow: 1.147,
    foeDef: .12, boss: 7, mini: 3.2, stageRounds: 30, trialRounds: 24,
    bag: 60, maxOffline: 24,
  };

  // Elemen seperti game acuannya: fisik ditambah lima elemen. Tidak ada segitiga; yang berlaku adalah Afinitas penyerang lawan ketahanan musuh.
  const ELEM = {
    fisik: { name: 'Fisik', col: '#ffffff', icon: 'sword' }, api: { name: 'Api', col: '#ff9a5c', icon: 'flame' }, air: { name: 'Air', col: '#8fd8ff', icon: 'drop' },
    angin: { name: 'Angin', col: '#a6ecb0', icon: 'wind' }, cahaya: { name: 'Cahaya', col: '#ffe98a', icon: 'sun' }, gelap: { name: 'Gelap', col: '#d3a0ff', icon: 'moon' },
  };
  // buff: true = menguntungkan pemiliknya. Lamanya dihitung dalam giliran pemilik.
  const STATUS = {
    bakar: { name: 'Terbakar', col: '#ff8a4c', icon: 'flame', text: 'kena dmg tiap giliran' }, racun: { name: 'Racun', col: '#a8d94a', icon: 'skull', text: 'kena dmg tiap giliran' },
    lambat: { name: 'Lambat', col: '#9fb4d8', icon: 'swirl', text: 'SPD -30%' }, lemah: { name: 'Lemah', col: '#c9a2a2', icon: 'axe', text: 'ATK -30%' }, pecah: { name: 'Zirah pecah', col: '#e0b080', icon: 'quake', text: 'DEF -30%' },
    rapuh: { name: 'Rapuh', col: '#ff7d9c', icon: 'heart', text: 'dmg diterima +25%' }, buta: { name: 'Buta', col: '#8d7fc0', icon: 'moon', text: '50% meleset' }, basah: { name: 'Basah', col: '#6fb4ff', icon: 'drop', text: 'peluang beku +30%' },
    dingin: { name: 'Dingin', col: '#bfeaff', icon: 'ice', text: 'dmg air diterima +5% per tumpukan' }, beku: { name: 'Beku', col: '#a5e8ff', icon: 'ice', text: 'kehilangan giliran' }, pingsan: { name: 'Pingsan', col: '#ffe45e', icon: 'star', text: 'kehilangan giliran' },
    atk: { name: 'ATK naik', col: '#ffb648', icon: 'sword', buff: true }, spd: { name: 'SPD naik', col: '#a6ecb0', icon: 'wind', buff: true }, def: { name: 'DEF naik', col: '#8fc7ff', icon: 'shield', buff: true },
  };

  // Urutan kelas: Warrior atau Mage, lalu dua cabang untuk masing-masing. range dan move dalam petak.
  const cl = (name, tier, from, el, atk, hp, spd, crit, def, block, dodge, acc, range, move, role) => ({ name, tier, from, el, atk, hp, spd, crit, def, block, dodge, acc, range, move, role });
  const CLASSES = {
    warrior: { ...cl('Warrior', 1, null, 'fisik', 1, 1.15, 105, .08, .1, .1, .04, .05, 1, 4, 'Petarung jarak dekat yang seimbang'), line: 'pedang' },
    mage: { ...cl('Mage', 1, null, 'api', 1.1, .95, 98, .06, 0, .02, .04, .08, 4, 3, 'Penyihir jarak jauh dengan serangan area'), line: 'tongkat' },
    duelist: cl('Duelist', 2, 'warrior', 'fisik', 1.4, 1.4, 135, .16, .1, .06, .12, .12, 1, 5, 'Cepat, lincah, dan sering kritikal'),
    knight: cl('Knight', 2, 'warrior', 'cahaya', 1.35, 1.65, 98, .06, .3, .28, .02, .06, 1, 4, 'Menangkis serangan dan membuat pingsan'),
    sorcerer: cl('Sorcerer', 2, 'mage', 'api', 1.45, 1.15, 102, .1, .02, .02, .05, .1, 4, 3, 'Damage area besar, tetapi rapuh'),
    sage: cl('Sage', 2, 'mage', 'angin', 1.3, 1.4, 100, .06, .1, .05, .05, .1, 4, 3, 'Racun, penyembuhan, dan makhluk panggilan'),
    berserker: cl('Berserker', 3, 'duelist', 'fisik', 2, 1.85, 145, .2, .12, .06, .1, .14, 1, 5, 'Makin terluka makin mematikan'),
    paladin: cl('Paladin', 3, 'knight', 'cahaya', 1.95, 2.3, 102, .08, .4, .34, .02, .1, 1, 4, 'Perisai suci dan penyembuhan'),
    archmage: cl('Archmage', 3, 'sorcerer', 'air', 2.05, 1.5, 106, .13, .05, .03, .06, .14, 5, 3, 'Membekukan seluruh lapangan'),
    arcanist: cl('Arcanist', 3, 'sage', 'gelap', 1.8, 1.9, 104, .08, .14, .06, .06, .12, 4, 3, 'Golem dan wabah yang terus menggerogoti'),
    conqueror: cl('Conqueror', 4, 'berserker', 'fisik', 2.9, 2.5, 155, .24, .15, .08, .12, .18, 1, 5, 'Rentetan tebasan tanpa henti'),
    guardian: cl('Guardian', 4, 'paladin', 'cahaya', 2.8, 3.1, 106, .1, .5, .4, .02, .14, 1, 4, 'Benteng hidup yang nyaris tak tumbang'),
    destroyer: cl('Destroyer', 4, 'archmage', 'cahaya', 2.95, 2, 110, .16, .06, .04, .07, .18, 5, 3, 'Menjatuhkan bintang ke semua musuh'),
    dominator: cl('Dominator', 4, 'arcanist', 'angin', 2.6, 2.6, 108, .1, .18, .08, .07, .16, 5, 3, 'Naga roh dan kutukan yang menyebar'),
  };
  const TIER_LEVEL = [0, 1, 18, 42, 75];

  // cd dan time dalam giliran sendiri. dmg = pengali ATK. area: 'satu' | 'dekat' (3x3) | 'baris' | 'semua'; hits memukul sasaran acak berulang.
  // dot: [jenis, total pengali selama 3 giliran]. st: [status, peluang, giliran]. knock = petak terdorong.
  const s = (name, cls, icon, col, el, cd, o) => ({ name, cls, icon, col, el, cd, area: 'satu', ...o });
  const SKILLS = {
    tebas: s('Tebas Kilat', 'warrior', 'sword', '#ffd98a', 'fisik', 2, { dmg: 2 }),
    pusaran: s('Pusaran', 'warrior', 'swirl', '#9fd8ff', 'angin', 3, { dmg: 1.6, area: 'dekat' }),
    hantam: s('Hantam Perisai', 'warrior', 'shield', '#ffb648', 'fisik', 3, { dmg: 1.7, knock: 1, st: ['pingsan', .5, 1] }),
    napas: s('Napas Tempur', 'warrior', 'heart', '#ff8099', 'cahaya', 5, { heal: .2 }),
    apibola: s('Bola Api', 'mage', 'flame', '#ff8a4c', 'api', 2, { dmg: 1.7, dot: ['bakar', .7] }),
    pakues: s('Paku Es', 'mage', 'ice', '#a5e8ff', 'air', 3, { dmg: 1.5, area: 'dekat', st: ['beku', .3, 1], cold: 2 }),
    percik: s('Percik Petir', 'mage', 'bolt', '#ffe45e', 'angin', 3, { dmg: .75, hits: 4 }),
    embun: s('Tetes Embun', 'mage', 'drop', '#7ee0b5', 'air', 5, { heal: .22 }),
    tikam: s('Tikam Beruntun', 'duelist', 'sword', '#ff9fb0', 'fisik', 3, { dmg: .75, hits: 5 }),
    angin: s('Langkah Angin', 'duelist', 'wind', '#b8f5d8', 'angin', 5, { buff: { spd: .5, atk: .15 }, time: 3 }),
    bulan: s('Belah Bulan', 'duelist', 'moon', '#e6dcff', 'gelap', 3, { dmg: 2.4, area: 'dekat', st: ['pecah', .5, 2] }),
    dinding: s('Dinding Baja', 'knight', 'shield', '#b9c9e8', 'fisik', 4, { shield: .28 }),
    tombak: s('Tusuk Tombak', 'knight', 'sword', '#ffd98a', 'cahaya', 3, { dmg: 2.6, area: 'baris', st: ['pecah', .7, 2] }),
    sumpah: s('Sumpah Penjaga', 'knight', 'heart', '#ffb648', 'cahaya', 5, { heal: .16, buff: { def: .5, atk: .2 }, time: 3 }),
    bara: s('Hujan Bara', 'sorcerer', 'flame', '#ff6a3d', 'api', 3, { dmg: .7, hits: 6 }),
    rantai: s('Rantai Petir', 'sorcerer', 'bolt', '#ffe45e', 'angin', 3, { dmg: 1.6, area: 'semua', st: ['lambat', .4, 2] }),
    fokus: s('Fokus Arkana', 'sorcerer', 'star', '#d6a8ff', 'gelap', 5, { buff: { atk: .45 }, time: 3 }),
    rimba: s('Roh Rimba', 'sage', 'leaf', '#8fe07a', 'angin', 5, { summon: 1.2, time: 4 }),
    lumut: s('Racun Lumut', 'sage', 'skull', '#a8d94a', 'gelap', 3, { dot: ['racun', 2.6], area: 'semua' }),
    mataair: s('Mata Air', 'sage', 'drop', '#7ee0b5', 'air', 5, { heal: .3, dmg: .7, area: 'semua', st: ['basah', 1, 3] }),
    amuk: s('Amuk', 'berserker', 'axe', '#ff5a5a', 'fisik', 5, { buff: { atk: .5, spd: .25 }, time: 3 }),
    darah: s('Haus Darah', 'berserker', 'heart', '#ff4d6d', 'gelap', 3, { dmg: 3.6, heal: .12 }),
    gempa: s('Gempa Kapak', 'berserker', 'axe', '#ffb648', 'fisik', 4, { dmg: 2.7, area: 'semua', st: ['pingsan', .35, 1] }),
    cahaya: s('Cahaya Suci', 'paladin', 'sun', '#fff0a0', 'cahaya', 4, { heal: .2, dmg: 1.8, area: 'semua', st: ['buta', .5, 2] }),
    palu: s('Palu Fajar', 'paladin', 'hammer', '#ffd98a', 'cahaya', 3, { dmg: 3.4, area: 'dekat', knock: 2, st: ['pingsan', .5, 1] }),
    berkat: s('Zirah Berkat', 'paladin', 'shield', '#fff0a0', 'cahaya', 5, { shield: .42 }),
    badai: s('Badai Salju', 'archmage', 'ice', '#c8f3ff', 'air', 4, { dmg: 2.3, area: 'semua', st: ['beku', .35, 1], cold: 3 }),
    tpetir: s('Tombak Petir', 'archmage', 'bolt', '#fff27a', 'angin', 3, { dmg: 3.5, area: 'baris' }),
    lingkar: s('Lingkar Api', 'archmage', 'swirl', '#ff8a4c', 'api', 3, { dmg: 2, dot: ['bakar', 1.8], area: 'dekat' }),
    golem: s('Golem Batu', 'arcanist', 'golem', '#c9b79a', 'fisik', 6, { summon: 1.9, time: 4, shield: .16 }),
    wabah: s('Wabah Ungu', 'arcanist', 'skull', '#c77dff', 'gelap', 3, { dot: ['racun', 4], area: 'semua', st: ['lemah', .6, 2] }),
    restu: s('Restu Hutan', 'arcanist', 'leaf', '#8fe07a', 'angin', 5, { heal: .24, buff: { atk: .35 }, time: 3 }),
    seribu: s('Seribu Luka', 'conqueror', 'sword', '#ff5a7a', 'fisik', 4, { dmg: .85, hits: 11 }),
    titah: s('Titah Penakluk', 'conqueror', 'sun', '#ffb648', 'cahaya', 5, { dmg: 4.2, area: 'semua', buff: { atk: .35 }, time: 3 }),
    benteng: s('Benteng Hidup', 'guardian', 'shield', '#8fc7ff', 'cahaya', 5, { shield: .5, buff: { def: .6 }, time: 3 }),
    hukuman: s('Hukuman Langit', 'guardian', 'hammer', '#fff0a0', 'cahaya', 4, { dmg: 4.4, area: 'semua', st: ['pingsan', .5, 1] }),
    bintang: s('Bintang Jatuh', 'destroyer', 'star', '#ffe45e', 'cahaya', 4, { dmg: 4.4, area: 'semua', st: ['rapuh', .5, 2] }),
    surya: s('Surya Hitam', 'destroyer', 'sun', '#c77dff', 'gelap', 4, { dmg: 4, dot: ['bakar', 3], area: 'dekat' }),
    nagaroh: s('Naga Roh', 'dominator', 'golem', '#7ef0ff', 'air', 6, { summon: 3, time: 4 }),
    musim: s('Akhir Musim', 'dominator', 'leaf', '#ffb648', 'angin', 4, { dot: ['racun', 6.5], area: 'semua', heal: .14, st: ['rapuh', .5, 2] }),
  };
  // Skill pasif. add = stat tetap; trig = kejadian di pertarungan; v = perkiraan nilainya untuk angka Kekuatan.
  const p = (name, cls, icon, col, text, o) => { return { name, cls, icon, col, text, pas: true, add: {}, trig: {}, ...o }; };
  Object.assign(SKILLS, {
    otot: p('Otot Baja', 'warrior', 'zirah', '#b9c9e8', 'HP +{hpp}, DEF +{def}', { add: { hpp: .1, def: .15 }, v: .05 }),
    insting: p('Insting Pedang', 'warrior', 'sword', '#ffd98a', 'Peluang kritikal +{crit}, akurasi +{acc}', { add: { crit: .07, acc: .05 }, v: .05 }),
    sirkuit: p('Sirkuit Mana', 'mage', 'ess', '#c77dff', 'Dmg skill +{skill}', { add: { skill: .14 }, v: .06 }),
    selubung: p('Selubung Embun', 'mage', 'shield', '#8fd8ff', 'Perisai {ward} HP di awal tiap gelombang', { trig: { ward: .14 }, v: .06 }),
    tapak: p('Tapak Angin', 'duelist', 'sepatu', '#a6ecb0', 'SPD +{spd}, menghindar +{dodge}', { add: { spd: .15, dodge: .05 }, v: .08 }),
    celah: p('Cari Celah', 'duelist', 'star', '#ff9fb0', 'Dmg kritikal +{critd}', { add: { critd: .35 }, v: .06 }),
    tameng: p('Dinding Hidup', 'knight', 'kiri', '#8fc7ff', 'Block +{block}', { add: { block: .14 }, v: .08 }),
    balas: p('Balas Hantam', 'knight', 'hammer', '#ffb648', 'Setelah block, balas {counter} ATK', { trig: { counter: .9 }, v: .09 }),
    membara: p('Jiwa Membara', 'sorcerer', 'flame', '#ff6a3d', 'Afinitas api dan angin +{aff}', { aff: { api: .22, angin: .22 }, v: .08 }),
    gema: p('Gema Arkana', 'sorcerer', 'swirl', '#d6a8ff', 'Setelah memakai skill, {echo} peluang jeda skill lain -1', { trig: { echo: .4 }, v: .09 }),
    akar: p('Akar Kehidupan', 'sage', 'leaf', '#8fe07a', 'Pulih {regen} HP tiap giliran', { trig: { regen: .035 }, v: .1 }),
    spora: p('Spora', 'sage', 'skull', '#a8d94a', 'Serangan biasa memberi racun {spore} ATK selama 3 giliran', { trig: { spore: 1 }, v: .08 }),
    didih: p('Darah Mendidih', 'berserker', 'heart', '#ff4d6d', 'ATK naik sampai +{rage} saat HP makin rendah', { trig: { rage: .6 }, v: .12 }),
    doa: p('Doa Fajar', 'paladin', 'sun', '#fff0a0', 'Sekali per pertarungan, bangkit dengan {revive} HP', { trig: { revive: .4 }, v: .16 }),
    hawa: p('Hawa Beku', 'archmage', 'ice', '#c8f3ff', 'Dmg air +{aff}, dan setiap pukulan menambah 1 tumpukan Dingin', { aff: { air: .2 }, trig: { chill: 1 }, v: .12 }),
    panen: p('Panen Jiwa', 'arcanist', 'ess', '#c77dff', 'Pulih {reap} HP tiap musuh tumbang', { trig: { reap: .08 }, v: .12 }),
    takluk: p('Haus Kemenangan', 'conqueror', 'axe', '#ff5a7a', 'ATK +{zeal} tiap musuh tumbang, maksimal 5 tumpukan', { trig: { zeal: .1 }, v: .18 }),
    kokoh: p('Sumpah Benteng', 'guardian', 'tower', '#8fc7ff', 'Dmg diterima -{guard}, block +{block}', { add: { block: .1 }, trig: { guard: .16 }, v: .18 }),
    sisa: p('Abu Bintang', 'destroyer', 'star', '#ffe45e', 'Dmg skill +{skill}, dmg ke bos +{slayer}', { add: { skill: .22 }, trig: { slayer: .2 }, v: .18 }),
    ikatan: p('Ikatan Roh', 'dominator', 'paw', '#7ef0ff', 'Dmg panggilan dan peliharaan +{bond}, dmg racun +{venom}', { trig: { bond: .5, venom: .3 }, v: .18 }),
  });
  // Gambar ikon khusus; bentuk efek di lapangan tetap mengikuti icon.
  Object.entries({ tikam: 'cross', seribu: 'cross', gempa: 'quake', rimba: 'spirit', restu: 'spirit', wabah: 'flask', bintang: 'meteor', bara: 'meteor', nagaroh: 'dragon' }).forEach(([k, v]) => { SKILLS[k].art = v; });
  for (const id in SKILLS) { SKILLS[id].id = id; if (!SKILLS[id].el) SKILLS[id].el = null; }
  const SLOT_LEVEL = [1, 3, 8, 18], PASSIVE_LEVEL = [5, 12, 24, 40]; // level pembuka tiap slot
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
    atkp: { name: 'ATK', min: .03, max: .1 }, hpp: { name: 'HP', min: .03, max: .12 }, crit: { name: 'Peluang kritikal', min: .015, max: .05 },
    critd: { name: 'Dmg kritikal', min: .06, max: .22 }, spd: { name: 'SPD', min: .02, max: .08 },
    skill: { name: 'Dmg skill', min: .04, max: .14 }, leech: { name: 'Sedot darah', min: .004, max: .015 }, def: { name: 'DEF', min: .04, max: .14 },
    block: { name: 'Block', min: .015, max: .05 }, acc: { name: 'Akurasi', min: .015, max: .05 }, dodge: { name: 'Menghindar', min: .008, max: .025 }, mast: { name: 'Penguasaan elemen', min: .02, max: .08 },
  };

  // move dan range dalam petak. weak dan res = elemen yang lebih atau kurang mempan. st = [status, peluang, giliran] saat memukul.
  const FOES = {
    slime: { name: 'Lendir', hp: 1, atk: .8, def: .8, spd: 80, move: 2, weak: 'api', res: 'air', st: ['lambat', .25, 2] }, jamur: { name: 'Jamur', hp: 1.35, atk: .85, def: 1, spd: 72, move: 2, weak: 'api', res: 'angin', st: ['racun', .3, 3] },
    babi: { name: 'Babi hutan', hp: 1.2, atk: 1.1, def: 1, spd: 100, move: 4, weak: 'angin', res: 'fisik', knock: .3 }, kelelawar: { name: 'Kelelawar', hp: .7, atk: .75, def: .5, spd: 150, move: 5, weak: 'cahaya', res: 'gelap', fly: 9, dodge: .15, st: ['buta', .2, 1] },
    kaktus: { name: 'Kaktus', hp: 1.1, atk: .9, def: 1.2, spd: 75, move: 1, range: 4, weak: 'api', res: 'air' }, kadal: { name: 'Kadal', hp: 1, atk: 1, def: .9, spd: 118, move: 4, weak: 'air', res: 'api', st: ['bakar', .3, 3] },
    mata: { name: 'Mata', hp: .8, atk: 1, def: .6, spd: 90, move: 2, range: 4, weak: 'angin', res: 'gelap', fly: 7, st: ['rapuh', .3, 2] }, hantu: { name: 'Hantu', hp: .9, atk: 1, def: .6, spd: 100, move: 3, weak: 'cahaya', res: 'fisik', fly: 4, dodge: .1, st: ['lemah', .3, 2] },
    tengkorak: { name: 'Tengkorak', hp: 1.05, atk: 1.15, def: 1.1, spd: 95, move: 3, weak: 'cahaya', res: 'gelap', block: .25, st: ['pecah', .3, 2] }, golem: { name: 'Golem', hp: 1.9, atk: 1.35, def: 2, spd: 55, move: 2, weak: 'air', res: 'fisik', block: .15, st: ['pingsan', .15, 1] },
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
    burung: { name: 'Burung Kertas', r: 1, hit: .8, cd: 2, stat: 'spd', v: .04, col: '#d8e6ff' },
    kura: { name: 'Kura-kura Batu', r: 2, shield: .07, cd: 8, stat: 'def', v: .08, col: '#a9b87a' },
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
  return { T, ELEM, STATUS, CLASSES, TIER_LEVEL, SKILLS, SLOT_LEVEL, PASSIVE_LEVEL, COPIES, RARITY, GEAR, SUBS, FOES, REGIONS, PER_REGION, PETS, PET_ODDS, TRIALS, TOWER_LEVEL, PET_LEVEL, RES, GUIDE, DAILY };
})();
if (typeof module !== 'undefined') module.exports = Data;
