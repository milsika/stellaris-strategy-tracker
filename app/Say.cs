// The few texts Windows itself shows, in the language chosen in the settings.
static class Say {
    public static readonly string[] Built = { "ko", "en" }; // the languages the page comes in
    public static volatile string Lang = "ko"; public static string It(string ko, string en) { return Lang == "ko" ? ko : en; } public static string Caption { get { return It("스텔라리스 전략 분석기", "Stellaris Strategy Tracker"); } }
    public static string Pick(string two) { return System.Array.IndexOf(Built, two) >= 0 ? two : "en"; } // any other language starts in English
}
