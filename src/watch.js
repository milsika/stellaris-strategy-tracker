// What counts as worth telling the player. One place decides it for the notifications, the "변화" tab and the board; the player can change every line in the settings.
const Watch = (() => {
  // key: [event group, words before the number, words after it, first number, least, most, step, first level: 2 urgent | 1 worth a look]
  const RULES = {
    peril: ['war', '위기 세력이 우리 영토에서 항로', '번 안에 있을 때', 8, 1, 60, 1, 2],
    storm: ['land', '우주 폭풍이 우리 영토에 닿기까지', '개월 안일 때', 24, 1, 240, 1, 1],
    dry: ['eco', '적자인 자원이 앞으로', '개월 안에 바닥날 때', 24, 1, 240, 1, 2],
    tired: ['war', '우리 전쟁 피로도가', '% 이상일 때', 70, 5, 100, 5, 2],
    power: ['war', '사이가 나쁜 이웃의 함대가 우리의', '배 이상일 때', 1.5, .1, 50, .1, 1],
    near: ['war', '사이가 나쁜 나라가 국경에 보낸 함대가 우리 전투력의', '% 이상일 때', 6, 1, 200, 1, 1],
    yard: ['war', '사이가 나쁜 이웃이 짓고 있는 군함이', '척 이상일 때', 5, 1, 500, 1, 1],
    hull: ['mil', '함대의 남은 선체와 장갑이', '%보다 적을 때', 70, 5, 100, 5, 1],
    stab: ['col', '행성 안정도가', '보다 낮을 때', 40, 1, 100, 5, 1],
    crime: ['col', '행성 범죄가', ' 이상일 때', 50, 1, 100, 5, 1],
    am: ['col', '행성에 모자란 편의가', ' 이상일 때', 200, 1, 100000, 50, 1],
    loyal: ['dip', '종속국 충성도가', '보다 낮을 때', 0, -100, 100, 5, 1],
    stock: ['eco', '', '', 0, 0, 0, 0, 1], // its numbers are the player's own list of resources
  };
  // work left waiting: the kinds the board lists, each of which the player can switch off
  const MISS = { an: '조사하지 않은 이상 현상', sp: '시작하지 않은 특수 과제', dig: '발굴을 기다리는 유적지', rift: '탐사를 기다리는 아스트랄 균열', relic: '쓸 수 있는데 쓰지 않은 유물', fc: '담당자가 없는 첫 접촉', ship: '할 일이 없는 과학선과 건설선', ldr: '자리가 없는 지도자', un: '기지를 짓지 않은 자원 자리', perk: '고를 수 있는 승격 특전' };
  const start = () => ({ r: Object.fromEntries(Object.entries(RULES).map(([k, q]) => [k, { on: true, n: q[3], lv: q[7] }])), stock: [], g: {}, miss: {} });
  const clamp = (k, v) => { const q = RULES[k]; return Number.isFinite(v) ? Math.max(q[4], Math.min(q[5], v)) : q[3]; };
  function fill(x) { // stored choices over the first ones, whatever version wrote them
    const w = start(); if (!x) return w; for (const k in RULES) { const q = x.r && x.r[k]; if (q) w.r[k] = { on: q.on !== false, n: k === 'stock' ? 0 : clamp(k, +q.n), lv: q.lv === 2 ? 2 : 1 }; }
    if (Array.isArray(x.stock)) w.stock = x.stock.filter(q => q && typeof q.k === 'string' && Number.isFinite(+q.n)).slice(0, 20).map(q => ({ k: q.k, n: Math.max(0, +q.n) })); for (const k in x.g || {}) if (x.g[k] === false) w.g[k] = false; for (const k in MISS) if (x.miss && x.miss[k] === false) w.miss[k] = false; return w;
  }
  const FIRST = start();

  const left = f => (f && f.hp && f.hp[1] + f.hp[3] ? (f.hp[0] + f.hp[2]) / (f.hp[1] + f.hp[3]) : 1); // hull and armour still there
  const IS = { stab: (x, n) => x.stab < n, crime: (x, n) => x.crime >= n, am: (x, n) => x.am <= -n, hull: (x, n) => x.mp > 0 && left(x) < n / 100, loyal: (x, n) => x.loyal != null && x.loyal < n };
  const is = (w, k, x) => !!x && w.r[k].on && IS[k](x, w.r[k].n);
  const cold = r => !!r && (r.f.includes('is_rival') || r.f.includes('hostile') || r.op < -100);

  const homes = (s, id) => { const m = new Set(); for (const y of s.systems) if (y.o === id) { m.add(y.id); y.l.forEach(q => m.add(q)); } return m; };
  function guests(s, id, ok) { // foreign fleets inside our space or one jump away from it
    const home = homes(s, id), m = new Map(); for (const f of s.fleets) { if (f.station || f.tr || f.st === 'mia' || f.c === id || !home.has(f.sys) || !(f.mp > 0)) continue; const c = s.countries[f.c]; if (!c || !c.major || !ok(f.c)) continue; const e = m.get(f.c) || { mp: 0, n: 0, at: new Map() }; e.mp += f.mp; e.n++; e.at.set(f.sys, (e.at.get(f.sys) || 0) + f.mp); m.set(f.c, e); } return m;
  }
  const least = (w, me, war) => { const v = me.mil * w.r.near.n / 100; return war ? Math.max(500, v / 3) : Math.max(1000, v); }; // an enemy counts from a third of the line

  function money(s, id, w) { // resources that run out within the line, are gone already, or lie under an amount the player set
    const o = { dry: new Map(), out: new Map(), low: new Map() }, e = s.countries[id] && s.countries[id].econ; if (!e) return o;
    if (w.r.dry.on) for (const k of Budget.resources(s, s.countries[id])) { const st = e.stock[k], y = e.net[k] || 0; if (Budget.research(k) || st === undefined || y >= 0) continue; if (st <= 0) { o.out.set(k, y); continue; } const m = Budget.months(st, y); if (m !== null && m < w.r.dry.n) o.dry.set(k, m); }
    if (w.r.stock.on) for (const q of w.stock) if (e.stock[q.k] !== undefined && e.stock[q.k] < q.n) o.low.set(q.k, q.n); return o;
  }
  function stronger(s, id, ok, w) { // neighbours and enemies on bad terms whose fleets outweigh ours: {id: times}
    const o = new Map(), me = s.countries[id]; if (!me || !w.r.power.on) return o; const foes = Route.foes(s, id), pals = Route.friends(s, id), mine = Route.total(s, id);
    for (const c of new Set([...Prompt.borders(s, id).keys(), ...foes])) { const x = s.countries[c]; if (!x || !x.major || !ok(c) || pals.has(c)) continue; const war = foes.has(c); if (!war && (!cold(Prompt.relOf(s, id, c)) || (Kind.of(x.type) === 'fallen' && x.type !== 'awakened_fallen_empire'))) continue; const t = times(Route.total(s, c), mine); if (t >= w.r.power.n) o.set(c, t); } return o;
  }
  const times = (a, b) => Math.min(99, a / Math.max(1, b));
  const say = t => (t >= 99 ? '99배 이상' : t < .1 ? `${Math.round(t * 100) / 100}배` : t >= 10 ? `${Math.round(t)}배` : `${Math.round(t * 10) / 10}배`);
  const wars = (s, id) => s.wars.filter(q => q.att.includes(id) || q.def.includes(id)).map(q => ({ q, us: q.att.includes(id) ? q.aEx : q.dEx, them: q.att.includes(id) ? q.dEx : q.aEx }));

  // storms over our space, or on their way to it within the line: [{ q, now: [[system, days to leave]], next: [[system, days to reach]] }]
  function gales(s, id, ok, w) { return !w.r.storm.on ? [] : Storm.list(s).filter(q => !q.fade && (q.hit.includes(id) || (q.see || []).includes(id) || q.hit.some(ok))).map(q => ({ q, ...Storm.ahead(s, q, id) })).filter(x => x.now.length || x.next.length && x.next[0][1] <= w.r.storm.n * 30); }
  // the powers that threaten the galaxy, as far as they are near us: [{ t, r, lv }]
  function perils(s, id, ok, w) { if (!w.r.peril.on) return []; const pals = Route.friends(s, id); return Threat.list(s).filter(t => t.id !== id && ok(t.id) && !pals.has(t.id)).map(t => ({ t, r: Threat.reach(s, t, id), lv: t.k === 'awake' && !cold(Prompt.relOf(s, id, t.id)) ? 1 : w.r.peril.lv })).filter(x => x.r && (x.r.in > 0 || t1(x.t) && x.r.d <= w.r.peril.n)); }
  const t1 = t => t.mp >= 1; // bases alone do not come nearer

  // Everything that asks for the player's attention at one date: {lv: 2 | 1 | 0 room to use, to: tab, t: text}. Names are written as in Diff: {c12}, {s34}, {p56}.
  function now(s, id, ok = () => true, w = FIRST) {
    const E = [], me = s.countries[id]; if (!me) return E; const v = s.v || 1, add = (lv, to, t) => E.push({ lv, to, t }); const C = x => Render.compact(x), rn = k => Budget.resName(s, k), list = Diff.list, cc = i => `{c${i}}`, ss = i => `{s${i}}`, name = i => `{p${i}}`, pp = c => `${name(c.id)}(${Budget.sector(s, c)})`, by = i => (ok(i) && s.countries[i] ? cc(i) : '만나지 못한 나라'); const group = (l, f) => { const m = new Map(); l.forEach(x => { const k = f(x); (m.get(k) || m.set(k, []).get(k)).push(x); }); return m; };
    const own = v >= 2 ? s.colonies.filter(c => c.c === id) : [], fl = s.fleets.filter(f => f.c === id && !f.station && !f.tr), foes = Route.foes(s, id), sys = new Map(s.systems.map(y => [y.id, y])), one = f => f.name || '이름 없는 함대', mine = Route.total(s, id);

    const fight = fl.filter(f => f.st === 'fight'); if (fight.length) add(2, 'mil', `지금 전투 중인 함대: ${list(fight.map(f => one(f) + (sys.has(f.sys) ? ` ${ss(f.sys)}` : '')), 5, '개')}`);
    for (const [c, l] of group(s.systems.filter(y => y.o === id && y.occ !== undefined), y => y.occ)) add(2, 'world', `우리 성계 ${l.length}곳이 점령당해 있습니다(${by(c)}): ${list(l.map(y => ss(y.id)))}`);
    const lost = own.filter(c => c.ctl !== undefined); if (lost.length) add(2, 'col', `점령당한 행성: ${list(lost.map(c => `${pp(c)} 점령국 ${by(c.ctl)}`))}`);
    if (v >= 2) { const at = new Map(own.map(c => [c.id, c])), b = s.battles.filter(q => at.has(q.at)); if (b.length) add(2, 'mil', `지상전이 벌어지고 있는 행성: ${list(b.map(q => pp(at.get(q.at))))}`); }

    for (const { t, r, lv } of perils(s, id, ok, w)) add(r.in > 0 && t.k === 'crisis' ? 2 : lv, 'peril', r.in > 0 ? `${cc(t.id)}이(가) 우리 영토 안에 있습니다(전투력 ${C(r.in)}): ${list(r.l.filter(q => !q.d).map(q => ss(q.y)), 4)}` : r.d <= 1 ? `${cc(t.id)}이(가) 우리 영토와 맞닿아 있습니다(함대 전투력 ${C(t.mp)}). 먼저 닿는 성계: ${list(r.l.map(q => ss(q.y)), 3)}` : `${cc(t.id)}이(가) 우리 영토에서 항로 ${r.d}번 거리에 있습니다(함대 전투력 ${C(t.mp)}). 먼저 닿는 성계: ${list(r.l.map(q => ss(q.y)), 3)}`);
    for (const { q, now, next } of gales(s, id, ok, w)) add(w.r.storm.lv, 'storm', now.length ? `${q.n} "${Storm.full(q)}"이(가) 우리 성계 ${now.length}곳을 덮고 있습니다: ${list(now.map(x => ss(x[0])), 4)}` : `${q.n} "${Storm.full(q)}"이(가) 약 ${Stage.span(Math.max(1, Math.round(next[0][1] / 30)))} 뒤 우리 영토에 닿습니다: ${list(next.map(x => ss(x[0])), 4)}`);
    const m = money(s, id, w), net = k => { const x = me.econ.net[k]; return `월 ${few(x)}`; }; if (m.out.size) add(w.r.dry.lv, 'eco', `바닥났는데 아직 적자인 자원: ${[...m.out].map(([k]) => `${rn(k)}(${net(k)})`).join(', ')}`); if (m.dry.size) add(w.r.dry.lv, 'eco', `곧 바닥날 자원: ${[...m.dry].sort((a, b) => a[1] - b[1]).map(([k, t]) => `${rn(k)}(${net(k)}, ${Budget.lasts(t)} 남음)`).join(', ')}`);
    if (m.low.size) add(w.r.stock.lv, 'eco', `정해 둔 양보다 적은 자원: ${[...m.low].map(([k, n]) => `${rn(k)} ${C(me.econ.stock[k])}(기준 ${C(n)})`).join(', ')}`);
    for (const { q, us, them } of wars(s, id)) if (w.r.tired.on && us * 100 >= w.r.tired.n) add(w.r.tired.lv, 'world', `전쟁 피로도가 ${Math.round(us * 100)}%입니다(상대 ${Math.round(them * 100)}%): ${q.name}`);
    if (w.r.near.on) { const pals = Route.friends(s, id); for (const [c, e] of [...guests(s, id, ok)].sort((a, b) => b[1].mp - a[1].mp)) { const war = foes.has(c); if (pals.has(c) || !(war || cold(Prompt.relOf(s, id, c))) || e.mp < least(w, me, war)) continue; const top = [...e.at].sort((a, b) => b[1] - a[1]).map(x => x[0]); add(war ? 2 : w.r.near.lv, 'dip', `${war ? '교전 중인' : '사이가 나쁜'} ${cc(c)}의 함대 ${e.n}개(전투력 ${C(e.mp)})이(가) ${top.some(q => sys.get(q).o === id) ? '우리 영토 안' : '국경 바로 앞'}에 있습니다: ${list(top.map(ss), 4)}`); } }
    const big = [...stronger(s, id, ok, w)].sort((a, b) => b[1] - a[1]); if (big.length) add(w.r.power.lv, 'dip', `사이가 나쁘거나 교전 중인데 함대가 더 강한 나라: ${list(big.map(([c, t]) => (mine < 1 ? `${cc(c)} 전투력 ${C(Route.total(s, c))}` : `${cc(c)} 우리의 ${say(t)}`)), 5, '개국')}`);

    const hurt = fl.filter(f => is(w, 'hull', f)); if (hurt.length) add(w.r.hull.lv, 'mil', `크게 상한 함대(남은 선체와 장갑): ${list(hurt.sort((a, b) => left(a) - left(b)).map(f => `${one(f)} ${Math.round(left(f) * 100)}%`), 5, '개')}`); const mia = fl.filter(f => f.st === 'mia' && f.mp > 0); if (mia.length) add(1, 'mil', `임무 중 실종된 함대(시간이 지나면 돌아옴): ${list(mia.map(one), 5, '개')}`);
    const free = own.filter(c => c.ctl === undefined), bad = (k, t, f) => { const l = free.filter(c => is(w, k, c)); if (l.length) add(w.r[k].lv, 'col', `${t}${Lang.colon}${list(l.sort((a, b) => f(a) - f(b)).map(c => `${pp(c)} ${Math.abs(f(c)).toLocaleString('ko-KR')}`), 5)}`); }; bad('stab', '안정도가 낮은 행성', c => c.stab); bad('crime', '범죄가 심한 행성', c => -c.crime); bad('am', '편의가 많이 모자란 행성', c => c.am);
    const loose = me.subjects.map(i => s.countries[i]).filter(c => is(w, 'loyal', c)); if (loose.length) add(w.r.loyal.lv, 'dip', `충성도가 낮은 종속국: ${list(loose.sort((a, b) => a.loyal - b.loyal).map(c => `${cc(c.id)} ${c.loyal}`), 6, '개국')}`);
    const g = s.community, t = g && g.vote; if (t && t.n && g.members.includes(id) && !t.y.includes(id) && !t.x.includes(id)) add(1, 'gal', `표결 중인 "${t.n}"에 우리는 아직 입장이 없습니다(찬성 ${t.y.length}개국, 반대 ${t.x.length}개국).`);
    if (me.sbCap && me.sbUsed > me.sbCap) add(1, 'mil', `항성 기지가 한도보다 ${me.sbUsed - me.sbCap}개 많아 유지비가 더 듭니다(${me.sbUsed}/${me.sbCap}).`);

    if (mine < 1 && Nomad.lives(me)) add(1, 'mil', '움직이는 군함이 하나도 없습니다.');

    // nothing wrong, but something is left unused
    if (me.sbCap > me.sbUsed) add(0, 'mil', `전초 기지를 ${me.sbCap - me.sbUsed}곳 더 항성 기지로 올릴 수 있습니다(${me.sbUsed}/${me.sbCap}).`);
    if (v >= 2 && own.some(c => c.gov)) { const l = (s.sectors || []).filter(q => q.c === id && own.some(c => c.sec === q.id) && !own.some(c => c.sec === q.id && c.gov)); if (l.length) add(0, 'col', `총독이 없는 구역: ${list(l.map(q => Budget.zone(q.n)))}`); }
    if (me.research.length && me.research.length < 3) add(0, 'emp', `연구 분야 셋 가운데 ${3 - me.research.length}곳이 비어 있습니다.`);
    const thin = fl.filter(f => f.want > f.ships); if (thin.length) add(0, 'mil', `편제보다 함선이 모자란 함대: ${list(thin.sort((a, b) => b.want - b.ships - a.want + a.ships).map(f => `${one(f)} ${f.want - f.ships}척`), 5, '개')}`);
    // work left waiting: nobody has been sent, or nothing has been chosen
    const td = me.td || {}, miss = (k, to, t) => { if (!(w.miss && w.miss[k] === false)) E.push({ lv: 0, to, t, miss: k }); }, at = i => (i === null || i === undefined ? '' : ` ${ss(i)}`);
    if (td.an) miss('an', 'tech', `조사하지 않은 이상 현상 ${td.an.length}곳: ${list(td.an.map(([y, n, k]) => `${n}${k ? Lang.aside(k) : ''}${at(y)}`), 5)}`);
    if (td.sp) miss('sp', 'tech', `시작하지 않은 특수 과제 ${td.sp.length}건: ${list(td.sp.map(([y, n, d]) => `${n || '이름 없는 과제'}${at(y)}${d ? `(기한 ${d}일)` : ''}`), 5, '건')}`);
    if (td.dig) miss('dig', 'quest', `발굴을 기다리는 유적지 ${td.dig.length}곳: ${list(td.dig.map(([y, n, ch, far]) => { const note = [ch ? `${ch}장까지 마침` : '', far ? '주인 없는 성계' : ''].filter(Boolean).join(', '); return `${n}${at(y)}${note ? Lang.aside(note) : ''}`; }), 5)}`);
    if (td.rift) miss('rift', 'quest', `탐사를 기다리는 아스트랄 균열 ${td.rift.length}곳:${list(td.rift.map(([y]) => at(y)), 5)}`);
    { const r = me.rl || {}, l = r.cd > 0 || typeof Fx === 'undefined' ? [] : (r.l || []).filter(([k]) => (Fx.of('relic', k) || {}).d); if (l.length) miss('relic', 'vault', `지금 쓸 수 있는 유물: ${list(l.map(q => q[1]), 5, '개')}`); }
    if (td.fc) miss('fc', 'dip', `담당자가 없는 첫 접촉 ${td.fc.length}건: ${list(td.fc.map(([y, n]) => `${n}${at(y)}`), 5, '건')}`);
    if (td.sci) miss('ship', 'tech', `할 일이 없는 과학선 ${td.sci.length}척: ${list(td.sci.map(([n, y, bare]) => `${n}${at(y)}${bare ? '(과학자 없음)' : ''}`), 5, '척')}`);
    if (td.con) miss('ship', 'build', `할 일이 없는 건설선 ${td.con.length}척: ${list(td.con.map(([n, y]) => `${n}${at(y)}`), 5, '척')}`);
    { const l = (s.leaders || []).filter(q => q.c === id && q.free); if (l.length) miss('ldr', 'lead', `자리가 없는 지도자 ${l.length}명: ${list(l.map(q => `${q.name}(${q.clsName} ${q.lvl}레벨)`), 6, '명')}`); }
    { const l = s.systems.filter(y => y.o === id && y.un && y.occ === undefined); if (l.length) { const tot = {}; let n = 0; for (const y of l) { n += y.unn; for (const k in y.un) tot[k] = (tot[k] || 0) + y.un[k]; } const top = [...l].sort((a, b) => b.unn - a.unn);
      miss('un', 'grow', `기지를 짓지 않은 자원 자리가 성계 ${l.length}곳에 ${n}곳 있습니다(${Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, x]) => `${rn(k)} +${x}`).join(', ')}). 많이 남은 곳: ${list(top.map(y => `${ss(y.id)} ${y.unn}곳`), 4)}`); } }
    if (td.perk) miss('perk', 'emp', `고를 수 있는 승격 특전이 ${td.perk}개 있습니다.`);
    // warships a neighbour on bad terms is building
    if (w.r.yard.on && s.build) { const pals = Route.friends(s, id), n = new Map(); for (const b of s.build) if (b.war && b.c !== id) n.set(b.c, (n.get(b.c) || 0) + 1); const near = new Set([...Prompt.borders(s, id).keys(), ...foes]), l = [...n].filter(([c, k]) => k >= w.r.yard.n && near.has(c) && ok(c) && !pals.has(c) && (foes.has(c) || cold(Prompt.relOf(s, id, c)))).sort((a, b) => b[1] - a[1]);
      if (l.length) add(w.r.yard.lv, 'build', `사이가 나쁜 이웃이 군함을 많이 짓고 있습니다: ${list(l.map(([c, k]) => `${cc(c)} ${k}척`), 5, '개국')}`); }
    return E.map((e, i) => ({ ...e, i })).sort((a, b) => b.lv - a.lv || a.i - b.i);
  }
  const few = x => (Math.abs(x) < 100 ? String(Math.round(x * 10) / 10) : Render.compact(x));
  return { RULES, MISS, FIRST, start, fill, clamp, is, left, cold, guests, least, money, stronger, times, say, wars, gales, perils, now };
})();
if (typeof module !== 'undefined') module.exports = Watch;
