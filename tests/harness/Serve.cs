// Runs the program's own Host on Linux behind a small local server, so the page can be tried in Chrome exactly as in the window.
using System; using System.Collections.Concurrent; using System.Collections.Generic; using System.IO; using System.Linq; using System.Net; using System.Text; using System.Threading; using System.Threading.Tasks;
sealed class Fake : IShell {
    public readonly BlockingCollection<string> Events = new BlockingCollection<string>(); public bool Front; public string Pick;
    public Task<string> PickFolder(string t) { return Task.FromResult(Pick); } public void OpenLink(string u) { Console.WriteLine("link " + u); } public void Retitle() { Console.WriteLine("retitle " + Say.Caption); } public void OpenFolder(string p) { Console.WriteLine("open " + p); } public bool InFront { get { return Front; } } double zf = 1; public double Zoom(int s) { Console.WriteLine("zoom " + s); if (s >= -1 && s <= 1) zf = s == 0 ? 1 : Math.Max(.5, Math.Min(2.5, zf * (s > 0 ? 1.1 : 1 / 1.1))); return zf; } public void FullScreen() { Console.WriteLine("full"); }
    public bool CanRenew { get { return Environment.GetEnvironmentVariable("RENEW") != "0"; } } public void Renew(string file) { Console.WriteLine("renew " + Path.GetFileName(file) + " " + new FileInfo(file).Length); }
    public bool Notify(string t, string b, bool test) { Console.WriteLine("notify " + Json.Write(new List<object> { t, b, test })); return true; } public void Emit(string ev, object data) { Events.Add(Json.Write(new Dictionary<string, object> { { "ev", ev }, { "data", data } })); }
}
static class Serve {
    static void Main(string[] a) { // <port> <home folder> <page> [steam folder]
        if (a[0] == "--bring") { Carry.Bring(a[1], a[2]); return; } if (a[0] == "--scrub") { Console.WriteLine(Trouble.Scrub(a[1], a[2])); return; }
        var env = new Env { Home = a[1], Documents = Path.Combine(a[1], "Documents"), Data = Path.Combine(a[1], "new") , Old = Path.Combine(a[1], ".config", "Save Atlas") }; if (a.Length > 3) env.Steam.Add(a[3]); foreach (var g in (Environment.GetEnvironmentVariable("GAMES") ?? "").Split(new[] { '|' }, StringSplitOptions.RemoveEmptyEntries)) env.Games.Add(g); env.Kind = Environment.GetEnvironmentVariable("KIND"); if (env.Kind == "") env.Kind = null; env.Fetch = Path.Combine(a[1], "fetched"); Directory.CreateDirectory(env.Data); if (Environment.GetEnvironmentVariable("SAME") == "1") env.Data = env.Old;
        var sh = new Fake { Pick = Environment.GetEnvironmentVariable("PICK") }; var host = new Host(env, new Settings(env.Data, Environment.GetEnvironmentVariable("UI") ?? "ko"), sh, 3000, 1500); var l = new HttpListener(); l.Prefixes.Add("http://localhost:" + a[0] + "/"); l.Start(); Console.WriteLine("ready"); for (; ; ) { var c = l.GetContext(); Task.Run(() => One(c, host, sh, a[2])); }
    }
    static async Task One(HttpListenerContext c, Host host, Fake sh, string page) {
        byte[] b; var p = c.Request.Url.AbsolutePath; c.Response.Headers["Cache-Control"] = "no-store"; try {
            if (p == "/") { b = File.ReadAllBytes(page); c.Response.ContentType = "text/html; charset=utf-8"; }
            else if (p == "/__ask") { var m = Json.Parse(new StreamReader(c.Request.InputStream, Encoding.UTF8).ReadToEnd()); var r = new Dictionary<string, object> { { "id", Json.Num(m, "id", 0) } }; try { r["value"] = await host.Call(Json.Str(m, "op"), Json.List(m, "args")); } catch (Exception x) { Console.WriteLine("error " + Json.Str(m, "op") + " " + x); r["error"] = x.Message; } b = Encoding.UTF8.GetBytes(Json.Write(r)); }
            else if (p == "/__event") { string e; b = Encoding.UTF8.GetBytes(sh.Events.TryTake(out e, 20000) ? e : ""); } else if (p == "/__front") { sh.Front = c.Request.Url.Query == "?1"; b = new byte[0]; }
            else { var q = c.Request.Url.Query.TrimStart('?').Split('&').Select(s => s.Split('=', 2)).Where(s => s.Length == 2).ToDictionary(s => s[0], s => Uri.UnescapeDataString(s[1])); using (var f = host.Get(p, q)) { if (f == null) { c.Response.StatusCode = 404; b = new byte[0]; } else { var o = new MemoryStream(); f.CopyTo(o); b = o.ToArray(); } } }
        } catch (Exception x) { c.Response.StatusCode = 500; c.Response.Headers["X-Why"] = Uri.EscapeDataString(x.Message); b = new byte[0]; if (p != "/favicon.ico") Console.WriteLine("error " + p + " " + x.Message); }
        try { c.Response.OutputStream.Write(b, 0, b.Length); c.Response.Close(); } catch (Exception) { }
    }
}
