// Minimal zip reader for .sav files: central directory + DecompressionStream. Reads only the slices it needs.
const Unzip = (() => {
  const td = new TextDecoder();
  async function list(blob) {
    const tail = new Uint8Array(await blob.slice(Math.max(0, blob.size - 65558)).arrayBuffer()); const dv = new DataView(tail.buffer); let e = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) return null;
    const n = dv.getUint16(e + 10, true), size = dv.getUint32(e + 12, true), off = dv.getUint32(e + 16, true);
    const cd = new Uint8Array(await blob.slice(off, off + size).arrayBuffer()); const c = new DataView(cd.buffer); const out = {}; let p = 0;
    for (let i = 0; i < n && p + 46 <= cd.length; i++) { if (c.getUint32(p, true) !== 0x02014b50) break; const nl = c.getUint16(p + 28, true), xl = c.getUint16(p + 30, true), cl = c.getUint16(p + 32, true); const name = td.decode(cd.subarray(p + 46, p + 46 + nl)); out[name] = { method: c.getUint16(p + 10, true), csize: c.getUint32(p + 20, true), size: c.getUint32(p + 24, true), off: c.getUint32(p + 42, true) }; p += 46 + nl + xl + cl; }
    return out;
  }
  async function read(blob, ent) {
    const h = new DataView(await blob.slice(ent.off, ent.off + 30).arrayBuffer()); const start = ent.off + 30 + h.getUint16(26, true) + h.getUint16(28, true); const part = blob.slice(start, start + ent.csize);
    if (ent.method === 0) return new Uint8Array(await part.arrayBuffer());
    if (ent.method !== 8) throw new Error('알 수 없는 압축 방식');
    const r = part.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(); const out = new Uint8Array(ent.size); let n = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; if (n + value.length > out.length) throw new Error('압축 크기가 맞지 않습니다'); out.set(value, n); n += value.length; }
    return out.subarray(0, n);
  }
  async function save(blob) { // -> {gamestate, plain}
    const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    if (!(head[0] === 0x50 && head[1] === 0x4b)) return new Uint8Array(await blob.arrayBuffer());
    const z = await list(blob); if (!z || !z.gamestate) throw new Error('세이브 안에 gamestate 자료가 없습니다'); return read(blob, z.gamestate);
  }
  async function meta(blob) { const z = await list(blob); if (!z || !z.meta) return null; const t = td.decode(await read(blob, z.meta)); const g = k => { const m = new RegExp('^' + k + '="([^"]*)"', 'm').exec(t); return m ? m[1] : ''; }; return { name: g('name'), date: g('date'), version: g('version') }; }
  return { list, read, save, meta };
})();
if (typeof module !== 'undefined') module.exports = Unzip;
