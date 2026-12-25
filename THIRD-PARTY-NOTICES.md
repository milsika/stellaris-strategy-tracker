# Third-party notices

Stellaris Strategy Tracker is distributed with the parts below. Their full license texts are in `setup/licenses/` and are installed next to the Windows program in its `licenses` folder. The Linux and macOS downloads carry a `licenses` folder of their own, with the notice in `desk/NOTICES.txt`.

## A2Z (에이투지체) font

Copyright © 2026 PT&. Designer: Lee Juim. Latin glyphs from Outfit by Smartsheet Inc and Rodrigo Fuenzalida.
Licensed under the SIL Open Font License, Version 1.1. The font files are embedded unchanged, in WOFF2 form (`fonts/`).

## Outfit and Onest fonts

Outfit: Copyright 2021 The Outfit Project Authors (https://github.com/Outfitio/Outfit-Fonts). Onest: Copyright 2021 The Onest Project Authors (https://github.com/simpals/onest).
Both are licensed under the SIL Open Font License, Version 1.1. They supply the letters the A2Z font does not have: Outfit for German, French, Spanish, Portuguese and Polish, Onest for Russian. Both were changed for this program by `tools/fonts.py`: fixed at three weights, cut down to the letters and punctuation in use, and scaled so their capitals are as tall as A2Z's (`fonts/Outfit-*.woff2`, `fonts/Onest-*.woff2`). Chinese and Japanese use the fonts of your system.

## Microsoft Edge WebView2 SDK

Copyright (C) Microsoft Corporation. All rights reserved.
The program ships `Microsoft.Web.WebView2.Core.dll`, `Microsoft.Web.WebView2.WinForms.dll` and `WebView2Loader.dll` from the NuGet package `Microsoft.Web.WebView2` under its license (BSD-style, see `setup/licenses/WebView2 SDK.txt` and `WebView2 SDK NOTICE.txt`). The WebView2 Runtime itself is part of Windows and is not included.

## .NET runtime (Linux and macOS editions only)

Copyright (c) .NET Foundation and Contributors. Licensed under the MIT license.
The Linux and macOS downloads have the .NET runtime inside the program file, so that no .NET has to be installed. Its license and its own third-party notices travel with those downloads unchanged (`licenses/dotnet runtime LICENSE.txt` and `dotnet runtime THIRD-PARTY-NOTICES.txt`), taken from the runtime pack the download was built with. The Windows program uses the .NET Framework that is part of Windows and carries no runtime.

## Tools used only for building

- [acorn](https://github.com/acornjs/acorn) (MIT), to read the page's own source when the translated pages are made.
- [NSIS](https://nsis.sourceforge.io) (zlib/libpng license), to make the setup.
- [rcodesign](https://github.com/indygreg/apple-platform-rs) (MPL 2.0), to seal the macOS app with an ad hoc signature.

## Stellaris

Stellaris is a trademark of Paradox Interactive AB. This program is a personal fan project, not affiliated with or endorsed by Paradox Interactive. It carries none of the game's texts or art. The small tables in `src/tech.json`, `src/arms.json`, `src/hab.json`, `src/rules.json` and `src/colors.json` hold numbers worked out from the game's files with the scripts in `tools/`.
