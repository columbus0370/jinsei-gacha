<?php
// config.php にコピーして値を入れる（config.php はリポジトリに入れない）
return [
  'db_dsn'  => 'mysql:host=localhost;dbname=XXXX_atelabo;charset=utf8mb4',
  'db_user' => 'XXXX_atelabo',
  'db_pass' => '',
  // 長いランダム文字列。トークンの署名に使う（例: openssl rand -hex 32）
  'secret'  => '',
  // ランキングを呼んでよいページのオリジン
  'origins' => ['https://atelabo.com', 'https://www.atelabo.com'],
];
