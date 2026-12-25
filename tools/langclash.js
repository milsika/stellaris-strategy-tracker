// clash.js <repo> [lang...]: after translation, do two different things end up with the same name where the code tells them apart?
// 1. an object written with two equal keys, 2. a switch with two equal cases, 3. a list of names that has the same name twice,
// 4. a Korean text that the code compares (===, includes, case) and that one file translates differently from another.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const A = path.resolve(process.argv[2]) + '/', acorn = require(process.env.ACORN || A + 'node_modules/acorn');
const langs = process.argv.slice(3).length ? process.argv.slice(3) : JSON.parse(fs.readFileSync(A + 'lang/langs.json', 'utf8')).map(m => m.code).filter(c => c !== 'ko');
const src = {}; for (const f of fs.readdirSync(A + 'src')) if (f.endsWith('.js')) src[f.slice(0, -3)] = fs.readFileSync(A + 'src/' + f, 'utf8');
const body = fs.readFileSync(A + 'src/body.html', 'utf8'), KO = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/;
const walk = (n, f, up) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(x => walk(x, f, up)); return; } if (!n.type) return; f(n, up); for (const [k, v] of Object.entries(n)) if (k !== 'type' && v && typeof v === 'object') walk(v, f, n); };
const parse = c => acorn.parse(c, { ecmaVersion: 2023, sourceType: 'script', allowReturnOutsideFunction: true });
const str = n => n && n.type === 'Literal' && typeof n.value === 'string' ? n.value : n && n.type === 'TemplateLiteral' && !n.expressions.length ? n.quasis[0].value.cooked : null;
function shape(code) { const out = { obj: [], sw: [], arr: [] };
  walk(parse(code), n => {
    if (n.type === 'ObjectExpression') { const k = n.properties.filter(p => p.type === 'Property' && !p.computed).map(p => p.key.type === 'Identifier' ? p.key.name : String(p.key.value)); out.obj.push(k); }
    if (n.type === 'SwitchStatement') out.sw.push(n.cases.map(c => c.test && str(c.test)).filter(x => x !== null && x !== undefined));
    if (n.type === 'ArrayExpression' && n.elements.length > 1) { const flat = n.elements.map(e => str(e)); const first = n.elements.map(e => e && e.type === 'ArrayExpression' && e.elements.length ? str(e.elements[0]) : null);
      if (flat.every(x => x !== null)) out.arr.push(flat); else if (first.every(x => x !== null)) out.arr.push(first); else out.arr.push(null); } });
  return out; }
const dup = a => a ? [...new Set(a.filter((x, i) => a.indexOf(x) !== i))] : [];
const ko = {}; for (const f in src) ko[f] = shape(src[f]);
const cmp = {}; // Korean texts the code compares, by file
for (const f in src) walk(parse(src[f]), n => { const add = x => { const s = str(x); if (s && KO.test(s)) (cmp[s] = cmp[s] || new Set()).add(f); };
  if (n.type === 'BinaryExpression' && /^[!=]==?$/.test(n.operator)) { add(n.left); add(n.right); }
  if (n.type === 'SwitchCase' && n.test) add(n.test);
  if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && /^(includes|startsWith|endsWith|indexOf|has|get)$/.test(n.callee.property.name || '')) n.arguments.forEach(add); });
let bad = 0;
for (const l of langs) {
  const r = cp.spawnSync('node', [A + 'tr.js', A, l], { input: JSON.stringify({ ...src, body }), encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status) { console.log(l + ': tr.js failed: ' + r.stderr.slice(-300)); bad++; continue; }
  const t = JSON.parse(r.stdout), T = JSON.parse(fs.readFileSync(A + 'lang/' + l + '.json', 'utf8')); let n = 0;
  for (const f in src) { const s = shape(t[f]), k = ko[f];
    for (const kind of ['obj', 'sw']) { if (s[kind].length !== k[kind].length) { console.log(`${l} ${f}: ${kind} count differs`); n++; continue; } s[kind].forEach((a, i) => { const d = dup(a).filter(x => !dup(k[kind][i]).length); if (d.length) { console.log(`${l} ${f} ${kind}: ${JSON.stringify(d)} twice, Korean: ${JSON.stringify(k[kind][i]).slice(0, 200)}`); n++; } }); }
    const ka = k.arr.filter(a => a && a.some(x => KO.test(x)) && !dup(a).length), sa = s.arr.filter(a => a && dup(a).length && a.some(x => /[^\x00-\x7f]|[A-Za-z]{3}/.test(x)));
    for (const a of sa) { const d = dup(a); const same = ka.find(q => q.length === a.length); console.log(`${l} ${f} list: ${JSON.stringify(d)} twice in ${JSON.stringify(a).slice(0, 160)}${same ? ' | Korean of the same length: ' + JSON.stringify(same).slice(0, 160) : ''}`); n++; } }
  for (const [s, files] of Object.entries(cmp)) { const vals = new Map(); for (const f in src) { const v = T[f + ':' + s] !== undefined ? T[f + ':' + s] : T[s]; if (v !== undefined && (T[f + ':' + s] !== undefined || src[f].includes(s))) vals.set(f, v); }
    const set = new Set(vals.values()); if (set.size > 1) { console.log(`${l} compared text ${JSON.stringify(s)} (compared in ${[...files]}) has ${set.size} translations: ${JSON.stringify([...vals]).slice(0, 220)}`); n++; } }
  console.log(`== ${l}: ${n} to look at`); bad += n; }
process.exit(bad ? 1 : 0);
