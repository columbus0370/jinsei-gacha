// 目分量マスターの共有画像（mini/mebunryo/og.png、1200x630）を、ゲーム本体の絵を使って作る
// 使い方: node tools/make-mebunryo-og.js のあと node tools/make-thumbs.js mebunryo
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const DIR = path.resolve(__dirname, '../mini/mebunryo');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.join(DIR, 'index.html')).href, { waitUntil: 'networkidle' });
  const url = await page.evaluate(async () => {
    const { ITEMS, drawCup, drawSource } = window.__mebunryo;
    const FONT = '"M PLUS Rounded 1c"', INK = '#22264B', item = (id) => ITEMS.find((q) => q.id === id);
    await document.fonts.load(`900 100px ${FONT}`, '目分量マスターそれ、ほんとに150g？');
    const k = document.createElement('canvas'); k.width = 1200; k.height = 630;
    const c = k.getContext('2d');
    c.fillStyle = '#FF9A6B'; c.fillRect(0, 0, 1200, 630);
    c.fillStyle = 'rgba(255,255,255,.17)';
    for (let r = 0; r < 8; r++) for (let q = 0; q < 14; q++) { c.beginPath(); c.arc(q * 96 + (r % 2) * 48, r * 84 + 20, 11, 0, 7); c.fill(); }
    c.fillStyle = '#FFF3D9'; c.fillRect(0, 560, 1200, 70); c.fillStyle = INK; c.fillRect(0, 557, 1200, 6);
    const put = (t, x, y, size, col, w) => { c.font = `900 ${size}px ${FONT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = w; c.strokeStyle = INK; c.strokeText(t, x, y + 6); c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
    put('目分量マスター', 600, 158, 146, '#FFD93B', 34);
    put('それ、ほんとに150g？', 600, 250, 58, '#fff', 20);
    drawCup(c, item('gohan'), 235, 558, 27, 190, { lw: 6 });
    drawCup(c, item('ocha'), 600, 558, 16.5, 105, { lw: 6 });
    drawSource(c, 'kettle', 600, 398, 1, item('ocha'));
    drawCup(c, item('hire'), 960, 558, 23, 150, { lw: 6, cut: true });
    return k.toDataURL('image/png');
  });
  fs.writeFileSync(path.join(DIR, 'og.png'), Buffer.from(url.split(',')[1], 'base64'));
  await browser.close();
  console.log('書き出し: mini/mebunryo/og.png');
})();
