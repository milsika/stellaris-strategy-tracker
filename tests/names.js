// The game's grammar tags in names: node tests/names.js
// The words below are made up; they only follow the way the game writes its own name files.
const Loc = require('../src/loc.js');
Loc.setDict({
  T_CHR_Tarn: 'Tarn&!masc', T_CHR_Mira: 'Mira', T_CHR_Velius: '$1$ Velia|||masc:$1$ Velius',
  T_ORD: 'N-a|||masc: N-o|||pl: N-as|||pl, masc: N-os', T_MANY: 'Guards&!pl,masc', T_UNIT: '$ord$ $1$',
  pref_format: '*$1$', pref_NNu: '*&!vowel_ended', t_end: '$t_end_ism$|||vowel_ended:$t_end_tism$', t_end_ism: 'ism', t_end_tism: 'tism',
  t_one_word: '$1$', SPEC_Orran: 'Orran', SPEC_Kelu: 'Kelu', t_shop: 'Trade & Craft',
  // a language with cases: every form carries its own tags, places ask for forms, and "&!1" hands on the tags of part 1
  T_HALL: 'Hall&!masc|||gen:Hallo&!masc', T_SEA: 'Sea&!fem|||gen:Seae&!fem', T_SUN: 'Sun|||gen:Suna', T_OF: '$1$ $2&gen$&!1', T_STRIFE: 'strife&!fem|||cap:Strife&!fem', T_FIGHT: '$3&cap$ $1&gen$ vo $2&gen$',
  T_KELN: 'Keln|||masc:Kelnor $1$|||masc,gen:Kelnoro $1$|||fem:Kelna $1$', T_CREED: '$1&masc$ $2$', T_WAY: 'Way', T_FLEET: 'Fleet [Some.Scope.GetName&gen]', T_SEQ: '$ORD$ Wing', ORD: 'def:N.a|||masc: def:N.o'
});
const CASES = 'adj $1$|||masc:adjor $1$|||masc,gen:adjoro $1$|||fem:adja $1$';
const k = key => ({ key }), v = (key, vars) => ({ key, variables: Object.entries(vars).map(([key, value]) => ({ key, value })) });
const leader = (a, b) => ({ full_names: v('%LEADER_1%', { 1: k(a), 2: k(b) }) }), word = spec => v('t_one_word', { 1: v('%PREFIX%', { adjective: v('%ADJECTIVE%', { adjective: k(spec) }), 1: k('t_end') }) });
const adjn = (a, n) => v('%ADJECTIVE%', n ? { adjective: k(a), 1: n } : { adjective: k(a) }), of = (a, b) => v('T_OF', { 1: k(a), 2: k(b) });
const want = [
  ['a tag is never shown', () => Loc.text('T_CHR_Tarn'), 'Tarn'],
  ['the family name follows the first name\'s tag', () => Loc.resolve(leader('T_CHR_Tarn', 'T_CHR_Velius')), 'Tarn Velius'],
  ['and takes the plain form without it', () => Loc.resolve(leader('T_CHR_Mira', 'T_CHR_Velius')), 'Mira Velia'],
  ['the leader\'s own gender also counts', () => Loc.resolveFor(leader('T_CHR_Mira', 'T_CHR_Velius'), true), 'Mira Velius'],
  ['the form with the most fitting tags wins', () => Loc.resolve(v('T_UNIT', { ord: k('T_ORD'), 1: k('T_MANY') })), 'N-os Guards'],
  ['a word built from an adjective and an ending', () => Loc.resolve(word('SPEC_Orran')), 'Orranism'],
  ['the ending follows the tag of the last letter', () => Loc.resolve(word('SPEC_Kelu')), 'Kelutism'],
  ['an ampersand in a name stays', () => Loc.text('t_shop'), 'Trade & Craft'],
  ['an adjective stands before its noun where the game says nothing else', () => Loc.resolve(adjn('SPEC_Orran', k('T_HALL'))), 'Orran Hall'],
  ['a place can ask for a form, and a number as a tag is never shown', () => Loc.resolve(of('T_HALL', 'T_SUN')), 'Hall Suna'],
  ['what the whole name is asked for reaches its parts', () => Loc.resolve(v('T_FIGHT', { 1: of('T_HALL', 'T_SUN'), 2: k('T_SEA'), 3: k('T_STRIFE') })), 'Strife Hallo Suna vo Seae'],
  ['an adjective takes the form for its noun\'s tag', () => (Loc.addDict({ adj_format: CASES }), Loc.resolve(adjn('SPEC_Orran', k('T_HALL')))), 'Orranor Hall'],
  ['and for the form asked for as well', () => Loc.resolve(v('T_FIGHT', { 1: adjn('SPEC_Orran', k('T_HALL')), 2: adjn('SPEC_Kelu', k('T_SEA')), 3: k('T_STRIFE') })), 'Strife Orranoro Hallo vo Kelua Seae'],
  ['a number as a tag hands on the tags of that part', () => Loc.resolve(adjn('SPEC_Orran', of('T_HALL', 'T_SUN'))), 'Orranor Hall Suna'],
  ['an adjective alone stays bare', () => Loc.resolve(adjn('SPEC_Orran')), 'Orran'],
  ['also beside names that carry tags', () => (Loc.addDict({ T_VS: '$3&cap$ $1&gen$ vo $2$ano' }), Loc.resolve(v('T_VS', { 1: k('T_HALL'), 2: adjn('SPEC_Orran'), 3: k('T_STRIFE') }))), 'Strife Hallo vo Orranano'],
  ['unless the place asks for a form', () => Loc.resolve(v('T_CREED', { 1: adjn('SPEC_Orran'), 2: k('T_WAY') })), 'Orranor Way'],
  ['an adjective that brings its own forms', () => Loc.resolve(adjn('T_KELN', k('T_HALL'))), 'Kelnor Hall'],
  ['beside a noun without a tag it takes its first form with a place for the noun', () => Loc.resolve(v('%ADJ%', { 1: v('T_KELN', { 1: k('SPEC_Orran') }) })) + ' | ' + Loc.resolve(v('T_FIGHT', { 1: v('%ADJ%', { 1: v('T_KELN', { 1: k('SPEC_Orran') }) }), 2: k('T_SEA'), 3: k('T_STRIFE') })), 'Kelnor Orran | Strife Kelnoro Orran vo Seae'],
  ['the same one alone, asked for a form', () => Loc.resolve(v('T_CREED', { 1: k('T_KELN'), 2: k('T_WAY') })), 'Kelnor Way'],
  ['the noun first', () => (Loc.addDict({ adj_format: '$1$ adj' }), [Loc.resolve(adjn('SPEC_Orran', k('T_HALL'))), Loc.resolve(adjn('SPEC_Orran'))].join(' | ')), 'Hall Orran | Orran'],
  ['joined by a hyphen', () => (Loc.addDict({ adj_format: 'adj-$1$' }), [Loc.resolve(adjn('SPEC_Orran', k('T_HALL'))), Loc.resolve(adjn('SPEC_Orran'))].join(' | ')), 'Orran-Hall | Orran'],
  ['with no gap at all', () => (Loc.addDict({ adj_format: 'adj$1$' }), Loc.resolve(adjn('SPEC_Orran', k('T_HALL')))), 'OrranHall'],
  ['a scope the save cannot fill leaves no brackets', () => Loc.text('T_FLEET') + ' | ' + Loc.resolve(k('T_FLEET')), 'Fleet [Some.Scope.GetName&gen] | Fleet'],
  ['a bare N in a number rule is the number', () => Loc.resolve(v('%SEQ%', { fmt: k('T_SEQ'), num: k('3') })), '3.a Wing']
];
let bad = 0; for (const [what, f, exp] of want) { const got = f(), ok = got === exp; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${JSON.stringify(got)}${ok ? '' : ' (wanted ' + JSON.stringify(exp) + ')'}`); }
console.log(bad ? `${bad} failed` : 'all ' + want.length + ' passed'); process.exit(bad ? 1 : 0);
