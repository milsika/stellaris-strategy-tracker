// Ideologies, which the Willpower expansion added: a faction that turns fanatic can be made a state's official ideology, and from then on
// it spreads over the map from colonies and other sources. This reads who follows what, how strong it is and where it reaches, and
// answers questions about it. A save from before the expansion has none of it and gives empty lists.
const Ideo = (() => {
  const NONE = 4294967295, arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]), num = v => (typeof v === 'number' ? v : parseFloat(v) || 0), r1 = v => Math.round(v * 10) / 10;
  const obj = v => !!v && typeof v === 'object' && !Array.isArray(v), some = v => v !== undefined && v !== null && v !== NONE && !isNaN(+v);
  const marks = (o, T, ko) => [...new Set(arr(obj(o) && obj(o.timed_modifier) && o.timed_modifier.items).filter(x => obj(x) && /ideolog/.test(String(x.modifier))).map(x => T(String(x.modifier))).filter(ko))];

  // ---------- from the save
  // the factions of every country. The pops behind each are counted from the pop groups, so they are this month's and add up with the tables by planet and by species
  function factions(sec, { T, R, ko }) {
    const pops = new Map(), out = {};
    for (const g of Object.values(sec.pop_groups || {})) { if (!obj(g) || !obj(g.factions)) continue; const n = arr(g.factions.pops); arr(g.factions.objects).forEach((f, i) => { const v = num(n[i]); if (v > 0) pops.set(+f, (pops.get(+f) || 0) + v); }); }
    for (const [id, f] of Object.entries(sec.pop_factions || {})) {
      if (!obj(f) || !f.type || f.country === undefined) continue; const d = Math.round(num(f.pops_change));
      (out[f.country] = out[f.country] || []).push({ id: +id, n: R(f.name), t: ko(T('pft_' + f.type)) ? T('pft_' + f.type) : '', s: r1(num(f.support_percent) * 100), a: Math.round(num(f.faction_approval) * 100), p: Math.round(pops.has(+id) ? pops.get(+id) : num(f.last_month_pops)),
        ...(d ? { d } : {}), ...(f.is_faction_fanatic === 'yes' ? { fan: 1 } : {}), ...(some(f.ideology) ? { io: +f.ideology } : {}) });
    }
    return out;
  }
  // keep: countries worth storing, home: colony id to its owner, planet: colony id to the save's planet, color: the game's colours by name
  function read(sec, { T, R, ko, keep, home, planet, color }) {
    const I = (sec.ideologies && sec.ideologies.ideologies) || {}, C = sec.country || {}, TN = sec.tenets || {}, MG = sec.megastructures || {}, ideas = [], reach = new Map(), baseAt = new Map();
    for (const [sid, y] of Object.entries(sec.galactic_object || {})) if (obj(y)) for (const b of arr(y.starbases)) baseAt.set(+b, +sid);
    for (const [iid, q] of Object.entries(I)) {
      if (!obj(q) || !q.type || q.type === 'none') continue; const cu = some(q.custodian) ? +q.custodian : null, by = arr(q.adopting_countries).map(Number), near = Object.keys(obj(q.affected_empires) ? q.affected_empires : {}).map(Number); if (!by.length && cu === null && !near.length) continue;
      // what it spreads from, strongest first: a colony, or something else with the system it stands in
      const em = arr(q.emitters).filter(e => obj(e) && obj(e.emitter) && some(e.emitter.id)).map(e => { const k = String(e.emitter.scope || ''), id = +e.emitter.id, o = some(e.emitter.owner) ? +e.emitter.owner : null, r = Math.round(num(e.reach)); if (k === 'colony') return ['c', id, o, r]; const m = k === 'megastructure' && MG[String(id)];
        return m && obj(m) && m.type ? ['m', obj(m.coordinate) && some(m.coordinate.origin) ? +m.coordinate.origin : null, o, r, T(String(m.type))] : ['x', baseAt.has(id) && k === 'starbase' ? baseAt.get(id) : null, o, r]; }).sort((a, b) => b[3] - a[3]);
      const within = arr(q.systems_within_reach).filter(w => obj(w) && some(w.system)); for (const w of within) (reach.get(+w.system) || reach.set(+w.system, []).get(+w.system)).push([+iid, r1(num(w.reach))]);
      const rgb = obj(q.flag) && q.flag.color !== undefined && color && color[String(q.flag.color)];
      ideas.push({ id: +iid, n: R(q.name), eth: String(q.type).split('_').map(x => T('ethic_' + x)).filter(ko), cust: cu, by, near, ten: arr(q.tenet_info).map(x => obj(x) && TN[String(x.tenet)]).filter(x => obj(x) && x.type).map(x => [T(String(x.type)), num(x.tier)]),
        nr: within.length, ...(some(q.origin) ? { org: +q.origin } : {}), ...(rgb ? { col: rgb } : {}), ...(em.length ? { em: em.slice(0, 10), en: em.length } : {}) });
    }
    // every country's own side of it: what it adopted, how strong that stands there, ten years of that strength, and how well it knows the others
    const of = {}; let steps = null; const thin = h => h.filter((v, i) => (h.length - 1 - i) % 3 === 0).map(v => Math.round(v));
    for (const [id, c] of Object.entries(C)) {
      const md = obj(c) && keep(+id) && obj(c.modules) ? c.modules : null, m = md && md.standard_ideology_module; if (!obj(m)) continue; const o = {}, a = some(m.adopted_ideology) ? +m.adopted_ideology : null;
      if (a !== null) { const h = arr(m.past_monthly_strength_values).map(num), mo = arr(m.past_monthly_strength_momenta).map(num); o.a = a; o.st = r1(num(m.value)); o.sg = num(m.index) + 1; if (h.some(v => v > 0)) o.h = thin(h); if (mo.length) { o.m = Math.round(mo[mo.length - 1] * 100) / 100; o.mt = r1(mo.reduce((x, v) => x + v, 0)); if (mo.length < 120) o.mn = mo.length; } }
      const k = {}; for (const [i, v] of Object.entries(obj(m.intel) ? m.intel : {})) if (obj(v) && num(v.intel) > 0) k[i] = Math.round(num(v.intel)); if (Object.keys(k).length) o.k = k;
      const riv = arr(obj(md.standard_diplomacy_module) && md.standard_diplomacy_module.ideological_rivals).map(Number); if (riv.length) o.riv = riv;
      const fl = marks(c, T, ko); if (fl.length) o.fl = fl;
      if (!steps && a !== null) { const d = arr(m.stage_durations).filter(obj).map(x => num(x.end)).filter(v => v > 0); if (d.length) steps = d; }
      if (Object.keys(o).length) of[id] = o;
    }
    // what the pops believe and which faction they stand with, by colony and by species within a country
    const eth = [], ei = new Map(), ex = k => { let i = ei.get(k); if (i === undefined) { i = eth.length; eth.push(T(k)); ei.set(k, i); } return i; }, add = (m, k, v) => { m[k] = (m[k] || 0) + v; }, col = {}, sp = {};
    for (const g of Object.values(sec.pop_groups || {})) {
      if (!obj(g) || !obj(g.key) || !(g.size > 0)) continue; const p = String(g.planet), o = home(+p); if (o === undefined || !keep(o)) continue; const E = obj(g.ethos) ? g.ethos : null, F = obj(g.factions) ? g.factions : null; if (!E && !F) continue;
      const a = col[p] || (col[p] = { e: {}, f: {} }), s = num(g.key.species), by = sp[o] || (sp[o] = {}), w = by[s] || (by[s] = { e: {}, f: {} });
      if (E) { const n = arr(E.pops); arr(E.ethics).forEach((q, i) => { const v = num(n[i]); if (v > 0) { const x = ex(String(q)); add(a.e, x, v); add(w.e, x, v); } }); }
      if (F) { const n = arr(F.pops); arr(F.objects).forEach((q, i) => { const v = num(n[i]); if (v > 0) { add(a.f, +q, v); add(w.f, +q, v); } }); }
    }
    const pairs = m => Object.entries(m).map(([k, v]) => [+k, Math.round(v)]).filter(q => q[1] > 0).sort((x, y) => y[1] - x[1]);
    for (const k in col) { const m = marks(planet(k), T, ko); col[k] = { e: pairs(col[k].e), f: pairs(col[k].f), ...(m.length ? { m } : {}) }; }
    for (const o in sp) sp[o] = Object.entries(sp[o]).map(([s, w]) => [+s, pairs(w.e), pairs(w.f)]).filter(q => q[1].length || q[2].length);
    const clash = new Map(); for (const [sid, l] of reach) if (l.length > 1) clash.set(sid, l.sort((a, b) => b[1] - a[1]));
    return { ideas, clash, ideo: { eth, ek: [...ei.keys()], col, sp, of, ...(steps ? { steps } : {}) } };
  }

  // ---------- questions
  const has = s => !!(s && s.ideo), list = s => (s && s.ideas) || [], get = (s, id) => list(s).find(q => q.id === id) || null, side = (s, c) => (s && s.ideo && s.ideo.of[c]) || {};
  const official = (s, c) => { const a = side(s, c).a; return a === undefined ? null : get(s, a); };
  // the faction of a country that stands for an ideology; a hive mind or a machine has none
  const faction = (s, c, id) => ((s.countries[c] || {}).fac || []).find(f => f.io === id) || null;
  // the countries that adopted an ideology with what each has built up, the strongest first; every country gathers strength of its own
  const holders = (s, q) => q.by.filter(c => s.countries[c] && side(s, c).a === q.id).map(c => [c, side(s, c)]).sort((a, b) => b[1].st - a[1].st || (q.cust === b[0]) - (q.cust === a[0]));
  // momentum is the sum of ten years of monthly changes, and the game marks it at 0, -100 and -200
  const MOOD = [[-200, 'severe'], [-100, 'moderate'], [0, 'low']], mood = o => (o.mt === undefined ? null : o.mt >= 0 ? 'good' : (MOOD.find(q => o.mt < q[0]) || [0, 'low'])[1]);
  // strength needed for the stage after this one, or null at the top
  const next = (s, o) => { const l = (s.ideo && s.ideo.steps) || []; return o && o.sg && o.sg <= l.length && l[o.sg - 1] > o.st ? l[o.sg - 1] : null; };
  // where each ideology leads: { of: Map(id -> { n, by: Map(owner or null -> n) }), n: systems led by any, clash: systems more than one reaches }
  const lands = new WeakMap();
  function land(s) { let m = lands.get(s); if (m) return m; m = { of: new Map(), n: 0, clash: 0 }; for (const y of s.systems) { if (y.iv) m.clash++; if (y.io === undefined) continue; m.n++; const e = m.of.get(y.io) || m.of.set(y.io, { n: 0, by: new Map() }).get(y.io); e.n++; e.by.set(y.o, (e.by.get(y.o) || 0) + 1); } lands.set(s, m); return m; }
  // one country's systems by the ideology that leads there: [[id or null, systems]], most first, and how many of them more than one ideology reaches
  function ground(s, c) { const m = new Map(); let clash = 0, n = 0; for (const y of s.systems) if (y.o === c) { n++; if (y.iv) clash++; const k = y.io === undefined ? null : y.io; m.set(k, (m.get(k) || 0) + 1); } return { l: [...m].sort((a, b) => b[1] - a[1]), n, clash }; }
  // who follows an ideology, country by country: [[country, faction]], most pops first
  const flock = (s, id) => Object.values(s.countries).map(c => [c.id, (c.fac || []).find(f => f.io === id)]).filter(q => q[1]).sort((a, b) => b[1].p - a[1].p);
  // what the pops of some colonies believe and whom they stand with: { eth: [[ethic, pops]], en, fac: Map(faction -> pops), fn }
  function crowd(s, cols) { const E = new Map(), F = new Map(); for (const k of cols) { const a = s.ideo.col[k.id]; if (!a) continue; for (const [i, n] of a.e) E.set(i, (E.get(i) || 0) + n); for (const [f, n] of a.f) F.set(f, (F.get(f) || 0) + n); } const eth = [...E].sort((a, b) => b[1] - a[1]); return { eth, en: eth.reduce((a, q) => a + q[1], 0), fac: F, fn: [...F.values()].reduce((a, v) => a + v, 0) }; }
  // the ethics in the order of the game's four axes, each pole next to its opposite; whatever else a mod adds comes after
  const AXES = ['militarist', 'pacifist', 'xenophobe', 'xenophile', 'authoritarian', 'egalitarian', 'spiritualist', 'materialist'];
  function ethics(s, used) { const k = (s.ideo && s.ideo.ek) || [], at = i => { const j = AXES.indexOf(String(k[i]).replace(/^ethic_/, '')); return j < 0 ? 99 : j; }; return [...used].sort((a, b) => at(a) - at(b) || a - b); }
  // an ideology keeps its colour through every record of a campaign: the first six that appear get a hue each, the rest share a grey
  const HUE = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23'], REST = '#7d879d', hues = new WeakMap();
  function tones(snaps) { let m = hues.get(snaps); if (m && m.n === snaps.length) return m.m; const seen = new Map(); snaps.forEach((s, i) => { for (const q of list(s)) if (!seen.has(q.id)) seen.set(q.id, [q.by.length || q.cust !== null ? 0 : 1, i, q.id]); }); const order = [...seen.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]); m = new Map(order.map((q, i) => [q[2], HUE[i] || REST])); hues.set(snaps, { n: snaps.length, m }); return m; }
  const tone = (snaps, id) => tones(snaps).get(id) || REST;

  return { factions, read, has, list, get, side, official, faction, holders, mood, next, land, ground, flock, crowd, ethics, tones, tone, REST };
})();
if (typeof module !== 'undefined') module.exports = Ideo;
