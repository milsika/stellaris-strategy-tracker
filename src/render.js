// Territory geometry + galaxy map drawing (canvas 2D). All coordinates: X = -x, Y = +y (matches the in-game view).
const Render = (() => {
  const INK = { bg: '#0b0b0a', bg2: '#1a1915', rule: '#2f2b22', line: '#4a4434', text: '#ece7da', muted: '#aaa391', brass: '#d9b36c', alert: '#e8836f', teal: '#60d8c0' };
  const SERIF = Lang.font, SANS = SERIF;
  const FALLBACK = [[150, 158, 172], [128, 140, 160], [170, 160, 150]];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function rgbToHsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn; const s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; }
  const hsl = (h, s, l, a) => `hsla(${(h * 360).toFixed(1)},${(s * 100).toFixed(1)}%,${(l * 100).toFixed(1)}%,${a === undefined ? 1 : a})`;

  // Empires often share one flag colour; nudge repeats apart so neighbours stay readable.
  function palette(snaps) {
    const list = Array.isArray(snaps) ? snaps : [snaps];
    const out = {}, used = []; const ids = new Map();
    for (const s of list) for (const c of Object.values(s.countries)) if (c.systems > 0 || c.ws > 0) { const o = ids.get(c.id); if (!o || o.systems + (o.ws || 0) < c.systems + (c.ws || 0)) ids.set(c.id, c); }
    const order = [...ids.values()].sort((a, b) => (b.player - a.player) || (b.major - a.major) || b.systems + (b.ws || 0) - a.systems - (a.ws || 0));
    for (const c of order) {
      const rgb = c.color || FALLBACK[c.id % 3]; let [h0, s0, l0] = rgbToHsl(rgb[0], rgb[1], rgb[2]); if (!c.major) s0 *= .25; s0 = Math.min(s0, .74); l0 = clamp(l0, .28, .6);
      let best = null; // stay near the game's colour, but far from colours already taken
      for (const dh of s0 < .12 ? [0] : [0, .028, -.028, .055, -.055]) for (const dl of [0, .09, -.09, .17, -.17]) {
        const h = (h0 + dh + 1) % 1, l = clamp(l0 + dl, .22, .68), q = lab(h, s0, l); let near = 1; for (const u of used) near = Math.min(near, Math.hypot(q[0] - u[0], q[1] - u[1], q[2] - u[2]));
        const score = Math.min(near, c.major ? .13 : .05) - Math.abs(dh) * .55 - Math.abs(dl) * .16; if (!best || score > best.score + 1e-6) best = { score, h, l, q };
      }
      used.push(best.q); const h = best.h, s = s0, l = best.l;
      out[c.id] = { h, s, l, edge: hsl(h, Math.min(.85, s * 1.1 + .04), clamp(l + .26, .6, .82)), swatch: hsl(h, s, Math.max(l, .4)) };
    }
    return out;
  }
  // Colours chosen so that empires which touch, or lie close, are easy to tell apart, whatever their flags look like.
  // The player keeps the flag colour and the minor powers their grey ones; an empire keeps what it had before (prev) while that still stands clear of its neighbours.
  function paletteApart(snaps, base, prev) {
    const list = Array.isArray(snaps) ? snaps : [snaps], w = new Map(), key = (a, b) => (a < b ? a + '|' + b : b + '|' + a), tie = (a, b, v) => { if (a === b) return; const k = key(a, b); if ((w.get(k) || 0) < v) w.set(k, v); }, size = new Map(); let me = null;
    for (const s of list) { me = s.meta.player; const by = new Map(s.systems.map(y => [y.id, y])); for (const c of Object.values(s.countries)) if (base[c.id] && c.major) size.set(c.id, Math.max(size.get(c.id) || 0, c.systems + (c.ws || 0)));
      // closeness: 1 across a lane, less with one or two free systems in between
      for (const y of s.systems) { if (y.o === null) continue; for (const t of y.l) { const z = by.get(t); if (!z) continue; if (z.o !== null) { tie(y.o, z.o, 1); continue; } for (const t2 of z.l) { const q = by.get(t2); if (!q) continue; if (q.o !== null) { tie(y.o, q.o, .7); continue; } for (const t3 of q.l) { const r = by.get(t3); if (r && r.o !== null) tie(y.o, r.o, .5); } } } } }
    const ground = lab(.62, .2, .05), cand = []; for (let i = 0; i < 18; i++) for (const [s, l] of [[.66, .46], [.5, .62], [.72, .33], [.36, .5]]) { const q = lab(i / 18, s, l); if (Math.hypot(q[0] - ground[0], q[1] - ground[1], q[2] - ground[2]) > .2) cand.push([i / 18, s, l, q]); }
    const out = {}, pick = {}, set = new Map(), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); for (const id in base) if (!size.has(+id) || +id === me) { out[id] = base[id]; set.set(+id, lab(base[id].h, base[id].s, base[id].l)); }
    const clear = (id, q) => { let m = 9; for (const [n, u] of set) m = Math.min(m, d(q, u) / (w.get(key(id, n)) || .42)); return m; };
    for (const id of [...size.keys()].filter(i => i !== me).sort((a, b) => size.get(b) - size.get(a) || a - b)) {
      const home = lab(base[id].h, base[id].s, base[id].l), old = prev && prev[id]; let best = null;
      if (old && old.length === 3) { const q = lab(old[0], old[1], old[2]); if (clear(id, q) >= .17) best = [old[0], old[1], old[2], q]; }
      if (!best) { let top = -9; for (const c of cand) { const v = Math.min(clear(id, c[3]), .34) - d(c[3], home) * .12; if (v > top + 1e-9) { top = v; best = c; } } }
      const [h, s, l, q] = best; set.set(id, q); pick[id] = [h, s, l]; out[id] = { h, s, l, edge: hsl(h, Math.min(.85, s * 1.1 + .04), clamp(l + .26, .6, .82)), swatch: hsl(h, s, Math.max(l, .4)) };
    }
    return { pal: out, pick, clear: id => { const q = set.get(id); let m = 9, who = null; for (const [n, u] of set) if (n !== id && (w.get(key(id, n)) || 0) >= 1) { const v = d(q, u); if (v < m) { m = v; who = n; } } return [m, who]; } };
  }
  function tone(hex) { const [h, s, l] = rgbToHsl(...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))); return { h, s, l, edge: hsl(h, Math.min(.85, s * 1.1 + .04), clamp(l + .2, .55, .88)), swatch: hex }; }
  function lab(h, s, l) { // OKLab of an HSL colour
    const f = n => { const k = (n + h * 12) % 12; const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; const r = f(0), g = f(8), b = f(4);
    const L = Math.cbrt(.4122 * r + .5363 * g + .0815 * b), M = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), Z = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * L + .7936 * M - .0041 * Z, 1.978 * L - 2.4286 * M + .4506 * Z, .0259 * L + .7828 * M - .8087 * Z];
  }

  // ---------- territory as a grid: every cell knows who holds it (small index, 0 = nobody) and by what margin (distance to losing it)
  const N = 420, IDS = [null], IX = new Map(); // short numbers for country ids, shared by all grids so two dates can be compared cell by cell
  const ix = id => { let i = IX.get(id); if (i === undefined) { i = IDS.length; IDS.push(id); IX.set(id, i); } return i; };
  const UNIT = 1 / 4096; // margins are kept as whole numbers of gap / 4096

  function field(gap, half) {
    const step = 2 * half / (N - 1), b1 = new Float32Array(N * N), b2 = new Float32Array(N * N), b3 = new Float32Array(N * N), o1 = new Uint16Array(N * N), o2 = new Uint16Array(N * N), o3 = new Uint16Array(N * N);
    const put = (i, o, v) => {
      if (v <= 0) return;
      if (o1[i] === o) { if (v > b1[i]) b1[i] = v; return; }
      if (o2[i] === o) { if (v > b2[i]) b2[i] = v; }
      else if (o3[i] === o) { if (v > b3[i]) b3[i] = v; }
      else if (v > b3[i]) { b3[i] = v; o3[i] = o; }
      if (b3[i] > b2[i]) { const t = b2[i], u = o2[i]; b2[i] = b3[i]; o2[i] = o3[i]; b3[i] = t; o3[i] = u; }
      if (b2[i] > b1[i]) { const t = b1[i], u = o1[i]; b1[i] = b2[i]; o1[i] = o2[i]; b2[i] = t; o2[i] = u; }
    };
    const seg = (ax, ay, bx, by, r, o) => {
      const x0 = clamp(Math.floor((Math.min(ax, bx) - r + half) / step), 0, N - 1), x1 = clamp(Math.ceil((Math.max(ax, bx) + r + half) / step), 0, N - 1);
      const y0 = clamp(Math.floor((Math.min(ay, by) - r + half) / step), 0, N - 1), y1 = clamp(Math.ceil((Math.max(ay, by) + r + half) / step), 0, N - 1);
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      for (let j = y0; j <= y1; j++) { const py = j * step - half; for (let i = x0; i <= x1; i++) { const px = i * step - half; const t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1) : 0; const d = Math.hypot(px - ax - t * dx, py - ay - t * dy); if (d < r) put(j * N + i, o, r - d); } }
    };
    const FREE = 65535; // empty systems push borders back but own nothing
    const done = () => { const own = o1, m = new Uint16Array(N * N), q = 1 / (gap * UNIT); for (let i = 0; i < N * N; i++) { if (own[i]) m[i] = Math.min(65535, Math.min(b1[i], b1[i] - b2[i]) * q); if (own[i] === FREE) own[i] = 0; } return { own, m, gap, half }; };
    return { seg, done, FREE };
  }
  const EMPTY = (gap, half) => ({ own: new Uint16Array(N * N), m: new Uint16Array(N * N), gap, half });

  // borders of every holder in one pass: marching squares with interpolation, segments keyed by grid edge so they chain into loops
  function trace(f) {
    const { own, m, gap, half } = f, step = 2 * half / (N - 1), q = gap * UNIT, lv = gap * .035, out = gap * .02, by = new Map(), pts = [];
    const lvq = lv / q; const val = (i, o) => (own[i] === o ? m[i] * q + 1e-4 : -Math.max(m[i] * q, out) - 1e-4) - lv;
    for (let j = 0; j < N - 1; j++) for (let i = 0, k = j * N; i < N - 1; i++, k++) {
      const a = own[k], b = own[k + 1], c = own[k + N + 1], d = own[k + N];
      if (a === b && b === c && c === d && (a === 0 || (m[k] > lvq && m[k + 1] > lvq && m[k + N + 1] > lvq && m[k + N] > lvq))) continue;
      const X = i * step - half, Y = j * step - half;
      for (let n = 0; n < 4; n++) {
        const o = n === 0 ? a : n === 1 ? b : n === 2 ? c : d; if (o === 0 || (n > 0 && o === a) || (n > 1 && o === b) || (n > 2 && o === c)) continue;
        const v0 = val(k, o), v1 = val(k + 1, o), v2 = val(k + N + 1, o), v3 = val(k + N, o); const w = (v0 > 0 ? 1 : 0) | (v1 > 0 ? 2 : 0) | (v2 > 0 ? 4 : 0) | (v3 > 0 ? 8 : 0); if (w === 0 || w === 15) continue;
        let r = by.get(o); if (!r) by.set(o, r = { next: new Map(), pt: new Map() });
        const go = (s, e) => { const ks = edge(s), ke = edge(e); r.next.set(ks, ke); };
        const edge = s => { let id, p; if (s === 0) { id = k * 2; p = [X + step * v0 / (v0 - v1), Y]; } else if (s === 1) { id = (k + 1) * 2 + 1; p = [X + step, Y + step * v1 / (v1 - v2)]; } else if (s === 2) { id = (k + N) * 2; p = [X + step * v3 / (v3 - v2), Y + step]; } else { id = k * 2 + 1; p = [X, Y + step * v0 / (v0 - v3)]; } if (!r.pt.has(id)) { r.pt.set(id, p); pts.push(p[0], p[1]); } return id; };
        switch (w) { case 1: go(3, 0); break; case 2: go(0, 1); break; case 3: go(3, 1); break; case 4: go(1, 2); break; case 5: go(3, 0); go(1, 2); break; case 6: go(0, 2); break; case 7: go(3, 2); break;
          case 8: go(2, 3); break; case 9: go(2, 0); break; case 10: go(0, 1); go(2, 3); break; case 11: go(2, 1); break; case 12: go(1, 3); break; case 13: go(1, 0); break; case 14: go(0, 3); break; }
      }
    }
    const regions = {};
    for (const [o, r] of by) { const loops = [], seen = new Set(); for (const s of r.next.keys()) { if (seen.has(s)) continue; const L = []; let c = s; while (c !== undefined && !seen.has(c)) { seen.add(c); L.push(r.pt.get(c)); c = r.next.get(c); } if (L.length > 6) loops.push(smooth(L)); } if (loops.length) regions[IDS[o]] = loops; }
    return { regions, pts };
  }
  // a rough area reads better without pinholes: small gaps fully enclosed by one owner are closed
  function plug(f, n) {
    const { own, m, gap, half } = f, step = 2 * half / (N - 1), most = 7 * gap * gap / (step * step), deep = Math.round(.3 / UNIT), seen = new Uint8Array(N * N), q = [];
    for (let s = 0; s < N * N; s++) { if (seen[s] || own[s] === n) continue; q.length = 0; q.push(s); seen[s] = 1; let open = false; for (let h = 0; h < q.length; h++) { const i = q[h], x = i % N, y = (i / N) | 0; if (x === 0 || y === 0 || x === N - 1 || y === N - 1) { open = true; continue; } for (const j of [i - 1, i + 1, i - N, i + N]) if (!seen[j] && own[j] !== n) { seen[j] = 1; q.push(j); } }
      if (open || q.length > most) continue; for (const i of q) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const j = i + dy * N + dx; if (j < 0 || j >= N * N || (own[j] !== n && !seen[j])) continue; own[j] = n; if (m[j] < deep) m[j] = deep; } }
  }
  function smooth(L) { let q = L; const n = q.length; q = q.map((p, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    const out = []; for (let i = 0; i < q.length; i += 2) out.push(q[i]); return out.length > 5 ? out : q; }

  const sheet = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // how strongly the border colour shows at every cell: full at the border, fading to nothing further in without steps
  const RIM = .72; // reach of the glow, in gaps
  function rim(pts, f, glow, into) {
    const { gap, half } = f, step = 2 * half / (N - 1), reach = gap * RIM, rc = Math.ceil(reach / step), d2 = rim.d || (rim.d = new Float32Array(N * N)); d2.fill(1e9);
    for (let p = 0; p < pts.length; p += 2) { const gx = (pts[p] + half) / step, gy = (pts[p + 1] + half) / step, x0 = Math.max(0, Math.ceil(gx - rc)), x1 = Math.min(N - 1, Math.floor(gx + rc)), y0 = Math.max(0, Math.ceil(gy - rc)), y1 = Math.min(N - 1, Math.floor(gy + rc)); for (let y = y0; y <= y1; y++) { const dy = (y - gy) * (y - gy); for (let x = x0, i = y * N + x0; x <= x1; x++, i++) { const d = (x - gx) * (x - gx) + dy; if (d < d2[i]) d2[i] = d; } } }
    const c = into || sheet(N, N), g = c.getContext('2d'), im = rim.im || (rim.im = new ImageData(N, N)), a = im.data, s = step / reach;
    for (let i = 0; i < N * N; i++) { let v = 0; if (d2[i] < 1e8) { const u = Math.sqrt(d2[i]) * s; if (u < 1) v = (1 - u) * (1 - u) * (1 + .6 * u); } if (glow && glow[i] > v) v = glow[i]; a[i * 4 + 3] = v * 255; }
    g.putImageData(im, 0, 0); return c;
  }

  function geometry(snap) {
    const S = snap.systems; const P = S.map(s => ({ x: -s.x, y: s.y, o: s.o, id: s.id }));
    const byId = new Map(P.map(p => [p.id, p]));
    let R = 0; for (const p of P) R = Math.max(R, Math.hypot(p.x, p.y));
    const gap = Math.sqrt(Math.PI * R * R / Math.max(20, P.length));
    const rad = gap * 1.12, lane = gap * .66, free = gap * .62;
    const half = R + rad * 1.3, step = 2 * half / (N - 1), F = field(gap, half);
    for (const p of P) { if (p.o === null) F.seg(p.x, p.y, p.x, p.y, free, F.FREE); else F.seg(p.x, p.y, p.x, p.y, rad, ix(p.o)); }
    for (const s of S) { if (s.o === null) continue; const a = byId.get(s.id); for (const to of s.l) { if (to <= s.id) continue; const b = byId.get(to); if (b && b.o === s.o) { const L = Math.hypot(a.x - b.x, a.y - b.y); if (L < gap * 5) F.seg(a.x, a.y, b.x, b.y, lane, ix(s.o)); } } }
    const land = F.done(); const owners = new Map(); for (const s of S) if (s.o !== null) owners.set(s.o, (owners.get(s.o) || 0) + 1);
    const { regions, pts } = trace(land);
    // ---- label spots: largest rectangle of a given aspect that stays inside the region
    const spots = {};
    const sat = new Int32Array((N + 1) * (N + 1));
    function tally(own, o) { for (let j = 0; j < N; j++) { let row = 0; for (let i = 0; i < N; i++) { row += own[j * N + i] === o ? 1 : 0; sat[(j + 1) * (N + 1) + i + 1] = sat[j * (N + 1) + i + 1] + row; } } }
    function spot(own, o, aspect) {
      tally(own, o);
      let best = null; let lo = 1, hi = 90;
      const fits = h => { const w = Math.round(h * aspect); if (w >= N) return null; let bs = null; const area = w * h; for (let j = 0; j + h < N; j += 2) for (let i = 0; i + w < N; i += 2) { const s = sat[(j + h) * (N + 1) + i + w] - sat[j * (N + 1) + i + w] - sat[(j + h) * (N + 1) + i] + sat[j * (N + 1) + i]; const r = s / area; if (r > .93 && (!bs || r > bs[2] + .0001)) bs = [i + w / 2, j + h / 2, r]; } return bs; };
      while (lo <= hi) { const m = (lo + hi) >> 1; const f = fits(m); if (f) { best = { x: f[0] * step - half, y: f[1] * step - half, h: m * step }; lo = m + 1; } else hi = m - 1; }
      return best;
    }
    const measure = sheet(8, 8).getContext('2d');
    measure.font = `700 100px ${SERIF}`;
    function named(own, o, home) { // where a country's name goes and how large it may be
      const c = snap.countries[o]; if (!c) return null; const name = c.name; let bestL = null;
      const variants = [[name]]; const w = name.split(' ');
      if (w.length > 1) { let bi = 1, bd = 1e9; for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (d < bd) { bd = d; bi = i; } } variants.push([w.slice(0, bi).join(' '), w.slice(bi).join(' ')]); }
      for (const lines of variants) { const wpx = Math.max(...lines.map(t => measure.measureText(t).width)) / 100; const hpx = lines.length * 1.12; const s = spot(own, ix(o), wpx / hpx); if (s) { const fs = s.h / hpx; if (!bestL || fs > bestL.fs * 1.15) bestL = { x: s.x, y: s.y, fs, lines }; } }
      if (!bestL) { let cx = 0, cy = 0, k = 0; for (const p of home) { cx += p.x; cy += p.y; k++; } bestL = { x: cx / k, y: cy / k, fs: 0, lines: [name], n: k }; } return bestL;
    }
    for (const [o] of owners) { const s = named(land.own, o, P.filter(p => p.o === o)); if (s) spots[o] = s; }
    // ---- the same names moved clear of fleets, inhibitors and the like, as they look with the whole galaxy in a middling window
    const clear = {}, k0 = 1000 / (2 * (R + gap * 2.5)), marks = marksOf(snap, byId, gap, k0);
    const put = (s, id) => { const f = Math.max(Math.min(s.fs * .82, 62 / k0), 11 / k0); measure.font = `700 100px ${SERIF}`; const w = f * Math.max(...s.lines.map(t => measure.measureText(t).width)) / 200 + 4 / k0, h = f * s.lines.length * .57 + 2 / k0; return { x0: s.x - w, y0: s.y - h, x1: s.x + w, y1: s.y + h, w: 1.6, own: id }; };
    const said = []; for (const id of Object.keys(spots).sort((a, b) => spots[b].fs - spots[a].fs)) { const s = spots[id]; clear[id] = s; if (!s.fs || !snap.countries[id]) continue; const rest = Object.keys(spots).filter(q => spots[q].fs && !clear[q]).map(q => ({ ...put(spots[q], q), w: .5 })), mine = [...marks.filter(q => q.near.has(+id)), ...said, ...rest];
      const size = f => Math.min(f * .82, 62 / k0), top = Math.max(size(s.fs), 11 / k0), n = ix(+id), half2 = l => { measure.font = `700 100px ${SERIF}`; return Math.max(...l.map(t => measure.measureText(t).width)) / 200; };
      const cost = (x, y, fs, lines, w2) => { const a = fs * w2 + 2 / k0, b = fs * lines.length * .54; let c = 0; for (const q of mine) { const w = Math.min(x + a, q.x1) - Math.max(x - a, q.x0), h = Math.min(y + b, q.y1) - Math.max(y - b, q.y0); if (w > 0 && h > 0) c += q.w * (.4 + .6 * Math.min(1, w * h / ((q.x1 - q.x0) * (q.y1 - q.y0)))); } return c; };
      const words = snap.countries[id].name.split(' '), forms = [s.lines]; if (words.length > 1) forms.push(s.lines.length > 1 ? [snap.countries[id].name] : [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')]);
      const was = cost(s.x, s.y, top, s.lines, half2(s.lines)); if (was < .05) { said.push(put(s, id)); continue; } let best = { v: was - .08, s }; tally(land.own, n);
      for (const lines of forms) { const w2 = half2(lines); for (const z of [1, .88, .76]) { const fs = top * z; if (fs * k0 < 11 && z < 1) break; const w = Math.ceil((2 * fs * w2 + fs * .55) / step), h = Math.ceil(fs * (lines.length * 1.12 + .2) / step), area = w * h, dj = Math.max(1, Math.round(h / 7)); if (w >= N || h >= N) continue;
        for (let j = 0; j + h < N; j += dj) for (let i = 0; i + w < N; i += dj) { if ((sat[(j + h) * (N + 1) + i + w] - sat[j * (N + 1) + i + w] - sat[(j + h) * (N + 1) + i] + sat[j * (N + 1) + i]) < area * .96) continue; const x = (i + w / 2) * step - half, y = (j + h / 2) * step - half, v = (1 - z) * .9 + (lines === s.lines ? 0 : .06) + Math.hypot(x - s.x, y - s.y) / R * .12; if (v >= best.v) continue; const c = v + cost(x, y, fs, lines, w2); if (c < best.v) best = { v: c, s: { ...s, x, y, fs: fs / .82, lines } }; } } }
      clear[id] = best.s; said.push(put(best.s, id)); }
    // ---- nomadic empires hold no systems; their waystations, joined along the lanes between them, give a rough area that lies over other land
    let nom = null; const camps = new Map(); for (const s of S) for (const w of s.ws || []) { const c = snap.countries[w[0]]; if (c && c.nomad) (camps.get(w[0]) || camps.set(w[0], new Set()).get(w[0])).add(s.id); }
    if (camps.size) {
      const G = field(gap, half), sys = new Map(S.map(s => [s.id, s])), wide = gap * .98, way = gap * .6; for (const [o, l] of camps) { const n = ix(o); for (const id of l) { const p = byId.get(id); G.seg(p.x, p.y, p.x, p.y, wide, n); for (const t of sys.get(id).l) { const q = byId.get(t); if (!q || Math.hypot(p.x - q.x, p.y - q.y) > gap * 4) continue; if (l.has(t)) { if (t > id) G.seg(p.x, p.y, q.x, q.y, way, n); continue; } for (const u of sys.get(t).l) if (u > id && l.has(u)) { const r = byId.get(u); if (Math.hypot(r.x - q.x, r.y - q.y) < gap * 4) { G.seg(p.x, p.y, q.x, q.y, way, n); G.seg(q.x, q.y, r.x, r.y, way, n); } } } } }
      const area = G.done(); for (const o of camps.keys()) plug(area, ix(o)); const t = trace(area), ns = {}; for (const [o, l] of camps) { const s = named(area.own, o, [...l].map(i => byId.get(i))); if (s) { s.alt = [...l].map(i => byId.get(i)).map(p => [p.x, p.y]); ns[o] = s; } } nom = { f: area, regions: t.regions, pts: t.pts, spots: ns, camps };
    }
    return { P, byId, R, gap, half, land, regions, pts, spots, clear, marks, owners, nom };
  }

  // what stands on the map with the whole galaxy in view: a box in galaxy units, how much it hurts to write over it, and whose land is near
  const LEAD = 26; // fleets shown while the whole galaxy is in view
  const camped = snap => { const m = new Map(); for (const f of snap.fleets) { if (f.station || f.tr || !(f.mp > 0) || f.st === 'mia' || f.sys === null || !snap.countries[f.c] || !snap.countries[f.c].major) continue; const k = f.sys + '/' + f.c, e = m.get(k) || m.set(k, { sys: f.sys, c: f.c, mp: 0 }).get(k); e.mp += f.mp; } return [...m.values()].sort((a, b) => b.mp - a.mp); };
  function marksOf(snap, byId, gap, k) {
    const out = [], pg = gap * k, sys = new Map(snap.systems.map(s => [s.id, s])), near = id => { const s = sys.get(id), o = new Set([s.o]); s.l.forEach(t => { if (sys.has(t)) o.add(sys.get(t).o); }); return o; };
    const put = (id, x0, y0, x1, y1, w) => { const p = byId.get(id); if (p) out.push({ x0: p.x + x0 / k, y0: p.y + y0 / k, x1: p.x + x1 / k, y1: p.y + y1 / k, w, near: near(id) }); };
    const sz = Math.min(9.5, Math.max(5, pg * .16)), big = Math.max(4.2, Math.min(8.5, pg * .15)) * .8, n = new Map(); for (const e of camped(snap).slice(0, LEAD)) { const i = n.get(e.sys) || 0; n.set(e.sys, i + 1); const y = -sz * 1.3 - i * sz * 2.2; put(e.sys, 0, y - sz, sz * 2.3 + compact(e.mp).length * 6.4, y + sz * .8, .3); }
    for (const s of snap.systems) if (s.inh && s.inh.length) put(s.id, -big * 2.5, -big * 2.3, -big * .5, -big * .3, .06); for (const c of Object.values(snap.countries)) if (c.cap !== null && c.major) put(c.cap, -8, -8, 8, 8, .16); if (typeof Kind !== 'undefined') for (const q of Kind.npcs(snap)) for (const id of q.sys.slice(0, 40)) if (sys.has(id)) put(id, 3, -3, 13, 7, .08); return out;
  }

  // ---------- from one date to the next: land that changes hands is taken by a front that rolls in from the new holder's side
  const ease = t => .5 - .5 * Math.cos(Math.PI * t);
  function resample(f, gap, half) { if (Math.abs(f.half - half) < 1e-6 && Math.abs(f.gap - gap) < 1e-6) return f; const o = EMPTY(gap, half), s1 = 2 * half / (N - 1), s0 = 2 * f.half / (N - 1), q = f.gap / gap; for (let j = 0; j < N; j++) { const y = Math.round((j * s1 - half + f.half) / s0); if (y < 0 || y >= N) continue; for (let i = 0; i < N; i++) { const x = Math.round((i * s1 - half + f.half) / s0); if (x < 0 || x >= N) continue; o.own[j * N + i] = f.own[y * N + x]; o.m[j * N + i] = Math.min(65535, f.m[y * N + x] * q); } } return o; }
  function wave(A0, B) {
    const { gap, half } = B, A = resample(A0, gap, half), a = A.own, b = B.own, step = 2 * half / (N - 1), at = new Float32Array(N * N).fill(-1), comp = new Int32Array(N * N), list = [], parts = [];
    for (let i = 0; i < N * N; i++) if (a[i] !== b[i]) { const x = i % N, y = (i / N) | 0; if (x === 0 || y === 0 || x === N - 1 || y === N - 1) continue; at[i] = 1e9; }
    const NB = [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1], FAR = [-2 * N - 1, -2 * N + 1, 2 * N - 1, 2 * N + 1, -N - 2, -N + 2, N - 2, N + 2];
    for (let i = 0; i < N * N; i++) { if (at[i] < 0 || comp[i]) continue; const o = b[i], id = parts.length + 1, cells = [i]; comp[i] = id; for (let h = 0; h < cells.length; h++) for (let n = 0; n < 8; n++) { const j = cells[h] + NB[n]; if (at[j] >= 0 && !comp[j] && b[j] === o) { comp[j] = id; cells.push(j); } }
      cells.sort((p, q) => p - q); let near = 0; for (const c of cells) for (let n = 0; n < 8; n++) { const j = c + NB[n]; if (at[j] < 0 && a[j] === o && b[j] === o) { at[c] = Math.min(at[c], n < 4 ? .5 : .7); near++; } }
      if (!near) { if (o) { let top = 0; for (const c of cells) top = Math.max(top, B.m[c]); for (const c of cells) if (B.m[c] >= top * .93) at[c] = 0; } else for (const c of cells) for (let n = 0; n < 4; n++) { const j = c + NB[n]; if (comp[j] !== id) at[c] = .5; } }
      let max = 0; for (let pass = 0; pass < 10; pass++) { let moved = false; for (const back of [0, 1]) for (let h = 0; h < cells.length; h++) { const c = cells[back ? cells.length - 1 - h : h]; let v = at[c]; for (let n = 0; n < 8; n++) { const j = c + NB[n]; if (comp[j] === id) v = Math.min(v, at[j] + (n < 4 ? 1 : Math.SQRT2)); } for (let n = 0; n < 8; n++) { const j = c + FAR[n]; if (j >= 0 && j < N * N && comp[j] === id) v = Math.min(v, at[j] + 2.236); } if (v < at[c] - 1e-3) { at[c] = v; moved = true; } } if (!moved) break; }
      for (const c of cells) { if (at[c] > 1e8) at[c] = 0; max = Math.max(max, at[c]); } parts.push({ max: Math.max(max, 1), cells }); for (const c of cells) list.push(c); }
    const all = Math.max(1, ...parts.map(p => p.max)), vel = new Float32Array(parts.length + 1), L1 = 6.2832 / (gap * 2.3), L2 = 6.2832 / (gap * 1.35), sway = gap * .34 / step;
    parts.forEach((p, n) => { const T = .5 + .42 * Math.sqrt(p.max / all), T0 = (.94 - T) * ((n * .618) % 1) * .6; vel[n + 1] = p.max * step / T; for (const c of p.cells) { const u = at[c] / p.max, x = (c % N) * step, y = ((c / N) | 0) * step, w = .6 * Math.sin((x * .83 + y * .56) * L1 + n) + .4 * Math.sin((x * -.47 + y * .88) * L2 + 2 * n); at[c] = T0 + T * clamp((at[c] + sway * w * 4 * u * (1 - u)) / p.max, 0, 1); } }); // the front is never a straight line
    const cur = EMPTY(gap, half), glow = new Float32Array(N * N), q = 1 / (gap * UNIT), wake = gap * .75, tip = gap * .16; let mask = null;
    return { still: !list.length, at(t) {
      const e = ease(clamp(t, 0, 1)) * 1.02, k = clamp(e, 0, 1), own = cur.own, m = cur.m, am = A.m, bm = B.m, fade = Math.min(1, (1 - k) * 2.6);
      for (let i = 0; i < N * N; i++) { const s = at[i]; if (s < 0) { own[i] = b[i]; m[i] = am[i] + (bm[i] - am[i]) * k; glow[i] = 0; continue; } const d = (e - s) * vel[comp[i]]; if (d >= 0) { own[i] = b[i]; m[i] = b[i] ? Math.min(bm[i], d * q) : Math.min(4096, d * q) * (k < 1 ? 1 : 0); const w = 1 - d / wake; glow[i] = b[i] && w > 0 ? w * w * .95 * fade : 0; } else { own[i] = a[i]; m[i] = a[i] ? Math.min(am[i], -d * q) : Math.min(4096, -d * q); const w = 1 + d / tip; glow[i] = a[i] && w > 0 ? w * w * .5 * fade : 0; } }
      const r = trace(cur); mask = rim(r.pts, cur, glow, mask); const paths = {}; for (const id in r.regions) paths[id] = pathOf(r.regions[id]); return { paths, mask, f: cur };
    } };
  }
  const freeze = f => ({ own: f.own.slice(), m: f.m.slice(), gap: f.gap, half: f.half });
  // from: a snapshot, or a transition that is still running (its present shapes become the starting point)
  function morph(from, snap, busy, creed) { // creed: { known } when the map shows where ideologies lead
    const B = geo(snap), run = from.shapes ? from : null, A = run ? null : geo(from), fieldOf = c => (c ? c.f : null), ia = !creed ? null : run ? (run.shapes.ide ? freeze(run.shapes.ide.f) : null) : fieldOf(creedOf(from, creed.known)), ib = creed ? fieldOf(creedOf(snap, creed.known)) : null, ide = ia || ib ? wave(ia || EMPTY(B.gap, B.half), ib || EMPTY(B.gap, B.half)) : null; const fa = run ? freeze(run.shapes.land.f) : A.land, na = run ? (run.shapes.nom ? freeze(run.shapes.nom.f) : null) : A.nom && A.nom.f, nb = B.nom && B.nom.f;
    const land = wave(fa, B.land), nom = na || nb ? wave(na || EMPTY(B.gap, B.half), nb || EMPTY(B.gap, B.half)) : null;
    const M = { prev: run ? run.snap : from, snap, still: land.still && (!nom || nom.still) && (!ide || ide.still), t: 0, spots: { a: run ? { ...run.named } : { ...(busy ? A.clear : A.spots) } }, named: {}, shapes: null, to(t) { M.t = t; M.shapes = { land: land.at(t), nom: nom ? nom.at(t) : null, ide: ide ? ide.at(t) : null }; const e = ease(clamp(t, 0, 1)); const mix = (p, q) => { const o = {}; for (const id of new Set([...Object.keys(p), ...Object.keys(q)])) { const x = p[id], y = q[id], av = x ? (x.a === undefined ? 1 : x.a) : 0; o[id] = x && y ? { ...y, x: x.x + (y.x - x.x) * e, y: x.y + (y.y - x.y) * e, fs: x.fs + (y.fs - x.fs) * e, lines: e < .5 ? x.lines : y.lines, a: av + (1 - av) * e } : x ? { ...x, a: av * Math.max(0, 1 - e * 1.6) } : { ...y, a: Math.max(0, e * 1.6 - .6) }; } return o; }; M.named = mix(M.spots.a, busy ? B.clear : B.spots); return M; } };
    return M.to(0);
  }

  const cache = new WeakMap();
  function geo(snap) { let g = cache.get(snap); if (!g) { g = geometry(snap); cache.set(snap, g); } return g; }
  // ---------- ideologies: the save names the one that leads in each system. Joined like land they make areas that lie over the countries,
  // with the same edges wherever a country stands behind one ideology. Worked out only when the map is asked to show them.
  function creedOf(snap, known) {
    const g = geo(snap), sig = known ? [...known].sort((a, b) => a - b).join(',') : ''; if (g.ide && g.ide.sig === sig) return g.ide.v;
    const S = snap.systems, at = s => (s.io !== undefined && (!known || s.o === null || known.has(s.o)) ? s.io : undefined); let v = null;
    if (S.some(s => at(s) !== undefined)) {
      const G = field(g.gap, g.half), rad = g.gap * 1.12, lane = g.gap * .66, free = g.gap * .62, sys = new Map(S.map(s => [s.id, s])), key = s => { const i = at(s); return i === undefined ? G.FREE : ix('i' + i); };
      for (const s of S) { const p = g.byId.get(s.id); G.seg(p.x, p.y, p.x, p.y, at(s) !== undefined || s.o !== null ? rad : free, key(s)); }
      for (const s of S) { const a = g.byId.get(s.id), i = at(s); for (const to of s.l) { if (to <= s.id) continue; const t = sys.get(to), b = g.byId.get(to); if (!t || !b || Math.hypot(a.x - b.x, a.y - b.y) >= g.gap * 5) continue; const j = at(t); if (i !== undefined ? j === i : j === undefined && s.o !== null && t.o === s.o) G.seg(a.x, a.y, b.x, b.y, lane, key(s)); } }
      const f = G.done(), t = trace(f); v = { f, regions: t.regions, pts: t.pts, shape: null };
    }
    g.ide = { sig, v }; return v;
  }

  const STAR = { sc_b: '#a9c4ff', sc_a: '#d5e0ff', sc_f: '#fbf3df', sc_g: '#ffe3a8', sc_k: '#ffc07e', sc_m: '#ff9a72', sc_m_giant: '#ff8464', sc_black_hole: '#8f7bd1', sc_neutron_star: '#b8f1f4', sc_pulsar: '#b8f1f4', sc_t: '#c98a94' };

  const GLOW = new Map(); // the light around a star of one colour
  function glow(col) { let c = GLOW.get(col); if (c) return c; c = sheet(64, 64); const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, col); q.addColorStop(.22, `color-mix(in srgb, ${col} 58%, transparent)`); q.addColorStop(.5, `color-mix(in srgb, ${col} 16%, transparent)`); q.addColorStop(1, `color-mix(in srgb, ${col} 0%, transparent)`); x.fillStyle = q; x.fillRect(0, 0, 64, 64); GLOW.set(col, c); return c; }

  function pathOf(loops) { const p = new Path2D(); for (const L of loops) { const n = L.length; const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let s = mid(L[n - 1], L[0]); p.moveTo(s[0], s[1]); for (let i = 0; i < n; i++) { const m = mid(L[i], L[(i + 1) % n]); p.quadraticCurveTo(L[i][0], L[i][1], m[0], m[1]); } p.closePath(); } return p; }

  function held(snap, g) { // occupied systems, one shape for each owner and holder; the shape stops halfway to systems that are not held
    if (g.held) return g.held; const m = new Map(); for (const s of snap.systems) { if (s.occ === undefined || s.o === null) continue; const p = g.byId.get(s.id); let near = 1e9; for (const t of snap.systems) { if (t === s || (t.occ === s.occ && t.o === s.o)) continue; const q = g.byId.get(t.id), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < near) near = d; }
      const r = Math.max(g.gap * .2, Math.min(g.gap * .72, near * .52)), k = `${s.o}>${s.occ}`, e = m.get(k) || m.set(k, { o: s.o, by: s.occ, n: 0, path: new Path2D(), x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }).get(k); e.n++; e.path.moveTo(p.x + r, p.y); e.path.arc(p.x, p.y, r, 0, 6.2832); e.x0 = Math.min(e.x0, p.x - r); e.y0 = Math.min(e.y0, p.y - r); e.x1 = Math.max(e.x1, p.x + r); e.y1 = Math.max(e.y1, p.y + r); }
    return (g.held = [...m.values()]);
  }

  const tint = (c, a) => { const v = parseInt(c.slice(1), 16); return `rgba(${v >> 16},${v >> 8 & 255},${v & 255},${a.toFixed(3)})`; }; // #rrggbb seen through
  // view: {cx, cy, k} centre in galaxy units and pixels per unit
  function drawMap(ctx, snap, pal, view, box, o) {
    o = o || {}; const g = geo(snap); const k = view.k; const px = v => v / k;
    ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip(); Sky.draw(ctx, g, view, box, o.ui || 1, o.sky);
    ctx.translate(box.x + box.w / 2, box.y + box.h / 2); ctx.scale(k, k); ctx.translate(-view.cx, -view.cy);
    if (o.ring) rimOf(ctx, g, k, o.ring);
    if (!g.paths) { g.paths = {}; for (const id in g.regions) g.paths[id] = pathOf(g.regions[id]); }
    const M = o.morph && o.morph.snap === snap ? o.morph : null, e = M ? ease(clamp(M.t, 0, 1)) : 1, was = M ? M.prev : null, who = id => snap.countries[id] || (was && was.countries[id]); if (M && o.palFrom && o.palFrom !== pal) pal = blend(o.palFrom, pal, e);
    const known = o.known; const unseen = id => known && !known.has(+id); const bare = id => { const c = who(id); return !!o.land && !!c && !c.major && !o.land({ k: Kind.of(c.type) }); }; // NPC land drops off the map with its kind
    const land = M ? M.shapes.land : { paths: g.paths, mask: g.mask || (g.mask = rim(g.pts, g.land)) }; const list = []; for (const id in land.paths) { const c = pal[id]; if (!c || bare(id)) continue; const hide = unseen(id); list.push({ id, p: land.paths[id], c, dim: o.focus != null && +id !== o.focus, hide, h: hide ? .61 : c.h, s: hide ? .08 : c.s, l: hide ? .3 : c.l }); }
    for (const q of list) { ctx.globalAlpha = q.dim ? .5 : 1; ctx.fillStyle = hsl(q.h, q.s * .92, q.l * .56, .64); ctx.fill(q.p, 'evenodd'); } ctx.globalAlpha = 1; if (!o.sky) Sky.shade(ctx, g);
    shine(ctx, land.mask, g, list.map(q => [q.p, hsl(q.h, q.s, Math.min(.66, q.l + .08), q.dim ? .2 : .42)]));
    ctx.lineJoin = 'round'; for (const q of list) { const w = Math.min(px(5) * (o.ui || 1), Math.max(px(+q.id === o.focus ? 3.2 : 2) * (o.ui || 1), g.gap * .05)); ctx.save(); ctx.clip(q.p, 'evenodd'); ctx.globalAlpha = q.dim ? .45 : 1; ctx.strokeStyle = 'rgba(6,7,9,.5)'; ctx.lineWidth = w * 3.2; ctx.stroke(q.p); ctx.strokeStyle = q.hide ? hsl(q.h, .1, .5, 1) : hsl(q.h, Math.min(.9, q.s * 1.1), clamp(q.l + .2, .52, .76), 1); ctx.lineWidth = w * 2; ctx.stroke(q.p); ctx.restore(); } ctx.globalAlpha = 1;
    // systems held by an enemy while the war goes on: stripes in the holder's colour over the owner's land
    if (o.occ !== false) for (const q of held(snap, g)) { const p = land.paths[q.o]; if (!p || bare(q.o) || unseen(q.o)) continue; const c = unseen(q.by) ? null : pal[q.by]; ctx.save(); ctx.globalAlpha = (o.focus != null && q.o !== o.focus && q.by !== o.focus ? .45 : 1) * e; ctx.clip(p, 'evenodd'); ctx.clip(q.path); ctx.fillStyle = 'rgba(6,7,9,.5)'; ctx.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0);
      const sp = Math.max(px(7.5) * (o.ui || 1), g.gap * .15), d = sp * Math.SQRT2; ctx.beginPath(); for (let t = Math.floor((q.x0 + q.y0) / d) * d; t < q.x1 + q.y1; t += d) { ctx.moveTo(t - q.y0, q.y0); ctx.lineTo(t - q.y1, q.y1); } ctx.lineWidth = sp * .46; ctx.lineCap = 'butt'; ctx.strokeStyle = c ? c.edge : '#8b95ab'; ctx.stroke(); ctx.restore(); }
    // where each ideology leads, in the ideology's colour over land that is all one grey then
    const creed = !o.creed ? null : M && M.shapes.ide ? M.shapes.ide : (c => c && (c.shape || (c.shape = { paths: Object.fromEntries(Object.entries(c.regions).map(([id, l]) => [id, pathOf(l)])), mask: rim(c.pts, c.f) })))(creedOf(snap, known));
    if (creed) { const l = Object.keys(creed.paths).map(id => [creed.paths[id], o.creed[id.slice(1)]]).filter(q => q[1]); for (const [p, c] of l) { ctx.fillStyle = hsl(c.h, c.s, Math.max(.4, c.l * .9), .44); ctx.fill(p, 'evenodd'); }
      shine(ctx, creed.mask, g, l.map(([p, c]) => [p, hsl(c.h, Math.min(1, c.s * 1.05), Math.min(.74, c.l + .14), .62)])); ctx.lineJoin = 'round'; const w = Math.min(px(4.4) * (o.ui || 1), Math.max(px(1.9) * (o.ui || 1), g.gap * .042)); for (const [p, c] of l) { ctx.strokeStyle = 'rgba(6,7,9,.5)'; ctx.lineWidth = w * 1.8; ctx.stroke(p); ctx.strokeStyle = c.edge; ctx.lineWidth = w; ctx.stroke(p); } }
    // the rough reach of nomadic empires, laid over whoever owns the land: thin colour, soft rim, dashed edge
    const nom = o.nomad === false ? null : M ? M.shapes.nom : g.nom && (g.nom.shape || (g.nom.shape = { paths: Object.fromEntries(Object.entries(g.nom.regions).map(([id, l]) => [id, pathOf(l)])), mask: rim(g.nom.pts, g.nom.f) }));
    const camps = nom ? Object.keys(nom.paths).filter(id => pal[id] && !unseen(id)) : []; if (camps.length) { const dim = id => (o.focus != null && +id !== o.focus ? .4 : 1); for (const id of camps) { const c = pal[id]; ctx.globalAlpha = dim(id); ctx.fillStyle = hsl(c.h, c.s, Math.max(.42, c.l), .17); ctx.fill(nom.paths[id], 'evenodd'); } ctx.globalAlpha = 1;
      shine(ctx, nom.mask, g, camps.map(id => { const c = pal[id]; return [nom.paths[id], hsl(c.h, Math.min(1, c.s * 1.1), Math.min(.76, c.l + .2), .5 * dim(id))]; })); const w = Math.min(px(4) * (o.ui || 1), Math.max(px(1.7) * (o.ui || 1), g.gap * .04)); ctx.lineCap = 'butt';
      for (const id of camps) { ctx.globalAlpha = dim(id); ctx.strokeStyle = 'rgba(6,7,9,.55)'; ctx.lineWidth = w * 1.9; ctx.stroke(nom.paths[id]); ctx.setLineDash([w * 3.4, w * 2.4]); ctx.strokeStyle = pal[id].edge; ctx.lineWidth = w; ctx.stroke(nom.paths[id]); ctx.setLineDash([]); } ctx.globalAlpha = 1; }
    // cosmic storms: a cloud over everything they cover, a clear rim, and the way they will take
    if (o.zones) for (const z of o.zones) { const x = -z.x, y = z.y, a = (z.dim ? .45 : 1) * e, u = o.ui || 1; ctx.save(); const c = ctx.createRadialGradient(x, y, 0, x, y, z.r); c.addColorStop(0, tint(z.col, .4 * a)); c.addColorStop(.7, tint(z.col, .24 * a)); c.addColorStop(1, tint(z.col, .12 * a)); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, z.r, 0, 6.2832); ctx.fill(); const w = Math.min(px(3) * u, Math.max(px(1.5) * u, g.gap * .035)); ctx.lineWidth = w * 2; ctx.strokeStyle = `rgba(6,7,9,${.5 * a})`; ctx.stroke(); ctx.lineWidth = w; ctx.strokeStyle = tint(z.col, .9 * a); ctx.stroke();
      if (z.way && z.way.length > 1) { ctx.setLineDash([w * 3, w * 2.4]); ctx.lineCap = 'butt'; ctx.beginPath(); z.way.forEach((p, i) => (i ? ctx.lineTo(-p[0], p[1]) : ctx.moveTo(x, y))); ctx.lineWidth = w * 1.2; ctx.strokeStyle = tint(z.col, .95 * a); ctx.stroke(); ctx.setLineDash([]); const q = z.way[z.way.length - 1]; ctx.fillStyle = tint(z.col, a); ctx.beginPath(); ctx.arc(-q[0], q[1], w * 1.9, 0, 6.2832); ctx.fill(); } ctx.restore(); }
    // hyperlanes
    ctx.lineWidth = Math.min(px(2.6) * (o.ui || 1), Math.max(px(.7) * (o.ui || 1), g.gap * .018)); ctx.lineCap = 'round';
    for (const own of [0, 1]) { ctx.beginPath(); for (const s of snap.systems) { const a = g.byId.get(s.id); for (const t of s.l) { if (t <= s.id) continue; const b = g.byId.get(t); if (!b) continue; const same = a.o !== null && a.o === b.o ? 1 : 0; if (same !== own) continue; ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); } } ctx.strokeStyle = own ? 'rgba(126,214,200,.4)' : 'rgba(150,176,176,.26)'; if (g.gap * k > 30 * (o.ui || 1)) ctx.setLineDash([px(6) * (o.ui || 1), px(4.5) * (o.ui || 1)]); ctx.stroke(); ctx.setLineDash([]); }
    // shortcuts: hyper relays follow lanes, wormholes jump
    if (o.gates) { ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(96,216,192,.85)'; ctx.lineWidth = Math.min(px(4.5) * (o.ui || 1), Math.max(px(2) * (o.ui || 1), g.gap * .04)); ctx.beginPath(); for (const s of snap.systems) for (const b of s.by || []) { if (b.t !== 'relay' || !b.k) continue; const a = g.byId.get(s.id); for (const t of b.k) { const q = g.byId.get(t); if (q && t > s.id) { ctx.moveTo(a.x, a.y); ctx.lineTo(q.x, q.y); } } } ctx.stroke();
      ctx.strokeStyle = 'rgba(190,164,245,.8)'; ctx.lineWidth = Math.min(px(3) * (o.ui || 1), Math.max(px(1.4) * (o.ui || 1), g.gap * .03)); ctx.setLineDash([px(6), px(5)]); ctx.beginPath(); for (const s of snap.systems) for (const b of s.by || []) { if (b.t !== 'wormhole' || !b.k) continue; const a = g.byId.get(s.id); for (const t of b.k) { const q = g.byId.get(t); if (!q || t < s.id) continue; const mx = (a.x + q.x) / 2 - (q.y - a.y) * .12, my = (a.y + q.y) / 2 + (q.x - a.x) * .12; ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, q.x, q.y); } } ctx.stroke(); ctx.setLineDash([]); }
    // stars
    const rs = Math.min(px(4.4) * (o.ui || 1), Math.max(px(1.05) * (o.ui || 1), g.gap * .034)), lit = Math.max(2.6, 5.4 - rs * k / (o.ui || 1) * .3);
    for (const s of snap.systems) { const p = g.byId.get(s.id); const r = s.sb === 'citadel' ? rs * 1.4 : rs, col = STAR[s.st] || '#e8ecf6'; if (o.sky !== 'plain') { ctx.globalAlpha = s.o === null ? .55 : .85; ctx.drawImage(glow(col), p.x - r * lit, p.y - r * lit, 2 * r * lit, 2 * r * lit); } ctx.fillStyle = col; ctx.globalAlpha = s.o === null ? .72 : 1; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832); ctx.fill(); }
    ctx.globalAlpha = 1;
    // systems that changed hands
    if (o.changed && o.changed.size) { ctx.globalAlpha = Math.max(0, e * 2 - 1); ctx.lineWidth = Math.min(px(3) * (o.ui || 1), Math.max(px(1.6) * (o.ui || 1), g.gap * .05)); for (const [id, kind] of o.changed) { const p = g.byId.get(id); if (!p) continue; ctx.strokeStyle = kind === 'war' ? INK.alert : INK.brass; ctx.beginPath(); ctx.arc(p.x, p.y, Math.min(px(30), g.gap * .3), 0, 6.2832); ctx.stroke(); } }
    ctx.restore();
    // ---- screen-space layer: capitals, fleets, labels
    const X = x => box.x + box.w / 2 + (x - view.cx) * k, Y = y => box.y + box.h / 2 + (y - view.cy) * k; const ui = o.ui || 1;
    ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
    for (const id in g.regions) { const c = snap.countries[id]; if (!c || c.cap === null || unseen(id) || !c.major || e < .5) continue; const p = g.byId.get(c.cap); if (!p || p.o !== +id) continue; const r = Math.min(11 * ui, Math.max(4.2 * ui, g.gap * k * .15)); star4(ctx, X(p.x), Y(p.y), r * 1.25, INK.text, INK.bg); }
    const zoom = k * g.R * 2.2 / Math.min(box.w, box.h), quiet = (o.ids ? .5 : 1) * (o.detail || o.fleets ? (zoom < 1.5 ? .92 : zoom < 2.6 ? .5 : .28) : zoom > 2.2 ? .55 : 1); // names step back when details matter, and behind the systems' numbers
    if (o.route) drawRoute(ctx, g, X, Y, k, ui, o.route, false);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const place = (spots, owners, of) => { const taken = [], out = []; for (const id of Object.keys(spots).sort((a, b) => spots[b].fs - spots[a].fs)) {
      const c = of(id); if (!c || bare(id)) continue; const s = spots[id]; const hide = unseen(id); if (s.a !== undefined && s.a < .02) continue;
      let fs = Math.min(s.fs * k * .82, box.h * .062); const min = (o.minLabel || 11) * ui; const n = owners.get(+id) || 0;
      if (fs < min) { if (!c.major && n < 2 && k * g.gap < 26) continue; fs = min; }
      const lines = hide ? ['미확인'] : s.lines; ctx.font = `700 ${fs.toFixed(1)}px ${SERIF}`; const lh = fs * 1.14;
      const tw = Math.max(...lines.map(t => ctx.measureText(t).width)) / 2, th = lh * lines.length / 2; const bb = [X(s.x) - tw, Y(s.y) - th, X(s.x) + tw, Y(s.y) + th];
      if (taken.some(q => bb[0] < q[2] && bb[2] > q[0] && bb[1] < q[3] && bb[3] > q[1])) continue; taken.push(bb); out.push({ id, c, s, fs, lh, lines, hide }); } return { taken, out }; };
    const busy = !!(o.fleets || o.detail), names = place(M ? M.named : busy ? g.clear : g.spots, g.owners, who); const write = () => { for (const { id, c, s, fs, lh, lines, hide } of names.out) {
      ctx.font = `700 ${fs.toFixed(1)}px ${SERIF}`; const y0 = Y(s.y) - lh * (lines.length - 1) / 2; ctx.globalAlpha = (o.focus != null && +id !== o.focus ? .6 : (hide ? .55 : .96)) * quiet * (s.a === undefined ? 1 : s.a); ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2.4 * ui, fs * .16); ctx.strokeStyle = 'rgba(6,7,9,.62)'; ctx.fillStyle = c.player ? '#fff6dc' : INK.text;
      lines.forEach((t, i) => { ctx.strokeText(t, X(s.x), y0 + i * lh); ctx.fillText(t, X(s.x), y0 + i * lh); });
    } ctx.globalAlpha = 1; };
    // what sits on the map belongs to one date: the old one steps out before the new one comes in
    // With the whole galaxy in view the names come first: signs go under them, fleets and their numbers move aside. Close up the names step back and every box on the map keeps clear of the others.
    const on = was && e < .5 ? was : snap, og = on === snap ? g : geo(on), seen = M ? Math.abs(e * 2 - 1) : 1, far = zoom < 1.5, there = seen > .03, full = far ? names.taken.map(q => [q[0], q[1], q[2], q[3], 1]) : [], show = f => { ctx.globalAlpha = seen; f(); ctx.globalAlpha = 1; }; let npc = [];
    if (o.route) for (const q of o.route.main) { const p = g.byId.get(q.id), r = p && stopSize(o.route, q, g, k, ui); if (r) full.push([X(p.x) - r, Y(p.y) - r, X(p.x) + r, Y(p.y) + r, 1]); }
    const pins = []; if (o.memo) for (const [id, q] of o.memo) { const p = g.byId.get(id); if (!p) continue; const x = X(p.x), y = Y(p.y); if (x < box.x - 20 || x > box.x + box.w + 20 || y < box.y - 10 || y > box.y + box.h + 40) continue; const r = Math.max(5.2, Math.min(8, g.gap * k * .19)) * ui, stop = o.route && o.route.main.find(w => w.id === id), y0 = y - Math.max(2.5 * ui, stop ? stopSize(o.route, stop, g, k, ui) : 0); pins.push([x, y0, r, q.s]); full.push([x - r, y0 - r * 2.7, x + r, y0, 1.5]); }
    const signs = () => show(() => { if (o.detail) drawSigns(ctx, on, og, X, Y, k, ui, o, box, zoom, full); if (o.npc) npc = drawNpc(ctx, on, og, X, Y, k, ui, o, box, full); });
    if (there && far) signs(); write(); if (there && camps.length) { if (og.nom) nomadNames(ctx, who, pal, og, camps, M ? place(busy ? og.clear : og.spots, og.owners, id => on.countries[id]).taken : names.taken, X, Y, k, ui, o, box, quiet, seen, far ? full : []); show(() => drawArks(ctx, on, pal, og, camps, X, Y, k, ui, o)); } if (there && !far) signs();
    if (there && o.fleets) show(() => drawFleets(ctx, on, pal, og, X, Y, k, ui, o, o.detail && far, box, full)); if (there && o.detail) show(() => drawLabels(ctx, on, pal, og, X, Y, k, ui, o, box, zoom, full)); if (there && npc.length) show(() => npcNames(ctx, npc, og, k, ui, full));
    if (o.route) drawRoute(ctx, g, X, Y, k, ui, o.route, true); for (const q of pins) pin(ctx, ...q, ui);
    if (o.axes) axes(ctx, view, box, k, ui); if (o.ids) numbers(ctx, snap, g, X, Y, k, ui, box, o.ids);
    // the name of a storm on its rim, on the side where it hides the least
    if (o.zones) for (const z of o.zones) { const fs = Math.max(11.5, Math.min(14.5, g.gap * k * .3)) * ui, x = X(-z.x), y = Y(z.y), R = z.r * k; if (R < 9 * ui) continue; ctx.save(); ctx.font = `600 ${fs.toFixed(1)}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(z.n).width / 2, at = [y + R + fs * .9, y - R - fs * .8, y].map((v, i) => [v, over([...full, ...names.taken.map(q => [q[0], q[1], q[2], q[3], 1])], x - w, v - fs * .6, x + w, v + fs * .6) + i]).sort((a, b) => a[1] - b[1])[0][0]; full.push([x - w, at - fs * .6, x + w, at + fs * .6, 1]); ctx.globalAlpha = (z.dim ? .6 : 1) * e; ctx.lineJoin = 'round'; ctx.lineWidth = fs * .28; ctx.strokeStyle = 'rgba(6,7,9,.88)'; ctx.strokeText(z.n, x, at); ctx.fillStyle = `color-mix(in srgb, ${z.col} 55%, #fff)`; ctx.fillText(z.n, x, at); ctx.restore(); }
    // spots a tab asks for (battle sites, worlds to settle, chokepoints): a filled circle, with a count when there is more than one
    if (o.spots) for (const [id, col, n] of o.spots) { const p = g.byId.get(id); if (!p) continue; const x = X(p.x), y = Y(p.y); if (x < box.x - 20 || x > box.x + box.w + 20 || y < box.y - 20 || y > box.y + box.h + 20) continue; const r = Math.max(6, Math.min(10.5, g.gap * k * .24)) * ui * (n > 1 ? 1.25 : .8);
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = col; ctx.strokeStyle = 'rgba(6,7,9,.92)'; ctx.lineWidth = 2.4 * ui; ctx.stroke(); ctx.fill(); if (n > 1) { ctx.fillStyle = '#10131c'; ctx.font = `700 ${(r * (n > 99 ? .86 : n > 9 ? 1.02 : 1.2)).toFixed(1)}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y + r * .07); } ctx.restore(); }
    if (o.pick != null) { const p = g.byId.get(o.pick); if (p) { const r = Math.min(24 * ui, Math.max(11 * ui, g.gap * k * .3)); ctx.strokeStyle = INK.text; ctx.lineWidth = 2 * ui; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), r, a - .42, a + .42); ctx.stroke(); } } }
    ctx.restore(); if (o.ring && !o.ring.bare) dial(ctx, snap, view, box, o.ring);
  }

  // the part of the rim that moves with the date; drawn last, so that a turn of it needs no new map underneath
  function dial(ctx, snap, view, box, r) { const g = geo(snap), k = view.k; ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip(); ctx.translate(box.x + box.w / 2, box.y + box.h / 2); ctx.scale(k, k); ctx.translate(-view.cx, -view.cy); hand(ctx, g, r); ctx.restore(); }

  // the border glow: every shape filled with its bright tone on a spare sheet, then cut down by the soft mask
  let spare = null;
  function shine(ctx, mask, g, l) {
    const w = ctx.canvas.width, h = ctx.canvas.height; if (!l.length) return; if (!spare || spare.width !== w || spare.height !== h) spare = sheet(w, h); const c = spare.getContext('2d'), st = 2 * g.half / (N - 1);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); c.setTransform(ctx.getTransform()); for (const [p, col] of l) { c.fillStyle = col; c.fill(p, 'evenodd'); }
    c.globalCompositeOperation = 'destination-in'; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(mask, -g.half - st / 2, -g.half - st / 2, N * st, N * st); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(spare, 0, 0); ctx.restore();
  }
  function blend(a, b, t) { if (t >= 1) return b; if (t <= 0) return a; const o = {}; for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) { const p = a[id], q = b[id]; if (!p || !q || (p.h === q.h && p.s === q.s && p.l === q.l && p.edge === q.edge)) { o[id] = q || p; continue; } let d = q.h - p.h; if (d > .5) d -= 1; if (d < -.5) d += 1; const m = (x, y) => x + (y - x) * t; o[id] = { h: (p.h + d * t + 1) % 1, s: m(p.s, q.s), l: m(p.l, q.l), edge: `color-mix(in srgb, ${q.edge} ${(t * 100).toFixed(1)}%, ${p.edge})`, swatch: q.swatch }; } return o; }

  // names of nomadic empires try several places, since their land lies over somebody else's name
  function nomadNames(ctx, who, pal, g, camps, taken, X, Y, k, ui, o, box, quiet, seen, full) {
    const marks = o.fleets || o.detail ? g.marks.map(q => [X(q.x0), Y(q.y0), X(q.x1), Y(q.y1), q.w * 3]) : [];
    for (const id of camps) { const s = g.nom.spots[id], c = who(id); if (!s || !c) continue; let fs = Math.min(Math.max(s.fs * k * .7, 11.5 * ui), box.h * .03, 24 * ui); const tries = [[s.x, s.y]]; for (const [x, y] of s.alt || []) for (const d of [1, -1]) tries.push([x, y + d * g.gap * .62]);
      for (const line of s.lines.length > 1 ? [s.lines, [s.lines.join(' ')]] : [s.lines]) { ctx.font = `700 ${fs.toFixed(1)}px ${SERIF}`; const lh = fs * 1.14, tw = Math.max(...line.map(t => ctx.measureText(t).width)) / 2 + 2, th = lh * line.length / 2; let at = null, low = 1e9; for (const [gx, gy] of tries) { const x = X(gx), y = Y(gy); if (taken.some(q => x - tw < q[2] && x + tw > q[0] && y - th < q[3] && y + th > q[1])) continue; const v = over(marks, x - tw, y - th, x + tw, y + th); if (v < low - 20) { low = v; at = [x, y]; } if (v < 1) break; } if (!at) continue; taken.push([at[0] - tw, at[1] - th, at[0] + tw, at[1] + th]); full.push([at[0] - tw, at[1] - th, at[0] + tw, at[1] + th, 1]);
        ctx.globalAlpha = (o.focus != null && +id !== o.focus ? .6 : .96) * Math.max(.6, quiet) * seen; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2.8 * ui, fs * .2); ctx.strokeStyle = 'rgba(6,7,9,.78)'; ctx.fillStyle = c.player ? '#fff6dc' : pal[id].edge; line.forEach((t, i) => { const y = at[1] + (i - (line.length - 1) / 2) * lh; ctx.strokeText(t, at[0], y); ctx.fillText(t, at[0], y); }); break; } }
    ctx.globalAlpha = 1;
  }
  function hull(ctx, x, y, r, col, ui) { ctx.beginPath(); ctx.moveTo(x - r * 1.5, y); ctx.lineTo(x - r * .75, y - r * .72); ctx.lineTo(x + r * .95, y - r * .72); ctx.lineTo(x + r * 1.7, y); ctx.lineTo(x + r * .95, y + r * .72); ctx.lineTo(x - r * .75, y + r * .72); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 2.4 * ui; ctx.strokeStyle = 'rgba(6,7,9,.92)'; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); }
  function drawArks(ctx, snap, pal, g, camps, X, Y, k, ui, o) { // waystations as rings around their star, arkships as hulls
    const pg = g.gap * k / ui; if (g.nom && pg >= 13) for (const id of camps) { const l = g.nom.camps.get(+id); if (!l) continue; ctx.strokeStyle = pal[id].edge; ctx.lineWidth = Math.max(1.3, Math.min(2.4, pg * .05)) * ui; const r = Math.max(3.4, Math.min(9, pg * .15)) * ui; for (const q of l) { const p = g.byId.get(q); ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), r, 0, 6.2832); ctx.stroke(); } }
    const r = Math.max(4.6, Math.min(9, pg * .15)) * ui; for (const id of camps) { const c = snap.countries[id], n = new Map(); for (const [sys, , , main] of (c && c.arks) || []) { if (!main && pg < 11) continue; const p = g.byId.get(sys); if (!p) continue; const i = n.get(sys) || 0; n.set(sys, i + 1); const x = X(p.x), y = Y(p.y) + r * 2 + i * r * 1.9, z = main ? r * 1.2 : r * .85; hull(ctx, x, y, z, pal[id].edge, ui); if (main) star4(ctx, x, y, z * .62, '#fff6dc', 'rgba(6,7,9,.9)'); } }
  }

  // system names, colonies, inhibitors and gates; more appears as the map is zoomed in
  const SIDE = { me: '#60d8c0', ally: '#82b6ff', war: '#ee7565', other: '#d2cbb8' };
  const EDGE = { me: '#3fb8a2', ally: '#4f86d9', war: '#cf4a3c', other: '#7a725f' };
  function noEntry(ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = 'rgba(6,7,9,.92)'; ctx.fill(); ctx.lineWidth = Math.max(1.3, r * .3); ctx.strokeStyle = col; ctx.stroke(); ctx.fillStyle = col; ctx.fillRect(x - r * .52, y - r * .17, r * 1.04, r * .34); }
  function gate(ctx, x, y, r, col, on) { ctx.lineWidth = Math.max(1.3, r * .32); ctx.strokeStyle = 'rgba(6,7,9,.9)'; ctx.beginPath(); ctx.arc(x, y, r + 1, 0, 6.2832); ctx.stroke(); ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke(); if (on) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r * .38, 0, 6.2832); ctx.fill(); } }
  const over = (l, a, b, c, d) => { let v = 0; for (const q of l) { const w = Math.min(c, q[2]) - Math.max(a, q[0]); if (w <= 0) continue; const h = Math.min(d, q[3]) - Math.max(b, q[1]); if (h > 0) v += w * h * (q[4] || .5); } return v; }; // how much of what is already there a box would cover
  function drawSigns(ctx, snap, g, X, Y, k, ui, o, box, zoom, full) {
    const pg = g.gap * k / ui, d = o.detail, big = Math.max(4.2, Math.min(8.5, pg * .15)) * ui * (zoom < 1.5 ? .8 : 1); if (pg < 9) return; const seen = id => !o.known || id === null || o.known.has(id);
    for (const s of snap.systems) { const p = g.byId.get(s.id), x = X(p.x), y = Y(p.y); if (x < box.x - 40 || x > box.x + box.w + 40 || y < box.y - 40 || y > box.y + box.h + 40) continue; const out = big * 1.5 + (o.memo && o.memo.has(s.id) ? 5 * ui : 0), put = (cx, r) => { full.push([cx - r, y - big * 1.3 - r, cx + r, y - big * 1.3 + r, .5]); };
      if (d.gates && s.by) { const b = s.by.find(q => q.t !== 'relay'); if (b) { gate(ctx, x + out, y - big * 1.3, big * .8, b.t === 'wormhole' ? '#bea4f5' : '#86d6de', b.a); put(x + out, big); } }
      if (d.inh && s.inh && s.inh.some(seen)) { const side = s.inh.map(q => o.side ? o.side(q) : 'other').sort((a, b) => ['war', 'me', 'ally', 'other'].indexOf(a) - ['war', 'me', 'ally', 'other'].indexOf(b))[0]; noEntry(ctx, x - out, y - big * 1.3, big, SIDE[side]); put(x - out, big); } }
  }
  // how far a line of text really reaches above and below its baseline: a font's own line box leaves more air under the letters than over them, so plates are measured by the ink. Latin tails count by half, or a single g would push the whole word up
  const INKED = new Map(), WIDE = /[\u1100-\u11ff\u3040-\u30ff\u3130-\u318f\u3400-\u9fff\uac00-\ud7af]/;
  function reach(ctx, t, m) { if (WIDE.test(t)) return { a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent }; let v = INKED.get(ctx.font); if (!v) { if (INKED.size > 200) INKED.clear(); v = { a: ctx.measureText('H').actualBoundingBoxAscent, d: ctx.measureText('gp').actualBoundingBoxDescent * .5 }; INKED.set(ctx.font, v); } return v; }
  function drawLabels(ctx, snap, pal, g, X, Y, k, ui, o, box, zoom, full) {
    const pg = g.gap * k / ui, d = o.detail; if (!d.names || pg < 20 || zoom < 1.5) return; const cols = new Map(); for (const c of snap.colonies || []) { const l = cols.get(c.sys) || []; l.push(c); cols.set(c.sys, l); }
    const on = (x, y, m) => x > box.x - m && x < box.x + box.w + m && y > box.y - m && y < box.y + box.h + m; const seen = id => !o.known || id === null || o.known.has(id);
    const stops = new Map(); if (o.route) for (const q of o.route.main) { const r = stopSize(o.route, q, g, k, ui); if (r) stops.set(q.id, r); } const list = []; for (const s of snap.systems) { const p = g.byId.get(s.id), x = X(p.x), y = Y(p.y); if (!on(x, y, 80)) continue; const cl = seen(s.o) ? cols.get(s.id) || [] : []; list.push({ s, x, y, cl, w: (o.pick === s.id ? 9 : 0) + (stops.has(s.id) ? 6 : 0) + (o.memo && o.memo.has(s.id) ? 5 : 0) + (cl.length ? 3 + cl.length * .2 : 0) + (s.sb === 'citadel' ? 1 : 0) + (s.o !== null ? .3 : 0) }); }
    list.sort((a, b) => b.w - a.w); const free = (a, b, c, e) => !full.some(q => a < q[2] && c > q[0] && b < q[3] && e > q[1]); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    const fs = Math.max(10.5, Math.min(14, pg * .24)) * ui, sf = Math.max(10.5, fs * .86);
    for (const { s, x, y, cl, w } of list) {
      if ((pg < 34 || zoom < 2) && w < 3) break; const rows = [[s.n, `600 ${fs.toFixed(1)}px ${SANS}`, INK.text]]; const own = o.memo && pg >= 34 && o.memo.get(s.id), said = own ? own.t.trim().split('\n')[0].trim() : ''; if (said) rows.push([said.length > 22 ? said.slice(0, 21) + '…' : said, `500 ${sf.toFixed(1)}px ${SANS}`, '#ffd24d']);
      if (pg >= 74) for (const c of [...cl].sort((a, b) => b.pop - a.pop).slice(0, 3)) rows.push([`${c.n}${c.des ? ` ${c.des}` : ''}`, `400 ${sf.toFixed(1)}px ${SANS}`, c.ctl !== undefined ? '#f0a392' : '#d2cbb8']);
      const plate = cl.length > 0 || s.sb === 'citadel', pad = (plate ? 6.5 : 2) * ui, gap = fs * .36; for (const r of rows) { ctx.font = r[1]; const m = ctx.measureText(r[0]), v = reach(ctx, r[0], m); r.up = v.a; r.tall = v.a + v.d; r.off = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2; r.wd = m.actualBoundingBoxLeft + m.actualBoundingBoxRight; }
      const dots = cl.length && pg >= 34 && pg < 74 ? Math.min(cl.length, 6) : 0, off = Math.max(Math.min(11 * ui, Math.max(5 * ui, g.gap * k * .11)), stops.has(s.id) ? stops.get(s.id) + 1.5 * ui : 0), over = o.memo && o.memo.has(s.id) ? 24 * ui : s.inh || s.by ? 9 * ui : 0;
      // below the star, straight or moved a little to one side, then above it, then beside it; where nothing is free the name goes alone, without its worlds
      const seats = n => { const list = rows.slice(0, n), w2 = Math.max(dots ? dots * 9 * ui : 0, ...list.map(r => r.wd)) + 2 * pad, h = list.reduce((a, r) => a + r.tall + gap, 2 * pad - gap) + (dots ? gap + 6 * ui : 0), at = [[x - w2 / 2, y + off]]; if (w >= 3) { for (const v of [y + off, y - off - h - over]) at.push([x - w2 / 2, v], [x - w2 * .32, v], [x - w2 * .68, v], [x - w2 * .18, v], [x - w2 * .82, v]); at.push([x + off + 4 * ui, y - h / 2], [x - off - 4 * ui - w2 - over, y - h / 2]); } const q = at.find(([a, b]) => free(a, b, a + w2, b + h)); return q ? { n, x: q[0], y: q[1], w: w2, h } : null; };
      const seat = seats(rows.length) || (rows.length > 1 && w >= 3 ? seats(1) : null); if (!seat) continue; full.push([seat.x, seat.y, seat.x + seat.w, seat.y + seat.h]);
      if (plate) { ctx.beginPath(); ctx.rect(seat.x, seat.y, seat.w, seat.h); ctx.fillStyle = 'rgba(12,12,11,.84)'; ctx.fill(); ctx.lineWidth = 1.2 * ui; ctx.strokeStyle = seen(s.o) && s.o !== null && o.side ? EDGE[o.side(s.o)] : EDGE.other; ctx.stroke(); }
      const mx = seat.x + seat.w / 2; let yy = seat.y + pad; for (const r of rows.slice(0, seat.n)) { ctx.font = r[1]; ctx.strokeStyle = 'rgba(6,7,9,.85)'; ctx.lineWidth = 3 * ui; ctx.strokeText(r[0], mx + r.off, yy + r.up); ctx.fillStyle = r[2]; ctx.fillText(r[0], mx + r.off, yy + r.up); yy += r.tall + gap; }
      if (dots) for (let i = 0; i < dots; i++) { const dx = mx + (i - (dots - 1) / 2) * 9 * ui; ctx.beginPath(); ctx.arc(dx, yy + 3 * ui, 3 * ui, 0, 6.2832); ctx.fillStyle = cl[i].ctl !== undefined ? INK.alert : pal[cl[i].c] ? pal[cl[i].c].edge : INK.text; ctx.strokeStyle = 'rgba(6,7,9,.85)'; ctx.lineWidth = 2 * ui; ctx.stroke(); ctx.fill(); }
    }
    ctx.textBaseline = 'middle';
  }

  // a way in: lines go under the names, numbered stops go on top; a stop keeps its circle clear of names and fleets
  const stopRad = (g, k, ui) => Math.max(8.5, Math.min(12, g.gap * k * .22)) * ui;
  const stopSize = (r, q, g, k, ui) => q === r.main[r.main.length - 1] ? stopRad(g, k, ui) * 1.55 + 2.2 * ui : q.stop ? stopRad(g, k, ui) + 1.5 * ui : q === r.main[0] ? stopRad(g, k, ui) * .62 + 1.5 * ui : 0;
  function drawRoute(ctx, g, X, Y, k, ui, r, top) {
    const at = q => { const p = g.byId.get(q.id); return p ? [X(p.x), Y(p.y)] : null; }; const w = Math.max(2.6, Math.min(5.5, g.gap * k * .1)) * ui; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (!top) { const trace = path => { ctx.beginPath(); path.forEach((q, i) => { const b = at(q); if (!b) return; if (!i) { ctx.moveTo(b[0], b[1]); return; } const a = at(path[i - 1]); if (!a) return; if (q.via && q.via !== 'lane') ctx.quadraticCurveTo((a[0] + b[0]) / 2 - (b[1] - a[1]) * .14, (a[1] + b[1]) / 2 + (b[0] - a[0]) * .14, b[0], b[1]); else ctx.lineTo(b[0], b[1]); }); };
      if (r.alt) { trace(r.alt); ctx.strokeStyle = 'rgba(6,7,9,.8)'; ctx.lineWidth = w * 1.1; ctx.stroke(); ctx.setLineDash([w * .2, w * 1.9]); ctx.strokeStyle = 'rgba(236,231,218,.85)'; ctx.lineWidth = w * .7; ctx.stroke(); ctx.setLineDash([]); }
      trace(r.main); ctx.strokeStyle = 'rgba(6,7,9,.9)'; ctx.lineWidth = w * 2; ctx.stroke(); ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = w; ctx.stroke(); ctx.restore(); return; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const rad = stopRad(g, k, ui); const a = at(r.main[0]), z = r.main[r.main.length - 1]; if (a) { ctx.beginPath(); ctx.arc(a[0], a[1], rad * .62, 0, 6.2832); ctx.fillStyle = '#ffd98a'; ctx.strokeStyle = 'rgba(6,7,9,.9)'; ctx.lineWidth = 2.5 * ui; ctx.stroke(); ctx.fill(); }
    for (const q of r.main) { const b = at(q); if (!b || (!q.stop && q !== z)) continue; if (q === z) { ctx.beginPath(); ctx.arc(b[0], b[1], rad * 1.55, 0, 6.2832); ctx.lineWidth = 4.5 * ui; ctx.strokeStyle = 'rgba(6,7,9,.9)'; ctx.stroke(); ctx.lineWidth = 2.2 * ui; ctx.strokeStyle = '#ffd98a'; ctx.stroke(); } ctx.beginPath(); ctx.arc(b[0], b[1], rad, 0, 6.2832); ctx.fillStyle = q.stop ? INK.alert : '#ffd98a'; ctx.strokeStyle = 'rgba(6,7,9,.9)'; ctx.lineWidth = 2.5 * ui; ctx.stroke(); ctx.fill(); if (q.stop) { ctx.fillStyle = '#1a0f0a'; ctx.font = `700 ${(rad * 1.3).toFixed(1)}px ${SANS}`; ctx.fillText(q.k, b[0], b[1] + rad * .06); } }
    ctx.restore();
  }

  // the player's own marks: a gold star, or a pin where only a note was left
  function pin(ctx, x, y, r, star, ui) {
    ctx.beginPath(); if (star) { const cy = y - r * 1.35, R = r * 1.3; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? R * .46 : R; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, cy + Math.sin(a) * q); } } else { const h = r * .86, cy = y - r * 1.75; ctx.moveTo(x, y); ctx.lineTo(x - h * .86, cy + h * .5); ctx.arc(x, cy, h, Math.PI * .83, Math.PI * 2.17); } ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = 2.6 * ui; ctx.strokeStyle = 'rgba(6,7,9,.95)'; ctx.stroke(); ctx.fillStyle = '#ffd24d'; ctx.fill(); if (!star) { ctx.beginPath(); ctx.arc(x, y - r * 1.75, r * .32, 0, 6.2832); ctx.fillStyle = '#060709'; ctx.fill(); }
  }
  function star4(ctx, x, y, r, fill, line) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * .38 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.lineWidth = Math.max(1.5, r * .3); ctx.strokeStyle = line; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = fill; ctx.fill(); }

  function drawFleets(ctx, snap, pal, g, X, Y, k, ui, o, few, box, full) { // each marker takes the first free corner of its system; where every corner is taken the number gets a plate of its own
    const pg = g.gap * k / ui, list = camped(snap).filter(e => (o.focus == null || e.c === o.focus) && (!o.known || o.known.has(e.c))).slice(0, few && o.focus == null ? LEAD : pg >= 34 ? 400 : o.focus != null ? 60 : 45);
    const sz = Math.min(9.5 * ui, Math.max(5 * ui, g.gap * k * .16)), fs = Math.max(10 * ui, sz * 1.25); ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.font = `600 ${fs.toFixed(1)}px ${SANS}`;
    for (const e of list) { const p = g.byId.get(e.sys); if (!p) continue; const px = X(p.x), py = Y(p.y); if (px < box.x - 60 || px > box.x + box.w + 60 || py < box.y - 40 || py > box.y + box.h + 40) continue; const t = compact(e.mp), tw = ctx.measureText(t).width; let best = null;
      for (const [dx, dy, d] of SEATS) { const x = px + dx * sz, y = py + dy * sz, x0 = d > 0 ? x - sz : x - sz * 1.3 - tw, x1 = d > 0 ? x + sz * 1.3 + tw : x + sz, v = over(full, x0, y - sz, x1, y + sz * .85); if (!best || v < best.v - 1) best = { v, x, y, d, x0, x1 }; if (v < 1) break; }
      const { x, y, d, x0, x1, v } = best; full.push([x0, y - sz, x1, y + sz * .85, 1]); if (v >= 6 * ui * ui) { ctx.fillStyle = 'rgba(6,7,9,.82)'; const p = 4 * ui, h = Math.max(sz * 1.75, fs * .8), at = [x0 + (d > 0 ? sz * .15 : 0) - p, y - sz * .125 - h / 2 - p, x1 - x0 - sz * .15 + 2 * p, h + 2 * p]; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(...at, 3 * ui); else ctx.rect(...at); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(x, y - sz); ctx.lineTo(x + sz * .85, y + sz * .75); ctx.lineTo(x, y + sz * .3); ctx.lineTo(x - sz * .85, y + sz * .75); ctx.closePath(); ctx.fillStyle = pal[e.c] ? pal[e.c].edge : INK.text; ctx.strokeStyle = 'rgba(6,7,9,.85)'; ctx.lineWidth = 2 * ui; ctx.stroke(); ctx.fill();
      ctx.textAlign = d > 0 ? 'left' : 'right'; ctx.strokeText(t, x + d * sz * 1.3, y); ctx.fillStyle = INK.text; ctx.fillText(t, x + d * sz * 1.3, y); }
  }
  // corners of a system a fleet marker may take, in marker sizes: right and up first, then a second row, left, below
  const SEATS = [[.9, -1.3, 1], [.9, -3.5, 1], [-.9, -1.3, -1], [.9, 1.5, 1], [-.9, 1.5, -1], [-.9, -3.5, -1], [.9, 3.7, 1], [2.6, .1, 1], [-2.6, .1, -1]];

  // enclaves, pirates and the like: a diamond to the lower right of the system, named once there is room
  const NPC = { enclave: '#8fd8c4', merc: '#e6c07a', pirate: '#e8836f', crisis: '#ff6b6b', guardian: '#d7a6ff', fauna: '#a9c98a', primitive: '#b9c3d8', civil: '#8fb2e6', other: '#b9c3d8' };
  function diamond(ctx, x, y, r, col, ui) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.lineWidth = 2 * ui; ctx.strokeStyle = 'rgba(6,7,9,.9)'; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); }
  function drawNpc(ctx, snap, g, X, Y, k, ui, o, box, full) {
    const pg = g.gap * k / ui, r = Math.max(3.4, Math.min(6.5, pg * .13)) * ui, n = new Map(), out = [];
    for (const q of Kind.npcs(snap)) { if (!o.npc(q) || (o.known && !o.known.has(q.id))) continue; for (const id of q.sys) { const p = g.byId.get(id); if (!p) continue; const i = n.get(id) || 0; n.set(id, i + 1); if (pg < 34 && i) continue; const x = X(p.x) + r * 1.9, y = Y(p.y) + r * .4 + i * r * 2.6; if (x < box.x - 90 || x > box.x + box.w + 20 || y < box.y - 20 || y > box.y + box.h + 20) continue; diamond(ctx, x, y, r, NPC[q.k], ui); full.push([x - r, y - r, x + r, y + r, .5]); if (i < 4) out.push([x, y, r, q]); } }
    return out;
  }
  function npcNames(ctx, l, g, k, ui, full) { // a name is enough here: strength stays in the system card and the NPC list
    const pg = g.gap * k / ui; if (pg < 58) return; const fs = Math.max(10.5, Math.min(12.5, pg * .2)) * ui; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.font = `600 ${fs}px ${SANS}`;
    for (const [x, y, r, q] of l) { const w = ctx.measureText(q.name).width, d = [1, -1].find(d => { const a = x + d * r * 1.6; return over(full, d > 0 ? a : a - w, y - fs * .55, d > 0 ? a + w : a, y + fs * .55) < 4 * ui * ui; }); if (!d) continue; const a = x + d * r * 1.6; full.push([d > 0 ? a : a - w, y - fs * .55, d > 0 ? a + w : a, y + fs * .55, 1]); ctx.textAlign = d > 0 ? 'left' : 'right'; ctx.lineWidth = 3 * ui; ctx.strokeStyle = 'rgba(6,7,9,.88)'; ctx.strokeText(q.name, a, y); ctx.fillStyle = NPC[q.k]; ctx.fillText(q.name, a, y); }
  }

  // engraved rim: one full turn = the campaign's recorded span; filled arc = the date being shown
  const rimAt = (g, r) => { const span = Math.max(1, r.to - r.from); return { R0: g.R + g.gap * 1.75, w: g.gap * .42, span, A: v => -Math.PI / 2 + (v - r.from) / span * .97 * Math.PI * 2 }; };
  function rimOf(ctx, g, k, r) {
    const { R0, w, span, A } = rimAt(g, r), { from, to } = r;
    ctx.save(); ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(184,165,120,.34)'; ctx.lineWidth = Math.max(1 / k, g.gap * .03);
    for (const q of [R0, R0 + w]) { ctx.beginPath(); ctx.arc(0, 0, q, 0, 6.2832); ctx.stroke(); }
    const stepY = span > 240 ? 20 : span > 80 ? 10 : span > 30 ? 5 : 1; ctx.beginPath(); for (let y = Math.ceil(from / stepY) * stepY; y <= to; y += stepY) { const a = A(y); ctx.moveTo(Math.cos(a) * R0, Math.sin(a) * R0); ctx.lineTo(Math.cos(a) * (R0 + w), Math.sin(a) * (R0 + w)); } ctx.stroke();
    ctx.restore();
  }
  function hand(ctx, g, r) {
    const { R0, w, A, span } = rimAt(g, r), { from, at, marks } = r; ctx.save(); ctx.lineCap = 'butt';
    ctx.strokeStyle = INK.brass; ctx.lineWidth = w * .34; ctx.beginPath(); ctx.arc(0, 0, R0 + w * .5, A(from), A(Math.max(from + span * .0015, at))); ctx.stroke();
    for (const m of marks || []) { const a = A(m); ctx.fillStyle = m <= at + 1e-6 ? INK.brass : '#7a6f55'; ctx.beginPath(); ctx.arc(Math.cos(a) * (R0 + w * .5), Math.sin(a) * (R0 + w * .5), w * .3, 0, 6.2832); ctx.fill(); }
    const a = A(at); star4(ctx, Math.cos(a) * (R0 + w * .5), Math.sin(a) * (R0 + w * .5), w * .8, '#fff1cf', INK.bg);
    ctx.restore();
  }

  function compact(v) { const a = Math.abs(v), M = Lang.myriad; if (!M) { for (const [q, t] of [[1e9, 'B'], [1e6, 'M'], [1e4, 'K']]) if (a >= q) { const x = v / (q === 1e4 ? 1e3 : q); return x.toFixed(Math.abs(x) >= 100 ? 0 : 1).replace(/\.0$/, '') + t; } return (Math.round(v) || 0).toLocaleString('en-US'); } if (a >= 1e8) return (v / 1e8).toFixed(a >= 1e9 ? 0 : 1).replace(/\.0$/, '') + M[1]; if (a >= 1e4) return (v / 1e4).toFixed(a >= 1e6 ? 0 : 1).replace(/\.0$/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',') + M[0]; return (Math.round(v) || 0).toLocaleString('en-US'); } // ten thousands and hundred millions where the language counts in them, thousands and millions elsewhere
  const dateNum = d => { const [y, m, dd] = String(d).split('.').map(Number); return y + ((m || 1) - 1) / 12 + ((dd || 1) - 1) / 360; };
  const dateKo = d => { const [y, m, dd] = String(d).split('.').map(Number); return `${y}년 ${m}월 ${dd}일`; };

  function diffSystems(prev, cur) { const out = new Map(); if (!prev) return out; const po = new Map(prev.systems.map(s => [s.id, s.o])); for (const s of cur.systems) if (po.has(s.id) && po.get(s.id) !== s.o) out.set(s.id, po.get(s.id) !== null && s.o !== null ? 'war' : 'new'); return out; }

  // full picture for JPG / GIF
  const METRIC = { systems: ['성계', c => c.systems], mil: ['함대 전투력', c => c.mil], eco: ['경제력', c => c.eco], tech: ['기술력', c => c.tech], dw: ['외교적 영향력', c => (c.dw ? c.dw.t : 0)], score: ['종합 점수', c => c.score] };
  function poster(canvas, snap, opt) {
    const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'); const u = H / 1000;
    const g = geo(snap); ctx.fillStyle = INK.bg; ctx.fillRect(0, 0, W, H);
    const side = opt.legend === false ? 0 : Math.round(W - H * 1.02); const box = { x: 0, y: 0, w: W - side, h: H };
    const k = Math.min(box.w, box.h) / (2 * (g.R + g.gap * 2.5));
    // with numbers on and a list of systems to show, the picture closes in on them: the numbers need the room
    let view = { cx: 0, cy: 0, k }; if (opt.fit && opt.fit.length) { const ps = opt.fit.map(i => g.byId.get(i)).filter(Boolean); if (ps.length) { const xs = ps.map(p => p.x), ys = ps.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = g.gap * 1.7, kk = Math.min(box.w / (x1 - x0 + pad * 2), box.h / (y1 - y0 + pad * 2)); if (kk > k * 1.08) view = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: kk }; } }
    drawMap(ctx, snap, opt.pal, view, box, { sky: opt.sky, ids: opt.ids, axes: opt.axes, ring: view.k === k ? opt.ring : null, ui: Math.max(.8, u), known: opt.known, creed: opt.creed, occ: opt.occ, changed: opt.changed, fleets: opt.fleets, land: opt.land, focus: opt.focus, route: opt.route, memo: opt.memo, nomad: opt.nomad, zones: opt.zones, morph: opt.morph, palFrom: opt.palFrom, minLabel: opt.minLabel || 12 });
    const key = [...(opt.key || []).map(q => [q[0], q[1] + (q[2] ? ` ${q[2]}` : '')]), ...(opt.occ !== false ? [[null, held(snap, g).filter(q => !opt.known || opt.known.has(q.o)).reduce((a, q) => a + q.n, 0)]].filter(q => q[1]).map(q => [null, `전쟁 중 점령된 성계 ${q[1]}곳`]) : []), ...(opt.nomad !== false ? [Object.values(snap.countries).filter(c => c.ws > 0 && (!opt.known || opt.known.has(c.id))).reduce((a, c) => a + c.ws, 0)].filter(n => n).map(n => ['dash', `유랑 제국의 중계 기지 ${n}곳과 대략적인 영역`]) : []), ...(opt.zones && opt.zones.length ? [['storm', `우주 폭풍 ${opt.zones.length}개의 영향권과 갈 길`, opt.zones[0].col]] : [])];
    const left = (opt.axes ? 66 : 26) * u; // the coordinates run down the left edge
    if (opt.ids) { ctx.save(); ctx.font = `500 ${15 * u}px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 4 * u; ctx.strokeStyle = 'rgba(6,7,9,.85)'; ctx.fillStyle = INK.text; const t = '숫자는 지도 자료의 성계 번호이고, 가장자리 눈금은 좌표입니다.', y = H - 16 * u - (side ? 0 : key.length * 27 * u); ctx.strokeText(t, left, y); ctx.fillText(t, left, y); ctx.restore(); }
    if (!side) { const s = 18 * u; ctx.font = `500 ${s}px ${SANS}`; key.forEach((q, i) => keyRow(ctx, q, left, H - 8 * u - (key.length - i) * s * 1.5, s, W * .5, 1)); ctx.fillStyle = INK.text; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.font = `700 ${34 * u}px ${SERIF}`; ctx.fillText(dateKo(snap.meta.date), left, 24 * u); return; }
    const x = box.w + 14 * u, w = W - x - 34 * u; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = INK.muted; ctx.font = `500 ${19 * u}px ${SANS}`; fit(ctx, opt.title || snap.meta.name, x, 62 * u, w);
    ctx.fillStyle = INK.text; const [yy, mm, dd] = snap.meta.date.split('.').map(Number); ctx.font = `700 ${92 * u}px ${SERIF}`; ctx.fillText(String(yy), x - 4 * u, 148 * u); const yw = ctx.measureText(String(yy)).width; ctx.font = `700 ${28 * u}px ${SERIF}`; ctx.fillStyle = INK.brass; ctx.fillText(`${mm}월 ${dd}일`, x + yw + 10 * u, 148 * u);
    const [label, fn] = METRIC[opt.metric || 'systems'];
    const every = Object.values(snap.countries).filter(c => c.major && (c.systems > 0 || c.ws > 0)); let list = every.filter(c => (!opt.known || opt.known.has(c.id)) && !(opt.skip && opt.skip(c))).sort((a, b) => fn(b) - fn(a)); const total = list.length;
    const chg = opt.changed ? [...opt.changed.values()] : [], news = [['new', INK.brass, n => `새로 차지하거나 비운 성계 ${n}곳`], ['war', INK.alert, n => `다른 제국으로 넘어간 성계 ${n}곳`]].map(([k, col, t]) => [col, chg.filter(q => q === k).length, t]).filter(q => q[1]).map(([col, n, t]) => [col, t(n)]);
    ctx.font = `400 ${15 * u}px ${SANS}`; const line = news.reduce((a, q) => a + ctx.measureText(q[1]).width + 17 * u, (news.length - 1) * 15 * u) <= w; // side by side where the words are short enough, one under the other elsewhere
    const rowH = 52 * u, top = 214 * u, kc = key.length > 4 ? 2 : 1, kh = Math.ceil(key.length / kc) * 25 * u + (line ? 0 : (news.length - 1) * 24 * u); const max = Math.min(Math.floor((H - top - 84 * u - kh) / rowH), opt.rows || 14); const mx = Math.max(1, ...list.map(fn));
    ctx.font = `500 ${17 * u}px ${SANS}`; ctx.fillStyle = INK.muted; ctx.fillText('제국', x, top - 16 * u); ctx.textAlign = 'right'; ctx.fillText(label, x + w, top - 16 * u); ctx.textAlign = 'left';
    ctx.strokeStyle = INK.line; ctx.lineWidth = Math.max(1, u); ctx.beginPath(); ctx.moveTo(x, top - 4 * u); ctx.lineTo(x + w, top - 4 * u); ctx.stroke();
    const show = list.slice(0, max); const me = list.find(c => c.player); if (me && !show.includes(me)) show[show.length - 1] = me;
    show.forEach((c, i) => {
      const y = top + i * rowH; const hide = opt.known && !opt.known.has(c.id); const col = hide ? '#5b657d' : opt.pal[c.id].swatch; const v = fn(c);
      ctx.fillStyle = INK.text; const val = opt.metric === 'dw' && !c.dw ? '-' : c.nomad && !v && (opt.metric || 'systems') === 'systems' ? `중계 기지 ${c.ws}` : compact(v); ctx.font = `600 ${20 * u}px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(val, x + w, y + 27 * u); const vw = ctx.measureText(val).width; ctx.textAlign = 'left';
      ctx.font = `${c.player ? 700 : 500} ${20 * u}px ${SANS}`; ctx.fillStyle = c.player ? '#ffe9b8' : INK.text; fit(ctx, hide ? '미확인 제국' : c.name, x, y + 27 * u, w - vw - 16 * u);
      ctx.fillStyle = INK.rule; ctx.fillRect(x, y + 36 * u, w, 5 * u); ctx.fillStyle = col; const bw = Math.max(3 * u, w * v / mx); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y + 36 * u, bw, 5 * u, [0, 2.5 * u, 2.5 * u, 0]); else ctx.rect(x, y + 36 * u, bw, 5 * u); ctx.fill();
    });
    ctx.font = `400 ${15 * u}px ${SANS}`; ctx.textAlign = 'left'; key.forEach((q, i) => keyRow(ctx, q, x + Math.floor(i / Math.ceil(key.length / kc)) * w / kc, H - 84 * u - kh + (i % Math.ceil(key.length / kc)) * 25 * u, 15 * u, w / kc - 30 * u)); ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK.muted; const foot = []; if (total > show.length) foot.push(`외 ${total - show.length}개 제국`); const gone = every.filter(c => opt.known && !opt.known.has(c.id)).length, off = every.length - total - gone; if (gone) foot.push(`못 만난 제국 ${gone}개 제외`); if (off) foot.push(`몰락 제국 ${off}개 제외`); foot.push(`성계 ${snap.systems.length}개 중 ${snap.systems.filter(s => s.o !== null).length}개 점유`);
    fit(ctx, foot.join(', '), x, H - 30 * u, w, .7);
    let xx = x + 6 * u; ctx.lineWidth = 2 * u; news.forEach(([col, t], i) => { const y = H - (54 + (line ? 0 : (news.length - 1 - i) * 24)) * u; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(xx, y - 5 * u, 5 * u, 0, 6.2832); ctx.stroke(); fit(ctx, t, xx + 11 * u, y, w - 17 * u, .7); if (line) xx += ctx.measureText(t).width + 32 * u; });
  }
  // for a reader who has the map data beside the picture: every system's number next to its star, on the side with the most room
  function numbers(ctx, snap, g, X, Y, k, ui, box, ids) {
    const fs = clamp(g.gap * k * .3, 7.5 * ui, 13 * ui), pts = []; for (const s of snap.systems) { if (ids !== true && !ids.has(s.id)) continue; const p = g.byId.get(s.id); if (!p) continue; const x = X(p.x), y = Y(p.y); if (x < box.x - 4 || x > box.x + box.w + 4 || y < box.y - 4 || y > box.y + box.h + 4) continue; pts.push([s.id, x, y]); }
    ctx.save(); ctx.font = `600 ${fs.toFixed(1)}px ${SANS}`; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; const taken = pts.map(([, x, y]) => [x - fs * .32, y - fs * .32, x + fs * .32, y + fs * .32]);
    for (const [id, x, y] of pts) { const t = String(id), w = ctx.measureText(t).width, d = fs * .55; let best = null;
      for (const [ax, ay, al] of [[x + d, y, 'left'], [x - d, y, 'right'], [x, y + d + fs * .45, 'center'], [x, y - d - fs * .45, 'center'], [x + d * .8, y + fs * .85, 'left'], [x + d * .8, y - fs * .85, 'left'], [x - d * .8, y + fs * .85, 'right'], [x - d * .8, y - fs * .85, 'right']]) { const x0 = al === 'left' ? ax : al === 'right' ? ax - w : ax - w / 2, b = [x0, ay - fs * .5, x0 + w, ay + fs * .5]; const n = taken.reduce((a, q) => a + (b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1] ? 1 : 0), 0); if (!best || n < best[4]) best = [ax, ay, al, b, n]; if (!n) break; }
      taken.push(best[3]); ctx.textAlign = best[2]; ctx.lineWidth = Math.max(2, fs * .3); ctx.strokeStyle = 'rgba(6,7,9,.88)'; ctx.fillStyle = '#fdf3d0'; ctx.strokeText(t, best[0], best[1]); ctx.fillText(t, best[0], best[1]); }
    ctx.restore(); return pts.length;
  }
  // the data's coordinates: faint lines across the map, their values along the top and the left edge
  function axes(ctx, view, box, k, ui) {
    const step = [10, 20, 50, 100, 200, 500].find(s => s * k >= 78 * ui) || 1000, fs = 12 * ui, X = v => box.x + box.w / 2 + (v - view.cx) * k, Y = v => box.y + box.h / 2 + (v - view.cy) * k, from = (c, half) => Math.ceil((c - half / k) / step) * step;
    const xs = [], ys = []; for (let v = from(view.cx, box.w / 2); X(v) <= box.x + box.w; v += step) xs.push(v); for (let v = from(view.cy, box.h / 2); Y(v) <= box.y + box.h; v += step) ys.push(v);
    ctx.save(); ctx.lineWidth = Math.max(1, ui * .8); ctx.strokeStyle = 'rgba(236,231,218,.11)'; ctx.beginPath(); for (const v of xs) { ctx.moveTo(X(v), box.y); ctx.lineTo(X(v), box.y + box.h); } for (const v of ys) { ctx.moveTo(box.x, Y(v)); ctx.lineTo(box.x + box.w, Y(v)); } ctx.stroke();
    ctx.font = `500 ${fs.toFixed(1)}px ${SANS}`; ctx.lineJoin = 'round'; ctx.lineWidth = fs * .3; ctx.strokeStyle = 'rgba(6,7,9,.85)'; ctx.fillStyle = 'rgba(236,231,218,.86)'; const put = (t, x, y) => { ctx.strokeText(t, x, y); ctx.fillText(t, x, y); };
    ctx.textBaseline = 'top'; ctx.textAlign = 'center'; for (const v of xs) if (X(v) > box.x + fs * 3.4) put(`x ${v}`, X(v), box.y + 5 * ui); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; for (const v of ys) if (Y(v) > box.y + fs * 2 && Y(v) < box.y + box.h - fs) put(`y ${v}`, box.x + 6 * ui, Y(v));
    ctx.restore(); return step;
  }
  function keyRow(ctx, q, x, y, s, w, halo) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, s, s); if (q[0] === 'dash') { ctx.fillStyle = INK.rule; ctx.fill(); ctx.beginPath(); ctx.rect(x + s * .1, y + s * .1, s * .8, s * .8); ctx.setLineDash([s * .24, s * .16]); ctx.lineWidth = s * .13; ctx.strokeStyle = INK.text; ctx.stroke(); ctx.setLineDash([]); } else if (q[0] === 'storm') { ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * .44, 0, 6.2832); ctx.fillStyle = tint(q[2], .35); ctx.fill(); ctx.lineWidth = s * .1; ctx.strokeStyle = q[2]; ctx.stroke(); } else if (q[0]) { ctx.fillStyle = q[0]; ctx.fill(); } else { ctx.fillStyle = INK.rule; ctx.fill(); ctx.clip(); ctx.beginPath(); for (let i = -1; i < 4; i++) { ctx.moveTo(x + i * s * .5, y + s); ctx.lineTo(x + i * s * .5 + s, y); } ctx.strokeStyle = INK.text; ctx.lineWidth = s * .16; ctx.stroke(); } ctx.restore(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK.text; if (halo) { ctx.shadowColor = '#060709'; ctx.shadowBlur = s * .3; for (let i = 0; i < 3; i++) fit(ctx, q[1], x + s * 1.5, y + s * .56, w, .8); ctx.shadowBlur = 0; } fit(ctx, q[1], x + s * 1.5, y + s * .56, w, .8); }
  // one line in a given room. With `small`, a text too long for it is first set smaller, down to that share of its size, and only then cut short (the notes under a map are whole sentences, and they run long in some languages)
  function fit(ctx, t, x, y, w, small) { if (ctx.measureText(t).width <= w) { ctx.fillText(t, x, y); return; } const f = ctx.font, m = small && /(\d+(?:\.\d+)?)px/.exec(f); if (m) ctx.font = f.replace(m[0], (+m[1] * Math.max(w / ctx.measureText(t).width * .99, small)).toFixed(2) + 'px');
    let s = t; if (ctx.measureText(s).width > w) { while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1); s += '…'; } ctx.fillText(s, x, y); ctx.font = f; }

  function hit(snap, view, box, mx, my) { const g = geo(snap); const x = (mx - box.x - box.w / 2) / view.k + view.cx, y = (my - box.y - box.h / 2) / view.k + view.cy; let best = null, bd = 1e9; for (const p of g.P) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } return best && bd < g.gap * 1.05 ? { id: best.id, o: best.o, d: bd } : null; }
  function fitView(snap, box) { const g = geo(snap); return { cx: 0, cy: 0, k: Math.min(box.w, box.h) / (2 * (g.R + g.gap * 2.5)) }; }
  return { INK, SIDE, NPC, tone, held: s => held(s, geo(s)), palette, paletteApart, lab, geo, shaped: s => cache.has(s), drawMap, dial, poster, morph, diffSystems, compact, dateNum, dateKo, hit, fitView, METRIC };
})();
if (typeof module !== 'undefined') module.exports = Render;
