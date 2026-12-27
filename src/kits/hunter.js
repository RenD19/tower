// Aturan skill Inferno Hunter dan Ranger. L = skill yang sudah dipelajari ({ A1: 1 }), k = catatan sementara karakter itu.
(function (root) {
  const add = T => {
    const { NUMBERS } = T;
    const K = {};
    {
      const n = NUMBERS['inferno hunter'];
      K['inferno hunter'] = {
        stats(d, L) {
          d.atkUp += 0.5; d.killHeal += 0.03; d.boostDelay /= 2;
          if (L.B1) d.atkUp += 0.3;
          if (L.A3) d.healTaken *= 2;
          if (L.ULT) { d.atkUp += 0.25; d.hpUp += 0.5; }
        },
        fire(S, h, d, targets, seen) {
          const { L, k } = T.of(h);
          T.pay(S, h, 0.01);
          const a = T.attack(h, d.dmg);
          if (L.B1) { // bonus Flurry menumpuk sampai dihapus setelah 3 serangan (4 dengan upgrade ketiga)
            const f = k.flurry || { n: 0, targets: 0, crit: 0, atk: 0 };
            if (T.chance(S, 0.7)) f.targets++;
            if (L.B2) f.crit += T.chance(S, 0.7) ? 0.25 : -0.1;
            if (L.B3) f.atk += T.chance(S, 0.7) ? 0.5 : -0.2;
            if (T.chance(S, 0.5)) { const ally = T.pick(S, T.allies(S, h).filter(o => !T.isRange(o.type))); if (ally) T.wound(S, ally, a.dmg * 0.5); }
            targets = seen.slice(0, targets.length + f.targets); a.crit += f.crit; a.dmg *= Math.max(0.1, 1 + f.atk);
            k.flurry = ++f.n >= 3 + (L.B4 ? 1 : 0) ? null : f;
          }
          for (const e of targets) T.arrow(S, h, e, { ...a, tag: 'basic' });
        },
        swing(S, h, foe) {
          const { L } = T.of(h);
          if (L.A1) T.cd(S, h, 'A1', 20, () => {
            const ally = T.best(T.allies(S, h).filter(o => o.hp > o.maxHp * 0.2), o => o.hp);
            if (!ally) return false;
            const taken = ally.maxHp * 0.2;
            T.wound(S, ally, taken); T.cleanse(h); T.mend(S, h, h, taken);
            if (L.A3) T.grow(h, 0, taken * 0.5);
            for (const u of [h, ally]) T.effect(u, 'atk', 1, 10);
            if (L.A2) { T.effect(h, 'targets', 2, 10); T.effect(h, 'reach', 100, 10); }
            if (L.A4) { T.keep(ally, 'pact', 'atk', 0.05); T.keep(ally, 'pact', 'spell', 0.02); T.keep(ally, 'pact', 'taken', 0.05); }
            return true;
          });
          if (L.C1 && T.every(h, 'C1', 8)) {
            const up = L.C3 ? 1.8 : 1;
            T.volley(S, h, foe, L.C4 ? 2 : 1, T.skill(h, n.flame * up, { tag: 'flame' }), { k: 'api', w: 14 * up, v: 420, burn: T.fire(h, 5) });
            T.popup(S, h, 'C1');
          }
          if (L.D1 && h.hp > h.maxHp * 0.5) {
            T.pay(S, h, 0.01);
            const a = T.skill(h, n.magicArrow * (1 + (L.D2 ? 0.4 : 0) + (L.D3 ? 0.6 : 0)), { spell: true, tag: 'magic' });
            T.spread(S, h, L.D2 ? 5 : 4).forEach((e, i) => T.arrow(S, h, e, a, { small: true, magic: true, v: 380 + i * 30 }));
          }
        },
        land(S, h, e, a) {
          const { L } = T.of(h);
          if (a.tag !== 'magic') return;
          if (L.D3) T.ignite(h, e, 5);
          if (L.D4) T.stack(e, 'pierced', 'taken', 0.02, 25, T.FOREVER);
        },
        kill(S, h, e, tag) {
          if (tag === 'flame' && T.of(h).L.C2) T.zone(S, { k: 'api', x: e.x, y: e.y, r: n.groundRadius, t: 5, dps: T.dps(h, n.groundDps), by: h.id });
        },
        tick(S, h) { // Ultimate: sekali, saat pertama bertempur sesudah dipelajari
          if (!T.of(h).L.ULT || h.sacrificed) return;
          const ally = T.best(T.allies(S, h), o => -T.skillCount(o) * 1000 - o.hp);
          if (!ally) return;
          h.sacrificed = true; T.knock(S, ally); T.popup(S, h, 'ULT');
        },
      };
    }
    {
      const n = NUMBERS.ranger;
      const shot = (h, part, spell, tag = 'extra') => T.skill(h, part, { spell, tag });
      K.ranger = {
        stats(d, L) {
          d.atkUp -= 0.5; d.targets = 3 + (L.A1 ? 1 : 0) + (L.A2 ? 1 : 0) + (L.A3 ? 1 : 0);
          if (L.A2) d.atkUp += 0.1;
          if (L.A3) d.aspdUp += 0.1;
          if (L.ULT) d.skillCrit = 0.5;
        },
        fire(S, h, d, targets) {
          const { L } = T.of(h), a = T.attack(h, d.dmg, { tag: 'basic' });
          const up = 1 + (L.C2 ? 0.8 : 0) + (L.C3 ? 0.3 : 0);
          const bounce = L.C1 && { left: 1 + (L.C3 ? 1 : 0) + (L.C4 ? 1 : 0), pierce: !!L.C4, a: shot(h, n.refract * up) };
          for (const e of targets) T.arrow(S, h, e, a, bounce && { bounce, seen: [e.id] });
          if (L.B2) { T.stack(h, 'focus', 'atk', 0.01, 50, 4); T.stack(h, 'focus', 'spell', 0.01, 50, 4); }
        },
        swing(S, h, foe) {
          const { L } = T.of(h);
          if (L.A4 && T.chance(S, 0.3)) T.spread(S, h, 5).forEach((e, i) => T.arrow(S, h, e, shot(h, n.magicArrow, true), { small: true, magic: true, v: 380 + i * 30 }));
          if (L.B1) { const e = T.nearest(S, h); if (e) T.arrow(S, h, e, shot(h, n.focusArrow, true), { magic: true }); }
          if (L.B4 && T.chance(S, 0.4)) T.volley(S, h, foe, 1, shot(h, n.pierceArrow, true), { k: 'panah', big: true, w: 10, v: 520 });
        },
        land(S, h, e) {
          if (!T.of(h).L.B3) return;
          e.marks = (e.marks || 0) + 1;
          if (e.marks < 5) return;
          e.marks = 0; T.fx(S, { k: 'smite', x: e.x, y: e.y, col: '#5ff0e0' });
          T.effect(e, 'root', -1, 2); T.hit(S, e, { ...shot(h, n.burst, true, 'burst'), quiet: true });
        },
        tick(S, h) {
          const { L } = T.of(h);
          if (L.D1) T.cd(S, h, 'D1', 12, () => {
            const mid = T.pick(S, T.seen(S, h));
            if (!mid) return false;
            const r = n.rainRadius * (L.D3 ? Math.sqrt(1.6) : 1), at = { x: mid.x + (T.rand(S) - 0.5) * r, y: mid.y + (T.rand(S) - 0.5) * r };
            T.fx(S, { k: 'rain', ...at, r });
            T.strike(S, h, at, r, shot(h, n.rain * (1 + (L.D2 ? 0.5 : 0) + (L.D3 ? 0.5 : 0))), { quiet: true, inflict: L.D2 && [['speed', -0.5, 3]] });
            if (L.D4) T.zone(S, { k: 'hujan', ...at, r: r * 0.5, t: n.rainInnerSecs, dps: T.dps(h, n.rainInner), by: h.id, air: true, look: 'blade', inflict: L.D2 ? [{ k: 'speed', v: -0.5, t: 0.7 }] : [] });
            return true;
          });
        },
      };
    }
    return K;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = add;
  else (root.KITS = root.KITS || []).push(add);
})(typeof self !== 'undefined' ? self : this);
