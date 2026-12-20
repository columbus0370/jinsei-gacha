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
| `tools/make-title-pages.js` | エンディング・称号一覧の記事を出現率から作る（`--write` の後に実行） |

## 新しい作品の作り方

1. `games/kaishain` をフォルダごとコピーして名前を変える
2. `scenario.js` の中身を書き換える（エンジンは触らない）。エンディングに出す3つの数字は `summary`、引退ボタンの確認文は `fire.confirm` で変えられる（例：`games/isekai`）
3. `node tools/simulate.js games/<作品> 5000` で偏りを確認し、`--write` で出現率を書き出す
4. `index.html` のタイトル・説明・OGP画像のURLを書き換える

## 手元で動かす

```
python3 -m http.server 8000
# http://localhost:8000/games/kaishain/ を開く
```

## 公開

GitHub Pages（Settings → Pages → Branch: main / root）。独自ドメイン https://atelabo.com/ （エックスサーバーで取得、DNSはエックスサーバーでGitHub Pages向けに設定）。URL例 `https://atelabo.com/games/kaishain/`。

## 計測

`engine/ui.js` の `track()` が、ページにアクセス解析（GA4 の gtag か GoatCounter）が入っていれば start / turn / reveal / fire / ending / share / download を送る。流入元は URL の `?ref=` で見分ける（X投稿ボタン経由は `?ref=x_share`）。

---

# アテラボ（当てる系の診断ゲーム）

人生ガチャと同じサイトに同居する、質問への答えから「数字」を当てるゲーム。トップページ（`index.html`）が両シリーズのハブ。

| パス | 中身 |
| --- | --- |
| `index.html` / `about.html` / `privacy.html` / `guidelines.html` | サイトのトップ・運営者情報・プライバシーポリシー・配信ガイドライン |
| `catalog.js` | サイト内のゲーム一覧（新作はここに1行足す） |
| `ateru/engine/estimator.js` | 推定エンジン（ベイズ更新＋情報量最大の質問選び。Nodeでも動く） |
| `ateru/engine/ui.js` / `ateru.css` | 画面・結果画像・X投稿・フィードバック・計測フック |
| `ateru/<ゲーム>/questions.js` | ゲームの中身（候補の区間・全国の分布・質問と選択肢ごとの平均と幅・出典） |
| `tools/ateru-sim.js` | 自動プレイで当て精度と平均質問数を確認 |
| `articles/` | 攻略・解説記事（アドセンス審査と検索の入口） |

新しいゲームは `ateru/smartphone` をコピーして `questions.js` を書き換え、`node tools/ateru-sim.js ateru/<ゲーム> 3000` で精度を見てから `catalog.js` に追加する。

広告枠は `.ad-slot`（スタート画面の下・結果画面）だけ。プレイ中の画面には置かない。アドセンス審査に通ったら中にタグを入れる。
