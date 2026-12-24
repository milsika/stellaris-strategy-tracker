// Reads records kept by version 0.5 and older. That version left them to a browser database, which stores each one as a compressed copy of the live value.
const Old = (() => {
  function snappy(b, i) { // Google's Snappy: copies of earlier bytes and stretches of plain ones
    let n = 0, sh = 0, c; do { c = b[i++]; n += (c & 127) * 2 ** sh; sh += 7; } while (c & 128); if (n > 512 * 1048576) throw new Error('너무 큰 기록입니다'); const out = new Uint8Array(n); let o = 0;
    while (i < b.length) {
      const t = b[i++]; let len, back; if (!(t & 3)) { len = t >> 2; if (len > 59) { const k = len - 59; len = 0; for (let j = 0; j < k; j++) len += b[i + j] * 2 ** (8 * j); i += k; } len++; if (i + len > b.length || o + len > n) throw new Error('깨진 기록입니다'); out.set(b.subarray(i, i + len), o); i += len; o += len; continue; }
      if ((t & 3) === 1) { len = ((t >> 2) & 7) + 4; back = ((t >> 5) << 8) | b[i++]; } else { len = (t >> 2) + 1; back = b[i] | (b[i + 1] << 8); i += 2; if ((t & 3) === 3) { back += (b[i] | (b[i + 1] << 8)) * 65536; i += 2; } }
      if (!back || back > o || o + len > n) throw new Error('깨진 기록입니다'); for (let j = 0; j < len; j++, o++) out[o] = out[o - back];
    }
    if (o !== n) throw new Error('깨진 기록입니다'); return out;
  }
  function value(b) { // the engine's own notation for live values, only the kinds a record is made of
    let i = 0; const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), seen = [], l1 = new TextDecoder('latin1'), u16 = new TextDecoder('utf-16le'), u8 = new TextDecoder();
    const num = () => { let v = 0, m = 1, c; do { c = b[i++]; v += (c & 127) * m; m *= 128; } while (c & 128); return v; }; const text = (d, n) => { const s = d.decode(b.subarray(i, i + n)); i += n; return s; };
    while (b[i] === 0xff) { const v = b[i + 1]; i += 2; if (v >= 21 && b[i] === 0xfe) i += 13; } // headers of the page and of the engine
    const END = {}; const read = () => {
      let t; do t = b[i++]; while (t === 0); switch (t) {
        case 0x22: return text(l1, num()); case 0x63: return text(u16, num()); case 0x53: return text(u8, num());
        case 0x49: { const v = num(); return v % 2 ? -(v + 1) / 2 : v / 2; } case 0x55: return num(); case 0x4e: { const v = dv.getFloat64(i, true); i += 8; return v; }
        case 0x54: return true; case 0x46: return false; case 0x30: return null; case 0x5f: case 0x2d: return undefined; case 0x5e: return seen[num()];
        case 0x6f: { const o = {}; seen.push(o); for (;;) { const k = read(); if (k === END) { num(); return o; } o[k] = read(); } }
        case 0x41: { const n = num(), a = []; seen.push(a); for (let k = 0; k < n; k++) a.push(read()); for (;;) { const k = read(); if (k === END) { num(); num(); return a; } a[k] = read(); } }
        case 0x61: { const n = num(), a = new Array(n); seen.push(a); for (;;) { const k = read(); if (k === END) { num(); num(); return a; } a[k] = read(); } }
        case 0x7b: case 0x24: case 0x40: return END;
      } throw new Error('모르는 형식의 기록입니다 (' + t + ')');
    }; return read();
  }
  const read = buf => { let b = new Uint8Array(buf); if (b[0] === 0xff && b[1] === 0x11 && b[2] === 2) b = snappy(b, 3); return value(b); };
  return { read };
})();
if (typeof module !== 'undefined') module.exports = Old;
