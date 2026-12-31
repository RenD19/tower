// 194 skill kelas I sampai IV, satu baris untuk tiap baris CSV (id = 's' + nomor barisnya). Efeknya sama dengan CSV; hanya nama dan angka kekuatannya yang dibuat sendiri.
// Angka yang tidak ada di CSV: p (kekuatan pukulan, kali ATK), v (besar buff, penyembuhan, perisai), dan sebagian cd. Lihat skill-mapping.csv.
// Technique: t(nomor, nama, kelas, langka, elemen, rupa, cd, bentuk, pilihan, kalimat). rupa = gerakan dan efek lama yang dipinjam (rig.js dan vfx.js), diwarnai ulang mengikuti elemen.
// Bentuk dalam petak: one R | around r | at R r | line lebar panjang | leap R r | dash lebar panjang | chain R n | bounce R n; sekutu: self | low R | allies R | allyAt R r; panggilan: call jenis.
//   Akhiran '#' = kotak (termasuk diagonal). Tanpa '#' = jumlah langkah mendatar dan tegak.
// Pilihan: n = jumlah pukulan, fall = tiap pukulan tambahan ke sasaran sama berkurang, multi = musuh besar bisa kena beberapa kali, big = mendahulukan musuh besar, doom = Doom DMG, zero = Zero Initial CD, pre = dipakai sekali sebelum pertarungan,
//   st = [[status, Base Chance, giliran]], air = Airborne, knock = [peluang, petak, arah], pull = 'me' | 'mid', purge = buff musuh yang dihapus, k = penanganan khusus di battle.js.
const Skills = (() => {
  const R = { r: 2, e: 3, l: 4 }, ICON = { api: 'flame', air: 'drop', angin: 'wind', cahaya: 'sun', gelap: 'moon', fisik: 'sword' }, S = {};
  // Kekuatan dasar satu Technique menurut cooldown, luas, kelangkaan, dan tingkat kelas. Patokannya 4 angka Warrior yang ditemukan di panduan game acuan.
  const POW = [1.1, 1.45, 1.87, 2.3], WIDE = { one: 1, chain: .55, bounce: .6, around: .55, at: .55, line: .65, leap: .6, dash: .65 }, TIER = { warrior: 1, mage: 1, knight: 2, duelist: 2, sorcerer: 2, sage: 2, paladin: 3, berserker: 3, archmage: 3, arcanist: 3 };
  const t = (no, name, cls, rar, el, look, cd, form, o, text) => {
    const [kind, ...rest] = form.split(' '), a = rest.map(x => isNaN(parseInt(x)) ? x : parseInt(x)), d = { id: 's' + no, name, cls, rar: R[rar], type: 'Technique', el, look, icon: ICON[el], cd, kind, a, sq: form.endsWith('#'), n: 1, hit: kind in WIDE, text, ...o };
    if (d.hit && !d.p) { const wide = kind === 'one' || d.k === 'jump' ? 1 : WIDE[kind] * (kind === 'at' && a[1] > 1 || kind === 'around' && a[0] > 1 ? .9 : 1), side = 1 - .08 * ((d.st ? d.st.length : 0) + (d.pull ? .5 : 0) + (d.purge ? .5 : 0)); d.p = +(POW[cd] * wide * side * [0, 0, .92, 1, 1.08][d.rar] * (1 + .1 * ((TIER[cls] || 4) - 1)) / d.n).toFixed(d.n > 2 ? 3 : 2); }
    S[d.id] = d;
  };
  // Charm: c(nomor, nama, kelas, langka, ikon lama, kunci, { v: besar, add: stat, aff: Afinitas, need: syarat supaya berguna }, kalimat). Penanganannya di battle.js memakai kunci k.
  const c = (no, name, cls, rar, look, k, o, text) => { S['s' + no] = { id: 's' + no, name, cls, rar: R[rar], type: 'Charm', pas: true, look, icon: 'book', el: null, k, v: {}, add: {}, text, ...o }; };
  // Class Skill: baris tersendiri di CSV dengan efek yang sama dengan pasangannya, jadi satu tokoh tidak bisa memakai keduanya.
  const K = (no, name, rar, twin) => { const a = S['s' + twin]; S['s' + no] = { ...a, id: 's' + no, name, rar: R[rar], type: 'Class Skill', twin: a.id }; a.twin = 's' + no; };

  // ---- Warrior
  t(3, 'Plain Cut', 'warrior', 'r', 'fisik', 'tebas', 0, 'one 1', {}, '{p} Physical DMG to 1 adjacent enemy');
  t(4, 'Skybreaker Blow', 'warrior', 'l', 'fisik', 'darah', 2, 'one 1', { p: 1.87, big: 1, air: 1 }, '{p} Physical DMG to 1 adjacent enemy, large targets first. Knocks it {airborne}');
  t(5, 'Triple Fang', 'warrior', 'l', 'fisik', 'tikam', 0, 'one 1', { p: .365, n: 3 }, '3 hits of {p} Physical DMG to 1 adjacent enemy');
  t(6, 'Gust Cutter', 'warrior', 'e', 'angin', 'tombak', 1, 'line 1 4', { knock: [.5, 1] }, '{p} Wind DMG in a 1x4 line in front. 50% base chance to knock back 1 grid');
  t(7, 'Four-Way Cut', 'warrior', 'e', 'fisik', 'pusaran', 1, 'around 1', { p: .76 }, '{p} Physical DMG to all enemies within 1 grid');
  t(8, 'Steel Cyclone', 'warrior', 'l', 'fisik', 'pusaran', 1, 'around 1 #', { p: .17, n: 4 }, '4 hits of {p} Physical DMG to all enemies in a 1-grid square');
  t(9, 'Pouncing Cleave', 'warrior', 'r', 'fisik', 'bulan', 1, 'leap 3 1', { st: [['pecah', .5, 2]] }, 'Leaps to an empty grid within 3 grids. {p} Physical DMG to enemies within 1 grid, 50% base chance of {pecah} for 2 turns');
  t(10, 'Undertow Grip', 'warrior', 'r', 'angin', 'angin', 0, 'at 7 1 #', { pull: 'me' }, '{p} Wind DMG in a 1-grid square within 7 grids, and pulls the enemies to the caster');
  t(11, 'Gleamguard', 'warrior', 'e', 'cahaya', 'dinding', 5, 'self', { zero: 1, buff: [['blok', 'v', 3]], v: { v: .2 } }, 'Block Rate and Block Efficiency +{v} for 3 turns');
  t(12, 'Falling Gust', 'warrior', 'r', 'angin', 'apibola', 0, 'at 4 1', {}, '{p} Wind DMG to enemies within 1 grid of a grid up to 4 grids away');
  t(13, 'Battle Fever', 'warrior', 'e', 'fisik', 'amuk', 6, 'self', { zero: 1, buff: [['kritis', 'v', 4]], v: { v: .15 } }, 'Crit Rate +{v} and Crit DMG +{v2} for 4 turns');
  t(14, 'Cliffbreaker', 'warrior', 'l', 'fisik', 'gempa', 1, 'around 2', { air: 1, knock: [.6, 1] }, '{p} Physical DMG to enemies within 2 grids. Knocks them {airborne}, with a 60% base chance to knock back 1 grid');
  t(15, 'Ghost Step Strike', 'warrior', 'e', 'fisik', 'tebas', 0, 'one 1', { k: 'retreat' }, '{p} Physical DMG to 1 adjacent enemy, then the caster moves back 3 grids');
  c(16, 'Keen Sight', 'warrior', 'l', 'insting', '', { add: { crit: .08 } }, 'Crit Rate +{crit}');
  c(17, 'Glass Plating', 'warrior', 'r', 'otot', '', { add: { def: .2 } }, 'DEF +{def}');
  c(18, 'Hearty Blood', 'warrior', 'r', 'akar', '', { add: { hpp: .1 } }, 'HP +{hpp}');
  c(19, 'Ready Guard', 'warrior', 'e', 'tameng', '', { add: { block: .1 } }, 'Block Rate +{block}');
  c(20, 'Catfoot', 'warrior', 'r', 'tapak', '', { add: { spd: .08 } }, 'SPD +{spd}');
  c(21, "Fighter's Core", 'warrior', 'r', 'takluk', '', { add: { atkp: .08 } }, 'ATK +{atkp}');
  c(22, 'Law of Muscle', 'warrior', 'e', 'didih', '', { add: { mastp: .13 }, need: 'fisik' }, 'Physical Mastery +{mastp}');
  c(23, 'Riposte', 'warrior', 'l', 'balas', 'riposte', { v: { v: .8 } }, 'When an enemy within 2 grids uses a Technique: 50% chance to counterattack for {v} Physical DMG');
  c(24, 'Last Rampart', 'warrior', 'e', 'kokoh', 'rampart', { v: { v: 3 } }, 'When HP drops below 50%: gains a shield worth {v} DEF');
  c(25, 'Weeping Edge', 'warrior', 'l', 'panen', 'weep', { v: { v: .06 } }, 'Heals {v} of the DMG dealt by Techniques, up to 50% max HP');
  c(26, 'Killing Rush', 'warrior', 'e', 'celah', 'rush', { v: { v: .05 } }, 'SPD +{v} for each enemy killed, up to 4 stacks');
  c(27, 'Squall Edge', 'warrior', 'r', 'tapak', 'squall', { v: { v: .22 } }, 'Each Technique hit has a 40% chance to deal {v} extra Wind DMG');
  c(28, 'Stonewall Banner', 'warrior', 'l', 'kokoh', 'banner', { v: { v: .15 } }, "The caster and allies in a 3-grid square gain DEF equal to {v} of the caster's DEF. Unique, cannot be dispelled");
  K(1, 'Stonewall Banner: Earthen Oath', 'l', 28); K(2, 'Steel Cyclone: Stormhowl', 'l', 8);

  // ---- Mage
  t(31, 'Droplet Bolt', 'mage', 'r', 'air', 'apibola', 0, 'one 4', {}, '{p} Water DMG to 1 enemy within 4 grids');
  t(32, 'Gale Orb', 'mage', 'e', 'angin', 'percik', 1, 'one 5', { n: 5, min: 3 }, '5 hits of {p} Wind DMG to 1 enemy 3 to 5 grids away');
  t(33, 'Crashing Wave', 'mage', 'l', 'air', 'pakues', 1, 'line 3 4', { fall: .25, multi: 1 }, '{p} Water DMG in a 3x4 area in front. Large targets may be hit up to 3 times, each extra hit 25% weaker');
  t(34, 'Briar Snare', 'mage', 'r', 'angin', 'lumut', 1, 'at 3 1', { st: [['diam', .3, 1]] }, '{p} Wind DMG to enemies within 1 grid of a grid up to 3 grids away. 30% base chance of {diam} for 1 turn');
  t(35, 'Vortex', 'mage', 'e', 'angin', 'badai', 1, 'at 6 2', { air: 1, pull: 'mid' }, '{p} Wind DMG to enemies within 2 grids of a grid up to 6 grids away. Knocks them {airborne} and pulls them to that grid');
  t(36, 'Call Boulder Chief', 'mage', 'e', 'fisik', 'golem', 4, 'call chief', { zero: 1 }, "Summons a Boulder Chief in front of the caster. It acts at once, has {hp} of the caster's HP and {atk} ATK, and stays up to 5 turns");
  t(37, 'Gentle Hand', 'mage', 'e', 'air', 'embun', 1, 'low 7', { v: { heal: .13 }, cure: 1 }, "Heals the ally with the lowest HP% within 7 grids for {heal} of the caster's max HP and dispels 1 random ailment or debuff");
  t(38, 'Ember Ball', 'mage', 'e', 'api', 'apibola', 1, 'at 5 1 #', {}, '{p} Fire DMG in a 1-grid square up to 5 grids away');
  t(39, 'Ring of Cinders', 'mage', 'l', 'api', 'lingkar', 1, 'around 2', {}, '{p} Fire DMG to all enemies within 2 grids');
  t(40, 'Icicle Lance', 'mage', 'r', 'air', 'pakues', 1, 'line 1 5', { st: [['beku', .4, 1]] }, '{p} Water DMG in a 1x5 line in front. 40% base chance of {beku} for 1 turn');
  t(41, 'Seven Breezes', 'mage', 'l', 'angin', 'percik', 2, 'at 6 1', { k: 'breezes', n: 7, fall: .35, p: .42 }, '7 waves of wind blades on a grid up to 6 grids away and the grids left and right of it. Each wave deals {p} Wind DMG within 1 grid, 35% weaker for each extra hit on the same target');
  t(42, 'Hollow Grace', 'mage', 'l', 'cahaya', 'restu', 2, 'allyAt 4 2', { pre: 1, k: 'grace', v: { v: .08, heal: .05 } }, "Allies within 2 grids of a grid up to 4 grids away gain max HP equal to {v} of the caster's for 3 turns (unique). Allies below 30% HP are also healed for 5%");
  t(43, 'Fire Spout', 'mage', 'r', 'api', 'tpetir', 1, 'line 1 3', { n: 3 }, '3 hits of {p} Fire DMG in a 1x3 line in front');
  c(44, 'Restless Aura', 'mage', 'r', 'gema', 'restless', { v: { v: .3 } }, 'Each Technique hit has a 25% chance to deal {v} extra Wind DMG, with a 60% base chance to knock back 1 grid');
  c(45, 'Breeze Barrier', 'mage', 'l', 'selubung', 'breeze', { v: { v: .12, p: .7 } }, 'Before battle: gains a shield of {v} max HP. When it breaks, enemies in a 1-grid square take {p} Wind DMG, with a 100% base chance to be knocked back 1 grid');
  c(46, 'Ember Heart', 'mage', 'r', 'membara', '', { aff: { api: .16 }, need: 'api' }, 'Fire Affinity +{aff}');
  c(47, 'Dewkissed', 'mage', 'r', 'hawa', '', { aff: { air: .16 }, need: 'air' }, 'Water Affinity +{aff}');
  c(48, 'Breeze Murmur', 'mage', 'r', 'tapak', '', { aff: { angin: .16 }, need: 'angin' }, 'Wind Affinity +{aff}');
  c(49, 'Sturdy Spirit', 'mage', 'e', 'akar', '', { add: { hpp: .12 } }, 'HP +{hpp}');
  c(50, 'Overflowing Mana', 'mage', 'l', 'sirkuit', '', { add: { crit: .08 } }, 'Crit Rate +{crit}');
  c(51, 'Element Riddle', 'mage', 'r', 'gema', '', { add: { mast: .1 } }, 'Elemental Mastery +{mast}');
  c(52, 'Clear Mind', 'mage', 'e', 'insting', '', { add: { eh: .16 }, need: 'st' }, 'Effect Hit Rate +{eh}');
  c(53, 'Flash Freeze', 'mage', 'l', 'hawa', 'condense', { v: { v: .35 }, need: 'air' }, 'Water Technique hits have a 50% chance of Condensation: {v} extra Water DMG and a 30% base chance of {beku} for 1 turn');
  c(54, 'Cinder Footprints', 'mage', 'l', 'membara', 'footprints', { v: { v: .3 } }, 'When the caster starts to move: 30% chance to set {bakar} on a grid within 1 grid. It deals {v} Fire DMG');
  c(55, 'Hex Echo', 'mage', 'e', 'spora', 'hex', { v: { v: .04 }, need: 'st' }, 'Technique DMG +{v} for each ailment or debuff on the target, up to 3 stacks');
  c(56, 'Element Skin', 'mage', 'e', 'selubung', '', { add: { eres: .1 } }, 'Elemental RES +{eres}');
  K(29, 'Crashing Wave: Blue Deep', 'l', 33); K(30, 'Hollow Grace: Red Corona', 'l', 42);

  // ---- Knight
  t(58, 'Skull Rattler', 'knight', 'e', 'fisik', 'hantam', 1, 'one 1', { st: [['pingsan', .4, 1]] }, '{p} Physical DMG to 1 adjacent enemy. 40% base chance of {pingsan} for 1 turn');
  t(59, 'Rime Bloom', 'knight', 'r', 'air', 'pusaran', 1, 'around 1 #', {}, '{p} Water DMG to all enemies in a 1-grid square');
  t(60, "Warden's Circle", 'knight', 'r', 'cahaya', 'dinding', 1, 'self', { zero: 1, shield: ['def', 2], v: { shield: 1.6 } }, 'Gains a shield worth {shield} DEF for 2 turns');
  t(61, 'Bouncing Shield', 'knight', 'l', 'fisik', 'hantam', 1, 'bounce 3 3', { st: [['pingsan', .3, 1]] }, '{p} Physical DMG to 1 enemy within 3 grids, then ricochets up to 3 times. Each hit has a 30% base chance of {pingsan} for 1 turn. Large targets may be hit several times');
  t(62, "Challenger's Roar", 'knight', 'e', 'fisik', 'amuk', 1, 'around 3', { pre: 1, taunt: 1 }, '{p} Physical DMG to all enemies within 3 grids and {tantang} for 1 turn');
  t(63, 'Rousing Cry', 'knight', 'l', 'cahaya', 'sumpah', 2, 'allies 5', { pre: 1, buff: [['boost', 'v', 2]], cure: 1, v: { v: .12 } }, 'Allies within 5 grids gain DMG Boost +{v} for 2 turns, and 1 random ailment or debuff is dispelled from each');
  c(64, 'Measured Revenge', 'knight', 'e', 'balas', 'revenge', { v: { v: .03 } }, 'Each time Technique DMG is taken, the next Technique attack deals +{v} DMG, up to 10 stacks');
  c(65, "Winner's Chase", 'knight', 'l', 'takluk', 'chase', { v: { v: .1, s: .15 } }, 'Sunder Efficiency +{s}. Technique DMG +{v} against enemies with ailments or debuffs');
  c(66, 'Sheltered Fury', 'knight', 'r', 'tameng', 'sheltered', { v: { v: .1 } }, 'ATK +{v} while shielded');
  c(67, 'Shield Echo', 'knight', 'l', 'balas', 'echo', { v: { v: 1.4 } }, 'When blocking a Technique: deals Physical DMG worth {v} DEF to the attacker');
  c(68, 'Breaking Tide', 'knight', 'e', 'selubung', 'tide', { v: { v: .6 } }, 'When the shield is fully broken: {v} Water DMG to all enemies within 2 grids and a 100% base chance of 3 {dingin} stacks for 2 turns');
  K(57, "Challenger's Roar: Iron Crown", 'e', 62);

  // ---- Paladin
  t(69, 'Moonlit Net', 'paladin', 'r', 'air', 'mataair', 1, 'around 5', { st: [['dingin', .5, 2]], pull: 'me' }, '{p} Water DMG to all enemies within 5 grids. 50% base chance of 1 {dingin} stack for 2 turns, and pulls them to the caster');
  t(70, 'Urgent Shelter', 'paladin', 'e', 'cahaya', 'berkat', 2, 'low 3', { shield: ['def', 3], v: { shield: 2.6 } }, "Shields the ally with the lowest HP% within 3 grids for {shield} of the caster's DEF, 3 turns");
  t(71, 'Starfall Cleave', 'paladin', 'l', 'fisik', 'palu', 1, 'one 1', { big: 1 }, '{p} Physical DMG to 1 adjacent enemy, large targets first');
  t(72, 'Lane Breaker', 'paladin', 'e', 'fisik', 'tombak', 2, 'dash 3 4', { knock: [1, 1, 'side'] }, 'Charges up to 5 grids straight. {p} Physical DMG in a 3x4 area with a 100% base chance to knock enemies 1 grid sideways');
  t(73, 'Cleansing Beam', 'paladin', 'l', 'cahaya', 'tpetir', 1, 'line 1 5', { doom: 1, purge: 1 }, '{p} Light {doom} in a 1x5 line in front. Dispels 1 random buff');
  c(74, 'Granite Hide', 'paladin', 'r', 'otot', 'granite', { v: { v: .012 } }, 'Each time Technique DMG is taken: DMG taken -{v} for 1 turn, up to 9 stacks');
  c(75, 'Mirror Plate', 'paladin', 'e', 'kokoh', 'mirror', { v: { v: .15 } }, 'While shielded: reflects {v} of the DMG taken as Light DMG, once per Technique attack');
  c(76, 'Wellspring', 'paladin', 'l', 'akar', 'wellspring', { v: { v: .025 } }, 'Heals {v} max HP at the start of each turn');
  c(77, 'Second Dawn', 'paladin', 'l', 'doa', 'dawn', { v: { v: .25 } }, 'The first lethal DMG: survives at 1 HP, heals {v} max HP and removes all effects that can be dispelled');
  c(78, 'Guard Drill', 'paladin', 'r', 'tameng', '', { add: { beff: .08 } }, 'Block Efficiency +{beff}');

  // ---- Guardian
  t(80, 'Quaking Surge', 'guardian', 'e', 'air', 'gempa', 0, 'around 2', {}, '{p} Water DMG to all enemies within 2 grids');
  t(81, 'Frost Pinwheel', 'guardian', 'l', 'air', 'tebas', 1, 'one 1', { k: 'pinwheel' }, '{p} Water DMG to 1 adjacent enemy. 20% of the DMG becomes a shield for 2 turns, up to 50% max HP');
  t(82, 'Four Dawn Blades', 'guardian', 'e', 'cahaya', 'benteng', 1, 'self', { pre: 1, k: 'swords', v: { v: .55 } }, 'Before battle: 4 light swords. Each Technique attack taken uses 1 sword to deal {v} Light DMG to enemies within 1 grid of the attacker');
  t(83, 'Provoking Slam', 'guardian', 'r', 'cahaya', 'hukuman', 1, 'at 4 2', { taunt: 1 }, '{p} Light DMG to enemies within 2 grids of a grid up to 4 grids away, and {tantang} for 1 turn');
  t(84, 'Mirage Edge', 'guardian', 'l', 'cahaya', 'tombak', 1, 'line 3 4', { multi: 1 }, '{p} Light DMG in a 3x4 area in front. Large targets may be hit up to 3 times');
  t(85, 'Whirling Undertow', 'guardian', 'r', 'air', 'pusaran', 1, 'around 3', { knock: [.4, 1, 'in'] }, '{p} Water DMG to all enemies within 3 grids. 40% base chance to knock them 1 grid toward the caster');
  c(86, 'Spirit Bulwark', 'guardian', 'e', 'selubung', 'bulwark', { v: {} }, 'Before battle: 50% of current HP becomes a shield. On victory, HP is restored by the remaining shield');
  c(87, "Watcher's Vow", 'guardian', 'l', 'tameng', 'vow', { v: {} }, "At the start of the turn, grants {vigil} to the allied hero with the lowest HP%: they take 50% DMG and the caster takes the rest, reduced by 1% for each 1% of DEF above that ally's");
  c(88, 'Unbent', 'guardian', 'r', 'doa', 'unbent', { v: { v: .1 } }, 'DMG taken from enemies under {tantang} -{v}');
  c(89, 'Hallowed Guard', 'guardian', 'r', 'kokoh', 'hallowed', { v: { v: .1 }, add: { def: .12 } }, 'DEF +{def}. DEF-based shields granted by the caster are {v} stronger');
  c(90, 'Cold Gleam', 'guardian', 'e', 'hawa', 'gleam', { aff: { air: .12 }, need: 'air' }, 'Water Affinity +{aff}. Water Technique hits have a 100% base chance of 1 {dingin} stack for 2 turns');
  c(91, 'Chilling Presence', 'guardian', 'l', 'hawa', 'chill', { v: { v: .3 } }, 'Enemies that end their turn within 2 grids take {v} Water DMG, with a 50% base chance of 1 {dingin} stack for 2 turns');
  K(79, 'Frost Pinwheel: Winter Envoy', 'l', 81);

  // ---- Duelist
  t(129, 'Lightfoot Dash', 'duelist', 'e', 'fisik', 'tikam', 0, 'dash 1 4', { doom: 1 }, 'Dashes up to 5 grids straight. {p} Physical {doom} to enemies on the 1x4 path. Cannot pass enemies larger than 4 grids');
  t(130, 'Flame Cut', 'duelist', 'r', 'api', 'tebas', 0, 'line 3 2', { doom: 1 }, '{p} Fire {doom} in a 3x2 area in front');
  t(131, 'Cracking Brand', 'duelist', 'e', 'api', 'hantam', 1, 'one 1', { big: 1, st: [['sigil', 9, 2]] }, '{p} Fire DMG to 1 adjacent enemy, large targets first. Inflicts {sigil}');
  t(132, 'Duskfall Sword', 'duelist', 'l', 'fisik', 'seribu', 1, 'line 3 2', { n: 5 }, '5 hits of {p} Physical DMG in a 3x2 area in front');
  t(133, 'Nightfall Leap', 'duelist', 'l', 'gelap', 'bulan', 1, 'leap 5 1', { k: 'jump', big: 1, purge: 1 }, 'Leaps within 5 grids. {p} Dark DMG to 1 adjacent enemy, large targets first. Dispels 1 random buff');
  t(134, 'Fire Mantle', 'duelist', 'r', 'api', 'lingkar', 1, 'allies 3', { k: 'mantle', v: { v: .3 } }, 'The caster and 3 random allies within 3 grids gain {mantel} for 2 turns: {v} Fire DMG to enemies around them. Cannot be dispelled');
  c(135, 'Refusal to Fall', 'duelist', 'l', 'doa', 'refusal', { v: { v: .2 } }, 'The first lethal hit: survives at 1 HP, gains {tebal} for 2 turns and heals {v} max HP');
  c(136, 'Burning Tempo', 'duelist', 'e', 'gema', 'tempo', { v: { v: .06 } }, 'DMG +{v} for every 4 Techniques used, up to 3 stacks');
  c(137, 'Battle-Hardened', 'duelist', 'l', 'otot', 'hardened', { v: { v: .025 } }, 'DMG taken -{v} for every 15% HP lost, up to 5 stacks. Cannot be dispelled');
  c(138, 'Deadly Craft', 'duelist', 'e', 'celah', '', { add: { critd: .22 } }, 'Crit DMG +{critd}');
  c(139, 'Hidden Vigor', 'duelist', 'r', 'akar', 'vigor', { v: { v: .06 } }, 'Healing received +{v} for every 15% HP lost, up to 5 stacks. Cannot be dispelled');
  K(128, 'Duskfall Sword: Crimson Hour', 'l', 132);

  // ---- Berserker
  t(140, 'Demon Grip', 'berserker', 'e', 'gelap', 'amuk', 1, 'self', { buff: [['asura', 'v', 3]], v: { v: .35 } }, 'The next damaging Technique deals {doom} and +{v} DMG');
  t(141, 'Six Eclipses', 'berserker', 'l', 'fisik', 'seribu', 1, 'one 1', { n: 6, big: 1 }, '6 hits of {p} Physical DMG to 1 adjacent enemy, large targets first');
  t(142, 'Ruin Leap', 'berserker', 'l', 'gelap', 'bulan', 1, 'leap 5 2', { air: 1, st: [['pecah', .5, 2]] }, 'Leaps within 5 grids. {p} Dark DMG to enemies within 2 grids, knocks them {airborne}, 50% base chance of {pecah} for 2 turns');
  t(143, "Hunter's Snare", 'berserker', 'e', 'fisik', 'gempa', 1, 'at 4 1 #', { k: 'snare', n: 3, air: 1 }, 'Pulls enemies in a 1-grid square up to 4 grids away in front of the caster, then deals 3 hits of {p} Physical DMG in the 3x3 area in front and knocks them {airborne}');
  t(144, 'Wind Waltz', 'berserker', 'r', 'angin', 'angin', 1, 'allies 3', { pre: 1, k: 'waltz', v: { v: .15 } }, "Allies within 3 grids gain Movement +2 and SPD equal to {v} of the caster's for 2 turns. Unique");
  c(145, 'Draining Edge', 'berserker', 'r', 'panen', 'drain', { v: { v: .015 } }, 'Heals {v} max HP each time a Technique deals Crit DMG');
  c(146, 'Soul Burst', 'berserker', 'l', 'panen', 'burst', { v: { v: .1 } }, 'Single-Hit Technique DMG +{v}. On a kill, 60% of the overkill DMG hits enemies within 2 grids of the target as Fire True DMG');
  c(147, 'Cornered Courage', 'berserker', 'r', 'didih', 'courage', { v: { v: .035 } }, 'DMG +{v} for every 15% HP lost, up to 5 stacks. Cannot be dispelled');
  c(148, 'Judging Mark', 'berserker', 'l', 'celah', 'marks', { v: { v: 1.4 } }, 'Each Technique hit adds 1 Mark. At 10 Marks the enemy takes {v} Physical DMG');
  c(149, 'Soulfire Pact', 'berserker', 'e', 'membara', 'pact', { v: { v: .14 } }, 'Before battle: spends 50% of current HP for DMG Reduction +{v}. Cannot be dispelled');

  // ---- Conqueror
  t(151, 'Hellfire Hymn', 'conqueror', 'r', 'api', 'titah', 1, 'self', { buff: [['requiem', 'v', 2]], v: { v: .05 } }, 'For 2 turns, each turn start heals {v} max HP and dispels 2 random ailments or debuffs');
  t(152, 'Storm of Blades', 'conqueror', 'e', 'angin', 'seribu', 1, 'line 1 4', { n: 3 }, '3 hits of {p} Wind DMG in a 1x4 line in front');
  t(153, 'Heartpiercer', 'conqueror', 'l', 'gelap', 'darah', 1, 'line 3 2', { ls: .1 }, '{p} Dark DMG in a 3x2 area in front. Lifesteal 10%');
  t(154, 'Guttering Blade', 'conqueror', 'l', 'api', 'tebas', 0, 'one 1', { k: 'recast', p: .8 }, '{p} Fire DMG to 1 adjacent enemy. If it survives, 60% chance to cast again, up to 2 extra times per turn');
  t(155, 'Flash Ignition', 'conqueror', 'e', 'api', 'tikam', 1, 'leap 2 1', { k: 'jump', zero: 1 }, 'Leaps next to 1 enemy 2 grids away and deals {p} Fire DMG');
  t(156, 'Dread Shade', 'conqueror', 'r', 'gelap', 'pusaran', 1, 'around 2', { st: [['takut', .6, 2]] }, '{p} Dark DMG to all enemies within 2 grids. 60% base chance of {takut} for 2 turns');
  c(157, 'Blazing Drive', 'conqueror', 'r', 'membara', 'drive', { v: { v: .3 } }, 'When a Technique crits: {v} extra Fire DMG to enemies within 1 grid of the target');
  c(158, 'Piercing Rush', 'conqueror', 'l', 'insting', 'pierce', { v: { v: .1 } }, "Techniques ignore {v} of the target's DEF, plus 10% for each buff on the caster, up to 3 stacks");
  c(159, 'Spirit Crusher', 'conqueror', 'e', 'takluk', 'crusher', { v: { v: .035 } }, "DMG +{v} for every 15% of the target's HP lost, up to 5 stacks");
  c(160, 'Razor Plumes', 'conqueror', 'l', 'tapak', 'plumes', { v: { v: .16 } }, 'Each Technique hit has a 40% chance to summon 1 {orb}. At the end of the turn each orb deals {v} Wind DMG');
  c(161, 'Inner Flame', 'conqueror', 'r', 'didih', 'inner', { v: { v: .15 } }, "DMG taken -{v} during the caster's turn");
  c(162, 'Battle Sense', 'conqueror', 'e', 'insting', 'sense', { v: { v: .09 } }, 'With 3 or fewer enemies within 2 grids: DMG +{v}. With more than 3: DMG taken -{v}');
  K(150, 'Guttering Blade: Pyre Crown', 'l', 154);

  // ---- Sage
  t(200, 'Radiant Renewal', 'sage', 'r', 'cahaya', 'cahaya', 2, 'allies 4', { v: { heal: .11 } }, "Heals all allies within 4 grids for {heal} of the caster's max HP");
  t(201, 'Call Treant Sprout', 'sage', 'l', 'angin', 'rimba', 4, 'call sprout', { zero: 1 }, "Summons a Treant Sprout behind the caster. It acts at once, starts in {siluman}, has {hp} of the caster's HP and {atk} ATK, and stays up to 5 turns");
  t(202, 'Enfeebling Curse', 'sage', 'r', 'gelap', 'wabah', 1, 'at 3 2', { st: [['lemah1', .5, 2]] }, '{p} Dark DMG to enemies within 2 grids of a grid up to 3 grids away. 50% base chance of {lemah1} for 2 turns');
  t(203, 'Call Ember Wolves', 'sage', 'e', 'api', 'rimba', 2, 'call wolf', { zero: 1 }, "Summons 2 Ember Wolves in front of the caster. They act at once, start in {siluman}, have {hp} of the caster's HP and {atk} ATK each, and stay up to 2 turns");
  t(204, 'Umbral Impact', 'sage', 'l', 'gelap', 'surya', 1, 'at 3 2', { k: 'trigger2' }, '{p} Dark DMG to enemies within 2 grids of a grid up to 3 grids away. {racun} on them triggers 2 times at once');
  t(205, 'Night Bolt', 'sage', 'e', 'gelap', 'apibola', 0, 'one 4', { erode: .5, v: { v: .16 } }, '{p} Dark DMG to 1 enemy within 4 grids. 50% base chance of {racun} for {v} DMG per turn');
  c(206, "Healer's Craft", 'sage', 'r', 'akar', '', { add: { healb: .15 }, need: 'heal' }, 'Healing +{healb}');
  c(207, 'Spirit Rupture', 'sage', 'l', 'ikatan', 'rupture', { v: { v: .8 }, need: 'call' }, 'When a summon dies or expires: {v} Dark DMG to enemies within 2 grids of it');
  c(208, 'Return to Life', 'sage', 'l', 'doa', 'revive', { v: { v: .2 } }, "Once per battle: revives a fallen allied hero, heals them for {v} of the caster's max HP and grants {segar} for 2 turns");
  c(209, 'Shade Decay', 'sage', 'e', 'spora', 'decay', { v: { v: .1 }, need: 'gelap' }, 'Dark Technique hits have a 40% base chance of {racun} for {v} DMG per turn');
  c(210, 'Soul Ember', 'sage', 'e', 'ikatan', 'ember', { v: { v: .35 }, need: 'call' }, "Summons' ATK +{v}, but they stay 2 turns less, at least 1 turn");
  K(199, 'Radiant Renewal: Morning Choir', 'r', 200);

  // ---- Arcanist
  t(211, 'Hand from Below', 'arcanist', 'r', 'gelap', 'lumut', 1, 'at 3 2', { st: [['lambat1', .5, 2]] }, '{p} Dark DMG to enemies within 2 grids of a grid up to 3 grids away. 50% base chance of {lambat1} for 2 turns');
  t(212, 'Mana Rupture', 'arcanist', 'e', 'gelap', 'wabah', 1, 'at 3 2', { erode: .5, v: { v: .18 } }, '{p} Dark DMG to enemies within 2 grids of a grid up to 3 grids away. 50% base chance of {racun} for {v} DMG per turn');
  t(213, 'Call Water Sprite', 'arcanist', 'e', 'air', 'rimba', 4, 'call sprite', { zero: 1 }, "Summons a Water Sprite behind the caster. It acts at once, starts in {siluman}, has {hp} of the caster's HP and {atk} ATK, and stays up to 5 turns");
  t(214, 'Shadow of the End', 'arcanist', 'l', 'gelap', 'surya', 2, 'one 3', { k: 'triggerAll', big: 1 }, '{p} Dark DMG to 1 enemy within 3 grids, large targets first. All remaining {racun} on it triggers at once');
  t(215, 'Rage Totem', 'arcanist', 'l', 'api', 'golem', 4, 'call totem', { zero: 1 }, "Plants a Rage Totem within 4 grids, near allies. It acts at once, starts in {siluman}, has {hp} of the caster's HP, and stays up to 5 turns");
  c(216, "Beastcaller's Fury", 'arcanist', 'r', 'ikatan', 'fury', { v: { v: .2 }, need: 'call' }, "Summons' ATK +{v}");
  c(217, 'Gift of Night', 'arcanist', 'r', 'panen', '', { aff: { gelap: .16 }, need: 'gelap' }, 'Dark Affinity +{aff}');
  c(218, 'Spilling Grace', 'arcanist', 'e', 'doa', 'spill', { v: {}, need: 'heal' }, 'Each Technique heal has a 30% chance to also heal allies within 1 grid of the target');
  c(219, 'Chained Misfortune', 'arcanist', 'l', 'spora', 'chained', { v: { v: .14 }, need: 'racun' }, 'Each time {racun} is inflicted: 60% chance to inflict another {racun} for {v} DMG per turn');
  c(220, 'Vengeful Shade', 'arcanist', 'l', 'panen', 'shade', { v: { v: .25 } }, 'The first lethal DMG: survives at 1 HP in {bayang} for 4 global turns: immune to DMG, cannot be healed, DMG +{v}, Technique CDs -2 turns. The caster falls when it ends unless the battle is won');

  // ---- Dominator
  t(221, 'Rune of Madness', 'dominator', 'r', 'gelap', 'fokus', 2, 'one 3', { st: [['gila', .4, 1]] }, '{p} Dark DMG to 1 enemy within 3 grids. 40% base chance of {gila} for 1 turn');
  t(222, 'Spirit Ward', 'dominator', 'r', 'angin', 'restu', 1, 'low 5', { k: 'ward', v: { v: .3 } }, 'Grants 5 {spirit}s to the ally with the lowest HP within 5 grids. A hit above 4% max HP spends 1 Mark to cut its DMG by {v}');
  t(223, 'Call Granite Saurian', 'dominator', 'l', 'fisik', 'nagaroh', 0, 'call rex', { once: 1 }, "Summons a Granite Saurian in front of the caster, once per battle. It has {hp} of the caster's HP and {atk} ATK, and stays until it falls");
  t(224, 'Renewing Shower', 'dominator', 'e', 'air', 'mataair', 0, 'low 7', { k: 'shower', v: { heal: .09 } }, "Heals the ally with the lowest HP% within 7 grids for {heal} of the caster's max HP, 20% more if they are below 50% HP");
  t(225, 'Mirror Decoy', 'dominator', 'l', 'cahaya', 'golem', 3, 'call clone', { zero: 1 }, "Summons a Clone in front of the caster, linked to 1 enemy, large targets first. HP the Clone loses is dealt to that enemy as {truedmg}. It has 60% of the enemy's DEF, stays 3 turns, and allies attack it first");
  t(226, 'Black Starburst', 'dominator', 'e', 'gelap', 'percik', 1, 'one 4', { n: 3 }, '3 hits of {p} Dark DMG to 1 enemy within 4 grids');
  c(227, 'Warped Senses', 'dominator', 'r', 'spora', 'warped', { v: { v: .08 }, need: 'st' }, 'DMG taken -{v} if the attacker has an ailment or debuff');
  c(228, 'Pact Resonance', 'dominator', 'e', 'ikatan', 'resonance', { v: { v: .13 }, need: 'call' }, 'ATK +{v} while a summon is on the field');
  c(229, 'Bonded Recovery', 'dominator', 'r', 'akar', 'bonded', { v: { v: .06 }, need: 'call' }, 'When a summon dies or expires: heals {v} max HP');
  c(230, 'Ghostlight', 'dominator', 'l', 'doa', 'ghostlight', { add: { healb: .12 }, need: 'heal' }, 'Healing +{healb}. Technique healing above full HP becomes a shield for 2 turns');
  c(231, 'Chant of Favor', 'dominator', 'l', 'gema', 'chant', { v: { v: .1 } }, "At the start of the turn, the ally with the highest ATK gains {restu}: DMG +{v} until the caster's next turn. Cannot be dispelled");
  c(232, 'Waning Star', 'dominator', 'e', 'sisa', 'waning', { v: { v: .1 } }, 'At the start of the turn: 1 random buff (ATK, SPD, DEF, DMG Boost or Crit) of {v} until the next turn starts');

  // ---- Sorcerer
  t(271, 'Twinkling Stars', 'sorcerer', 'r', 'cahaya', 'bintang', 1, 'at 6 1', { purge: 1 }, '{p} Light DMG within 1 grid of a grid up to 6 grids away. Dispels 1 random buff');
  t(272, 'Leaping Lightning', 'sorcerer', 'e', 'cahaya', 'rantai', 0, 'chain 4 8', {}, '{p} Light DMG to 1 enemy within 4 grids, then chains to a random enemy within 4 grids up to 8 times. Each enemy is hit once');
  t(273, 'Trail of Embers', 'sorcerer', 'l', 'api', 'lingkar', 1, 'around 3', { n: 2, doom: 1 }, '2 hits of {p} Fire {doom} to enemies within 3 grids');
  t(274, 'Rimeburst', 'sorcerer', 'r', 'air', 'badai', 1, 'at 3 1 #', { st: [['beku', .3, 1]] }, '{p} Water DMG in a 1-grid square up to 3 grids away. 30% base chance of {beku} for 1 turn');
  t(275, 'Gathered Power', 'sorcerer', 'e', 'cahaya', 'fokus', 1, 'self', { buff: [['energi', 'v', 3]], v: { v: .2 } }, 'The next damaging Technique gains Accuracy +{v} and DMG +50%');
  t(276, 'First Ray', 'sorcerer', 'l', 'cahaya', 'tpetir', 1, 'line 1 8', { n: 2, doom: 1 }, '2 hits of {p} Light {doom} in a 1x8 line in front');
  c(277, 'Riddle of Lightning', 'sorcerer', 'r', 'gema', 'riddle', { v: { v: .28 } }, 'Each Technique hit has a 30% chance to deal {v} extra Light DMG');
  c(278, 'Void Shell', 'sorcerer', 'l', 'selubung', 'shell', { v: { v: .15 } }, 'The first time HP drops below 50%: gains a shield of {v} max HP and {hindar} for 2 turns. Cannot be dispelled');
  c(279, "Wind's Double", 'sorcerer', 'e', 'tapak', 'double', { v: { v: .6 }, need: 'angin' }, 'After 3 Wind DMG hits: 30% chance of {v} extra Wind DMG with a 50% base chance to delay the target by 20%');
  c(280, 'Spreading Wildfire', 'sorcerer', 'l', 'membara', 'wildfire', { v: { v: .35 }, need: 'api' }, 'Fire Techniques have a 20% chance to set {bakar} on the grid of the target. It deals {v} Fire DMG');
  c(281, 'Element Accord', 'sorcerer', 'e', 'sirkuit', 'accord', { v: { v: .035 } }, 'Elemental Mastery +{v} for each element among the equipped damaging Techniques, up to 4 stacks');
  K(270, 'Trail of Embers: Comet Queen', 'l', 273);

  // ---- Archmage
  t(282, "Heaven's Wrath", 'archmage', 'l', 'cahaya', 'bintang', 2, 'at 4 3', { k: 'wrath', n: 16, p: .32, fall: .4, big: 1 }, '16 random bolts of {p} Light DMG on enemies within 3 grids of a grid up to 4 grids away, at least 3 of them on the main target. Repeat hits on the same target are 40% weaker');
  t(283, 'Wailing Hurricane', 'archmage', 'l', 'angin', 'badai', 2, 'at 5 2', { n: 5, air: 1 }, '5 hits of {p} Wind DMG within 2 grids of a grid up to 5 grids away. Knocks enemies {airborne}');
  t(284, 'Water Maelstrom', 'archmage', 'r', 'air', 'mataair', 1, 'at 4 2', { pull: 'mid', st: [['basah', .4, 2]] }, '{p} Water DMG within 2 grids of a grid up to 4 grids away. Pulls enemies to the center, 40% base chance of {basah} for 2 turns');
  t(285, 'Meteor Spark', 'archmage', 'e', 'api', 'surya', 1, 'at 5 1 #', { big: 1, burn: .6, v: { v: .25 } }, '{p} Fire DMG in a 1-grid square up to 5 grids away, large targets first. 60% chance to set {bakar} there for {v} Fire DMG');
  t(286, 'Flame Burst', 'archmage', 'e', 'api', 'apibola', 0, 'one 5', {}, '{p} Fire DMG to 1 enemy within 5 grids');
  c(287, 'Light Made Flesh', 'archmage', 'r', 'sisa', '', { aff: { cahaya: .16 }, need: 'cahaya' }, 'Light Affinity +{aff}');
  c(288, 'Rejecting Wind', 'archmage', 'r', 'tapak', 'reject', { v: { v: .4 } }, 'Enemies that enter within 2 grids: 75% chance to take {v} Wind DMG, with a 100% base chance to be knocked back 2 grids. Can repeat');
  c(289, 'Searing Light', 'archmage', 'e', 'sisa', 'searing', { v: { v: .22 } }, 'Each Technique hit has a 50% chance to deal {v} extra Light DMG, with a 30% base chance of {buta}');
  c(290, 'Quick Chant', 'archmage', 'l', 'gema', 'quick', { add: { mast: .08 } }, 'Elemental Mastery +{mast}. Before battle, all Technique cooldowns -1 turn');
  c(291, 'Rime Vigil', 'archmage', 'l', 'hawa', 'vigil', { v: { v: .25, heal: .08 } }, 'End of the turn, if no Technique was used: {es} until the next turn starts (DMG taken -{v}), then heals {heal} max HP');

  // ---- Destroyer
  t(292, 'Starlit Burst', 'destroyer', 'e', 'cahaya', 'bintang', 1, 'at 5 2', { st: [['buta', .3, 2]] }, '{p} Light DMG to enemies within 2 grids of a grid up to 5 grids away. 30% base chance of {buta}');
  t(293, 'Drowning Doom', 'destroyer', 'l', 'air', 'pakues', 2, 'line 3 5', { n: 3, knock: [.5, 1] }, '3 hits of {p} Water DMG in a 3x5 area in front. 50% base chance to knock back 1 grid');
  t(294, 'Gale Spiral', 'destroyer', 'r', 'angin', 'badai', 1, 'at 3 1 #', { n: 3, lacer: .4, v: { v: .2 } }, '3 hits of {p} Wind DMG in a 1-grid square up to 3 grids away. 40% base chance of {luka} for 1 turn: {v} Wind DMG per move');
  t(295, 'Rally the Line', 'destroyer', 'r', 'cahaya', 'sumpah', 2, 'allies 3', { zero: 1, k: 'rally', v: { v: .12 } }, "Allies within 3 grids gain ATK equal to {v} of the caster's for 2 turns (unique), with a 50% chance to advance their next turn by 20%");
  t(296, 'Judging Thunder', 'destroyer', 'l', 'cahaya', 'rantai', 2, 'one 5', { n: 3, big: 1 }, '3 hits of {p} Light DMG to 1 enemy within 5 grids, large targets first');
  t(297, 'Warding Rune', 'destroyer', 'e', 'cahaya', 'berkat', 4, 'self', { zero: 1, buff: [['rune', 'v', 3]], v: { v: .15 } }, 'For 3 turns: direct Technique DMG taken -{v}, and other DMG Reduction effects are 20% stronger');
  c(298, 'Flame Eruption', 'destroyer', 'l', 'membara', 'eruption', { v: { v: .55 }, need: 'api' }, 'When a Fire Technique crits: {v} extra Fire DMG to enemies within 2 grids of the target');
  c(299, 'Splintering Ice', 'destroyer', 'r', 'hawa', 'splinter', { v: { v: .8 }, need: 'beku' }, "When the caster's {beku} is removed from a target: {v} Water DMG");
  c(300, 'Surge Guard', 'destroyer', 'r', 'selubung', 'surge', { v: { v: .05 } }, 'Each time more than 15% max HP is lost in a turn: gains a shield of {v} max HP for 2 turns');
  c(301, 'Warmth of Embers', 'destroyer', 'e', 'membara', 'warmth', { v: { v: .03 }, need: 'bakar' }, 'End of the turn: heals {v} max HP if a grid within 2 grids has {bakar}, plus 10% healing for each extra one, up to 5 stacks');
  c(302, 'Hurricane Elegy', 'destroyer', 'l', 'tapak', 'elegy', { aff: { angin: .13 }, v: { v: .2 }, need: 'angin' }, 'Wind Affinity +{aff}. Wind Techniques have a 35% base chance of {luka} for 1 turn: {v} Wind DMG per move');
  c(303, 'Volatile Spirit', 'destroyer', 'e', 'didih', 'volatile', { v: { v: .02 }, need: 'api' }, 'Each Fire Technique: Crit Rate +{v} for 2 turns, up to 8 stacks');

  // Panggilan. hp, atk, def = bagian dari stat pemanggilnya; spd dan move miliknya sendiri; turns 0 = sampai kalah. Gerakannya rancangan sendiri karena CSV tidak menuliskannya.
  const CALLS = {
    chief: { name: 'Boulder Chief', hp: .7, atk: .72, def: 1.2, spd: 85, range: 1, move: 3, turns: 5, el: 'fisik', art: 'golem', at: 'front', act: 'hits every enemy in a 1-grid square' },
    sprout: { name: 'Treant Sprout', hp: .5, atk: .98, def: .8, spd: 95, range: 4, move: 3, turns: 5, el: 'angin', art: 'rimba', at: 'back', hide: 1, act: 'shoots 1 enemy within 4 grids' },
    wolf: { name: 'Ember Wolf', hp: .3, atk: .72, def: .5, spd: 130, range: 1, move: 5, turns: 2, n: 2, el: 'api', art: 'serigala', at: 'front', hide: 1, act: 'bites 1 enemy' },
    sprite: { name: 'Water Sprite', hp: .45, atk: .59, def: .8, spd: 100, range: 4, move: 3, turns: 5, el: 'air', art: 'katak', at: 'back', hide: 1, heal: .05, act: 'shoots 1 enemy within 4 grids and heals the ally with the lowest HP%' },
    totem: { name: 'Rage Totem', hp: .5, atk: 0, def: 1, spd: 100, range: 0, move: 0, turns: 5, el: 'api', art: 'totem', at: 'near', hide: 1, boost: .1, act: 'gives heroes within 4 grids DMG Boost until its next turn' },
    rex: { name: 'Granite Saurian', hp: 1.3, atk: 1.1, def: 1.5, spd: 90, range: 1, move: 3, turns: 0, el: 'fisik', art: 'nagaroh', at: 'front', act: 'hits every enemy in a 1-grid square' },
    clone: { name: 'Mirror Clone', hp: .4, turns: 3, at: 'front', act: '' },
  };
  return { SKILLS: S, CALLS };
})();
if (typeof module !== 'undefined') module.exports = Skills;
