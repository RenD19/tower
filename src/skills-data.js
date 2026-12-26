// Sub class tiap kelas beserta skill tree-nya. Teks ini tampil di game, jadi tulis dalam bahasa Inggris. Cukup ganti teks di bawah; format dan daftar efeknya ada di README.
// SEMUA ISI INI MASIH PLACEHOLDER, menunggu rancangan asli dari pemilik proyek.
(function (root) {
  const SKILL_TEXT = `
CLASS: Knight

SUBCLASS: Bulwark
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

CLASS: Hunter

SUBCLASS: Berserker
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

SUBCLASS: Sharpshooter
Bonus: crit dmg +40%, attack range +15%
Branches: A = Precision, B = Weakness

[A1] Eagle Eye
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: crit chance +8% / +16% / +24%

[A2] Heavy Arrow
Type: passive
Requires: A1 level 2
Cost: 2
Max level: 1
Effect: atk +30%

[B1] Sharp Arrow
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[B2] Weak Spot
Type: active
Requires: B1 level 2
Cost: 2
Max level: 1
Effect: enemy dmg taken +20% for 3s
Trigger: on crit

SUBCLASS: Quickshot
Bonus: aspd +20%
Branches: A = Speed, B = Arrow Rain

[A1] Quick Hands
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: aspd +12% / +24% / +36%

[A2] Second Wind
Type: active
Requires: A1 level 2
Cost: 2
Max level: 1
Effect: aspd +60% for 4s
Trigger: every 12s

[B1] Balanced Arrow
Type: passive
Requires: -
Cost: 1
Max level: 3
Effect: atk +10% / +20% / +30%

[B2] Arrow Rain
Type: active
Requires: B1 level 2
Cost: 2
Max level: 1
Effect: deal 120% atk to nearby enemies
Trigger: every 5 attacks

CLASS: Mage

SUBCLASS: Fire Mage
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
