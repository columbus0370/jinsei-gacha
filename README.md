# 人生ガチャ シリーズ

5分で一つの人生を生きるブラウザゲームのシリーズ。共通エンジンと作品ごとのシナリオデータに分かれている。

## 構成

| パス | 中身 |
| --- | --- |
| `engine/core.js` | 進行・3択・イベント・素質・エンディング判定（画面に依存しない。Nodeでも動く） |
| `engine/ui.js` | 画面・自動セーブ・図鑑・結果カード画像・計測フック |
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

Google アナリティクス4は `assets/analytics.js` が全ページで読み込む（ミニゲームは `AtelaboTrack()` で start / finish / share を送る）。

1. GA4 で測定ID（`G-…`）を作り、`assets/analytics.js` 先頭の `ID` に入れて公開する（空のあいだと atelabo.com 以外では何も送らない）。GA4 の「カスタム定義」に、イベント単位で `game`・`ref`・`replay`・`mode` を登録するとゲーム別に見られる。
2. 結果シェアからの流入は、参照元 `share` / `x_share`、メディア `social`、キャンペーン `result_share`、手動広告コンテンツ＝ゲームのid で出る。
3. 新しいページは `</head>` の前に `<script src="（assetsまでの相対パス）/analytics.js"></script>` を `defer` なしで足す。送る内容を増やしたら `privacy.html` も直す。

---

# アテラボ（当てる系の診断ゲーム）

人生ガチャと同じサイトに同居する、質問への答えから「数字」を当てるゲーム。トップページ（`index.html`）が両シリーズのハブ。

| パス | 中身 |
| --- | --- |
| `index.html` / `about.html` / `privacy.html` / `guidelines.html` | サイトのトップ・運営者情報・プライバシーポリシー・配信ガイドライン |
| `catalog.js` | サイト内のゲーム一覧（新作はここに1行足す） |
| `ateru/engine/estimator.js` | 推定エンジン（ベイズ更新＋情報量最大の質問選び。Nodeでも動く） |
| `ateru/engine/ui.js` / `ateru.css` | 画面・結果画像・フィードバック・計測フック |
| `ateru/<ゲーム>/questions.js` | ゲームの中身（候補の区間・全国の分布・質問と選択肢ごとの平均と幅・出典） |
| `ateru/engine/pick.js` / `pick.css` | 数字ではなく「1つの答え」を当てるゲーム用の画面（`ateru/shusshin/`）。中身は `game.js` の `ATERU_PICK` に書く。使い方はファイル先頭 |
| `tools/shusshin-sim.js` | 出身地当ての自動プレイ（県ごとの当たりやすさ） |
| `tools/ateru-sim.js` | 自動プレイで当て精度と平均質問数を確認 |
| `articles/` | 攻略・解説記事（アドセンス審査と検索の入口） |

新しいゲームは `ateru/smartphone` をコピーして `questions.js` を書き換え、`node tools/ateru-sim.js ateru/<ゲーム> 3000` で精度を見てから `catalog.js` に追加する。

広告枠は `.ad-slot`（スタート画面の下・結果画面のPR枠より下・記事の最後・トップの一覧の下・スロットのホーム画面）だけ。プレイ中の画面とポップアップ（スロットの結果など `<dialog>` の中）には置かない。ボタンやリンクとは上下150pxあける。

アドセンス（パブリッシャーID `ca-pub-7733061157150712`）のタグと確認用メタタグは、広告を出すページの `<head>` に直接書いている。ルートの `ads.txt` も同じID。枠の中身は `assets/ads.js` が入れ、審査に通ったらファイル先頭の `SLOT`（レスポンシブのディスプレイ広告ユニットのID）を書くと各ページの `.ad-slot` に広告が出る。新しいページに広告を出すときは、`<head>` にタグとメタタグをコピーし、`.ad-slot` を置き、`</body>` の前に `<script src="/assets/ads.js" defer></script>` を足す。アドセンスの「自動広告」はゲームのボタン付近にも広告を出すので、オンにしない。

---

# 育成スロット（1ボタンで期間を回して育てるシリーズ）

スロットを1回まわすと一定の期間が進み、6つの能力と1本の「段位」が伸びる。節目に2択、最後に判定、受かれば後半へ。PRO GAMER SLOT の構造を参考にした共通エンジンと、作品ごとのシナリオに分かれている。

| パス | 中身 |
| --- | --- |
| `slot/engine/core.js` | 進行・段位・能力の伸び・2択・最終判定・後半ステージ（画面に依存しない。Nodeでも動く） |
| `slot/engine/ui.js` | 画面・回転演出・カットイン・合格発表・効果音（Web Audioで合成）・保存・記録・X投稿・計測フック |
| `slot/engine/style.css` | 共通の見た目（色とフォントは各作品の index.html の `:root` で上書き） |
| `slot/owarai/` | 売れたい!! 芸人スロット（芸歴10年→漫才大会の決勝→ブレイク編） |
| `slot/juken/` | 合格スロット（志望校を選ぶ→高1〜高3→合格発表→浪人編） |
| `tools/slot-sim.js` | 自動プレイでバランス確認（`node tools/slot-sim.js slot/owarai 5000`） |
| `tools/slot-test.js` | ルール部分のテスト（`node tools/slot-test.js`） |

新しい作品は `slot/owarai` をコピーして `scenario.js`（能力名・段位表・期間・2択・判定・エンディング）と `index.html` の色を書き換え、シミュレーションで確率を見てから `catalog.js` に1行足す。保存キーは `slot:<作品id>:save` / `:records`。

---

# ゲームページの共通の見た目

当てる系・人生ガチャ・ミニゲームのページは、トップ（`site.css`）と同じ「濃紺フチ＋ステッカー風＋極太丸ゴシック（M PLUS Rounded 1c）」にそろえている。

| パス | 中身 |
| --- | --- |
| `assets/atelabo-game.css` | 各エンジンの CSS の後に読み込んで、線・影・ボタン・文字をサイトでそろえる（作品ごとの `theme` の色はそのまま） |
| `assets/atelabo-game.js` | ヘッダー（ロゴ＋ホームへ）・タイトルの絵（`catalog.js` の `thumb`）・種類と目安時間のチップ・結果画面の「ほかのゲーム」カード・フッター |
| `assets/atelabo-share.js` | 結果のシェアと画像の保存（スマホは共有メニューに画像と文、PCなどは保存して添付する案内）。人生ガチャと当てる系の `ui.js` が使う |
| `assets/atelabo-mini.css` | ミニゲームの土台（ページの並び・プレイ中の画面固定・ダイアログ・シェア文の箱など） |
| `assets/atelabo-home.css` | ホームへ戻るボタン（スロットでも使う） |

読み込む順番は `catalog.js` → `assets/atelabo-game.js` → 各エンジンの `ui.js`。`atelabo-game.js` が読めなかった時は、各エンジンが今までの素朴な見た目で出す。スロットは作品ごとの世界観を優先して、ホームへ戻るボタンだけ共通にしている。

育成スロットに「毎ターンの行動」を足すときは、`scenario.js` に `actions`（出すカード）・`act`（効果）・`gauge`（体力など）を書く。最終判定の前に選ばせるときは `beforeJudge` と `submit`。どちらも書かなければ従来どおり1ボタンで動く（例：`slot/juken/`）。`node tools/slot-sim.js slot/juken 3000` で遊び方ごとの合格率が出る。`slot/engine/` や `scenario.js` を変えたら、各 `index.html` の `?v=` の日付も変える（古い版との混在防止）。

## ミニゲームの作り方（`mini/<ゲーム>/index.html`）

いちばん短い見本は `mini/hanbun/`。

1. `<head>` で `atelabo-home.css` → `atelabo-mini.css` → `atelabo-game.css` の順に読み込み、その後の `<style>` で `:root` の `--accent`（ゲームの色）と `--bg`（背景）を決める。
2. 画面ごとに `<main class="app">` を作り、`hidden` で切り替える。共通の部品は置き場所だけ書く: `<div data-al="head"></div>`（ロゴとホーム）・`hero`（トップと同じ絵とチップ。中に `<canvas>` を書くと、絵の代わりにそれが枠に入る）・`others`（ほかのゲーム）・`foot`（フッター）。`catalog.js` と `atelabo-game.js` を読み込んだ後、スクリプトの最初で `AtelaboGame.fill('../../', '<catalog.js の id>')` を呼ぶと中身が入る。
3. タイトルは `.title-screen` の中に `hero` → `h1` → `.tagline`（黄色マーカー）→ `.desc` → `.btn.btn-primary` / `.btn.btn-sub`。遊び方や記録は `.panel` に入れる。
4. 結果は `.result` の中に 結果画像（`.card-preview`）→ `.btn.btn-share` → 画像を保存 → もう一度（`.btn-primary`）→ `others`。横に2つ並べるボタンは `.m-row`、シェア文は `.m-text`、ダイアログは `.m-dialog`、下から出るシートは `.sheet-bg` と `.sheet`。
5. プレイ中だけ `<html>` に `is-playing` を付け、画面を切り替えたら `scrollTo(0, 0)` する（タイトルを下までスクロールして始めても位置がずれない）。プレイ画面にはフッター・ほかのゲーム・広告を置かない。
6. `catalog.js` に1行足し、`og.png`（1200×630）と、`tools/make-thumbs.js` でサムネイルを作る。共通の CSS / JS を直したら、読み込む全ページの `?v=` を上げる。

## ミニゲーム「フリーハンド都道府県」（`mini/freehand/`）

| パス | 中身 |
| --- | --- |
| `index.html` | 画面・結果画像・シェア（スマホは共有メニューに画像と文を渡す） |
| `logic.js` | 採点（甘さは `BASE`・`EASY`・`CURVE`・`FULL`。変えたら `node tools/freehand-sim.js` で点数の分布を見る） |
| `titles.js` | 地方と称号の一覧（称号はここに足す） |
| `prefs.js` | 県の形。Natural Earth（パブリックドメイン・商用可）から `tools/freehand-prefs.js` で生成 |

記録は端末の中（localStorage の `freehand-pref-v1`）だけに残る。県の番号や点数の基準を変えると、遊んだ人の称号が変わるので注意。

## ミニゲーム「リフロー」（`mini/reflow/`）

1本の並びを折り返して見せ、決まった枚数だけ消して縦の色をそろえるパズル。毎日5問と難問100。

最後の行は途中で終わってもよい。毎日の問題は 2027-01-01 の分から（`logic.js` の `TAIL_FROM`）、難問は全部がこの作り方で、残る枚数から列数は読めない。

| パス | 中身 |
| --- | --- |
| `index.html` | 画面・結果画像・シェア（`atelabo-share.js`） |
| `logic.js` | 問題の生成と判定。毎日の問題は日付から端末の中で作る。難しさは `LEVELS` |
| `hard.js` | 難問100（`node tools/make-reflow-hard.js` で作る） |
| `tools/reflow-sim.js` | 答えが1通りか・重複・列数の偏りの確認（`node tools/reflow-sim.js 365` と `node tools/reflow-sim.js hard`） |
| `tools/make-reflow-og.js` | `og.png` を作る |

`logic.js` の `LEVELS`・`genPuzzle` や `hard.js` を公開後に変えると、同じ日・同じ番号でも前と違う問題になり、途中の記録も合わなくなるので注意。難問は `?hard=番号` で直接開ける（シェアのリンク）。`?date=YYYY-MM-DD` は確認用。記録は端末の中（`reflow-v1:…`）だけに残る。

## ミニゲーム「穴あけ折り紙」の全国ランキング（`mini/anaake/`）

毎日のセット（4問の合計タイム）と難問100（1問ごと）の、最初の1回のタイムを競う（難問は★を取りに何度でも解き直せるが、タイムとヒントの記録は初回のまま）。サーバーは `server/aizuchi-api/origami.php`（設置手順は同じフォルダの README）。つながらないときは入口が出ないだけで、ゲームは普通に遊べる。

端末の保存は進行が `origami-v1:…`、ランキング用（開始トークンと登録済みの印）が `origami-rank-v1`。名前と端末IDは相槌タイムカードの `aizuchi-name-v1`・`aizuchi-player-v1` を共用する。ヒントを使った記録・練習（`?seed=`）・日付指定（`?date=`）・`?noanim` は対象外。

---

# BGM（`assets/atelabo-bgm.js` と `assets/bgm/<id>.js`）

曲は音声ファイルを使わず、楽譜データから Web Audio で合成している（すべてオリジナル）。エンジンは共通、曲は1ゲーム1ファイルで、そのページの曲だけ読み込む。相槌タイムカードだけは自前の BGM を持つ。

1. `assets/bgm/<id>.js` を作り、`AtelaboBGM.add('<id>', {…})` で書く。`bpm`・`beats`（1小節の拍数）・`grid`（1拍の刻み）・`swing`・`chords`（小節を `|` で区切った和音）・`starts`（次に始める時の頭の候補の小節）・`dyn`（部ごとの強弱）・`parts`（楽器ごとの譜面）・`end`（締めの和音）。
2. `parts` の書き方: `i`=楽器、`v`=音量、`p`=左右、`r`=残響。譜面は `m`（旋律。`音名.長さ`、`r`=休符、`'`=強く、`,`=弱く、`^`=しゃくり上げ）か、小節ごとの型 `c`（和音）・`b`（低音。r=根音 5=5度 a=次の音の半音下）・`a`（分散和音の番号）・`d`（打楽器）。`-` は伸ばす、`.` は休み。`{小節: '型|型'}` で途中から変える。旋律のパートには `lead: 1`。
3. 音量（`gain`）は、1周を書き出して −26 LUFS にそろえる（`AtelaboBGM._.render(OfflineAudioContext, id, 周回数)` で書き出せる）。効果音が小さいスロットは `play: 0.6` で下げている。
4. ページでは、ゲーム本体より前に `atelabo-bgm.js` → `bgm/<id>.js` を読み込み、開始ボタンの処理の中で `play()`、結果で `finish()`、タイトルへ戻る時に `stop()`、遊び方を開いた時に `pause()`、効果音を聞かせたい時に `level(0.3)`。画面を隠した時の停止と再開、iPhone の中断からの復帰はエンジンがする。タイトルでは鳴らさない。
5. 音ボタンはプレイ画面に `AtelaboBGM.button()` を置く（保存は `atelabo:sound`。目分量マスターも同じ設定を使う）。スロットは自分の「音」ボタンから `use(オン/オフ)` で伝える。
6. エンジンや曲を直したら、読み込む全ページの `?v=` を上げる。
