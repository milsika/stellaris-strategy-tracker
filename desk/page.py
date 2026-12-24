# Makes the page of the Linux and macOS editions out of the page built by make.py: python3 desk/page.py
# It is the same page with three changes. The bridge in desk/bridge.js is put in front of the page's own start,
# a handful of wordings that name Windows are replaced, and a few style rules are added for browsers other than
# the one the Windows program brings. Every replacement has to be found exactly as often as written here, so a
# change of the page's texts stops this script instead of slipping through.
import gzip, os, sys

A = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
START = "<script>(() => { let l = new URLSearchParams(location.search).get('lang');"

WORDS = [  # (text in the page, text for Linux and macOS, how often it occurs)
    # the screen size belongs to the browser here
    ("...(APP ? [['화면 크기', ['", "...(APP && APP.zoom ? [['화면 크기', ['", 1),
    ("...(APP ? [['Screen size', ['", "...(APP && APP.zoom ? [['Screen size', ['", 1),
    ("...(APP ? [['F11', '전체 화면'],", "...(APP && APP.zoom ? [['F11', '전체 화면'],", 1),
    ("...(APP ? [['F11', 'Full screen'],", "...(APP && APP.zoom ? [['F11', 'Full screen'],", 1),
    # notifications
    ("윈도우 알림", "시스템 알림", 3),
    ("Windows notifications", "System notifications", 3),
    ("화면 오른쪽 아래에 보이지 않으면 윈도우 설정의 알림과 방해 금지를 확인해 주세요.", "알림이 보이지 않으면 시스템 설정의 알림과 방해 금지를 확인해 주세요.", 1),
    ("If nothing appears at the bottom right, check notifications and Do Not Disturb in Windows settings.", "If nothing appears, check notifications and Do Not Disturb in your system settings.", 1),
    # the game folder
    ("스팀, GOG, 에픽, 마이크로소프트 스토어로 설치한 게임은 스스로 찾고, 찾지 못하면 stellaris.exe가 있는 폴더를 골라 주세요.", "스팀으로 설치한 게임은 스스로 찾고, 찾지 못하면 게임이 설치된 폴더(localisation 폴더가 들어 있는 곳)를 골라 주세요.", 1),
    ("A game installed through Steam, GOG, Epic or the Microsoft Store is found automatically; if it is not, pick the folder that holds stellaris.exe.", "A game installed through Steam is found automatically; if it is not, pick the folder the game is installed in, the one that holds the localisation folder.", 1),
    ('"게임 폴더 고르기"로 stellaris.exe가 있는 폴더를 알려 주면 됩니다.', '"게임 폴더 고르기"로 게임이 설치된 폴더를 알려 주면 됩니다.', 1),
    ('Use "Pick the game folder" to point at the folder that holds stellaris.exe.', 'Use "Pick the game folder" to point at the folder the game is installed in.', 1),
    # small things
    ("탐색기로 열기", "폴더 열기", 1),
    ("Open in Explorer", "Open the folder", 1),
    ("<dd>WebView2 ${ed}</dd>", "<dd>Microsoft Edge ${ed}</dd>", 2),
    ("', language of Windows '", "', language of the system '", 2),
    # what is new in 1.7.0: the lines about Windows and its setup
    ("'처음 켤 때 윈도우의 언어를 따라 한국어나 영어로 시작'", "'처음 켤 때 시스템의 언어를 따라 한국어나 영어로 시작'", 1),
    ("'The first start follows the language of Windows: Korean or English'", "'The first start follows the language of your system: Korean or English'", 1),
    # (the Windows setup has no counterpart here; the editions for Linux and macOS are announced under 1.8.0)
    (", '설치 화면이 한국어와 영어로 나오고, 프로그램을 지울 때 기록도 함께 지울지 고를 수 있음'", "", 1),
    (", 'The setup comes in Korean and English, and removing the program lets you choose whether to delete the records as well'", "", 1),
    ("'게임 폴더를 스팀뿐 아니라 GOG, 에픽, 마이크로소프트 스토어에서도 찾고, 찾지 못하면 \"게임 폴더 고르기\"로 직접 알려 줄 수 있음'", "'게임 폴더를 스팀에서 스스로 찾고, 찾지 못하면 \"게임 폴더 고르기\"로 직접 알려 줄 수 있음'", 1),
    ("'The game folder is now also looked for in GOG, Epic and the Microsoft Store besides Steam, and \"Pick the game folder\" lets you point at it when it is not found'", "'The game folder is found through Steam, and \"Pick the game folder\" lets you point at it when it is not found'", 1),
    # the folder that was renamed on Windows never had another name here
    (", '기록을 두는 폴더 이름을 \"Stellaris Strategy Tracker\"로 바꿈. 지금까지의 기록, 메모, 설정은 처음 켤 때 자동으로 복사해 오고 옛 폴더는 그대로 둠'", "", 1),
    (", 'The folder that keeps the records is now named \"Stellaris Strategy Tracker\". Records, notes and settings so far are copied over automatically at the first start, and the old folder is left as it is'", "", 1),
]

# Style rules for the browsers of Linux and macOS. The lists, boxes and scroll bars a browser draws itself follow the dark page,
# and the short labels of "What needs doing now" stay on one line where a browser sets the same letters a little wider.
STYLE = ":root{color-scheme:dark}.ev .lv{white-space:nowrap}"
HEAD = "\n</style></head><body>"


def make(page, bridge):
    for old, new, n in WORDS:
        if page.count(old) != n:
            sys.exit('desk/page.py: expected %d of %r, found %d' % (n, old, page.count(old)))
        page = page.replace(old, new)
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
