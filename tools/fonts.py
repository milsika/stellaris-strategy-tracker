# Makes the small fonts for the languages the A2Z font has no letters for: python3 tools/fonts.py <folder with the downloaded fonts>
# A2Z holds Hangul, the plain Latin letters (taken from Outfit) and the digits. For German, French, Spanish, Portuguese and Polish
# the letters come from Outfit itself, for Russian from Onest. Both are variable fonts from Google Fonts (SIL Open Font License);
# the folder needs outfit-latin.woff2, outfit-ext.woff2, Onest-latin.woff2, Onest-latin-ext.woff2 and Onest-cyrillic.woff2.
# Each is frozen at the three weights that match the three A2Z files, cut down to letters and punctuation (the digits stay
# with A2Z, so numbers look the same in every language), and its em is made smaller so its capitals are as tall as A2Z's.
import io, os, sys
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
from fontTools.subset import Subsetter, Options
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.boundsPen import BoundsPen

A = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STEMS = {'5': .1167, '6': .1333, '7': .1556}  # the width of the stem of "l" in the three A2Z files, in em
LATIN = [(0x20, 0x2F), (0x3A, 0x7E), (0xA0, 0x17F), (0x218, 0x21B), (0x1E9E, 0x1E9E), (0x2010, 0x2027), (0x2030, 0x203A)]
CYR = [(0x400, 0x45F), (0x490, 0x491), (0x2116, 0x2116)]
SETS = [('Outfit', ['outfit-latin.woff2', 'outfit-ext.woff2'], 1.08, LATIN), ('Onest', ['Onest-latin.woff2', 'Onest-latin-ext.woff2', 'Onest-cyrillic.woff2'], 1.04, LATIN + CYR)]


def stem(font):
    gs = font.getGlyphSet(); pen = BoundsPen(gs); gs[font.getBestCmap()[ord('l')]].draw(pen); b = pen.bounds
    return (b[2] - b[0]) / font['head'].unitsPerEm


def frozen(path, wght):
    f = TTFont(path); return instantiateVariableFont(f, {a.axisTag: (wght if a.axisTag == 'wght' else a.defaultValue) for a in f['fvar'].axes})


def weight_for(path, want):  # the weight whose stem has the wanted width
    lo, hi = 300, 800
    for _ in range(12):
        mid = (lo + hi) / 2
        if stem(frozen(path, mid)) < want: lo = mid
        else: hi = mid
    return round((lo + hi) / 2)


def main(src):
    for name, files, grow, ranges in SETS:
        keep = [c for a, b in ranges for c in range(a, b + 1)]
        for tag, want in STEMS.items():
            w = weight_for(os.path.join(src, files[0]), want / grow); parts = []
            for p in files:
                f = frozen(os.path.join(src, p), w); o = Options(); o.layout_features = ['kern', 'mark', 'mkmk', 'ccmp', 'locl']; o.notdef_outline = True; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]; o.drop_tables += ['STAT', 'DSIG']
                s = Subsetter(o); s.populate(unicodes=keep); s.subset(f); b = io.BytesIO(); f.flavor = None; f.save(b); b.seek(0); parts.append(b)
            if len(parts) > 1:
                tmp = []
                for i, b in enumerate(parts):
                    t = os.path.join(src, '_part%d.ttf' % i); open(t, 'wb').write(b.getvalue()); tmp.append(t)
                f = Merger().merge(tmp)
                for t in tmp: os.remove(t)
            else: f = TTFont(parts[0])
            f['head'].unitsPerEm = round(f['head'].unitsPerEm / grow); f.flavor = 'woff2'
            out = os.path.join(A, 'fonts', '%s-%s.woff2' % (name, tag)); f.save(out)
            print(out, os.path.getsize(out), 'weight', w, 'stem', round(stem(TTFont(out)), 4), 'letters', len(TTFont(out).getBestCmap()))


if __name__ == '__main__':
    main(sys.argv[1])
