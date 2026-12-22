// 「あなたの年収当てます！」の og.png を作る：TAKATOが用意したイラストの、題名の文字だけを差し替える
// 使い方: node tools/make-nenshu-og.js             → ateru/nenshu/og.png を書き出す（元の絵は git の履歴から読む）
//         node tools/make-nenshu-og.js 元の絵.png  → 元の絵をファイルで渡す
// そのあと node tools/make-thumbs.js nenshu でサムネイルを作り、catalog.js と og:image の ?v= を上げる。
// 手順: 1) 元の題名「年収当て」と文字まわりのにじみを選ぶ  2) まわりの背景の色を放射の向きにのばして埋める  3) 新しい題名を載せる
// 人物・「この人の年収は…？」・答えの枠・左上の飾りには触らない。
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = 'ateru/nenshu/og.png';
const ORIGINAL = '948c7f4:' + OUT; // 「年収当て」と書いてある元の絵が入っているコミット
const original = process.argv[2] ? fs.readFileSync(process.argv[2]) : execFileSync('git', ['show', ORIGINAL], { cwd: ROOT, maxBuffer: 1 << 26 });

// 1行目を右に寄せているのは、トップの「おすすめ！」リボン（カードの左上）に隠れないようにするため
// 題名。x=左端 y=文字の下の線 size=文字の大きさ / 色は y(黄) w(白)
const LINES = [
  { x: 372, y: 146, size: 106, parts: [['あなたの', 'w']] },
  { x: 42, y: 290, size: 122, squeeze: 794, parts: [['年収', 'y'], ['当てます！', 'w']] },
];

function paint(LINES) {
  const W = 1200, H = 630;
  const cv = document.getElementById('c'), g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(document.getElementById('src'), 0, 0);
  const im = g.getImageData(0, 0, W, H), d = im.data, src = new Uint8ClampedArray(d);
  const at = (x, y) => (y * W + x) * 4;
  const isBg = (x, y) => { const i = at(x, y); return src[i] > 70 && src[i] < 135 && src[i + 1] > 165 && src[i + 1] < 212 && src[i + 2] > 238; };

  // 1) 消す所。題名の範囲にある「背景の青でない点」を太らせる。左上の飾りは除く
  const mask = new Uint8Array(W * H);
  const grow = (x0, y0, x1, y1, r, skip) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (isBg(x, y) || skip(x, y)) continue;
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        const X = x + a, Y = y + b;
        if (a * a + b * b <= r * r && X >= 0 && Y >= 0 && Y <= 340 && !skip(X, Y)) mask[Y * W + X] = 1;
      }
    }
  };
  grow(30, 94, 834, 334, 13, (x, y) => (x < 53 && y < 131) || y < 97 && x < 145 || x > 846);
  // 髪の左上に残っていた、短い筆の跡
  for (let y = 122; y <= 141; y++) for (let x = 878; x <= 919; x++) if (x < 919 - (y - 122) * 1.1) mask[y * W + x] = 1;

  // 2) 背景。放射の中心は画面の下（479, 700）。点ごとに外側と内側の背景の色を拾い、題名の2行目に隠れる高さで切り替える
  const CX = 479, CY = 700;
  const near = new Uint8Array(W * H); // 絵や文字のすぐそばは色がにじんでいるので拾わない
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (isBg(x, y)) continue;
    for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < W && Y < H) near[Y * W + X] = 1; }
  }
  const pick = (x, y, dir) => {
    const dx = (x - CX), dy = (y - CY), len = Math.hypot(dx, dy), ux = dx / len * dir, uy = dy / len * dir;
    let n = 0, r = 0, gg = 0, b = 0;
    for (let t = 1; t < 420 && n < 14; t++) {
      const X = Math.round(x + ux * t), Y = Math.round(y + uy * t);
      if (X < 0 || Y < 0 || X >= W || Y >= 446) break;
      if (mask[Y * W + X] || near[Y * W + X]) continue;
      const i = at(X, Y); r += src[i]; gg += src[i + 1]; b += src[i + 2]; n++;
    }
    return n ? [r / n, gg / n, b / n] : null;
  };
  const fill = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x;
    if (!mask[k]) { for (let c = 0; c < 3; c++) fill[k * 3 + c] = src[k * 4 + c]; continue; }
    const o = pick(x, y, 1), i = pick(x, y, -1);
    const s = Math.max(0, Math.min(1, (y - 225) / 75)), w = s * s * (3 - 2 * s);
    const p = o && i ? o.map((v, c) => v * (1 - w) + i[c] * w) : (o || i || [88, 184, 253]);
    for (let c = 0; c < 3; c++) fill[k * 3 + c] = p[c];
  }
  // 線状のむらと継ぎ目をなじませる（消した所だけ）
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x;
    if (!mask[k]) continue;
    for (let c = 0; c < 3; c++) {
      let sum = 0, n = 0;
      for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
        const X = x + a, Y = y + b;
        if (X < 0 || Y < 0) continue;
        const q = Y * W + X;
        if (!mask[q] && near[q]) continue;
        sum += fill[q * 3 + c]; n++;
      }
      d[k * 4 + c] = n ? sum / n : fill[k * 3 + c];
    }
  }
  g.putImageData(im, 0, 0);
  if (!LINES) return;

  // 3) 題名。フチを全部描いてから中の色を塗る（となりの文字のフチが上にかぶらない）
  g.lineJoin = 'round'; g.textBaseline = 'alphabetic';
  const each = (fn) => LINES.forEach((L) => {
    g.save(); g.font = '900 ' + L.size + 'px "M PLUS Rounded 1c"';
    const total = g.measureText(L.parts.map((p) => p[0]).join('')).width;
    g.translate(L.x, L.y); if (L.squeeze) g.scale(L.squeeze / total, 1);
    let x = 0;
    L.parts.forEach(([t, c]) => { fn(t, x, c); x += g.measureText(t).width; });
    g.restore();
  });
  // 「あ」「す」などの輪の中も、元の題名と同じく濃紺で埋める
  const fillHoles = () => {
    const t = document.createElement('canvas'); t.width = W; t.height = H;
    const m = t.getContext('2d'); m.lineJoin = 'round'; m.lineWidth = 34;
    LINES.forEach((L) => {
      m.save(); m.font = '900 ' + L.size + 'px "M PLUS Rounded 1c"';
      const s = L.parts.map((p) => p[0]).join('');
      m.translate(L.x, L.y); if (L.squeeze) m.scale(L.squeeze / m.measureText(s).width, 1);
      let x = 0; L.parts.forEach(([p]) => { m.strokeText(p, x, 0); m.fillText(p, x, 0); x += m.measureText(p).width; });
      m.restore();
    });
    const a = m.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H), q = [0]; out[0] = 1;
    while (q.length) { // 画面の角から塗り広げて、届かない透明な所＝輪の中
      const k = q.pop(), x = k % W;
      [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W].forEach((n) => { if (n >= 0 && n < W * H && !out[n] && a[n * 4 + 3] < 128) { out[n] = 1; q.push(n); } });
    }
    g.fillStyle = '#2B3364';
    for (let k = 0; k < W * H; k++) if (!out[k] && a[k * 4 + 3] < 255 && [k - 1, k + 1, k - W, k + W].every((n) => !out[n])) g.fillRect(k % W, (k / W) | 0, 1, 1);
  };
  g.shadowColor = 'rgba(30,90,170,.35)'; g.shadowBlur = 6; g.shadowOffsetY = 6;
  g.strokeStyle = '#2B3364'; g.lineWidth = 34;
  each((t, x) => g.strokeText(t, x, 0));
  g.shadowColor = 'transparent';
  each((t, x) => g.strokeText(t, x, 0));
  fillHoles();
  each((t, x, c) => { g.fillStyle = g.strokeStyle = c === 'y' ? '#FFE02E' : '#fff'; g.lineWidth = 2; g.strokeText(t, x, 0); g.fillText(t, x, 0); });
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(`<!DOCTYPE html><link href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@900&display=block" rel="stylesheet">
<style>body{margin:0}canvas{display:block}</style><canvas id="c" width="1200" height="630"></canvas><img id="src" hidden src="data:image/png;base64,${original.toString('base64')}">`, { waitUntil: 'networkidle' });
  const text = LINES.map((l) => l.parts.map((p) => p[0]).join('')).join('');
  const ok = await page.evaluate((t) => document.fonts.load('900 100px "M PLUS Rounded 1c"', t).then((f) => f.length > 0), text);
  if (!ok) throw new Error('フォント M PLUS Rounded 1c を読めませんでした');
  await page.evaluate(paint, process.env.BG_ONLY ? null : LINES); // BG_ONLY=1 で、題名を載せる前の背景だけを確認できる
  await page.screenshot({ path: process.env.OUT || path.join(ROOT, OUT) });
  console.log('書き出し: ' + (process.env.OUT || OUT));
  await browser.close();
})();
