// Answers the page. The page can only ask for what is listed here: it reads saves this class found itself, and never a path of its own choosing.
using System; using System.Collections.Generic; using System.IO; using System.Linq; using System.Text; using System.Threading; using System.Threading.Tasks;

interface IShell { // what needs a window
    Task<string> PickFolder(string title); void OpenFolder(string path); void OpenLink(string url); bool Notify(string title, string body, bool test); bool InFront { get; } double Zoom(int step); void FullScreen(); void Retitle(); void Emit(string ev, object data);
    bool CanRenew { get; } void Renew(string file); // a newer version (Fresh.cs): whether this copy can be replaced by the fetched file, and doing it, after which this program ends
}

sealed class Settings {
    public List<string> Roots = new List<string>(); public bool Auto = true, Max, Update = true; public string Notify = "some", SaveDir, Lang, Game, Skip, Tried, Ran; public Dictionary<string, object> Bounds; public double Zoom = 1; public bool Moved; readonly string file; Dictionary<string, object> all = new Dictionary<string, object>();
    public static readonly string[] Levels = { "some", "urgent", "off" };
    public Settings(string data, string lang = "ko") {
        Lang = Say.Lang = Say.Pick(lang); file = Path.Combine(data, "settings.json"); try { all = Json.Map(Json.Parse(File.ReadAllText(file, Encoding.UTF8))) ?? all; } catch (Exception) { return; /* first start */ } object v;
        Roots = (Json.List(all, "roots") ?? new List<object>()).OfType<string>().ToList(); if (all.TryGetValue("auto", out v) && v is bool a) Auto = a; if (all.TryGetValue("max", out v) && v is bool m) Max = m; if (all.TryGetValue("moved", out v) && v is bool d) Moved = d; var n = Json.Str(all, "notify"); if (Levels.Contains(n)) Notify = n; SaveDir = Json.Str(all, "saveDir"); var l = Json.Str(all, "lang"); if (l != null) Lang = Say.Lang = Say.Pick(l); Game = Json.Str(all, "game"); if (all.TryGetValue("update", out v) && v is bool u) Update = u; Skip = Json.Str(all, "skip"); Tried = Json.Str(all, "tried"); Ran = Json.Str(all, "ran"); if (all.TryGetValue("bounds", out v)) Bounds = Json.Map(v); Zoom = Math.Max(.5, Math.Min(2.5, Json.Num(all, "zoom", 1)));
    }
    public void Keep() { lock (this) try { all["roots"] = Roots.ToList(); all["auto"] = Auto; all["max"] = Max; all["moved"] = Moved; all["notify"] = Notify; all["saveDir"] = SaveDir; all["lang"] = Lang; all["game"] = Game; all["update"] = Update; all["skip"] = Skip; all["tried"] = Tried; all["ran"] = Ran; all["bounds"] = Bounds; all["zoom"] = Zoom; Records.Put(file, Encoding.UTF8.GetBytes(Json.Write(all))); } catch (Exception) { /* settings are a convenience only */ } }
}

sealed class Host : IDisposable {
    readonly Env env; readonly IShell shell; readonly Settings set; readonly Records rec; readonly object gate = new object();
    Dictionary<string, Save> files = new Dictionary<string, Save>(Finder.Same); readonly Dictionary<string, string> last = new Dictionary<string, string>(Finder.Same), pending = new Dictionary<string, string>(Finder.Same); Timer timer; bool closed; readonly int slow, fast; readonly Fresh fresh;
    public Host(Env env, Settings set, IShell shell, int slow = 12000, int fast = 4000) { this.env = env; this.set = set; this.shell = shell; this.slow = slow; this.fast = fast; rec = new Records(env.Data); timer = new Timer(x => Look(), null, slow, Timeout.Infinite); if (env.Kind != null) { var v = System.Reflection.Assembly.GetExecutingAssembly().GetName().Version; fresh = new Fresh(env, set, shell, v.Major + "." + v.Minor + "." + v.Build); } }
    public void Dispose() { closed = true; timer.Dispose(); if (fresh != null) fresh.Dispose(); }

    // ---------- saves
    object List() {
        List<Place> roots; List<Save> l; List<string> user; lock (gate) user = set.Roots.ToList(); roots = Finder.Places(env, user); l = Finder.Scan(roots); lock (gate) files = l.GroupBy(f => f.Path, Finder.Same).ToDictionary(g => g.Key, g => g.First(), Finder.Same);
        return new Dictionary<string, object> { { "roots", roots.Select(r => (object)new Dictionary<string, object> { { "path", r.Path }, { "kind", r.Kind }, { "n", r.Count } }).ToList() }, { "auto", set.Auto }, { "notify", set.Notify },
            { "files", l.Select(f => (object)new Dictionary<string, object> { { "path", f.Path }, { "dir", f.Dir }, { "folder", f.Folder }, { "name", f.Name }, { "kind", f.Kind }, { "mtime", f.Time }, { "size", f.Size }, { "meta", f.Meta } }).ToList() } };
    }
    void Seen() { lock (gate) foreach (var f in files.Values) last[f.Path] = f.Mark; }
    void Look() { // a new or changed save counts once it has stopped growing between two looks
        try { List(); var ready = new List<object>(); lock (gate) foreach (var f in files.Values) { string m; if (last.TryGetValue(f.Path, out m) && m == f.Mark) continue; if (pending.TryGetValue(f.Path, out m) && m == f.Mark) { last[f.Path] = f.Mark; pending.Remove(f.Path); ready.Add(f.Path); } else pending[f.Path] = f.Mark; } if (ready.Count > 0 && !closed) shell.Emit("changed", ready); } catch (Exception) { /* try again next time */ }
        if (!closed) try { timer.Change(pending.Count > 0 ? fast : slow, Timeout.Infinite); } catch (ObjectDisposedException) { /* closing */ }
    }

    // ---------- requests that carry a small answer
    public async Task<object> Call(string op, List<object> a) {
        Func<int, string> s = i => i < a.Count ? a[i] as string : null; Func<int, bool> b = i => i < a.Count && a[i] is bool v && v;
        switch (op) {
            case "list": { var r = List(); if (last.Count == 0) Seen(); return r; }
            case "addRoot": { var p = await shell.PickFolder(Say.It("세이브가 들어 있는 폴더 고르기", "Pick the folder that holds your saves")); if (p == null) return null; lock (gate) if (!set.Roots.Contains(p, Finder.Same)) set.Roots.Add(p); set.Keep(); var r = List(); Seen(); return r; }
            case "removeRoot": { var p = Path.GetFullPath(s(0)); lock (gate) set.Roots.RemoveAll(q => Finder.Same.Equals(Path.GetFullPath(q), p)); set.Keep(); return List(); }
            case "openFolder": { bool ok; lock (gate) ok = files.Values.Any(f => Finder.Same.Equals(f.Dir, s(0))); if (ok) shell.OpenFolder(s(0)); return ok; }
            case "setAuto": set.Auto = b(0); set.Keep(); return true;
            case "setNotify": if (Settings.Levels.Contains(s(0))) set.Notify = s(0); set.Keep(); return true;
            case "setLang": if (Array.IndexOf(Say.Built, s(0)) >= 0) { set.Lang = Say.Lang = s(0); set.Keep(); shell.Retitle(); } return true;
            case "pickGame": { var p = await shell.PickFolder(Say.It("스텔라리스가 설치된 폴더 고르기", "Pick the folder Stellaris is installed in")); if (p == null) return null; var g = Names.Home(p); if (g == null) throw new IOException(Say.It("이 폴더에서 스텔라리스를 찾지 못했습니다. stellaris.exe가 들어 있는 폴더를 골라 주세요.", "Stellaris was not found in this folder. Please pick the folder that holds stellaris.exe.")); set.Game = g; set.Keep(); return g; }
            case "autoGame": set.Game = null; set.Keep(); return true;
            case "openLink": { var u = s(0) ?? ""; if (!Links.Any(l => u.StartsWith(l, StringComparison.Ordinal)) || u.Length > 300 || u.Any(c => c <= ' ' || c == '"' || c > 126)) return false; shell.OpenLink(u); return true; } // only the pages this program is published on
            case "update": return fresh == null ? null : await fresh.Call(s(0), a.Count > 1 ? a[1] : null);
            case "trouble": return Trouble.Last(env);
            case "notify": { var m = a[0]; var test = Json.Map(m).TryGetValue("test", out var t) && t is bool v && v; if (!test && (set.Notify == "off" || shell.InFront)) return false; return shell.Notify(Cut(Json.Str(m, "title"), 60), Cut(Json.Str(m, "body"), 250), test); } // Windows itself cuts longer notices
            case "zoom": return shell.Zoom((int)(double)a[0]); // 1, -1, 0 change the size; any other step only asks what it is now
            case "full": shell.FullScreen(); return true;
            case "records": return rec.All();
            case "putRecord": rec.Write(s(0), a[1], Convert.FromBase64String(s(2))); return true;
            case "dropRecords": rec.Drop((List<object>)a[0]); return true;
            case "dropLoose": rec.DropLoose(s(0)); return true;
            case "choices": return rec.Choices();
            case "choose": rec.Choose(s(0), a[1]); return true;
            case "own": return rec.Own(s(0) ?? "");
            case "keepOwn": rec.KeepOwn(s(0) ?? "", a[1]); return true;
            case "old": return OldFiles().Select(f => (object)Path.GetFileName(f)).ToList();
            case "oldDone": set.Moved = true; set.Keep(); Sweep(); return true;
        }
        throw new InvalidOperationException(Say.It("알 수 없는 요청입니다", "Unknown request"));
    }
    static readonly string[] Links = { "https://github.com/", "https://steamcommunity.com/sharedfiles/filedetails/" };
    static string Cut(string s, int n) { s = s ?? ""; return s.Length <= n ? s : s.Substring(0, n - 1) + "…"; }

    // ---------- requests that carry a whole file
    public Stream Get(string path, Dictionary<string, string> q) {
        string v; q.TryGetValue("p", out v); switch (path) {
            case "/save": { Save f; lock (gate) files.TryGetValue(v ?? "", out f); if (f == null) throw new IOException(Say.It("목록에 없는 파일입니다", "This file is not on the list")); if (f.Size > 1 << 30) throw new IOException(Say.It("파일이 너무 큽니다", "The file is too large")); return Finder.Open(f.Path); }
            case "/names": return new MemoryStream(Names.Read(env, v == "again", set.Lang, set.Game));
            case "/record": return rec.Read(v ?? "");
            case "/loose": return rec.Loose(v ?? "");
            case "/old": return Finder.Open(OldFiles().First(f => Path.GetFileName(f) == v));
        } return null;
    }

    // ---------- records of version 0.5 and older: large values of its browser database lie in files of their own
    List<string> OldFiles() { var l = new List<string>(); if (set.Moved || env.Old == null) return l; try { var d = Path.Combine(env.Old, "IndexedDB", "atlas_app_0.indexeddb.blob"); if (Directory.Exists(d)) l = Directory.GetFiles(d, "*", SearchOption.AllDirectories).Where(f => Path.GetFileName(f).All(c => "0123456789abcdef".IndexOf(c) >= 0)).OrderBy(f => Convert.ToInt64(Path.GetFileName(f), 16)).ToList(); } catch (Exception) { /* nothing to bring over */ } return l; }
    void Sweep() { // the old version's browser caches are of no use any more; its records stay where they are
        if (env.Old == null || env.KeepOld || !File.Exists(Path.Combine(env.Old, "Local State"))) return; foreach (var n in new[] { "Cache", "Code Cache", "GPUCache", "DawnGraphiteCache", "DawnWebGPUCache", "GPUPersistentCache", "Shared Dictionary", "blob_storage" }) try { var d = Path.Combine(env.Old, n); if (Directory.Exists(d)) Directory.Delete(d, true); } catch (Exception) { /* in use: leave it */ }
    }
}
