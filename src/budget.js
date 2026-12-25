// Shared arithmetic for the economy, planet and army views. Pure functions over a snapshot.
const Budget = (() => {
  // [key, name when the snapshot has no game text for it]
  const RES = [['energy', '에너지 크레딧'], ['minerals', '광물'], ['food', '식량'], ['consumer_goods', '소비재'], ['alloys', '합금'], ['trade', '무역'], ['unity', '통합'], ['influence', '영향력'], ['physics_research', '물리학 연구'], ['society_research', '사회학 연구'], ['engineering_research', '공학 연구'], ['volatile_motes', '불안정 분말'], ['exotic_gases', '외계 가스'], ['rare_crystals', '희귀 크리스탈'], ['sr_dark_matter', '암흑 물질'], ['sr_zro', '즈로'], ['sr_living_metal', '생체 금속'], ['nanites', '나노봇'], ['minor_artifacts', '골동품'], ['astral_threads', '아스트랄 섬유']];
  const NAME = Object.fromEntries(RES);
  const resName = (snap, k) => (snap.meta.res && snap.meta.res[k]) || NAME[k] || k;
  const research = k => /_research$/.test(k); // spent as it arrives, so its stock is not a treasury figure
  const has = snap => (snap.v || 1) >= 2; // records made before 0.2 lack planets, armies and budget lines

  const GROUPS = [
    ['행성 적자 보전', /^planet_resource_deficit$/],
    ['외교와 종속국', /_pacts$|^research_agreements$|^federation$|^country_federation|^rivalries$|^diplo|^subject|^guarantees$|^specialist_subject|^planet_(requisitioned|branch_office|overlord)|^envoy/],
    ['팝과 생활 수준', /^pop_category_|^planet_pops|^planet_livestock|^planet_purge/],
    ['행성 건물과 지구', /^planet_(buildings|districts|automated|deposits|holdings)|^colonies$|^deposit_|^hab_/],
    ['행성 직업', /^planet_/],
    ['우주 채굴과 연구', /^orbital_|^station_/],
    ['항성 기지', /^starbase|^sm_/],
    ['함선', /^ship/], ['지상군', /arm(y|ies)$/], ['지도자', /^leader_/],
    ['시행령과 이념', /edicts$|^adopted_ideology$/], ['무역 정책', /^trade_policy$/], ['거대 구조물', /^megastructures/], ['비상 기금', /^emergency_fund$/],
    ['제국 기본과 제도', /^country_|^pop_factions$|^relics$|^situations$/],
  ];
  const group = cat => { for (const [n, re] of GROUPS) if (re.test(cat)) return n; return '기타'; };

  function totals(econ) { // {res: [income, expenses]}
    const o = {}; for (const l of Object.values((econ && econ.lines) || {})) for (const i of [0, 1]) for (const [k, v] of Object.entries(l[i])) (o[k] || (o[k] = [0, 0]))[i] += v; return o;
  }
  function side(snap, econ, res, i) { // one resource, one side, folded into readable groups
    const g = new Map(); for (const [cat, l] of Object.entries((econ && econ.lines) || {})) { const v = l[i][res]; if (!v) continue; const n = group(cat); const e = g.get(n) || { n, v: 0, items: [] }; g.set(n, e); e.v += v; e.items.push([(snap.meta.cat && snap.meta.cat[cat]) || cat, v]); }
    const out = [...g.values()].sort((a, b) => b.v - a.v); out.forEach(e => e.items.sort((a, b) => b[1] - a[1])); return out;
  }
  const net = c => { const o = {}; for (const [k, v] of Object.entries(c.pr || {})) o[k] = v; for (const [k, v] of Object.entries(c.up || {})) o[k] = (o[k] || 0) - v; return o; };
  const add = (a, b) => { for (const k in b) a[k] = (a[k] || 0) + b[k]; return a; };
  function resources(snap, c) { // resources worth listing for a country, in a fixed order
    const e = c.econ; if (!e) return []; const on = k => Math.abs(e.net[k] || 0) >= .05 || (NAME[k] && e.stock[k] > 0); const known = RES.map(r => r[0]); return [...known.filter(on), ...Object.keys({ ...e.net, ...e.stock }).filter(k => !NAME[k] && on(k))];
  }
  const months = (stock, n) => (n < 0 && stock > 0 ? stock / -n : null);
  const lasts = m => (m === null ? '' : m >= 240 ? '20년 이상' : m >= 24 ? `약 ${Math.round(m / 12)}년` : m < 1 ? '한 달 미만' : `약 ${Math.round(m)}개월`);

  const zone = n => (/(구역|섹터|sector)$/i.test(n) ? n : n + ' 구역'); // players often type the word into the name themselves
  const zones = new WeakMap(); function sector(snap, c) { let m = zones.get(snap); if (!m) { m = new Map((snap.sectors || []).map(s => [s.id, zone(s.n)])); zones.set(snap, m); } return m.get(c.sec) || '변경 구역'; }
  function regions(snap, id) { // sectors first, then what lies outside them
    const cols = (snap.colonies || []).filter(c => c.c === id); const sys = new Map(snap.systems.map(s => [s.id, s])); const used = new Set();
    const make = (o, list, ys) => { const n = {}; list.forEach(c => add(n, net(c))); let mi = 0, re = 0, own = 0; for (const y of ys) { const s = sys.get(y); if (!s || s.o !== id) continue; own++; mi += s.mi || 0; re += s.re || 0; } return { ...o, cols: list, net: n, pop: list.reduce((a, c) => a + c.pop, 0), mi, re, sys: own }; };
    const out = (snap.sectors || []).filter(x => x.c === id).map(x => { x.sys.forEach(y => used.add(y)); return make({ id: x.id, n: x.n, core: x.core, cap: x.cap }, cols.filter(c => c.sec === x.id).sort((a, b) => (b.id === x.cap) - (a.id === x.cap) || b.pop - a.pop), x.sys); }).sort((a, b) => b.core - a.core || b.pop - a.pop);
    const rest = make({ id: null, n: '변경 구역', core: 0, cap: null }, cols.filter(c => c.sec === undefined).sort((a, b) => b.pop - a.pop), snap.systems.filter(s => s.o === id && !used.has(s.id)).map(s => s.id)); if (rest.sys || rest.cols.length) out.push(rest); return out;
  }
  const top = (o, n, sign) => Object.entries(o).filter(([, v]) => (sign > 0 ? v >= .5 : v <= -.5)).sort((a, b) => sign * (b[1] - a[1])).slice(0, n);

  function ground(snap, id) {
    const l = (snap.armies || []).filter(a => a.c === id); const sum = f => l.filter(f).reduce((o, a) => ({ n: o.n + a.n, hp: o.hp + a.hp, mx: o.mx + a.mx, mo: o.mo + a.mo, pw: o.pw + (a.pw || 0) }), { n: 0, hp: 0, mx: 0, mo: 0, pw: 0 });
    const types = new Map(); for (const a of l) { const e = types.get(a.t) || { t: a.t, d: a.d, n: 0, hp: 0, mx: 0, mo: 0, pw: 0 }; types.set(a.t, e); e.n += a.n; e.hp += a.hp; e.mx += a.mx; e.mo += a.mo; e.pw += a.pw || 0; }
    return { all: l, home: sum(a => a.d), strike: sum(a => !a.d), afloat: sum(a => a.at[0] === 'f'), types: [...types.values()].sort((a, b) => a.d - b.d || b.n - a.n) };
  }
  const garrison = (snap, col) => (snap.armies || []).filter(a => a.at === 'p' + col.id); // every army standing on the planet, whoever owns it
  return { RES, resName, research, has, group, totals, side, net, add, resources, months, lasts, zone, sector, regions, top, ground, garrison };
})();
if (typeof module !== 'undefined') module.exports = Budget;
