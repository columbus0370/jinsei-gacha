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

function play(rng, pickSetup, retry) {
  const s = eng.create(rng);
  const opts = eng.setupOptions(s, rng);
  eng.applySetup(s, pickSetup(opts));
  let guard = 0;
  while (!s.ended && guard++ < 200) {
    if (s.pending) {
      const n = s.pending.options.length;
      const idx = s.pending.source === 'judge' ? (retry && n > 1 ? 0 : n - 1) : Math.floor(rng() * n);
      eng.choose(s, idx, rng);
      continue;
    }
    eng.step(s, rng);
  }
  if (!s.ended) throw new Error('did not finish');
  return s;
}

const pct = (a, b) => (b ? ((a / b) * 100).toFixed(1) + '%' : '-');
function tally(list, f) { const m = {}; list.forEach((x) => { const k = f(x); m[k] = (m[k] || 0) + 1; }); return m; }
function show(title, m, n) {
  console.log('  ' + title);
  Object.keys(m).sort((a, b) => m[b] - m[a]).forEach((k) => console.log('    ' + k.padEnd(14) + String(m[k]).padStart(6) + '  ' + pct(m[k], n)));
}

const rng = seeded(12345);
if (sc.id === 'owarai') {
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
  schools.forEach((sch) => {
    const games = Array.from({ length: N }, () => play(rng, (o) => o.find((x) => x.id === sch.id), true));
    const genekiPass = games.filter((s) => s.ext.exams[0].results.slice(-1)[0].passed).length;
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
