# Checks the translations in lang/ against the English ones: python3 tools/langcheck.py [language ...]
# English (lang/en.json) is the model: a translation must carry the same parts ({0}, {1} …), the same markup and the same
# line breaks, must not keep Korean, and must write counted nouns the way its language needs them ({0#one#many}; see tr.js).
# It prints what is wrong and ends with 1 when a translation is missing or broken; remarks marked "?" are only worth a look.
import json, os, re, sys

A = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PH = re.compile(r'\{(\d+)(?:([@#])([^}]*))?\}')
TAG = re.compile(r'<[^<>]+>')
WORDY = ('title', 'aria-label', 'placeholder', 'alt', 'data-tip', 'label')  # attributes that hold a text
KO = re.compile(r'[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]')
SCRIPT = {'ru': re.compile(r'[\u0400-\u04ff]'), 'zh': re.compile(r'[\u4e00-\u9fff]'), 'ja': re.compile(r'[\u3040-\u30ff\u4e00-\u9fff]')}
KANA = re.compile(r'[\u3040-\u309f\u30a1-\u30fa]')


def load(name):
    with open(os.path.join(A, 'lang', name), encoding='utf-8') as f:
        return json.load(f)


def old_news(since):
    """The texts of "What's new" for versions before the one a language first came in: never shown there, so they may stay English."""
    if not since: return set()
    s = open(os.path.join(A, 'src', 'settings.js'), encoding='utf-8').read(); a = s.index('const NEWS = ['); b = s.index('\n  const ', a + 10); out = set()
    num = lambda v: tuple(int(x) for x in v.split('.'))
    for m in re.finditer(r"\['(\d+\.\d+\.\d+)', \[(.*?)\]\](?=,\n|\]|\n)", s[a:b], re.S):
        if num(m.group(1)) < num(since):
            for lit in re.findall(r"'((?:[^'\\]|\\.)*)'", m.group(2)): out.add(lit.replace("\\'", "'").replace('\\\\', '\\'))
    return out


def tags(text):
    """The markup of a text, with the texts inside attributes taken out and listed separately."""
    bare, words = [], []
    for t in TAG.findall(text):
        def cut(m):
            if m.group(1) in WORDY: words.append(m.group(2)); return m.group(1) + '=""'
            return m.group(0)
        bare.append(re.sub(r'([\w-]+)="([^"]*)"', cut, t))
    return sorted(bare), words


def check(code, meta, key, en, tr, frozen=()):
    """What is wrong with one translation: a list of texts, those that begin with '?' being remarks."""
    bad = []
    if not isinstance(tr, str): return ['not a text']
    if key.startswith('/') or re.match(r'^\w+:/', key):  # a pattern that reads names: it has to be a pattern again
        if not re.match(r'^/.+/[a-z]*$', tr, re.S): bad.append('a pattern has to stay a pattern: /…/')
        else:
            try: re.compile(tr[1:tr.rindex('/')].replace('(?<', '(?P<'))
            except re.error as e: bad.append('?pattern does not read in Python: %s' % e)
        return bad
    forms = meta.get('forms', 2); cjk = bool(meta.get('nospace'))
    pe, pt = PH.findall(en), PH.findall(tr)
    if sorted(set(i for i, _, _ in pe)) != sorted(set(i for i, _, _ in pt)): bad.append('parts differ: %s / %s' % (sorted(set(int(i) for i, _, _ in pe)), sorted(set(int(i) for i, _, _ in pt))))
    for i, kind, rest in pt:
        if kind == '#':
            n = len(rest.split('#'))
            if forms == 0: bad.append('this language counts without forms: write {%s} and the noun' % i)
            elif n != forms: bad.append('{%s#…} needs %d forms, has %d' % (i, forms, n))
            if any(not f.strip() for f in rest.split('#')): bad.append('{%s#…} has an empty form' % i)
        if kind == '@' and not meta.get('months'): bad.append('this language has no month names: write {%s} and the word for month' % i)
    months_en = {i for i, k, _ in pe if k == '@'}; months_tr = {i for i, k, _ in pt if k == '@'}
    if meta.get('months') and months_en != months_tr: bad.append('month names differ: %s / %s' % (sorted(months_en), sorted(months_tr)))
    counted_en = {i for i, k, _ in pe if k == '#'}; counted_tr = {i for i, k, _ in pt if k == '#'}
    if forms and counted_en - counted_tr: bad.append('?counted in English, plain here: %s' % sorted(counted_en - counted_tr))
    if re.search(r'[{}]', PH.sub('', tr)): bad.append('a loose { or }')
    (te, we), (tt, wt) = tags(en), tags(tr)
    if te != tt: bad.append('markup differs: %s' % ' '.join(sorted(set(te) ^ set(tt)))[:200] if set(te) ^ set(tt) else 'markup differs in number')
    if len(we) == len(wt):
        for a, b in zip(we, wt):
            if a == b and re.search(r'[A-Za-z]{3}', PH.sub('', a)) and key not in frozen: bad.append('?attribute text still English: %s' % a[:40])
    if en.count('\n') != tr.count('\n'): bad.append('line breaks differ')
    if KO.search(tr) and not KO.search(en): bad.append('Korean left in')
    for ent in set(re.findall(r'&\w+;', en)) ^ set(re.findall(r'&\w+;', tr)): bad.append('?entity differs: %s' % ent)
    lead = lambda s: len(s) - len(s.lstrip()); trail = lambda s: len(s) - len(s.rstrip())
    if not cjk and (lead(en) != lead(tr) or trail(en) != trail(tr)): bad.append('space at the edge differs')
    plain_en = PH.sub('', TAG.sub('', en)); plain_tr = PH.sub('', TAG.sub('', tr))
    if key in frozen: return bad
    if code in SCRIPT and re.search(r'[a-z]{4,} [a-z]{3,}', plain_en) and not SCRIPT[code].search(plain_tr): bad.append('?no letters of this language')
    if code == 'zh' and KANA.search(tr): bad.append('Japanese letters in Chinese')
    if tr == en and re.search(r'[a-z]{4}', plain_en) and re.search(r'[a-z]{2,} [a-z]{2,}|^[A-Z]?[a-z]{4,}$', plain_en.strip()): bad.append('?same as English')
    le, lt = len(plain_en.strip()), len(plain_tr.strip())
    if le >= 12 and (lt > le * (1.6 if cjk else 2.4) + 10 or lt < le * (0.18 if cjk else 0.45)): bad.append('?length %d against %d in English' % (lt, le))
    return bad


def main(codes):
    metas = {m['code']: m for m in load('langs.json')}; en = load('en.json'); body = load('en_body.json'); fail = False
    for code in codes or [c for c in metas if c not in ('ko', 'en') and os.path.exists(os.path.join(A, 'lang', c + '.json'))]:
        meta = metas[code]; tr = load(code + '.json'); frozen = old_news(meta.get('since')); errors = remarks = 0
        missing = [k for k in en if k not in tr]; extra = [k for k in tr if k not in en]
        for k in missing[:20]: print('%s: no translation: %s' % (code, k[:90].replace('\n', ' ')))
        for k in extra[:20]: print('%s: no such text any more: %s' % (code, k[:90].replace('\n', ' ')))
        for k, v in tr.items():
            if k not in en: continue
            for b in check(code, meta, k, en[k], v, frozen):
                if b.startswith('?'): remarks += 1
                else: errors += 1
                if not b.startswith('?') or '-v' in sys.argv: print('%s: %s\n    %s\n    %s' % (code, b, en[k][:160].replace('\n', '\\n'), v[:160].replace('\n', '\\n')))
        p = os.path.join(A, 'lang', code + '_body.json')
        if os.path.exists(p):
            mine = dict(load(code + '_body.json'))
            for ko, e in body:
                if ko not in mine: print('%s: body: no translation: %s' % (code, ko[:60])); errors += 1
                else:
                    for b in check(code, meta, ko, e, mine[ko]):
                        if not b.startswith('?'): errors += 1; print('%s: body: %s\n    %s\n    %s' % (code, b, e[:160], mine[ko][:160]))
        else: print('%s: no %s_body.json' % (code, code)); errors += 1
        print('%s: %d of %d texts, %d missing, %d wrong, %d remarks (-v shows them)' % (code, len(tr) - len(extra), len(en), len(missing), errors, remarks))
        fail = fail or bool(missing or extra or errors)
    return 1 if fail else 0


if __name__ == '__main__':
    sys.exit(main([a for a in sys.argv[1:] if not a.startswith('-')]))
