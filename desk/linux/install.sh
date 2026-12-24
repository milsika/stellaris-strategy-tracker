#!/bin/sh
# Puts Stellaris Strategy Tracker into your own folders and adds it to the applications menu. Needs no administrator rights.
#   sh install.sh
# The program goes to ~/.local/lib/stellaris-strategy-tracker, the menu entry to ~/.local/share/applications,
# the icon to ~/.local/share/icons. Your records live elsewhere (~/.local/share/stellaris-strategy-tracker) and are not touched.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
data=${XDG_DATA_HOME:-$HOME/.local/share}
lib=$HOME/.local/lib/stellaris-strategy-tracker
bin=$HOME/.local/bin

[ -f "$here/StellarisStrategyTracker" ] || { echo "StellarisStrategyTracker is not next to this script." >&2; exit 1; }
if [ -x "$lib/StellarisStrategyTracker" ]; then "$lib/StellarisStrategyTracker" --quit >/dev/null 2>&1 || true; fi   # a running older copy makes way

mkdir -p "$lib" "$bin" "$data/applications" "$data/icons/hicolor/256x256/apps"
cp -f "$here/StellarisStrategyTracker" "$lib/StellarisStrategyTracker"
chmod 755 "$lib/StellarisStrategyTracker"
for f in LICENSE.txt THIRD-PARTY-NOTICES.txt README.txt uninstall.sh; do [ -f "$here/$f" ] && cp -f "$here/$f" "$lib/$f"; done
if [ -d "$here/licenses" ]; then mkdir -p "$lib/licenses"; cp -f "$here/licenses/"* "$lib/licenses/"; fi
cp -f "$here/stellaris-strategy-tracker.png" "$data/icons/hicolor/256x256/apps/stellaris-strategy-tracker.png"
ln -sf "$lib/StellarisStrategyTracker" "$bin/stellaris-strategy-tracker"

# In a desktop entry the program's path is quoted, and \ " $ ` inside it are written with a backslash in front; that backslash is doubled once more because the entry is a string
quoted=$(printf '%s' "$lib/StellarisStrategyTracker" | sed -e 's/\\/\\\\\\\\/g' -e 's/"/\\\\"/g' -e 's/\$/\\\\$/g' -e 's/`/\\\\`/g')
cat > "$data/applications/stellaris-strategy-tracker.desktop" <<ENTRY
[Desktop Entry]
Type=Application
Version=1.0
Name=Stellaris Strategy Tracker
Name[ko]=스텔라리스 전략 분석기
Comment=Shows Stellaris saves as maps, tables and AI prompts
Comment[ko]=스텔라리스 세이브를 지도, 표, AI 프롬프트로 봅니다
Exec="$quoted"
Icon=stellaris-strategy-tracker
Terminal=false
Categories=Game;Utility;
StartupNotify=false
ENTRY
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$data/applications" >/dev/null 2>&1 || true

echo "Installed. Start it from the applications menu (Stellaris Strategy Tracker),"
echo "or run: $bin/stellaris-strategy-tracker"
echo "To remove it: sh \"$lib/uninstall.sh\""
