// Rankings across the whole galaxy: every empire's planets, sectors, fleets, starbases and armies in one list, and the blocs that federations and overlords form.
// The same lists stand behind the kinds of the "순위" tab and behind "모든 나라 비교" on the planet and military tabs.
// A bloc: empires tied together by a federation or by overlord and subject. Every empire stands in exactly one. nat = the empires to count,
// nm = id to name, key = what to sort by. The prompt uses the same list.
const Blocs = (s, nat, nm, key = 'mil') => {
  const by = new Map(nat.map(c => [c.id, c])), par = new Map(nat.map(c => [c.id, c.id])), me = s.meta.player;
  const find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; }, join = (a, b) => { if (by.has(a) && by.has(b)) par.set(find(a), find(b)); };
  const feds = (s.federations || []).map(f => ({ f, m: f.members.filter(x => by.has(x)) })).filter(q => q.m.length); for (const q of feds) for (const x of q.m) join(q.m[0], x); const subs = (s.agreements || []).filter(a => by.has(a.over) && by.has(a.sub)); for (const a of subs) join(a.over, a.sub);
  const g = new Map(); for (const c of nat) { const r = find(c.id); (g.get(r) || g.set(r, []).get(r)).push(c); }
  return [...g.values()].map(m => { const ids = new Set(m.map(c => c.id)), fl = feds.filter(q => ids.has(q.m[0])), under = new Set(subs.filter(a => ids.has(a.sub)).map(a => a.sub)), top = m.filter(c => !under.has(c.id)).sort((a, b) => b.mil - a.mil)[0] || m[0], inFed = new Set(fl.flatMap(q => q.m)), out = m.filter(c => !inFed.has(c.id)).length;
    const name = fl.length ? fl.map(q => q.f.name).join(', ') : m.length > 1 ? `${nm(top.id)} 진영` : nm(top.id), kind = fl.length ? (out ? `연방, 종속국 ${out}개국 포함` : `${''}연방`) : '종속 관계'; // the empty slot: its own line in the translation table, one federation and not the tab's name
    const sum = k => m.reduce((a, c) => a + (c[k] || 0), 0); return { m: [...m].sort((a, b) => (b.id === top.id) - (a.id === top.id) || b.mil - a.mil), top, name, kind, mil: sum('mil'), eco: sum('eco'), systems: sum('systems'), pops: sum('pops'), guess: m.some(c => c.est), mine: ids.has(me) }; }).sort((a, b) => b[key] - a[key] || b.mil - a.mil);
};

const Tops = H => {
  const { S, cur, esc, N, C, signed1, link, nm, dot, sw, place, planet, visible, counted, STATE, LEVEL, OLD } = H;
  S.tops = { kind: 'nation', set: 'base', col: 'planet', p: 'pop', z: 'pop', b: 'mil', all: {} };
  const KIND = [['nation', `${''}나라`], ['bloc', '진영'], ['planet', '행성'], ['sector', `${''}구역`], ['fleet', '함대'], ['base', '방어 시설'], ['army', '지상군'], ['force', '군사력'], ['hull', '함급']]; // the empty slot gives these two their own line in the translation table: elsewhere the same words stand for one empire, one sector
  const SETS = [['base', '힘'], ['grow', '규모와 발전'], ['war', '군사']], SCI = ['physics_research', 'society_research', 'engineering_research'];
  const nations = s => Object.values(s.countries).filter(c => c.major && Nomad.lives(c) && visible(c.id) && counted(c));
  const hid = (s, c, need) => !!(s.veil && c && c.lvl && !Intel.sees(c, need)); // with "only what the game shows" on, the game would not tell us this about that empire
  const who = (id, more) => `<span class="nb"><span class="nw">${dot(id)}&nbsp;</span>${H.flow(id)}${more ? ',' : ''}</span>`; // the comma rides inside so that it never starts a line
  const cut = (k, l, n) => (S.tops.all[k] ? l : l.slice(0, n));
  const more = (k, l, n) => (l.length <= n ? '' : `<p class="sm">${S.tops.all[k] ? `<button class="link" data-tall="${k}" data-on="">위에서 ${n}개까지만 보기</button>` : `<button class="link" data-tall="${k}" data-on="1">나머지 ${N(l.length - n)}개도 모두 보기</button>`}</p>`);
  const pick = (id, keys, now) => `<div class="row" style="margin:12px 0 4px"><label for="${id}">순위 기준</label><select id="${id}">${keys.map(([k, t]) => `<option value="${esc(k)}" ${k === now ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
  const shutNote = (shut, what) => (shut.length ? `<p class="sm mut">게임에서 ${what} 볼 수 없는 나라 ${shut.length}개는 뺐습니다.</p>` : '');
  const bar = (v, mx, col) => `<div class="bar"><i style="width:${Math.max(.6, Math.abs(v) / mx * 100)}%;background:${col}"></i></div>`;
  const row = (c, i) => `<tr data-c="${c.id}" class="${c.player ? 'me' : ''}"><td><span class="nm">${dot(c.id)}<span title="${esc(nm(c.id))}">${i + 1}. ${esc(nm(c.id))}</span></span></td>`;
  const ours = (l, own, name, what) => { const m = l.map((q, i) => (own(q) ? i : -1)).filter(i => i >= 0); return m.length ? `<p class="sm">${what} ${m.length}개이고, 가장 높은 것은 ${m[0] + 1}위인 ${esc(name(l[m[0]]))}입니다. 10위 안에는 ${m.filter(i => i < 10).length}개가 들었습니다.</p>` : ''; };

  // moving warfleets and stations of every empire, counted once for the tables that compare empires
  function navy(s) {
    const m = new Map(), at = id => m.get(id) || m.set(id, { n: 0, ships: 0, mp: 0, top: 0, st: 0, sp: 0, stop: 0 }).get(id);
    for (const f of s.fleets) { if (f.tr) continue; const e = at(f.c); if (f.station) { e.st++; e.sp += f.mp; e.stop = Math.max(e.stop, f.mp); } else { e.n++; e.ships += f.ships || 0; e.mp += f.mp; e.top = Math.max(e.top, f.mp); } }
    return m;
  }

  function planets(s) {
    if (!Budget.has(s)) return OLD; const o = S.tops, nat = nations(s), by = new Map(nat.map(c => [c.id, c])), all = (s.colonies || []).filter(x => by.has(x.c)), nets = new Map(all.map(x => [x.id, Budget.net(x)]));
    const res = Budget.RES.map(r => r[0]).filter(k => all.some(x => Math.abs(nets.get(x.id)[k] || 0) >= .05)), keys = [['pop', '팝'], ['stab', '안정도'], ['size', '행성 크기'], ...res.map(k => [k, `${Budget.resName(s, k)} 한 달 수지`])]; if (!keys.some(q => q[0] === o.p)) o.p = 'pop';
    const K = o.p, plain = K === 'pop' || K === 'stab', need = K === 'stab' ? 'eco2' : K === 'pop' || K === 'size' ? 'eco1' : 'eco3', shut = nat.filter(c => hid(s, c, need)), no = new Set(shut.map(c => c.id)), me = s.meta.player;
    const val = x => (K === 'pop' ? x.pop : K === 'stab' ? x.stab : K === 'size' ? x.size || 0 : nets.get(x.id)[K] || 0), l = all.filter(x => !no.has(x.c)).map(x => [x, val(x)]).sort((a, b) => b[1] - a[1] || b[0].pop - a[0].pop), mx = Math.max(1, ...l.map(q => Math.abs(q[1])));
    return `${pick('tpP', keys, K)}<h3>모든 나라의 식민지 ${N(l.length)}곳</h3>${ours(l, q => q[0].c === me, q => q[0].n, '우리 행성은')}<table class="tp"><thead><tr><th>행성</th><th>팝</th><th>안정도</th>${plain ? '' : `<th>${K === 'size' ? '크기' : '한 달 수지'}</th>`}</tr></thead><tbody>${cut('planet', l, 100).map(([x, v], i) => `<tr class="${x.c === me ? 'me' : ''}"><td>${i + 1}. ${planet(x)}<div class="mut sm">${who(x.c, 1)} ${esc(Budget.sector(s, x))}${x.des ? `, ${esc(x.des)}` : ''}</div>${bar(v, mx, v < 0 ? 'var(--alert)' : sw(x.c))}</td><td>${C(x.pop)}</td><td>${hid(s, by.get(x.c), 'eco2') ? '' : x.stab}</td>${plain ? '' : `<td>${K === 'size' ? N(v) : signed1(v)}</td>`}</tr>`).join('')}</tbody></table>${more('planet', l, 100)}${shutNote(shut, '행성 사정을')}<p class="sm mut">행성을 누르면 그 행성의 생산과 건물로 들어갑니다. 수지는 행성의 생산에서 소비를 뺀 한 달 값입니다.</p>`;
  }

  function sectors(s) {
    if (!Budget.has(s)) return OLD; const o = S.tops, nat = nations(s), rows = nat.flatMap(c => Budget.regions(s, c.id).map(r => ({ c, r })));
    const res = Budget.RES.map(r => r[0]).filter(k => rows.some(q => Math.abs(q.r.net[k] || 0) >= .05)), keys = [['pop', '팝'], ['cols', '식민지 수'], ['sys', '성계 수'], ...res.map(k => [k, `${Budget.resName(s, k)} 한 달 수지`])]; if (!keys.some(q => q[0] === o.z)) o.z = 'pop';
    const K = o.z, plain = K === 'pop' || K === 'cols' || K === 'sys', need = plain ? 'eco1' : 'eco3', shut = nat.filter(c => hid(s, c, need)), no = new Set(shut.map(c => c.id)), me = s.meta.player;
    const val = q => (K === 'pop' ? q.r.pop : K === 'cols' ? q.r.cols.length : K === 'sys' ? q.r.sys : q.r.net[K] || 0), l = rows.filter(q => !no.has(q.c.id) && (K === 'sys' || q.r.cols.length)).map(q => [q, val(q)]).sort((a, b) => b[1] - a[1] || b[0].r.pop - a[0].r.pop), mx = Math.max(1, ...l.map(q => Math.abs(q[1])));
    return `${pick('tpZ', keys, K)}<h3>모든 나라의 구역 ${N(l.length)}곳</h3>${ours(l, q => q[0].c.id === me, q => Budget.zone(q[0].r.n), '우리 구역은')}<table class="tp"><thead><tr><th>구역</th><th>성계</th><th>식민지</th><th>팝</th>${plain ? '' : '<th>한 달 수지</th>'}</tr></thead><tbody>${cut('sector', l, 100).map(([{ c, r }, v], i) => `<tr class="${c.id === me ? 'me' : ''}"><td>${i + 1}. <button class="link" data-tsec="${c.id}">${esc(Budget.zone(r.n))}</button>${r.core ? ' <span class="mut sm">중심 구역</span>' : ''}<div class="mut sm">${who(c.id, r.cols.length)}${r.cols.length ? ` ${planet(r.cols[0])}${r.cols.length > 1 ? ` 외 ${r.cols.length - 1}곳` : ''}` : ''}</div>${bar(v, mx, v < 0 ? 'var(--alert)' : sw(c.id))}</td><td>${N(r.sys)}</td><td>${N(r.cols.length)}</td><td>${C(r.pop)}</td>${plain ? '' : `<td>${signed1(v)}</td>`}</tr>`).join('')}</tbody></table>${more('sector', l, 100)}${shutNote(shut, '행성 사정을')}<p class="sm mut">구역을 누르면 그 나라의 구역별 행성 목록으로 들어갑니다. 구역의 수지는 소속 행성을 더한 값이고, 구역에 들지 않은 행성은 "변경 구역"으로 묶었습니다.</p>`;
  }

  function fleets(s) {
    const nat = nations(s), by = new Map(nat.map(c => [c.id, c])), npc = S.show.inRank ? Kind.npcs(s).filter(q => visible(q.id) && H.npcOn(q)) : [], nk = new Map(npc.map(q => [q.id, q.k])), me = s.meta.player;
    const l = s.fleets.filter(f => !f.station && !f.tr && (by.has(f.c) || nk.has(f.c))).sort((a, b) => b.mp - a.mp), mx = Math.max(1, l.length ? l[0].mp : 1), sum = navy(s);
    const owner = (f, more) => (nk.has(f.c) ? `<span class="nb"><i class="dia" style="background:${Render.NPC[nk.get(f.c)]}"></i> ${esc(nm(f.c))} <span class="mut">(${Kind.NAME[nk.get(f.c)]})</span>${more ? ',' : ''}</span>` : who(f.c, more));
    const shut = nat.filter(c => hid(s, c, 'mil3')), tl = nat.filter(c => !hid(s, c, 'mil3') && sum.has(c.id) && sum.get(c.id).n).sort((a, b) => sum.get(b.id).mp - sum.get(a.id).mp);
    return `<h3>가장 강한 함대 ${N(l.length)}개</h3>${H.rankChips()}${ours(l, f => f.c === me, f => f.name || '이름 없는 함대', '우리 함대는')}${l.length ? `<table class="tp"><thead><tr><th>함대</th><th>함선</th><th>전투력</th></tr></thead><tbody>${cut('fleet', l, 50).map((f, i) => `<tr class="${f.c === me ? 'me' : ''}"><td>${i + 1}. <b>${esc(f.name || '이름 없는 함대')}</b>${STATE[f.st] ? ` <span class="${f.st === 'mia' || f.st === 'fight' ? 'neg' : 'mut'} sm">${STATE[f.st]}</span>` : ''}<div class="mut sm">${(q => `${owner(f, q.length)} ${q.join(', ')}`)([f.sys !== null && place(f.sys) ? '위치: ' + place(f.sys) : '', f.cmd ? `사령관: ${esc(f.cmd.n)} (${f.cmd.l}레벨)` : ''].filter(Boolean))}</div>${f.comp && f.comp.length ? `<div class="sm">${esc(f.comp.map(([k, v]) => `${k} ${v}척`).join(', '))}</div>` : ''}${bar(f.mp, mx, nk.has(f.c) ? Render.NPC[nk.get(f.c)] : sw(f.c))}</td><td>${N(f.ships || 0)}</td><td>${f.mp ? C(f.mp) : ''}</td></tr>`).join('')}</tbody></table>${more('fleet', l, 50)}` : '<p class="mut">움직이는 군함이 없습니다.</p>'}${s.veil ? '<p class="sm mut">게임에서 보이는 함대만 나옵니다. 군사 정보가 "높음"인 나라는 모든 함대가, 그 밖의 나라는 우리 시야에 든 함대만 보입니다.</p>' : ''}
      ${tl.length ? `<h3>나라별 함대</h3><table class="tight"><thead><tr><th>나라</th><th>함대</th><th>군함</th><th>합계 전투력</th><th>가장 강한 함대</th><th class="x1">함대당 평균</th></tr></thead><tbody>${tl.map((c, i) => { const e = sum.get(c.id); return `${row(c, i)}<td>${N(e.n)}</td><td>${N(e.ships)}</td><td>${C(e.mp)}</td><td>${C(e.top)}</td><td class="x1">${C(e.mp / e.n)}</td></tr>`; }).join('')}</tbody></table>${shutNote(shut, '함대 전체를')}<p class="sm mut">움직이는 군함만 셌고 수송선과 항성 기지는 뺐습니다. 나라를 누르면 그 나라의 제국 화면으로 갑니다.</p>` : ''}`;
  }

  function bases(s) {
    const nat = nations(s), by = new Map(nat.map(c => [c.id, c])), sys = new Map(s.systems.map(y => [y.id, y])), me = s.meta.player, sum = navy(s);
    const l = s.fleets.filter(f => f.station && f.sys !== null && f.mp > 0 && by.has(f.c)).sort((a, b) => b.mp - a.mp), mx = Math.max(1, l.length ? l[0].mp : 1), lv = f => { const y = sys.get(f.sys); return y && y.o === f.c && y.sb ? LEVEL[y.sb] || '' : ''; }, same = new Map(); for (const f of l) same.set(f.sys, (same.get(f.sys) || 0) + 1);
    const shut = nat.filter(c => hid(s, c, 'mil1')), tl = nat.filter(c => !hid(s, c, 'mil1') && sum.has(c.id) && sum.get(c.id).st).sort((a, b) => sum.get(b.id).sp - sum.get(a.id).sp);
    return `<h3>가장 강한 방어 시설 ${N(l.length)}곳</h3>${H.fallenBox()}${l.length ? `<table class="tp"><thead><tr><th>성계</th><th>단계</th><th>기지와 플랫폼</th><th>전투력</th></tr></thead><tbody>${cut('base', l, 50).map((f, i) => `<tr class="${f.c === me ? 'me' : ''}"><td>${i + 1}. ${place(f.sys) || esc(f.name || '')}<div class="mut sm">${who(f.c, same.get(f.sys) > 1)}${same.get(f.sys) > 1 ? ` 이 성계의 시설 ${same.get(f.sys)}곳 가운데 하나` : ''}</div>${f.h && f.h.length > 1 ? `<div class="sm">${esc(Force.made(f).join(', '))}</div>` : ''}${bar(f.mp, mx, sw(f.c))}</td><td>${lv(f)}</td><td>${f.ships ? N(f.ships) : ''}</td><td>${C(f.mp)}</td></tr>`).join('')}</tbody></table>${more('base', l, 50)}` : '<p class="mut">전투력이 있는 항성 기지가 없습니다.</p>'}
      ${tl.length && Force.has(s) ? `<h3>나라별 방어 시설</h3>${H.might().forts(s, tl)}${shutNote(shut, '방어 시설을')}<p class="sm mut">전투력은 항성 기지에 딸린 방어 플랫폼과 이온 캐논까지 합친 값입니다. 기지 수용력에는 전초 기지가 들어가지 않습니다. 나라를 누르면 그 나라의 방어 시설로 들어갑니다.</p>` : tl.length ? `<h3>나라별 방어 시설</h3><table class="tight"><thead><tr><th>나라</th><th>항성 기지</th><th>무장한 시설</th><th>합계 전투력</th><th>가장 강한 시설</th></tr></thead><tbody>${tl.map((c, i) => { const e = sum.get(c.id); return `${row(c, i)}<td>${c.sbCap ? `${c.sbUsed}/${c.sbCap}` : N(c.sbUsed || 0)}</td><td>${N(e.st)}</td><td>${C(e.sp)}</td><td>${C(e.stop)}</td></tr>`; }).join('')}</tbody></table>${shutNote(shut, '방어 시설을')}<p class="sm mut">전투력은 항성 기지에 딸린 방어 플랫폼까지 합친 값입니다. "기지와 플랫폼"은 그 시설을 이루는 기지와 방어 플랫폼의 수입니다. 성계를 누르면 지도가 그곳으로 갑니다.</p>` : ''}`;
  }

  function armies(s) {
    if (!Budget.has(s)) return OLD; const nat = nations(s), by = new Map(nat.map(c => [c.id, c])), shut = nat.filter(c => hid(s, c, 'mil3')), me = s.meta.player;
    const l = nat.filter(c => !hid(s, c, 'mil3')).map(c => [c, Budget.ground(s, c.id)]).filter(q => q[1].all.length), ao = S.tops.a || (Force.has(s) ? 'pw' : 'strike'), av = { pw: q => q[1].strike.pw + q[1].home.pw, strike: q => q[1].strike.n, home: q => q[1].home.n, hp: q => q[1].strike.hp + q[1].home.hp, afloat: q => q[1].afloat.n }[ao], ath = (k, t, cl) => `<th${cl ? ` class="${cl}"` : ''}><button data-ta="${k}" class="${ao === k ? 'on' : ''}">${t}</button></th>`; l.sort((a, b) => av(b) - av(a) || b[1].strike.n - a[1].strike.n || b[1].home.n - a[1].home.n);
    const at = new Map(), col = new Map((s.colonies || []).map(x => [x.id, x])); for (const a of s.armies || []) { if (String(a.at)[0] !== 'p') continue; const k = +String(a.at).slice(1), x = col.get(k); if (!x || !by.has(x.c)) continue; const e = at.get(k) || at.set(k, { x, n: 0, hp: 0, pw: 0, by: new Set() }).get(k); e.n += a.n; e.pw += a.pw || 0; e.hp += a.hp; e.by.add(a.c); }
    const g = [...at.values()].sort((a, b) => b.n - a.n || b.hp - a.hp), gx = Math.max(1, g.length ? g[0].n : 1);
    return `<h3>나라별 지상군</h3>${H.fallenBox()}${l.length ? `<table class="tight"><thead><tr><th>나라</th>${ath('pw', '전투력')}${ath('strike', '강습군')}${ath('home', '방위군')}${ath('hp', '체력 합계')}${ath('afloat', '우주에 실린 부대', 'x1')}</tr></thead><tbody>${l.map(([c, q], i) => `${row(c, i)}<td>${q.strike.pw + q.home.pw ? C(q.strike.pw + q.home.pw) : ''}</td><td>${N(q.strike.n)}</td><td>${N(q.home.n)}</td><td>${C(q.strike.hp + q.home.hp)}</td><td class="x1">${q.afloat.n ? N(q.afloat.n) : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="mut">지상군이 기록된 나라가 없습니다.</p>'}${shutNote(shut, '지상군 전체를')}<p class="sm mut">열 이름을 누르면 그 기준으로 다시 정렬합니다. 강습군은 다른 행성으로 쳐들어갈 수 있는 부대이고, 방위군은 행성을 지키는 부대입니다. 전투력은 강습군과 방위군을 더한 값이며, 수송선에 탄 부대는 세이브에 적힌 값, 행성에 있는 부대는 게임의 계산식으로 어림한 값입니다.</p>
      ${g.length ? `<h3>주둔군이 가장 많은 행성</h3><table class="tp"><thead><tr><th>행성</th><th>부대</th><th>전투력</th><th>체력</th></tr></thead><tbody>${cut('army', g, 30).map((e, i) => `<tr class="${e.x.c === me ? 'me' : ''}"><td>${i + 1}. ${planet(e.x)}<div class="mut sm">${who(e.x.c, [...e.by].some(c => c !== e.x.c))}${[...e.by].some(c => c !== e.x.c) ? ` <span class="neg">다른 나라 부대가 있음</span>` : ''}</div>${bar(e.n, gx, sw(e.x.c))}</td><td>${N(e.n)}</td><td>${e.pw ? C(e.pw) : ''}</td><td>${C(e.hp)}</td></tr>`).join('')}</tbody></table>${more('army', g, 30)}` : ''}`;
  }

  function blocs(s) {
    const o = S.tops, cols = [['mil', '전투력'], ['eco', '경제력'], ['systems', '성계'], ['pops', '팝']]; if (!cols.some(q => q[0] === o.b)) o.b = 'mil';
    const l = Blocs(s, nations(s), nm, o.b), mx = Math.max(1, ...l.map(q => q[o.b])), tied = l.filter(q => q.m.length > 1).length;
    return `<h3>진영 ${l.length}개</h3>${H.fallenBox()}<p class="sm">연방이나 종속 관계로 묶인 진영은 ${tied}개이고, 나머지 ${l.length - tied}개국은 혼자입니다.</p><table class="tp bl"><thead><tr><th>진영</th>${cols.map(([k, t]) => `<th><button data-tb="${k}" class="${o.b === k ? 'on' : ''}">${t}</button></th>`).join('')}</tr></thead><tbody>${l.map((q, i) => `<tr class="${q.mine ? 'me' : ''}"><td>${i + 1}. ${q.m.length > 1 ? `<b>${esc(q.name)}</b> <span class="mut sm">${q.kind}, 모두 ${q.m.length}개국</span>` : who(q.top.id)}${q.m.length > 1 ? `<div class="sm mem">${q.m.map((c, i) => who(c.id, i < q.m.length - 1)).join(' ')}</div>` : ''}${bar(q[o.b], mx, sw(q.top.id))}</td><td>${C(q.mil)}</td><td>${C(q.eco)}</td><td>${N(q.systems)}</td><td>${N(q.pops)}</td></tr>`).join('')}</tbody></table><p class="sm mut">같은 연방의 회원국과, 종주국과 종속국을 한 진영으로 묶어 값을 더했습니다. 열 이름을 누르면 그 기준으로 다시 정렬합니다. 방위 조약과 전쟁 동맹은 넣지 않았습니다.</p>${s.veil ? '<p class="sm mut">게임에서 보이는 만큼만 보는 중이라 다른 나라의 전투력과 경제력은 어림값으로 더했고, 알 수 없는 나라는 0으로 셌습니다.</p>' : ''}`;
  }

  const VIEW = { planet: planets, sector: sectors, fleet: fleets, base: bases, army: armies, bloc: blocs, force: s => H.might().power(s), hull: s => H.might().hulls(s) };
  const html = k => (VIEW[k] ? VIEW[k](cur()) : '');
  const head = () => `<div class="seg many" role="group" aria-label="순위 종류">${KIND.map(([k, t]) => `<button data-tk="${k}" aria-pressed="${S.tops.kind === k}">${t}</button>`).join('')}</div>`;
  const colTab = () => `<div class="row" style="margin:12px 0 0">${H.seg('tcol', S.tops.col, [['planet', '행성'], ['sector', '구역']], '견줄 대상')}</div>${H.fallenBox()}${html(S.tops.col)}`;

  // more columns for the table of empires on the "순위" tab: what each column reads, and what the game must tell us before we may show it
  const COLS = { grow: [['pops', '팝'], ['empireSize', '제국 크기', 'xe'], ['sci', '한 달 연구'], ['techs', '마친 기술'], ['trads', '전통', 'xe'], ['perks', '승격 특전']], war: [['mil', '전투력'], ['fl', '함대'], ['ships', '군함'], ['top', '가장 강한 함대'], ['naval', '함대 수용력', 'xe'], ['sb', '항성 기지', 'xe'], ['sbp', '기지 전투력']] }; // xe: left out of a narrow panel where the words are long (English)
  const NEED = { sci: 'econ', techs: 'tech1', trads: 'all', perks: 'all', fl: 'mil3', ships: 'mil3', top: 'mil3', naval: 'mil3', sbp: 'mil1' }, BIG = new Set(['mil', 'eco', 'tech', 'dw', 'top', 'sbp', 'sci']);
  function value(s, c, k, nv) { const e = nv.get(c.id) || {}; return k === 'dw' ? (c.dw ? c.dw.t : 0) : k === 'sci' ? (c.econ && c.econ.net ? SCI.reduce((a, q) => a + (c.econ.net[q] || 0), 0) : 0) : k === 'trads' || k === 'perks' ? (c[k] || []).length : k === 'fl' ? e.n || 0 : k === 'ships' ? e.ships || 0 : k === 'top' ? e.top || 0 : k === 'sb' ? c.sbUsed || 0 : k === 'sbp' ? e.sp || 0 : c[k] || 0; }
  const veiled = (s, c, k) => !!NEED[k] && hid(s, c, NEED[k]);

  function click(q) {
    let t; if ((t = q('[data-tk]'))) { S.tops.kind = t.dataset.tk; H.pane(); H.top(); return true; } if ((t = q('[data-tset]'))) { S.tops.set = t.dataset.tset; H.pane(); return true; } if ((t = q('[data-tcol]'))) { S.tops.col = t.dataset.tcol; H.pane(); H.top(); return true; }
    if ((t = q('[data-tall]'))) { S.tops.all[t.dataset.tall] = !!t.dataset.on; H.pane(); return true; } if ((t = q('[data-tb]'))) { S.tops.b = t.dataset.tb; H.pane(); return true; } if ((t = q('[data-ta]'))) { S.tops.a = t.dataset.ta; H.pane(); return true; }
    if ((t = q('[data-tsec]'))) { S.focus = +t.dataset.tsec; S.planets.by = 'sec'; S.planets.open = null; S.view1 = 'one'; H.tab('col'); return true; } return false;
  }
  function change(e) { if (e.id === 'tpP') { S.tops.p = e.value; H.pane(); return true; } if (e.id === 'tpZ') { S.tops.z = e.value; H.pane(); return true; } return false; }
  return { who, hid, shutNote, KIND, SETS, COLS, BIG, html, head, colTab, navy, value, veiled, nations, click, change, planets, sectors, fleets, bases, armies, blocs };
};
if (typeof module !== 'undefined') module.exports = Tops;
