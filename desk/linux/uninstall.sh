#!/bin/sh
# Removes what install.sh put in place. Your records are kept unless you ask for them to go as well:
#   sh uninstall.sh              removes the program, the menu entry and the icon
#   sh uninstall.sh --records    removes the records, notes and settings too
set -eu
data=${XDG_DATA_HOME:-$HOME/.local/share}
lib=$HOME/.local/lib/stellaris-strategy-tracker
records=$data/stellaris-strategy-tracker

if [ -x "$lib/StellarisStrategyTracker" ]; then "$lib/StellarisStrategyTracker" --quit >/dev/null 2>&1 || true; fi
rm -f "$HOME/.local/bin/stellaris-strategy-tracker" "$data/applications/stellaris-strategy-tracker.desktop" "$data/icons/hicolor/256x256/apps/stellaris-strategy-tracker.png"
rm -f "$lib/StellarisStrategyTracker" "$lib/LICENSE.txt" "$lib/THIRD-PARTY-NOTICES.txt" "$lib/README.txt" "$lib/uninstall.sh"
rm -f "$lib/licenses/A2Z font OFL.txt" "$lib/licenses/dotnet runtime LICENSE.txt" "$lib/licenses/dotnet runtime THIRD-PARTY-NOTICES.txt"
rmdir "$lib/licenses" 2>/dev/null || true
rmdir "$lib" 2>/dev/null || true
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$data/applications" >/dev/null 2>&1 || true

if [ "${1:-}" = "--records" ]; then
  # only the files this program writes there, and the folder itself only when nothing else is left in it
  rm -rf "$records/records"
  rm -f "$records/key" "$records/settings.json" "$records/trouble.txt" "$records"/names.*.gz
  rmdir "$records" 2>/dev/null || true
  echo "Removed the program and its records."
else
  echo "Removed the program. Your records are still in $records"
  echo "(run this again with --records to remove them as well)."
fi
