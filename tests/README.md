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

On Windows itself, `StellarisStrategyTracker.exe --check <folder>` is the test that counts: it uses the real window and the saves of that computer.
