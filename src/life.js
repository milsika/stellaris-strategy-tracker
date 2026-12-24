// Following leaders through the records. The save forgets a leader the moment they are gone, so who left, when and from which post can only be read off earlier records.
const Life = (() => {
  const at = d => Render.dateNum(d), has = s => !!(s && s.pool), same = (a, b) => a.id === b.id && a.b === b.b; // ids are handed out again, a birthday tells two people apart
  const find = (s, l) => s.leaders.find(x => same(x, l)), good = (snaps, i) => snaps.slice(0, i + 1).filter(has);
  const years = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); return y[0] - x[0] - (y[1] * 100 + y[2] < x[1] * 100 + x[2] ? 1 : 0); };
  const months = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); return (y[0] - x[0]) * 12 + y[1] - x[1] - (y[2] < x[2] ? 1 : 0); };
  const long = (a, b) => { const y = years(a, b); return y >= 1 ? `${y}년` : `${Math.max(0, months(a, b))}개월`; };
  // records in a row where nothing but the level changed are one step: { a, z: first and last date, l: the leader at the end of it, low: the level at the start, post }
  function path(snaps, i, l, post) {
    const out = []; for (const s of good(snaps, i)) { const x = find(s, l); if (!x) continue; const w = post(s, x).join(', '), p = out[out.length - 1]; if (p && p.post === w && p.l.ruler === x.ruler && p.l.c === x.c) { p.z = s.meta.date; p.l = x; } else out.push({ a: s.meta.date, z: s.meta.date, l: x, low: x.lvl, post: w }); } return out;
  }
  // when a ruler took office the save writes that day over the day of hiring; an earlier record may still know the first one
  function hired(snaps, i, l) { let d = l.on || ''; for (const s of good(snaps, i)) { const x = find(s, l); if (x && x.on && (!d || at(x.on) < at(d))) d = x.on; } return { on: d, sure: !l.ruler || (!!d && d !== l.on) }; }
  // the people one country had in an earlier record and has no more: { l, s: last record with them, n: first record without, died, to: the country they serve now }
  function gone(snaps, i, c) {
    const g = good(snaps, i), now = snaps[i], out = []; if (!has(now) || g.length < 2) return out; const seen = new Set(), here = new Map(now.leaders.map(l => [l.id + '|' + l.b, l]));
    for (let k = g.length - 2; k >= 0; k--) for (const l of g[k].leaders) { if (l.c !== c) continue; const id = l.id + '|' + l.b; if (seen.has(id)) continue; seen.add(id); const h = here.get(id); if (h && h.c === c) continue; let died = ''; for (const s of g.slice(k + 1)) { const d = s.gone.find(q => q[0] === l.id && q[1] === l.b); if (d) died = d[2]; } out.push({ l, s: g[k], n: g[k + 1], died, to: h ? h.c : null }); }
    return out;
  }
  // who ruled, oldest first: { l, from, to: the day it ended or '', late: [after, before] when only that is known, again: times chosen again, back: ruled before }. days: every day a ruler was chosen before the first one known
  function reigns(snaps, i, c) {
    const g = good(snaps, i).filter(s => s.countries[c]), l = []; for (const s of g) { const r = s.leaders.find(x => x.id === s.countries[c].ruler); if (!r) continue; const p = l[l.length - 1]; if (p && same(p.l, r)) { p.seen = s.meta.date; p.l = r; } else l.push({ l: r, from: r.on || '', seen: s.meta.date, first: s.meta.date, back: !!p && !!r.on && at(r.on) <= at(p.seen) }); }
    if (!l.length) return { l, days: [] }; const days = ((snaps[i].countries[c] || {}).el || []).slice().sort((a, b) => at(a) - at(b));
    l.forEach((r, k) => { const n = l[k + 1], end = n ? (n.back || !n.from ? n.first : n.from) : snaps[i].meta.date, mid = n ? days.filter(d => at(d) > at(r.seen) && at(d) < at(end)) : []; r.to = ''; if (n) { if (n.back || !n.from || mid.length) r.late = [r.seen, end]; else r.to = n.from; } r.again = r.from ? days.filter(d => at(d) > at(r.from) && at(d) <= at(r.seen)).length : 0; });
    return { l, days: l[0].from ? days.filter(d => at(d) < at(l[0].from)) : [] };
  }
  return { has, same, find, years, long, path, hired, gone, reigns, good };
})();
if (typeof module !== 'undefined') module.exports = Life;
