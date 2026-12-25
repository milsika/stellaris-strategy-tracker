// The space behind the map: a still field of small stars, and dust that glows where the galaxy's own systems lie close together, so that a ring, a spiral or a disc shows its shape.
// Both are kept dim: the systems, borders and names of the map have to stand clear of them.
const Sky = (() => {
  const sheet = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same sky every time
  const soft = t => t * t * (3 - 2 * t), clamp = v => (v < 0 ? 0 : v > 1 ? 1 : v);

  // ---------- stars: one tile, repeated
  const TILE = 720; let tile = null;
  function stars() {
    if (tile) return tile; tile = sheet(TILE, TILE); const c = tile.getContext('2d'), r = dice(4711), tint = ['255,255,255', '206,222,255', '255,236,206', '196,232,236'];
    for (let i = 0; i < 460; i++) { const x = r() * TILE, y = r() * TILE, big = r(), s = big > .98 ? 1.25 : big > .85 ? .85 : .55, a = big > .98 ? .85 : big > .85 ? .55 : .16 + r() * .3; c.fillStyle = `rgba(${tint[(r() * tint.length) | 0]},${a.toFixed(2)})`; c.beginPath(); c.arc(x, y, s, 0, 6.2832); c.fill(); }
    return tile;
  }

  // ---------- dust: soft noise in five sizes, cut down by how close together the systems lie
  const D = 512, Q = 96;
  function noise(cells, seed) { // one size of soft noise; the edges need not meet
    const r = dice(seed), n = cells + 2, g = new Float32Array(n * n), o = new Float32Array(D * D); for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < D; y++) { const v = y / D * cells, j = v | 0, b = soft(v - j); for (let x = 0; x < D; x++) { const u = x / D * cells, i = u | 0, a = soft(u - i), p = j * n + i, t = g[p] + (g[p + 1] - g[p]) * a, q = g[p + n] + (g[p + n + 1] - g[p + n]) * a; o[y * D + x] = t + (q - t) * b; } }
    return o;
  }
  let fog = null, hue = null;
  function clouds() { // the noise is read at places pushed aside by two more layers of it, which draws the blots out into wisps
    if (fog) return; const raw = new Float32Array(D * D); let w = .5, all = 0; for (const [cells, seed] of [[5, 11], [10, 23], [21, 37], [43, 53], [86, 71], [170, 89]]) { const l = noise(cells, seed); for (let i = 0; i < raw.length; i++) raw[i] += l[i] * w; all += w; w *= .6; }
    const a = noise(6, 131), b = noise(6, 151); fog = new Float32Array(D * D); for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) { const i = y * D + x, u = Math.abs(Math.round(x + (a[i] - .5) * 210)), v = Math.abs(Math.round(y + (b[i] - .5) * 210)); fog[i] = clamp((raw[(v < D ? v : 2 * D - 2 - v) * D + (u < D ? u : 2 * D - 2 - u)] / all - .36) * 2.9); } hue = noise(4, 97);
  }

  const REACH = 1.7; let last = null; // the dates of one campaign share one galaxy, so one sheet serves them all
  function dust(g) {
    const sig = `${g.P.length}/${g.R.toFixed(2)}/${g.gap.toFixed(3)}`; if (last && last.sig === sig) return last.c; clouds();
    const E = g.R * REACH, st = 2 * E / Q, near = new Float32Array(Q * Q), s = g.gap * 1.25, rc = Math.ceil(s * 2.6 / st);
    for (const p of g.P) { const gx = (p.x + E) / st - .5, gy = (p.y + E) / st - .5, x0 = Math.max(0, Math.round(gx) - rc), x1 = Math.min(Q - 1, Math.round(gx) + rc), y0 = Math.max(0, Math.round(gy) - rc), y1 = Math.min(Q - 1, Math.round(gy) + rc); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) near[y * Q + x] += Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) * st * st / (2 * s * s)); }
    const top = [...near].sort((a, b) => a - b)[Math.floor(Q * Q * .93)] || 1, c = sheet(D, D), x2 = c.getContext('2d'), im = x2.createImageData(D, D), a = im.data, r = dice(9);
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
      const u = Math.min(Q - 1.001, Math.max(0, (x + .5) / D * Q - .5)), v = Math.min(Q - 1.001, Math.max(0, (y + .5) / D * Q - .5)), i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * Q + i, n = (near[k] * (1 - fu) + near[k + 1] * fu) * (1 - fv) + (near[k + Q] * (1 - fu) + near[k + Q + 1] * fu) * fv;
      const at = y * D + x, d = clamp(n / top), f = fog[at], q = Math.hypot(x / D * 2 - 1, y / D * 2 - 1), far = clamp(q * REACH), out = clamp((1 - q) * 1.9), lum = d * (.2 + 1.0 * f * f) + .44 * f * f * out, h = hue[at] * .6 + far * .4, jit = (r() - .5) * 1.6 * clamp(out * 4); // no grain where the dust has ended, or its last pixel would show as an edge
      // warm at the heart, blue further out, a breath of violet and teal in between
      const warm = clamp(1 - h * 1.9), cool = clamp(h * 1.6 - .5), mid = clamp(1 - warm - cool); a[at * 4] = lum * (134 * warm + 86 * mid + 34 * cool) + jit; a[at * 4 + 1] = lum * (106 * warm + 62 * mid + 78 * cool) + jit; a[at * 4 + 2] = lum * (84 * warm + 118 * mid + 122 * cool) + jit; a[at * 4 + 3] = 255;
    }
    x2.putImageData(im, 0, 0); last = { sig, c }; return c;
  }

  // ---------- the heart of the galaxy: a quiet glow in the empty middle, brightest at the centre, with the dust drawn into two arms around it. It ends before the first systems begin
  let heart = null;
  function core(g) {
    let near = Infinity; for (const p of g.P) near = Math.min(near, Math.hypot(p.x, p.y)); const open = near / g.R, r = g.R * Math.min(.3, Math.max(.13, open)), dim = open > .1 ? 1 : .45; // a galaxy whose middle is full of systems gets a faint one
    if (!heart) { clouds(); const N = 384; heart = sheet(N, N); const x2 = heart.getContext('2d'), im = x2.createImageData(N, N), a = im.data, d = dice(23); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x + .5) / N * 2 - 1, v = (y + .5) / N * 2 - 1, q = Math.hypot(u, v), i = (y * N + x) * 4; a[i + 3] = 255; if (q >= 1) continue; const t = Math.atan2(v, u) + 2.6 * Math.log(q + .06), arm = .5 + .5 * Math.cos(2 * t), fx = Math.min(D - 1, ((.5 + .5 * q * Math.cos(t)) * (D - 1)) | 0), fy = Math.min(D - 1, ((.5 + .5 * q * Math.sin(t)) * (D - 1)) | 0), f = fog[fy * D + fx];
      const edge = soft(clamp((1 - q) * 1.7)), ball = Math.exp(-q * q / .012) * .62 + Math.exp(-q * q / .075) * .42, disc = Math.exp(-q / .42) * (.12 + .5 * arm * f + .22 * f) * .95, l = (1 - Math.exp(-(ball * 1.35 + disc) * 1.45)) * edge, h = clamp(q * 1.7), j = (d() - .5) * 1.4 * clamp((1 - q) * 6); a[i] = l * (255 - 62 * h) + j; a[i + 1] = l * (226 - 92 * h) + j; a[i + 2] = l * (178 - 60 * h) + j;
    } x2.putImageData(im, 0, 0); }
    return { r: r * 1.04, dim };
  }

  // the last sky is kept: while land moves or a name lights up, the space behind it is the same
  let kept = null;
  function draw(ctx, g, view, box, ui, mode) {
    const w = ctx.canvas.width, h = ctx.canvas.height, m = ctx.getTransform(), sig = [w, h, m.a, m.e, m.f, g.P.length, g.R, g.gap, view.cx, view.cy, view.k, box.x, box.y, box.w, box.h, ui, mode || ''].join();
    if (kept && kept.sig === sig) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(kept.c, 0, 0); ctx.restore(); return; }
    paint(ctx, g, view, box, ui, mode); const c = kept && kept.c.width === w && kept.c.height === h ? kept.c : sheet(w, h); c.getContext('2d').drawImage(ctx.canvas, 0, 0); kept = { sig, c };
  }
  // mode: nothing for the whole sky; 'stars' without the dust, for a GIF, whose few colours would turn the dust into bands; 'plain' without both, for a picture that an AI reads and could take a star of the sky for a system
  function paint(ctx, g, view, box, ui, mode) {
    const m = ctx.getTransform(), k = view.k, cx = box.x + box.w / 2, cy = box.y + box.h / 2; ctx.save(); ctx.fillStyle = '#07080b'; ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.globalCompositeOperation = 'lighter'; const E = g.R * REACH; if (!mode) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium'; ctx.drawImage(dust(g), cx + (-E - view.cx) * k, cy + (-E - view.cy) * k, 2 * E * k, 2 * E * k); const c = core(g); ctx.globalAlpha = c.dim * .8; ctx.drawImage(heart, cx + (-c.r - view.cx) * k, cy + (-c.r - view.cy) * k, 2 * c.r * k, 2 * c.r * k); ctx.globalAlpha = 1; }
    if (mode !== 'plain') { const s = m.a * ui, slow = .16; ctx.setTransform(s, 0, 0, s, m.e + (cx - view.cx * k * slow) * m.a, m.f + (cy - view.cy * k * slow) * m.a); ctx.fillStyle = ctx.createPattern(stars(), 'repeat'); const i = ctx.getTransform().inverse(), p = new DOMPoint(m.e + box.x * m.a, m.f + box.y * m.a).matrixTransform(i), q = new DOMPoint(m.e + (box.x + box.w) * m.a, m.f + (box.y + box.h) * m.a).matrixTransform(i); ctx.fillRect(p.x, p.y, q.x - p.x, q.y - p.y); }
    ctx.restore();
  }
  // the same clouds as light and shade over what is drawn already: land keeps its colour and still looks like a part of space
  // It fades to a grey that changes nothing towards the edge of its sheet, which would otherwise show in the sky of a wide window
  let grain = null;
  function shade(ctx, g) {
    if (!grain) { clouds(); grain = sheet(D, D); const x = grain.getContext('2d'), im = x.createImageData(D, D), a = im.data; for (let i = 0; i < fog.length; i++) { const q = Math.hypot((i % D) / D * 2 - 1, i / D / D * 2 - 1), end = soft(clamp((1 - q) * 2.4)); a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 127.5 + (60 * fog[i] - 29.5) * end; a[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); }
    const E = g.R * REACH; ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.imageSmoothingQuality = 'medium'; ctx.drawImage(grain, -E, -E, 2 * E, 2 * E); ctx.restore();
  }
  return { draw, shade };
})();
if (typeof module !== 'undefined') module.exports = Sky;
