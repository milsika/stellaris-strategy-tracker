// The military strength of every empire, counted from a record: power by branch, hulls, stations and what they are made of, armies. Pure functions over a snapshot.
const Force = (() => {
  // the four branches the total is made of
  const FIELD = [['fleet', '함대'], ['fort', '방어 시설'], ['strike', '강습군'], ['home', '방위군']];
  const has = s => (s.v || 1) >= 14; // older records hold neither the colossi nor what a station is made of
  const blank = () => ({ total: 0, fleet: 0, fort: 0, strike: 0, home: 0, n: 0, ships: 0, top: 0, big: 0, nstrike: 0, nhome: 0, afloat: 0, hull: new Map(), tier: Hulls.TIER.map(() => 0), kind: new Map(), forts: 0, topFort: 0, site: new Map(), plat: 0, ion: 0 });
  const NONE = blank(), memo = new WeakMap(), plus = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
  // living ships carry one name for each stage of growth; here they go by the name of the ship
  const label = (s, k, n) => (Hulls.grown(k) && s.hulls && s.hulls[k]) || n;
  function all(s) {
    let m = memo.get(s); if (m) return m; m = new Map(); memo.set(s, m); const at = c => m.get(c) || m.set(c, blank()).get(c);
    for (const f of s.fleets) {
      if (f.tr) continue; // transports carry the power of the armies aboard, which is counted with the armies below
      const e = at(f.c), h = f.h || [], n = i => (f.comp[i] ? f.comp[i][1] : 0);
      if (f.station) { e.fort += f.mp; e.forts++; e.topFort = Math.max(e.topFort, f.mp); const k = Hulls.site(h), q = e.site.get(k) || [0, 0]; q[0]++; q[1] += f.mp; e.site.set(k, q); h.forEach((k, i) => { const p = Hulls.part(k); if (p === 'plat') e.plat += n(i); else if (p === 'ion') e.ion += n(i); }); continue; }
      e.fleet += f.mp; e.n++; e.ships += f.ships || 0; e.top = Math.max(e.top, f.mp);
      h.forEach((k, i) => { const t = Hulls.tier(k, f.cls), b = Hulls.big(k, f.cls), name = label(s, k, f.comp[i][0]), q = e.hull.get(name) || { n: 0, t, o: Hulls.order(k, f.cls) }; q.n += n(i); q.o = Math.min(q.o, Hulls.order(k, f.cls)); e.hull.set(name, q); e.tier[t] += n(i); if (b) { plus(e.kind, b, n(i)); e.big += n(i); } });
    }
    for (const a of s.armies || []) { const e = at(a.c); e[a.d ? 'home' : 'strike'] += a.pw || 0; e[a.d ? 'nhome' : 'nstrike'] += a.n; if (!a.d && String(a.at)[0] === 'f') e.afloat += a.n; }
    for (const e of m.values()) e.total = e.fleet + e.fort + e.strike + e.home;
    return m;
  }
  const of = (s, c) => all(s).get(c) || NONE;
  // every name of a hull these empires fly, small ones first: [{ name, t, o, n }]
  function hulls(s, ids) { const m = new Map(); for (const c of ids) for (const [name, q] of of(s, c).hull) { const e = m.get(name) || { name, t: q.t, o: q.o, n: 0 }; e.n += q.n; e.o = Math.min(e.o, q.o); m.set(name, e); } return [...m.values()].sort((a, b) => a.o - b.o || b.n - a.n); }
  // where one figure of an empire stands among the others: its place (equal figures share one), the mean and the empire that has most
  function place(s, ids, c, get) { const v = get(of(s, c)); let more = 0, sum = 0, top = null, best = 0, next = null, after = -1; for (const x of ids) { const q = get(of(s, x)); if (q > v) more++; sum += q; if (q > best) { best = q; top = x; } if (x !== c && q > after) { after = q; next = x; } } return { v, r: more + 1, avg: ids.length ? sum / ids.length : 0, sum, top, best, next, after }; } // next: the strongest of the others
  // fleets that hold one of the large or special ships
  const specials = s => s.fleets.filter(f => !f.tr && !f.station && (f.h || []).some(k => Hulls.big(k, f.cls))).map(f => ({ f, l: f.h.map((k, i) => [Hulls.big(k, f.cls), label(s, k, f.comp[i][0]), f.comp[i][1]]).filter(q => q[0]) }));
  // what a station consists of, in words. Its platforms and cannons go by one plain name each (the game calls those of fallen empires outposts), and the station itself needs no number
  function made(f) { const n = { plat: 0, ion: 0 }, l = []; (f.comp || []).forEach(([t, k], i) => { const p = Hulls.part((f.h || [])[i] || ''); if (p === 'plat' || p === 'ion') n[p] += k; else l.push(k > 1 ? `${t} ${k}` : t); }); if (n.plat) l.push(`방어 플랫폼 ${n.plat}개`); if (n.ion) l.push(`이온 캐논 ${n.ion}개`); return l; }
  return { FIELD, has, all, of, hulls, place, specials, made, label };
})();
if (typeof module !== 'undefined') module.exports = Force;
