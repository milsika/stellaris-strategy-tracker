// How strong an army is. The save writes this for armies aboard transports only (the fleet's military power); those on planets are worked out here.
// The game: power = ((health + half the morale) x damage a day) ^ 0.65 x 0.25 for every army (common/defines, NArmy). A type's base damage and health stand in
// src/troops.json (collected by build_troops.py). What technology and traditions add to the damage is not in the save, but what they add to the health is, and
// both grow together; what is left is measured on the empire's own transports.
const Troops = (() => {
  let R = {}; const setTable = r => { R = r; }; const BASE = 200, SPAN = [.6, 1.6];
  const DAY = 3.45; // damage a day of a base army at full effect: the value that fits 331 transport fleets out of eight saves best (half of them within 13%, with the empire's own transports as a yardstick within 6%)
  const mid = l => (l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : 1);
  const raw = (a, up) => { const r = R[a.t], h = a.mx / BASE, d = r ? r[0] : 1.5 * h / up, m = r ? h / r[1] : up; return .25 * Math.pow(Math.max(0, a.hp + a.mo / 2) * d * DAY * m, .65); };
  // armies: [{ c owner, t type, hp, mx, mo, f fleet or null }], fleets: id -> the power the save gives. Sets a.pw
  function rate(armies, fleets) {
    const by = new Map(), aboard = new Map(); for (const a of armies) (by.get(a.c) || by.set(a.c, []).get(a.c)).push(a);
    for (const l of by.values()) {
      const up = mid(l.filter(a => R[a.t] && a.mx > 0).map(a => a.mx / BASE / R[a.t][1])); for (const a of l) a.pw = raw(a, up);
      const f = new Map(); for (const a of l) if (a.f !== null && a.f !== undefined && fleets.get(a.f) > 0) { const e = f.get(a.f) || f.set(a.f, { w: 0, ok: true }).get(a.f); e.w += a.pw; if (!R[a.t]) e.ok = false; }
      const k = Math.max(SPAN[0], Math.min(SPAN[1], mid([...f].filter(q => q[1].ok && q[1].w > 0).map(([id, e]) => fleets.get(id) / e.w))));
      for (const a of l) { const e = f.get(a.f); a.pw = e && e.w > 0 ? fleets.get(a.f) * a.pw / e.w : a.pw * k; } // aboard: a share of what the save gives, so that the fleet's armies add up to it
    }
    return armies;
  }
  return { setTable, rate };
})();
if (typeof module !== 'undefined') module.exports = Troops;
