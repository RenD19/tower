// Sub class tiap kelas beserta skill tree-nya. Teks ini tampil di game, jadi tulis dalam bahasa Inggris. Cukup ganti teks di bawah; format dan daftar efeknya ada di README.
// Semua kelas memakai rancangan asli dari pemilik proyek.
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

SUBCLASS: Pyromancer
Bonus: atk +15%, attack range +50, aspd -50%; attacks hit an area twice as large
Code: explosion radius=65
Branches: A = Flame Lance, B = Explosion, C = Twin Fire, D = Fire Blast

[A1] Ember Tip
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each attack has a 20% / 40% chance to burn enemies for 2s
Code: emberTip chance=20%/40% secs=2 dps=20%

[A2] Flame Lance
Type: passive
Requires: A1 level 1
Cost: 2
Max level: 4
Effect: each attack has a 60% chance to fire 3 / 5 / 5 / 5 extra lances of fire that pierce 3 / 3 / 5 / 7 enemies for 80% / 120% atk each
Code: flameLance chance=60% count=3/5 pierce=3/3/5/7 dmg=80%/120%

[B1] Great Fireball
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: attack explosions deal 50% / 100% atk as extra dmg to enemies in the area
Code: greatFireball extra=50%/100%

[B2] Chain Explosion
Type: active
Requires: B1 level 1
Cost: 3
Max level: 2
Effect: enemies around the slain enemy take 80% / 120% atk
Trigger: on kill, cooldown 1s
Code: chainExplosion dmg=80%/120% radius=70

[C1] Double Charge
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each attack has a 15% / 30% chance to fire 1 extra fireball for 100% atk
Code: doubleCharge chance=15%/30% dmg=100%

[C2] Fireball Rain
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: fires 3 / 5 fireballs at random enemies for 80% atk each
Trigger: cooldown 10s
Code: fireballRain count=3/5 dmg=80%

[D1] Blaze
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[D2] Fire Blast
Type: active
Requires: D1 level 2, cannot combine with C2
Cost: 3
Max level: 2
Effect: enemies in a wide area take 250% / 375% atk and are stunned for 1s / 2s
Trigger: cooldown 15s
Code: fireBlast dmg=250%/375% secs=1/2 radius=120

SUBCLASS: Archmage
Bonus: atk +10%, targets +1
Branches: A = Arcane, B = Ice, C = Fire, D = Lightning

[A1] Extra Missiles
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each attack fires 1 / 2 extra missiles for 25% atk each
Code: extraMissiles count=1/2 dmg=25%

[A2] Arcane Salvo
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: fires 5 / 7 missiles at random enemies for 40% atk each
Trigger: every attack, 20% chance
Code: arcaneSalvo count=5/7 dmg=40%

[B1] Ice Touch
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each hit lowers enemy move speed by 15% / 30% for 2s
Code: chill slow=15%/30% secs=2

[B2] Ice Missile
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: hits the current target for 100% / 150% atk, then shatters into 3 / 6 enemies for 40% atk each
Trigger: every 4 attacks
Code: iceMissile dmg=100%/150% count=3/6 shard=40%

[C1] Fire Mastery
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[C2] Fire Missile
Type: active
Requires: C1 level 2
Cost: 2
Max level: 2
Effect: enemies around the target take 120% / 180% atk and burn for 2s / 4s
Trigger: every 4 attacks
Code: fireMissile dmg=120%/180% secs=2/4 dps=20% radius=60

[D1] Swift Current
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: aspd +5% / +10%

[D2] Lightning Missile
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: lightning chains to 3 / 5 enemies for 100% / 140% atk, 50% chance to stun the main target for 1s
Trigger: every 4 attacks
Code: lightning count=3/5 dmg=100%/140% stun=50% secs=1 jump=150

SUBCLASS: Lich
Bonus: atk +10%, attack range +100
Branches: A = Death Pulse, B = Destruction, C = Resurrection, D = Splitting

[A1] Listless Aura
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: enemies hit by attacks lose 10% / 20% aspd for 2s
Code: listless aspd=10%/20% secs=2

[A2] Death Pulse
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: hits every enemy in the pulse's path for 100% / 150% atk and lowers move speed by 50% for 4s
Trigger: cooldown 8s
Code: deathPulse dmg=100%/150% slow=50% secs=4

[B1] Death Focus
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each attack on the same enemy grants atk +2% / +4%, up to 10 stacks, lost when the target changes
Code: deathFocus atk=2%/4% max=10

[B2] Destruction Beam
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: pins the current target for 2s and deals 80% / 120% atk per second for 5s
Trigger: cooldown 14s
Code: destructionBeam dmg=80%/120% pin=2 secs=5

[C1] Dark Arts
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[C2] Skeleton Warrior
Type: active
Requires: C1 level 2
Cost: 2
Max level: 2
Effect: summons 1 skeleton with 40% / 60% of own stats for 20s, up to 2 skeletons
Trigger: cooldown 10s
Code: skeleton part=40%/60% secs=20 max=2

[D1] Final Harvest
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: crit chance +15% / +30% against enemies below 30% HP
Code: finalHarvest crit=15%/30% below=30%

[D2] Split Ray
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: attacks also hit 1 / 2 enemies near the target for 50% atk, 10% chance to pin them for 1s
Trigger: every attack
Code: splitRay count=1/2 dmg=50% pin=10% secs=1 radius=120

SUBCLASS: Frost Mage
Bonus: atk +10%; attacks have a 20% chance to lower enemy move speed by 30% for 2s
Code: frostbite chance=20% slow=30% secs=2
Branches: A = Shards, B = Ice Wind, C = Ice Wall, D = Ice Spear

[A1] Brittle Arrow
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: attacks split into 1 / 2 other enemies for 30% atk each
Code: brittle count=1/2 dmg=30%

[A2] Shard Storm
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: fires an ice arrow that splits into 3 / 6 enemies for 60% atk each
Trigger: every 4 attacks
Code: shardStorm count=3/6 dmg=60%

[B1] Cold Air
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: dmg +10% / +20% to slowed or frozen enemies
Code: coldAir dmg=10%/20%

[B2] Ice Wind
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: enemies in the wind take 40% / 60% atk per second for 8s
Trigger: cooldown 12s
Code: iceWind dmg=40%/60% secs=8 radius=80

[C1] Ice Skin
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: dmg reduction +5% / +10%

[C2] Ice Wall
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: a wall blocks enemies and deals 50% / 80% atk per second for 3s, then freezes nearby enemies for 1s
Trigger: cooldown 15s
Code: iceWall dmg=50%/80% secs=3 freeze=1 radius=75

[D1] Frozen Tip
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[D2] Ice Spear
Type: active
Requires: D1 level 2, cannot combine with C2
Cost: 3
Max level: 2
Effect: a spear pierces 8 / 12 enemies for 100% / 150% atk, 30% chance to freeze the first for 2s
Trigger: every 3 attacks
Code: iceSpear pierce=8/12 dmg=100%/150% chance=30% secs=2

SUBCLASS: Druid
Bonus: HP +10%; recovers 1% HP every 5s
Code: regrowth heal=1% every=5
Branches: A = Roots, B = Thorns, C = Cultivation, D = Disaster

[A1] Sticky Ground
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each hit lowers enemy move speed by 20% / 40% for 2s
Code: chill slow=20%/40% secs=2

[A2] Root Tangle
Type: active
Requires: A1 level 1
Cost: 2
Max level: 2
Effect: enemies in the roots take 40% / 60% atk per second with a 10% chance per second to be pinned for 1s, for 4s / 5s
Trigger: cooldown 6s
Code: rootTangle dmg=40%/60% pin=10% secs=4/5 radius=75

[B1] Healing Sap
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: healing given +10% / +20%

[B2] Thorn Armor
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: the ally with the lowest HP heals 5% / 8% of own HP and gains a shield worth 15% of own HP, its attackers take 40% / 60% atk, for 10s
Trigger: cooldown 12s
Code: thornArmor heal=5%/8% shield=15% dmg=40%/60% secs=10

[C1] Wild Seed
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: every 5 attacks, plants 1 plant with 30% / 40% of own atk for 10s, up to 2 plants
Code: wildSeed every=5 part=30%/40% secs=10 max=2

[C2] Devouring Garden
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: plants 2 / 3 plants with 50% of own atk for 10s, each slain plant heals one ally for 2% of own HP
Trigger: cooldown 12s
Code: garden count=2/3 part=50% secs=10 heal=2%

[D1] Nature's Wrath
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[D2] Tornado
Type: active
Requires: D1 level 2, cannot combine with C2
Cost: 3
Max level: 2
Effect: a tornado chases enemies and deals 80% / 120% atk per second in an area for 3s / 5s
Trigger: cooldown 12s
Code: tornado dmg=80%/120% secs=3/5 radius=60

SUBCLASS: Alchemist
Bonus: atk +10%, HP +10%
Branches: A = Fire Potion, B = Frost Potion, C = Healing Potion, D = Slime Potion

[A1] Thick Mixture
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[A2] Fire Potion
Type: active
Requires: A1 level 2
Cost: 2
Max level: 2
Effect: enemies in an area take 80% atk, then it burns for 40% / 60% atk per second for 3s / 5s
Trigger: cooldown 8s
Code: firePotion dmg=80% dps=40%/60% secs=3/5 radius=65

[B1] Cold Brew
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each attack has a 3% / 5% chance to freeze enemies for 1s
Code: coldBrew chance=3%/5% secs=1

[B2] Frost Potion
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: enemies in an area take 120% / 180% atk and lose 30% move speed for 4s
Trigger: cooldown 8s
Code: frostPotion dmg=120%/180% slow=30% secs=4 radius=65

[C1] Potent Recipe
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: healing given +10% / +20%

[C2] Healing Potion
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: heals 1 / 2 allies for 100% atk and grants atk +10% for 20s, up to 3 stacks
Trigger: cooldown 8s
Code: healingPotion count=1/2 heal=100% atk=10% secs=20 max=3

[D1] Sticky Fluid
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each hit lowers enemy move speed by 20% / 40% for 2s
Code: chill slow=20%/40% secs=2

[D2] Slime Potion
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: summons 1 slime with 20% / 40% of own stats and aggro +2 for 15s, up to 2 slimes
Trigger: cooldown 10s
Code: slimePotion part=20%/40% pull=2 secs=15 max=2

SUBCLASS: Bishop
Bonus: atk +10%; each kill heals one ally for 30% atk
Code: killMend heal=30%
Branches: A = Judgment, B = Holy Ground, C = Consecration, D = Purification

[A1] Holy Punishment
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[A2] Holy Lightning
Type: active
Requires: A1 level 2
Cost: 2
Max level: 2
Effect: strikes 1 / 2 enemies for 150% / 200% atk
Trigger: every 3 attacks
Code: holyLightning count=1/2 dmg=150%/200%

[B1] Weight of Sin
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: each hit lowers enemy atk by 10% / 25% for 5s
Code: sin atk=10%/25% secs=5

[B2] Holy Ground
Type: active
Requires: B1 level 1, cannot combine with A2
Cost: 3
Max level: 2
Effect: an area at the closest enemy deals 40% / 60% atk per second and lowers aspd by 25%, allies inside heal 20% atk per second, for 8s
Trigger: cooldown 15s
Code: holyGround dmg=40%/60% aspd=25% heal=20% secs=8 radius=80

[C1] Steadfast Faith
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: HP +10% / +20%

[C2] Consecration
Type: active
Requires: C1 level 1
Cost: 2
Max level: 2
Effect: costs 10% of own HP, the ally with the lowest HP heals 15% / 20% of own HP, both gain atk +30% / +50% for 10s
Trigger: cooldown 12s, when an ally is below 90% HP
Code: consecration cost=10% heal=15%/20% atk=30%/50% secs=10 below=90%

[D1] Gentle Light
Type: passive
Requires: -
Cost: 1
Max level: 2
Effect: healing given +15% / +30%

[D2] Healing Energy
Type: active
Requires: D1 level 1, cannot combine with C2
Cost: 3
Max level: 2
Effect: heals 1 / 2 allies for 60% atk, enemies around them take 40% atk
Trigger: every 3 attacks
Code: healingEnergy count=1/2 heal=60% dmg=40% radius=80
`;
  if (typeof module !== 'undefined' && module.exports) module.exports = SKILL_TEXT;
  else root.SKILL_TEXT = SKILL_TEXT;
})(typeof self !== 'undefined' ? self : this);
