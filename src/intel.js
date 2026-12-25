// "Only what the game shows": what the player's empire knows of the others.
// The save keeps an intel value (0 to 100) for every empire the player has met. The game's own tables (common/intel_levels and
// common/intel_categories) turn that value into a level, 0 to 4, for five subjects and say what each level opens. mask() gives a copy
// of a record with the rest taken out, in shapes the screens already read, so every tab, the prompt and the exports follow at once.
const Intel = (() => {
  const SUBJ = { gov: '정부', dip: '외교', eco: '경제', tech: '기술', mil: '군사' }, WORD = ['없음', '낮음', '중간', '높음', '최대']; // the game's names for the five levels
  // 00_intel_levels.txt: every 30 points lift all five by one; 10 and 20 points into a band lift government, then diplomacy, a level early. Technology has one level only.
  const cats = v => { if (v >= 99) return { v, gov: 4, dip: 4, eco: 4, tech: 1, mil: 4 }; const b = Math.min(3, Math.floor(v / 30)), r = v - b * 30, up = b < 3; return { v, gov: b + (up && r >= 10 ? 1 : 0), dip: b + (up && r >= 20 ? 1 : 0), eco: b, tech: Math.min(1, b), mil: b }; };
  const has = s => !!(s && s.countries[s.meta.player] && s.countries[s.meta.player].intel);
  const value = (s, x) => { const me = s.countries[s.meta.player]; return x === s.meta.player ? 100 : Math.round((me && me.intel && me.intel[x]) || 0); };
  const of = (s, x) => cats(value(s, x));
  const say = l => `정보 수준 ${l.v}(${Object.keys(SUBJ).map(k => `${SUBJ[k]} ${WORD[l[k]]}`).join(', ')})`;
  // the game compares another empire's fleets, economy and technology with ours in five steps (defines: superior from 1.5 times, overwhelming from 2.5).
  // A step stands in for the number: [upper bound of their/ours, word, the value used where a number is needed]
  const STEPS = [[1 / 2.5, '매우 열세', .25], [1 / 1.5, '열세', .53], [1.5, '동등', 1], [2.5, '우세', 2], [Infinity, '압도적', 3.5]], UNKNOWN = '알 수 없음';
  const step = (theirs, ours) => (ours > 0 ? STEPS.find(q => theirs / ours < q[0]) : STEPS[2]);
  // what a tab or a subject of the prompt needs before it shows another empire: 'all' is full intel, 'econ' the budget, otherwise subject and level
  const NEED = { all: '정보 수준 99 이상', econ: '정보 수준 99 이상(우리 종속국이면 90 이상)', eco2: '경제 정보 "중간"(정보 수준 60 이상)', eco3: '경제 정보 "높음"(정보 수준 90 이상)', mil3: '군사 정보 "높음"(정보 수준 90 이상)', dip2: '외교 정보 "중간"(정보 수준 50 이상)' };
  const sees = (c, need) => { const l = c && c.lvl; if (!l || !need) return true; return need === 'all' ? l.v >= 99 : need === 'econ' ? !!l.econ : l[need.slice(0, -1)] >= +need.slice(-1); };
  // systems the player can look into: their own, those they hold or have ships in, and the ones a lane away. Real sensor range differs; this is a fair guess.
  function sight(s) { const me = s.meta.player, by = new Map(s.systems.map(y => [y.id, y])), see = new Set(), add = y => { if (!y) return; see.add(y.id); for (const t of y.l || []) see.add(t); }; for (const y of s.systems) if (y.o === me || y.occ === me) add(y); for (const f of s.fleets) if (f.c === me && f.sys !== null && f.sys !== undefined) add(by.get(f.sys)); return see; }

  function mask(s) {
    if (!has(s) || s.veil) return s; const me = s.meta.player, my = s.countries[me], see = sight(s), L = new Map(), countries = {};
    for (const k in s.countries) { const x = s.countries[k]; if (!x.major || x.id === me) { countries[k] = x; continue; }
      const l = cats(Math.round(my.intel[x.id] || 0)), full = l.v >= 99, c = { ...x }, est = {}; l.econ = full || (l.eco >= 3 && x.overlord === me); L.set(x.id, l); c.lvl = l; delete c.intel; delete c.td; c.mil0 = x.mil;
      const power = (key, known, exact) => { if (exact) return; if (!known) { est[key] = UNKNOWN; c[key] = 0; return; } const q = step(x[key], my[key]); est[key] = q[1]; c[key] = Math.round((my[key] || 0) * q[2]); };
      power('mil', l.mil >= 1, l.mil >= 3); power('eco', l.eco >= 1, l.econ); power('tech', l.tech >= 1, full); if (Object.keys(est).length) c.est = est; if (l.tech < 1) c.techs = 0;
      if (l.gov < 1) { c.gov = { ...x.gov, type: '', authority: '', civics: [], origin: '' }; c.ethics = []; c.personality = ''; c.ruler = null; } else if (l.gov < 2) c.gov = { ...x.gov, origin: '' };
      if (!full) { Object.assign(c, { perks: [], trads: [], open: [], edicts: [], policy: [], pol: [], agenda: '', fac: [], sit: [], el: [], research: [] }); delete c.lab; delete c.nx; }
      if (!l.econ) c.econ = { net: {}, stock: {}, lines: {} }; if (l.mil < 2) delete c.arms; if (l.mil < 3) { c.naval = 0; c.fleetSize = 0; c.fleetCap = 0; }
      if (l.dip < 2) c.rel = (x.rel || []).filter(r => r.c === me || (l.dip >= 1 && r.f.includes('is_rival'))).map(r => (r.c === me ? r : { c: r.c, op: 0, trust: 0, threat: 0, f: ['is_rival'] }));
      countries[k] = c; }
    const dim = id => { const l = L.get(id); return l && l.v < 99 ? l : null; }, colSys = new Map((s.colonies || []).map(c => [c.id, c.sys])), fleetSys = new Map(s.fleets.map(f => [f.id, f.sys])), inSight = y => y !== null && y !== undefined && see.has(y);
    const out = { ...s, veil: 1, countries };
    out.leaders = s.leaders.filter(q => { const l = dim(q.c); return !l || (q.ruler ? l.gov >= 1 : q.cls === 'official' ? l.gov >= 2 : q.cls === 'commander' ? l.mil >= 2 : false); });
    out.fleets = s.fleets.filter(f => { const l = dim(f.c); return !l || l.mil >= 3 || (f.station && l.mil >= 1) || inSight(f.sys); }).map(f => { const l = dim(f.c); return l && l.mil < 2 && !f.station ? { ...f, comp: [], h: [], wp: undefined, cmd: undefined } : f; });
    if (s.armies) out.armies = s.armies.filter(a => { const l = dim(a.c); if (!l) return true; const t = String(a.at), i = +t.slice(1), y = t[0] === 'p' ? colSys.get(i) : fleetSys.get(i); return inSight(y) || (a.d ? l.eco >= 2 : l.mil >= 3); });
    if (s.colonies) out.colonies = s.colonies.map(x => { const l = dim(x.c); if (!l || l.eco >= 3) return x; const c = { ...x, up: {}, pr: {}, jobs: [] }; if (l.eco < 2) { Object.assign(c, { dist: [], zone: [], bld: [], str: [], sp: [], ext: [], stab: 0, crime: 0, am: 0, ho: 0, hap: null }); delete c.gov; } if (l.eco < 1) { c.pop = 0; c.des = ''; } return c; });
    if (Array.isArray(s.build)) out.build = s.build.filter(b => !dim(b.c));
    if (s.market) { const cut = m => (m ? Object.fromEntries(Object.entries(m).filter(([k]) => !dim(+k))) : m); out.market = { ...s.market, buy: cut(s.market.buy), sell: cut(s.market.sell), n: cut(s.market.n) }; }
    if (s.folk) { const hide = id => { const l = dim(id); return !!l && l.eco < 2; }, cut = m => (m ? Object.fromEntries(Object.entries(m).filter(([k]) => !hide(+k))) : m), own = new Map((s.colonies || []).map(c => [c.id, c.c])); out.folk = { ...s.folk, eth: cut(s.folk.eth), law: cut(s.folk.law), at: s.folk.at ? Object.fromEntries(Object.entries(s.folk.at).filter(([k]) => !hide(own.get(+k)))) : s.folk.at }; }
    out.systems = s.systems.map(y => { if (!y.un || !dim(y.o)) return y; const c = { ...y }; delete c.un; delete c.unn; return c; });
    // ideologies: the game keeps how much the player knows of each one (0 to 100; low from 10, medium from 40). Its own screens were not to hand, so the cut is this program's: under 10 an ideology is not shown at all, under 40 its tenets and the places it spreads from stay hidden. Another empire's strength and momentum need full intel, the ethics and factions of its pops the same economy intel as its species
    if (s.ideo) { const mine = s.ideo.of[me] || {}, kn = mine.k || {}, lv = new Map((s.ideas || []).map(q => [q.id, q.cust === me || q.by.includes(me) || mine.a === q.id ? 100 : kn[q.id] || 0])), ok = id => (lv.get(id) || 0) >= 10, hide = id => { const l = dim(id); return !!l && l.eco < 2; }, own = new Map((s.colonies || []).map(c => [c.id, c.c])), of = {};
      out.ideas = (s.ideas || []).filter(q => ok(q.id)).map(q => (lv.get(q.id) >= 40 ? q : { ...q, ten: [], em: [] }));
      for (const [k, o] of Object.entries(s.ideo.of)) { const l = dim(+k); of[k] = !l ? o : l.gov < 1 || (o.a !== undefined && !ok(o.a)) ? { x: 2 } : o.a !== undefined ? { a: o.a, x: 1 } : { x: 1 }; } // x: 1 the figures are hidden, 2 the official ideology itself is not known
      out.ideo = { ...s.ideo, of, sp: Object.fromEntries(Object.entries(s.ideo.sp || {}).filter(([k]) => !hide(+k))), col: Object.fromEntries(Object.entries(s.ideo.col || {}).filter(([k]) => !hide(own.get(+k)))) };
      out.systems = out.systems.map(y => { if (y.io === undefined && !y.iv) return y; const iv = (y.iv || []).filter(q => ok(q[0])); if ((y.io === undefined || ok(y.io)) && iv.length === (y.iv || []).length) return y; const c = { ...y }; if (c.io !== undefined && !ok(c.io)) delete c.io; if (iv.length) c.iv = iv; else delete c.iv; return c; });
      for (const k in countries) { const c = countries[k]; if ((c.fac || []).some(f => f.io !== undefined && !ok(f.io))) countries[k] = { ...c, fac: c.fac.map(f => { if (f.io === undefined || ok(f.io)) return f; const g = { ...f }; delete g.io; return g; }) }; } }
    if (s.battles) out.battles = s.battles.filter(b => b.a.c.includes(me) || b.d.c.includes(me) || inSight(colSys.get(b.at)));
    if (s.federations) out.federations = s.federations.map(f => (f.members.includes(me) || !f.members.some(dim) ? f : { ...f, laws: [], perks: [], envoys: {} }));
    if (s.wars) out.wars = s.wars.map(w => (w.att.includes(me) || w.def.includes(me) || !(w.bt || []).length ? w : { ...w, bt: [] }));
    return out;
  }
  return { SUBJ, WORD, NEED, UNKNOWN, cats, has, value, of, say, step, sees, sight, mask };
})();
if (typeof module !== 'undefined') module.exports = Intel;
