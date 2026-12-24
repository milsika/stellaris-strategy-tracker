// A note about something that failed and nobody foresaw, for the player to send along. It names no person and no folder of the player.
using System; using System.IO; using System.Reflection; using System.Text; using System.Text.RegularExpressions;

static class Trouble {
    static readonly Regex Any = new Regex(@"[A-Za-z]:\\[^\r\n""'<>|*?]*", RegexOptions.CultureInvariant);
    static string At(Env env) { return Path.Combine(env.Data, "trouble.txt"); }
    public static string Scrub(string t, string home) { t = Any.Replace(t ?? "", "(path)"); if (!string.IsNullOrEmpty(home) && home.Length > 3) t = Regex.Replace(t, Regex.Escape(home), "~", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant); return t; }
    public static void Note(Env env, Exception x, bool fatal) { // the newest note first, and never a long file
        try {
            var f = At(env); var old = ""; try { old = File.ReadAllText(f, Encoding.UTF8); } catch (Exception) { /* the first one */ } if (old.Length > 30000) old = old.Substring(0, 30000);
            var t = DateTime.UtcNow.ToString("yyyy-MM-dd HH:mm:ss") + " UTC" + (fatal ? " (closed)" : "") + "\r\n" + Assembly.GetExecutingAssembly().GetName().Version + ", " + Environment.OSVersion.VersionString + "\r\n" + Scrub(Convert.ToString(x), env.Home) + "\r\n\r\n";
            Records.Put(f, Encoding.UTF8.GetBytes(t + old));
        } catch (Exception) { /* nothing more to do */ }
    }
    public static object Last(Env env) { try { var f = At(env); if (!File.Exists(f)) return null; var t = File.ReadAllText(f, Encoding.UTF8); return t.Length > 12000 ? t.Substring(0, 12000) : t; } catch (Exception) { return null; } }
}
