// 「長子・末っ子・一人っ子、当てます！」を自動で遊ぶ。割合の見積もりが外れている場合（ずれ）も試す
// 使い方: node tools/kyodai-sim.js [別の game.js]
'use strict';
global.window = global; window.ATERU_PICK = {};
require(require('path').resolve(process.argv[2] || __dirname + '/../ateru/kyodai/game.js'));
const G = window.ATERU_PICK.kyodai, g = G._, P = [39.7, 12.5, 32.1, 15.7];
const draw = (w) => { let s = w.reduce((a, b) => a + b, 0) * Math.random(); for (let i = 0; i < w.length; i++) { s -= w[i]; if (s <= 0) return i; } return w.length - 1; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
[0, 0.5, 0.8].forEach((sd) => {
  let ok = 0, n = 0, len = 0; const hit = [0, 0, 0, 0], tot = [0, 0, 0, 0];
  for (let w = 0; w < 150; w++) {
    const L = {}; g.Q.forEach((q) => { L[q.id] = q.L.map((r) => r.map((x) => x * Math.exp(sd * gauss()))); }); // 本当の割合が見積もりからずれた世界
    for (let i = 0; i < 200; i++) {
      const t = draw(P), a = []; let q;
      while ((q = G.next(a))) a.push({ q: q.id, o: draw(L[q.id].map((r) => r[t])) });
      const p = g.post(a), k = p.indexOf(Math.max(...p)); n++; len += a.length; tot[t]++; if (k === t) { ok++; hit[t]++; }
    }
  }
  console.log('見積もりのずれ', sd, '的中', (ok / n * 100).toFixed(1) + '%', '平均', (len / n).toFixed(1) + '問', g.T.map((x, t) => x + Math.round(hit[t] / tot[t] * 100)).join(' '));
});
