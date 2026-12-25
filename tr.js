// Reads the sources as JSON on stdin and prints them with the texts of one language: node tr.js <folder> <language>
// The texts are in lang/<language>.json, keyed by the Korean text of the source, and lang/<language>_body.json for src/body.html.
// It stops when a text has no translation, so a new Korean text can never slip into another language's screens.
// In a translation {0} is a part of the sentence, {0@m} the name of a month and {0#one#many} a counted noun: as many
// forms as the language tells apart (lang/langs.json, "forms": two for English, three for Polish and Russian).
// SST_DRAFT=1 lets a work in progress build: a text that is not translated yet is shown in English. Never for a release.
const fs = require('fs'), path = require('path'); const A = process.argv[2] || __dirname + '/', L = process.argv[3] || 'en'; const { KO, nodes, keyOf } = require('./trlib.js');
const read = f => JSON.parse(fs.readFileSync(path.join(A, 'lang', f), 'utf8')), META = read('langs.json').find(m => m.code === L); if (!META) { process.stderr.write('no such language: ' + L + '\n'); process.exit(1); }
const DRAFT = !!process.env.SST_DRAFT, EN = DRAFT ? { ...read('en.json'), ...read(L + '.json') } : read(L + '.json'), BODY = DRAFT && !fs.existsSync(path.join(A, 'lang', L + '_body.json')) ? read('en_body.json') : read(L + '_body.json'), miss = [], used = new Set();
const lit = t => "'" + t.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'", tpl = t => t.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
function convert(code, file) {
  const all = nodes(code, true).sort((a, b) => a.start - b.start || b.end - a.end);
  const emit = (from, to) => { let out = '', at = from; for (const n of all) { if (n.start < at || n.end > to) continue; if (n.start === from && n.end === to && emit.self === n) continue; out += code.slice(at, n.start) + swap(n); at = n.end; } return out + code.slice(at, to); };
  function swap(n) {
    if (n.type === 'TemplateLiteral' && !n.quasis.some(q => KO.test(q.value.cooked))) return '`' + n.quasis.map((q, i) => (i ? '${' + emit(n.expressions[i - 1].start, n.expressions[i - 1].end) + '}' : '') + (i && !META.nospace ? q.value.raw.replace(/^\(/, ' (') : q.value.raw)).join('') + '`'; // a space before a bracket, except where the language sets none
    if (n.type === 'Literal' && !n.regex && /^[\u3131-\u314E]+$/.test(n.value)) return code.slice(n.start, n.end); // loose letters for the name search, not a text
    const k = keyOf(n), t = EN[file + ':' + k] !== undefined ? EN[file + ':' + k] : EN[k]; if (t === undefined) { miss.push(file + ': ' + k); return code.slice(n.start, n.end); } used.add(EN[file + ':' + k] !== undefined ? file + ':' + k : k);
    if (n.regex) return t; if (n.type === 'Literal') return lit(t);
    const part = i => emit(n.expressions[i].start, n.expressions[i].end);
    return '`' + t.split(/(\{\d+(?:[@#][^}]*)?\})/).map(p => { const m = /^\{(\d+)(?:([@#])([^}]*))?\}$/.exec(p); if (!m) return tpl(p); if (!m[2]) return '${' + part(+m[1]) + '}'; if (m[2] === '@') return '${Lang.month(' + part(+m[1]) + ')}'; return '${Lang.count(' + part(+m[1]) + ', ' + m[3].split('#').map(lit).join(', ') + ')}'; }).join('') + '`';
  }
  return emit(0, code.length);
}
let s = ''; process.stdin.setEncoding('utf8').on('data', d => { s += d; }).on('end', () => { const src = JSON.parse(s), out = {};
  for (const [f, c] of Object.entries(src)) { if (f === 'body') { let b = c; for (const [k, v] of BODY) { if (!b.includes(k)) miss.push('body, no longer there: ' + k); b = b.split(k).join(v); } if (KO.test(b)) miss.push('body: ' + b.split('\n').filter(l => KO.test(l)).join('\n')); out[f] = b; } else { out[f] = KO.test(c) ? convert(c, f) : c; } }
  const idle = Object.keys(EN).filter(k => !used.has(k)); if (idle.length) process.stderr.write(`${L}: unused texts ${idle.length}: ${idle.slice(0, 5).join(' | ')}\n`);
  if (miss.length) { process.stderr.write(`${L}: no text for:\n` + miss.join('\n') + '\n'); if (!process.env.SST_DRAFT) process.exit(1); } process.stdout.write(JSON.stringify(out)); });
