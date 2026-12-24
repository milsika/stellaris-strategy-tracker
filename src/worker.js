let COLORS = {};
onmessage = async e => {
  const m = e.data;
  if (m.init) { Loc.setDict(m.dict); COLORS = m.colors; return; }
  if (m.add) { Loc.addDict(m.add); return; }
  try {
    postMessage({ id: m.id, step: '압축 푸는 중' }); const bytes = await Unzip.save(m.blob);
    postMessage({ id: m.id, step: '세이브 읽는 중' }); const sec = PdxParser.parseSections(bytes, Model.SECTIONS);
    if (!sec.galactic_object || !sec.country) throw new Error('은하 자료를 찾지 못했습니다');
    postMessage({ id: m.id, step: '정리하는 중' }); const snap = Model.build(sec, Loc, COLORS, m.name); if (LANG !== 'ko') snap.meta.lang = LANG;
    postMessage({ id: m.id, snap });
  } catch (err) { postMessage({ id: m.id, error: String((err && err.message) || err) }); }
};
