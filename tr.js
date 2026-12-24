// Reads the sources as JSON on stdin and prints them with the English texts from en.json. Stops when a text has no translation,
// so a new Korean text can never slip into the English screens.
// In en.json {0} is a part of the sentence, {0#one#many} a counted noun and {0@m} the name of a month.
// SST_DRAFT=1 lets a work in progress build with the Korean left in; never for a release.
const fs = require('fs'), path = require('path'); const A = process.argv[2] || __dirname + '/'; const { KO, nodes, keyOf } = require('./trlib.js');
const EN = JSON.parse(fs.readFileSync(path.join(A, 'en.json'), 'utf8')), BODY = JSON.parse(fs.readFileSync(path.join(A, 'en_body.json'), 'utf8')), miss = [], used = new Set();
const lit = t => "'" + t.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'", tpl = t => t.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
function convert(code, file) {
  const all = nodes(code, true).sort((a, b) => a.start - b.start || b.end - a.end);
  const emit = (from, to) => { let out = '', at = from; for (const n of all) { if (n.start < at || n.end > to) continue; if (n.start === from && n.end === to && emit.self === n) continue; out += code.slice(at, n.start) + swap(n); at = n.end; } return out + code.slice(at, to); };
  function swap(n) {
    if (n.type === 'TemplateLiteral' && !n.quasis.some(q => KO.test(q.value.cooked))) return '`' + n.quasis.map((q, i) => (i ? '${' + emit(n.expressions[i - 1].start, n.expressions[i - 1].end) + '}' : '') + (i ? q.value.raw.replace(/^\(/, ' (') : q.value.raw)).join('') + '`'; // English puts a space before a bracket
    if (n.type === 'Literal' && !n.regex && /^[\u3131-\u314E]+$/.test(n.value)) return code.slice(n.start, n.end); // loose letters for the name search, not a text
    const k = keyOf(n), t = EN[file + ':' + k] !== undefined ? EN[file + ':' + k] : EN[k]; if (t === undefined) { miss.push(file + ': ' + k); return code.slice(n.start, n.end); } used.add(EN[file + ':' + k] !== undefined ? file + ':' + k : k);
    if (n.regex) return t; if (n.type === 'Literal') return lit(t);
    const part = i => emit(n.expressions[i].start, n.expressions[i].end);
    return '`' + t.split(/(\{\d+(?:[@#][^}]*)?\})/).map(p => { const m = /^\{(\d+)(?:([@#])([^}]*))?\}$/.exec(p); if (!m) return tpl(p); if (!m[2]) return '${' + part(+m[1]) + '}'; if (m[2] === '@') return '${Lang.month(' + part(+m[1]) + ')}'; const [a, b] = m[3].split('#'); return '${Lang.count(' + part(+m[1]) + `, ${lit(a)}, ${lit(b)})}`; }).join('') + '`';
  }
  return emit(0, code.length);
}
let s = ''; process.stdin.setEncoding('utf8').on('data', d => { s += d; }).on('end', () => { const src = JSON.parse(s), out = {};
  for (const [f, c] of Object.entries(src)) { if (f === 'body') { let b = c; for (const [k, v] of BODY) { if (!b.includes(k)) miss.push('body, no longer there: ' + k); b = b.split(k).join(v); } if (KO.test(b)) miss.push('body: ' + b.split('\n').filter(l => KO.test(l)).join('\n')); out[f] = b; } else { out[f] = KO.test(c) ? convert(c, f) : c; } }
  const idle = Object.keys(EN).filter(k => !used.has(k)); if (idle.length) process.stderr.write(`unused texts ${idle.length}: ${idle.slice(0, 5).join(' | ')}\n`);
  if (miss.length) { process.stderr.write('no English text for:\n' + miss.join('\n') + '\n'); if (!process.env.SST_DRAFT) process.exit(1); } process.stdout.write(JSON.stringify(out)); });
