// The self-check behind "--check": the page runs check.js, which asks for pictures of itself and hands in what it found.
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.Drawing.Imaging; using System.IO; using System.Text; using System.Threading.Tasks; using System.Windows.Forms; using Microsoft.Web.WebView2.Core;

sealed class Check {
    public readonly string Out, Data, Web; readonly Stopwatch clock = Stopwatch.StartNew(); readonly StringBuilder log = new StringBuilder();
    public Check(string dir) { Out = Path.Combine(dir, "out"); Data = Path.Combine(dir, "data"); Web = Path.Combine(dir, "web"); Directory.CreateDirectory(Out); }
    public void Log(string what, string text) { lock (log) { log.Append(clock.ElapsedMilliseconds.ToString().PadLeft(7)).Append("  ").Append(what).Append(": ").Append(text).Append("\r\n"); File.WriteAllText(Path.Combine(Out, "report.txt"), log.ToString(), new UTF8Encoding(true)); } }
    public void End() { Log("end", "끝"); }
    public void Limit(Form form, int seconds) { var t = new Timer { Interval = seconds * 1000 }; t.Tick += (s, e) => { t.Stop(); Log("limit", seconds + "초가 지나 닫음"); Window(form, "0_window_at_limit"); End(); form.Close(); }; form.FormClosed += (s, e) => t.Dispose(); t.Start(); } // closes even when the page never starts
    void Window(Form form, string name) { // the window as Windows draws it, frame and all, and nothing of what lies around it
        try { using (var b = new Bitmap(form.Width, form.Height)) { bool ok; using (var g = Graphics.FromImage(b)) { var h = g.GetHdc(); try { ok = Native.PrintWindow(form.Handle, h, 2); } finally { g.ReleaseHdc(h); } } b.Save(Path.Combine(Out, name + ".png"), ImageFormat.Png); Log("window picture", ok + ", " + form.Width + "x" + form.Height + ", visible " + form.Visible); } } catch (Exception x) { Log("window picture", x.Message); }
    }
    public bool Knows(string op) { return op == "shot" || op == "window" || op == "log" || op == "end"; }
    public async Task<object> Do(string op, List<object> a, Form form, CoreWebView2 c) {
        if (op == "log") Log(a[0] as string, a[1] as string); else if (op == "window") Window(form, Path.GetFileName(a[0] as string)); else if (op == "shot") { using (var f = File.Create(Path.Combine(Out, Path.GetFileName(a[0] as string) + ".jpg"))) await c.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg, f); } else { End(); form.BeginInvoke(new Action(form.Close)); } return true;
    }
}
