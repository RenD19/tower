// Aturan skill Warrior, Vampire Lord, Witch, Specter, dan Nightshade.
(function (root) {
  const add = T => {
    const { NUMBERS } = T;
    const K = {};
    {
      const n = NUMBERS.warrior;
      const bless = (S, h, u) => { // Divine Shield pada u
        const { L } = T.of(h);
        T.guard(u, 4 + (L.C4 ? 1 : 0), 5);
        if (L.C2) T.strike(S, h, u, 80, T.skill(h, n.shieldBurst), { col: '#ffd35c' });
        if (L.C4) T.effect(u, 'mend', 0.02, 5, h.id);
      };
      const judge = (S, h, count, not = [], tag = 'judge') => {
        const { L } = T.of(h), up = L.A1 ? 1.8 : 1, r = n.judgeRange * (L.A1 ? 1.34 : 1);
        const list = T.around(S, h, r).filter(e => !not.includes(e)).sort((a, b) => T.dist(a, h) - T.dist(b, h)).slice(0, count);
        for (const e of list) { T.fx(S, { k: 'smite', x: e.x, y: e.y }); T.hit(S, e, T.skill(h, n.judge * up, { hp: n.judgeHp * up, crit: !!L.A4, tag })); }
        if (!list.length || tag !== 'judge') return list.length > 0;
        if (L.B1) {
          const c = 1 + (L.B2 ? 1 : 0) + (L.B4 ? 1 : 0), dmg = T.skill(h, n.sword, { hp: n.swordHp }).dmg * (1 + (L.B2 ? 0.2 : 0) + (L.B3 ? 0.5 : 0));
          h.orbit = { t: n.swordSecs * (L.B4 ? 2 : 1), n: c, r: 70, dps: c * dmg, leech: L.B3 ? 0.1 : 0, next: 0.3 };
        }
        return true;
      };
      K.warrior = {
        stats(d, L) {
          for (const id of ['A1', 'A2', 'A3']) if (L[id]) d.atkUp += 0.1;
          for (const id of ['C2', 'C3']) if (L[id]) d.taken -= 0.1;
          if (L.D1) d.aspdUp += 0.1;
        },
        swing(S, h, foe) {
          const { L } = T.of(h);
          if (T.every(h, 'judge', 4)) { judge(S, h, 2); if (L.A2) T.later(h, 0.35, 'judge'); }
          if (L.D1 && T.chance(S, L.D3 ? 0.6 : 0.4)) {
            const up = L.D2 ? 1.8 : 1;
            T.volley(S, h, foe, L.D4 ? 3 : 1, T.skill(h, n.wave * up, { hp: n.waveHp * up }), { k: 'gelombang', w: 24 * (L.D3 ? 1.5 : 1), v: 360, far: n.waveFar * up, low: true });
          }
        },
        later(S, h) { judge(S, h, 2); },
        kill(S, h, e, tag) { if (tag === 'judge' && T.of(h).L.A4) judge(S, h, 2, [e], 'judge+'); },
        hurt(S, h, foe) {
          const { L } = T.of(h);
          if (!L.C1 || !T.every(h, 'C1', 10)) return;
          T.popup(S, h, 'C1'); bless(S, h, h); h.spikes = { t: 5, dmg: h.maxHp * n.thornHp, by: h.id };
          if (L.C3) { const ally = T.lowest(S, h); if (ally) bless(S, h, ally); }
        },
        tick(S, h) {
          const { L } = T.of(h);
          if (L.A3) T.cd(S, h, 'A3', 10, () => judge(S, h, 2));
          if (L.ULT && h.hp < h.maxHp * n.nearDeath) T.cd(S, h, 'ULT', 90, () => { T.mend(S, h, h, h.maxHp * 0.2); T.effect(h, 'immune', 1, 10); T.effect(h, 'atk', 1, 10); return true; });
        },
      };
    }
    {
      const n = NUMBERS['vampire lord'];
      const frenzy = u => { T.stack(u, 'rage', 'atk', 0.06, 10, 5); T.stack(u, 'rage', 'aspd', 0.04, 10, 5); };
      const nova = (S, h) => {
        const { L } = T.of(h), up = L.A3 ? 1.5 : 1, r = n.novaRadius * up;
        T.fx(S, { k: 'boom', x: h.x, y: h.y - 6, r, col: '#d0213f' });
        T.strike(S, h, h, r, T.skill(h, n.nova * up, { hp: n.novaHp * up, regen: n.regenSecs, leech: 0.1 }), { quiet: true });
        if (L.A1) pool(S, h, h, n.poolRadius * up, 3, 1);
        if (L.C1 && T.mine(S, h, 'kelelawar') < n.batMax) {
          const part = 0.2 * (L.C2 ? 1.4 : 1) + (L.C3 ? 0.1 : 0);
          T.summon(S, h, 'kelelawar', part, 15 + (L.C4 ? 6 : 0), h.x + (T.rand(S) - 0.5) * 50, h.y - 20, L.C3 ? { hpPart: part * 1.4, pull: 4, size: 1.5 } : {});
        }
        if (L.D3) for (const u of T.allies(S, h)) frenzy(u);
      };
      const pool = (S, h, at, r, t, up, tag = 'pool') => {
        const { L } = T.of(h);
        T.zone(S, { k: 'darah', x: at.x, y: at.y, r, t, dps: T.dps(h, n.pool, { hp: n.poolHp, regen: 1 }) * (L.A3 ? 1.5 : 1) * up, by: h.id, tag, inflict: L.A2 ? [{ k: 'atk', v: -0.25, t: 0.7 }, { k: 'speed', v: -0.25, t: 0.7 }] : [] });
      };
      K['vampire lord'] = {
        stats(d, L) {
          for (const id of ['A2', 'C2', 'C3']) if (L[id]) d.hpUp += 0.1;
          if (L.B2) d.atkUp += 0.1;
          if (L.D2) d.aspdUp += 0.1;
        },
        swing(S, h, foe) {
          const { L } = T.of(h);
          if (L.D1) {
            const n0 = h.hp * 0.02; h.hp -= n0; T.lose(S, h, n0 / h.maxHp); frenzy(h);
            if (L.D2) { const ally = T.strongest(S, h); if (ally) frenzy(ally); }
          }
          if (T.every(h, 'nova', 5)) nova(S, h);
          if (L.B1) {
            const list = [foe, ...T.around(S, h, L.B3 ? 400 : 200).filter(e => e !== foe).sort((a, b) => T.dist(a, h) - T.dist(b, h))].filter(e => e.hp > 0);
            const a = T.skill(h, n.energy * (1 + (L.B2 ? 0.4 : 0) + (L.B3 ? 0.5 : 0)), { regen: 1, leech: L.B2 ? 0.1 : 0 });
            if (list.length) for (let i = 0; i < (L.B4 ? 3 : 1); i++) T.bolt(S, h, list[i % list.length], a, { k: 'darah', v: 300 + i * 40, splash: n.energyRadius * (L.B3 ? 1.41 : 1), col: '#d0213f' });
          }
        },
        zoneEnd(S, h, f) { if (f.tag === 'pool' && T.of(h).L.A4) pool(S, h, f, f.r * 1.3, 2, 2, 'pool+'); },
        minionHit(S, h, m, e) {
          const { L } = T.of(h);
          if (L.C2) { const ally = T.lowest(S, h, true); if (ally) T.mend(S, h, ally, m.stat.dmg * n.batHeal); }
          if (L.C4) T.strike(S, h, e, 40, T.skill(h, n.batDash * m.stat.dmg / T.def(h).dmg), { quiet: true });
        },
        lost(S, h, part) { const { L, k } = T.of(h); if (L.D4 && (k.lost = (k.lost || 0) + part) >= 0.25) { k.lost = 0; nova(S, h); } },
        lethal(S, h) { if (!T.of(h).L.ULT) return false; nova(S, h); T.vanish(S, h, 20); return true; },
        tick(S, h) { if (T.of(h).L.D4) for (const u of S.heroes) if (!u.ko) T.effect(u, 'vamp', 0.04, 0.5); },
      };
    }
    {
      const n = NUMBERS.witch;
      const clone = (S, h, x, y, secs) => {
        const { L } = T.of(h);
        if (T.mine(S, h, 'klon') >= n.cloneMax) return;
        T.summon(S, h, 'klon', 0.3, secs, x, y);
        if (L.A4) T.strike(S, h, { x, y }, 50, T.skill(h, n.spawnHit), { col: '#c77dff' });
      };
      const burst = (S, h, at) => T.strike(S, h, at, n.blinkRadius, T.skill(h, n.blink), { col: '#c77dff' });
      K.witch = {
        stats(d, L) { if (L.A2) d.hpUp += 0.1; if (L.B2) d.atkUp += 0.1; if (L.C3) d.dodge += 0.1; },
        swing(S, h) { if (T.every(h, 'illusion', 4)) { const o = T.pick(S, T.ground(S)); if (o) clone(S, h, o.x + 24, o.y + 8, 5); } },
        tick(S, h, dt, foe) {
          const { L, k } = T.of(h);
          if (k.phantom > 0 && (k.phantom -= dt) <= 0 && L.C3) {
            const ally = T.pick(S, T.allies(S, h).filter(o => !T.isRange(o.type)));
            if (ally) T.jump(S, h, ally.x + 24, ally.y);
            T.mend(S, h, h, h.maxHp * 0.15);
          }
          if (!foe) return;
          if (L.A1) T.cd(S, h, 'A1', 10, () => {
            for (let i = 0; i < (L.A3 ? 2 : 1); i++) clone(S, h, h.x + (i ? 28 : -28), h.y + 6, 20);
            if (L.A2) T.strike(S, h, h, 80, T.skill(h, n.mirrorHit), { col: '#c77dff' });
            return true;
          });
          if (L.B1) T.cd(S, h, 'B1', 10, () => {
            const e = T.crowd(S, h, n.blinkRadius), from = { x: h.x, y: h.y };
            if (!e) return false;
            if (L.B2) burst(S, h, from);
            if (L.B3) clone(S, h, from.x, from.y, 8);
            T.blink(S, h, e); burst(S, h, h);
            if (L.B4) for (const t of [0.3, 0.6]) T.later(h, t, 'burst', { x: h.x, y: h.y });
            return true;
          });
          if (L.D1) T.cd(S, h, 'D1', 12, () => {
            if (!T.around(S, h, 160).length) return false;
            const c = L.D2 ? n.dartsUp : n.darts, up = L.D3 ? 1.5 : 1, a = T.skill(h, n.dart * up, { spell: true }), back = T.skill(h, n.dart * up * n.dartBack, { spell: true, leech: 0.1 });
            for (let i = 0; i < c; i++) T.line(S, h, i / c * Math.PI * 2, a, { k: 'jarum', w: 12 * (L.D3 ? 1.3 : 1), v: 300, max: L.D3 ? 6 : 3, low: true, ...(L.D4 && { far: 200, home: h.id, a2: back }) });
            return true;
          });
        },
        later(S, h, j) { burst(S, h, j); },
        hurt(S, h) {
          const { L, k } = T.of(h);
          if (L.C1) T.cd(S, h, 'C1', 12, () => {
            T.mend(S, h, h, h.maxHp * 0.1);
            T.effect(h, 'dodge', 0.5, 5); T.effect(h, 'speed', 1, 5); T.effect(h, 'atk', 1, 5); k.phantom = 5;
            if (L.C4) T.aura(h, { t: 10, r: 70, dps: T.dps(h, n.phantomDps), look: 'soul' });
            return true;
          });
        },
        dodge(S, h) { if (T.of(h).L.C2) clone(S, h, h.x + (T.rand(S) - 0.5) * 60, h.y + 10, 5); },
        minionHurt(S, h, m, foe) { if (T.of(h).L.ULT && foe) T.scorch(S, foe, T.dps(h, n.revenge), h.id, 'soul'); },
        minionEnd(S, h, m, slain) { if (T.of(h).L.ULT && m.kind === 'klon') T.mend(S, h, h, h.maxHp * 0.03); },
      };
    }
    {
      const n = NUMBERS.specter;
      const soul = h => T.keep(h, 'soul', 'atk', 0.01, 100);
      const wraith = (S, h, at, dx = 0) => {
        const { L } = T.of(h);
        if (T.mine(S, h, 'arwah') >= n.wraithMax) return false;
        T.summon(S, h, 'arwah', 0, 8, at.x + dx, at.y, { ghost: true, dps: T.dps(h, n.wraith) * (L.D3 ? 1.8 : 1), radius: n.wraithRadius, speed: n.wraithSpeed * (L.D3 ? 1 + n.wraithFast : 1) });
        return true;
      };
      const blades = (S, h, count) => {
        const list = T.around(S, h, 160).sort((a, b) => T.dist(a, h) - T.dist(b, h));
        for (let i = 0; list.length && i < count; i++) T.bolt(S, h, list[i % list.length], T.skill(h, n.blade), { k: 'bilah', v: 300 + i * 30 });
      };
      const phase = (S, h) => { const e = T.crowd(S, h, 90); if (!e) return false; T.blink(S, h, e); blades(S, h, T.of(h).L.B4 ? 6 : 3); return true; };
      K.specter = {
        stats(d, L) { for (const id of ['A2', 'C2', 'D2']) if (L[id]) d.hpUp += 0.1; for (const id of ['B2', 'C3']) if (L[id]) d.atkUp += 0.1; },
        kill(S, h, e, tag) {
          const { L } = T.of(h);
          T.mend(S, h, h, h.maxHp * 0.01); soul(h);
          if (L.A3 && tag === 'drain') T.stack(h, 'feast', 'atk', 0.15, 99, 5);
          if (L.D1) T.cd(S, h, 'D1', 2, () => wraith(S, h, e));
        },
        swing(S, h, foe) {
          const { L, k } = T.of(h);
          if (k.edge > 0) blades(S, h, 1);
          if (L.ULT) { const e = T.around(S, h, 120).find(e => e.type !== 'raja' && e.hp < e.maxHp * 0.15); if (e) { T.fx(S, { k: 'smite', x: e.x, y: e.y, col: '#8ff0dc' }); T.slay(S, h, e); } }
          if (L.D4 && h.hp > h.maxHp * 0.5 && T.mine(S, h, 'arwah') <= n.wraithMax - 2) {
            T.pay(S, h, 0.1); wraith(S, h, foe, -16); wraith(S, h, foe, 16); T.shield(h, h.maxHp * 0.2, 8); T.popup(S, h, 'D4');
          }
        },
        tick(S, h, dt, foe) {
          const { L, k } = T.of(h);
          if (k.edge > 0) k.edge -= dt;
          if (k.haunt > 0) { k.haunt -= dt; if ((k.hauntAt = (k.hauntAt || 0) - dt) <= 0) { k.hauntAt = 0.5; const e = T.pick(S, T.around(S, h, 260)); if (e) { T.fx(S, { k: 'smite', x: e.x, y: e.y, col: '#8ff0dc' }); T.hit(S, e, T.skill(h, n.haunt)); } } }
          if (!foe) return;
          if (L.A1) T.cd(S, h, 'A1', 15, () => {
            const ids = T.around(S, h, n.drainRadius).sort((a, b) => T.dist(a, h) - T.dist(b, h)).slice(0, L.A4 ? 7 : 5).map(e => e.id);
            if (!ids.length) return false;
            h.drain = { ids, t: 3, dps: T.dps(h, n.drain) * (L.A3 ? 1.5 : 1), heal: 0.2, next: 0.5, tag: 'drain' };
            if (!L.A4) h.channel = 3;
            if (L.A2) T.shield(h, h.maxHp * 0.4, 8);
            return true;
          });
          if (L.B1) T.cd(S, h, 'B1', 12, () => {
            if (!phase(S, h)) return false;
            if (L.B3) T.later(h, 0.5, 'phase');
            if (L.B2) k.edge = 8;
            return true;
          });
        },
        later(S, h) { phase(S, h); },
        lost(S, h, part) {
          const { L, k } = T.of(h);
          if (!L.C1 || (k.lost = Math.min(0.8, (k.lost || 0) + part)) < 0.8 || h.hp <= 0) return;
          const ally = T.strongest(S, h);
          if (!ally) return;
          k.lost = 0; T.popup(S, h, 'C1'); T.cleanse(h); T.mend(S, h, h, h.maxHp * 0.4); h.retreat = false; h.hide = 10; h.into = ally.id;
          if (L.C2) T.shield(ally, h.maxHp * 0.8, 10);
          if (L.C3) T.effect(ally, 'atk', 1, 10);
          if (L.C4) { T.shield(h, h.maxHp * 0.8, 15); k.haunt = 10; }
        },
        minionEnd(S, h, m) { if (T.of(h).L.D2 && m.kind === 'arwah') { T.mend(S, h, h, h.maxHp * 0.04); soul(h); } },
      };
    }
    {
      const n = NUMBERS.nightshade;
      const slash = (S, h) => {
        const { L } = T.of(h), list = T.around(S, h, n.flashRadius).sort((a, b) => T.dist(a, h) - T.dist(b, h)).slice(0, n.flashTargets + (L.C2 ? 4 : 0));
        for (const e of list) { T.fx(S, { k: 'smite', x: e.x, y: e.y, col: '#b48cff' }); if (L.C4) T.effect(e, 'root', -1, 1); T.hit(S, e, T.skill(h, n.flash * (L.C3 ? 2 : 1))); }
      };
      const kill = (S, h) => {
        const { L } = T.of(h), e = T.best(T.ground(S).filter(e => T.engaged(h, e)), e => e.hp);
        if (!e) return false;
        const near = L.D3 ? T.around(S, e, 80) : [];
        T.blink(S, h, e); T.fx(S, { k: 'smite', x: e.x, y: e.y, col: '#b48cff' });
        T.hit(S, e, T.skill(h, n.assassinate * (1 + (L.D3 ? 0.5 : 0) + (L.D4 ? 1 : 0))));
        for (const o of near) if (o.hp > 0) T.effect(o, 'fear', -1, 2);
        return true;
      };
      K.nightshade = {
        stats(d, L) {
          if (L.A2) d.hpUp += 0.1;
          for (const id of ['A3', 'B3', 'D2', 'D3']) if (L[id]) d.atkUp += 0.1;
          if (L.B2) d.taken -= 0.1;
          for (const id of ['C2', 'C3']) if (L[id]) d.crit += 0.05;
        },
        swing(S, h, foe) {
          if (foe.hp > 0) T.scorch(S, foe, T.dps(h, 0.2), h.id, 'poison');
          if (foe.hp > 0 && T.chance(S, 0.15)) T.poison(h, foe, 5);
        },
        tick(S, h, dt, foe) {
          const { L } = T.of(h);
          if (L.B4 && T.mine(S, h, 'tiruan')) { T.effect(h, 'stealth', 1, 0.3); T.effect(h, 'atk', 0.5, 0.3); T.effect(h, 'crit', 0.2, 0.3); }
          if (!foe) return;
          if (L.A1) T.cd(S, h, 'A1', 12, () => {
            const r = n.smokeRadius * (L.A2 ? 1.5 : 1), ally = L.A4 && T.pick(S, T.allies(S, h));
            if (!T.around(S, h, r).length) return false;
            for (const at of ally ? [h, ally] : [h]) for (const e of T.strike(S, h, at, r, T.skill(h, n.smoke * (L.A3 ? 1.5 : 1)), { col: '#8f8a9c', inflict: [['miss', -0.4, 4], ...(L.A2 ? [['stun', -1, 1]] : [])] })) if (L.A3 && e.hp > 0) T.poison(h, e, 5);
            if (ally) T.effect(ally, 'dodge', 0.2, 5);
            return true;
          });
          if (L.C1) T.cd(S, h, 'C1', 12, () => {
            if (!T.around(S, h, n.flashRadius).length) return false;
            const c = L.C4 ? 4 : 3;
            for (let i = 0; i < c; i++) T.later(h, 0.05 + i * 0.3, 'slash');
            T.effect(h, 'stealth', 1, c * 0.3);
            return true;
          });
          if (L.D1) T.cd(S, h, 'D1', 12, () => {
            if (!kill(S, h)) return false;
            if (L.D4) T.later(h, 0.4, 'kill');
            if (L.D2) for (const s of ['crit', 'dodge', 'speed']) T.effect(h, s, 0.6, 4);
            return true;
          });
        },
        later(S, h, j) { j.do === 'slash' ? slash(S, h) : kill(S, h); },
        hurt(S, h) {
          const { L } = T.of(h);
          if (L.B1) T.cd(S, h, 'B1', 16, () => {
            const x = h.x, y = h.y;
            const m = T.summon(S, h, 'tiruan', 0.6, 10, x, y, { pull: T.def(h).pull, ...(L.B2 && { taken: 0.4 }) });
            for (const e of S.enemies) if (e.held === h.id) e.held = m.id;
            T.jump(S, h, x, y + n.retreat);
            if (L.B3) { T.effect(h, 'speed', 1, 4); T.effect(h, 'atk', 1, 4); }
            return true;
          });
        },
        minionHit(S, h, m) { if (T.of(h).L.B2) m.stat.pull = Math.min(12, m.stat.pull + 2); },
        lost(S, h, part) {
          const { L, k } = T.of(h);
          if (!L.ULT || (k.lost = (k.lost || 0) + part) < 0.4) return;
          k.lost = 0; T.popup(S, h, 'ULT'); T.effect(h, 'crit', 0.2, 10); T.effect(h, 'critDmg', 1, 10); T.effect(h, 'stealth', 1, 10);
        },
      };
    }
    return K;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = add;
  else (root.KITS = root.KITS || []).push(add);
})(typeof self !== 'undefined' ? self : this);
