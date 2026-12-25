# Collects what every army type of the game is worth in a fight -> src/troops.json
# usage: python3 -I build_troops.py <Stellaris/common/armies> <out.json>
# each type: [damage plus half its morale damage, health], both as multiples of the game's base army
import re, json, sys, glob, os
R = sys.argv[1].rstrip('/') + '/'; out = {}
for p in sorted(glob.glob(R + '*.txt')):
    t = re.sub(r'#[^\n]*', '', open(p, encoding='utf-8-sig', errors='replace').read())
    for m in re.finditer(r'^([a-z_0-9]+)\s*=\s*\{(.*?)^\}', t, re.M | re.S):
        g = lambda k, d: (lambda q: float(q.group(1)) if q else d)(re.search(r'^\t' + k + r'\s*=\s*([\d.]+)', m.group(2), re.M))
        d, mo = g('damage', 1.0), g('morale', 1.0); out[m.group(1)] = [round(d + g('morale_damage', mo) / 2, 3), g('health', 1.0)]  # morale damage follows morale where a type does not name it
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'), sort_keys=True); print(len(out), 'army types', os.path.getsize(sys.argv[2]), 'bytes')
