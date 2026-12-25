// Ships, stations and armies from a save to the figures of military strength: node tests/hulls.js
// The save below is made up. It holds what real saves rarely do at once: a colossus, a juggernaut, ion cannons, a deep space citadel, living ships and the hulls of mods.
const fs = require('fs'), path = require('path'), vm = require('vm'), A = path.join(__dirname, '..'), src = f => fs.readFileSync(path.join(A, 'src', f), 'utf8');
const LM = JSON.parse(fs.readFileSync(path.join(A, 'lang/langs.json'))).find(m => m.code === 'ko');
vm.runInThisContext([`const LANG = 'ko', LANGS = [], LM = ${JSON.stringify(LM)};`, ...['lang', 'pdx', 'loc', 'weight'].map(f => src(f + '.js')), `Weight.setRules(${src('rules.json')});`, src('arms.js'), `Arms.setRules(${src('arms.json')});`, src('market.js'), src('lab.js'), `Lab.setTable(${src('tech.json')});`, src('hab.js'), ...['people', 'ideo', 'pend', 'liv', 'pre', 'hulls', 'troops', 'dig'].map(f => src(f + '.js')), `Troops.setTable(${src('troops.json')});`, src('model.js'), src('force.js'), 'globalThis.T = { PdxParser, Loc, Model, Hulls, Troops, Force, HAB: Hab };'].join('\n;'));
const { PdxParser, Loc, Model, Hulls, Troops, Force } = globalThis.T;

const val = v => (Array.isArray(v) ? `{ ${v.map(val).join(' ')} }` : v && typeof v === 'object' ? `{\n${Object.entries(v).map(([k, x]) => `${k}=${val(x)}`).join('\n')}\n}` : /^(yes|no|shipclass_\w+)$/.test(v) || typeof v === 'number' ? String(v) : JSON.stringify(v)), text = o => Object.entries(o).map(([k, v]) => `${k}=${val(v)}`).join('\n');
const SIZES = ['corvette', 'tsc_dreadnought', 'colossus', 'juggernaut', 'starbase_citadel', 'military_station_small', 'ion_cannon', 'starbase_deep_space_citadel_2', 'transport', 'constructor', 'mauler_stage_1', 'mauler_stage_3', 'titan', 'bio_titan', 'Flagship', 'starbase_outpost'];
const fleets = {}, ships = {}, owned = { 0: [], 1: [] }, bases = {}; let next = 100;
function fleet(id, owner, cls, mp, parts, more = {}, level) { const l = []; for (const [size, n] of parts) for (let i = 0; i < n; i++) { ships[next] = { fleet: id, ship_design_implementation: { design: SIZES.indexOf(size) + 1, upgrade: 4294967295, growth_stage: 0 }, hitpoints: 100, max_hitpoints: 100 }; l.push(next++); } fleets[id] = { name: { key: 'fleet ' + id, literal: 'yes' }, ships: l, ship_class: cls, military_power: mp, movement_manager: { coordinate: { x: 0, y: 0, origin: id % 2 } }, ...more }; owned[owner].push({ fleet: id }); if (level) bases[id] = { level, station: l[0] }; }
const st = { properties: { station: 'yes' }, station: 'yes' };
fleet(10, 0, 'shipclass_military', 5000, [['tsc_dreadnought', 1], ['corvette', 5]]); fleet(11, 0, 'shipclass_military_special', 0, [['colossus', 1]]); fleet(12, 0, 'shipclass_starbase', 8000, [['juggernaut', 1]], st, 'starbase_level_juggernaut');
fleet(13, 0, 'shipclass_starbase', 20000, [['starbase_citadel', 1], ['military_station_small', 3], ['ion_cannon', 2]], st, 'starbase_level_citadel'); fleet(14, 0, 'shipclass_military_station', 700, [['military_station_small', 1]], st); fleet(16, 0, 'shipclass_starbase', 9000, [['starbase_deep_space_citadel_2', 1]], st, 'starbase_level_deep_space_citadel_2');
fleet(15, 0, 'shipclass_transport', 500, [['transport', 2]]); fleet(17, 0, 'shipclass_constructor', 0, [['constructor', 1]]);
fleet(20, 1, 'shipclass_military', 30000, [['mauler_stage_1', 2], ['mauler_stage_3', 3], ['titan', 1], ['bio_titan', 1], ['Flagship', 1]]); fleet(21, 1, 'shipclass_starbase', 100, [['starbase_outpost', 1]], st, 'starbase_level_outpost');
const aboard = fleets[15].ships, army = (type, hp, more) => ({ type, health: hp, max_health: hp, morale: hp, owner: 0, ...more });
const save = { version: 'test', name: 'test', date: '2300.01.01', player: [{ name: 'x', country: 0 }], galaxy_radius: 100,
  galactic_object: { 0: { coordinate: { x: 0, y: 0 }, name: { key: 'A', literal: 'yes' }, starbases: [12, 13, 16], hyperlane: [{ to: 1, length: 1 }] }, 1: { coordinate: { x: 10, y: 0 }, name: { key: 'B', literal: 'yes' }, starbases: [21], hyperlane: [{ to: 0, length: 1 }] } },
  starbase_mgr: { starbases: bases }, planets: { planet: { 5: { name: { key: 'P', literal: 'yes' }, planet_class: 'pc_ocean', planet_size: 20, coordinate: { x: 0, y: 0, origin: 0 }, owner: 0, controller: 0 } } }, colony: { 5: { owner: 0, controller: 0, planet: 5 } },
  country: Object.fromEntries([0, 1].map(i => [i, { name: { key: 'C' + i, literal: 'yes' }, type: 'default', military_power: 1, fleets_manager: { owned_fleets: owned[i] } }])),
  fleet: fleets, ships, ship_design: Object.fromEntries(SIZES.map((z, i) => [i + 1, { growth_stages: [{ ship_size: z }] }])),
  army: { 1: army('assault_army', 200, { ship: aboard[0] }), 2: army('assault_army', 200, { ship: aboard[1] }), 3: army('defense_army', 250, { colony: 5 }), 4: army('defense_army', 250, { colony: 5 }), 5: army('some_mod_army', 400, { colony: 5 }) } };
Loc.setDict({ corvette: 'Corvette', mauler_class_cap: 'Mauler', mauler_stage_1: 'Small mauler', mauler_stage_3: 'Large mauler', titan: 'Titan', bio_titan: 'Titan', colossus: 'Colossus', juggernaut: 'Juggernaut' });
const s = Model.build(PdxParser.parseSections(Buffer.from(text(save)), Model.SECTIONS), Loc, {}, 'test.sav'), of = id => s.fleets.find(f => f.id === id), me = Force.of(s, 0), it = Force.of(s, 1);

const want = [
  ['a colossus stays in the record though its power is 0', () => !!of(11) && of(11).mp, 0], ['an unarmed construction ship does not', () => !!of(17), false],
  ['a juggernaut is a fleet that moves', () => of(12).station, false], ['and is not taken for the starbase of its system', () => s.systems.find(y => y.id === 0).sb, 'citadel'],
  ['platforms and ion cannons are counted with their station', () => [me.plat, me.ion, ...me.site.get('base')], [4, 2, 1, 20000]], ['a platform alone is a site of its own', () => me.site.get('plat'), [1, 700]], ['a deep space citadel is one too', () => me.site.get('dsc'), [1, 9000]],
  ['the station in words', () => Force.made(of(13)).slice(1), ['방어 플랫폼 3개', '이온 캐논 2개']],
  ['power by branch', () => [me.fleet, me.fort, me.total === me.fleet + me.fort + me.strike + me.home], [13000, 29700, true]], ['fleets and ships', () => [me.n, me.ships], [3, 8]],
  ['armies aboard have the power the save gives their fleet', () => Math.round(s.armies.filter(a => a.at === 'f15').reduce((t, a) => t + a.pw, 0)), 500], ['armies on planets have some as well', () => s.armies.filter(a => a.at === 'p5').every(a => a.pw > 0), true],
  ['a mod\'s dreadnought is a large ship', () => [me.kind.get('dread'), me.tier[4], me.tier[5]], [1, 1, 2]], ['an army of a mod is an assault army unless its name says otherwise', () => [me.nstrike, me.nhome, me.afloat], [3, 2, 2]],
  ['a ship of Tactical Ship Classes has its name even without that mod', () => of(10).comp, [['Corvette', 5], ['드레드노트', 1]]],
  ['the strongest of the others, for the empire in first place', () => { const p = Force.place(s, [0, 1], 0, e => e.total); return [p.r, p.next]; }, [1, 1]],
  ['living ships go by one name through all stages', () => it.hull.get('Mauler').n, 5], ['two titans of one name are one line', () => it.hull.get('Titan').n, 2], ['a flagship is found whatever its spelling', () => it.kind.get('flag'), 1],
  ['the hulls of all, small ones first', () => Force.hulls(s, [0, 1]).map(q => q.name).slice(0, 3), ['Corvette', 'Mauler', 'Titan']], ['equal places are shared', () => Force.place(s, [0, 1], 1, e => e.ion).r, 2],
  ['large ships and where they are', () => Force.specials(s).map(q => q.f.id), [10, 11, 12, 20]],
  ['steps of the hulls mods bring', () => ['tsc_heavy_frigate', 'tsc_assault_lander', 'tsc_light_cruiser', 'tsc_escort_carrier', 'tsc_battlecruiser', 'tsc_fleet_carrier', 'tsc_supercarrier', 'StrikeCruiser', 'Carrier', 'Dreadnought', 'space_amoeba'].map(k => Hulls.tier(k, '')), [0, 1, 2, 2, 3, 3, 4, 2, 4, 4, 6]]
];
let bad = 0; for (const [t, f, w] of want) { let v; try { v = f(); } catch (e) { v = 'error: ' + e.message; } const ok = JSON.stringify(v) === JSON.stringify(w); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${t}${ok ? '' : `: ${JSON.stringify(v)}, not ${JSON.stringify(w)}`}`); }
console.log(bad ? `${bad} of ${want.length} failed` : `all ${want.length} passed`); process.exit(bad ? 1 : 0);
