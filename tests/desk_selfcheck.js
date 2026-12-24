// Runs the program's own self-check (app/res/check.js, the one StellarisStrategyTracker.exe --check runs on Windows) in the page of the Linux and macOS edition.
//   node tests/desk.js <home> tests/desk_selfcheck.js [chrome|firefox|webkit]
// The check talks to the Windows window for four things only (writing down a line, a picture, the smallest window, the end); they get stand-ins here, and everything else goes to the real program.
module.exports = async ({ p, wait, fs, path, fine }) => {
  fine.push(/a made-up failure/); // the check throws one error on purpose, to see the notice about it
  const js = fs.readFileSync(path.join(__dirname, '../app/res/check.js'), 'utf8'); let lines = 0, bad = 0;
  await p.ev(`(() => { const L = [], Q = window.__chk = { log: [], shot: null, done: null, end: false }; window.chrome = window.chrome || {}; window.chrome.webview = { addEventListener: (t, f) => L.push(f), postMessage: s => { const m = JSON.parse(s), back = () => L.forEach(f => f({ data: { id: m.id, value: true } })); if (m.op === 'log') Q.log.push(m.args[0] + ': ' + String(m.args[1]).slice(0, 230)); if (m.op === 'end') Q.end = true; if (m.op === 'shot') { Q.shot = m.args[0]; Q.done = back; } else back(); } }; return 1; })()`);
  await p.ev(`(() => {\n${js}\n; return 1; })()`);
  for (let i = 0; i < 3000; i++) {
    const s = await p.ev(`(() => { const Q = window.__chk; return { log: Q.log.splice(0), shot: Q.shot, end: Q.end }; })()`);
    for (const l of s.log) { lines++; if (/^(FAIL|script error|promise error|blocked|console|timeout)/.test(l) && !/a made-up failure/.test(l)) bad++; console.log('  ' + l); }
    if (s.shot) { await p.shot('c_' + s.shot); await p.ev(`(() => { const Q = window.__chk, d = Q.done; Q.shot = Q.done = null; d(); return 1; })()`); }
    if (s.end && !s.log.length) break; await wait(100);
  }
  console.log(`self-check: ${lines} lines, ${bad} of them failures or complaints`); if (!lines) throw new Error('the self-check wrote nothing'); if (bad) throw new Error('the self-check found something');
};
