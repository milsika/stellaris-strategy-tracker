// The few texts the system itself shows (message boxes, folder dialogs), in the language chosen in the settings.
// Korean and English are written where they are used; the other languages come from lang/<language>_host.json, which the build
// packs into say.json.gz with the English text as the key. A text without a translation stays English.
using System; using System.Collections.Generic; using System.IO; using System.IO.Compression; using System.Reflection; using System.Text; using System.Text.RegularExpressions;

static class Say {
    public static readonly string[] Built; // the languages the page comes in
    static readonly Dictionary<string, Dictionary<string, string>> words = new Dictionary<string, Dictionary<string, string>>();
    static Say() {
        var b = new List<string> { "ko", "en" };
        try { using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("say.json.gz")) using (var z = new GZipStream(s, CompressionMode.Decompress)) using (var r = new StreamReader(z, Encoding.UTF8)) {
            foreach (var l in Json.Map(Json.Parse(r.ReadToEnd()))) { var m = Json.Map(l.Value); if (m == null) continue; var d = new Dictionary<string, string>(); foreach (var w in m) if (w.Value is string t && t != "") d[w.Key] = t; words[l.Key] = d; if (!b.Contains(l.Key)) b.Add(l.Key); } } }
        catch (Exception) { /* without the file the program speaks Korean and English */ }
        Built = b.ToArray();
    }
    public static volatile string Lang = "ko"; public static string Caption { get { return It("스텔라리스 전략 분석기", "Stellaris Strategy Tracker"); } }
    public static string It(string ko, string en) { var l = Lang; if (l == "ko") return ko; Dictionary<string, string> d; string t; return words.TryGetValue(l, out d) && d.TryGetValue(en, out t) ? t : en; }
    // From a language code ("de") or the name the system gives its language ("de-DE", "pt_BR.UTF-8", "zh-Hant-TW") to one of the languages of the page.
    // Any other language starts in English, and so does Chinese written in traditional characters: the page has the simplified ones only.
    public static string Pick(string tag) { tag = (tag ?? "").Replace('_', '-'); var two = Regex.Match(tag, "^[A-Za-z]{2,3}").Value.ToLowerInvariant(); if (two == "zh" && Regex.IsMatch(tag, "-(hant|tw|hk|mo)(?![a-z])", RegexOptions.IgnoreCase)) return "en"; return Array.IndexOf(Built, two) >= 0 ? two : "en"; }
}
