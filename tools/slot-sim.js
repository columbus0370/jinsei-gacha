// 育成スロットの自動プレイでバランスを確認する
// 使い方: node tools/slot-sim.js slot/owarai 5000
//         node tools/slot-sim.js slot/juken 5000        （志望校★1〜★5を順に）
'use strict';
const path = require('path');
const { Engine, seeded } = require('../slot/engine/core.js');

const dir = process.argv[2] || 'slot/owarai';
const N = Number(process.argv[3] || 3000);
const sc = require(path.resolve(dir, 'scenario.js'));
const eng = new Engine(sc);

function play(rng, pickSetup, retry, strat) {
  const s = eng.create(rng);
  const opts = eng.setupOptions(s, rng);
  eng.applySetup(s, pickSetup(opts));
  let guard = 0;
  while (!s.ended && guard++ < 200) {
    if (s.pending && s.pending.source === 'submit') { eng.submit(s, (strat || STRATS.random).apply(s, rng), rng); continue; }
    if (s.pending) {
      const n = s.pending.options.length;
      const idx = s.pending.source === 'judge' ? (retry && n > 1 ? 0 : n - 1) : Math.floor(rng() * n);
      eng.choose(s, idx, rng);
      continue;
    }
    eng.step(s, rng, sc.actions && s.phase === 'main' ? (strat || STRATS.random).act(s, sc.actions(s, eng), rng) : undefined);
  }
  if (!s.ended) throw new Error('did not finish');
  return s;
}

// 受験スロットの遊び方ごとの自動プレイ（選び方で差が出るかを見る）
const safe2 = (s) => { const t = sc._schools.find((x) => x.id === s.ext.target); return [t.id].concat(sc._schools.filter((x) => x.star < t.star).slice(-2).map((x) => x.id)); };
// 出願の全組み合わせから、第一志望の合格率を最優先・その次に全体の合格率で選ぶ
function bestApply(s) {
  const t = s.ext.target, o = sc._schools.map((x) => x.id).filter((x) => x !== t);
  const sets = [[t]]; o.forEach((a, i) => { sets.push([t, a]); o.slice(i + 1).forEach((b) => sets.push([t, a, b])); });
  const val = (ids) => { const p = sc.examPlan(s, eng, ids); return p.find((x) => x.first).p * 3 + 1 - p.reduce((m, x) => m * (1 - x.p), 1); };
  return sets.sort((a, b) => val(b) - val(a))[0];
}
const slot = (i) => (s, a) => a[i].id;
const STRATS = {
  random: { name: '適当に選ぶ', act: (s, a, r) => a[Math.floor(r() * 3)].id, apply: safe2 },
  steady: { name: '堅実だけ', act: slot(0), apply: safe2 },
  attack: { name: '攻めだけ', act: slot(1), apply: safe2 },
  rest: { name: '回復だけ', act: slot(2), apply: safe2 },
  normal: { name: 'ふつうの人', act: (s, a, r) => (s.ext.stamina < 38 ? a[2].id : a[r() < 0.5 ? 0 : 1].id), apply: safe2 },
  smart: { name: '上手な人', act: (s, a) => {
    const last = eng.totalTurns(s) - s.turn;
    if (last === 1 && s.ext.stamina < 65) return a[2].id;
    if (s.ext.stamina + a[1].cost >= 35) return a[1].id;
    return s.ext.stamina + a[0].cost >= 45 ? a[0].id : a[2].id;
  }, apply: bestApply },
};

const pct = (a, b) => (b ? ((a / b) * 100).toFixed(1) + '%' : '-');
function tally(list, f) { const m = {}; list.forEach((x) => { const k = f(x); m[k] = (m[k] || 0) + 1; }); return m; }
function show(title, m, n) {
  console.log('  ' + title);
  Object.keys(m).sort((a, b) => m[b] - m[a]).forEach((k) => console.log('    ' + k.padEnd(14) + String(m[k]).padStart(6) + '  ' + pct(m[k], n)));
}

const rng = seeded(12345);
if (sc.id === 'owarai') {
  // 遊び方ごとの差。safe=イベントは堅実、bold=賭ける
  const ev = { bold: () => 0, safe: () => 1, rnd: (r) => Math.floor(r() * 2) };
  const plays = {
    '適当に選ぶ': [(s, r) => Math.floor(r() * 3), ev.rnd], '人気だけ': [() => 0, ev.rnd], '芸だけ': [() => 1, ev.safe], '勝負だけ': [() => 2, ev.bold],
    '人気＋賭け': [() => 0, ev.bold], '前半は芸・後半は人気': [(s) => (s.turn < 8 ? 1 : 0), ev.bold],
  };
  Object.keys(plays).forEach((k) => {
    const [act, pick] = plays[k];
    let su = 0, bz = 0; const fin = [];
    for (let i = 0; i < N; i++) {
      const s = eng.create(rng); eng.applySetup(s, eng.setupOptions(s, rng)[0]);
      while (!s.ended) { if (s.pending) eng.choose(s, pick(rng), rng); else eng.step(s, rng, s.phase === 'main' ? sc.actions(s)[act(s, rng)].id : undefined); }
      su += (s.ext.surprises || []).length; bz += s.log.filter((e) => e.tag === 'BREAKTHROUGH').length;
      if (s.ext.finalist) fin.push(s);
    }
    const c = tally(fin, (s) => s.result.key), t = fin.map((s) => s.ext.judgeTotal).sort((a, b) => a - b);
    console.log(k + '  決勝' + pct(fin.length, N) + ' 決勝時の芸' + t[t.length >> 1] + ' イベント' + (su / N).toFixed(1) + '回 バズ' + (bz / N).toFixed(1) + '回  決勝組: ' + ['final', 'last', 'champ', 'regular', 'crown', 'golden'].map((x) => x + pct(c[x] || 0, fin.length)).join(' '));
  });
  const games = Array.from({ length: N }, () => play(rng, (o) => o[0]));
  console.log('芸人スロット ' + N + '組');
  show('最高ランク(段位)', tally(games, (s) => eng.rank(s.peakPt).tierName), N);
  const fin = games.filter((s) => s.ext.finalist);
  console.log('  決勝進出 ' + pct(fin.length, N));
  show('エンディング', tally(games, (s) => s.result.key), N);
  const total20 = games.map((s) => s.log.filter((e) => e.kind !== 'stage').length);
  const statsAtJudge = fin.map((s) => s.log.find((e) => e.kind === 'judge')).length;
  console.log('  決勝進出者の後半: ' + JSON.stringify(tally(fin, (s) => s.result.key)));
  const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  console.log('  平均の芸の総合(終了時) ' + avg(games.map((s) => eng.totalStats(s))) + ' / 決勝進出者 ' + avg(fin.map((s) => eng.totalStats(s))));
  console.log('  バズった(飛び級)を1回以上 ' + pct(games.filter((s) => s.log.some((e) => e.tag === 'BREAKTHROUGH')).length, N));
  console.log('  後半の平均ターン ' + avg(fin.map((s) => s.log.filter((e) => e.kind === 'stage').length)));
  void total20; void statsAtJudge;
} else {
  const schools = sc._schools;
  console.log('合格スロット ' + N + '人 × 志望校5種');
  Object.keys(STRATS).forEach((k) => {
    const row = schools.map((sch) => {
      const g = Array.from({ length: N }, () => play(rng, (o) => o.find((x) => x.id === sch.id), true, STRATS[k]));
      return '★' + sch.star + ' ' + pct(g.filter((s) => s.ext.exams[0].results.find((r) => r.first).passed).length, N) + '/' + pct(g.filter((s) => s.ext.passed).length, N);
    });
    const g = Array.from({ length: N }, () => play(rng, (o) => o[2], false, STRATS[k]));
    const avg = (f) => (g.reduce((a, s) => a + f(s), 0) / N).toFixed(1);
    console.log(STRATS[k].name + '  現役/浪人込み  ' + row.join('  ') + '  偏差値' + avg((s) => sc._dev(s.pt)) + ' 体調不良' + avg((s) => s.ext.sick) + '回');
  });
  if (process.argv[4] !== 'full') return;
  schools.forEach((sch) => {
    const games = Array.from({ length: N }, () => play(rng, (o) => o.find((x) => x.id === sch.id), true));
    const genekiPass = games.filter((s) => s.ext.exams[0].results.find((r) => r.first).passed).length;
    const firstPass = games.filter((s) => s.ext.passed).length;
    const devs = games.map((s) => sc._dev(s.ext.exams[0] ? s.peakPt : 0));
    const avgDev = (devs.reduce((a, b) => a + b, 0) / N).toFixed(1);
    const j = tally(games, (s) => s.ext.judges[19]);
    console.log('★' + sch.star + ' ' + sch.name + '（ライン' + sch.line + '）: 現役合格 ' + pct(genekiPass, N) + ' / 浪人込み ' + pct(firstPass, N) + ' / 平均最高偏差値 ' + avgDev + ' / 高3最後の判定 ' + JSON.stringify(j));
    show('エンディング', tally(games, (s) => s.result.key), N);
  });
  const g0 = Array.from({ length: N }, () => play(rng, (o) => o[2]));
  const d = g0.map((s) => sc._dev(s.pt)).sort((a, b) => a - b);
  console.log('高3最後の偏差値（★3・現役のみ）: 10%=' + d[Math.floor(N * 0.1)] + ' 50%=' + d[Math.floor(N * 0.5)] + ' 90%=' + d[Math.floor(N * 0.9)] + ' 99%=' + d[Math.floor(N * 0.99)]);
}
if (sc.id === 'owarai') {
  const g = Array.from({ length: N }, () => play(seeded(99 + Math.floor(Math.random() * 1e6)), (o) => o[0])).filter((s) => s.ext.finalist);
  const t = g.map((s) => s.ext.judgeTotal).sort((a, b) => a - b);
  console.log('  決勝進出時の芸の総合: 10%=' + t[Math.floor(t.length * 0.1)] + ' 50%=' + t[Math.floor(t.length * 0.5)] + ' 90%=' + t[Math.floor(t.length * 0.9)]);
}
