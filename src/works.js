// The "건설" tab: what is being built right now, for one empire or side by side. The lines come from the construction queues of the save (pend.js).
const Works = H => {
  const { S, cur, emp, esc, N, dot, place, visible, counted } = H;
  const OLDW = '<p>이 기록은 1.5 이전에 만든 요약이라 건설 정보가 들어 있지 않습니다.</p><p class="mut">세이브 파일이 아직 남아 있으면 프로그램을 다시 켤 때 자동으로 채워집니다. 같은 세이브를 다시 불러와도 됩니다.</p>';
  const KIND = [['ship', '함선'], ['base', '항성 기지'], ['bld', '행성 건물과 구역'], ['army', '지상군'], ['mega', '거대 구조물'], ['site', '건설선이 짓는 기지'], ['terra', '테라포밍'], ['refit', '함선 개장'], ['etc', '그 밖']];
  const has = s => Array.isArray(s.build);
  const span = d => (d < 60 ? `${N(d)}일` : Stage.span(Math.round(d / 30)));
  const when = b => (b.w ? '<span class="mut">차례를 기다림</span>' : b.d !== undefined ? `${span(b.d)} 남음` : b.g !== undefined ? `<span class="mut">짓기 시작한 지 ${N(b.g)}일</span>` : '');
  const of = (s, id) => s.build.filter(b => b.c === id);
  const tally = l => { const m = new Map(); for (const b of l) m.set(b.n || '이름 모름', (m.get(b.n || '이름 모름') || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
  const fleet = l => tally(l).map(([n, k]) => `${esc(n)} ${k}척`).join(', ');
  const col = (s, b) => { const c = b.col !== undefined && s.colonies ? s.colonies.find(q => q.id === b.col) : null; return c ? `<button class="link" data-col="${c.id}">${esc(c.n)}</button>` : b.sys !== undefined ? place(b.sys) : ''; };
  const soon = (a, b) => (a.w || 0) - (b.w || 0) || (a.d === undefined ? 1e9 : a.d) - (b.d === undefined ? 1e9 : b.d);

  function one(s, c) {
    const l = of(s, c.id); const td = c.td || {}, idle = td.con || [];
    const rest = idle.length ? `<p class="sm brass">할 일이 없는 건설선 ${idle.length}척: ${idle.slice(0, 6).map(([n, y]) => `${esc(n)}${y !== null && y !== undefined ? ` ${place(y)}` : ''}`).join(', ')}${idle.length > 6 ? ` 외 ${idle.length - 6}척` : ''}</p>` : '';
    if (!l.length) return `<p class="mut">지금 짓고 있는 것이 없습니다.</p>${rest}`;
    const war = l.filter(b => b.war), sum = KIND.map(([k, t]) => [t, l.filter(b => b.k === k).length]).filter(q => q[1]).map(([t, n]) => `${t} ${n}건`).join(', ');
    const sec = ([k, t]) => { const q = l.filter(b => b.k === k).sort(soon); if (!q.length) return '';
      if (k === 'refit') return `<h3>${t}</h3><p>${fleet(q)}을(를) 새 설계로 고치고 있습니다.</p>`;
      const head = k === 'ship' ? ['함급', '조선소', '남은 기간'] : k === 'bld' ? ['건물이나 구역', '행성', '남은 기간'] : k === 'terra' ? ['행성', '바뀔 종류', '남은 기간'] : ['짓는 것', '성계', '진행'];
      const row = b => (k === 'terra' ? `<tr><td>${esc(b.n)}${b.sys !== undefined ? ` <span class="sm">${place(b.sys)}</span>` : ''}</td><td>${esc(b.to || '')}</td><td>${when(b)}</td></tr>` : `<tr><td>${esc(b.n || '이름 모름')}${b.war ? ' <span class="lv brass">군함</span>' : ''}</td><td>${k === 'bld' ? col(s, b) : b.sys !== undefined ? place(b.sys) : ''}</td><td>${when(b)}</td></tr>`);
      return `<h3>${t} <span class="mut sm">${q.length}건</span></h3>${k === 'ship' && war.length ? `<p class="sm">군함 ${war.length}척: ${fleet(war)}</p>` : ''}<table class="tight"><thead><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${q.slice(0, 40).map(row).join('')}</tbody></table>${q.length > 40 ? `<p class="sm mut">나머지 ${q.length - 40}건은 줄였습니다.</p>` : ''}`; };
    return `<p>짓고 있거나 차례를 기다리는 것은 ${l.length}건입니다. ${sum}.</p>${rest}${KIND.map(sec).join('')}<p class="sm mut">남은 기간은 세이브에 적힌 진행도로 셈한 것이고, 대기열에서 차례를 기다리는 것은 아직 시작하지 않았습니다. 거대 구조물의 다음 단계와 건설선이 짓는 기지는 걸린 날수만 알 수 있습니다.</p>`;
  }
  function all(s) {
    const l = Object.values(s.countries).filter(c => c.major && visible(c.id) && counted(c) && of(s, c.id).length).map(c => { const q = of(s, c.id), w = q.filter(b => b.war); return { c, q, w, n: k => q.filter(b => b.k === k).length }; }).sort((a, b) => b.w.length - a.w.length || b.q.length - a.q.length);
    if (!l.length) return '<p class="mut">지금 무엇인가 짓고 있는 나라가 없습니다.</p>';
    return `<table class="tight wk"><thead><tr><th>나라</th><th class="wl">짓는 군함</th><th>민간선</th><th>항성 기지</th><th class="wx">행성</th><th class="wx">지상군</th><th>거대 구조물</th></tr></thead><tbody>${l.map(({ c, q, w, n }) => `<tr data-eco="${c.id}"><td><span class="nm">${dot(c.id)}<span>${esc(c.name)}</span></span></td><td class="t wl">${w.length ? `<b>${w.length}</b> <span class="mut">${fleet(w)}</span>` : ''}</td><td class="n">${n('ship') - w.length || ''}</td><td class="n">${n('base') || ''}</td><td class="n wx">${n('bld') || ''}</td><td class="n wx">${n('army') || ''}</td><td class="n">${n('mega') || ''}</td></tr>`).join('')}</tbody></table><p class="sm mut">군함이 많은 순서입니다. 줄을 누르면 그 나라의 건설을 자세히 봅니다. 게임에서는 다른 나라의 건설 대기열이 보이지 않으니, 공정하게 하려면 환경 설정의 "게임에서 보이는 만큼만 보기"를 켜세요.</p>`;
  }
  function html() { const s = cur(); if (!has(s)) return OLDW; if (S.view1 === 'all') return all(s); const c = emp(S.focus); return c ? one(s, c) : ''; }
  return { html, has, of };
};
if (typeof module !== 'undefined') module.exports = Works;
