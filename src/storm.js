// Cosmic storms: whom one covers, where it goes next and when it gets there. A storm moves along its path at one speed; its width is taken as it is now.
const Storm = (() => {
  const INK = { electric_storm: '#5fb4ff', particle_storm: '#ff935a', gravity_storm: '#b794ff', magnetic_storm: '#5fd6b8', solar_storm: '#ffd35a', celestial_storm: '#cdb196', shroud_storm: '#e884d8', nexus_storm: '#ff6473' };
  const list = s => (s.dig && s.dig.storms && s.dig.storms.length && s.dig.storms[0].r !== undefined ? s.dig.storms : []), ink = q => INK[q.k] || '#a9c0d6', full = q => (q.nm && q.nm !== q.n ? q.nm : q.n);
  const idx = new WeakMap(), sysOf = s => { let m = idx.get(s); if (!m) idx.set(s, m = new Map(s.systems.map(y => [y.id, y]))); return m; };
  // who is inside: country -> { sys: [ids], cols: [colonies], pop, dev: the worst devastation, mp, n: fleets }
  function under(s, q) {
    const at = new Set(q.sys), m = new Map(), of = c => m.get(c) || m.set(c, { sys: [], cols: [], pop: 0, dev: 0, mp: 0, n: 0 }).get(c), Y = sysOf(s), hurt = s.dig.hurt || {};
    for (const id of at) { const y = Y.get(id); if (y && y.o !== null) of(y.o).sys.push(id); } for (const k of s.colonies || []) if (at.has(k.sys)) { const o = of(k.c); o.cols.push(k); o.pop += k.pop || 0; o.dev = Math.max(o.dev, hurt[k.id] || 0); }
    for (const f of s.fleets || []) if (at.has(f.sys) && !f.station && f.mp > 0) { const o = of(f.c); o.mp += f.mp; o.n++; } return m;
  }
  // the way ahead: [[x, y, days from now]…], first where it is
  function track(s, q) { const Y = sysOf(s), l = [[q.x, q.y, 0]]; if (!q.path || !(q.sp > 0)) return l; let d = 0; for (const id of q.path) { const y = Y.get(id), p = l[l.length - 1]; if (!y) continue; d += Math.hypot(y.x - p[0], y.y - p[1]) / q.sp; l.push([y.x, y.y, d]); } return l; }
  // when a system is covered: [from, until] in days, from = 0 when it is inside already, until = null when the storm ends over it
  function spell(q, l, y) {
    let a = q.sys.includes(y.id) ? 0 : null, b = a === null ? null : 0; const r2 = q.r * q.r;
    for (let i = 1; i < l.length; i++) { const [x0, y0, t0] = l[i - 1], [x1, y1, t1] = l[i], T = t1 - t0; if (T <= 0) continue; const vx = (x1 - x0) / T, vy = (y1 - y0) / T, dx = x0 - y.x, dy = y0 - y.y, A = vx * vx + vy * vy, B = dx * vx + dy * vy, D = B * B - A * (dx * dx + dy * dy - r2); if (D <= 0) continue; const w = Math.sqrt(D), p = Math.max(0, (-B - w) / A), z = Math.min(T, (-B + w) / A); if (z <= 0 || p >= T || z < p) continue; if (a === null) a = t0 + p; else if (t0 + p > b + 2) break; b = t0 + z; }
    return a === null ? null : [Math.round(a), b >= l[l.length - 1][2] - 1 ? null : Math.round(b)];
  }
  // for one country: { now: [[id, days until it has passed or null]…], next: [[id, days until it comes]…] }, soonest first
  function ahead(s, q, c) { const l = track(s, q), now = [], next = []; for (const y of s.systems) { if (y.o !== c) continue; const z = spell(q, l, y); if (!z) continue; if (z[0] <= 0) now.push([y.id, q.path ? z[1] : null]); else next.push([y.id, z[0]]); } return { now: now.sort((a, b) => (a[1] === null ? 1e9 : a[1]) - (b[1] === null ? 1e9 : b[1])), next: next.sort((a, b) => a[1] - b[1]) }; }
  const at = (s, id) => list(s).filter(q => q.sys.includes(id)); // the storms over a system
  // what draws storms in and what keeps them off, by the owner of the system: c -> { on: [[sys, strength, reach]…], off: […] }
  function pulls(s) { const Y = sysOf(s), m = new Map(); for (const w of (s.dig && s.dig.pull) || []) { const y = Y.get(w[0]); if (!y || y.o === null) continue; const o = m.get(y.o) || m.set(y.o, { on: [], off: [] }).get(y.o); (w[1] > 0 ? o.on : o.off).push(w); } return m; }
  const force = v => (Math.abs(v) <= .33 ? '낮음' : Math.abs(v) <= .66 ? '보통' : '높음'); // the game's own steps
  // for the map: { x, y, r, col, n, way: [[x, y]…] }
  const zones = (s, keep) => list(s).filter(q => !keep || keep(q)).map(q => ({ id: q.id, x: q.x, y: q.y, r: Math.max(q.r, 4), col: ink(q), n: full(q), way: track(s, q).map(p => [p[0], p[1]]) }));
  return { INK, list, ink, full, under, track, spell, ahead, at, pulls, force, zones, sysOf };
})();
if (typeof module !== 'undefined') module.exports = Storm;
