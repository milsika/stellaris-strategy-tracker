// What a ship or a station is, told from the inner name the game or a mod gave its size (ship_size).
// Mods bring sizes of their own, and their names keep to the same words: a dreadnought is called one in every mod. So this goes by those words, not by a list.
const Hulls = (() => {
  // ships an empire has few of, each counted by itself
  const BIG = [['colossus', '콜로서스'], ['jugger', '저거너트'], ['titan', '타이탄'], ['dread', '드레드노트'], ['super', '초대형 우주모함'], ['flag', '기함'], ['odd', '그 밖의 특수 함선']];
  const big = (k, cls) => (/colossus/i.test(k) ? 'colossus' : /juggernaut/i.test(k) ? 'jugger' : /flagship/i.test(k) ? 'flag' : /dreadnought/i.test(k) ? 'dread' : /super_?carrier|^carrier$/i.test(k) ? 'super' : (/(^|_)titan(_|$)/i.test(k) && !/worm/i.test(k)) || /^massive_ship/i.test(k) ? 'titan' : cls === 'shipclass_military_special' || /^behemoth|^star_eater/i.test(k) ? 'odd' : null);
  // the usual ladder of sizes, for galaxies where every empire builds other ones
  const TIER = ['초계함급', '구축함급', '순양함급', '전함급', '초대형함', '특수 함선', '그 밖의 함선'];
  const STEPS = [[/battle_?ship|battle_?cruiser|(^|_)(fleet_)?carrier|stinger|^large_|galleon/i, 3], [/destroyer|weaver|lander|paladin|^small_/i, 1], [/cruiser|harbinger|^medium_/i, 2], [/corvette|frigate|mauler/i, 0]];
  function tier(k, cls) { const b = big(k, cls); if (b) return b === 'colossus' || b === 'jugger' || b === 'odd' ? 5 : 4; if (/escort_?carrier|light_?carrier/i.test(k)) return 2; for (const [re, t] of STEPS) if (re.test(k)) return t; return 6; }
  // a fixed order within a step, so that every table lists sizes the same way: small before large, plain before heavy
  const ORDER = [/corvette/i, /frigate/i, /mauler/i, /destroyer/i, /lander/i, /weaver/i, /^small_/i, /light_?cruiser/i, /battle_?cruiser/i, /cruiser/i, /escort_?carrier/i, /harbinger/i, /^medium_/i, /battle_?ship/i, /super_?carrier/i, /carrier/i, /stinger/i, /galleon/i, /^large_/i, /titan/i, /^massive_/i, /dreadnought/i, /flagship/i, /colossus/i, /juggernaut/i];
  const order = (k, cls) => { const i = ORDER.findIndex(re => re.test(k)); return tier(k, cls) * 100 + (i < 0 ? 60 : i * 2) + (/heavy/i.test(k) ? 1 : 0); };
  // the ships of Tactical Ship Classes by the names that mod gives them, for a computer that opens such a save without the mod
  const NAME = { tsc_heavy_frigate: '중호위함', tsc_heavy_destroyer: '중구축함', tsc_assault_lander: '강습상륙함', tsc_light_cruiser: '경순양함', tsc_heavy_cruiser: '중순양함', tsc_escort_carrier: '호위우주모함', tsc_battlecruiser: '순양전함', tsc_fleet_carrier: '우주모함', tsc_supercarrier: '초우주모함', tsc_dreadnought: '드레드노트' };
  const grown = k => { const m = /^(.+)_stage_\d$/.exec(k); return m ? m[1] : null; }; // living ships are named anew at every stage of growth
  // what a station is made of
  const PART = [['base', '항성 기지'], ['post', '전초 기지'], ['dsc', '심우주 성채'], ['ring', '오비탈 링'], ['ark', '방주선'], ['way', '중계 기지'], ['plat', '방어 플랫폼'], ['ion', '이온 캐논']];
  const part = k => (/ion_cannon/i.test(k) ? 'ion' : /^(blue_)?military_station/i.test(k) ? 'plat' : /deep_space_citadel/i.test(k) ? 'dsc' : /orbital_ring/i.test(k) ? 'ring' : /arkship/i.test(k) ? 'ark' : /waystation/i.test(k) ? 'way' : /outpost/i.test(k) ? 'post' : 'base');
  const site = keys => { let ion = false; for (const k of keys) { const p = part(k); if (p === 'ion') ion = true; else if (p !== 'plat') return p; } return ion ? 'ion' : 'plat'; }; // platforms and cannons belong to the station they guard; some stand alone
  const roams = k => /juggernaut/i.test(k); // a starbase that flies: the save files it with the stations
  return { BIG, TIER, PART, NAME, big, tier, order, grown, part, site, roams };
})();
if (typeof module !== 'undefined') module.exports = Hulls;
