// The program for Linux and macOS. It has no window of its own: it shows the page in the browser and answers it from a small server
// that listens only on this computer (127.0.0.1) and only to a page that knows this installation's key. Nothing of the player goes to the network; the only thing asked there is whether a newer version is out (app/Fresh.cs).
// Everything about saves, names and records is the same code as in the Windows program (app/Host.cs and what it uses).
using System; using System.Collections.Concurrent; using System.Collections.Generic; using System.Diagnostics; using System.IO; using System.IO.Compression; using System.Linq; using System.Net; using System.Net.Http; using System.Reflection; using System.Runtime.InteropServices; using System.Security.Cryptography; using System.Text; using System.Text.RegularExpressions; using System.Threading; using System.Threading.Tasks;

static class Desk {
    const string Name = "Stellaris Strategy Tracker", Who = "stellaris-strategy-tracker";
    static readonly int[] Ports = { 47816, 47817, 47818, 47819, 47820 }; // the first free one; a fixed address lets the browser keep the page's own small settings
    static readonly bool Mac = RuntimeInformation.IsOSPlatform(OSPlatform.OSX);
    const int Poll = 25000, Grace = 8000, NoOne = 180000, Silent = 8 * 3600000; // ms: one wait of the page; after the page closed (a reload must fit in); nobody ever came; a page that fell silent without closing.
    // The last one is long on purpose: a browser may put a tab in the background to sleep or drop it for hours while the game is played, and the page must find the program again when the player comes back.

    static Env env; static Settings set; static Host host; static Shell shell; static HttpListener server; static string key, self; static byte[] page; static long started; static int port;
    static readonly ManualResetEventSlim over = new ManualResetEventSlim();

    static int Main(string[] args) {
        if (args.Contains("--version")) { Console.WriteLine(Name + " " + Version()); return 0; }
        if (args.Contains("--help") || args.Contains("-h")) { Console.WriteLine(Name + " " + Version() + "\n\n  (no option)    start, and show the page in the browser\n  --no-browser   start and print the address instead of opening a browser\n  --quit         stop the program if it is running\n  --version      print the version"); return 0; }
        bool quit = args.Contains("--quit"), mute = args.Contains("--no-browser");
        try {
            env = Where(); env.Kind = (Mac ? "macos-" : "linux-") + RuntimeInformation.ProcessArchitecture.ToString().ToLowerInvariant(); env.Fetch = Path.Combine(env.Data, "update"); Directory.CreateDirectory(env.Data, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute); key = Key(Path.Combine(env.Data, "key")); set = new Settings(env.Data, env.Lang);
            foreach (var p in Ports) {
                var there = Ask(p, "/__who", false); if (there == null) continue; // nothing of ours on this address
                if (quit) return Ask(p, "/__quit", true) != null ? 0 : 1;
                if (there == Who + " " + Version()) { Ask(p, "/__stay", true); Show(Address(p), mute); return 0; } // already open: show it again
                Ask(p, "/__quit", true); for (int i = 0; i < 40 && Ask(p, "/__who", false) != null; i++) Thread.Sleep(100); // another version was left running: it makes way
            }
            if (quit) return 0;
            foreach (var p in Ports) try { var l = new HttpListener(); l.Prefixes.Add("http://127.0.0.1:" + p + "/"); l.Start(); server = l; port = p; break; } catch (Exception x) when (x is HttpListenerException || x is System.Net.Sockets.SocketException) { /* taken by another program: try the next one */ }
            if (server == null) { Complain(Say.It("이 컴퓨터에서 쓸 수 있는 주소를 찾지 못했습니다(포트 47816~47820이 모두 쓰이고 있습니다).", "No free address was found on this computer (ports 47816 to 47820 are all in use).")); return 1; }
        } catch (Exception x) { Console.Error.WriteLine(Name + ": " + x.Message); return 1; }

        self = "http://127.0.0.1:" + port; page = Resource("index.html.gz"); shell = new Shell(); host = new Host(env, set, shell); started = Environment.TickCount64;
        AppDomain.CurrentDomain.UnhandledException += (s, e) => Note(e.ExceptionObject as Exception, true); TaskScheduler.UnobservedTaskException += (s, e) => { Note(e.Exception, false); e.SetObserved(); };
        Console.CancelKeyPress += (s, e) => { e.Cancel = true; over.Set(); }; AppDomain.CurrentDomain.ProcessExit += (s, e) => Close();
        new Thread(Serve) { IsBackground = true }.Start(); new Thread(Watch) { IsBackground = true }.Start();
        Show(Address(port), mute); Console.WriteLine(Say.It("스텔라리스 전략 분석기가 켜져 있습니다. 브라우저의 탭을 닫으면 프로그램도 꺼집니다.", "Stellaris Strategy Tracker is running. Closing its browser tab stops it."));
        over.Wait(); Close(); return 0;
    }
    static string Version() { var v = Assembly.GetExecutingAssembly().GetName().Version; return v.Major + "." + v.Minor + "." + v.Build; }
    static string Address(int p) { return "http://127.0.0.1:" + p + "/?lang=" + set.Lang + "#k=" + key; } // the key rides behind the #, which a browser keeps to itself
    static int closed; static void Close() { if (Interlocked.Exchange(ref closed, 1) != 0) return; try { host?.Dispose(); } catch (Exception) { } try { server?.Stop(); } catch (Exception) { } }
    static byte[] Resource(string name) { using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name)) using (var z = new GZipStream(s, CompressionMode.Decompress)) { var o = new MemoryStream(); z.CopyTo(o); return o.ToArray(); } }

    // ---------- where things are on this computer
    static Env Where() {
        var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile); Func<string[], string> at = parts => Path.Combine(new[] { home }.Concat(parts).ToArray()); var e = new Env { Home = home, Lang = Tongue() };
        if (Mac) {
            e.Data = at(new[] { "Library", "Application Support", Name }); e.Documents = at(new[] { "Documents" }); e.Steam.Add(at(new[] { "Library", "Application Support", "Steam" }));
            foreach (var g in new[] { "/Applications/Stellaris", at(new[] { "Applications", "Stellaris" }), "/Applications/Stellaris.app/Contents/Resources/game", at(new[] { "Library", "Application Support", "GOG.com", "Galaxy", "Applications", "Stellaris" }) }) e.Games.Add(g);
            return e;
        }
        var share = Environment.GetEnvironmentVariable("XDG_DATA_HOME"); if (string.IsNullOrEmpty(share) || !Path.IsPathRooted(share)) share = at(new[] { ".local", "share" }); e.Data = Path.Combine(share, Who);
        // Steam as a system package, as a Flatpak and as a Snap. Several of these names are links to one folder, so each folder counts once
        var seen = new HashSet<string>(StringComparer.Ordinal); foreach (var s in new[] { at(new[] { ".steam", "steam" }), at(new[] { ".steam", "root" }), at(new[] { ".steam", "debian-installation" }), Path.Combine(share, "Steam"), at(new[] { ".local", "share", "Steam" }), at(new[] { ".var", "app", "com.valvesoftware.Steam", ".local", "share", "Steam" }), at(new[] { ".var", "app", "com.valvesoftware.Steam", "data", "Steam" }), at(new[] { "snap", "steam", "common", ".local", "share", "Steam" }) }) { var real = Real(s); if (real != null && seen.Add(real)) e.Steam.Add(real); }
        // the game keeps saves, mods and settings below "Paradox Interactive/Stellaris" in the data folder of whichever Steam runs it; the Windows game under Proton has a Documents folder of its own
        var docs = new List<string> { share, at(new[] { ".local", "share" }), at(new[] { ".var", "app", "com.valvesoftware.Steam", ".local", "share" }), at(new[] { "snap", "steam", "common", ".local", "share" }) }; foreach (var s in e.Steam) docs.Add(Path.Combine(s, "steamapps", "compatdata", "281990", "pfx", "drive_c", "users", "steamuser", "Documents"));
        e.Documents = docs.FirstOrDefault(d => Directory.Exists(Path.Combine(d, "Paradox Interactive", "Stellaris"))) ?? share;
        foreach (var g in new[] { at(new[] { "GOG Games", "Stellaris", "game" }), at(new[] { "GOG Games", "Stellaris" }), at(new[] { "Games", "Stellaris" }), at(new[] { "Games", "Heroic", "Stellaris" }) }) e.Games.Add(g);
        return e;
    }
    static string Real(string dir) { try { var d = new DirectoryInfo(dir); if (!d.Exists) return null; var t = d.ResolveLinkTarget(true); return Path.GetFullPath(t != null ? t.FullName : d.FullName).TrimEnd('/'); } catch (Exception) { return null; } }
    static string Tongue() { // the language of this computer, for the first start
        if (Mac) { var m = Regex.Match(Out("defaults", new[] { "read", "-g", "AppleLanguages" }, 3000) ?? "", "\"?([A-Za-z]{2,3}(?:[-_][A-Za-z0-9]+)*)[\"\\s,]"); if (m.Success) return m.Groups[1].Value; }
        foreach (var n in new[] { "LANGUAGE", "LC_ALL", "LC_MESSAGES", "LANG" }) { var v = Environment.GetEnvironmentVariable(n) ?? ""; var m = Regex.Match(v, "^([A-Za-z]{2,3}(?:[_-][A-Za-z0-9]+)*)(?:[.@:]|$)"); if (m.Success && v != "POSIX") return m.Groups[1].Value; }
        return "en";
    }
    static string Key(string file) { // made once per installation; without it the server answers nobody
        try { var k = File.ReadAllText(file).Trim(); if (Regex.IsMatch(k, "^[0-9a-f]{48}$")) return k; } catch (Exception) { /* the first start */ }
        var made = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant(); using (var f = new FileStream(file, new FileStreamOptions { Mode = FileMode.Create, Access = FileAccess.Write, UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite })) { var b = Encoding.ASCII.GetBytes(made); f.Write(b, 0, b.Length); } return made;
    }

    // ---------- other programs of the computer: the browser, the file manager, dialogs and notifications
    static int Run(string file, IEnumerable<string> args, int wait, out string text, out string error) { // -1: no such program; -2: still running after the wait
        text = error = ""; try {
            var i = new ProcessStartInfo(file) { UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = true, CreateNoWindow = true }; foreach (var a in args) i.ArgumentList.Add(a);
            using (var p = Process.Start(i)) { p.StandardInput.Close(); var o = p.StandardOutput.ReadToEndAsync(); var e = p.StandardError.ReadToEndAsync(); if (!p.WaitForExit(wait)) return -2; p.WaitForExit(); text = o.Result; error = e.Result; return p.ExitCode; }
        } catch (Exception) { return -1; }
    }
    static string Out(string file, IEnumerable<string> args, int wait) { string t, e; return Run(file, args, wait, out t, out e) == 0 ? t : null; }
    static bool Start(string file, params string[] args) { string t, e; int r = Run(file, args, 2500, out t, out e); return r == 0 || r == -2; } // a browser that stays in front keeps running: that is a success too
    public static bool Open(string what) { // a folder or an address, with whatever this computer opens such things
        if (Mac) return Start("open", what);
        return new[] { "xdg-open", "gio", "sensible-browser", "x-www-browser" }.Any(c => c == "gio" ? Start(c, "open", what) : Start(c, what));
    }
    static void Show(string address, bool mute) {
        if (mute || Open(address)) { if (mute) Console.WriteLine(Say.It("브라우저에서 이 주소를 열어 주세요: ", "Please open this address in your browser: ") + address); return; }
        Console.WriteLine(Say.It("브라우저에서 이 주소를 열어 주세요: ", "Please open this address in your browser: ") + address); // started from a menu, nobody reads this: say it where it can be seen as well
        new Shell().Notify(Say.Caption, Say.It("브라우저를 열지 못했습니다. 터미널에서 프로그램을 켜면 열 주소가 나옵니다.", "The browser could not be opened. Start the program in a terminal to see the address to open."), true);
    }
    static void Complain(string text) { Console.Error.WriteLine(Name + ": " + text); if (shell == null) new Shell().Notify(Say.Caption, text, true); }
    static string Ask(int p, string path, bool post) { // asks the program that may already be running: its answer, or null when nothing of ours is there. No proxy is ever used for this
        try { using (var h = new HttpClient(new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false }) { Timeout = TimeSpan.FromMilliseconds(1500) }) using (var m = new HttpRequestMessage(post ? HttpMethod.Post : HttpMethod.Get, "http://127.0.0.1:" + p + path)) { m.Headers.Add("X-Key", key); if (post) m.Content = new ByteArrayContent(new byte[0]); using (var r = h.Send(m)) { var t = new StreamReader(r.Content.ReadAsStream()).ReadToEnd(); return r.StatusCode == HttpStatusCode.OK && (t == Who || t.StartsWith(Who + " ", StringComparison.Ordinal)) ? t : null; } } } catch (Exception) { return null; }
    }

    // ---------- names of people and folders stay out of everything the page is told about a failure
    static string Clean(string t) {
        t = t ?? ""; if (!string.IsNullOrEmpty(env.Home) && env.Home.Length > 3) t = t.Replace(env.Home, "~"); var user = Environment.UserName; if (!string.IsNullOrEmpty(user) && user.Length > 1) t = Regex.Replace(t, "(?<=/)" + Regex.Escape(user) + "(?=/|\\s|'|\"|$)", "(user)");
        return t;
    }
    sealed class Told : Exception { readonly string text; public Told(string t) { text = t; } public override string ToString() { return text; } }
    static void Note(Exception x, bool fatal) { try { Trouble.Note(env, new Told(Clean(Convert.ToString(x))), fatal); } catch (Exception) { /* nothing more to do */ } }

    // ---------- the server
    static void Serve() { for (; ; ) { HttpListenerContext c; try { c = server.GetContext(); } catch (Exception) { over.Set(); return; } Task.Run(() => One(c)); } }
    static void Watch() { // the program stops when its page is gone
        for (; ; Thread.Sleep(1000)) {
            long now = Environment.TickCount64, seen = shell.Seen, bye = shell.Bye, started = Interlocked.Read(ref Desk.started);
            if (bye != 0 ? now - bye > Grace : seen == 0 ? now - started > NoOne : now - seen > Silent) { over.Set(); return; }
        }
    }
    static bool Same(string a, string b) { return a != null && b != null && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a), Encoding.UTF8.GetBytes(b)); }
    static string Body(HttpListenerRequest q) { using (var r = new StreamReader(q.InputStream, Encoding.UTF8)) return r.ReadToEnd(); }
    static void Send(HttpListenerContext c, int status, byte[] b, string type = "application/octet-stream") { try { var r = c.Response; r.StatusCode = status; r.ContentType = type; r.ContentLength64 = b.Length; r.OutputStream.Write(b, 0, b.Length); r.Close(); } catch (Exception) { /* the page went away */ } }
    static void Send(HttpListenerContext c, int status, string text = "") { Send(c, status, Encoding.UTF8.GetBytes(text), "text/plain; charset=utf-8"); }

    static async Task One(HttpListenerContext c) {
        var q = c.Request; var r = c.Response; var path = q.Url.AbsolutePath; r.Headers["Cache-Control"] = "no-store"; r.Headers["X-Content-Type-Options"] = "nosniff"; r.Headers["Referrer-Policy"] = "same-origin"; r.Headers["Cross-Origin-Resource-Policy"] = "same-origin";
        try {
            // Only this computer, only under the program's own address, and never on behalf of another website: a page somewhere on the internet must not reach the program through the browser.
            var origin = q.Headers["Origin"]; var site = q.Headers["Sec-Fetch-Site"]; bool bye = path == "/__bye" && q.HttpMethod == "POST"; // a closing page's last word may come without a usable Origin; it carries the key itself
            if (!IPAddress.IsLoopback(q.RemoteEndPoint.Address) || q.UserHostName != "127.0.0.1:" + port || (origin != null && origin != self && !(bye && origin == "null")) || (site != null && site != "same-origin" && site != "none")) { Send(c, 403); return; }
            if (path == "/" && q.HttpMethod == "GET") { // the page itself holds nothing of the player; everything else needs the key
                if (q.QueryString["lang"] == null) { r.Headers["Location"] = "/?lang=" + set.Lang; Send(c, 302); return; }
                r.Headers["Content-Security-Policy"] = "frame-ancestors 'none'"; Send(c, 200, page, "text/html; charset=utf-8"); return;
            }
            if (path == "/favicon.ico") { Send(c, 404); return; }
            if (bye) { var t = Body(q).Split(' '); if (t.Length == 2 && Same(t[1], key)) shell.Left(t[0]); Send(c, 200); return; } // sent while the page closes, when a request can carry no header
            if (!Same(q.Headers["X-Key"], key)) { Send(c, 401); return; }
            if (path != "/__who" && path != "/__stay" && path != "/__quit") shell.Touch(); // only a page counts as somebody being there
            if (q.HttpMethod == "GET") {
                if (path == "/__who") { Send(c, 200, Who + " " + Version()); return; }
                if (path == "/__event") { Send(c, 200, shell.Next(q.QueryString["p"] ?? "", Poll) ?? ""); shell.Touch(); return; }
                var query = new Dictionary<string, string>(); foreach (var k in q.QueryString.AllKeys) if (k != null) query[k] = q.QueryString[k];
                Stream f; try { f = host.Get(path, query); } catch (Exception x) { r.Headers["X-Why"] = Uri.EscapeDataString(Clean(x.Message)); Send(c, 500); return; }
                if (f == null) { Send(c, 404); return; } using (f) try { r.StatusCode = 200; r.ContentType = "application/octet-stream"; if (f.CanSeek) r.ContentLength64 = f.Length - f.Position; f.CopyTo(r.OutputStream); r.Close(); } catch (Exception) { try { r.Abort(); } catch (Exception) { /* the page went away */ } } return;
            }
            if (q.HttpMethod != "POST") { Send(c, 405); return; }
            switch (path) {
                case "/__ask": {
                    var m = Json.Parse(Body(q)); var op = Json.Str(m, "op"); var answer = new Dictionary<string, object>();
                    try { answer["value"] = await Task.Run(() => host.Call(op, Json.List(m, "args") ?? new List<object>())); }
                    catch (Exception x) { answer["error"] = op == "pickGame" && x is IOException ? Say.It("이 폴더에서 스텔라리스를 찾지 못했습니다. 게임이 설치된 폴더(localisation 폴더가 들어 있는 곳)를 골라 주세요.", "Stellaris was not found in this folder. Please pick the folder the game is installed in, the one that holds the localisation folder.") : Clean(x.Message == "" ? x.GetType().Name : x.Message); }
                    Send(c, 200, Encoding.UTF8.GetBytes(Json.Write(answer)), "application/json"); return;
                }
                case "/__front": shell.Front = Body(q) == "1"; Send(c, 200); return;
                case "/__picked": { var m = Json.Parse(Body(q)); shell.Picked(Json.Str(m, "id"), Json.Str(m, "path")); Send(c, 200); return; }
                case "/__stay": shell.Await(); Interlocked.Exchange(ref started, Environment.TickCount64); Send(c, 200, Who); return; // started once more: a page is on its way
                case "/__quit": Send(c, 200, Who); over.Set(); return;
            }
            Send(c, 404);
        } catch (Exception x) { Note(x, false); try { r.Headers["X-Why"] = Uri.EscapeDataString(Clean(x.Message)); } catch (Exception) { } Send(c, 500); }
    }

    // ---------- what the shared code needs a window for
    sealed class Shell : IShell {
        readonly object gate = new object(); string now; BlockingCollection<string> line = new BlockingCollection<string>(); readonly HashSet<string> gone = new HashSet<string>(); readonly ConcurrentDictionary<string, TaskCompletionSource<string>> asked = new ConcurrentDictionary<string, TaskCompletionSource<string>>();
        long seen, bye; public long Seen { get { return Interlocked.Read(ref seen); } } public long Bye { get { return Interlocked.Read(ref bye); } } public volatile bool Front;
        public void Touch() { Interlocked.Exchange(ref seen, Environment.TickCount64); }
        public void Left(string id) { lock (gate) if (id == now) Interlocked.Exchange(ref bye, Environment.TickCount64); }
        public void Await() { Interlocked.Exchange(ref bye, 0); Interlocked.Exchange(ref seen, 0); } // as at the start: wait a while for a page to come

        // One page at a time is served. A page that asks for the first time takes over, and the page before it is told so.
        public string Next(string id, int wait) {
            BlockingCollection<string> mine; lock (gate) {
                if (id == "" || gone.Contains(id)) return "{\"ev\":\"__other\"}";
                if (id != now) { if (now != null) { gone.Add(now); line.Add("{\"ev\":\"__other\"}"); line = new BlockingCollection<string>(); } now = id; Front = false; }
                Interlocked.Exchange(ref bye, 0); mine = line;
            }
            string e; return mine.TryTake(out e, wait) ? e : null;
        }
        public void Emit(string ev, object data) { var t = Json.Write(new Dictionary<string, object> { { "ev", ev }, { "data", data } }); lock (gate) line.Add(t); }

        public bool InFront { get { return Front && Environment.TickCount64 - Seen < 2 * Poll; } }
        public double Zoom(int step) { return 1; } public void FullScreen() { } public void Retitle() { } // the browser's own business
        public void OpenFolder(string path) { Task.Run(() => Open(path)); }
        public void OpenLink(string url) { Task.Run(() => Open(url)); }

        // A newer version takes this one's place. The copy install.sh made is replaced by the install.sh of the new version, so menu entry and icon come along; a copy the player unpacked
        // somewhere is replaced where it lies. Either way the new program sends this one away and waits for the page, which finds it at the same address. On macOS this was never tried on a Mac, so there the player does it.
        static string Mine { get { return Environment.ProcessPath ?? ""; } }
        public bool CanRenew { get {
            if (Mac || Path.GetFileName(Mine) != "StellarisStrategyTracker") return false; try { var t = Path.Combine(Path.GetDirectoryName(Mine), ".write-" + Environment.ProcessId); using (File.Create(t, 1, FileOptions.DeleteOnClose)) return true; } catch (Exception) { return false; }
        } }
        public void Renew(string file) {
            var to = Path.Combine(env.Fetch, "new"); if (Directory.Exists(to)) Directory.Delete(to, true); Directory.CreateDirectory(to); using (var f = File.OpenRead(file)) using (var z = new GZipStream(f, CompressionMode.Decompress)) System.Formats.Tar.TarFile.ExtractToDirectory(z, to, true);
            var dir = Directory.GetDirectories(to).Single(); string t, e; if (Run(Path.Combine(dir, "StellarisStrategyTracker"), new[] { "--version" }, 20000, out t, out e) != 0 || !t.StartsWith(Name + " ", StringComparison.Ordinal)) throw new IOException("the new version does not start here");
            const string Swap = "trap '' HUP; exec </dev/null >/dev/null 2>&1; "; bool installed = Mine == Path.Combine(env.Home, ".local", "lib", Who, "StellarisStrategyTracker");
            var i = new ProcessStartInfo("sh") { UseShellExecute = false }; foreach (var a in new[] { "-c", Swap + (installed ? "sh \"$1/install.sh\"" : "cp -f \"$1/StellarisStrategyTracker\" \"$2.new\" && chmod 755 \"$2.new\" && mv -f \"$2.new\" \"$2\"") + "; exec \"$2\" --no-browser", "sh", dir, Mine }) i.ArgumentList.Add(a);
            using (Process.Start(i)) { }
        }

        public Task<string> PickFolder(string title) {
            return Task.Run(() => {
                string t, e; int r;
                if (Mac) { // the dialog of macOS itself, asked for through its script runner
                    r = Run("osascript", new[] { "-e", "on run argv", "-e", "try", "-e", "activate", "-e", "end try", "-e", "return POSIX path of (choose folder with prompt (item 1 of argv))", "-e", "end run", title }, 600000, out t, out e);
                    if (r == 0 && t.Trim() != "") return Fit(t); if (r > 0 && e.Contains("-128")) return null; // the player closed it
                } else {
                    r = Run("zenity", new[] { "--file-selection", "--directory", "--title=" + title }, 600000, out t, out e); if (r == 0 && t.Trim() != "") return Fit(t); if (r == 1) return null;
                    r = Run("kdialog", new[] { "--title", title, "--getexistingdirectory", env.Home }, 600000, out t, out e); if (r == 0 && t.Trim() != "") return Fit(t); if (r == 1) return null;
                }
                // no dialog on this computer: the page asks for the path in words
                var id = Guid.NewGuid().ToString("N"); var wait = asked[id] = new TaskCompletionSource<string>(); Emit("__pick", new Dictionary<string, object> { { "id", id }, { "title", title }, { "start", "" } });
                try { return wait.Task.Wait(600000) ? Fit(wait.Task.Result) : null; } finally { TaskCompletionSource<string> x; asked.TryRemove(id, out x); }
            });
        }
        public void Picked(string id, string path) { TaskCompletionSource<string> t; if (id != null && asked.TryGetValue(id, out t)) t.TrySetResult(path); }
        static string Fit(string p) { // a typed or returned path: "~" is the home folder, and only a folder that exists counts
            p = (p ?? "").Trim().Trim('"'); if (p == "") return null; if (p == "~" || p.StartsWith("~/", StringComparison.Ordinal)) p = env.Home + p.Substring(1);
            try { p = Path.GetFullPath(p); if (p.Length > 1) p = p.TrimEnd('/'); return Directory.Exists(p) ? p : throw new IOException(Say.It("그런 폴더가 없습니다: ", "There is no such folder: ") + p); } catch (ArgumentException) { return null; }
        }

        public bool Notify(string title, string body, bool test) { // the desktop's own notification, when the computer has a way to show one
            if (Mac) return Start("osascript", "-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run", title, body == "" ? " " : body);
            return Start("notify-send", "--app-name=" + Name, "--", title, body);
        }
    }
}
