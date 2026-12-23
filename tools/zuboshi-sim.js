// 図星ゲームの自動プレイ：どの答えも出るか（偏り）と、割合どおりに答えた時に上位3つへ入る率を見る
'use strict';
global.window = global; window.ATERU_PICK = {}; require('../ateru/engine/zuboshi.js');
(process.argv[2] ? [process.argv[2]] : ['kuroreki', 'kageguchi', 'heya']).forEach((id) => {
  require('../ateru/' + id + '/game.js');
  const G = window.ATERU_PICK[id], g = G._, N = g.R.length, draw = (w) => { let s = w.reduce((a, b) => a + b, 0) * Math.random(); for (let i = 0; i < w.length; i++) { s -= w[i]; if (s <= 0) return i; } return w.length - 1; };
  const c = Array(N).fill(0); let t1 = 0, t3 = 0, n = 0; const M = 6000;
  for (let i = 0; i < M; i++) { const a = []; let q; while ((q = G.next(a))) a.push({ q: q.id, o: Math.floor(Math.random() * q.options.length) }); c[G.judge(a).k]++; }
  for (let i = 0; i < M; i++) { const k = i % N, a = []; let q; while ((q = G.next(a))) a.push({ q: q.id, o: draw(q.L.map((r) => r[k])) }); const t = G.judge(a).top; n++; if (t[0] === k) t1++; if (t.includes(k)) t3++; }
  console.log(id, '本命', Math.round(t1 / n * 100) + '%', '3つ以内', Math.round(t3 / n * 100) + '%', '｜でたらめに答えた時の出やすさ', g.R.map((r, i) => r[0].slice(0, 8) + Math.round(c[i] / M * 100)).join(' '));
});
