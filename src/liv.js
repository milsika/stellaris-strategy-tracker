// The mods of the Lively series, all by the maker of this program. Lively Space keeps a government, a budget and a guard on every colony, and Lively
// Politics keeps standings, medals and common works in the galactic community; both write them into the save as variables and flags. The others of the
// series change only how the game looks or how its empires decide and leave nothing behind but their name in the list of mods. This reads all of that
// and adds it up by empire; the screens are in lively.js.
const Liv = (() => {
  const NONE = 4294967295, arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]), obj = v => !!v && typeof v === 'object' && !Array.isArray(v), num = v => (typeof v === 'number' ? v : parseFloat(v) || 0), r1 = v => Math.round(v * 10) / 10;
  // names a mod of the series goes or went by; a save keeps the name of the day it was written
  const SERIES = [['space', '라이블리 스페이스', /^lively space/i], ['pol', '라이블리 폴리틱스', /^lively (politics|diplomacy|galactic community)/i], ['ai', '라이블리 AI 개선', /^(lively ai|logic & ai improvements|logic and ai improvements|\ub85c\uc9c1 \ubc0f ai)/i], ['milky', '라이블리 밀키웨이', /^(lively milky way|milky way reimagined|more system texture)/i], ['royal', '라이블리 로얄 UI', /^(lively royal ui|royal ui)/i], ['rmap', '라이블리 로얄 맵 UI', /^(lively royal map ui|royal map ui)/i]];
  const ETH = ['authoritarian', 'egalitarian', 'xenophobe', 'xenophile', 'militarist', 'pacifist', 'spiritualist', 'materialist', 'gestalt_consciousness'], SPORT = ['body', 'fleet', 'wits', 'arts'], METAL = ['gold', 'silver', 'bronze'];
  const FLEET = { lively_guard_fleet: 'guard', lively_platform_fleet: 'plat', lively_convoy_fleet: 'convoy', lively_local_fleet: 'local', lively_role_fleet: 'local', lively_port_fleet: 'port', lively_works_fleet: 'port' }, SECTOR = 'lively_civil_sector';
  const kind = f => { if (obj(f) && obj(f.flags)) for (const k in FLEET) if (f.flags[k] !== undefined) return FLEET[k]; return null; };

  // ---------- from the save
  function colony(p) {
    const v = p && p.variables; if (!obj(v) || v.lively_econ_level === undefined) return null; const g = k => num(v['lively_' + k]), i = k => Math.round(g(k)), l = {};
    l.g = [i('gov_type'), i('gov_state'), i('gov_seats'), i('gov_cycle'), i('gov_left'), i('gov_align'), i('gov_scope'), i('gov_participation')]; if (i('gov_form') === 2) l.ark = 1;
    l.r = [i('gov_ruling'), i('gov_second'), i('gov_third')].filter(Boolean); if (l.g[0] >= 6) l.dv = i('gov_deviancy'); else { l.sh = ETH.slice(0, 8).map(k => i('share_' + k)); l.al = i('eth_aligned_pct'); l.co = [i('center_coop'), i('center_stage')]; l.tn = [i('tension'), i('tension_band'), i('tension_rights'), i('tension_living'), i('tension_repr'), i('tension_forced'), i('tension_story')]; l.se = i('secession_stage'); }
    l.e = [i('econ_level'), i('prod'), i('cons'), i('net'), i('balance'), i('tax_paid'), Math.round(g('tax_month') * 100) / 100, i('budget_trade'), i('budget_defense'), i('port'), i('works'), i('customs'), i('freighter_bonus'), i('export_last'), i('import_last'), i('deficit_unmet'), i('supply_state')];
    if (g('convoy_kind') > 0 && g('convoy_serial') > 0) l.cv = [i('convoy_kind'), i('convoy_ships')]; l.d = [i('garrison_held'), ...[1, 2, 3, 4, 5].map(q => i('gd_' + q))]; if (g('guard_mob') > 0) l.mob = [i('guard_mob'), i('guard_mob_left'), i('guard_mob_stab')];
    if (v.lively_pir_risk !== undefined) l.risk = [r1(g('pir_risk')), i('pir_alert_here') ? Math.max(1, i('pir_band_here')) : 0]; l.v = [i('station_count'), i('station_cap'), i('ad_count'), i('ad_cap')]; return l;
  }
  function polity(c, member) {
    const v = obj(c.variables) ? c.variables : {}, f = obj(c.flags) ? c.flags : {}, has = k => f['galaff_' + k] !== undefined, g = k => num(v['galaff_' + k]); if (v.galaff_credit === undefined && !has('observer') && !has('expelled')) return null;
    const late = new Set(arr(obj(c.timed_modifier) && c.timed_modifier.items).map(x => obj(x) && String(x.modifier))), md = SPORT.map(s => METAL.findIndex(m => has(`medal_${m}_${s}`)) + 1), o = { st: has('expelled') ? 'out' : has('observer') ? 'watch' : member ? (late.has('galaff_probation') ? 'trial' : 'in') : 'no', cr: Math.round(g('credit')) };
    if (v.galaff_golds !== undefined) o.m = [g('golds'), g('silvers'), g('bronzes')]; if (md.some(Boolean)) o.md = md; if (v.galaff_skill_body !== undefined) o.sk = SPORT.map(s => Math.round(g('skill_' + s))); if (g('works_paid') > 0) o.pay = Math.round(g('works_paid')); if (g('works_months') > 0) o.mon = g('works_months');
    const mood = ['loyal', 'practical', 'ambitious', 'bitter'].find(k => has('mood_' + k)); if (mood) o.mood = mood; const main = SPORT.findIndex(k => has('main_' + k)); if (main >= 0) o.main = main;
    if (has('broke_promise')) o.broke = 1; if (has('chair')) o.chair = 1; return o;
  }
  const at = q => (obj(q) && q.type === 'country' && q.id !== undefined && q.id !== NONE ? +q.id : null);
  function works(sec, hub) { // what is going on in the community, by the same conditions as the mod's own summary
    const f = obj(sec.flags) ? sec.flags : {}, on = k => f['galaff_' + k] !== undefined, v = (hub && obj(hub.variables) && hub.variables) || {}, g = k => Math.round(num(v['galaff_' + k])), to = {}, o = {}; for (const q of arr(sec.saved_event_target)) if (obj(q) && /^galaff_/.test(q.name)) to[q.name.slice(7)] = at(q); const who = k => (to[k] === undefined ? null : to[k]);
    const kindOf = ['port', 'expedition', 'lanes'].find(k => on('works_' + k)); if (on('works_running')) o.works = { k: kindOf || '', pct: g('works_shown'), sum: g('works_sum'), goal: g('works_goal') };
    o.games = { st: on('games_open') ? 'open' : on('games_prep') ? 'prep' : on('games_postponed') ? 'off' : '', host: who('games_host'), won: who('victor'), gold: SPORT.map(k => who('gold_' + k)), n: g('teams') }; if (!o.games.st && o.games.won === null) delete o.games;
    if (on('expo_open') || on('expo_prep') || on('expo_postponed')) o.expo = { st: on('expo_open') ? 'open' : on('expo_prep') ? 'prep' : 'off', host: who('expo_host'), th: ['science', 'industry', 'culture', 'frontier'].find(k => on('theme_' + k)) || '', n: g('booths') };
    if (on('strike_open')) o.strike = [who('prey'), g('strike_points'), g('strike_need')]; if (on('case_live')) o.case = [who('plaintiff'), who('accused')]; if (on('plague_live')) o.plague = g('plague_count');
    if (on('jubilee_running')) o.goal = [['lore', 'trade', 'unity', 'peace'].find(k => on('goal_' + k)) || '', g('goal_done'), g('goal_wars'), g('goal_limit')]; const m = ['petition', 'observer', 'override', 'expel', 'answer', 'host', 'works', 'plea'].find(k => on('motion_' + k)); if (m) o.motion = [m, who(m === 'answer' ? 'opponent' : 'subject')]; return o;
  }
  // keep: the ids of the empires, members: the ids of the community's members, planet: colony id to the save's planet, fleetOwner: fleet id to its owner
  function read(sec, { T, keep, members, planet, fleetOwner }) {
    const mods = arr(sec.mods).map(String), on = SERIES.filter(q => mods.some(m => q[2].test(m.trim()))).map(q => q[0]), C = sec.country || {}, col = new Map(), land = {}, own = new Map(), pol = {}; let hub = null;
    for (const q of arr(sec.saved_event_target)) { const m = obj(q) && /^lively_civil_owner(\d+)$/.exec(q.name); if (m && at(q) !== null) own.set(+m[1], at(q)); }
    for (const [cid, p] of planet) { const l = colony(p); if (l) col.set(+cid, l); }
    for (const [id, c] of Object.entries(C)) { if (!obj(c)) continue; if (keep(+id)) { const o = polity(c, members.has(+id)); if (o) pol[id] = o; } else if (obj(c.variables) && c.variables.galaff_works_goal !== undefined || c.type === 'global_event') hub = hub || c; if (keep(+id) && obj(c.variables) && c.variables.lively_tax_total !== undefined) land[id] = { tax: r1(num(c.variables.lively_tax_total)), ...(num(c.variables.lively_state_escorts) ? { esc: num(c.variables.lively_state_escorts) } : {}) }; }
    for (const [fid, f] of Object.entries(sec.fleet || {})) { const k = kind(f); if (!k) continue; const s = fleetOwner.get(fid), o = own.get(+s); if (o === undefined) continue; const q = land[o] = land[o] || { tax: 0 }, e = q[k] = q[k] || [0, 0, 0]; e[0]++; e[1] += arr(f.ships).length; e[2] = Math.round(e[2] + num(f.military_power)); }
    const sp = col.size > 0, po = Object.keys(pol).length > 0; if (!on.length && !sp && !po) return null;
    return { col, own, land, pol, sum: { on, ...(sp ? { sp: 1, eth: ETH.map(k => T('ethic_' + k)) } : {}), ...(po ? { po: works(sec, hub) } : {}) } };
  }

  // ---------- in words
  const GOV = ['', '민주정', '과두정', '독재정', '제정', '기업', '군체 의식', '기계 지능'], FORM = { 1: ['단독 정부', '연립 정부', '분열'], 2: ['단일 파벌 주도', '파벌 연합', '교착'], 3: ['단일 지지 기반', '세력 제휴', '지지 기반 분열'], 5: ['단독 이사회', '연립 이사회', '분열'], 6: ['통합', '느슨함', '이탈 조짐'], 7: ['동기화', '지연', '이탈 조짐'] }; FORM[4] = FORM[3];
  const LEVEL = ['개척', '정착', '발전', '성장', '번영', '중심'], COOP = ['협력', '무난', '냉랭', '대립'], BAND = ['낮음', '보통', '높음', '심각'], AWAY = ['없음', '불만', '동요', '이탈 직전'], ALIGN = ['', '일치', '중립', '대립'], SCOPE = ['', '시민권자만', '영주권자 포함', '전체 주민'], SITE = ['없음', '건설 중', '가동'], MOB = ['', '요청', '협상 중', '동원 중', '귀환 중'];
  const FREIGHT = ['', '생체 금속', '나노봇', '암흑 물질', '즈로', '희귀 크리스탈', '외계 가스', '불안정 분말', '광물', '식량', '연료', '합금', '소비재', '공산품', '연구 자료'];
  const STAND = { in: '회원국', trial: '자격 심사 중', watch: '참관국', out: '제명됨', no: '비회원국' }, MOOD = { loyal: '충직', practical: '실리', ambitious: '야심', bitter: '원한' }, PLAY = ['신체', '함대 기동', '지략', '예술'], MEDAL = ['', '금', '은', '동'];
  const WORK = { port: '은하 자유 무역항', expedition: '심우주 공동 탐사', lanes: '은하 항로 정비', '': '공동 사업' }, THEME = { science: '과학', industry: '산업', culture: '문화', frontier: '개척', '': '' }, GOAL = { lore: '지식의 10년', trade: '열린 항로의 10년', unity: '문화의 10년', peace: '전쟁 없는 10년', '': '공동 목표' };
  const credit = v => (v >= 40 ? '신뢰받는 나라' : v >= 15 ? '믿을 만한 나라' : v <= -40 ? '신용을 잃은 나라' : v <= -15 ? '미덥지 않은 나라' : '보통');
  const name = id => (SERIES.find(x => x[0] === id) || [])[1] || '';
  const state = l => (l.g[1] ? (FORM[l.g[0]] || [])[l.g[1] - 1] || '' : l.g[0] >= 6 ? '측정 전' : '구성 전'), hive = l => l.g[0] >= 6;

  // what goes on in the community, a heading and a sentence for each: [heading, text, percentage of a bar, 1 when it is bad]. name writes a country, n a figure
  const STAGE = { open: '열리는 중', prep: '준비 중', off: '위기로 취소됨' }, MOTION = { petition: '침공 피해 청원', observer: '참관국 신청', override: '결의안에 대한 재의', expel: '제명', answer: '휴전 요구 답변', host: '개최국 투표', works: '공동 사업 투표', plea: '종속국의 청원' };
  function news(s, name, n) {
    const o = s.lively.po, l = [], add = (t, b, bar, bad) => l.push([t, b, bar, bad]), part = a => a.filter(Boolean).join(', '); if (!o) return l;
    if (o.motion) add('긴급 안건', `${MOTION[o.motion[0]]}${o.motion[1] !== null && !/^(host|works)$/.test(o.motion[0]) ? `: ${name(o.motion[1])}` : ''}`);
    if (o.works) add(`공동 사업: ${WORK[o.works.k]}`, `목표의 ${o.works.pct}%를 모았습니다. 모인 무역은 ${n(o.works.sum)}이고 목표는 ${n(o.works.goal)}입니다.`, o.works.pct);
    if (o.games) { const g = o.games; if (g.st) add('은하 대제전', `${STAGE[g.st]}${g.host !== null && g.st !== 'off' ? ` (개최국 ${name(g.host)}${g.n && g.st === 'open' ? `, 참가 ${g.n}개국` : ''})` : ''}`); if (g.won !== null) add('지난 은하 대제전', part([`종합 우승 ${name(g.won)}`, ...g.gold.map((x, i) => (x === null ? '' : `${PLAY[i]} 금메달 ${name(x)}`))])); }
    if (o.expo) add('은하 박람회', part([o.expo.st === 'off' ? STAGE.off : `${STAGE[o.expo.st]}${o.expo.host !== null ? ` (개최국 ${name(o.expo.host)})` : ''}`, THEME[o.expo.th] ? `주제는 ${THEME[o.expo.th]}` : '', o.expo.n && o.expo.st === 'open' ? `전시관 ${o.expo.n}곳` : '']));
    if (o.goal) { if (o.goal[0] === 'peace') add(`공동 목표: ${GOAL.peace}`, `회원국 사이에 새로 시작된 전쟁이 ${o.goal[2]}건입니다. 한도는 ${o.goal[3]}건입니다.`); else add(`공동 목표: ${GOAL[o.goal[0]]}`, `목표의 ${o.goal[1]}%를 이루었습니다.`, o.goal[1]); }
    if (o.strike) add('토벌대 소집', `상대는 ${name(o.strike[0])}, 모인 힘 ${o.strike[1]} (필요한 힘 ${o.strike[2]})`, o.strike[1] / Math.max(1, o.strike[2]) * 100); if (o.case) add('분쟁 조정', `${name(o.case[0])}의 제소, 상대는 ${name(o.case[1])}`); if (o.plague) add('역병', `${o.plague}개국에 퍼졌습니다.`, undefined, 1); return l;
  }

  // ---------- added up
  const has = s => !!(s && s.lively), space = s => has(s) && !!s.lively.sp, politics = s => has(s) && !!s.lively.po, cols = (s, c) => (s.colonies || []).filter(k => k.lv && k.c === c), memo = new WeakMap();
  function of(s, c) { // one empire
    let m = memo.get(s); if (!m) memo.set(s, m = new Map()); if (m.has(c)) return m.get(c); const l = cols(s, c), x = (s.countries[c] || {}).lv || {}, sum = f => l.reduce((a, k) => a + f(k.lv), 0), civ = l.filter(k => !hive(k.lv)), mean = f => (civ.length ? Math.round(civ.reduce((a, k) => a + f(k.lv), 0) / civ.length) : null), n = f => l.filter(k => f(k.lv)).length, f3 = k => x[k] || [0, 0, 0];
    const rule = new Map(); for (const k of civ) if (k.lv.g[1] && k.lv.r.length) rule.set(k.lv.r[0], (rule.get(k.lv.r[0]) || 0) + 1);
    const e = { l, n: l.length, civ: civ.length, formed: civ.filter(k => k.lv.g[1]).length, coop: mean(q => q.co[0]), tens: mean(q => q.tn[0]), align: mean(q => q.al), near: n(q => q.g[5] === 1), mid: n(q => q.g[5] === 2), far: n(q => q.g[5] === 3), split: n(q => q.g[1] === 3), hot: n(q => q.tn && q.tn[1] >= 2), away: n(q => q.se > 0), cold: n(q => q.co && q.co[1] >= 2), rule: [...rule].sort((a, b) => b[1] - a[1]), lvl: l.length ? sum(q => q.e[0]) / l.length : 0, prod: sum(q => q.e[1]), cons: sum(q => q.e[2]), net: sum(q => q.e[3]), bal: sum(q => q.e[4]), tax: sum(q => q.e[5]), month: r1(sum(q => q.e[6])), exp: sum(q => q.e[13]), imp: sum(q => q.e[14]), lack: n(q => q.e[15] > 0 || q.e[16] < 0), port: n(q => q.e[9] === 2), works: n(q => q.e[10] === 2), customs: n(q => q.e[11] > 0), held: sum(q => q.d[0]), mob: n(q => q.mob), stat: sum(q => q.v[0]), ads: sum(q => q.v[2]), guard: f3('guard'), plat: f3('plat'), convoy: f3('convoy'), local: f3('local') };
    m.set(c, e); return e;
  }
  return { SERIES, ETH, SECTOR, kind, read, GOV, LEVEL, COOP, BAND, AWAY, ALIGN, SCOPE, SITE, MOB, FREIGHT, STAND, MOOD, PLAY, MEDAL, WORK, THEME, GOAL, credit, name, state, hive, news, has, space, politics, cols, of };
})();
if (typeof module !== 'undefined') module.exports = Liv;
