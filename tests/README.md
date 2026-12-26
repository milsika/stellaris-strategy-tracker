# Tests

The program's window needs Windows and WebView2, but nearly everything else can be tried on Linux.

- `harness/` builds the program's own request handling (`app/Host.cs` and what it uses) into a small local server. `dotnet build -c Release` inside it.
- `nt.js` starts that server on a stand-in home folder, opens the page in Chrome and runs a steps file against it.
- `selfcheck.js` is such a steps file: it runs the same self-check as `StellarisStrategyTracker.exe --check` (`app/res/check.js`), with stand-ins for the three things only the real window can do.

```
npm install puppeteer-core
python3 make.py
(cd tests/harness && dotnet build -c Release)
node tests/nt.js /path/to/standin-home tests/selfcheck.js
```

Environment variables of the harness: `UI` is the language of the stand-in Windows (`ko` by default), `PICK` the folder its folder dialog answers with, `GAMES` a `|`-separated list of folders other shops would name for the game.

`names.js` needs nothing but Node: `node tests/names.js` checks how names are put together from the game's name files, with made-up words: grammar tags, forms by gender and case, a form a place asks for (`$2&gen$`), tags handed on from a part (`&!1`), the way each language joins an adjective to its noun (`adj_format`), numbered names and one-word names.

`hulls.js` needs nothing but Node either: `node tests/hulls.js` reads a small made-up save with a colossus, a juggernaut, ion cannons, a deep space citadel, living ships and the hulls of mods, and checks the figures of military strength made from it.

`lively.js` is one more of that kind: `node tests/lively.js` reads a made-up save with planet governments of Lively Space, standings of Lively Politics and a civilization in the bronze age, and checks what is made of them.

`perils.js` does the same for a crisis, a cosmic storm on its way, creatures of space, an excavation, astral rifts, relics and the game's timeline: `node tests/perils.js`.

`fresh.js` tries the search for new versions against a release page of its own on this computer, signed with a key it makes for the occasion: `node tests/fresh.js`. It covers the search, the download, files that were changed, cut off or signed by somebody else, and the button, the window and the settings of the page. It needs openssl and the harness.

The page of another language opens with `Q="?lang=de"` in `nt.js`; `UI=de` makes the stand-in Windows speak that language.

## The Linux and macOS editions

- `desk.js` starts the published program of `desk/` on a stand-in home folder, opens the address it prints in a browser and runs a steps file: `node tests/desk.js <home folder> <steps.js> [chrome|firefox|webkit]`. `webkit` is WebKitGTK's MiniBrowser with WebKitWebDriver, which shares its engine with Safari and needs a display (Xvfb will do). `BIN` names the program file, `CHROME`, `FIREFOX`, `MINIBROWSER` and `WEBKITDRIVER` the browsers, `SHOTS` the folder for pictures.
- `desk_basics.js` covers what only this edition does: the key, one tab at a time, stopping together with the tab, and the desktop's helpers. Run it once with `PICK=<home>/extra` (a folder dialog that answers with that folder) and once with `NODIALOG=1` (no dialog, the page asks for the folder).
- `desk_selfcheck.js` runs the same self-check as on Windows in that edition's page.
- `desk_renew.js` lets the Linux program replace itself by a newer one and waits for its page to come back, once for an installed copy and once for one that was only unpacked: `node tests/desk_renew.js <program> <newer program>`. Both are published with `-p:Trial=1`, the newer one with `-p:Version=1.14.0` as well.
- `macapp.py` looks over a macOS app made by `desk/pack.py` without a Mac: `python3 tests/macapp.py "<...>/Stellaris Strategy Tracker.app"`. It checks the program file, its signature and the sealed files. It cannot tell whether the app starts.

## What counts

On Windows itself, `StellarisStrategyTracker.exe --check <folder>` is the test that counts: it uses the real window and the saves of that computer. The update is tried there by hand with two setups built with `-p:Trial=1`. The macOS edition has not been started on a Mac at all; everything above about it was done on Linux.
