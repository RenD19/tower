// Sub class tiap kelas beserta skill tree-nya. Teks ini tampil di game, jadi tulis dalam bahasa Inggris. Cukup ganti teks di bawah; format dan daftar efeknya ada di README.
// Archer memakai rancangan asli. Sub class dengan "Status: placeholder" masih menunggu rancangan.
// Code: menunjuk aturan khusus di sim.js (SPECIAL); angkanya di sini harus sama dengan yang tertulis di Effect.
(function (root) {
  const SKILL_TEXT = `
CLASS: Knight

SUBCLASS: Bulwark
Status: placeholder
Bonus: HP +20%, aggro +2
Branches: A = Defense, B = Taunt

[A1] Iron Skin
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: HP +10% / +20% / +30%

[A2] Living Fortress
Type: active
Requires: A1 level 2
Cost: 2
Max level: 1
Effect: dmg taken -40% for 6s
Trigger: when HP below 40%, cooldown 15s

[B1] Heavy Armor
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: armor +2 / +4 / +6

[B2] War Cry
Type: active
Requires: B1 level 2
Cost: 2
Max level: 1
Effect: aggro +3, dmg taken -20%, for 5s
Trigger: every 15s

SUBCLASS: Paladin
Status: placeholder
Bonus: atk +20%, dodge +5%
Branches: A = Offense, B = Protection

[A1] Keen Slash
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +15% / +30% / +45%

[A2] Holy Smash
Type: active
Requires: A1 level 2
Cost: 2
Max level: 1
Effect: deal 150% atk to nearby enemies
Trigger: every 4 attacks

[B1] Healing Prayer
Type: active
Requires: -
Cost: 1
Max level: 3
Effect: heal allies 4% / 6% / 8% HP
Trigger: every 10s

[B2] Shield Blessing
Type: active
Requires: B1 level 2
Cost: 2
Max level: 1
Effect: ally dmg taken -20% for 5s
Trigger: every 14s

CLASS: Fighter

SUBCLASS: Berserker
Status: placeholder
Bonus: atk +15%, HP +10%
Branches: A = Rage, B = Toughness

[A1] Heavy Axe
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +15% / +30% / +45%

[A2] Rampage
Type: active
Requires: A1 level 2
Cost: 2
Max level: 1
Effect: atk +50% for 5s
Trigger: when HP below 60%, cooldown 12s

[B1] Sturdy Body
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: HP +10% / +20% / +30%

[B2] Bloodthirst
Type: active
Requires: B1 level 2
Cost: 2
Max level: 1
Effect: HP +8%
Trigger: on crit, cooldown 2s

SUBCLASS: Assassin
Status: placeholder
Bonus: crit chance +10%, dodge +10%
Branches: A = Lethality, B = Agility

[A1] Vital Point
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: crit dmg +25% / +50% / +75%

[A2] Instinct
Type: passive
Requires: A1 level 2
Cost: 2
Max level: 1
Effect: crit chance +15%

[B1] Light Step
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: dodge +5% / +10% / +15%

[B2] Counterattack
Type: active
Requires: B1 level 2
Cost: 2
Max level: 1
Effect: deal 150% atk to the enemy
Trigger: on dodge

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
Trigger: every 20s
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
Trigger: every 12s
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
Trigger: every 12s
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
Trigger: every 15s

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
Trigger: every 12s

[B2] Healing Dew
Type: active
Requires: B1 level 2
Cost: 2
Max level: 1
Effect: heal allies 10% HP
Trigger: every 10s
`;
  if (typeof module !== 'undefined' && module.exports) module.exports = SKILL_TEXT;
  else root.SKILL_TEXT = SKILL_TEXT;
})(typeof self !== 'undefined' ? self : this);
