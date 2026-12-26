// The window. It shows the page with the browser that is part of Windows (WebView2), and answers every request of the page itself, so nothing goes to the network.
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.IO; using System.IO.Compression; using System.Linq; using System.Reflection; using System.Runtime.InteropServices; using System.Text; using System.Threading.Tasks; using System.Windows.Forms;
using Microsoft.Web.WebView2.Core; using Microsoft.Web.WebView2.WinForms;

sealed class MainForm : Form, IShell {
    const string Domain = "stellaris-strategy-tracker.example", Home = "https://" + Domain + "/"; static readonly Color Back = Color.FromArgb(16, 15, 13);
    // no background traffic, and full speed while the game covers this window: records must keep up with autosaves
    const string Flags = "--disable-background-networking --disable-component-update --no-proxy-server --host-resolver-rules=\"MAP * ~NOTFOUND\" --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion,IntensiveWakeUpThrottling";
    readonly Env env; readonly Settings set; readonly string web; readonly Check check; readonly byte[] page; Host host; WebView2 view; CoreWebView2Environment core; NotifyIcon tray; bool noticeIsTest, full; Rectangle normal; FormWindowState state;

    public MainForm(Env env, string web, Check check) {
        this.env = env; this.web = web; this.check = check; set = new Settings(env.Data, env.Lang); Text = Say.Caption; BackColor = Back; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); page = Resource("index.html.gz"); Place();
        host = new Host(env, set, this); if (check != null) check.Limit(this, 185); Shown += (s, e) => Start(); FormClosing += (s, e) => { if (full) FullScreen(); set.Max = WindowState == FormWindowState.Maximized; var b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds; set.Bounds = new Dictionary<string, object> { { "x", b.X }, { "y", b.Y }, { "width", b.Width }, { "height", b.Height } }; set.Keep(); }; FormClosed += (s, e) => { host.Dispose(); if (tray != null) tray.Dispose(); };
    }
    public static byte[] Resource(string name) { using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name)) using (var z = new GZipStream(s, CompressionMode.Decompress)) { var o = new MemoryStream(); z.CopyTo(o); return o.ToArray(); } }

    void Place() {
        double k = DeviceDpi / 96.0; var area = Screen.PrimaryScreen.WorkingArea; MinimumSize = new Size(Math.Min((int)(1080 * k), area.Width), Math.Min((int)(680 * k), area.Height)); StartPosition = FormStartPosition.Manual;
        var size = new Size(Math.Min((int)(1680 * k), area.Width), Math.Min((int)(1020 * k), area.Height)); var r = new Rectangle(area.X + (area.Width - size.Width) / 2, area.Y + (area.Height - size.Height) / 2, size.Width, size.Height);
        if (set.Bounds != null) { Func<string, int> n = key => (int)Json.Num(set.Bounds, key, 0); var b = new Rectangle(n("x"), n("y"), n("width"), n("height")); if (b.Width >= 400 && b.Height >= 300 && Screen.AllScreens.Any(s => b.X < s.WorkingArea.Right - 80 && b.Right > s.WorkingArea.X + 80 && b.Y >= s.WorkingArea.Y - 10 && b.Y < s.WorkingArea.Bottom - 80)) r = b; } Bounds = r; if (set.Max) WindowState = FormWindowState.Maximized;
    }
    protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); int on = 1; try { Native.DwmSetWindowAttribute(Handle, 20, ref on, 4); } catch (Exception) { /* older Windows: a light title bar */ } }
    protected override void WndProc(ref Message m) { if (m.Msg == Native.ShowMe && Native.ShowMe != 0) Front(); base.WndProc(ref m); }
    void Front() { if (WindowState == FormWindowState.Minimized) WindowState = set.Max ? FormWindowState.Maximized : FormWindowState.Normal; Show(); Activate(); Native.SetForegroundWindow(Handle); if (view != null) view.Focus(); }

    async void Start() {
        try {
            if (core == null) core = await CoreWebView2Environment.CreateAsync(null, web, new CoreWebView2EnvironmentOptions(Flags, set.Lang) { IsCustomCrashReportingEnabled = true, EnableTrackingPrevention = false });
            view = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Back }; Controls.Add(view); await view.EnsureCoreWebView2Async(core); var c = view.CoreWebView2; var o = c.Settings;
            // switches a Windows without recent updates may not know: leave those as they are
            foreach (var off in new Action[] { () => o.AreBrowserAcceleratorKeysEnabled = false, () => o.AreDefaultContextMenusEnabled = false, () => o.AreDevToolsEnabled = false, () => o.AreHostObjectsAllowed = false, () => o.IsStatusBarEnabled = false, () => o.IsZoomControlEnabled = false, () => o.IsPinchZoomEnabled = false, () => o.IsSwipeNavigationEnabled = false, () => o.IsGeneralAutofillEnabled = false, () => o.IsPasswordAutosaveEnabled = false, () => o.IsReputationCheckingRequired = false }) try { off(); } catch (NotImplementedException) { } catch (InvalidCastException) { }
            view.ZoomFactor = set.Zoom;
            foreach (var f in new[] { "https://*", "http://*" }) try { c.AddWebResourceRequestedFilter(f, CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All); } catch (Exception x) when (x is NotImplementedException || x is InvalidCastException) { c.AddWebResourceRequestedFilter(f, CoreWebView2WebResourceContext.All); } c.WebResourceRequested += Answer; c.WebMessageReceived += Asked;
            c.NavigationStarting += (s, e) => { if (!e.Uri.StartsWith(Home, StringComparison.Ordinal)) e.Cancel = true; }; c.NewWindowRequested += (s, e) => e.Handled = true; c.PermissionRequested += (s, e) => { e.State = e.PermissionKind == CoreWebView2PermissionKind.MultipleAutomaticDownloads ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny; e.SavesInProfile = false; };
            c.DownloadStarting += Saving; c.ProcessFailed += Failed; if (check != null) { check.Log("runtime", core.BrowserVersionString); c.NavigationCompleted += async (s, e) => { check.Log("page", e.IsSuccess ? "ok" : e.WebErrorStatus.ToString()); await c.ExecuteScriptAsync(Encoding.UTF8.GetString(Resource("check.js.gz"))); }; } c.Navigate(Home + "?lang=" + set.Lang); view.Focus();
        } catch (WebView2RuntimeNotFoundException) {
            if (check != null) { check.Log("runtime", "없음"); check.End(); Close(); return; } if (MessageBox.Show(this, Say.It("이 프로그램은 윈도우에 든 WebView2(마이크로소프트 엣지의 화면 부품)를 쓰는데, 이 컴퓨터에는 없습니다.\n\n마이크로소프트의 내려받기 페이지를 열까요? 설치한 뒤 다시 켜 주세요.", "This program uses WebView2, the display component of Microsoft Edge that comes with Windows, but it is missing on this computer.\n\nOpen Microsoft's download page? Please start this program again after installing it."), Say.Caption, MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes) Process.Start("https://developer.microsoft.com/microsoft-edge/webview2/"); Close();
        } catch (Exception x) { if (check != null) { check.Log("error", x.ToString()); check.End(); } else MessageBox.Show(this, Say.It("화면을 열지 못했습니다.", "The window could not be opened.") + "\n\n" + x.Message, Say.Caption, MessageBoxButtons.OK, MessageBoxIcon.Error); Close(); }
    }
    void Failed(object s, CoreWebView2ProcessFailedEventArgs e) {
        if (check != null) { check.Log("failed", e.ProcessFailedKind + " " + e.Reason); return; } var kind = e.ProcessFailedKind; bool all = kind == CoreWebView2ProcessFailedKind.BrowserProcessExited; if (!all && kind != CoreWebView2ProcessFailedKind.RenderProcessExited && kind != CoreWebView2ProcessFailedKind.RenderProcessUnresponsive) return; // the rest restarts by itself
        if (kind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive) return; BeginInvoke(new Action(() => { if (IsDisposed) return; if (MessageBox.Show(this, Say.It("화면이 멈췄습니다. 쌓아 둔 기록은 그대로 있습니다.\n\n다시 열까요?", "The display stopped working. Your records are safe.\n\nOpen it again?"), Say.Caption, MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) { Close(); return; } if (!all) { view.Reload(); return; } Controls.Remove(view); view.Dispose(); view = null; core = null; Start(); }));
    }

    // ---------- requests of the page
    async void Answer(object s, CoreWebView2WebResourceRequestedEventArgs e) {
        var u = new Uri(e.Request.Uri); if (u.Host != Domain) { e.Response = core.CreateWebResourceResponse(null, 403, "Blocked", ""); return; } using (e.GetDeferral()) try {
            Stream body; var type = "application/octet-stream"; if (u.AbsolutePath == "/") { body = new MemoryStream(page); type = "text/html; charset=utf-8"; }
            else { var q = u.Query.TrimStart('?').Split('&').Select(p => p.Split(new[] { '=' }, 2)).Where(p => p.Length == 2).GroupBy(p => p[0]).ToDictionary(g => g.Key, g => Uri.UnescapeDataString(g.First()[1])); body = await Task.Run(() => { using (var f = host.Get(u.AbsolutePath, q)) { if (f == null) return null; if (f is MemoryStream m) return new MemoryStream(m.ToArray()); var o = new MemoryStream((int)f.Length); f.CopyTo(o); o.Position = 0; return (Stream)o; } }); }
            e.Response = body == null ? core.CreateWebResourceResponse(null, 404, "Not Found", "") : core.CreateWebResourceResponse(body, 200, "OK", "Content-Type: " + type + "\r\nCache-Control: no-store");
        } catch (Exception x) { try { e.Response = core.CreateWebResourceResponse(null, 500, "Failed", "X-Why: " + Uri.EscapeDataString(x.Message)); } catch (Exception) { /* closing */ } }
    }
    async void Asked(object s, CoreWebView2WebMessageReceivedEventArgs e) {
        if (!e.Source.StartsWith(Home, StringComparison.Ordinal)) return; double id = 0; var r = new Dictionary<string, object>(); try { var m = Json.Parse(e.TryGetWebMessageAsString()); id = Json.Num(m, "id", 0); var op = Json.Str(m, "op"); var a = Json.List(m, "args") ?? new List<object>(); r["value"] = check != null && check.Knows(op) ? await check.Do(op, a, this, view.CoreWebView2) : await Task.Run(() => host.Call(op, a)); } catch (Exception x) { r["error"] = x.Message == "" ? x.GetType().Name : x.Message; }
        r["id"] = id; Send(r);
    }
    void Send(object m) { try { if (view != null && view.CoreWebView2 != null) view.CoreWebView2.PostWebMessageAsJson(Json.Write(m)); } catch (Exception) { /* closing */ } }

    // ---------- what the host needs a window for; it calls from other threads
    T Ui<T>(Func<T> f) { return IsDisposed || !IsHandleCreated ? default(T) : (T)Invoke(f); }
    void Later(Action f) { if (!IsDisposed && IsHandleCreated) BeginInvoke(f); }
    public void Emit(string ev, object data) { Later(() => Send(new Dictionary<string, object> { { "ev", ev }, { "data", data } })); }
    public Task<string> PickFolder(string title) { return Task.FromResult(Ui(() => Native.PickFolder(Handle, title))); }
    public void OpenFolder(string path) { Later(() => { try { Process.Start("explorer.exe", "\"" + path + "\""); } catch (Exception) { /* folder gone */ } }); }
    public void OpenLink(string url) { Later(() => { try { Process.Start(url); } catch (Exception) { /* no browser */ } }); }
    public bool CanRenew { get { try { using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Stellaris Strategy Tracker")) return check == null && k != null && string.Equals(Path.GetFullPath(k.GetValue("InstallLocation") as string).TrimEnd('\\'), Path.GetDirectoryName(Path.GetFullPath(Application.ExecutablePath)), StringComparison.OrdinalIgnoreCase); } catch (Exception) { return false; } } } // the copy the setup installed; any other one is the player's own business
    public void Renew(string file) { Native.AllowSetForegroundWindow(-1); using (Process.Start(new ProcessStartInfo(file, "/S /UPDATE") { UseShellExecute = false })) { } Later(Close); } // the setup waits until this window is closed, and starts the new version
    public bool InFront { get { return Ui(() => Native.GetForegroundWindow() == Handle); } }
    public double Zoom(int step) { return Ui(() => { if (view == null || view.CoreWebView2 == null) return set.Zoom; if (step >= -1 && step <= 1) { var z = step == 0 ? 1 : Math.Max(.5, Math.Min(2.5, view.ZoomFactor * (step > 0 ? 1.1 : 1 / 1.1))); if (Math.Abs(z - 1) < .02) z = 1; set.Zoom = z; view.ZoomFactor = z; } return view.ZoomFactor; }); }
    public void Retitle() { Later(() => { Text = Say.Caption; if (tray != null) tray.Text = Say.Caption; }); }
    public void FullScreen() { if (InvokeRequired) { Later(FullScreen); return; } if (!full) { state = WindowState; normal = state == FormWindowState.Normal ? Bounds : RestoreBounds; WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; Bounds = Screen.FromControl(this).Bounds; } else { FormBorderStyle = FormBorderStyle.Sizable; Bounds = normal; WindowState = state; } full = !full; }
    public bool Notify(string title, string body, bool test) { // Windows shows this as an ordinary notification at the lower right
        return Ui(() => { try { if (tray == null) { tray = new NotifyIcon { Icon = Icon, Text = Say.Caption }; tray.BalloonTipClicked += (s, e) => { Front(); if (!noticeIsTest) Emit("noted", null); tray.Visible = false; }; tray.BalloonTipClosed += (s, e) => tray.Visible = false; tray.MouseClick += (s, e) => Front(); } noticeIsTest = test; tray.Visible = true; tray.ShowBalloonTip(10000, title, body == "" ? " " : body, ToolTipIcon.None); return true; } catch (Exception) { return false; } });
    }

    void Saving(object s, CoreWebView2DownloadStartingEventArgs e) { // pictures, GIFs and record files the page made
        e.Handled = true; var d = e.GetDeferral(); BeginInvoke(new Action(() => { using (d) try {
            var name = Path.GetFileName(e.ResultFilePath); string p; if (check != null) p = Path.Combine(check.Out, name); else { var dir = set.SaveDir != null && Directory.Exists(set.SaveDir) ? set.SaveDir : Environment.GetFolderPath(Environment.SpecialFolder.MyPictures); var ext = Path.GetExtension(name).TrimStart('.'); using (var f = new SaveFileDialog { FileName = name, InitialDirectory = dir, DefaultExt = ext, Filter = (ext == "atlas" ? Say.It("스텔라리스 전략 분석기 기록", "Stellaris Strategy Tracker records") : ext.ToUpperInvariant() + Say.It(" 파일", " file")) + "|*." + ext + "|" + Say.It("모든 파일", "All files") + "|*.*", OverwritePrompt = true }) p = f.ShowDialog(this) == DialogResult.OK ? f.FileName : null; }
            if (p == null) { e.Cancel = true; return; } if (File.Exists(p)) File.Delete(p); e.ResultFilePath = p; if (check == null) { set.SaveDir = Path.GetDirectoryName(p); set.Keep(); } else e.DownloadOperation.StateChanged += (q, w) => check.Log("download", name + " " + e.DownloadOperation.State + " " + (File.Exists(p) ? new FileInfo(p).Length : 0));
        } catch (Exception x) { e.Cancel = true; if (check != null) check.Log("error", x.ToString()); else MessageBox.Show(this, Say.It("저장하지 못했습니다.", "Could not save.") + "\n\n" + x.Message, Say.Caption, MessageBoxButtons.OK, MessageBoxIcon.Warning); } }));
    }
}
