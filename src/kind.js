// Sorts every country in a save into the kinds a player thinks in: empires, fallen empires and the NPC groups.
const Kind = (() => {
  const NAME = { empire: '일반 제국', fallen: '몰락 제국', enclave: '엔클레이브와 대상단', merc: '용병단', pirate: '해적과 약탈자', crisis: '위기 세력', guardian: '수호자', fauna: '우주 생물과 드론', primitive: '초광속 이전 문명', civil: '민간 부문(모드)', other: '그 밖의 세력' };
  const RULES = [[/^(default)$/, 'empire'], [/^(fallen_empire|awakened_fallen_empire)$/, 'fallen'], [/^enclave_mercenary|mercenar/, 'merc'], [/enclave|caravaneer/, 'enclave'], [/_crisis$|^awakened_marauders$/, 'crisis'], [/pirate|marauder|raider/, 'pirate'], [/^(swarm|extradimensional|ai_empire|synth_queen|synthetic_queen|cetana|gr[ae]y_goo|crisis)/, 'crisis'], [/^guardian_|origin_dragon/, 'guardian'], [/^primitive/, 'primitive'], [/^(lively_civil|livespace_)/, 'civil'], [/voidworm|crystal|tiyanki|amoeba|drone|cloud|cuthol|vluur|whelp|shroud_spirits|ratling|fauna|swarmling/, 'fauna']];
  const of = t => { for (const [re, k] of RULES) if (re.test(t || '')) return k; return 'other'; };
  const NPC = ['enclave', 'merc', 'pirate', 'crisis', 'guardian', 'fauna', 'primitive', 'civil', 'other'];
  const START = { shade: 'own', fallen: true, inRank: false, npc: { enclave: true, merc: true, pirate: true, crisis: true, guardian: true, fauna: false, primitive: true, civil: false, other: false } };

  // NPC countries that are really somewhere: they own systems or have fleets or stations
  const memo = new WeakMap(); function npcs(s) {
    if (memo.has(s)) return memo.get(s); const at = new Map(); for (const f of s.fleets) { const c = s.countries[f.c]; if (!c || c.major || f.st === 'mia') continue; const e = at.get(f.c) || at.set(f.c, { n: 0, st: 0, mp: 0, sys: new Map() }).get(f.c); f.station ? e.st++ : e.n++; e.mp += f.mp; if (f.sys !== null) e.sys.set(f.sys, (e.sys.get(f.sys) || 0) + f.mp); }
    const own = new Map(); for (const y of s.systems) if (y.o !== null && s.countries[y.o] && !s.countries[y.o].major) (own.get(y.o) || own.set(y.o, []).get(y.o)).push(y.id); const col = new Map(); for (const c of s.colonies || []) if (s.countries[c.c] && !s.countries[c.c].major) (col.get(c.c) || col.set(c.c, []).get(c.c)).push(c);
    const l = []; for (const c of Object.values(s.countries)) { if (c.major) continue; const e = at.get(c.id) || { n: 0, st: 0, mp: 0, sys: new Map() }, o = own.get(c.id) || [], k = col.get(c.id) || []; if (!e.n && !e.st && !o.length && !k.length) continue; for (const y of o) if (!e.sys.has(y)) e.sys.set(y, 0); for (const x of k) if (x.sys !== null && !e.sys.has(x.sys)) e.sys.set(x.sys, 0); l.push({ id: c.id, k: of(c.type), name: c.name, mp: e.mp, n: e.n, st: e.st, own: o.length, col: k.length, pop: k.reduce((a, x) => a + x.pop, 0), sys: [...e.sys].sort((a, b) => b[1] - a[1]).map(x => x[0]) }); }
    l.sort((a, b) => NPC.indexOf(a.k) - NPC.indexOf(b.k) || b.mp - a.mp); memo.set(s, l); return l;
  }
  return { NAME, NPC, START, of, npcs };
})();
if (typeof module !== 'undefined') module.exports = Kind;
