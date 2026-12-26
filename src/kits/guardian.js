// Aturan skill Commander, Ghoul King, dan Abyss Lord.
(function (root) {
  const add = T => {
    const { NUMBERS } = T;
    const K = {};
    {
      const n = NUMBERS.commander;
      const guardBuff = (h, u, secs) => {
        const { L } = T.of(h);
        T.effect(u, 'taken', -0.5 - (L.B3 ? 0.2 : 0), secs);
        if (L.B2) T.shield(u, h.maxHp * 0.15, secs);
      };
      const assaultBuff = (h, u, secs) => {
        const { L } = T.of(h);
        T.effect(u, 'atk', 0.5, secs);
        if (L.C2) T.effect(u, 'aspd', 0.5, secs);
        if (L.C3) T.effect(u, 'crit', 0.2, secs);
      };
      const inspire = (S, h) => {
        const { L } = T.of(h), can = u => !(u.inspired > S.t), done = [];
        const give = u => {
          if (!u || done.includes(u) || !can(u)) return false;
          u.inspired = S.t + 5; done.push(u);
          T.mend(S, h, u, (T.dps(h, n.inspire) + h.maxHp * (n.inspireHp + (L.A2 ? n.inspireMore : 0))) * (L.A3 ? 1.8 : 1));
          if (L.A1) { T.effect(u, 'speed', 0.5, 5); if ((u.commands || 0) < 10) { u.commands = (u.commands || 0) + 1; T.grow(u, 0.1); } }
          if (L.B4) guardBuff(h, u, 5);
          if (L.C4) assaultBuff(h, u, 5);
          if (L.ULT) T.guard(u, 1, 5);
          return true;
        };
        const team = [h, ...T.allies(S, h)], low = T.best(team, o => -o.hp / o.maxHp), high = T.best(team, o => o.hp);
        if (L.B1) { give(low); guardBuff(h, low, 10); }
        if (L.C1) { give(high); assaultBuff(h, high, 10); }
        if (L.A2) give(h);
        let left = L.A4 ? 3 : 1;
        for (const u of T.allies(S, h).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)) if (left > 0 && give(u)) left--;
      };
      K.commander = {
        stats(d, L) {
          if (L.A3) d.hpUp += 0.1;
          for (const id of ['B2', 'B3', 'D2', 'D3']) if (L[id]) d.taken -= 0.1;
          for (const id of ['C2', 'C3']) if (L[id]) d.atkUp += 0.1;
          d.attackHp = n.attackHp;
        },
        swing(S, h) { if (T.every(h, 'inspire', 6)) inspire(S, h); },
        tick(S, h, dt, foe) {
          const { L } = T.of(h);
          if (L.D1 && foe) T.cd(S, h, 'D1', 15, () => {
            if (T.mine(S, h, 'prajurit') >= (L.D3 ? 4 : 2)) return false;
            const m = T.summon(S, h, 'prajurit', 0.2 * (L.D3 ? 1.6 : 1), T.FOREVER, h.x + (T.rand(S) - 0.5) * 60, h.y + 16, L.D2 ? { taken: 0.8 } : {});
            if (L.D2) T.shield(m, h.maxHp * n.soldierShield, T.FOREVER);
            return true;
          });
        },
        minionHit(S, h, m, e) { if (T.of(h).L.D4 && T.chance(S, n.bashChance)) { T.effect(e, 'stun', -1, 1); T.hit(S, e, T.skill(h, n.bash)); } },
      };
    }
    {
      const n = NUMBERS['ghoul king'];
      const ghoul = (S, h, kind, secs, x, y) => {
        const { L } = T.of(h), part = 0.1 * (L.A2 ? 1.4 : 1);
        return T.summon(S, h, kind, part, secs, x, y, { hpPart: part, atkPart: part + (L.A4 ? 0.2 : 0) });
      };
      const rage = (h, u) => T.stack(u, 'wrath', 'atk', 0.1, 5, 10);
      K['ghoul king'] = {
        stats(d, L) {
          for (const id of ['A2', 'B2', 'B3']) if (L[id]) d.hpUp += 0.1;
          for (const id of ['A3', 'C3']) if (L[id]) d.atkUp += 0.1;
          if (L.C3) d.aspdUp += 0.2;
          if (L.C2) d.lifesteal += 0.02;
        },
        swing(S, h) {
          if (T.every(h, 'revival', 5) && T.mine(S, h, 'ghoul') < 4) ghoul(S, h, 'ghoul', T.FOREVER, h.x + (T.rand(S) - 0.5) * 60, h.y + 14);
          if (T.of(h).L.ULT) T.keep(h, 'reign', 'atk', 0.01, 100);
        },
        kill(S, h, e) {
          const { L } = T.of(h), secs = 10 + (L.A3 ? 6 : 0), room = () => T.mine(S, h, 'ghoulPlus') < n.frenzyMax;
          if (L.A1) T.cd(S, h, 'A1', 2, () => room() && ghoul(S, h, 'ghoulPlus', secs, e.x, e.y));
          if (L.A4 && room()) ghoul(S, h, 'ghoulPlus', secs, e.x + 16, e.y);
        },
        minionHit(S, h, m, e) {
          const { L } = T.of(h);
          if (L.A2) { const p = e.poison; e.poison = { t: 5, dps: (p ? p.dps : 0) + T.dps(h, n.bleed), by: h.id, next: p ? p.next : 0.5 }; }
          if (L.B3) T.mend(S, h, h, T.dps(h, 0.4), true);
        },
        minionEnd(S, h, m) {
          const { L } = T.of(h);
          if (L.B1 && (h.eaten || 0) < 100) { h.eaten = (h.eaten || 0) + 1; T.grow(h, 0.01); T.mend(S, h, h, h.maxHp * 0.01, true); }
        },
        anyDeath(S, h) { if (T.of(h).L.ULT && (h.reaped || 0) < n.deathMax) { h.reaped = (h.reaped || 0) + 1; T.grow(h, 0, 20); } },
        lost(S, h, part) {
          const { L, k } = T.of(h);
          if (!L.C1) return;
          for (k.lost = (k.lost || 0) + part; k.lost >= 0.1 - 1e-9; k.lost -= 0.1) {
            rage(h, h);
            if (L.C4) for (const u of T.shuffle(S, T.allies(S, h)).slice(0, 2)) rage(h, u);
            if ((k.rages = (k.rages || 0) + 1) >= 4) { k.rages = 0; h.rampage = { t: 10, hp: n.rangedHp, range: n.rangedReach, max: L.C2 ? 3 : 1 }; T.popup(S, h, 'C1'); }
          }
        },
        lethal(S, h) {
          if (!T.of(h).L.B2) return false;
          for (let i = 0; i < 4; i++) ghoul(S, h, 'ghoulPlus', 15, h.x + (i - 1.5) * 22, h.y + (i % 2) * 14);
          T.vanish(S, h, 20); return true;
        },
        tick(S, h, dt, foe) {
          const { L } = T.of(h);
          if (L.C2 && foe && h.hp > h.maxHp * 0.1) { h.hp -= h.maxHp * 0.01 * dt; T.lose(S, h, 0.01 * dt); }
          if (L.B4 && h.hp < h.maxHp * 0.7) T.cd(S, h, 'B4', 1, () => {
            const m = S.minions.find(m => m.own === h.id && /^ghoul/.test(m.kind) && !m.ko);
            if (!m) return false;
            T.endMinion(S, m, true); T.mend(S, h, h, h.maxHp * 0.1); T.stack(h, 'devour', 'atk', 0.25, 4, 10);
            return true;
          }, true);
          if (L.D1 && foe) T.cd(S, h, 'D1', 10, () => {
            const far = n.scytheReach * (L.D2 ? 1 + n.scytheFar : 1);
            if (T.dist(foe, h) > far) return false;
            T.line(S, h, foe, T.skill(h, n.scythe, { hp: n.scytheHp }), { k: 'sabit', w: 20 * (L.D2 ? 1.5 : 1), size: L.D2 ? 1.5 : 1, v: 330, far, home: h.id, tag: 'scythe', low: true });
            return true;
          });
        },
        apex(S, h, s) { if (s.tag === 'scythe' && T.of(h).L.D4) for (const dx of [-70, 70]) S.shots.push({ ...s, x: s.x + dx, seen: [], tag: 'scythe+' }); },
        home(S, h, s) { if (s.tag === 'scythe' && T.of(h).L.D3) T.aura(h, { t: n.scytheSecs, r: 70, dps: T.dps(h, n.scytheSpin), look: 'blade' }); },
      };
    }
    {
      const n = NUMBERS['abyss lord'];
      const col = '#ff7a3c';
      const boom = (S, h, at, up, r) => {
        const { L } = T.of(h);
        T.fx(S, { k: 'boom', x: at.x, y: at.y - 6, r, col });
        const list = T.strike(S, h, at, r, T.skill(h, n.stomp * up, { hp: n.stompHp * up }), { quiet: true, inflict: L.A2 && [['aspd', -0.5, 5]] });
        for (const e of list) {
          if (T.chance(S, 0.1)) T.effect(e, 'stun', -1, 2);
          if (L.B2) { T.stack(h, 'echo', 'atk', 0.02, 50, 5); T.stack(h, 'echo', 'taken', -0.02, 50, 5); }
        }
      };
      const size = h => n.stompRadius * (T.of(h).L.A3 ? 1.8 : 1);
      const stomp = (S, h, at) => {
        const { L } = T.of(h), up = L.A2 ? 1.5 : 1, r = size(h);
        boom(S, h, at, up, r);
        if (L.A1) boom(S, h, at, up * n.aftershock, r * 1.6);
        if (L.B4) for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; boom(S, h, { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r }, up * n.smallStomp, 50); }
      };
      const meteor = (S, h) => {
        const { L } = T.of(h), a = T.rand(S) * Math.PI * 2, q = Math.sqrt(T.rand(S)) * 150, at = { x: h.x + Math.cos(a) * q, y: h.y + Math.sin(a) * q }, r = n.meteorRadius * (L.D3 ? 1.6 : 1);
        T.fx(S, { k: 'smite', ...at, col }); T.fx(S, { k: 'boom', ...at, r, col });
        T.strike(S, h, at, r, T.skill(h, n.meteor, { hp: n.meteorHp, tag: 'meteor' }), { quiet: true, stun: L.D3 && [0.25, 1] });
        if (L.D4) T.zone(S, { k: 'api', ...at, r, t: 4, dps: T.dps(h, n.emberDps), by: h.id });
      };
      K['abyss lord'] = {
        stats(d, L) { for (const id of ['A2', 'A3', 'B2', 'B3', 'D2']) if (L[id]) d.hpUp += 0.1; for (const id of ['C2', 'C3']) if (L[id]) d.atkUp += 0.1; },
        swing(S, h) {
          const { L } = T.of(h);
          if (!T.every(h, 'stomp', 5)) return;
          stomp(S, h, h);
          if (L.A4) { const a = T.rand(S) * Math.PI * 2, r = size(h); for (const i of [1, 2]) T.later(h, i * 0.25, 'stomp', { x: h.x + Math.cos(a) * r * i, y: h.y + Math.sin(a) * r * i }); }
          if (L.B1) for (let i = 0; i < (L.B3 ? 2 : 1); i++) T.later(h, 0.2 + i * 0.2, 'echo');
          if (L.D1) for (let i = 0; i < (L.D2 ? 5 : 3); i++) T.later(h, 0.15 + i * 0.12, 'meteor');
        },
        later(S, h, j) {
          if (j.do === 'meteor') return meteor(S, h);
          const at = j.do === 'echo' ? T.pick(S, T.around(S, h, 400)) : j;
          if (at) stomp(S, h, at);
        },
        tick(S, h, dt, foe) {
          const { L } = T.of(h);
          if (L.C1 && foe) T.cd(S, h, 'C1', 25, () => {
            for (let i = 0; i < (L.C3 ? 4 : 3); i++) T.summon(S, h, 'imp', 0.2, 20 + (L.C3 ? 5 : 0), h.x + (i - 1.5) * 26, h.y - 14, { atkPart: 0.2 + (L.C2 ? 0.2 : 0), ball: 5 });
            return true;
          });
          if (L.C4) for (const m of S.minions) if (m.own === h.id && m.kind === 'imp' && (m.stat.ball -= dt) <= 0) {
            m.stat.ball = 5; const e = T.nearest(S, m, 260);
            if (e) T.bolt(S, h, e, T.skill(h, n.impBall, { tag: 'meteor' }), { x: m.x, y: m.y - 20, splash: 45, col });
          }
        },
        minionHit(S, h, m, e) { if (T.of(h).L.C2) for (const o of T.around(S, e, 60).filter(o => o !== e).slice(0, 2)) T.hit(S, o, T.skill(h, m.stat.dmg / T.def(h).dmg)); },
        minionEnd(S, h, m, slain) { if (m.kind === 'imp' && slain) T.mend(S, h, h, h.maxHp * 0.06); },
        hurt(S, h, foe) { if (T.of(h).L.ULT && foe) { T.scorch(S, foe, T.regen(h), h.id, 'fire'); if (foe.hp > 0) T.ignite(h, foe, 5); } },
      };
    }
    return K;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = add;
  else (root.KITS = root.KITS || []).push(add);
})(typeof self !== 'undefined' ? self : this);
