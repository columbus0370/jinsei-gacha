// 「あなたの出身地当てます！」を自動で遊び、県ごとの当たりやすさを見る（game.js の割合どおりに答える人を仮定。実際の正解率ではない）
// 使い方: node tools/shusshin-sim.js 300
'use strict';
global.window = global; window.ATERU_PICK = {};
require('../ateru/shusshin/game.js');
const g = window.ATERU_PICK.shusshin._, N = +process.argv[2] || 300;
const draw = (w) => { let s = w.reduce((a, b) => a + b, 0) * Math.random(); for (let i = 0; i < w.length; i++) { s -= w[i]; if (s <= 0) return i; } return w.length - 1; };
let t1 = 0, t3 = 0, q = 0; const per = [];
for (let k = 0; k < 47; k++) {
  let h = 0;
  for (let i = 0; i < N; i++) {
    const a = []; let x;
    while ((x = g.next(a))) a.push({ q: x.id, o: draw(g.ALL[x.id].L.map((r) => r[k])) });
    const o = g.order(g.post(a)); q += a.length; if (o[0] === k) { t1++; h++; } if (o.slice(0, 3).includes(k)) t3++;
  }
  per.push(g.NAMES[k] + ' ' + Math.round(h / N * 100));
}
const n = 47 * N;
console.log('1位で的中', (t1 / n * 100).toFixed(1) + '%', '／3位以内', (t3 / n * 100).toFixed(1) + '%', '／平均', (q / n).toFixed(1) + '問');
console.log(per.join('  '));
