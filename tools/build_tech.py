# Collects what kind of technology each one is -> src/tech.json
# usage: python3 -I build_tech.py <Stellaris/common> <out.json>
# each technology: [area 0 physics 1 society 2 engineering, tier, category, flags (1 rare, 2 dangerous, 4 repeatable, 8 known from the start), base cost]
import re, json, sys, glob, os
R = sys.argv[1].rstrip('/') + '/'; out = {}; AREA = {'physics': 0, 'society': 1, 'engineering': 2}
clean = lambda p: re.sub(r'#[^\n]*', '', open(p, encoding='utf-8-sig', errors='replace').read())
var = {}
for p in sorted(glob.glob(R + 'scripted_variables/*.txt')): var.update(re.findall(r'^(@\w+)\s*=\s*([\d.\-]+)', clean(p), re.M))
def blocks(t):  # top-level "name = { ... }"
    i = 0
    for m in re.finditer(r'^([A-Za-z_][\w.\-]*)\s*=\s*\{', t, re.M):
        if m.start() < i: continue
        d, j = 1, m.end()
        while d and j < len(t):
            c = t[j]; d += c == '{'; d -= c == '}'; j += 1
        i = j; yield m.group(1), t[m.end():j - 1]
def top(b):  # the text of a block without what lies inside its inner blocks
    o, d = [], 0
    for c in b:
        if c == '{': d += 1
        elif c == '}': d -= 1
        elif d == 0: o.append(c)
    return ''.join(o)
for p in sorted(glob.glob(R + 'technology/*.txt')):
    t = clean(p); here = dict(var); here.update(re.findall(r'^(@\w+)\s*=\s*([\d.\-]+)', t, re.M))
    for k, b in blocks(t):
        flat = top(b); g = lambda n: (re.search(r'\b' + n + r'\s*=\s*([@\w.\-]+)', flat) or [None, ''])[1]
        if g('area') not in AREA: continue
        cat = (re.search(r'\bcategory\s*=\s*\{\s*(\w+)', b) or [None, ''])[1]; cost = g('cost'); cost = here.get(cost, cost)
        f = (g('is_rare') == 'yes') | 2 * (g('is_dangerous') == 'yes') | 4 * (g('levels') not in ('', '1') or 'repeatable' in k) | 8 * (g('start_tech') == 'yes')
        out[k] = [AREA[g('area')], int(g('tier') or 0) if re.fullmatch(r'\d+', g('tier') or '0') else 0, cat, f, int(float(cost)) if re.fullmatch(r'[\d.]+', cost or '') else 0]
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'), sort_keys=True); print(len(out), 'technologies', os.path.getsize(sys.argv[2]), 'bytes')
