# Changes

## 1.13.0

- The program tells you about new versions. At the start, and every twelve hours while it stays open, it asks the release page on GitHub whether there is one. If so, a button at the top shows its number, and pressing it shows what has changed.
- On Windows and Linux one click updates the program: it downloads the new version, checks its size, its SHA-256 and a signature made with a key only the author has, installs it without questions and starts again. Records, notes and settings stay as they are. On macOS the button opens the download page.
- The settings have a line for it: turn the check off, look right now, or bring back a version you chose to skip.
- This is the only thing the program uses the internet for. It sends nothing about you or your saves. Until now it never connected at all.
- The setup for Windows can be run over a program that is still open when the program itself asks for it: it waits for the window to close, keeps shortcuts you removed away, and starts the program again.
- Fixed: in German, French, Portuguese and Russian the buttons at the top ran out of a narrow window. The line now makes room step by step: the title goes first, then the spaces and letters get smaller.
- Fixed on Windows: text and maps were blurred on a display with a scale above 100%, because a line in the settings file of the program kept Windows from reading the whole file.

## 1.12.0

- A new page "Threats" for the crises of the mid and end game and for awakened empires. Before anything has turned up it shows the years from which a crisis can come and how ready you are, beside the average of the galaxy. Once one is there: its size and how it changed over your records, how many jumps it is away and which of your systems it reaches first, your strength and that of your friends, the community and everybody beside it, what each empire lost to it, which weapons work against its ships and what its own weapons are. The type of the end-game crisis stays hidden until you ask for it.
- A new page "Storms" for the cosmic storms under way: the systems each one covers, its path, when it reaches and when it leaves each of your systems, what it does while it is there and what it leaves behind, and all empires beside each other. The map draws the area of every storm and the way it will take.
- "NPC" has a second view, "Space fauna and drones": Tiyanki, amoebas, crystalline entities, voidworms, cutholoids, void clouds, ancient mining drones and the rest, counted by kind, with the strength and place of every herd, the herds inside each empire's borders and the animals an empire keeps itself.
- A new page "Exploration" with archaeological sites, astral rifts, the event chains and special projects under way, and a new page "Relics" with every empire's relics, what they do, when the next one can be used, minor artifacts, astral threads and exhibits. The effects are read from the rule files of the installed game and mods.
- The chronicle has a second view with the timeline the game keeps for every empire, with the place an empire took among all others for each entry.
- The dashboard, the notifications and "Changes" tell you when a crisis comes near or a storm approaches; both lines have a limit of their own in the settings.
- Four new prompt topics (crisis, storms, space fauna, exploration and relics), a new question "Prepare for a crisis", and six new sheets in the Excel workbook.
- Fixed: some crisis factions were filed under space fauna or pirates and were left off the map.
- Records use a new format (16). Records of earlier versions still open; while their save is still there, they are read again and filled in at the next start.

## 1.11.0

- Support for the mods of the Lively series. A new page "Lively" appears when a mod of the series left something in the save, and shows it:
  - Lively Space: the government of every colony with its make-up and ruling ethic, cooperation with the center, social tension and secession pressure; the civilian economy with its tier, output, consumption, funds, trade ports, customs and industrial parks; garrison fleets, orbital platforms, reserves, civilian stations and billboards. Clicking a planet shows all of it on one page.
  - "All empires compared" puts the same figures side by side, and "Policies" lists what every empire chose for the policies the series adds.
  - A map coloring by social tension on planets, a prompt topic and a sheet in the Excel workbook. The mods of the series that leave no values in a save (Lively AI Improvements, Lively Milky Way, Lively Royal UI, Lively Royal Map UI) are named when the save lists them.
- The Community page has two new views. "Resolutions and effects" puts into words what every resolution in force and every proposal changes, with the sum of all resolutions in force. "Votes by empire" shows who is for and against which proposal, and how the past votes went. The effects are read from the rule files of the installed game and mods, so resolutions of mods are covered and none of the game's texts are inside the program.
- Policies, edicts, ascension perks, traditions and civics show their effects when you point at the name. With the prompt length "Detailed" the effects of your own go into the prompt.
- Pre-FTL civilizations under "NPC" show their age, the way to the next one, their awareness, the owner of their system and the empires that observe them. They have a sheet of their own in the Excel workbook.
- A new look after Lively Royal UI: darker panels, thin gold frames and the same colors, and a galaxy map with nebulae, stars and a quiet glow at the core. The brightness of the sky was kept low so that borders and names stay easy to read. An exported GIF leaves out the nebulae and the glow, and the map picture made for an AI leaves out the whole sky.
- The plates behind empire names on the map have the same margin on all four sides, measured from the letters themselves.
- Fixed: freighters of Lively Space were counted as mining stations.
- Fixed: the notes under an exported map ran off the right edge of the picture in English and other languages. They now go on lines of their own.
- Records use a new format (15). Records of earlier versions still open; while their save is still there, they are read again and filled in at the next start.

## 1.10.0

- Military has a new first view, "Overview": the total military power of an empire, split into fleets, defenses, assault armies and defense armies, with the share, the place among all empires and the average of the galaxy for each. Below it are the numbers of fleets, warships, armies and stations, what the defenses are made of (starbases, outposts, deep space citadels, orbital rings, defense platforms, ion cannons) and the same figures from record to record. "All empires compared" puts them side by side.
- Military has a new view "Ship classes": how many ships of each class an empire has, from corvettes to titans, colossi and juggernauts, beside the same count for every other empire in one table. Classes can be grouped by size. The groups follow the internal names of the classes, so the classes of mods such as Tactical Ship Classes and NSC3 find their place too.
- Large and special ships (titans, dreadnoughts, supercarriers, colossi, juggernauts and the like) are listed with their owner, fleet and place, and Changes tells when an empire has got a new one.
- Fixed: colossi were missing from the fleet lists and from the map, because the game gives them a power of 0 and fleets without power were left out.
- Armies now have a power. For armies aboard transports it is the figure in the save. For armies on planets the save has none, so it is estimated with the game's own formula. Tried on the transports of real saves, half of the estimates were within 6% where an empire's own transports could serve as a yardstick, and within 13% without one.
- The power of defense platforms and ion cannons at a starbase is part of the power of that starbase. The save does not tell them apart, so only their number is shown on its own.
- Rankings, Compare, the military subject of the prompt and the Excel workbook carry the new figures.
- The ten classes that Tactical Ship Classes adds are named in all ten languages even on a computer without the mod. Names from an installed mod still come first.
- The words for armies follow the game: assault armies and defense armies.
- Records use a new format (14). Records of earlier versions still open; while their save is still there, they are read again and filled in at the next start.

## 1.9.0

- Eight more languages: German, French, Spanish, Brazilian Portuguese, Polish, Russian, Simplified Chinese and Japanese, beside Korean and English. The first start follows the language of your system (a system in Traditional Chinese starts in English), and you can switch under Settings. The Windows setup, the notices of the program and the prompt speak the ten languages too. **The eight new translations were written without review by native speakers.** Corrections are welcome as issues.
- Game terms in each language are worded as the game words them, and the names of empires, leaders, wars and the like are read from the game's own files in that language, as before.
- Names are put together by the grammar the game's name files carry for each language. Russian names take their case and gender, where raw marks such as "$2&gen$" would have shown, German joins an adjective and its noun with a hyphen, French, Spanish and Portuguese put the noun first, and Chinese leaves no gap. Korean and English names read exactly as in 1.8.0.
- Fixed: a name the game writes in several forms was dropped as "too long" when the forms together passed 72 characters, so such names showed under their internal English names. Each form is now measured by itself.
- Letters the A2Z font does not have come from two more fonts: Outfit for the Latin letters of the new languages and Onest for Cyrillic, both cut down and scaled to match. Digits stay with A2Z, so numbers look the same in every language. Chinese and Japanese use the fonts of your system.
- Large numbers are shortened the way each language counts: 만 and 억 in Korean, 万 and 億 in Japanese, 万 and 亿 in Chinese, K, M and B elsewhere.
- Screens fit themselves to long words. A table too wide for the panel first lets its headings break into lines, then sets them smaller, and only then breaks text inside cells; tables with many number columns turn their headings upright; a row of switches too long for the panel continues on a second line; the menu and the notice labels are as wide as their longest word.
- Fixed: in the research comparison, long empire names ran into the numbers beside them. It is now a table that turns its headings upright when it is too wide. This showed in English in 1.8.0 too.
- Pictures keep whole lines: the one-page report and the notes under a map set a line that is too long in smaller type first, down to four fifths, and cut it short only after that. The comparison picture uses the font of the language.
- Fixed: since 1.7.0 one line of the page was cut off by a remark written in the middle of it. Because of it the records of the open campaign were read from storage again each time instead of being kept at hand, and a campaign without records was not turned away.
- Several English texts were corrected: tab names quoted in help and notices match the real buttons, and one thing has one word (outpost, stockpile, defenders, map).
- "What's new" in the eight new languages starts with this version; earlier versions are listed in Korean and English only.
- Records keep format 13. The list of game names is read again once after the update, because it now holds the forms of every name.

## 1.8.0

- New Ideologies tab for the ideologies of game version 4.6: the Ideological Strength and Momentum of an empire's Official Ideology, the pops that follow each ideology, the ideology that leads in its territory, and ideologies and ethics by planet and by species. "All empires compared" lists every ideology in the galaxy and compares strength, followers, territory and the ethics of the pops across empires.
- New map coloring "Ideological reach": every system in the color of the ideology with the strongest reach there.
- Population has a Citizenship view: pops by the citizenship of their species (citizens, residents, slaves and so on), by stratum, by planet and from record to record, plus comparisons of citizenship and of strata across all empires.
- Internal has "All empires compared": factions and faction types, what the empires chose for each policy, traditions, ascension perks and edicts. The faction table now shows the pops in each faction and the ideology it stands for.
- The prompt subjects Ideologies, Factions and Population carry the new figures, and "Show only what the game shows" also hides ideologies you know little of and other empires' Ideological Strength and pop ethics.
- Editions for Linux and macOS. They are the same program with the page shown in your browser instead of a window of its own. **The macOS edition has been built and its files checked, but it has not been run on a real Mac.**
- Fixed: names no longer show the game's grammar tags. A leader from the Roman-style name list appeared as "Titus&!masc Domitius"; the tag is now hidden, and a family name takes the form its first name asks for. Records made by earlier versions are cleaned when they are opened.
- Fixed: one-word ideology names such as "Vailonology" are now put together the way the game does it, from the species adjective and an ending.
- Records made by this version use a new format (13). Records of earlier versions still open; loading the same save again fills in the new figures.

## 1.7.0

The first public release.

- The game's own texts are no longer inside the program. Names of technologies, buildings, traits and the like are read only from the game and mods installed on your computer.
- The game folder is found in Steam, GOG, Epic and the Microsoft Store, and you can point to it yourself when it is not found.
- A notice appears when something unexpected goes wrong, and a file for a problem report can be saved under Settings, About. The file holds no save names, empire names, folder locations or user names.
- The first start follows the language of Windows: Korean or English.
- Records, notes and settings now live in `%APPDATA%\Stellaris Strategy Tracker`. What earlier versions kept in `%APPDATA%\Save Atlas` is copied over at the first start; the old folder is left as it is.
- The setup comes in Korean and English, and removing the program lets you choose whether to delete your records too.

## Before the public release

Versions 0.1 to 1.6 were private test builds. In short, they brought: the galaxy map with flowing borders and timeline; records of every save and automatic recording of new autosaves with Windows notifications; the overview with urgent, noteworthy and overlooked matters; detail tabs for economy, planets, population, leaders, research, construction, military, wars, diplomacy, the Galactic Community and the markets; the chronicle, changes and trends; routes and expansion targets; rankings of empires, blocs, planets, sectors, fleets, defenses and armies across all empires; the prompt builder with an option to show only what the game shows; exports to JPG, GIF, a one-page briefing, Excel and JSON; Korean and English.
