// Clausewitz (Paradox) plain-text parser working on raw bytes.
// parseSections(bytes, wanted) -> { key: value|[values] } for top-level keys in `wanted`;
// other top-level blocks are skipped without building objects.
const PdxParser = (() => {
  const td = new TextDecoder('utf-8');
  const SP = new Uint8Array(256);
  for (const c of [9, 10, 13, 32]) SP[c] = 1;
  const DELIM = new Uint8Array(256);
  for (const c of [9, 10, 13, 32, 61, 123, 125, 34, 60, 62, 33, 35]) DELIM[c] = 1; // ws = { } " < > ! #

  class P {
    constructor(b) { this.b = b; this.i = 0; this.n = b.length; }
    ws() {
      const b = this.b, n = this.n; let i = this.i;
      for (;;) {
        while (i < n && SP[b[i]]) i++;
        if (i < n && b[i] === 35) { while (i < n && b[i] !== 10) i++; continue; } // # comment
        break;
      }
      this.i = i;
    }
    // returns {t:'s'|'q'|'{'|'}'|'op', v}
    raw() {
      this.ws();
      const b = this.b; let i = this.i;
      if (i >= this.n) return null;
      const c = b[i];
      if (c === 123) { this.i = i + 1; return '{'; }
      if (c === 125) { this.i = i + 1; return '}'; }
      if (c === 61) { this.i = i + 1; if (b[this.i] === 61) this.i++; return '='; }
      if (c === 60 || c === 62 || c === 33) { this.i = i + 1; if (b[this.i] === 61) this.i++; return '='; }
      if (c === 34) { // quoted
        let j = i + 1; let esc = false;
        while (j < this.n && b[j] !== 34) { if (b[j] === 92) { esc = true; j++; } j++; }
        let s = td.decode(b.subarray(i + 1, j));
        if (esc) s = s.replace(/\\(.)/g, '$1');
        this.i = j + 1;
        return { q: s };
      }
      let j = i;
      while (j < this.n && !DELIM[b[j]]) j++;
      this.i = j;
      return { s: this.atom(i, j) };
    }
    atom(i, j) {
      const b = this.b;
      // fast number path
      let k = i, neg = false;
      if (b[k] === 45) { neg = true; k++; }
      let v = 0, dots = 0, ok = k < j, frac = 0, scale = 1;
      for (let m = k; m < j; m++) {
        const c = b[m];
        if (c >= 48 && c <= 57) { if (dots) { frac = frac * 10 + (c - 48); scale *= 10; } else v = v * 10 + (c - 48); }
        else if (c === 46) { dots++; if (dots > 1) { ok = false; break; } }
        else { ok = false; break; }
      }
      if (ok) { const r = v + frac / scale; return neg ? -r : r; }
      return td.decode(b.subarray(i, j));
    }
    // skip a block whose '{' was already consumed
    skipBlock() {
      const b = this.b, n = this.n; let i = this.i, d = 1;
      while (i < n) {
        const c = b[i];
        if (c === 34) { i++; while (i < n && b[i] !== 34) { if (b[i] === 92) i++; i++; } }
        else if (c === 123) d++;
        else if (c === 125) { d--; if (d === 0) { i++; break; } }
        else if (c === 35) { while (i < n && b[i] !== 10) i++; }
        i++;
      }
      this.i = i;
    }
    val(t) { // t = token already read (value start)
      if (t === '{') return this.block();
      if (t === null || t === '}' || t === '=') return null;
      const v = t.q !== undefined ? t.q : t.s;
      // colour/function forms: hsv { ... }  rgb { ... }
      if ((v === 'hsv' || v === 'rgb' || v === 'hsv360') && t.s !== undefined) {
        const save = this.i; const nt = this.raw();
        if (nt === '{') { const arr = this.block(); return { [v]: arr }; }
        this.i = save;
      }
      return v;
    }
    block() { // after '{'
      let obj = null, arr = null;
      for (;;) {
        const t = this.raw();
        if (t === null || t === '}') break;
        if (t === '=') continue; // stray
        if (t === '{') { (arr || (arr = [])).push(this.block()); continue; }
        // look ahead for '='
        const save = this.i; this.ws();
        if (this.b[this.i] === 61 || ((this.b[this.i] === 60 || this.b[this.i] === 62) )) {
          this.raw(); // consume op
          const key = t.q !== undefined ? t.q : String(t.s);
          const v = this.val(this.raw());
          if (!obj) obj = {};
          if (key in obj) { const o = obj[key]; if (Array.isArray(o) && o.__multi) o.push(v); else { const a = [o, v]; a.__multi = true; obj[key] = a; } }
          else obj[key] = v;
        } else {
          this.i = save;
          (arr || (arr = [])).push(this.val(t));
        }
      }
      if (obj && arr) { obj.__list = arr; return obj; }
      return obj || arr || {};
    }
  }

  function parseSections(bytes, wanted) {
    const p = new P(bytes); const out = {};
    const want = wanted ? new Set(wanted) : null;
    for (;;) {
      const t = p.raw();
      if (t === null) break;
      if (t === '}' || t === '=') continue;
      if (t === '{') { p.skipBlock(); continue; }
      const key = t.q !== undefined ? t.q : String(t.s);
      const save = p.i; p.ws();
      if (p.b[p.i] !== 61) { p.i = save; continue; }
      p.raw();
      const vt = p.raw();
      if (want && !want.has(key)) { if (vt === '{') p.skipBlock(); continue; }
      const v = p.val(vt);
      if (key in out) { const o = out[key]; if (Array.isArray(o) && o.__multi) o.push(v); else { const a = [o, v]; a.__multi = true; out[key] = a; } }
      else out[key] = v;
    }
    return out;
  }
  function parse(bytes) { return parseSections(bytes, null); }
  return { parseSections, parse };
})();
if (typeof module !== 'undefined') module.exports = PdxParser;
