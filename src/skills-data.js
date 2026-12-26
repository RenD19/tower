// Sub class tiap kelas beserta skill tree-nya. Teks ini tampil di game, jadi tulis dalam bahasa Inggris. Cukup ganti teks di bawah; format dan daftar efeknya ada di README.
// Guardian, Fighter, dan Archer memakai rancangan asli. Sub class dengan "Status: placeholder" masih menunggu rancangan.
// Code: menunjuk aturan khusus di sim.js (SPECIAL); angkanya di sini harus sama dengan yang tertulis di Effect.
(function (root) {
  const SKILL_TEXT = `
CLASS: Guardian

SUBCLASS: Commander
Bonus: HP +15%, dmg reduction +5%
Branches: A = Command, B = Safeguard, C = Charge, D = Ranks

[A1] Encouragement
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: every 6 attacks, heals one ally for 3% / 5% of own HP
Code: encourage every=6 heal=3%/5%

[A2] Command
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: heals 1 / 3 allies for 8% of own HP and grants move speed +50% for 5s
Trigger: cooldown 12s
Code: command count=1/3 heal=8% speed=50% secs=5

[B1] Heavy Armor
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: dmg reduction +5% / +10%

[B2] Safeguard
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: the ally with the lowest HP gains dmg reduction +15% / +20% and a shield worth 10% / 15% of own HP for 10s
Trigger: cooldown 15s
Code: safeguard reduce=15%/20% shield=10%/15% secs=10

[C1] Leader's Soul
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[C2] Charge
Type: active
Requires: C1 level 2
Cost: 2
Max level: 2
Effect: the ally with the highest HP gains atk +30% / +50% and aspd +30% / +50% for 10s
Trigger: cooldown 15s
Code: charge atk=30%/50% aspd=30%/50% secs=10

[D1] Combat Training
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: HP +10% / +20%

[D2] Summon Soldier
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: summons 1 soldier with 20% / 30% of own stats until it dies, up to 2 / 4 soldiers
Trigger: cooldown 15s
Code: summonSoldier part=20%/30% max=2/4

SUBCLASS: Ghoul King
Bonus: HP +20%, aggro +1
Branches: A = Ghoul Wave, B = Undying, C = Rampage, D = Death Scythe

[A1] Ghoul Awakening
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: every 5 attacks, summons 1 ghoul with 10% / 15% of own stats until it dies, up to 4 ghouls
Code: awakening every=5 part=10%/15% max=4

[A2] Ghoul Wave
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: summons 1 extra ghoul with 15% / 25% of own stats for 10s, up to 4 extra ghouls
Trigger: on kill, cooldown 2s
Code: ghoulWave part=15%/25% secs=10 max=4

[B1] Soul Eater
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each enemy or ghoul death grants HP +1% until knocked out, up to 15 / 30 stacks
Code: soulEater hp=1% max=15/30

[B2] Rise Again
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: vanishes and summons 4 ghouls with 10% of own stats for 15s, then returns with 50% / 100% HP after 20s
Trigger: on lethal dmg, cooldown 90s
Code: riseAgain count=4 part=10% secs=15 back=20 hp=50%/100%

[C1] Wrath
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: every 10% HP lost grants atk +5% / +10% for 10s, up to 5 stacks
Code: wrath every=10% atk=5%/10% secs=10 max=5

[C2] Rampage
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: attacks become ranged and deal 2% / 3% of own HP as extra dmg, aspd +20%, for 10s
Trigger: every 40% HP lost
Code: rampage hp=2%/3% aspd=20% secs=10 range=200

[D1] Thirsty Blade
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: heal 5% / 10% of dmg dealt

[D2] Death Scythe
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: throws a scythe that flies out and back, hitting every enemy in its path for 80% / 120% atk + 3% / 5% of own HP each way
Trigger: cooldown 10s
Code: deathScythe dmg=80%/120% hp=3%/5% far=260

SUBCLASS: Abyss Lord
Bonus: HP +15%, atk +10%
Branches: A = Quake, B = Echo, C = Servants, D = Rain of Fire

[A1] Demon Body
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: HP +10% / +20%

[A2] Aftershock
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: enemies in a wide area take 80% / 120% atk + 3% / 5% of own HP and lose 25% / 50% aspd for 5s
Trigger: every 5 attacks
Code: aftershock dmg=80%/120% hp=3%/5% aspd=25%/50% secs=5 radius=150

[B1] Absorption
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each enemy hit grants atk +1% / +2% and dmg reduction +0.5% for 5s, up to 20 stacks
Code: absorption atk=1%/2% reduce=0.5% secs=5 max=20

[B2] Echo
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: stomps at 1 / 2 random enemies for 80% atk + 3% of own HP in an area, 10% chance to stun for 2s
Trigger: every 5 attacks
Code: echo count=1/2 dmg=80% hp=3% stun=10% secs=2 radius=70

[C1] Abyssal Power
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[C2] Summon Imp
Type: active
Requires: C1 level 2
Cost: 2
Max level: 2
Effect: summons 3 / 4 imps with 20% of own stats for 20s, each slain imp heals 6% of own HP
Trigger: cooldown 25s
Code: summonImp count=3/4 part=20% secs=20 heal=6%

[D1] Burning Skin
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: attackers take 1% / 2% of own HP as dmg
Code: thorns hp=1%/2%

[D2] Meteor Shower
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: drops 3 / 5 meteors at random spots nearby, each dealing 50% atk + 2% of own HP in an area
Trigger: every 5 attacks
Code: meteorShower count=3/5 dmg=50% hp=2% radius=60 spread=150

CLASS: Fighter

SUBCLASS: Warrior
Bonus: atk +10%, dmg reduction +5%
Branches: A = Holy Sword, B = Magic Sword, C = Holy Shield, D = Sword Wave

[A1] Sword Blessing
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[A2] Sword Judgment
Type: active
Requires: A1 level 2
Cost: 2
Max level: 2
Effect: strikes the 2 closest enemies for 120% / 180% atk + 3% / 5% of own HP
Trigger: every 4 attacks
Code: judgment count=2 dmg=120%/180% hp=3%/5% radius=110

[B1] Absorbing Blade
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: heal 5% / 10% of dmg dealt

[B2] Orbiting Swords
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: 1 / 2 swords circle you for 5s, each dealing 30% atk + 2% of own HP per second
Trigger: cooldown 12s
Code: orbitSwords count=1/2 dmg=30% hp=2% secs=5 radius=60

[C1] Retaliation Armor
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: dmg reduction +5% / +10%, attackers take 2% / 3% of own HP as dmg
Code: thorns reduce=5%/10% hp=2%/3%

[C2] Holy Shield
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: blocks the next 4 / 5 hits for 5s
Trigger: after taking 10 hits
Code: holyShield count=4/5 secs=5

[D1] Swift Swing
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: aspd +5% / +10%

[D2] Sword Wave
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: hits every enemy in the wave's path for 40% / 70% atk + 2% / 3% of own HP
Trigger: every attack, 40% chance
Code: swordWave dmg=40%/70% hp=2%/3%

SUBCLASS: Vampire Lord
Bonus: HP +20%, heal 5% of dmg dealt
Branches: A = Blood Pool, B = Blood Claws, C = Bats, D = Blood Rampage

[A1] Thick Blood
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: HP +10% / +20%

[A2] Blood Pool
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: nearby enemies take 20% atk + 2% of own HP per second, atk -25% and move speed -25%, for 3s / 5s
Trigger: every 5 attacks
Code: bloodPool dmg=20% hp=2% atk=25% slow=25% secs=3/5 radius=80

[B1] Sharp Claws
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[B2] Blood Energy
Type: active
Requires: B1 level 2, cannot combine with A2
Cost: 3
Max level: 2
Effect: fires 1 / 2 blood orbs, each dealing 30% atk + 1% of own HP in a small area
Trigger: every attack
Code: bloodEnergy count=1/2 dmg=30% hp=1% radius=40

[C1] Shared Blood
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each attack heals one ally for 5% / 10% of atk
Code: sharedBlood heal=5%/10%

[C2] Summon Bat
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: summons 1 bat with 20% / 30% of own stats for 15s, up to 3 bats
Trigger: every 5 attacks
Code: summonBat part=20%/30% secs=15 max=3

[D1] Bloodlust
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each attack costs 2% of current HP and grants atk +3% / +6% and aspd +2% / +4% for 5s, up to 10 stacks
Code: bloodlust cost=2% atk=3%/6% aspd=2%/4% secs=5 max=10

[D2] Crimson Nova
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: nearby enemies take 120% / 180% atk + 3% / 5% of own HP
Trigger: every 25% HP lost
Code: nova dmg=120%/180% hp=3%/5% radius=90

SUBCLASS: Witch
Bonus: atk +10%, dodge +5%
Branches: A = Clones, B = Ambush, C = Phantom, D = Bloom

[A1] Illusion
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: every 4 attacks, summons 1 clone with 20% / 30% of own stats near a random enemy for 5s
Code: illusion every=4 part=20%/30% secs=5

[A2] Mirror Image
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: summons 1 / 2 clones with 30% of own stats around you for 10s
Trigger: cooldown 10s
Code: mirrorImage count=1/2 part=30% secs=10

[B1] Magic Dagger
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[B2] Flash Ambush
Type: active
Requires: B1 level 2, cannot combine with A2
Cost: 3
Max level: 2
Effect: blinks to an enemy and deals 120% / 180% atk to enemies around it
Trigger: cooldown 10s
Code: flashAmbush dmg=120%/180% radius=90

[C1] Ethereal Body
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: dodge +5% / +10%

[C2] Phantom
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: heal 10% HP, dodge +30% / +50%, atk +50% / +100%, move speed +100%, for 5s
Trigger: when hit, cooldown 12s

[D1] Absorbing Magic
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: heal 5% / 10% of dmg dealt

[D2] Magic Ring
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: fires magic arrows in all directions for 80% / 120% atk, each piercing 3 / 6 enemies
Trigger: cooldown 12s
Code: magicRing count=12 dmg=80%/120% pierce=3/6

SUBCLASS: Specter
Bonus: atk +10%, HP +10%
Branches: A = Soul Drainer, B = Shadow Blade, C = Possession, D = Wraiths

[A1] Soul Harvest
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each kill heals 1% HP and grants atk +1% until knocked out, up to 50 / 100 stacks
Code: soulHarvest heal=1% atk=1% max=50/100

[A2] Soul Drain
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: drains 5 / 7 enemies for 60% / 90% atk per second and heals 20% of that dmg, for 3s
Trigger: cooldown 15s
Code: soulDrain count=5/7 dmg=60%/90% heal=20% secs=3 radius=150

[B1] Dark Blade
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[B2] Shadow Strike
Type: active
Requires: B1 level 2, cannot combine with A2
Cost: 3
Max level: 2
Effect: blinks to an enemy and throws 3 / 6 blades for 50% atk each
Trigger: cooldown 12s
Code: shadowStrike count=3/6 dmg=50% radius=170

[C1] Strong Soul
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: HP +10% / +20%

[C2] Possess
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: enters an ally's body for 10s, heals 40% of own HP and gives that ally atk +50% / +100%
Trigger: every 80% HP lost
Code: possess heal=40% atk=50%/100% secs=10

[D1] Touch of Death
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: dmg +15% / +30% to enemies below 30% HP
Code: deathTouch dmg=15%/30% below=30%

[D2] Summon Wraith
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: summons 1 / 2 wraiths for 8s, each dealing 40% atk per second in a small area
Trigger: on kill, cooldown 2s
Code: summonWraith count=1/2 dmg=40% secs=8 radius=40

SUBCLASS: Nightshade
Bonus: atk +10%, crit chance +5%
Branches: A = Poison and Smoke, B = Decoy, C = Flicker, D = Assassination

[A1] Poisoned Dagger
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each attack has a 15% / 25% chance to poison the enemy for 20% atk per second for 5s
Code: poison chance=15%/25% dps=20% secs=5

[A2] Smoke Bomb
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: nearby enemies take 100% / 150% atk, you and nearby allies gain dodge +20% / +40% for 4s
Trigger: cooldown 12s
Code: smokeBomb dmg=100%/150% dodge=20%/40% secs=4 radius=90

[B1] Light Feet
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: move speed +10% / +20%

[B2] Decoy
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: jumps back and leaves a decoy with 40% / 60% of own stats and aggro +2 for 10s
Trigger: when hit, cooldown 16s
Code: decoy part=40%/60% pull=2 secs=10 back=90

[C1] Assassin's Eye
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: crit chance +5% / +10%

[C2] Flicker
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: strikes nearby enemies 3 / 4 times for 60% atk each and cannot be targeted meanwhile
Trigger: cooldown 12s
Code: flicker count=3/4 dmg=60% radius=90

[D1] Honed Blade
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[D2] Assassinate
Type: active
Requires: D1 level 2, cannot combine with C2
Cost: 3
Max level: 2
Effect: blinks to an enemy and deals 300% / 450% atk
Trigger: cooldown 12s
Code: assassinate dmg=300%/450%

CLASS: Archer

SUBCLASS: Inferno Hunter
Bonus: atk +20%, heal 3% HP per kill
Branches: A = Demon Pact, B = Barrage, C = Fire Arrows, D = Magic Arrows

[A1] Demon Eye
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: targets +1 / +2, attack range +50 / +100

[A2] Blood Pact
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: one ally loses 20% HP, then you and that ally gain atk +50% / +100% for 10s
Trigger: cooldown 20s
Code: bloodPact cost=20% atk=50%/100% secs=10

[B1] Reckless Aim
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: each attack: 70% chance for crit chance +10% / +15% / +25%, otherwise crit chance -10%
Code: recklessAim chance=70% up=10%/15%/25% down=10%

[B2] Wild Barrage
Type: active
Requires: B1 level 2, cannot combine with A2
Cost: 3
Max level: 2
Effect: next 3 / 4 attacks: 70% chance for atk +30% / +50%, otherwise atk -20%
Trigger: cooldown 12s
Code: wildBarrage chance=70% up=30%/50% down=20% attacks=3/4

[C1] Ember Trail
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: slain enemies leave a burning area for 2s / 3s / 5s
Code: emberTrail secs=2/3/5 dps=30% radius=45

[C2] Fire Arrow
Type: active
Requires: C1 level 2
Cost: 2
Max level: 2
Effect: hits every enemy in the arrow's path for 150% / 220% atk and burns them for 5s
Trigger: every 8 attacks
Code: fireArrow dmg=150%/220% secs=5 dps=20%

[D1] Open Wound
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each hit makes the enemy take +1% / +2% dmg, up to 25 stacks
Code: openWound per=1%/2% max=25

[D2] Magic Arrows
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: fires 4 / 5 extra arrows for 20% / 30% atk each, costs 1% of own HP
Trigger: every attack, when HP above 50%
Code: extraArrows count=4/5 dmg=20%/30% cost=1% magic=1

SUBCLASS: Ranger
Bonus: targets +2, atk -10%
Branches: A = Multishot, B = Focus, C = Ricochet, D = Arrow Rain

[A1] Multishot
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: targets +1 / +2

[A2] Rapid Volley
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: fires 5 extra arrows for 20% / 30% atk each
Trigger: every attack, 30% chance
Code: extraArrows count=5 dmg=20%/30%

[B1] Concentration
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each attack grants atk +1% for 4s, up to 25 / 50 stacks
Code: concentration per=1% max=25/50 secs=4

[B2] Pinning Arrow
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: hits the current target for 150% / 220% atk and pins it in place for 2s
Trigger: every 5 attacks
Code: pinningArrow dmg=150%/220% secs=2

[C1] Ricochet
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: attacks bounce to 1 / 2 other enemies for 30% atk each
Code: ricochet count=1/2 dmg=30%

[C2] Piercing Ricochet
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: an arrow bounces to 3 / 4 enemies for 80% / 120% atk, piercing 1 extra enemy per bounce
Trigger: every 6 attacks
Code: piercingRicochet count=3/4 dmg=80%/120%

[D1] Slowing Arrow
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each hit lowers enemy move speed by 10% / 20% for 2s
Code: slowingArrow slow=10%/20% secs=2

[D2] Arrow Rain
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: strikes a random area for 100% / 150% atk and lowers move speed by 50% for 3s
Trigger: cooldown 12s
Code: arrowRain dmg=100%/150% slow=50% secs=3 radius=90

CLASS: Mage

SUBCLASS: Fire Mage
Status: placeholder
Bonus: atk +20%
Branches: A = Explosion, B = Embers

[A1] Strong Spell
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +15% / +30% / +45%

[A2] Aftershock
Type: active
Requires: A1 level 2
Cost: 2
Max level: 1
Effect: deal 100% atk to nearby enemies
Trigger: every 3 attacks

[B1] Swift Flame
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: aspd +8% / +16% / +24%

[B2] Firestorm
Type: active
Requires: B1 level 2
Cost: 2
Max level: 1
Effect: aspd +60% for 5s
Trigger: cooldown 15s

SUBCLASS: Ice Mage
Status: placeholder
Bonus: attack range +10%, dodge +10%
Branches: A = Frost, B = Support

[A1] Cold Mist
Type: active
Requires: -
Cost: 1
Max level: 3
Effect: nearby enemies move speed -15% / -25% / -35%, for 3s
Trigger: every 2 attacks

[A2] Deep Freeze
Type: active
Requires: A1 level 2
Cost: 2
Max level: 1
Effect: nearby enemies aspd -40% for 3s
Trigger: every 4 attacks

[B1] Blessing
Type: active
Requires: -
Cost: 1
Max level: 3
Effect: ally atk +10% / +20% / +30%, for 5s
Trigger: cooldown 12s

[B2] Healing Dew
Type: active
Requires: B1 level 2
Cost: 2
Max level: 1
Effect: heal allies 10% HP
Trigger: cooldown 10s
`;
  if (typeof module !== 'undefined' && module.exports) module.exports = SKILL_TEXT;
  else root.SKILL_TEXT = SKILL_TEXT;
})(typeof self !== 'undefined' ? self : this);
