// Nomadic empires: they own no systems, keep waystations in other people's systems and live aboard arkships.
const Nomad = (() => {
  const TIER = t => { const m = /^중계 (기지|항구|거점)$/.exec(t); return m ? { 기지: 1, 항구: 2, 거점: 3 }[m[1]] : 0; }; // those records were always Korean
  // records made before 0.7 kept waystations among the ordinary starbases (and gave empty systems to their owner); sort them out on reading
  function up(s) {
    if ((s.v || 1) >= 6 || s.nom) return s; s.nom = 1; const n = new Map(), bare = new Map(); const add = (y, w) => { (y.ws = y.ws || []).push(w); n.set(w[0], (n.get(w[0]) || 0) + 1); };
    for (const y of s.systems) { const m = /^waystation_(\d+)$/.exec(y.sb || ''); if (m && y.o !== null) { add(y, [y.o, '', +m[1]]); bare.set(y.o, (bare.get(y.o) || 0) + 1); y.o = null; y.sb = null; delete y.sm; delete y.sbb; delete y.occ; } if (y.ex) { y.ex = y.ex.filter(([t, o]) => !(TIER(t) && (add(y, [o, '', TIER(t)]), true))); if (!y.ex.length) delete y.ex; } }
    for (const [id, k] of n) { const c = s.countries[id]; if (!c || !c.major) continue; c.nomad = 1; c.ws = k; c.systems = Math.max(0, c.systems - (bare.get(id) || 0)); const at = new Map(s.systems.map(y => [y.id, y])); c.arks = s.fleets.filter(f => f.c === id && f.station && f.cls === 'shipclass_starbase' && f.sys !== null && !((at.get(f.sys) || {}).ws || []).some(w => w[0] === id && String(f.name).includes((at.get(f.sys) || {}).n))).map(f => [f.sys, '', f.name, 0]); }
    return s;
  }
  const lives = c => c.systems > 0 || c.mil > 0 || c.mil0 > 0 || c.ws > 0; // still in the game: land, ships or waystations
  const holds = c => c.systems > 0 || c.ws > 0;
  const kinds = (s, id) => { const m = new Map(); for (const y of s.systems) for (const w of y.ws || []) if (w[0] === id) m.set(w[1], (m.get(w[1]) || 0) + 1); return [...m].filter(q => q[0]).sort((a, b) => b[1] - a[1]); };
  const hosts = (s, id) => { const m = new Map(); for (const y of s.systems) if ((y.ws || []).some(w => w[0] === id)) m.set(y.o, (m.get(y.o) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); }; // whose land the waystations stand on
  const name = w => ['', '중계 기지', '중계 항구', '중계 거점'][w[2]] || '중계 기지';
  return { up, lives, holds, kinds, hosts, name };
})();
if (typeof module !== 'undefined') module.exports = Nomad;
