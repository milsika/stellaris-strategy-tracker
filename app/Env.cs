// Where things are on this computer. The checks replace these folders with their own.
using System; using System.Collections.Generic; using System.IO;

sealed class Env {
    public static readonly bool Windows = Path.DirectorySeparatorChar == '\\';
    public string Documents, Home, Data; // Data: settings and records of this program
    public string Old; public bool KeepOld; // folder of version 0.5 and older, which kept its records inside a browser database
    public string Lang = "ko"; // the language of this computer as the system names it ("de-DE"), for the first start
    public string Kind, Fetch; // which of the downloads this program is ("windows", "linux-x64", ...), null: never look for a newer version; the folder a newer version is fetched into
    public List<string> Steam = new List<string>();
    public List<string> Games = new List<string>(); // where other shops say the game is: GOG, Epic, the Microsoft Store, the list of installed programs
}
