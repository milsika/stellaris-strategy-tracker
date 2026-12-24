// Diplomatic weight. The save only stores what it is made of, so the total is worked out here with the
// game's own rules (src/rules.json, collected from the game files by build_rules.py).
const Weight = (() => {
  let R = null; const setRules = r => { R = r; };
  const arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]), num = v => (typeof v === 'number' ? v : parseFloat(v) || 0), r1 = v => Math.round(v * 10) / 10;
  const FLAT = /hive|machine_intelligence/; // gestalts: every pop counts the same, happiness does not matter

  // pops of every country: [pops, sum of pops x happiness]. The game leaves happiness out when it is exactly 100%
  function pops(sec) {
    const own = new Map(), out = {}; for (const [id, c] of Object.entries(sec.country || {})) if (c && typeof c === 'object') for (const k of arr(c.owned_planets)) own.set(String(k), id);
    for (const g of Object.values(sec.pop_groups || {})) { if (!g || typeof g !== 'object' || !g.size) continue; const o = own.get(String(g.planet)); if (o === undefined) continue; const t = out[o] || (out[o] = [0, 0]); t[0] += num(g.size); t[1] += num(g.size) * (g.happiness === undefined ? 1 : num(g.happiness)); }
    return out;
  }
  // resolutions in force. Within one chain the newest one replaces the others
  function inForce(sec) {
    const gc = sec.galactic_community, all = sec.resolution || {}, last = {}, free = [];
    const chains = {}; for (const [k, r] of Object.entries(R.res)) if (r.c) chains[r.c] = 1;
    for (const id of arr(gc && gc.passed)) {
      const q = all[String(id)]; if (!q || !q.type) continue; let c = R.res[q.type] && R.res[q.type].c; const rep = /^(.*)_repeal_\d+$/.exec(q.type); if (!c && rep) c = Object.keys(chains).find(x => x.startsWith(rep[1] + '_'));
      const at = String(q.pass_date || ''); if (!c) { if (R.res[q.type]) free.push(q.type); continue; } if (!last[c] || last[c][1] <= at) last[c] = [q.type, at];
    }
    return [...free, ...Object.values(last).map(x => x[0])].filter(t => R.res[t]);
  }
  function prepare(sec) {
    const gc = sec.galactic_community, seats = {}, reps = {}, L = sec.leaders || {};
    for (const q of Object.values((sec.council_positions && sec.council_positions.council_positions) || {})) if (q && q.country !== undefined) (seats[q.country] = seats[q.country] || []).push([String(q.type || ''), q.leader === undefined || q.leader === 4294967295 ? null : L[String(q.leader)] || null]);
    for (const l of Object.values(L)) if (l && l.location && l.location.type === 'galactic_community' && l.country !== undefined) (reps[l.country] = reps[l.country] || []).push(l);
    const megas = {}; for (const m of Object.values(sec.megastructures || {})) if (m && m.owner !== undefined && R.mega[m.type]) (megas[m.owner] = megas[m.owner] || []).push(m.type);
    const heads = {}; for (const f of Object.values(sec.federation || {})) if (f && f.leader !== undefined) { const g = f.federation_progression || {}; heads[f.leader] = { perks: arr(g.perks).filter(p => p && num(p.level) <= num(g.levels)).map(p => p.type), others: arr(f.members).map(String).filter(m => m !== String(f.leader)) }; }
    const sit = {}; for (const q of Object.values((sec.situations && sec.situations.situations) || {})) if (q && R.sit[q.type]) (sit[q.country] = sit[q.country] || []).push(q);
    const terms = {}; for (const a of Object.values((sec.agreements && sec.agreements.agreements) || {})) if (a && a.term_data) for (const t of arr(a.term_data.discrete_terms)) { const r = t && R.term[t.value]; if (!r) continue; if (r.o) (terms[a.owner] = terms[a.owner] || []).push([r.o, 'o']); if (r.t) (terms[a.target] = terms[a.target] || []).push([r.t, 't']); }
    const branch = {}, B = sec.buildings || {}; for (const k of Object.values(sec.colony || {})) for (const e of arr(k && k.externally_owned_buildings)) for (const b of arr(e && e.buildings)) { const q = B[String(b)]; if (q && R.branch[q.type]) { const o = branch[e.building_owner] = branch[e.building_owner] || {}; o[q.type] = (o[q.type] || 0) + 1; } }
    const accord = {}; for (const q of Object.values(sec.patron_relations || {})) if (q && (R.patron || {})[q.patron] && num(q.unlocked_passive_accords_count) > 0) (accord[q.owner] = accord[q.owner] || []).push(q);
    return { accord, tenets: sec.tenets || {}, sit, terms, branch, pops: pops(sec), res: inForce(sec), members: new Set(arr(gc && gc.members).map(String)), council: new Set(arr(gc && gc.council).map(String)), seats, reps, megas, heads };
  }
  // name(kind, key) gives the text shown for a source of change
  function country(c, id, P, name) {
    const f = R.f, gov = c.government || {}, pp = P.pops[id] || [num(c.num_sapient_pops), 0], flat = FLAT.test(String(gov.authority)), hap = flat || !pp[0] ? null : pp[1] / pp[0];
    const b = { mil: num(c.military_power) * f.mil, pop: pp[0] * f.pop + (flat ? 0 : pp[1] * f.pop * f.hap), eco: num(c.economy_power) * f.eco, tech: num(c.tech_power) * f.tech }, x = { mil: 0, pop: 0, eco: 0, tech: 0, all: 0 }, why = [];
    const add = (m, label, times = 1) => { for (const k in x) if (m && m[k]) { const v = Math.round(m[k] * times * 1000) / 1000; x[k] += v; why.push([k, label, v]); } };
    const each = (l, rules, kind) => { for (const k of arr(l)) if (rules[k]) add(rules[k], name(kind, k)); };
    for (const p of arr(c.active_policies)) if (p && R.pol[p.selected]) add(R.pol[p.selected], name('policy', p.selected, p.policy));
    each(c.traditions, R.trad, 'trad'); each(c.ascension_perks, R.perk, 'perk'); each(gov.civics, R.civ, 'civic'); each(arr(c.tech_status && c.tech_status.technology), R.tech, 'tech'); each(c.relics, R.relic, 'relic'); each(P.megas[id], R.mega, 'mega'); each(gov.council_agenda, R.agenda, 'agenda');
    each(arr(c.edicts).map(e => e && e.edict), R.edict, 'edict'); each(P.heads[id] && P.heads[id].perks, R.fed, 'fed');
    for (const i of arr(c.timed_modifier && c.timed_modifier.items)) if (i && R.mod[i.modifier]) add(R.mod[i.modifier], name('mod', i.modifier), i.multiplier === undefined ? 1 : num(i.multiplier));
    for (const [k, n] of Object.entries(P.branch[id] || {})) add(R.branch[k], name('branch', k) + (n > 1 ? ` ${n}곳` : ''), n);
    for (const [m, w] of P.terms[id] || []) add(m, name('text', w === 't' ? '종속국 협정' : '종주국 협정'));
    for (const q of P.sit[id] || []) { const r = R.sit[q.type], st = num(q.stage), m = (r.ap && r.ap[q.approach]) || (r.st && r.st[Math.min(st, r.st.length - 1)]); add(m, name('sit', q.type)); }
    for (const i of arr(c.active_tenets)) { const t = P.tenets[String(i)], r = t && (R.ten || {})[t.type]; if (r) add(r[Math.min(r.length, Math.max(1, num(t.tier))) - 1], name('text', '이념 강령') + ' ' + name('tenet', t.type)); }
    for (const q of P.accord[id] || []) { const [m, n] = R.patron[q.patron]; for (let i = 0; i < Math.min(m.length, num(q.unlocked_passive_accords_count)); i++) add(m[i], name('accord', n[i])); }
    if (flat && gov.origin === 'origin_wilderness') add({ eco: 1 }, name('origin', gov.origin));
    const rivals = arr(c.relations_manager && c.relations_manager.relation).filter(r => r && r.is_rival === 'yes').length, riv = [...arr(gov.civics).map(k => [R.civ[k], 'civic', k]), ...arr(c.active_policies).map(p => p && [R.pol[p.selected], 'policy', p.selected, p.policy])].filter(q => q && q[0] && q[0].riv); for (const [m, kind, k, of] of riv) if (rivals) add({ all: m.riv }, `${name(kind, k, of)} (경쟁자 ${rivals}개국)`, rivals);
    const breach = c.is_in_breach_of_any === 'yes' || arr(c.timed_modifier && c.timed_modifier.items).some(i => i && /resolution_(adopted_ideology_)?denounced/.test(i.modifier));
    if (P.members.has(id)) for (const t of P.res) { add(R.res[t].m, name('res', t)); if (breach) add(R.res[t].b, name('res', t)); }
    if (P.council.has(id)) add({ all: (R.mod.council_member || {}).coun || 0 }, name('text', '은하 평의회 의석'));
    const seats = P.seats[id] || []; for (const [ty, l] of seats) { if (/^councilor_state/.test(ty) && !l) add({ all: f.vacant }, name('text', '국무부 장관 공석')); if (R.seat[ty] && l) add(R.seat[ty], name('seat', ty), num(l.level)); for (const t of arr(l && l.traits)) if (R.trait[t] && R.trait[t].c) add(R.trait[t].c, name('trait', t)); }
    let per = (R.mod.galactic_community_delegate || {}).del || 0; for (const t of arr(c.traditions)) per += (R.trad[t] || {}).del || 0; for (const t of arr(c.relics)) per += (R.relic[t] || {}).del || 0;
    if (P.members.has(id)) for (const l of P.reps[id] || []) { add({ all: per * num(l.level) }, name('text', `은하 공동체 대의원(레벨 ${num(l.level)})`)); for (const t of arr(l.traits)) if (R.trait[t] && R.trait[t].g) add(R.trait[t].g, name('trait', t)); }
    const v = {}; let sum = 0; for (const k of ['mil', 'pop', 'eco', 'tech']) { v[k] = r1(b[k] * Math.max(0, 1 + x[k])); sum += v[k]; b[k] = r1(b[k]); } for (const k in x) x[k] = Math.round(x[k] * 1000) / 1000;
    return { b, x, v, t: Math.round(sum * Math.max(0, 1 + x.all)), hap: hap === null ? null : Math.round(hap * 100), why };
  }
  // the head of some federations also gets a share of what its members carry
  function share(P, all) { for (const [id, h] of Object.entries(P.heads)) if (h.perks.includes('president_diplo_weight_steal_1') && all[id]) { const v = Math.round(h.others.reduce((a, m) => a + (all[m] ? all[m].t : 0), 0) * .1); if (v) { all[id].t += v; all[id].fed = v; } } }
  return { setRules, prepare, country, share };
})();
if (typeof module !== 'undefined') module.exports = Weight;
