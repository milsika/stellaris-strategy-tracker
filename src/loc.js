// Localisation + Stellaris name-structure resolver.
const Loc = (() => {
  let dict = {};
  function setDict(d) { dict = d || {}; }
  function addDict(d) { Object.assign(dict, d || {}); }
  function has(k) { return Object.prototype.hasOwnProperty.call(dict, k); }
  function pretty(k) {
    if (typeof k !== 'string') return String(k);
    let s = k.replace(/^(NAME|SPEC|PRESCRIPTED_name|PRESCRIPTED_adjective|EMPIRE_DESIGN|HUMAN\d?_CHR|[A-Z]+\d*_(CHR|CHA|PLANET|SHIP|FLEET|ARMY|STAR|SYSTEM))_/, '');
    return s.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  }
  let male = false; // some names carry a second form for men: "아부리아|||masc:아부리우스"
  const form = v => { if (typeof v !== 'string' || !v.includes('|||')) return v; const p = v.split('|||'); const m = male && p.find(x => x.startsWith('masc:')); return m ? m.slice(5) : p[0]; };
  function resolveFor(n, isMale) { male = !!isMale; try { return resolve(n); } finally { male = false; } }
  function cleanup(s) {
    return String(s).replace(/§[A-Za-z!]/g, '').replace(/£[a-z_]+£?/g, '').replace(/\s+/g, ' ').trim();
  }
  const ROMAN = ['', ' I', ' II', ' III', ' IV', ' V'];
  // key families whose display name lives under another key
  const ALIAS = [[/^tr_([a-z_]+)$/, 'tradition_$1'], [/^(wg_.+)$/, 'war_goal_$1'], [/^(cb_.+)$/, 'casus_belli_$1'], [/^(diplo_stance_[a-z]+)_.+$/, '$1'], [/^(.+)$/, '$1_name']];
  function text(key, depth) { // plain key lookup
    if (key == null) return '';
    key = String(key);
    depth = depth || 0;
    if (has(key)) {
      let v = form(dict[key]);
      if (depth < 4) v = v.replace(/\$([A-Za-z0-9_\.]+)\$/g, (m, k2) => (k2 !== key && has(k2) ? text(k2, depth + 1) : /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(k2) ? pretty(k2) : m)); // a name the game text refers to but does not have
      return cleanup(v);
    }
    if (depth < 3) for (const [re, to] of ALIAS) { const k2 = key.replace(re, to); if (k2 !== key && has(k2)) return text(k2, depth + 1); }
    const m = /^(.*)_(\d)$/.exec(key);
    if (m && (has(m[1]) || has(m[1].replace(/^tr_/, 'tradition_')))) return text(m[1], depth + 1) + (ROMAN[+m[2]] || ' ' + m[2]);
    return pretty(key);
  }
  // the game's number rules: "n10+1:$C$st" is for a multiple of 10 plus 1, "n100+10+(0-9)" adds a range, a plain number is that number
  const fits = (rule, n) => { const m = /^n(\d+)\+(\d+)(?:\+\((\d+)-(\d+)\))?$/.exec(rule); if (!m) return +rule === n; const r = n % +m[1] - +m[2]; return r >= +(m[3] || 0) && r <= +(m[4] || 0); };
  function vars(n) {
    const m = {};
    let v = n && n.variables;
    if (!v) return m;
    if (!Array.isArray(v)) v = [v];
    for (const e of v) if (e && e.key !== undefined) m[String(e.key)] = e.value;
    return m;
  }
  function adj(n) { // resolve something meant as adjective wrapping var 1
    return resolve(n, true);
  }
  function resolve(n, adjMode) {
    if (n == null) return '';
    if (typeof n === 'string' || typeof n === 'number') return text(String(n));
    if (n.literal === 'yes' && n.key) return String(n.key);
    if (n.full_names) return resolve(n.full_names);
    if (n.first_name !== undefined || n.second_name !== undefined) {
      const a = n.first_name ? resolve(n.first_name) : '';
      const b = n.second_name ? resolve(n.second_name) : '';
      return (a + ' ' + b).trim();
    }
    const key = n.key; const V = vars(n);
    if (key === undefined) return '';
    if (key === '%ADJECTIVE%') {
      const a = V.adjective !== undefined ? resolve(V.adjective) : '';
      const b = V['1'] !== undefined ? resolve(V['1']) : '';
      return (a + ' ' + b).trim();
    }
    if (key === '%ADJ%') return V['1'] !== undefined ? resolve(V['1'], true) : '';
    if (/^%LEADER_\d%$/.test(key) || key === '%REGNAL_NAME%') {
      const parts = Object.keys(V).filter(k => /^\d+$/.test(k)).sort().map(k => resolve(V[k]));
      return parts.join(' ').trim();
    }
    if (key === '%SEQ%') { // sequence names: "$ORD$ 함대" -> "제6 함대"
      let num = V.num !== undefined ? resolve(V.num) : '';
      let fmt = V.fmt !== undefined ? resolve(V.fmt) : '';
      fmt = fmt.replace(/(-1,\s*)?((?:[n\d+()-]+:[^,|]*,\s*)*)def:(\S*)/g, (m, from0, rules, rest) => { if (from0) num = String(num - 1); for (const r of rules.split(/,\s*/)) { const i = r.indexOf(':'); if (i > 0 && fits(r.slice(0, i), +num)) return r.slice(i + 1); } return rest; });
      const out = fmt.replace(/\$(NUM|num|C|CC|CC0|C0|O|R|N|ORD|ORD0|CARD|HEX)\$/g, num);
      return cleanup(out === fmt && num ? fmt + ' ' + num : out);
    }
    if (key === '%ACRONYM%') return '';
    let tpl = has(key) ? form(dict[key]) : null;
    if (tpl === null) {
      // unknown key: literal custom name or unknown mod key
      const keys = Object.keys(V);
      if (keys.length === 0) return pretty(key);
      tpl = pretty(key) + (V['1'] !== undefined ? ' $1$' : '');
    }
    tpl = String(tpl);
    let used1 = false;
    let out = tpl.replace(/\$([A-Za-z0-9_\.|]+)\$/g, (m, name) => {
      const nm = name.split('|')[0];
      if (nm === '1') used1 = true;
      if (V[nm] !== undefined) return resolve(V[nm]);
      return has(nm) ? text(nm) : '';
    });
    out = out.replace(/\[([A-Za-z0-9_\.:]+)\]/g, (m, name) => (V[name] !== undefined ? resolve(V[name]) : ''));
    if (adjMode && !used1 && V['1'] !== undefined) out = out + ' ' + resolve(V['1']);
    return cleanup(out);
  }
  return { setDict, addDict, resolve, resolveFor, text, pretty, has };
})();
if (typeof module !== 'undefined') module.exports = Loc;
