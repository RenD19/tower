// Angka sementara: semua yang tidak disebut di rancangan skill. Ubah di sini; teks skill ikut berubah kalau memakai {nama}.
// Satuan: dmg = bagian ATK, ...Hp = bagian Max HP, radius dan jarak = satuan lapangan (attack range Mage 340), detik.
(function (root) {
  const NUMBERS = {
    // Berlaku untuk semua kelas.
    all: {
      ignite: 0.2, poison: 0.2, // dmg per detik
      chill: 0.3, // Chill menurunkan Move SPD dan ATK SPD
      regen: 0.004, regenBoost: 3, boostDelay: 4, // HP Regen: bagian Max HP per detik; Regen Boost 3x setelah 4 detik tanpa kena dmg
    },
    'inferno hunter': { flame: 1.5, groundDps: 0.3, groundRadius: 45, magicArrow: 0.3 },
    ranger: { magicArrow: 0.6, focusArrow: 1, burst: 3, pierceArrow: 1.2, refract: 0.6, rain: 2.4, rainRadius: 90, rainInner: 0.8, rainInnerSecs: 4 },
    warrior: { judge: 1.6, judgeHp: 0.06, judgeRange: 120, sword: 0.4, swordHp: 0.02, swordSecs: 5, thornHp: 0.05, shieldBurst: 0.8, wave: 0.8, waveHp: 0.03, waveFar: 170, nearDeath: 0.2 },
    'vampire lord': { nova: 0.8, novaHp: 0.04, novaRadius: 95, regenSecs: 3, pool: 0.4, poolHp: 0.02, poolRadius: 80, energy: 0.35, energyRadius: 36, batMax: 4, batHeal: 0.5, batDash: 0.6 },
    witch: { cloneMax: 8, mirrorHit: 1, spawnHit: 0.6, blink: 1.5, blinkRadius: 70, phantomDps: 0.5, darts: 12, dartsUp: 20, dart: 0.8, dartBack: 0.5, revenge: 0.5 },
    specter: { drain: 0.7, drainRadius: 170, blade: 0.7, haunt: 0.6, wraith: 0.5, wraithRadius: 45, wraithSpeed: 40, wraithFast: 0.6, wraithMax: 8 },
    nightshade: { smoke: 0.8, smokeRadius: 85, retreat: 90, flash: 0.6, flashTargets: 4, flashRadius: 130, assassinate: 2.5 },
    commander: { attackHp: 0.02, inspire: 0.5, inspireHp: 0.05, inspireMore: 0.03, soldierShield: 0.3, bashChance: 0.25, bash: 0.8 },
    'ghoul king': { frenzyMax: 6, bleed: 0.04, rangedHp: 0.03, rangedReach: 260, scythe: 1.2, scytheHp: 0.04, scytheReach: 210, scytheFar: 0.5, scytheSpin: 0.8, scytheSecs: 3, deathMax: 50 },
    'abyss lord': { stomp: 0.8, stompHp: 0.05, stompRadius: 90, aftershock: 0.4, smallStomp: 0.4, impBall: 0.8, meteor: 0.5, meteorHp: 0.03, meteorRadius: 48, emberDps: 0.3 },
    pyromancer: { fireball: 1, explosion: 0.6, radius: 55, lance: 0.8, emberDps: 0.3, chargeFlame: 0.15, burst: 2, burstRadius: 90, burstAfter: 0.5 },
    archmage: { missile: 0.8, missileFade: 0.15, frost: 0.8, shard: 0.25, flame: 0.8, flameRadius: 50, lightning: 0.6, strike: 0.5, chain: 0.4 },
    lich: { beam: 0.45, pulse: 1, pulseEvery: 1.5, disruptAtk: 0.05, disruptMax: 10, killBlast: 0.6, killBlastUp: 1.2, openHit: 1, skeletonSize: 0.3, skeletonPull: 3, captainBuff: 0.3, fission: 0.3, fissionRadius: 90, fissionHeal: 0.1 },
    'frost mage': { arrow: 1.7, shard: 0.55, wind: 0.4, windRadius: 80, windArrow: 0.4, wall: 0.4, wallRadius: 70, wallEnd: 1, lance: 1, lanceFirst: 1, frozenHeal: 0.05 },
    druid: { trapSecs: 15, roots: 0.5, rootsRadius: 70, rootsMore: 2, thornHeal: 0.05, thornDmg: 0.5, whip: 0.4, thornBurst: 0.8, trapShot: 0.5, trapDeathHeal: 0.03, trapHeal: 0.02, tornado: 1.2, tornadoRadius: 55 },
    alchemist: { fire: 0.7, fireDps: 0.35, potionRadius: 52, igniteEarly: 0.5, igniteEndDmg: 2, igniteEndSize: 0.4, frost: 0.9, frostLarge: 0.5, potionHeal: 1.5, potionHealHp: 0.08, slime: 0.8, slimeMax: 4, slimeSize: 0.4 },
    bishop: { smite: 1, energy: 1, lightning: 1.2, lightningBlast: 0.6, sanctuary: 0.4, sanctuaryRadius: 75, sanctuaryHeal: 0.02, consecrate: 0.2, consecrateDmg: 0.8, smiteSelf: 0.05, smiteHeal: 0.01, energyHit: 0.4, energyRadius: 60 },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = NUMBERS;
  else root.NUMBERS = NUMBERS;
})(typeof self !== 'undefined' ? self : this);
