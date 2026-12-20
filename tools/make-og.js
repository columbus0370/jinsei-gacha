// SNSで共有したときのサムネイル画像（og.png、1200x630）を作る
// 使い方: node tools/make-og.js          → 全部書き出す
//         node tools/make-og.js nenshu   → 指定したものだけ
// 人生ガチャの games/*/og.png は別に作ってあるので、ここではトップ・当てる・ミニゲームを扱う
'use strict';
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const esc = (t) => String(t).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);

// badge: 上の丸枠 / title: [黒, 色] の2行 / tagline: 一言 / sub: 補足 / art: 右側の絵文字
const PAGES = {
  top: {
    out: 'og.png', accent: '#3d7bff', bg: '#f3f7ff', ink: '#14213d',
    badge: '無料ブラウザゲーム', title: ['アテ', 'ラボ'], oneLine: true,
    tagline: '質問に答えるだけで、あなたの「数字」を当てる研究所。', tagSize: 38,
    chips: ['📱 当てる', '💼 人生ガチャ', '✂️ ミニゲーム'], art: '🔍',
  },
  nenshu: {
    out: 'ateru/nenshu/og.png', accent: '#1f9d6b', bg: '#f1faf5', ink: '#13281f',
    badge: 'アテラボ｜当てるシリーズ', title: ['あなたの', '年収当て'],
    tagline: '金額は一度も聞かずに、\n年収を当てます。', sub: '働き方の質問だけ・国税庁の統計で推理・約2分', art: '💴',
  },
  smartphone: {
    out: 'ateru/smartphone/og.png', accent: '#3d7bff', bg: '#f3f7ff', ink: '#14213d',
    badge: 'アテラボ｜当てるシリーズ', title: ['スマホ', '使用時間当て'],
    tagline: '習慣の質問だけで、\n1日のスマホ時間を当てます。', sub: '使用時間そのものは聞きません・約2分', art: '📱',
  },
  anaake: {
    out: 'mini/anaake/og.png', accent: '#d24a35', bg: '#f7efe0', ink: '#2d2a32',
    badge: 'アテラボ｜ミニゲーム', title: ['穴あけ折り紙', '逆算パズル'], titleSize: 108,
    tagline: '広げた穴の模様がお題。\n折って、パンチして、同じ形に。', sub: '毎日4問＋難問100', art: '✂️',
  },
  aizuchi: {
    out: 'mini/aizuchi/og.png', accent: '#d23b2a', bg: '#e3e8df', ink: '#1c2740',
    badge: 'アテラボ｜ミニゲーム', title: ['相槌', 'タイムカード'],
    tagline: '上司の長話に、正しい相槌を。\n目指せ、定時退社。', sub: '「なるほど」「さすがです」を選んで押すリズムゲーム', art: '🗣️',
  },
};

function html(p) {
  const title = p.oneLine
    ? `<h1 class="one">${esc(p.title[0])}<span>${esc(p.title[1])}</span></h1>`
    : `<h1>${esc(p.title[0])}<br><span>${esc(p.title[1])}</span></h1>`;
  const chips = p.chips ? `<div class="chips">${p.chips.map((c) => `<b>${esc(c)}</b>`).join('')}</div>` : '';
  const sub = p.sub ? `<p class="sub">${esc(p.sub)}</p>` : '';
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@500;700;900&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;background:${p.bg};color:${p.ink};font-family:'Noto Sans JP',sans-serif;
  border-top:16px solid ${p.accent};border-bottom:16px solid ${p.accent};position:relative}
.wrap{position:absolute;left:80px;top:0;bottom:0;right:80px;display:flex;flex-direction:column;justify-content:center}
.badge{align-self:flex-start;font-size:30px;font-weight:700;letter-spacing:.12em;color:${p.accent};border:4px solid ${p.accent};border-radius:999px;padding:2px 26px}
h1{font-family:'Noto Sans JP',sans-serif;font-weight:900;font-size:120px;line-height:1.12;margin:22px 0 26px;letter-spacing:.02em}
h1.one{font-size:170px;margin:10px 0 18px}
${p.titleSize ? `h1{font-size:${p.titleSize}px}` : ''}
h1 span{color:${p.accent}}
.tag{font-size:${p.tagSize || 42}px;font-weight:700;line-height:1.4}
.sub{font-size:28px;font-weight:700;color:#6b6f80;margin-top:18px}
.chips{display:flex;gap:18px;margin-top:30px}
.chips b{font-size:32px;font-weight:700;background:#fff;border:3px solid ${p.accent};color:${p.ink};border-radius:999px;padding:6px 26px}
.art{position:absolute;right:${p.oneLine ? 110 : 90}px;top:${p.oneLine ? 90 : 150}px;font-size:${p.oneLine ? 220 : 260}px;line-height:1;
  font-family:'Noto Color Emoji';transform:rotate(-8deg);filter:drop-shadow(0 10px 0 rgba(0,0,0,.08))}
</style></head><body>
<div class="art">${p.art}</div>
<div class="wrap"><div class="badge">${esc(p.badge)}</div>${title}<p class="tag">${esc(p.tagline).replace(/\n/g, '<br>')}</p>${sub}${chips}</div>
</body></html>`;
}

(async () => {
  const only = process.argv.slice(2);
  const keys = only.length ? only : Object.keys(PAGES);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const k of keys) {
    const p = PAGES[k];
    if (!p) { console.error('不明: ' + k); continue; }
    await page.setContent(html(p), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(ROOT, p.out) });
    console.log('書き出し: ' + p.out);
  }
  await browser.close();
})();
