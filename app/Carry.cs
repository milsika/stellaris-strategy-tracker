// Brings the records of versions up to 1.6 into the folder of today.
using System; using System.IO;

static class Carry {
    // Up to version 1.6 everything was kept in "Save Atlas". Copy the records, notes and settings over once and leave the old folder as it is.
    // The copy is made beside the new folder first, so a start that was cut short never leaves half of it in place.
    public static void Bring(string old, string now) {
        try {
            var tmp = now + ".coming"; var ready = Path.Combine(tmp, "ready"); Func<string, bool> has = d => File.Exists(Path.Combine(d, "settings.json")) || Directory.Exists(Path.Combine(d, "records"));
            if (!File.Exists(ready)) {
                if (Directory.Exists(tmp)) Directory.Delete(tmp, true); if (has(now) || !Directory.Exists(old) || !has(old)) return;
                Directory.CreateDirectory(tmp); foreach (var d in new[] { "records", "notes" }) Copy(Path.Combine(old, d), Path.Combine(tmp, d)); var s = Path.Combine(old, "settings.json"); if (File.Exists(s)) File.Copy(s, Path.Combine(tmp, "settings.json")); File.WriteAllText(ready, "");
            }
            Directory.CreateDirectory(now); foreach (var d in new[] { "notes", "records" }) { var from = Path.Combine(tmp, d); if (Directory.Exists(from) && !Directory.Exists(Path.Combine(now, d))) Directory.Move(from, Path.Combine(now, d)); }
            var set = Path.Combine(tmp, "settings.json"); if (File.Exists(set) && !File.Exists(Path.Combine(now, "settings.json"))) File.Move(set, Path.Combine(now, "settings.json")); Directory.Delete(tmp, true);
        } catch (Exception) { /* the old folder is untouched: the next start tries again */ }
    }
    static void Copy(string from, string to) { if (!Directory.Exists(from)) return; Directory.CreateDirectory(to); foreach (var f in Directory.GetFiles(from)) File.Copy(f, Path.Combine(to, Path.GetFileName(f)), true); foreach (var d in Directory.GetDirectories(from)) Copy(d, Path.Combine(to, Path.GetFileName(d))); }
}
