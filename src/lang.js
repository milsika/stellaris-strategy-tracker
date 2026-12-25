// Changing the language opens the page again with the other set of texts. LANG, LANGS, LM, VERSION and BUILT are written in front of this by the build:
// LANGS lists the languages the page comes in, LM is what lang/langs.json says about this one.
const Lang = {
  html: LM.html, since: LM.since || '', font: LM.font, faces: LM.faces, wide: !!LM.wide, myriad: LM.myriad || null, tok: LM.tok, sheet: LM.sheet, colon: LM.colon || ': ', aside: t => (t ? (LM.html === 'ko' ? `(${t})` : LM.wide ? `\uFF08${t}\uFF09` : ` (${t})`) : ''), // aside: a remark in brackets behind a name, colon: what stands between a name and what is said about it, where the two are joined outside a translated text
  month: m => (LM.months || [])[m - 1] || m,
  // a number with its noun in the form the language uses for that number: "1 fleet", "3 fleets". A number that is written out ("1,204", "3.5K") counts as what it reads
  count(n, ...f) { if (f.length < 2) return `${n} ${f[0]}`; const v = typeof n === 'number' ? n : /^-?[\d,]+(\.\d+)?$/.test(String(n)) ? Number(String(n).replace(/,/g, '')) : NaN; let c = 'many'; if (isFinite(v)) try { c = (Lang.rule || (Lang.rule = new Intl.PluralRules(LM.html))).select(v); } catch (e) { c = v === 1 ? 'one' : 'many'; }
    return `${n} ${f.length === 2 ? f[c === 'one' ? 0 : 1] : f[c === 'one' ? 0 : c === 'many' ? 2 : c === 'few' || isFinite(v) ? 1 : 2]}`; },
  async set(l) { if (l === LANG) return; try { localStorage.setItem('lang', l); } catch (e) { /* storage switched off */ } if (window.host && window.host.setLang) try { await window.host.setLang(l); } catch (e) { /* keep going: the page itself can still change */ } const u = new URL(location.href); u.searchParams.set('lang', l); location.replace(u); } };
