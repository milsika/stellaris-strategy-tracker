// Other ways to colour the map: by standing with the player, by federation and vassal bloc, by fleet strength against ours,
// and by the ideology that leads in each system (the countries go grey and render.js lays the ideologies' areas over them).
// A two-sided scale (blue good or weak, red bad or strong) with grey in the middle; steps stay apart for colour-blind sight too.
// The two scales of the Lively series have sand in the middle instead: there grey already stands for the empires that have no figure.
const Shade = (() => {
  const MODES = { own: '나라마다 다른 색', apart: '이웃끼리 뚜렷한 색', rel: '우리와의 관계', bloc: '연방과 종속 관계', pow: '우리와 비교한 함대 전투력', ideo: '이념 영향권', tens: '행성 사회 긴장 (라이블리)', cred: '외교적 신용 (라이블리)' };
  const can = (s, k) => (k === 'tens' ? Liv.space(s) : k === 'cred' ? Liv.politics(s) : !!MODES[k]); // the last two only mean something in a save with these mods
  const TONE = { me: '#f2e4a6', b2: '#2f78ee', b1: '#9cc0ea', mid: '#767061', r1: '#e2a06c', r2: '#e5432f' }, SAND = '#e9e2b0', OFF = '#3b372d', PLAIN = '#625c4e';
  const PACT = /^(non_aggression_pledge|commercial_pact|research_agreement|migration_access|embassy)$/, COLD = /^(is_rival|is_ideological_rival|hostile|closed_borders)$/;
  const memo = new WeakMap();
  const REL = { me: ['우리', TONE.me], ally: ['동맹, 같은 연방, 종속 관계', TONE.b2], pact: ['조약을 맺은 나라', TONE.b1], none: ['특별한 관계 없음', TONE.mid], cold: ['경쟁, 적대, 국경 폐쇄', TONE.r1], war: ['교전 중', TONE.r2] };
  const POW = [[.5, '우리의 절반 아래', TONE.b2], [.8, '우리보다 약함', TONE.b1], [1.25, '우리와 비슷함', TONE.mid], [2, '우리보다 강함', TONE.r1], [Infinity, '우리의 2배 이상', TONE.r2]];

  // mean unrest on the planets of an empire, a step finer than the mod's own bands, and standing in the community by the mod's own words
  const UNREST = [[10, '10보다 낮음', TONE.b2], [20, '10 이상 (낮음)', TONE.b1], [40, '20 이상 (보통)', SAND], [60, '40 이상 (높음)', TONE.r1], [Infinity, '60 이상 (심각)', TONE.r2]], CREDIT = [[-39, TONE.r2], [-14, TONE.r1], [15, SAND], [40, TONE.b1], [Infinity, TONE.b2]];

  function standing(s, id) { // one word for how a country stands towards the player
    const me = s.meta.player; if (id === me) return 'me'; if (Route.foes(s, me).has(id)) return 'war'; if (Route.friends(s, me).has(id)) return 'ally';
    const f = [...(Prompt.relOf(s, me, id) || { f: [] }).f, ...(Prompt.relOf(s, id, me) || { f: [] }).f]; return f.some(x => COLD.test(x)) ? 'cold' : f.some(x => PACT.test(x)) ? 'pact' : 'none';
  }
  function blocs(s, pal) { // federations first, then an overlord with its subjects; everyone else stands alone
    const of = new Map(), l = []; for (const f of s.federations) { const lead = f.leader != null && f.members.includes(f.leader) ? f.leader : f.members[0]; const g = { n: f.name, lead, ids: new Set(f.members) }; l.push(g); f.members.forEach(m => of.set(m, g)); }
    for (const a of s.agreements) { let g = of.get(a.over); if (!g) { g = { n: `${(s.countries[a.over] || {}).name || '알 수 없는 나라'}와 종속국`, lead: a.over, ids: new Set([a.over]) }; l.push(g); of.set(a.over, g); } if (!of.has(a.sub)) { g.ids.add(a.sub); of.set(a.sub, g); } }
    return { of, l: l.filter(g => g.ids.size > 1).map(g => ({ ...g, tone: pal[g.lead] })), alone: Render.tone(TONE.mid) };
  }

  function make(s, pal, mode) {
    const out = {}, key = [], n = new Map(), put = (id, t, col, tone) => { out[id] = tone || Render.tone(col); if (s.countries[id].major && Nomad.holds(s.countries[id])) (n.get(t) || n.set(t, []).get(t)).push(id); };
    const all = Object.values(s.countries).filter(c => Nomad.holds(c) || pal[c.id]), minor = c => !c.major;
    if (mode === 'ideo') { for (const c of all) out[c.id] = Render.tone(minor(c) ? OFF : PLAIN); return { pal: out, key: [] }; }
    if (mode === 'rel') { for (const c of all) { if (minor(c)) { out[c.id] = Render.tone(OFF); continue; } const k = standing(s, c.id); put(c.id, k, REL[k][1]); } for (const k in REL) if (n.has(k)) key.push([REL[k][1], REL[k][0], n.get(k)]); }
    else if (mode === 'pow') { const mine = (s.countries[s.meta.player] || {}).mil || 0; for (const c of all) { if (minor(c)) { out[c.id] = Render.tone(OFF); continue; } if (c.id === s.meta.player) { put(c.id, 'me', TONE.me); continue; } const r = mine ? c.mil / mine : Infinity, i = POW.findIndex(q => r < q[0]); put(c.id, i < 0 ? 4 : i, POW[i < 0 ? 4 : i][2]); } if (n.has('me')) key.push([TONE.me, '우리', n.get('me')]); POW.forEach((q, i) => { if (n.has(i)) key.push([q[2], q[1], n.get(i)]); }); }
    else if (mode === 'tens') { for (const c of all) { const v = minor(c) ? null : Liv.of(s, c.id).tens; if (v === null) out[c.id] = Render.tone(minor(c) ? OFF : PLAIN); else { const i = UNREST.findIndex(q => v < q[0]); put(c.id, i, UNREST[i][2]); } } UNREST.forEach((q, i) => { if (n.has(i)) key.push([q[2], q[1], n.get(i)]); }); const no = all.filter(c => !minor(c) && Nomad.holds(c) && Liv.of(s, c.id).tens === null).map(c => c.id); if (no.length) key.push([PLAIN, '긴장을 재지 않는 나라', no]); }
    else if (mode === 'cred') { const no = []; for (const c of all) { if (minor(c)) { out[c.id] = Render.tone(OFF); continue; } if (!c.gp || c.gp.st === 'no') { out[c.id] = Render.tone(PLAIN); if (Nomad.holds(c)) no.push(c.id); continue; } const i = CREDIT.findIndex(q => c.gp.cr < q[0]); put(c.id, i, CREDIT[i][1]); } for (let i = CREDIT.length - 1; i >= 0; i--) if (n.has(i)) key.push([CREDIT[i][1], Liv.credit(s.countries[n.get(i)[0]].gp.cr), n.get(i)]); if (no.length) key.push([PLAIN, '비회원국', no]); }
    else { const b = blocs(s, pal); for (const c of all) { if (minor(c)) { out[c.id] = Render.tone(OFF); continue; } const g = b.l.find(q => q.ids.has(c.id)); if (g && g.tone) put(c.id, g, null, g.tone); else put(c.id, 'alone', TONE.mid); } b.l.filter(g => n.has(g)).sort((x, y) => n.get(y).length - n.get(x).length).forEach(g => key.push([g.tone.swatch, g.n, n.get(g), g.lead])); if (n.has('alone')) key.push([TONE.mid, '연방도 종속 관계도 없음', n.get('alone')]); }
    if (all.some(c => minor(c) && c.systems > 0)) key.push([OFF, 'NPC 세력', null]); return { pal: out, key };
  }
  // seen: only count countries the player may see; a bloc led by an unknown empire keeps its colour but loses its name
  // the ideologies of a record: a colour for each, kept through the campaign, and how many systems each leads among those the player may see
  function creed(s, seen, snaps) {
    const got = typeof Ideo !== 'undefined' && (Ideo.has(s) || s.systems.some(y => y.io !== undefined)); if (!got || !Ideo.list(s).length) return { tones: {}, key: [[OFF, got ? '이념이 없습니다' : '이 기록에는 이념 영향권 자료가 없습니다', null]] }; /* a record made before 1.8 lists the ideologies without saying where they reach */ const n = new Map(); let none = 0;
    for (const y of s.systems) { if (y.o !== null && seen && !seen(y.o)) continue; if (y.io === undefined) { if (y.o !== null) none++; } else n.set(y.io, (n.get(y.io) || 0) + 1); } const tones = {}, key = [];
    for (const q of Ideo.list(s)) tones[q.id] = Render.tone(Ideo.tone(snaps || [s], q.id)); for (const q of Ideo.list(s).filter(q => n.get(q.id)).sort((a, b) => n.get(b.id) - n.get(a.id))) key.push([tones[q.id].swatch, `${q.n}, 성계 ${n.get(q.id)}곳`, null]);
    if (none) key.push([PLAIN, `어느 이념도 닿지 않은 영토, 성계 ${none}곳`, null]); return { tones, key };
  }
  function get(s, pal, mode, seen, snaps) {
    if (!can(s, mode) || mode === 'own' || mode === 'apart') return { pal, key: [] }; let m = memo.get(s); if (!m || m.of !== pal) memo.set(s, m = { of: pal }); const r = m[mode] || (m[mode] = make(s, pal, mode));
    if (mode === 'ideo') { const n = (snaps || []).length, k = seen ? 'seen' : 'all'; if (!m.creed || m.creed.n !== n) m.creed = { n }; if (seen) m.creed.seen = creed(s, seen, snaps); else if (!m.creed.all) m.creed.all = creed(s, null, snaps); const c = m.creed[k]; return { pal: r.pal, key: c.key, creed: c.tones }; }
    return { pal: r.pal, key: r.key.map(([c, t, ids, lead]) => { const l = ids && (seen ? ids.filter(i => seen(i)) : ids); return [c, seen && lead !== undefined && !seen(lead) ? '만나지 못한 나라의 세력' : t, l && l.length]; }).filter(q => q[2] === null || q[2] > 0) };
  }
  return { MODES, TONE, can, standing, get };
})();
if (typeof module !== 'undefined') module.exports = Shade;
