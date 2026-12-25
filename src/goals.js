// Goals: what the player wants to reach, how fast it is going, and when it will be there. Pure functions over the records of one campaign.
// A goal is {id, k: what is counted, n: the figure to reach, y: the last year for it or null, d: the game date it was written on, v: the figure on that date}.
const Goals = (() => {
  const dn = Render.dateNum, NET = ['physics_research', 'society_research', 'engineering_research'];
  const KIND = { // name, how to read it, 1 where the player wants the figure to go down
    mil: ['함대 전투력', c => c.mil], eco: ['경제력', c => c.eco], tech: ['기술력', c => c.tech], dw: ['외교적 영향력', c => (c.dw ? c.dw.t : null)], naval: ['함대 수용력 사용', c => c.naval], science: ['한 달 연구 (세 분야 합)', c => (c.econ ? NET.reduce((a, k) => a + (c.econ.net[k] || 0), 0) : null)],
    systems: ['성계', c => c.systems], colonies: ['식민지', c => c.colonies], pops: ['팝', c => c.pops], techs: ['마친 기술', c => c.techs], trads: ['완성한 전통', c => c.trads.length], perks: ['승격 특전', c => c.perks.length], size: ['제국 크기', c => c.empireSize, 1],
  };
  const GROUPS = [['힘', ['mil', 'eco', 'tech', 'dw', 'naval', 'science']], ['규모와 발전', ['systems', 'colonies', 'pops', 'techs', 'trads', 'perks', 'size']]];
  const res = k => (/^(st|nt):/.test(k) ? [k.slice(0, 2), k.slice(3)] : null), known = k => !!(KIND[k] || res(k)), down = k => !!(KIND[k] && KIND[k][2]);
  function value(s, id, k) { const c = s && s.countries[id], r = res(k); if (!c) return null; if (r) { if (!c.econ) return null; const v = c.econ[r[0] === 'st' ? 'stock' : 'net'][r[1]]; return v === undefined ? (r[0] === 'nt' ? 0 : null) : v; } const v = KIND[k] ? KIND[k][1](c) : null; return typeof v === 'number' && isFinite(v) ? v : null; }
  function name(s, k) { const r = res(k); if (!r) return KIND[k] ? KIND[k][0] : ''; const w = Budget.resName(s, r[1]); return r[0] === 'st' ? `${w} 비축` : `${w} 한 달 수지`; }

  // numbers as people write them: 10만, 1.5만, 3억, 100,000, 100k, 10万, 3亿, 3億
  const UNIT = { 천: 1e3, 만: 1e4, 억: 1e8, k: 1e3, m: 1e6, b: 1e9, 千: 1e3, 万: 1e4, 亿: 1e8, 億: 1e8 };
  function read(t) { let q = String(t).trim().replace(/[,\s]/g, '').toLowerCase(), v = 0, any = false; const neg = q[0] === '-'; if (neg || q[0] === '+') q = q.slice(1); while (q) { const m = /^(\d+(?:\.\d+)?|\.\d+)([천만억kmb千万亿億])?/.exec(q); if (!m) return null; v += +m[1] * (UNIT[m[2]] || 1); any = true; q = q.slice(m[0].length); if (q && !m[2]) return null; } return any && isFinite(v) ? Math.round(v * (neg ? -10 : 10)) / 10 : null; }
  const small = v => (Math.round(v * 10) / 10).toLocaleString('ko-KR'); const say = v => (Math.abs(v) < 100 ? small(v) : Render.compact(v)); // for figures that are measured
  const exact = v => { const c = Render.compact(v); return Math.abs(v) >= 100 && read(c) === v ? c : small(v); }; // for the figure the player wrote
  const title = (s, g) => `${name(s, g.k)} ${exact(g.n)}${down(g.k) ? ' 이하' : ''}`;

  // Earlier fleet power is put on today's scale: a mod or a new version of the game can change how all of it is counted.
  function points(snaps, i, id, k) { const l = []; let f = 1, moved = false; for (let j = i; j >= 0; j--) { if (j < i && k === 'mil') { const q = Diff.drift(snaps[j], snaps[j + 1]); if (q !== 1) { f *= q; moved = true; } } const v = value(snaps[j], id, k); if (v !== null) l.unshift({ t: dn(snaps[j].meta.date), v: v * f, d: snaps[j].meta.date, i: j }); } l.moved = moved; return l; }
  // the straight line that fits the last five years best; further back only when those hold less than a year
  function pace(p) { if (p.length < 2) return null; const z = p[p.length - 1].t; let l = p.filter(q => z - q.t <= 5); for (let j = p.length - l.length - 1; j >= 0 && z - l[0].t < 1; j--) l = [p[j], ...l]; const span = z - l[0].t; if (l.length < 2 || span < .15) return null; const mt = l.reduce((a, q) => a + q.t, 0) / l.length, mv = l.reduce((a, q) => a + q.v, 0) / l.length; let a = 0, b = 0; for (const q of l) { a += (q.t - mt) * (q.v - mv); b += (q.t - mt) ** 2; } return { r: a / b, from: l[0].d, span }; }

  const met = (g, v) => v !== null && (down(g.k) ? v <= g.n : v >= g.n), end = g => (g.y ? g.y + 1 : null); // "by 2300" lasts to the end of that year
  // done | over (the last year is past) | away (standing still or going the other way) | ok | slow | new (too few records to tell)
  function look(snaps, i, id, g) {
    const p = points(snaps, i, id, g.k), v = value(snaps[i], id, g.k), now = dn(snaps[i].meta.date), e = end(g), o = { v, now, p, end: e, left: v === null ? null : g.n - v, pace: null, eta: null, need: null }; if (v === null) return { ...o, st: 'new' };
    if (met(g, v)) { let k = p.length - 1; while (k > 0 && met(g, p[k - 1].v)) k--; return { ...o, st: 'done', since: p[k].d, first: k === 0 }; }
    o.pace = pace(p); if (e !== null && now < e) o.need = o.left / (e - now); if (o.pace && o.pace.r * o.left > 0) o.eta = now + o.left / o.pace.r;
    if (e !== null && now >= e) return { ...o, st: 'over' }; if (!o.pace) return { ...o, st: 'new' }; if (o.eta === null || o.eta - now > 300) return { ...o, st: 'away', eta: null }; return { ...o, st: e === null || o.eta <= e ? 'ok' : 'slow' };
  }
  const NAME = { done: '이룸', over: '기한 지남', away: '이대로는 어려움', ok: '순조로움', slow: '늦어짐', new: '기록 부족' };
  const when = t => { const y = Math.floor(t), m = Math.min(12, Math.floor((t - y) * 12 + 1e-6) + 1); return `${y}년 ${m}월`; }; const rate = r => (r > 0 ? '+' : '') + say(r); const years = d => (d < 1 ? `${Math.max(1, Math.round(d * 12))}개월` : `${Math.round(d)}년`);
  const share = (g, v) => { if (v === null) return 0; if (!down(g.k) && g.n > 0 && v >= 0) return Math.max(0, Math.min(1, v / g.n)); const a = g.v === null || g.v === undefined ? 0 : g.v; return g.n === a ? 0 : Math.max(0, Math.min(1, (v - a) / (g.n - a))); };
  // the same words for the screen and for the prompt
  function words(g, o) {
    if (o.v === null) return ['이 기록에는 이 항목이 들어 있지 않습니다. 같은 세이브를 다시 불러오면 채워질 수 있습니다.']; const pc = Math.round(share(g, o.v) * 100), l = [o.st !== 'done' && pc > 0 ? `지금 ${say(o.v)}, 목표의 ${pc}%입니다.` : `지금 ${say(o.v)}입니다.`];
    if (o.st === 'done') { l.push(o.first ? '첫 기록부터 이미 이룬 상태입니다.' : `${Render.dateKo(o.since)} 기록에서 이루었습니다.`); return l; } if (o.pace) l.push(`최근 속도는 1년에 ${rate(o.pace.r)}입니다.`); else l.push('속도를 재려면 기록이 두 개 이상 필요합니다.');
    if (o.eta !== null && o.st !== 'over') l.push(`이대로면 ${when(o.eta)} 무렵 이룹니다.`); if (o.st === 'away') l.push('지금 속도로는 닿지 않습니다.'); if (o.st === 'slow') l.push(`기한보다 약 ${years(o.eta - o.end)} 늦습니다.`); if (o.st === 'over') l.push(`기한이던 ${g.y}년이 지났고, 남은 차이는 ${say(Math.abs(o.left))}입니다.`); if (o.need !== null && (o.st === 'slow' || o.st === 'away' || o.st === 'new')) l.push(`기한에 맞추려면 1년에 ${rate(o.need)}씩은 되어야 합니다.`); return l;
  }
  // what a new record says about a goal, for the changes and the notifications
  function news(g, a, b, id) { const x = met(g, value(a, id, g.k)), y = met(g, value(b, id, g.k)), e = end(g), t = title(b, g); if (y && !x) return [1, `목표를 이루었습니다: ${t}`, 1]; if (x && !y) return [1, `이루었던 목표에서 다시 벗어났습니다: ${t}`]; if (!y && e !== null && dn(a.meta.date) < e && dn(b.meta.date) >= e) return [1, `기한까지 이루지 못한 목표: ${t} (${g.y}년까지)`]; return null; }
  return { KIND, GROUPS, NAME, known, down, value, name, title, read, say, exact, points, pace, look, words, when, share, news, end };
})();
if (typeof module !== 'undefined') module.exports = Goals;
