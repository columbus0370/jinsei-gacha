# 相槌タイムカード 全国ランキング API

ゲーム本体 `mini/aizuchi/` から `https://api.atelabo.com/aizuchi.php` を呼ぶ。置き場所はエックスサーバー（PHP＋MySQL）。
API が落ちていてもゲームは遊べる（全国ランキングの登録欄が出ないだけ）。

## 設置（エックスサーバー）
1. サーバーパネル「サブドメイン設定」で `api.atelabo.com` を追加（無料独自SSLを有効に）
2. 「MySQL設定」でデータベース `columbus520_atelabo` とユーザー `columbus520_atelabo` を作り、ユーザーにそのDBの権限を付ける
3. `config.sample.php` を `config.php` にして、DBのパスワードだけ入れる（署名用の秘密鍵は初回アクセス時に `.secret` として自動生成）
4. `aizuchi.php`・`schema.sql`・`config.php`・`.htaccess` を `atelabo.com/public_html/api.atelabo.com/` にアップロード（テーブルは初回アクセス時に自動作成）
6. `https://api.atelabo.com/aizuchi.php?action=top&mode=normal` が `{"list":[],...}` を返せば完了

## 不正対策（ゆるめ）
- 記録の範囲チェック（通常は 17:36 より早い退勤は不可など）とプレイ時間の下限（開始トークンの時刻から判定）
- 開始トークンは HMAC 署名つきで1回限り、IP ごとに1時間30件まで
- 1端末1件（自己ベストだけ残る）。名前は10文字まで、URL・NGワードは不可
- 本気で改ざんする人は防げない。荒れたら phpMyAdmin で `aizuchi_scores` の行を消す

## ローカル確認
`php -S localhost:8766 -t server/aizuchi-api` と MariaDB で動かし、ゲームを
`http://localhost:8765/mini/aizuchi/?api=http://localhost:8766/aizuchi.php` で開く（`?api=` は localhost のときだけ効く）

---

# 穴あけ折り紙 全国スピードランキング API（`origami.php`）

ゲーム本体 `mini/anaake/` から `https://api.atelabo.com/origami.php` を呼ぶ。相槌タイムカードの API が設置済みなら、**このファイルを1つ足すだけ**で動く（`config.php` と `.secret` は共用。テーブル `origami_scores`・`origami_tokens` は初回アクセス時に自動作成）。
設置前や停止中は、ゲーム側にランキングの入口も登録欄も出ない。

## 設置
1. `origami.php` を `atelabo.com/public_html/api.atelabo.com/`（`aizuchi.php` と同じ場所）にアップロード
2. `https://api.atelabo.com/origami.php?action=top&board=hard:1` を開き、`{"board":"hard:1","list":[],"me":null,"total":0}` と出れば完了
   - `{"error":"server"}` のときはエックスサーバーのエラーログに `origami api: …` の行が出る

## 決まり
- 盤は `daily:YYYY-MM-DD`（日本時間のその日のセット。4問の合計）と `hard:1`〜`hard:100`。記録はミリ秒
- 1端末1盤につき最初の1回だけ登録。後から記録も名前も変わらない
- 開始トークンは盤・端末ID・開始時刻入りの HMAC 署名つき。毎日のセットは日本時間の当日だけ発行し、登録は翌日の終わりまで。難問は30日
- はじくもの: トークンを取ってからの時間より長いタイム（10秒まで許容）、毎日 12秒・難問 4秒より速いタイム（演出だけでそれぞれ約9.4秒・3.4秒かかる）、使用済みのトークン、同じ IP から1時間に60件を超える登録、使えない名前
- ヒント・練習・日付指定の除外は画面側で判断している。保存データを消して、答えを知ったうえで解き直す人や、通信を改ざんする人は防げない。荒れたら phpMyAdmin で `origami_scores` の行を消す（消した記録のトークンは使えないまま）
- 折りや広げる演出の長さを変えたら `DAILY_MIN_MS`・`HARD_MIN_MS` も見直す。難問の並びを変えると、番号ごとの記録が別の問題のものになる

## ローカル確認
上の「ローカル確認」と同じサーバーで、ゲームを `http://localhost:8765/mini/anaake/?api=http://localhost:8766/origami.php` で開く（`config.php` の `origins` に `http://localhost:8765` を足す）
