Stellaris Strategy Tracker @VERSION@ for macOS (@ARCH@)
========================================================

Shows your Stellaris saves as maps, tables and AI prompts. It only reads your
saves and never changes them. Not affiliated with Paradox Interactive.
(한국어 안내는 아래쪽에 있습니다.)

PLEASE READ: THIS EDITION HAS NOT BEEN TRIED ON A REAL MAC
  It was built and signed on Linux, and its parts were tested there, including
  the page in the engine Safari uses. Nobody has started it on macOS yet. It may
  not start or may behave oddly. If you try it, a short report (working or not)
  at @URL@/issues is very welcome.

WHICH FILE
  Apple menu > About This Mac. "Chip: Apple M..." needs the arm64 file,
  "Processor: Intel" the x64 file. This one is for: @ARCHNAME@.
  It needs macOS @MINOS@ or later and a current web browser.

START
  1. Move "Stellaris Strategy Tracker.app" to Applications (or anywhere).
  2. The app is not signed with an Apple developer certificate, so macOS refuses
     the first start. Open System Settings > Privacy & Security, scroll down and
     press "Open Anyway" (on macOS 14 and older: right-click the app > Open).
     In Terminal the same is done by:
       xattr -dr com.apple.quarantine "/Applications/Stellaris Strategy Tracker.app"
  3. macOS may ask whether the app may read your Documents folder. Allow it:
     the game keeps its saves there.

HOW IT WORKS HERE
  The app has no window and no Dock icon. It opens a page in your web browser
  and answers that page from this Mac only (address 127.0.0.1). Closing the
  browser tab stops the app.

NEW VERSIONS
  At the start the app asks its page on GitHub whether there is a new version.
  If there is one, a button shows what has changed and opens the download page.
  That is the only thing it uses the internet for. Nothing about you or your
  saves is sent, and the check can be turned off in the settings.

GOOD TO KNOW
  - Saves are looked for in ~/Documents/Paradox Interactive/Stellaris and in
    Steam's cloud folder. "Add another location" takes any other folder.
  - Records, notes and settings are kept in
    ~/Library/Application Support/Stellaris Strategy Tracker
  - Use the app from the tab it opens, not from a bookmark. Text size and full
    screen are the browser's own.
  - Recording new autosaves while you play needs the tab to stay awake; a
    browser that puts background tabs to sleep pauses it until you look again.
  - To stop a copy that is still running, in Terminal:
      "/Applications/Stellaris Strategy Tracker.app/Contents/MacOS/StellarisStrategyTracker" --quit
  - To remove it, delete the app and, if you want the records gone too, the
    folder named above.

Source, other editions and problem reports: @URL@
License: MIT. See LICENSE.txt and THIRD-PARTY-NOTICES.txt.


스텔라리스 전략 분석기 @VERSION@ 맥 판 (@ARCH@)
================================================

스텔라리스 세이브를 지도, 표, AI 프롬프트로 보여 줍니다. 세이브는 읽기만 하고
바꾸지 않습니다. Paradox Interactive와 관계가 없습니다.

먼저 읽어 주세요: 이 판은 실제 맥에서 시험하지 못했습니다
  리눅스에서 만들고 서명했으며, 부품들은 리눅스에서 시험했습니다(사파리와 같은
  엔진으로 화면을 시험한 것 포함). 하지만 macOS에서 켜 본 사람은 아직 없습니다.
  켜지지 않거나 이상하게 움직일 수 있습니다. 써 보셨다면 되는지 안 되는지
  @URL@/issues 에 짧게 알려 주시면 큰 도움이 됩니다.

어느 파일인가
  애플 메뉴 > 이 Mac에 관하여. "칩: Apple M..."이면 arm64 파일,
  "프로세서: Intel"이면 x64 파일입니다. 이 파일은 @ARCHNAME_KO@용입니다.
  macOS @MINOS@ 이상과 요즘 웹 브라우저가 필요합니다.

켜기
  1. "Stellaris Strategy Tracker.app"을 응용 프로그램 폴더(또는 원하는 곳)로
     옮깁니다.
  2. 애플 개발자 인증서로 서명하지 않은 앱이라 macOS가 처음에는 열지 않습니다.
     시스템 설정 > 개인정보 보호 및 보안에서 아래로 내려 "그래도 열기"를
     누릅니다(macOS 14 이하: 앱을 오른쪽 클릭 > 열기). 터미널에서는 이렇게 합니다.
       xattr -dr com.apple.quarantine "/Applications/Stellaris Strategy Tracker.app"
  3. 앱이 문서 폴더를 읽어도 되는지 macOS가 물으면 허용해 주세요. 게임이 세이브를
     그곳에 둡니다.

여기서는 이렇게 움직입니다
  앱에 창과 Dock 아이콘이 없습니다. 웹 브라우저에 화면을 열고, 그 화면의 요청에
  이 맥 안에서만(주소 127.0.0.1) 답합니다. 브라우저의 탭을 닫으면 앱도 꺼집니다.

새 판
  켤 때 깃허브의 이 프로그램 페이지에 새 판이 있는지 묻습니다. 있으면 바뀐 점과
  함께 단추가 나오고, 누르면 내려받기 페이지가 열립니다. 인터넷은 이 일에만
  씁니다. 세이브 내용이나 개인 정보는 보내지 않으며, 확인은 환경 설정에서 끌 수
  있습니다.

알아 둘 점
  - 세이브는 ~/Documents/Paradox Interactive/Stellaris 와 스팀 클라우드 폴더에서
    찾습니다. 다른 폴더는 "다른 위치 추가"로 알려 주세요.
  - 기록, 메모, 설정은
    ~/Library/Application Support/Stellaris Strategy Tracker 에 둡니다.
  - 즐겨찾기가 아니라 앱이 열어 준 탭에서 쓰세요. 글자 크기와 전체 화면은
    브라우저의 것을 씁니다.
  - 게임을 하는 동안 새 자동 저장을 기록하려면 탭이 깨어 있어야 합니다. 브라우저가
    뒤쪽 탭을 재우면 다시 볼 때까지 기록이 멈춥니다.
  - 아직 켜져 있는 앱을 끄려면 터미널에서:
      "/Applications/Stellaris Strategy Tracker.app/Contents/MacOS/StellarisStrategyTracker" --quit
  - 지우려면 앱을 지우고, 기록까지 없애려면 위에 적은 폴더도 지웁니다.

소스, 다른 환경용 파일, 문제 알리기: @URL@
라이선스: MIT. LICENSE.txt 와 THIRD-PARTY-NOTICES.txt 를 보세요.
