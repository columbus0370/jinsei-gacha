/* アテラボ 結果シェアの共通処理（人生ガチャ engine/ui.js と、当てる ateru/engine/ui.js から使う）
 * 使い方: ui.js より先に読み込み、結果画面を出した直後に AtelaboShare.bind({...}) を呼ぶ。
 *
 * - スマホ: 共有メニューに画像と文（リンク入り）をまとめて渡す。リンクを url で別に渡すと、画像か文が落ちるアプリがある
 * - PC・共有メニューが使えない環境: 画像を保存して、X・LINE の投稿画面で手で添付してもらう案内を出す
 * - 共有メニューはタップ直後しか開けないので、画像の File は bind の時点で作っておき、share の前に await を挟まない
 */
(function () {
  'use strict';
  const UA = navigator.userAgent;
  const IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const PHONE = IOS || /Android/.test(UA);
  const INAPP = /; wv\)|Line\/|Twitter|Instagram|FBAN|FBAV/i.test(UA);
  const LONGPRESS = IOS || INAPP; // <a download> で保存できない環境

  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M7.5 7.5 12 3l4.5 4.5M5 12v7.5h14V12"/></svg>';
  const style = document.createElement('style');
  style.textContent =
    '.btn-share{min-height:76px;margin:14px 0;gap:12px;font-size:24px;background:#C8321F;color:#fff;box-shadow:var(--al-pop,0 4px 0 #22264B)}' +
    '.btn-share:active{box-shadow:var(--al-press,0 1px 0 #22264B)}' +
    '.btn-share svg{width:30px;height:30px;flex:none;fill:none;stroke:currentColor;stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round}' +
    '.al-share{width:min(420px,calc(100vw - 28px));max-height:calc(100vh - 28px);overflow-y:auto;padding:18px 16px 12px;border:3px solid var(--al-ink,#22264B);border-radius:24px;background:var(--al-cream,#FBF8EE);color:var(--al-ink,#22264B);font:inherit;text-align:center}' +
    '.al-share::backdrop{background:rgba(34,38,75,.65)}' +
    '.al-share h2{margin:0 0 6px;font-size:20px;font-weight:900}' +
    '.al-share p{margin:0 0 12px;font-size:14px;font-weight:700;line-height:1.6}' +
    '.al-share img{display:block;width:100%;height:auto;border:2px solid var(--al-ink,#22264B);border-radius:14px;-webkit-touch-callout:default;-webkit-user-select:auto;user-select:auto}' +
    '.al-share .al-row{display:flex;gap:10px}.al-share .al-row .btn{flex:1;min-width:0;padding-inline:8px;font-size:16px}' +
    '.al-share .btn-line{background:#06C755;color:#0b2a16;box-shadow:var(--al-pop-s,0 3px 0 #22264B)}';
  document.head.appendChild(style);

  // 同期で File を作る（toBlob は非同期なので使わない）
  function toFile(dataUrl, name) {
    const bin = atob(dataUrl.split(',')[1]);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return new File([buf], name, { type: 'image/png' });
  }
  const can = (data) => !!(navigator.share && navigator.canShare && navigator.canShare(data));

  // 共有メニューを開く。取り消し（AbortError）は何もしない。連打の2回目は無視して false を返す（計測も数えない）
  let lastOpen = 0;
  function openMenu(data, onFail) {
    if (Date.now() - lastOpen < 800) return false;
    lastOpen = Date.now();
    navigator.share(data).catch((e) => { if (!e || e.name !== 'AbortError') onFail(); });
    return true;
  }

  function note(btn, text) {
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.textContent = text;
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = btn.dataset.label; }, 2000);
  }

  function copy(text, btn, box) {
    const old = () => {
      let ok = false;
      const ta = document.createElement('textarea');
      ta.value = text;
      box.appendChild(ta); // ダイアログの外は選択できないので、中に置く
      ta.select();
      try { ok = document.execCommand('copy'); } catch (e) { /* 下で伝える */ }
      ta.remove();
      note(btn, ok ? 'コピーしました' : 'コピーできませんでした');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => note(btn, 'コピーしました'), old);
    else old();
  }

  /* o: { share, save: ボタン, dataUrl: 結果画像, fileName, text: シェア文, url: リンク, onShare, onSave: 計測 } */
  function bind(o) {
    const file = toFile(o.dataUrl, o.fileName);
    const message = o.text + '\n' + o.url;

    function save(btn) {
      const data = { files: [file] };
      if (IOS && can(data)) { if (openMenu(data, () => sheet(true))) o.onSave(); return; }
      o.onSave();
      if (LONGPRESS) { sheet(true); return; }
      const u = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = u; a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 60000);
      note(btn, '保存しました');
    }

    // 代わりの案内。saveOnly は画像の長押し保存だけを出す
    function sheet(saveOnly) {
      const d = document.createElement('dialog');
      d.className = 'al-share';
      const lead = LONGPRESS
        ? '画像を長押しして保存' + (saveOnly ? 'してください。' : 'し、<br>投稿に添付してください。') + '<br>保存できないときはスクリーンショットで。'
        : '先に画像を保存して、投稿画面で添付してください。<br>文とリンクは入力済みで開きます。';
      const q = encodeURIComponent(message);
      d.innerHTML = '<h2>' + (saveOnly ? '画像を保存' : '結果をシェア') + '</h2><p>' + lead + '</p><img alt="結果画像">' +
        (saveOnly ? '' :
          (LONGPRESS ? '' : '<button class="btn btn-primary" data-a="save">① 画像を保存</button>') +
          '<div class="al-row"><a class="btn btn-x" target="_blank" rel="noopener" href="https://x.com/intent/post?text=' + q + '">' + (LONGPRESS ? '' : '② ') + 'Xに投稿</a>' +
          '<a class="btn btn-line" target="_blank" rel="noopener" href="https://line.me/R/share?text=' + q + '">' + (LONGPRESS ? '' : '② ') + 'LINEで送る</a></div>') +
        '<div class="al-row">' + (saveOnly ? '' : '<button class="btn btn-sub" data-a="copy">文をコピー</button>') + '<button class="btn btn-sub" data-a="close">閉じる</button></div>';
      d.querySelector('img').src = o.dataUrl;
      const close = () => { if (d.open && d.close) d.close(); d.remove(); };
      d.onclick = (ev) => {
        const b = ev.target.closest('[data-a]');
        if (ev.target === d) {
          const r = d.getBoundingClientRect(); // 枠の外（背景）を押したら閉じる
          if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) close();
        } else if (b && b.dataset.a === 'save') save(b);
        else if (b && b.dataset.a === 'copy') copy(message, b, d);
        else if (b) close();
      };
      d.addEventListener('close', () => d.remove());
      document.body.appendChild(d);
      if (d.showModal) d.showModal();
      else { d.setAttribute('open', ''); d.style.cssText = 'position:fixed;inset:14px 0 auto;margin:auto;z-index:20'; } // iOS 15.3 以前
    }

    o.share.onclick = () => {
      const data = { files: [file], text: message };
      if (PHONE && can(data)) { if (openMenu(data, () => sheet(false))) o.onShare(); return; }
      sheet(false);
      o.onShare();
    };
    o.save.onclick = () => save(o.save);
  }

  window.AtelaboShare = { bind: bind, icon: ICON };
})();
