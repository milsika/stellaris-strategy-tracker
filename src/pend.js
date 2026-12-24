// What a save knows beyond the state of things: work left waiting, what is being built, and how much each empire knows of the others.
const Pend = (() => {
  const NONE = 4294967295;
  const asArr = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const num = v => (typeof v === 'number' ? v : (v == null ? 0 : parseFloat(v) || 0));
  const obj = v => !!v && typeof v === 'object';
  const ref = v => v !== undefined && v !== null && v !== NONE;
  const CIVIL = /science|construct|colon|transport|sponsored|mining|research|observation|orbital|starbase|platform|station/; // ship sizes that are not warships
  const BASE = { outpost: '전초 기지', starport: '항성 항구', starhold: '항성 거점', starfortress: '항성 요새', citadel: '항성 성채' };
  const SITE = { shipclass_starbase: '전초 기지', shipclass_mining_station: '채굴 기지', shipclass_research_station: '연구 기지' };

  // x: { T, R, has, name, major(id), sysById, planetSys(pid), colOf: planet -> colony, shipFleet: ship -> fleet, fleetOwner: fleet -> country, place(fleet) }
  function read(sec, x) {
    const { T, R, has, name, major, sysById, planetSys, colOf, shipFleet, fleetOwner, place } = x;
    const G = sec.galactic_object || {}, PL = (sec.planets && sec.planets.planet) || {}, F = sec.fleet || {}, C = sec.country || {}, SD = sec.ship_design || {}, L = sec.leaders || {}, DB = sec.debris || {};
    const ko = t => /[가-힣]/.test(t), word = k => (k && has(k) && ko(T(k)) ? T(k) : '');
    const sbSys = new Map(); for (const [id, s] of Object.entries(G)) if (obj(s)) for (const sb of asArr(s.starbases)) sbSys.set(String(sb), +id);
    const ownerOf = id => { const y = sysById.get(+id); return y ? y.o : null; };
    const sysOfPlanet = p => { const y = ref(p) ? planetSys(p) : undefined; return y === undefined || y === NONE ? null : +y; };
    const td = {}, push = (c, k, v) => { if (!ref(c) || !major(+c)) return; const o = td[+c] || (td[+c] = {}); (o[k] = o[k] || []).push(v); };

    // what somebody is already on the way to: orders of the ships
    const busy = { site: new Set(), rift: new Set(), an: new Set(), sp: new Set() };
    for (const [fid, f] of Object.entries(F)) {
      if (!obj(f) || !obj(f.current_order)) continue; const o = f.current_order, c = fleetOwner.get(fid);
      if (obj(o.excavate_archaeological_site_fleet_order)) busy.site.add(String(o.excavate_archaeological_site_fleet_order.archaeological_site));
      if (obj(o.explore_astral_rift_fleet_order)) busy.rift.add(String(o.explore_astral_rift_fleet_order.astral_rift));
      if (obj(o.research_anomaly_order)) busy.an.add(String(o.research_anomaly_order.planet));
      if (obj(o.collect_data_fleet_order)) busy.sp.add(`${c}|${o.collect_data_fleet_order.special_project}`);
    }

    // digs nobody works on. Every site still in the save is unfinished; a site is listed for the empires that can see it and may dig there (their own space or nobody's)
    for (const [id, a] of Object.entries((sec.archaeological_sites && sec.archaeological_sites.sites) || {})) {
      if (!obj(a) || !a.type || !a.location || ref(a.excavator_fleet) || busy.site.has(id)) continue; const at = sysOfPlanet(a.location.id); if (at === null) continue; const o = ownerOf(at);
      for (const c of asArr(a.visible_to)) if (o === null || o === +c) push(c, 'dig', [at, T(a.type), asArr(a.completed).length, o === null ? 1 : 0]);
    }
    // first contacts with nobody assigned
    for (const a of Object.values((sec.first_contacts && sec.first_contacts.contacts) || {})) { if (!obj(a) || a.status !== 'in_progress' || ref(a.leader)) continue; push(a.owner, 'fc', [ref(a.location) ? +a.location : null, R(a.name)]); }
    // astral rifts waiting for a science ship
    for (const [id, a] of Object.entries((sec.astral_rifts && sec.astral_rifts.rifts) || {})) {
      if (!obj(a) || !a.coordinate || a.status !== 'waiting_for_explorer' || busy.rift.has(id)) continue; const at = +a.coordinate.origin, o = ownerOf(at);
      for (const c of asArr(a.interactable_by)) if (o === +c || (o === null && (!ref(a.owner) || +a.owner === +c))) push(c, 'rift', [at]);
    }
    for (const [cid, c] of Object.entries(C)) {
      if (!obj(c) || !major(+cid)) continue; const ev = c.events || {};
      // special projects nobody has started (the ones a debris field asks for have no name of their own)
      for (const q of asArr(ev.special_project)) {
        if (!obj(q) || q.status || busy.sp.has(`${cid}|${q.id}`)) continue; const co = q.coordinate || {}; let at = null, n = '';
        if (q.debris !== undefined) { const d = DB[String(q.debris)]; at = obj(d) && d.coordinate && ref(d.coordinate.origin) ? +d.coordinate.origin : null; n = '잔해 조사'; }
        else { n = word(q.special_project); if (co.type === 2) at = sysOfPlanet(co.id); else if (co.type === 0) { const f = shipFleet.get(String(co.id)), y = f !== undefined ? place(f) : undefined; if (y !== undefined) at = y; } }
        push(cid, 'sp', [at, n, q.days_left !== undefined ? Math.round(num(q.days_left)) : null]);
      }
      // anomalies found and not looked into
      for (const pid of asArr(ev.anomalies)) { const p = PL[String(pid)]; if (!obj(p) || !p.coordinate || busy.an.has(String(pid))) continue; push(cid, 'an', [+p.coordinate.origin, R(p.name), word(p.anomaly)]); }
      // an ascension perk that could be taken: one comes with every finished tradition tree
      const fin = asArr(c.traditions).filter(t => /_finish$/.test(String(t))).length, got = asArr(c.ascension_perks).length; if (Math.min(fin, 8) > got) (td[+cid] || (td[+cid] = {})).perk = Math.min(fin, 8) - got;
    }
    // science and construction ships with nothing to do
    const led = new Set(); for (const l of Object.values(L)) if (obj(l) && obj(l.location) && l.location.type === 'ship' && ref(l.location.id)) led.add(String(l.location.id));
    for (const [fid, f] of Object.entries(F)) {
      if (!obj(f)) continue; const k = f.ship_class === 'shipclass_science_ship' ? 'sci' : f.ship_class === 'shipclass_constructor' ? 'con' : null; if (!k || f.current_order || f.auto_movement || f.return_date) continue;
      const c = fleetOwner.get(fid); if (c === undefined) continue; const at = place(fid);
      push(c, k, [R(f.name), at === undefined ? null : at, ...(k === 'sci' && !asArr(f.ships).some(s => led.has(String(s))) ? [1] : [])]);
    }

    // ---- what is being built: {c: who, k: kind, n: name, sys, col, d: days left, w: 1 when it waits in the queue, war: 1 for a warship, g: days it has taken so far}
    const build = [], Q = (sec.construction && sec.construction.queue_mgr && sec.construction.queue_mgr.queues) || {}, I = (sec.construction && sec.construction.item_mgr && sec.construction.item_mgr.items) || {};
    const size = d => { const q = ref(d) ? SD[String(d)] : null; if (!obj(q)) return ''; if (q.ship_size) return String(q.ship_size); const g = asArr(q.growth_stages)[0]; return g && g.ship_size ? String(g.ship_size) : ''; };
    const dock = o => (obj(o) && ref(o.starbase) ? sbSys.get(String(o.starbase)) : obj(o) && ref(o.planet) ? sysOfPlanet(o.planet) : undefined);
    for (const q of Object.values(Q)) {
      if (!obj(q)) continue; const sim = Math.max(1, num(q.simultaneous) || 1), lp = obj(q.location) && q.location.type === 2 && ref(q.location.id) ? q.location.id : undefined;
      asArr(q.items).forEach((iid, pos) => {
        const it = I[String(iid)]; if (!obj(it)) return; const key = Object.keys(it).find(k => /^buildable_/.test(k)); if (!key) return; const b = obj(it[key]) ? it[key] : {}, kind = key.replace('buildable_', '');
        const own = ref(q.owner) ? +q.owner : ref(it.paying_country) ? +it.paying_country : null; if (own === null) return;
        let k = 'etc', n = '', at, war = 0;
        if (/^(ship|federation_ship|colony_ship)$/.test(kind)) { const z = size(b.ship_design_implementation && b.ship_design_implementation.design); k = 'ship'; n = z ? T(z) : ''; war = z && !CIVIL.test(z) ? 1 : 0; at = dock(b.orbitable); }
        else if (kind === 'ship_upgrade') { const z = size(b.ship_design); k = 'refit'; n = z ? T(z) : ''; at = dock(b.orbitable); }
        else if (kind === 'starbase_upgrade') { const lv = String(b.starbase_upgrade || '').replace('starbase_level_', ''); k = 'base'; n = BASE[lv] || lv; at = sbSys.get(String(b.starbase)); }
        else if (kind === 'starbase_module' || kind === 'starbase_building') { k = 'base'; n = name('sm_', String(b.starbase_module || b.starbase_building || '')); at = sbSys.get(String(b.starbase)); }
        else if (kind === 'defense_platform') { k = 'base'; n = '방어 플랫폼'; at = ref(b.starbase) ? sbSys.get(String(b.starbase)) : dock(b.orbitable); }
        else if (/^planet_.*building$/.test(kind)) { k = 'bld'; n = b.building ? T(String(b.building)) : ''; }
        else if (kind === 'district') { k = 'bld'; n = b.district ? T(String(b.district)) : ''; }
        else if (kind === 'zone') { k = 'bld'; n = b.zone ? T(String(b.zone)) : ''; }
        else if (kind === 'army') { k = 'army'; n = b.army_type ? T(String(b.army_type)) : ''; }
        else { const v = Object.values(b).find(v => typeof v === 'string' && /[a-z]/.test(v) && v !== 'yes' && v !== 'no'); n = v ? T(v) : ''; }
        let col; if (lp !== undefined) { if (at === undefined) at = sysOfPlanet(lp); const cc = colOf.get(String(lp)); if (cc !== undefined) col = cc; }
        build.push({ c: own, k, n, ...(at !== undefined && at !== null ? { sys: +at } : {}), ...(col !== undefined ? { col } : {}), d: Math.max(0, Math.ceil(num(it.progress_needed) - num(it.progress))), ...(pos >= sim ? { w: 1 } : {}), ...(war ? { war: 1 } : {}) });
      });
    }
    // what construction ships are putting up, and worlds being terraformed
    for (const [fid, f] of Object.entries(F)) {
      if (!obj(f) || f.ship_class !== 'shipclass_constructor' || !obj(f.current_order)) continue; const c = fleetOwner.get(fid); if (c === undefined) continue; const m = f.current_order.build_megastructure_fleet_order, st = f.current_order.build_orbital_station_order;
      if (obj(m) && m.type) build.push({ c: +c, k: 'mega', n: T(String(m.type)), ...(m.coordinate && ref(m.coordinate.origin) ? { sys: +m.coordinate.origin } : {}), ...(m.in_progress === 'yes' ? { g: Math.round(num(m.progress)) } : { w: 1 }) });
      else if (obj(st)) { const to = st.sub_order && st.sub_order.move_to_system_point_order && st.sub_order.move_to_system_point_order.coordinate, at = to && ref(to.origin) ? +to.origin : place(fid); build.push({ c: +c, k: 'site', n: SITE[st.class] || '궤도 기지', ...(at !== undefined ? { sys: at } : {}), ...(st.in_progress === 'yes' ? { g: Math.round(num(st.progress)) } : { w: 1 }) }); }
    }
    for (const p of Object.values(PL)) { const t = obj(p) && p.terraform_process; if (!obj(t) || !ref(t.who)) continue; build.push({ c: +t.who, k: 'terra', n: R(p.name), to: t.planet_class ? T(String(t.planet_class)) : '', ...(p.coordinate && ref(p.coordinate.origin) ? { sys: +p.coordinate.origin } : {}), d: Math.max(0, Math.round(num(t.total) - num(t.progress))) }); }

    // ---- how much each empire knows of the others: the game's own number, 0 to 100
    const intel = {};
    for (const [cid, c] of Object.entries(C)) { if (!obj(c) || !major(+cid)) continue; const m = {}; for (const e of asArr(c.intel_manager && c.intel_manager.intel)) if (Array.isArray(e) && obj(e[1]) && major(+e[0]) && +e[0] !== +cid) m[+e[0]] = Math.round(num(e[1].intel)); if (Object.keys(m).length) intel[+cid] = m; }
    return { td, build: build.filter(b => major(b.c)), intel };
  }
  return { read };
})();
if (typeof module !== 'undefined') module.exports = Pend;
