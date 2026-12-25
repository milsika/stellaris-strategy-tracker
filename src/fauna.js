// Creatures of space and old drones: how many roam, where, how strong, and which empires keep some of their own. Sorted by what they are, not by whom the game says they belong to.
const Fauna = (() => {
  // key, name, ship sizes of the kind (also in an empire's own fleets), country types of the wild ones
  const KINDS = [['whale', '티얀키 우주 고래', /whale|tiyanki/, /^tiyanki|elderly_tiyanki/], ['amoeba', '우주 아메바', /amoeba/, /^amoeba/], ['crystal', '크리스탈 결정체', /crystal/, /^crystal/], ['worm', '공허충', /voidworm/, /^voidworm/], ['cuth', '쿠톨로이드', /cuthol/, /^cuthol/], ['cloud', '공허 구름', /space_cloud|void_cloud/, /^(cloud|vluur)/], ['drone', '고대 채굴 드론', null, /^drone/], ['dragon', '우주 드래곤', /dragon/, /whelp|^guardian_dragon/], ['spirit', '장막의 존재', null, /^shroud_spirits/], ['other', '그 밖의 우주 생물', null, null]], NAME = Object.fromEntries(KINDS.map(k => [k[0], k[1]]));
  const wild = c => { if (!c || c.major) return null; const k = KINDS.find(q => q[3] && q[3].test(c.type || '')); return k ? k[0] : Kind.of(c.type) === 'fauna' ? 'other' : null; }, tame = z => { const k = KINDS.find(q => q[2] && q[2].test(z)); return k ? k[0] : null; };
  const memo = new WeakMap();
  // [{ k, n: herds, ships, mp, st: nests and bases, smp, at: system -> strength, forms: name -> number, l: herds, c: countries, raid: a crisis as well }], strongest first
  function list(s, see) {
    if (!see && memo.has(s)) return memo.get(s); const m = new Map(); for (const f of s.fleets) {
      const c = s.countries[f.c], k = wild(c); if (!k || f.tr || (see && !see(f.c))) continue; const e = m.get(k) || m.set(k, { k, n: 0, ships: 0, mp: 0, st: 0, smp: 0, at: new Map(), own: [], occ: [], forms: new Map(), l: [], c: new Set() }).get(k); e.c.add(f.c); if (Kind.of(c.type) === 'crisis') e.raid = 1;
      if (f.station) { e.st++; e.smp += f.mp; } else { e.n++; e.ships += f.ships || 0; e.mp += f.mp; } for (const [n, v] of f.comp || []) e.forms.set(n, (e.forms.get(n) || 0) + v); e.l.push(f); if (f.sys !== null && f.st !== 'mia') e.at.set(f.sys, (e.at.get(f.sys) || 0) + f.mp);
    }
    const l = [...m.values()].sort((a, b) => b.mp + b.smp - a.mp - a.smp); for (const e of l) e.l.sort((a, b) => b.mp - a.mp); if (!see) memo.set(s, l); return l;
  }
  // the ones empires keep: country -> { n: animals, mp, by: kind -> number, forms }
  function kept(s) { const m = new Map(); for (const f of s.fleets) { const c = s.countries[f.c]; if (!c || !c.major || f.station || !f.h) continue; let all = true, any = false; for (let i = 0; i < f.h.length; i++) { const k = tame(f.h[i]); if (!k) { all = false; continue; } any = true; const o = m.get(f.c) || m.set(f.c, { n: 0, mp: 0, by: new Map(), forms: new Map() }).get(f.c), v = f.comp[i] ? f.comp[i][1] : 0; o.n += v; o.by.set(k, (o.by.get(k) || 0) + v); if (f.comp[i]) o.forms.set(f.comp[i][0], (o.forms.get(f.comp[i][0]) || 0) + v); } if (any && all) m.get(f.c).mp += f.mp; } return m; }
  // how many herds stand in each empire's space: country -> { n, mp, sys }
  function guests(s, l) { const own = new Map(s.systems.map(y => [y.id, y.o])), m = new Map(); for (const e of l) for (const f of e.l) { const o = own.get(f.sys); if (o === null || o === undefined || f.st === 'mia') continue; const q = m.get(o) || m.set(o, { n: 0, mp: 0, sys: new Set() }).get(o); q.n++; q.mp += f.mp; q.sys.add(f.sys); } return m; }
  return { KINDS, NAME, wild, tame, list, kept, guests };
})();
if (typeof module !== 'undefined') module.exports = Fauna;
