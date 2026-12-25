// Civilizations that have not left their planet yet: how far along they are, how much they know of the galaxy, and who watches them from orbit.
const Pre = (() => {
  const NONE = 4294967295, obj = v => !!v && typeof v === 'object' && !Array.isArray(v), num = v => (typeof v === 'number' ? v : parseFloat(v) || 0), arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const AGE = ['stone_age', 'bronze_age', 'iron_age', 'late_medieval_age', 'renaissance_age', 'steam_age', 'industrial_age', 'machine_age', 'atomic_age', 'early_space_age'];
  // where the game draws the lines of what a civilization knows, from none to all of it
  const STEP = [[1, 'unaware'], [30, 'low'], [60, 'partial'], [100, 'high'], [Infinity, 'full']], WATCH = { no_observation: 1, passive_observation: 2 };
  // colony: id of a planet to id of the country that lives there; owner: id of a fleet to its country
  function read(sec, { T, ko, colony, owner }) {
    const out = {}, posts = {}, pace = {};
    for (const [fid, f] of Object.entries(sec.fleet || {})) { if (!obj(f) || f.ship_class !== 'shipclass_observation_station') continue; const o = f.movement_manager && f.movement_manager.orbit && f.movement_manager.orbit.orbitable, c = o && o.planet !== undefined ? colony(String(o.planet)) : undefined, w = owner.get(fid); if (c === undefined || w === undefined) continue; const m = String((f.mission && f.mission.mission) || 'no_observation'), t = WATCH[m] ? '' : T(m); (posts[c] = posts[c] || []).push([+w, WATCH[m] || (ko(t) ? t : 2)]); }
    for (const q of Object.values((sec.situations && sec.situations.situations) || {})) if (obj(q) && q.type === 'pre_ftl_tech_progress_situation') { const d = arr(q.stage_durations).filter(obj), end = d.length ? num(d[d.length - 1].end) : 0; if (end) pace[q.country] = [Math.max(0, Math.min(99, Math.floor(num(q.progress) / end * 100))), num(q.last_month_progress) > 0 ? Math.ceil((end - num(q.progress)) / num(q.last_month_progress) / 12) : 0]; }
    for (const [id, c] of Object.entries(sec.country || {})) { if (!obj(c) || c.type !== 'primitive') continue; const a = String(c.preftl_age || ''), w = Math.round(num(c.awareness)), t = a ? T(a) : '', s = T('awareness_' + STEP.find(q => w < q[0])[1]); out[id] = { a: AGE.indexOf(a), t: ko(t) ? t : '', w, s: ko(s) ? s : '', ...(pace[id] ? { p: pace[id] } : {}), ...(posts[id] ? { ob: posts[id] } : {}) }; }
    return out;
  }

  // ---------- in words
  const next = q => (!q.p ? '' : q.p[1] ? `${q.p[0]}%, 약 ${q.p[1]}년 뒤` : `${q.p[0]}%, 멈춤`), know = q => `${q.s || '인지도'} (${q.w})`, task = v => (v === 1 ? '관측 안 함' : v === 2 ? '관측 중' : v);
  const list = s => Object.values(s.countries).filter(c => c.pre), has = s => list(s).length > 0, worlds = (s, c) => (s.colonies || []).filter(k => k.c === c);
  return { AGE, read, next, know, task, list, has, worlds };
})();
if (typeof module !== 'undefined') module.exports = Pre;
