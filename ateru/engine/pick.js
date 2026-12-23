/* アテラボ 当てる系の画面部分その2（数値の分布ではなく「1つの答え」を当てるゲーム用）
 * 使い方: window.ATERU_PICK[id] = { ... } を書いた game.js を読み込み、AteruPick.mount(id) を呼ぶ。
 *   next(ans)    次の質問 { id, text, hint?, options:[文字列] }。null なら判定へ。ans = [{ q, o }]
 *   progress(ans) 推理メーター 0〜1
 *   skip: true   「わからない・答えたくない」を出す（ans には o:-1 で入る）
 *   interlude(ans) 途中で見せる中間発表のHTML（いらない時は null）
 *   judge(ans)   結果 r。r.answer（大きく出す文字）、r.range、r.sub は必須
 *   panels(r)    結果の下に出すHTML
 *   checkUI(r)   答え合わせのHTML。bindCheck(el, r, done) で done(actual) を呼ぶ
 *   verdict(r)   答え合わせ後の { rank, text }（r.actual に正解が入っている）
 *   shareText(r) / drawCard(g, r, text)   結果画像。cardSvg(r) を書くと、その絵を読み込んで r.img に入れてから描き直す
 *   long: true   結果の文字が長いゲーム（小さめに出す）
 */
(function () {
  'use strict';
  const esc = (t) => String(t).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  const ROOT = '../../';
  const bgm = (f, v) => { const B = window.AtelaboBGM; return B ? B[f](v) : undefined; };
  let timer = 0;

  function mount(id, opt) {
    const def = window.ATERU_PICK[id];
    const app = document.getElementById('app');
    const AG = window.AtelaboGame, SH = window.AtelaboShare;
    let ans = [], seen = false;
    clearTimeout(timer);
    Object.keys(def.theme).forEach((k) => document.documentElement.style.setProperty('--' + k, def.theme[k]));
    const track = (name, p) => { try { if (window.gtag) window.gtag('event', name, Object.assign({ game: def.id }, p || {})); } catch (e) { /* 計測の失敗は影響させない */ } };
    const head = AG.head(ROOT, def.id), foot = AG.foot(ROOT);
    const focusTop = (sel) => { window.scrollTo(0, 0); const e = app.querySelector(sel); if (e) { e.tabIndex = -1; e.style.outline = 'none'; e.focus({ preventScroll: true }); } };
    const save = () => { if (opt && opt.onState) opt.onState({ id: id, ans: ans.slice() }); };

    function title() {
      app.innerHTML = head + '<div class="title-screen">' + AG.hero(ROOT, def.id, def.art) +
        '<h1>' + def.titleParts.map((t) => '<span style="display:inline-block">' + esc(t) + '</span>').join('') + '</h1>' +
        '<p class="tagline">' + esc(def.tagline) + '</p><p class="desc">' + esc(def.description) + '</p>' +
        '<button class="btn btn-primary" id="start">' + esc(def.startLabel || '推理をはじめる') + '</button>' +
        '<p class="note">質問への回答はこの端末の中だけで使い、送信しません。<br>プレイ中は音が出ます（消せます）。</p></div><div class="ad-slot" id="ad-start"></div>' + foot;
      document.getElementById('start').onclick = () => begin(false);
      window.scrollTo(0, 0);
    }

    function begin(replay) {
      ans = []; seen = false; track('start', replay ? { replay: 1 } : {});
      bgm('level', 1); bgm('play'); question();
    }

    function question() {
      save();
      const q = def.next(ans);
      if (!q) return thinking();
      if (def.interlude && !seen) { const h = def.interlude(ans); if (h) { seen = true; return interlude(h); } }
      const pg = Math.round(def.progress(ans) * 100);
      app.innerHTML = head +
        '<div class="meter">推理<div class="bar"><div style="width:' + pg + '%"></div></div>' + pg + '%' + (bgm('button') || '') + '</div>' +
        (def.stage ? '<div class="pk-stage">' + def.stage(ans) + '</div>' : '') +
        '<div class="qno">Q' + (ans.length + 1) + '</div><h2 class="qtext">' + esc(q.text) + '</h2>' +
        (q.hint ? '<p class="pk-hint">' + esc(q.hint) + '</p>' : '') +
        q.options.map((o, i) => '<button class="opt" data-o="' + i + '">' + esc(o) + '</button>').join('') +
        (def.skip ? '<button class="skip" id="skip">わからない・答えたくない</button>' : '') +
        (ans.length ? '<button class="skip" id="back">ひとつ前の質問に戻る</button>' : '');
      let hit = false; // 連打で次の質問まで答えてしまうのを防ぐ
      app.querySelectorAll('.opt').forEach((b) => { b.onclick = () => {
        if (hit) return; hit = true; b.classList.add('on');
        timer = setTimeout(() => { ans.push({ q: q.id, o: +b.dataset.o }); question(); }, 160);
      }; });
      const skip = document.getElementById('skip');
      if (skip) skip.onclick = () => { if (hit) return; ans.push({ q: q.id, o: -1 }); question(); };
      const back = document.getElementById('back');
      if (back) back.onclick = () => { if (hit) return; ans.pop(); question(); };
      focusTop('.qtext');
    }

    function interlude(html) {
      app.innerHTML = head + '<div class="result pk-mid">' + html + '<button class="btn btn-primary" id="go">さらに絞りこむ</button></div>';
      document.getElementById('go').onclick = question;
      focusTop('.answer');
    }

    function thinking() {
      bgm('level', 0.5);
      app.innerHTML = head + '<p class="thinking" role="status">' + esc(def.thinking || '推理中…') + '</p>';
      timer = setTimeout(result, 1100);
      window.scrollTo(0, 0);
    }

    function result() {
      const r = def.judge(ans);
      r.count = ans.length;
      bgm('finish'); track('result', { guess: r.key });
      app.innerHTML = head + '<div class="result"><p class="pre">' + esc(def.pre) + '</p><h2 class="answer' + (def.long ? ' pk-long' : '') + '">' + esc(r.answer) + '</h2>' +
        '<p class="range">' + esc(r.range) + '</p><p class="sub">' + esc(r.sub) + '</p>' +
        (def.figure ? '<div class="pk-figure">' + def.figure(r) + '</div>' : '') +
        '<div class="panel" id="check"><h3>' + esc(def.checkTitle) + '</h3>' + def.checkUI(r) + '<div id="verdict" role="status"></div></div>' +
        def.panels(r) +
        '<img class="card-preview" id="card" alt="結果画像">' +
        '<button class="btn btn-share" id="share">' + SH.icon + '結果をシェア！</button>' +
        '<button class="btn btn-sub" id="dl">画像を保存</button>' +
        (def.notice ? '<p class="note">' + esc(def.notice) + '</p>' : '') +
        '<div class="ad-slot" id="ad-result"></div><div class="ad-gap"></div>' +
        '<button class="btn btn-primary" id="again">もう一度やる</button>' + AG.others(ROOT, def.id, 'ateru_' + def.id) + '</div>' + foot;
      card(r);
      if (def.cardSvg) { const im = new Image(); im.onload = () => { r.img = im; if (document.getElementById('check')) card(r); }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(def.cardSvg(r)); }
      def.bindCheck(document.getElementById('check'), r, (actual) => {
        r.actual = actual;
        const v = r.verdict = def.verdict(r);
        document.getElementById('verdict').innerHTML = '<p class="pk-rank">' + esc(v.rank) + '</p><p class="pk-say">' + esc(v.text) + '</p>';
        track('feedback', { guess: r.key, actual: actual });
        card(r);
        if (opt && opt.onCheck) opt.onCheck(ans.slice(), r);
      });
      document.getElementById('again').onclick = () => begin(true);
      focusTop('.answer');
    }

    function card(r) {
      const W = 1200, H = 675, cv = document.createElement('canvas'), th = def.theme; cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      const font = (w, px) => w + ' ' + px + 'px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",sans-serif';
      // 幅に入るまで文字を小さくする
      const text = (s, x, y, px, max, color, w) => { g.fillStyle = color || '#22264B'; do { g.font = font(w || 900, px); px -= 2; } while (g.measureText(s).width > max && px > 16); g.fillText(s, x, y); };
      g.fillStyle = th.bg; g.fillRect(0, 0, W, H);
      g.fillStyle = th.accent; g.fillRect(0, 0, W, 16); g.fillRect(0, H - 16, W, 16);
      text(def.title, 64, 96, 36, 620);
      def.drawCard(g, r, text);
      g.textAlign = 'right'; text('アテラボ｜atelabo.com', W - 56, H - 42, 24, 500, '#5E6278', 800); g.textAlign = 'left';
      const url = cv.toDataURL('image/png');
      document.getElementById('card').src = url;
      SH.bind({ share: document.getElementById('share'), save: document.getElementById('dl'), dataUrl: url, fileName: 'ateru-' + def.id + '.png',
        text: def.shareText(r) + '\n#アテラボ', url: (opt && opt.url) || location.origin + location.pathname + '?ref=x_share',
        onShare: () => track('share', { guess: r.key }), onSave: () => track('download') });
    }

    if (opt && opt.ans && opt.ans.length) { ans = opt.ans; seen = true; question(); } else title();
    return { stop() { clearTimeout(timer); bgm('stop', 0.2); } };
  }
  window.ATERU_PICK = window.ATERU_PICK || {};
  window.AteruPick = { mount: mount, esc: esc };
})();
