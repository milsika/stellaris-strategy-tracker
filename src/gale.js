// The "폭풍" tab: the cosmic storms under way, what each one does, whom it covers, when it reaches us, and how the empires fare.
const Gale = H => {
  const { S, cur, emp, esc, C, N, link, nm, dot, place, visible, V } = H, W = Storm; S.gl = { id: null, sort: 'sys', pull: false };
  const days = d => (d < 30 ? '한 달 안' : `약 ${Stage.span(Math.round(d / 30))}`), mark = q => `<i class="sw" style="background:${W.ink(q)};border-radius:50%"></i>`, both = q => `<b>${esc(W.full(q))}</b>`;
  // with "only what the game shows" on, a storm shows when the game told us of it or it stands over somebody we know
  const seen = (s, q) => { if (!S.set.intel) return true; const me = s.meta.player; if (q.hit.includes(me) || (q.see || []).includes(me)) return true; const Y = W.sysOf(s); return q.sys.some(id => { const y = Y.get(id); return y && y.o !== null && visible(y.o); }); }, list = s => W.list(s).filter(q => seen(s, q));
  const pick = l => l.find(q => q.id === S.gl.id) || l[0];
  const PULL = { on: '끌어들임', off: '밀어냄' };

  const arrive = a => (a.now.length ? `<b class="neg">성계 ${N(a.now.length)}곳이 안에 있음</b>` : a.next.length ? `<span class="brass">${a.next[0][1] < 30 ? '한 달 안에 닿음' : `${days(a.next[0][1])} 뒤 닿음`}</span>` : '<span class="mut">지나지 않음</span>');
  function table(s, l, c, t) {
    return `<table class="tight fk st prl"><thead><tr><th>폭풍</th><th>덮은 성계</th><th class="t">${c.id === s.meta.player ? '우리 영토' : esc(nm(c.id))}</th><th class="t">사라지기까지</th></tr></thead><tbody>${l.map(q => `<tr data-gli="${q.id}" class="${q === t && l.length > 1 ? 'sel' : ''}"><td><span class="nm">${mark(q)}<button class="plain">${esc(W.full(q))}</button></span><div class="mut sm">${esc(q.n)}</div></td><td>${N(q.sys.length)}</td><td class="t">${arrive(W.ahead(s, q, c.id))}</td><td class="t">${q.fade ? '거의 사라짐' : q.hold ? '붙잡아 두는 중' : q.left ? days(q.left) : ''}</td></tr>`).join('')}</tbody></table>`;
  }
  function course(s, q) {
    const way = (q.path || []).filter(id => W.sysOf(s).has(id)), l = W.track(s, q);
    return `<h3>진행</h3><dl><dt>종류</dt><dd>${esc(q.n)}${q.soon ? ' <span class="brass">아직 힘을 모으는 중이라 효과가 없습니다.</span>' : ''}</dd><dt>영향권</dt><dd>성계 ${N(q.sys.length)}곳 <span class="mut sm">가장 클 때의 ${Math.min(100, Math.round(q.r / (q.mx || q.r || 1) * 100))}% 크기</span></dd>${q.age ? `<dt>나타난 지</dt><dd>${days(q.age * 30)}</dd>` : ''}${way.length ? `<dt>다음 목적지</dt><dd>${place(way[0])}까지 ${days(q.to)}</dd>` : ''}${way.length > 1 ? `<dt>남은 길</dt><dd>${way.map((id, i) => `<span class="nb">${place(id)} <span class="mut sm">${days(l[i + 1] ? l[i + 1][2] : 0)}</span></span>`).join(', ')}</dd>` : ''}<dt>사라지기까지</dt><dd>${q.fade ? '거의 사라졌습니다.' : q.hold ? '누군가 붙잡아 두고 있어 움직이지 않습니다.' : q.left ? days(q.left) : '알 수 없음'}</dd></dl><p class="sm"><button class="link" data-glfit="1">지도에서 보기</button></p>`;
  }
  function effect(q) {
    const f = Fx.of('storm', q.k), rows = f ? f.l.filter(x => !x.about) : []; const tail = f && f.after ? f.after.filter(x => x.length) : [];
    const own = `<p>영향권 안의 행성은 황폐화가 매달 조금씩 쌓이고, 함대가 비상 초광속 도약을 하다 피해를 입을 위험이 커집니다.</p>`;
    return `<h3>영향</h3>${f && f.say ? `<p>${esc(f.say)}</p>` : ''}${rows.length ? Fx.html('storm', q.k) : f ? '' : '<p class="mut">설치된 게임을 찾지 못해 이 폭풍의 자세한 효과를 읽지 못했습니다.</p>'}${own}${tail.length ? `<h4>지나간 뒤에 남는 것</h4>${tail.map((x, i) => `<div class="step2"><span>${['약함', '심각함', '극심함'][i]}</span><span>${x.map(z => z.h).join(', ')}</span></div>`).join('')}<p class="sm mut">폭풍이 지나간 행성에는 셋 가운데 하나가 몇 해 동안 남습니다.</p>` : ''}`;
  }
  function inside(s, q) {
    const m = W.under(s, q), rows = [...m].filter(([c]) => emp(c) && emp(c).major).sort((a, b) => b[1].sys.length - a[1].sys.length || b[1].pop - a[1].pop), wild = [...m].filter(([c, o]) => emp(c) && !emp(c).major && o.mp > 0).length; if (!rows.length) return '<h3>영향권 안의 나라</h3><p class="mut">지금은 어느 제국의 영토도 덮고 있지 않습니다.</p>';
    return `<h3>영향권 안의 나라</h3><table class="tight fk"><thead><tr><th>나라</th><th>성계</th><th>행성</th><th>인구</th><th>가장 큰 황폐화</th><th>안에 있는 함대</th></tr></thead><tbody>${rows.map(([c, o]) => (visible(c) ? `<tr class="${emp(c).player ? 'me' : ''}"><td><span class="nm">${dot(c)}<span>${link(c)}</span></span></td><td>${o.sys.length || ''}</td><td>${o.cols.length || ''}</td><td>${o.pop ? N(o.pop) : ''}</td><td>${o.dev >= .05 ? `<b class="neg">${o.dev < 1 ? o.dev.toFixed(1) : Math.round(o.dev)}%</b>` : ''}</td><td>${o.mp >= 1 && (c === S.focus || Intel.sees(emp(c), 'mil3')) ? C(o.mp) : ''}</td></tr>` : `<tr><td class="mut">알 수 없는 나라</td><td>${o.sys.length || ''}</td><td></td><td></td><td></td><td></td></tr>`)).join('')}</tbody></table>${wild ? `<p class="sm mut">제국이 아닌 세력 ${wild}곳의 함대도 안에 있습니다.</p>` : ''}`;
  }
  function ours(s, q, c) {
    const a = W.ahead(s, q, c.id), head = `<h3>${c.id === s.meta.player ? '우리 성계' : `${esc(nm(c.id))}의 성계`}</h3>`, cols = new Map(); for (const k of s.colonies || []) if (k.c === c.id) (cols.get(k.sys) || cols.set(k.sys, []).get(k.sys)).push(k); const what = id => (cols.get(id) || []).map(k => esc(k.n)).join(', '), cut = l => l.slice(0, 12), row = ([id, d], t) => `<tr><td>${place(id)}</td><td class="t">${t(d)}</td><td class="t">${what(id) || '<span class="mut">없음</span>'}</td></tr>`, more = l => (l.length > 12 ? `<p class="sm mut">이 밖에 ${l.length - 12}곳이 더 있습니다.</p>` : '');
    if (!a.now.length && !a.next.length) return `${head}<p class="mut">이 폭풍은 영토를 덮고 있지 않고, 남은 길에서도 지나지 않습니다.</p>`;
    return `${head}${a.now.length ? `<h4>지금 영향권 안 ${a.now.length}곳</h4><table class="fk"><thead><tr><th class="t">성계</th><th class="t">벗어나기까지</th><th class="t">행성</th></tr></thead><tbody>${cut(a.now).map(z => row(z, d => (d === null ? '폭풍이 사라질 때까지' : days(d)))).join('')}</tbody></table>${more(a.now)}` : ''}${a.next.length ? `<h4>앞으로 닿을 ${a.next.length}곳</h4><table class="fk"><thead><tr><th class="t">성계</th><th class="t">닿기까지</th><th class="t">행성</th></tr></thead><tbody>${cut(a.next).map(z => row(z, days)).join('')}</tbody></table>${more(a.next)}` : ''}<p class="sm mut">폭풍이 지금 크기와 빠르기로 정해진 길을 따라간다고 보고 셈한 어림값입니다. 끌어들이거나 밀어내는 시설에 따라 길이 바뀔 수 있습니다.</p>`;
  }
  // every empire: how much of it lies under a storm now, what storms left behind, and what it does to steer them
  function lands(s, l) {
    const P = W.pulls(s), after = (s.dig || {}).after || {}, cu = l.map(q => W.under(s, q)), un = new Map(); for (const k of s.colonies || []) if (after[k.id]) { const o = un.get(k.c) || un.set(k.c, []).get(k.c); o.push([k, after[k.id]]); }
    const rows = V.majors(s).map(c => { const ids = new Set(), pl = new Set(); let pop = 0; for (const m of cu) { const o = m.get(c.id); if (!o) continue; o.sys.forEach(y => ids.add(y)); for (const k of o.cols) if (!pl.has(k.id)) { pl.add(k.id); pop += k.pop || 0; } } const all = c.systems || 0, q = P.get(c.id) || { on: [], off: [] }; return { c, sys: ids.size, sh: all ? ids.size / all : 0, pl: pl.size, pop, aft: (un.get(c.id) || []).length, on: q.on.length, off: q.off.length }; }).filter(q => q.sys || q.pl || q.aft || q.on || q.off); if (!rows.length) return '';
    const by = S.gl.sort, val = { sys: q => q.sys, pop: q => q.pop, aft: q => q.aft, pull: q => q.on + q.off }[by]; rows.sort((a, b) => val(b) - val(a) || b.sys - a.sys || b.pop - a.pop); const th = (k, n) => `<th><button data-gls="${k}" class="${by === k ? 'on' : ''}">${n}</button></th>`, some = v => (v ? N(v) : '');
    return `<h3>나라별 비교</h3>${H.fallenBox()}<table class="tight fk"><thead><tr><th>나라</th>${th('sys', '폭풍 속 성계')}<th>행성</th>${th('pop', '인구')}${th('aft', '후폭풍을 겪는 행성')}${th('pull', '폭풍을 다루는 시설')}</tr></thead><tbody>${rows.map(q => `<tr class="${q.c.player ? 'me' : ''}"><td><span class="nm">${dot(q.c.id)}<span>${link(q.c.id)}</span></span></td><td>${q.sys ? `<b>${N(q.sys)}</b>${q.sh ? ` <span class="mut sm">${Math.max(1, Math.round(q.sh * 100))}%</span>` : ''}` : ''}</td><td>${some(q.pl)}</td><td>${some(q.pop)}</td><td>${some(q.aft)}</td><td>${[q.on ? `끌기 ${N(q.on)}` : '', q.off ? `밀기 ${N(q.off)}` : ''].filter(Boolean).join(', ')}</td></tr>`).join('')}</tbody></table>`;
  }
  function marks(s, c) { // the after-effects on our worlds, and the machines that steer storms
    const after = (s.dig || {}).after || {}, l = (s.colonies || []).filter(k => k.c === c.id && after[k.id]).flatMap(k => after[k.id].map(a => [k, ...a])).sort((a, b) => b[2] - a[2] || b[3] - a[3]), P = W.pulls(s), all = [...P].filter(([o]) => visible(o)).flatMap(([o, q]) => [...q.on, ...q.off].map(w => [o, w])).sort((a, b) => (b[0] === c.id) - (a[0] === c.id) || Math.abs(b[1][1]) - Math.abs(a[1][1])), LV = ['', '약함', '심각함', '극심함'], name = k => Fx.name('storm', k) || (W.list(s).find(q => q.k === k) || {}).n || '';
    return `${l.length ? `<h3>폭풍이 지나간 우리 행성</h3><table class="fk"><thead><tr><th class="t">행성</th><th class="t">폭풍</th><th class="t">정도</th><th>남은 기간</th></tr></thead><tbody>${l.map(([k, t, v, d]) => `<tr><td class="t">${esc(k.n)} <span class="sm">${place(k.sys)}</span></td><td class="t">${esc(name(t))}</td><td class="t"><span class="${v > 1 ? 'neg' : ''}">${LV[v] || ''}</span></td><td>${d > 0 ? days(d) : ''}</td></tr>`).join('')}</tbody></table>` : ''}
      ${all.length ? `<details class="life"><summary>폭풍을 끌거나 밀어내는 시설 ${all.length}곳</summary><table class="fk"><thead><tr><th class="t">나라</th><th class="t">중심 성계</th><th class="t">하는 일</th><th class="t">세기</th></tr></thead><tbody>${all.slice(0, 60).map(([o, w]) => `<tr class="${o === s.meta.player ? 'me' : ''}"><td class="t"><span class="nb">${dot(o)} ${link(o)}</span></td><td class="t">${place(w[0])}</td><td class="t">${w[1] > 0 ? PULL.on : PULL.off}</td><td class="t">${W.force(w[1])}</td></tr>`).join('')}</tbody></table><p class="sm mut">세기는 게임이 쓰는 세 단계입니다. 가까울수록 폭풍의 길에 더 큰 영향을 줍니다.</p></details>` : ''}`;
  }
  function html() {
    const s = cur(), c = emp(S.focus); if (!c) return ''; if ((s.v || 1) < 16) return '<p>이 기록은 1.12 이전에 만든 요약이라 폭풍 정보가 들어 있지 않습니다.</p><p class="mut">세이브 파일이 아직 남아 있으면 프로그램을 다시 켤 때 자동으로 채워집니다. 같은 세이브를 다시 불러와도 됩니다.</p>';
    const l = list(s), hid = W.list(s).length - l.length, shy = hid ? `<p class="sm mut">아직 알지 못해 가려 둔 폭풍이 ${hid}개 있습니다.</p>` : ''; if (!l.length) return `<p>지금 은하에 우주 폭풍이 없습니다.</p>${shy}${lands(s, l)}${marks(s, c)}`;
    const sum = l.map(q => W.under(s, q).get(c.id)).filter(Boolean).reduce((a, o) => a + o.sys.length, 0), t = pick(l), mine = c.id === s.meta.player, us = esc(nm(c.id));
    return `<h3>진행 중인 우주 폭풍 ${l.length}개</h3><p>${mine ? (sum ? `우리 성계 ${N(sum)}곳이 폭풍 안에 있습니다.` : '우리 영토를 덮은 폭풍은 없습니다.') : sum ? `${us}의 성계 ${N(sum)}곳이 폭풍 안에 있습니다.` : `${us}의 영토를 덮은 폭풍은 없습니다.`}</p>${table(s, l, c, t)}${shy}<p class="sm mut">${l.length > 1 ? '폭풍을 누르면 아래가 그 폭풍으로 바뀝니다. ' : ''}지도에는 영향권이 둥근 영역으로, 앞으로 갈 길이 점선으로 나옵니다.</p>${l.length > 1 ? `<div class="prh">${mark(t)} ${both(t)} <span class="mut sm">${esc(t.n)}</span></div>` : ''}${course(s, t)}${effect(t)}${ours(s, t, c)}${inside(s, t)}${lands(s, l)}${marks(s, c)}`;
  }
  function click(q) {
    let t; const again = () => { H.pane(); return true; }; if ((t = q('[data-gls]'))) { S.gl.sort = t.dataset.gls; return again(); }
    if (q('[data-glfit]')) { const s = cur(), w = pick(list(s)); if (w) H.fit([...w.sys, ...(w.path || [])]); return true; } if ((t = q('[data-gli]')) && !q('a,.link')) { S.gl.id = +t.dataset.gli; return again(); } return false;
  }
  // for the map: every storm we may see, the chosen one stronger while this tab is open
  const zones = s => { const l = list(s); if (!l.length) return null; const t = S.tab === 'storm' && l.length > 1 ? pick(l).id : null; return W.zones(s, q => seen(s, q)).map(z => ({ ...z, dim: t !== null && z.id !== t })); };
  // one line for the tooltip of a system
  const tip = (s, id) => W.at(s, id).filter(q => seen(s, q)).map(q => `${W.full(q)}(${q.n})`);
  const card = id => { const s = cur(), l = W.at(s, id).filter(q => seen(s, q)); return l.map(q => { const a = W.track(s, q), y = W.sysOf(s).get(id), z = W.spell(q, a, y); return `<p class="storm">${mark(q)} ${both(q)} 폭풍 속에 있습니다. <span class="mut sm">${q.fade ? '거의 사라짐' : z && z[1] && q.path ? `벗어나기까지 ${days(z[1])}` : ''}</span></p>`; }).join(''); };
  return { html, click, zones, tip, card, list, any: s => W.list(s).length > 0 };
};
if (typeof module !== 'undefined') module.exports = Gale;
