# Building

The program has four parts.

| Part | Where | Made with |
|---|---|---|
| The page: everything you see | `src/`, `fonts/`, `build.py` | Python 3, Node.js |
| The Windows program: the window, finding saves, keeping records | `app/` | .NET SDK (C#, .NET Framework 4.8, WebView2) |
| The setup for Windows | `setup/` | NSIS 3 |
| The Linux and macOS editions | `desk/` | .NET 10 SDK, rcodesign for the macOS app |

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
makensis -INPUTCHARSET UTF8 -DVERSION=1.8.0 -DBIN=<full path of app/bin/Release/net48> -DOUT=<full path of the setup exe to make> setup/setup.nsi
```

Add `-DURL=<page of the program>` to have that address shown in the Windows list of installed apps. On Linux, set `LANG=C.UTF-8` for makensis.

## 4. The Linux and macOS editions

```
python3 make.py
python3 desk/page.py
python3 desk/pack.py <folder for the results>
```

`desk/` is a second, small program around the same code in `app/` that finds saves and keeps records. Instead of a window it serves the page to the browser of the computer, on 127.0.0.1 only and to one tab that knows the key made for that installation (`desk/Desk.cs`, with `desk/bridge.js` as the page's side of it).

`desk/page.py` makes that edition's page out of `out/index.html`: the bridge goes in, a handful of wordings that name Windows are replaced, and a few style rules are added for other browsers. `desk/pack.py` publishes the program for `linux-x64`, `osx-arm64` and `osx-x64` with the .NET runtime inside, and writes the three downloads: a `tar.gz` with `install.sh` and `uninstall.sh`, and two zips with "Stellaris Strategy Tracker.app".

No Mac is needed, and none was used. For the macOS app `pack.py` wants [rcodesign](https://github.com/indygreg/apple-platform-rs) on the PATH, or named by `RCODESIGN`, to seal the app with an ad hoc signature; without it the script says so and the app carries only the signature the .NET SDK gives its program file. `python3 tests/macapp.py "<...>/Stellaris Strategy Tracker.app"` then checks what can be read from the files. Whether the app starts on a Mac is something only a Mac can tell.

To try a change quickly on Linux: `dotnet publish desk/desk.csproj -c Release -r linux-x64 -p:PublishSingleFile=true -o <folder>` and start the file in that folder.

## Where things are

- `src/app.js` is the page's main part; most tabs have a file of their own (`board.js` overview, `tops.js` rankings, `wars.js`, `prompt.js`, and so on). `src/model.js` turns a save into a record, running in a worker (`src/worker.js`), with `src/pdx.js` as the reader of the game's file format.
- `app/Host.cs` answers the page's requests; the page can only ask for what is listed there. `app/Finder.cs` finds saves, `app/Names.cs` reads names from the installed game and mods, `app/Records.cs` keeps the records, `app/MainForm.cs` is the window.
- `tools/` holds the scripts that work the tables in `src/*.json` out from a game folder (`python3 tools/build_tech.py <Stellaris/common> src/tech.json`, and likewise for the others). Run them again after a game update that changes technologies, weapons, habitability or diplomatic weight.
- `tests/harness` runs the program's own request handling behind a small local server on Linux, so the page can be tried in Chrome as it runs in the window. `tests/desk.js` tries the Linux edition itself in Chrome, Firefox and WebKitGTK. See `tests/README.md`.
- A table wider than its panel gets its column headers turned upright by `fit()` in `src/app.js`. The headers are measured lying flat and then rotated as a whole, because upright writing (`writing-mode`) does not come out the same in every browser.

## Releasing

1. Set `VERSION` and `BUILT` in `build.py`, `<Version>` in `app/StellarisStrategyTracker.csproj` and in `desk/desk.csproj`, the version in `app/app.manifest`, and add the news to `NEWS` in `src/settings.js` and to `CHANGELOG.md`.
2. Check `GITHUB` and `LINKS` in `build.py`: the addresses of the download page, the issue page and the Workshop page. Buttons for empty addresses stay away. A fork should put its own addresses there, and the program opens only addresses that start with one of the two in `Links` in `app/Host.cs`.
3. Build the four parts, try the setup on a clean Windows and the Linux download in at least one browser, and publish the four files with their SHA-256. Say in the release notes which editions were tried on a real computer of their kind; so far the macOS edition was not.
