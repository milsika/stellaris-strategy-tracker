// Wars and their battles. A save lists, for every war still going on, each battle with its day, place, sides,
// winner and losses. Fights counts them; Wars draws the tab.
const Fights = (() => {
  // battle: [day, system, 1 on the ground, 1 when the attackers of the war won, their losses, the defenders' losses, , , countries of the attackers' side that fought, of the defenders' side, planet]
  const has = s => !!s && (s.v || 1) >= 10;
  // the wars to show at record i: those going on, then those seen in earlier records and gone since (as last seen)
  function list(snaps, i) { const now = (snaps[i] && snaps[i].wars) || [], ids = new Set(now.map(w => w.id)), old = []; for (let k = i - 1; k >= 0; k--) for (const w of snaps[k].wars || []) if (!ids.has(w.id)) { ids.add(w.id); old.push({ w, k }); } return { now, old }; }
  const mine = (w, id) => (w.att.includes(id) ? 1 : w.def.includes(id) ? -1 : 0); // 1 with the attackers, -1 with the defenders, 0 not in it
  function tally(w, since) {
    const side = () => ({ win: 0, ships: 0, armies: 0 }), o = { n: 0, space: 0, ground: 0, a: side(), d: side(), by: new Map(), sys: new Map(), first: '', last: '' };
    for (const b of w.bt || []) { const [day, sys, gr, won, al, dl, , , la, ld] = b; if (since && !(day > since)) continue; const k = gr ? 'armies' : 'ships'; o.n++; if (gr) o.ground++; else o.space++; (won ? o.a : o.d).win++; o.a[k] += al; o.d[k] += dl;
      for (const [l, ok] of [[la, !!won], [ld, !won]]) for (const c of l) { const q = o.by.get(c) || o.by.set(c, { n: 0, win: 0 }).get(c); q.n++; if (ok) q.win++; }
      if (sys != null) { const q = o.sys.get(sys) || o.sys.set(sys, { n: 0, a: 0, d: 0 }).get(sys); q.n++; q[won ? 'a' : 'd']++; }
      if (day) { if (!o.first || day < o.first) o.first = day; if (day > o.last) o.last = day; } }
    return o;
  }
  // what the battles after a day brought the side one empire is on: [battles, won, ships its side lost, ships the other side lost]; null when it is not in the war
  function since(w, id, day) { const me = mine(w, id); if (!me) return null; let n = 0, won = 0, lost = 0, sunk = 0;
    for (const [d, , gr, aw, al, dl] of w.bt || []) { if (!d || !(d > day)) continue; n++; if ((me > 0) === !!aw) won++; if (!gr) { lost += me > 0 ? al : dl; sunk += me > 0 ? dl : al; } } return [n, won, lost, sunk]; }
  return { has, list, mine, tally, since };
})();

const Wars = H => {
  const { S, cur, emp, esc, N, $, link, place, visible, V } = H; const ko = Render.dateKo; S.wr = { id: null, f: 'all', me: false, map: true, all: false };
  const OLDT = '<h3>전쟁</h3><p>이 기록은 1.3 이전에 만든 요약이라 전투 기록이 들어 있지 않습니다.</p><p class="mut">세이브 파일이 아직 남아 있으면 프로그램을 다시 켤 때 자동으로 채워집니다. 같은 세이브를 다시 불러와도 됩니다.</p>';
  const CAP = 150, WARM = '#ff9d76', COOL = '#7cc4ff', GOOD = '#8fd694', BAD = '#ff8a7a', EVEN = '#e9e4d6';
  const names = l => l.filter(x => emp(x)).map(x => `<div>${link(x)}</div>`).join('') || '<span class="mut">알 수 없음</span>';
  const all = () => Fights.list(S.snaps, S.i), me = () => cur().meta.player;
  function pick() { const { now, old } = all(), l = [...now.map(w => ({ w })), ...old]; if (!l.length) return null; const p = me(); return l.find(q => q.w.id === S.wr.id) || l.find(q => Fights.mine(q.w, p)) || l[0]; }
  // colours of the two sides: ours and theirs when my empire fights in the war, attackers and defenders otherwise
  function tone(w) { const m = Fights.mine(w, me()); return m ? { a: m > 0 ? GOOD : BAD, d: m > 0 ? BAD : GOOD, ta: m > 0 ? '우리 쪽' : '상대 쪽', td: m > 0 ? '상대 쪽' : '우리 쪽', mine: m } : { a: WARM, d: COOL, ta: '공격 측', td: '방어 측', mine: 0 }; }
  function spots() { const s = cur(); if (!s || !Fights.has(s) || !S.wr.map) return null; const q = pick(); if (!q) return null; const t = Fights.tally(q.w), c = tone(q.w); return [...t.sys].map(([id, v]) => [id, v.a > v.d ? c.a : v.d > v.a ? c.d : EVEN, v.n]); }

  const bare = q => q.k !== undefined && !Fights.has(S.snaps[q.k]); // last seen in a record made before battles were kept
  function card(q, on) { const w = q.w, n = (w.bt || []).length; return `<button class="wcard${on ? ' on' : ''}" data-wr="${w.id}" aria-pressed="${on}"><b>${esc(w.name)}</b><span class="mut sm">${q.k === undefined ? '진행 중' : `끝남, ${esc(ko(S.snaps[q.k].meta.date))} 기록까지 보임`}${bare(q) ? '' : `, 전투 ${N(n)}회`}</span></button>`; }
  function detail(q) {
    const w = q.w, t = Fights.tally(w), c = tone(w), s = cur(), gone = q.k !== undefined, p = me();
    const none = '<span class="mut">없음</span>', times = v => (v ? `${N(v)}회` : none), ships = v => (v ? `${N(v)}척` : none), troops = v => (v ? `${N(v)}부대` : none), bar = v => `<span class="exb"><i style="width:${Math.min(100, Math.round(v * 100))}%"></i></span> ${Math.round(v * 100)}%`;
    const sideRow = (k, a, d) => `<tr><td>${k}</td><td>${a}</td><td>${d}</td></tr>`;
    const head = `<h3>${esc(w.name)}</h3><p class="mut sm">${w.start ? `${esc(ko(w.start))}에 시작` : '시작한 날 모름'}${gone ? `, ${esc(ko(S.snaps[q.k].meta.date))} 기록 뒤에 끝났습니다. 아래는 그 기록에 남아 있던 내용입니다.` : ', 진행 중'}</p>`;
    const sides = `<table class="tight lft wsd"><thead><tr><th></th><th><span class="sw" style="background:${c.a}"></span> 공격 측${c.mine > 0 ? ' (우리 편)' : c.mine < 0 ? ' (상대편)' : ''}</th><th><span class="sw" style="background:${c.d}"></span> 방어 측${c.mine < 0 ? ' (우리 편)' : c.mine > 0 ? ' (상대편)' : ''}</th></tr></thead><tbody>
      ${sideRow('나라', names(w.att), names(w.def))}${sideRow('전쟁 목표', w.aGoal ? esc(w.aGoal) : '<span class="mut">모름</span>', w.dGoal ? esc(w.dGoal) : '<span class="mut">모름</span>')}${sideRow('전쟁 피로도', bar(w.aEx), bar(w.dEx))}
      ${sideRow('이긴 전투', times(t.a.win), times(t.d.win))}${sideRow('잃은 함선', ships(t.a.ships), ships(t.d.ships))}${t.ground ? sideRow('잃은 지상군', troops(t.a.armies), troops(t.d.armies)) : ''}</tbody></table>`;
    if (!t.n) return `${head}${sides}<p class="mut">${bare(q) ? '이 전쟁을 마지막으로 본 기록이 1.3 이전에 만든 것이라 전투 기록이 없습니다.' : '아직 세이브에 적힌 전투가 없습니다.'}</p>`;
    const by = [...t.by].filter(([id]) => emp(id)).sort((a, b) => b[1].n - a[1].n), hot = [...t.sys].sort((a, b) => b[1].n - a[1].n).slice(0, 8);
    const who = `<h4>나라별 전투</h4><table class="tight lft"><thead><tr><th>나라</th><th>편</th><th class="n">치른 전투</th><th class="n">이긴 전투</th></tr></thead><tbody>${by.map(([id, v]) => `<tr><td>${link(id)}</td><td>${w.att.includes(id) ? '공격 측' : w.def.includes(id) ? '방어 측' : '<span class="mut">그 밖</span>'}</td><td class="n">${N(v.n)}</td><td class="n">${N(v.win)}</td></tr>`).join('')}</tbody></table>`;
    const where = `<h4>전투가 잦았던 곳</h4><p>${hot.map(([id, v]) => `${place(id) || '<span class="mut">알 수 없는 성계</span>'} <span class="mut">${N(v.n)}회</span>`).join(', ')}</p>
      <div class="row" style="margin:6px 0"><label class="ck"><input type="checkbox" id="wrMap" ${S.wr.map ? 'checked' : ''}> 지도에 전투 장소 표시</label><button id="wrFit">전투 장소 모두 보기</button></div>
      <p class="mut sm"><span class="sw" style="background:${c.a}"></span> ${c.ta}이 더 많이 이긴 곳 <span class="sw" style="background:${c.d};margin-left:10px"></span> ${c.td}이 더 많이 이긴 곳 <span class="sw" style="background:${EVEN};margin-left:10px"></span> 비슷한 곳. 원 안의 숫자는 전투 횟수입니다.</p>`;
    const mineIn = b => b[8].includes(p) || b[9].includes(p), anyMine = (w.bt || []).some(mineIn);
    let l = (w.bt || []).filter(b => (S.wr.f === 'all' || (S.wr.f === 'g') === !!b[2]) && (!S.wr.me || !anyMine || mineIn(b))); l = [...l].sort((a, b) => (b[0] || '0').localeCompare(a[0] || '0')); const part = S.wr.all ? l : l.slice(0, CAP);
    const res = b => `<span class="sw" style="background:${b[3] ? c.a : c.d}"></span> ${b[3] ? '공격 측' : '방어 측'}`;
    const row = b => `<tr><td>${b[0] ? esc(ko(b[0])) : '<span class="mut">날짜 없음</span>'}</td><td>${(b[1] != null && place(b[1])) || '<span class="mut">모름</span>'}<div class="mut sm">${b[2] ? '지상' : '우주'}${b[10] ? `, ${esc(b[10])}` : ''}</div></td><td class="t">${names(b[8])}</td><td class="t">${names(b[9])}</td><td>${res(b)}</td><td class="n">${N(b[4])} : ${N(b[5])}</td></tr>`;
    const table = `<h4>전투 ${N(t.n)}회 <span class="mut sm">우주 ${N(t.space)}회${t.ground ? `, 지상 ${N(t.ground)}회` : ''}${t.first ? `, ${esc(ko(t.first))}부터 ${esc(ko(t.last))}까지` : ''}</span></h4>
      <div class="row" style="margin:6px 0">${t.ground && t.space ? V.seg('wrf', S.wr.f, [['all', '모두'], ['s', '우주 전투'], ['g', '지상 전투']], '전투 종류') : ''}${anyMine && c.mine ? `<label class="ck"><input type="checkbox" id="wrMe" ${S.wr.me ? 'checked' : ''}> 내 제국이 싸운 전투만</label>` : ''}</div>
      <table class="tight lft wbt"><thead><tr><th>날짜</th><th>장소</th><th>공격 측에서 싸운 나라</th><th>방어 측에서 싸운 나라</th><th>이긴 쪽</th><th class="n" title="공격 측 : 방어 측">손실</th></tr></thead><tbody>${part.map(row).join('') || '<tr><td colspan="6" class="mut">고른 조건에 맞는 전투가 없습니다.</td></tr>'}</tbody></table>
      ${l.length > part.length ? `<p><button id="wrAll">나머지 ${N(l.length - part.length)}회도 보기</button></p>` : ''}
      <p class="mut sm">세이브에 적힌 전투 기록입니다. 공격 측과 방어 측은 전쟁을 건 쪽과 받은 쪽을 뜻하고, 전투마다 누가 먼저 공격했는지는 세이브에 남지 않습니다. 손실은 공격 측 : 방어 측 순서이고, 우주 전투는 함선 척수, 지상 전투는 부대 수입니다.</p>`;
    return head + sides + where + who + table;
  }
  function html() {
    const s = cur(); if (!Fights.has(s)) return OLDT; const { now, old } = all(), q = pick();
    if (!q) return '<h3>전쟁</h3><p class="mut">지금 진행 중인 전쟁이 없고, 앞 기록에서 본 전쟁도 없습니다.</p><p class="mut sm">세이브에는 진행 중인 전쟁의 전투만 남습니다. 전쟁 중에 저장한 세이브를 넣어 두면 끝난 뒤에도 여기서 볼 수 있습니다.</p>';
    return `<h3>전쟁 <span class="mut sm">진행 중 ${now.length}건${old.length ? `, 앞 기록에서 본 끝난 전쟁 ${old.length}건` : ''}</span></h3><div class="wlist">${now.map(w => card({ w }, w.id === q.w.id)).join('')}${old.map(o => card(o, o.w.id === q.w.id)).join('')}</div>${detail(q)}`;
  }
  function click(q) {
    let t; if ((t = q('[data-wr]'))) { S.wr.id = +t.dataset.wr; S.wr.all = false; H.pane(); return true; } if ((t = q('[data-wrf]'))) { S.wr.f = t.dataset.wrf; H.pane(); return true; }
    if (q('#wrAll')) { S.wr.all = true; H.pane(); return true; } if (q('#wrFit')) { const p = pick(); if (p) H.fit([...Fights.tally(p.w).sys.keys()]); return true; } return false;
  }
  function change(e) { if (e.id === 'wrMap') { S.wr.map = e.checked; H.pane(); return true; } if (e.id === 'wrMe') { S.wr.me = e.checked; H.pane(); return true; } return false; }
  return { html, click, change, spots };
};
if (typeof module !== 'undefined') module.exports = { Fights, Wars };
