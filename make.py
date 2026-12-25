# Builds the page from src/ and puts it, compressed, where the program expects it: python3 make.py
# After this: "dotnet build -c Release" in app/, then makensis with setup/setup.nsi (see docs/BUILDING.md).
import gzip, json, os, subprocess, sys
A = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(A, 'out'), exist_ok=True)
subprocess.run([sys.executable, os.path.join(A, 'build.py'), os.path.join(A, 'out', 'index.html')], check=True)
# the texts the program shows outside the page, for every language the page comes in besides Korean and English (see app/Say.cs)
say = {}
for m in json.load(open(os.path.join(A, 'lang', 'langs.json'), encoding='utf-8')):
    page, host = (os.path.join(A, 'lang', m['code'] + s) for s in ('.json', '_host.json'))
    if m['code'] not in ('ko', 'en') and os.path.exists(page):
        say[m['code']] = json.load(open(host, encoding='utf-8')) if os.path.exists(host) else {}
# the texts of the setup go into setup/lang.nsh (keys "setup:T_…" of the same file; {name} stands for the program's name), the rest into say.json
SETUP = ['T_WELCOME', 'T_DONE', 'T_DONETEXT', 'T_RUN', 'T_OPEN', 'T_64', 'T_EARLIER', 'T_STUCK', 'T_NOWRITE', 'T_RECORDS']
nsh = ['; Made by make.py from lang/*_host.json: the languages of the setup besides English and Korean. Do not edit.']
names = {m['code']: m.get('setup') for m in json.load(open(os.path.join(A, 'lang', 'langs.json'), encoding='utf-8'))}
quote = lambda t: t.replace('$', '$$').replace('"', '$\\"').replace('\n', '$\\r$\\n').replace('{name}', '${EN}')
for code, words in say.items():
    mine = {k[6:]: words.pop(k) for k in [k for k in words if k.startswith('setup:')]}
    if names.get(code) and all(mine.get(k) for k in SETUP):
        L = '${LANG_%s}' % names[code].upper(); nsh.append('!insertmacro MUI_LANGUAGE "%s"' % names[code]); nsh.append('LangString T_NAME %s "${EN}"' % L)
        nsh += ['LangString %s %s "%s"' % (k, L, quote(mine[k])) for k in SETUP]
with open(os.path.join(A, 'setup', 'lang.nsh'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('\n'.join(nsh) + '\n')
with open(os.path.join(A, 'out', 'say.json'), 'w', encoding='utf-8', newline='') as f:
    json.dump(say, f, ensure_ascii=False, sort_keys=True)
for src, dst in [('out/index.html', 'app/res/index.html.gz'), ('app/res/check.js', 'app/res/check.js.gz'), ('out/say.json', 'app/res/say.json.gz')]:
    with open(os.path.join(A, src), 'rb') as f, open(os.path.join(A, dst), 'wb') as g:
        g.write(gzip.compress(f.read(), 9, mtime=0))
    print(dst)
