// Where a species can live, from what the game's own files say. The table comes from build_hab.py.
const Hab = (() => {
  let TB = { pref: {}, tol: {}, cls: {} };
  const setTable = t => { TB = t || TB; };
  const can = k => !!TB.cls[k]; // can a world of this class be settled at all?
  // from a species' trait keys: [its preference trait in short, percent its other traits add on every world]
  function read(traits) { let pf = '', tol = 0; for (const t of traits) { if (TB.pref[t] && !pf) pf = t.replace(/^trait_/, '').replace(/_preference$/, ''); if (TB.tol[t]) tol += TB.tol[t]; } return [pf, tol]; }
  const known = pf => !!TB.pref['trait_' + pf + '_preference'];
  // percent before technology, edicts and whatever is special about one planet; null when nothing is known
  function base(pf, tol, cls) { const p = TB.pref['trait_' + pf + '_preference'], c = TB.cls[cls]; if (!c || (!p && !c[0])) return null; return Math.max(0, Math.min(100, ((p && p[cls]) || 0) + c[0] + (tol || 0))); }
  return { setTable, can, read, known, base };
})();
if (typeof module !== 'undefined') module.exports = Hab;
