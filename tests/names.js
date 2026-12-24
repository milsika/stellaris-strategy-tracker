// The game's grammar tags in names: node tests/names.js
// The words below are made up; they only follow the way the game writes its own name files.
const Loc = require('../src/loc.js');
Loc.setDict({
  T_CHR_Tarn: 'Tarn&!masc', T_CHR_Mira: 'Mira', T_CHR_Velius: '$1$ Velia|||masc:$1$ Velius',
  T_ORD: 'N-a|||masc: N-o|||pl: N-as|||pl, masc: N-os', T_MANY: 'Guards&!pl,masc', T_UNIT: '$ord$ $1$',
  pref_format: '*$1$', pref_NNu: '*&!vowel_ended', t_end: '$t_end_ism$|||vowel_ended:$t_end_tism$', t_end_ism: 'ism', t_end_tism: 'tism',
  t_one_word: '$1$', SPEC_Orran: 'Orran', SPEC_Kelu: 'Kelu', t_shop: 'Trade & Craft'
});
const k = key => ({ key }), v = (key, vars) => ({ key, variables: Object.entries(vars).map(([key, value]) => ({ key, value })) });
const leader = (a, b) => ({ full_names: v('%LEADER_1%', { 1: k(a), 2: k(b) }) }), word = spec => v('t_one_word', { 1: v('%PREFIX%', { adjective: v('%ADJECTIVE%', { adjective: k(spec) }), 1: k('t_end') }) });
const want = [
  ['a tag is never shown', Loc.text('T_CHR_Tarn'), 'Tarn'],
  ['the family name follows the first name\'s tag', Loc.resolve(leader('T_CHR_Tarn', 'T_CHR_Velius')), 'Tarn Velius'],
  ['and takes the plain form without it', Loc.resolve(leader('T_CHR_Mira', 'T_CHR_Velius')), 'Mira Velia'],
  ['the leader\'s own gender also counts', Loc.resolveFor(leader('T_CHR_Mira', 'T_CHR_Velius'), true), 'Mira Velius'],
  ['the form with the most fitting tags wins', Loc.resolve(v('T_UNIT', { ord: k('T_ORD'), 1: k('T_MANY') })), 'N-os Guards'],
  ['a word built from an adjective and an ending', Loc.resolve(word('SPEC_Orran')), 'Orranism'],
  ['the ending follows the tag of the last letter', Loc.resolve(word('SPEC_Kelu')), 'Kelutism'],
  ['an ampersand in a name stays', Loc.text('t_shop'), 'Trade & Craft']
];
let bad = 0; for (const [what, got, exp] of want) { const ok = got === exp; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${JSON.stringify(got)}${ok ? '' : ' (wanted ' + JSON.stringify(exp) + ')'}`); }
console.log(bad ? `${bad} failed` : 'all ' + want.length + ' passed'); process.exit(bad ? 1 : 0);
