// Tries the Linux and macOS edition for real: starts the program on a stand-in home folder, opens the address it prints in a browser and runs a steps file.
//   node tests/desk.js <home folder> <steps.js> [chrome|firefox|webkit]
// <home folder> stands in for a user's home: saves in <home>/.local/share/Paradox Interactive/Stellaris/save games and, to be found as Steam's, a game folder in <home>/.local/share/Steam/steamapps/common/Stellaris.
// Needs: npm install puppeteer-core, the program published (see docs/BUILDING.md; BIN names another file), and the browser:
//   chrome   Chrome or Chromium (CHROME is its path)
//   firefox  Firefox (FIREFOX is its path)
//   webkit   WebKitGTK's MiniBrowser and WebKitWebDriver, which share their engine with Safari (MINIBROWSER, WEBKITDRIVER; needs a display, Xvfb will do)
// The program's helpers (xdg-open, notify-send, zenity) are replaced by stand-ins that write down what they were asked: PICK is the folder the folder dialog answers with, and with NODIALOG=1 there is no dialog at all.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const wait = ms => new Promise(r => setTimeout(r, ms)), [, , H, T, ENGINE = 'chrome'] = process.argv, SHOTS = process.env.SHOTS || '.', SIZE = { width: 1500, height: 940 };
fs.mkdirSync(SHOTS, { recursive: true });
const BIN = process.env.BIN || path.join(__dirname, '../desk/bin/Release/net10.0/linux-x64/publish/StellarisStrategyTracker');
const quiet = () => { const e = { ...process.env }; for (const k of Object.keys(e)) if (/^(https?|all|no)_proxy$/i.test(k)) delete e[k]; return e; }; // a browser must reach this computer directly

// ---------- stand-ins for the desktop's helpers
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-')), stubs = path.join(tmp, 'bin'), callsFile = path.join(tmp, 'calls.log'); fs.mkdirSync(stubs);
const stub = (name, body) => fs.writeFileSync(path.join(stubs, name), `#!/bin/sh\nt=$(printf '\\t'); l="${name}"; for a in "$@"; do l="$l$t$a"; done; printf '%s\\n' "$l" >> "${callsFile}"\n${body}\n`, { mode: 0o755 });
stub('xdg-open', 'exit 0'); stub('notify-send', 'exit 0'); if (!process.env.NODIALOG) stub('zenity', 'if [ -n "$PICK" ]; then printf \'%s\\n\' "$PICK"; exit 0; fi; exit 1');
const calls = () => (fs.existsSync(callsFile) ? fs.readFileSync(callsFile, 'utf8').split('\n').filter(Boolean).map(l => l.split('\t')) : []);

// ---------- the program
const started = [];
const start = (args = ['--no-browser'], extra = {}) => {
  const env = { ...quiet(), HOME: H, LANG: process.env.UI || 'en_US.UTF-8', PATH: stubs + ':/usr/bin:/bin', ...extra }; for (const k of ['XDG_DATA_HOME', 'LANGUAGE', 'LC_ALL', 'LC_MESSAGES']) if (!(k in extra)) delete env[k];
  const c = spawn(BIN, args, { env }), o = { c, out: '', code: null, address: null }; c.stdout.on('data', d => { o.out += d; const m = /http:\/\/127\.0\.0\.1:(\d+)\/\?lang=(\w+)#k=([0-9a-f]{48})/.exec(o.out); if (m) Object.assign(o, { address: m[0], port: +m[1], lang: m[2], key: m[3] }); }); c.stderr.on('data', d => { o.out += '! ' + d; }); c.on('exit', n => { o.code = n; });
  o.ended = async ms => { for (let t = 0; t < ms && o.code === null; t += 100) await wait(100); return o.code; }; o.ready = async () => { for (let t = 0; t < 15000 && !o.address && o.code === null; t += 50) await wait(50); return o.address; };
  started.push(o); return o;
};

// ---------- the browsers. Every page offers the same few things: ev(an expression, awaited), shot(name), goto, reload, close, dialog(answer), errs
const viaPuppeteer = async () => {
  const pp = require('puppeteer-core'), fox = ENGINE === 'firefox';
  const b = await pp.launch(fox ? { browser: 'firefox', executablePath: process.env.FIREFOX || '/usr/bin/firefox', headless: true, defaultViewport: SIZE, env: quiet() } : { executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: SIZE, env: quiet() });
  return {
    version: await b.version(), close: () => b.close(),
    open: async url => {
      const p = await b.newPage(), P = { errs: [], raw: p }; let heard = null, answer = null;
      p.on('console', m => { if (m.type() === 'error') P.errs.push(m.text()); }); p.on('pageerror', e => P.errs.push('E ' + e.message));
      p.on('dialog', async d => { const text = d.message(); if (answer === null) await d.dismiss(); else await d.accept(answer); if (heard) heard(text); });
      Object.assign(P, { ev: js => p.evaluate(js), shot: async n => { await p.bringToFront(); await p.screenshot({ path: `${SHOTS}/${n}.png` }); }, goto: u => p.goto(u, { waitUntil: 'load' }), reload: () => p.reload({ waitUntil: 'load' }), close: () => p.close({ runBeforeUnload: true }), dialog: a => { answer = a; return new Promise(r => { heard = r; }); } });
      if (url) await P.goto(url); return P;
    },
  };
};
const viaWebDriver = async () => {
  const port = 4700 + Math.floor(Math.random() * 200), d = spawn(process.env.WEBKITDRIVER || 'WebKitWebDriver', ['--port=' + port], { env: { ...quiet(), WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: process.getuid() === 0 ? '1' : '' }, stdio: 'ignore' });
  const call = async (method, p, body) => { const r = await fetch(`http://127.0.0.1:${port}${p}`, { method, body: body ? JSON.stringify(body) : undefined, headers: { 'Content-Type': 'application/json' } }), v = (await r.json()).value; if (v && v.error) throw Object.assign(new Error(v.error + ': ' + v.message), { kind: v.error }); return v; };
  for (let i = 0; ; i++) { try { await call('GET', '/status'); break; } catch (e) { if (i > 50) throw e; await wait(100); } }
  const s = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'MiniBrowser', 'webkitgtk:browserOptions': { binary: process.env.MINIBROWSER || '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }), at = '/session/' + s.sessionId;
  await call('POST', at + '/timeouts', { script: 240000, pageLoad: 60000 }); let first = true, front = null;
  return {
    version: `${s.capabilities.browserName} ${s.capabilities.browserVersion}`, close: async () => { try { await call('DELETE', at); } catch (e) { /* already gone */ } d.kill(); },
    open: async url => {
      const handle = first ? await call('GET', at + '/window') : (await call('POST', at + '/window/new', { type: 'window' })).handle; first = false;
      const here = async () => { if (front !== handle) { await call('POST', at + '/window', { handle }); front = handle; } }; await here(); await call('POST', at + '/window/rect', SIZE);
      const P = { errs: [] };
      Object.assign(P, {
        ev: async js => { await here(); const r = await call('POST', at + '/execute/async', { script: `const done = arguments[arguments.length - 1]; (async () => (${js}))().then(v => done({ v: v === undefined ? null : v }), e => done({ e: String(e && e.stack || e) }));`, args: [] }); if (r.e) throw new Error(r.e); return r.v; },
        shot: async n => { await here(); fs.writeFileSync(`${SHOTS}/${n}.png`, Buffer.from(await call('GET', at + '/screenshot'), 'base64')); },
        goto: async u => { await here(); await call('POST', at + '/url', { url: u }); await P.ev(`(window.__errs = window.__errs || [], addEventListener('error', e => __errs.push('E ' + e.message)), addEventListener('unhandledrejection', e => __errs.push('E ' + (e.reason && e.reason.message || e.reason))), 1)`); },
        reload: async () => { await here(); await call('POST', at + '/refresh', {}); }, close: async () => { await here(); await call('DELETE', at + '/window'); front = null; },
        dialog: async a => { for (let i = 0; i < 100; i++) { try { const text = await call('GET', at + '/alert/text'); if (a === null) await call('POST', at + '/alert/dismiss', {}); else { await call('POST', at + '/alert/text', { text: a }); await call('POST', at + '/alert/accept', {}); } return text; } catch (e) { if (e.kind !== 'no such alert') throw e; await wait(100); } } throw new Error('no dialog came'); },
        gather: async () => { try { P.errs.push(...await P.ev('(window.__errs || []).splice(0)')); } catch (e) { /* the page is gone */ } },
      });
      if (url) await P.goto(url); return P;
    },
  };
};

(async () => {
  const prog = start(); if (!await prog.ready()) { console.log('FAIL the program did not start:', prog.out); process.exit(1); }
  const b = await (ENGINE === 'webkit' ? viaWebDriver() : viaPuppeteer()); console.log('browser', b.version); const p = await b.open(prog.address), pages = [p], open = async u => { const q = await b.open(u); pages.push(q); return q; }, fine = [/favicon/]; let failed = false; // fine: what a steps file expects the browser to complain about
  try { await require(path.resolve(T))({ p, open, wait, prog, start, calls, H, fs, path, fine, engine: ENGINE, shots: SHOTS, bin: BIN }); } catch (e) { failed = true; console.log('FAIL', String(e.stack || e).slice(0, 900)); try { await p.shot('fail'); } catch (x) { /* no page left to look at */ } }
  for (const q of pages) if (q.gather) await q.gather(); const errs = pages.flatMap(q => q.errs).filter(e => !fine.some(f => f.test(e))); console.log('errors', errs.slice(0, 10)); console.log('program said', prog.out.replace(/k=[0-9a-f]{48}/g, 'k=(key)').trim());
  try { await b.close(); } catch (e) { /* closed by the steps */ } const left = started.filter(o => o.code === null); if (left.length) { start(['--quit']); for (const o of left) if (await o.ended(5000) === null) o.c.kill(); } // nothing this test started stays behind
  fs.rmSync(tmp, { recursive: true, force: true }); process.exit(failed || errs.length ? 1 : 0);
})();
