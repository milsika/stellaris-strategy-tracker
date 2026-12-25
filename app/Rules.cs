// What resolutions, edicts, policies, perks and civics do, from the rule files of the installed game and its mods (the "common" folder). Read-only.
// The page gets, for every entry, its modifiers with their numbers and the keys of the texts that explain the rest; it puts the words together itself (src/fx.js).
using System; using System.Collections.Generic; using System.Globalization; using System.IO; using System.Linq; using System.Text; using System.Text.RegularExpressions;

static class Rules {
    const RegexOptions Opt = RegexOptions.CultureInvariant | RegexOptions.Compiled; const long Big = 8 << 20;
    // folder below common, the name the page knows it by
    static readonly string[][] Kinds = { new[] { "resolutions", "res" }, new[] { "edicts", "edict" }, new[] { "policies", "policy" }, new[] { "ascension_perks", "perk" }, new[] { "federation_perks", "fperk" }, new[] { "federation_laws", "flaw" }, new[] { "traditions", "trad" }, new[] { "governments/civics", "civic" }, new[] { "relics", "relic" }, new[] { "storm_types", "storm" }, new[] { "archaeological_site_types", "site" } };
    static readonly string[] Helpers = { "static_modifiers", "scripted_variables", "scripted_loc" };
    public sealed class Part { public string P, Rel, Dir, S; }
    sealed class Node { public string K, V; public List<Node> L; public Node this[string k] { get { return L == null ? null : L.FirstOrDefault(n => n.K == k); } } public string Str(string k) { var n = this[k]; return n == null ? null : n.V; } }
    sealed class Item { public string K, Of; public Node N; public Dictionary<string, string> Vars; }

    public static List<Part> Files(string root) { // the rule files of one game or mod, by name, the order the game reads them in
        var l = new List<Part>(); foreach (var d in Kinds.Select(k => k[0]).Concat(Helpers)) try {
            var at = Path.Combine(root, "common", d.Replace('/', Path.DirectorySeparatorChar)); if (!Directory.Exists(at)) continue;
            foreach (var f in new DirectoryInfo(at).GetFiles("*.txt").OrderBy(f => f.Name, StringComparer.Ordinal)) if (f.Length <= Big) l.Add(new Part { P = f.FullName, Rel = d + "/" + f.Name.ToLowerInvariant(), Dir = d, S = Finder.Ms(f.LastWriteTimeUtc) + "|" + f.Length });
        } catch (Exception) { /* a folder that cannot be read has no rules */ }
        return l;
    }

    // ---------- the script language: key = value, key = { ... }, bare words, comments, @variables, @[ sums ]
    static List<Node> Parse(string s, Dictionary<string, string> vars) { int i = 0; return Block(s, ref i, vars, 0); }
    static bool Ends(char c) { return c <= ' ' || c == '{' || c == '}' || c == '=' || c == '<' || c == '>' || c == '!' || c == '#' || c == '"' || c == '\uFEFF'; }
    static void Skip(string s, ref int i) { for (; i < s.Length; i++) { if (s[i] == '#') { while (i < s.Length && s[i] != '\n') i++; if (i >= s.Length) return; } if (s[i] > ' ' && s[i] != '\uFEFF') return; } }
    static string Word(string s, ref int i) {
        if (s[i] == '"') { int a = ++i; while (i < s.Length && s[i] != '"') { if (s[i] == '\\') i++; i++; } var q = s.Substring(a, Math.Min(i, s.Length) - a); i++; return q; }
        int b = i; if (s[i] == '@' && i + 1 < s.Length && (s[i + 1] == '[' || s[i + 1] == '\\')) { int e = s.IndexOf(']', i); if (e > 0 && e - i < 300) { i = e + 1; return s.Substring(b, i - b); } }
        while (i < s.Length && !Ends(s[i])) i++; if (i == b) i++; return s.Substring(b, i - b);
    }
    static List<Node> Block(string s, ref int i, Dictionary<string, string> vars, int depth) {
        var l = new List<Node>(); for (; ; ) {
            Skip(s, ref i); if (i >= s.Length) return l; if (s[i] == '}') { i++; if (depth > 0) return l; continue; } if (s[i] == '{') { i++; l.Add(new Node { L = depth < 60 ? Block(s, ref i, vars, depth + 1) : new List<Node>() }); continue; } if (s[i] == '=' || s[i] == '<' || s[i] == '>' || s[i] == '!') { i++; continue; }
            var k = Word(s, ref i); Skip(s, ref i); int o = i; while (i < s.Length && (s[i] == '=' || s[i] == '<' || s[i] == '>' || s[i] == '!' || s[i] == '?')) i++; if (o == i) { l.Add(new Node { V = k }); continue; }
            var op = s.Substring(o, i - o); Skip(s, ref i); if (i >= s.Length) return l; var n = new Node { K = op == "=" ? k : k + op };
            if (s[i] == '{') { i++; n.L = depth < 60 ? Block(s, ref i, vars, depth + 1) : new List<Node>(); } else if (s[i] == '}') { l.Add(new Node { V = k }); continue; } else { n.V = Word(s, ref i); if (k.Length > 1 && k[0] == '@' && depth == 0) { vars[k.Substring(1)] = n.V; continue; } }
            l.Add(n);
        }
    }
    // a number, a variable, or a sum such as @[ base * 2 ]
    static double? Num(string v, Dictionary<string, string> own, Dictionary<string, string> all, int depth = 0) {
        if (string.IsNullOrEmpty(v) || depth > 6) return null; double d; if (double.TryParse(v, NumberStyles.Float, CultureInfo.InvariantCulture, out d)) return d; if (v[0] != '@') return null;
        int b = v.IndexOf('['); if (b > 0) { int i = b + 1; try { return Sum(v.TrimEnd(']'), ref i, w => Num("@" + w, own, all, depth + 1)); } catch (FormatException) { return null; } }
        string t; var k = v.Substring(1); return own.TryGetValue(k, out t) || all.TryGetValue(k, out t) ? Num(t, own, all, depth + 1) : null;
    }
    static double Sum(string s, ref int i, Func<string, double?> of) { double a = Times(s, ref i, of); for (; ; ) { Blank(s, ref i); if (i < s.Length && (s[i] == '+' || s[i] == '-')) { bool m = s[i++] == '-'; var b = Times(s, ref i, of); a = m ? a - b : a + b; } else return a; } }
    static double Times(string s, ref int i, Func<string, double?> of) { double a = One(s, ref i, of); for (; ; ) { Blank(s, ref i); if (i < s.Length && (s[i] == '*' || s[i] == '/')) { bool m = s[i++] == '/'; var b = One(s, ref i, of); a = m ? a / b : a * b; } else return a; } }
    static double One(string s, ref int i, Func<string, double?> of) {
        Blank(s, ref i); if (i >= s.Length) throw new FormatException(); if (s[i] == '-') { i++; return -One(s, ref i, of); } if (s[i] == '(') { i++; var v = Sum(s, ref i, of); Blank(s, ref i); if (i < s.Length && s[i] == ')') i++; return v; }
        int a = i; while (i < s.Length && (char.IsLetterOrDigit(s[i]) || s[i] == '_' || s[i] == '.' || s[i] == '@')) i++; if (a == i) throw new FormatException(); var w = s.Substring(a, i - a).TrimStart('@'); double d; if (double.TryParse(w, NumberStyles.Float, CultureInfo.InvariantCulture, out d)) return d; var x = of(w); if (x == null) throw new FormatException(); return x.Value;
    }
    static void Blank(string s, ref int i) { while (i < s.Length && s[i] <= ' ') i++; }

    // ---------- from the rules to a list of effects
    sealed class Work {
        public Dictionary<string, string> Vars = new Dictionary<string, string>(); public Dictionary<string, Item> Static = new Dictionary<string, Item>(); public Dictionary<string, string> Loc = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase); // [GetSomething] in a text, and the text it stands for
        public HashSet<string> Need = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        // Settings of a modifier block that are not effects
        static readonly HashSet<string> Not = new HashSet<string> { "potential", "description", "description_parameters", "custom_tooltip", "show_only_custom_tooltip", "custom_tooltip_with_modifiers", "mult", "multiplier", "key", "icon", "icon_frame", "name", "desc", "picture", "is_additive", "should_mult_desc", "show_if_trigger_false", "show_trigger_if_false", "trigger_false_key_override", "trigger_true_key_override", "localize_with_value", "fix_key", "show_name", "apply_modifier_to_other_planets", "hide_effect", "amount", "value", "category" };
        static readonly Regex Key = new Regex("^[A-Za-z0-9_.\\-:]{2,120}$", Opt);

        object Text(string k) { Need.Add(k); return k; }
        // entries: "text key", [modifier, number or null], or { "if": conditions, "who": whose, "e": entries }
        public void Mods(List<Node> b, Dictionary<string, string> own, List<object> into, double times, int depth) {
            if (b == null || depth > 6) return; var kv = new List<Node>(); foreach (var n in b) if (n.K != null) kv.Add(n);
            string tip = null; bool only = true; foreach (var n in kv) { if (n.K == "show_only_custom_tooltip" && n.V == "no") only = false; if ((n.K == "custom_tooltip" || n.K == "description" || n.K == "custom_tooltip_with_modifiers") && n.V != null && Key.IsMatch(n.V)) { if (tip != n.V) into.Add(Text(n.V)); tip = n.V; if (n.K == "custom_tooltip_with_modifiers") only = false; } }
            if (tip != null && only) return;
            foreach (var n in kv) {
                if (Not.Contains(n.K)) continue; if (n.L != null) { if (n.K == "modifier") Mods(n.L, own, into, times, depth + 1); continue; }
                Item s; var v = Num(n.V, own, Vars); if (Static.TryGetValue(n.K, out s)) { Mods(s.N.L, s.Vars, into, times * (v ?? 1), depth + 1); continue; }
                if (!Key.IsMatch(n.K) || n.K.StartsWith("add_attunement_", StringComparison.Ordinal)) continue; if (v == 0) continue; Need.Add("mod_" + n.K); into.Add(new object[] { n.K, v == null ? null : (object)Math.Round(v.Value * times, 6) });
            }
        }
        static void Conditions(List<Node> b, List<object> into, int depth) { // short conditions the page has words for; a longer one only says that there is one
            if (b == null || depth > 2) return; foreach (var n in b) { if (n.K == null || n.K == "always") continue; if (n.L == null) into.Add(new object[] { n.K, n.V }); else if (n.K == "OR" || n.K == "AND") Conditions(n.L, into, depth + 1); else into.Add(new object[] { n.K, null }); }
        }
        void Tips(List<Node> b, List<object> into, int depth) { // what the game says a passed resolution or a chosen policy does
            if (b == null || depth > 3) return; foreach (var n in b) { if (n.K == "custom_tooltip" || n.K == "custom_tooltip_with_params") { var k = n.V ?? n.Str("text") ?? n.Str("description") ?? n.Str("localization_key"); if (k != null && Key.IsMatch(k) && !into.Contains(k)) into.Add(Text(k)); } else if (n.L != null && n.K != "hidden_effect" && n.K != "limit") Tips(n.L, into, depth + 1); }
        }
        public Dictionary<string, object> Make(Item it, string kind) {
            var e = new List<object>(); var o = new Dictionary<string, object>(); var key = it.K;
            if (kind == "site") { var steps = Num(it.N.Str("stages"), it.Vars, Vars); if (steps != null) o["n"] = steps.Value; return o; } // how many chapters an excavation has
            if (kind == "res") { var ef = it.N["effect"]; if (ef != null) Tips(ef.L, e, 0); foreach (var t in new[] { "_tooltip", "_tt" }) if (!e.Contains(key + t)) e.Add(Text(key + t)); }
            foreach (var n in it.N.L) {
                if (kind == "storm" && n.K == "description") continue; if (n.K == "description" || n.K == "negative_description" || n.K == "custom_tooltip" || n.K == "custom_tooltip_with_modifiers") { if (n.V != null && Key.IsMatch(n.V)) { if (!e.Contains(n.V)) e.Add(Text(n.V)); } continue; }
                if (n.L == null || n.K == null || !n.K.EndsWith("modifier", StringComparison.Ordinal) || n.K == "ai_weight_modifier" || n.K == "weight_modifier" || it.N.Str("hide_modifiers") == "yes") continue;
                var who = n.K.Replace("triggered_", "").Replace("_triggered", "").Replace("_modifier", "").Replace("modifier", ""); if (who == "members") who = "member"; if (who == "country" || who == "") who = null;
                var l = new List<object>(); Mods(n.L, it.Vars, l, 1, 0); if (l.Count == 0) continue; var c = new List<object>(); var p = n["potential"]; if (p != null) Conditions(p.L, c, 0); var by = n.Str("mult"); if (by != null && Num(by, it.Vars, Vars) == null) c.Add(new object[] { "mult", null }); // worked out by the game as it goes
                if (who == null && c.Count == 0) e.AddRange(l); else { var g = new Dictionary<string, object>(); if (who != null) g["who"] = who; if (c.Count > 0) g["if"] = c; g["e"] = l; e.Add(g); }
            }
            if (kind != "res") foreach (var n in it.N.L) if ((n.K == "on_enabled" || n.K == "on_activate" || n.K == "on_enact") && n.L != null) Tips(n.L, e, 0);
            if (kind == "relic") { var u = new List<object>(); double wait = 0; Use(it.N["active_effect"], it, u, ref wait, false, 0); if (u.Count > 0) e.Add(new Dictionary<string, object> { { "who", "use" }, { "e", u } }); if (wait > 0) o["d"] = wait; Cost(it, o); }
            if (kind == "storm") { Need.Add(key + "_desc"); var a = new List<object>(); for (int i = 1; i <= 3; i++) { Item s; var l = new List<object>(); if (Static.TryGetValue(key + "_aftermath_modifier_severity_" + i, out s)) Mods(s.N.L, s.Vars, l, 1, 0); a.Add(l); } o["a"] = a; } // what it leaves behind, in three degrees
            Need.Add(kind == "edict" ? "edict_" + key : key); if (kind == "res" || kind == "flaw" || kind == "policy") Need.Add(key + "_desc");
            // b: breaking it is against the law, s: a sanction, h: aimed at someone, o: done once, t: has a target, x: the resolutions it ends, a: those it builds on, l: its step, c: what proposing it costs
            o["e"] = e; if (kind == "res") { if (it.N["breach"] != null) o["b"] = 1; var x = new List<object>(); var a = new List<object>(); Find(it.N["effect"], "cancel_resolution", x, 0); Find(it.N["allow"], "is_active_resolution", a, 0); if (x.Count > 0) o["x"] = x; if (a.Count > 0) o["a"] = a; if (it.N.Str("sanction") == "yes") o["s"] = 1; if (it.N.Str("harmful") == "yes") o["h"] = 1; if (it.N.Str("fire_and_forget") == "yes") o["o"] = 1; if (it.N.Str("target") == "yes") o["t"] = 1; var v = Num(it.N.Str("level"), it.Vars, Vars); if (v != null) o["l"] = v.Value; Cost(it, o); }
            return o;
        }
        // what using a relic does: the bonus it gives for a while, and the texts for the rest. The rest between two uses is a bonus too, one that does nothing; its length comes back in wait
        void Use(Node b, Item it, List<object> into, ref double wait, bool quiet, int depth) {
            if (b == null || b.L == null || depth > 4) return; foreach (var n in b.L) {
                if (n.K == "add_modifier" && n.L != null) { var name = n.Str("modifier"); if (name == null) continue; if (name == "relic_activation_cooldown") { wait = Num(n.Str("days"), it.Vars, Vars) ?? wait; continue; } Item s; if (!quiet && Static.TryGetValue(name, out s)) Mods(s.N.L, s.Vars, into, 1, 0); continue; }
                if (n.K == "custom_tooltip" || n.K == "custom_tooltip_with_params") { var k = n.V ?? n.Str("text") ?? n.Str("description") ?? n.Str("localization_key"); if (!quiet && k != null && Key.IsMatch(k) && !k.StartsWith("relic_triumph_cooldown", StringComparison.Ordinal) && !into.Contains(k)) into.Add(Text(k)); continue; }
                var when = n["limit"]; if (n.K != "limit") Use(n, it, into, ref wait, quiet || n.K == "hidden_effect" || when != null && when.Str("is_nomadic") == "yes", depth + 1);
            }
        }
        static void Find(Node n, string k, List<object> into, int depth) { if (n == null || n.L == null || depth > 5) return; foreach (var m in n.L) { if (m.K == k && m.V != null) into.Add(m.V); else if (m.K != "NOT" && m.K != "NOR" && m.K != "limit") Find(m, k, into, depth + 1); } }
        void Cost(Item it, Dictionary<string, object> o) { var r = it.N["resources"]; var c = r == null ? null : r["cost"]; if (c == null || c.L == null || c["trigger"] != null || c["multiplier"] != null) return; var l = new List<object>(); foreach (var n in c.L) { var v = n.K == null || n.L != null ? null : Num(n.V, it.Vars, Vars); if (v == null) continue; Need.Add(n.K); l.Add(new object[] { n.K, v.Value }); } if (l.Count > 0) o["c"] = l; }
    }

    // sources: the rule files of switched-off mods, the game and switched-on mods, in the order in which a later one wins. text: every line of the game's texts by key, in the language of the screens
    public static string Read(List<List<Part>> sources, Func<string, string> text) {
        var w = new Work(); var items = Kinds.ToDictionary(k => k[1], k => new Dictionary<string, Item>()); var last = new Dictionary<string, int>(); for (int s = 0; s < sources.Count; s++) foreach (var f in sources[s]) last[f.Rel] = s; // a mod's file replaces the file of the same name
        for (int s = 0; s < sources.Count; s++) foreach (var f in sources[s].OrderBy(f => f.Dir == "scripted_variables" ? 0 : 1)) {
            if (last[f.Rel] != s) continue; string t; try { using (var r = new StreamReader(Finder.Open(f.P), new UTF8Encoding(false), true)) t = r.ReadToEnd(); } catch (Exception) { continue; }
            if (f.Dir == "scripted_variables") { Parse(t, w.Vars); continue; } var own = new Dictionary<string, string>(); List<Node> top; try { top = Parse(t, own); } catch (Exception) { continue; }
            if (f.Dir == "scripted_loc") { foreach (var n in top) { var name = n.Str("name"); if (n.K != "defined_text" || name == null) continue; var one = n.Str("default") ?? n.L.Where(x => x.K == "text").Select(x => x.Str("localization_key") ?? x.Str("localisation_key")).FirstOrDefault(x => x != null); if (one != null) w.Loc[name] = one; } continue; } // what an ordinary empire would read
            var kind = f.Dir == "static_modifiers" ? null : Kinds.First(k => k[0] == f.Dir)[1]; foreach (var n in top) {
                if (n.K == null || n.L == null || n.K.Length > 120) continue; if (kind == null) { w.Static[n.K] = new Item { K = n.K, N = n, Vars = own }; continue; }
                if (kind != "policy") { items[kind][n.K] = new Item { K = n.K, N = n, Vars = own }; continue; }
                foreach (var op in n.L) if (op.K == "option" && op.L != null) { var name = op.Str("name"); if (name != null) items[kind][name] = new Item { K = name, Of = n.K, N = op, Vars = own }; }
            }
        }
        var o = new Dictionary<string, object>(); foreach (var k in Kinds) { var m = new Dictionary<string, object>(); foreach (var it in items[k[1]].Values) try { var made = w.Make(it, k[1]); if (it.Of != null) { made["p"] = it.Of; w.Need.Add("policy_" + it.Of); } m[it.K] = made; } catch (Exception) { /* one entry that is written in a way unknown here */ } o[k[1]] = m; }
        o["w"] = Words(w, text); return Json.Write(o);
    }
    static readonly Regex Ref = new Regex("\\$([A-Za-z0-9_.\\-]+)(?:[|&][^$]*)?\\$", Opt), Var = new Regex("\\$@([A-Za-z0-9_]+)(?:\\|([^$]*))?\\$", Opt), Call = new Regex("\\[([^\\]]*)\\]", Opt), Quoted = new Regex("^'([^']+)'", Opt);
    // where the label of a modifier is when it is not under its own name
    static readonly Dictionary<string, string> Label = new Dictionary<string, string> { { "all_technology_research_speed", "MOD_COUNTRY_ALL_TECH_RESEARCH_SPEED" }, { "external_leader_pool_add", "MOD_COUNTRY_EXTERNAL_LEADER_POOL_SIZE" }, { "monthly_loyalty", "MOD_MONTHLY_LOYALTY_GAIN" }, { "monthly_loyalty_from_subjects", "MOD_MONTHLY_LOYALTY_GAIN_FROM_SUBJECTS" }, { "science_ship_survey_speed", "MOD_SHIP_SCIENCE_SURVEY_SPEED" }, { "species_leader_exp_gain", "MOD_LEADER_SPECIES_EXP_GAIN" }, { "country_community_gdf_naval_capacity", "MOD_COUNTRY_COMMUNITY_GDF_NAVAL_CAPACITY_ADD" }, { "country_storm_attraction_influence_add", "MOD_COUNTRY_STORM_ATTRACTION_ADD" }, { "country_storm_repulsion_influence_add", "MOD_COUNTRY_STORM_REPULSION_ADD" } };
    static string LabelOf(string k, Func<string, string> text) { // k: "mod_" and the name
        var n = k.Substring(4); string a; if (Label.TryGetValue(n, out a)) { var v = text(a); if (v != null) return v; } var bare = Regex.Replace(n, "_(add|mult)$", ""); foreach (var c in new[] { "mod_country_" + n, "mod_federation_" + n, "mod_galcom_" + n, "mod_" + bare, "mod_country_" + bare, n }) { var v = text(c); if (v != null) return v; } return null;
    }
    static Dictionary<string, string> Words(Work w, Func<string, string> text) { // the texts the effects name, and those these name in turn
        foreach (var k in new[] { "GALACTIC_COMMUNITY", "GALACTIC_EMPIRE", "GALACTIC_COUNCIL", "PLANET_CRIME_TITLE", "energy", "minerals", "food", "consumer_goods", "alloys", "influence", "unity", "trade", "physics_research", "society_research", "engineering_research", "exotic_gases", "rare_crystals", "volatile_motes", "sr_zro", "sr_dark_matter", "sr_living_metal", "minor_artifacts", "astral_threads", "menace" }) w.Need.Add(k);
        var o = new Dictionary<string, string>(); var q = new Queue<string>(w.Need); var seen = new HashSet<string>(w.Need, StringComparer.OrdinalIgnoreCase); while (q.Count > 0 && o.Count < 60000) {
            var k = q.Dequeue(); var v = text(k) ?? (k.StartsWith("mod_", StringComparison.Ordinal) ? LabelOf(k, text) : null); if (v == null || v.Length > 3000) continue; v = Var.Replace(v, m => { var x = Num("@" + m.Groups[1].Value, w.Vars, w.Vars); if (x == null) return "?"; var f = m.Groups[2].Value; bool pc = f.Contains("%"); var d = Math.Abs(pc ? x.Value * 100 : x.Value); return (f.Contains("+") && x > 0 ? "+" : x < 0 ? "-" : "") + d.ToString("0.##", CultureInfo.InvariantCulture) + (pc ? "%" : ""); });
            o[k.ToLowerInvariant()] = v; Action<string> need = r => { if (r.Length < 120 && seen.Add(r)) q.Enqueue(r); }; foreach (Match m in Ref.Matches(v)) need(m.Groups[1].Value);
            foreach (Match m in Call.Matches(v)) { var c = m.Groups[1].Value; var p = Quoted.Match(c); if (p.Success) { need(p.Groups[1].Value.Split(':').Last()); continue; } var l = c.Split('.'); string to; if (w.Loc.TryGetValue(l[l.Length - 1], out to)) { o["@" + l[l.Length - 1].ToLowerInvariant()] = to; need(to); } else if (l.Length > 1) { need(l[0]); need("job_" + l[0]); need("job_" + l[0] + "_plural"); need(l[0] + "_plural"); } }
        }
        return o;
    }
}
