// What only the Linux and macOS edition does: the key, one page at a time, stopping together with the page, and the desktop's helpers.
//   PICK=<home>/extra node tests/desk.js <home> tests/desk_basics.js [chrome|firefox|webkit]      (<home>/extra is made here and holds a copy of one save)
//   NODIALOG=1 ... the same, with the folder asked for in the page instead of in a dialog
const http = require('http');
module.exports = async ({ p, open, wait, prog, start, calls, H, fs, path, fine }) => {
  fine.push(/CONNECTION_REFUSED|NetworkError|Load failed|Could not connect/); // the program is stopped on purpose further down
  const say = (k, v) => console.log('  ' + k + ': ' + v), must = (ok, what) => { if (!ok) throw new Error(what); }, home = t => String(t).split(H).join('~');
  const ready = async q => { for (let i = 0; i < 600; i++) { try { if (await q.ev('!!(window.Atlas && Atlas.ready)')) return true; } catch (e) { /* between two pages */ } await wait(100); } return false; };
  const veil = q => q.ev(`(document.querySelector('[role=alertdialog]') || {}).textContent || ''`), self = 'http://127.0.0.1:' + prog.port;
  const raw = (method, at, headers) => new Promise(ok => { const r = http.request(self + at, { method, headers, agent: false }, a => { a.resume(); a.on('end', () => ok(a.statusCode)); }); r.on('error', () => ok(0)); r.end(method === 'POST' ? '{"op":"list","args":[]}' : undefined); }); // a connection of its own each time: .NET's listener can answer an empty 200 by itself on a connection it has just refused a foreign Host on

  must(await ready(p), 'the page did not get ready'); say('browser', await p.ev('navigator.userAgent'));
  // ---------- the key: taken from the address, kept, and needed for everything but the page itself
  const where = await p.ev('location.href'); say('address in the browser', where); must(!/k=|#/.test(where), 'the key stayed in the address'); must(await p.ev(`localStorage.getItem('program-key')`) === prog.key, 'the key was not kept');
  const no = { 'no key': await raw('GET', '/__who', {}), 'wrong key': await raw('GET', '/__who', { 'X-Key': 'a'.repeat(48) }), 'ask without key': await raw('POST', '/__ask', {}), 'save without key': await raw('GET', '/save?p=x', {}), 'another site (Origin)': await raw('POST', '/__ask', { 'X-Key': prog.key, Origin: 'https://example.com' }), 'another site (Sec-Fetch-Site)': await raw('GET', '/__who', { 'X-Key': prog.key, 'Sec-Fetch-Site': 'cross-site' }), 'another name for this computer (Host)': await raw('GET', '/__who', { 'X-Key': prog.key, Host: 'example.com:' + prog.port }), 'page asked for by another site': await raw('GET', '/?lang=en', { 'Sec-Fetch-Site': 'cross-site' }) };
  say('refused', JSON.stringify(no)); must(Object.values(no).every(s => s === 401 || s === 403 || s === 404), 'something was answered that should have been refused'); must(await raw('GET', '/__who', { 'X-Key': prog.key }) === 200, 'the right key was refused');

  // ---------- saves and the game are found where Linux keeps them
  const l = await p.ev('host.list()'); say('saves', `${l.files.length} in ${l.roots.map(r => home(r.path) + ' (' + r.kind + ')').join(', ')}`); must(l.files.length > 0, 'no saves were found');
  for (let i = 0; i < 300 && !await p.ev('!!Atlas.S.names'); i++) await wait(100); const n = await p.ev('Atlas.S.names'); say('game', `${home(n.game)} (${n.how}), ${n.count} names`); must(n.game && n.count > 1000, 'the game was not found');
  const a = await p.ev(`(async () => { const b = await host.read(${JSON.stringify(l.files[0].path)}); return b.byteLength; })()`); say('a save read', a + ' bytes'); must(a === l.files[0].size, 'the save did not arrive whole');
  await p.shot('b1_start');

  // ---------- the desktop's helpers
  must(await p.ev(`host.openFolder(${JSON.stringify(l.files[0].dir)})`) === true && await p.ev(`host.openFolder('/etc')`) === false, 'the wrong folders can be opened'); await p.ev(`host.openLink('https://github.com/')`); await p.ev(`host.openLink('https://example.com/')`).catch(() => {}); const told = await p.ev(`host.notify({ title: 'Test', body: 'A notice', test: true })`); for (let i = 0; i < 50 && calls().length < 3; i++) await wait(100); await wait(600);
  const c = calls(); say('helpers called', c.map(x => home(x.join(' '))).join(' | ')); must(c.some(x => x[0] === 'xdg-open' && x[1] === l.files[0].dir), 'the folder was not opened'); must(!c.some(x => x[1] === '/etc'), 'a folder that holds no saves was opened'); must(c.some(x => x[0] === 'xdg-open' && x[1] === 'https://github.com/'), 'the link was not opened'); must(!c.some(x => /example\.com/.test(x.join(' '))), 'a link to somewhere else was opened'); must(told === true && c.some(x => x[0] === 'notify-send' && x.includes('Test') && x.includes('A notice')), 'no notice was shown');

  // ---------- a folder of saves the player adds: through the desktop's dialog, or typed into the page when there is none
  const extra = path.join(H, 'extra'), camp = path.join(extra, 'picked_1'); fs.mkdirSync(camp, { recursive: true }); fs.copyFileSync(l.files[0].path, path.join(camp, 'picked.sav'));
  if (process.env.NODIALOG) { const d = p.dialog('~/extra'); await p.ev(`(window.__add = host.addRoot().then(v => { window.__added = v; }, e => { window.__added = { error: String(e.message || e) }; }), 1)`); say('asked in the page', JSON.stringify(await d)); for (let i = 0; i < 100 && !await p.ev('!!window.__added'); i++) await wait(100); }
  else await p.ev(`host.addRoot().then(v => { window.__added = v; })`);
  const added = await p.ev('window.__added'); say('folder added', added && added.roots ? added.roots.map(r => home(r.path) + ' (' + r.kind + ', ' + r.n + ')').join(', ') : JSON.stringify(added)); must(added && added.roots && added.roots.some(r => r.path === extra && r.n === 1), 'the picked folder was not added');
  if (process.env.NODIALOG) { const d = p.dialog('/no/such/folder'); await p.ev(`(host.addRoot().then(v => { window.__bad = 'added'; }, e => { window.__bad = String(e.message || e); }), 1)`); await d; for (let i = 0; i < 100 && !await p.ev('!!window.__bad'); i++) await wait(100); say('a folder that does not exist', await p.ev('window.__bad')); must(/no such folder/i.test(await p.ev('window.__bad')), 'a missing folder was taken'); const e = p.dialog(null); await p.ev(`(host.addRoot().then(v => { window.__none = v === null ? 'nothing' : 'something'; }, e => { window.__none = String(e); }), 1)`); await e; for (let i = 0; i < 100 && !await p.ev('!!window.__none'); i++) await wait(100); say('the question closed without an answer', await p.ev('window.__none')); must(await p.ev('window.__none') === 'nothing', 'closing the question did something'); }
  await p.ev(`host.removeRoot(${JSON.stringify(extra)})`);

  // ---------- reloading and changing the language keep the program running; the key comes from the browser's own store
  await p.reload(); must(await ready(p), 'the page did not come back after a reload'); await wait(9500); must(prog.code === null, 'the program stopped on a reload');
  await p.ev(`(Lang.set('ko'), 1)`); await wait(1200); must(await ready(p), 'the page did not come back in Korean'); const ko = await p.ev(`location.search + ' ' + document.documentElement.lang + ' ' + document.title`); say('in Korean', ko); must(/lang=ko/.test(ko), 'the language did not change'); await wait(9500); must(prog.code === null, 'the program stopped on a change of language'); await p.shot('b2_korean');
  await p.ev(`(Lang.set('en'), 1)`); await wait(1200); must(await ready(p), 'the page did not come back in English');

  // ---------- one page at a time: a second tab takes over, the first one says so and can take over again
  const q = await open(self + '/'); must(await ready(q), 'the second tab did not get ready'); say('second tab', await q.ev('location.href')); for (let i = 0; i < 50 && !await veil(p); i++) await wait(100); say('first tab', await veil(p)); must(/another tab/.test(await veil(p)), 'the first tab was not told'); await p.shot('b3_other_tab');
  must((await q.ev('host.list()')).files.length === l.files.length, 'the second tab does not work'); await wait(9500); must(prog.code === null, 'the program stopped while a tab was open');
  await p.ev(`(document.querySelector('[role=alertdialog] button').click(), 1)`); await wait(1200); must(await ready(p), 'the first tab did not take over again'); for (let i = 0; i < 50 && !await veil(q); i++) await wait(100); must(/another tab/.test(await veil(q)), 'the second tab was not told'); must((await p.ev('host.list()')).files.length === l.files.length, 'the first tab does not work again');
  await q.close(); await wait(9500); must(prog.code === null, 'the program stopped when a tab that had been taken over was closed'); say('tabs', 'the first tab took over again, and closing the other one changed nothing');
  // starting the program once more shows the running one again and starts nothing new
  const again = start([]); must(await again.ended(8000) === 0, 'the second start did not end'); const opened = calls().filter(x => x[0] === 'xdg-open' && /^http:\/\/127\.0\.0\.1:\d+\/\?lang=\w+#k=[0-9a-f]{48}$/.test(x[1])); say('second start', `ended with ${again.code}, asked the desktop to open ${opened.length ? opened[0][1].replace(/k=.*/, 'k=(key)') : 'nothing'}`); must(opened.length === 1 && opened[0][1] === prog.address, 'the second start did not show the running program'); must(prog.code === null, 'the first program stopped');

  // ---------- a page whose program has stopped says so, and comes back by itself when the program is started again
  const stop = start(['--quit']); must(await stop.ended(5000) === 0 && await prog.ended(5000) === 0, '--quit did not stop the program'); say('--quit', 'stopped it');
  for (let i = 0; i < 100 && !/not running/.test(await veil(p)); i++) await wait(100); say('page left behind', await veil(p)); must(/not running/.test(await veil(p)), 'the page left behind says nothing'); await p.shot('b4_stopped');
  const next = start(); must(await next.ready(), 'the program did not start again'); must(next.address === prog.address, 'the address changed'); for (let i = 0; i < 150 && await veil(p).catch(() => 'between two pages'); i++) await wait(100); must(await ready(p), 'the page left behind did not come back'); must((await p.ev('host.list()')).files.length === l.files.length, 'the page that came back does not work'); say('page left behind', 'came back by itself when the program was started again');
  // ---------- the program stops with its page
  await p.close(); const t0 = Date.now(), code = await next.ended(16000); say('after the tab was closed', `the program ended with ${code} after ${((Date.now() - t0) / 1000).toFixed(1)} s`); must(code === 0, 'the program did not stop with its page');
  const none = start(['--quit']); must(await none.ended(5000) === 0, '--quit with nothing running failed');
  const v = start(['--version']); await v.ended(5000); say('--version', v.out.trim());
};
