-- 相槌タイムカード 全国ランキング（エックスサーバーの MySQL/MariaDB）
-- サーバーパネルの phpMyAdmin で、作成したデータベースを選んでこのSQLを実行する
CREATE TABLE IF NOT EXISTS aizuchi_scores (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  mode       ENUM('normal','endless') NOT NULL,
  player     CHAR(32)     NOT NULL,           -- 端末ごとのランダムID（1人1件、自己ベストだけ残す）
  name       VARCHAR(10)  NOT NULL,
  score      SMALLINT UNSIGNED NOT NULL,      -- 通常=退勤時刻（分）小さいほど上 / エンドレス=聞いた本数 大きいほど上
  combo      SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME     NOT NULL,
  updated_at DATETIME     NOT NULL,
  UNIQUE KEY uniq_player (mode, player),
  KEY idx_rank (mode, score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 使い回し防止（1プレイ1回だけ登録できる）と連投制限に使う
CREATE TABLE IF NOT EXISTS aizuchi_tokens (
  nonce      CHAR(32)     NOT NULL PRIMARY KEY,
  ip_hash    CHAR(64)     NOT NULL,
  used_at    DATETIME     NOT NULL,
  KEY idx_ip (ip_hash, used_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
