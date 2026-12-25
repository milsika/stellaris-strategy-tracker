// The one-page report: the map, the key numbers and what matters now for one empire, drawn on one canvas
// so that it can be saved as a picture, shared or printed. Everything is laid out on a sheet 2000 wide and 1414 high.
const Brief = (() => {
  const SANS = Lang.font, GOOD = '#86c7a4', RATIO = 1414 / 2000;
  // the lines of a text that fit a width, broken between words; past `max` lines the last one ends in an ellipsis
  function wrap(ctx, t, w, max = 2) {
    const out = []; let line = '';
    for (const word of String(t).split(/\s+/).filter(Boolean)) {
      const both = line ? line + ' ' + word : word; if (ctx.measureText(both).width <= w) { line = both; continue; }
      if (line) out.push(line); line = word;
      while (line.length > 1 && ctx.measureText(line).width > w) { let k = line.length - 1; while (k > 1 && ctx.measureText(line.slice(0, k)).width > w) k--; out.push(line.slice(0, k)); line = line.slice(k); }
    }
    if (line) out.push(line); if (out.length <= max) return out;
    let last = out[max - 1]; while (last.length > 1 && ctx.measureText(last + '…').width > w) last = last.slice(0, -1); return [...out.slice(0, max - 1), last + '…'];
  }
  // one line in a given room: a text too long for it is first set smaller, down to four fifths of its size, and only then cut short
  function fit(ctx, t, x, y, w) { const k = w / ctx.measureText(t).width; if (k >= 1) { ctx.fillText(t, x, y); return; } const f = ctx.font, m = /(\d+(?:\.\d+)?)px/.exec(f); if (m) ctx.font = f.replace(m[0], (+m[1] * Math.max(k * .99, .8)).toFixed(2) + 'px');
    let s = String(t); if (ctx.measureText(s).width > w) { while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1); s += '…'; } ctx.fillText(s, x, y); ctx.font = f; }

  // o: { snap, prev, id, pal, rivals (the countries a rank counts), ok (may this country be named), map(ctx, box), alerts [[level, text]], news [[level, text]], goals [text], ver, fog }
  function draw(canvas, o) {
    const s = o.snap, c = s.countries[o.id], W = canvas.width, H = canvas.height, u = W / 2000, ctx = canvas.getContext('2d'), INK = Render.INK, C = Render.compact, ko = Render.dateKo;
    const font = (px, wt = 500) => { ctx.font = `${wt} ${px * u}px ${SANS}`; }, ink = v => { ctx.fillStyle = v; }, nm = i => (s.countries[i] && (!o.ok || o.ok(i)) ? s.countries[i].name : '만나지 못한 나라');
    ink(INK.bg); ctx.fillRect(0, 0, W, H); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; if (!c) return;
    // ---- the head: whose report, of what day
    const sw = (o.pal[o.id] || {}).swatch || INK.brass; ink(sw); ctx.fillRect(48 * u, 50 * u, 12 * u, 62 * u);
    ink(INK.text); font(52, 700); fit(ctx, c.name, 78 * u, 100 * u, 1180 * u);
    ctx.textAlign = 'right'; ink(INK.brass); font(40, 700); ctx.fillText(ko(s.meta.date), 1952 * u, 82 * u); ink(INK.muted); font(20); ctx.fillText(String(s.meta.name || '').slice(0, 60), 1952 * u, 116 * u); ctx.textAlign = 'left';
    ctx.strokeStyle = INK.line; ctx.lineWidth = Math.max(1, u); ctx.beginPath(); ctx.moveTo(48 * u, 134 * u); ctx.lineTo(1952 * u, 134 * u); ctx.stroke();
    // ---- the map
    const box = { x: Math.round(48 * u), y: Math.round(150 * u), w: Math.round(1000 * u), h: Math.round(1000 * u) }; ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip(); if (o.map) o.map(ctx, box); ctx.restore(); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    // ---- six numbers, each with its rank and how it moved since the record before
    const was = o.prev && o.prev.countries[o.id], tiles = [['성계', x => x.systems], ['식민지', x => x.colonies], ['팝', x => x.pops], ['함대 전투력', x => x.mil], ['경제력', x => x.eco], ['기술력', x => x.tech]], tw = (1000 - 50) / 6;
    tiles.forEach(([label, f], i) => { const x = (48 + i * (tw + 10)) * u, y = 1170 * u, v = f(c) || 0; ink(INK.bg2); ctx.fillRect(x, y, tw * u, 186 * u); ink(INK.muted); font(19); fit(ctx, label, x + 14 * u, y + 34 * u, (tw - 28) * u); ink(INK.text); font(38, 700); fit(ctx, C(v), x + 14 * u, y + 86 * u, (tw - 28) * u);
      const rank = 1 + o.rivals.filter(r => r.id !== c.id && (f(r) || 0) > v).length, n = o.rivals.length + (o.rivals.some(r => r.id === c.id) ? 0 : 1); ink(INK.brass); font(19, 600); fit(ctx, `${rank}위 / ${n}개국`, x + 14 * u, y + 122 * u, (tw - 28) * u);
      if (was) { const d0 = v - (f(was) || 0), d = C(Math.abs(d0)) === '0' ? 0 : d0; ink(d > 0 ? GOOD : d < 0 ? INK.alert : INK.muted); font(18); fit(ctx, d ? `${d > 0 ? '+' : '-'}${C(Math.abs(d))}` : '변화 없음', x + 14 * u, y + 156 * u, (tw - 28) * u); } });
    // ---- the column on the right: sections one under another, each taking what room is left
    const X = 1096 * u, CW = 856 * u, END = 1356 * u; let y = 150 * u, left = 0;
    const head = (t, note) => { y += 30 * u; ink(INK.brass); font(25, 700); ctx.fillText(t, X, y); if (note) { const w = ctx.measureText(t).width; ink(INK.muted); font(18); fit(ctx, note, X + w + 14 * u, y, CW - w - 14 * u); } y += 12 * u; ctx.strokeStyle = INK.line; ctx.beginPath(); ctx.moveTo(X, y); ctx.lineTo(X + CW, y); ctx.stroke(); y += 8 * u; };
    const room = () => END - y - left * 96 * u; // what this section may use: the sections after it keep room for a heading and one line each
    // a list of [dot colour, text]: each wraps to two lines; stops when the room runs out and says how many are left
    const list = (l, cap, none, rows = 2) => { if (!l.length) { ink(INK.muted); font(20); y += 26 * u; fit(ctx, none, X, y, CW); y += 10 * u; return; } let k = 0; font(20);
      for (; k < l.length && k < cap; k++) { const [dot, t] = l[k], lines = wrap(ctx, t, CW - 26 * u, rows), h = lines.length * 28 * u + 8 * u; if (k && h + (k < l.length - 1 ? 26 * u : 0) > room()) break; ink(dot); ctx.beginPath(); ctx.arc(X + 8 * u, y + 20 * u, 5 * u, 0, 6.2832); ctx.fill(); ink(INK.text); lines.forEach((q, i) => ctx.fillText(q, X + 26 * u, y + 26 * u + i * 28 * u)); y += h; }
      if (k < l.length) { ink(INK.muted); font(18); y += 22 * u; ctx.fillText(`외 ${l.length - k}건`, X + 26 * u, y); y += 6 * u; } };
    const mark = lv => (lv >= 2 ? INK.alert : lv === 1 ? INK.brass : INK.muted);
    const mineWars = s.wars.filter(w => w.att.includes(o.id) || w.def.includes(o.id)), grow = typeof Expand !== 'undefined' ? growth(s, o.id) : [];
    const plan = [['money', !!c.econ], ['war', true], ['todo', true], ['news', !!o.prev], ['grow', grow.length > 0], ['goal', (o.goals || []).length > 0]].filter(q => q[1]).map(q => q[0]);
    plan.forEach((sec, i) => { left = plan.length - 1 - i; if (room() < 70 * u) return;
      if (sec === 'money') { const e = c.econ, keys = Budget.resources(s, c).slice(0, 12), half = Math.ceil(keys.length / 2), cw = (CW - 40 * u) / 2; head('자원', '비축과 한 달 수지');
        keys.forEach((k, j) => { const x = X + (j >= half ? cw + 40 * u : 0), yy = y + (j % half + 1) * 30 * u - 6 * u, n = e.net[k] || 0; ink(INK.muted); font(20); fit(ctx, Budget.resName(s, k), x, yy, cw * .46); ctx.textAlign = 'right'; ink(INK.text); ctx.fillText(C(e.stock[k] || 0), x + cw * .72, yy); ink(n > 0 ? GOOD : n < 0 ? INK.alert : INK.muted); font(20, 600); ctx.fillText(`${n > 0 ? '+' : n < 0 ? '-' : ''}${Math.abs(n) < 100 ? Math.round(Math.abs(n) * 10) / 10 : C(Math.abs(n))}`, x + cw, yy); ctx.textAlign = 'left'; }); y += half * 30 * u + 6 * u; }
      if (sec === 'war') { head('전쟁', mineWars.length ? `${mineWars.length}건` : ''); list(mineWars.map(w => { const me = w.att.includes(o.id) ? 1 : -1, t = typeof Fights !== 'undefined' && (w.bt || []).length ? Fights.tally(w) : null, us = me > 0 ? 'a' : 'd', them = me > 0 ? 'd' : 'a', foes = [...new Set((me > 0 ? w.def : w.att).map(nm))];
        return [INK.alert, `${w.name}: ${me > 0 ? '공격 측' : '방어 측'}으로 참전, 상대 ${foes.slice(0, 3).join(', ')}${foes.length > 3 ? ` 외 ${foes.length - 3}개국` : ''}. 전쟁 피로도 우리 ${Math.round((me > 0 ? w.aEx : w.dEx) * 100)}%, 상대 ${Math.round((me > 0 ? w.dEx : w.aEx) * 100)}%${t ? `. 전투 ${t.n}회 가운데 우리 편 ${t[us].win}승, 잃은 함선 우리 편 ${t[us].ships}척, 상대편 ${t[them].ships}척` : ''}`]; }), 3, '지금은 전쟁이 없습니다.', 3); }
      if (sec === 'todo') { const l = (o.alerts || []).filter(q => q[0] > 0); head('지금 챙길 일', l.length ? `급한 일 ${l.filter(q => q[0] >= 2).length}건, 살펴볼 일 ${l.filter(q => q[0] === 1).length}건` : ''); list(l.map(([lv, t]) => [mark(lv), t]), 6, '급하거나 살펴볼 일이 없습니다.'); }
      if (sec === 'news') { head('달라진 점', `${ko(o.prev.meta.date)} 기록과 비교`); list((o.news || []).map(([lv, t]) => [mark(lv), t]), 6, '눈에 띄는 변화가 없습니다.'); }
      if (sec === 'grow') { head('확장과 요충지'); list(grow.map(t => [INK.muted, t]), 3, ''); }
      if (sec === 'goal') { head('내 목표'); list(o.goals.map(t => [INK.brass, t]), 4, ''); } });
    // ---- the foot
    ink(INK.muted); font(17); ctx.fillText(`스텔라리스 전략 분석기${o.ver ? ' ' + o.ver : ''}`, 48 * u, 1392 * u); ctx.textAlign = 'right'; ctx.fillText(o.fog ? '순위는 만난 제국만 셉니다. "우리"는 이 보고서의 나라를 뜻합니다.' : '"우리"는 이 보고서의 나라를 뜻합니다.', 1952 * u, 1392 * u); ctx.textAlign = 'left';
  }
  // up to three lines on where to grow and what to hold
  function growth(s, id) {
    const out = []; if (Expand.has(s)) { const l = Expand.sites(s, id); if (l.length) out.push(`개척할 수 있는 빈 행성 ${l.length}곳: ${l.slice(0, 3).map(q => `${q.p.n}(${q.y.n} 성계, 추정 적합도 ${q.h === null ? '모름' : q.h + '%'})`).join(', ')}`); }
    const cl = Expand.claims(s, id); if (cl.length) out.push(`국경 가까이의 주인 없는 성계 ${cl.length}곳. 값진 곳: ${cl.slice(0, 4).map(q => q.y.n).join(', ')}`);
    const ck = Expand.chokes(s, id), key = (ck.border || []).filter(q => q.behind || q.only.length), weak = key.filter(q => !q.y.sb || q.y.sb === 'outpost'); if (key.length) out.push(`국경 길목 ${key.length}곳${weak.length ? ` 가운데 기지가 없거나 전초 기지뿐인 곳 ${weak.length}곳: ${weak.slice(0, 4).map(q => q.y.n).join(', ')}` : ', 모두 기지를 올려 둠'}`);
    return out;
  }
  return { draw, wrap, RATIO };
})();
if (typeof module !== 'undefined') module.exports = Brief;
