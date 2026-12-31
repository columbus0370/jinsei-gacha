/* リフロー：問題の生成と判定（画面に依存しない。Nodeでも動く）
 *
 * 1本の並び seq を幅 W で折り返して見せ、ちょうど K 枚消して、全部の列を縦に同じ色にする。
 * 問題は「正解の模様の繰り返し」に余分な K 枚を差し込んで作り、答えが1通りのものだけを使う。
 * 最後の行は途中で終わってもよい。残る枚数は列数と関係なく決めるので、枚数から正解の列数は読めない。
 * 毎日の問題は日付から端末の中で作る。LEVELS や genPuzzle を変えると、同じ日でも前の版と問題が変わるので注意。
 * 変えたら node tools/reflow-sim.js で1年分を確認する。難問100は tools/make-reflow-hard.js で作って hard.js に置く。
 */
var Reflow = (function () {
  'use strict';
  function xmur3(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
  }
  function mulberry32(a) {
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function makeRng(str) { return mulberry32(xmur3(str)()); }
  function ri(r, n) { return Math.floor(r() * n); }
  // seq から鍵でないタイルをちょうど K 枚消して、模様 p（長さ W）の繰り返しにできるか。mask = 消した枚数の候補のビット集合
  function embedMask(seq, locks, K, W, p) {
    var N = seq.length, L = N - K, mask = 1;
    for (var i = 0; i < N; i++) {
      var nm = 0;
      for (var d = 0; d <= K; d++) {
        if (!((mask >> d) & 1)) continue;
        var j = i - d;
        if (j < L && seq[i] === p[j % W]) nm |= (1 << d);
        if (!locks[i] && d < K) nm |= (1 << (d + 1));
      }
      if (!nm) return false;
      mask = nm;
    }
    return ((mask >> K) & 1) === 1;
  }
  // 上と同じ判定で、消すタイルの位置（seq の添字）を1通り返す。無理なら null（ヒント用）
  function embedDeletions(seq, locks, K, W, p) {
    var N = seq.length, L = N - K, masks = [1];
    for (var i = 0; i < N; i++) {
      var mask = masks[i], nm = 0;
      for (var d = 0; d <= K; d++) {
        if (!((mask >> d) & 1)) continue;
        var j = i - d;
        if (j < L && seq[i] === p[j % W]) nm |= (1 << d);
        if (!locks[i] && d < K) nm |= (1 << (d + 1));
      }
      masks.push(nm);
    }
    if (!((masks[N] >> K) & 1)) return null;
    var dels = [], dd = K;
    for (var i2 = N - 1; i2 >= 0; i2--) {
      var j2 = i2 - dd;
      if (((masks[i2] >> dd) & 1) && j2 >= 0 && j2 < L && seq[i2] === p[j2 % W]) continue;
      dels.push(i2); dd--;
    }
    return dels.reverse();
  }
  // すべての解 (W, 模様 p) を列挙する（limit 件で打ち切り）
  function solveAll(seq, locks, K, Ws, C, limit) {
    var N = seq.length, L = N - K, res = [];
    for (var wi = 0; wi < Ws.length; wi++) {
      var W = Ws[wi];
      if (L < 2 * W) continue;
      var allow = [], full = (1 << C) - 1, c;
      for (c = 0; c < W; c++) allow.push(full);
      for (var j = 0; j < L; j++) {
        var m = 0;
        for (var i = j; i <= j + K && i < N; i++) m |= 1 << seq[i];
        allow[j % W] &= m;
      }
      var bad = false;
      for (c = 0; c < W; c++) if (!allow[c]) bad = true;
      if (bad) continue;
      var p = new Array(W);
      var stop = (function rec(col) {
        if (col === W) {
          var first = p[0], two = false;
          for (var q = 1; q < W; q++) if (p[q] !== first) { two = true; break; }
          if (two && embedMask(seq, locks, K, W, p)) {
            res.push({ W: W, p: p.slice() });
            if (limit && res.length >= limit) return true;
          }
          return false;
        }
        for (var cc = 0; cc < C; cc++) {
          if ((allow[col] >> cc) & 1) { p[col] = cc; if (rec(col + 1)) return true; }
        }
        return false;
      })(0);
      if (stop) break;
    }
    return res;
  }
  // 幅 W で、縦にそろっている列（2段以上・単色）
  function alignedCols(colors, W) {
    var out = [];
    for (var c = 0; c < W; c++) {
      var n = 0, ok = true;
      for (var i = c; i < colors.length; i += W) { if (colors[i] !== colors[c]) ok = false; n++; }
      out.push(ok && n >= 2);
    }
    return out;
  }
  function isClear(colors, W) {
    if (colors.length < 2 * W) return false;
    for (var i = W; i < colors.length; i++) if (colors[i] !== colors[i - W]) return false;
    for (var c = 1; c < W; c++) if (colors[c] !== colors[0]) return true;
    return false;
  }
  // 幅 W で見たときの「そろっていそうに見える」度合い（0〜1）
  function looks(colors, W) {
    var al = alignedCols(colors, W), full = 0, run = 0, tot = 0;
    for (var c = 0; c < W; c++) {
      if (al[c]) full++;
      var n = 0, stop = false;
      for (var i = c; i < colors.length; i += W) { tot++; if (!stop && colors[i] === colors[c]) n++; else stop = true; }
      run += n;
    }
    return 0.5 * full / W + 0.5 * run / tot;
  }
  // 「いちばん上の1段が正しい模様」と決めつけて、合わないタイルを消していくだけで解けるか（作業で解けてしまう問題の見分け）
  function greedy(seq, locks, K, W) {
    var kept = [], del = 0;
    for (var i = 0; i < seq.length; i++) {
      if (kept.length < W || seq[i] === kept[kept.length % W]) kept.push(seq[i]);
      else { if (locks[i] || ++del > K) return false; }
    }
    return del === K && isClear(kept, W);
  }

  // N: 枚数の目安 / K: 消す枚数 / Ws: 選べる列数 / Wstar: 正解になる列数 / C: 色の数 / locks: 鍵タイルの数
  // want: 候補を何問作って、いちばん良いものを選ぶか / open: 最初から正解の列数を見せる確率
  var LEVELS = [
    { label: 'ウォームアップ', N: 11, K: 2, Ws: [3, 4], C: 4, locks: 0, Wstar: [3, 4], allColors: true, want: 3, open: 0 },
    { label: '列数が3択', N: 15, K: 2, Ws: [3, 4, 5], C: 3, locks: 0, Wstar: [3, 4, 5], allColors: true, want: 4, open: 0.25 },
    { label: '3枚消し', N: 19, K: 3, Ws: [3, 4, 5], C: 3, locks: 0, Wstar: [3, 4, 5], allColors: true, want: 24, open: 0.25, deep: true },
    { label: '鍵タイル登場', N: 20, K: 3, Ws: [3, 4, 5], C: 3, locks: 2, locksMustMatter: true, Wstar: [3, 4, 5], want: 24, open: 0.25, deep: true },
    { label: '山場', N: 28, K: 4, Ws: [3, 4, 5, 6], C: 4, locks: 2, Wstar: [4, 5, 6], allColors: true, want: 24, open: 0.25, deep: true }
  ];
  var MAXATT = 20000;
  // この日の問題から、最後の行が途中で終わる答えも出す（それより前の日は、必ず長方形で終わる前の作り方のまま）
  var TAIL_FROM = '2027-01-01';

  function genPuzzle(key, lv, tail) {
    var r = makeRng(key), K = lv.K, C = lv.C, Ws = lv.Ws;
    var Wst = lv.Wstar[ri(r, lv.Wstar.length)], open = r() < lv.open;
    var left = tail ? lv.N - K + ri(r, 3) - 1 : Wst * Math.max(2, Math.round((lv.N - K) / Wst)); // 答えに残る枚数
    var best = null, found = 0, att = 0;
    while (found < lv.want && att < (lv.maxAtt || MAXATT)) {
      att++;
      var p = [], used = {}, nUsed = 0, k;
      for (k = 0; k < Wst; k++) { var col = ri(r, C); p.push(col); if (!used[col]) { used[col] = 1; nUsed++; } }
      if (nUsed < 2) continue;
      if (lv.allColors && nUsed < Math.min(C, Wst)) continue;
      var seq = [], noise = [];
      for (k = 0; k < left; k++) { seq.push(p[k % Wst]); noise.push(false); }
      for (k = 0; k < K; k++) {
        var pos = ri(r, seq.length); // 末尾には足さない（消しても何もずれないため）
        seq.splice(pos, 0, ri(r, C)); noise.splice(pos, 0, true);
      }
      var N = seq.length, locks = [];
      for (k = 0; k < N; k++) locks.push(false);
      // 鍵がなくても上（下）から消すだけでは解けないなら、鍵を置いた後も解けない。軽い判定なので先に見る
      if (lv.noGreedy && (greedy(seq, locks, K, Wst) || (lv.noGreedy > 1 && greedy(seq.slice().reverse(), locks, K, Wst)))) continue;
      var meaningful = false, trapWs = {};
      if (lv.locks) {
        // 鍵がないと答えが複数になる問題では、鍵が「別の答えをつぶす」役目を持つ
        var free = solveAll(seq, locks, K, Ws, C, 7);
        if (free.length > 6) continue;
        meaningful = free.length >= 2;
        for (k = 0; k < free.length; k++) if (free[k].W !== Wst) trapWs[free[k].W] = 1;
        if (lv.locksMustMatter && !meaningful) continue;
        var keep = [], near = [];
        for (k = 0; k < N; k++) if (!noise[k]) { keep.push(k); if ((k > 0 && noise[k - 1]) || (k < N - 1 && noise[k + 1])) near.push(k); }
        var ok = false;
        for (var t = 0; t < 40 && !ok; t++) {
          for (k = 0; k < N; k++) locks[k] = false;
          var chosen = 0;
          while (chosen < lv.locks) {
            var pool = (t % 2 === 1 && near.length >= lv.locks) ? near : keep; // 半分は、消したくなる場所に鍵を置く
            var x = pool[ri(r, pool.length)]; if (!locks[x]) { locks[x] = true; chosen++; }
          }
          var s2 = solveAll(seq, locks, K, Ws, C, 2);
          if (s2.length === 1 && s2[0].W === Wst && s2[0].p.join() === p.join()) ok = true;
        }
        if (!ok) continue;
      } else if (solveAll(seq, locks, K, Ws, C, 2).length !== 1) continue;
      var fewer = false;
      for (k = 0; k < K && !fewer; k++) if (solveAll(seq, locks, k, Ws, C, 1).length) fewer = true;
      if (fewer) continue;
      // 最初に見せる列数は、いちばん「そろっていそう」な不正解の列数（おとり）。
      // いつもそうだと「最初の列数は不正解」と読まれるので、open の割合で正解の列数を見せる
      var dispW = null, lure = -1;
      for (k = 0; k < Ws.length; k++) {
        if (Ws[k] === Wst) continue;
        var a = looks(seq, Ws[k]) + (trapWs[Ws[k]] ? 0.3 : 0) + r() * 0.001;
        if (a > lure) { lure = a; dispW = Ws[k]; }
      }
      var noiseIdx = [], rowSet = {}, nRows = 0, clean = 0, run = 0;
      for (k = 0; k < N; k++) {
        if (noise[k]) { noiseIdx.push(k); run = 0; var rr = Math.floor(k / Wst); if (!rowSet[rr]) { rowSet[rr] = 1; nRows++; } }
        else clean = Math.max(clean, ++run);
      }
      var rs = seq.slice().reverse(), rl = locks.slice().reverse();
      var top = greedy(seq, locks, K, Wst), bottom = greedy(rs, rl, K, Wst);
      var score = lure - 0.5 * looks(seq, Wst) + 0.3 * nRows / K + (meaningful ? 0.4 : 0) + 0.05 * r();
      if (lv.deep) score += (top ? 0 : 0.4) + (bottom ? 0 : 0.2);
      if (lv.noGreedy) score -= 0.5 * clean / Wst; // 乱れのない部分が短いほど、模様を見つけにくい
      found++;
      if (!best || score > best.score) {
        best = { label: lv.label, N: N, K: K, Ws: Ws.slice(), C: C, seq: seq, locks: locks, displayW: open ? Wst : dispW,
          score: score, clean: clean / Wst, solution: { W: Wst, pattern: p, del: noiseIdx } };
      }
    }
    if (!best) throw new Error('generation failed ' + key);
    return best;
  }
  // date: 'YYYY-MM-DD'
  function genSet(date) { return LEVELS.map(function (lv, i) { return genPuzzle('reflow|d:' + date + '|' + i, lv, date >= TAIL_FROM); }); }

  // 難問100の1行 '並び|鍵の位置|K|最小の列数-最大の列数|最初の列数|正解の列数' を問題に戻す
  function unpack(line) {
    var f = line.split('|'), seq = f[0].split('').map(Number), locks = seq.map(function () { return false; }), K = +f[2], Ws = [], r = f[3].split('-');
    if (f[1]) f[1].split(',').forEach(function (i) { locks[+i] = true; });
    for (var w = +r[0]; w <= +r[1]; w++) Ws.push(w);
    var W = +f[5], s = solveAll(seq, locks, K, [W], 4, 1)[0];
    return { N: seq.length, K: K, Ws: Ws, C: 4, seq: seq, locks: locks, displayW: +f[4], solution: { W: W, pattern: s.p, del: embedDeletions(seq, locks, K, W, s.p) } };
  }
  function pack(P) {
    var l = []; P.locks.forEach(function (x, i) { if (x) l.push(i); });
    return [P.seq.join(''), l.join(','), P.K, P.Ws[0] + '-' + P.Ws[P.Ws.length - 1], P.displayW, P.solution.W].join('|');
  }
  return { LEVELS: LEVELS, solveAll: solveAll, embedDeletions: embedDeletions, alignedCols: alignedCols, isClear: isClear, greedy: greedy, genPuzzle: genPuzzle, genSet: genSet, pack: pack, unpack: unpack };
})();
if (typeof module !== 'undefined') module.exports = Reflow;
