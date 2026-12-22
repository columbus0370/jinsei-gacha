/* アテラボ 各ゲームページの共通パーツ（トップと同じ見た目のヘッダー・タイトルの絵・ほかのゲーム・フッター）
 * 使い方: catalog.js → atelabo-game.js → 各エンジンの ui.js の順に読み込み、ui.js から window.AtelaboGame を呼ぶ。
 * ミニゲームは HTML に置き場所を書いて AtelaboGame.fill() で入れる。
 * 見た目は assets/atelabo-game.css。catalog.js が無いページでも壊れないように、見つからない時は空で返す。
 */
(function () {
  'use strict';
  const esc = (t) => String(t).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  const games = () => window.ATERU_OTHERS || [];
  const kinds = () => window.ATERU_KINDS || [];
  const find = (id) => games().filter((g) => g.id === id)[0] || null;
  const kindKey = (kind) => { const k = kinds().filter((x) => x.kind === kind)[0]; return k ? k.key : 'ateru'; };
  const LOGO = '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M5 26 L15 5 L25 26" fill="none" stroke="#2DA866" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="15" cy="21" r="4.2" fill="#FFD93B"/></svg>';

  // 画面上のヘッダー（ロゴでトップへ、右にホームへ戻るボタン）
  function head(root, id) {
    const g = find(id);
    const tab = g ? '#' + kindKey(g.kind) : '#games';
    return '<header class="al-head">' +
      '<a class="al-logo" href="' + root + '?ref=' + esc(id) + '_logo" aria-label="アテラボ トップ">' + LOGO + 'アテラボ</a>' +
      '<a class="atelabo-home" href="' + root + '?ref=' + esc(id) + '_head' + tab + '">🏠 ホーム</a>' +
      '</header>';
  }

  // タイトル画面の上に出す、トップのカードと同じ絵と、種類・目安時間のチップ
  // art: サムネイルの代わりに出す絵のHTML（動く絵の canvas など）。省略するとサムネイル
  function hero(root, id, art) {
    const g = find(id);
    if (!g) return '';
    const img = art ? art : g.thumb
      ? '<img src="' + root + esc(g.thumb) + '" width="960" height="504" alt="" fetchpriority="high" onerror="this.parentNode.classList.add(\'no-img\');this.remove()">'
      : '';
    return '<figure class="al-hero k-' + kindKey(g.kind) + (img ? '' : ' no-img') + '"><span class="al-emoji" aria-hidden="true">' + esc(g.emoji || '🎮') + '</span>' + img + '</figure>' +
      chips(g);
  }

  function chips(g) {
    return '<p class="al-chips k-' + kindKey(g.kind) + '"><span class="al-kind">' + esc(g.kind) + '</span>' +
      (g.time ? '<span class="al-time">⏱ 約' + g.time + '分</span>' : '') +
      '<span class="al-time">登録不要・無料</span></p>';
  }

  // 結果画面の下に出す「ほかのゲーム」（トップと同じサムネイルのカード）
  function others(root, id, ref, max) {
    const list = games().filter((g) => g.id !== id);
    if (!list.length) return '';
    // 同じ種類を1本、あとはほかの種類から1本ずつ順番に（いろいろな種類が並ぶように）
    const me = find(id);
    const n = max || 4;
    const pick = [];
    const same = me ? list.filter((g) => g.kind === me.kind) : [];
    if (same.length) pick.push(same[0]);
    const order = kinds().map((k) => k.kind).filter((k) => !me || k !== me.kind);
    for (let round = 0; pick.length < n && round < list.length; round++) {
      order.forEach((k) => {
        const g = list.filter((x) => x.kind === k && pick.indexOf(x) < 0)[0];
        if (g && pick.length < n) pick.push(g);
      });
    }
    list.forEach((g) => { if (pick.length < n && pick.indexOf(g) < 0) pick.push(g); });
    return '<section class="al-others" aria-label="ほかのゲーム">' +
      '<h2 class="al-sec">ほかのゲームも<span>あそぶ</span></h2>' +
      '<div class="al-grid">' + pick.map((g) => {
        const href = root + g.path + (g.path.indexOf('?') < 0 ? '?' : '&') + 'ref=' + esc(ref);
        return '<a class="al-card k-' + kindKey(g.kind) + '" href="' + href + '">' +
          '<span class="al-thumb">' + (g.thumb ? '<img src="' + root + esc(g.thumb) + '" width="960" height="504" alt="" loading="lazy" onerror="this.remove()">' : '') + '<span class="al-emoji" aria-hidden="true">' + esc(g.emoji || '🎮') + '</span></span>' +
          '<span class="al-card-body"><span class="al-kind">' + esc(g.kind) + '</span><b>' + esc(g.title) + '</b></span>' +
          '</a>';
      }).join('') + '</div>' +
      '<a class="btn btn-sub al-all" href="' + root + '?ref=' + esc(ref) + '_all#games">ゲームをぜんぶ見る</a>' +
      '</section>';
  }

  // ページ下のフッター（トップと同じミント色の波）
  function foot(root) {
    return '<footer class="al-foot">' +
      '<svg class="al-wave" viewBox="0 0 1200 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 24 V12 Q75 0 150 12 T300 12 T450 12 T600 12 T750 12 T900 12 T1050 12 T1200 12 V24 Z" fill="#BFEFE0"/></svg>' +
      '<nav><a href="' + root + 'about.html">運営者情報</a><a href="' + root + 'privacy.html">プライバシーポリシー</a><a href="' + root + 'guidelines.html">配信・動画での利用</a><a href="' + root + 'articles/">読みもの</a></nav>' +
      '<small>© アテラボ</small></footer>';
  }

  // HTML に書いた置き場所 <div data-al="head|hero|others|foot"></div> を、まとめて上の部品に差し替える（ミニゲーム用）。
  // hero の置き場所に canvas を書いておくと、サムネイルの代わりにそれを枠に入れる。
  // 出せない時（catalog.js に無いなど）は、置き場所の中に書いてある物をそのまま残す
  function fill(root, id) {
    const parts = { head: () => head(root, id), hero: (el) => hero(root, id, el.innerHTML.trim()), others: () => others(root, id, id + '_result'), foot: () => foot(root) };
    Array.prototype.forEach.call(document.querySelectorAll('[data-al]'), (el) => {
      const html = parts[el.dataset.al] ? parts[el.dataset.al](el) : '';
      if (html) el.outerHTML = html;
    });
  }

  window.AtelaboGame = { head: head, hero: hero, others: others, foot: foot, find: find, fill: fill };
})();
