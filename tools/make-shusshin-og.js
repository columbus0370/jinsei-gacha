// 「あなたの出身地当てます！」の共有画像（ateru/shusshin/og.png、1200x630）を、ゲーム内の絵から作る
// 使い方: node tools/make-shusshin-og.js → そのあと node tools/make-thumbs.js shusshin でトップのカード画像も作る
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto('file://' + path.join(ROOT, 'ateru/shusshin/index.html'), { waitUntil: 'load' });
  await page.waitForFunction(() => window.ATERU_PICK && window.ATERU_PICK.shusshin);
  await page.evaluate(async () => {
    const T = (t, x, y, s, f, w) => '<text x="' + x + '" y="' + y + '" font-size="' + s + '" fill="' + f + '" stroke="#22264B" stroke-width="' + w + '" stroke-linejoin="round" paint-order="stroke">' + t + '</text>';
    const art = window.ATERU_PICK.shusshin.art.replace('translate(330 14) scale(1.02)', 'translate(600 14) scale(1.02)').replace('translate(330 330)', 'translate(800 200) scale(.62)');
    const text = '<g font-family="\'M PLUS Rounded 1c\',\'Rounded Mplus 1c\'" font-weight="900">' + T('あなたの', 56, 176, 104, '#fff', 26) + T('出身地', 50, 340, 176, '#FFD93B', 32) + T('当てます！', 54, 470, 118, '#fff', 28) + T('「絆創膏」を、何と呼ぶ？', 60, 570, 44, '#fff', 16) + '</g>';
    document.body.innerHTML = '<div style="position:fixed;inset:0;width:1200px;height:630px">' + art.replace('</svg>', text + '</svg>') + '</div>';
    try { await document.fonts.load('900 40px "M PLUS Rounded 1c"', 'あなたの出身地当てます！「絆創膏」を、何と呼ぶ？'); } catch (e) { /* 端末の書体で描く */ }
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(ROOT, 'ateru/shusshin/og.png') });
  await browser.close();
  console.log('書き出し: ateru/shusshin/og.png');
})();
