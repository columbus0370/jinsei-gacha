<?php
/*
 * 穴あけ折り紙 全国スピードランキング API（aizuchi.php と同じフォルダに、このファイルだけ置けば動く）
 *   GET  ?action=top&board=BOARD[&player=ID]   上位50件（＋その端末の順位）と参加人数
 *   GET  ?action=start&board=BOARD&player=ID   プレイ開始時の署名つきトークン
 *   POST ?action=submit (JSON: token, board, player, ms, name)
 *   BOARD は daily:YYYY-MM-DD（日本時間のその日のセット。4問の合計）か hard:1〜hard:100
 *
 * config.php と .secret は aizuchi.php と共用。テーブルは、なければ初回アクセス時に自動で作る。
 * 時刻はすべて PHP 側の UNIX 秒で持つ（DB サーバーの時刻やタイムゾーンに左右されないように）。
 *
 * 1端末1盤につき最初の1回だけ登録できる。開始トークンに端末IDと盤を入れてあるので、ほかの端末・ほかの盤には使えない。
 * 「プレイ時間 > トークンを取ってからの時間」は矛盾として断る（解いた後でトークンを取り直しても登録できない）。
 * 端末の保存データを消して別の端末になりすまし、答えを知った状態で解き直す人までは防げない。
 */
declare(strict_types=1);
ini_set('display_errors', '0');
$cfg = require __DIR__ . '/config.php';
// 署名用の秘密鍵。aizuchi.php と同じ方法（先にアクセスされた方が .secret を作り、もう一方はそれを読む）
if (empty($cfg['secret'])) {
  $sf = __DIR__ . '/.secret';
  if (!is_file($sf)) { @file_put_contents($sf, bin2hex(random_bytes(32)), LOCK_EX); @chmod($sf, 0600); }
  $cfg['secret'] = trim((string)@file_get_contents($sf));
  if (strlen($cfg['secret']) < 32) { http_response_code(500); header('Content-Type: application/json'); echo '{"error":"secret"}'; exit; }
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $cfg['origins'], true)) {
  header('Access-Control-Allow-Origin: ' . $origin);
  header('Vary: Origin');
  header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
  header('Access-Control-Allow-Headers: Content-Type');
}
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

const TOP_N = 50;
const DAY = 86400;
const HARD_LIMIT = 30 * DAY;      // 難問: 開始から登録までの期限（毎日のセットは翌日の終わりまで）
const TOKEN_KEEP = 40 * DAY;      // 使ったトークンの記録。いちばん長い期限より長く残す
// 折る・広げる演出だけで 毎日のセットは約9.4秒、難問は約3.4秒かかる。それに操作の時間を足した下限
const DAILY_MIN_MS = 12000;
const HARD_MIN_MS = 4000;
const SLACK_MS = 10000;           // 開始の通信が遅れて届く分の許容
const RATE_PER_HOUR = 60;         // 同じ回線（IP）から1時間に登録できる数

const TABLES = [
  "CREATE TABLE IF NOT EXISTS origami_scores (
    id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    board      VARCHAR(16)  CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    player     CHAR(32)     CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    name       VARCHAR(10)  NOT NULL,
    ms         INT UNSIGNED NOT NULL,
    created_at INT UNSIGNED NOT NULL,
    UNIQUE KEY uniq_player (board, player),
    KEY idx_rank (board, ms, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
  "CREATE TABLE IF NOT EXISTS origami_tokens (
    nonce   CHAR(32)     CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
    ip_hash CHAR(64)     CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    used_at INT UNSIGNED NOT NULL,
    KEY idx_ip (ip_hash, used_at),
    KEY idx_used (used_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
];

function out(int $code, array $body): void { http_response_code($code); echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function ub64u(string $s): string { return (string)base64_decode(strtr($s, '-_', '+/')); }
function sign(string $payload, array $cfg): string { return b64u(hash_hmac('sha256', 'origami|' . $payload, $cfg['secret'], true)); }
function jst(int $t, string $format): string { return (new DateTimeImmutable('@' . $t))->setTimezone(new DateTimeZone('Asia/Tokyo'))->format($format); }
function str_in(array $a, string $k): string { return isset($a[$k]) && is_string($a[$k]) ? $a[$k] : ''; }

/** 盤の名前を調べて ['kind' => daily|hard, 'day' => その日の0時（日本時間）の UNIX 秒] を返す。おかしければ 400 */
function board_of(string $b): array {
  if (preg_match('/\Ahard:([1-9][0-9]?|100)\z/', $b)) return ['kind' => 'hard', 'day' => 0];
  if (preg_match('/\Adaily:(20[0-9]{2})-([0-9]{2})-([0-9]{2})\z/', $b, $m) && checkdate((int)$m[2], (int)$m[3], (int)$m[1])) {
    return ['kind' => 'daily', 'day' => (new DateTimeImmutable(substr($b, 6) . ' 00:00:00', new DateTimeZone('Asia/Tokyo')))->getTimestamp()];
  }
  out(400, ['error' => 'board']);
}
function player_of(string $p): string { if (!preg_match('/\A[0-9a-f]{32}\z/', $p)) out(400, ['error' => 'player']); return $p; }

// 名前の規則は aizuchi.php と同じ
function clean_name(string $s): ?string {
  $s = preg_replace('/[\p{C}\s]+/u', ' ', $s);           // 制御文字・改行を消す
  $s = trim((string)$s);
  if ($s === '' || mb_strlen($s) > 10) return null;
  if (preg_match('/https?:|www\.|\.com|@/i', $s)) return null;   // 宣伝・URL
  $flat = mb_strtolower(preg_replace('/[\s\p{P}\p{S}]/u', '', $s));
  foreach (['死ね', 'しね', '殺す', 'ころす', 'ちんこ', 'まんこ', 'セックス', 'sex', 'fuck', 'shit', 'nigger', 'ガイジ', 'きちがい', 'キチガイ'] as $ng) {
    if ($flat !== '' && mb_strpos($flat, mb_strtolower($ng)) !== false) return null;
  }
  return $s;
}

function top(PDO $pdo, string $board, string $player): array {
  $st = $pdo->prepare('SELECT player, name, ms, created_at FROM origami_scores WHERE board=? ORDER BY ms, id LIMIT ' . TOP_N);
  $st->execute([$board]);
  $list = array_map(fn($r) => ['name' => $r['name'], 'ms' => (int)$r['ms'], 'd' => jst((int)$r['created_at'], 'n/j'),
    'me' => $player !== '' && hash_equals($r['player'], $player)], $st->fetchAll());
  $me = null;
  if ($player !== '') {
    $st = $pdo->prepare('SELECT id, name, ms FROM origami_scores WHERE board=? AND player=?');
    $st->execute([$board, $player]);
    if ($r = $st->fetch()) {
      $st2 = $pdo->prepare('SELECT COUNT(*) FROM origami_scores WHERE board=? AND (ms < ? OR (ms = ? AND id < ?))');
      $st2->execute([$board, $r['ms'], $r['ms'], $r['id']]);
      $me = ['rank' => (int)$st2->fetchColumn() + 1, 'ms' => (int)$r['ms'], 'name' => $r['name']];
    }
  }
  $st = $pdo->prepare('SELECT COUNT(*) FROM origami_scores WHERE board=?');
  $st->execute([$board]);
  return ['board' => $board, 'list' => $list, 'me' => $me, 'total' => (int)$st->fetchColumn()];
}

function start(array $cfg): void {
  $board = str_in($_GET, 'board');
  $b = board_of($board);
  $player = player_of(str_in($_GET, 'player'));
  $now = time();
  // 毎日のセットは、日本時間の当日だけ始められる
  if ($b['kind'] === 'daily' && ($now < $b['day'] || $now >= $b['day'] + DAY)) out(400, ['error' => 'date']);
  $payload = b64u(json_encode(['b' => $board, 'p' => $player, 't' => $now, 'n' => bin2hex(random_bytes(16))]));
  out(200, ['token' => $payload . '.' . sign($payload, $cfg)]);
}

function submit(PDO $pdo, array $cfg): void {
  $in = json_decode((string)file_get_contents('php://input', false, null, 0, 4096), true);
  if (!is_array($in)) out(400, ['error' => 'body']);
  [$payload, $sig] = array_pad(explode('.', str_in($in, 'token'), 2), 2, '');
  if (!hash_equals(sign($payload, $cfg), $sig)) out(400, ['error' => 'token']);
  $tk = json_decode(ub64u($payload), true);
  $board = str_in($in, 'board');
  $player = str_in($in, 'player');
  if (!is_array($tk) || str_in($tk, 'b') !== $board || !hash_equals(str_in($tk, 'p'), $player)) out(400, ['error' => 'token']);
  $b = board_of($board);
  player_of($player);

  $now = time();
  $age = $now - (int)$tk['t'];
  if ($b['kind'] === 'daily' ? $now >= $b['day'] + 2 * DAY : $age > HARD_LIMIT) out(400, ['error' => 'expired']);

  $name = clean_name(str_in($in, 'name'));
  if ($name === null) out(400, ['error' => 'name']);
  $ms = is_int($in['ms'] ?? null) ? $in['ms'] : -1;
  $min = $b['kind'] === 'daily' ? DAILY_MIN_MS : HARD_MIN_MS;
  if ($ms < $min || $ms > $age * 1000 + SLACK_MS) out(400, ['error' => 'score']);

  // すでに登録済み: 記録は変えない。同じ内容の送り直し（返事だけ届かなかったとき）には、いまの順位を返す
  $st = $pdo->prepare('SELECT ms FROM origami_scores WHERE board=? AND player=?');
  $st->execute([$board, $player]);
  $old = $st->fetchColumn();
  if ($old !== false) {
    if ((int)$old === $ms) out(200, top($pdo, $board, $player));
    out(409, ['error' => 'used']);
  }

  $ip = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $cfg['secret']);
  $st = $pdo->prepare('SELECT COUNT(*) FROM origami_tokens WHERE ip_hash=? AND used_at > ?');
  $st->execute([$ip, $now - 3600]);
  if ((int)$st->fetchColumn() >= RATE_PER_HOUR) out(429, ['error' => 'rate']);

  $pdo->beginTransaction();
  try {
    $pdo->prepare('INSERT INTO origami_tokens (nonce, ip_hash, used_at) VALUES (?, ?, ?)')->execute([str_in($tk, 'n'), $ip, $now]);
    $pdo->prepare('INSERT INTO origami_scores (board, player, name, ms, created_at) VALUES (?, ?, ?, ?, ?)')->execute([$board, $player, $name, $ms, $now]);
    $pdo->commit();
  } catch (PDOException $e) {
    $pdo->rollBack();
    if ($e->getCode() === '23000') out(409, ['error' => 'used']);   // 使用済みのトークンか、同時に送られた2件目
    throw $e;
  }
  // 掃除: IP のハッシュは連投制限にしか使わないので2日で消し、トークンの番号だけを期限より長く残す
  $pdo->prepare("UPDATE origami_tokens SET ip_hash='' WHERE used_at < ? AND ip_hash <> ''")->execute([$now - 2 * DAY]);
  $pdo->prepare('DELETE FROM origami_tokens WHERE used_at < ?')->execute([$now - TOKEN_KEEP]);
  out(200, top($pdo, $board, $player));
}

function handle(PDO $pdo, array $cfg, string $route): void {
  if ($route === 'GET top') {
    $board = str_in($_GET, 'board');
    board_of($board);
    $player = str_in($_GET, 'player');
    out(200, top($pdo, $board, preg_match('/\A[0-9a-f]{32}\z/', $player) ? $player : ''));
  }
  submit($pdo, $cfg);
}

try {
  $route = $_SERVER['REQUEST_METHOD'] . ' ' . str_in($_GET, 'action');
  if ($route === 'GET start') start($cfg);
  if ($route !== 'GET top' && $route !== 'POST submit') out(404, ['error' => 'action']);
  $pdo = new PDO($cfg['db_dsn'], $cfg['db_user'], $cfg['db_pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
  try {
    handle($pdo, $cfg, $route);
  } catch (PDOException $e) {
    if ($e->getCode() !== '42S02') throw $e;       // テーブルがまだない → 作ってやり直す
    foreach (TABLES as $q) $pdo->exec($q);
    handle($pdo, $cfg, $route);
  }
} catch (Throwable $e) {
  error_log('origami api: ' . $e->getMessage());
  out(500, ['error' => 'server']);
}
