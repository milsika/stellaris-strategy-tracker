# Collects what every weapon of the game does to shields, armor and hull -> src/arms.json
# usage: python3 -I build_arms.py <Stellaris/common/component_templates> <out.json>
# each weapon: [average damage per day at full accuracy x accuracy, shield factor, share through shields, armor factor, share through armor, hull factor]
import re, json, sys, glob, os
R = sys.argv[1].rstrip('/') + '/'; out = {}
def put(k, lo, hi, cd, acc, hull, sh, sp, ar, ap, n=1):
    if cd > 0 and lo + hi > 0: out[k] = [round((lo + hi) / 2 * acc * n / cd * 10, 3), round(sh, 2), round(sp, 2), round(ar, 2), round(ap, 2), round(hull, 2)]
num = lambda s, d=0.0: float(s) if re.fullmatch(r'-?[\d.]+', s.strip()) else d
for f in ('weapon_components.csv', 'mutation_weapon_components.csv'):
    head = None
    for ln in open(R + f, encoding='utf-8-sig', errors='replace'):
        if ln.startswith('#') or not ln.strip(): continue
        c = ln.rstrip('\r\n').split(';')
        if head is None: head = c; continue
        v = dict(zip(head, c)); put(v['key'], num(v['min_damage']), num(v['max_damage']), num(v['cooldown']), num(v['accuracy'], 1), num(v['hull_damage'], 1), num(v['shield_damage'], 1), num(v['shield_penetration']), num(v['armor_damage'], 1), num(v['armor_penetration']))
# strike craft carry their numbers in the text files, one squadron counts all its craft
for p in sorted(glob.glob(R + '*.txt')):
    t = re.sub(r'#[^\n]*', '', open(p, encoding='utf-8-sig', errors='replace').read()); at = dict(re.findall(r'^(@\w+)\s*=\s*([\d.\-]+)', t, re.M))
    for b in re.split(r'\nstrike_craft_component_template\s*=', '\n' + t)[1:]:
        g = lambda k, d: (lambda m: num(at.get(m.group(1), m.group(1)), d) if m else d)(re.search(r'\n\s*' + k + r'\s*=\s*([@\w.\-]+)', b)); k = re.search(r'key\s*=\s*"([^"]+)"', b); d = re.search(r'\bdamage\s*=\s*\{\s*min\s*=\s*([\d.]+)\s*max\s*=\s*([\d.]+)', b)
        if k and d: put(k.group(1), float(d.group(1)), float(d.group(2)), g('cooldown', 1) * 10, g('accuracy', 1), g('hull_damage', 1), g('shield_damage', 1), g('shield_penetration', 0), g('armor_damage', 1), g('armor_penetration', 0), g('count', 1))
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'), sort_keys=True); print(len(out), 'weapons', os.path.getsize(sys.argv[2]), 'bytes')
