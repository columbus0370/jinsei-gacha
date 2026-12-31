// リフローの難問100（mini/reflow/hard.js）を作る。公開後に作り直すと、遊んだ人の記録と問題がずれるので注意
// 使い方: node tools/make-reflow-hard.js → node tools/reflow-sim.js で確認
'use strict';
const fs = require('fs');
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const R = require('../mini/reflow/logic.js');

// 25問ずつの4段階。noGreedy: 1=上の段から順に消すだけでは解けない 2=下からでも解けない
const base = { C: 4, allColors: true, open: 0.25, want: 8, maxAtt: 400 };
const TIERS = [
  { ...base, N: 28, K: 4, Ws: [3, 4, 5, 6], Wstar: [4, 5, 6], locks: 2, noGreedy: 1 },
  { ...base, N: 32, K: 4, Ws: [3, 4, 5, 6], Wstar: [4, 5, 6], locks: 2, noGreedy: 2 },
  { ...base, N: 36, K: 5, Ws: [4, 5, 6, 7], Wstar: [4, 5, 6, 7], locks: 3, noGreedy: 2 },
  { ...base, N: 41, K: 6, Ws: [4, 5, 6, 7], Wstar: [5, 6, 7], locks: 3, noGreedy: 2 },
];

if (!isMainThread) { // 1段ずつ別のスレッドで作る
  const t = workerData, list = [], seen = new Set();
  for (let i = 0; list.length < 25; i++) {
    let P; try { P = R.genPuzzle(`reflow-hard2|${t}|${i}`, TIERS[t], true); } catch (e) { continue; } // 条件に合う問題が出ない種は飛ばす
    if (seen.has(P.seq.join(''))) continue;
    seen.add(P.seq.join('')); list.push([P.clean, R.pack(P)]);
  }
  list.sort((a, b) => b[0] - a[0]); // 同じ段の中は、手がかり（乱れのない部分）が長い順
  parentPort.postMessage(list.map((x) => x[1]));
} else {
  Promise.all(TIERS.map((_, t) => new Promise((ok, ng) => new Worker(__filename, { workerData: t }).on('message', ok).on('error', ng)))).then((r) => {
    const out = r.flat();
    if (new Set(out).size !== 100) throw new Error('重複あり');
    fs.writeFileSync(path.join(__dirname, '../mini/reflow/hard.js'),
      '/* リフロー 難問100。tools/make-reflow-hard.js で作った。1行の書式は logic.js の unpack */\nvar REFLOW_HARD = [\n' +
      out.map((s) => `  '${s}'`).join(',\n') + '\n];\nif (typeof module !== \'undefined\') module.exports = REFLOW_HARD;\n');
    console.log('書き出し: mini/reflow/hard.js（' + out.length + '問）');
  });
}
