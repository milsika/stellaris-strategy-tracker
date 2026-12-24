// A small JSON reader and writer, so the program needs no extra library.
using System; using System.Collections.Generic; using System.Globalization; using System.Text;

static class Json {
    public static object Parse(string s) { int i = 0; var v = Value(s, ref i, 0); Skip(s, ref i); if (i != s.Length) throw new FormatException("JSON"); return v; }
    public static Dictionary<string, object> Map(object v) { return v as Dictionary<string, object>; }
    public static string Str(object map, string key) { object v; return map is Dictionary<string, object> m && m.TryGetValue(key, out v) ? v as string : null; }
    public static List<object> List(object map, string key) { object v; return map is Dictionary<string, object> m && m.TryGetValue(key, out v) ? v as List<object> : null; }
    public static double Num(object map, string key, double other) { object v; return map is Dictionary<string, object> m && m.TryGetValue(key, out v) && v is double d ? d : other; }

    static void Skip(string s, ref int i) { while (i < s.Length && (s[i] == ' ' || s[i] == '\t' || s[i] == '\r' || s[i] == '\n' || s[i] == '\uFEFF')) i++; }
    static object Value(string s, ref int i, int depth) {
        if (depth > 200) throw new FormatException("JSON"); Skip(s, ref i); if (i >= s.Length) throw new FormatException("JSON"); char c = s[i];
        if (c == '"') return Text(s, ref i);
        if (c == '{') { var m = new Dictionary<string, object>(); i++; Skip(s, ref i); if (i < s.Length && s[i] == '}') { i++; return m; } for (; ; ) { Skip(s, ref i); if (i >= s.Length || s[i] != '"') throw new FormatException("JSON"); var k = Text(s, ref i); Skip(s, ref i); if (i >= s.Length || s[i++] != ':') throw new FormatException("JSON"); m[k] = Value(s, ref i, depth + 1); Skip(s, ref i); if (i >= s.Length) throw new FormatException("JSON"); if (s[i] == ',') { i++; continue; } if (s[i++] == '}') return m; throw new FormatException("JSON"); } }
        if (c == '[') { var l = new List<object>(); i++; Skip(s, ref i); if (i < s.Length && s[i] == ']') { i++; return l; } for (; ; ) { l.Add(Value(s, ref i, depth + 1)); Skip(s, ref i); if (i >= s.Length) throw new FormatException("JSON"); if (s[i] == ',') { i++; continue; } if (s[i++] == ']') return l; throw new FormatException("JSON"); } }
        foreach (var w in new[] { "true", "false", "null" }) if (string.CompareOrdinal(s, i, w, 0, w.Length) == 0) { i += w.Length; return w == "null" ? null : (object)(w == "true"); }
        int a = i; while (i < s.Length && "+-0123456789.eE".IndexOf(s[i]) >= 0) i++; double d; if (a == i || !double.TryParse(s.Substring(a, i - a), NumberStyles.Float, CultureInfo.InvariantCulture, out d)) throw new FormatException("JSON"); return d;
    }
    static string Text(string s, ref int i) {
        var b = new StringBuilder(); i++; for (; ; ) {
            if (i >= s.Length) throw new FormatException("JSON"); char c = s[i++]; if (c == '"') return b.ToString(); if (c != '\\') { b.Append(c); continue; } if (i >= s.Length) throw new FormatException("JSON"); c = s[i++];
            switch (c) { case 'n': b.Append('\n'); break; case 't': b.Append('\t'); break; case 'r': b.Append('\r'); break; case 'b': b.Append('\b'); break; case 'f': b.Append('\f'); break; case 'u': if (i + 4 > s.Length) throw new FormatException("JSON"); b.Append((char)int.Parse(s.Substring(i, 4), NumberStyles.HexNumber, CultureInfo.InvariantCulture)); i += 4; break; default: b.Append(c); break; }
        }
    }

    public static string Write(object v) { var b = new StringBuilder(); Write(b, v); return b.ToString(); }
    public static void Write(StringBuilder b, object v) {
        if (v == null) b.Append("null"); else if (v is string s) Quote(b, s); else if (v is bool t) b.Append(t ? "true" : "false"); else if (v is Raw r) b.Append(r.Text);
        else if (v is double d) b.Append(double.IsNaN(d) || double.IsInfinity(d) ? "null" : d.ToString("R", CultureInfo.InvariantCulture)); else if (v is int || v is long) b.Append(Convert.ToString(v, CultureInfo.InvariantCulture));
        else if (v is IDictionary<string, object> m) { b.Append('{'); bool first = true; foreach (var p in m) { if (!first) b.Append(','); first = false; Quote(b, p.Key); b.Append(':'); Write(b, p.Value); } b.Append('}'); }
        else if (v is IDictionary<string, string> n) { b.Append('{'); bool first = true; foreach (var p in n) { if (!first) b.Append(','); first = false; Quote(b, p.Key); b.Append(':'); Quote(b, p.Value); } b.Append('}'); }
        else if (v is System.Collections.IEnumerable l) { b.Append('['); bool first = true; foreach (var x in l) { if (!first) b.Append(','); first = false; Write(b, x); } b.Append(']'); }
        else throw new ArgumentException("JSON: " + v.GetType());
    }
    static void Quote(StringBuilder b, string s) { b.Append('"'); foreach (char c in s) { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < ' ' || c == '\u2028' || c == '\u2029' || char.IsSurrogate(c)) b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); } b.Append('"'); }
    public sealed class Raw { public string Text; public Raw(string t) { Text = t; } } // text that already is JSON
}
