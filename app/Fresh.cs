// Newer versions of the program. This is the only part that uses the internet, and it can be switched off in the settings. It asks for one small file of the
// newest release on GitHub, update.json, and tells nothing but the version of this program. When the player says so it fetches the new version from the same release.
// update.json carries the maker's signature over everything in it (tools/release.py makes it), and a fetched file is used only when its size and SHA-256 are the ones written there.
using System; using System.Collections.Generic; using System.IO; using System.Linq; using System.Net; using System.Net.Http; using System.Security.Cryptography; using System.Text; using System.Text.RegularExpressions; using System.Threading; using System.Threading.Tasks;

sealed class Fresh : IDisposable {
#if TRIAL // for the tests: a release of their own on this computer, signed with a key of their own. Never set for a release
    static readonly string Site = Environment.GetEnvironmentVariable("TRIAL_SITE") ?? "http://127.0.0.1:9/", Key = Environment.GetEnvironmentVariable("TRIAL_KEY") ?? ""; const int First = 1500, Stall = 2500;
#else
    const string Site = "https://github.com/milsika/stellaris-strategy-tracker/releases/", Key = "pdeIPWsWkBA4+oX1n8Ku6PcyDgrUTYZCNXCCcju6IDn+eY3QGHMViKH0Y0/6RJ4sPRSCuJPBIt4H+OHGNHzdX7mE2GyPHCIuTchrD291aw0R7qyZ7p1E2kUBAokZvlav6ajk84+Trrf/9cfWsNGy5h8E5G5R8NT6v3aFA9GJOJBIezUJWY9xixj4sCVtnGaQgrmiikZt5XW3qGoShlyc0mkOxv5my2dnCOmi0vmdy1xzay9kEu726nzxGa3xUAY+S5PwnuojfPyo8/Umsn2XptBFP4nDNgJ+Fidw4UCW8M8h5F4Yjkld+To98BpzSTcJ50ocGcXO0IdhHqmsYgi0poQJIWbI/iX9wppWD+8js23y327DpSJ/NlPxMbcQKLzOtnkZ5QUdgDShPwcjVak6XbfRYNGEfnhYCRZA1iBUZoMnOUaVlK3Qfah5+kLjOriJxXFwUkxV9ciIV36F3bFrBnfADbDEBi3VIwUaPrcj7/ZM4Y1AKOwjQkjK3vHSTtKj.AQAB"; const int First = 4000, Stall = 45000;
#endif
    const int Again = 12 * 3600000; const long Most = 300L << 20; // ms between two looks while the program stays open (First: until the first one, Stall: without a byte while fetching); the largest file that is fetched at all
    sealed class Bad : Exception { public Bad(string kind, Exception x = null) : base(kind, x) { } } // net, sign, file, disk, start

    readonly Env env; readonly Settings set; readonly IShell shell; readonly string now; readonly object gate = new object(); readonly Timer timer; string from, failed; // from: the version before the last update; failed: a version whose installation did not come about
    string step = "", error, why; Dictionary<string, object> news, file; long got, looked; string ready; CancellationTokenSource stop; bool closed; // step: "", look, get, ready, start; why: what the system said about the last error, for a report
    public Fresh(Env env, Settings set, IShell shell, string now) {
        this.env = env; this.set = set; this.shell = shell; this.now = now; if (set.Tried != null && Newer(set.Tried, now)) failed = set.Tried; else if (set.Ran != null && Newer(now, set.Ran)) from = set.Ran;
        if (set.Tried != null || set.Ran != now) { set.Tried = null; set.Ran = now; set.Keep(); } Task.Run(Tidy); timer = new Timer(x => { if (set.Update) Look().ContinueWith(t => t.Exception); Next(Again); }, null, First, Timeout.Infinite);
    }
    void Next(int ms) { if (!closed) try { timer.Change(ms, Timeout.Infinite); } catch (ObjectDisposedException) { /* closing */ } }
    public void Dispose() { closed = true; timer.Dispose(); Halt(); }
    bool Sweep() { try { if (Directory.Exists(env.Fetch)) Directory.Delete(env.Fetch, true); return true; } catch (Exception) { return false; } }
    async Task Tidy() { for (int i = 0; i < 4; i++) { lock (gate) if (step != "" && step != "look" || Sweep()) return; await Task.Delay(1500); } } // the setup of the last update may still be closing

    static int[] Parts(string v) { var m = Regex.Match(v ?? "", "^([0-9]{1,5})\\.([0-9]{1,5})\\.([0-9]{1,5})$"); return m.Success ? new[] { 1, 2, 3 }.Select(i => int.Parse(m.Groups[i].Value)).ToArray() : null; }
    public static bool Newer(string a, string b) { int[] x = Parts(a), y = Parts(b); if (x == null || y == null) return false; for (int i = 0; i < 3; i++) if (x[i] != y[i]) return x[i] > y[i]; return false; }

    public object State() {
        lock (gate) return new Dictionary<string, object> { { "now", now }, { "auto", set.Update }, { "step", step }, { "error", error }, { "why", error == null ? null : why }, { "looked", looked }, { "from", from }, { "failed", failed }, { "skip", set.Skip }, { "can", shell.CanRenew && file != null },
            { "version", news == null ? null : Json.Str(news, "version") }, { "date", news == null ? null : Json.Str(news, "date") }, { "notes", news == null ? null : Json.Map(news.TryGetValue("notes", out var n) ? n : null) }, { "size", file == null ? 0 : (long)Json.Num(file, "size", 0) }, { "got", got } };
    }
    void Tell() { shell.Emit("update", State()); }
    object Fail(Exception x) { var e = x; while (e.InnerException != null) e = e.InnerException; var m = string.IsNullOrEmpty(env.Home) ? e.Message : e.Message.Replace(env.Home, "~"); lock (gate) { why = e is Bad ? null : e.GetType().Name + ": " + m.Substring(0, Math.Min(300, m.Length)); step = ""; got = 0; error = x is Bad ? x.Message : x is IOException || x is UnauthorizedAccessException ? "disk" : "net"; } Tell(); return State(); }

    // ---------- is there a newer one?
    public async Task<object> Look() {
        lock (gate) { if (step != "") return State(); step = "look"; error = null; } Tell();
        try {
            Dictionary<string, object> m = null; using (var h = Client(TimeSpan.FromSeconds(20))) { h.MaxResponseContentBufferSize = 1 << 19; using (var r = await h.GetAsync(Site + "latest/download/update.json")) if (r.StatusCode != HttpStatusCode.NotFound) { r.EnsureSuccessStatusCode(); m = Signed(await r.Content.ReadAsStringAsync()); } } // a release without the file is older than this part of the program
            lock (gate) { news = m != null && Newer(Json.Str(m, "version"), now) ? m : null; var all = news == null ? null : Json.Map(news.TryGetValue("files", out var v) ? v : null); file = all != null && all.TryGetValue(env.Kind, out var f) ? Json.Map(f) : null; ready = null; looked = (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds; step = ""; }
        } catch (Exception x) { return Fail(x); }
        Tell(); return State();
    }
    static Dictionary<string, object> Signed(string text) {
        try {
            var o = Json.Map(Json.Parse(text)); var body = Json.Str(o, "body"); var key = Key.Split('.'); using (var k = RSA.Create()) { k.ImportParameters(new RSAParameters { Modulus = Convert.FromBase64String(key[0]), Exponent = Convert.FromBase64String(key[1]) }); if (k.VerifyData(Encoding.UTF8.GetBytes(body), Convert.FromBase64String(Json.Str(o, "sig")), HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1)) return Json.Map(Json.Parse(body)); }
        } catch (Exception) { /* not a file of this kind, or not one of ours */ }
        throw new Bad("sign");
    }
    HttpClient Client(TimeSpan t) { var h = new HttpClient { Timeout = t }; h.DefaultRequestHeaders.UserAgent.ParseAdd("StellarisStrategyTracker/" + now); return h; }

    // ---------- fetch it, then start it. Two steps, so that the page can let a save finish loading in between
    public async Task<object> Get() {
        for (bool busy = true; busy;) { lock (gate) busy = step == "look"; if (busy) await Task.Delay(100); } // the look of every twelve hours may be under way just now
        Dictionary<string, object> f; string version; CancellationTokenSource c; lock (gate) { if (step != "" || file == null || !shell.CanRenew) return State(); f = file; version = Json.Str(news, "version"); step = "get"; error = null; got = 0; c = stop = new CancellationTokenSource(); } Tell();
        try {
            string name = Json.Str(f, "name") ?? "", sum = Json.Str(f, "sha256"); long size = (long)Json.Num(f, "size", 0); if (!Regex.IsMatch(name, "^StellarisStrategyTracker-[A-Za-z0-9.-]{1,80}$") || size <= 0 || size > Most) throw new Bad("file");
            Directory.CreateDirectory(env.Fetch); var to = Path.Combine(env.Fetch, name); long told = Environment.TickCount;
            using (var h = Client(Timeout.InfiniteTimeSpan)) using (var r = await Within(h.GetAsync(Site + "download/v" + version + "/" + name, HttpCompletionOption.ResponseHeadersRead), c.Token)) {
                r.EnsureSuccessStatusCode(); using (var s = await r.Content.ReadAsStreamAsync()) using (var o = new FileStream(to, FileMode.Create, FileAccess.Write, FileShare.None)) {
                    var b = new byte[1 << 16]; long sofar = 0; for (int n; (n = await Within(s.ReadAsync(b, 0, b.Length), c.Token)) > 0;) { sofar += n; if (sofar > size) throw new Bad("file"); o.Write(b, 0, n); lock (gate) got = sofar; if (Math.Abs(Environment.TickCount - told) > 200) { told = Environment.TickCount; Tell(); } }
                }
            }
            using (var o = Held(to, sum, size)) { } lock (gate) { step = "ready"; ready = to; }
        } catch (OperationCanceledException) { Sweep(); lock (gate) { step = ""; got = 0; } }
        catch (Exception x) { Sweep(); return Fail(x); }
        Tell(); return State();
    }
    static async Task<T> Within<T>(Task<T> t, CancellationToken c) { // gives up when nothing comes for a while, or when the player says so
        using (var w = CancellationTokenSource.CreateLinkedTokenSource(c)) { if (await Task.WhenAny(t, Task.Delay(Stall, w.Token)) == t) { w.Cancel(); try { return await t; } catch (IOException x) { throw new Bad("net", x); } } var gone = t.ContinueWith(x => x.Exception); c.ThrowIfCancellationRequested(); throw new Bad("net"); }
    }
    static FileStream Held(string path, string sum, long size) { // the file, open so that nobody can change it, once it has proved to be the right one
        var f = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read); try { using (var h = SHA256.Create()) if (f.Length == size && string.Equals(BitConverter.ToString(h.ComputeHash(f)).Replace("-", ""), sum, StringComparison.OrdinalIgnoreCase)) return f; } catch (Exception) { f.Dispose(); throw; }
        f.Dispose(); throw new Bad("file");
    }
    public object Start() {
        string p, version; lock (gate) { if (step != "ready") return State(); step = "start"; p = ready; version = Json.Str(news, "version"); } Tell();
        try { using (Held(p, Json.Str(file, "sha256"), (long)Json.Num(file, "size", 0))) { set.Tried = version; set.Keep(); shell.Renew(p); } } catch (Exception x) { set.Tried = null; set.Keep(); Sweep(); return Fail(x is Bad ? x : new Bad("start", x)); }
        return State();
    }
    void Halt() { lock (gate) if (stop != null) try { stop.Cancel(); } catch (Exception) { /* over already */ } }

    // ---------- requests of the page
    public async Task<object> Call(string what, object v) {
        switch (what) {
            case "look": return await Task.Run(Look); case "get": return await Task.Run(Get); case "start": return Start(); case "stop": Halt(); return State();
            case "auto": set.Update = v is bool b && b; set.Keep(); if (set.Update && looked == 0) return await Task.Run(Look); return State();
            case "skip": set.Skip = Parts(v as string) != null ? (string)v : null; set.Keep(); Tell(); return State();
            case "seen": lock (gate) from = failed = null; return State();
        }
        return State();
    }
}
