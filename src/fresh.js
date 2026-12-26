// A newer version of the program (app/Fresh.cs looks for it, and fetches it): the button at the top, the window that says what is new and starts the update, and the lines in the settings.
const Fresh = H => {
  const { APP, $, esc, say } = H, on = !!(APP && APP.update); let st = null, going = false, mine = false, told = false; // going: the player asked for the update; mine: our window is the open one
  const WHY = {
    net: '깃허브에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 해 주세요.', sign: '새 판의 서명을 확인하지 못해 설치하지 않았습니다. 내려받기 페이지에서 직접 확인해 주세요.', file: '받은 파일이 배포한 파일과 달라 지웠습니다. 다시 해 주세요.',
    disk: '받은 파일을 저장하지 못했습니다. 디스크에 빈 자리가 있는지 확인해 주세요.', start: '새 판을 설치하지 못했습니다. 보안 프로그램이 막았을 수 있습니다. 내려받기 페이지에서 파일을 받아 직접 설치해 주세요.',
  };
  const wrong = () => (WHY[st.error] || WHY.net) + (st.why ? ` <span class="mut">(${esc(st.why)})</span>` : ''); // with what the system said, for a report
  const cmp = (a, b) => a.localeCompare(b, 'en', { numeric: true }), mb = v => (v / 1048576).toFixed(1), part = () => (st.size ? Math.min(100, Math.floor(st.got / st.size * 100)) : 0);
  const news = () => { const n = st.notes || {}, l = n[LANG] || n.en || n.ko || []; return l.filter(([v]) => cmp(v, st.now) > 0); };
  // ---------- the button at the top
  function button() {
    const b = $('btnNew'), moving = going || ['get', 'ready', 'start'].includes(st.step); b.hidden = !(st.from || moving || (st.version && st.version !== st.skip)); if (b.hidden) return;
    b.textContent = st.from ? '업데이트 완료' : st.step === 'get' ? `새 판 받는 중 ${part()}%` : moving ? '새 판 설치 중' : `새 판 ${st.version}`; b.title = st.from ? '새 판으로 바뀌었습니다. 누르면 바뀐 점을 봅니다.' : '새 판이 나왔습니다. 누르면 바뀐 점을 보고 설치할 수 있습니다.';
  }
  // ---------- the window
  function body() {
    const l = news(), moving = going || ['get', 'ready', 'start'].includes(st.step);
    return `<div class="ph"><h2>새 판 ${esc(st.version)}</h2><button id="cx">${moving ? '닫기' : '나중에'}</button></div><p class="sm mut">지금 쓰는 판은 ${esc(st.now)}입니다.${st.date ? ` 새 판이 나온 날: ${esc(st.date)}.` : ''}${st.can ? ` 받을 크기: ${mb(st.size)}MB.` : ''}</p>
      <div class="pb nw" tabindex="-1">${l.length ? l.map(([v, t]) => `${l.length > 1 ? `<p class="vn"><b>${esc(v)}</b></p>` : ''}<ul>${t.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('') : '<p class="mut">바뀐 점은 내려받기 페이지에 있습니다.</p>'}</div>
      <div id="nwNow" role="status">${now()}</div><div class="row lk">${moving ? (st.step === 'get' ? '<button id="nwStop">멈추기</button>' : '') : `${st.can ? '<button id="nwGo" class="main">지금 설치하고 다시 켜기</button>' : ''}<button id="nwPage" ${st.can ? '' : 'class="main"'}>내려받기 페이지 열기</button>${st.version === st.skip ? '' : '<button id="nwSkip" class="bare">이 판은 건너뛰기</button>'}`}</div>`;
  }
  function now() {
    if (st.step === 'get') return `<div class="nwb" role="progressbar" aria-valuenow="${part()}" aria-valuemin="0" aria-valuemax="100"><i style="width:${part()}%"></i></div><p class="sm">새 판을 받고 있습니다. ${mb(st.got)}MB / ${mb(st.size)}MB</p>`;
    if (going || st.step === 'ready' || st.step === 'start') return '<p class="sm">설치하고 있습니다. 프로그램이 닫혔다가 새 판으로 다시 열립니다.</p>';
    if (st.error) return `<p class="sm neg">${wrong()}</p>`; if (st.failed === st.version) return '<p class="sm neg">지난번에 이 판의 설치를 마치지 못했습니다. 다시 해도 안 되면 내려받기 페이지에서 파일을 받아 직접 설치해 주세요.</p>';
    return st.can ? '<p class="sm mut">기록과 메모, 설정은 그대로 이어집니다. 프로그램이 잠깐 닫혔다가 새 판으로 다시 열립니다.</p>' : '<p class="sm mut">여기서는 프로그램이 스스로 새 판으로 바뀌지 못합니다. 내려받기 페이지에서 새 판을 받아 지금 것과 바꿔 주세요. 기록과 메모, 설정은 그대로 이어집니다.</p>';
  }
  let drawn = '';
  function paint(first) {
    const d = $('dlg'), b = d.firstElementChild; if (!first && !(mine && d.open && b.querySelector('.nw'))) { mine = false; return; } if (!st.version) { if (!first) d.close(); mine = false; return; }
    const key = JSON.stringify([st.version, st.step, st.error, st.can, st.skip, going]); if (!first && key === drawn) { $('nwNow').innerHTML = now(); return; } drawn = key; const y = first ? 0 : b.querySelector('.nw').scrollTop; b.innerHTML = body(); b.querySelector('.nw').scrollTop = y; mine = true;
    const c = (id, f) => { const e = $(id); if (e) e.onclick = f; }; c('cx', () => d.close()); c('nwGo', go); c('nwStop', () => APP.update('stop')); c('nwPage', () => APP.openLink(LINKS.home)); c('nwSkip', () => { APP.update('skip', st.version).then(got); d.close(); }); if (!d.open) d.showModal(); const f = $('nwGo') || $('nwStop') || $('nwPage'); if (f) f.focus();
  }
  function open() { if (st.from) { st.from = null; APP.update('seen'); button(); H.about(); } else if (st.version) paint(true); }
  async function go() {
    if (going) return; going = true; got(st); if (st.step !== 'ready') got(await APP.update('get')); if (st.step === 'ready') { for (let i = 0; i < 60 && H.working(); i++) await new Promise(r => setTimeout(r, 500)); got(await APP.update('start')); if (st.step === 'start') return; } // the program closes now
    going = false; got(st); if (st.error && !mine) say(WHY[st.error] || WHY.net, 8000);
  }
  // ---------- the lines in the settings
  const line = () => (!st || st.step === 'look' ? '확인하고 있습니다.' : st.version ? `새 판이 나왔습니다: ${esc(st.version)}` : st.error ? wrong() : st.looked ? `지금 쓰는 판이 가장 새 판입니다. <span class="mut">(${new Date(st.looked).toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' })} 확인)</span>` : '아직 확인하지 않았습니다.');
  const row = () => (on && st ? `<div class="pf nwr"><label id="nwL">새 판</label><div><p id="nwS" role="status">${line()}</p><div class="row" role="group" aria-labelledby="nwL"><button id="nwLook">지금 확인</button><button id="nwShow" ${st.version ? '' : 'hidden'}>새 판 보기</button></div><label class="ck"><input type="checkbox" id="nwAuto" ${st.auto ? 'checked' : ''}> 프로그램을 켤 때 새 판이 나왔는지 확인하기</label><p class="sm mut">켜 둔 동안에는 12시간마다 다시 확인합니다.</p></div></div>` : '');
  function rowOn() { if (!$('nwL')) return; $('nwLook').onclick = () => APP.update('look').then(got); $('nwShow').onclick = () => paint(true); $('nwAuto').onchange = e => APP.update('auto', e.target.checked).then(got); }
  // ---------- what the program says
  function got(s) {
    if (!s) return; st = { ...s, skip: s.skip || null }; button(); paint(); if ($('nwS')) { $('nwS').innerHTML = line(); $('nwShow').hidden = !st.version; $('nwLook').disabled = !!st.step; }
    if (!told && (st.from || st.failed)) { told = true; say(st.from ? `새 판으로 바뀌었습니다. 지금 판은 ${st.now}입니다.` : `새 판 ${st.failed}의 설치를 마치지 못해 앞 판으로 다시 열었습니다.`, 8000); }
  }
  if (on) { APP.onUpdate(got); $('btnNew').onclick = open; APP.update('state').then(got).catch(() => { /* a program without this part */ }); }
  return { row, rowOn, on };
};
if (typeof module !== 'undefined') module.exports = Fresh;
