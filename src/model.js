// Build a compact snapshot from parsed save sections.
const Model = (() => {
  const SECTIONS = ['version', 'name', 'date', 'player', 'galactic_object', 'starbase_mgr', 'planets', 'country',
    'federation', 'leaders', 'fleet', 'war', 'galaxy', 'galaxy_radius', 'species_db', 'ships', 'ship_design',
    'galactic_community', 'agreements', 'megastructures', 'truce', 'colony', 'sectors', 'army', 'ground_combat', 'pop_jobs', 'pop_groups',
    'buildings', 'districts', 'zones', 'zone_slots', 'fleet_template', 'bypasses', 'natural_wormholes', 'deposit', 'resolution', 'council_positions', 'archaeological_sites', 'astral_rifts', 'nebula', 'ideologies', 'pop_factions', 'situations', 'tenets', 'patron_relations', 'market', 'slave_market_manager', 'spy_networks', 'construction', 'first_contacts', 'debris', 'mods', 'flags', 'saved_event_target', 'mid_game_crisis', 'end_game_crisis', 'additional_crisis_strength', 'storms', 'storm_influence_fields', 'exhibits'];
  const NONE = 4294967295;
  const asArr = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const num = v => (typeof v === 'number' ? v : (v == null ? 0 : parseFloat(v) || 0));
  const yes = v => v === 'yes';
  const r1 = v => Math.round(v * 10) / 10;
  const isNum = v => typeof v === 'number' && isFinite(v);
  // army types that cannot leave their planet (from common/armies of the game and the installed mods); anything else can invade
  const HOME_ARMY = /defen[sc]e|guardian|sentinel|primitive|industrial_army|postatomic|mutant_army|occupation|robot_uprising|tree_army|enraged_army|ketling_army|^ice_army|crystal_kraken|shroud_monstrosities|fruitful_army|behemoth_army|care_defensive|^pasmod_|livespace_econ_(militia|armor)|lively_(mobilized_army|local_guard)/;
  const HABIT = /^pc_(desert|arid|savannah|tropical|continental|ocean|tundra|arctic|alpine|gaia|relic|nuked|volcanic|city|hive|machine|habitat|ringworld_(habitable|city|hive|machine|farm|tech|industrial|energy|mining)|shattered_ring_habitable|cosmogenesis_world|ai|synthetic)$/;
  const DEPOSIT = { trade_value: 'trade', physics: 'physics_research', society: 'society_research', engineering: 'engineering_research', zro_deposit: 'sr_zro', dark_matter_deposit: 'sr_dark_matter', living_metal_deposit: 'sr_living_metal', nanites_deposit: 'nanites', astral_threads_deposit: 'astral_threads', artifacts_mining: 'minor_artifacts' };
  const MAJOR = new Set(['default', 'fallen_empire', 'awakened_fallen_empire']);

  function build(sec, Loc, colors, fileName) {
    const R = n => Loc.resolve(n), T = k => Loc.text(k).replace(/\[([\w.]+)\]/g, (m, k2) => (Loc.has(k2) ? Loc.text(k2) : '')).replace(/\s+/g, ' ').trim();
    const tally = l => { const m = {}; for (const t of l) if (t) m[t] = (m[t] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const name = (pre, k) => (Loc.has(pre + k) ? T(pre + k) : Loc.has(k) ? T(k) : T('tech_' + k));
    const date = String(sec.date || '');
    const year = parseInt(date.slice(0, 4), 10) || 0;
    const ko = t => /[가-힣]/.test(t);
    // ---- fleets -> owner
    const fleetOwner = new Map(), held = new Map(); // held: bases an enemy has taken during a war; the game leaves them on the old owner's list and names the new holder
    const countries = {};
    const C = sec.country || {};
    for (const [cid, c] of Object.entries(C)) {
      if (!c || typeof c !== 'object' || Array.isArray(c)) continue;
      const fm = c.fleets_manager && c.fleets_manager.owned_fleets;
      for (const f of asArr(fm)) if (f && f.fleet !== undefined) { fleetOwner.set(String(f.fleet), cid); if (f.ownership_status === 'lost_control' && f.debtor !== undefined && f.debtor !== NONE) held.set(String(f.fleet), String(f.debtor)); }
    }
    const F = sec.fleet || {};
    const shipFleet = new Map();
    for (const [fid, f] of Object.entries(F)) {
      if (!f || typeof f !== 'object') continue;
      for (const s of asArr(f.ships)) shipFleet.set(String(s), fid);
    }
    // ---- starbases -> owner
    const sbOwner = new Map();
    const sbs = (sec.starbase_mgr && sec.starbase_mgr.starbases) || {};
    for (const [sid, sb] of Object.entries(sbs)) {
      if (!sb || typeof sb !== 'object') continue;
      const fid = shipFleet.get(String(sb.station));
      const own = fid !== undefined ? fleetOwner.get(fid) : undefined;
      if (own !== undefined) sbOwner.set(sid, { owner: own, level: sb.level, held: held.get(fid) });
    }
    // ---- planets
    const PL = (sec.planets && sec.planets.planet) || {};
    const colonySys = new Map();
    for (const p of Object.values(PL)) if (p && p.colony !== undefined && p.coordinate) colonySys.set(String(p.colony), p.coordinate.origin);
    const place = fid => { const f = F[fid], q = f && f.movement_manager && f.movement_manager.coordinate; return q && q.origin !== undefined && q.origin !== NONE ? +q.origin : undefined; };
    const aboard = new Map(); // colony living on a ship (the arkships of nomadic empires) -> that ship's fleet
    for (const [k, c] of Object.entries(sec.colony || {})) if (c && c.carrier && c.carrier.type === 'ship') { const f = shipFleet.get(String(c.carrier.reference)); if (f !== undefined && fleetOwner.has(f)) { aboard.set(k, f); const at = place(f); if (at !== undefined) colonySys.set(k, at); } }
    const planetSys = id => { const s1 = colonySys.get(String(id)); if (s1 !== undefined) return s1; const p = PL[String(id)]; return p && p.coordinate ? p.coordinate.origin : undefined; };
    // ---- systems
    const systems = [], DEP = sec.deposit || {}, BY = sec.bypasses || {}, byHome = new Map(), planetHome = new Map();
    const sysById = new Map(); const cats = new Set(), resKeys = new Set(), mined = {}, bare = new Map(); // mined: resources an empire already has stations on; bare: deposits in owned space with no station over them
    const G = sec.galactic_object || {};
    for (const [id, s] of Object.entries(G)) {
      if (!s || typeof s !== 'object' || !s.coordinate) continue;
      let owner = null, sbLevel = null, main = null, occ; const more = [];
      const ws = []; // waystations stand next to whoever owns the system, or in a system nobody owns
      for (const sb of asArr(s.starbases)) { const o = sbOwner.get(String(sb)); if (!o || Hulls.roams(String(o.level))) continue; const w = /^starbase_level_waystation_(\d+)$/.exec(String(o.level)); if (w) { const t = sbs[String(sb)].type; ws.push([+(o.held !== undefined ? o.held : o.owner), t ? T(t) : '', +w[1]]); continue; } if (owner === null) { owner = o.owner; sbLevel = o.level; occ = o.held; main = sbs[String(sb)]; } else more.push([T(String(o.level || '').replace(/^starbase_level_(?=orbital_ring)/, '').replace('_level_', '_')), +o.owner, String(o.level || '').includes('citadel') ? 1 : 0]); }
      const lanes = [];
      for (const h of asArr(s.hyperlane)) if (h && h.to !== undefined) lanes.push(h.to);
      const sys = { id: +id, x: num(s.coordinate.x), y: num(s.coordinate.y), n: R(s.name), o: owner === null ? null : +owner, l: lanes, st: s.star_class || '', sb: sbLevel ? String(sbLevel).replace('starbase_level_', '') : null };
      if (main) { const nm = (o, pre) => tally(Object.values(o || {}).filter(v => typeof v === 'string').map(v => name(pre, v))); const m = nm(main.modules, 'sm_'), b = nm(main.buildings, 'sm_'); if (m.length) sys.sm = m; if (b.length) sys.sbb = b; }
      if (occ !== undefined && occ !== owner) sys.occ = +occ;
      if (s.ideology !== undefined && s.ideology !== NONE && isNum(+s.ideology)) sys.io = +s.ideology;
      if (more.length) sys.ex = more; if (ws.length) sys.ws = ws;
      const inh = asArr(s.inhibitor_owners).map(Number); if (inh.length) sys.inh = inh;
      const cl = asArr(s.claims).filter(q => q && q.owner !== undefined).map(q => [+q.owner, num(q.claims)]); if (cl.length) sys.cl = cl;
      const dep = {}, pl = [];
      for (const pid of asArr(s.planet)) { const q = PL[String(pid)]; if (!q || typeof q !== 'object') continue; if (q.colony === undefined) {
        for (const d of asArr(q.deposits)) { const t = DEP[String(d)]; const m = t && t.type && /^d_([a-z_]+)_(\d+)$/.exec(t.type); if (!m) continue; const k = DEPOSIT[m[1]] || (/^(energy|minerals|food|alloys|unity|influence|volatile_motes|exotic_gases|rare_crystals)$/.test(m[1]) ? m[1] : null); if (k) { dep[k] = (dep[k] || 0) + +m[2]; resKeys.add(k); if (owner !== null) { if (q.shipclass_orbital_station === undefined || q.shipclass_orbital_station === NONE) (bare.get(+id) || bare.set(+id, []).get(+id)).push([String(pid), k, +m[2]]); else (mined[owner] = mined[owner] || new Set()).add(k); } } }
        if (HABIT.test(q.planet_class || '')) pl.push([R(q.name), T(q.planet_class), num(q.planet_size)]); }
        planetHome.set(String(pid), +id); }
      if (Object.keys(dep).length) sys.dep = dep; if (pl.length) sys.pl = pl;
      const by = asArr(s.bypasses).map(b => [String(b), BY[String(b)]]).filter(x => x[1] && x[1].type); for (const [b] of by) byHome.set(b, +id); if (by.length) sys.by = by.map(([b, x]) => ({ t: String(x.type).replace('_bypass', ''), a: yes(x.active) ? 1 : 0, k: asArr(x.linked_to !== undefined && x.linked_to !== NONE ? x.linked_to : x.type === 'gateway' ? [] : x.connections).map(String) }));
      systems.push(sys); sysById.set(+id, sys);
    }
    for (const y of systems) for (const b of y.by || []) { b.k = [...new Set(b.k.map(q => byHome.get(q)).filter(q => q !== undefined && q !== y.id))]; if (!b.k.length) delete b.k; }
    for (const n of asArr(sec.nebula)) if (n && n.name) for (const g of asArr(n.galactic_object)) { const y = sysById.get(+g); if (y) y.neb = R(n.name); }
    for (const m of Object.values(sec.megastructures || {})) { if (!m || typeof m !== 'object' || !m.type || !m.coordinate || /hyper_relay/.test(m.type)) continue; const y = sysById.get(+m.coordinate.origin); if (y) (y.mg = y.mg || []).push([T(m.type), m.owner === undefined || m.owner === NONE ? null : +m.owner]); }
    for (const a of Object.values((sec.archaeological_sites && sec.archaeological_sites.sites) || {})) { if (!a || typeof a !== 'object' || !a.type || !a.location) continue; const y = sysById.get(planetHome.get(String(a.location.id))); if (y) (y.dig = y.dig || []).push(T(a.type)); }
    { const off = new Set(); for (const m of Object.values(sec.megastructures || {})) if (m && typeof m === 'object' && m.coordinate && /arc_furnace|dyson/.test(String(m.type)) && !/ruined|destroyed/.test(String(m.type))) off.add(+m.coordinate.origin); // these take the place of the stations of their system
      for (const [id, l] of bare) { const y = sysById.get(id); if (!y || y.o === null || off.has(id)) continue; const ok = mined[String(y.o)] || new Set(), un = {}, at = new Set(); for (const [p, k, v] of l) if (ok.has(k)) { un[k] = (un[k] || 0) + v; at.add(p); } if (at.size) { y.un = un; y.unn = at.size; } } }
    for (const a of Object.values((sec.astral_rifts && sec.astral_rifts.rifts) || {})) { if (!a || typeof a !== 'object' || !a.coordinate) continue; const y = sysById.get(+a.coordinate.origin); if (y) y.rift = (y.rift || 0) + 1; }
    // ---- countries
    const sysCount = {}, wsCount = {}, arks = {};
    for (const s of systems) { if (s.o !== null) sysCount[s.o] = (sysCount[s.o] || 0) + 1; for (const w of s.ws || []) wsCount[w[0]] = (wsCount[w[0]] || 0) + 1; }
    for (const [sid, o] of sbOwner) { if (!/^starbase_level_(civilian|military|science)_arkship_\d+$/.test(String(o.level))) continue; const f = shipFleet.get(String(sbs[sid].station)), at = place(f); if (at !== undefined) (arks[o.owner] = arks[o.owner] || []).push([at, sbs[sid].type ? T(sbs[sid].type) : '', R(F[f].name), sbs[sid].type === 'sarkship_capital' ? 1 : 0]); }
    const playerIds = new Set(asArr(sec.player).map(p => p && p.country).filter(v => v !== undefined).map(v => +v));
    const WP = Weight.prepare(sec), label = t => T(t), LB = Lab.book(T);
    const WN = { policy: (k, of) => `정책 ${label('policy_' + of)}: ${label(k)}`, trad: k => (/_finish$/.test(k) ? `${label(k.replace(/_finish$/, ''))} 전통 완성` : `전통: ${label(k)}`), perk: k => `승격 특전: ${label(k)}`, civic: k => `사회 제도: ${label(k)}`, tech: k => `기술: ${label(k)}`, relic: k => `유물: ${label(k)}`, mega: k => `거대 구조물: ${label(k)}`, agenda: k => `평의회 의제: ${agenda(k)}`, edict: k => `칙령: ${label('edict_' + k)}`, fed: () => '연방 의장국 특전', res: k => `결의안: ${label(k)}`, trait: k => `지도자 특성: ${label(k)}`, branch: k => `지사 건물: ${label(k)}`, seat: k => `평의회 직책: ${label(k)}`, sit: k => `상황: ${label(k)}`, origin: k => `기원: ${label(k)}`, text: k => k };
    const agenda = k => { for (const q of [`council_agenda_${k}_name`, k]) if (Loc.has(q) && ko(T(q))) return T(q); return T(k); };
    const wname = (kind, k, of) => (WN[kind] || label)(k, of);
    const facs = Ideo.factions(sec, { T, R, ko });
    const sits = {}; for (const q of Object.values((sec.situations && sec.situations.situations) || {})) { if (!q || typeof q !== 'object' || !q.type || !ko(T(q.type))) continue; const d = asArr(q.stage_durations).filter(x => x && typeof x === 'object'), ap = q.approach && ko(T(q.approach)) ? T(q.approach) : ''; (sits[q.country] = sits[q.country] || []).push({ n: T(q.type), p: r1(num(q.progress)), m: d.length ? num(d[d.length - 1].end) : 0, d: Math.round(num(q.last_month_progress) * 100) / 100, st: num(q.stage) + 1, sts: d.length, ...(ap ? { ap } : {}) }); }
    const trees = l => { const o = []; for (const t of l) { const m = /^(tr_.+)_adopt$/.exec(String(t)); if (m && !l.includes(m[1] + '_finish')) o.push([T(m[1]), l.filter(x => String(x).startsWith(m[1] + '_')).length - 1]); } return o; };
    for (const [cid, c] of Object.entries(C)) {
      if (!c || typeof c !== 'object' || Array.isArray(c) || !c.name) continue;
      const id = +cid;
      const fc = (c.flag && asArr(c.flag.colors)) || [];
      const col = colors[fc[0]] || null, col2 = colors[fc[1]] || null;
      const capSys = planetSys(c.capital);
      const rel = [];
      for (const x of asArr(c.relations_manager && c.relations_manager.relation)) {
        if (!x || x.country === undefined) continue;
        const flags = [];
        for (const k of ['alliance', 'defensive_pact', 'non_aggression_pledge', 'commercial_pact', 'research_agreement', 'migration_access', 'embassy', 'is_rival', 'hostile', 'friendly', 'closed_borders', 'borders', 'communications', 'subject', 'secret_fealty', 'forced_open_borders', 'is_ideological_rival'])
          if (yes(x[k])) flags.push(k);
        let tr = 0; // war truces last ten years
        const tv = x.truce !== undefined && sec.truce ? sec.truce[String(x.truce)] : null;
        if (tv && tv.truce_type === 'war') { const ty = parseInt(String(tv.start_date), 10) + 10; if (ty > year || (ty === year && String(tv.start_date).slice(4) > date.slice(4))) { flags.push('truce'); tr = ty; } }
        rel.push({ ...(tr ? { tr } : {}), c: +x.country, op: num(x.relation_current), trust: num(x.trust), threat: num(x.threat), f: flags });
      }
      const gov = c.government || {};
      const major = MAJOR.has(c.type);
      let eco = null;
      if (major) {
        const net = {}, stock = {};
        const bal = c.budget && c.budget.current_month && c.budget.current_month.balance;
        if (bal && typeof bal === 'object') for (const cat of Object.values(bal)) if (cat && typeof cat === 'object') for (const [k, v] of Object.entries(cat)) if (typeof v === 'number') net[k] = (net[k] || 0) + v;
        const st = c.modules && c.modules.standard_economy_module && c.modules.standard_economy_module.resources;
        if (st && typeof st === 'object') for (const [k, v] of Object.entries(st)) if (typeof v === 'number') stock[k] = Math.round(v);
        for (const k in net) net[k] = r1(net[k]);
        // every budget line, split into income and expenses
        const cm = (c.budget && c.budget.current_month) || {}, lines = {};
        for (const [side, i] of [['income', 0], ['expenses', 1]]) for (const [cat, o] of Object.entries(cm[side] || {})) {
          if (!o || typeof o !== 'object') continue;
          for (const [k, v] of Object.entries(o)) if (isNum(v) && Math.abs(v) >= .05) { const l = lines[cat] || (lines[cat] = [{}, {}]); l[i][k] = r1(v); cats.add(cat); }
        }
        eco = { net, stock, lines };
        for (const k in net) resKeys.add(k); for (const k in stock) resKeys.add(k);
      }
      const ts = c.tech_status || {};
      const queue = major ? ['physics_queue', 'society_queue', 'engineering_queue'].flatMap(q => asArr(ts[q]).slice(0, 1)).filter(q => q && q.technology).map(q => T(q.technology)) : [];
      const spRef = c.founder_species_ref !== undefined && sec.species_db ? sec.species_db[String(c.founder_species_ref)] : null;
      countries[id] = {
        id, name: R(c.name) || '이름 없는 나라', adj: R(c.adjective), type: c.type || '', major: MAJOR.has(c.type),
        color: col, color2: col2, cap: capSys === undefined ? null : +capSys,
        ruler: c.ruler !== undefined && c.ruler !== NONE ? +c.ruler : null,
        mil: num(c.military_power), eco: num(c.economy_power), tech: num(c.tech_power),
        rank: num(c.victory_rank), score: num(c.victory_score), fleetSize: num(c.fleet_size), naval: num(c.used_naval_capacity),
        empireSize: num(c.empire_size), pops: num(c.num_sapient_pops), colonies: asArr(c.owned_planets).length,
        systems: sysCount[id] || 0, ...(yes(c.is_nomadic) ? { nomad: 1, ws: wsCount[id] || 0, arks: (arks[cid] || []).sort((a, b) => b[3] - a[3]) } : {}), fed: c.federation !== undefined && c.federation !== NONE ? +c.federation : null,
        overlord: c.overlord !== undefined && c.overlord !== NONE ? +c.overlord : null,
        subjects: asArr(c.subjects).map(Number),
        gov: { type: gov.type && /[가-힣]/.test(T(gov.type)) ? T(gov.type) : '', authority: gov.authority ? T(gov.authority) : '', civics: asArr(gov.civics).map(T), origin: gov.origin ? T(gov.origin) : '' },
        ethics: asArr(c.ethos && (c.ethos.ethics || c.ethos.ethic)).map(T),
        personality: c.personality ? T('personality_' + c.personality) : '',
        player: playerIds.has(id),
        rel, econ: eco, techs: major ? asArr(ts.technology).length : 0, research: queue, ...(major && c.tech_status ? { lab: Lab.read(ts, LB.ix) } : {}),
        species: spRef && spRef.name ? R(spRef.name) : '',
        perks: major ? asArr(c.ascension_perks).map(T) : [],
        trads: major ? asArr(c.traditions).filter(t => /_finish$/.test(t)).map(t => T(String(t).replace(/_finish$/, ''))) : [],
        ...(major ? { fk: { c: asArr(gov.civics).map(String), p: asArr(c.ascension_perks).map(String), t: asArr(c.traditions).filter(t => /_finish$/.test(t)).map(String), e: asArr(c.edicts).filter(q => q && q.edict && ko(T('edict_' + q.edict))).map(q => String(q.edict)), o: gov.origin ? String(gov.origin) : '' } } : {}), // the game's own keys beside the names, for what each of them does
        stance: major ? (asArr(c.active_policies).filter(q => q && q.policy === 'diplomatic_stance').map(q => T(q.selected))[0] || '') : '',
        loyal: c.overlord !== undefined && c.overlord !== NONE && isNum(c.loyalty) ? Math.round(c.loyalty) : null,
        edicts: major ? asArr(c.edicts).filter(q => q && q.edict).map(q => T('edict_' + q.edict)).filter(ko) : [],
        policy: major ? asArr(c.active_policies).filter(q => q && /^(economic_policy|trade_policy|war_philosophy|border_policy)$/.test(q.policy)).map(q => [T('policy_' + q.policy), T(q.selected)]).filter(q => ko(q[0]) && ko(q[1])) : [],
        ...(major ? { dw: Weight.country(c, cid, WP, wname), pol: asArr(c.active_policies).filter(q => q && q.policy).map(q => [T('policy_' + q.policy), T(q.selected), String(q.selected)]).filter(q => ko(q[0]) && ko(q[1])), agenda: asArr(gov.council_agenda).map(agenda).filter(ko)[0] || '', fac: (facs[cid] || []).sort((a, b) => b.s - a.s), sit: sits[cid] || [], open: trees(asArr(c.traditions)) } : {}),
        ...(major ? { el: asArr(c.timeline_events).filter(q => q && q.definition === 'timeline_elections' && q.date).map(q => String(q.date)), ...(c.next_election && !/^0+\./.test(String(c.next_election)) ? { nx: String(c.next_election) } : {}) } : {}),
        fleetCap: num(c.fleet_size), sbUsed: num(c.starbase_capacity_used), sbCap: num(c.starbase_capacity),
      };
    }
    { const all = {}; for (const c of Object.values(countries)) if (c.dw) all[c.id] = c.dw; Weight.share(WP, all); }
    // ---- leaders
    const leaders = [];
    const L = sec.leaders || {};
    const rulerSet = new Set(Object.values(countries).map(c => c.ruler).filter(v => v !== null));
    const seat = new Map(); for (const q of Object.values((sec.council_positions && sec.council_positions.council_positions) || {})) if (q && q.leader !== undefined && q.leader !== NONE && q.type) seat.set(String(q.leader), T(q.type));
    const secGov = new Map(); for (const [id, x] of Object.entries(sec.sectors || {})) if (x && x.governor !== undefined && x.governor !== NONE) secGov.set(String(x.governor), +id);
    const colOf = new Map(); for (const [k, p] of Object.entries(PL)) if (p && p.colony !== undefined) colOf.set(k, +p.colony);
    const skills = l => asArr(l.traits).filter(t => !/^subclass_/.test(t)).map(T).filter(t => /\S/.test(t.replace(/^(I|II|III|IV|V)$/, ''))), subs = l => asArr(l.traits).filter(t => /^subclass_/.test(t)).map(T);
    const real = d => (d && !/^0+\./.test(String(d)) ? String(d) : ''), pool = [], gone = [];
    const birth = l => { const m = /^(-?\d+)(\..+)$/.exec(String(l.date || '')); return m ? `${+m[1] - num(l.age)}${m[2]}` : ''; }; // "age" is how old the leader was on "date", which is only the day of birth when age is 0
    const years = (b, d) => { const x = String(b).split('.').map(Number), y = String(d).split('.').map(Number); return y[0] - x[0] - (y[1] * 100 + y[2] < x[1] * 100 + x[2] ? 1 : 0); };
    const origin = l => { const b = birth(l), p = l.background_planet && l.background_planet.reference, w = p !== undefined && p !== NONE ? PL[String(p)] : null, on = real(l.recruitment_date); // where a leader comes from
      return { b, age: b ? years(b, date) : null, ...(on ? { on } : {}), ...(l.ethic ? { eth: T(l.ethic) } : {}), ...(l.job ? { job: Loc2('job_', l.job) } : {}), ...(l.background_stratum ? { str: T('pop_cat_' + l.background_stratum) } : {}), ...(w && w.name ? { from: [R(w.name), num(planetSys0(w)), w.colony !== undefined ? +w.colony : null] } : {}), ...(l.species !== undefined ? { sp: +l.species } : {}) }; };
    const planetSys0 = w => (w.coordinate ? w.coordinate.origin : null), Loc2 = (pre, k) => (Loc.has(pre + k) ? T(pre + k) : T(k));
    const own = {}; for (const [k, c] of Object.entries(C)) if (c && c.owned_leaders !== undefined) own[k] = new Set(asArr(c.owned_leaders).map(String)); const owned = (l, lid) => (own[l.country] ? own[l.country].has(lid) : !!real(l.recruitment_date));
    for (const [lid, l] of Object.entries(L)) {
      if (l && typeof l === 'object' && real(l.death_date)) gone.push([+lid, birth(l), real(l.death_date)]);
      if (!l || typeof l !== 'object' || l.country === undefined) continue;
      const cid = +l.country; if (!countries[cid] || !countries[cid].major) continue;
      if (!owned(l, lid)) { if (playerIds.has(cid) && !l.death_date) pool.push({ id: +lid, name: Loc.resolveFor(l.name, l.gender === 'male'), cls: l.class || '', clsName: T(l.class || ''), lvl: num(l.level), traits: skills(l), sub: subs(l), ...origin(l) }); continue; } // someone the country could still hire
      leaders.push({ id: +lid, c: cid, name: Loc.resolveFor(l.name, l.gender === 'male'), cls: l.class || '', clsName: T(l.class || ''), lvl: num(l.level),
        traits: skills(l), sub: subs(l), ...origin(l), ruler: rulerSet.has(+lid), ...(l.creator !== undefined && l.creator !== NONE && +l.creator !== cid && countries[+l.creator] ? { cr: +l.creator } : {}) });
      const me = leaders[leaders.length - 1], q = l.location; if (seat.has(lid)) me.seat = seat.get(lid); if (secGov.has(lid)) me.gs = secGov.get(lid);
      if (q && q.type && q.id !== undefined) { if (q.type === 'planet') { const k = colOf.get(String(q.id)); me.at = ['col', k !== undefined ? k : +q.id]; } else if (q.type === 'ship') { const f = shipFleet.get(String(q.id)); if (f) { me.at = ['fleet', +f]; if (F[f] && F[f].name) me.fn = R(F[f].name); } } else if (/^(army|empire|federation|galactic_community|spy_network|first_contact_system|ideology)$/.test(q.type)) { me.at = [q.type, +q.id, q.assignment || '']; const w = q.type === 'spy_network' && (sec.spy_networks || {})[String(q.id)]; if (w && typeof w === 'object' && w.target !== undefined) me.at.push(+w.target); } }
      if (!me.at && !me.seat && !me.ruler && me.gs === undefined) me.free = 1; // no post of any kind
    }
    // ---- fleets
    const SHIPS = sec.ships || {}, SD = sec.ship_design || {};
    const shipSize = sid => {
      const sh = SHIPS[String(sid)]; if (!sh || typeof sh !== 'object') return null;
      const impl = sh.ship_design_implementation; const did = impl ? impl.design : sh.ship_design;
      const d = SD[String(did)]; if (!d || typeof d !== 'object') return null;
      if (d.ship_size) return d.ship_size;
      const g = asArr(d.growth_stages)[(impl && impl.growth_stage) || 0] || asArr(d.growth_stages)[0];
      return g ? g.ship_size : null;
    };
    const shipLeader = new Map(); // ship -> commander
    for (const l of leaders) { const q = L[String(l.id)].location; if (q && q.type === 'ship' && q.id !== undefined) shipLeader.set(String(q.id), l); }
    const armyLeader = new Map(); for (const l of leaders) { const q = L[String(l.id)].location; if (q && q.type === 'army' && q.id !== undefined) armyLeader.set(String(q.id), l); }
    const who = l => (l ? { id: l.id, n: l.name, l: l.lvl } : null);
    const size = k => (Loc.has(k) ? T(k) : Hulls.NAME[k] || T(k)), TPL = sec.fleet_template || {}, arms = {}, hulls = {}; // hulls: the plain name of a ship that is named anew as it grows
    const fleets = [];
    for (const [fid, f] of Object.entries(F)) {
      if (!f || typeof f !== 'object') continue;
      const owner = held.get(fid) || fleetOwner.get(fid); if (owner === undefined) continue; // a taken base fights for whoever holds it
      const mm = f.movement_manager || {};
      const loc = mm.coordinate ? mm.coordinate.origin : undefined;
      const sysId = loc === undefined || loc === NONE ? null : +loc;
      const gather = f.ship_class === 'shipclass_mining_station' ? 'mi' : f.ship_class === 'shipclass_research_station' ? 're' : null;
      const civil = Liv.kind(f); if (gather) { const y = sysById.get(sysId); if (y && !civil) y[gather] = (y[gather] || 0) + 1; continue; } // the freighters of Lively Space sail under the class of a mining station
      const transport = f.ship_class === 'shipclass_transport';
      const mp = num(f.military_power), ids = asArr(f.ships), base = f.ship_class === 'shipclass_starbase', roams = base && Hulls.roams(String(shipSize(ids[0])));
      if (mp <= 0 && !transport && !roams && f.ship_class !== 'shipclass_military_special') continue; // the game gives a colossus no military power at all
      const station = !roams && f.properties && yes(f.properties.station);
      const comp = new Map(), wp = {}; const hp = [0, 0, 0, 0, 0, 0]; let cmd = null;
      for (const sid of ids) {
        const sh = SHIPS[String(sid)]; if (!sh || typeof sh !== 'object') continue;
        const z = shipSize(sid); if (z) comp.set(z, (comp.get(z) || 0) + 1);
        ['hitpoints', 'max_hitpoints', 'armor_hitpoints', 'max_armor_hitpoints', 'shield_hitpoints', 'max_shield_hitpoints'].forEach((k, i) => { hp[i] += num(sh[k]); });
        if (!cmd) cmd = shipLeader.get(String(sid)) || null;
        if (!station) for (const x of asArr(sh.section)) for (const w of [...asArr(x && x.weapon), ...asArr(x && x.strike_craft)]) if (w && w.template) wp[w.template] = (wp[w.template] || 0) + 1;
      }
      const made = [...comp].sort((a, b) => b[1] - a[1]); for (const [k] of made) { const g = Hulls.grown(k); if (g && !hulls[k]) hulls[k] = Loc.has(g + '_class_cap') ? T(g + '_class_cap') : T(g); }
      const o = { comp: made.map(([k, v]) => [size(k), v]), h: made.map(q => q[0]), id: +fid, c: +owner, name: R(f.name), mp, ships: ids.length, sys: sysId, station: !!station, cls: f.ship_class || '', hp: hp.map(Math.round) };
      if (transport) o.tr = 1; else if (!station) Arms.count(arms, owner, wp);
      if (cmd) o.cmd = who(cmd); if (civil) o.lv = civil;
      const wl = {}; for (const [k, v] of Object.entries(wp)) { const n = T(k); wl[n] = (wl[n] || 0) + v; }
      const wt = Object.entries(wl).sort((a, b) => b[1] - a[1]).slice(0, 10); if (wt.length) o.wp = wt;
      if (!station) {
        const st = String(mm.state || ''); const fight = f.combat && f.combat.start_date && f.combat.start_date !== '0.01.01';
        o.st = f.mia_type ? 'mia' : fight ? 'fight' : /galaxy|wind/.test(st) ? 'jump' : /system/.test(st) ? 'move' : 'idle';
        const tp = f.fleet_template !== undefined ? TPL[String(f.fleet_template)] : null;
        if (tp && !transport) { const want = asArr(tp.fleet_template_design).reduce((a, d) => a + (d ? (d.count === undefined ? 1 : num(d.count)) : 0), 0); if (want > ids.length) o.want = want; }
      }
      fleets.push(o);
    }
    // ---- colonies: stored per planet by the game, so these are the game's own monthly figures
    const COL = sec.colony || {}, BLD = sec.buildings || {}, DST = sec.districts || {}, ZN = sec.zones || {}, ZS = sec.zone_slots || {}, AR = sec.army || {};
    const colPlanet = new Map(); for (const p of Object.values(PL)) if (p && typeof p === 'object' && p.colony !== undefined) colPlanet.set(String(p.colony), p);
    const jobsOf = new Map(); // workforce by job
    for (const j of Object.values(sec.pop_jobs || {})) {
      if (!j || typeof j !== 'object' || !(j.workforce > 0 || j.max_workforce > 0)) continue;
      const k = String(j.planet); const m = jobsOf.get(k) || {}; jobsOf.set(k, m);
      const o = m[j.type] || (m[j.type] = [0, 0, 0]); o[2] += Math.max(0, num(j.automated_workforce)); o[0] += Math.max(0, num(j.workforce)); o[1] += Math.max(0, num(j.max_workforce));
    }
    for (const [k, f] of aboard) if (!colPlanet.has(k)) { const sb = [...sbOwner].find(([i]) => shipFleet.get(String(sbs[i].station)) === f), at = place(f); colPlanet.set(k, { owner: +fleetOwner.get(f), name: F[f].name, cls: sb && sbs[sb[0]].type ? T(sbs[sb[0]].type) : T('sarkship'), coordinate: at === undefined ? null : { origin: at }, ark: 1 }); }
    const gestalt = k => { const p = colPlanet.get(k), c = p && C[String(p.owner)]; return !c || /hive|machine_intelligence/.test(String((c.government || {}).authority)); };
    const strata = new Map();
    for (const g of Object.values(sec.pop_groups || {})) {
      if (!g || typeof g !== 'object' || !g.key || !(g.size > 0)) continue;
      const k = String(g.planet); const m = strata.get(k) || { c: {}, h: 0, n: 0 }; strata.set(k, m);
      m.c[g.key.category] = (m.c[g.key.category] || 0) + g.size; const h = isNum(g.happiness) ? g.happiness : gestalt(k) ? null : 1; if (h !== null) { m.h += h * g.size; m.n += g.size; } // left out by the game when it is exactly 100%
    }
    // ---- armies, grouped by place, owner and type
    const spot = new Map(), armyAt = new Map(), each = []; let transportOf = new Map();
    for (const f of fleets) if (f.tr) for (const sid of asArr(F[String(f.id)].ships)) transportOf.set(String(sid), f.id);
    for (const [aid, a] of Object.entries(AR)) {
      if (!a || typeof a !== 'object' || !a.type || a.owner === undefined) continue;
      let at = null;
      if (a.colony !== undefined && a.colony !== NONE) at = 'p' + a.colony; else if (a.ship !== undefined && transportOf.has(String(a.ship))) at = 'f' + transportOf.get(String(a.ship));
      if (!at) continue;
      armyAt.set(aid, at); const k = at + '|' + a.owner + '|' + a.type;
      const g = spot.get(k) || { at, c: +a.owner, t: T(a.type), k: a.type, d: HOME_ARMY.test(a.type) ? 1 : 0, n: 0, hp: 0, mx: 0, mo: 0, pw: 0 }; spot.set(k, g);
      each.push({ c: +a.owner, t: a.type, hp: num(a.health), mx: num(a.max_health), mo: num(a.morale), f: at[0] === 'f' ? +at.slice(1) : null, g });
      g.n++; g.hp += num(a.health); g.mx += num(a.max_health); g.mo += num(a.morale); const gen = armyLeader.get(aid); if (gen) g.gen = who(gen);
    }
    for (const a of Troops.rate(each, new Map(fleets.filter(f => f.tr).map(f => [f.id, f.mp])))) a.g.pw += a.pw;
    const armies = [...spot.values()].map(({ k, ...g }) => ({ ...g, hp: Math.round(g.hp), mx: Math.round(g.mx), mo: Math.round(g.mo), pw: Math.round(g.pw) }));
    const flat = o => { const q = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (isNum(v) && Math.abs(v) >= .05) { q[k] = r1(v); resKeys.add(k); } return q; };
    const colonies = [];
    for (const [cid, k] of Object.entries(COL)) {
      if (!k || typeof k !== 'object') continue;
      const p = colPlanet.get(cid); if (!p || p.owner === undefined || p.owner === NONE) continue;
      const ext = asArr(k.externally_owned_buildings).map(e => e && typeof e === 'object' && asArr(e.buildings).length ? { c: num(e.building_owner), b: tally(asArr(e.buildings).map(b => BLD[String(b)]).filter(b => b && b.type).map(b => T(b.type))) } : null).filter(Boolean);
      const extIds = new Set(asArr(k.externally_owned_buildings).flatMap(e => asArr(e && e.buildings)).map(String));
      const dist = [], zone = [];
      for (const d of asArr(k.districts).map(d => DST[String(d)])) {
        if (!d || typeof d !== 'object') continue; dist.push([T(d.type), num(d.level)]);
        for (const z of asArr(d.zone_slots)) { const q = ZS[String(z)]; const y = q && q.zone !== undefined ? ZN[String(q.zone)] : null; if (y && y.type && y.type !== 'zone_default') zone.push(T(y.type)); }
      }
      const st = strata.get(cid); const g = k.governor !== undefined && k.governor !== NONE ? L[String(k.governor)] : null;
      const des = k.final_designation || k.designation;
      const o = { id: +cid, c: +p.owner, n: R(p.name), cls: p.cls || T(p.planet_class), ...(p.planet_class ? { ck: String(p.planet_class) } : {}), size: num(p.planet_size), sys: p.coordinate ? +p.coordinate.origin : null, des: des ? T(des) : '',
        pop: num(k.num_pops !== undefined ? k.num_pops : k.num_sapient_pops), stab: Math.round(num(k.stability)), crime: Math.round(num(k.crime)), am: Math.round(num(k.free_amenities)), ho: Math.round(num(k.free_housing)), asc: num(k.ascension_tier),
        up: flat(k.upkeep), pr: flat(k.produces), dist, zone: tally(zone), bld: tally(asArr(k.buildings_cache).filter(b => !extIds.has(String(b))).map(b => BLD[String(b)]).filter(b => b && b.type).map(b => T(b.type) + (yes(b.ruined) ? ' (파괴됨)' : ''))),
        jobs: Object.entries(jobsOf.get(cid) || {}).filter(([, v]) => v[0] > 0 || v[1] > 0).sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([t, v]) => [Loc2('job_', t), Math.round(v[0]), Math.round(v[1]), ...(v[2] >= 1 ? [Math.round(v[2])] : [])]), // [job, workforce, slots, of which automated]
        str: st ? Object.entries(st.c).sort((a, b) => b[1] - a[1]).map(([t, v]) => [Loc2('pop_cat_', t), Math.round(v)]) : [], hap: st && st.n ? Math.round(st.h / st.n * 100) : null,
        sp: Object.entries(k.species_information || {}).map(([x, v]) => [x, num(v && v.num_pops)]).sort((a, b) => b[1] - a[1]).slice(0, 4).filter(x => x[1] > 0).map(([x, v]) => [sec.species_db && sec.species_db[x] && sec.species_db[x].name ? R(sec.species_db[x].name) : '', v]).filter(x => x[0]) };
      if (p.controller !== undefined && p.controller !== NONE && +p.controller !== o.c) o.ctl = +p.controller;
      if (num(p.bombardment_damage) >= 1) o.dev = Math.round(num(p.bombardment_damage));
      if (num(p.orbital_defence) > 0) o.od = Math.round(num(p.orbital_defence));
      if (ext.length) o.ext = ext; if (g && g.name) o.gov = { id: +k.governor, n: R(g.name), l: num(g.level) };
      colonies.push(o);
    }
    // ---- sectors
    const colById = new Map(colonies.map(c => [c.id, c])); const sectors = [];
    for (const [id, x] of Object.entries(sec.sectors || {})) {
      if (!x || typeof x !== 'object' || x.owner === undefined) continue; const own = +x.owner; if (!countries[own] || !countries[own].major) continue;
      const ys = asArr(x.systems).map(Number); const set = new Set(ys); const cap = x.local_capital !== undefined ? colById.get(+x.local_capital) : null;
      for (const c of colonies) if (c.c === own && set.has(c.sys)) c.sec = +id;
      sectors.push({ id: +id, c: own, n: R(x.name), core: x.type === 'core_sector' ? 1 : 0, cap: cap ? cap.id : null, sys: ys });
    }
    // ---- ground battles going on now
    const battles = [];
    for (const b of Object.values(sec.ground_combat || {})) {
      if (!b || typeof b !== 'object' || b.colony === undefined) continue;
      const side = l => { const o = {}; let n = 0, hp = 0, mx = 0; for (const a of asArr(l).map(q => AR[String(q)])) if (a && typeof a === 'object') { n++; hp += num(a.health); mx += num(a.max_health); o[a.owner] = 1; } return { n, hp: Math.round(hp), mx: Math.round(mx), c: Object.keys(o).map(Number) }; };
      battles.push({ at: +b.colony, a: side(b.attackers), d: side(b.defenders), al: num(b.attacker_army_lost), dl: num(b.defender_army_killed) });
    }
    // ---- federations, wars
    const federations = [];
    for (const [id, f] of Object.entries(sec.federation || {})) {
      if (!f || typeof f !== 'object' || !f.name) continue;
const g = f.federation_progression || {}; const law = Object.entries(g.laws || {}).map(([a, b]) => [T(a), T(b), String(b)]).filter(x => ko(x[0]) && ko(x[1]));
      federations.push({ id: +id, name: R(f.name), members: asArr(f.members).map(Number), leader: f.leader !== undefined ? +f.leader : null, start: f.start_date || '', assoc: asArr(f.associates).map(Number),
        kind: g.federation_type ? T(g.federation_type) : '', lvl: num(g.levels), coh: r1(num(g.cohesion)), xp: Math.round(num(g.experience)), laws: law, perks: asArr(g.perks).filter(x => x && x.type && !/_passive$/.test(x.type)).map(x => [num(x.level), T(x.type), String(x.type)]).filter(x => ko(x[1])), last: g.last_succession_date || '', term: +(String(g.succession_term || '').match(/years_(\d+)/) || [])[1] || 0,
        envoys: asArr(g.envoy).map(e => L[String(e)]).filter(Boolean).reduce((m, l) => { m[l.country] = (m[l.country] || 0) + 1; return m; }, {}) });
    }
    const wars = [];
    for (const [id, w] of Object.entries(sec.war || {})) {
      if (!w || typeof w !== 'object' || !w.attackers) continue;
      const side = a => asArr(a).map(x => x && x.country).filter(v => v !== undefined).map(Number);
      wars.push({ id: +id, name: R(w.name), start: w.start_date || '', att: side(w.attackers), def: side(w.defenders),
        aEx: num(w.attacker_war_exhaustion), dEx: num(w.defender_war_exhaustion), aGoal: w.attacker_war_goal && w.attacker_war_goal.type ? T(w.attacker_war_goal.type) : '',
        ...(w.defender_war_goal && w.defender_war_goal.type ? { dGoal: T(w.defender_war_goal.type) } : {}),
        // every battle the save still lists: [day, system, 1 on the ground, 1 when the attackers of the war won it, their losses, the defenders' losses, war exhaustion as the save notes it for each side (percent), countries of the attackers' side that fought, of the defenders' side, planet]
        // The save's victory, losses and exhaustion are told from the two sides of the war. Its two lists of countries are, whatever their names say, the losers and the winners of the battle (checked against who held the planet after each ground battle), so they are sorted here by side.
        bt: asArr(w.battles).filter(b => b && typeof b === 'object' && b.date).map(b => { const ids = l => asArr(l).map(Number).filter(v => !isNaN(v)), pl = b.colony !== undefined && b.colony !== NONE ? colPlanet.get(String(b.colony)) : null, A = side(w.attackers), D = side(w.defenders), X = ids(b.attackers), Y = ids(b.defenders), won = b.attacker_victory === 'yes' ? 1 : 0;
          const xa = X.some(x => A.includes(x)), xd = X.some(x => D.includes(x)), flip = xa === xd ? !!won : xd, la = flip ? Y : X, ld = flip ? X : Y;
          return [/^0\./.test(String(b.date)) ? '' : String(b.date), b.system !== undefined && b.system !== NONE ? +b.system : pl && pl.coordinate && pl.coordinate.origin !== undefined ? +pl.coordinate.origin : null, b.type === 'armies' ? 1 : 0, won, num(b.attacker_losses), num(b.defender_losses), Math.round(num(b.attacker_war_exhaustion) * 10000) / 100, Math.round(num(b.defender_war_exhaustion) * 10000) / 100, la, ld, ...(pl && pl.name ? [R(pl.name)] : [])]; }) });
    }
    // ---- community, subject agreements, megastructures
    const gc = sec.galactic_community;
const RS = sec.resolution || {}; const reso = id => { const r = RS[String(id)]; if (!r || typeof r !== 'object' || !r.type) return null; return { id: +id, k: String(r.type), n: T(r.type), ...(r.actual_target && r.actual_target.type === 'country' && r.actual_target.reference !== undefined ? { tg: +r.actual_target.reference } : {}), by: r.country !== undefined && r.country !== NONE ? +r.country : null, y: asArr(r.supporters).map(Number), x: asArr(r.opponents).map(Number), ...(r.pass_date ? { d: r.pass_date } : {}) }; };
    const lead1 = v => (v === undefined || v === null || v === NONE || isNaN(+v) ? null : +v);
    const community = gc && typeof gc === 'object' && asArr(gc.members).length ? { members: asArr(gc.members).map(Number), council: asArr(gc.council).map(Number), formed: gc.community_formed || '', est: gc.council_established || '', seats: num(gc.council_positions), veto: yes(gc.council_veto) ? 1 : 0,
      vote: gc.voting !== undefined && gc.voting !== NONE ? { ...(reso(gc.voting) || {}), days: num(gc.days) } : null, rest: num(gc.cooldown), elect: num(gc.election), focus: gc.focus ? T(gc.focus) : '', prop: asArr(gc.proposed).map(reso).filter(Boolean), pass: asArr(gc.passed).map(reso).filter(Boolean).map(({ id, ...r }) => ({ ...r, d: r.d || '' })), fail: asArr(gc.failed).map(reso).filter(Boolean).map(({ id, ...r }) => ({ ...r, d: r.d || '' })),
      cust: lead1(gc.custodian), emp: lead1(gc.emperor), fund: gc.emergency_fund ? [Math.round(num(gc.emergency_fund.balance)), num(gc.emergency_fund.contribution_rate), yes(gc.emergency_fund.is_active) ? 1 : 0] : null,
      envoys: asArr(gc.emissaries).map(e => L[String(e)]).filter(Boolean).reduce((m, l) => { m[l.country] = (m[l.country] || 0) + 1; return m; }, {}) } : null;
    const agreements = [];
    for (const a of Object.values((sec.agreements && sec.agreements.agreements) || {})) {
      if (!a || typeof a !== 'object' || a.owner === undefined) continue;
      const pr = a.term_data && a.term_data.agreement_preset;
      agreements.push({ over: +a.owner, sub: +a.target, kind: pr ? T(pr) : '' });
    }
    const megas = [];
    for (const m of Object.values(sec.megastructures || {})) {
      if (!m || typeof m !== 'object' || !m.type || /hyper_relay|gateway_|orbital_ring|habitat|_ruined$|lgate/.test(m.type)) continue;
      if (m.owner === undefined || m.owner === NONE) continue;
      megas.push({ t: T(m.type), c: +m.owner, sys: m.coordinate ? +m.coordinate.origin : null });
    }
    const CAT = { none: '기타', specimens: '표본', operations: '첩보 작전' }; const cat = {}, res = {};
    for (const k of cats) cat[k] = CAT[k] || (/[가-힣]/.test(T(k)) ? T(k) : Loc2('job_', k.replace(/^planet_/, '').replace(/s$/, '')));
    for (const k of resKeys) res[k] = T(k);
    const stars = {}; for (const y of systems) if (y.st && !stars[y.st]) stars[y.st] = ko(T(y.st)) ? T(y.st) : '';
    let h = 2166136261; for (const s of systems.slice(0, 60)) for (const ch of `${s.id}:${s.x.toFixed(1)},${s.y.toFixed(1)};`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } // same galaxy -> same campaign
    let playerId = playerIds.size ? [...playerIds][0] : null;
    const sig = systems.slice(0, 80).map(s => `${s.id}:${Math.round(s.x)},${Math.round(s.y)}`);
    for (const [k, c] of Object.entries(countries)) if (arms[k]) c.arms = Arms.list(arms[k], T);
    const owner = new Map(colonies.map(c => [c.id, c.c])), roots = new Set(); { const f = playerId !== null && C[String(playerId)] && C[String(playerId)].founder_species_ref; if (f !== undefined && f !== null) roots.add(String(f)); } const root = x => { const q = (sec.species_db || {})[String(x)]; return q && q.base_ref !== undefined && q.base_ref !== NONE ? String(q.base_ref) : String(x); };
    const { market, slaves } = Market.read(sec, { keep: c => !!(countries[c] && countries[c].major), name: x => { const q = (sec.species_db || {})[String(x)]; return q && q.name ? R(q.name) : ''; }, word: c => T('pop_cat_' + c), own: p => owner.get(p), founder: x => x !== undefined && [...roots].some(r => r === String(x) || root(r) === root(x)) });
    const folk = People.read(sec, { T, R, home: p => owner.get(p), keep: c => !!(countries[c] && countries[c].major), sys: p => { const w = PL[p]; return w && w.coordinate ? num(w.coordinate.origin) : null; }, col: p => { const k = colOf.get(p); return k === undefined ? null : k; }, mind: p => gestalt(p) });
    // ---- ideologies: the list, each country's side of it, what the pops believe, and the systems more than one of them reaches
    const { ideas, ideo, clash } = Ideo.read(sec, { T, R, ko, keep: c => !!(countries[c] && countries[c].major), home: p => owner.get(p), planet: k => colPlanet.get(String(k)), color: colors }); for (const [k, l] of clash) { const y = sysById.get(k); if (y) y.iv = l; }
    // ---- worlds that could be settled and belong to nobody
    const free = [];
    for (const [pid, p] of Object.entries(PL)) { if (!p || typeof p !== 'object' || p.owner !== undefined || p.colony !== undefined || !p.coordinate || !Hab.can(String(p.planet_class))) continue;
      const md = asArr(p.planet_modifier).map(m => T(String(m && typeof m === 'object' ? m.modifier : m))).filter(ko).slice(0, 4);
      free.push({ id: +pid, n: R(p.name), ck: String(p.planet_class), cls: T(p.planet_class), size: num(p.planet_size), sys: +p.coordinate.origin, ...(p.moon_of !== undefined ? { moon: 1 } : {}), ...(md.length ? { md } : {}), ...(p.surveyed_by !== undefined && p.surveyed_by !== NONE ? {} : { dark: 1 }) }); }
    const pend = Pend.read(sec, { T, R, has: k => Loc.has(k), name, major: i => !!(countries[i] && countries[i].major), sysById, planetSys, colOf, shipFleet, fleetOwner, place: f => place(f) });
    for (const [k, v] of Object.entries(pend.td)) if (countries[k]) countries[k].td = v; for (const [k, v] of Object.entries(pend.intel)) if (countries[k]) countries[k].intel = v;
    const liv = Liv.read(sec, { T, keep: i => !!(countries[i] && countries[i].major), members: new Set(community ? community.members : []), planet: colPlanet, fleetOwner });
    if (liv) { for (const k of colonies) if (liv.col.has(k.id)) k.lv = liv.col.get(k.id); for (const [k, v] of Object.entries(liv.land)) if (countries[k]) countries[k].lv = v; for (const [k, v] of Object.entries(liv.pol)) if (countries[k]) countries[k].gp = v; for (const [k, v] of liv.own) if (countries[k]) countries[k].of = v; }
    for (const [k, v] of Object.entries(Pre.read(sec, { T, ko, colony: p => owner.get(colOf.get(p)), owner: fleetOwner }))) if (countries[k]) countries[k].pre = v;
    const dig = Dig.read(sec, { T, R, has: k => Loc.has(k), major: i => !!(countries[i] && countries[i].major), sysOf: planetSys, planet: p => PL[String(p)], place: f => place(f), shipFleet, fleetOwner, cols: colonies, world: k => colPlanet.get(String(k)) }); for (const [k, v] of Object.entries(dig.lands)) if (countries[k]) Object.assign(countries[k], v);
    return { v: 16, dig: dig.sum, ...(liv ? { lively: liv.sum } : {}), build: pend.build, free, meta: { cat, res, stars, fp: h.toString(36), sig, name: String(sec.name || ''), date, year, version: String(sec.version || ''), player: playerId, radius: num(sec.galaxy_radius), file: fileName || '', galaxy: sec.galaxy ? { shape: sec.galaxy.shape, template: sec.galaxy.template, mid: num(sec.galaxy.mid_game_start), end: num(sec.galaxy.end_game_start), win: num(sec.galaxy.victory_year), diff: String(sec.galaxy.difficulty || ''), aggr: String(sec.galaxy.aggressiveness || ''), crises: num(sec.galaxy.crises), crisis: String(sec.galaxy.crisis_type || ''), scale: String(sec.galaxy.scaling || ''), tech: num(sec.galaxy.technology), trad: num(sec.galaxy.traditions), iron: sec.galaxy.ironman === true || sec.galaxy.ironman === 'yes' } : null },
      systems, countries, leaders, fleets, hulls, colonies, sectors, armies, battles, federations, wars, community, agreements, megas, ideas, ideo, market, slaves, folk, pool, gone, tech: LB.B };
  }

  function parseColors(text) {
    const out = {};
    const re = /^[ \t]*([a-z_0-9]+)[ \t]*=[ \t]*\{[^\n]*?map[ \t]*=[ \t]*(rgb|hsv)[ \t]*\{[ \t]*([\d.]+)[ \t]+([\d.]+)[ \t]+([\d.]+)[ \t]*\}/gm;
    let m;
    while ((m = re.exec(text))) {
      let r = +m[3], g = +m[4], b = +m[5];
      if (m[2] === 'hsv') { const h = r, s = g, v = b; const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s); [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6].map(x => Math.round(x * 255)); }
      out[m[1]] = [r, g, b];
    }
    return out;
  }
  return { SECTIONS, build, parseColors };
})();
if (typeof module !== 'undefined') module.exports = Model;
