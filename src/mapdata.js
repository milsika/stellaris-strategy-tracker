// The galaxy as plain data for an AI to work from: where each system lies, whose it is and what it is joined to.
// The prompt, the data file and the workbook take their lines from here, so that the three always agree.
const MapData = (() => {
  // the picture's directions: x grows to the right and y downwards (the save keeps x mirrored)
  const at = y => [Math.round(-y.x), Math.round(y.y)];
  // a rough word for a map colour, for a reader who has the picture beside the data
  const TONES = [[14, '빨강'], [42, '주황'], [68, '노랑'], [100, '연두'], [165, '초록'], [195, '청록'], [222, '하늘색'], [255, '파랑'], [285, '보라'], [325, '자주'], [346, '분홍'], [361, '빨강']];
  const tone = c => { if (!c) return ''; if (c.s < .13) return '회색'; const t = TONES.find(q => c.h * 360 < q[0])[1]; return c.l < .32 ? `어두운 ${t}` : c.l > .56 ? `밝은 ${t}` : t; };
  const hex = c => { if (!c) return ''; const f = n => { const k = (n + c.h * 12) % 12, a = c.s * Math.min(c.l, 1 - c.l); return Math.round(255 * (c.l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };

  // what a system holds that the save keeps elsewhere: whose capital it is and how many colonies lie in it
  const KEPT = new WeakMap();
  // a capital that was lost, or one of a country that is gone, does not count
  const facts = snap => { let f = KEPT.get(snap); if (!f) { f = { cap: new Map(), col: new Map() }; const own = new Map(snap.systems.map(y => [y.id, y.o])); for (const c of Object.values(snap.countries)) if (c.cap !== null && c.cap !== undefined && own.get(c.cap) === c.id) f.cap.set(c.cap, c.id); for (const q of snap.colonies || []) if (q.sys !== undefined && q.sys !== null) f.col.set(q.sys, (f.col.get(q.sys) || 0) + 1); KEPT.set(snap, f); } return f; };

  // the systems a range covers: those of the countries in `set`, and whatever lies within `pad` jumps of the land of `id`. Without a set: all of them
  function scope(snap, id, set, pad) {
    if (!set) return snap.systems; const by = new Map(snap.systems.map(y => [y.id, y])), d = new Map(); let front = snap.systems.filter(y => y.o === id).map(y => y.id); front.forEach(k => d.set(k, 0));
    for (let j = 1; j <= pad; j++) { const next = []; for (const k of front) for (const t of by.get(k).l) if (by.has(t) && !d.has(t)) { d.set(t, j); next.push(t); } front = next; }
    return snap.systems.filter(y => d.has(y.id) || (y.o !== null && set.has(y.o)));
  }

  // what a reader would otherwise have to work out from the lanes, for the empire `id`: jumps from its home system (lanes only),
  // the other empires each system touches, and the doors of its own space (the chokepoints of the "확장" tab)
  const LAID = new WeakMap();
  function lay(snap, id) {
    let m = LAID.get(snap); if (!m) LAID.set(snap, m = new Map()); if (m.has(id)) return m.get(id);
    const by = new Map(snap.systems.map(y => [y.id, y])), c = snap.countries[id], home = c && c.cap !== null && c.cap !== undefined && by.has(c.cap) && by.get(c.cap).o === id ? c.cap : null, d = new Map(), edge = new Map(), door = new Map();
    if (home !== null) { d.set(home, 0); let ring = [home]; for (let k = 1; ring.length; k++) { const next = []; for (const a of ring) for (const t of by.get(a).l) if (by.has(t) && !d.has(t)) { d.set(t, k); next.push(t); } ring = next; } }
    for (const y of snap.systems) { if (y.o === null) continue; const o = new Set(); for (const t of y.l) { const z = by.get(t); if (z && z.o !== null && z.o !== y.o) o.add(z.o); } if (o.size) edge.set(y.id, [...o]); }
    if (typeof Expand !== 'undefined' && c) for (const q of Expand.chokes(snap, id).border || []) if (q.behind || q.only.length) door.set(q.y.id, { behind: q.behind, only: q.only });
    const f = { home, d, edge, door }; m.set(id, f); return f;
  }

  // one system in plain terms. ok(country): may it be named. What an empire nobody has met built there stays out. g: lay() of the empire the data is for
  function row(snap, y, ok, g) {
    const f = facts(snap), [x, yy] = at(y), seen = y.o === null || ok(y.o);
    return { j: g && g.d.has(y.id) ? g.d.get(y.id) : null, bd: (seen && g && g.edge.get(y.id)) || [], door: (g && g.door.get(y.id)) || null, id: y.id, n: y.n, x, y: yy, o: y.o, seen, sb: seen ? y.sb || null : null, l: y.l, cap: seen && y.o !== null && f.cap.get(y.id) === y.o, col: seen ? f.col.get(y.id) || 0 : 0, inh: seen && !!(y.inh && y.inh.length), occ: seen && y.occ !== undefined ? y.occ : null,
      by: (y.by || []).filter(b => b.t !== 'relay' && (seen || b.t !== 'gateway')).map(b => [b.t, b.a ? 1 : 0, b.k || []]) };
  }

  // the data file. o: {known: the countries that may be named, or null for all; pal; all: every record's owners too; ver; level, gate: names; kind: c => what sort of country}
  function file(snaps, i, o) {
    const s = snaps[i], me = s.meta.player, ok = x => !o.known || x === me || o.known.has(x), who = x => (x === null ? null : ok(x) ? x : 'unknown'), n = new Map(); for (const y of s.systems) if (y.o !== null) n.set(y.o, (n.get(y.o) || 0) + 1);
    // every country the file names: today's owners, whoever holds a system in a war, and with the history those who owned land once
    const f = facts(s), g = lay(s, me), named = new Set(n.keys()), find = x => s.countries[x] || snaps.map(q => q.countries[x]).filter(Boolean).pop(); for (const y of s.systems) if (y.occ !== undefined && y.occ !== null) named.add(y.occ); if (o.all) for (const q of snaps) for (const y of q.systems) if (y.o !== null) named.add(y.o);
    const countries = [...named].filter(x => ok(x) && find(x)).sort((a, b) => (b === me) - (a === me) || (n.get(b) || 0) - (n.get(a) || 0)).map(x => { const c = find(x), q = o.pal && o.pal[x]; return { id: x, name: c.name, kind: o.kind(c), ...(x === me ? { player: true } : {}), systems: n.get(x) || 0, ...(f.cap.get(c.cap) === x ? { capital: c.cap } : {}), ...(q ? { color: hex(q), colorName: tone(q) } : {}) }; });
    const systems = s.systems.map(y => { const r = row(s, y, ok, g); return { id: r.id, name: r.n, x: r.x, y: r.y, owner: who(y.o), starbase: r.sb ? o.level[r.sb] || r.sb : null, lanes: r.l, ...(r.cap ? { capital: true } : {}), ...(r.col ? { colonies: r.col } : {}), ...(r.inh ? { inhibitor: true } : {}), ...(r.occ !== null ? { occupiedBy: who(r.occ) } : {}), ...(r.by.length ? { links: r.by.map(([t, a, k]) => ({ type: o.gate[t] || t, open: !!a, to: k })) } : {}), ...(r.j !== null ? { jumps: r.j } : {}), ...(r.bd.length ? { borders: [...new Set(r.bd.map(who))] } : {}), ...(r.door ? { chokepoint: { behind: r.door.behind, ...(r.door.only.length ? { onlyBorderWith: [...new Set(r.door.only.map(who))] } : {}) } } : {}) }; });
    const d = { about: `스텔라리스 전략 분석기 ${o.ver}이 세이브에서 뽑은 지도 자료입니다. 세력도 그림을 그릴 때 쓴 값과 같습니다.`, campaign: s.meta.name, date: s.meta.date, player: me,
      guide: ['systems: 한 줄이 성계 하나입니다. x는 오른쪽으로, y는 아래쪽으로 갈수록 커지고(세력도 그림과 같은 방향) 은하 중심이 (0, 0)입니다.', 'lanes: 초광속 항로로 바로 이어진 성계의 id입니다. 두 성계 사이의 거리는 좌표가 아니라 항로를 몇 번 건너는지로 따집니다.', 'owner: countries의 id입니다. null은 주인 없는 성계이고 "unknown"은 아직 만나지 못한 제국입니다.', 'links: 게이트웨이나 웜홀처럼 항로 없이 이어지는 길입니다. to는 건너편 성계의 id입니다.', `color: 지도 색을 "${o.shade || '나라마다 다른 색'}"으로 두었을 때 세력도 그림에서 그 나라를 칠한 색입니다.`, 'jumps: 우리 수도에서 초광속 항로를 몇 번 건너야 닿는지입니다. 게이트웨이와 웜홀은 셈하지 않았고, 항로로 닿을 수 없는 성계에는 이 값이 없습니다.', 'borders: 이 성계와 항로로 바로 맞닿은 다른 나라입니다.', 'chokepoint: 우리 영토로 들어오는 길목입니다. behind는 이곳을 막으면 바깥에서 닿을 수 없게 되는 우리 성계의 수이고, onlyBorderWith는 그 나라와 맞닿은 우리 국경 성계가 이곳 하나뿐이라는 뜻입니다.',
        ...(o.all && snaps.length > 1 ? ['history: 기록마다 주인이 바뀐 성계만 [성계 id, 새 주인]으로 적었습니다. 첫 기록에는 주인 있는 성계가 모두 들어 있습니다.'] : [])], countries, systems };
    if (o.all && snaps.length > 1) { let last = new Map(); d.history = snaps.map(q => { const now = new Map(q.systems.map(y => [y.id, who(y.o)])), ch = []; for (const [k, v] of now) if ((last.has(k) ? last.get(k) : null) !== v) ch.push([k, v]); last = now; return { date: q.meta.date, changes: ch }; }); }
    return d;
  }
  // one system, one country or one record to a line: short enough to read, and still plain JSON
  const text = d => { const lines = l => `[\n${l.map(q => '    ' + JSON.stringify(q)).join(',\n')}\n  ]`; return `{\n${Object.entries(d).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) && v.length ? lines(v) : JSON.stringify(v)}`).join(',\n')}\n}\n`; };

  return { at, tone, hex, facts, scope, lay, row, file, text };
})();
if (typeof module !== 'undefined') module.exports = MapData;
