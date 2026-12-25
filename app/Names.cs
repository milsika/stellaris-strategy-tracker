// Reads the display names, in the language of the screens, from the installed game and its mods, so names of new mods appear without a new version of this program. Read-only.
using System; using System.Collections.Generic; using System.IO; using System.IO.Compression; using System.Linq; using System.Security.Cryptography; using System.Text; using System.Text.RegularExpressions;

static class Names {
    const string Format = "7"; const long Big = 48 << 20; const int Few = 8000; const RegexOptions Opt = RegexOptions.CultureInvariant | RegexOptions.Compiled;
    static readonly Regex Line = new Regex("^\\s*\"?([A-Za-z0-9_.\\-%:'@]+?)\"?:[0-9]*\\s*\"(.*)\"\\s*(#.*)?$", Opt), Not = new Regex("(_desc|_tt|_tooltip|_effects?|_flavor|_DESC|_TT|_TOOLTIP|_delayed|_req|_requirement)$|^(mod_|MOD_|sm_tooltip|tutorial|TUTORIAL|ACTION_|requires_|cheat)", Opt);
    // the game's own names for the languages; a language the page does not come in yet costs nothing here
    public static readonly Dictionary<string, string> Tongue = new Dictionary<string, string> { { "ko", "korean" }, { "en", "english" }, { "de", "german" }, { "fr", "french" }, { "es", "spanish" }, { "pt", "braz_por" }, { "pl", "polish" }, { "ru", "russian" }, { "ja", "japanese" }, { "zh", "simp_chinese" } };
    static readonly Regex Yml = new Regex("_l_([a-z_]+)\\.yml$", Opt | RegexOptions.IgnoreCase), Unslash = new Regex(@"\\(.)", Opt);
    sealed class File_ { public string P, R, S; public bool Main, Over; } sealed class Mod { public string Path; public int At; } sealed class Source { public string Kind; public List<File_> L; public List<Rules.Part> R; }
    static string Text(string p) { try { using (var r = new StreamReader(Finder.Open(p), new UTF8Encoding(false), true)) return r.ReadToEnd(); } catch (Exception) { return ""; } }

    // the game's own folder, from whatever the player picked in or around it; a mod has a localisation folder too, so look for the game itself
    public static string Home(string p) {
        if (string.IsNullOrWhiteSpace(p)) return null; try { p = Path.GetFullPath(p); foreach (var t in new[] { p, Path.GetDirectoryName(p), Path.Combine(p, "Stellaris"), Path.Combine(p, "steamapps", "common", "Stellaris"), Path.Combine(p, "common", "Stellaris"), Path.Combine(p, "Content") }) if (t != null && Directory.Exists(Path.Combine(t, "localisation")) && (File.Exists(Path.Combine(t, "stellaris.exe")) || File.Exists(Path.Combine(t, "launcher-settings.json")) || File.Exists(Path.Combine(t, "common", "defines", "00_defines.txt")))) return t; } catch (Exception) { /* a path Windows does not accept */ } return null;
    }
    static string Game(Env env, string own, out string how) { // the folder the player picked, then Steam, then the other shops
        how = "user"; var g = Home(own); if (g != null) return g; how = "steam"; g = Game(env); if (g != null) return g; how = "shop"; foreach (var p in env.Games) { g = Home(p); if (g != null) return g; } how = null; return null;
    }
    static string Game(Env env) { // every Steam library is listed in libraryfolders.vdf
        var steam = Finder.Steam(env).ToList(); var libs = new List<string>(steam); foreach (var s in steam) foreach (Match m in Regex.Matches(Text(Path.Combine(s, "steamapps", "libraryfolders.vdf")), "\"path\"\\s+\"((?:[^\"\\\\]|\\\\.)*)\"")) libs.Add(Unslash.Replace(m.Groups[1].Value, "$1"));
        foreach (var l in libs) try { var p = Path.Combine(l, "steamapps", "common", "Stellaris"); if (Directory.Exists(Path.Combine(p, "localisation"))) return p; } catch (Exception) { /* a path Windows does not accept */ } return null;
    }
    static List<Mod> Mods(Env env) { // the launcher writes one .mod file per mod, and dlc_load.json holds the mods switched on, in load order
        var l = new List<Mod>(); var dir = Finder.Users(env).FirstOrDefault(d => Directory.Exists(Path.Combine(d, "mod"))); if (dir == null) return l; var order = new Dictionary<string, int>(); try { int i = 0; foreach (var p in Json.List(Json.Parse(Text(Path.Combine(dir, "dlc_load.json"))), "enabled_mods") ?? new List<object>()) order[Path.GetFileName(Convert.ToString(p)).ToLowerInvariant()] = i++; } catch (Exception) { /* never launched */ }
        var seen = new HashSet<string>(Finder.Same); IEnumerable<string> files; try { files = Directory.GetFiles(Path.Combine(dir, "mod")).OrderBy(f => f, StringComparer.Ordinal); } catch (Exception) { return l; }
        foreach (var f in files) { if (!f.EndsWith(".mod", StringComparison.OrdinalIgnoreCase)) continue; var m = Regex.Match(Text(f), "^\\s*path\\s*=\\s*\"([^\"]+)\"", RegexOptions.Multiline); if (!m.Success) continue; string at; try { at = Path.GetFullPath(Path.Combine(dir, m.Groups[1].Value)); } catch (Exception) { continue; } int i; bool on = order.TryGetValue(Path.GetFileName(f).ToLowerInvariant(), out i); if (!on && seen.Contains(at)) continue; seen.Add(at); l.Add(new Mod { Path = at, At = on ? i : -1 }); }
        return l;
    }
    static List<File_> Files(string root, string main) { // all text files in the chosen language and in English below the localisation folders of one game or mod
        var l = new List<File_>(); Action<DirectoryInfo, string, int> walk = null; walk = (dir, rel, depth) => {
            FileSystemInfo[] items; try { items = dir.GetFileSystemInfos(); } catch (Exception) { return; } foreach (var d in items) {
                if (l.Count > Few) return; var r = rel + "/" + d.Name.ToLowerInvariant(); if (d is DirectoryInfo sub) { var n = d.Name.ToLowerInvariant(); if (depth < 7 && (n == main || n == "english" || !Tongue.ContainsValue(n))) walk(sub, r, depth + 1); continue; }
                var m = Yml.Match(d.Name); if (!m.Success) continue; var of = m.Groups[1].Value.ToLowerInvariant(); if (of != main && of != "english") continue; try { var f = (FileInfo)d; if (f.Length <= Big) l.Add(new File_ { P = f.FullName, R = r, Main = of == main, Over = r.Contains("/replace/"), S = Finder.Ms(f.LastWriteTimeUtc) + "|" + f.Length }); } catch (Exception) { /* removed meanwhile */ }
            }
        };
        try { foreach (var d in new DirectoryInfo(root).GetDirectories()) if (Regex.IsMatch(d.Name, "^locali[sz]ation", RegexOptions.IgnoreCase)) walk(d, "", 0); } catch (Exception) { /* the mod's folder is gone */ } return l.OrderBy(f => f.R, StringComparer.Ordinal).ToList();
    }
    static void Lines(string p, Action<string, string> all, Action<string, string> put) { foreach (var ln in Text(p).Split('\n')) { var m = Line.Match(ln.TrimEnd('\r')); if (!m.Success) continue; var v = m.Groups[2].Value; if (v.EndsWith("\"", StringComparison.Ordinal) && !v.EndsWith("\\\"", StringComparison.Ordinal)) v = v.Substring(0, v.Length - 1); v = v.Replace("\\\"", "\""); all(m.Groups[1].Value, v); if (m.Groups[1].Value.StartsWith("TIMELINE_", StringComparison.Ordinal)) { var one = v.Split(new[] { "\\n" }, StringSplitOptions.None)[0].Trim(); if (one != "" && !Long(one)) put(m.Groups[1].Value, one); continue; } if (Long(v) || v.Contains("\\n") || v.Trim() == "" || Not.IsMatch(m.Groups[1].Value)) continue; put(m.Groups[1].Value, v); } }
    // The first line of a tooltip of the empire timeline is the name of what happened
    // A name is short; anything longer is a description and stays out. A name that comes in several forms ("Mandat|||gen:Mandata|||dat:...", six cases in Russian, and more for an adjective) is measured form by form
    static readonly Regex Tags = new Regex(@"^[A-Za-z0-9_, ]{1,40}:", Opt);
    static bool Long(string v) { if (v.Length <= 72) return false; if (v.IndexOf("|||", StringComparison.Ordinal) < 0) return true; foreach (var f in v.Split(new[] { "|||" }, StringSplitOptions.None)) if (Tags.Replace(f, "").Length > 72) return true; return false; }

    // one line about the reading, then the names. words: the chosen language, a later source wins; spare: names of mods that only exist in the other language
    public static byte[] Read(Env env, bool again, string lang, string own = null) {
        string main, how; if (!Tongue.TryGetValue(lang ?? "", out main)) main = "english";
        var game = Game(env, own, out how); var all = Mods(env); var src = new List<Source>(); foreach (var m in all.Where(m => m.At < 0)) src.Add(new Source { Kind = "off", L = Files(m.Path, main), R = Rules.Files(m.Path) }); if (game != null) src.Add(new Source { Kind = "game", L = Files(game, main).Where(f => f.Main).ToList(), R = Rules.Files(game) }); foreach (var m in all.Where(m => m.At >= 0).OrderBy(m => m.At)) src.Add(new Source { Kind = "on", L = Files(m.Path, main), R = Rules.Files(m.Path) });
        string sig; using (var h = SHA1.Create()) sig = BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(Format + main + "|" + how + "|" + (game == null && !string.IsNullOrWhiteSpace(own)) + "\n" + string.Join("\n", src.Select(s => s.Kind + "\n" + string.Join("\n", s.L.Select(f => f.P + "|" + f.S).Concat(s.R.Select(f => f.P + "|" + f.S)))))))).Replace("-", "");
        var cache = Path.Combine(env.Data, "names." + main + ".gz"); if (!again) try { using (var z = new GZipStream(Finder.Open(cache), CompressionMode.Decompress)) { var o = new MemoryStream(); z.CopyTo(o); var b = o.ToArray(); int e = Array.IndexOf(b, (byte)'\n'); if (e > 0 && Json.Str(Json.Parse(Encoding.UTF8.GetString(b, 0, e)), "sig") == sig) return b; } } catch (Exception) { /* first start or a broken copy */ }
        var words = new Dictionary<string, string>(); var spare = new Dictionary<string, string>(); var full = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase); var other = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase); Action<string, string> all1 = (k, v) => full[k] = v, all2 = (k, v) => other[k] = v; // full: every text whole, for what the rules point at
        foreach (var s in src) if (s.Kind == "off") foreach (var f in s.L) if (f.Main) Lines(f.P, all1, (k, v) => words[k] = v); // switched-off mods only fill gaps
        foreach (var over in new[] { false, true }) foreach (var s in src) if (s.Kind != "off") foreach (var f in s.L) if (f.Main && f.Over == over) Lines(f.P, all1, (k, v) => words[k] = v);
        foreach (var s in src) if (s.Kind != "game") foreach (var f in s.L) if (!f.Main) Lines(f.P, all2, (k, v) => { if (!words.ContainsKey(k)) spare[k] = v; });
        Func<string, int> count = kind => src.Count(s => s.Kind == kind && s.L.Any(f => f.Main)); var t = new StringBuilder(); Json.Write(t, new Dictionary<string, object> { { "sig", sig }, { "game", game }, { "how", how }, { "lost", game == null && !string.IsNullOrWhiteSpace(own) }, { "on", count("on") }, { "off", count("off") }, { "count", words.Count } }); t.Append("\n{\"words\":"); Json.Write(t, words); t.Append(",\"spare\":"); Json.Write(t, spare); t.Append(",\"fx\":"); try { t.Append(Rules.Read(src.Select(s => s.R).ToList(), k => { string v; return full.TryGetValue(k, out v) || other.TryGetValue(k, out v) ? v : null; })); } catch (Exception) { t.Append("null"); } t.Append('}');
        var outp = Encoding.UTF8.GetBytes(t.ToString()); try { var o = new MemoryStream(); using (var z = new GZipStream(o, CompressionLevel.Fastest, true)) z.Write(outp, 0, outp.Length); Records.Put(cache, o.ToArray()); } catch (Exception) { /* read again next time */ } return outp;
    }
}
