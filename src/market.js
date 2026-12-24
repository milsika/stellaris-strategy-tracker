// The markets. The save keeps how far each price has moved from the game's base price; this turns that into prices, and lists the pops for sale.
const Market = (() => {
  const ORDER = ['energy', 'minerals', 'food', 'physics_research', 'society_research', 'engineering_research', 'influence', 'unity', 'trade', 'consumer_goods', 'alloys', 'volatile_motes', 'exotic_gases', 'rare_crystals', 'sr_living_metal', 'sr_zro', 'sr_dark_matter']; // the order of the game's list of resources, which the save counts by
  const BASE = { energy: 1, minerals: 1, food: 1, consumer_goods: 2, alloys: 4, volatile_motes: 10, exotic_gases: 10, rare_crystals: 10, sr_living_metal: 20, sr_zro: 20, sr_dark_matter: 20 }, KEYS = Object.keys(BASE); // trade for one unit
  const NONE = 4294967295, arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]), num = v => (typeof v === 'number' ? v : parseFloat(v) || 0), r1 = v => Math.round(v * 10) / 10, id = v => (v === undefined || +v < 0 || +v === NONE ? null : +v);
  const pairs = (o, k) => { if (!o || typeof o !== 'object' || o.country === undefined) return []; return Array.isArray(o.country) ? o.country.map((c, i) => [+c, arr(o[k])[i]]) : [[+o.country, o[k]]]; };

  // ---------- from the save. keep: the countries worth storing, name: species id to its name, word: the game's text for a key, own: colony id to its owner
  function read(sec, { keep, name, word, own, founder }) {
    const m = sec.market; let market = null; if (m && typeof m === 'object') {
      const flag = arr(m.galactic_market_resources), move = arr(m.fluctuations), fits = flag.length >= ORDER.length && ORDER.every((k, i) => !num(flag[i]) || BASE[k]), on = m.enabled === 'yes' && fits, ids = arr(m.id).map(Number), at = l => Object.fromEntries(ORDER.map((k, i) => [k, num(arr(l)[i])]).filter(([k, v]) => BASE[k] && v));
      market = { on: on ? 1 : 0, hq: on ? id(m.country) : null, acc: on ? ids.filter((c, i) => c >= 0 && num(arr(m.galactic_market_access)[i]) && keep(c)) : [], g: on ? Object.fromEntries(ORDER.map((k, i) => [k, i]).filter(([k, i]) => BASE[k] && num(flag[i])).map(([k, i]) => [k, r1(num(move[i]))])) : {}, n: {}, buy: {}, sell: {} };
      for (const [c, o] of pairs(m.internal_market_fluctuations, 'resources')) if (o && keep(c) && !market.acc.includes(c)) market.n[c] = Object.fromEntries(KEYS.filter(k => num(o[k])).map(k => [k, r1(num(o[k]))]));
      // these two number the countries by their place in the list of ids
      for (const [t, l] of [['buy', m.resources_bought], ['sell', m.resources_sold]]) for (const [i, o] of pairs(l, 'amount')) { const c = ids.length > i && ids[i] >= 0 ? ids[i] : i; if (keep(c)) { const q = at(o); if (Object.keys(q).length) market[t][c] = q; } }
    }
    const G = sec.pop_groups || {}, who = (g, n) => { const k = g.key || {}, p = id(g.planet), o = p === null ? undefined : own(p); return { n: Math.round(n), sp: name(k.species), cat: k.category ? word(String(k.category)) : '', c: o === undefined ? null : o, pl: p, ...(founder(k.species) ? { us: 1 } : {}) }; };
    const sale = []; for (const q of arr(((sec.slave_market_manager || {}).slaves_on_market))) if (q && typeof q === 'object') for (const [i, k] of arr(q.key).entries()) { const g = G[String(k)], n = num(arr(q.value)[i]); if (g && g !== 'none' && n > 0) sale.push(who(g, n)); }
    const moved = []; for (const g of Object.values(G)) { const d = g && g.last_month_growth_details; if (!d || d.key === undefined) continue; arr(d.key).forEach((k, i) => { const v = num(arr(d.value)[i]); if (k === 'GROWTH_CAT_SLAVES_PURCHASED' && v) moved.push(who(g, v)); }); }
    return { market, slaves: { sale, moved } };
  }

  // ---------- prices
  const has = s => !!(s && s.market), open = (s, c) => !!(s.market.on && s.market.acc.includes(c)); // a country without access trades at home, at its own prices
  const move = (s, c, k) => (open(s, c) && s.market.g[k] !== undefined ? s.market.g[k] : (s.market.n[c] || {})[k] || 0), price = (s, c, k) => BASE[k] * (1 + move(s, c, k) / 100);
  const say = v => (v < 100 ? (Math.round(v * 100) / 100).toLocaleString('ko-KR') : Math.round(v).toLocaleString('ko-KR')), pct = f => `${f > 0 ? '+' : ''}${Math.round(f)}%`;
  function keys(s, c) { const e = (s.countries[c] || {}).econ, l = KEYS.filter(k => move(s, c, k) || /^(energy|minerals|food|consumer_goods|alloys)$/.test(k) || (e && (e.stock[k] || e.net[k]))); return l; }
  const series = (snaps, c, k) => snaps.map((s, i) => (has(s) && s.countries[c] ? { i, d: s.meta.date, t: Render.dateNum(s.meta.date), v: price(s, c, k), f: move(s, c, k), on: open(s, c) } : null)).filter(Boolean);
  // what the prices suggest for one country: sell what it has too much of while it is dear, buy what it runs short of while it is cheap
  function deals(s, c) { const e = (s.countries[c] || {}).econ, out = { sell: [], buy: [] }; if (!has(s) || !e) return out; for (const k of keys(s, c)) { const f = move(s, c, k), n = e.net[k] || 0, st = e.stock[k] || 0; if (f >= 25 && n > 0 && st > 0) out.sell.push([k, f]); else if (f <= -25 && n < 0) out.buy.push([k, f]); } out.sell.sort((a, b) => b[1] - a[1]); out.buy.sort((a, b) => a[1] - b[1]); return out; }
  // who traded: [country, bought, sold], since the start or since an earlier record
  function traders(s, k, b) { const m = s.market, l = new Set([...Object.keys(m.buy), ...Object.keys(m.sell)]), of = (q, t, c) => ((q.market[t] || {})[c] || {})[k] || 0; return [...l].map(Number).map(c => [c, Math.max(0, of(s, 'buy', c) - (b ? of(b, 'buy', c) : 0)), Math.max(0, of(s, 'sell', c) - (b ? of(b, 'sell', c) : 0))]).filter(q => q[1] || q[2]).sort((x, y) => y[1] + y[2] - x[1] - x[2]); }
  // the same people leaving one planet and arriving on another in the same month
  function sold(s) { const l = ((s.slaves || {}).moved || []), out = [], got = l.filter(q => q.n > 0).map(q => ({ ...q })); for (const a of l.filter(q => q.n < 0)) { const i = got.findIndex(q => q.sp === a.sp && q.n === -a.n); out.push({ n: -a.n, sp: a.sp, from: a, to: i >= 0 ? got.splice(i, 1)[0] : null }); } got.forEach(q => out.push({ n: q.n, sp: q.sp, from: null, to: q })); return out; }
  return { BASE, KEYS, read, has, open, move, price, say, pct, keys, series, deals, traders, sold };
})();
if (typeof module !== 'undefined') module.exports = Market;
