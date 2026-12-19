// アテラボの当て精度を自動プレイで確かめる
// 使い方: node tools/ateru-sim.js ateru/smartphone [回数]
// 質問データどおりに答える仮想プレイヤーを作り、ピタリ（同じ区間）・近い（±1区間）・平均質問数を出す。
'use strict';
const path = require('path');
const { Estimator } = require('../ateru/engine/estimator.js');

const dir = process.argv[2];
const n = Number(process.argv[3] || 3000);
if (!dir) { console.error('使い方: node tools/ateru-sim.js ateru/<ゲーム> [回数]'); process.exit(1); }

global.window = {};
require(path.resolve(dir, 'questions.js'));
const def = global.window.ATERU;

let seed = 12345;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (p) => { let r = rand(), i = 0; for (; i < p.length - 1; i++) { r -= p[i]; if (r <= 0) break; } return i; };

const est = new Estimator(def);
let exact = 0, near = 0, qs = 0;
const byBin = def.bins.map(() => ({ n: 0, exact: 0 }));
for (let t = 0; t < n; t++) {
  const truth = pick(est.prior);
  est.reset();
  while (!est.isDone()) {
    const q = est.next();
    const p = est.L[q].map((row) => row[truth]);
    est.answer(q, pick(p));
  }
  const g = est.top();
  qs += est.history.length;
  byBin[truth].n++;
  if (g === truth) { exact++; byBin[truth].exact++; }
  if (Math.abs(g - truth) <= 1) near++;
}
const pct = (x) => (100 * x / n).toFixed(1) + '%';
console.log(def.title + ' ×' + n);
console.log('ピタリ ' + pct(exact) + ' / ±1区間 ' + pct(near) + ' / 平均 ' + (qs / n).toFixed(1) + '問');
byBin.forEach((b, i) => console.log('  ' + def.bins[i].label.padEnd(8) + ' ピタリ ' + (b.n ? (100 * b.exact / b.n).toFixed(0) : '-') + '% (n=' + b.n + ')'));
