// Creatures of space and old drones on the "NPC" tab: every kind beside the others, one kind up close, and what each empire has in its space or keeps itself.
const Beast = H => {
  const { S, cur, emp, esc, C, N, link, dot, place, visible, V } = H, F = Fauna; S.fa = { k: null, all: false };
  const seen = s => F.list(s, visible), INK = '#b9dc7a', pick = l => l.find(e => e.k === S.fa.k) || null;
  const old = () => (S.i > 0 ? S.snaps[S.i - 1] : null), gap = (a, b, show = N) => { const v = a - b; return Math.abs(v) < .5 ? '' : ` <span class="mut sm">${v > 0 ? '+' : '-'}${show(Math.abs(v))}</span>`; };
  const foe = (s, e) => { const me = emp(s.meta.player), r = me ? (me.rel || []).filter(q => e.c.has(q.c)) : []; return r.some(q => q.f.includes('hostile')) ? '<span class="neg">적대</span>' : r.length ? '적대하지 않음' : ''; };

  function table(s, l, c) {
    const p = old() && old().countries[c.id] ? new Map(F.list(old()).map(e => [e.k, e])) : new Map(), own = new Set(s.systems.filter(y => y.o === c.id).map(y => y.id)), us = c.id === s.meta.player;
    return `<table class="tight fk st prl"><thead><tr><th>종류</th><th>무리</th><th>개체</th><th>전투력</th><th>성계</th><th class="t">${us ? '우리와의 거리' : '이 나라와의 거리'}</th></tr></thead><tbody>${l.map(e => { const q = p.get(e.k), r = Threat.reach(s, e, c.id), inside = [...e.at.keys()].filter(y => own.has(y)).length; return `<tr data-fak="${e.k}" class="${S.fa.k === e.k ? 'sel' : ''}"><td><button class="plain">${F.NAME[e.k]}</button><div class="mut sm">${[foe(s, e), e.raid ? '<span class="neg">위기 세력</span>' : ''].filter(Boolean).join(', ')}</div></td><td>${N(e.n)}${q ? gap(e.n, q.n) : ''}${e.st ? `<div class="mut sm">둥지와 기지 ${N(e.st)}</div>` : ''}</td><td>${N(e.ships)}</td><td><b>${C(e.mp + e.smp)}</b></td><td>${N(e.at.size)}</td><td class="t">${inside ? `<b>영토 안 ${N(inside)}곳</b>` : !r ? '<span class="mut">길 없음</span>' : r.d <= 1 ? '맞닿음' : `항로 ${N(r.d)}번`}</td></tr>`; }).join('')}</tbody></table>`;
  }
  function one(s, e, c) {
    const D = new Map(s.systems.map(y => [y.id, y])), herds = e.l.filter(f => f.mp > 0 || f.station), cut = S.fa.all ? herds : herds.slice(0, 8), lord = y => { const q = D.get(y); return !q || q.o === null ? '<span class="mut">주인 없음</span>' : visible(q.o) ? `<span class="nb">${dot(q.o)} ${link(q.o)}</span>` : '<span class="mut">알 수 없는 나라</span>'; };
    return `<h3>${F.NAME[e.k]}</h3><p>${[...e.forms].sort((a, b) => b[1] - a[1]).map(([n, v]) => `<span class="nb">${esc(n)} <b>${N(v)}</b></span>`).join(', ')}</p><p><button class="link" data-fafit="1">지도에서 모두 보기</button></p>
      <table class="lft fk st"><thead><tr><th>무리</th><th class="n">전투력</th><th>위치</th><th>영토</th></tr></thead><tbody>${cut.map(f => `<tr class="${D.get(f.sys) && D.get(f.sys).o === c.id ? 'me' : ''}"><td>${(f.comp || []).map(([n, v]) => `${esc(n)} ${N(v)}`).join(', ')}</td><td class="n"><b>${C(f.mp)}</b></td><td>${f.sys !== null ? place(f.sys) : ''}</td><td>${lord(f.sys)}</td></tr>`).join('')}</tbody></table>${herds.length > 8 ? `<p class="sm"><button class="link" data-faall="${S.fa.all ? '' : 1}">${S.fa.all ? '센 무리 여덟만 보기' : `나머지 무리 ${herds.length - 8}개도 보기`}</button></p>` : ''}`;
  }
  function lands(s, l) { // the empires beside one another: what roams in their space, and what they keep
    const g = F.guests(s, l), k = F.kept(s), rows = V.majors(s).map(c => ({ c, g: g.get(c.id) || { n: 0, mp: 0, sys: new Set() }, k: c.id === S.focus || Intel.sees(c, 'mil3') ? k.get(c.id) : null })).filter(q => q.g.n || q.k).sort((a, b) => b.g.mp - a.g.mp || (b.k ? b.k.n : 0) - (a.k ? a.k.n : 0));
    if (!rows.length) return ''; const any = rows.some(q => q.k); return `<h3>나라별 비교</h3><table class="tight fk few"><thead><tr><th>나라</th><th>영토 안의 무리</th><th>그 전투력</th><th>머무는 성계</th>${any ? '<th class="t">직접 거느린 우주 동물</th>' : ''}</tr></thead><tbody>${rows.map(q => `<tr class="${q.c.player ? 'me' : ''}"><td><span class="nm">${dot(q.c.id)}<span>${link(q.c.id)}</span></span></td><td>${q.g.n ? N(q.g.n) : '<span class="mut">없음</span>'}</td><td>${q.g.mp ? C(q.g.mp) : ''}</td><td>${q.g.sys.size ? N(q.g.sys.size) : ''}</td>${any ? `<td class="t">${q.k ? `${[...q.k.by].map(([a, v]) => `${F.NAME[a]} ${N(v)}마리`).join(', ')}${q.k.mp ? ` <span class="mut sm">전투력 ${C(q.k.mp)}</span>` : ''}` : '<span class="mut">없음</span>'}</td>` : ''}</tr>`).join('')}</tbody></table>${any ? '' : '<p class="sm mut">우주 동물을 함대로 거느린 나라는 없습니다.</p>'}<p class="sm mut">직접 거느린 우주 동물은 그 나라 함대에 들어 있는 것을 셌습니다. 수용 시설에 가둬 둔 개체는 세이브에 주인이 적혀 있지 않아 빠졌습니다.</p>`;
  }
  function html() {
    const s = cur(), c = emp(s.meta.player) || emp(S.focus); if (!c) return ''; const l = seen(s), on = S.show.npc.fauna, e = pick(l), none = F.KINDS.filter(q => q[3] && !l.some(x => x.k === q[0])); if (!l.length) return '<p>지금 은하에 돌아다니는 우주 동물이나 고대 드론이 없습니다.</p>' + lands(s, l);
    return `<p>은하를 떠도는 우주 동물과 고대 드론입니다. 종류를 누르면 무리와 위치가 아래에 나오고 지도에도 표시됩니다.</p>${table(s, l, c)}<p class="sm mut">전투력에는 둥지와 기지도 들어 있습니다. 작은 숫자는 앞 기록과의 차이입니다.</p>${none.length ? `<p class="sm mut">지금 보이지 않는 종류: ${none.map(q => q[1]).join(', ')}</p>` : ''}<label class="ck"><input type="checkbox" data-npc="fauna" ${on ? 'checked' : ''}> 지도에 늘 표시하기</label>${e ? one(s, e, c) : ''}${lands(s, l)}`;
  }
  function click(q) {
    let t; const again = () => { H.pane(); return true; }; if ((t = q('[data-faall]'))) { S.fa.all = !!t.dataset.faall; return again(); } if (q('[data-fafit]')) { const e = pick(seen(cur())); if (e) H.fit([...e.at.keys()]); return true; }
    if ((t = q('[data-fak]'))) { S.fa.k = S.fa.k === t.dataset.fak ? null : t.dataset.fak; S.fa.all = false; return again(); } return false;
  }
  const spots = () => { const e = cur() && pick(seen(cur())); if (!e) return null; const n = new Map(); for (const f of e.l) if (f.sys !== null && f.st !== 'mia') n.set(f.sys, (n.get(f.sys) || 0) + 1); return [...n].map(([y, v]) => [y, INK, v]); };
  return { html, click, spots, any: s => F.list(s).length > 0 };
};
if (typeof module !== 'undefined') module.exports = Beast;
