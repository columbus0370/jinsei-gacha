// リフローの問題の確認。生成の判定（logic.js の solveAll）には頼らず、消し方を全部たどって答えの数を数える
// 使い方: node tools/reflow-sim.js [日数=365] [開始日=2027-01-01]   毎日の問題
//         node tools/reflow-sim.js hard                            難問100
'use strict';
const R = require('../mini/reflow/logic.js');
const onlyHard = process.argv[2] === 'hard', days = onlyHard ? 0 : +(process.argv[2] || 365), from = process.argv[3] || '2027-01-01';

// 左から順に「残す／消す」を試す。残すタイルは W 枚前に残したタイルと同じ色でなければならない
function answers(P) {
  const found = new Set();
  for (const W of P.Ws) {
    const kept = [];
    (function rec(i, del) {
      if (del > P.K) return;
      if (i === P.N) { if (del === P.K && R.isClear(kept, W)) found.add(W + ':' + kept.join('')); return; }
      if (kept.length < W || kept[kept.length - W] === P.seq[i]) { kept.push(P.seq[i]); rec(i + 1, del); kept.pop(); }
      if (!P.locks[i]) rec(i + 1, del + 1);
    })(0, 0);
  }
  return found.size;
}
let bad = 0;
const check = (P, name) => {
  const n = answers(P), left = P.seq.filter((_, i) => !P.solution.del.includes(i));
  if (n !== 1 || P.solution.del.length !== P.K || P.solution.del.some((i) => P.locks[i]) || !R.isClear(left, P.solution.W)) { bad++; console.log('NG', name, '答えの数', n); }
};

const L = R.LEVELS.map(() => ({ shown: 0, top: 0, rect: 0, W: {}, last: {}, gap: Infinity, dup: 0, N: new Set() })), ms = [];
for (let d = 0; d < days; d++) {
  const date = new Date(Date.parse(from) + d * 864e5).toISOString().slice(0, 10), t = performance.now(), set = R.genSet(date);
  ms.push(performance.now() - t);
  set.forEach((P, i) => {
    check(P, date + ' Q' + (i + 1));
    const s = L[i], h = R.pack(P);
    s.N.add(P.N); s.W[P.solution.W] = (s.W[P.solution.W] || 0) + 1;
    if (P.displayW === P.solution.W) s.shown++;
    if ((P.N - P.K) % P.solution.W === 0) s.rect++;
    if (R.greedy(P.seq, P.locks, P.K, P.solution.W)) s.top++;
    if (h in s.last) { s.dup++; s.gap = Math.min(s.gap, d - s.last[h]); } s.last[h] = d;
  });
}
if (days) {
ms.sort((a, b) => a - b);
console.log(`毎日の5問 × ${days}日  生成 中央値 ${ms[days >> 1].toFixed(0)}ms / 最大 ${ms[days - 1].toFixed(0)}ms`);
L.forEach((s, i) => console.log(`Q${i + 1} 枚数 ${[...s.N].sort((a, b) => a - b).join('/')}  正解の列数 ${JSON.stringify(s.W)}  最初から正解の列数 ${(s.shown / days * 100).toFixed(0)}%  答えが長方形 ${(s.rect / days * 100).toFixed(0)}%  上から順に消すだけで解ける ${(s.top / days * 100).toFixed(0)}%  重複 ${s.dup}回${s.dup ? '（最短 ' + s.gap + '日）' : ''}`));

}
if (onlyHard) {
const hard = require('../mini/reflow/hard.js').map(R.unpack);
hard.forEach((P, i) => check(P, '難問' + (i + 1)));
[0, 25, 50, 75].forEach((o) => { const t = hard.slice(o, o + 25); console.log(`難問${o + 1}〜${o + 25} 枚数 ${Math.min(...t.map((P) => P.N))}〜${Math.max(...t.map((P) => P.N))}  上から順に消すだけで解ける ${t.filter((P) => R.greedy(P.seq, P.locks, P.K, P.solution.W)).length}問  答えが長方形 ${t.filter((P) => (P.N - P.K) % P.solution.W === 0).length}問  正解の列数 ${t.map((P) => P.solution.W).sort().join('')}  最初から正解の列数 ${t.filter((P) => P.displayW === P.solution.W).length}問`); });
}
console.log(bad ? `NG ${bad}問` : 'OK: 全問で答えは1通り');
process.exit(bad ? 1 : 0);
