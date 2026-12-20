# 相槌タイムカード 全国ランキング API

ゲーム本体 `mini/aizuchi/` から `https://api.atelabo.com/aizuchi.php` を呼ぶ。置き場所はエックスサーバー（PHP＋MySQL）。
API が落ちていてもゲームは遊べる（全国ランキングの登録欄が出ないだけ）。

## 設置（エックスサーバー）
1. サーバーパネル「サブドメイン設定」で `api.atelabo.com` を追加（無料独自SSLを有効に）
2. 「MySQL設定」でデータベースとユーザーを作り、ユーザーにそのDBの権限を付ける
3. phpMyAdmin でそのDBを選び `schema.sql` を実行
4. `config.sample.php` を `config.php` にコピーして、DB名・ユーザー・パスワード・`secret`（長いランダム文字列）を入れる
5. `aizuchi.php`・`config.php`・`.htaccess` を `atelabo.com/public_html/api/`（＝サブドメインの公開フォルダ）にアップロード
6. `https://api.atelabo.com/aizuchi.php?action=top&mode=normal` が `{"list":[],...}` を返せば完了

## 不正対策（ゆるめ）
- 記録の範囲チェック（通常は 17:36 より早い退勤は不可など）とプレイ時間の下限（開始トークンの時刻から判定）
- 開始トークンは HMAC 署名つきで1回限り、IP ごとに1時間30件まで
- 1端末1件（自己ベストだけ残る）。名前は10文字まで、URL・NGワードは不可
- 本気で改ざんする人は防げない。荒れたら phpMyAdmin で `aizuchi_scores` の行を消す

## ローカル確認
`php -S localhost:8766 -t server/aizuchi-api` と MariaDB で動かし、ゲームを
`http://localhost:8765/mini/aizuchi/?api=http://localhost:8766/aizuchi.php` で開く（`?api=` は localhost のときだけ効く）
