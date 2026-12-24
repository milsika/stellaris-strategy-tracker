// Finds ways for one empire's fleets into another's space. Pure functions over a snapshot.
const Route = (() => {
  const DANGER = /^guardian_|marauder|pirate/; // hostile on sight whatever the relation flags say
  const MODES = { safe: '덜 막히는 길', fast: '가장 짧은 길' };

  function friends(s, id) { // allies, federation partners, overlord and subjects
    const o = new Set(), c = s.countries[id]; if (!c) return o; for (const r of c.rel) if (r.f.includes('alliance') || r.f.includes('defensive_pact')) o.add(r.c);
    for (const f of s.federations) if (f.members.includes(id)) f.members.forEach(m => o.add(m)); for (const a of s.agreements) { if (a.over === id) o.add(a.sub); if (a.sub === id) o.add(a.over); } o.delete(id); return o;
  }
  function foes(s, id) { const o = new Set(); for (const w of s.wars) { if (w.att.includes(id)) w.def.forEach(x => o.add(x)); else if (w.def.includes(id)) w.att.forEach(x => o.add(x)); } return o; }

  // who fights whom if `id` moves on a system owned by `target`
  function sides(s, id, target) {
    const pals = friends(s, id), en = foes(s, id), joined = new Set(); const tc = target === null || target === undefined ? null : s.countries[target];
    if (tc && target !== id && !pals.has(target)) { if (!en.has(target)) { en.add(target); joined.add(target); } for (const f of friends(s, target)) if (f !== id && !pals.has(f) && !en.has(f)) { en.add(f); joined.add(f); } }
    const me = s.countries[id], rel = new Map((me ? me.rel : []).map(r => [r.c, r]));
    const stance = o => { if (o === null) return 'free'; if (o === id) return 'me'; if (en.has(o)) return 'enemy'; if (pals.has(o)) return 'ally'; const c = s.countries[o]; if (!c) return 'free'; const r = rel.get(o); if (!c.major) return DANGER.test(c.type) || (r && r.f.includes('hostile')) ? 'wild' : 'open'; const back = c.rel.find(x => x.c === id); return (r && r.f.includes('closed_borders')) || (back && back.f.includes('closed_borders')) ? 'closed' : 'open'; };
    return { stance, enemies: en, joined, pals };
  }

  function survey(s, sd) { // what stands in each system, seen from the attacker
    const m = new Map(s.systems.map(y => [y.id, { y, base: 0, mob: 0, wild: 0, ground: 0, hp: 0, inh: !!(y.inh && y.inh.some(q => sd.stance(q) === 'enemy')) }]));
    for (const f of s.fleets) { if (f.sys === null || f.tr || f.st === 'mia') continue; const e = m.get(f.sys); if (!e) continue; const t = sd.stance(f.c); if (t === 'enemy') e[f.station ? 'base' : 'mob'] += f.mp; else if (t === 'wild') { e.wild += f.mp; e.who = e.who || new Map(); e.who.set(f.c, (e.who.get(f.c) || 0) + f.mp); } }
    const at = new Map((s.colonies || []).filter(c => sd.stance(c.c) === 'enemy').map(c => ['p' + c.id, c.sys])); for (const a of s.armies || []) { const y = at.get(a.at), e = y !== undefined && m.get(y); if (e) { e.ground += a.n; e.hp += a.hp; } }
    return m;
  }

  function find(s, opt) { // {id, from: [system ids], to, power, gates}
    const { id, to, gates = true } = opt; const goal = s.systems.find(y => y.id === to); if (!goal || !s.countries[id]) return null; const sd = sides(s, id, goal.o), at = survey(s, sd); const P = Math.max(1, opt.power || 1);
    const next = new Map(s.systems.map(y => [y.id, y.l.map(q => [q, 'lane'])])); if (gates) { // wormholes and gateways join far systems
      const GW = s.systems.filter(y => (y.by || []).some(b => b.t === 'gateway' && b.a) && !['enemy', 'closed', 'wild'].includes(sd.stance(y.o))); for (const a of GW) for (const b of GW) if (a !== b) next.get(a.id).push([b.id, 'gateway']);
      for (const y of s.systems) for (const b of y.by || []) if (b.a && b.k && /^(wormhole|lgate|shroud_tunnel)$/.test(b.t)) for (const q of b.k) if (next.has(q)) next.get(y.id).push([q, b.t]); }
    const cost = (e, mode, closed) => { const t = sd.stance(e.y.o); if (t === 'closed' && !closed) return Infinity; if (mode === 'fast') return 1 + (t === 'closed' ? .01 : 0) + 1e-3 * Math.min(9, (e.base + e.mob + e.wild) / P); // jumps first, danger only breaks ties
      let c = 1 + (t === 'closed' ? 40 : t === 'me' || t === 'ally' ? 0 : .15) + 30 * e.wild / P + 30 * e.mob / P; if (t === 'enemy') c += e.inh ? 3 + 30 * e.base / P : .3 + 9 * e.base / P; return c; };
    const walk = (mode, closed) => { // Dijkstra from every start at once
      const D = new Map(), prev = new Map(), done = new Set(), heap = []; const push = (d, k) => { let i = heap.push([d, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }; const pop = () => { const r = heap[0], z = heap.pop(); if (heap.length) { heap[0] = z; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return r; };
      for (const f of opt.from) if (at.has(f)) { D.set(f, 0); push(0, f); } while (heap.length) { const [d, k] = pop(); if (done.has(k)) continue; done.add(k); if (k === to) break; for (const [q, via] of next.get(k) || []) { const e = at.get(q); if (!e || done.has(q)) continue; const c = cost(e, mode, closed); if (c === Infinity) continue; if (D.get(q) === undefined || d + c < D.get(q)) { D.set(q, d + c); prev.set(q, [k, via]); push(d + c, q); } } }
      if (!done.has(to)) return null; const path = []; for (let k = to, via = null; ;) { const p = prev.get(k); const e = at.get(k); via = p ? p[1] : null; path.unshift({ id: k, n: e.y.n, o: e.y.o, t: sd.stance(e.y.o), sb: e.y.sb, via, base: e.base, mob: e.mob, wild: e.wild, wc: e.who ? [...e.who].sort((a, b) => b[1] - a[1])[0][0] : null, inh: e.inh, ground: e.ground, hp: e.hp }); if (!p) break; k = p[0]; }
      let n = 0; path.forEach((q, i) => { q.stop = i > 0 && (q.inh || q.wild + q.mob > Math.max(200, P * .02) || (i === path.length - 1 && (q.base > 0 || q.ground > 0))); if (q.stop) q.k = ++n; }); const hard = path.slice(1).reduce((a, q) => { const v = (q.stop ? q.base : 0) + q.mob + q.wild; return !a || v > a.v ? { v, q } : a; }, null);
      return { mode, path, jumps: path.length - 1, stops: n, inh: path.slice(1).filter(q => q.inh).length, skip: path.slice(1, -1).filter(q => q.t === 'enemy' && !q.stop && q.base > 0).length, hard: hard && hard.v > 0 ? hard : null, closed: [...new Set(path.filter(q => q.t === 'closed').map(q => q.o))] }; };
    const out = {}; for (const mode of ['safe', 'fast']) out[mode] = walk(mode, false) || walk(mode, true); if (!out.safe) return { ...base(), none: true };
    function base() { return { id, to, goal: { n: goal.n, o: goal.o }, power: P, enemies: [...sd.enemies], joined: [...sd.joined] }; }
    const same = out.fast && out.fast.path.length === out.safe.path.length && out.fast.path.every((q, i) => q.id === out.safe.path[i].id); return { ...base(), safe: out.safe, fast: same ? null : out.fast, same };
  }

  const total = (s, id) => s.fleets.reduce((a, f) => (f.c === id && !f.station && !f.tr ? a + f.mp : a), 0); // fleets missing in action come back, so they count here
  const mobile = (s, id) => s.fleets.filter(f => f.c === id && !f.station && !f.tr && f.st !== 'mia' && f.sys !== null && f.mp > 0).sort((a, b) => b.mp - a.mp);
  // S.route = {who, from: 'auto' | 'cap' | 'f<fleet>' | 's<system>', to, gates}; turned into start systems and a strength
  function plan(s, r) {
    const id = r.who, c = s.countries[id]; if (!c || r.to === null) return null; const fl = mobile(s, id); let from = [], power = total(s, id), label = ''; const y = q => s.systems.find(x => x.id === q); const f = r.from[0] === 'f' ? fl.find(x => 'f' + x.id === r.from) : null;
    if (f) { from = [f.sys]; power = f.mp; label = f.name; } else if (r.from[0] === 's' && y(+r.from.slice(1))) { from = [+r.from.slice(1)]; label = y(from[0]).n; } else if (r.from === 'cap' && c.cap !== null) { from = [c.cap]; label = '수도'; } if (!from.length) { from = s.systems.filter(x => x.o === id && x.id !== r.to).map(x => x.id); label = '자동'; }
    if (!from.length) from = fl.map(x => x.sys); if (!from.length) return null; const out = find(s, { id, from, to: r.to, power, gates: r.gates }); if (out) { out.label = label; out.fleet = f ? f.name : null; } return out;
  }
  const TAG = { me: '우리 땅', ally: '우리 편', enemy: '적', closed: '국경 닫힘', open: '중립', free: '주인 없음', wild: '위험한 세력' };
  const tag = (q, by, me) => (by === me ? TAG[q.t] : q.o === me ? '우리' : { me: '공격하는 나라', ally: '공격하는 쪽 편', enemy: '공격받는 쪽' }[q.t] || TAG[q.t]); // words from the player's point of view
  const VIA = { wormhole: '웜홀', gateway: '게이트웨이', lgate: 'L-게이트', shroud_tunnel: '장막 터널' };
  const share = (v, P) => { const r = v / P; return r >= 10 ? `${Math.round(r).toLocaleString('ko-KR')}배` : r < .01 ? '1% 미만' : `${Math.round(r * 100)}%`; };
  return { tag, VIA, share, MODES, friends, foes, sides, find, plan, mobile, total };
})();
if (typeof module !== 'undefined') module.exports = Route;
