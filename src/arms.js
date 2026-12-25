// What fleets shoot with and what they are protected by. Weapon numbers come from the game's own tables (src/arms.json, collected by build_arms.py).
const Arms = (() => {
  let R = {}; const setRules = r => { R = r; };
  const AID = /^(HEALING|CONFUSER|ANTI_EVASION|EVASION|ANTI_FIRE_RATE|FIRE_RATE)_GUN|^PLANET_KILLER/; // no damage to ships
  const r2 = v => Math.round(v * 100) / 100;
  function count(all, owner, wp) { const o = all[owner] || (all[owner] = {}); for (const k in wp) o[k] = (o[k] || 0) + wp[k]; }
  // damage a day, split by where it lands: [all, shields up: shields / armor / hull behind / hull behind once armor is gone, shields down: armor / hull behind armor, bare hull]
  const split = (d, ms, ps, ma, pa, mh) => [d, d * (1 - ps) * ms, d * ps * (1 - pa) * ma, d * ps * pa * mh, d * ps * mh, d * (1 - pa) * ma, d * pa * mh, d * mh];
  function list(o, T) { // for the record: the heaviest weapons, the sum of all, and how many are unknown (mods)
    const by = new Map(), sum = [0, 0, 0, 0, 0, 0, 0, 0]; let n = 0, miss = 0; for (const [k, c] of Object.entries(o)) { if (AID.test(k)) continue; n += c; const w = R[k]; if (!w) { miss += c; continue; } const [d, ms, ps, ma, pa, mh] = w; split(d * c, ms, ps, ma, pa, mh).forEach((v, i) => { sum[i] += v; }); const t = T(k), key = [t, ms, ps, ma, pa, mh].join('|'), e = by.get(key) || [t, 0, 0, ms, ps, ma, pa, mh]; e[1] += c; e[2] += d * c; by.set(key, e); }
    return n ? { l: [...by.values()].sort((a, b) => b[2] - a[2]).slice(0, 14).map(e => (e[2] = Math.round(e[2]), e)), sum: sum.map(Math.round), n, miss } : undefined;
  }
  const add = l => { const s = [0, 0, 0, 0, 0, 0, 0, 0]; for (const a of l) if (a) a.forEach((v, i) => { s[i] += v; }); return s; };
  // days until shields, armor and hull are all gone, everything pooled
  function days(w, pool) {
    let [S, A, H] = pool, t = 0; if (!(w[0] > 0)) return Infinity; for (let i = 0; i < 8 && H > 1e-9; i++) {
      const s = S > 1e-9, a = A > 1e-9, ds = s ? w[1] : 0, da = a ? (s ? w[2] : w[5]) : 0, dh = s ? (a ? w[3] : w[4]) : a ? w[6] : w[7]; const step = Math.min(ds > 0 ? S / ds : Infinity, da > 0 ? A / da : Infinity, dh > 0 ? H / dh : Infinity); if (step === Infinity) return Infinity; t += step; S -= ds * step; A -= da * step; H -= dh * step; }
    return t;
  }
  const mix = p => { const t = p[0] + p[1] + p[2]; return t > 0 ? p.map(v => v / t) : null; };
  const pool = (s, ids) => { const p = [0, 0, 0]; for (const f of s.fleets) if (ids.includes(f.c) && !f.station && !f.tr && f.hp) { p[0] += f.hp[5]; p[1] += f.hp[3]; p[2] += f.hp[1]; } return p; };
  // `rel` and each weapon's `e` compare with firing at an ordinary fleet of this galaxy
  // how well weapons do against one mix of protection, compared with a weapon that has no strengths or weaknesses
  const effect = (w, m) => { const t = days(w, m); return t === Infinity || !w[0] ? 0 : 1 / (w[0] * t); };
  const usual = s => mix(pool(s, Object.values(s.countries).filter(c => c.major && !/fallen_empire/.test(c.type)).map(c => c.id))) || [1 / 3, 1 / 3, 1 / 3];
  // weapons of `ids` against the fleets of `foe`
  function versus(s, ids, foe) {
    const own = ids.map(i => s.countries[i] && s.countries[i].arms).filter(Boolean), m = mix(pool(s, foe)); if (!own.length || !m) return null; const w = add(own.map(a => a.sum)), n = own.reduce((a, o) => a + o.n, 0), miss = own.reduce((a, o) => a + o.miss, 0); if (!w[0]) return null; const us = usual(s), base = effect(w, us);
    const l = new Map(); for (const o of own) for (const e of o.l) { const k = e[0]; const q = l.get(k) || { n: k, d: 0, c: 0, e: 0 }; if (!q.c) { const v = split(1, e[3], e[4], e[5], e[6], e[7]), b = effect(v, us); q.e = b ? effect(v, m) / b : 1; } q.d += e[2]; q.c += e[1]; l.set(k, q); }
    const more = [0, 1, 2].map(i => { const q = m.slice(); q[i] += .1; return days(w, q); }); // what an extra tenth of shields, armor or hull would buy the other side
    return { mix: m, abs: effect(w, m), rel: base ? effect(w, m) / base : 1, part: 1 - miss / n, l: [...l.values()].map(q => ({ ...q, d: q.d / w[0] })).sort((a, b) => b.d - a.d), pass: (w[2] + w[3]) / w[0], more: days(w, m) ? more.map(v => v / days(w, m) - 1) : more };
  }
  // the weapons in use, put together by what they are strong and weak against, and how each kind does against one mix of protection: 1 is a plain weapon of the same damage
  function kinds(s, ids, me, m) {
    const g = new Map(); let all = 0, own = 0; for (const c of ids) { const a = s.countries[c] && s.countries[c].arms; if (!a) continue; for (const e of a.l) { const k = e.slice(3).join('|'), q = g.get(k) || g.set(k, { n: new Map(), d: 0, us: 0, e: effect(split(1, e[3], e[4], e[5], e[6], e[7]), m) }).get(k); q.n.set(e[0], (q.n.get(e[0]) || 0) + e[2]); q.d += e[2]; all += e[2]; if (c === me) { q.us += e[2]; own += e[2]; } } }
    return { own: own > 0, l: [...g.values()].map(q => ({ n: [...q.n].sort((x, y) => y[1] - x[1]).map(x => x[0]), d: q.d / (all || 1), us: q.us / (own || 1), e: q.e })).sort((x, y) => y.e - x.e || y.d - x.d) };
  }
  return { setRules, count, list, versus, pool, mix, days, effect, split, kinds };
})();
if (typeof module !== 'undefined') module.exports = Arms;
