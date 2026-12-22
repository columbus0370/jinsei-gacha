// フリーハンド都道府県の共有画像 mini/freehand/og.png（1200x630）を、ゲームの県データから描く
// 使い方: node tools/make-freehand-og.js && node tools/make-thumbs.js freehand
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const PREFS = require('../mini/freehand/prefs.js');
const KX = Math.cos(37 * Math.PI / 180), COL = ['#FFD93B', '#6FD3A8', '#F7A8B8', '#FBF8EE'];
const d = (p) => p.p.map((a) => { let s = ''; for (let i = 0; i < a.length; i += 2) s += (i ? 'L' : 'M') + ((p.c[0] + a[i] / 1000) * KX * 100).toFixed(1) + ' ' + (-(p.c[1] + a[i + 1] / 1000) * 100).toFixed(1); return s + 'Z'; }).join('');
const main = PREFS.filter((p) => p.id !== 47), all = main.map(d).join('');
const outline = (w, n) => { const s = []; for (let i = 0; i < 24; i++) { const a = i / 12 * Math.PI; s.push(`${(Math.cos(a) * w).toFixed(1)}px ${(Math.sin(a) * w).toFixed(1)}px 0 #22264B`); } for (let y = 1; y <= n; y++) s.push(`0 ${w + y}px 0 #22264B`); return s.join(','); };
const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@900&display=block" rel="stylesheet">
<style>body{margin:0;width:1200px;height:630px;overflow:hidden;background:#2E86DE;font-family:'M PLUS Rounded 1c',sans-serif;font-weight:900;position:relative;color:#fff}
svg{position:absolute;right:18px;top:14px;width:640px;height:602px}
h1{position:absolute;left:56px;top:58px;margin:0;line-height:1.14;font-size:104px;text-shadow:${outline(10, 8)}}h1 b{display:block;font-size:138px;color:#FFD93B;letter-spacing:.01em}
p{position:absolute;left:62px;top:405px;margin:0;font-size:50px;line-height:1.4;text-shadow:${outline(6, 4)}}</style></head><body>
<svg viewBox="10290 -4580 1400 1510"><path d="${all}" transform="translate(0 14)" fill="#22264B" stroke="#22264B" stroke-width="20" stroke-linejoin="round"/><path d="${all}" fill="#22264B" stroke="#22264B" stroke-width="20" stroke-linejoin="round"/>
${main.map((p) => `<path d="${d(p)}" fill="${COL[(p.id * 7 + (p.id >> 2)) % 4]}" stroke="#22264B" stroke-width="5" stroke-linejoin="round"/>`).join('')}</svg>
<h1>フリーハンド<b>都道府県</b></h1><p>記憶だけで、<br>県の形を描けるか？</p></body></html>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 }, ignoreHTTPSErrors: true });
  await p.setContent(html, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(ROOT, 'mini/freehand/og.png') });
  await b.close();
})();
