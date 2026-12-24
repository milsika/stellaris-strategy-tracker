# Stellaris Strategy Tracker

A Windows program that reads your Stellaris saves and shows them as a galaxy map, tables and ready-made prompts for an AI assistant. It keeps a small record of every save it reads, so you can watch borders, fleets and economies change over a whole campaign, even after the game has deleted its old autosaves.

한국어 안내는 [README.ko.md](README.ko.md)에 있습니다.

![The overview next to the galaxy map](docs/images/en_1_overview.jpg)

It is a separate program, not a mod. It only reads save files and never changes them, and it never connects to the internet.

## Download

Get `StellarisStrategyTracker-Setup-x.y.z.exe` from the [Releases](../../releases/latest) page and run it.

- Windows 10 or 11, 64-bit. It installs for the current user only and asks for no administrator rights.
- The setup is not code-signed, so Windows may show "Windows protected your PC". Choose "More info", then "Run anyway". You can compare the file's SHA-256 with the value on the release page first.
- It uses WebView2, the display component of Microsoft Edge that is part of Windows 11 and of nearly every Windows 10. If it is missing, the program offers to open Microsoft's download page.
- Stellaris has to be installed on the same computer. Names of technologies, buildings, traits and the like are read from your own copy of the game and from your mods; the program carries none of the game's texts. Installations from Steam, GOG, Epic and the Microsoft Store are found automatically, and you can point to the folder yourself if yours is not.

To remove it, use "Installed apps" in the Windows settings. Your records stay unless you choose to delete them as well.

## What it shows

- **Galaxy map**: territories, systems, starbases, FTL inhibitors, fleets and nomad empires. Colors by empire, by attitude towards you, by federation and more. Moving along the timeline, borders flow from one record to the next.
- **Overview**: what is urgent, what is worth a look and what you may have overlooked, such as resources about to run out, hostile fleets inside your borders, unsurveyed anomalies, idle ships and leaders.
- **Rankings**: empires, blocs of federations and overlords, and the planets, sectors, fleets, defenses and armies of every empire in one list, with your own best place.
- **Every empire in detail**: economy and budget, planets and sectors, population and rights, leaders with their history, research, construction, military, diplomacy, the Galactic Community and federations.
- **Wars and routes**: both sides of every war with war goals, exhaustion and battles, where battles pile up, and an estimate of the way to an enemy capital with the starbases and inhibitors on it.
- **History**: a chronicle of what happened year by year, changes between two records, and trends of any figure over the campaign.
- **Market**: prices on the galactic market and what is offered on the slave market, record by record.
- **Prompts for an AI assistant**: pick a question, the topics and the empires to include, and copy a text that describes the situation. An option limits it to what your own intel in the game would show.
- **Export**: JPG and GIF of the map, a one-page briefing, an Excel workbook and the map data as JSON.

While the program stays open during play, it records every new autosave and can tell you through a Windows notification when something needs attention.

| | |
|---|---|
| ![The whole galaxy, save by save](docs/images/feature_1_galaxy_map.jpg) | ![Know what needs doing](docs/images/feature_2_overview.jpg) |
| ![Every empire, side by side](docs/images/feature_3_rankings.jpg) | ![Any empire in detail](docs/images/feature_4_empires.jpg) |
| ![Read the war before you fight it](docs/images/feature_5_wars.jpg) | ![Hand the situation to an AI](docs/images/feature_6_ai_prompt.jpg) |

## Languages

Korean and English. The first start follows the language of Windows, and you can switch under Settings. More of the languages Stellaris supports are planned.

## Your data

- Saves are opened read-only. Nothing is ever written to the save folders or to the game.
- The program makes no network connections at all. Because of that it also cannot check for new versions; look at the Releases page now and then.
- Records, notes and settings are kept in `%APPDATA%\Stellaris Strategy Tracker`. Versions before 1.7 used `%APPDATA%\Save Atlas`; its contents are copied over at the first start and the old folder is left alone.
- "Save a file for a problem report" under Settings, About writes a text file with the program version, window size, settings and error details. It holds no save names, empire names, folder locations or user names. Nothing is sent anywhere; attach it to an issue yourself if you want to.

## Limits

- Tested with single-player saves of Stellaris 4.5 and 4.6, with mods. Much older saves or heavily modded ones may show gaps.
- A save holds the values of every empire, so the program shows more than the game screen does. Turn on "Only what the game shows" under Settings if you would rather not see it.
- Some things are not in a save and are therefore estimated or left out: research progress and time left, the combat strength of armies, storage limits.
- Names that exist neither in your language nor in English, mostly from mods, appear under their internal names.
- Names typed in the game, such as renamed planets, stay as they were typed in every language.

## Reporting a problem

Open an issue here. If the program showed a notice about an unexpected problem, attach the file from "Save a file for a problem report". A save that reproduces the problem helps a lot, but share one only if you are comfortable doing so.

## Building it yourself

See [docs/BUILDING.md](docs/BUILDING.md). In short: `npm install` and `python3 make.py` make the page from `src/`, `dotnet build -c Release` in `app/` makes the program, and `makensis` with `setup/setup.nsi` makes the setup.

## License and credits

- The program's own code is under the [MIT License](LICENSE).
- The font is A2Z (에이투지체) under the SIL Open Font License 1.1, and the program uses the Microsoft Edge WebView2 SDK. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
- Stellaris is a trademark of Paradox Interactive AB. This is a personal fan project and is not affiliated with or endorsed by Paradox Interactive. It carries none of the game's texts or art, and it is of use only to people who own the game. A few small tables of numbers (technology tiers, weapon figures, habitability, diplomatic weight, map colors) were worked out from the game's files so that the program can do its sums.

Made by Milsika.
