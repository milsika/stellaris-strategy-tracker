// Where an empire could grow and what it should hold: worlds nobody has settled, free systems next to its border,
// and the border systems that shield the most of its space. Expand is pure; Grow draws the tab.
const Expand = (() => {
  const has = s => !!s && (s.v || 1) >= 10 && Array.isArray(s.free);
  const memo = new WeakMap(), keep = (s, k, f) => { let m = memo.get(s); if (!m) memo.set(s, (m = new Map())); if (!m.has(k)) m.set(k, f()); return m.get(k); };
  // every system with the systems one jump away: hyperlanes, and wormholes whose other end is known
  const net = s => keep(s, 'net', () => { const m = new Map(s.systems.map(y => [y.id, { y, to: new Set() }])); const tie = (a, b) => { if (m.has(a) && m.has(b) && a !== b) { m.get(a).to.add(b); m.get(b).to.add(a); } };
    for (const y of s.systems) { for (const t of y.l || []) tie(y.id, +t); for (const b of y.by || []) if (b.t === 'wormhole' && b.a !== 0) for (const t of b.k || []) tie(y.id, +t); } return m; });
  // jumps from an empire's own space to every system it can reach without crossing anyone else's
  const reach = (s, id) => keep(s, 'reach' + id, () => { const g = net(s), d = new Map(); let ring = []; for (const { y } of g.values()) if (y.o === id) { d.set(y.id, 0); ring.push(y.id); }
    for (let k = 1; ring.length && k < 12; k++) { const next = []; for (const a of ring) for (const b of g.get(a).to) { const y = g.get(b).y; if (d.has(b) || (y.o !== null && y.o !== id)) continue; d.set(b, k); next.push(b); } ring = next; } return d; });
  // the species living in an empire, most pops first: { id, n, pops, pf, tol, add } where add is what its colonies show above the game's table
  const folk = (s, id) => keep(s, 'folk' + id, () => { const f = s.folk; if (!f || !f.at || !f.sp) return []; const m = new Map();
    for (const c of s.colonies) { if (c.c !== id) continue; const at = f.at[c.id]; if (!at) continue; for (const [sp, , n, , , hab] of at.g || []) { const q = f.sp[sp]; if (!q) continue; const e = m.get(sp) || m.set(sp, { id: sp, n: q.n, pops: 0, pf: q.pf || '', tol: q.tol || 0, gap: [] }).get(sp); e.pops += n;
      const b = c.ck ? Hab.base(e.pf, e.tol, c.ck) : null; if (b !== null && typeof hab === 'number' && hab < 100 && b < 100) e.gap.push(hab - b); } }
    const l = [...m.values()].sort((a, b) => b.pops - a.pops); for (const e of l) { const g = e.gap.sort((a, b) => a - b); e.add = g.length ? g[Math.floor((g.length - 1) / 2)] : null; delete e.gap; }
    const known = l.filter(e => e.add !== null), all = known.length ? known.map(e => e.add).sort((a, b) => a - b)[Math.floor((known.length - 1) / 2)] : 0; for (const e of l) if (e.add === null) { e.add = all; e.guess = 1; } return l; });
  // how well a world of that class suits one species of the empire, percent; null when nothing can be said
  const fit = (e, ck) => { const b = Hab.base(e.pf, e.tol, ck); return b === null ? null : Math.max(0, Math.min(100, Math.round(b + (b >= 100 ? 0 : e.add)))); };
  function suit(s, id, ck) { const l = folk(s, id).slice(0, 6).map(e => ({ e, h: fit(e, ck) })).filter(q => q.h !== null); if (!l.length) return null; const best = l.reduce((a, b) => (b.h > a.h ? b : a)); return { main: l[0], best }; }
  // worlds the empire could settle: inside its own space, or in free systems within three jumps of it
  const sites = (s, id) => keep(s, 'sites' + id, () => { if (!has(s)) return []; const g = net(s), d = reach(s, id), o = [];
    for (const p of s.free) { const n = g.get(p.sys); if (!n || !d.has(p.sys) || d.get(p.sys) > 3) continue; const q = suit(s, id, p.ck); o.push({ p, y: n.y, jumps: d.get(p.sys), h: q ? q.best.h : null, by: q ? q.best.e : null, hm: q ? q.main.h : null, main: q ? q.main.e : null, score: (q ? q.best.h : 30) * p.size / 100 * (d.get(p.sys) ? 1 - d.get(p.sys) * .08 : 1.1) }); }
    return o.sort((a, b) => b.score - a.score); });
  const depSum = y => Object.values(y.dep || {}).reduce((a, b) => a + b, 0);
  // free systems one or two jumps from the border
  const claims = (s, id) => keep(s, 'claims' + id, () => { const g = net(s), d = reach(s, id), o = [], free = new Map(); for (const p of s.free || []) free.set(p.sys, (free.get(p.sys) || 0) + 1);
    for (const [k, j] of d) { const n = g.get(k), y = n.y; if (!j || j > 2 || y.o !== null) continue; const near = new Set(), ahead = [...n.to].filter(t => { const z = g.get(t).y; if (z.o !== null && z.o !== id) near.add(z.o); return z.o === null && (d.get(t) || 0) > j; }).length;
      o.push({ y, jumps: j, sum: depSum(y), worlds: free.get(k) || 0, lanes: n.to.size, rivals: [...near], ahead, score: depSum(y) + (free.get(k) || 0) * 18 + (j === 1 ? 6 : 0) + near.size * 4 + (n.to.size <= 2 ? 3 : 0) }); }
    return o.sort((a, b) => b.score - a.score); });
  // border systems: who stands outside each, and how many of the empire's systems can only be reached through it
  const chokes = (s, id) => keep(s, 'chokes' + id, () => { const g = net(s), own = [...g.values()].filter(n => n.y.o === id).map(n => n.y.id), mine = new Set(own), out = k => [...g.get(k).to].filter(t => !mine.has(t)), border = own.filter(k => out(k).length);
    if (!border.length) return { own: own.length, border: [], sealed: true };
    const flood = skip => { const seen = new Set(), st = []; for (const b of border) if (b !== skip) { seen.add(b); st.push(b); } while (st.length) for (const t of g.get(st.pop()).to) if (mine.has(t) && t !== skip && !seen.has(t)) { seen.add(t); st.push(t); } return seen; };
    const open = flood(null), faces = new Map(); // faces: foreign empire -> our border systems that touch it
    for (const b of border) for (const t of out(b)) { const o = g.get(t).y.o; if (o !== null) (faces.get(o) || faces.set(o, new Set()).get(o)).add(b); }
    const l = border.map(b => { const seen = flood(b), behind = own.filter(k => k !== b && open.has(k) && !seen.has(k)), o = out(b), who = [...new Set(o.map(t => g.get(t).y.o).filter(v => v !== null))];
      return { y: g.get(b).y, behind: behind.length, ids: behind, who, wild: o.filter(t => g.get(t).y.o === null).length, doors: o.length, only: who.filter(w => faces.get(w).size === 1) }; });
    return { own: own.length, border: l.sort((a, b) => b.behind - a.behind || b.only.length - a.only.length || a.doors - b.doors), faces }; });
  return { has, net, reach, folk, fit, suit, sites, claims, chokes, depSum };
})();

const Grow = H => {
  const { S, cur, emp, esc, N, $, link, nm, place, visible, V, LEVEL } = H; S.gr = { v: 'site', map: true, far: true, all: false };
  const GOLD = '#ffd98a', GOOD = '#8fd694', MID = '#e9e4d6', LOW = '#ff9d76', CAP = 60; const res = k => (cur().meta.res && cur().meta.res[k]) || k;
  const hue = h => (h === null ? MID : h >= 70 ? GOOD : h >= 40 ? GOLD : LOW), pct = h => (h === null ? '<span class="mut">모름</span>' : `<b style="color:${hue(h)}">${h}%</b>`);
  const tier = y => (y.sb ? esc((LEVEL && LEVEL[y.sb]) || y.sb) : '<span class="mut">기지 없음</span>'), weak = y => !y.sb || y.sb === 'outpost';
  const deps = y => Object.entries(y.dep || {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${esc(res(k))} ${N(v)}`).join(', ') || '<span class="mut">없음</span>';
  const who = () => S.focus;
  function siteList() { const l = Expand.sites(cur(), who()); return S.gr.far ? l : l.filter(q => !q.jumps); }
  const spots = () => (S.gr.map && S.tab === 'grow' ? marks() : null);
  function marks() {
    const s = cur(); if (!s) return null; const id = who();
    if (S.gr.v === 'site') { if (!Expand.has(s)) return null; const m = new Map(); for (const q of siteList()) { const e = m.get(q.y.id); if (!e || (q.h || 0) > (e.h || 0)) m.set(q.y.id, { h: q.h, n: (e ? e.n : 0) + 1 }); else e.n++; } return [...m].map(([k, v]) => [k, hue(v.h), v.n]); }
    if (S.gr.v === 'claim') return Expand.claims(s, id).slice(0, 40).map((q, i) => [q.y.id, i < 10 ? GOLD : MID, 1]);
    return Expand.chokes(s, id).border.filter(q => q.behind || q.only.length).map(q => [q.y.id, weak(q.y) ? LOW : GOOD, q.behind > 1 ? q.behind : 1]);
  }
  function site() {
    const s = cur(), id = who(); if (!Expand.has(s)) return '<p>이 기록은 1.3 이전에 만든 요약이라 빈 행성 정보가 들어 있지 않습니다.</p><p class="mut">세이브 파일이 아직 남아 있으면 프로그램을 다시 켤 때 자동으로 채워집니다. "차지할 성계"와 "국경 요충지"는 이 기록에서도 볼 수 있습니다.</p>';
    const all = Expand.sites(s, id), l = siteList(), inside = all.filter(q => !q.jumps).length, f = Expand.folk(s, id), part = S.gr.all ? l : l.slice(0, CAP), two = part.some(q => q.main && q.by && q.by.id !== q.main.id);
    const row = q => `<tr><td><button class="link" data-sys="${q.y.id}">${esc(q.p.n)}</button><div class="mut sm">${esc(q.p.cls)}${q.p.moon ? ', 위성' : ''}${q.p.dark ? ', 미탐사' : ''}</div></td><td class="n">${N(q.p.size)}</td><td class="n">${pct(q.h)}${q.by && q.main && q.by.id !== q.main.id ? `<div class="mut sm">${esc(q.by.n)}</div>` : ''}</td>${two ? `<td class="n">${q.main && q.by && q.by.id !== q.main.id ? pct(q.hm) : ''}</td>` : ''}<td>${q.jumps ? `국경 밖 ${q.jumps}번 도약` : '<b>우리 영토 안</b>'}<div class="mut sm">${place(q.y.id)}</div></td><td class="t sm">${q.p.md ? esc(q.p.md.join(', ')) : ''}</td></tr>`;
    return `<p class="mut sm">아무도 살지 않는 거주 가능 행성 가운데 우리 영토 안에 있거나, 다른 나라 땅을 지나지 않고 3번 도약 안에 닿는 곳입니다. 크기와 적합도가 높을수록 위에 나옵니다.</p>
      <div class="row" style="margin:6px 0"><label class="ck"><input type="checkbox" id="grFar" ${S.gr.far ? 'checked' : ''}> 국경 밖 행성도 보기</label><span class="mut sm">영토 안 ${N(inside)}곳, 국경 밖 ${N(all.length - inside)}곳</span></div>
      ${l.length ? `<table class="tight lft gsite"><thead><tr><th>행성</th><th class="n">크기</th><th class="n" title="이 나라 종족 가운데 가장 잘 맞는 종족 기준">추정 적합도</th>${two ? '<th class="n" title="인구가 가장 많은 종족 기준">주 종족</th>' : ''}<th>위치</th><th>행성 특징</th></tr></thead><tbody>${part.map(row).join('')}</tbody></table>${l.length > part.length ? `<p><button id="grAll">나머지 ${N(l.length - part.length)}곳도 보기</button></p>` : ''}` : '<p class="mut">조건에 맞는 빈 행성이 없습니다.</p>'}
      ${f.length ? `<p class="mut sm">적합도는 추정값입니다. 게임 파일의 종족 선호 표(선호하는 기후 80%, 같은 계열 60%, 그 밖 20% 등)에, 이 나라 식민지에서 실제로 적용되고 있는 보정을 더했습니다. 주 종족은 ${esc(f[0].n)}${f[0].guess ? '' : `(보정 ${f[0].add >= 0 ? '+' : ''}${f[0].add}%)`}입니다. 행성마다 붙는 고유 보정과 앞으로 얻을 기술은 들어 있지 않으니, 게임에서 행성을 눌러 본 값과 다를 수 있습니다.</p>` : '<p class="mut sm">이 나라의 종족 정보를 읽지 못해 적합도를 계산하지 못했습니다.</p>'}`;
  }
  function claim() {
    const s = cur(), id = who(), l = Expand.claims(s, id), part = S.gr.all ? l : l.slice(0, CAP);
    const row = (q, i) => `<tr><td>${i < 10 ? `<span class="sw" style="background:${GOLD}"></span> ` : ''}${place(q.y.id)}<div class="mut sm">${esc((s.meta.stars && s.meta.stars[q.y.st]) || '')}</div></td><td class="n">${q.jumps}</td><td class="t">${deps(q.y)}</td><td class="n">${q.worlds ? N(q.worlds) : ''}</td><td class="n">${q.lanes}</td><td class="t">${q.rivals.filter(visible).map(link).join(', ') || '<span class="mut">없음</span>'}</td><td class="n">${q.ahead ? N(q.ahead) : ''}</td></tr>`;
    return `<p class="mut sm">주인이 없고 우리 국경에서 1~2번 도약 안에 있는 성계입니다. 자원, 거주 가능 행성, 다른 나라와 맞닿는지를 따져 위에서부터 늘어놓았고, 앞의 10곳은 지도에 금색으로 표시됩니다.</p>
      ${l.length ? `<table class="tight lft gclaim"><thead><tr><th>성계</th><th class="n">도약</th><th>자원</th><th class="n" title="아무도 살지 않는 거주 가능 행성">빈 행성</th><th class="n" title="이 성계에서 나가는 항로 수">항로</th><th title="이 성계와 바로 맞닿은 다른 나라">맞닿은 나라</th><th class="n" title="이 성계를 지나야 닿는, 더 바깥의 주인 없는 성계">그 너머</th></tr></thead><tbody>${part.map(row).join('')}</tbody></table>${l.length > part.length ? `<p><button id="grAll">나머지 ${N(l.length - part.length)}곳도 보기</button></p>` : ''}` : '<p class="mut">국경 가까이에 주인 없는 성계가 남아 있지 않습니다.</p>'}
      <p class="mut sm">자원은 성계 안 매장지를 더한 수이고, 항성 기지를 지은 뒤 채굴 · 연구 기지를 올려야 들어옵니다.</p>`;
  }
  function choke() {
    const s = cur(), id = who(), c = Expand.chokes(s, id); if (!c.own) return '<p class="mut">이 나라는 가진 성계가 없습니다.</p>'; if (c.sealed) return '<p class="mut">이 나라의 성계는 바깥과 항로로 이어져 있지 않습니다.</p>';
    const key = c.border.filter(q => q.behind || q.only.length), rest = c.border.length - key.length, part = S.gr.all ? c.border : key.slice(0, CAP);
    const row = q => `<tr><td><span class="sw" style="background:${weak(q.y) ? LOW : GOOD}"></span> ${place(q.y.id)}</td><td class="n">${q.behind ? `<b>${N(q.behind)}</b>` : ''}</td><td class="t">${q.who.filter(visible).map(w => `${link(w)}${q.only.includes(w) ? ' <span class="tg r">유일한 길목</span>' : ''}`).join(', ') || ''}${q.wild ? `${q.who.length ? ', ' : ''}<span class="mut">주인 없는 성계 ${q.wild}곳</span>` : ''}</td><td class="n">${q.doors}</td><td>${weak(q.y) ? `<span style="color:${LOW}">${tier(q.y)}</span>` : tier(q.y)}</td><td>${(q.y.inh || []).includes(id) ? '있음' : '<span class="mut">없음</span>'}</td></tr>`;
    const thin = [...(c.faces || [])].filter(([w, l]) => visible(w) && emp(w) && l.size <= 2).sort((a, b) => a[1].size - b[1].size);
    return `<p class="mut sm">국경 성계 ${N(c.border.length)}곳 가운데, 막으면 뒤쪽 성계가 지켜지거나 이웃 나라로 가는 하나뿐인 길목인 곳입니다. "뒤에 있는 성계"는 바깥에서 그 성계를 지나야만 닿을 수 있는 우리 성계 수입니다.</p>
      ${part.length ? `<table class="tight lft gchoke"><thead><tr><th>성계</th><th class="n" title="바깥에서 이 성계를 지나야만 닿는 우리 성계">뒤에 있는 성계</th><th>맞닿은 곳</th><th class="n" title="이 성계에서 영토 밖으로 나가는 항로 수">바깥 항로</th><th>항성 기지</th><th>초광속 억제기</th></tr></thead><tbody>${part.map(row).join('')}</tbody></table>` : '<p class="mut">특별히 길목이 되는 국경 성계가 없습니다. 국경이 넓게 열려 있다는 뜻입니다.</p>'}
      ${!S.gr.all && rest > 0 ? `<p><button id="grAll">나머지 국경 성계 ${N(rest)}곳도 보기</button></p>` : ''}
      ${thin.length ? `<h4>길목이 좁은 이웃</h4><p>${thin.map(([w, l]) => `${link(w)} <span class="mut">${l.size}곳으로만 닿음: </span>${[...l].map(place).join(', ')}`).join('<br>')}</p>` : ''}
      <p class="mut sm"><span class="sw" style="background:${LOW}"></span> 기지가 없거나 전초 기지뿐인 길목 <span class="sw" style="background:${GOOD};margin-left:10px"></span> 기지를 올린 길목. 항로와 열려 있는 웜홀만 따졌습니다. 관문, L-게이트, 도약 추진으로 건너뛰는 길은 셈에 넣지 않았습니다.</p>`;
  }
  function html() {
    const s = cur(), id = who(), c = emp(id); if (!c) return '<h3>확장</h3><p class="mut">나라를 고르면 확장 후보지와 요충지가 나옵니다.</p>';
    const tabs = [['site', '개척할 행성'], ['claim', '차지할 성계'], ['choke', '국경 요충지']];
    return `<h3>확장 후보지와 요충지</h3><div class="row" style="margin:8px 0 4px">${V.seg('grv', S.gr.v, tabs, '보기')}<label class="ck"><input type="checkbox" id="grMap" ${S.gr.map ? 'checked' : ''}> 지도에 표시</label><button id="grFit">지도에서 모두 보기</button></div>${S.gr.v === 'site' ? site() : S.gr.v === 'claim' ? claim() : choke()}`;
  }
  function click(q) { let t; if ((t = q('[data-grv]'))) { S.gr.v = t.dataset.grv; S.gr.all = false; H.pane(); $('pane').scrollTop = 0; return true; } if (q('#grAll')) { S.gr.all = true; H.pane(); return true; }
    if (q('#grFit')) { const l = marks() || []; if (l.length) H.fit(l.map(x => x[0])); return true; } return false; }
  function change(e) { if (e.id === 'grMap') { S.gr.map = e.checked; H.pane(); return true; } if (e.id === 'grFar') { S.gr.far = e.checked; S.gr.all = false; H.pane(); return true; } return false; }
  return { html, click, change, spots };
};
if (typeof module !== 'undefined') module.exports = { Expand, Grow };
