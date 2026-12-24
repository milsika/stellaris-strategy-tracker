# Makes the page of the Linux and macOS editions out of the page built by make.py: python3 desk/page.py
# It is the same page with two changes. The bridge in desk/bridge.js is put in front of the page's own start, and a few
# style rules are added for browsers other than the one the Windows program brings. The wordings that differ (Windows
# notifications, the game folder, the screen size) are chosen by the page itself: it sees which program it runs in.
import gzip, os, sys

A = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
START = "<script>(() => { let l = new URLSearchParams(location.search).get('lang');"

# Style rules for the browsers of Linux and macOS. The lists, boxes and scroll bars a browser draws itself follow the dark page,
# and the short labels of "What needs doing now" stay on one line where a browser sets the same letters a little wider.
STYLE = ":root{color-scheme:dark}.ev .lv{white-space:nowrap}"
HEAD = "\n</style></head><body>"


def make(page, bridge):
    if page.count(START) != 1 or page.count(HEAD) != 1 or '</script' in bridge.lower():
        sys.exit('desk/page.py: the start or the head of the page was not found, or the bridge closes its own script')
    return page.replace(HEAD, STYLE + HEAD).replace(START, '<script>' + bridge + '</script>\n' + START)


if __name__ == '__main__':
    with open(os.path.join(A, 'out', 'index.html'), encoding='utf-8') as f:
        page = f.read()
    with open(os.path.join(A, 'desk', 'bridge.js'), encoding='utf-8') as f:
        bridge = f.read()
    out = make(page, bridge)
    os.makedirs(os.path.join(A, 'desk', 'res'), exist_ok=True)
    with open(os.path.join(A, 'out', 'index.desk.html'), 'w', encoding='utf-8', newline='') as f:
        f.write(out)
    with open(os.path.join(A, 'desk', 'res', 'index.html.gz'), 'wb') as f:
        f.write(gzip.compress(out.encode('utf-8'), 9, mtime=0))
    print('desk/res/index.html.gz', len(out))
