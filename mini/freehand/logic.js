/* 採点の中身（画面に依存しない。Nodeでも動く）
 * 1. 描いた線の端どうしを近い順につないで、閉じた形にする
 * 2. 面積と重心をそろえ、位置と大きさを少しずつ動かして傾き（10度まで）も直して、
 *    一番重なるところを探す
 * 3. 重なり÷全体（IoU）を、同じ県に「ただの丸」を当てた時の値と比べて点数にする
 */
var Logic = (function () {
  'use strict';
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // 線の集まり → 閉じた形の集まり
  function closeStrokes(strokes) {
    let open = strokes.filter((s) => s.length > 1).map((s) => s.slice());
    const done = [];
    while (open.length) {
      let best = null;
      for (let i = 0; i < open.length; i++) {
        const a = open[i], a0 = a[0], a1 = a[a.length - 1];
        const own = dist(a0, a1);
        if (!best || own < best.d) best = { d: own, i: i, j: i };
        for (let j = i + 1; j < open.length; j++) {
          const b = open[j], b0 = b[0], b1 = b[b.length - 1];
          [[a1, b0, 0, 0], [a1, b1, 0, 1], [a0, b0, 1, 0], [a0, b1, 1, 1]].forEach((q) => {
            const d = dist(q[0], q[1]);
            if (d < best.d) best = { d: d, i: i, j: j, ra: q[2], rb: q[3] };
          });
        }
      }
      if (best.i === best.j) done.push(open.splice(best.i, 1)[0]);
      else {
        const b = open.splice(best.j, 1)[0], a = open[best.i];
        if (best.ra) a.reverse();
        if (best.rb) b.reverse();
        open[best.i] = a.concat(b);
      }
    }
    return done;
  }

  // 形を N×N のマス目に塗る。範囲は中心(cx,cy)から±R。変換 = 回転((点 - o) * s, a) + t
  function fill(polys, N, R, s, ox, oy, tx, ty, a) {
    const co = Math.cos(a || 0) * s, si = Math.sin(a || 0) * s;
    const g = new Uint8Array(N * N), rows = Array.from({ length: N }, () => []), cell = 2 * R / N;
    polys.forEach((p) => {
      for (let i = 0, n = p.length; i < n; i++) {
        const q = p[i], b = p[(i + 1) % n], ax = q[0] - ox, ay = q[1] - oy, bx = b[0] - ox, by = b[1] - oy;
        let x0 = (ax * co - ay * si + tx + R) / cell - .5, y0 = (ax * si + ay * co + ty + R) / cell - .5;
        let x1 = (bx * co - by * si + tx + R) / cell - .5, y1 = (bx * si + by * co + ty + R) / cell - .5;
        if (y0 === y1) continue;
        let w = 1;
        if (y0 > y1) { w = -1; let t = x0; x0 = x1; x1 = t; t = y0; y0 = y1; y1 = t; }
        const k = (x1 - x0) / (y1 - y0);
        for (let y = Math.max(0, Math.ceil(y0)); y < y1 && y < N; y++) rows[y].push([x0 + (y - y0) * k, w]);
      }
    });
    rows.forEach((r, y) => {
      r.sort((a, b) => a[0] - b[0]);
      let w = 0;
      for (let i = 0; i < r.length - 1; i++) {
        w += r[i][1];
        if (w) for (let x = Math.max(0, Math.ceil(r[i][0])), e = Math.min(N, r[i + 1][0]); x < e; x++) g[y * N + x] = 1;
      }
    });
    return g;
  }

  // 面積を1、重心を0にそろえるための数字
  function norm(polys) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    polys.forEach((p) => p.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }));
    const N = 128, R = Math.max(x1 - x0, y1 - y0) / 2 * 1.02 || 1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const g = fill(polys, N, R, 1, cx, cy, 0, 0);
    let n = 0, sx = 0, sy = 0;
    for (let i = 0; i < g.length; i++) if (g[i]) { n++; sx += i % N; sy += (i / N) | 0; }
    if (!n) return null;
    const c = 2 * R / N;
    return { area: n * c * c, ox: cx - R + (sx / n + .5) * c, oy: cy - R + (sy / n + .5) * c, s: 1 / Math.sqrt(n * c * c) };
  }

  function iou(a, b) { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { i += a[k] & b[k]; u += a[k] | b[k]; } return u ? i / u : 0; }

  const R = 2.2, TILT = 10 * Math.PI / 180;
  // d: 描いた形、t: 正解の形。どちらも {polys, n:norm}
  function align(d, t, N) {
    const key = 'g' + N;
    const T = t[key] || (t[key] = fill(t.polys, N, R, t.n.s, t.n.ox, t.n.oy, 0, 0));
    const f = (v) => iou(fill(d.polys, N, R, d.n.s * v[2], d.n.ox, d.n.oy, v[0], v[1], v[3]), T);
    let v = [0, 0, 1, 0], best = f(v);
    for (let st = .12; st > .012; st /= 2) {
      for (let moved = true, guard = 0; moved && guard < 6; guard++) {
        moved = false;
        for (let k = 0; k < 4; k++) for (let sg = -1; sg < 2; sg += 2) {
          const w = v.slice(); if (k === 2) w[2] *= 1 + sg * st; else w[k] += sg * st;
          if (Math.abs(w[3]) > TILT) continue;
          const r = f(w); if (r > best + 1e-6) { best = r; v = w; moved = true; }
        }
      }
    }
    return { iou: best, tx: v[0], ty: v[1], k: v[2], a: v[3] };
  }

  const shape = (polys) => { const n = norm(polys); return n && { polys: polys, n: n }; };
  const circle = shape([Array.from({ length: 60 }, (_, i) => [Math.cos(i * Math.PI / 30), Math.sin(i * Math.PI / 30)])]);

  // 県のデータを、上が北の平面座標にする
  function prefShape(p) {
    if (p.shape) return p.shape;
    const k = Math.cos(p.c[1] * Math.PI / 180);
    const conv = (a) => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i] * k, -a[i + 1]]); return r; };
    p.shape = shape(p.p.map(conv));
    if (p.lake) p.shape.lake = conv(p.lake);
    p.shape.base = align(circle, p.shape, 100).iou;
    return p.shape;
  }

  // ただの丸=BASE点。u は丸(0)から完全一致(1)までの近さ。EASY まで来たら95点、そこから先はゆっくり100点へ
  const BASE = 40, EASY = .5, CURVE = .55, FULL = .8;
  function toScore(v, base) {
    const u = (v - base) / (1 - base);
    const s = u <= 0 ? BASE * Math.pow(v / base, 1.5) : u < EASY ? BASE + (95 - BASE) * Math.pow(u / EASY, CURVE) : 95 + 5 * (u - EASY) / (FULL - EASY);
    return Math.max(0, Math.min(100, Math.round(s)));
  }

  function judge(strokes, pref, all) {
    const polys = closeStrokes(strokes), d = polys.length ? shape(polys) : null;
    if (!d) return null;
    const t = prefShape(pref), a = align(d, t, 100);
    let near = null;
    all.forEach((p) => { const r = align(d, prefShape(p), 50).iou; if (!near || r > near.iou) near = { pref: p, iou: r }; });
    // 正解の形を、描いた絵の座標に置くための変換: 回転((点 - ox) * s, a) + (x, y)
    const s = d.n.s * a.k, c = Math.cos(a.a), i = Math.sin(a.a);
    return { score: toScore(a.iou, t.base), iou: a.iou, base: t.base, near: near.pref, polys: polys,
      place: { s: t.n.s / s, ox: t.n.ox, oy: t.n.oy, a: -a.a, x: d.n.ox - (a.tx * c + a.ty * i) / s, y: d.n.oy - (a.ty * c - a.tx * i) / s } };
  }
  return { judge: judge, prefShape: prefShape, closeStrokes: closeStrokes };
})();
if (typeof module !== 'undefined') module.exports = Logic;
