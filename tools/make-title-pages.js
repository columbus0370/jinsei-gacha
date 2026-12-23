// 人生ガチャの「エンディング・称号一覧」記事を、シナリオと出現率から作る
// 使い方: node tools/make-title-pages.js games/<作品>   → articles/<作品>-list.html を書き出す
// 出現率を更新したら（simulate.js --write の後）もう一度実行する
'use strict';
const fs = require('fs');
const path = require('path');
const dir = process.argv[2];
if (!dir) { console.error('使い方: node tools/make-title-pages.js games/<作品>'); process.exit(1); }
const sc = require(path.resolve(dir, 'scenario.js'));
global.window = {};
require(path.resolve(dir, 'rates.js'));
const rates = global.window.SCENARIO_RATES;
const esc = (t) => String(t).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
const rate = (r) => (r == null ? '—' : r + '%');

const endings = sc.endings.map((e) => ({ name: e.name, r: rates.endings[e.id] }));
const titles = sc.titles.map((t) => ({ name: t.name, r: rates.titles[t.id] })).sort((a, b) => a.r - b.r);
const rarest = titles.slice(0, 3).map((t) => '「' + t.name + '」（' + t.r + '%）').join('、');
const top = endings.slice().sort((a, b) => b.r - a.r)[0];
const gamePath = '../' + dir.replace(/\\/g, '/').replace(/\/?$/, '/');

const body = '<p>' + esc(sc.title) + 'のエンディングは全' + endings.length + '種類、称号は全' + titles.length + '種類です。いちばん出やすいエンディングは「' + esc(top.name) + '」（' + top.r + '%）、出にくい称号は' + esc(rarest) + 'です。</p>' +
  '<p>出現率は、自動プレイで' + rates.runs.toLocaleString('ja-JP') + '回遊ばせたときに、そのエンディング・称号が出た割合です（選び方によって実際の出やすさは変わります）。</p>' +
  '<h2>エンディング一覧</h2><table style="width:100%;font-size:14px;border-collapse:collapse">' +
  '<tr><th style="text-align:left">エンディング</th><th style="text-align:right">出現率</th></tr>' +
  endings.map((e) => '<tr><td>' + esc(e.name) + '</td><td style="text-align:right">' + rate(e.r) + '</td></tr>').join('') + '</table>' +
  '<h2>称号一覧（出にくい順）</h2><table style="width:100%;font-size:14px;border-collapse:collapse">' +
  '<tr><th style="text-align:left">称号</th><th style="text-align:right">出現率</th></tr>' +
  titles.map((t) => '<tr><td>' + esc(t.name) + '</td><td style="text-align:right">' + rate(t.r) + '</td></tr>').join('') + '</table>' +
  '<p>称号の条件は、遊んで見つけてもらうためにここでは書いていません。ゲーム内の「図鑑」で、手に入れた称号を確かめられます。</p>' +
  '<p><a class="btn btn-primary" href="' + gamePath + '?ref=article">' + esc(sc.title) + 'で遊ぶ</a></p>';

const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(sc.title)} エンディング・称号一覧と出現率｜アテラボ</title>
<meta name="description" content="${esc(sc.title)}の全エンディング${endings.length}種類・全称号${titles.length}種類と、自動プレイ${rates.runs}回で調べた出現率の一覧。">
<meta property="og:type" content="article">
<meta property="og:site_name" content="アテラボ">
<meta property="og:title" content="${esc(sc.title)} エンディング・称号一覧と出現率｜アテラボ">
<meta property="og:description" content="${esc(sc.title)}の全エンディング${endings.length}種類・全称号${titles.length}種類と、自動プレイ${rates.runs}回で調べた出現率の一覧。">
<meta property="og:url" content="https://atelabo.com/articles/${sc.id}-list.html">
<meta property="og:image" content="https://atelabo.com/${gamePath.slice(3)}og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="../ateru/engine/ateru.css">
<script src="../assets/analytics.js"></script>
<meta name="google-adsense-account" content="ca-pub-7733061157150712">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7733061157150712" crossorigin="anonymous"></script>
</head>
<body>
<main class="app page">
<header class="site-head"><a class="logo" href="../">アテ<span>ラボ</span></a><a href="./" class="note">読みもの一覧</a></header>
<article>
<h1>${esc(sc.title)} エンディング・称号一覧と出現率</h1>
${body}
</article>
<div class="ad-slot" id="ad-article-end"></div>
<footer class="site-foot"><a href="../about.html">運営者情報</a><a href="../privacy.html">プライバシーポリシー</a><a href="../guidelines.html">配信・動画での利用</a><a href="./">読みもの</a><br>© アテラボ</footer>
</main>
<script src="/assets/ads.js" defer></script>
</body>
</html>
`;
const out = path.join(__dirname, '..', 'articles', sc.id + '-list.html');
fs.writeFileSync(out, html);
console.log('書き出し: ' + path.relative(process.cwd(), out));
