# Building

The program has three parts.

| Part | Where | Made with |
|---|---|---|
| The page: everything you see | `src/`, `fonts/`, `build.py` | Python 3, Node.js |
| The program: the window, finding saves, keeping records | `app/` | .NET SDK (C#, .NET Framework 4.8, WebView2) |
| The setup | `setup/` | NSIS 3 |

It was developed on Linux and builds there as well as on Windows.

## 1. The page

```
npm install
python3 make.py
```

`build.py` joins the files in `src/` into one HTML file, `out/index.html`, in Korean and English. `make.py` runs it and puts the result, compressed, into `app/res/` together with the self-check script.

The source texts are written in Korean. `tr.js` replaces them with the English texts in `en.json` (and `en_body.json` for `src/body.html`) while building, and the build stops with a list when a text has no translation yet.

## 2. The program

```
cd app
dotnet build -c Release
```

The result is in `app/bin/Release/net48/`: `StellarisStrategyTracker.exe`, its `.config`, two WebView2 DLLs and `runtimes/win-x64/native/WebView2Loader.dll`. The page from step 1 is inside the exe.

`StellarisStrategyTracker.exe --check <folder>` opens the program, lets it try its own functions on the saves of the computer, writes a report and pictures into `<folder>\out` and closes. Everything it keeps during that run goes into the folder, not into your records.

## 3. The setup

```
makensis -INPUTCHARSET UTF8 -DVERSION=1.7.0 -DBIN=<full path of app/bin/Release/net48> -DOUT=<full path of the setup exe to make> setup/setup.nsi
```

Add `-DURL=<page of the program>` to have that address shown in the Windows list of installed apps. On Linux, set `LANG=C.UTF-8` for makensis.

## Where things are

- `src/app.js` is the page's main part; most tabs have a file of their own (`board.js` overview, `tops.js` rankings, `wars.js`, `prompt.js`, and so on). `src/model.js` turns a save into a record, running in a worker (`src/worker.js`), with `src/pdx.js` as the reader of the game's file format.
- `app/Host.cs` answers the page's requests; the page can only ask for what is listed there. `app/Finder.cs` finds saves, `app/Names.cs` reads names from the installed game and mods, `app/Records.cs` keeps the records, `app/MainForm.cs` is the window.
- `tools/` holds the scripts that work the tables in `src/*.json` out from a game folder (`python3 tools/build_tech.py <Stellaris/common> src/tech.json`, and likewise for the others). Run them again after a game update that changes technologies, weapons, habitability or diplomatic weight.
- `tests/harness` runs the program's own request handling behind a small local server on Linux, so the page can be tried in Chrome as it runs in the window. See `tests/README.md`.

## Releasing

1. Set `VERSION` and `BUILT` in `build.py`, `<Version>` in `app/StellarisStrategyTracker.csproj`, the version in `app/app.manifest`, and add the news to `NEWS` in `src/settings.js` and to `CHANGELOG.md`.
2. Check `GITHUB` and `LINKS` in `build.py`: the addresses of the download page, the issue page and the Workshop page. Buttons for empty addresses stay away. A fork should put its own addresses there, and the program opens only addresses that start with one of the two in `Links` in `app/Host.cs`.
3. Build the three parts, try the setup on a clean Windows, and publish the setup with its SHA-256.
