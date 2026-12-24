// The records the program keeps: one small file per save in the "records" folder, plus a list of them. A record file is the same kind of file as the one "파일로 저장" makes.
using System; using System.Collections.Generic; using System.IO; using System.Linq; using System.Security.Cryptography; using System.Text;

sealed class Records {
    readonly string dir, list, small, notes; readonly object gate = new object(); Dictionary<string, string> index; // key -> entry, as JSON text
    public Records(string data) { dir = Path.Combine(data, "records"); list = Path.Combine(dir, "index.json"); small = Path.Combine(dir, "choices.json"); notes = Path.Combine(data, "notes"); }

    // write beside the file first, so a power cut never leaves half a file
    public static void Put(string path, byte[] b, string old = null) { Directory.CreateDirectory(Path.GetDirectoryName(path)); var t = path + ".new"; using (var f = new FileStream(t, FileMode.Create, FileAccess.Write, FileShare.None)) { f.Write(b, 0, b.Length); f.Flush(true); } if (File.Exists(path)) File.Replace(t, path, old); else File.Move(t, path); }
    string At(string key) { return Path.Combine(dir, Name(key) + ".atlas"); }
    static string Name(string key) { var name = new string(key.Select(c => c == '|' ? '_' : c).ToArray()); if (name.Length > 80 || name.Length == 0 || !name.All(c => c < 128 && (char.IsLetterOrDigit(c) || c == '_' || c == '.' || c == '-')) || name.StartsWith(".", StringComparison.Ordinal)) using (var h = SHA1.Create()) name = "x" + BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(key))).Replace("-", ""); return name; }

    Dictionary<string, string> Index() {
        if (index != null) return index; index = new Dictionary<string, string>(); try { foreach (var o in (List<object>)Json.Parse(File.ReadAllText(list, Encoding.UTF8))) { var k = Json.Str(o, "key"); if (k != null && File.Exists(At(k))) index[k] = Json.Write(o); } } catch (Exception) { /* none yet, or damaged: the page reads the loose files again */ } return index;
    }
    void Keep() { Put(list, Encoding.UTF8.GetBytes("[" + string.Join(",\n", index.Values) + "]")); }

    // the list, and the names of record files that the list does not know
    public object All() { lock (gate) { foreach (var k in Index().Keys.Where(k => !File.Exists(At(k))).ToList()) index.Remove(k); var known = new HashSet<string>(index.Keys.Select(At), Finder.Same); var loose = Directory.Exists(dir) ? Directory.GetFiles(dir, "*.atlas").Where(f => !known.Contains(f)).Select(f => (object)Path.GetFileName(f)).ToList() : new List<object>(); return new Dictionary<string, object> { { "list", Index().Values.Select(t => (object)new Json.Raw(t)).ToList() }, { "loose", loose } }; } }
    public Stream Read(string key) { lock (gate) return Finder.Open(At(key)); }
    public Stream Loose(string name) { if (name != Path.GetFileName(name) || !name.EndsWith(".atlas", StringComparison.Ordinal)) throw new IOException(Say.It("잘못된 이름입니다", "Invalid name")); return Finder.Open(Path.Combine(dir, name)); }
    public void Write(string key, object entry, byte[] gz) { if (gz.Length < 20 || gz[0] != 0x1f || gz[1] != 0x8b) throw new IOException(Say.It("기록이 비어 있습니다", "The record is empty")); lock (gate) { Index(); Put(At(key), gz); index[key] = Json.Write(entry); Keep(); } }
    public void Drop(IEnumerable<object> keys) { lock (gate) { Index(); foreach (string k in keys) { index.Remove(k); try { File.Delete(At(k)); } catch (Exception) { /* already gone */ } } Keep(); } }
    public void DropLoose(string name) { Loose(name).Dispose(); File.Delete(Path.Combine(dir, name)); }

    // What the player wrote for a campaign: goals, notes, kept answers. No save holds these, so the text before the last change stays beside the file,
    // and a file that cannot be read is an error rather than an empty answer: the page then leaves it alone.
    string Mine(string fp) { return Path.Combine(notes, Name(fp) + ".json"); }
    public object Own(string fp) { lock (gate) { var f = Mine(fp); Exception why = null; foreach (var p in new[] { f, f + ".bak" }) if (File.Exists(p)) try { return Json.Map(Json.Parse(File.ReadAllText(p, Encoding.UTF8))) ?? throw new IOException(Say.It("내용이 비어 있습니다", "The file is empty")); } catch (Exception e) { why = why ?? e; } if (why != null) throw why; return null; } }
    public void KeepOwn(string fp, object v) { if (Json.Map(v) == null) throw new IOException(Say.It("저장할 내용이 없습니다", "Nothing to save")); lock (gate) { var f = Mine(fp); Put(f, Encoding.UTF8.GetBytes(Json.Write(v)), f + ".bak"); } }

    // small choices, such as the campaign opened last
    public object Choices() { lock (gate) try { return Json.Map(Json.Parse(File.ReadAllText(small, Encoding.UTF8))) ?? new Dictionary<string, object>(); } catch (Exception) { return new Dictionary<string, object>(); } }
    public void Choose(string key, object v) { lock (gate) { var m = (Dictionary<string, object>)Choices(); m[key] = v; Put(small, Encoding.UTF8.GetBytes(Json.Write(m))); } }
}
