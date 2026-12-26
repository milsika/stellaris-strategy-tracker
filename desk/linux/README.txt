Stellaris Strategy Tracker @VERSION@ for Linux (x86-64)
========================================================

Shows your Stellaris saves as maps, tables and AI prompts. It only reads your
saves and never changes them. Not affiliated with Paradox Interactive.
(한국어 안내는 아래쪽에 있습니다.)

HOW IT WORKS HERE
  The program has no window of its own. It opens a page in your web browser
  and answers that page from this computer only (address 127.0.0.1). Closing
  the browser tab stops the program.

NEW VERSIONS
  At the start the program asks its page on GitHub whether there is a new
  version. If there is one, a button shows what has changed; press it and the
  new version is downloaded, checked and started in place of this one. That is
  the only thing it uses the internet for. Nothing about you or your saves is
  sent, and the check can be turned off in the settings.

START
  Without installing:   ./StellarisStrategyTracker
  With a menu entry:    sh install.sh        (no administrator rights needed)
  Remove it again:      sh ~/.local/lib/stellaris-strategy-tracker/uninstall.sh

NEEDS
  - A 64-bit Intel/AMD Linux with glibc (Ubuntu, Debian, Fedora, Arch, SteamOS
    and the like; not Alpine) and OpenSSL, which practically every system has.
  - A current web browser. Tried with Chrome 159, Firefox 162 and WebKitGTK 2.52.
  - Optional: zenity or kdialog for the folder dialog (without one the page asks
    you to type the folder), notify-send for notifications.

GOOD TO KNOW
  - Saves are looked for in ~/.local/share/Paradox Interactive/Stellaris and in
    Steam's cloud folder, also for Steam as Flatpak or Snap and for the Windows
    game under Proton. "Add another location" takes any other folder.
  - Records, notes and settings are kept in
    ~/.local/share/stellaris-strategy-tracker
  - Use the program from the tab it opens, not from a bookmark: the page only
    works while the program is running. Text size and full screen are the
    browser's own (Ctrl and +/-, F11).
  - Recording new autosaves while you play needs the tab to stay awake. If your
    browser puts background tabs to sleep (Chrome and Edge do, to save memory),
    add http://127.0.0.1 to the sites that are always kept active, or recording
    pauses until you look at the tab again.
  - StellarisStrategyTracker --quit stops a copy that is still running,
    --no-browser prints the address instead of opening a browser.

Source, other editions and problem reports: @URL@
License: MIT. See LICENSE.txt and THIRD-PARTY-NOTICES.txt.


스텔라리스 전략 분석기 @VERSION@ 리눅스 판 (x86-64)
====================================================

스텔라리스 세이브를 지도, 표, AI 프롬프트로 보여 줍니다. 세이브는 읽기만 하고
바꾸지 않습니다. Paradox Interactive와 관계가 없습니다.

여기서는 이렇게 움직입니다
  프로그램에 자기 창이 없습니다. 웹 브라우저에 화면을 열고, 그 화면의 요청에
  이 컴퓨터 안에서만(주소 127.0.0.1) 답합니다. 브라우저의 탭을 닫으면 프로그램도
  꺼집니다.

새 판
  켤 때 깃허브의 이 프로그램 페이지에 새 판이 있는지 묻습니다. 있으면 바뀐 점과
  함께 단추가 나오고, 누르면 새 판을 받아 확인한 다음 새 판으로 바꿔 켭니다.
  인터넷은 이 일에만 씁니다. 세이브 내용이나 개인 정보는 보내지 않으며, 확인은
  환경 설정에서 끌 수 있습니다.

켜기
  설치하지 않고:        ./StellarisStrategyTracker
  메뉴에 등록해서:      sh install.sh        (관리자 권한이 필요 없습니다)
  지우기:               sh ~/.local/lib/stellaris-strategy-tracker/uninstall.sh

필요한 것
  - glibc를 쓰는 64비트 인텔/AMD 리눅스(우분투, 데비안, 페도라, 아치, SteamOS 등.
    알파인은 안 됩니다)와 OpenSSL(거의 모든 시스템에 있습니다)
  - 요즘 웹 브라우저. 크롬 159, 파이어폭스 162, WebKitGTK 2.52에서 시험했습니다.
  - 있으면 좋은 것: 폴더 고르기 창을 위한 zenity나 kdialog(없으면 화면에서 폴더
    경로를 적습니다), 알림을 위한 notify-send

알아 둘 점
  - 세이브는 ~/.local/share/Paradox Interactive/Stellaris 와 스팀 클라우드 폴더에서
    찾습니다. Flatpak이나 Snap으로 설치한 스팀, Proton으로 돌리는 윈도우 판 게임의
    자리도 살펴봅니다. 다른 폴더는 "다른 위치 추가"로 알려 주세요.
  - 기록, 메모, 설정은 ~/.local/share/stellaris-strategy-tracker 에 둡니다.
  - 즐겨찾기가 아니라 프로그램이 열어 준 탭에서 쓰세요. 화면은 프로그램이 켜져
    있을 때만 움직입니다. 글자 크기와 전체 화면은 브라우저의 것을 씁니다
    (Ctrl과 +/-, F11).
  - 게임을 하는 동안 새 자동 저장을 기록하려면 탭이 깨어 있어야 합니다. 브라우저가
    뒤쪽 탭을 재우면(크롬과 엣지는 메모리를 아끼려고 그렇게 합니다) 다시 볼 때까지
    기록이 멈춥니다. http://127.0.0.1 을 항상 활성 상태로 둘 사이트에 넣어 주세요.
  - StellarisStrategyTracker --quit 은 아직 켜져 있는 프로그램을 끄고,
    --no-browser 는 브라우저를 여는 대신 주소를 적어 줍니다.

소스, 다른 환경용 파일, 문제 알리기: @URL@
라이선스: MIT. LICENSE.txt 와 THIRD-PARTY-NOTICES.txt 를 보세요.
