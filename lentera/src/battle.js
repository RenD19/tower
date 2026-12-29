// Pertarungan otomatis. Lapangan dilihat dari atas, sekitar 170 satuan lebar; lane = letak naik turun.
// Setiap kejadian ditaruh di B.ev supaya layar bisa menggambarnya; aturan tidak pernah bergantung pada layar.
const Battle = (() => {
  const D = typeof Data !== 'undefined' ? Data : require('./data.js');
  const G = typeof Game !== 'undefined' ? Game : require('./game.js');
  const { T, FOES, REGIONS, SKILLS, PETS } = D;
  const HOME = 50, SPAWN = 178, WALK = .9;
  let rng = Math.random;
  const regionOf = n => REGIONS[Math.floor((n - 1) / D.PER_REGION) % REGIONS.length];

  // mode: { type: 'stage', n } | { type: 'trial', key, lv } | { type: 'tower', f }
  function start(S, mode) {
    const n = mode.type === 'stage' ? mode.n : mode.type === 'trial' ? G.trialStage(mode.lv) : G.towerStage(mode.f), reg = regionOf(n);
    const waves = [];
    if (mode.type === 'stage') {
      const count = Math.min(5, 3 + Math.floor(n / 6));
      for (let w = 0; w < 3; w++) waves.push(Array.from({ length: count }, (_, i) => ({ k: reg.foes[(n + w * 2 + i) % (n < 3 ? 1 : 3)] })));
      if (n % D.PER_REGION === 0) waves[2] = [{ k: reg.boss, boss: 2 }]; else if (n % 5 === 0) waves[2] = [{ k: reg.foes[n % 3], boss: 1 }, { k: reg.foes[0] }, { k: reg.foes[1] }];
    } else if (mode.type === 'trial') { const k = D.TRIALS[mode.key].foe; waves.push([0, 1, 2, 3].map(() => ({ k })), [{ k, boss: 2 }]); }
    else waves.push([0, 1, 2, 3].map(i => ({ k: reg.foes[i % 3] })), mode.f % 5 === 0 ? [{ k: reg.boss, boss: 2 }] : [{ k: reg.foes[mode.f % 3], boss: 1 }, { k: reg.foes[0] }]);
    const st = G.stats(S), B = { mode, n, region: reg, waves, wave: -1, phase: 'walk', t: 0, wait: WALK, left: mode.type === 'stage' ? T.stageTime : T.trialTime, foes: [], ev: [], uid: 1, summon: null, pet: S.pet ? { ...PETS[S.pet], id: S.pet, mult: G.starMult(S.pets[S.pet].star), cd: 1.5 } : null,
      hero: { x: HOME, lane: 4, hp: st.hp, shield: 0, shieldT: 0, atkCd: .3, swing: 0, buffs: [], st, dead: false }, skills: [] };
    setSkills(S, B); return B;
  }
  function setSkills(S, B) {
    const old = Object.fromEntries(B.skills.map(s => [s.id, s.cd]));
    B.skills = S.slots.map((id, i) => id && i < G.openSlots(S) ? { id, slot: i, def: SKILLS[id], mult: G.skillMult(S, i), cd: old[id] ?? 1 + i * .8 } : null).filter(Boolean);
  }
  // Dipakai setelah naik level atau ganti perlengkapan di tengah pertarungan.
  function refresh(S, B) { const st = G.stats(S), h = B.hero, k = h.hp / h.st.hp; h.st = st; h.hp = Math.min(st.hp, st.hp * k); setSkills(S, B); if (S.pet) B.pet = { ...PETS[S.pet], id: S.pet, mult: G.starMult(S.pets[S.pet].star), cd: B.pet ? B.pet.cd : 1 }; }

  const buff = (B, k) => B.hero.buffs.reduce((a, b) => a + (b[k] || 0), 0);
  const alive = B => B.foes.filter(f => f.hp > 0);
  const nearest = B => alive(B).sort((a, b) => a.x - b.x)[0];
  function spawn(B) {
    B.waves[B.wave].forEach((w, i) => {
      const f = FOES[w.k], big = w.boss === 2 ? 8 : w.boss === 1 ? 4 : 1, hp = T.foeHp * Math.pow(T.foeHpGrow, B.n - 1) * f.hp * big;
      B.foes.push({ id: B.uid++, k: w.k, boss: w.boss || 0, x: SPAWN + i * 13, lane: w.boss ? 4 : [2, 17, -13, 24, -5][i % 5], hp, max: hp, dmg: T.foeDmg * Math.pow(T.foeDmgGrow, B.n - 1) * f.dmg * (w.boss === 2 ? 2.4 : w.boss ? 1.6 : 1), aspd: f.aspd, speed: f.speed, range: (f.range || 14) + (w.boss ? 8 : 0), fly: f.fly || 0, cd: .4 + rng() * .5, stun: 0, burn: 0, burnT: 0, hurt: 0, swing: 0 });
    });
    B.ev.push({ e: 'wave', boss: B.waves[B.wave].some(w => w.boss === 2) });
  }
  function hit(B, f, mult, kind) {
    if (!f || f.hp <= 0) return; const h = B.hero, crit = rng() < h.st.crit;
    const v = h.st.atk * (1 + buff(B, 'atk')) * mult * (crit ? h.st.critd : 1) * (.92 + rng() * .16);
    f.hp -= v; f.hurt = .14; if (!f.boss) f.x += kind === 'skill' ? 4 : 1.5;
    if (h.st.leech) h.hp = Math.min(h.st.hp, h.hp + h.st.hp * h.st.leech * (kind === 'skill' ? .6 : .4));
    B.ev.push({ e: 'hit', id: f.id, x: f.x, lane: f.lane, v, crit, kind, boss: f.boss });
    if (f.hp <= 0) die(B, f);
  }
  function die(B, f) { B.ev.push({ e: 'kill', id: f.id, x: f.x, lane: f.lane, k: f.k, boss: f.boss }); }
  function heal(B, p) { const h = B.hero, v = h.st.hp * p; h.hp = Math.min(h.st.hp, h.hp + v); B.ev.push({ e: 'heal', v }); }
  function targets(B, area) { const a = alive(B), f = nearest(B); return !f ? [] : area === 'semua' ? a : area === 'dekat' ? a.filter(o => Math.abs(o.x - f.x) < 26) : [f]; }
  function cast(B, s) {
    const d = s.def, h = B.hero, m = s.mult, power = m * h.st.skill, list = targets(B, d.area);
    B.ev.push({ e: 'skill', id: s.id, col: d.col, icon: d.icon, area: d.area, xs: list.map(f => [f.x, f.lane]) });
    if (d.dmg && d.hits) for (let i = 0; i < d.hits; i++) { const a = alive(B); if (a.length) hit(B, a[Math.floor(rng() * a.length)], d.dmg * power, 'skill'); }
    else if (d.dmg) for (const f of list) hit(B, f, d.dmg * power, 'skill');
    if (d.burn) for (const f of list) if (f.hp > 0) { f.burn = Math.max(f.burnT > 0 ? f.burn : 0, d.burn * power * h.st.atk * (1 + buff(B, 'atk')) / 4); f.burnT = 4; f.burnCol = d.col; }
    if (d.stun) for (const f of list) f.stun = Math.max(f.stun, d.stun * (f.boss === 2 ? .5 : 1));
    // Bertahan naik separuh dari pengali, supaya slot tinggi tidak membuat kebal.
    const soft = 1 + (m - 1) * .25;
    if (d.heal) heal(B, Math.min(.6, d.heal * soft));
    if (d.shield) { h.shield = Math.max(h.shield, h.st.hp * Math.min(.9, d.shield * soft)); h.shieldT = 6; }
    if (d.buff) { h.buffs = h.buffs.filter(b => b.id !== s.id); h.buffs.push({ id: s.id, t: d.time, ...d.buff, ...(d.buff.atk ? { atk: d.buff.atk * soft } : {}) }); }
    if (d.summon) B.summon = { id: s.id, t: d.time, mult: d.summon * power, cd: .5, col: d.col };
  }
  // Skill bertahan menunggu sampai dibutuhkan; yang lain keluar begitu ada musuh dalam jangkauan.
  function ready(B, s) { const d = s.def, h = B.hero; if (!d.dmg && !d.burn && !d.summon && !d.buff && (d.heal || d.shield)) return h.hp < h.st.hp * (d.heal ? .7 : .85); return true; }

  function step(B, dt) {
    if (B.phase === 'won' || B.phase === 'lost') return;
    const h = B.hero; B.t += dt; h.swing = Math.max(0, h.swing - dt * 4);
    if (B.phase === 'walk') {
      h.x += (HOME - h.x) * Math.min(1, dt * 5); h.lane += (4 - h.lane) * Math.min(1, dt * 4); B.wait -= dt;
      if (B.wait <= 0) { B.wave++; spawn(B); B.phase = 'fight'; }
      return;
    }
    B.left -= dt;
    for (const s of B.skills) s.cd = Math.max(0, s.cd - dt);
    h.buffs = h.buffs.filter(b => (b.t -= dt) > 0); if (h.shieldT > 0 && (h.shieldT -= dt) <= 0) h.shield = 0;
    const tgt = nearest(B);
    if (tgt) {
      h.lane += (tgt.lane - h.lane) * Math.min(1, dt * 6); // hanya tampilan: jarak pukul dihitung mendatar
      const gap = tgt.x - h.x, r = h.st.range + (tgt.boss ? 7 : 0);
      if (gap > r) h.x = Math.min(h.x + 55 * dt, 96); else if (h.st.range > 40 && gap < 30) h.x = Math.max(26, h.x - 14 * dt);
      const inside = tgt.x - h.x <= r + 1; h.atkCd -= dt;
      if (inside) {
        const s = B.skills.find(s => s.cd <= 0 && ready(B, s));
        if (s && !(B.gcd > 0)) { cast(B, s); s.cd = s.def.cd; B.gcd = .45; h.swing = 1; }
        else if (h.atkCd <= 0) { h.atkCd = 1 / (h.st.aspd * (1 + buff(B, 'aspd'))); h.swing = 1; B.ev.push({ e: 'attack', x: tgt.x, lane: tgt.lane, far: h.st.range > 40 }); hit(B, tgt, 1, 'basic'); }
      }
    }
    B.gcd = Math.max(0, (B.gcd || 0) - dt);
    if (B.summon) { const m = B.summon; m.cd -= dt; if (m.cd <= 0 && nearest(B)) { m.cd = 1; hit(B, nearest(B), m.mult, 'skill'); B.ev.push({ e: 'summon' }); } if ((m.t -= dt) <= 0) B.summon = null; }
    if (B.pet && nearest(B)) {
      const p = B.pet; p.cd -= dt;
      if (p.cd <= 0) { p.cd = p.cd0 || PETS[p.id].cd; B.ev.push({ e: 'pet', id: p.id }); if (p.hit) for (const f of targets(B, p.area || 'satu')) hit(B, f, p.hit * p.mult, 'pet'); if (p.heal) heal(B, p.heal * p.mult); if (p.shield) { h.shield = Math.max(h.shield, h.st.hp * p.shield * p.mult); h.shieldT = 5; } }
    }
    for (const f of B.foes) {
      if (f.hp <= 0) continue; f.hurt = Math.max(0, f.hurt - dt); f.swing = Math.max(0, f.swing - dt * 4);
      if (f.burnT > 0) { f.burnT -= dt; f.hp -= f.burn * dt; f.tick = (f.tick || 0) + f.burn * dt; f.tickT = (f.tickT || 0) + dt; if (f.tickT > .8 || f.hp <= 0) { B.ev.push({ e: 'burn', id: f.id, x: f.x, lane: f.lane, v: f.tick, col: f.burnCol, boss: f.boss }); f.tick = f.tickT = 0; } if (f.hp <= 0) { die(B, f); continue; } }
      if (f.stun > 0) { f.stun -= dt; continue; }
      if (f.x - h.x > f.range) { f.x -= f.speed * dt; continue; }
      f.cd -= dt;
      if (f.cd <= 0) {
        f.cd = 1 / f.aspd; f.swing = 1; let v = f.dmg * (1 - Math.min(.8, h.st.def + buff(B, 'def'))) * (.9 + rng() * .2);
        if (h.shield > 0) { const a = Math.min(h.shield, v); h.shield -= a; v -= a; }
        h.hp -= v; h.hurt = .14; B.ev.push({ e: 'hurt', v, x: f.x, lane: f.lane, far: f.range > 40 });
      }
    }
    h.hurt = Math.max(0, (h.hurt || 0) - dt);
    B.foes = B.foes.filter(f => f.hp > 0);
    if (h.hp <= 0) { h.hp = 0; h.dead = true; B.phase = 'lost'; B.ev.push({ e: 'lost' }); return; }
    if (!B.foes.length) { if (B.wave >= B.waves.length - 1) { B.phase = 'won'; B.ev.push({ e: 'won' }); } else { B.phase = 'walk'; B.wait = WALK; heal(B, .12); } return; }
    if (B.left <= 0) { B.phase = 'lost'; B.late = true; B.ev.push({ e: 'lost' }); }
  }
  return { start, step, refresh, regionOf, HOME, setRng: f => { rng = f; } };
})();
if (typeof module !== 'undefined') module.exports = Battle;
