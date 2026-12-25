// Find anything by name: countries, systems, planets, leaders, fleets. Typed in the header, chosen with the mouse or the arrow keys.
const Find = H => {
  const { S, $, cur, emp, esc, C, nm, sw, visible } = H; const KIND = ['나라', '성계', '행성', '지도자', '함대', '메모', '종족'], MAX = 40; const memo = new WeakMap();
  const norm = t => String(t).toLowerCase().normalize('NFC').replace(/[\s'’‘"“”·.,-]+/g, '');
  // First letters: "ㅅㅍㄹㅌ" finds 스파르타. The Korean keyboard joins some pairs (ㄹ and ㅌ into ㄾ), so those are taken apart again.
  const FIRST = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], PAIR = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
  const first = t => t.replace(/[\uAC00-\uD7A3]/g, c => FIRST[Math.floor((c.charCodeAt(0) - 0xAC00) / 588)]);
  function index(s) {
    if (memo.has(s)) return memo.get(s); const l = [], put = (k, n, w, act, c, x) => { const t = norm(n || ''); if (t) l.push({ k, n, t, w, act, c, x }); }; const Y = new Map(s.systems.map(y => [y.id, y])), npc = new Map(Kind.npcs(s).map(q => [q.id, q]));
    for (const c of Object.values(s.countries)) { const q = npc.get(c.id); if (c.major ? Nomad.lives(c) : q) put(0, c.name, c.major ? c.systems : 0, { c: c.id, at: q && q.sys }, c.id, () => (c.major ? `성계 ${c.systems}곳, 함대 전투력 ${C(c.mil)}` : Kind.NAME[q.k])); }
    for (const y of s.systems) { put(1, y.n, y.sb ? 1 : 0, { y: y.id }, null, () => (y.o === null ? '주인 없음' : visible(y.o) ? nm(y.o) : '미확인 제국')); for (const [n, t, z] of y.pl || []) put(2, n, 0, { y: y.id }, null, () => `${t} 크기 ${z}, 아직 개척하지 않음, ${y.n} 성계`); }
    for (const c of s.colonies || []) { const y = Y.get(c.sys); put(2, c.n, c.pop, { y: c.sys, p: c.id, c: c.c }, c.c, () => [nm(c.c), c.des, y && `${y.n} 성계`].filter(Boolean).join(', ')); }
    for (const p of s.leaders) put(3, p.name, p.lvl + (p.ruler ? 100 : 0), { l: p.id, c: p.c }, p.c, () => [nm(p.c), `${p.clsName} ${p.lvl}레벨`, p.ruler ? '통치자' : ''].filter(Boolean).join(', '));
    for (const f of s.fleets) if (!f.station && f.name && emp(f.c)) { const y = Y.get(f.sys); put(4, f.name, f.mp, { f: f.id, c: f.c, y: f.st === 'mia' ? null : f.sys }, f.c, () => [nm(f.c), f.tr ? '수송선' : f.mp ? `전투력 ${C(f.mp)}` : f.comp.map(q => q[0]).join(', '), f.st === 'mia' ? '임무 중 실종' : y && `${y.n} 성계`].filter(Boolean).join(', ')); }
    if (People.has(s)) { const g = new Map(); for (const c of Object.values(s.countries)) if (c.major && Nomad.lives(c)) for (const q of People.sum(s, People.cols(s, c.id)).list) { const t = People.name(s, q.id), e = g.get(t) || { n: 0, k: 0, best: null }; g.set(t, e); e.n += q.n; e.k++; if (visible(c.id) && (!e.best || q.n > e.best[1])) e.best = [c.id, q.n, q.id]; } for (const [t, e] of g) if (e.best) put(6, t, e.n, { sp: e.best[2], c: e.best[0] }, e.best[0], () => `${nm(e.best[0])}에 가장 많음, 팝 ${C(e.best[1])}`); }
    memo.set(s, l); return l;
  }
  const memos = s => { const l = []; H.memos().forEach((o, id) => { const y = o.t.trim() && s.systems.find(q => q.id === id); if (!y) return; const n = o.t.trim().replace(/\s+/g, ' '); l.push({ k: 5, n: n.length > 70 ? n.slice(0, 69) + '…' : n, t: norm(n), w: 0, act: { y: id }, c: null, x: () => `${y.n} 성계에 남긴 메모` }); }); return l; }; // written by the player, so read afresh
  function search(s, text) { // whole name, then its beginning, then anywhere inside; bigger things first
    let q = norm(text); if (!q) return []; const jamo = /^[\u3131-\u314E]+$/.test(q); if (jamo) q = [...q].map(c => PAIR[c] || c).join(''); const r = []; for (const e of [...index(s), ...memos(s)]) { const t = jamo ? e.f || (e.f = first(e.t)) : e.t, i = t.indexOf(q); if (i < 0 || (e.c !== null && !visible(e.c))) continue; r.push([t === q ? 0 : i === 0 ? 1 : 2, e]); }
    return r.sort((a, b) => a[0] - b[0] || a[1].k - b[1].k || b[1].w - a[1].w || a[1].t.length - b[1].t.length).map(x => x[1]);
  }

  let hits = [], at = -1; const box = $('find'), out = $('found');
  const close = () => { out.hidden = true; box.setAttribute('aria-expanded', 'false'); box.removeAttribute('aria-activedescendant'); at = -1; };
  const mark = (n, q) => { const low = n.toLowerCase(), i = low.length === n.length ? low.indexOf(q.trim().toLowerCase()) : -1; return i < 0 || !q.trim() ? esc(n) : `${esc(n.slice(0, i))}<mark>${esc(n.slice(i, i + q.trim().length))}</mark>${esc(n.slice(i + q.trim().length))}`; };
  function show() {
    const s = cur(), t = box.value; if (!s || !norm(t)) { close(); return; } const all = search(s, t); hits = all.slice(0, MAX); at = hits.length ? 0 : -1;
    out.innerHTML = hits.length ? hits.map((e, i) => `<div role="option" id="fo${i}" data-i="${i}" aria-selected="${!i}"><span class="k">${KIND[e.k]}</span><span>${e.c !== null && emp(e.c) && emp(e.c).major ? `<i class="sw" style="background:${sw(e.c)}"></i> ` : ''}<b>${mark(e.n, t)}</b><small>${esc(e.x())}</small></span></div>`).join('') + (all.length > MAX ? `<p>${all.length - MAX}개가 더 있습니다. 이름을 더 적어 보세요.</p>` : '') : '<p>이 시점의 기록에 그런 이름이 없습니다.</p>'; out.hidden = false; out.scrollTop = 0; box.setAttribute('aria-expanded', 'true'); if (hits.length) box.setAttribute('aria-activedescendant', 'fo0');
  }
  function move(d) { if (!hits.length) return; at = (at + d + hits.length) % hits.length; out.querySelectorAll('[role=option]').forEach((e, i) => { e.setAttribute('aria-selected', String(i === at)); if (i === at) e.scrollIntoView({ block: 'nearest' }); }); box.setAttribute('aria-activedescendant', 'fo' + at); }
  function go(e) { close(); box.blur(); H.open(e.act); }
  box.addEventListener('input', show); box.addEventListener('focus', () => { box.select(); show(); });
  box.addEventListener('keydown', e => { if (e.isComposing) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { move(e.key === 'ArrowDown' ? 1 : -1); e.preventDefault(); } else if (e.key === 'Enter') { if (hits[at] && !out.hidden) go(hits[at]); } else if (e.key === 'Escape') { if (out.hidden) box.blur(); else close(); e.stopPropagation(); } });
  out.addEventListener('mousedown', e => e.preventDefault()); out.addEventListener('click', e => { const t = e.target.closest('[data-i]'); if (t) go(hits[+t.dataset.i]); }); box.addEventListener('blur', close);
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyF' && !e.shiftKey && !e.altKey && cur() && !$('dlg').open && $('home').hidden) { e.preventDefault(); box.focus(); box.select(); } });
  return { search, close };
};
if (typeof module !== 'undefined') module.exports = Find;
