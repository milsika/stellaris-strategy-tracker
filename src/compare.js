// Two empires side by side, and a rough estimate of how a war between them would go. Pure functions over a snapshot.
const Compare = (() => {
  const alloy = c => (c.econ ? [c.econ.stock.alloys || 0, ((Budget.totals(c.econ).alloys || [0])[0]) || 0] : [0, 0]);
  const add = (a, b) => { for (const k in b) a[k] = (a[k] || 0) + b[k]; return a; };
  function one(s, id) {
    const c = s.countries[id], fl = s.fleets.filter(f => f.c === id); const war = fl.filter(f => !f.station && !f.tr), away = war.filter(f => f.st === 'mia'),  base = fl.filter(f => f.station), g = Budget.has(s) ? Budget.ground(s, id) : null, [st, inc] = alloy(c); const hp = war.reduce((a, f) => (f.hp ? [a[0] + f.hp[0] + f.hp[2], a[1] + f.hp[1] + f.hp[3]] : a), [0, 0]);
    return { fleet: war.reduce((a, f) => a + f.mp, 0), away: away.reduce((a, f) => a + f.mp, 0), nfleet: war.length, ships: war.reduce((a, f) => a + (f.ships || 0), 0), naval: c.naval || 0, base: base.reduce((a, f) => a + f.mp, 0), forts: s.systems.filter(y => y.o === id && /starhold|starfortress|citadel/.test(y.sb || '')).length, inh: s.systems.filter(y => y.o === id && y.inh && y.inh.includes(id)).length, strike: g ? g.strike.n : 0, strikeHp: g ? g.strike.hp : 0, home: g ? g.home.n : 0, homeHp: g ? g.home.hp : 0, alloy: st, alloyIn: inc, energy: c.econ ? c.econ.net.energy || 0 : 0, sci: c.econ ? ['physics_research', 'society_research', 'engineering_research'].reduce((a, k) => a + (c.econ.net[k] || 0), 0) : 0, eco: c.eco, tech: c.tech, techs: c.techs, pops: c.pops, systems: c.systems, colonies: c.colonies, dw: c.dw ? c.dw.t : 0, hull: hp[0], hullMax: hp[1] };
  }
  // who would stand with each side: subjects and overlords both ways, federation partners and defensive pacts for the one attacked
  function sides(s, a, b, allies) {
    const A = new Set([a]), B = new Set([b]); if (allies) {
      const w = s.wars.find(q => (q.att.includes(a) && q.def.includes(b)) || (q.att.includes(b) && q.def.includes(a))); if (w) { const x = w.att.includes(a) ? [w.att, w.def] : [w.def, w.att]; x[0].forEach(q => A.add(q)); x[1].forEach(q => B.add(q)); }
      else { for (const g of s.agreements) if (g.over === a) A.add(g.sub); for (const q of Route.friends(s, b)) B.add(q); }
      for (const q of A) if (q !== a && B.has(q)) { if (q === b) A.delete(q); else { A.delete(q); B.delete(q); } } if (A.has(b)) A.delete(b); if (B.has(a)) B.delete(a);
    } const ok = q => s.countries[q] && s.countries[q].major; return { a: [...A].filter(ok), b: [...B].filter(ok), now: s.wars.some(q => (q.att.includes(a) && q.def.includes(b)) || (q.att.includes(b) && q.def.includes(a))) };
  }
  const sum = (s, l) => l.map(i => one(s, i)).reduce(add, {});
  const lim = (v, m) => Math.max(-m, Math.min(m, v)), ln = (a, b) => Math.log(Math.max(1, a) / Math.max(1, b));
  // a attacks b. Fleet strength decides most of it; stocks, technology and other wars push it a little
  function odds(s, a, b, allies) {
    const S = sides(s, a, b, allies), x = sum(s, S.a), y = sum(s, S.b), R = []; const def = y.fleet + y.base * .2, put = (k, v, t) => { R.push({ k, v, t }); return v; }; const C = v => Render.compact(v), times = (p, q) => { const r = p / Math.max(1, q); return r >= 1 ? `${r >= 10 ? Math.round(r) : r.toFixed(1)}배` : `${Math.max(1, Math.round(r * 100))}%`; };
    let z = put('함대', lim(2.2 * ln(x.fleet, def), 5), `공격 쪽 함대 ${C(x.fleet)}, 방어 쪽 함대 ${C(y.fleet)}, 기지 ${C(y.base)}. 공격 쪽이 상대의 ${times(x.fleet, def)}입니다(기지는 흩어져 있어 5분의 1만 더함).`);
    const wa = Arms.versus(s, S.a, S.b), wb = Arms.versus(s, S.b, S.a); if (wa && wb && wa.part > .5 && wb.part > .5) { const say = v => { const p = Math.round((v.rel - 1) * 100); return Math.abs(p) < 3 ? '보통만큼 듣습니다' : p > 0 ? `보통보다 ${p}% 잘 듣습니다` : `보통보다 ${-p}% 덜 듣습니다`; }; z += put('무기 상성', lim(1.4 * Math.log(wa.rel / wb.rel), 1.2), `공격 쪽 무기는 상대 함대의 방어에 ${say(wa)}. 방어 쪽 무기는 공격 쪽 함대에 ${say(wb)}.`); }
    const sx = x.alloy + 36 * x.alloyIn, sy = y.alloy + 36 * y.alloyIn; z += put('버티는 힘', lim(.6 * ln(sx, sy), .8), `합금 비축과 3년 치 합금 수입이 ${C(sx)} 대 ${C(sy)}입니다. 많을수록 잃은 함선을 빨리 채웁니다.`);
    z += put('기술', lim(.5 * Math.log(Math.max(1, s.countries[a].tech) / Math.max(1, s.countries[b].tech)), .6), `기술력이 ${C(s.countries[a].tech)} 대 ${C(s.countries[b].tech)}입니다.`);
    const other = (i, foe) => s.wars.filter(w => (w.att.includes(i) || w.def.includes(i)) && !(w.att.includes(foe) || w.def.includes(foe))).length, oa = other(a, b), ob = other(b, a); if (oa || ob) z += put('다른 전쟁', (ob ? .4 : 0) - (oa ? .4 : 0), `${[oa ? `공격 쪽이 다른 전쟁 ${oa}건` : '', ob ? `방어 쪽이 다른 전쟁 ${ob}건` : ''].filter(Boolean).join(', ')}을 치르는 중입니다.`);
    const HURT = [v => `공격 쪽 함대의 선체와 장갑이 ${v}%만 남아 있습니다. 수리가 끝나면 달라질 수 있습니다.`, v => `방어 쪽 함대의 선체와 장갑이 ${v}%만 남아 있습니다. 수리가 끝나면 달라질 수 있습니다.`]; const hurt = (q, i) => { const r = q.hullMax ? q.hull / q.hullMax : 1; return r < .85 ? HURT[i](Math.round(r * 100)) : ''; };
    const p = 1 / (1 + Math.exp(-z)), pc = Math.max(5, Math.min(95, Math.round(p * 20) * 5)); const need = b => { const l = (s.colonies || []).filter(c => c.c === b).map(c => { const g = Budget.garrison(s, c); return { c, hp: g.reduce((q, r) => q + r.hp, 0), n: g.reduce((q, r) => q + r.n, 0) }; }).sort((q, r) => r.hp - q.hp); return l[0] && l[0].n ? l[0] : null; }; const top = Budget.has(s) ? need(b) : null;
    const GONE = [(f, w) => `공격 쪽 함대 전투력 ${f} 가운데 ${w}은 임무 중 실종 상태라 돌아올 때까지 싸우지 못합니다.`, (f, w) => `방어 쪽 함대 전투력 ${f} 가운데 ${w}은 임무 중 실종 상태라 돌아올 때까지 싸우지 못합니다.`]; const gone = (q, i) => (q.fleet && q.away > q.fleet * .15 ? GONE[i](C(q.fleet), C(q.away)) : ''); const notes = [gone(x, 0), gone(y, 1), hurt(x, 0), hurt(y, 1), !Budget.has(s) ? '' : !x.strike ? '공격 쪽에 침공 부대가 없어 행성을 점령할 수 없습니다.' : top && x.strikeHp < top.hp * 1.5 ? `침공 부대 체력 ${C(x.strikeHp)}로는 가장 단단한 행성 ${top.c.n}(주둔군 ${top.n}개, 체력 ${C(top.hp)})을 점령하기 어렵습니다.` : ''].filter(Boolean);
    return { S, x, y, R, wa, wb, p: pc, notes, word: pc >= 80 ? '공격 쪽이 크게 유리' : pc >= 60 ? '공격 쪽이 유리' : pc > 40 ? '팽팽함' : pc > 20 ? '방어 쪽이 유리' : '방어 쪽이 크게 유리' };
  }
  const ROWS = [['함대 전투력', 'fleet'], ['함선', 'ships'], ['함대 수용력 사용', 'naval'], ['항성 기지 전투력', 'base'], ['거점 이상 기지', 'forts'], ['초광속 억제기', 'inh'], ['침공 부대', 'strike'], ['행성 방어 부대', 'home'], ['합금 비축', 'alloy'], ['한 달 합금 수입', 'alloyIn'], ['한 달 에너지 수지', 'energy'], ['한 달 연구', 'sci'], ['경제력', 'eco'], ['기술력', 'tech'], ['팝', 'pops'], ['성계', 'systems'], ['식민지', 'colonies'], ['외교적 영향력', 'dw']];
  return { one, sum, sides, odds, ROWS };
})();
if (typeof module !== 'undefined') module.exports = Compare;
