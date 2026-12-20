<?php
/*
 * 相槌タイムカード 全国ランキング API
 *   GET  ?action=top&mode=normal|endless[&player=ID]  上位50件（＋その端末の順位）
 *   GET  ?action=start&mode=normal|endless           プレイ開始時の署名つきトークン
 *   POST action=submit (JSON: token, mode, score, combo, name, player)
 * 不正対策は「ありえない記録をはじく」程度: 値の範囲、プレイ時間の下限、トークン1回限り、IPごとの連投制限。
 */
declare(strict_types=1);
$cfg = require __DIR__ . '/config.php';
// 署名用の秘密鍵は初回アクセス時にサーバー上で自動生成して .secret に保存する（人の手で扱わない）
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
const START_MIN = 17 * 60 + 30;
// 通常モードの理論上の最速は 17:30 + 15本×1分 − コンボ3回×3分 = 17:36
const NORMAL_MIN = START_MIN + 15 - 9;
const NORMAL_MAX = 60 * 60;   // 表示上の上限（翌日以降もありうるので広め）
const ENDLESS_MAX = 2000;

function out(int $code, array $body): void { http_response_code($code); echo json_encode($body, JSON_UNESCAPED_UNICODE); exit; }
function db(array $cfg): PDO {
  $pdo = new PDO($cfg['db_dsn'], $cfg['db_user'], $cfg['db_pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
  // テーブルがなければ作る（schema.sql と同じ内容。phpMyAdmin を開かずに済むように）
  if (!is_file(__DIR__ . '/.schema-ok')) {
    $sql = (string)file_get_contents(__DIR__ . '/schema.sql');
    foreach (array_filter(array_map('trim', explode(';', preg_replace('/^--.*$/m', '', $sql)))) as $q) $pdo->exec($q);
    @touch(__DIR__ . '/.schema-ok');
  }
  return $pdo;
}
function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function ub64u(string $s): string { return (string)base64_decode(strtr($s, '-_', '+/')); }
function mode_of($m): string { if ($m !== 'normal' && $m !== 'endless') out(400, ['error' => 'mode']); return $m; }
function ip_hash(array $cfg): string { return hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $cfg['secret']); }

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

function top(PDO $pdo, string $mode, string $player): array {
  $order = $mode === 'normal' ? 'score ASC' : 'score DESC';
  $rows = $pdo->query("SELECT id, player, name, score, combo, DATE_FORMAT(updated_at,'%c/%e') AS d FROM aizuchi_scores WHERE mode=" . $pdo->quote($mode) . " ORDER BY $order, updated_at ASC LIMIT " . TOP_N)->fetchAll();
  $list = array_map(fn($r) => ['name' => $r['name'], 's' => (int)$r['score'], 'c' => (int)$r['combo'], 'd' => $r['d'], 'me' => $player !== '' && hash_equals($r['player'], $player)], $rows);
  $me = null;
  if ($player !== '') {
    $st = $pdo->prepare('SELECT score, name, updated_at FROM aizuchi_scores WHERE mode=? AND player=?');
    $st->execute([$mode, $player]);
    if ($r = $st->fetch()) {
      $cmp = $mode === 'normal' ? '<' : '>';
      $st2 = $pdo->prepare("SELECT COUNT(*) FROM aizuchi_scores WHERE mode=? AND (score $cmp ? OR (score = ? AND updated_at < ?))");
      $st2->execute([$mode, $r['score'], $r['score'], $r['updated_at']]);
      $me = ['rank' => (int)$st2->fetchColumn() + 1, 's' => (int)$r['score'], 'name' => $r['name']];
    }
  }
  $total = (int)$pdo->query('SELECT COUNT(*) FROM aizuchi_scores WHERE mode=' . $pdo->quote($mode))->fetchColumn();
  return ['list' => $list, 'me' => $me, 'total' => $total];
}

try {
  $action = $_GET['action'] ?? '';
  if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'top') {
    $mode = mode_of($_GET['mode'] ?? '');
    $player = preg_match('/^[0-9a-f]{32}$/', $_GET['player'] ?? '') ? $_GET['player'] : '';
    out(200, top(db($cfg), $mode, $player));
  }
  if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'start') {
    $mode = mode_of($_GET['mode'] ?? '');
    $payload = b64u(json_encode(['m' => $mode, 't' => time(), 'n' => bin2hex(random_bytes(16))]));
    out(200, ['token' => $payload . '.' . b64u(hash_hmac('sha256', $payload, $cfg['secret'], true))]);
  }
  if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'submit') {
    $in = json_decode((string)file_get_contents('php://input'), true);
    if (!is_array($in)) out(400, ['error' => 'body']);
    $mode = mode_of($in['mode'] ?? '');
    [$payload, $sig] = array_pad(explode('.', (string)($in['token'] ?? ''), 2), 2, '');
    if (!hash_equals(b64u(hash_hmac('sha256', $payload, $cfg['secret'], true)), $sig)) out(400, ['error' => 'token']);
    $tk = json_decode(ub64u($payload), true);
    if (!is_array($tk) || ($tk['m'] ?? '') !== $mode) out(400, ['error' => 'token']);
    $elapsed = time() - (int)$tk['t'];
    if ($elapsed > 3 * 3600) out(400, ['error' => 'expired']);

    $score = filter_var($in['score'] ?? null, FILTER_VALIDATE_INT);
    $combo = filter_var($in['combo'] ?? 0, FILTER_VALIDATE_INT);
    $player = (string)($in['player'] ?? '');
    $name = clean_name((string)($in['name'] ?? ''));
    if (!preg_match('/^[0-9a-f]{32}$/', $player)) out(400, ['error' => 'player']);
    if ($name === null) out(400, ['error' => 'name']);
    if ($score === false || $combo === false || $combo < 0) out(400, ['error' => 'score']);
    if ($mode === 'normal') {
      // 15本の話を最後まで聞くには少なくとも25秒かかる
      if ($score < NORMAL_MIN || $score > NORMAL_MAX || $combo > 15 || $elapsed < 25) out(400, ['error' => 'score']);
    } else {
      // 1本あたり最低でも約0.9秒（話す時間＋判定表示）
      if ($score < 1 || $score > ENDLESS_MAX || $combo > $score || $elapsed < $score * 0.9) out(400, ['error' => 'score']);
    }

    $pdo = db($cfg);
    $ip = ip_hash($cfg);
    $st = $pdo->prepare('SELECT COUNT(*) FROM aizuchi_tokens WHERE ip_hash=? AND used_at > (NOW() - INTERVAL 1 HOUR)');
    $st->execute([$ip]);
    if ((int)$st->fetchColumn() >= 30) out(429, ['error' => 'rate']);
    try {
      $pdo->prepare('INSERT INTO aizuchi_tokens (nonce, ip_hash, used_at) VALUES (?, ?, NOW())')->execute([(string)$tk['n'], $ip]);
    } catch (PDOException $e) { out(409, ['error' => 'used']); }

    // 1端末1件。自己ベストのときだけ記録を更新し、名前はいつでも最新にする
    $better = $mode === 'normal' ? 'VALUES(score) < score' : 'VALUES(score) > score';
    $pdo->prepare("INSERT INTO aizuchi_scores (mode, player, name, score, combo, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW())
      ON DUPLICATE KEY UPDATE combo = IF($better, VALUES(combo), combo), updated_at = IF($better, VALUES(updated_at), updated_at), score = IF($better, VALUES(score), score), name = VALUES(name)")
      ->execute([$mode, $player, $name, $score, $combo]);
    $pdo->exec('DELETE FROM aizuchi_tokens WHERE used_at < (NOW() - INTERVAL 2 DAY)');
    out(200, top($pdo, $mode, $player));
  }
  out(404, ['error' => 'action']);
} catch (Throwable $e) {
  error_log('aizuchi api: ' . $e->getMessage());
  out(500, ['error' => 'server']);
}
