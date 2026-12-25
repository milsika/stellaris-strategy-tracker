// Start screen of the installed program: finds save folders by itself and lets the player pick.
const Home = H => {
  const { S, APP, $, esc, dn, say, busy, addFiles, openCampaign, news, openNews, readNames } = H, WIN = !!APP.zoom; // WIN: the Windows program
  const st = { dirs: [], roots: [], sel: null, pick: new Set(), auto: true, notify: 'some', loading: '', ready: false, naming: false }; const el = $('home');
  const keyOf = f => `${f.path}|${f.mtime}|${f.size}`;
  const recOf = f => S.index.find(e => (e.v || 1) >= 14 && (e.lang || 'ko') === LANG && Array.isArray(e.src) && e.src.includes(keyOf(f)));
  const title = o => H.campName(o.fp || ((o.l || []).map(f => S.index.find(e => Array.isArray(e.src) && e.src.includes(keyOf(f)))).find(Boolean) || {}).fp, o.name); // the player's own name for the campaign, once it has a record
  const mb = v => (v / 1048576).toFixed(1) + 'MB'; const two = v => String(v).padStart(2, '0');
  const when = t => { const d = new Date(t), n = new Date(); const hm = `${two(d.getHours())}:${two(d.getMinutes())}`; const day = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return day === 0 ? `오늘 ${hm}` : day === 1 ? `어제 ${hm}` : `${d.getFullYear() === n.getFullYear() ? '' : d.getFullYear() + '년 '}${d.getMonth() + 1}월 ${d.getDate()}일 ${hm}`; };
  const color = m => { const c = m && m.colors && S.colors ? m.colors.map(k => S.colors[k]).find(Boolean) : null; return c ? `rgb(${c.slice(0, 3).map(x => Math.round(x)).join(',')})` : '#8a8473'; };

  function take(r) { // group the flat file list by campaign folder, newest first
    st.roots = r.roots; st.auto = r.auto; st.notify = r.notify || 'some'; st.ready = true; const g = new Map(); for (const f of r.files) { const o = g.get(f.dir) || { id: f.dir, l: [] }; o.l.push(f); g.set(f.dir, o); }
    st.dirs = [...g.values()].map(o => { o.l.sort((a, b) => b.mtime - a.mtime); const m = o.l.find(f => f.meta) || o.l[0]; o.meta = m.meta; o.t = o.l[0].mtime; o.name = (m.meta && m.meta.name) || m.folder; o.folder = m.folder; o.kind = m.kind; return o; }).sort((a, b) => b.t - a.t);
    const linked = new Set(); S.index.forEach(e => (Array.isArray(e.src) ? e.src : []).forEach(k => { const p = k.split('|')[0]; if (st.dirs.some(o => o.l.some(f => f.path === p))) linked.add(e.fp); })); const lone = new Map(); S.index.forEach(e => { if (linked.has(e.fp)) return; const o = lone.get(e.fp) || { id: 'rec:' + e.fp, fp: e.fp, rec: [], l: [] }; o.rec.push(e); lone.set(e.fp, o); });
    st.lone = [...lone.values()].map(o => { o.rec.sort((a, b) => dn(b.date) - dn(a.date)); o.name = o.rec[0].name; return o; });
    const all = [...st.dirs, ...st.lone]; if (!all.some(o => o.id === st.sel)) { st.sel = all.length ? all[0].id : null; first(); }
  }
  const chosen = () => [...st.dirs, ...(st.lone || [])].find(o => o.id === st.sel);
  function first() { st.pick = new Set(); const o = chosen(); if (o && o.l.length) st.pick.add(o.l[0].path); }

  // every name of a technology, building or trait comes from the installed game and its mods. Without the game they show as the game's inner names
  const names = () => { const n = S.names; if (!n) return '이름: 게임과 모드에서 읽는 중입니다.'; if (n.error) return '<b class="miss">이름: 게임과 모드의 이름을 읽지 못했습니다.</b>'; const m = n.on + n.off; return n.game ? `이름: 게임${m ? `과 모드 ${m}개` : ''}에서 ${n.count.toLocaleString('ko-KR')}개를 읽었습니다.` : `<b class="miss">이름: ${n.lost ? '골라 둔 폴더에서 게임을 찾지 못했습니다.' : '게임이 설치된 폴더를 찾지 못했습니다.'}</b> 기술, 건물, 특성 같은 이름이 게임 안쪽의 영문 이름으로 보입니다.${m ? ` 모드 ${m}개의 이름은 읽었습니다.` : ''}`; };
  async function game(auto) { try { if (auto) await APP.autoGame(); else if (!(await APP.pickGame())) return; } catch (e) { return say(String(e.message || e), 9000); } st.naming = true; render(); const n = await readNames(true); st.naming = false; render(); say(n.error ? '이름을 읽지 못했습니다. ' + n.error : n.game ? '게임 폴더에서 이름을 다시 읽었습니다. 이미 만든 기록에 반영하려면 캠페인을 고르고 "기록 다시 읽기"를 눌러 주세요.' : '게임이 설치된 폴더를 찾지 못했습니다.', 9000); }
  function render() {
    if (el.hidden) return; const o = chosen(), keep = [...el.querySelectorAll('#camps,#saves')].map(e => e.scrollTop), at = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset : null; const n = st.dirs.reduce((a, d) => a + d.l.length, 0), busyNow = !!st.loading;
    const camp = d => `<button data-camp="${esc(d.id)}" aria-pressed="${d.id === st.sel}"><i style="background:${color(d.meta)}"></i><b>${esc(title(d))}</b><span class="d">${d.fp ? `기록 ${d.rec.length}개만 있음, ${esc(d.rec[0].date)}까지` : `${d.meta ? `게임 날짜 ${esc(d.meta.date)}, ` : ''}세이브 ${d.l.length}개`}</span>${d.fp ? '' : `<span class="d">${when(d.t)}에 저장${d.kind === 'cloud' ? ', Steam 클라우드' : ''}</span>`}</button>`;
    let right = ''; if (o && o.fp) right = `<h3>${esc(title(o))}</h3><p class="mut">세이브 파일은 찾지 못했지만, 전에 읽어 둔 기록 ${o.rec.length}개(${esc(o.rec[o.rec.length - 1].date)}부터 ${esc(o.rec[0].date)}까지)가 남아 있습니다.</p><div class="row" style="margin-top:14px"><button class="main" data-rec>기록 열기</button></div>`;
    else if (o) { const p = o.l.filter(f => st.pick.has(f.path)), left = o.l.filter(f => !recOf(f)).length; const kn = [...new Set(o.l.map(recOf).filter(Boolean).map(e => e.fp))][0]; const past = kn ? S.index.filter(e => e.fp === kn).length : 0;
      right = `<h3>${esc(title(o))}</h3><p class="mut">${esc(o.folder)}${past ? `, 지금까지 쌓인 기록 ${past}개` : ''}</p><div class="row" style="margin-top:14px"><button class="main" data-open ${p.length && !busyNow ? '' : 'disabled'}>${busyNow ? esc(st.loading) : p.length ? `고른 세이브 ${p.length}개 열기` : '세이브를 골라 주세요'}</button><button data-all ${busyNow ? 'disabled' : ''}>${o.l.length}개 모두 열어 시간 흐름 보기</button>${o.l.some(recOf) ? `<button class="bare" data-redo ${busyNow ? 'disabled' : ''} title="이미 기록한 세이브를 지금 이름 사전으로 다시 읽습니다">기록 다시 읽기</button>` : ''}<button class="bare" data-folder="${esc(o.id)}">${WIN ? '탐색기로 열기' : '폴더 열기'}</button></div>
      <table><thead><tr><th></th><th>게임 날짜</th><th>파일</th><th>저장한 때</th><th>크기</th><th></th></tr></thead><tbody>${o.l.map((f, i) => `<tr data-f="${esc(f.path)}" class="${st.pick.has(f.path) ? 'sel' : ''}"><td><input type="checkbox" id="sv${i}" ${st.pick.has(f.path) ? 'checked' : ''} aria-label="${esc(f.name)} 고르기"></td><td class="big">${f.meta ? esc(f.meta.date) : '<span class="neg">읽을 수 없음</span>'}</td><td>${esc(f.name)}</td><td class="mut">${when(f.mtime)}</td><td class="mut">${mb(f.size)}</td><td class="mut sm">${recOf(f) ? '기록됨' : ''}</td></tr>`).join('')}</tbody></table><p class="sm mut">줄을 두 번 누르면 그 세이브를 바로 엽니다. ${left ? `"기록됨"이 없는 세이브는 처음 열 때 한 개에 몇 초가 걸립니다.` : '모두 기록되어 있어 바로 열립니다.'}</p>`; }
    const found = st.roots.filter(r => r.n);
    el.innerHTML = `<div><div><h2>어떤 세이브를 볼까요?</h2><p class="mut">${!st.ready ? '세이브 위치를 찾는 중입니다.' : n ? `캠페인 ${st.dirs.length}개, 세이브 ${n}개를 찾았습니다. 최근에 플레이한 순서입니다.` : '이 컴퓨터에서 스텔라리스 세이브를 찾지 못했습니다.'}</p></div>${S.fp ? '<button data-back>지도로 돌아가기</button>' : ''}</div>
      <div id="camps">${st.dirs.map(camp).join('')}${(st.lone || []).map(camp).join('')}${st.ready && !st.dirs.length && !(st.lone || []).length ? '<p class="mut" style="padding:12px 4px">찾은 캠페인이 없습니다.</p>' : ''}</div>
      <div id="saves">${right || (st.ready ? `<div class="none"><p>세이브는 보통 아래 위치에 있습니다. 다른 곳에 두었다면 "다른 위치 추가"로 <b>save games</b> 폴더를 골라 주세요.</p>${st.roots.map(r => `<p class="sm mut">${esc(r.path)}</p>`).join('')}<div class="row" style="margin-top:14px"><button class="main" data-add>다른 위치 추가</button><button data-again>다시 찾기</button></div></div>` : '')}</div>
      <div id="roots"><span>세이브 위치:</span>${found.map(r => `<span>${esc(r.path)}${r.kind === 'cloud' ? ' (Steam 클라우드)' : ''}${r.kind === 'user' ? ` <button class="bare" data-del="${esc(r.path)}" aria-label="${esc(r.path)} 위치 빼기">빼기</button>` : ''}</span>`).join('') || '<span>없음</span>'}${st.roots.filter(r => r.kind === 'user' && !r.n).map(r => `<span>${esc(r.path)} (세이브 없음) <button class="bare" data-del="${esc(r.path)}">빼기</button></span>`).join('')}<button data-add>다른 위치 추가</button><button data-again>다시 찾기</button><span class="sp" style="flex:1"></span><label class="ck"><input type="checkbox" id="auto" ${st.auto ? 'checked' : ''}> 켜 둔 동안 새 자동 저장도 계속 기록하기</label></div>
      <div id="opts"><span>${names()}</span><button data-names ${st.naming || busyNow ? 'disabled' : ''}>${st.naming ? '읽는 중' : '이름 다시 읽기'}</button>${S.names && !S.names.error && !S.names.game ? `<button data-game class="main" ${st.naming || busyNow ? 'disabled' : ''}>게임 폴더 고르기</button>` : ''}<span class="sp" style="flex:1"></span><label class="ck" for="noti">${WIN ? '윈도우 알림' : '시스템 알림'}</label><select id="noti" ${st.auto ? '' : 'disabled'}>${[['some', '살펴볼 변화가 있으면'], ['urgent', '급한 변화만'], ['off', '끄기']].map(([k, n]) => `<option value="${k}" ${st.notify === k ? 'selected' : ''}>${n}</option>`).join('')}</select><button data-try ${st.notify === 'off' ? 'disabled' : ''}>알림 시험</button></div>`;
    el.querySelectorAll('#camps,#saves').forEach((e, i) => { e.scrollTop = keep[i] || 0; }); if (at) { const k = Object.keys(at)[0]; const b = k && [...el.querySelectorAll('button,tr')].find(x => x.dataset[k] !== undefined && x.dataset[k] === at[k]); if (b) b.focus({ preventScroll: true }); }
  }

  async function load(files, quiet, redo) { // a few at a time, so long campaigns do not fill memory
    const fresh = redo ? files : files.filter(f => !recOf(f)); let done = 0, bad = 0; for (let i = 0; i < fresh.length; i += 4) { const part = fresh.slice(i, i + 4); st.loading = `읽는 중 ${done}/${fresh.length}`; render(); const l = []; for (const f of part) try { const b = new Blob([await APP.read(f.path)]); b.name = f.name; b.src = keyOf(f); l.push(b); } catch (e) { bad++; } if (l.length) { const r = await addFiles(l, quiet); if (!r) bad++; } done += part.length; } st.loading = ''; busy(''); return bad; }
  async function open(files) {
    if (st.loading || !files.length) return; const sorted = [...files].sort((a, b) => b.mtime - a.mtime); try { const bad = await load(files, false); const hit = sorted.map(recOf).find(Boolean); if (!hit) { say('이 세이브를 읽지 못했습니다. 파일이 저장 도중이거나 깨졌을 수 있습니다.', 8000); render(); return; } await openCampaign(hit.fp, hit.date); hide(); if (bad) say('일부 세이브는 읽지 못해 건너뛰었습니다.', 7000); } catch (e) { st.loading = ''; render(); say('세이브를 열지 못했습니다. ' + e.message, 8000); }
  }
  async function redo(o) { if (st.loading) return; const l = o.l.filter(recOf); if (!l.length) return; const fp = recOf(l[0]).fp; try { const bad = await load(l, true, true); if (S.fp === fp) await openCampaign(fp); say(bad ? '일부 세이브는 다시 읽지 못했습니다. 그 기록은 그대로 두었습니다.' : `기록 ${l.length}개를 다시 읽었습니다.`, 6000); } catch (e) { st.loading = ''; say('기록을 다시 읽지 못했습니다. ' + e.message, 8000); } render(); }
  async function refresh(again) { try { take(await APP.list(!!again)); } catch (e) { st.ready = true; say('세이브 위치를 살펴보지 못했습니다. ' + e.message, 8000); } render(); }
  function show() { el.hidden = false; render(); refresh(); const b = el.querySelector('[data-camp][aria-pressed=true]'); if (b) b.focus({ preventScroll: true }); }
  function hide() { el.hidden = true; $('cv').focus({ preventScroll: true }); }

  // a Windows notification after an autosave; the main program shows it only while its window is not in front
  function tell(rec, n) { if (n && (!n.lv || (st.notify === 'urgent' && n.lv < 2))) return; if (!n && st.notify === 'urgent') return; APP.notify(n ? { title: n.title, body: n.body } : { title: `${rec.name}`, body: `${rec.date} 자동 저장을 기록했습니다.` }).catch(() => {}); }

  // new autosaves: record them while the program is open, and catch up on known campaigns at start
  // one queue: a save the game has just written goes ahead of older ones still waiting to be recorded
  const queue = []; let running = false;
  function auto(files, live) {
    if (!st.auto) return; for (const f of files) { if (recOf(f)) continue; const q = queue.find(x => x.f.path === f.path); if (q) { q.f = f; q.live = q.live || !!live; } else queue.push({ f, live: !!live }); } queue.sort((a, b) => b.live - a.live); if (!running && queue.length) run();
  }
  async function run() {
    running = true; let n = 0, old = 0; while (queue.length) {
      if (st.loading) { await new Promise(r => setTimeout(r, 1000)); continue; } // the player is opening saves: wait
      const { f, live } = queue.shift(); n++; busy(live ? '새 세이브 기록 중' : `세이브 기록 중 ${n}/${n + queue.length}`);
      try { const b = new Blob([await APP.read(f.path)]); b.name = f.name; b.src = keyOf(f); await addFiles([b], true); } catch (e) { /* removed, or still being written: the next start tries again */ }
      const rec = recOf(f); if (!rec) continue; if (!live) { old++; continue; } if (!queue.some(q => q.live)) { say('새 세이브를 기록했습니다.'); tell(rec, news(rec.fp)); }
    }
    busy(''); running = false; if (old) say(`세이브 ${old}개를 기록했습니다.`); render();
  }
  async function begin() {
    el.hidden = false; render(); APP.onChange(async paths => { await refresh(); const all = st.dirs.flatMap(d => d.l); auto(all.filter(f => paths.includes(f.path) && f.meta), true); }); APP.onNoted(() => { if (S.fp) { hide(); openNews(); } });
    await refresh(); const known = new Set(S.index.filter(e => Array.isArray(e.src)).flatMap(e => e.src.map(k => k.split('|')[0]))); auto(st.dirs.filter(d => d.l.some(f => known.has(f.path))).flatMap(d => d.l).filter(f => f.meta && !recOf(f)));
  }

  el.addEventListener('click', async e => {
    const q = s => e.target.closest(s); let t; const o = chosen(); if (q('[data-back]')) return hide(); if ((t = q('[data-camp]'))) { st.sel = t.dataset.camp; first(); $('saves').scrollTop = 0; return render(); } if (q('[data-rec]')) { await openCampaign(o.fp); return hide(); }
    if (q('[data-open]')) return open(o.l.filter(f => st.pick.has(f.path))); if (q('[data-all]')) return open(o.l.filter(f => f.meta)); if ((t = q('[data-folder]'))) return APP.openFolder(t.dataset.folder); if (q('[data-add]')) { const r = await APP.addRoot(); if (r) { take(r); render(); } return; } if (q('[data-again]')) return refresh(true); if (q('[data-redo]')) return redo(o);
    if (q('[data-game]')) return game(false);
    if (q('[data-names]')) { st.naming = true; render(); const n = await readNames(true); st.naming = false; render(); return say(n.error ? '이름을 읽지 못했습니다. ' + n.error : '이름을 다시 읽었습니다. 이미 만든 기록에 반영하려면 캠페인을 고르고 "기록 다시 읽기"를 눌러 주세요.', 8000); } if (q('[data-try]')) { const ok = await APP.notify({ title: '스텔라리스 전략 분석기', body: '게임을 하는 동안 새 자동 저장에 살펴볼 변화가 있으면 이렇게 알려 드립니다.', test: true }); return say(ok ? (WIN ? '시험 알림을 보냈습니다. 화면 오른쪽 아래에 보이지 않으면 윈도우 설정의 알림과 방해 금지를 확인해 주세요.' : '시험 알림을 보냈습니다. 알림이 보이지 않으면 시스템 설정의 알림과 방해 금지를 확인해 주세요.') : '이 컴퓨터에서는 알림을 쓸 수 없습니다.', 8000); } if ((t = q('[data-del]'))) { take(await APP.removeRoot(t.dataset.del)); return render(); }
    if ((t = q('tr[data-f]')) && !st.loading) { const k = t.dataset.f; if (st.pick.has(k)) st.pick.delete(k); else st.pick.add(k); const box = e.target.id; render(); if (box && $(box)) $(box).focus(); }
  });
  el.addEventListener('dblclick', e => { const t = e.target.closest('tr[data-f]'); if (t) open(chosen().l.filter(f => f.path === t.dataset.f)); });
  el.addEventListener('change', e => { if (e.target.id === 'auto') { st.auto = e.target.checked; APP.setAuto(st.auto); render(); } if (e.target.id === 'noti') { st.notify = e.target.value; APP.setNotify(st.notify); render(); } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden && S.fp && !$('dlg').open) hide(); });
  return { open: show, begin, hide, render, st, names, game };
};
if (typeof module !== 'undefined') module.exports = Home;
