// 「完璧な半分」の共有画像（mini/hanbun/og.png、1200x630）を、ゲーム内の絵から作る
// 使い方: node tools/make-hanbun-og.js → そのあと node tools/make-thumbs.js hanbun でトップのカード画像も作る
'use strict';
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto('file://' + path.join(ROOT, 'mini/hanbun/index.html'), { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const F = '"M PLUS Rounded 1c"', INK = '#22264B', H = window.__hanbun;
    await document.fonts.load(`900 40px ${F}`, '完璧な半分指でなぞって、公平に切れ！');
    const c = document.createElement('canvas'); c.width = 1200; c.height = 630; c.style.cssText = 'position:fixed;inset:0;width:1200px;height:630px;border:0;border-radius:0;z-index:99';
    document.body.append(c); const g = c.getContext('2d');
    g.fillStyle = '#FF9A6B'; g.fillRect(0, 0, 1200, 630); g.fillStyle = 'rgba(255,255,255,.14)'; for (let y = 0; y < 630; y += 90) g.fillRect(0, y, 1200, 45);
    // 皿とピザ
    g.save(); g.translate(880, 292); g.scale(2.35, 2.35);
    [['rgba(34,38,75,.25)', 5], ['#fff', 0]].forEach(([f, y]) => { g.beginPath(); g.arc(0, y, 117, 0, Math.PI * 2); g.fillStyle = f; g.fill(); }); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    const o = H.pose(H.FOODS.find((f) => f.name === '一切れ食べられたピザ'), .15, 1);
    const pts = Array.from({ length: 45 }, (_, i) => [6 + 11 * Math.sin(i / 44 * Math.PI * 2 + 2.6), -118 + i * 5.4]);
    H.drawPieces(g, o, H.slice(o, pts), 9, false); g.restore();
    H.kid(g, 664, 500, 74, 0, 'joy', [0, 0]); H.kid(g, 1096, 500, 74, 1, 'mad', [-1, -.5]);
    // 文字（濃紺のフチ）
    const T = (t, x, y, s, f, w) => { g.font = `900 ${s}px ${F}`; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = w; g.strokeText(t, x, y + w * .35); g.strokeText(t, x, y); g.fillStyle = f; g.fillText(t, x, y); };
    T('完璧な', 60, 218, 138, '#fff', 26); T('半分', 60, 400, 184, '#FFD93B', 28); T('指でなぞって、公平に切れ！', 62, 530, 40, '#fff', 14);
  });
  await page.screenshot({ path: path.join(ROOT, 'mini/hanbun/og.png') });
  await browser.close();
  console.log('書き出し: mini/hanbun/og.png');
})();
