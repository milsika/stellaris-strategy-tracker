using System; using System.Collections.Generic; using System.Globalization; using System.IO; using System.Linq; using System.Threading; using System.Windows.Forms; using Microsoft.Win32;

static class Program {
    const string Name = "Stellaris Strategy Tracker", Was = "Save Atlas"; // Was: the name of the folders up to version 1.6
    // --check <folder>: opens, tries its own functions on the saves of this computer, writes what happened into the folder and closes. Everything it keeps goes into that folder.
    [STAThread] static int Main(string[] args) {
        int k = Array.IndexOf(args, "--check"); var check = k >= 0 && k + 1 < args.Length ? new Check(Path.GetFullPath(args[k + 1])) : null; bool first; using (new Mutex(true, check == null ? "Local\\StellarisStrategyTracker" : "Local\\StellarisStrategyTracker.Check", out first)) {
            if (!first) { Native.AllowSetForegroundWindow(-1); Native.PostMessage((IntPtr)0xffff, Native.ShowMe, IntPtr.Zero, IntPtr.Zero); return 0; } // already open: bring it to the front
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Func<Environment.SpecialFolder, string> at = Environment.GetFolderPath;
            var env = new Env { Documents = at(Environment.SpecialFolder.MyDocuments), Home = at(Environment.SpecialFolder.UserProfile), Data = Path.Combine(at(Environment.SpecialFolder.ApplicationData), Name), Old = Path.Combine(at(Environment.SpecialFolder.ApplicationData), Was), Lang = CultureInfo.CurrentUICulture.Name }; var web = Path.Combine(at(Environment.SpecialFolder.LocalApplicationData), Name, "WebView2");
            try { using (var r = Registry.CurrentUser.OpenSubKey("Software\\Valve\\Steam")) if (r != null) env.Steam.Add(r.GetValue("SteamPath") as string); } catch (Exception) { /* no Steam */ } var pf = at(Environment.SpecialFolder.ProgramFilesX86); if (pf != "") env.Steam.Add(Path.Combine(pf, "Steam")); env.Games.AddRange(Shops());
            if (check != null) { env.Data = check.Data; env.KeepOld = true; web = check.Web; } else { Carry.Bring(env.Old, env.Data); env.Kind = "windows"; env.Fetch = Path.Combine(at(Environment.SpecialFolder.LocalApplicationData), Name, "update"); }
            int told = 0; Action<Exception, bool> fail = (x, fatal) => { Trouble.Note(env, x, fatal); if (check != null) { check.Log("error", Trouble.Scrub(Convert.ToString(x), env.Home)); return; } if (Interlocked.Increment(ref told) > 1) return; // one message is enough
                MessageBox.Show(Say.It("예상하지 못한 문제가 생겼습니다. 쌓아 둔 기록은 그대로 있습니다.\n\n화면이 이상하면 프로그램을 다시 켜 주세요. 무슨 일이 있었는지는 환경 설정의 [버전 정보]에 있는 [문제 보고용 파일 저장]으로 꺼낼 수 있습니다.", "Something unexpected went wrong. Your records are safe.\n\nIf the window looks wrong, please start the program again. What happened can be saved with [Save a file for a problem report] under [Version] in the settings."), Say.Caption, MessageBoxButtons.OK, MessageBoxIcon.Warning); };
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException); Application.ThreadException += (s, e) => fail(e.Exception, false); AppDomain.CurrentDomain.UnhandledException += (s, e) => fail(e.ExceptionObject as Exception, true);
            Application.Run(new MainForm(env, web, check)); return 0;
        }
    }

    // Where a shop other than Steam, or the list of installed programs, says the game is. Only the places are collected here; nothing on a drive is touched yet.
    static List<string> Shops() {
        var l = new List<string>(); Func<string, bool> it = n => (n ?? "").IndexOf("Stellaris", StringComparison.OrdinalIgnoreCase) >= 0 && (n ?? "").IndexOf("Tracker", StringComparison.OrdinalIgnoreCase) < 0;
        foreach (var view in new[] { RegistryView.Registry32, RegistryView.Registry64 }) foreach (var hive in new[] { RegistryHive.LocalMachine, RegistryHive.CurrentUser }) try {
            using (var b = RegistryKey.OpenBaseKey(hive, view)) {
                using (var g = b.OpenSubKey("SOFTWARE\\GOG.com\\Games")) if (g != null) foreach (var n in g.GetSubKeyNames()) using (var one = g.OpenSubKey(n)) if (one != null && it(one.GetValue("gameName") as string)) l.Add(one.GetValue("path") as string);
                using (var u = b.OpenSubKey("SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall")) if (u != null) foreach (var n in u.GetSubKeyNames()) using (var one = u.OpenSubKey(n)) if (one != null && (one.GetValue("DisplayName") as string ?? "").Trim().Equals("Stellaris", StringComparison.OrdinalIgnoreCase)) l.Add(one.GetValue("InstallLocation") as string);
            }
        } catch (Exception) { /* a key this user may not read */ }
        try { var d = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "Epic", "EpicGamesLauncher", "Data", "Manifests"); if (Directory.Exists(d)) foreach (var f in Directory.GetFiles(d, "*.item")) try { var m = Json.Parse(File.ReadAllText(f)); if (it(Json.Str(m, "DisplayName"))) l.Add(Json.Str(m, "InstallLocation")); } catch (Exception) { /* not a list of this kind */ } } catch (Exception) { /* no Epic launcher */ }
        try { foreach (var d in DriveInfo.GetDrives()) if (d.DriveType == DriveType.Fixed) l.Add(Path.Combine(d.Name, "XboxGames", "Stellaris", "Content")); } catch (Exception) { /* drives cannot be listed */ }
        return l.Where(p => !string.IsNullOrWhiteSpace(p)).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
    }
}
