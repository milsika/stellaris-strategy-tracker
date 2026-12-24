// Finds every Korean text in the sources (string literals and template literals) and puts the English one in its place.
// A template is looked up as one sentence with {0}, {1} … for its parts, so the English sentence may order them differently.
const path = require('path'); const acorn = require(process.env.ACORN || path.join(__dirname, 'node_modules/acorn'));
const KO = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/;
function nodes(code, all) { const out = []; const seen = n => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(seen); return; } if (!n.type) return;
  if (n.type === 'Literal') { if (typeof n.value === 'string' && KO.test(n.value)) out.push(n); else if (n.regex && KO.test(n.regex.pattern)) out.push(n); return; }
  if (n.type === 'TemplateLiteral') { if (n.quasis.some(q => KO.test(q.value.cooked)) || (all && n.quasis.some((q, i) => i && /^\(/.test(q.value.cooked)))) out.push(n); n.expressions.forEach(seen); return; }
  for (const [k, v] of Object.entries(n)) if (k !== 'type' && v && typeof v === 'object') seen(v); };
  seen(acorn.parse(code, { ecmaVersion: 2023, sourceType: 'script', allowReturnOutsideFunction: true })); return out; }
const keyOf = n => (n.regex ? '/' + n.regex.pattern + '/' : n.type === 'Literal' ? n.value : n.quasis.map((q, i) => (i ? `{${i - 1}}` : '') + q.value.cooked).join(''));
module.exports = { KO, nodes, keyOf };
