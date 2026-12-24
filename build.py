import base64, gzip, json, re, sys, os
A = os.path.dirname(os.path.abspath(__file__)) + '/'; F = A + 'fonts/'; rd = lambda p: open(p, encoding='utf-8').read()
b64 = lambda b: base64.b64encode(b).decode()
strip = lambda s: re.sub(r"\nif \(typeof module !== 'undefined'\) module\.exports = \w+;\s*$", '\n', s)
face = lambda wt, p: f'@font-face{{font-family:"A2Z";font-weight:{wt};font-display:block;src:url(data:font/woff2;base64,{b64(open(F + p, "rb").read())}) format("woff2")}}'
fonts = face('100 500', 'A2Z-5Medium.woff2') + face('600', 'A2Z-6SemiBold.woff2') + face('700 900', 'A2Z-7Bold.woff2')
import subprocess
colors = rd(A + 'src/colors.json').strip() # the map colours by name, as the game's flags/colors.txt lists them
pack = lambda s: b64(gzip.compress(s.encode('utf-8'), 9, mtime=0))
src = {n: strip(rd(f'{A}src/{n}.js')) for n in ['pdx', 'loc', 'model', 'unzip', 'render', 'gif', 'budget', 'route', 'diff', 'prompt', 'views', 'tools', 'home', 'weight', 'kind', 'compare', 'more', 'bridge', 'old', 'arms', 'shade', 'find', 'sets', 'nomad', 'settings', 'lang', 'watch', 'board', 'goals', 'own', 'sheet', 'market', 'bazaar', 'people', 'folk', 'life', 'roster', 'lab', 'study', 'saga', 'hab', 'wars', 'expand', 'brief', 'mapdata', 'stage', 'pend', 'works', 'intel', 'tops', 'ideo', 'creed']}
VERSION, BUILT = '1.8.0', '2026-12-25'
# where the program is published; empty until the pages exist, and the buttons that lead there stay away
GITHUB = 'https://github.com/milsika/stellaris-strategy-tracker'
LINKS = {'home': GITHUB + '/releases/latest', 'issues': GITHUB + '/issues', 'workshop': ''}
HAB = 'Hab.setTable(' + rd(A + 'src/hab.json').strip() + ');'
def scripts(lang, src, worker_js, app_js):
    top = f'const LANG = {json.dumps(lang)}, VERSION = {json.dumps(VERSION)}, BUILT = {json.dumps(BUILT)}, LINKS = {json.dumps(LINKS)};'
    worker = '\n'.join([f'const LANG = {json.dumps(lang)};', src['lang'], src['unzip'], src['pdx'], src['loc'], src['weight'], 'Weight.setRules(' + rd(A + 'src/rules.json').strip() + ');', src['arms'], 'Arms.setRules(' + rd(A + 'src/arms.json').strip() + ');', src['market'], src['lab'], 'Lab.setTable(' + rd(A + 'src/tech.json').strip() + ');', src['hab'], HAB, src['people'], src['ideo'], src['pend'], src['model'], worker_js])
    main = '\n'.join([top, src['lang'], src['bridge'], src['old'], src['unzip'], src['kind'], src['nomad'], src['render'], src['gif'], src['budget'], src['route'], src['watch'], src['stage'], src['intel'], src['diff'], src['goals'], src['market'], src['people'], src['ideo'], src['life'], src['lab'], src['arms'], src['compare'], src['prompt'], src['shade'], src['find'], src['sets'], src['views'], src['more'], src['tools'], src['board'], src['own'], src['bazaar'], src['folk'], src['creed'], src['roster'], src['study'], src['works'], src['tops'], src['saga'], src['hab'], HAB, src['wars'], src['expand'], src['brief'], src['mapdata'], src['sheet'], src['home'], src['settings'], app_js])
    assert '</script' not in worker.lower() and '</script' not in main.lower(); return worker, main
raw = {**src, 'worker': rd(A + 'src/worker.js'), 'app': rd(A + 'src/app.js')}
sets = {'ko': (raw, rd(A + 'src/body.html'), '스텔라리스 전략 분석기')}
if os.path.exists(A + 'en.json'):
    r = subprocess.run(['node', A + 'tr.js', A], input=json.dumps({**raw, 'body': rd(A + 'src/body.html')}), capture_output=True, text=True)
    if r.returncode: print(r.stderr[-3000:]); sys.exit(1)
    en = json.loads(r.stdout); sets['en'] = (en, en['body'], 'Stellaris Strategy Tracker')
parts = ''
for lang, (s_, body, title) in sets.items():
    w, m = scripts(lang, s_, s_['worker'], s_['app']); parts += f'<script type="text/plain" id="w-{lang}">{w}</script><script type="text/plain" id="m-{lang}">{m}</script><script type="text/plain" id="b-{lang}" data-title="{title}">{body}</script>\n'
boot = """(() => { let l = new URLSearchParams(location.search).get('lang'); if (!l) try { l = localStorage.getItem('lang'); } catch (e) { /* storage switched off */ } const $ = i => document.getElementById(i); if (!l || !$('m-' + l)) l = 'ko';
const b = $('b-' + l), m = $('m-' + l), w = $('w-' + l); document.documentElement.lang = l; document.title = b.dataset.title; document.body.insertAdjacentHTML('beforeend', b.textContent); w.id = 'd-worker'; const s = document.createElement('script'); s.textContent = m.textContent; document.querySelectorAll('[id^="m-"],[id^="b-"],[id^="w-"]').forEach(e => e.remove()); document.body.append(s); })();"""
html = f"""<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>스텔라리스 전략 분석기</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'self' blob: data:">
<style>{fonts}</style><style>{rd(A + 'src/style.css')}</style></head><body>
<script type="text/plain" id="d-col">{pack(colors)}</script>
{parts}<script>{boot}</script></body></html>"""
out = sys.argv[1]; open(out, 'w', encoding='utf-8').write(html); print(out, round(len(html.encode()) / 1048576, 2), 'MB', '+'.join(sets))
