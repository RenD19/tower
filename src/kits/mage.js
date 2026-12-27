// Aturan skill Pyromancer, Archmage, Lich, Frost Mage, Druid, Alchemist, dan Bishop.
(function (root) {
  const add = T => {
    const { NUMBERS } = T;
    const K = {};
    const FIRE = '#ff8a3c', ICE = '#9be4ff';
    const freeze = (e, secs) => { if (e.hp > 0) T.effect(e, 'freeze', -1, secs); };
    const spread = (S, h, from, count, skip) => S.enemies.filter(e => e.hp > 0 && e.id !== skip && T.dist(e, from) <= 170).sort((a, b) => T.dist(a, from) - T.dist(b, from)).slice(0, count);
    {
      const n = NUMBERS.pyromancer;
      const blast = (S, h, at) => {
        const { L } = T.of(h), r = n.radius * (L.B1 ? 1.6 : 1);
        T.fx(S, { k: 'boom', x: at.x, y: at.y, r, col: FIRE });
        const list = T.strike(S, h, at, r, T.skill(h, n.explosion * (1 + (L.B1 ? 0.6 : 0) + (L.B2 ? 0.4 : 0)), { tag: 'explosion' }), { quiet: true });
        if (L.B2) for (const e of list) if (e.hp > 0) T.ignite(h, e, 2);
        if (L.B4) T.zone(S, { k: 'api', x: at.x, y: at.y, r: r * 0.7, t: 3, dps: T.dps(h, n.emberDps), by: h.id });
      };
      K.pyromancer = {
        stats(d, L) { if (L.C1) d.aspd /= 1.5; },
        fire(S, h, d, targets, seen) {
          const { L } = T.of(h);
          const count = 1 + (L.C1 ? 1 : 0) + (L.C2 ? 1 : 0) + (L.ULT ? 1 : 0) + (L.C3 && T.chance(S, 0.3) ? 1 : 0);
          const a = T.attack(h, d.dmg * n.fireball * (1 + T.haste(h) * 0.1));
          const list = T.apart(seen, targets[0], count, n.radius);
          for (let i = 0; i < count; i++) T.bolt(S, h, list[i % list.length], a, { tag: 'fireball', v: 340 - i * 20 });
          if (L.A1 && T.chance(S, 0.6)) T.volley(S, h, targets[0], L.A4 ? 2 : 1, T.skill(h, n.lance * (L.A2 ? 1.8 : 1)), { k: 'api', w: 14, v: 420, max: 3 + (L.A2 ? 2 : 0) + (L.A3 ? 3 : 0), burn: L.A3 ? T.fire(h, 2) : null });
          if (L.D1) T.cd(S, h, 'D1', 15, () => { T.bolt(S, h, targets[0], T.skill(h, 0), { tag: 'burst', v: 240, big: true }); return true; });
        },
        arrive(S, h, s) {
          const { L } = T.of(h), at = { x: s.tx, y: s.ty };
          if (s.tag === 'fireball') return blast(S, h, at);
          if (s.tag !== 'burst') return;
          const dmg = n.burst * (L.D2 ? 1.5 : 1);
          T.strike(S, h, at, n.burstRadius, T.skill(h, dmg), { col: FIRE, inflict: L.D2 && [['stun', -1, 2]] });
          if (L.D3) T.zone(S, { k: 'api', ...at, r: n.burstRadius * 1.3, t: 8, dps: T.dps(h, n.emberDps), by: h.id });
          if (L.D4) T.later(h, 0.4, 'after', { ...at, dmg: dmg * n.burstAfter });
        },
        later(S, h, j) { T.strike(S, h, j, n.burstRadius * 1.5, T.skill(h, j.dmg), { col: FIRE }); },
        kill(S, h, e, tag) { if (tag === 'explosion' && T.of(h).L.B3) blast(S, h, { x: e.x, y: e.y }); },
        tick(S, h, dt, foe) {
          const { L, k } = T.of(h);
          if (!L.C4 || !foe || (k.flame = (k.flame || 0) - dt) > 0) return;
          k.flame = 0.5;
          for (const e of T.shuffle(S, T.seen(S, h)).slice(0, 2)) { T.fx(S, { k: 'smite', x: e.x, y: e.y, col: FIRE }); T.scorch(S, e, T.dps(h, n.chargeFlame), h.id, 'fire'); }
        },
      };
    }
    {
      const n = NUMBERS.archmage;
      const volley = (S, h, seen) => {
        const { L } = T.of(h), extra = Math.floor(T.rand(S) * 3) * (L.A1 ? 2 : 1), count = 2 + (L.A1 ? 1 : 0) + (L.A3 ? 2 : 0) + extra;
        for (let i = 0; i < count; i++) T.bolt(S, h, T.pick(S, seen), T.attack(h, T.def(h).dmg * n.missile * Math.max(0.3, 1 - i * n.missileFade), { tag: 'arcane' }), { k: 'misil', v: 300 + i * 25 });
      };
      K.archmage = {
        fire(S, h, d, targets, seen) {
          const { L } = T.of(h);
          volley(S, h, seen);
          if (L.A4 && T.chance(S, 0.2)) { volley(S, h, seen); T.popup(S, h, 'A4'); }
          const part = b => 1 + (L[b + 2] ? 0.8 : 0) + (L[b + 3] ? 0.4 : 0), cast = (b, dmg, tag, more) => {
            for (let i = 0; L[b + 1] && i < (L[b + 3] ? 2 : 1); i++) T.bolt(S, h, i ? T.pick(S, seen) : targets[0], T.skill(h, dmg * part(b), { spell: true, tag }), { k: 'misil', tag, v: 280 + i * 30, ...more });
          };
          cast('B', n.frost, 'frost', { ice: true }); cast('C', n.flame, 'flame', { col: FIRE }); cast('D', n.lightning, 'lightning', { col: '#ffe66b' });
        },
        land(S, h, e, a) {
          const { L } = T.of(h);
          if (a.tag === 'arcane' && L.A2 && T.chance(S, 0.6)) { const o = T.pick(S, T.seen(S, h)); if (o) T.bolt(S, h, o, { ...a, tag: 'arcane+' }, { k: 'misil', x: e.x, y: e.y - 10, v: 320 }); }
          if (L.ULT && /^arcane/.test(a.tag)) { if (T.chance(S, 0.2)) T.ignite(h, e, 4); if (T.chance(S, 0.1)) T.chill(e, 2); if (T.chance(S, 0.05)) T.effect(e, 'stun', -1, 1); }
          if (a.tag === 'frost' && L.B2) T.chill(e, 2);
          if (a.tag === 'flame' && L.C2) T.ignite(h, e, 4);
          if (a.tag === 'lightning' && L.D2 && T.chance(S, 0.5)) T.effect(e, 'stun', -1, 1);
        },
        arrive(S, h, s) {
          const { L } = T.of(h), at = { x: s.tx, y: s.ty };
          if (s.tag === 'frost') for (const e of spread(S, h, at, L.B4 ? 6 : 3, s.to)) T.bolt(S, h, e, T.skill(h, n.shard, { spell: true, tag: 'frost+' }), { k: 'misil', ice: true, x: at.x, y: at.y, v: 380 });
          if (s.tag === 'flame') for (const e of T.strike(S, h, at, n.flameRadius * (L.C4 ? 1.5 : 1), T.skill(h, n.flame * 0.5, { spell: true, tag: 'flame+' }), { col: FIRE })) if (L.C4 && e.hp > 0) T.ignite(h, e, 2);
          if (s.tag === 'lightning') {
            const first = S.enemies.find(e => e.id === s.to && e.hp > 0);
            T.fx(S, { k: 'smite', ...at, col: '#ffe66b' });
            if (first) T.hit(S, first, T.skill(h, n.strike, { spell: true, tag: 'lightning+' }));
            if (L.D4) T.chain(S, h, at, first, 4, T.skill(h, n.chain, { spell: true, tag: 'lightning+' }));
          }
        },
      };
    }
    {
      const n = NUMBERS.lich;
      const fission = (S, h, from, a, seen, left) => {
        const { L } = T.of(h), r = n.fissionRadius * (L.D4 ? 2 : 1);
        const e = T.pick(S, S.enemies.filter(e => e.hp > 0 && !seen.includes(e.id) && T.dist(e, from) <= r));
        if (L.D3) for (const u of S.heroes) if (!u.ko && T.dist(u, from) <= r) T.mend(S, h, u, T.dps(h, n.fissionHeal), true);
        if (!e) return;
        T.fx(S, { k: 'bolt', x: from.x, y: from.y, pts: [[from.x, from.y - 10], [e.x, e.y - 10]], col: '#8df07a' });
        T.hit(S, e, a);
        if (L.D2 && e.hp > 0 && T.chance(S, 0.1)) T.effect(e, 'root', -1, 1);
        if (left > 0) fission(S, h, e, a, [...seen, e.id], left - 1);
      };
      const skeleton = (S, h, e, captain) => {
        const { L } = T.of(h), part = (0.4 + (L.C2 ? 0.2 : 0)) * (L.C3 ? 1.6 : 1) * (captain ? 2 : 1);
        return T.summon(S, h, captain ? 'kapten' : 'tengkorak', part, captain ? T.FOREVER : 20 + (L.C2 ? 5 : 0), e.x, e.y + 24, { pull: 1 + (L.C3 ? n.skeletonPull : 0), size: (L.C3 ? 1 + n.skeletonSize : 1) * (captain ? 1.25 : 1) });
      };
      K.lich = {
        stats(d, L) { if (L.ULT) d.range += 100; },
        // Death Beam menggantikan serangan biasa: terus menyala ke satu musuh, pindah kalau musuhnya kalah.
        act(S, h, d, seen, dt) {
          const { L, k } = T.of(h);
          let e = h.beam && seen.find(e => e.id === h.beam.id);
          if (!h.beam) {
            if (h.cool > 0) return;
            e = T.best(seen, e => e.y);
            h.beam = { id: e.id, t: 5 * (L.B2 ? 2 : 1), next: 0 }; k.rise = 0; k.pulse = n.pulseEvery;
            if (L.B3) { T.effect(e, 'root', -1, 2); T.hit(S, e, T.skill(h, n.openHit, { spell: true })); }
            if (L.C1) T.cd(S, h, 'C1', 8, () => { skeleton(S, h, e); return true; });
            if (L.C4 && !T.mine(S, h, 'kapten') && !(k.captain > 0)) { k.captain = 15; skeleton(S, h, e, true); }
          }
          if (!e || e.hp <= 0) { e = T.best(seen.filter(e => e.hp > 0), e => e.y); if (!e) return; h.beam.id = e.id; }
          h.target = e.id; h.face = e.x < h.x ? -1 : 1; h.act = 'Channeling Death Beam'; h.swing = 0.2;
          h.beam.t -= dt; h.beam.next -= dt; k.pulse -= dt;
          if (h.beam.next <= 0) {
            h.beam.next += 0.5;
            const a = T.attack(h, d.dmg * n.beam * (L.B2 ? 1.8 : 1) * (1 + T.haste(h) * 0.2) * (1 + (k.rise || 0) * n.disruptAtk), { spell: true, tag: 'beam' });
            if (L.ULT && e.hp < e.maxHp * 0.3) a.crit += 1;
            T.hit(S, e, a);
            if (L.B1) k.rise = Math.min(n.disruptMax, (k.rise || 0) + 0.5);
            if (L.D1) fission(S, h, e, T.skill(h, n.fission * (1 + (L.D2 ? 0.5 : 0) + (L.D4 ? 1 : 0)), { spell: true }), [e.id], L.D4 ? 1 : 0);
          }
          if (L.A1 && k.pulse <= 0) {
            k.pulse = n.pulseEvery;
            T.volley(S, h, e, L.A4 ? 2 : 1, T.skill(h, n.pulse * (1 + (L.A2 ? 0.5 : 0) + (L.A3 ? 0.5 : 0)), { spell: true, tag: 'pulse' }), { k: 'denyut', w: 28 * (L.A2 ? 2 : 1), v: 260 });
          }
          if (h.beam.t <= 0) { h.beam = null; h.cool = 0.6; }
        },
        idle(S, h) { h.beam = null; },
        land(S, h, e, a) { if (a.tag === 'pulse' && T.of(h).L.A3) for (const s of ['speed', 'aspd']) T.effect(e, s, -0.5, 4); },
        kill(S, h, e, tag) {
          const { L } = T.of(h);
          if (L.B4) T.stack(h, 'harvest', 'atk', 0.1, 10, 5);
          if (L.B1 && tag !== 'soulblast') T.strike(S, h, e, 60, T.skill(h, L.B4 ? n.killBlastUp : n.killBlast, { spell: true, tag: 'soulblast' }), { col: '#8df07a' });
        },
        tick(S, h, dt) {
          const { L, k } = T.of(h), cap = S.minions.find(m => m.own === h.id && m.kind === 'kapten' && !m.ko);
          if (!L.C4) return;
          if (!cap) { if (k.captain > 0) k.captain -= dt; return; }
          if ((k.order = (k.order || 5) - dt) > 0) return;
          k.order = 5;
          const m = T.pick(S, S.minions.filter(m => m.own === h.id && m.kind === 'tengkorak' && !m.ko));
          if (m) { T.effect(m, 'atk', n.captainBuff, 5); T.effect(m, 'taken', -n.captainBuff, 5); T.fx(S, { k: 'puff', x: m.x, y: m.y - 14 }); }
        },
      };
    }
    {
      const n = NUMBERS['frost mage'];
      const split = (S, h, at, skip, tag) => {
        const { L } = T.of(h), a = T.skill(h, n.shard * (L.A2 ? 1.8 : 1), { tag });
        for (const e of spread(S, h, at, L.A3 ? 6 : 3, skip)) T.bolt(S, h, e, a, { k: 'misil', ice: true, x: at.x, y: at.y, v: 380 });
      };
      const frostArrow = (S, h, e, a, more) => T.bolt(S, h, e, a, { k: 'misil', ice: true, tag: 'frostArrow', v: 420, ...more });
      K['frost mage'] = {
        fire(S, h, d, targets, seen) {
          const { L } = T.of(h), list = T.apart(seen, targets[0], L.A4 ? 2 : 1, 30);
          for (let i = 0; i < (L.A4 ? 2 : 1); i++) frostArrow(S, h, list[i % list.length], T.attack(h, d.dmg * n.arrow, { tag: 'arrow' }), { v: 420 - i * 40 });
          if (L.D1 && T.every(h, 'D1', 3)) {
            const up = L.D3 ? 1.8 : 1;
            T.volley(S, h, targets[0], 1 + (L.D2 ? 1 : 0) + (L.D4 ? 1 : 0), T.skill(h, n.lance * up, { tag: 'lance' }), { k: 'tombak', w: 14 * up, size: up, v: 460, max: 8 + (L.D3 ? 4 : 0) });
          }
        },
        arrive(S, h, s) { if (s.tag === 'frostArrow' && T.of(h).L.A1) split(S, h, { x: s.tx, y: s.ty }, s.to, 'shard'); },
        land(S, h, e, a, s) {
          const { L } = T.of(h);
          if (a.tag === 'arrow' && T.chance(S, 0.2)) T.chill(e, 2);
          if (/^shard/.test(a.tag) && L.A2 && T.chance(S, 0.5)) T.chill(e, 2);
          if (a.tag === 'lance' && L.D4 && s && s.seen && s.seen.length === 1) { T.hit(S, e, T.skill(h, n.lanceFirst)); if (T.chance(S, 0.3)) freeze(e, 2); }
        },
        kill(S, h, e, tag) { if (T.of(h).L.A4 && (tag === 'arrow' || tag === 'shard')) split(S, h, { x: e.x, y: e.y }, e.id, 'shard+'); },
        zoneEnd(S, h, f) {
          if (f.tag === 'wall' && T.of(h).L.C2) T.strike(S, h, f, f.r, T.skill(h, n.wallEnd), { col: ICE, inflict: [['freeze', -1, 1]] });
        },
        tick(S, h, dt, foe) {
          const { L, k } = T.of(h);
          if (L.B4) for (const f of S.fires || []) if (f.tag === 'wind' && f.by === h.id && (f.shot = (f.shot || 0) - dt) <= 0) {
            f.shot = 1; const e = T.nearest(S, f, 220);
            if (e) frostArrow(S, h, e, T.skill(h, n.windArrow, { tag: 'arrow' }), { x: f.x, y: f.y - 10 });
          }
          if (L.ULT) {
            const ally = T.lowest(S, h);
            if (ally && ally.hp < ally.maxHp * 0.15) T.cd(S, h, 'ULT', 30, () => { T.effect(ally, 'freeze', -1, 10); T.effect(ally, 'immune', 1, 10); T.effect(ally, 'mend', n.frozenHeal, 10, h.id); return true; });
          }
          if (!foe) return;
          if (L.B1) T.cd(S, h, 'B1', 12, () => {
            const e = T.dense(S, h, n.windRadius);
            return e && T.zone(S, { k: 'angin', x: e.x, y: e.y + 20, r: n.windRadius * (L.B3 ? Math.sqrt(1.6) : 1), t: 10 + (L.B2 ? 8 : 0), dps: T.dps(h, n.wind * (L.B3 ? 1.6 : 1)), by: h.id, tag: 'wind', air: true, look: 'blade' });
          });
          if (L.C1) T.cd(S, h, 'C1', 15, () => {
            const up = L.C3 ? 1.6 : 1, list = T.apart(T.ground(S).filter(e => T.dist(e, h) <= T.def(h).range).sort((a, b) => b.y - a.y), null, L.C4 ? 2 : 1, n.wallRadius);
            for (const e of list) T.zone(S, { k: 'dinding', x: e.x, y: Math.min(e.y + 26, T.GATE - 40), r: n.wallRadius * up, t: 3, dps: T.dps(h, n.wall * up), by: h.id, tag: 'wall', look: 'blade' });
            return list.length > 0;
          });
        },
      };
    }
    {
      const n = NUMBERS.druid;
      const trap = (S, h, x, y, secs = n.trapSecs) => {
        const { L } = T.of(h);
        if (T.mine(S, h, 'tanaman') >= (L.C1 ? 6 : 4) + (L.C4 ? 2 : 0)) return false;
        T.summon(S, h, 'tanaman', 0.8, secs, x, y, { atkPart: 0.8 + (L.C2 ? 0.1 : 0), fixed: true, hidden: true, reach: 60, aspd: T.def(h).aspd, ball: 5 });
        if (L.C4) { const u = T.lowest(S, h, true); if (u) T.mend(S, h, u, h.maxHp * n.trapHeal, true); }
        return true;
      };
      const roots = (S, h, at) => {
        const { L } = T.of(h);
        T.zone(S, { k: 'akar', x: at.x, y: at.y, r: n.rootsRadius * (L.A3 ? Math.sqrt(1.8) : 1), t: 4 + (L.A2 ? 1 : 0), dps: T.dps(h, n.roots * (1 + (L.A2 ? 0.5 : 0) + (L.A3 ? 0.5 : 0))), by: h.id, look: 'poison', pin: L.A2 ? 0.1 : 0 });
      };
      K.druid = {
        fire(S, h, d, targets) { for (const e of targets) T.bolt(S, h, e, T.attack(h, d.dmg * 0.5, { tag: 'nature' }), { tag: 'nature', col: '#7fd06a' }); },
        land(S, h, e, a) { if (a.tag === 'nature' && T.of(h).L.ULT) T.hit(S, e, T.skill(h, 0, { spell: true, flat: T.regen(h) * 1.5, crit: true })); },
        arrive(S, h, s) {
          const { L } = T.of(h);
          if (s.tag !== 'nature') return;
          trap(S, h, s.tx, s.ty + 12);
          if (L.A1) T.cd(S, h, 'A1', 6, () => {
            const at = { x: s.tx, y: s.ty + 12 }; roots(S, h, at);
            if (L.A4) { let a = T.rand(S) * Math.PI * 2; for (let i = 1; i <= n.rootsMore; i++) { at.x += Math.cos(a) * 70; at.y += Math.sin(a) * 70; a += T.rand(S) - 0.5; T.later(h, i * 0.4, 'roots', { ...at }); } }
            return true;
          });
        },
        later(S, h, j) { roots(S, h, j); },
        minionHit(S, h, m, e) { if (T.of(h).L.C2 && m.kind === 'tanaman') T.effect(e, 'speed', -0.4, 5); },
        minionEnd(S, h, m) { if (T.of(h).L.C3 && m.kind === 'tanaman') { const u = T.lowest(S, h, true); if (u) T.mend(S, h, u, h.maxHp * n.trapDeathHeal, true); } },
        tick(S, h, dt, foe) {
          const { L } = T.of(h);
          for (const m of [...S.minions]) if (m.own === h.id && !m.ko) {
            if (m.kind === 'tanaman' && L.C1 && (m.stat.ball -= dt) <= 0) {
              m.stat.ball = 5; const e = T.nearest(S, m, 220);
              if (e) T.bolt(S, h, e, T.skill(h, n.trapShot, { tag: 'trapshot' }), { x: m.x, y: m.y - 12, col: '#7fd06a' });
            }
            if (m.kind === 'tornado') {
              if (L.D3 && !m.stat.stay && (m.stat.ball -= dt) <= 0) { m.stat.ball = 1; trap(S, h, m.x, m.y, 6); }
              if (L.D4 && m.t <= 3) { m.stat.speed = 0; m.stat.stay = true; }
            }
          }
          if (!foe) return;
          if (L.B1) T.cd(S, h, 'B1', 10, () => {
            const ally = T.lowest(S, h, false, o => !T.isRange(o.type)) || T.lowest(S, h);
            if (!ally) return false;
            T.mend(S, h, ally, h.maxHp * n.thornHeal); ally.spikes = { t: 10, dmg: T.dps(h, n.thornDmg), by: h.id };
            if (L.B2) { T.shield(ally, ally.maxHp * 0.15, 10); T.effect(ally, 'regen', 0.5, 10); }
            if (L.B3) T.aura(ally, { t: 10, r: 85, dps: T.dps(h, n.whip), look: 'poison', by: h.id });
            if (L.B4) T.strike(S, h, ally, 85, T.skill(h, n.thornBurst), { col: '#7fd06a', inflict: [['root', -1, 1]] });
            return true;
          });
          if (L.C1) T.cd(S, h, 'C1', 5, () => { const e = T.pick(S, T.seen(S, h)); return !!e && trap(S, h, e.x + (T.rand(S) - 0.5) * 80, e.y + 20 + T.rand(S) * 30); });
          if (L.D1) T.cd(S, h, 'D1', 12, () => {
            const up = L.D2 ? 1.5 : 1;
            T.summon(S, h, 'tornado', 0, 3 + (L.D4 ? 3 : 0), foe.x, foe.y, { ghost: true, dps: T.dps(h, n.tornado * up), radius: n.tornadoRadius * up, speed: 80, size: up, ball: 0.5 });
            h.channel = 3; return true;
          });
        },
      };
    }
    {
      const n = NUMBERS.alchemist;
      const pot = (S, h, e, a, tag, col, r, i = 0) => T.bolt(S, h, e, a, { k: 'botol', tag, col, r, v: 340 - i * 45 });
      const burning = (S, h, at, tag, secs, up, r) => T.zone(S, { k: 'api', x: at.x, y: at.y, r, t: secs, dps: T.dps(h, n.fireDps) * up, by: h.id, tag });
      K.alchemist = {
        // Potion pertama gratis; Ultimate memberi satu skill gratis lagi.
        free: (h, id, count) => (!count && /^[A-D]1$/.test(id)) || !!(h.skills.ULT && !h.gift),
        fire(S, h, d, targets, seen) {
          const { L } = T.of(h), e = targets[0], next = i => (i ? T.apart(seen, e, i + 1, n.potionRadius)[i] || e : e);
          if (L.A1) pot(S, h, e, T.attack(h, 0), 'ignite', FIRE, n.potionRadius * (L.A2 ? Math.sqrt(1.8) : 1));
          if (L.B1) for (let i = 0; i < (L.B4 ? 2 : 1); i++) pot(S, h, next(i), T.attack(h, 0), 'freeze', ICE, n.potionRadius * (L.B2 ? 1.6 : 1), i);
          if (L.D1) for (let i = 0; i < (L.D3 ? 2 : 1); i++) pot(S, h, next(i), T.attack(h, 0), 'slime', '#9be04f', 26, i);
          if (!L.A1 && !L.B1 && !L.D1) pot(S, h, e, T.attack(h, 0), 'plain', '#c9b8e8', 26);
        },
        arrive(S, h, s) {
          const { L } = T.of(h), at = { x: s.tx, y: s.ty }, hit = (part, more) => T.strike(S, h, at, s.r, T.attack(h, T.def(h).dmg * part, { tag: s.tag }), { col: s.col, ...more });
          if (s.tag === 'plain') hit(1);
          if (s.tag === 'ignite') { hit(n.fire); burning(S, h, at, 'ignite', 3, L.A3 ? 1 + n.igniteEarly : 1, s.r); }
          if (s.tag === 'slime') {
            for (const e of hit(n.slime * (L.D2 ? 1.8 : 1))) if (L.D2 && e.hp > 0) T.effect(e, 'speed', -0.8, 2);
            if (T.chance(S, 0.1) && T.mine(S, h, 'slime') < n.slimeMax) T.summon(S, h, 'slime', 0.2, 15, at.x, at.y, L.D4 ? { hpPart: 0.5, pull: 3, taken: 0.7, size: 1 + n.slimeSize } : {});
          }
          if (s.tag === 'freeze') {
            const part = n.frost * (L.B2 ? 1.6 : 1), first = S.enemies.find(e => e.id === s.to && e.hp > 0);
            const cold = list => { for (const e of list) if (e.hp > 0) { T.chill(e, 4); if (T.chance(S, 0.05)) freeze(e, 1); } };
            cold(hit(part));
            if (L.B4 && first && first.hp > 0) T.hit(S, first, T.skill(h, part * 2, { tag: 'freeze' }));
            if (L.B3) cold(T.strike(S, h, at, s.r * 1.8, T.skill(h, n.frostLarge, { tag: 'freeze' }), { col: ICE }));
          }
        },
        zoneEnd(S, h, f) {
          const { L } = T.of(h);
          if (f.tag === 'ignite' && L.A3) burning(S, h, f, 'ignite2', 2, 1, f.r);
          else if ((f.tag === 'ignite' || f.tag === 'ignite2') && L.A4) burning(S, h, f, 'last', 2, n.igniteEndDmg, f.r * (1 + n.igniteEndSize));
        },
        tick(S, h) {
          const { L } = T.of(h);
          if (L.C1) T.cd(S, h, 'C1', 8, () => {
            const list = T.allies(S, h).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, L.C3 ? 2 : 1);
            if (!list.length || (list[0].hp >= list[0].maxHp && !L.C2)) return false;
            for (const u of list) {
              T.mend(S, h, u, T.dps(h, n.potionHeal) + u.maxHp * n.potionHealHp);
              if (L.C2) for (let i = 0; i < (L.C4 ? 2 : 1); i++) T.stack(u, 'potion', 'atk', 0.2, 5, 20);
              if (L.C4) T.effect(u, 'taken', -0.5, 10);
            }
            return true;
          });
        },
      };
    }
    {
      const n = NUMBERS.bishop;
      const GOLD = '#ffe9a0';
      const energy = (S, h, from, count = 1) => {
        const { L } = T.of(h);
        for (let i = 0; i < count; i++) {
          const u = T.lowest(S, h, false, o => i === 0 || o.hp < o.maxHp);
          if (!u) return;
          T.fx(S, { k: 'bolt', x: from.x, y: from.y, pts: [[from.x, from.y - 14], [u.x, u.y - 20]], col: GOLD });
          T.mend(S, h, u, T.dps(h, n.energy) * (L.D1 ? 1.5 : 1));
          if (L.D4) T.strike(S, h, u, n.energyRadius, T.skill(h, n.energyHit, { spell: true }), { col: GOLD });
        }
      };
      K.bishop = {
        fire(S, h, d, targets, seen) {
          const { L } = T.of(h), count = L.A2 ? 2 : 1, list = T.apart(seen, targets[0], count, 20);
          const a = T.attack(h, d.dmg * n.smite * (1 + (L.A2 ? 0.6 : 0) + (L.D1 ? 0.5 : 0) + (L.D2 ? 0.5 : 0)), { spell: true, tag: 'smite' });
          for (let i = 0; i < count; i++) T.bolt(S, h, list[i % list.length], a, { col: GOLD, v: 360 - i * 50 });
          if (L.D1 && T.every(h, 'D1', 3)) energy(S, h, h);
          if (L.D3) {
            if (h.hp >= h.maxHp) { T.pay(S, h, n.smiteSelf); energy(S, h, h, 2); } else T.mend(S, h, h, h.maxHp * n.smiteHeal, true);
          }
        },
        land(S, h, e, a) { if (a.tag === 'smite') T.effect(e, 'atk', -0.25, 5); },
        arrive(S, h, s) {
          const { L } = T.of(h);
          if (s.a.tag !== 'smite' || !L.A1 || !T.every(h, 'A1', 3)) return;
          const at = { x: s.tx, y: s.ty }, near = S.enemies.filter(e => e.hp > 0 && T.dist(e, at) <= 110).sort((a, b) => T.dist(a, at) - T.dist(b, at)).slice(0, L.A3 ? 2 : 1);
          for (const e of near) {
            const p = { x: e.x, y: e.y };
            T.fx(S, { k: 'smite', ...p }); T.hit(S, e, T.skill(h, n.lightning * (L.A3 ? 1.6 : 1), { spell: true }));
            if (L.A4) T.strike(S, h, p, 60, T.skill(h, n.lightningBlast, { spell: true }), { col: GOLD });
          }
        },
        kill(S, h, e, tag) { energy(S, h, e); if (T.of(h).L.D2 && tag !== 'purge') T.strike(S, h, e, 60, T.skill(h, 0, { spell: true, flat: T.regen(h), tag: 'purge' }), { col: GOLD }); },
        lethal(S, h) {
          if (!T.of(h).L.C4) return false;
          T.summon(S, h, 'malaikat', 2, 20, h.x, h.y - 60, { pull: T.def(h).pull, size: 1.2 }); T.vanish(S, h, 20); return true;
        },
        tick(S, h, dt, foe) {
          const { L } = T.of(h), low = T.lowest(S, h);
          if (L.B1 && foe) T.cd(S, h, 'B1', 15, () => {
            const e = T.nearest(S, h, T.def(h).range);
            return !!e && T.zone(S, { k: 'suci', x: e.x, y: e.y + 10, r: n.sanctuaryRadius * (L.B4 ? Math.sqrt(1.8) : 1), t: 8, dps: T.dps(h, n.sanctuary) * (1 + (L.B2 ? 0.4 : 0) + (L.B3 ? 0.4 : 0) + (L.B4 ? 0.8 : 0)), by: h.id, air: true, look: 'blade', heal: L.B2 ? h.maxHp * n.sanctuaryHeal : 0, inflict: L.B3 ? [{ k: 'atk', v: -0.25, t: 0.7 }, { k: 'aspd', v: -0.25, t: 0.7 }] : [] });
          });
          if (L.C1 && low && low.hp < low.maxHp * 0.9) T.cd(S, h, 'C1', 8, () => {
            T.pay(S, h, 0.1); T.cleanse(low); T.mend(S, h, low, low.maxHp * n.consecrate);
            T.strike(S, h, low, 80, T.skill(h, n.consecrateDmg, { spell: true }), { col: GOLD });
            for (const u of [h, low]) { if (L.C2) T.effect(u, 'atk', 0.5, 10); if (L.C3) T.shield(u, u.maxHp * 0.2, 10); }
            return true;
          });
          if (L.ULT && low && low.hp < low.maxHp * 0.2) T.cd(S, h, 'ULT', 30, () => { T.swap(S, h, low); T.mend(S, h, low, low.maxHp * 0.5); return true; });
        },
      };
    }
    return K;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = add;
  else (root.KITS = root.KITS || []).push(add);
})(typeof self !== 'undefined' ? self : this);
