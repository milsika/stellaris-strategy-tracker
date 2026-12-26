// The page's side of the Windows program. Small answers travel as messages, whole files as ordinary requests that the program answers itself; nothing goes to the network.
if (!window.host && window.chrome && window.chrome.webview) window.host = (() => {
  const w = window.chrome.webview, wait = new Map(), hear = {}; let n = 0;
  w.addEventListener('message', e => { const m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; if (m.ev) return (hear[m.ev] || []).forEach(f => f(m.data)); const j = wait.get(m.id); if (!j) return; wait.delete(m.id); if (m.error) j.no(new Error(m.error)); else j.ok(m.value); });
  const ask = (op, ...args) => new Promise((ok, no) => { wait.set(++n, { ok, no }); w.postMessage(JSON.stringify({ id: n, op, args })); });
  const get = async (path, p) => { const r = await fetch(`/${path}?p=${encodeURIComponent(p || '')}`); if (!r.ok) throw new Error(decodeURIComponent(r.headers.get('x-why') || '') || '파일을 읽지 못했습니다'); return r; }; const gun = r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
  const b64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => no(f.error); f.readAsDataURL(b); });
  const on = (ev, f) => { (hear[ev] = hear[ev] || []).push(f); };
  addEventListener('keydown', e => { const z = e.ctrlKey && !e.altKey ? { '+': 1, '=': 1, '-': -1, 0: 0 }[e.key] : undefined; if (e.key === 'F11') ask('full'); else if (z !== undefined) ask('zoom', z); else return; e.preventDefault(); });
  return {
    list: () => ask('list'), read: async p => (await get('save', p)).arrayBuffer(), addRoot: () => ask('addRoot'), removeRoot: p => ask('removeRoot', p), openFolder: p => ask('openFolder', p), setAuto: v => ask('setAuto', !!v), setNotify: v => ask('setNotify', v), setLang: v => ask('setLang', v), pickGame: () => ask('pickGame'), autoGame: () => ask('autoGame'), openLink: u => ask('openLink', u), trouble: () => ask('trouble'), update: (what, v) => ask('update', what, v), onUpdate: f => on('update', f), zoom: z => ask('zoom', z), onChange: f => on('changed', f), onNoted: f => on('noted', f),
    notify: m => ask('notify', { title: String(m.title), body: String(m.body), test: !!m.test }), names: async again => { const t = await (await get('names', again ? 'again' : '')).text(), i = t.indexOf('\n'); return { info: JSON.parse(t.slice(0, i)), text: t.slice(i + 1) }; },
    records: { all: () => ask('records'), get: async k => JSON.parse(await gun(await get('record', k))), loose: async f => gun(await get('loose', f)), dropLoose: f => ask('dropLoose', f), drop: ks => ask('dropRecords', ks), choices: () => ask('choices'), choose: (k, v) => ask('choose', k, v), own: fp => ask('own', fp), keepOwn: (fp, v) => ask('keepOwn', fp, v),
      put: async (k, entry, s) => ask('putRecord', k, entry, await b64(await new Response(new Blob([JSON.stringify(s)]).stream().pipeThrough(new CompressionStream('gzip'))).blob())) },
    old: { list: () => ask('old'), get: async f => (await get('old', f)).arrayBuffer(), done: () => ask('oldDone') },
  };
})();
