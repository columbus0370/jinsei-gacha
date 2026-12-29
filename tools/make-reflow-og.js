// 「リフロー」の共有画像（mini/reflow/og.png、1200x630）を、ゲーム内のタイルの絵から作る
// 使い方: node tools/make-reflow-og.js → そのあと node tools/make-thumbs.js reflow でトップのカード画像も作る
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto('file://' + path.join(ROOT, 'mini/reflow/index.html'), { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const F = '"M PLUS Rounded 1c"', INK = '#22264B';
    await document.fonts.load(`900 40px ${F}`, 'リフロー1枚消すと、全部ずれる。');
    const c = document.createElement('canvas'); c.width = 1200; c.height = 630; c.style.cssText = 'position:fixed;inset:0;width:1200px;height:630px;z-index:99';
    document.body.append(c); const g = c.getContext('2d');
    g.fillStyle = '#8B62E0'; g.fillRect(0, 0, 1200, 630); g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < 1200; x += 150) g.fillRect(x, 0, 75, 630);
    // 盤：企画の例題（3列にして4枚目と8枚目を消すとそろう）を、おとりの4列で
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.roundRect(676, 98, 474, 398, 44); g.fillStyle = INK; g.fill(); g.beginPath(); g.roundRect(676, 88, 474, 398, 44); g.fillStyle = '#fff'; g.fill(); g.stroke();
    const seq = [0, 1, 2, 1, 0, 1, 2, 0, 0, 1, 2];
    window.__reflow.drawBoard(g, { seq, locks: seq.map(() => false) }, 4, 913, 284, 420, 350);
    const T = (t, x, y, s, f, w) => { g.font = `900 ${s}px ${F}`; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = w; g.strokeText(t, x, y + w * .35); g.strokeText(t, x, y); g.fillStyle = f; g.fillText(t, x, y); };
    T('リフ', 56, 236, 190, '#fff', 30); T('ロー', 190, 424, 190, '#FFD93B', 30); T('1枚消すと、後ろが全部ずれる。', 60, 566, 50, '#fff', 16);
  });
  await page.screenshot({ path: path.join(ROOT, 'mini/reflow/og.png') });
  await browser.close();
  console.log('書き出し: mini/reflow/og.png');
})();
