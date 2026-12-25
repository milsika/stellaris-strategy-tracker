// The powers that threaten the whole galaxy: the crises of the mid and end game and awakened fallen empires. How big they are, how near, and what they have taken. Pure functions over snapshots.
const Threat = (() => {
  const AWAKE = 'awakened_fallen_empire', is = c => !!c && (c.type === AWAKE || Kind.of(c.type) === 'crisis'), memo = new WeakMap(), sum = l => l.reduce((a, v) => a + v, 0);
  // [{ id, k: 'crisis' | 'awake', mp: fleets, n, ships, st: stations, smp, own: systems, occ: systems held in a war, pl: worlds, held: worlds held in a war, at: system -> strength there }], strongest first
  function list(s) {
    if (memo.has(s)) return memo.get(s); const m = new Map(); for (const c of Object.values(s.countries)) if (is(c)) m.set(c.id, { id: c.id, k: c.type === AWAKE ? 'awake' : 'crisis', name: c.name, mp: 0, n: 0, ships: 0, st: 0, smp: 0, own: [], occ: [], pl: [], held: [], at: new Map() });
    if (m.size) {
      for (const f of s.fleets) { const e = m.get(f.c); if (!e || f.tr) continue; if (f.station) { e.st++; e.smp += f.mp; } else { e.n++; e.mp += f.mp; e.ships += f.ships || 0; } if (f.sys !== null && f.st !== 'mia' && f.mp > 0) e.at.set(f.sys, (e.at.get(f.sys) || 0) + f.mp); }
      for (const y of s.systems) { if (m.has(y.o)) m.get(y.o).own.push(y.id); if (y.occ !== undefined && m.has(y.occ) && y.o !== y.occ) m.get(y.occ).occ.push(y.id); }
      for (const k of s.colonies || []) { if (m.has(k.c)) m.get(k.c).pl.push(k.id); if (k.ctl !== undefined && m.has(k.ctl) && k.c !== k.ctl) m.get(k.ctl).held.push(k.id); }
    }
    const l = [...m.values()].filter(e => e.n || e.st || e.own.length || e.pl.length).sort((a, b) => b.mp + b.smp - a.mp - a.smp); memo.set(s, l); return l;
  }
  const of = (s, id) => list(s).find(t => t.id === id) || null;
  const land = t => new Set([...t.own, ...t.occ]), worlds = t => t.pl.length + t.held.length;

  // jumps from anywhere a threat stands to every system, over hyperlanes and natural wormholes (nobody can count on gateways being open to it)
  const far = new WeakMap();
  function dist(s, t) {
    let m = far.get(t); if (m) return m; m = new Map(); const L = new Map(s.systems.map(y => [y.id, y])), q = []; for (const y of new Set([...t.at.keys(), ...t.own, ...t.occ])) if (L.has(y)) { m.set(y, 0); q.push(y); }
    for (let i = 0; i < q.length; i++) { const y = L.get(q[i]), d = m.get(q[i]) + 1, on = z => { if (L.has(z) && !m.has(z)) { m.set(z, d); q.push(z); } }; (y.l || []).forEach(on); for (const b of y.by || []) if (b.a && b.k && b.t === 'wormhole') b.k.forEach(on); }
    far.set(t, m); return m;
  }
  // how near a threat is to one empire: { d: fewest jumps, in: its strength inside our space, l: [{ y, d, fort, own, inh }] our systems it can reach first }
  function reach(s, t, id) {
    const D = dist(s, t), l = []; let inside = 0; for (const y of s.systems) if (y.o === id) { const d = D.get(y.id); if (d === undefined) continue; if (t.at.has(y.id)) inside += t.at.get(y.id); l.push({ y: y.id, d }); } if (!l.length) return null; l.sort((a, b) => a.d - b.d); const d = l[0].d, cut = l.filter(q => q.d <= d + 2).slice(0, 12), fort = new Map(), own = new Map();
    for (const f of s.fleets) if (f.c === id && f.sys !== null && f.st !== 'mia' && !f.tr) { const m = f.station ? fort : own; m.set(f.sys, (m.get(f.sys) || 0) + f.mp); } const Y = new Map(s.systems.map(y => [y.id, y]));
    return { d, in: inside, l: cut.map(q => ({ ...q, fort: fort.get(q.y) || 0, own: own.get(q.y) || 0, inh: (Y.get(q.y).inh || []).includes(id), cap: s.countries[id].cap === q.y })) };
  }
  // who lost what to it: country -> { sys, pl }. What it holds in a war still names the old owner; what it owns outright is looked up in the records before
  function toll(snaps, i, t) {
    const s = snaps[i], m = new Map(), at = c => m.get(c) || m.set(c, { sys: 0, pl: 0 }).get(c), Y = new Map(s.systems.map(y => [y.id, y])), K = new Map((s.colonies || []).map(k => [k.id, k])); for (const y of t.occ) if (Y.get(y).o !== null) at(Y.get(y).o).sys++; for (const p of t.held) at(K.get(p).c).pl++;
    let sy = new Set(t.own), pl = new Set(t.pl); for (let j = i - 1; j >= 0 && (sy.size || pl.size); j--) { const o = snaps[j]; for (const y of o.systems) if (sy.has(y.id) && y.o !== t.id) { sy.delete(y.id); if (y.o !== null) at(y.o).sys++; } for (const k of o.colonies || []) if (pl.has(k.id) && k.c !== t.id) { pl.delete(k.id); at(k.c).pl++; } }
    return m;
  }
  // the same power in every record: [{ k: index, d, mp, ships, sys, pl }]
  const history = (snaps, id) => snaps.map((s, k) => { const t = of(s, id); return { k, d: s.meta.date, mp: t ? t.mp : 0, ships: t ? t.ships : 0, sys: t ? land(t).size : 0, pl: t ? worlds(t) : 0, there: !!t }; });
  // who could stand against it: our fleets, those we would fight beside, the community, everybody
  function sides(s, t, id) {
    const live = Object.values(s.countries).filter(c => c.major && Nomad.lives(c) && c.id !== t.id && !is(c)), P = c => Route.total(s, c), pals = [...Route.friends(s, id)].filter(c => live.some(x => x.id === c)), gc = s.community ? s.community.members.filter(c => live.some(x => x.id === c)) : [];
    const o = [['me', [id]]]; if (pals.length) o.push(['pals', [id, ...pals]]); if (gc.length > 1) o.push(['gc', gc]); o.push(['all', live.filter(c => Kind.of(c.type) !== 'fallen').map(c => c.id)]); return o.map(([k, l]) => ({ k, l, mp: sum(l.map(P)) }));
  }
  return { AWAKE, is, list, of, land, worlds, dist, reach, toll, history, sides };
})();
if (typeof module !== 'undefined') module.exports = Threat;
