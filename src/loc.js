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
  // The game's grammar tags. A name can carry one, "티투스&!masc", and a name beside it can come in several forms, "아부리아|||masc:아부리우스": the form whose tags are all present wins. The game never shows the tags themselves.
  // Languages with cases and genders go further, Russian most of all: every form can carry its own tags ("Мандат&!masc|||gen:Мандата&!masc"), a place in a format can ask for a form ("$2&gen$" is name 2 in the genitive, "$3&cap$" with a capital), and "&!1" gives a name the tags of its part 1
  const TAG = /&!\s*([A-Za-z0-9_]+(?:\s*,\s*[A-Za-z0-9_]+)*)/g;
  let male = false, near = null, want = null; // male: the leader's own gender, for a name that carries no tag. near: the tags of the names being put together. want: the forms the place being filled asks for
  const tagsOf = (v, t) => { if (typeof v === 'string' && v.includes('&!')) for (const m of v.matchAll(TAG)) for (const x of m[1].split(',')) t.add(x.trim()); return t; };
  // the tags a name carries as a whole: its own, those of the part a number points at, and for an adjective with its noun the noun's
  const own = (x, t, d) => {
    const key = x && typeof x === 'object' ? x.key : x; if (typeof key !== 'string' || d > 4) return t; const V = x && typeof x === 'object' ? vars(x) : {};
    if (key === '%ADJECTIVE%') return V['1'] !== undefined ? own(V['1'], t, d + 1) : t;
    if (key === '%ADJ%') { const A = V['1'] && typeof V['1'] === 'object' ? vars(V['1']) : {}; return A['1'] !== undefined ? own(A['1'], t, d + 1) : t; }
    if (!has(key) || !String(dict[key]).includes('&!')) return t;
    for (const m of String(dict[key]).matchAll(TAG)) for (const y of m[1].split(',')) { const g = y.trim(); if (!/^\d+$/.test(g)) t.add(g); else if (V[g] !== undefined) own(V[g], t, d + 1); }
    return t;
  };
  const tagsIn = V => { const t = new Set(); let parts = false; for (const k in V) { parts = true; own(V[k], t, 0); } return parts ? t : new Set(near || []); }; // the tags of a name's own parts; a name without parts keeps the tags it was given from outside (a family name beside a first name)
  const among = (t, f) => { const old = near; near = t; try { return f(); } finally { near = old; } };
  const asking = (t, f) => { const old = want; want = t; try { return f(); } finally { want = old; } };
  const form = v => {
    if (typeof v !== 'string' || !v.includes('|||')) return v;
    const p = v.split('|||'); let best = p[0], n = 0;
    for (let i = 1; i < p.length; i++) { const c = p[i].indexOf(':'); if (c < 1) continue; const need = p[i].slice(0, c).split(',').map(x => x.trim()); if (need.length > n && need.every(x => /^[A-Za-z_]\w*$/.test(x) && ((near && near.has(x)) || (want && want.has(x)) || (male && x === 'masc')))) { best = p[i].slice(c + 1); n = need.length; } }
    return best;
  };
  // An adjective that has forms with a place for its noun, beside a noun that carries no tag (a name the game made up): the plain form would leave a bare stem, "Космическ". It takes the first form with a place for the noun, in the form asked for where there is one
  const withNoun = v => { let best = null, n = 99; for (const f of String(v).split('|||').slice(1)) { const c = f.indexOf(':'); if (c < 1 || !/\$1[$&]/.test(f)) continue; const need = f.slice(0, c).split(',').map(x => x.trim()), cost = need.filter(x => !(want && want.has(x))).length + 10 * (want ? [...want].filter(x => !need.includes(x)).length : 0); if (cost < n) { n = cost; best = f.slice(c + 1); } } return best; };
  function resolveFor(n, isMale) { male = !!isMale; try { return resolve(n); } finally { male = false; } }
  function cleanup(s) {
    return String(s).replace(TAG, '').replace(/§[A-Za-z!]/g, '').replace(/£[a-z_]+£?/g, '').replace(/\s+/g, ' ').trim();
  }
  const ROMAN = ['', ' I', ' II', ' III', ' IV', ' V'];
  // key families whose display name lives under another key
  const ALIAS = [[/^tr_([a-z_]+)$/, 'tradition_$1'], [/^(wg_.+)$/, 'war_goal_$1'], [/^(cb_.+)$/, 'casus_belli_$1'], [/^(diplo_stance_[a-z]+)_.+$/, '$1'], [/^(.+)$/, '$1_name']];
  function text(key, depth) { // plain key lookup
    if (key == null) return '';
    key = String(key);
    depth = depth || 0;
    if (has(key)) {
      let v = String(form(dict[key])).replace(TAG, ''); // before other names go in: a tag can stand right before the place of the next word
      if (depth < 4) v = v.replace(/\$([A-Za-z0-9_\.]+)(?:&[^$]*)?\$/g, (m, k2) => (k2 !== key && has(k2) ? text(k2, depth + 1) : /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(k2) ? pretty(k2) : m)); // a name the game text refers to but does not have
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
  // An adjective and its noun, put together the way the language's adj_format says: "adj $1$", "$1$ adj" (French, Spanish, Portuguese), "adj-$1$" (German), "adj$1$" (Chinese). Where the format has forms, the noun's tags and the form asked for pick one: "adjого $1$"
  function joined(a, n, t, alone) {
    const fmt = among(t, () => form(has('adj_format') && String(dict.adj_format).includes('adj') ? String(dict.adj_format) : 'adj $1$'));
    const out = String(fmt).replace(TAG, '').replace(/adj|\$1\$/g, m => (m === 'adj' ? a : n));
    return cleanup(alone ? out.replace(/^[\s-]+|[\s-]+$/g, '') : out);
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
      const A = V.adjective, ak = A && typeof A === 'object' ? A.key : A, noun = V['1'];
      if (typeof ak === 'string' && has(ak) && /\$1[$&]/.test(String(dict[ak]))) return resolve(noun !== undefined ? { key: ak, variables: [{ key: '1', value: noun }] } : A); // an adjective that brings its own forms with the noun's place in them: "Глебсигская $1$"
      const t = noun !== undefined ? own(noun, new Set(), 0) : new Set(); // alone, only a form its place asks for: the tags of the names around it are not its noun's ("$2$ого государства" wants the bare word)
      return joined(A !== undefined ? among(t, () => resolve(A)) : '', noun !== undefined ? resolve(noun) : '', t, noun === undefined);
    }
    if (key === '%ADJ%') return V['1'] !== undefined ? resolve(V['1'], true) : '';
    if (/^%LEADER_\d%$/.test(key) || key === '%REGNAL_NAME%') {
      const parts = among(tagsIn(V), () => Object.keys(V).filter(k => /^\d+$/.test(k)).sort().map(k => resolve(V[k]))); // a family name takes its form from the first name's tag
      return parts.join(' ').trim();
    }
    if (key === '%SEQ%') { // sequence names: "$ORD$ 함대" -> "제6 함대"
      let num = V.num !== undefined ? resolve(V.num) : '';
      let fmt = V.fmt !== undefined ? resolve(V.fmt) : '';
      let put = false; const plain = r => (/^N(?![a-z]{2})/.test(r) && !r.includes('$') ? (put = true, num + r.slice(1)) : r); // "N.ª": a bare N stands for the number itself
      fmt = fmt.replace(/(-1,\s*)?((?:[n\d+()-]+:[^,|]*,\s*)*)def:(\S*)/g, (m, from0, rules, rest) => { if (from0) num = String(num - 1); for (const r of rules.split(/,\s*/)) { const i = r.indexOf(':'); if (i > 0 && fits(r.slice(0, i), +num)) return plain(r.slice(i + 1)); } return plain(rest); });
      const out = fmt.replace(/\$(NUM|num|C|CC|CC0|C0|O|R|N|ORD|ORD0|CARD|HEX)\$/g, num);
      return cleanup(out === fmt && num && !put ? fmt + ' ' + num : out);
    }
    if (key === '%ACRONYM%') return '';
    if (key === '%PREFIX%') { // one word from an adjective and an ending, "Vailon" + "ology". A rule named after the adjective's last letter (pref_NNu) can tag it, and the ending then takes the form for that tag: "Giranshu" + "dom"
      const a = V.adjective !== undefined ? resolve(V.adjective) : '', rk = 'pref_NN' + a.slice(-1).toLowerCase(), rule = a && has(rk) && String(dict[rk]).includes('*') ? String(dict[rk]) : '*';
      const end = V['1'] !== undefined ? among(tagsOf(rule, new Set(near || [])), () => resolve(V['1'])) : '';
      return cleanup((has('pref_format') && String(dict.pref_format).includes('*') ? String(dict.pref_format) : '*$1$').replace('*', () => rule.replace(TAG, '').replace('*', () => a)).replace('$1$', () => end));
    }
    const mine = tagsIn(V);
    let tpl = has(key) ? among(mine, () => form(dict[key])) : null;
    if (tpl !== null && V['1'] !== undefined && !/\$1[$&]/.test(tpl)) { const w = withNoun(dict[key]); if (w !== null) tpl = w; }
    if (tpl === null) {
      // unknown key: literal custom name or unknown mod key
      const keys = Object.keys(V);
      if (keys.length === 0) return pretty(key);
      tpl = pretty(key) + (V['1'] !== undefined ? ' $1$' : '');
    }
    tpl = String(tpl).replace(TAG, '');
    let used1 = false;
    return among(mine, () => {
      let out = tpl.replace(/\$([A-Za-z0-9_\.|]+?)(?:&\s*([A-Za-z0-9_,\s]*?))?\s*\$/g, (m, name, ask) => {
        const nm = name.split('|')[0];
        if (nm === '1') used1 = true;
        const put = () => (V[nm] !== undefined ? resolve(V[nm]) : has(nm) ? text(nm) : '');
        return ask ? asking(new Set(ask.split(',').map(x => x.trim())), put) : put(); // a place that asks for a form; a place that asks for none passes on what the whole name was asked for
      });
      out = out.replace(/\[([A-Za-z0-9_\.:]+)(?:&[^\]]*)?\]/g, (m, name) => (V[name] !== undefined ? resolve(V[name]) : ''));
      if (adjMode && !used1 && V['1'] !== undefined) out = joined(cleanup(out), resolve(V['1']), own(V['1'], new Set(), 0), false);
      return cleanup(out);
    });
  }
  return { setDict, addDict, resolve, resolveFor, text, pretty, has };
})();
if (typeof module !== 'undefined') module.exports = Loc;
