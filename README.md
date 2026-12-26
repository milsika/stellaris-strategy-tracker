# Stellaris Strategy Tracker

A program that reads your Stellaris saves and shows them as a galaxy map, tables and ready-made prompts for an AI assistant. It keeps a small record of every save it reads, so you can watch borders, fleets and economies change over a whole campaign, even after the game has deleted its old autosaves. It is made for Windows, with editions for Linux and macOS.

한국어 안내는 [README.ko.md](README.ko.md)에 있습니다.

![The overview next to the galaxy map](docs/images/en_1_overview.jpg)

It is a separate program, not a mod. It only reads save files and never changes them. It connects to the internet for one thing only: asking this page on GitHub whether there is a new version, and downloading it when you press the button. Only the name and version of the program go along, nothing about you or your saves, and the check can be turned off in the settings.

## Download

Get the file for your system from the [Releases](../../releases/latest) page.

| System | File |
|---|---|
| Windows 10 or 11, 64-bit | `StellarisStrategyTracker-Setup-x.y.z.exe` |
| Linux, 64-bit Intel/AMD | `StellarisStrategyTracker-x.y.z-linux-x64.tar.gz` |
| macOS 12 or later, Apple chip (M1 and later) | `StellarisStrategyTracker-x.y.z-macos-arm64.zip` |
| macOS 12 or later, Intel processor | `StellarisStrategyTracker-x.y.z-macos-x64.zip` |

> **The macOS edition has not been tried on a real Mac.** It was built and signed on Linux, and its parts were tested there, including the page in the engine Safari uses. Nobody has started it on macOS yet, so it may not start or may behave oddly. If you try it, a short report in the [issues](../../issues), working or not, is very welcome.

Stellaris has to be installed on the same computer. Names of technologies, buildings, traits and the like are read from your own copy of the game and from your mods; the program carries none of the game's texts. Installations from Steam, GOG, Epic and the Microsoft Store are found automatically, and you can point to the folder yourself if yours is not.

None of the files is code-signed. You can compare a file's SHA-256 with the value on the release page before you run it.

### New versions

From 1.13.0 on, the program looks for a new version when it starts and shows a button with what has changed. On Windows and Linux one click downloads the new version, checks that it really comes from here (every update carries a signature the program verifies) and restarts into it; your records and settings stay. On macOS the button opens the download page. Under "Settings" you can turn the check off, or look right now. Versions before 1.13.0 have to be updated by hand once.

### Windows

- Run the setup. It installs for the current user only and asks for no administrator rights.
- Windows may show "Windows protected your PC". Choose "More info", then "Run anyway".
- It uses WebView2, the display component of Microsoft Edge that is part of Windows 11 and of nearly every Windows 10. If it is missing, the program offers to open Microsoft's download page.
- To remove it, use "Installed apps" in the Windows settings. Your records stay unless you choose to delete them as well.

### Linux

- Unpack the file. `./StellarisStrategyTracker` starts it right away, and `sh install.sh` adds it to the applications menu without administrator rights. `uninstall.sh` removes it again and leaves your records.
- The program has no window of its own here. It opens its page in your web browser and answers that page from your computer only (address 127.0.0.1). Closing the browser tab stops the program.
- It needs a Linux with glibc (Ubuntu, Debian, Fedora, Arch, SteamOS and the like) and a current browser. It was tested on Ubuntu 24.04 with Chrome 159, Firefox 162 and WebKitGTK 2.52.
- Saves are found for the native game, for Steam as Flatpak or Snap and for the Windows game under Proton.

### macOS

- Unpack the file and move "Stellaris Strategy Tracker.app" to Applications. It works like the Linux edition: no window and no Dock icon, the page opens in your browser.
- macOS refuses the first start of an app without an Apple developer signature. Open System Settings, Privacy & Security, scroll down and press "Open Anyway" (on macOS 14 and older: right-click the app, then Open).
- Please keep in mind that this edition is untested, as said above.

The `README.txt` inside the Linux and macOS downloads has the details, in English and Korean.

## What it shows

- **Galaxy map**: territories, systems, starbases, FTL inhibitors, fleets and nomad empires. Colors by empire, by attitude towards you, by federation and more. Moving along the timeline, borders flow from one record to the next.
- **Overview**: what is urgent, what is worth a look and what you may have overlooked, such as resources about to run out, hostile fleets inside your borders, unsurveyed anomalies, idle ships and leaders.
- **Rankings**: empires, blocs of federations and overlords, and the planets, sectors, fleets, defenses and armies of every empire in one list, with your own best place.
- **Military strength compared**: the total power of every empire split into fleets, defenses, assault armies and defense armies, and the number of ships by class from corvettes to titans, colossi and juggernauts, including the classes of mods such as Tactical Ship Classes and NSC3.
- **Every empire in detail**: economy and budget, planets and sectors, population and rights, leaders with their history, research, construction, military, diplomacy and federations.
- **The Galactic Community**: what every resolution in force and every proposal does, in words, the sum of all resolutions in force, and who votes for and against what. Policies, edicts, ascension perks, traditions and civics show their effects when you point at them.
- **The Lively series of mods**: for saves played with [Lively Space](https://steamcommunity.com/sharedfiles/filedetails/?id=3854726731), the governments, social tension and civilian economy of the planets, garrison fleets, reserves and policies; with [Lively Politics](https://steamcommunity.com/sharedfiles/filedetails/?id=3863333128), the diplomatic credit, Galactic Games and common works of the Galactic Community. Each is compared across all empires.
- **Threats**: the crises of the mid and end game and awakened empires, with their size and trend, the way to your borders, your strength beside theirs, what each empire lost and which weapons work against them. Before one appears, how ready you are.
- **Cosmic storms**: the area, path and effects of every storm, when it reaches and leaves your systems, and the same on the map.
- **Space fauna and drones**: Tiyanki, amoebas, crystalline entities, voidworms, cutholoids, void clouds, ancient mining drones and others, with the strength and place of every group.
- **Exploration and relics**: archaeological sites, astral rifts, event chains and special projects under way, and the relics of every empire with their effects.
- **Pre-FTL civilizations**: their age, how far they are from the next one, their awareness and who observes them.
- **Ideologies and society** (game version 4.6): the strength and momentum of each empire's official ideology, the pops that follow every ideology, ideologies and ethics by planet and by species, and a map of ideological reach. Pops by citizenship and by stratum, factions, policies and traditions, each with a comparison across all empires.
- **Wars and routes**: both sides of every war with war goals, exhaustion and battles, where battles pile up, and an estimate of the way to an enemy capital with the starbases and inhibitors on it.
- **History**: a chronicle of what happened year by year, the game's own timeline of every empire, changes between two records, and trends of any figure over the campaign.
- **Market**: prices on the galactic market and what is offered on the slave market, record by record.
- **Prompts for an AI assistant**: pick a question, the topics and the empires to include, and copy a text that describes the situation. An option limits it to what your own intel in the game would show.
- **Export**: JPG and GIF of the map, a one-page briefing, an Excel workbook and the map data as JSON.

While the program stays open during play, it records every new autosave and can tell you through a notification of your system when something needs attention.

| | |
|---|---|
| ![The whole galaxy, save by save](docs/images/feature_1_galaxy_map.jpg) | ![Know what needs doing](docs/images/feature_2_overview.jpg) |
| ![Every empire, side by side](docs/images/feature_3_rankings.jpg) | ![What every resolution really does](docs/images/feature_4_resolutions.jpg) |
| ![Made for the Lively series](docs/images/feature_5_lively_series.jpg) | ![Any empire in detail](docs/images/feature_6_empires.jpg) |
| ![Read the war before you fight it](docs/images/feature_7_wars.jpg) | ![Hand the situation to an AI](docs/images/feature_8_ai_prompt.jpg) |
| ![See the storm coming](docs/images/feature_9_storms_and_threats.jpg) | ![What else is out there](docs/images/feature_9b_fauna_digs_relics.jpg) |

## Languages

Korean, English, German, French, Spanish, Brazilian Portuguese, Polish, Russian, Simplified Chinese and Japanese. The first start follows the language of your system, and you can switch under Settings.

The translations other than Korean and English were written without review by native speakers. If something reads wrong or awkward, please open an issue with the text and the language; a correction is a change of one line in `lang/<code>.json`.

Names of empires, leaders, technologies and the like are not part of the program. They are read from your own game in the language you chose, so they appear as the game shows them.

## Your data

- Saves are opened read-only. Nothing is ever written to the save folders or to the game.
- The program makes no network connections at all. Because of that it also cannot check for new versions; look at the Releases page now and then.
- Records, notes and settings are kept in `%APPDATA%\Stellaris Strategy Tracker` on Windows, in `~/.local/share/stellaris-strategy-tracker` on Linux and in `~/Library/Application Support/Stellaris Strategy Tracker` on macOS. Windows versions before 1.7 used `%APPDATA%\Save Atlas`; its contents are copied over at the first start and the old folder is left alone.
- "Save a file for a problem report" under Settings, About writes a text file with the program version, window size, settings and error details. It holds no save names, empire names, folder locations or user names. Nothing is sent anywhere; attach it to an issue yourself if you want to.

## Limits

- Tested with single-player saves of Stellaris 4.5 and 4.6, with mods. Much older saves or heavily modded ones may show gaps.
- The macOS edition has not been run on a real Mac yet.
- In the Linux and macOS editions, recording new autosaves needs the browser tab to stay awake. A browser that puts background tabs to sleep pauses it until you look at the tab again.
- A save holds the values of every empire, so the program shows more than the game screen does. Turn on "Show only what the game shows" under Settings if you would rather not see it.
- Some things are not in a save and are therefore estimated or left out: research progress and time left, the combat strength of armies, storage limits.
- Names that exist neither in your language nor in English, mostly from mods, appear under their internal names.
- Names typed in the game, such as renamed planets, stay as they were typed in every language.
- In languages with cases and genders, names take the forms the game's name files give. This was checked most with the German and Russian files of the game. If a name shows marks such as `$1$` or `&!`, please report it with the language.

## Reporting a problem

Open an issue here. If the program showed a notice about an unexpected problem, attach the file from "Save a file for a problem report". A save that reproduces the problem helps a lot, but share one only if you are comfortable doing so.

## Building it yourself

See [docs/BUILDING.md](docs/BUILDING.md). In short: `npm install` and `python3 make.py` make the page from `src/`, `dotnet build -c Release` in `app/` makes the Windows program, `makensis` with `setup/setup.nsi` makes the setup, and `python3 desk/pack.py` makes the Linux and macOS downloads.

## License and credits

- The program's own code is under the [MIT License](LICENSE).
- The font is A2Z (에이투지체) under the SIL Open Font License 1.1. The Windows program uses the Microsoft Edge WebView2 SDK, and the Linux and macOS editions carry the .NET runtime (MIT). See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
- Stellaris is a trademark of Paradox Interactive AB. This is a personal fan project and is not affiliated with or endorsed by Paradox Interactive. It carries none of the game's texts or art, and it is of use only to people who own the game. A few small tables of numbers (technology tiers, weapon figures, habitability, diplomatic weight, map colors) were worked out from the game's files so that the program can do its sums.

Made by Milsika.
