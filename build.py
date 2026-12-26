import base64, gzip, json, re, sys, os
A = os.path.dirname(os.path.abspath(__file__)) + '/'; F = A + 'fonts/'; rd = lambda p: open(p, encoding='utf-8').read()
b64 = lambda b: base64.b64encode(b).decode()
strip = lambda s: re.sub(r"\nif \(typeof module !== 'undefined'\) module\.exports = \w+;\s*$", '\n', s)
face = lambda fam, wt, p: f'@font-face{{font-family:"{fam}";font-weight:{wt};font-display:block;src:url(data:font/woff2;base64,{b64(open(F + p, "rb").read())}) format("woff2")}}'
# A2Z holds Hangul, plain Latin letters and the digits; "A2Z L" (Outfit) and "A2Z C" (Onest) hold the letters of the other European languages (tools/fonts.py)
fonts = ''.join(face(fam, wt, f'{f}-{n}.woff2') for fam, f, ns in [('A2Z', 'A2Z', ['5Medium', '6SemiBold', '7Bold']), ('A2Z L', 'Outfit', '567'), ('A2Z C', 'Onest', '567')] for wt, n in zip(['100 500', '600', '700 900'], ns))
import subprocess
colors = rd(A + 'src/colors.json').strip() # the map colours by name, as the game's flags/colors.txt lists them
pack = lambda s: b64(gzip.compress(s.encode('utf-8'), 9, mtime=0))
src = {n: strip(rd(f'{A}src/{n}.js')) for n in ['pdx', 'loc', 'model', 'unzip', 'sky', 'render', 'gif', 'budget', 'route', 'diff', 'fx', 'prompt', 'senate', 'views', 'tools', 'home', 'fresh', 'weight', 'kind', 'compare', 'more', 'bridge', 'old', 'arms', 'shade', 'find', 'sets', 'nomad', 'settings', 'lang', 'watch', 'board', 'goals', 'own', 'sheet', 'market', 'bazaar', 'people', 'folk', 'life', 'roster', 'lab', 'study', 'saga', 'hab', 'wars', 'expand', 'brief', 'mapdata', 'stage', 'pend', 'works', 'intel', 'tops', 'ideo', 'creed', 'hulls', 'troops', 'force', 'might', 'liv', 'lively', 'pre', 'dig', 'threat', 'storm', 'peril', 'gale', 'quest', 'vault', 'fauna', 'beast']}
VERSION, BUILT = '1.13.0', '2026-12-26'
# where the program is published; empty until the pages exist, and the buttons that lead there stay away
GITHUB = 'https://github.com/milsika/stellaris-strategy-tracker'
LINKS = {'home': GITHUB + '/releases/latest', 'issues': GITHUB + '/issues', 'workshop': 'https://steamcommunity.com/sharedfiles/filedetails/?id=3862675773'}
HAB = 'Hab.setTable(' + rd(A + 'src/hab.json').strip() + ');'
def scripts(lang, src, worker_js, app_js):
    js = lambda v: json.dumps(v, ensure_ascii=False); tongue = f'const LANG = {js(lang)}, LANGS = {js([[m["code"], m["name"]] for m in LANGS])}, LM = {js({k: v for k, v in META[lang].items() if k in ("html", "font", "faces", "wide", "myriad", "tok", "sheet", "months", "since", "colon")})}'
    top = f'{tongue}, VERSION = {js(VERSION)}, BUILT = {js(BUILT)}, LINKS = {js(LINKS)};'
    worker = '\n'.join([tongue + ';', src['lang'], src['unzip'], src['pdx'], src['loc'], src['weight'], 'Weight.setRules(' + rd(A + 'src/rules.json').strip() + ');', src['arms'], 'Arms.setRules(' + rd(A + 'src/arms.json').strip() + ');', src['market'], src['lab'], 'Lab.setTable(' + rd(A + 'src/tech.json').strip() + ');', src['hab'], HAB, src['people'], src['ideo'], src['pend'], src['liv'], src['pre'], src['dig'], src['hulls'], src['troops'], 'Troops.setTable(' + rd(A + 'src/troops.json').strip() + ');', src['model'], worker_js])
    main = '\n'.join([top, src['lang'], src['bridge'], src['old'], src['unzip'], src['kind'], src['liv'], src['pre'], src['nomad'], src['sky'], src['render'], src['gif'], src['budget'], src['route'], src['watch'], src['stage'], src['intel'], src['diff'], src['goals'], src['market'], src['people'], src['ideo'], src['life'], src['lab'], src['arms'], src['hulls'], src['force'], src['threat'], src['storm'], src['fauna'], src['compare'], src['fx'], src['prompt'], src['shade'], src['find'], src['sets'], src['senate'], src['views'], src['more'], src['tools'], src['board'], src['own'], src['bazaar'], src['folk'], src['creed'], src['roster'], src['study'], src['works'], src['tops'], src['might'], src['lively'], src['peril'], src['gale'], src['beast'], src['quest'], src['vault'], src['saga'], src['hab'], HAB, src['wars'], src['expand'], src['brief'], src['mapdata'], src['sheet'], src['home'], src['fresh'], src['settings'], app_js])
    assert '</script' not in worker.lower() and '</script' not in main.lower(); return worker, main
raw = {**src, 'worker': rd(A + 'src/worker.js'), 'app': rd(A + 'src/app.js')}
META = {m['code']: m for m in json.loads(rd(A + 'lang/langs.json'))}; body = rd(A + 'src/body.html'); sets = {}
want = [c for c in os.environ.get('SST_LANGS', '').split(',') if c] or list(META)  # SST_LANGS=ko,de builds a few languages only, for a quick look; never for a release
for code in want:
    if code == 'ko': sets[code] = (raw, body); continue
    if not os.path.exists(f'{A}lang/{code}.json'): continue
    r = subprocess.run(['node', A + 'tr.js', A, code], input=json.dumps({**raw, 'body': body}), capture_output=True, text=True, encoding='utf-8')
    if r.stderr.strip(): print(r.stderr[-3000:].strip())
    if r.returncode: sys.exit(1)
    t = json.loads(r.stdout); sets[code] = (t, t['body'])
LANGS = [META[c] for c in sets]; parts = ''
for lang, (s_, body_) in sets.items():
    w, m = scripts(lang, s_, s_['worker'], s_['app']); a = lambda v: v.replace('&', '&amp;').replace('"', '&quot;')
    parts += f'<script type="text/plain" id="w-{lang}">{w}</script><script type="text/plain" id="m-{lang}">{m}</script><script type="text/plain" id="b-{lang}" data-title="{a(META[lang]["title"])}" data-lang="{META[lang]["html"]}"{" data-wide=\"1\"" if META[lang].get("wide") else ""} data-font="{a(META[lang]["font"])}">{body_}</script>\n'
boot = """(() => { let l = new URLSearchParams(location.search).get('lang'); if (!l) try { l = localStorage.getItem('lang'); } catch (e) { /* storage switched off */ } const $ = i => document.getElementById(i); if (!l || !$('m-' + l)) l = $('m-ko') ? 'ko' : document.querySelector('[id^="m-"]').id.slice(2);
const b = $('b-' + l), m = $('m-' + l), w = $('w-' + l), r = document.documentElement; r.lang = b.dataset.lang; r.classList.toggle('lat', !b.dataset.wide); r.style.setProperty('--sans', b.dataset.font); r.style.setProperty('--serif', b.dataset.font); document.title = b.dataset.title; document.body.insertAdjacentHTML('beforeend', b.textContent); w.id = 'd-worker'; const s = document.createElement('script'); s.textContent = m.textContent; document.querySelectorAll('[id^="m-"],[id^="b-"],[id^="w-"]').forEach(e => e.remove()); document.body.append(s); })();"""
html = f"""<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>스텔라리스 전략 분석기</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'self' blob: data:">
<style>{fonts}</style><style>{rd(A + 'src/style.css')}</style></head><body>
<script type="text/plain" id="d-col">{pack(colors)}</script>
{parts}<script>{boot}</script></body></html>"""
out = sys.argv[1]; open(out, 'w', encoding='utf-8').write(html); print(out, round(len(html.encode()) / 1048576, 2), 'MB', '+'.join(sets))
