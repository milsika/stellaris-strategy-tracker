// Finds Stellaris save folders and reads the small "meta" entry of each save. Never writes to them.
using System; using System.Collections.Generic; using System.IO; using System.IO.Compression; using System.Linq; using System.Text; using System.Text.RegularExpressions;

sealed class Place { public string Path, Kind; public int Count; }
sealed class Save { public string Path, Dir, Folder, Name, Kind; public long Time, Size; public Dictionary<string, object> Meta; public string Mark { get { return Time + "|" + Size; } } }

static class Finder {
    public static readonly StringComparer Same = Env.Windows ? StringComparer.OrdinalIgnoreCase : StringComparer.Ordinal;
    static readonly DateTime Epoch = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    public static long Ms(DateTime utc) { return (long)Math.Floor((utc - Epoch).Ticks / 10000.0 + .5); } // milliseconds, as a browser counts them
    public static FileStream Open(string p) { return new FileStream(p, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete); } // the game may be writing next to us

    // folders the game may use for saves, mods and settings, the most likely one first
    public static IEnumerable<string> Users(Env env) { return new[] { env.Documents, Path.Combine(env.Home, "Documents"), Path.Combine(env.Home, "OneDrive", "Documents"), Path.Combine(env.Home, "OneDrive", "문서") }.Where(d => !string.IsNullOrEmpty(d)).Select(d => Path.Combine(d, "Paradox Interactive", "Stellaris")); }
    public static IEnumerable<string> Steam(Env env) { return env.Steam.Where(p => !string.IsNullOrEmpty(p)).Select(p => { try { return Path.GetFullPath(p); } catch (Exception) { return null; } }).Where(p => p != null); }

    public static List<Place> Places(Env env, IEnumerable<string> user) {
        var l = new List<Place>(); var seen = new HashSet<string>(Same); Action<string, string> add = (p, kind) => { string full; try { full = Path.GetFullPath(p); } catch (Exception) { return; } if (seen.Add(full)) l.Add(new Place { Path = full, Kind = kind }); };
        int i = 0; foreach (var d in Users(env)) { var p = Path.Combine(d, "save games"); if (i++ == 0 || Directory.Exists(p)) add(p, "docs"); }
        foreach (var r in Steam(env)) try { foreach (var id in Directory.GetDirectories(Path.Combine(r, "userdata"))) { var p = Path.Combine(id, "281990", "remote", "save games"); if (Directory.Exists(p)) add(p, "cloud"); } } catch (Exception) { /* no Steam here */ }
        foreach (var p in user) add(p, "user"); return l;
    }

    static readonly Dictionary<string, Dictionary<string, object>> memo = new Dictionary<string, Dictionary<string, object>>();
    public static List<Save> Scan(List<Place> places) {
        var files = new List<Save>(); foreach (var r in places) {
            r.Count = 0; var top = new DirectoryInfo(r.Path); if (!top.Exists) continue; var dirs = new List<DirectoryInfo> { top }; try { dirs.AddRange(top.GetDirectories()); } catch (Exception) { continue; }
            foreach (var d in dirs) { FileInfo[] l; try { l = d.GetFiles(); } catch (Exception) { continue; } foreach (var f in l) { if (!f.Name.EndsWith(".sav", StringComparison.OrdinalIgnoreCase)) continue; try { files.Add(new Save { Path = f.FullName, Dir = d.FullName, Folder = d.Name, Name = f.Name, Kind = r.Kind, Time = Ms(f.LastWriteTimeUtc), Size = f.Length }); r.Count++; } catch (Exception) { /* removed meanwhile */ } } }
        }
        foreach (var f in files) { var k = f.Path + "|" + f.Mark; lock (memo) if (memo.TryGetValue(k, out f.Meta)) continue; try { f.Meta = Meta(f.Path); } catch (Exception) { /* half-written or broken */ } if (f.Meta != null) lock (memo) memo[k] = f.Meta; }
        return files;
    }

    static byte[] Bytes(Stream s, long at, int n) { var b = new byte[n]; s.Position = at; int i = 0; while (i < n) { int r = s.Read(b, i, n - i); if (r <= 0) throw new EndOfStreamException(); i += r; } return b; }
    // a save is a zip archive: look its "meta" entry up in the central directory at the end of the file
    public static Dictionary<string, object> Meta(string file) {
        using (var s = Open(file)) {
            long size = s.Length; int n = (int)Math.Min(size, 65557); var tail = Bytes(s, size - n, n); int e = n - 22; for (; e >= 0; e--) if (tail[e] == 0x50 && tail[e + 1] == 0x4b && tail[e + 2] == 5 && tail[e + 3] == 6) break; if (e < 0) return null;
            long len = BitConverter.ToUInt32(tail, e + 12), at = BitConverter.ToUInt32(tail, e + 16); if (len > 1 << 20 || at + len > size) return null; var cd = Bytes(s, at, (int)len);
            for (int i = 0; i + 46 <= len && BitConverter.ToUInt32(cd, i) == 0x02014b50;) {
                int nl = BitConverter.ToUInt16(cd, i + 28); if (i + 46 + nl > len) return null; if (Encoding.UTF8.GetString(cd, i + 46, nl) == "meta") {
                    int how = BitConverter.ToUInt16(cd, i + 10); long cs = BitConverter.ToUInt32(cd, i + 20), lo = BitConverter.ToUInt32(cd, i + 42); if (cs > 4 << 20) return null; var lh = Bytes(s, lo, 30); var b = Bytes(s, lo + 30 + BitConverter.ToUInt16(lh, 26) + BitConverter.ToUInt16(lh, 28), (int)cs);
                    if (how == 8) using (var z = new DeflateStream(new MemoryStream(b), CompressionMode.Decompress)) { var o = new MemoryStream(); var buf = new byte[65536]; int r; while ((r = z.Read(buf, 0, buf.Length)) > 0) { o.Write(buf, 0, r); if (o.Length > 16 << 20) return null; } b = o.ToArray(); }
                    return Read(Encoding.UTF8.GetString(b));
                }
                i += 46 + nl + BitConverter.ToUInt16(cd, i + 30) + BitConverter.ToUInt16(cd, i + 32);
            } return null;
        }
    }
    static Dictionary<string, object> Read(string t) {
        Func<string, string> s = k => { var m = Regex.Match(t, "^" + k + "=\"((?:[^\"\\\\]|\\\\.)*)\"", RegexOptions.Multiline); return m.Success ? Regex.Replace(m.Groups[1].Value, @"\\(.)", "$1") : ""; }; var date = s("date"); if (date == "") return null;
        var c = Regex.Match(t, @"colors\s*=\s*\{([^}]*)\}"); return new Dictionary<string, object> { { "name", s("name") }, { "date", date }, { "version", s("version") }, { "colors", c.Success ? Regex.Matches(c.Groups[1].Value, "\"([^\"]+)\"").Cast<Match>().Select(m => (object)m.Groups[1].Value).ToList() : new List<object>() } };
    }
}
