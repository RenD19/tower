// Sub class tiap kelas beserta skill tree-nya, rancangan pemilik proyek (2026-12-26). Teks ini tampil di game.
// Aturan tiap skill ada di src/kits/. {nama} dan {nama%} diisi dari src/numbers.js: angka yang tidak disebut di rancangan.
(function (root) {
  const SKILL_TEXT = `
CLASS: Hunter

SUBCLASS: Inferno Hunter (Demon, Marksman)
Bonus: Bloodfire Arrow: ATK Power +50. Each attack consumes 1% HP. Each kill restores 3% Max HP. Regen Boost lost from taking DMG lasts half as long
Branches: A = Demon Pact, B = Flurry, C = Flame Strike, D = Blaze Arrow Rain

[A1] Demon Pact
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Cleanse self and drain 20% HP from 1 allied hero; both gain ATK +100% for 10s
Trigger: After attacking, 20s CD

[A2] Demon Pact (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: While active, self gains ATK Target +2 and ATK Range +100

[A3] Demon Pact (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: 50% of drained HP becomes Max HP; self receives 2x healing

[A4] Demon Pact (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Drained ally gains ATK +5%, Spell Power +2 and DMG taken +5%, stacking infinitely until death

[B1] Flurry
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: ATK Power +30. Each attack: 70% chance for ATK Target +1, 50% chance to hit 1 melee allied hero for 50% DMG. Bonuses clear after 3 attacks

[B2] Flurry (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: Each attack: 70% chance for CRIT Rate +25, otherwise -10. Clears with base bonuses

[B3] Flurry (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: Each attack: 70% chance for ATK +50%, otherwise -20%. Clears with base bonuses

[B4] Flurry (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Attacks needed to clear bonuses +1

[C1] Flame Strike
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Fire 1 Flame Arrow that pierces all monsters in its path and Ignites them for 5s
Trigger: Every 8 attacks

[C2] Flame Strike (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Monsters killed by Flame Arrow leave a burning ground for 5s

[C3] Flame Strike (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: Flame Arrow DMG and size +80%

[C4] Flame Strike (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Flame Arrow Volley +1

[D1] Blaze Arrow Rain
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Consume an extra 1% HP to fire 4 additional Magic Arrows
Trigger: Each attack, while HP is above 50%

[D2] Blaze Arrow Rain (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Magic Arrow count +1, DMG +40%

[D3] Blaze Arrow Rain (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Magic Arrow DMG +60%; hits Ignite for 5s

[D4] Blaze Arrow Rain (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Each Magic Arrow hit raises target's DMG taken by 2% until death, up to 25 stacks

[ULT] Ultimate Talent
Type: active
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Instantly kill 1 allied hero; self gains ATK +25% and HP +50%
Trigger: On first entry

SUBCLASS: Ranger (Elf, Marksman)
Bonus: Multi Arrow: ATK Power -50, attacks 3 targets simultaneously
Branches: A = Multi, B = Focus, C = Refraction, D = Arrow Rain

[A1] Multi
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: ATK Target +1

[A2] Multi (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: ATK Target +1, ATK +10%

[A3] Multi (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: ATK Target +1, ATK SPD +10%

[A4] Multi (Third Upgrade)
Type: active
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Fire 5 additional Magic Arrows that deal Spell DMG
Trigger: On attack, 30% chance

[B1] Focus
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Fire 1 additional Magic Arrow at the nearest monster
Trigger: On attack

[B2] Focus (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: Each attack grants ATK +1% and Spell Power +1 for 4s, up to 50 stacks

[B3] Focus (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: Monsters hit 5 times by Ranger take heavy Spell DMG ({burst%} ATK) and are Immobilized for 2s

[B4] Focus (Third Upgrade)
Type: active
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Fire 1 additional Piercing Arrow that pierces the entire path and deals Spell DMG
Trigger: On attack, 40% chance

[C1] Refraction
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Refraction Arrow +1

[C2] Refraction (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Refraction Arrow DMG +80%

[C3] Refraction (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: Refraction Arrow +1, Refraction DMG +30%

[C4] Refraction (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Refraction Arrow +1, refracted arrow Pierce +1

[D1] Arrow Rain
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Summon 1 Arrow Rain that deals AoE DMG at random positions
Trigger: 12s CD

[D2] Arrow Rain (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Arrow Rain DMG +50%; monsters in range have Move SPD -50%

[D3] Arrow Rain (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Arrow Rain DMG +50%, splash AoE +60%

[D4] Arrow Rain (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Arrows fall continuously in Arrow Rain's inner zone

[ULT] Ultimate Talent
Type: passive
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Skills can CRIT with 50% of normal CRIT Rate and CRIT DMG

CLASS: Fighter

SUBCLASS: Warrior (Human, Fighter)
Bonus: Sword Judgment: Every 4 attacks, deal heavy DMG ({judge%} ATK) to 2 nearby monsters, plus extra DMG based on HP
Branches: A = Holy Sword, B = Magic Sword, C = Holy Shield, D = Blade Wave

[A1] Holy Sword
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: ATK +10%; Sword Judgment DMG and size +80%

[A2] Holy Sword (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: ATK +10%; Sword Judgment cast count +1

[A3] Holy Sword (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: ATK +10%; Sword Judgment can be actively cast once every 10s

[A4] Holy Sword (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Sword Judgment can CRIT. On kill, it is cast on 2 additional monsters

[B1] Magic Sword
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Spawn 1 orbiting Magic Sword that deals extra DMG based on HP
Trigger: When Sword Judgment triggers

[B2] Magic Sword (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: Magic Sword count +1, DMG +20%

[B3] Magic Sword (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: Magic Sword DMG +50%; restore 10% of DMG dealt as HP

[B4] Magic Sword (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Magic Sword count +1, duration +100%

[C1] Holy Shield
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Attackers take DMG based on HP. Gain Divine Shield that blocks 4 instances of DMG for 5s
Trigger: After being hit 10 times

[C2] Holy Shield (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: DMG REDUC +10%. Applying a Shield to a target damages ({shieldBurst%} ATK) monsters around them

[C3] Holy Shield (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: DMG REDUC +10%. On trigger, the allied hero with the lowest HP also gains a Shield

[C4] Holy Shield (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Divine Shield blocks 1 additional hit; target restores 2% Max HP per second for 5s

[D1] Blade Wave
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: ATK SPD +10%. Release a Blade Wave that deals extra DMG based on HP
Trigger: On attack, 40% chance

[D2] Blade Wave (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Blade Wave DMG and travel distance +80%

[D3] Blade Wave (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Trigger chance becomes 60%, size +50%

[D4] Blade Wave (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Blade Wave Volley +2

[ULT] Ultimate Talent
Type: active
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Restore 20% Max HP; gain DMG immunity and ATK +100% for 10s
Trigger: When near death, 90s CD

SUBCLASS: Vampire Lord (Undead, Fighter)
Bonus: Crimson Nova: Every 5 attacks, damage nearby monsters, plus extra DMG based on HP and HP Regen. Restore 10% of DMG dealt as HP
Branches: A = Blood Pool, B = Blood Claw, C = Minion, D = Blood Frenzy

[A1] Blood Pool
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Create a Blood Pool that damages monsters in range for 3s, plus extra DMG based on HP and HP Regen
Trigger: After Crimson Nova triggers

[A2] Blood Pool (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: HP +10%. Blood Pool reduces monster ATK and Move SPD by 25%

[A3] Blood Pool (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: Crimson Nova and Blood Pool DMG and radius +50%

[A4] Blood Pool (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Blood Pool duration +2s. During the extension, its area grows and it deals 2x DMG

[B1] Blood Claw
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Release 1 Blood Energy that deals small AoE DMG, plus extra DMG based on HP Regen
Trigger: On attack

[B2] Blood Claw (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: ATK +10%; Blood Energy DMG +40%; restore 10% of DMG dealt as HP

[B3] Blood Claw (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: Blood Energy DMG +50%, size and travel distance +100%

[B4] Blood Claw (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Blood Energy +2

[C1] Minion
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Summon 1 Bat for 15s that inherits 20% of base stats
Trigger: When Crimson Nova triggers

[C2] Minion (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: HP +10%; Bat base stats +40%. Its attacks steal HP to heal 1 ally

[C3] Minion (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: HP +10%. Bat grows larger, gains HP +40%, draws aggro from more monsters and inherits an extra 10% of base stats

[C4] Minion (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Bat duration +6s. It dashes forward on attack, damaging monsters in its path

[D1] Blood Frenzy
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Each attack consumes 2% of current HP and grants ATK +6% and ATK SPD +4% for 5s, up to 10 stacks

[D2] Blood Frenzy (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: ATK SPD +10%. Buff is shared with 1 ally

[D3] Blood Frenzy (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Each Crimson Nova trigger grants all allied heroes 1 stack

[D4] Blood Frenzy (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: All heroes gain ATK Vamp +4. When total HP lost reaches 25%, immediately trigger 1 Crimson Nova

[ULT] Ultimate Talent
Type: active
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Cannot die. Trigger a Crimson Nova and disappear, then return with full HP after 20s
Trigger: On fatal DMG

SUBCLASS: Witch (Demon, Assassin)
Bonus: Illusion: Every 4 attacks, spawn 1 Clone at a random nearby monster's position for 5s. The Clone inherits 30% of base stats
Branches: A = Mirror Image, B = Blink Strike, C = Phantom, D = Bloom

[A1] Mirror Image
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Spawn 1 Clone around self for 20s
Trigger: 10s CD

[A2] Mirror Image (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: HP +10%. Casting deals 1 instance of DMG ({mirrorHit%} ATK) to nearby monsters

[A3] Mirror Image (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: Clone count +1

[A4] Mirror Image (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Extra AoE DMG ({spawnHit%} ATK) at Clone spawn positions

[B1] Blink Strike
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Teleport to 1 monster and deal AoE DMG ({blink%} ATK)
Trigger: 10s CD

[B2] Blink Strike (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: ATK +10%. Also deals AoE DMG at the starting point

[B3] Blink Strike (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: Spawn 1 Clone at the starting point for 8s

[B4] Blink Strike (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Deal AoE DMG 3 times around the landing point

[C1] Phantom
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Restore 10% Max HP; gain Dodge +50, Move SPD +100% and ATK +100% for 5s
Trigger: After being attacked, 12s CD

[C2] Phantom (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Each Dodge summons 1 nearby Clone for 5s

[C3] Phantom (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: Dodge +10. When Phantom ends, teleport to 1 allied hero and restore 15% Max HP

[C4] Phantom (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: After Phantom triggers, deal continuous DMG ({phantomDps%} ATK per second) to nearby enemies for 10s

[D1] Bloom
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Release a ring of Magic Darts that pierces 3 monsters
Trigger: 12s CD

[D2] Bloom (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Magic Dart count increases from {darts} to {dartsUp}

[D3] Bloom (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Pierce +3, DMG +50%, size +30%

[D4] Bloom (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Magic Darts return with lower DMG ({dartBack%} of the outgoing DMG) and restore 10% of DMG dealt as HP

[ULT] Ultimate Talent
Type: passive
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Clones damage ({revenge%} ATK) attackers when hit, and restore 3% Max HP to Witch on death

SUBCLASS: Specter (Undead, Assassin)
Bonus: Soul Gather: On kill, restore 1% HP and gain ATK +1% until death, up to 100 stacks
Branches: A = Soul Drain, B = Shadow Strike, C = Possess, D = Wraith

[A1] Soul Drain
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Channel for 3s, dealing continuous DMG to up to 5 monsters and restoring 20% of DMG dealt as HP
Trigger: 15s CD

[A2] Soul Drain (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: HP +10%. Casting grants a Shield of 40% Max HP for 8s

[A3] Soul Drain (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: DMG +50%. Each kill grants ATK +15% for 5s, stackable

[A4] Soul Drain (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Target +2; no longer requires channeling

[B1] Shadow Strike
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Phase to 1 monster and launch 3 Shadow Blades
Trigger: 12s CD

[B2] Shadow Strike (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: ATK +10%. For 8s after casting, each attack launches 1 Shadow Blade

[B3] Shadow Strike (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: Cast count +1

[B4] Shadow Strike (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Shadow Blade count +3

[C1] Possess
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Possess 1 allied hero for 10s; cleanse self and restore 40% HP
Trigger: When total HP lost reaches 80%

[C2] Possess (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: HP +10%. Target gains a Shield of 80% Max HP for 10s

[C3] Possess (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: ATK +10%. Target gains ATK +100% for 10s

[C4] Possess (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Gain a Shield of 80% Max HP for 15s and deal continuous ATK DMG to random monsters for 10s

[D1] Wraith
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Spawn 1 slow-moving Wraith that deals small AoE DMG for 8s
Trigger: On kill, 2s CD

[D2] Wraith (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: HP +10%. When Wraith dissipates, restore 4% Max HP and gain 1 Soul Gather stack

[D3] Wraith (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Wraith DMG +80% and faster movement (+{wraithFast%})

[D4] Wraith (Third Upgrade)
Type: active
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Consume 10% Max HP to spawn 2 Wraiths and gain a Shield of 20% Max HP for 8s
Trigger: On attack, while HP is above 50%

[ULT] Ultimate Talent
Type: active
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Instantly kill 1 nearby monster below 15% HP
Trigger: On attack

SUBCLASS: Nightshade (Assassin)
Bonus: Poison Shiv: Attacks deal an extra 20% ATK as Nature DMG, with a 15% chance to Poison for 5s
Branches: A = Smoke Screen, B = Shade Drift, C = Flashshadow, D = Assassination

[A1] Smoke Screen
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Throw a smoke bomb at own position, dealing DMG ({smoke%} ATK) and reducing monsters' Hit Rate by 40 for 4s
Trigger: 12s CD

[A2] Smoke Screen (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: HP +10%. Range +50%, extra 1s Stun

[A3] Smoke Screen (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: ATK +10%. DMG +50%, extra 5s Poison

[A4] Smoke Screen (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Also hits 1 allied hero's position, granting Dodge +20 for 5s

[B1] Shade Drift
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Retreat toward the gate and leave 1 Phantom that inherits 60% of base stats for 10s
Trigger: After being attacked, 16s CD

[B2] Shade Drift (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: DMG REDUC +10%. Phantom inherits an extra 60% DMG REDUC, and each of its attacks draws aggro from 2 more monsters

[B3] Shade Drift (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: ATK +10%. After triggering, gain Move SPD +100% and ATK +100% for 4s

[B4] Shade Drift (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: While Phantom lives, self doesn't draw aggro and gains ATK +50% and CRIT Rate +20

[C1] Flashshadow
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Attack several monsters ({flashTargets}) in range 3 times; self doesn't draw aggro during this
Trigger: 12s CD

[C2] Flashshadow (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: CRIT Rate +5, ATK Target +4

[C3] Flashshadow (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: CRIT Rate +5, ATK +100% during Flashshadow

[C4] Flashshadow (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Attack count +1; attacks Immobilize for 1s

[D1] Assassination
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Teleport to 1 monster and deal heavy ATK DMG ({assassinate%} ATK)
Trigger: 12s CD

[D2] Assassination (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: ATK +10%. After use, gain +60 CRIT Rate, Dodge and Move SPD for 4s

[D3] Assassination (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: ATK +10%. DMG +50%; monsters around the target suffer Fear for 2s

[D4] Assassination (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: DMG +100% and triggers 1 additional time

[ULT] Ultimate Talent
Type: active
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Gain CRIT Rate +20 and CRIT DMG +100 and stop drawing aggro for 10s
Trigger: After losing 40% HP in total

CLASS: Guardian

SUBCLASS: Commander (Human, Guardian)
Bonus: Inspire: Attacks deal extra DMG based on HP. Every 6 attacks, heal 1 ally, plus extra healing based on HP. The same target can be Inspired once every 5s
Branches: A = Command, B = Guard, C = Assault, D = Rally

[A1] Command
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Inspire grants the target Move SPD +50% for 5s and Max HP +10% until death, up to 10 stacks

[A2] Command (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: Inspire also applies to self and adds extra healing (+{inspireMore%} Max HP)

[A3] Command (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: HP +10%, Inspire healing +80%

[A4] Command (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Inspire target +2

[B1] Guard
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Inspire also applies to the hero with the lowest HP, granting DMG REDUC +50% for 10s

[B2] Guard (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: DMG REDUC +10%. Guard target gains a Shield of 15% Max HP for 10s

[B3] Guard (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: DMG REDUC +10%. Guard target gains DMG REDUC +20 for 10s

[B4] Guard (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Inspire also applies all Guard buffs, with duration -50%

[C1] Assault
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Inspire also applies to the hero with the highest HP, granting ATK +50% for 10s

[C2] Assault (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: ATK +10%. Assault target gains ATK SPD +50% for 10s

[C3] Assault (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: ATK +10%. Assault target gains CRIT Rate +20 for 10s

[C4] Assault (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Inspire also applies all Assault buffs, with duration -50%

[D1] Rally
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Summon 1 Soldier that inherits 20% of base stats, limit 2
Trigger: 15s CD

[D2] Rally (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: DMG REDUC +10%. Soldiers gain Shields and inherit an extra 20% DMG REDUC

[D3] Rally (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: DMG REDUC +10%. Soldier base stats +60%, summon limit +2

[D4] Rally (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Soldiers have a chance ({bashChance%}) to Shield Bash, dealing extra DMG ({bash%} ATK) and Stunning for 1s

[ULT] Ultimate Talent
Type: passive
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Inspire also grants 1 Shield that blocks 1 instance of DMG for 5s

SUBCLASS: Ghoul King (Undead, Guardian)
Bonus: Ghoul Revival: Every 5 attacks, summon 1 Ghoul that inherits 10% of base stats, limit 4
Branches: A = Frenzy Tide, B = Undying, C = Frenzy, D = Reap

[A1] Frenzy Tide
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Summon 1 Ghoul for 10s
Trigger: On kill, 2s CD

[A2] Frenzy Tide (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: HP +10%. Ghoul base stats +40%; monsters attacked by Ghouls lose HP ({bleed%} of Ghoul King ATK) over 5s, stacking infinitely

[A3] Frenzy Tide (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: ATK +10%. Ghouls summoned by kills last 6s longer

[A4] Frenzy Tide (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Ghouls inherit an extra 20% ATK. Kills summon 1 Ghoul for 10s

[B1] Undying
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Each Ghoul death grants Max HP +1% and restores 1% HP, up to 100 stacks

[B2] Undying (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: HP +10%. Cannot die. On fatal DMG, summon 4 Ghouls for 15s and return with full HP after 20s

[B3] Undying (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: HP +10%. Ghoul attacks restore HP equal to 40% of Ghoul King's ATK

[B4] Undying (Third Upgrade)
Type: active
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Kill 1 Ghoul to restore 10% Max HP and gain ATK +25% for 10s, up to 4 stacks
Trigger: While HP is below 70%

[C1] Frenzy
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Each 10% HP lost grants ATK +10% for 10s, up to 5 stacks. After 4 triggers, attacks become ranged for 10s and deal extra DMG based on HP

[C2] Frenzy (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Lose 1% Max HP per second; ranged Pierce +2; restore 2% of DMG dealt as HP

[C3] Frenzy (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: ATK +10%, ATK SPD +20%

[C4] Frenzy (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Buff is shared with 2 random allied heroes

[D1] Reap
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Throw a Great Scythe that hits monsters on the way out and back, plus extra DMG based on HP
Trigger: 10s CD

[D2] Reap (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Great Scythe size +50%; can be thrown farther (+{scytheFar%})

[D3] Reap (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: After returning, it deals continuous DMG ({scytheSpin%} ATK per second for {scytheSecs}s) at its position

[D4] Reap (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: At max distance, it splits into 3

[ULT] Ultimate Talent
Type: passive
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Each attack on a monster grants ATK +1%, up to 100 stacks. Any unit's death grants Max HP +20

SUBCLASS: Abyss Lord (Demon, Guardian)
Bonus: Stomp: Every 5 attacks, damage nearby monsters, plus extra DMG based on HP, with a 10% chance to Stun for 2s
Branches: A = Aftershock, B = Echo, C = Servant, D = Fire Rain

[A1] Aftershock
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Stomp also triggers a larger AoE with lower DMG ({aftershock%} of Stomp)

[A2] Aftershock (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: HP +10%. Stomp DMG +50%; hit targets lose 50% ATK SPD for 5s

[A3] Aftershock (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: HP +10%. Stomp radius +80%

[A4] Aftershock (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: After Stomp, it triggers 2 more times in random straight-line directions

[B1] Echo
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Each Stomp triggers once more at 1 random monster's position

[B2] Echo (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: HP +10%. Each monster hit grants ATK +2% and DMG REDUC +2% for 5s, up to 50 stacks

[B3] Echo (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: HP +10%. Additional trigger count +1

[B4] Echo (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Create 3 small AoEs around Stomp with lower DMG ({smallStomp%} of Stomp)

[C1] Servant
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Summon 3 Imps for 20s that inherit 20% of base stats. When an Imp dies, restore 6% Max HP
Trigger: 25s CD

[C2] Servant (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: ATK +10%. Imps inherit an extra 20% ATK and hit 2 additional monsters

[C3] Servant (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: ATK +10%. Imp count +1, duration +5s

[C4] Servant (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Every 5s, Imps fire a Fireball with an AoE explosion

[D1] Fire Rain
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Each Stomp drops 3 Meteors at random positions, dealing extra DMG based on HP

[D2] Fire Rain (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: HP +10%. Meteors per Stomp +2

[D3] Fire Rain (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Meteor explosion radius +60%, 25% chance to Stun for 1s

[D4] Fire Rain (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Meteors leave Embers at landing points for 4s

[ULT] Ultimate Talent
Type: active
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Deal DMG equal to HP Regen to attackers and Ignite them for 5s
Trigger: When hit

CLASS: Mage

SUBCLASS: Pyromancer (Human, Mage)
Bonus: Fireball: After a short charge, fire 1 Fireball that deals DMG and an AoE explosion. Every 10 ATK SPD adds 1% Fireball DMG
Branches: A = Flame Lance, B = Blast, C = Multi, D = Flame Burst

[A1] Flame Lance
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Release 1 Flame Lance that pierces 3 monsters
Trigger: On Fireball, 60% chance

[A2] Flame Lance (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: Flame Lance DMG +80%, Pierce +2

[A3] Flame Lance (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: Pierce +3; hits Ignite for 2s

[A4] Flame Lance (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Flame Lance Volley +1

[B1] Blast
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Explosion DMG and radius +60%

[B2] Blast (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: Explosion DMG +40%; applies Ignite for 2s

[B3] Blast (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: Monsters killed by the explosion trigger another explosion

[B4] Blast (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Explosion leaves an Ember for 3s

[C1] Multi
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Charge time +50%, simultaneous charge count +1

[C2] Multi (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Simultaneous charge count +1

[C3] Multi (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: 30% chance to gain 1 extra charge

[C4] Multi (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: While charging, release flames that continuously damage ({chargeFlame%} ATK every 0.5s) random monsters

[D1] Flame Burst
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: The next charge releases 1 extra Flame Burst
Trigger: Every 15s

[D2] Flame Burst (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Flame Burst DMG +50%, Stun for 2s

[D3] Flame Burst (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: On hit, create Embers over a large area for 8s

[D4] Flame Burst (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Adds a larger explosion with lower DMG ({burstAfter%} of the main one) after the main one

[ULT] Ultimate Talent
Type: passive
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Initial simultaneous charge count +1

SUBCLASS: Archmage (Human, Mage)
Bonus: Mana Missile: Fire a random number of Arcane Missiles, minimum 2. Later missiles deal less DMG (-{missileFade%} each)
Branches: A = Arcane, B = Frost, C = Flame, D = Lightning

[A1] Arcane
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Minimum missile count +1; additional missile count doubled

[A2] Arcane (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: On hit, 60% chance to spawn 1 new Arcane Missile

[A3] Arcane (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: Minimum missile count +2

[A4] Arcane (Third Upgrade)
Type: active
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Release 1 extra volley
Trigger: On cast, 20% chance

[B1] Frost
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Add 1 Frost Missile that splits into 3 on hit

[B2] Frost (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: Frost Missile DMG +80%; main target suffers Chill for 2s

[B3] Frost (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: Missile count +1, DMG +40%

[B4] Frost (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Split count +3

[C1] Flame
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Add 1 Flame Missile that explodes in an AoE on hit

[C2] Flame (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Flame Missile DMG +80%; main target is Ignited for 4s

[C3] Flame (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: Missile count +1, DMG +40%

[C4] Flame (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Explosion radius +50%; applies Ignite for 2s

[D1] Lightning
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Add 1 Lightning Missile that adds a Lightning Strike on hit

[D2] Lightning (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Lightning Missile DMG +80%; 50% chance to Paralyze the main target for 1s

[D3] Lightning (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Missile count +1, DMG +40%

[D4] Lightning (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Lightning Strike triggers Chain Lightning that chains 4 times

[ULT] Ultimate Talent
Type: passive
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Arcane Missile has a 20% chance to Ignite for 4s, 10% to Chill for 2s and 5% to Paralyze for 1s

SUBCLASS: Lich (Undead, Mage)
Bonus: Death Beam: Attacks are replaced by a 5s channeled beam that deals Spell DMG. Every 5 ATK SPD adds 1% base Death Beam DMG
Branches: A = Pulse, B = Disrupt, C = Awaken, D = Fission

[A1] Pulse
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Release a Death Pulse that damages all monsters in its path
Trigger: Periodically ({pulseEvery}s) while channeling

[A2] Pulse (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: Death Pulse DMG +50%, radius +100%

[A3] Pulse (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: Death Pulse DMG +50%; hit monsters have Move SPD and ATK SPD -50% for 4s

[A4] Pulse (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Death Pulse Volley +1

[B1] Disrupt
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: ATK rises continuously (+{disruptAtk%} per second, up to {disruptMax} stacks) while channeling; kills deal AoE DMG ({killBlast%} ATK)

[B2] Disrupt (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: Death Beam DMG +80%, single-target channel duration +100%

[B3] Disrupt (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: On channel start, Immobilize the target for 2s and deal 1 extra instance of DMG ({openHit%} ATK)

[B4] Disrupt (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Stronger on-kill AoE ({killBlastUp%} ATK), plus ATK +10% for 5s, up to 10 stacks

[C1] Awaken
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Summon 1 Skeleton Soldier at the target for 20s that inherits 40% of base stats
Trigger: On casting Death Beam, 8s CD

[C2] Awaken (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Duration +5s, inherits an extra 20% of base stats

[C3] Awaken (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: Stats +60%, larger size (+{skeletonSize%}), draws aggro from more monsters (+{skeletonPull})

[C4] Awaken (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Summon a Skeleton Captain with 2x the Soldier's stat bonuses. It enhances 1 Soldier every 5s and revives 15s after death

[D1] Fission
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Each Death Beam hit also damages 1 random nearby monster

[D2] Fission (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Fission Beam DMG +50%, 10% chance to Immobilize for 1s

[D3] Fission (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Also hits nearby allies to heal them ({fissionHeal%} ATK)

[D4] Fission (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Range +100%, DMG +100%, conducts 1 time

[ULT] Ultimate Talent
Type: passive
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Death Beam ATK Range +100. CRIT Rate +100 against monsters below 30% HP

SUBCLASS: Frost Mage (Elf, Mage)
Bonus: Frost Arrow: Attacks are replaced by Frost Arrows, with a 20% chance to Chill for 2s
Branches: A = Shatter, B = Ice Wind, C = Ice Wall, D = Ice Lance

[A1] Shatter
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Frost Arrow splits into 3 on hit

[A2] Shatter (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: Split arrow DMG +80%, 50% chance to Chill for 2s

[A3] Shatter (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: Split count +3

[A4] Shatter (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Base arrow count +1; splits 1 more time on kill

[B1] Ice Wind
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Create an Ice Wind that damages monsters in range for 10s
Trigger: 12s CD

[B2] Ice Wind (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: Duration +8s

[B3] Ice Wind (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: DMG and AoE +60%

[B4] Ice Wind (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Continuously releases Frost Arrows

[C1] Ice Wall
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Create an Ice Wall that deals AoE and continuous DMG and blocks monsters for 3s
Trigger: 15s CD

[C2] Ice Wall (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: On expiry, deal 1 extra instance of AoE DMG and Freeze monsters in range for 1s

[C3] Ice Wall (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: DMG and size +60%

[C4] Ice Wall (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Ice Wall count +1

[D1] Ice Lance
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Release 1 extra Ice Lance that pierces up to 8 monsters
Trigger: Every 3 attacks

[D2] Ice Lance (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Ice Lance Volley +1

[D3] Ice Lance (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: DMG and size +80%, Pierce +4

[D4] Ice Lance (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Ice Lance Volley +1; extra DMG ({lanceFirst%} ATK) to the first target hit, 30% chance to Freeze for 2s

[ULT] Ultimate Talent
Type: active
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Freeze that ally for 10s; during this time it is immune to DMG and continuously heals {frozenHeal%} Max HP per second
Trigger: When an allied hero drops below 15% HP, 30s CD

SUBCLASS: Druid (Elf, Support)
Bonus: Nature Force: Attacks deal 50% DMG and summon 1 Mantrap at the target's position. Mantraps don't draw aggro, inherit 80% ATK, limit 4
Branches: A = Entangle, B = Thorn, C = Cultivate, D = Cataclysm

[A1] Entangle
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: The next attack creates Roots that deal AoE DMG for 4s
Trigger: Every 6s

[A2] Entangle (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: Roots DMG +50%, duration +1s, 10% chance to Immobilize for 1s

[A3] Entangle (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: Roots DMG +50%, AoE +80%

[A4] Entangle (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Entangle spreads along a random path, creating more Roots ({rootsMore} more)

[B1] Thorn
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Apply Thorn Armor to 1 allied hero for 10s, restoring a little HP ({thornHeal%} Max HP) and damaging monsters that attack them

[B2] Thorn (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: Grants a Shield of 15% Max HP and HP Regen +50%

[B3] Thorn (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: While active, release Vine Whip that damages ({whip%} ATK every second) nearby monsters

[B4] Thorn (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Damage ({thornBurst%} ATK) nearby monsters and Immobilize them for 1s

[C1] Cultivate
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Spawn 1 Mantrap at a random nearby position, limit 6. Mantraps make an extra ranged attack every 5s
Trigger: Every 5s

[C2] Cultivate (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Mantrap attacks reduce target Move SPD by 40% for 5s; Mantraps inherit an extra 10% ATK

[C3] Cultivate (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: When a Mantrap dies, heal 1 ally ({trapDeathHeal%} Max HP)

[C4] Cultivate (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Summon limit +2; summoning heals 1 ally ({trapHeal%} Max HP)

[D1] Cataclysm
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Channel a tracking Tornado for 3s that deals continuous DMG
Trigger: 12s CD

[D2] Cataclysm (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Tornado size and DMG +50%

[D3] Cataclysm (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Tornado summons Mantraps along its path that last 6s

[D4] Cataclysm (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Tornado stays at its final position for 3s

[ULT] Ultimate Talent
Type: passive
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Nature Force deals extra Spell DMG equal to 150% HP Regen and can CRIT

SUBCLASS: Alchemist (Human, Support)
Bonus: Alchemy Potion: At battle start, choose 1 initial potion. Cannot gain increased ATK Target
Branches: A = Ignite Potion, B = Freeze Potion, C = Heal Potion, D = Slime Potion

[A1] Ignite Potion
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Throw a potion that deals DMG and creates a burning ground for 3s

[A2] Ignite Potion (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: Burning ground AoE +80%

[A3] Ignite Potion (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: Duration +2s, extra DMG (+{igniteEarly%}) in the first 3s

[A4] Ignite Potion (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: When it ends, DMG and radius increase (DMG x{igniteEndDmg}, radius +{igniteEndSize%}) for 2s

[B1] Freeze Potion
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Deal AoE DMG and apply Chill for 4s, 5% chance to Freeze for 1s

[B2] Freeze Potion (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: DMG and radius +60%

[B3] Freeze Potion (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: Trigger 1 extra large-area effect at the main target

[B4] Freeze Potion (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: Throw count +1, main target DMG +200%

[C1] Heal Potion
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Heal 1 allied hero ({potionHeal%} ATK plus {potionHealHp%} of its Max HP)
Trigger: Every 8s

[C2] Heal Potion (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Grants ATK +20% for 20s, up to 5 stacks

[C3] Heal Potion (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: Throw count +1

[C4] Heal Potion (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Stack count +1; grants DMG REDUC +50% for 10s

[D1] Slime Potion
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Throw a potion that deals DMG, 10% chance to spawn 1 Slime for 15s that inherits 20% of base stats

[D2] Slime Potion (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: DMG +80%; hits reduce monster Move SPD by 80% for 2s

[D3] Slime Potion (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: Throw count +1

[D4] Slime Potion (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Larger Slime (+{slimeSize%}) that draws aggro from 2 more monsters and inherits an extra 30% HP and 30% DMG REDUC

[ULT] Ultimate Talent
Type: passive
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Start with +1 extra upgrade selection

SUBCLASS: Bishop (Human, Support)
Bonus: Holy Smite: Deal Spell DMG and reduce target ATK by 25% for 5s. On kill, spawn 1 Heal Energy that heals 1 ally
Branches: A = Judgment, B = Sanctuary, C = Consecration, D = Purify

[A1] Judgment
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Add 1 Holy Lightning
Trigger: Every 3rd Holy Smite hit

[A2] Judgment (A Upgrade)
Type: passive
Requires: A1, cannot combine with A3
Cost: 1
Max level: 1
Effect: Holy Smite DMG +60%, cast count +1

[A3] Judgment (B Upgrade)
Type: passive
Requires: A1, cannot combine with A2
Cost: 1
Max level: 1
Effect: Holy Lightning DMG +60%; also hits 1 nearby monster

[A4] Judgment (Third Upgrade)
Type: passive
Requires: A2 or A3
Cost: 1
Max level: 1
Effect: Holy Lightning deals 1 extra instance of AoE DMG

[B1] Sanctuary
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Create a Sanctuary at the nearest monster that deals continuous DMG for 8s
Trigger: 15s CD

[B2] Sanctuary (A Upgrade)
Type: passive
Requires: B1, cannot combine with B3
Cost: 1
Max level: 1
Effect: DMG +40%; periodically heals nearby allies ({sanctuaryHeal%} Max HP per second)

[B3] Sanctuary (B Upgrade)
Type: passive
Requires: B1, cannot combine with B2
Cost: 1
Max level: 1
Effect: DMG +40%; monsters inside have ATK and ATK SPD -25%

[B4] Sanctuary (Third Upgrade)
Type: passive
Requires: B2 or B3
Cost: 1
Max level: 1
Effect: AoE and DMG +80%

[C1] Consecration
Type: active
Requires: -
Cost: 1
Max level: 1
Effect: Consume 10% HP to cleanse and heal 1 ally, dealing DMG around them
Trigger: When an ally is below 90% HP, 8s CD

[C2] Consecration (A Upgrade)
Type: passive
Requires: C1, cannot combine with C3
Cost: 1
Max level: 1
Effect: Bishop and the target gain ATK +50% for 10s

[C3] Consecration (B Upgrade)
Type: passive
Requires: C1, cannot combine with C2
Cost: 1
Max level: 1
Effect: Bishop and the target gain a Shield of 20% Max HP for 10s

[C4] Consecration (Third Upgrade)
Type: passive
Requires: C2 or C3
Cost: 1
Max level: 1
Effect: Bishop cannot die. On fatal DMG, summon an Archangel with 200% stats for 20s, then return with full HP

[D1] Purify
Type: passive
Requires: -
Cost: 1
Max level: 1
Effect: Holy Smite DMG +50%, Heal Energy healing +50%; spawn 1 Heal Energy every 3 attacks

[D2] Purify (A Upgrade)
Type: passive
Requires: D1, cannot combine with D3
Cost: 1
Max level: 1
Effect: Holy Smite DMG +50%; kills deal AoE DMG equal to HP Regen

[D3] Purify (B Upgrade)
Type: passive
Requires: D1, cannot combine with D2
Cost: 1
Max level: 1
Effect: At full HP, Holy Smite damages self ({smiteSelf%} Max HP) and spawns 2 Heal Energy; otherwise restores a little HP ({smiteHeal%} Max HP)

[D4] Purify (Third Upgrade)
Type: passive
Requires: D2 or D3
Cost: 1
Max level: 1
Effect: Heal Energy that hits an ally damages ({energyHit%} ATK) nearby monsters

[ULT] Ultimate Talent
Type: active
Requires: 9 talent points
Cost: 1
Max level: 1
Effect: Swap positions with that ally and restore 50% Max HP
Trigger: When an allied hero drops below 20% HP, 30s CD
`;
  if (typeof module !== 'undefined' && module.exports) module.exports = SKILL_TEXT;
  else root.SKILL_TEXT = SKILL_TEXT;
})(typeof self !== 'undefined' ? self : this);
