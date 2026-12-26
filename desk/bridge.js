// The page's side of the program on Linux and macOS, where the page is shown in the browser. It takes the place of src/bridge.js:
// small answers and whole files both travel as requests to the program's own server on this computer, and nothing goes to the network.
// The browser keeps its own keys for the text size and the full screen, so the page offers neither here.
// The program answers only requests that carry the key of this installation. The key arrives behind the # of the address, which never leaves the browser, and is kept for a later visit.
window.host = (() => {
  const ko = new URLSearchParams(location.search).get('lang') === 'ko', T = (k, e) => (ko ? k : e), me = Math.random().toString(36).slice(2) + Date.now().toString(36), hear = {}, never = () => new Promise(() => {});
  const key = (() => { let k = (/[#&]k=([0-9a-f]{48})/.exec(location.hash) || [])[1]; try { if (k) localStorage.setItem('program-key', k); else k = localStorage.getItem('program-key'); } catch (e) { /* storage switched off: the key lasts until the page is closed */ } if (location.hash) history.replaceState(null, '', location.pathname + location.search); return k || ''; })(), head = { 'X-Key': key };
  // ---------- a notice over the whole page: the program has stopped, or the page was opened a second time
  let veil = null, away = false, renewing = 0; // renewing: until when a newer version may take to start in place of this program
  const cover = (text, button, act) => {
    if (!veil) { veil = document.createElement('div'); veil.setAttribute('role', 'alertdialog'); veil.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(9,14,27,.93);color:#ece7da;font:500 18px/1.6 "A2Z","Malgun Gothic",sans-serif;padding:32px;text-align:center'; (document.body || document.documentElement).append(veil); }
    veil.textContent = ''; const box = document.createElement('div'); box.style.maxWidth = '560px'; const p = document.createElement('p'); p.textContent = text; box.append(p);
    if (button) { const b = document.createElement('button'); b.textContent = button; b.style.cssText = 'margin-top:20px;font:inherit;padding:8px 22px;border-radius:8px;border:1px solid #d9b36c;background:#d9b36c;color:#16213a;cursor:pointer'; b.onclick = act; box.append(b); }
    veil.append(box);
  };
  const stopped = () => { if (away) return; if (Date.now() < renewing) return cover(T('새 판을 설치하고 있습니다. 끝나면 이 화면이 저절로 다시 열립니다.', 'Installing the new version. This page opens again by itself when it is done.')); cover(T('프로그램이 꺼져 있거나 이 화면과 연결이 끊겼습니다. 스텔라리스 전략 분석기를 다시 켜 주세요. 쌓아 둔 기록은 그대로 있습니다.', 'The program is not running, or this page has lost touch with it. Please start Stellaris Strategy Tracker again. Your records are safe.')); };
  const other = () => { away = true; cover(T('프로그램이 다른 탭이나 창에서 열렸습니다. 이 탭은 닫아도 됩니다.', 'The program was opened in another tab or window. You can close this one.'), T('여기서 쓰기', 'Use it here'), () => fetch('/__who', { cache: 'no-store', headers: head }).then(() => location.reload(), () => { away = false; stopped(); listen(); })); };
  // ---------- requests
  const send = async (path, body) => { let r; try { r = await fetch(path, { method: 'POST', body: body == null ? '' : body, cache: 'no-store', headers: head }); } catch (e) { stopped(); return never(); } if (r.status === 401 || r.status === 403) { stopped(); return never(); } return r; };
  const ask = async (op, ...args) => { const r = await send('/__ask', JSON.stringify({ op, args, page: me })), m = await r.json(); if (m.error) throw new Error(m.error); return m.value; };
  const get = async (path, p) => { let r; try { r = await fetch(`/${path}?p=${encodeURIComponent(p || '')}`, { cache: 'no-store', headers: head }); } catch (e) { stopped(); return never(); } if (r.status === 401 || r.status === 403) { stopped(); return never(); } if (!r.ok) throw new Error(decodeURIComponent(r.headers.get('x-why') || '') || T('파일을 읽지 못했습니다', 'The file could not be read')); return r; };
  const gun = r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
  const b64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => no(f.error); f.readAsDataURL(b); });
  const on = (ev, f) => { (hear[ev] = hear[ev] || []).push(f); };
  // ---------- what the program tells the page: one request stays open until there is something to say
  const pick = d => { const p = window.prompt(d.title + '\n\n' + T('폴더의 전체 경로를 적어 주세요.', 'Please type the full path of the folder.'), d.start || ''); send('/__picked', JSON.stringify({ id: d.id, path: p == null ? null : p.trim() })); };
  const listen = async () => {
    for (let fails = 0; ;) {
      try {
        const r = await fetch('/__event?p=' + me, { cache: 'no-store', headers: head }); if (!r.ok) throw new Error(String(r.status)); const t = await r.text(); if ((fails >= 2 || fails && renewing) && !away) return location.reload(); fails = 0; if (!t) continue;
        const m = JSON.parse(t); if (m.ev === '__other') return other(); if (m.ev === '__pick') { pick(m.data); continue; }
        (hear[m.ev] || []).forEach(f => { try { f(m.data); } catch (e) { setTimeout(() => { throw e; }); } });
      } catch (e) { if (++fails >= 2) stopped(); await new Promise(r => setTimeout(r, 1500)); }
    }
  };
  setTimeout(listen, 0);
  const front = () => { if (!away) fetch('/__front', { method: 'POST', headers: head, body: document.visibilityState === 'visible' && document.hasFocus() ? '1' : '0' }).catch(() => {}); };
  addEventListener('focus', front); addEventListener('blur', front); document.addEventListener('visibilitychange', front); setTimeout(front, 300);
  addEventListener('pagehide', () => { if (!away) navigator.sendBeacon('/__bye', me + ' ' + key); }); // closing the page closes the program
  return {
    list: () => ask('list'), read: async p => (await get('save', p)).arrayBuffer(), addRoot: () => ask('addRoot'), removeRoot: p => ask('removeRoot', p), openFolder: p => ask('openFolder', p), setAuto: v => ask('setAuto', !!v), setNotify: v => ask('setNotify', v), setLang: v => ask('setLang', v), pickGame: () => ask('pickGame'), autoGame: () => ask('autoGame'), openLink: u => ask('openLink', u), trouble: () => ask('trouble'), update: (what, v) => { if (what === 'start') renewing = Date.now() + 60000; return ask('update', what, v).then(s => { if (what === 'start' && s.step !== 'start') renewing = 0; return s; }); }, onUpdate: f => on('update', f), onChange: f => on('changed', f), onNoted: f => on('noted', f),
    notify: m => ask('notify', { title: String(m.title), body: String(m.body), test: !!m.test }), names: async again => { const t = await (await get('names', again ? 'again' : '')).text(), i = t.indexOf('\n'); return { info: JSON.parse(t.slice(0, i)), text: t.slice(i + 1) }; },
    records: { all: () => ask('records'), get: async k => JSON.parse(await gun(await get('record', k))), loose: async f => gun(await get('loose', f)), dropLoose: f => ask('dropLoose', f), drop: ks => ask('dropRecords', ks), choices: () => ask('choices'), choose: (k, v) => ask('choose', k, v), own: fp => ask('own', fp), keepOwn: (fp, v) => ask('keepOwn', fp, v),
      put: async (k, entry, s) => ask('putRecord', k, entry, await b64(await new Response(new Blob([JSON.stringify(s)]).stream().pipeThrough(new CompressionStream('gzip'))).blob())) },
    old: { list: () => ask('old'), get: async f => (await get('old', f)).arrayBuffer(), done: () => ask('oldDone') },
  };
})();
