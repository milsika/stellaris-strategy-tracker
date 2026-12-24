// The leaders tab: who serves now, who has left, who has ruled, and who could be hired.
const Roster = H => {
  const { S, cur, emp, esc, N, link, nm, dot, place, visible, V } = H; const ko = Render.dateKo; S.ld = { v: 'now' };
  const OLDL = '<p>이 기록은 1.1 이전에 만든 요약이라 지도자의 윤리관, 출신, 임용일이 들어 있지 않습니다.</p><p class="mut">세이브 파일이 아직 남아 있으면 프로그램을 다시 켤 때 자동으로 채워집니다. 같은 세이브를 다시 불러와도 됩니다.</p>';
  const seg = c => { const l = [['now', '지금'], ['gone', '떠난 지도자'], ['rule', '역대 통치자']]; if (c === cur().meta.player) l.push(['pool', '모집 후보']); if (!l.some(q => q[0] === S.ld.v)) S.ld.v = 'now'; return `<div class="row" style="margin:12px 0 4px">${V.seg('ld', S.ld.v, l, '볼 지도자')}</div>`; };
  function now(s, c) {
    const l = s.leaders.filter(x => x.c === c.id).sort((a, b) => (b.ruler - a.ruler) || ((a.cls === 'envoy') - (b.cls === 'envoy')) || (!!b.seat - !!a.seat) || b.lvl - a.lvl); if (!l.length) return '<p class="mut">이 제국에는 기록된 지도자가 없습니다.</p>'; const g = {}, eth = {}; l.forEach(x => { (g[x.clsName] = g[x.clsName] || []).push(x); if (x.eth) eth[x.eth] = (eth[x.eth] || 0) + 1; });
    return `<h3>${esc(nm(c.id))}의 지도자 ${l.length}명</h3><p class="mut">${Object.entries(g).map(([k, v]) => `${esc(k)} ${v.length}명`).join(', ')}${Object.keys(eth).length ? `<br>윤리관: ${Object.entries(eth).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} ${v}명`).join(', ')}` : ''}</p>${Life.has(s) ? '' : OLDL}${l.map(x => V.person(s, x, false, true)).join('')}`;
  }
  const NEED = '<p class="mut">떠난 지도자는 세이브에서 지워지기 때문에, 1.1 형식의 기록이 두 개 이상 쌓여야 앞뒤를 비교해 찾을 수 있습니다.</p>';
  function item(q, c) { // someone who is no longer there
    const l = q.l, w = V.post(q.s, l).join(', '), h = Life.hired(S.snaps, S.i, l), r = l.ruler ? Life.reigns(S.snaps, S.i, l.c).l.find(x => Life.same(x.l, l)) : null, out = r && r.to ? r.to : '', end = q.died || out || q.s.meta.date;
    return `<div class="item"><span class="r">${l.lvl}레벨</span><b>${esc(l.name)}</b>${l.ruler ? ' <span class="pos">통치자</span>' : ''}${q.died ? ' <span class="neg">사망</span>' : ''}<div class="mut sm">${c === null ? `${dot(l.c)} ${link(l.c)}, ` : ''}${esc([l.clsName, ...l.sub].join(', '))}, 마지막 기록 때 ${l.age}세</div><div class="sm">${q.died ? `${ko(q.died)}에 사망` : q.to !== null ? `지금은 ${link(q.to)} 소속 (${ko(q.s.meta.date)}과 ${ko(q.n.meta.date)} 사이에 옮김)` : out ? `${ko(out)}에 다음 통치자가 취임` : `${ko(q.s.meta.date)}과 ${ko(q.n.meta.date)} 사이에 떠남`}</div>${h.on ? `<div class="sm mut">${h.sure ? `${ko(h.on)} 임용` : `${ko(h.on)} 취임`}, ${q.died || out ? '' : '적어도 '}${out ? `${Life.long(h.on, end)} 통치` : `${Life.long(h.on, end)} 근무`}</div>` : ''}${w ? `<div class="sm">마지막으로 맡은 일: ${esc(w)}</div>` : ''}${V.origin(q.s, l)}${l.traits.length ? `<div class="sm mut">${esc(l.traits.join(', '))}</div>` : ''}${V.course(q.s, l)}</div>`;
  }
  function gone(s, c) {
    const l = Life.gone(S.snaps, S.i, c.id), g = Life.good(S.snaps, S.i); if (g.length < 2) return `<h3>떠난 지도자</h3>${Life.has(s) ? NEED : OLDL}`;
    return `<h3>떠난 지도자 ${l.length}명</h3><p class="sm mut">${ko(g[0].meta.date)} 기록부터 비교했습니다. 사망, 은퇴, 해임 가운데 무엇인지는 세이브에 거의 남지 않아서, 사망일이 적혀 있을 때만 사망으로 표시합니다. 기록과 기록 사이에 들어왔다가 나간 지도자는 찾을 수 없습니다.</p>${l.map(q => item(q, c.id)).join('') || '<p class="mut">이 기간에 떠난 지도자가 없습니다.</p>'}`;
  }
  function rule(s, c) {
    const r = Life.reigns(S.snaps, S.i, c.id); if (!r.l.length) return `<h3>역대 통치자</h3>${Life.has(s) ? '<p class="mut">통치자 기록이 없습니다.</p>' : OLDL}`; const last = r.l.length - 1;
    const end = (q, i) => (i === last ? '<span class="pos">재임 중</span>' : q.to ? ko(q.to) : `${ko(q.late[0])}과<br>${ko(q.late[1])} 사이`), day = q => (q.from ? `${ko(q.from)}${q.back ? '<div class="sm mut">물러났다가 다시 통치</div>' : ''}` : '');
    return `<h3>역대 통치자</h3><table class="lft"><thead><tr><th>통치자</th><th>취임</th><th>퇴임</th><th>기간</th></tr></thead><tbody>${r.l.map((q, i) => `<tr><td><b>${esc(q.l.name)}</b><div class="sm mut">${esc([q.l.clsName, `${q.l.lvl}레벨`, q.l.eth || ''].filter(Boolean).join(', '))}</div></td><td>${day(q)}</td><td>${end(q, i)}</td><td>${q.from ? `${i === last || q.to ? '' : '적어도 '}${Life.long(q.from, i === last ? s.meta.date : q.to || q.seen)}` : ''}${q.again ? `<div class="sm mut">재선 ${q.again}번</div>` : ''}</td></tr>`).reverse().join('')}</tbody></table>
      ${r.days.length ? `<p class="sm mut">그보다 앞서 통치자를 정한 날: ${r.days.map(ko).join(', ')}. 그때 누가 뽑혔는지는 그 무렵의 세이브가 없어 알 수 없습니다.</p>` : ''}${(s.countries[c.id] || {}).nx ? `<p>다음 선거: ${ko(s.countries[c.id].nx)}</p>` : ''}<p class="sm mut">취임일과 재선 횟수는 게임이 연표에 적은 날짜로 셉니다.</p>`;
  }
  function pool(s) {
    if (!Life.has(s)) return `<h3>모집 후보</h3>${OLDL}`; const l = s.pool.slice().sort((a, b) => a.clsName.localeCompare(b.clsName, Lang.html) || b.lvl - a.lvl);
    return `<h3>모집할 수 있는 지도자 ${l.length}명</h3><p class="sm mut">저장한 순간의 후보 명단입니다. 게임이 몇 해마다 새로 바꿉니다.</p>${l.map(x => `<div class="item"><span class="r">${x.lvl}레벨</span><b>${esc(x.name)}</b><div class="mut sm">${esc([x.clsName, ...x.sub].join(', '))}${x.age !== null ? `, ${x.age}세` : ''}</div>${V.origin(s, x)}${x.traits.length ? `<div class="sm mut">${esc(x.traits.join(', '))}</div>` : ''}</div>`).join('')}`;
  }
  function html() { const s = cur(), c = emp(S.focus); if (!c) return ''; const top = seg(c.id); return top + { now, gone, rule, pool }[S.ld.v](s, c); }
  function away() { // departures in every country, newest first
    const s = cur(); if (Life.good(S.snaps, S.i).length < 2) return Life.has(s) ? NEED : OLDL; const l = V.majors(s).flatMap(c => Life.gone(S.snaps, S.i, c.id)).sort((a, b) => Render.dateNum(b.s.meta.date) - Render.dateNum(a.s.meta.date) || b.l.lvl - a.l.lvl);
    return `<p class="mut sm">${l.length}명${l.length > 80 ? ' 가운데 최근 80명' : ''}</p>${l.slice(0, 80).map(q => item(q, null)).join('')}`;
  }
  function click(q) { const t = q('[data-ld]'); if (!t) return false; S.ld.v = t.dataset.ld; H.pane(); return true; }
  return { html, away, click };
};
if (typeof module !== 'undefined') module.exports = Roster;
