// Species, pops and rights. The save keeps one pop group per species, stratum and planet; this packs them small and answers questions about them.
const People = (() => {
  const NONE = 4294967295, arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]), num = v => (typeof v === 'number' ? v : parseFloat(v) || 0);
  const RIGHTS = [['citizenship', 'SPECIES_RIGHT_CITIZENSHIP'], ['living_standard', 'SPECIES_RIGHT_LIVING_STANDARDS'], ['military_service', 'SPECIES_RIGHT_MILITARY_SERVICE'], ['colonization_control', 'SPECIES_RIGHT_COLONIZATION_CONTROLS'], ['population_control', 'SPECIES_RIGHT_POPULATION_CONTROLS'], ['migration_control', 'SPECIES_RIGHT_MIGRATION_CONTROLS'], ['slavery', 'SPECIES_RIGHT_SLAVERY_TYPE'], ['purge', 'SPECIES_RIGHT_PURGE_TYPE']];
  // where a citizenship puts a species: f citizen, l resident, c caste (half of them enslaved), a being assimilated, o a standing of its own (cut-off drones, trophies), v servant, s slave, p being purged
  const rankOf = z => (/purge/.test(z) ? 'p' : /slavery/.test(z) ? 's' : /caste/.test(z) ? 'c' : /assimilation/.test(z) ? 'a' : /servitude|exploited/.test(z) ? 'v' : /limited/.test(z) ? 'l' : /full/.test(z) ? 'f' : 'o'), RANKS = 'flcaovsp';
  const CHANGED = ['citizenship_type', 'living_standard', 'military_service_type', 'colonization_control', 'population_control', 'migration_control', 'slavery_type', 'purge_type'];

  // ---------- from the save. T, R: the game's text for a key and for a name, home: colony id to its owner, keep: countries worth storing, sys: planet id to its system, col: planet id to its colony, mind: colony id to true when the owner has no happiness
  function read(sec, { T, R, home, keep, sys, col, mind }) {
    const DB = sec.species_db || {}, C = sec.country || {}, P = (sec.planets && sec.planets.planet) || {}, used = new Set(), cat = {}, why = {}, at = {}, eth = {}, law = {}, date = d => (d && !/^0+\./.test(String(d)) ? String(d) : '');
    for (const g of Object.values(sec.pop_groups || {})) {
      if (!g || typeof g !== 'object' || !g.key || !(g.size > 0)) continue; const p = String(g.planet), o = home(+p); if (o === undefined) continue;
      const k = String(g.key.category || ''), s = num(g.key.species), n = Math.round(g.size); used.add(s); if (!cat[k]) cat[k] = T('pop_cat_' + k);
      const a = at[p] || (at[p] = { g: [], m: {} }), h = typeof g.happiness === 'number' ? Math.round(g.happiness * 100) : mind(p) ? null : 100, fit = typeof g.habitability === 'number' ? Math.round(g.habitability * 100) : null;
      // moving between strata is left out: the save books the two halves in different months, so it never adds up to zero
      let up = 0; const d = g.last_month_growth_details; if (d && d.key !== undefined) arr(d.key).forEach((q, i) => { const v = Math.round(num(arr(d.value)[i])); if (v && q !== 'GROWTH_CAT_PROMOTION') { up += v; a.m[q] = (a.m[q] || 0) + v; why[q] = why[q] || T(q); } });
      const e = a.g.find(q => q[0] === s && q[1] === k); if (!e) a.g.push([s, k, n, h, up, fit]); else { const t = e[2] + n; if (h !== null) e[3] = e[3] === null ? h : Math.round((e[3] * e[2] + h * n) / t); e[2] = t; e[4] += up; }
      if (keep(o) && g.ethos && g.ethos.ethics !== undefined) { const m = eth[o] || (eth[o] = {}); arr(g.ethos.ethics).forEach((q, i) => { const v = num(arr(g.ethos.pops)[i]); if (v > 0) m[T(q)] = Math.round((m[T(q)] || 0) + v); }); }
    }
    for (const a of Object.values(at)) a.g.sort((x, y) => y[2] - x[2]);
    for (const [id, c] of Object.entries(C)) {
      const m = c && typeof c === 'object' && keep(+id) && c.modules && c.modules.standard_species_rights_module; if (!m) continue; const main = c.founder_species_ref, bot = c.built_species_ref, l = [];
      const row = q => { const z = String(q.citizenship || ''), w = RIGHTS.map(([k]) => ((k === 'slavery' && !/slavery|caste/.test(z)) || (k === 'purge' && !/purge/.test(z)) || !q[k] ? '' : T(String(q[k]))));
        return [num(q.species_index), w, CHANGED.map(k => date(q['last_changed_' + k])), rankOf(z)]; };
      const one = q => { if (!q || typeof q !== 'object' || q.species_index === undefined || l.some(x => x[0] === num(q.species_index))) return; l.push(row(q)); used.add(num(q.species_index)); };
      one(m.primary); one(m.built_species); arr(m.species_rights).forEach(one); law[id] = { main: main === undefined || main === NONE ? null : +main, bot: bot === undefined || bot === NONE ? null : +bot, l, ...(m.default && typeof m.default === 'object' ? { def: row(m.default) } : {}) };
    }
    const sp = {}, note = x => { const q = DB[String(x)]; if (!q || typeof q !== 'object' || sp[x] || !q.name) return; const b = q.base_ref !== undefined && q.base_ref !== NONE && +q.base_ref !== +x ? +q.base_ref : null, h = q.home_planet && typeof q.home_planet === 'object' ? q.home_planet.reference : q.home_planet, w = h !== undefined && h !== NONE ? P[String(h)] : null;
      const keys = arr(q.traits && typeof q.traits === 'object' ? q.traits.trait : q.traits).map(String), [pf, tol] = typeof Hab !== 'undefined' ? Hab.read(keys) : ['', 0];
      sp[x] = { n: R(q.name), k: q.class ? T(String(q.class)) : '', tr: keys.map(t => T(t)).filter(t => t && !/^trait[ _]/.test(t)), ...(pf ? { pf } : {}), ...(tol ? { tol } : {}), ...(w && w.name ? { h: [R(w.name), sys(String(h)), col(String(h))] } : {}), ...(b !== null ? { b } : {}) }; };
    used.forEach(note); for (const l of Object.values(sec.leaders || {})) if (l && l.species !== undefined && l.country !== undefined && keep(+l.country)) note(+l.species); for (const q of Object.values(law)) if (q.main !== null) note(q.main); for (const q of Object.values(sp)) if (q.b !== undefined) note(q.b);
    return { sp, cat, why, at, eth, law, word: RIGHTS.map(([, k]) => T(k)) };
  }

  // ---------- questions
  const has = s => !!(s && s.folk), cols = (s, c) => (s.colonies || []).filter(x => x.c === c);
  // a modified species keeps the name of the one it came from; where several of one name live in a country, the modified ones get a number
  const marks = new WeakMap(); function mark(s, c, x) { let m = marks.get(s); if (!m) marks.set(s, m = new Map()); let w = m.get(c); if (!w) { m.set(c, w = new Map()); const g = new Map(), far = i => (s.folk.sp[i].b === undefined ? 0 : 1); for (const id of sum(s, cols(s, c)).sp.keys()) { const q = s.folk.sp[id]; if (q) (g.get(q.n) || g.set(q.n, []).get(q.n)).push(id); } for (const l of g.values()) if (l.length > 1) { let k = 0; l.sort((a, b) => far(a) - far(b) || a - b).forEach((id, i) => { if (far(id) || i) w.set(id, ++k); }); } } return w.get(+x) || 0; }
  const name = (s, x, c) => { const q = s.folk.sp[x]; if (!q) return '알 수 없는 종족'; const k = c === undefined ? 0 : mark(s, c, x); return q.n + (k ? ` (아종 ${k})` : ''); };
  const ORDER = ['ruler', 'specialist', 'worker', 'civilian', 'complex_drone', 'simple_drone', 'maintenance_drone', 'slave', 'slave_unemployment', 'robot_servant', 'bio_trophy', 'precursor'], rank = k => { const i = ORDER.indexOf(k); return i < 0 ? 99 : i; };
  // pops in the given colonies, by species and by stratum: { n, up, hap, sp: Map(id -> { n, up, hap, cat: {}, at: Map(colony -> n) }), cat: {}, why: {} }
  function sum(s, l) {
    const o = { n: 0, up: 0, hn: 0, h: 0, sp: new Map(), cat: {}, why: {} }; const add = (q, n, h, up) => { q.n += n; q.up += up; if (h !== null) { q.hn += n; q.h += h * n; } };
    for (const x of l) { const a = s.folk.at[x.id]; if (!a) continue; for (const [id, k, n, h, up] of a.g) { add(o, n, h, up); o.cat[k] = (o.cat[k] || 0) + n; let q = o.sp.get(id); if (!q) o.sp.set(id, q = { id, n: 0, up: 0, hn: 0, h: 0, cat: {}, at: new Map() }); add(q, n, h, up); q.cat[k] = (q.cat[k] || 0) + n; q.at.set(x.id, (q.at.get(x.id) || 0) + n); } for (const [k, v] of Object.entries(a.m)) o.why[k] = (o.why[k] || 0) + v; }
    const hap = q => (q.hn ? Math.round(q.h / q.hn) : null); o.hap = hap(o); o.sp.forEach(q => { q.hap = hap(q); }); o.list = [...o.sp.values()].sort((a, b) => b.n - a.n); return o;
  }
  const cats = m => Object.entries(m).filter(q => q[1]).sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1]), law = (s, c, x) => { const q = s.folk.law[c]; return (q && (q.l.find(r => r[0] === x) || q.def)) || null; }; // a species without its own entry has the country's default rights
  const root = (s, x) => { const q = s.folk.sp[x]; return q && q.b !== undefined ? q.b : x; }, founder = (s, c, x) => { const q = s.folk.law[c]; return !!q && q.main !== null && root(s, x) === root(s, q.main); };
  const state = (s, c, x) => { const r = law(s, c, x); return r ? r[3] : null; }; // f full, l limited, s enslaved, v servant, p being purged
  // pops by the standing of their species in the country that holds them: { n, unk, l: [{ k, w, n, up, hap, sp: Map(species -> n), cat: {}, at: Map(colony -> n) }] }, null where the country's rights are not known. Pre-sapients have no rights at all and stand apart
  function ranks(s, c, l) {
    if (!s.folk.law[c]) return null; const m = new Map(), o = { n: 0, unk: 0 };
    for (const x of l) { const a = s.folk.at[x.id]; if (!a) continue; for (const [id, k, n, h, up] of a.g) { o.n += n; const r = law(s, c, id), wild = k === 'pre_sapients', w = wild ? s.folk.cat[k] : r && r[1][0]; if (!w) { o.unk += n; continue; } const key = (wild ? 'o' : r[3]) + w; let e = m.get(key); if (!e) m.set(key, e = { id: key, k: key[0], w, n: 0, up: 0, hn: 0, h: 0, sp: new Map(), cat: {}, at: new Map() }); e.n += n; e.up += up; if (h !== null) { e.hn += n; e.h += h * n; } e.sp.set(id, (e.sp.get(id) || 0) + n); e.cat[k] = (e.cat[k] || 0) + n; e.at.set(x.id, (e.at.get(x.id) || 0) + n); } }
    o.l = [...m.values()].sort((a, b) => RANKS.indexOf(a.k) - RANKS.indexOf(b.k) || b.n - a.n); for (const e of o.l) e.hap = e.hn ? Math.round(e.h / e.hn) : null; return o;
  }
  const last = r => { const l = r[2].map((d, i) => [d, i]).filter(q => q[0]).sort((a, b) => Render.dateNum(b[0]) - Render.dateNum(a[0])); return l[0] || null; };
  // rights that differ between two records of the same country: [species, right, before, after]
  function changed(a, b, c) { if (!has(a) || !has(b)) return []; const out = []; for (const r of (b.folk.law[c] || { l: [] }).l) { const q = law(a, c, r[0]); if (!q) continue; r[1].forEach((v, i) => { if (v !== q[1][i] && (i < 6 || (v && q[1][i]))) out.push([r[0], i, q[1][i], v]); }); } return out; }
  return { RIGHTS, RANKS, ORDER, read, has, cols, name, sum, cats, law, state, ranks, last, changed, root, founder };
})();
if (typeof module !== 'undefined') module.exports = People;
