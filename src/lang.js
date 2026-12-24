// Changing the language opens the page again with the other set of texts. LANG, VERSION and BUILT are written in front of this by the build.
const Lang = {
  month: m => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] || m, count: (n, one, many) => `${n} ${String(n) === '1' ? one : many}`, // English only
  async set(l) { if (l === LANG) return; try { localStorage.setItem('lang', l); } catch (e) { /* storage switched off */ } if (window.host && window.host.setLang) try { await window.host.setLang(l); } catch (e) { /* keep going: the page itself can still change */ } const u = new URL(location.href); u.searchParams.set('lang', l); location.replace(u); } };
