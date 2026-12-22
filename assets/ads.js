/* アテラボ 広告（Google アドセンス）の読み込み
 * ページ内の .ad-slot に、レスポンシブのディスプレイ広告を1つずつ入れる。
 * ゲームの画面はあとから描き直されるので、.ad-slot が増えたら自動で埋める。
 *
 * 使い方: アドセンスの審査に通ったら、下の CLIENT（ca-pub-…）と SLOT（広告ユニットのID）を入れる。
 * どちらかが空のあいだは何もしない（タグも読み込まない）。
 *
 * 置き場所のルール（アドセンスのポリシー対策）
 * - プレイ中の画面には .ad-slot を置かない。
 * - ボタン・リンクのすぐ横に置かない（各CSSで上下150pxあける）。
 * - ポップアップ（<dialog>）の中には出さない。
 */
(function () {
  'use strict';
  var CLIENT = ''; // 例: 'ca-pub-1234567890123456'
  var SLOT = '';   // 例: '1234567890'（ディスプレイ広告・レスポンシブで作ったユニット）
  if (!CLIENT || !SLOT) return;

  var loaded = false;
  function loadTag() {
    if (loaded) return;
    loaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(CLIENT);
    s.crossOrigin = 'anonymous';
    document.head.appendChild(s);
  }

  function fill(el) {
    if (el.dataset.adFilled || el.closest('dialog, [role="dialog"]')) return;
    el.dataset.adFilled = '1';
    loadTag();
    el.innerHTML = '<span class="ad-label">スポンサーリンク</span>' +
      '<ins class="adsbygoogle" style="display:block" data-ad-client="' + CLIENT + '" data-ad-slot="' + SLOT + '"' +
      ' data-ad-format="auto" data-full-width-responsive="true"></ins>';
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { /* 広告ブロック等 */ }
  }

  function scan() {
    var slots = document.querySelectorAll('.ad-slot');
    for (var i = 0; i < slots.length; i++) fill(slots[i]);
  }

  function start() {
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
