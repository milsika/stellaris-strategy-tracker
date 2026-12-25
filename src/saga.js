// The chronicle: what happened in the galaxy, read off every record of a campaign. Chron works the events out, Saga shows them year by year.
const Chron = (() => {
  const at = d => Render.dateNum(d), cc = i => `{c${i}}`, ss = i => `{s${i}}`, day = d => typeof d === 'string' && /^\d+\.\d+\.\d+$/.test(d);
  const KINDS = { war: '전쟁', land: '영토', pact: '연방과 종속', rise: '나라의 흥망', gal: '은하 공동체', rule: '통치자', build: '거대 구조물', grow: '발전' };
  const memo = new WeakMap(), books = new WeakMap();
  // An event: { d: the day, or the record it was first seen in; a: set when the day is not known (the record before, '' when there is none); k: kind; lv: 2 big, 1, 0 small; c: countries in it; t: text with {c..} and {s..} for names }
  function build(snaps) {
    const last = snaps[snaps.length - 1]; if (!last) return []; const hit = memo.get(last); if (hit && hit.n === snaps.length && hit.f === snaps[0]) return hit.E;
    const E = [], names = l => l.map(cc).join(', '), add = (d, k, lv, c, t, a) => E.push({ d, k, lv, c: [...new Set(c.filter(x => x !== null && x !== undefined))], t, ...(a === undefined ? {} : { a }) });
    const major = (s, i) => !!(s.countries[i] && s.countries[i].major), pct = v => Math.round((v || 0) * 100), nul = v => (v === undefined || v === null ? null : v), me = last.meta.player;

    // ---- what the save dates itself: these days are exact, also long before the first record
    const first = pick => { const m = new Map(); snaps.forEach((s, k) => { for (const x of pick(s) || []) if (!m.has(x.id)) m.set(x.id, { x, k }); }); return [...m.values()]; };
    const born = (k, kind, lv, c, t, when) => (day(when) ? add(when, kind, lv, c, t) : add(snaps[k].meta.date, kind, lv, c, t, k ? snaps[k - 1].meta.date : ''));
    for (const { x: w, k } of first(s => s.wars)) born(k, 'war', 2, [...w.att, ...w.def], `전쟁 "${w.name}"이(가) 시작됐습니다. 공격 ${names(w.att)} / 방어 ${names(w.def)}${w.aGoal ? `, 공격 측 목표 ${w.aGoal}` : ''}`, w.start);
    for (const { x: f, k } of first(s => s.federations)) born(k, 'pact', 2, f.members, `연방 "${f.name}"이(가) 만들어졌습니다${f.kind ? ` (${f.kind})` : ''}. 처음 확인한 회원국: ${names(f.members)}`, f.start);
    const g = last.community; if (g) { if (day(g.formed)) add(g.formed, 'gal', 2, [], '은하 공동체가 만들어졌습니다.'); if (day(g.est)) add(g.est, 'gal', 1, [], '은하 평의회가 세워졌습니다.'); }
    const res = new Map(); for (const s of snaps) for (const r of (s.community && s.community.pass) || []) if (day(r.d)) res.set(`${r.n}|${r.d}`, r); for (const r of res.values()) add(r.d, 'gal', 0, [r.by], `결의안 "${r.n}"이(가) 통과됐습니다${nul(r.by) !== null ? ` (발의 ${cc(r.by)})` : ''}.`);
    if (Life.has(last)) { const ids = new Set(); for (const s of snaps) for (const c of Object.values(s.countries)) if (c.major) ids.add(c.id);
      for (const id of ids) for (const r of Life.reigns(snaps, snaps.length - 1, id).l) { const t = `${r.l.name}이(가) ${cc(id)}의 통치자가 됐습니다.`, lv = id === me ? 1 : 0; if (r.from && !r.back) { if (at(r.from) > at('2200.01.01')) add(r.from, 'rule', lv, [id], t); } else { const k = snaps.findIndex(s => s.meta.date === r.first); if (k > 0) add(r.first, 'rule', lv, [id], t, snaps[k - 1].meta.date); } } }

    // ---- what only shows as a difference between two records: it happened somewhere between them
    for (let k = 1; k < snaps.length; k++) {
      const a = snaps[k - 1], b = snaps[k], A = a.meta.date, B = b.meta.date;
      const bw = new Map((b.wars || []).map(w => [w.id, w])); for (const w of a.wars || []) { const n = bw.get(w.id); if (!n) { add(B, 'war', 2, [...w.att, ...w.def], `전쟁 "${w.name}"이(가) 끝났습니다.${w.aEx !== undefined ? ` 마지막으로 본 전쟁 피로도는 공격 ${pct(w.aEx)}%, 방어 ${pct(w.dEx)}%였습니다.` : ''}`, A); continue; } const j = [...n.att, ...n.def].filter(x => !w.att.includes(x) && !w.def.includes(x)); if (j.length) add(B, 'war', 1, j, `${names(j)}이(가) 전쟁 "${w.name}"에 참전했습니다.`, A); }
      const ao = new Map(a.systems.map(y => [y.id, y.o])), moved = new Map(); for (const y of b.systems) { const p = ao.get(y.id); if (p === undefined || p === y.o) continue; const key = `${p}>${y.o}`; (moved.get(key) || moved.set(key, { p, q: y.o, l: [] }).get(key)).l.push(y.id); }
      for (const { p, q, l } of moved.values()) { const pm = p !== null && (major(a, p) || major(b, p)), qm = q !== null && (major(a, q) || major(b, q)), some = l.slice(0, 5).map(ss).join(', ') + (l.length > 5 ? ` 외 ${l.length - 5}곳` : '');
        if (p === null) { if (qm) add(B, 'land', 0, [q], `${cc(q)}이(가) 빈 성계 ${l.length}곳을 차지했습니다: ${some}`, A); } else if (q === null) { if (pm) add(B, 'land', 1, [p], `${cc(p)}이(가) 성계 ${l.length}곳을 잃어 빈 성계가 됐습니다: ${some}`, A); } else if (pm || qm) add(B, 'land', pm && qm && l.length >= 3 ? 2 : 1, [p, q], `${cc(p)}의 성계 ${l.length}곳이 ${cc(q)}에게 넘어갔습니다: ${some}`, A); }
      const bf = new Map((b.federations || []).map(f => [f.id, f])); for (const f of a.federations || []) { const n = bf.get(f.id); if (!n) { add(B, 'pact', 2, f.members, `연방 "${f.name}"이(가) 해체됐습니다.`, A); continue; } const inn = n.members.filter(x => !f.members.includes(x)), out = f.members.filter(x => !n.members.includes(x)); if (inn.length) add(B, 'pact', 1, inn, `${names(inn)}이(가) 연방 "${n.name}"에 가입했습니다.`, A); if (out.length) add(B, 'pact', 1, out, `${names(out)}이(가) 연방 "${n.name}"에서 떠났습니다.`, A); if (n.lvl > f.lvl) add(B, 'pact', 0, n.members, `연방 "${n.name}"이(가) ${n.lvl}단계가 됐습니다.`, A); if (nul(n.leader) !== null && nul(f.leader) !== null && n.leader !== f.leader) add(B, 'pact', 0, [n.leader, ...n.members], `연방 "${n.name}"의 의장국이 ${cc(n.leader)}(으)로 바뀌었습니다.`, A); }
      const M = s => new Map(Object.values(s.countries).filter(c => c.major && Nomad.lives(c)).map(c => [c.id, c])), ia = M(a), ib = M(b);
      for (const c of ia.values()) if (!ib.has(c.id)) add(B, 'rise', 2, [c.id], `${cc(c.id)}이(가) 사라졌습니다.`, A);
      for (const c of ib.values()) { const o = ia.get(c.id); if (!o) { if (c.systems > 0) add(B, 'rise', 2, [c.id], `새 나라 ${cc(c.id)}이(가) 나타났습니다.`, A); continue; } if (o.type !== c.type) add(B, 'rise', 2, [c.id], c.type === 'awakened_fallen_empire' ? `몰락 제국 ${cc(c.id)}이(가) 깨어났습니다.` : `${cc(c.id)}의 성격이 바뀌었습니다.`, A); if (o.systems && !c.systems) add(B, 'rise', 2, [c.id], `${cc(c.id)}이(가) 영토를 모두 잃었습니다.`, A);
        if (o.overlord !== undefined && c.overlord !== undefined) { const x = nul(o.overlord), y = nul(c.overlord); if (x !== y) add(B, 'pact', 2, [c.id, x, y], x === null ? `${cc(c.id)}이(가) ${cc(y)}의 종속국이 됐습니다.` : y === null ? `${cc(c.id)}이(가) ${cc(x)}의 종속에서 벗어났습니다.` : `${cc(c.id)}의 지배국이 ${cc(x)}에서 ${cc(y)}(으)로 바뀌었습니다.`, A); }
        const nw = (x, y) => (x && y ? y.filter(q => !x.includes(q)) : []), pk = nw(o.perks, c.perks), tr = nw(o.trads, c.trads); if (pk.length) add(B, 'grow', 0, [c.id], `${cc(c.id)}이(가) 승격 특전을 골랐습니다: ${pk.join(', ')}`, A); if (tr.length) add(B, 'grow', 0, [c.id], `${cc(c.id)}이(가) 전통을 완성했습니다: ${tr.join(', ')}`, A);
        const tk = Lab.of(a, o) && Lab.of(b, c) ? Lab.gained(a, b, c.id).filter(x => Lab.MARKS.includes(x.key)) : []; if (tk.length) add(B, 'grow', 1, [c.id], `${cc(c.id)}이(가) 핵심 기술을 마쳤습니다: ${tk.map(x => x.n).join(', ')}`, A); }
      const threat = s => new Map(Object.values(s.countries).filter(c => !c.major && (Kind.of(c.type) === 'crisis' || c.type === 'awakened_marauders') && Nomad.lives(c)).map(c => [c.id, c])), ta = threat(a), tb = threat(b);
      for (const c of tb.values()) if (!ta.has(c.id)) add(B, 'rise', 2, [c.id], c.type === 'awakened_marauders' ? `약탈자 무리 ${cc(c.id)}이(가) 하나로 뭉쳐 정복에 나섰습니다.` : `위기 세력 ${cc(c.id)}이(가) 나타났습니다.`, A); for (const c of ta.values()) if (!tb.has(c.id)) add(B, 'rise', 2, [c.id], `${cc(c.id)}이(가) 사라졌습니다.`, A);
      const ga = a.community, gb = b.community; if (!ga && gb && !day(gb.formed)) add(B, 'gal', 2, [], '은하 공동체가 만들어졌습니다.', A);
      if (ga && gb) { const inn = gb.members.filter(x => !ga.members.includes(x)), out = ga.members.filter(x => !gb.members.includes(x)); if (inn.length) add(B, 'gal', 1, inn, `${names(inn)}이(가) 은하 공동체에 들어왔습니다.`, A); if (out.length) add(B, 'gal', 1, out, `${names(out)}이(가) 은하 공동체에서 나갔습니다.`, A);
        const ci = (gb.council || []).filter(x => !(ga.council || []).includes(x)), co = (ga.council || []).filter(x => !(gb.council || []).includes(x)); if ((ga.council || []).length && (ci.length || co.length)) add(B, 'gal', 1, [...ci, ...co], `은하 평의회 구성이 바뀌었습니다.${ci.length ? ` 들어온 나라 ${names(ci)}.` : ''}${co.length ? ` 나간 나라 ${names(co)}.` : ''}`, A);
        if (ga.cust !== undefined && gb.cust !== undefined && nul(ga.cust) !== nul(gb.cust)) add(B, 'gal', 2, [gb.cust, ga.cust], nul(gb.cust) !== null ? `${cc(gb.cust)}이(가) 은하 공동체의 관리인이 됐습니다.` : `${cc(ga.cust)}의 관리인 임기가 끝났습니다.`, A);
        if (ga.emp !== undefined && gb.emp !== undefined && nul(ga.emp) !== nul(gb.emp)) add(B, 'gal', 2, [gb.emp, ga.emp], nul(gb.emp) !== null ? `${cc(gb.emp)}이(가) 은하 황제가 되어 은하 제국을 선포했습니다.` : '은하 제국이 무너졌습니다.', A); }
      if (a.megas && b.megas) { const key = m => `${m.sys}|${m.t}`, had = new Set(a.megas.map(key)); for (const m of b.megas) if (major(b, m.c) && !had.has(key(m))) add(B, 'build', 1, [m.c], `${cc(m.c)}의 ${ss(m.sys)}에 거대 구조물 "${m.t}"이(가) 들어섰습니다.`, A); }
    }
    E.forEach((e, i) => { e.i = i; }); E.sort((x, y) => at(x.d) - at(y.d) || (x.a === undefined ? 0 : 1) - (y.a === undefined ? 0 : 1) || x.i - y.i); E.forEach((e, i) => { e.i = i; });
    memo.set(last, { n: snaps.length, f: snaps[0], E }); return E;
  }
  // names for the placeholders: a country keeps the name of the newest record that knows it
  function namer(snaps) {
    const last = snaps[snaps.length - 1]; let m = books.get(last); if (!m || m.n !== snaps.length) { const C = new Map(), Y = new Map(); for (const s of snaps) { for (const c of Object.values(s.countries)) C.set(c.id, c.name); for (const y of s.systems) Y.set(y.id, y.n); } books.set(last, m = { n: snaps.length, C, Y }); }
    return (k, i) => (k === 'c' ? m.C.get(i) || '알 수 없는 세력' : m.Y.get(i) || '이름 없는 성계');
  }
  const when = e => (e.a === undefined ? Render.dateKo(e.d) : e.a ? `${Render.dateKo(e.a)}에서 ${Render.dateKo(e.d)} 사이` : `${Render.dateKo(e.d)} 이전`);
  const index = (snaps, e) => { const k = snaps.findIndex(s => at(s.meta.date) >= at(e.d)); return k < 0 ? snaps.length - 1 : k; }; // the first record that already shows it
  // the chronicle as plain lines, oldest first, for a prompt or the clipboard
  function lines(snaps, l, name) { const nm = name || namer(snaps); return l.map(e => `- ${when(e)} [${KINDS[e.k]}] ${Diff.plain(e.t, nm)}`); }
  return { KINDS, build, namer, when, index, lines };
})();

const Saga = H => {
  const { S, emp, esc, N, $, link, place, visible, V } = H; const at = Render.dateNum; S.sg = { v: 'log', who: 'all', lv: 0, off: [], fresh: true };
  const CAP = 700;
  function picked() { // the events that pass the filters, oldest first, and how many each kind has before the kind filter
    const all = Chron.build(S.snaps), me = S.snaps[S.snaps.length - 1].meta.player, n = {};
    const l = all.filter(e => (S.sg.who === 'all' || !e.c.length || e.c.includes(me)) && e.lv >= S.sg.lv && (!e.c.length || e.c.some(visible)));
    for (const e of l) n[e.k] = (n[e.k] || 0) + 1; return { all, l: l.filter(e => !S.sg.off.includes(e.k)), n };
  }
  const name = () => { const f = Chron.namer(S.snaps); return (k, i) => (k === 'c' && !visible(i) ? '미확인 제국' : f(k, i)); };
  const show = (e, nm) => Diff.render(e.t, nm, (k, i, w) => (k === 't' ? esc(w) : k === 'c' ? (emp(i) && emp(i).major && visible(i) ? link(i) : esc(w)) : place(i) || esc(w)));
  // the game's own timeline of one empire, and how early it was with each thing that others went through as well
  function line() {
    const s = H.cur(), c = emp(S.focus); if (!c) return ''; if (!s.dig || !s.dig.tn) return '<p>이 기록은 1.12 이전에 만든 요약이라 게임 연표가 들어 있지 않습니다.</p><p class="mut">세이브 파일이 아직 남아 있으면 프로그램을 다시 켤 때 자동으로 채워집니다. 같은 세이브를 다시 불러와도 됩니다.</p>';
    if (c.id !== s.meta.player && S.set.intel && !Intel.sees(c, 'all')) return '<p class="mut">이 나라의 연표를 볼 만큼 첩보 정보가 없습니다.</p>'; const tn = s.dig.tn, l = c.tl || [], first = new Map();
    const lands = V.majors(s).filter(x => x.id === c.id || !S.set.intel || Intel.sees(x, 'all')); for (const x of lands) { const seen = new Set(); for (const e of x.tl || []) { const k = tn[e[1]][0]; if (seen.has(k)) continue; seen.add(k); (first.get(k) || first.set(k, []).get(k)).push([at(e[0]), x.id]); } } for (const q of first.values()) q.sort((a, b) => a[0] - b[0]);
    const what = t => (!t ? '' : t[0] === 'c' ? (visible(+t.slice(1)) ? link(+t.slice(1)) : '<span class="mut">미확인 제국</span>') : place(+t.slice(1))), run = S.sg.fresh ? [...l].reverse() : l, years = []; for (const e of run) { const y = +e[0].split('.')[0], p = years[years.length - 1]; if (p && p.y === y) p.l.push(e); else years.push({ y, l: [e] }); }
    const once = new Set(), order = new Map(); for (const e of l) { const k = tn[e[1]][0]; if (once.has(k)) continue; once.add(k); const q = first.get(k); if (q.length > 1) order.set(e, [q.findIndex(z => z[1] === c.id) + 1, q.length]); }
    const md = d => { const [, m, dd] = d.split('.').map(Number); return `${m}월 ${dd}일`; }, row = e => { const o = order.get(e); return `<li class="lv1"><span class="mut">${md(e[0])}</span><span class="evt"><b>${esc(tn[e[1]][1])}</b>${e[2] ? ` ${what(e[2])}` : ''}${e[3] ? ` <span class="mut">${esc(e[3])}</span>` : ''}${o ? ` <span class="sm ${o[0] === 1 ? 'brass' : 'mut'}">${o[1]}개국 가운데 ${o[0]}번째</span>` : ''}</span></li>`; };
    const cmp = lands.map(x => { const t = x.tl || []; let a = 0; for (const q of first.values()) if (q.length > 1 && q[0][1] === x.id) a++; return { c: x, n: t.length, a, z: t[t.length - 1] }; }).filter(q => q.n).sort((a, b) => b.a - a.a || b.n - a.n);
    return `<h3>${esc(c.name)} 연표 <span class="mut sm">${N(l.length)}건</span></h3><div class="row" style="margin:8px 0 2px">${V.seg('sgn', S.sg.fresh ? '1' : '0', [['1', '최근부터'], ['0', '처음부터']], '순서')}</div><p class="sm mut">게임이 나라마다 적어 두는 연표입니다. 다른 나라도 겪은 일에는 몇 번째로 겪었는지가 붙습니다.</p>${l.length ? years.map(q => `<h4 class="yr">${q.y}년 <span class="mut sm">${q.l.length}건</span></h4><ul class="evs tl">${q.l.map(row).join('')}</ul>`).join('') : '<p class="mut">연표에 적힌 일이 없습니다.</p>'}
      ${cmp.length > 1 ? `<h3>나라별 비교</h3><table class="tight fk"><thead><tr><th>나라</th><th>연표에 적힌 일</th><th>가장 먼저 겪은 일</th><th class="t">마지막에 적힌 일</th></tr></thead><tbody>${cmp.map(q => `<tr class="${q.c.player ? 'me' : ''}"><td>${link(q.c.id)}</td><td>${N(q.n)}</td><td>${q.a || ''}</td><td class="t">${esc(tn[q.z[1]][1])}<div class="mut sm">${esc(Render.dateKo(q.z[0]))}</div></td></tr>`).join('')}</tbody></table>` : ''}`;
  }
  function html() { return `<div class="row" style="margin:0 0 4px">${V.seg('sgv', S.sg.v, [['log', '기록에서 뽑은 연대기'], ['tl', '게임의 나라별 연표']], '보기')}</div>${S.sg.v === 'tl' ? line() : log()}`; }
  function log() {
    if (S.snaps.length < 2) return '<h3>연대기</h3><p>기록이 두 개 이상 있어야 연대기를 만들 수 있습니다.</p><p class="mut">같은 캠페인의 세이브를 더 넣으면 전쟁, 영토 변화, 통치자 교체 같은 일이 해마다 정리됩니다. 자동 저장 파일을 여러 개 넣어 두면 촘촘해집니다.</p>';
    const { l, n } = picked(), nm = name(), run = S.sg.fresh ? [...l].reverse() : l, part = run.slice(0, CAP), years = []; for (const e of part) { const y = +e.d.split('.')[0], p = years[years.length - 1]; if (p && p.y === y) p.l.push(e); else years.push({ y, l: [e] }); }
    const md = d => { const [, m, dd] = d.split('.').map(Number); return `${m}월 ${dd}일`; }, a = S.snaps[0].meta.date, z = S.snaps[S.snaps.length - 1].meta.date;
    const row = e => `<li class="lv${e.lv}${e.a === undefined ? '' : ' ap'}"><button class="link" data-sgo="${Chron.index(S.snaps, e)}" title="${esc(Chron.when(e))}">${md(e.d)}${e.a === undefined ? '' : ' 이전'}</button><span class="evk k-${e.k}">${Chron.KINDS[e.k]}</span><span class="evt">${show(e, nm)}</span></li>`;
    return `<h3>연대기 <span class="mut sm">사건 ${N(l.length)}건</span></h3><div class="row" style="margin:8px 0 2px">${V.seg('sgw', S.sg.who, [['all', '모든 나라'], ['me', '내 제국과 관련']], '나라 범위')}${V.seg('sgl', String(S.sg.lv), [['0', '모든 사건'], ['1', '작은 일 빼고'], ['2', '큰 사건만']], '사건 크기')}${V.seg('sgn', S.sg.fresh ? '1' : '0', [['1', '최근부터'], ['0', '처음부터']], '순서')}</div>
      <div class="chips">${Object.entries(Chron.KINDS).filter(([k]) => n[k]).map(([k, t]) => `<label class="ck"><input type="checkbox" data-sgk="${k}" ${S.sg.off.includes(k) ? '' : 'checked'}> ${t} <span class="mut">${n[k]}</span></label>`).join('')}</div>
      <p class="sm mut">기록 ${S.snaps.length}개(${esc(Render.dateKo(a))}부터 ${esc(Render.dateKo(z))}까지)를 견주어 뽑았습니다. 전쟁과 연방이 시작된 날, 결의안이 통과된 날, 통치자가 오른 날은 세이브에 적혀 있어 첫 기록보다 앞선 일도 나옵니다. 날짜 뒤에 "이전"이 붙은 일은 정확한 날을 알 수 없어, 그 기록과 바로 앞 기록 사이에 일어난 것으로만 압니다. 날짜를 누르면 그 일이 처음 보이는 기록으로 갑니다.</p>
      ${l.length ? years.map(q => `<h4 class="yr">${q.y}년 <span class="mut sm">${q.l.length}건</span></h4><ul class="evs">${q.l.map(row).join('')}</ul>`).join('') : '<p class="mut">고른 조건에 맞는 사건이 없습니다.</p>'}${run.length > CAP ? `<p class="mut">사건이 많아 ${N(CAP)}건까지만 보여 줍니다. 범위나 종류를 좁히면 나머지를 볼 수 있습니다.</p>` : ''}
      ${l.length ? '<p style="margin-top:16px"><button id="sgCopy">보이는 연대기를 글로 복사</button></p>' : ''}`;
  }
  function click(q) {
    let t; if ((t = q('[data-sgv]'))) { S.sg.v = t.dataset.sgv; H.who(); H.pane(); $('pane').scrollTop = 0; return true; } if ((t = q('[data-sgo]'))) { H.go(+t.dataset.sgo); return true; } if ((t = q('[data-sgw]'))) { S.sg.who = t.dataset.sgw; H.pane(); return true; } if ((t = q('[data-sgl]'))) { S.sg.lv = +t.dataset.sgl; H.pane(); return true; } if ((t = q('[data-sgn]'))) { S.sg.fresh = t.dataset.sgn === '1'; H.pane(); $('pane').scrollTop = 0; return true; }
    if ((t = q('#sgCopy'))) { const { l } = picked(), text = Chron.lines(S.snaps, l, name()).join('\n'); (async () => { try { await navigator.clipboard.writeText(text); } catch (x) { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } H.say(`사건 ${l.length}건을 복사했습니다.`); })(); return true; } return false;
  }
  function change(t) { const k = t.dataset && t.dataset.sgk; if (!k) return false; S.sg.off = t.checked ? S.sg.off.filter(x => x !== k) : [...S.sg.off, k]; H.pane(); return true; }
  // marks on the time bar for the big events whose day is known and falls inside the records
  function ticks(a, b) {
    if (S.snaps.length < 2) return ''; const nm = name(), me = S.snaps[S.snaps.length - 1].meta.player;
    return Chron.build(S.snaps).filter(e => e.lv === 2 && e.a === undefined && (e.k === 'war' || e.k === 'pact' || e.k === 'gal') && (!e.c.length || e.c.some(visible))).map(e => [e, at(e.d)]).filter(q => q[1] > a && q[1] < b).map(([e, v]) => `<u class="${e.k}${e.c.includes(me) ? ' me' : ''}" style="left:${(v - a) / (b - a) * 100}%" title="${esc(`${Chron.when(e)}: ${Diff.plain(e.t, nm)}`)}"></u>`).join('');
  }
  return { html, click, change, ticks };
};
if (typeof module !== 'undefined') module.exports = { Chron, Saga };
