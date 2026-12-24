// Research: what kind each technology is (tech.json, built from the game files), how a save's research is kept in a record, and the sums the screens need.
const Lab = (() => {
  let table = {};
  const setTable = t => { table = t || {}; };
  const AREAS = ['물리학', '사회학', '공학'], QUEUES = ['physics', 'society', 'engineering'], RES = ['physics_research', 'society_research', 'engineering_research'];
  const RARE = 1, RISK = 2, AGAIN = 4, START = 8;
  // milestones worth comparing between empires: [key, short name used in the comparison table]
  const HULLS = ['tech_destroyers', 'tech_cruisers', 'tech_battleships', 'tech_titans'], BASES = ['tech_starbase_3', 'tech_starbase_4', 'tech_starbase_5'], DRIVES = ['tech_hyper_drive_2', 'tech_hyper_drive_3', 'tech_jump_drive_1', 'tech_psi_jump_drive_1'];
  const MARKS = ['tech_destroyers', 'tech_cruisers', 'tech_battleships', 'tech_titans', 'tech_juggernaut', 'tech_colossus', 'tech_starbase_4', 'tech_starbase_5', 'tech_hyper_drive_3', 'tech_jump_drive_1', 'tech_psi_jump_drive_1', 'tech_wormhole_stabilization', 'tech_gateway_activation', 'tech_gateway_construction', 'tech_mega_engineering', 'tech_habitat_1', 'tech_ring_world', 'tech_dyson_sphere', 'tech_climate_restoration', 'tech_psionic_theory', 'tech_gene_tailoring', 'tech_synthetic_workers'];

  // ---- reading a save (worker): one list of technologies for the whole record, empires point into it
  function book(name) {
    const at = new Map(), B = { k: [], n: [], a: [], t: [], c: [], f: [] };
    const ix = (key, area) => { let i = at.get(key); if (i === undefined) { const q = table[key]; i = B.k.length; at.set(key, i); B.k.push(key); B.n.push(name(key)); B.a.push(q ? q[0] : -1); B.t.push(q ? q[1] : 0); B.c.push(q && q[2] ? name(q[2]) : ''); B.f.push(q ? q[3] : /repeatable/.test(key) ? AGAIN : 0); } if (area !== undefined && B.a[i] < 0) B.a[i] = area; return i; };
    for (const k of new Set([...MARKS, ...HULLS, ...BASES, ...DRIVES])) if (table[k]) ix(k); // always named, so a screen can say what nobody has yet
    return { B, ix };
  }
  function read(ts, ix) { // ts: the save's tech_status of one empire
    const arr = v => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]), keys = arr(ts.technology), lv = arr(ts.level), d = [], r = [];
    keys.forEach((k, i) => { if (typeof k !== 'string') return; const n = +lv[i] || 1, j = ix(k), again = (table[k] ? table[k][3] & AGAIN : /repeatable/.test(k)) || n > 1; if (again) r.push([j, n]); else d.push(j); });
    const q = QUEUES.map((a, i) => { const x = arr(ts[a + '_queue'])[0]; return x && typeof x.technology === 'string' ? [ix(x.technology, i), Math.round(+x.progress || 0), String(x.date || '')] : null; });
    const alt = ts.alternatives && typeof ts.alternatives === 'object' ? ts.alternatives : {}, o = QUEUES.map((a, i) => arr(alt[a]).filter(k => typeof k === 'string').map(k => ix(k, i)));
    return { d, r, q, o };
  }

  // ---- reading a record (screens)
  const has = s => !!(s && s.tech && s.tech.k), of = (s, c) => (has(s) && c && c.lab ? c.lab : null);
  const info = (s, i) => { const B = s.tech; return { i, key: B.k[i], n: B.n[i], area: B.a[i], tier: B.t[i], cat: B.c[i], rare: !!(B.f[i] & RARE), risk: !!(B.f[i] & RISK), again: !!(B.f[i] & AGAIN), start: !!(B.f[i] & START) }; };
  const keysOf = (s, c) => { const l = of(s, c), m = new Map(); if (!l) return m; for (const i of l.d) m.set(s.tech.k[i], 1); for (const [i, n] of l.r) m.set(s.tech.k[i], n); return m; }; // key -> level
  function count(s, c) { const l = of(s, c); if (!l) return null; const a = [0, 0, 0, 0]; for (const i of l.d) a[s.tech.a[i] < 0 ? 3 : s.tech.a[i]]++; return { n: l.d.length, a, again: l.r.reduce((x, q) => x + q[1], 0) }; }
  const best = (m, l) => { let b = null; for (const k of l) if (m.has(k)) b = k; return b; };
  const nameOf = (s, key) => { const i = s.tech.k.indexOf(key); return i < 0 ? '' : s.tech.n[i]; };
  // what b has that a has not, as record indexes of s (both empires of the same record)
  function ahead(s, a, b) { const A = of(s, a), Bl = of(s, b); if (!A || !Bl) return []; const mine = new Set(A.d); return Bl.d.filter(i => !mine.has(i) && !(s.tech.f[i] & START)); }
  // finished between two records by the same empire: [{key, n, area, tier, lv?}]
  function gained(a, b, id) {
    const ca = a.countries[id], cb = b.countries[id]; if (!of(a, ca) || !of(b, cb)) return []; const was = keysOf(a, ca), o = [];
    for (const i of cb.lab.d) if (!was.has(b.tech.k[i])) o.push(info(b, i));
    for (const [i, n] of cb.lab.r) { const p = was.get(b.tech.k[i]) || 0; if (n > p) o.push({ ...info(b, i), lv: n, up: n - p }); }
    return o;
  }
  return { setTable, AREAS, RES, MARKS, HULLS, BASES, DRIVES, book, read, has, of, info, keysOf, count, best, nameOf, ahead, gained };
})();
if (typeof module !== 'undefined') module.exports = Lab;
