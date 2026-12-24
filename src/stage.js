// Where a game stands against its own set-up: the mid game, the end game and the victory year, and how hard it was made. All of it is in the save's galaxy block.
const Stage = (() => {
  const START = 2200; // every game opens on 2200.01.01; the save keeps the three years as years after that
  const DIFF = { civilian: '민간인', cadet: '생도', ensign: '소위', captain: '대령', commodore: '준장', admiral: '제독', grand_admiral: '대제독' };
  const AGGR = { low: '낮음', normal: '보통', high: '높음' }, SCALE = { scaling_off: '끄기', scaling_mid: '중반', scaling_late: '종반' };
  const CRISIS = { any: '무작위', all: '모두', prethoryn: '프레소린 스컬지', unbidden: '타 차원의 침공자', contingency: '컨틴전시', synth_queen: '합성체 여왕', cetana: '합성체 여왕' };
  const PHASE = { early: '초반', mid: '중반', late: '종반', over: '승리 연도 뒤' };
  const has = s => !!(s && s.meta && s.meta.galaxy && s.meta.galaxy.end > 0 && s.meta.galaxy.mid >= 0);
  const ymd = d => String(d).split('.').map(Number);
  const gone = d => { const [y, m] = ymd(d); return (y - START) * 12 + ((m || 1) - 1); }; // whole months since the start
  const left = (d, year) => { const [y, m, day] = ymd(d); return (year - y) * 12 - ((m || 1) - 1) - ((day || 1) > 1 ? 1 : 0); }; // whole months until that year opens
  const span = m => { const y = Math.floor(m / 12), r = m % 12; return y ? (r ? `${y}년 ${r}개월` : `${y}년`) : `${r}개월`; };
  const times = v => `${+(+v).toFixed(2)}배`;
  function of(s) {
    if (!has(s)) return null; const g = s.meta.galaxy, mid = START + g.mid, end = START + g.end, win = g.win > g.end ? START + g.win : null, d = s.meta.date, to = y => left(d, y);
    const phase = win && to(win) <= 0 ? 'over' : to(end) <= 0 ? 'late' : to(mid) <= 0 ? 'mid' : 'early';
    return { start: START, mid, end, win, phase, name: PHASE[phase], gone: gone(d), toMid: to(mid), toEnd: to(end), toWin: win ? to(win) : null, diff: DIFF[g.diff] || g.diff || '', aggr: AGGR[g.aggr] || g.aggr || '', crises: g.crises, scale: SCALE[g.scale] || '', tech: g.tech || 1, trad: g.trad || 1, iron: !!g.iron, crisis: g.crisis ? CRISIS[g.crisis] || g.crisis : '' };
  }
  // how the game was set up, in the game's own words; the crisis type only when the player asked to see it
  function rules(t, spoil) {
    const l = []; if (t.diff) l.push(`난이도 ${t.diff}`); if (t.aggr) l.push(`AI 호전성 ${t.aggr}`); l.push(t.crises > 0 ? `위기 강도 ${times(t.crises)}` : '위기 끔'); if (t.scale) l.push(`비례 난이도 ${t.scale}`);
    if (t.tech !== 1) l.push(`기술 비용 ${times(t.tech)}`); if (t.trad !== 1) l.push(`전통 비용 ${times(t.trad)}`); if (t.iron) l.push('철인 모드'); if (spoil && t.crisis && t.crises > 0) l.push(`위기 유형 ${t.crisis}`); return l;
  }
  function when(t) { // one sentence on where the game stands
    const win = t.win ? `승리 연도는 ${t.win}년입니다.` : '';
    if (t.phase === 'early') return `지금은 초반입니다. 중반 게임은 ${t.mid}년에 시작하고 ${span(t.toMid)} 남았습니다. 종반 게임은 ${t.end}년에 시작합니다. ${win}`.trim();
    if (t.phase === 'mid') return `지금은 중반입니다(${t.mid}년부터). 종반 게임은 ${t.end}년에 시작하고 ${span(t.toEnd)} 남았습니다. ${win}`.trim();
    if (t.phase === 'late') return `지금은 종반입니다(${t.end}년부터).${t.win ? ` 승리 연도 ${t.win}년까지 ${span(t.toWin)} 남았습니다.` : ''}`;
    return `지금은 종반이고, 승리 연도 ${t.win}년이 지났습니다.`;
  }
  const lines = (s, spoil) => { const t = of(s); return t ? [`- 게임 단계: ${when(t)}`, `- 게임 설정: ${rules(t, spoil).join(', ')}`] : []; };
  return { has, of, rules, when, lines, span, START };
})();
if (typeof module !== 'undefined') module.exports = Stage;
