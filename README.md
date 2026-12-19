# 人生ガチャ シリーズ

5分で一つの人生を生きるブラウザゲームのシリーズ。共通エンジンと作品ごとのシナリオデータに分かれている。

## 構成

| パス | 中身 |
| --- | --- |
| `engine/core.js` | 進行・3択・イベント・素質・エンディング判定（画面に依存しない。Nodeでも動く） |
| `engine/ui.js` | 画面・自動セーブ・図鑑・結果カード画像・X投稿・計測フック |
| `engine/style.css` | 共通の見た目（色は作品ごとに上書き） |
| `games/<作品>/scenario.js` | 作品の中身（能力値・素質・ステージ・選択肢・イベント・エンディング・称号） |
| `games/<作品>/rates.js` | 称号の理論上の出現率（自動生成） |
| `tools/simulate.js` | 自動プレイによるバランス確認 |

## 新しい作品の作り方

1. `games/kaishain` をフォルダごとコピーして名前を変える
2. `scenario.js` の中身を書き換える（エンジンは触らない）
3. `node tools/simulate.js games/<作品> 5000` で偏りを確認し、`--write` で出現率を書き出す
4. `index.html` のタイトル・説明・OGP画像のURLを書き換える

## 手元で動かす

```
python3 -m http.server 8000
# http://localhost:8000/games/kaishain/ を開く
```

## 公開

GitHub Pages（Settings → Pages → Branch: main / root）。URLは `https://columbus0370.github.io/jinsei-gacha/games/kaishain/`。

## 計測

`engine/ui.js` の `track()` が、ページにアクセス解析（GA4 の gtag か GoatCounter）が入っていれば start / turn / reveal / fire / ending / share / download を送る。流入元は URL の `?ref=` で見分ける（X投稿ボタン経由は `?ref=x_share`）。
