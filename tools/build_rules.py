# Collects every rule of the game that changes diplomatic weight -> src/rules.json
# usage: python3 -I build_rules.py <Stellaris/common> <out.json>
import re, json, os, sys, glob
TOK = re.compile(r'"[^"]*"|\{|\}|[<>!=?]=|[=<>]|[^\s{}=<>"#]+')
def parse(t, i=0):
    out = []
    while i < len(t):
        a = t[i]
        if a == '}': return out, i + 1
        if a == '{': v, i = parse(t, i + 1); out.append((None, v)); continue
        if i + 1 < len(t) and t[i + 1] in ('=', '<', '>', '<=', '>=', '!=', '==', '?='):
            b = t[i + 2] if i + 2 < len(t) else ''
            if b == '{': v, i = parse(t, i + 3)
            else: v = b.strip('"'); i += 3
            out.append((a.strip('"'), v))
        else: out.append((None, a.strip('"'))); i += 1
    return out, i
R = sys.argv[1].rstrip('/') + '/'; V = {}
def load(p): return parse(TOK.findall(re.sub(r'#[^\n]*', '', open(p, encoding='utf-8-sig', errors='replace').read())))[0]
def files(d): return sorted(glob.glob(R + d + '/*.txt'))
for p in files('scripted_variables'):
    for k, v in load(p):
        if k and k.startswith('@'): V[k] = v
A = {'diplo_weight_mult': 'all', 'diplo_weight_naval_mult': 'mil', 'diplo_weight_pops_mult': 'pop', 'diplo_weight_economy_mult': 'eco', 'diplo_weight_technology_mult': 'tech',
     'diplo_weight_delegate_mult': 'del', 'diplo_weight_council_mult': 'coun', 'diplo_weight_rivals_mult': 'riv'}
def num(v):
    v = V.get(v, v)
    try: return float(v)
    except (TypeError, ValueError): return None
def mods(b): # the plain "key = number" lines of one modifier block
    m = {}
    for k, v in b:
        if k in A and num(v) is not None: m[A[k]] = round(m.get(A[k], 0) + num(v), 4)
    return m
def get(b, *keys): return [v for k, v in b if k in keys and isinstance(v, list)]
def one(b, key): return next((v for k, v in b if k == key and not isinstance(v, list)), None)
def scan(d, *blocks):
    out = {}
    for p in files(d):
        T = load(p)
        for k, v in T:
            if k and k.startswith('@'): V[k] = v
        for k, v in T:
            if not k or not isinstance(v, list): continue
            m = {}
            for b in get(v, *blocks):
                for a, n in mods(b).items(): m[a] = round(m.get(a, 0) + n, 4)
            if m: out[k] = m
    return out
static = {}
for p in files('static_modifiers'):
    for k, v in load(p):
        if k and isinstance(v, list) and mods(v): static[k] = mods(v)
def expand(b): # a block that names static modifiers ("resolution_x = 1") and may hold direct values too
    m = mods(b)
    for k, v in b:
        if k in static and num(v):
            for a, n in static[k].items(): m[a] = round(m.get(a, 0) + n * num(v), 4)
    return m
res = {}
for p in files('resolutions'):
    for k, v in load(p):
        if not k or not isinstance(v, list): continue
        base, breach = {}, {}
        for b in get(v, 'modifier'):
            for a, n in expand(b).items(): base[a] = round(base.get(a, 0) + n, 4)
        for b in get(v, 'triggered_modifier'):
            pot = json.dumps(get(b, 'potential')); inner = [x for x in get(b, 'modifier')] or [b]; m = {}
            for x in inner:
                for a, n in expand(x).items(): m[a] = round(m.get(a, 0) + n, 4)
            if not m: continue
            to = breach if 'is_in_breach_of_any' in pot else None if get(b, 'potential') else base
            if to is None: print('conditional, skipped:', k, m, pot[:160]); continue
            for a, n in m.items(): to[a] = round(to.get(a, 0) + n, 4)
        fam = sorted(set(re.findall(r'"is_active_resolution", "(\w+)"', json.dumps(get(v, 'allow')))) | {k})
        if base or breach: res[k] = {'lv': int(num(one(v, 'level')) or 0), **({'m': base} if base else {}), **({'b': breach} if breach else {}), 'fam': fam}
# resolutions of one chain replace each other: name the chain after its first member
chain = {}
for k, r in res.items():
    if r['lv'] == 1 and len(r['fam']) > 1:
        for f in r['fam']: chain.setdefault(f, k)
for k, r in res.items():
    c = chain.get(k)
    if c: r['c'] = c
    del r['fam']
pol = {}
for p in files('policies'):
    for k, v in load(p):
        if not isinstance(v, list): continue
        for o in get(v, 'option'):
            m = {}
            for b in get(o, 'modifier'):
                m.update(mods(b))
            n = one(o, 'name')
            if n and m: pol[n] = m
def traits():
    out = {}
    for p in files('traits'):
        for k, v in load(p):
            if not k or not isinstance(v, list): continue
            for blk, tag in [('councilor_modifier', 'c'), ('triggered_councilor_modifier', 'c'), ('galcom_modifier', 'g'), ('triggered_galcom_modifier', 'g')]:
                for b in get(v, blk):
                    m = mods(b) or {}
                    for x in get(b, 'modifier'): m.update(mods(x))
                    if m: out.setdefault(k, {}).setdefault(tag, {}).update(m)
    return out
fed = {}
for p in files('federation_perks'):
    for k, v in load(p):
        if not isinstance(v, list): continue
        for b in get(v, 'leader_modifier'):
            if mods(b): fed[k] = mods(b)
relic = {}
for p in files('relics'):
    for k, v in load(p):
        if not isinstance(v, list): continue
        for b in get(v, 'triggered_country_modifier'):
            if mods(b): relic[k] = mods(b)
sit = {} # situations change the weight by stage or by the chosen approach
for p in files('situations'):
    for k, v in load(p):
        if not k or not isinstance(v, list): continue
        st = [mods(m) for g in get(v, 'stages') for _, b in g if isinstance(b, list) for m in (get(b, 'modifier')[:1] or [[]])]; ap = {}
        for b in get(v, 'approach'):
            for m in get(b, 'modifier'):
                if mods(m): ap[one(b, 'name')] = mods(m)
        if any(st) or ap: sit[k] = {**({'st': st} if any(st) else {}), **({'ap': ap} if ap else {})}
term = {} # agreement terms: o for the overlord, t for the subject
for p in files('agreement_term_values'):
    for k, v in load(p):
        if not k or not isinstance(v, list): continue
        for blk, tag in [('owner_modifier', 'o'), ('target_modifier', 't')]:
            for b in get(v, blk):
                if mods(b): term.setdefault(k, {})[tag] = mods(b)
seat = {} # council seats whose bonus grows with the leader's level
for p in files('governments/councilors'):
    for k, v in load(p):
        if k and isinstance(v, list):
            for b in get(v, 'modifier'):
                if mods(b): seat[k] = mods(b)
ten = {} # tenets of ideologies, one block per tier; those that grow with something the save does not hold are left out
for p in files('ideologies/tenets'):
    for k, v in load(p):
        if not k or not isinstance(v, list): continue
        t = []
        for b in get(v, 'tier'):
            m = {}
            for c in get(b, 'triggered_country_modifier', 'country_modifier'):
                if one(c, 'mult') is None and mods(c): m = mods(c)
            t.append(m)
        if any(t): ten[k] = t
patron = {} # passive accords unlock in the order they are written
for p in files('patrons'):
    for k, v in load(p):
        if not k or not isinstance(v, list): continue
        t = [next((mods(c) for c in get(b, 'triggered_modifier', 'modifier') if mods(c)), {}) for b in get(v, 'passive_accord')]
        if any(t): patron[k] = [t, [one(b, 'name') for b in get(v, 'passive_accord')]]
D = dict((k, v) for k, v in next(v for k, v in load(R + 'defines/00_defines.txt') if k == 'NGameplay')) if False else {}
raw = open(R + 'defines/00_defines.txt', encoding='utf-8-sig', errors='replace').read()
d = lambda n: float(re.search(rf'^\s*{n}\s*=\s*([-\d.]+)', raw, re.M).group(1))
out = {'f': {'mil': d('DIPLOMACY_WEIGHT_NAVAL_FACTOR'), 'pop': d('DIPLOMACY_WEIGHT_POP_BASE'), 'hap': d('DIPLOMACY_WEIGHT_POP_HAPPINESS'), 'eco': d('DIPLOMACY_WEIGHT_ECONOMY_FACTOR'), 'tech': d('DIPLOMACY_WEIGHT_TECHNOLOGY_FACTOR'), 'vacant': d('DIPLOMACY_WEIGHT_NO_LEADER_PENALTY')},
  'pol': pol, 'perk': scan('ascension_perks', 'modifier'), 'trad': scan('traditions', 'modifier'), 'tech': scan('technology', 'modifier'), 'civ': scan('governments/civics', 'modifier'), 'edict': scan('edicts', 'modifier'),
  'agenda': scan('council_agendas', 'modifier'), 'mega': scan('megastructures', 'country_modifier'), 'fed': fed, 'relic': relic, 'trait': traits(), 'sit': sit, 'term': term, 'seat': seat, 'branch': scan('buildings', 'country_modifier'), 'mod': static, 'res': res, 'ten': ten, 'patron': patron}
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print({k: len(v) for k, v in out.items()}, os.path.getsize(sys.argv[2]))
