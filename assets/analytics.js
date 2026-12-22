/* アテラボ アクセス解析（Google アナリティクス4）の読み込み
 * 使い方: GA4 で作った測定IDを、下の ID に入れる。
 * ID が空のあいだと、本番（atelabo.com）以外で開いたときは何もしない（外部と一切通信しない）。
 *
 * - 各ゲームの start / share などより先に window.gtag を用意するため、<head> で defer を付けずに読み込む。
 * - イベントには game（ゲームのid）と ref（URLの ?ref=。無ければ direct）を付ける。各エンジンの track() と同じ。
 * - ?ref= はサイト内の移動にも使う（anaake_head など）。外からの流入として数えるのは SHARE_REFS だけ。
 */
(function () {
  'use strict';
  var ID = ''; // 例: 'G-XXXXXXXXXX'
  var HOSTS = ['atelabo.com', 'www.atelabo.com'];
  var SHARE_REFS = ['share', 'x_share']; // 結果シェアのリンクに付く ref

  // ミニゲーム用。計測が無効・失敗でもゲームには影響させない
  window.AtelaboTrack = function () {};
  if (!ID || HOSTS.indexOf(location.hostname) < 0) return;

  try {
    var query = new URLSearchParams(location.search);
    var ref = query.get('ref') || 'direct';
    var m = location.pathname.match(/^\/(?:ateru|games|slot|mini)\/([^/]+)/);
    var game = m ? m[1] : '';

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    // 結果シェアからの流入。最初の page_view にも付くように config より先に set する。
    // GA4 の表示: 参照元=share か x_share / メディア=social / キャンペーン=result_share / 手動広告コンテンツ=開いたゲーム
    if (SHARE_REFS.indexOf(ref) >= 0 && !query.get('utm_source')) {
      window.gtag('set', {
        campaign_source: ref,
        campaign_medium: 'social',
        campaign_name: 'result_share',
        campaign_content: game || 'site'
      });
    }
    window.gtag('config', ID); // page_view はここで自動で送られる

    window.AtelaboTrack = function (name, params) {
      try { window.gtag('event', name, Object.assign({ game: game, ref: ref }, params || {})); } catch (e) { /* 計測の失敗は無視 */ }
    };

    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID);
    document.head.appendChild(s);
  } catch (e) { /* 計測の失敗は無視 */ }
})();
