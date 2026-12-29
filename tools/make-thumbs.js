// トップページのゲームカード用サムネイル（img/thumbs/*.jpg、960x504）を作る
// 使い方: node tools/make-thumbs.js            → 全部書き出す
//         node tools/make-thumbs.js isekai     → 指定したものだけ
// from があるものは、TAKATOが用意したイラスト版 og.png を縮小して軽いJPEGにするだけ。
// それ以外は、イラスト版と同じ「色地＋極太丸ゴシック＋濃紺フチ文字」で文字と絵文字から描く。
// 新しいゲームを足したら THUMBS に1件足し、catalog.js の thumb にパスを書く。
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = 'img/thumbs';
const esc = (t) => String(t).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);

// title: 1行ごとに [文字, 'y'(黄) か 'w'(白)] の並び / sub: 下の一言 / box: 「あなたの年収当てます！」と同じ白い答え枠 / art: 右側の絵文字
const THUMBS = {
  top: { from: 'og.png' },
  nenshu: { from: 'ateru/nenshu/og.png' }, // og.png の題名は tools/make-nenshu-og.js で差し替えた
  anaake: { from: 'mini/anaake/og.png' },
  aizuchi: { from: 'mini/aizuchi/og.png' },
  shusshin: { from: 'ateru/shusshin/og.png' }, // node tools/make-shusshin-og.js で作る
  freehand: { from: 'mini/freehand/og.png' }, // node tools/make-freehand-og.js で作る
  hanbun: { from: 'mini/hanbun/og.png' }, // og.png は tools/make-hanbun-og.js で作る
  reflow: { from: 'mini/reflow/og.png' }, // node tools/make-reflow-og.js で作る
  mebunryo: { from: 'mini/mebunryo/og.png' }, // もとは tools/make-mebunryo-og.js で作る
  smartphone: {
    bg: '#34C3B5', title: [[['スマホ', 'w']], [['依存性', 'y'], ['診断', 'w']]],
    sub: 'あなたの1日は…？', box: ['⏱', '？', '時間'], art: '📱',
  },
  kaishain: {
    bg: '#FF9F43', title: [[['会社員', 'w']], [['人生', 'y'], ['ガチャ', 'w']]],
    sub: '新卒からFIREまで5分！', art: '💼',
  },
  isekai: {
    bg: '#6C7BF2', title: [[['異世界', 'w']], [['転生', 'y'], ['ガチャ', 'w']]],
    sub: 'トラックは来なかった。', art: '🗡️',
  },
  owarai: {
    bg: '#E8384F', title: [[['芸人', 'w']], [['スロット', 'y']]],
    sub: '芸歴10年で決勝へ！', art: '🎤',
  },
  juken: {
    bg: '#3B82F6', title: [[['合格', 'y']], [['スロット', 'w']]],
    sub: 'E判定から逆転合格！', art: '🌸',
  },
  haishin: {
    bg: '#FF6FA3', title: [[['配信者', 'w']], [['人生', 'y'], ['ガチャ', 'w']]],
    sub: '同接1人（母）から伝説へ！', art: '🎙️',
  },
};

// 濃紺のフチを text-shadow で全方向に重ねて作る（w=太さ px、d=下の厚み px）
function outline(w, d) {
  const s = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    s.push(`${(Math.cos(a) * w).toFixed(1)}px ${(Math.sin(a) * w).toFixed(1)}px 0 #22264B`);
  }
  for (let y = 1; y <= d; y++) s.push(`0 ${w + y}px 0 #22264B`);
  return s.join(',');
}

function html(p) {
  const lines = p.title.map((line) => '<div>' + line.map(([t, c]) => `<span class="${c}">${esc(t)}</span>`).join('') + '</div>').join('');
  const box = p.box ? `<div class="box"><b>${esc(p.box[0])}</b><i>${esc(p.box[1])}</i><b>${esc(p.box[2])}</b></div>` : '';
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@800;900&display=block" rel="stylesheet">
<style>
body{margin:0;width:1200px;height:630px;overflow:hidden;background:${p.bg};font-family:'M PLUS Rounded 1c',sans-serif;position:relative}
.c{position:absolute;border-radius:50%;background:rgba(255,255,255,.16)}
.rays{position:absolute;inset:0;background:repeating-conic-gradient(from 0deg at 82% 55%,rgba(255,255,255,.07) 0 8deg,transparent 8deg 20deg)}
h1{position:absolute;left:64px;top:${p.box ? 40 : 70}px;margin:0;font-weight:900;font-size:144px;line-height:1.12;letter-spacing:.02em}
h1 div:first-child{font-size:118px}
.y{color:#FFD93B;text-shadow:${outline(10, 8)}}
.w{color:#fff;text-shadow:${outline(10, 8)}}
.sub{position:absolute;left:72px;top:${p.box ? 395 : 440}px;font-size:54px;font-weight:900;color:#fff;text-shadow:${outline(6, 4)}}
.box{position:absolute;left:70px;top:480px;width:560px;height:104px;background:#fff;border:6px solid #22264B;border-radius:22px;box-shadow:0 8px 0 #22264B;display:flex;align-items:center;justify-content:space-between;padding:0 40px;box-sizing:border-box}
.box b{font-size:50px;color:#22264B}.box i{font-style:normal;font-size:84px;color:#b9bcc8}
.art{position:absolute;right:46px;top:180px;font-size:250px;line-height:1;transform:rotate(-8deg);filter:drop-shadow(0 10px 0 rgba(34,38,75,.35))}
.spark{position:absolute;right:300px;top:120px;width:110px;height:110px}
</style></head><body>
<div class="rays"></div>
<div class="c" style="width:420px;height:420px;right:-120px;top:-160px"></div>
<div class="c" style="width:260px;height:260px;left:-90px;bottom:-110px"></div>
<div class="art">${p.art}</div>
<svg class="spark" viewBox="0 0 28 28"><g stroke="#FFD93B" stroke-width="3.2" stroke-linecap="round"><path d="M4 12 L9 14"/><path d="M8 4 L11 10"/><path d="M17 2 L16 8"/></g></svg>
<h1>${lines}</h1>
<div class="sub">${esc(p.sub)}</div>
${box}
</body></html>`;
}

(async () => {
  const only = process.argv.slice(2);
  const keys = only.length ? only : Object.keys(THUMBS);
  fs.mkdirSync(path.join(ROOT, OUT), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 0.8 });
  for (const key of keys) {
    const p = THUMBS[key];
    if (!p) { console.error('不明: ' + key); continue; }
    if (p.from) {
      const data = fs.readFileSync(path.join(ROOT, p.from)).toString('base64');
      await page.setContent(`<body style="margin:0"><img src="data:image/png;base64,${data}" style="width:1200px;height:630px;display:block">`, { waitUntil: 'load' });
    } else {
      await page.setContent(html(p), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
    }
    const out = path.join(OUT, key + '.jpg');
    await page.screenshot({ path: path.join(ROOT, out), type: 'jpeg', quality: 84 });
    console.log('書き出し: ' + out);
  }
  await browser.close();
})();
