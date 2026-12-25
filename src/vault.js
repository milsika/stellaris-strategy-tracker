// The "유물" tab: which empire holds which relics, what they do, and how soon the next one can be used.
const Vault = H => {
  const { S, cur, emp, esc, C, N, link, nm, dot, visible, V } = H; S.vt = { sort: 'n', open: null };
  const L = c => (c.rl && c.rl.l) || [], art = (c, k) => (c.econ && c.econ.stock && c.econ.stock[k]) || 0, see = c => c.id === S.focus || Intel.sees(c, 'all'), wait = d => (d > 0 ? (d < 30 ? `${N(d)}일` : Stage.span(Math.round(d / 30))) : '지금 쓸 수 있음'), RES = ['minor_artifacts', 'astral_threads'];
  function card(c, [k, n], used) { // one relic with what it gives all the time and when it is used
    const f = Fx.of('relic', k); return `<div class="item"><b>${esc(n)}</b>${used === k ? ' <span class="brass sm">마지막으로 사용함</span>' : ''}${(c.rl || {}).got === k && L(c).length > 1 ? ' <span class="mut sm">가장 최근에 얻음</span>' : ''}${f ? Fx.html('relic', k) + (f.c.length || f.d ? `<p class="sm mut">${[f.c.length ? `사용 비용: ${esc(f.c.join(', '))}` : '', f.d ? `다시 쓰기까지 ${Stage.span(Math.round(f.d / 30))}` : ''].filter(Boolean).join('. ')}</p>` : '') : ''}</div>`;
  }
  function lands(s) {
    const rows = V.majors(s).filter(see).map(c => ({ c, n: L(c).length, a: RES.map(k => art(c, k)), ex: c.ex || 0, cd: (c.rl || {}).cd || 0, used: (c.rl || {}).used })).filter(q => q.n || q.a.some(v => v >= 1) || q.ex); if (!rows.length) return ''; const by = S.vt.sort, val = { n: q => q.n, a0: q => q.a[0], a1: q => q.a[1], ex: q => q.ex }[by]; rows.sort((a, b) => val(b) - val(a) || b.n - a.n || b.a[0] - a.a[0]); const th = (k, n) => `<th><button data-vts="${k}" class="${by === k ? 'on' : ''}">${n}</button></th>`, v = x => (x >= 1 ? C(x) : ''), nameOf = (c, k) => (L(c).find(q => q[0] === k) || [])[1];
    return `<h3>나라별 비교</h3>${H.fallenBox()}<table class="tight fk few"><thead><tr><th>나라</th>${th('n', '유물')}${th('a0', esc(Budget.resName(s, RES[0])))}${th('a1', esc(Budget.resName(s, RES[1])))}${th('ex', '전시품')}<th class="t">다시 쓰기까지<div class="mut sm">마지막에 쓴 유물</div></th></tr></thead><tbody>${rows.map(q => `<tr class="${q.c.player ? 'me' : ''}"><td><span class="nm">${dot(q.c.id)}<span>${link(q.c.id)}</span></span></td><td>${q.n || ''}</td><td>${v(q.a[0])}</td><td>${v(q.a[1])}</td><td>${q.ex || ''}</td><td class="t">${q.n ? `${wait(q.cd)}${q.used && nameOf(q.c, q.used) ? `<div class="mut sm">${esc(nameOf(q.c, q.used))}</div>` : ''}` : ''}</td></tr>`).join('')}</tbody></table>`;
  }
  function holders(s) { // every relic in the galaxy and who has it
    const m = new Map(); for (const c of V.majors(s)) if (see(c)) for (const [k, n] of L(c)) (m.get(k) || m.set(k, { k, n, l: [] }).get(k)).l.push(c.id); const l = [...m.values()].sort((a, b) => b.l.length - a.l.length || a.n.localeCompare(b.n, 'ko')); if (!l.length) return '';
    return `<h3>은하의 유물 ${l.length}가지</h3><table class="lft fk st"><tbody>${l.map(q => `<tr><td>${Fx.tag('relic', q.n, q.k)}</td><td>${q.l.map((i, k) => `<span class="nb">${dot(i)} ${link(i)}${k < q.l.length - 1 ? '<i>,</i>' : ''}</span>`).join(' ')}</td></tr>`).join('')}</tbody></table>${Fx.has() ? '<p class="sm mut">유물 이름에 마우스를 올리면 효과가 나옵니다.</p>' : ''}`;
  }
  function html() {
    const s = cur(), c = emp(S.focus); if (!c) return ''; if ((s.v || 1) < 16) return '<p>이 기록은 1.12 이전에 만든 요약이라 유물 정보가 들어 있지 않습니다.</p><p class="mut">세이브 파일이 아직 남아 있으면 프로그램을 다시 켤 때 자동으로 채워집니다. 같은 세이브를 다시 불러와도 됩니다.</p>';
    const l = L(c), r = c.rl || {}, net = k => (c.econ && c.econ.net && c.econ.net[k]) || 0, res = RES.filter(k => art(c, k) >= 1 || net(k));
    return `<h3>${esc(nm(c.id))}의 유물 ${l.length}개</h3>${l.length ? `<dl class="fit"><dt>유물 사용</dt><dd>${r.cd > 0 ? `${wait(r.cd)} 뒤에 다시 쓸 수 있습니다.` : '지금 쓸 수 있습니다.'}</dd></dl><div class="two">${l.map(q => card(c, q, r.used)).join('')}</div>${Fx.has() ? '' : '<p class="sm mut">설치된 게임을 찾지 못해 유물의 효과는 보여 주지 못합니다.</p>'}` : '<p class="mut">가진 유물이 없습니다.</p>'}${res.length || c.ex ? `<h3>고고학 자원과 전시품</h3><dl class="fit">${res.map(k => `<dt>${esc(Budget.resName(s, k))}</dt><dd><b>${C(art(c, k))}</b>${Math.abs(net(k)) >= .5 ? ` <span class="mut sm">한 달에 ${net(k) > 0 ? '+' : ''}${N(net(k))}</span>` : ''}</dd>`).join('')}${c.ex ? `<dt>전시품</dt><dd>${N(c.ex)}점</dd>` : ''}</dl>` : ''}${lands(s)}${holders(s)}`;
  }
  function click(q) { let t; if ((t = q('[data-vts]'))) { S.vt.sort = t.dataset.vts; H.pane(); return true; } return false; }
  return { html, click };
};
if (typeof module !== 'undefined') module.exports = Vault;
