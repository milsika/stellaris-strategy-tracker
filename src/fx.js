// What a resolution, a policy, an edict, a perk or a civic does. The installed program reads the rules of the game and its mods (app/Rules.cs); here they become lines to read. Without the game there are no effects, only names.
const Fx = (() => {
  let all = null, W = {}, byName = null, heads = null; const made = new Map();
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function set(d) { all = d && typeof d === 'object' ? d : null; W = (all && all.w) || {}; byName = heads = null; made.clear(); }
  const w = k => W[String(k).toLowerCase()];

  // ---------- the game's texts: "$key$" is another text, "[scope.GetName]" a name, "§G ... §!" a colour, "£icon£" a picture
  // "[GetPriest]" and the like name another text; "[worker.GetNamePlural]" is the name of a job or a class; what only exists while the game runs ("[FirstSleeper.GetName]") stays open
  function call(c, depth) {
    if (depth > 6) return ''; const q = /^'([^']+)'(?:\s*,\s*([\s\S]*))?$/.exec(c); if (q) { const k = q[1].split(':').pop(); return q[2] ? q[2] : w(k) !== undefined ? open(w(k), depth + 1) : ''; }
    const p = c.split('.'), f = p[p.length - 1], to = w('@' + f); if (to !== undefined && w(to) !== undefined) return open(w(to), depth + 1); if (/Icon|Color/.test(f) || p.length < 2) return '';
    for (const k of /Plural/.test(f) ? [`job_${p[0]}_plural`, `${p[0]}_plural`, 'job_' + p[0], p[0]] : ['job_' + p[0], p[0]]) if (w(k) !== undefined) return open(w(k), depth + 1); return /GetName/.test(f) ? '…' : '';
  }
  function open(raw, depth) {
    let v = String(raw).split('|||')[0].replace(/&![A-Za-z0-9_, ]+/g, '').replace(/\\n/g, '\n').replace(/\$TABBED_NEW_LINE\$/g, '\n- ').replace(/\$NEW_LINE\$/g, '\n').replace(/£([^£\s]+)£?/g, '\u0001$1\u0002');
    v = v.replace(/\$([A-Za-z0-9_.\-]+)(?:[|&][^$]*)?\$/g, (m, k) => { const t = depth < 6 ? w(k) : undefined; return t !== undefined ? open(t, depth + 1) : ''; });
    return v.replace(/\[([^\]]*)\]/g, (m, c) => call(c, depth));
  }
  // a picture of a resource next to a number is its unit ("£influence£ 25"); it becomes the name, unless the name is written beside it already. Every other picture goes
  const UNIT = { physics: 'physics_research', society: 'society_research', engineering: 'engineering_research', trade_value: 'trade' }, UNITS = new Set('energy minerals food consumer_goods alloys influence unity trade physics_research society_research engineering_research exotic_gases rare_crystals volatile_motes sr_zro sr_dark_matter sr_living_metal minor_artifacts astral_threads menace'.split(' '));
  const PIC = /\u0001([^\u0002]*)\u0002/g, flatten = t => t.replace(/§./g, '').replace(PIC, ' ').replace(/\s+/g, ' ');
  const pics = t => (t.includes('\u0001') ? t.replace(PIC, (m, x, at) => { const k = UNIT[x] || x; if (!UNITS.has(k) || w(k) === undefined) return ''; const n = open(w(k), 1).replace(/§./g, '').replace(PIC, '').trim(), a = flatten(t.slice(0, at)).trimEnd(), b = flatten(t.slice(at + m.length)).trimStart(); if (!n || a.slice(-n.length - 4).includes(n) || b.slice(0, n.length + 4).includes(n)) return ''; return /^[-+]?\d/.test(b) ? n + ' ' : /\d%?$/.test(a) ? ' ' + n : ''; }) : t);
  // Korean texts leave the particle open where a name is filled in, "(이)가"; the last letter of the name decides it
  const [I, GA, EUL, REUL, EUN, NEUN, WA, GWA, EU, RO] = [51060, 44032, 51012, 47484, 51008, 45716, 50752, 44284, 51004, 47196].map(c => String.fromCharCode(c));
  const PAIR = { [`(${I})${GA}`]: [I, GA], [`${I}(${GA})`]: [I, GA], [`${EUL}(${REUL})`]: [EUL, REUL], [`(${EUL})${REUL}`]: [EUL, REUL], [`${EUN}(${NEUN})`]: [EUN, NEUN], [`(${EUN})${NEUN}`]: [EUN, NEUN], [`${WA}(${GWA})`]: [GWA, WA], [`${GWA}(${WA})`]: [GWA, WA], [`(${EU})${RO}`]: [EU + RO, RO] };
  const josa = t => (/\([\uC774\uAC00\uC744\uB97C\uC740\uB294\uC640\uACFC\uC73C]\)/.test(t) ? t.replace(/([\uAC00-\uD7A3])((?:§.|["'”’])*)(\(\uC774\)\uAC00|\uC774\(\uAC00\)|\uC744\(\uB97C\)|\(\uC744\)\uB97C|\uC740\(\uB294\)|\(\uC740\)\uB294|\uC640\(\uACFC\)|\uACFC\(\uC640\)|\(\uC73C\)\uB85C)/g, (m, c, mid, q) => { const e = (c.charCodeAt(0) - 44032) % 28; return c + mid + PAIR[q][q.endsWith(RO) ? (e && e !== 8 ? 0 : 1) : e ? 0 : 1]; }) : t);
  const bare = t => josa(pics(t)).replace(/§./g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/\(\s*\)/g, '').replace(/([(\uFF08]) /g, '$1').replace(/ ([,.:])/g, '$1').trim();
  const HUE = { G: 'pos', R: 'neg' };
  const paint = t => { let out = '', deep = 0; for (const p of t.split(/(§.)/)) { if (/^§.$/.test(p)) { if (p[1] === '!') { if (deep) { out += '</b>'; deep--; } } else { out += `<b class="${HUE[p[1]] || 'fxh'}">`; deep++; } } else out += esc(p); } return (out + '</b>'.repeat(deep)).replace(/[ \t\u00a0]+/g, ' ').replace(/([(\uFF08]) /g, '$1').trim(); };
  const said = (k, cut) => { const r = w(k); if (r === undefined) return []; return (cut ? cut(open(r, 0)) : open(r, 0)).split('\n').map(l => l.trim()).map(l => josa(pics(l))).filter(l => bare(l).replace(/^[-•]\s*/, '')).map(l => { const sub = /^((?:§.)*)[-•]\s*/.exec(l), v = sub ? sub[1] + l.slice(sub[0].length) : l; return { t: bare(v), h: paint(v), ...(sub ? { sub: 1 } : {}) }; }); };

  // ---------- numbers: a share is shown in percent, a count as it is; for costs and the like less is better
  const LESS = /upkeep|_cost|crime|deviancy|_time(_|$)|usage|exhaustion|empire_size|cooldown|penalty|_fee|friction|decay|negative_traits|difficulty_add|storm_attraction|damage_taken|habitability_.*_upkeep/, MORE = /encryption|difficulty_vs|infiltration_difficulty|first_contact|claim_influence_cost_against/;
  const share = (k, v) => /_mult$|_perc$/.test(k) || (/_add$/.test(k) ? /hardening|evasion|accuracy|chance/.test(k) && Math.abs(v) <= 1 : !/^monthly_loyalty|^country_trust|_cap$|_size$|capacity|_skill$|rivalries|subjects|intel$/.test(k) && Math.abs(v) <= 3 && !(Number.isInteger(v) && Math.abs(v) > 1));
  const figure = (k, v) => { const p = share(k, v), a = Math.round(Math.abs(p ? v * 100 : v) * 100) / 100; return (v < 0 ? '-' : '+') + a.toLocaleString(typeof LM !== 'undefined' && LM.html ? LM.html : 'ko') + (p ? '%' : ''); };
  function mod([k, v]) { const l = w('mod_' + k); if (l === undefined) return null; const n = bare(open(l, 0).replace(/\n/g, ' ')).replace(/[:：]$/, ''); if (!n) return null; if (v === null) return { t: n, h: esc(n), n }; const good = (v > 0) !== (LESS.test(k) && !MORE.test(k)); const f = figure(k, v); return { n, k, v, f, good, t: `${n} ${f}`, h: `${esc(n)} <b class="${good ? 'pos' : 'neg'}">${esc(f)}</b>` }; }

  // ---------- when an effect only counts for some
  const YES = { is_in_breach_of_any: '규탄받거나 은하법을 어긴 나라', has_modifier: '', is_galactic_emperor: '은하 황제', is_galactic_custodian: '은하 관리인', is_part_of_galactic_council: '평의회 회원국', is_gestalt: '군체 의식과 기계 지능', is_synthetic_empire: '합성 종족의 나라', is_machine_empire: '기계 지능', is_hive_empire: '군체 의식', is_megacorp: '거대 기업', is_nomadic: '유랑 제국', any_controlled_fleet: '용병 함대를 고용한 나라' }, NO = { is_part_of_galactic_council: '평의회 밖의 회원국', is_gestalt: '군체 의식과 기계 지능이 아닌 나라', is_machine_empire: '기계 지능이 아닌 나라', is_hive_empire: '군체 의식이 아닌 나라', is_megacorp: '거대 기업이 아닌 나라', is_nomadic: '성계를 가진 나라' };
  const WHO = { member: '연방 회원국마다', leader: '연방 의장국', federation: '연방 전체', envoy: '연방 사절', relay_network: '중계망으로 이어진 곳', planet: '행성마다', use: '사용하면' };
  // a storm acts on what lies inside it, whoever owns it; its conditions are the same for every storm, so they stay out but for the one that a shelter softens
  const INSIDE = { planet: '행성', fleet: '함대', ship: '군함', system: '성계' }; let storm = false;
  function when(g) { if (storm) return (INSIDE[g.who] || '나라') + ((g.if || []).some(q => q[0] === 'mult') && g.who === 'planet' ? '(폭풍 대비 시설이 있으면 줄어듦)' : ''); const l = []; if (g.who && WHO[g.who]) l.push(WHO[g.who]); const c = g.if || []; if (c.length) { const y = c.filter(q => q[1] !== 'no' && YES[q[0]]).map(q => YES[q[0]]), no = c.filter(q => q[1] === 'no' && NO[q[0]]).map(q => NO[q[0]]), pick = y.length ? y.slice(0, 1) : no.slice(0, 1); l.push(pick[0] || (c.some(q => q[0] === 'mult') ? '나라 사정에 따라 커지는 효과(기본값)' : '조건이 맞을 때')); } return l.join(', '); }

  function put(e, into, seen) { // one list of entries as lines; the same modifier from several steps of a resolution adds up
    const sum = new Map(); for (const x of e) {
      if (typeof x === 'string') { for (const q of said(x)) if (!seen.has(q.t) && !titles().has(q.t)) { seen.add(q.t); into.push(q); } continue; }
      if (Array.isArray(x)) { const had = sum.get(x[0]); if (had && x[1] !== null && had[1] !== null) { had[1] = Math.round((had[1] + x[1]) * 1e6) / 1e6; continue; } if (had) continue; const c = [x[0], x[1]]; sum.set(x[0], c); into.push(c); continue; }
      const l = []; put(x.e, l, seen); if (l.length) into.push({ head: when(x), l });
    }
    for (let i = 0; i < into.length; i++) if (Array.isArray(into[i])) { const m = into[i][1] === 0 ? null : mod(into[i]); if (m) into[i] = m; else into.splice(i--, 1); }
  }
  const nameKey = (kind, key) => (kind === 'edict' ? 'edict_' + key : key), title = (kind, key) => { const r = w(nameKey(kind, key)); return r === undefined ? '' : bare(open(r, 0).replace(/\n/g, ' ')); };
  const titles = () => heads || (heads = new Set(Object.keys((all && all.res) || {}).map(k => title('res', k)))); // a line that only names a resolution says nothing
  const flat = t => String(t).toLowerCase().replace(/\s+/g, ' ').trim();
  function keyOf(kind, name) { if (!all || !name) return null; if (!byName) byName = {}; const m = byName[kind] || (byName[kind] = new Map(Object.keys(all[kind] || {}).reverse().map(k => [(kind === 'policy' && all[kind][k].p ? flat(bare(open(w('policy_' + all[kind][k].p) || '', 0))) + '|' : '') + flat(title(kind, k)), k]))); return m.get(kind === 'policy' ? name.split('|').map(flat).join('|') : flat(name)) || null; } // a policy's choice goes by both names, "policy|choice"
  // { l: lines, c: cost, b: breaking it is against the law, s: a sanction, o: done once } or null
  function of(kind, key, name) {
    if (!all || !all[kind]) return null; const k = key && all[kind][key] ? key : keyOf(kind, name); if (!k) return null; const id = kind + ':' + k; if (made.has(id)) return made.get(id);
    const r = all[kind][k], l = []; storm = kind === 'storm'; put(r.e || [], l, new Set([title(kind, k)])); storm = false; if (!l.length && kind !== 'storm' && w(k + '_desc') !== undefined) { let told = 1; l.push(...said(k + '_desc', kind === 'policy' ? t => { if (!/\n\s*\n/.test(t.trim())) return t; told = 0; return t.trim().replace(/^[^\n]*\n/, ''); } : null).map(q => ({ ...q, ...(told ? { about: 1 } : {}) }))); } // a policy's text opens with a sentence of colour; what it does comes after the empty line
    const out = { k, l, ...(kind === 'storm' ? { say: w(k + '_desc') !== undefined ? bare(open(w(k + '_desc'), 0)) : '', after: (r.a || []).map(x => { const m = []; put(x, m, new Set()); return m; }) } : {}), d: r.d, b: r.b, s: r.s, h: r.h, o: r.o, t: r.t, lv: r.l, c: (r.c || []).map(([n, v]) => `${w(n) !== undefined ? bare(open(w(n), 0)) : n} ${v}`) }; made.set(id, out.l.length ? out : null); return made.get(id);
  }
  // the chapters of an excavation, 0 when the game does not say
  const steps = k => (all && all.site && all.site[k] && all.site[k].n) || 0;
  const li = q => (q.head !== undefined ? `<li class="fxg"><span>${esc(q.head)}</span><ul>${q.l.map(li).join('')}</ul></li>` : `<li${q.sub ? ' class="fxs"' : ''}>${q.h}</li>`);
  const html = (kind, key, name) => { const r = of(kind, key, name); return r ? `<ul class="fx${r.l.every(q => q.about) ? ' mut' : ''}">${r.l.map(li).join('')}</ul>` : ''; };
  const words = l => l.map(q => (q.head !== undefined ? `[${q.head}] ${words(q.l)}` : q.t)).join('; ').replace(/[:：];/g, ':').replace(/([.。]);/g, '$1');
  const plain = (kind, key, name) => { const r = of(kind, key, name); return r && !(kind === 'policy' && r.l.every(q => q.about)) ? words(r.l) : ''; }; // a policy that only comes with a sentence of colour has nothing to add in words
  // the passed resolutions that count: a higher step of a chain takes the place of the lower one, a repeal ends what it names, and some are done once and over
  function inForce(pass) {
    if (!all || !all.res) return null; const l = pass.map(r => ({ r, k: r.k && all.res[r.k] ? r.k : keyOf('res', r.n), at: String(r.d || '').split('.').reduce((a, x) => a * 400 + +x, 0) })), out = new Map(), at = new Map(l.filter(q => q.k).map(q => [q.k, q]));
    const below = (k, seen) => { for (const a of (all.res[k] && all.res[k].a) || []) if (!seen.has(a) && all.res[a] && all.res[a].l && all.res[k].l > all.res[a].l) { seen.add(a); below(a, seen); } return seen; };
    for (const q of l) { if (!q.k) { out.set(q.r, 'on'); continue; } const e = all.res[q.k]; out.set(q.r, e.o ? 'once' : 'on'); }
    for (const q of l) if (q.k) { const e = all.res[q.k]; for (const x of e.x || []) { const t = at.get(x); if (t && t.at <= q.at && t !== q) out.set(t.r, 'gone'); } }
    for (const q of l) if (q.k && out.get(q.r) === 'on') for (const b of below(q.k, new Set())) { const t = at.get(b); if (t && out.get(t.r) === 'on') out.set(t.r, 'low'); }
    return out;
  }
  // everything the given resolutions do, added up: { n: [[modifier line, sources]], g: [[whom, lines]], t: rules in words, by: [[name, its rules]] }
  function total(kind, list) {
    const num = new Map(), who = new Map(), txt = [], by = [], seen = new Set(); if (!all || !all[kind]) return null;
    const add = (m, x) => { const o = m.get(x[0]); if (o && x[1] !== null && o !== null) m.set(x[0], Math.round((o + x[1]) * 1e6) / 1e6); else if (!o) m.set(x[0], x[1]); };
    for (const { k, n } of list) { const id = k && all[kind][k] ? k : keyOf(kind, n); if (!id) continue; const own = []; for (const x of all[kind][id].e || []) { if (typeof x === 'string') { for (const q of said(x)) if (!seen.has(q.t) && !titles().has(q.t)) { seen.add(q.t); txt.push(q); own.push(q); } } else if (Array.isArray(x)) add(num, x); else { const h = when(x), m = who.get(h) || who.set(h, new Map()).get(h); for (const y of x.e) if (Array.isArray(y)) add(m, y); } } if (own.length) by.push([n, own]); }
    const lines = m => [...m].filter(x => x[1] !== 0).map(mod).filter(Boolean); return { n: lines(num), g: [...who].map(([h, m]) => [h, lines(m)]).filter(x => x[1].length), t: txt, by };
  }
  // a name that shows its effects when it is pointed at
  const tag = (kind, name, key, look) => { const r = of(kind, key, look || name); return r ? `<span class="fxn" tabindex="0" data-fx="${kind}" data-fk="${esc(r.k)}">${esc(name)}</span>` : esc(name); };
  return { set, of, inForce, total, html, plain, words, tag, title, steps, name: (kind, k) => title(kind, k), keyOf, has: () => !!all };
})();
if (typeof module !== 'undefined') module.exports = Fx;
