// Prompt choices the player wants again: question, fields, scopes and length under a name of their own.
const Sets = H => {
  const { S, esc, say, keep, pane, $ } = H; S.sets = []; const ui = { add: false, sure: false, on: null }; const MAX = 24;
  const take = () => { const a = S.ai; return { q: a.q, custom: a.q === 'custom' ? a.custom : '', f: { ...a.f }, level: a.level, fog: a.fog, ...(Object.values(a.f).includes('pick') ? { pick: [...a.pick], fp: S.fp } : {}) }; };
  const sig = x => JSON.stringify([x.q, x.q === 'custom' ? x.custom : '', Object.keys(x.f).sort().map(k => [k, x.f[k]]), x.level, !!x.fog, x.pick && x.fp === S.fp ? [...x.pick].sort() : 0]);
  const save = () => keep(S.sets.map(x => ({ ...x })));
  function load(l) { S.sets = (Array.isArray(l) ? l : []).filter(x => x && x.n && x.f && (x.q === 'custom' || Prompt.QUESTIONS[x.q])).map(x => ({ ...x, f: Object.fromEntries(Object.entries(x.f).filter(([k]) => Prompt.FIELDS[k])) })); }
  function use(i) { const x = S.sets[i]; if (!x) return; Object.assign(S.ai, { q: x.q, custom: x.q === 'custom' ? x.custom : S.ai.custom, f: { ...x.f }, level: x.level, fog: x.fog }); if (x.pick) S.ai.pick = x.fp === S.fp ? [...x.pick] : []; ui.on = x.n; ui.add = ui.sure = false; pane(); if (x.pick && x.fp !== S.fp && Object.values(x.f).includes('pick')) say('다른 캠페인에서 고른 나라라서 "직접 고르기" 목록은 비워 두었습니다.', 6000); }
  function html() {
    const now = sig(take()), same = S.sets.findIndex(x => sig(x) === now), on = same >= 0 ? S.sets[same] : S.sets.find(x => x.n === ui.on);
    return `<h3>자주 쓰는 조합</h3>${S.sets.length ? `<div class="fld">${S.sets.map((x, i) => `<button data-set="${i}" aria-pressed="${i === same}">${esc(x.n)}</button>`).join('')}</div>` : ''}<p class="sm mut">${ui.add ? '' : same >= 0 ? `지금 고른 내용은 "${esc(on.n)}"과 같습니다. <button class="link" data-setdel="${same}">${ui.sure ? '정말 지우기' : '이 조합 지우기'}</button>` : `${S.sets.length ? '' : '아래에서 고른 질문, 분야, 범위, 분량을 이름 붙여 두면 다음에 한 번에 불러옵니다. '}<button class="link" data-setnew>지금 고른 내용을 새 조합으로 저장</button>${on ? `, <button class="link" data-setover="${S.sets.indexOf(on)}">"${esc(on.n)}"을 지금 내용으로 바꾸기</button>` : ''}`}</p>${ui.add ? `<div class="row"><input type="text" id="setN" maxlength="24" placeholder="예: 전쟁 전 점검" aria-label="조합 이름"><button class="main" data-setok>저장</button><button data-setno>취소</button></div>` : ''}`;
  }
  function add(n) { n = n.trim(); if (!n) { say('조합 이름을 적어 주세요.'); return; } const i = S.sets.findIndex(x => x.n === n), x = { n, ...take() }; if (i < 0 && S.sets.length >= MAX) { say(`조합은 ${MAX}개까지 저장할 수 있습니다. 안 쓰는 것을 지워 주세요.`); return; } if (i < 0) S.sets.push(x); else S.sets[i] = x; ui.add = false; ui.on = n; save(); pane(); say(i < 0 ? `"${n}" 조합을 저장했습니다.` : `"${n}" 조합을 지금 내용으로 바꿨습니다.`); }
  function click(q) {
    let t; if (!q('[data-setdel]')) ui.sure = false;
    if ((t = q('[data-set]'))) { use(+t.dataset.set); return true; } if (q('[data-setnew]')) { ui.add = true; pane(); $('setN').focus(); return true; } if (q('[data-setno]')) { ui.add = false; pane(); return true; } if (q('[data-setok]')) { add($('setN').value); return true; }
    if ((t = q('[data-setover]'))) { add(S.sets[+t.dataset.setover].n); return true; } if ((t = q('[data-setdel]'))) { if (!ui.sure) { ui.sure = true; pane(); return true; } const x = S.sets.splice(+t.dataset.setdel, 1)[0]; ui.sure = false; ui.on = null; save(); pane(); say(`"${x.n}" 조합을 지웠습니다.`); return true; } return false;
  }
  const key = e => { if (e.target.id !== 'setN' || e.isComposing) return false; if (e.key === 'Enter') { add(e.target.value); return true; } if (e.key === 'Escape') { ui.add = false; pane(); return true; } return false; };
  return { html, load, click, key };
};
if (typeof module !== 'undefined') module.exports = Sets;
