<?php
// config.php にコピーして、DBのパスワードだけ入れる（config.php はリポジトリに入れない）
return [
  'db_dsn'  => 'mysql:host=localhost;dbname=columbus520_atelabo;charset=utf8mb4',
  'db_user' => 'columbus520_atelabo',
  'db_pass' => 'ここにMySQLユーザーのパスワード',
  // 空なら初回アクセス時に .secret を自動生成して使う
  'secret'  => '',
  // ランキングを呼んでよいページのオリジン
  'origins' => ['https://atelabo.com', 'https://www.atelabo.com'],
];
