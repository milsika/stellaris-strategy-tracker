# Third-party notices

Stellaris Strategy Tracker is distributed with the parts below. Their full license texts are in `setup/licenses/` and are installed next to the program in its `licenses` folder.

## A2Z (에이투지체) font

Copyright © 2026 PT&. Designer: Lee Juim. Latin glyphs from Outfit by Smartsheet Inc and Rodrigo Fuenzalida.
Licensed under the SIL Open Font License, Version 1.1. The font files are embedded unchanged, in WOFF2 form (`fonts/`).

## Microsoft Edge WebView2 SDK

Copyright (C) Microsoft Corporation. All rights reserved.
The program ships `Microsoft.Web.WebView2.Core.dll`, `Microsoft.Web.WebView2.WinForms.dll` and `WebView2Loader.dll` from the NuGet package `Microsoft.Web.WebView2` under its license (BSD-style, see `setup/licenses/WebView2 SDK.txt` and `WebView2 SDK NOTICE.txt`). The WebView2 Runtime itself is part of Windows and is not included.

## Tools used only for building

- [acorn](https://github.com/acornjs/acorn) (MIT), to read the page's own source when the translated pages are made.
- [NSIS](https://nsis.sourceforge.io) (zlib/libpng license), to make the setup.

## Stellaris

Stellaris is a trademark of Paradox Interactive AB. This program is a personal fan project, not affiliated with or endorsed by Paradox Interactive. It carries none of the game's texts or art. The small tables in `src/tech.json`, `src/arms.json`, `src/hab.json`, `src/rules.json` and `src/colors.json` hold numbers worked out from the game's files with the scripts in `tools/`.
