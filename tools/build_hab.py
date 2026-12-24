# Collects what the game says about habitability -> src/hab.json
# usage: python3 -I build_hab.py <Stellaris/common> <out.json>
# pref: preference trait -> {planet class: percent}; tol: other trait -> percent added on every world;
# cls: planet class that can be settled -> [percent added for every species, climate]
import re, json, sys, glob, os
R = sys.argv[1].rstrip('/') + '/'
clean = lambda p: re.sub(r'#[^\n]*', '', open(p, encoding='utf-8-sig', errors='replace').read())
def blocks(t):
    i = 0
    for m in re.finditer(r'^([A-Za-z_][\w.\-]*)\s*=\s*\{', t, re.M):
        if m.start() < i: continue
        d, j = 1, m.end()
        while d and j < len(t):
            c = t[j]; d += c == '{'; d -= c == '}'; j += 1
        i = j; yield m.group(1), t[m.end():j - 1]
def inner(b, name):  # the first inner block "name = { ... }" directly below this one
    d = 0
    for m in re.finditer(r'[{}]|\b' + name + r'\s*=\s*\{', b):
        s = m.group(0)
        if s == '{': d += 1
        elif s == '}': d -= 1
        elif d == 0:
            e, j = 1, m.end()
            while e and j < len(b):
                c = b[j]; e += c == '{'; e -= c == '}'; j += 1
            return b[m.end():j - 1]
        else: d += 1
    return ''
def pct(v):
    try: return round(float(v) * 100)
    except ValueError: return None
pref, tol, cls = {}, {}, {}; GV = {}
for p in sorted(glob.glob(R + 'scripted_variables/*.txt')): GV.update(re.findall(r'^\s*(@\w+)\s*=\s*([\d.\-]+)', clean(p), re.M))
for p in sorted(glob.glob(R + 'traits/*.txt')):
    t = clean(p); var = dict(GV); var.update(re.findall(r'^\s*(@\w+)\s*=\s*([\d.\-]+)', t, re.M))
    for k, b in blocks(t):
        if not k.startswith('trait_'): continue
        m = inner(b, 'modifier'); val = lambda v: var.get(v, v)
        h = {c: pct(val(v)) for c, v in re.findall(r'\b(pc_\w+)_habitability\s*=\s*([@\w.\-]+)', m) if pct(val(v)) is not None}
        if h: pref[k] = h
        e = re.search(r'\bpop_environment_tolerance\s*=\s*([@\w.\-]+)', m)
        if e and pct(val(e.group(1))) is not None: tol[k] = pct(val(e.group(1)))
for p in sorted(glob.glob(R + 'planet_classes/*.txt')):
    t = clean(p)
    for k, b in blocks(t):
        if not k.startswith('pc_') or not re.search(r'\bcolonizable\s*=\s*yes', b): continue
        e = re.search(r'\bpop_environment_tolerance\s*=\s*([\d.\-]+)', inner(b, 'modifier')); c = re.search(r'\bclimate\s*=\s*"?(\w+)', b)
        cls[k] = [pct(e.group(1)) if e else 0, c.group(1) if c else '']
json.dump({'pref': pref, 'tol': tol, 'cls': cls}, open(sys.argv[2], 'w'), separators=(',', ':'), sort_keys=True)
print(len(pref), 'preference traits,', len(tol), 'tolerance traits,', len(cls), 'classes,', os.path.getsize(sys.argv[2]), 'bytes')
