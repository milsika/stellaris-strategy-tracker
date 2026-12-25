// Animated GIF encoder: one shared 255-colour palette (median cut over all frames) + transparent deltas.
const Gif = (() => {
  // counts the colours in steps of 8; sum keeps the real ones, so that a dark blue does not turn green on the way
  function histogram(hist, sum, rgba) { for (let i = 0; i < rgba.length; i += 4) { const k = ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3); hist[k]++; sum[k * 3] += rgba[i]; sum[k * 3 + 1] += rgba[i + 1]; sum[k * 3 + 2] += rgba[i + 2]; } }
  function medianCut(hist, sum, max) {
    let pts = []; for (let i = 0; i < 32768; i++) if (hist[i]) pts.push([(i >> 10) & 31, (i >> 5) & 31, i & 31, Math.sqrt(hist[i]), i]);
    const mk = p => { const lo = [31, 31, 31], hi = [0, 0, 0]; let w = 0; for (const q of p) { w += q[3]; for (let c = 0; c < 3; c++) { if (q[c] < lo[c]) lo[c] = q[c]; if (q[c] > hi[c]) hi[c] = q[c]; } } const r = [hi[0] - lo[0], (hi[1] - lo[1]) * 1.2, hi[2] - lo[2]]; const ax = r.indexOf(Math.max(...r)); return { p, w, ax, r: r[ax] }; };
    let boxes = [mk(pts)];
    while (boxes.length < max) { let bi = -1, bs = 0; boxes.forEach((b, i) => { const s = b.r * Math.pow(b.w, .55); if (b.p.length > 1 && s > bs) { bs = s; bi = i; } }); if (bi < 0) break; const b = boxes[bi]; b.p.sort((x, y) => x[b.ax] - y[b.ax]); let acc = 0, cut = 1; for (let i = 0; i < b.p.length; i++) { acc += b.p[i][3]; if (acc >= b.w / 2) { cut = Math.min(Math.max(1, i + 1), b.p.length - 1); break; } } boxes.splice(bi, 1, mk(b.p.slice(0, cut)), mk(b.p.slice(cut))); }
    return boxes.map(b => { const s = [0, 0, 0]; for (const q of b.p) for (let c = 0; c < 3; c++) s[c] += sum[q[4] * 3 + c] / hist[q[4]] * q[3]; return s.map(v => Math.round(Math.min(255, v / b.w))); });
  }
  function lut(pal) { const L = new Uint8Array(32768); for (let i = 0; i < 32768; i++) { const r = ((i >> 10) & 31) * 8 + 4, g = ((i >> 5) & 31) * 8 + 4, b = (i & 31) * 8 + 4; let bd = 1e9, bi = 0; for (let j = 0; j < pal.length; j++) { const p = pal[j]; const d = (r - p[0]) ** 2 * .9 + (g - p[1]) ** 2 * 1.4 + (b - p[2]) ** 2 * .7; if (d < bd) { bd = d; bi = j; } } L[i] = bi; } return L; }
  function lzw(idx, out) {
    const MIN = 8, CLEAR = 256, EOI = 257; out.push(MIN); let block = []; const flush = () => { if (block.length) { out.push(block.length); for (const b of block) out.push(b); block = []; } };
    let cur = 0, bits = 0, size = 9, next = 258; const emit = c => { cur |= c << bits; bits += size; while (bits >= 8) { block.push(cur & 255); if (block.length === 255) flush(); cur >>>= 8; bits -= 8; } };
    const keys = new Int32Array(16384).fill(-1), vals = new Uint16Array(16384); const reset = () => { keys.fill(-1); next = 258; size = 9; };
    emit(CLEAR); let p = idx[0];
    for (let i = 1; i < idx.length; i++) { const c = idx[i]; const key = (p << 8) | c; let h = ((key * 2654435761) >>> 18) & 16383; while (keys[h] !== -1 && keys[h] !== key) h = (h + 1) & 16383; if (keys[h] === key) { p = vals[h]; continue; } emit(p); if (next < 4096) { keys[h] = key; vals[h] = next++; if (next - 1 === (1 << size) && size < 12) size++; } else { emit(CLEAR); reset(); } p = c; }
    emit(p); emit(EOI); if (bits > 0) { block.push(cur & 255); } flush(); out.push(0);
  }
  class Bytes { constructor() { this.a = new Uint8Array(1 << 20); this.n = 0; } push(b) { if (this.n === this.a.length) { const t = new Uint8Array(this.a.length * 2); t.set(this.a); this.a = t; } this.a[this.n++] = b; } u16(v) { this.push(v & 255); this.push((v >> 8) & 255); } str(s) { for (let i = 0; i < s.length; i++) this.push(s.charCodeAt(i)); } done() { return this.a.slice(0, this.n); } }
  // getFrame(i) -> ImageData; delays in ms
  async function encode(count, w, h, getFrame, delays, onStep) {
    const hist = new Float64Array(32768), sum = new Float64Array(32768 * 3); const every = Math.max(1, Math.floor(count / 10));
    for (let i = 0; i < count; i += every) histogram(hist, sum, (await getFrame(i)).data); if ((count - 1) % every) histogram(hist, sum, (await getFrame(count - 1)).data);
    const pal = medianCut(hist, sum, 255), L = lut(pal), T = 255; const o = new Bytes(); o.str('GIF89a'); o.u16(w); o.u16(h); o.push(0xF7); o.push(0); o.push(0); for (let i = 0; i < 256; i++) { const p = pal[i] || [0, 0, 0]; o.push(p[0]); o.push(p[1]); o.push(p[2]); }
    o.push(0x21); o.push(0xFF); o.push(11); o.str('NETSCAPE2.0'); o.push(3); o.push(1); o.u16(0); o.push(0);
    let prev = null;
    for (let f = 0; f < count; f++) {
      const d = (await getFrame(f)).data; const full = new Uint8Array(w * h); for (let i = 0, j = 0; j < full.length; i += 4, j++) full[j] = L[((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3)];
      let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1, idx = full;
      if (prev) { x0 = w; y0 = h; x1 = -1; y1 = -1; for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j++) if (full[j] !== prev[j]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } if (x1 < 0) { x0 = y0 = x1 = y1 = 0; } const cw = x1 - x0 + 1, ch = y1 - y0 + 1; idx = new Uint8Array(cw * ch); for (let y = 0, j = 0; y < ch; y++) for (let x = 0; x < cw; x++, j++) { const q = (y + y0) * w + x + x0; idx[j] = full[q] === prev[q] ? T : full[q]; } }
      const dl = Math.max(2, Math.round((Array.isArray(delays) ? delays[f] : delays) / 10));
      o.push(0x21); o.push(0xF9); o.push(4); o.push((1 << 2) | (prev ? 1 : 0)); o.u16(dl); o.push(T); o.push(0);
      o.push(0x2C); o.u16(x0); o.u16(y0); o.u16(x1 - x0 + 1); o.u16(y1 - y0 + 1); o.push(0); lzw(idx, o); prev = full; if (onStep) await onStep(f + 1, count);
    }
    o.push(0x3B); return o.done();
  }
  return { encode };
})();
if (typeof module !== 'undefined') module.exports = Gif;
