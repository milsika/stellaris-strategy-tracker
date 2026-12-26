// What there is to explore and what an empire went through: excavations, astral rifts, storms, event chains, relics, exhibits and the game's own timeline of every empire.
const Dig = (() => {
  const NONE = 4294967295, obj = v => !!v && typeof v === 'object' && !Array.isArray(v), num = v => (typeof v === 'number' ? v : parseFloat(v) || 0), arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]), ref = v => v !== undefined && v !== null && v !== NONE && v !== '';
  const RIFT = { waiting_for_explorer: 'wait', in_progress: 'go', event_choice: 'choice', finished: 'done', aborted: 'stop' };
  // The timeline has one entry for every year, every resolution of the whole community and every relay; what every empire has alike, or other screens show better, stays out
  const DULL = /^timeline_(event_year|galactic_community_resolution|elections|branch_office)$/, SIDE = { country: 'c', planet: 'p', galactic_object: 's', megastructure: 'm' };

  const CRISIS = /crisis|invasion|prethoryn|extradimensional|contingency|synth_queen|cetana|great_khan|marauder/; // event chains that count what a crisis does
  // the key of the name of a timeline entry. The titles are poetry, so the first line of the tooltip, "첫 유물", comes first (app/Names.cs keeps that line)
  function titleKey(def, has) {
    const x = String(def).replace(/^timeline_/, '').toUpperCase(), of = q => [`TIMELINE_EVENT_${q}_TOOLTIP`, `TIMELINE_EVENT_CRISIS_${q}_TOOLTIP`, `TIMELINE_EVENT_${q}`, `TIMELINE_${q}`]; const at = l => l.find(k => has(k));
    if (/^ORIGIN_/.test(x)) { const o = x.toLowerCase(); return at([...of(x), o]) || null; }
    const cut = x.replace(/_(DISCOVER(ED)?|DEFENDER|ATTACKER|RECEIVER|SENDER|REGULAR|NOMAD)$/, ''), alias = { COUNCIL_MAX_EXPANSION: 'COUNCIL_MAX_EXPAND', JOINED_FEDERATION: 'JOIN_FEDERATION', POP_PURGED: 'PURGE', FIRST_POP_PURGED: 'FIRST_PURGE', FIRST_SPECIES_UPLIFTED: 'FIRST_UPLIFTED_SPECIES' }[x];
    return at([...of(x), ...(alias ? of(alias) : []), ...(cut !== x ? of(cut) : [])]) || null;
  }

  // x: { T, R, has, major(id), sysOf(planet), planet(id): its record, place(fleet), shipFleet, fleetOwner, cols: the colonies, world(colony id): its planet }
  function read(sec, x) {
    const { T, R, has, major, sysOf, planet, place, shipFleet, fleetOwner, cols = [], world } = x, C = sec.country || {}, at = p => { const y = ref(p) ? sysOf(p) : undefined; return y === undefined || y === NONE ? null : +y; }, word = k => (k && has(k) ? T(k) : ''), pn = p => { const q = planet(p); return obj(q) ? R(q.name) : ''; };
    const sites = [], rifts = [], storms = [], names = [], idx = new Map();
    for (const a of Object.values((sec.archaeological_sites && sec.archaeological_sites.sites) || {})) {
      if (!obj(a) || !a.type || !a.location) continue; const p = a.location.id, sys = at(p); if (sys === null) continue; const by = ref(a.excavator_fleet) ? fleetOwner.get(String(a.excavator_fleet)) : undefined;
      sites.push({ n: T(a.type), k: String(a.type), sys, pn: pn(p), ch: num(a.index), df: num(a.difficulty), cl: num(a.clues), ...(by !== undefined ? { by: +by, dl: Math.round(num(a.days_left)) } : {}), done: arr(a.completed).filter(obj).map(q => +q.country), see: arr(a.visible_to).map(Number).filter(major) });
    }
    for (const a of Object.values((sec.astral_rifts && sec.astral_rifts.rifts) || {})) {
      if (!obj(a) || !a.coordinate || !ref(a.coordinate.origin)) continue; const st = RIFT[a.status] || 'wait', who = ref(a.explorer) ? +a.explorer : ref(a.owner) ? +a.owner : null;
      rifts.push({ n: a.type ? word('astral_rift_' + a.type) || word(String(a.type)) : '', sys: +a.coordinate.origin, st, df: num(a.difficulty), cl: num(a.clues), ...(who !== null && st !== 'wait' ? { by: who } : {}), see: st === 'done' ? [] : arr(a.interactable_by).map(Number).filter(major) });
    }
    // a storm: where it stands, how wide it is, the systems it covers and those it still heads for. It moves at one speed along its path; what is left of the path is what is left of its life. The game can write the last system several times over
    for (const [sid, q] of Object.entries((sec.storms && sec.storms.storms) || {})) {
      if (!obj(q) || !q.type || !obj(q.cluster) || !obj(q.cluster.position)) continue; const l = arr(q.cluster.objects).map(Number), w = q.cluster.position, sp = num(q.speed) * (num(q.multiplier) || 1), i = num(q.storm_current_path_index), hold = q.allow_storm_movement === 'no', path = arr(q.path).map(Number).slice(i + 1).filter((x, n, l) => !n || x !== l[n - 1]), pre = q.prefix && q.prefix.key, nm = obj(q.name) ? (pre && has(pre) ? R({ key: pre, variables: [{ key: 'NAME', value: q.name }] }) : R(q.name)) : '';
      const left = sp > 0 && num(q.storm_age) >= 0 ? Math.round(num(q.distance) / sp - num(q.storm_age)) : -1; if (!l.length) continue;
      storms.push({ id: +sid, k: String(q.type), n: T(String(q.type)), nm, x: Math.round(num(w.x) * 10) / 10, y: Math.round(num(w.y) * 10) / 10, r: Math.round(num(q.cluster.radius) * 10) / 10, mx: num(q.storm_max_radius), sp, sys: l, age: Math.max(0, num(q.counter)), ...(hold ? { hold: 1 } : left > 0 ? { left, to: Math.max(0, num(q.storm_days_till_next_system) - num(q.storm_daily_move_index)), path } : { fade: 1 }), dm: num(q.storm_monthly_added_devastation), hit: arr(q.affected_country_ids).map(Number).filter(major), ...(q.visible_country_ids !== undefined ? { see: arr(q.visible_country_ids).map(Number).filter(major) } : {}), ...(q.activated === 'yes' ? {} : { soon: 1 }) });
    }
    // what draws storms in or keeps them off: the centre, how strongly (below 0 it keeps them off), and how far it reaches
    const pull = []; for (const q of Object.values((sec.storm_influence_fields && sec.storm_influence_fields.storm_influence_fields) || {})) if (obj(q) && num(q.influence) && ref(q.center)) pull.push([+q.center, Math.round(num(q.influence) * 100) / 100, num(q.radius)]);
    // what a storm did to a world: devastation while it lasts, and a modifier for some years after it
    const inside = new Set(storms.flatMap(q => q.sys)), hurt = {}, after = {}; for (const k of cols) { const p = world(k.id); if (!obj(p)) continue; if (inside.has(k.sys) && num(p.bombardment_damage) > 0) hurt[k.id] = Math.round(num(p.bombardment_damage) * 100) / 100; for (const m of arr(p.timed_modifier && p.timed_modifier.items ? p.timed_modifier.items : p.timed_modifier)) { const g = obj(m) && /^(\w+_storm)_aftermath_modifier_severity_(\d)$/.exec(String(m.modifier)); if (g) (after[k.id] = after[k.id] || []).push([g[1], +g[2], Math.round(num(m.days))]); } }
    const flags = obj(sec.flags) ? Object.keys(sec.flags) : [], step = Math.max(0, ...flags.map(k => +((/^crisis_stage_(\d+)$/.exec(k) || [])[1] || 0))), crisis = { ...(sec.mid_game_crisis === 'yes' ? { mid: 1 } : {}), ...(sec.end_game_crisis === 'yes' ? { end: 1 } : {}), ...(step ? { step } : {}), ...(num(sec.additional_crisis_strength) > 1 ? { str: num(sec.additional_crisis_strength) } : {}) };
    const shown = {}; for (const q of Object.values(obj(sec.exhibits) ? sec.exhibits : {})) if (obj(q) && obj(q.specimen) && ref(q.owner)) shown[q.owner] = (shown[q.owner] || 0) + 1;

    const lands = {}, MG = sec.megastructures || {};
    for (const [cid, c] of Object.entries(C)) {
      if (!obj(c) || !major(+cid)) continue; const o = {}, ev = c.events || {};
      const rl = arr(c.relics).map(String); if (rl.length) { const tm = arr(c.timed_modifier && c.timed_modifier.items ? c.timed_modifier.items : c.timed_modifier), cd = tm.find(m => obj(m) && m.modifier === 'relic_activation_cooldown'); o.rl = { l: rl.map(k => [k, T(k)]), ...(ref(c.last_activated_relic) ? { used: String(c.last_activated_relic) } : {}), ...(ref(c.last_received_relic) ? { got: String(c.last_received_relic) } : {}), ...(cd ? { cd: Math.round(num(cd.days)) } : {}) }; }
      const ch = arr(ev.event_chain).filter(q => obj(q) && q.event_chain).map(q => { const l = Object.entries(obj(q.counter) ? q.counter : {}).map(([k, v]) => [word(k), num(v)]).filter(z => z[0]); return { n: word(q.event_chain + '_title') || word(String(q.event_chain)), ...(l.length ? { l } : {}), ...(CRISIS.test(q.event_chain) ? { x: 1 } : {}) }; }).filter(q => q.n), fin = [...new Set(arr(ev.completed_event_chain).map(k => word(k + '_title') || word(String(k))).filter(Boolean))], sp = [];
      for (const q of arr(ev.special_project)) { if (!obj(q) || q.status !== 'in_progress') continue; const z = obj(q.coordinate) ? q.coordinate : {}; let y = null; if (z.type === 2) y = at(z.id); else if (z.type === 0) { const f = shipFleet.get(String(z.id)), v = f !== undefined ? place(f) : undefined; if (v !== undefined) y = v; } const n = q.debris !== undefined ? '' : word(String(q.special_project)); if (n || q.debris !== undefined) sp.push([n, y]); }
      if (ch.length || fin.length || sp.length) o.ev = { ...(ch.length ? { ch } : {}), ...(fin.length ? { fin } : {}), ...(sp.length ? { sp } : {}) };
      const tl = [], once = new Set(); for (const e of arr(c.timeline_events)) {
        if (!obj(e) || !e.definition || DULL.test(e.definition)) continue; const data = arr(e.data), types = arr(e.types); let to = null;
        for (let i = 0; i < data.length; i++) { const k = SIDE[types[i]]; if (!k || (k === 'c' && +data[i] === +cid)) continue; to = [k, +data[i]]; if (k !== 's' || types[0] === 'country') break; }
        let extra = ''; if (to && to[0] === 'm') { const m = MG[String(to[1])]; if (!obj(m) || !m.type || /hyper_relay/.test(m.type)) { if (e.definition === 'timeline_megastructure') continue; to = null; } else { extra = T(String(m.type)); to = m.coordinate && ref(m.coordinate.origin) ? ['s', +m.coordinate.origin] : null; } }
        if (to && to[0] === 'p') { const y = at(to[1]); extra = pn(to[1]); to = y === null ? null : ['s', y]; }
        let i = idx.get(e.definition); if (i === undefined) { const k = titleKey(e.definition, has); if (!k && has('TIMELINE_NEW_COLONY')) { idx.set(e.definition, -1); continue; } i = names.push([String(e.definition).replace(/^timeline_/, ''), k ? T(k) : String(e.definition).replace(/^timeline_/, '').replace(/_/g, ' ')]) - 1; idx.set(e.definition, i); } if (i < 0) continue; if (to) { const k = i + to[0] + to[1] + extra; if (once.has(k)) continue; once.add(k); }
        tl.push([String(e.date || ''), i, to ? to[0] + to[1] : 0, ...(extra ? [extra] : [])]);
      }
      if (tl.length) o.tl = tl; if (shown[cid]) o.ex = shown[cid]; if (Object.keys(o).length) lands[cid] = o;
    }
    return { sum: { sites, rifts, storms, ...(pull.length ? { pull } : {}), ...(Object.keys(hurt).length ? { hurt } : {}), ...(Object.keys(after).length ? { after } : {}), crisis, tn: names }, lands };
  }
  return { read, titleKey };
})();
if (typeof module !== 'undefined') module.exports = Dig;
