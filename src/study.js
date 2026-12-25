// The research tab: what an empire is researching now, what it has finished, and how the empires compare.
const Study = H => {
  const { S, cur, esc, C1, N, $, link, nm, dot, V } = H; const ko = Render.dateKo, L = Lab; S.st = { v: 'now', a: -1, q: '', sort: 'n' };
  const OLDT = '<p>이 기록은 1.2 이전에 만든 요약이라 연구 정보가 들어 있지 않습니다.</p><p class="mut">세이브 파일이 아직 남아 있으면 프로그램을 다시 켤 때 자동으로 채워집니다. 같은 세이브를 다시 불러와도 됩니다.</p>';
  const mine = s => s.countries[s.meta.player], tag = x => `${x.rare ? '<i class="tg r">희귀</i>' : ''}${x.risk ? '<i class="tg d">위험</i>' : ''}`;
  const tier = x => (x.again ? '반복 기술' : x.tier > 0 ? `${x.tier}단계` : x.start ? '시작 기술' : ''), area = x => (x.area < 0 ? '' : L.AREAS[x.area]);
  const sub = x => [area(x), x.cat, tier(x)].filter(Boolean).map(esc).join(', ');
  const byTier = (a, b) => b.tier - a.tier || a.area - b.area || a.n.localeCompare(b.n, 'ko');
  // a run of names that wraps between technologies, never inside one
  const names = (l, k = 400, small = true) => l.slice(0, k).map((x, i, a) => `<span class="tn">${esc(x.n)}${x.lv ? ` ${x.lv}회` : ''}${small && x.tier > 0 && !x.again ? ` <span class="mut sm">${x.tier}단계</span>` : ''}${tag(x)}${i < a.length - 1 ? '<i>, </i>' : ''}</span>`).join(' ') + (l.length > k ? ` <span class="mut">외 ${l.length - k}개</span>` : '');
  const byArea = l => [0, 1, 2, -1].map(a => [a, l.filter(x => x.area === a)]).filter(q => q[1].length).map(([a, q]) => `<tr><td>${a < 0 ? '그 밖' : L.AREAS[a]}</td><td class="n">${q.length}</td><td class="w t">${names(q.sort(byTier), 60)}</td></tr>`).join('');

  function now(s, c) {
    const l = L.of(s, c), n = L.count(s, c), net = c.econ && c.econ.net ? L.RES.map(k => c.econ.net[k]) : [], me = mine(s), prev = S.i > 0 ? S.snaps[S.i - 1] : null, m = L.keysOf(s, c);
    const row = (a, i) => { const q = l.q[i], x = q && L.info(s, q[0]); return `<tr><td>${a}</td><td class="w t">${x ? `<b>${esc(x.n)}</b>${tag(x)}<div class="mut sm">${sub(x)}</div>` : '<span class="mut">연구 중인 기술 없음</span>'}</td><td class="n">${q && q[2] ? esc(ko(q[2])) : ''}</td><td class="n">${q ? N(q[1]) : ''}</td><td class="n">${net[i] === undefined ? '' : C1(net[i])}</td></tr>`; };
    const opt = (a, i) => { const on = l.q[i] ? l.q[i][0] : -1, o = l.o[i].filter(j => j !== on).map(j => L.info(s, j)).sort(byTier); return `<tr><td>${a}</td><td class="w t">${o.length ? names(o) : '<span class="mut">없음</span>'}</td></tr>`; };
    const again = l.r.map(([i, k]) => ({ ...L.info(s, i), lv: k })).sort((a, b) => b.lv - a.lv), marks = L.MARKS.filter(k => L.nameOf(s, k)), got = marks.filter(k => m.has(k)), not = marks.filter(k => !m.has(k)), mk = q => q.map(k => esc(L.nameOf(s, k))).join(', ');
    const g = prev && L.of(prev, prev.countries[c.id]) ? L.gained(prev, s, c.id).sort(byTier) : null, vs = me && c !== me && L.of(s, me) ? [L.ahead(s, me, c), L.ahead(s, c, me)].map(q => q.map(i => L.info(s, i))) : null;
    return `<h3>지금 연구하는 기술</h3><table class="lft fk st"><thead><tr><th>분야</th><th>기술</th><th class="n">시작한 날</th><th class="n">쌓은 점수</th><th class="n">한 달 연구</th></tr></thead><tbody>${L.AREAS.map(row).join('')}</tbody></table><p class="sm mut">진행률과 남은 기간은 세이브에 적혀 있지 않습니다. 기술 비용이 제국 크기와 게임 설정에 따라 달라지기 때문에 쌓은 연구 점수와 시작한 날만 보여 줍니다.</p>
      <h3>다음에 고를 수 있는 기술</h3><table class="lft fk st"><tbody>${L.AREAS.map(opt).join('')}</tbody></table>
      <h3>마친 기술 ${N(n.n)}개</h3><dl><dt>분야별</dt><dd>${L.AREAS.map((a, i) => `${a} ${n.a[i]}`).join(', ')}${n.a[3] ? `, 그 밖 ${n.a[3]}` : ''}</dd><dt>반복 기술</dt><dd>${again.length ? `모두 ${N(n.again)}회: ${names(again, 12, false)}` : '<span class="mut">없음</span>'}</dd>${got.length ? `<dt>갖춘 핵심 기술</dt><dd>${mk(got)}</dd>` : ''}${not.length ? `<dt>아직 없는 핵심 기술</dt><dd class="mut">${mk(not)}</dd>` : ''}</dl><p><button class="link" data-stv="done">마친 기술 모두 보기</button></p>
      ${g ? `<h3>${esc(ko(prev.meta.date))} 뒤로 마친 기술 ${g.length}개</h3>${g.length ? `<p class="tl">${names(g, 60)}</p>` : '<p class="mut">두 기록 사이에 새로 마친 기술이 없습니다.</p>'}` : ''}
      ${vs ? `<h3>우리와 견주기</h3><p class="sm mut">${esc(nm(me.id))}의 마친 기술과 맞대어 본 것입니다. 시작 기술과 반복 기술은 뺐습니다.</p><h4>이 나라만 가진 기술 ${vs[0].length}개</h4>${vs[0].length ? `<table class="lft fk st"><tbody>${byArea(vs[0])}</tbody></table>` : '<p class="mut">없습니다.</p>'}<h4>우리만 가진 기술 ${vs[1].length}개</h4>${vs[1].length ? `<table class="lft fk st"><tbody>${byArea(vs[1])}</tbody></table>` : '<p class="mut">없습니다.</p>'}` : ''}`;
  }

  function list(s, c) { // the finished technologies that pass the field filter and the search box
    const l = L.of(s, c), q = S.st.q.trim().toLowerCase(), A = S.st.a, ok = x => (A < 0 || (A === 3 ? x.area < 0 : x.area === A)) && (!q || x.n.toLowerCase().includes(q) || x.cat.toLowerCase().includes(q));
    const d = l.d.map(i => L.info(s, i)).filter(ok), r = l.r.map(([i, k]) => ({ ...L.info(s, i), lv: k })).filter(ok).sort((a, b) => b.lv - a.lv || a.n.localeCompare(b.n, 'ko')); if (!d.length && !r.length) return '<p class="mut">맞는 기술이 없습니다.</p>';
    const part = (t, q2) => `<h4>${t} <span class="mut sm">${q2.length}개</span></h4><table class="lft fk st"><tbody>${[0, 1, 2, -1].map(a => [a, q2.filter(x => x.area === a)]).filter(e => e[1].length).map(([a, e]) => `<tr><td>${a < 0 ? '그 밖' : L.AREAS[a]}</td><td class="w t">${names(e.sort((x, y) => x.n.localeCompare(y.n, 'ko')), 400, false)}</td></tr>`).join('')}</tbody></table>`;
    return [...new Set(d.map(x => x.tier))].sort((a, b) => b - a).map(t => part(t > 0 ? `${t}단계` : '시작 기술과 단계가 없는 기술', d.filter(x => x.tier === t))).join('') + (r.length ? part('반복 기술', r) : '');
  }
  function done(s, c) {
    const n = L.count(s, c); return `<h3>마친 기술 ${N(n.n)}개</h3><div class="row" style="margin:8px 0 12px">${V.seg('sta', String(S.st.a), [['-1', '전체'], ['0', '물리학'], ['1', '사회학'], ['2', '공학'], ...(n.a[3] ? [['3', '그 밖']] : [])], '분야')}<input type="text" id="stQ" value="${esc(S.st.q)}" placeholder="기술 이름으로 찾기" aria-label="기술 이름으로 찾기" style="flex:1 1 160px;max-width:280px"></div><div id="stL">${list(s, c)}</div><p class="sm mut">단계가 높은 기술부터 적었습니다. 모드가 넣은 기술 가운데 분야를 알 수 없는 것은 "그 밖"에 들어갑니다.</p>`;
  }

  function all() {
    const s = cur(); if (!L.has(s)) return OLDT; const me = mine(s), my = me && L.of(s, me), sum = c => (c.econ && c.econ.net ? L.RES.reduce((a, k) => a + (c.econ.net[k] || 0), 0) : 0);
    const l = V.majors(s).filter(c => L.of(s, c)).map(c => { const n = L.count(s, c), m = L.keysOf(s, c); return { c, n, m, res: sum(c), hull: L.best(m, L.HULLS), base: L.best(m, L.BASES), drive: L.best(m, L.DRIVES), more: my && c !== me ? L.ahead(s, me, c).length : null, less: my && c !== me ? L.ahead(s, c, me).length : null }; });
    const val = { n: q => q.n.n, a0: q => q.n.a[0], a1: q => q.n.a[1], a2: q => q.n.a[2], again: q => q.n.again, res: q => q.res, more: q => q.more || 0, less: q => q.less || 0 }; if (!val[S.st.sort]) S.st.sort = 'n'; l.sort((a, b) => val[S.st.sort](b) - val[S.st.sort](a) || b.n.n - a.n.n);
    const th = (k, t, cls) => `<th${cls ? ` class="${cls}"` : ''}><button data-sts="${k}" class="${S.st.sort === k ? 'on' : ''}">${t}</button></th>`, nn = k => (k ? esc(L.nameOf(s, k)) : '<span class="mut">없음</span>');
    const marks = L.MARKS.filter(k => L.nameOf(s, k)).map(k => [k, l.filter(q => q.m.has(k))]);
    return `<h3>${esc(ko(s.meta.date))}의 연구 비교</h3><table class="tight fk st ht"><thead><tr><th>나라</th>${th('n', '마친 기술', 'w2')}${th('a0', '물리학', 'w2')}${th('a1', '사회학', 'w2')}${th('a2', '공학', 'w2')}${th('again', '반복', 'w2')}${th('res', '한 달 연구', 'w2')}<th class="x1 t">주력함</th><th class="x1 t">기지</th><th class="x1 t">초광속</th>${my ? th('more', '우리에게 없음', 'x1 w2') + th('less', '우리만 가짐', 'x1 w2') : ''}</tr></thead><tbody>${l.map(q => `<tr data-swho="${q.c.id}" class="${q.c.player ? 'me' : ''}"><td><span class="nm">${dot(q.c.id)}<button class="plain">${esc(nm(q.c.id))}</button></span></td><td>${N(q.n.n)}</td><td>${q.n.a[0]}</td><td>${q.n.a[1]}</td><td>${q.n.a[2]}</td><td>${q.n.again ? N(q.n.again) : ''}</td><td>${C1(q.res)}</td><td class="x1 t">${nn(q.hull)}</td><td class="x1 t">${nn(q.base)}</td><td class="x1 t">${nn(q.drive)}</td>${my ? `<td class="x1">${q.more === null ? '' : q.more}</td><td class="x1">${q.less === null ? '' : q.less}</td>` : ''}</tr>`).join('')}</tbody></table><p class="sm mut">나라를 누르면 그 나라의 연구로 들어갑니다. 반복은 반복 기술을 마친 횟수를 모두 더한 것이고, 한 달 연구는 세 분야의 연구 수입을 더한 것입니다. 창을 넓히거나 지도를 닫으면 나라마다 가진 가장 높은 주력함, 기지, 초광속 기술과, 우리에게 없는 기술 수와 우리만 가진 기술 수가 함께 나옵니다.</p>
      <h3>핵심 기술을 가진 나라</h3><table class="lft fk st"><thead><tr><th>기술</th><th class="n">나라</th><th>가진 나라</th></tr></thead><tbody>${marks.map(([k, q]) => `<tr><td class="w"><b>${esc(L.nameOf(s, k))}</b></td><td class="n">${q.length}</td><td class="t">${q.length ? q.slice(0, 12).map((e, i, a) => `<span class="nb">${dot(e.c.id)} ${link(e.c.id)}${i < a.length - 1 ? '<i>, </i>' : ''}</span>`).join(' ') + (q.length > 12 ? ` <span class="mut">외 ${q.length - 12}개국</span>` : '') : '<span class="mut">아직 없음</span>'}</td></tr>`).join('')}</tbody></table>`;
  }

  function html() {
    const s = cur(); if (S.view1 === 'all') return all(); if (!L.has(s)) return OLDT; const c = s.countries[S.focus]; if (!c) return ''; if (!L.of(s, c)) return '<p class="mut">이 나라의 연구는 세이브에 적혀 있지 않습니다.</p>';
    return `<div class="row" style="margin:12px 0 4px">${V.seg('stv', S.st.v, [['now', '지금 연구'], ['done', '마친 기술']], '볼 내용')}</div>${S.st.v === 'done' ? done(s, c) : now(s, c)}`;
  }
  function click(q) {
    let t; if ((t = q('[data-stv]'))) { S.st.v = t.dataset.stv; H.pane(); $('pane').scrollTop = 0; return true; } if ((t = q('[data-sta]'))) { S.st.a = +t.dataset.sta; H.pane(); return true; } if ((t = q('[data-sts]'))) { S.st.sort = t.dataset.sts; H.pane(); return true; }
    if ((t = q('[data-swho]'))) { S.focus = +t.dataset.swho; S.view1 = 'one'; S.st.v = 'now'; H.tab('tech'); return true; } return false;
  }
  function input(t) { if (t.id !== 'stQ') return false; S.st.q = t.value; const s = cur(), c = s && s.countries[S.focus], e = $('stL'); if (e && c && L.of(s, c)) e.innerHTML = list(s, c); return true; }
  return { html, click, input };
};
if (typeof module !== 'undefined') module.exports = Study;
