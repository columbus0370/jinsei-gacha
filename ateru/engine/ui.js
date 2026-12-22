/* アテラボ 共通の画面部分
 * index.html で estimator.js → questions.js → ui.js の順に読み込む。
 * プレイ中の画面には広告を置かない（アドセンスのゲームページ向けルール）。
 */
(function () {
  'use strict';
  const def = window.ATERU;
  const est = new window.AteruEngine.Estimator(def);
  const app = document.getElementById('app');
  const ROOT = '../../';
  Object.keys(def.theme || {}).forEach((k) => document.documentElement.style.setProperty('--' + k, def.theme[k]));

  // ---------- 計測（アクセス解析を入れたらここから送る） ----------
  const ref = new URLSearchParams(location.search).get('ref') || 'direct';
  function track(name, params) {
    const p = Object.assign({ game: def.id, ref: ref }, params || {});
    try {
      if (window.gtag) window.gtag('event', name, p);
      if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'ateru/' + def.id + '/' + name, title: name, event: true });
    } catch (e) { /* 計測の失敗はゲームに影響させない */ }
  }

  const esc = (t) => String(t).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  // ヘッダー・フッター・タイトルの絵・ほかのゲームは assets/atelabo-game.js（トップと同じ見た目）。読めなかった時は素朴な形で出す
  const AG = window.AtelaboGame;
  // 結果のシェアと画像の保存は assets/atelabo-share.js（当てる系・人生ガチャ共通）
  const SH = window.AtelaboShare;
  // BGM は assets/atelabo-bgm.js と assets/bgm/<id>.js。読めなかった時は音なしで遊べる
  const bgm = (f, v) => { const B = window.AtelaboBGM; return B ? B[f](v) : undefined; };
  const head = AG ? AG.head(ROOT, def.id) : '<header class="site-head"><a class="logo" href="' + ROOT + '">' + esc(def.site) + '</a><a href="' + ROOT + '?ref=' + esc(def.id) + '_head#games" class="atelabo-home">🏠 ホームへ</a></header>';
  const foot = AG ? AG.foot(ROOT) : '<footer class="site-foot"><a href="' + ROOT + 'about.html">運営者情報</a><a href="' + ROOT + 'privacy.html">プライバシーポリシー</a><a href="' + ROOT + 'guidelines.html">配信・動画での利用</a><a href="' + ROOT + 'articles/">読みもの</a><br>© ' + esc(def.site) + '</footer>';
  // 数値の見せ方はゲームごとに questions.js の format / formatShift / words で変えられる（既定は時間）
  const hm = (h) => { const m = Math.round(h * 6) * 10; return Math.floor(m / 60) + '時間' + (m % 60 ? (m % 60) + '分' : ''); };
  const fmt = def.format || hm;
  const fmtShift = def.formatShift || ((d) => Math.round(Math.abs(d) * 60) + '分');
  const words = Object.assign({ high: '長いほうから上位 約', low: '短いほうから 約', axisLow: '短い', axisHigh: '長い', actual: '本当の時間' }, def.words || {});
  const pct = (x) => Math.max(1, Math.round(x * 100));
  let startConf = 0;

  // ---------- スタート画面 ----------
  function showTitle() {
    app.innerHTML = head +
      '<div class="title-screen">' +
      (AG ? AG.hero(ROOT, def.id) : '') +
      '<span class="badge">' + esc(def.site) + '</span>' +
      '<div class="scope">🔍</div>' +
      '<h1>' + (def.titleParts || [def.title]).map((t) => '<span style="display:inline-block">' + esc(t) + '</span>').join('') + '</h1>' +
      '<p class="tagline">' + esc(def.tagline) + '</p>' +
      '<p class="desc">' + esc(def.description) + '</p>' +
      '<button class="btn btn-primary" id="start">推理をはじめる</button>' +
      '<p class="note">質問への回答はこの端末の中だけで使い、送信しません。<br>プレイ中は音が出ます（消せます）。</p>' +
      '</div>' +
      '<div class="ad-slot" id="ad-start"></div>' +
      foot;
    document.getElementById('start').onclick = () => { est.reset(); track('start'); bgm('play'); showQuestion(); };
    window.scrollTo(0, 0);
  }

  // ---------- 質問 ----------
  function showQuestion() {
    if (est.isDone()) return showThinking();
    const qi = est.next();
    const q = def.questions[qi];
    // 推理の進み具合：最初の状態から判定ライン（threshold）までのうち、どこまで来たか
    const c0 = est.history.length ? startConf : (startConf = est.confidence());
    const prog = Math.max(0, Math.min(1, (est.confidence() - c0) / (est.threshold - c0)));
    app.innerHTML = head +
      '<div class="meter">推理<div class="bar"><div style="width:' + Math.round(prog * 100) + '%"></div></div>' + Math.round(prog * 100) + '%' + (bgm('button') || '') + '</div>' +
      '<div class="qno">Q' + (est.history.length + 1) + '</div>' +
      '<div class="qtext">' + esc(q.text) + '</div>' +
      q.options.map((o, oi) => '<button class="opt" data-o="' + oi + '">' + esc(o.label) + '</button>').join('') +
      '<button class="skip" id="skip">わからない・答えたくない</button>';
    app.querySelectorAll('.opt').forEach((b) => { b.onclick = () => { est.answer(qi, Number(b.dataset.o)); showQuestion(); }; });
    document.getElementById('skip').onclick = () => { est.skip(qi); showQuestion(); };
    window.scrollTo(0, 0);
  }

  function showThinking() {
    bgm('level', 0.5);
    app.innerHTML = head + '<p class="thinking">🔍 推理中…</p>';
    setTimeout(showResult, 900);
  }

  // ---------- 結果 ----------
  function resultData() {
    const b = est.top();
    const bin = def.bins[b];
    const mean = Math.min(Math.max(est.mean(), bin.lo), bin.hi);
    const above = est.shareAbove(b) + est.prior[b] / 2;
    const positionText = above <= 0.5 ? words.high + pct(above) + '%' : words.low + pct(1 - above) + '%';
    return { bin: b, label: bin.label, mean: mean, answerText: '約' + fmt(mean), questions: est.history.length, confidence: est.confidence(), positionText: positionText };
  }

  function showResult() {
    const r = resultData();
    bgm('finish');
    track('result', { bin: r.bin, questions: r.questions });
    const maxP = Math.max.apply(null, est.prior);
    const keys = est.keyAnswers(3);
    const pr = (def.pr || []).find((p) => p.url && r.bin >= (p.minBin || 0) && r.bin <= (p.maxBin == null ? 99 : p.maxBin));
    const others = (window.ATERU_OTHERS || []).filter((g) => g.id !== def.id);

    app.innerHTML = head +
      '<div class="result">' +
      '<p class="pre">あなたの' + esc(def.unit) + 'は…</p>' +
      '<p class="answer">' + esc(r.answerText) + '</p>' +
      '<p class="range">（' + esc(r.label) + '）</p>' +
      '<p class="sub">' + r.questions + '問で判定・確信度 ' + Math.round(r.confidence * 100) + '%</p>' +

      '<div class="panel"><h3>当たっていましたか？</h3>' +
      '<div class="fb"><button data-fb="exact">ピタリ</button><button data-fb="near">近い</button><button data-fb="miss">外れ</button></div>' +
      '<div id="fb-more"></div></div>' +

      '<div class="panel"><h3>全国の分布の中のあなた</h3>' +
      '<div class="dist">' + def.bins.map((bin, i) => '<div class="' + (i === r.bin ? 'guess' : '') + '"><i style="height:' + Math.round(est.prior[i] / maxP * 90) + 'px"></i><span>' + esc(bin.short || bin.label.replace('時間', 'h').replace('未満', '').replace('以上', '+')) + '</span></div>').join('') + '</div>' +
      '<p class="position">' + esc(r.positionText) + '</p>' +
      '<p class="source">分布は推定です。出典の目安：<a href="' + esc(def.source.url) + '" target="_blank" rel="noopener">' + esc(def.source.text) + '</a></p></div>' +

      (keys.length ? '<div class="panel"><h3>決め手になった回答</h3><ol class="keys">' + keys.map((k) => {
        const q = def.questions[k.q];
        return '<li>' + esc(q.text) + '→<b>' + esc(q.options[k.o].label) + '</b> <span class="shift ' + (k.shift > 0 ? 'up' : 'down') + '">' + (k.shift > 0 ? '＋' : '−') + esc(fmtShift(k.shift)) + '</span></li>';
      }).join('') + '</ol></div>' : '') +

      '<img class="card-preview" id="card" alt="結果画像">' +
      '<button class="btn btn-share" id="share">' + (SH ? SH.icon : '') + '結果をシェア！</button>' +
      '<button class="btn btn-sub" id="dl">画像を保存</button>' +
      (def.notice ? '<p class="note">' + esc(def.notice) + '</p>' : '') +
      (pr ? '<div class="panel pr"><span class="pr-label">PR</span><a href="' + esc(pr.url) + '" target="_blank" rel="sponsored noopener" id="pr-link">' + esc(pr.text) + '</a></div>' : '') +
      '<div class="ad-slot" id="ad-result"></div>' +
      '<div class="ad-gap"></div>' +
      '<button class="btn btn-primary" id="again">もう一度やる</button>' +
      (AG ? AG.others(ROOT, def.id, 'ateru_' + def.id) : '') +
      (!AG && others.length ? '<div class="panel others"><h3>ほかのゲーム</h3>' + others.map((g) => '<a href="' + ROOT + g.path + '?ref=ateru_' + def.id + '">' + esc(g.emoji + ' ' + g.title) + '</a>').join('') + '</div>' : '') +
      '</div>' + foot;

    app.querySelectorAll('[data-fb]').forEach((btn) => {
      btn.onclick = () => {
        app.querySelectorAll('[data-fb]').forEach((x) => x.classList.toggle('on', x === btn));
        const v = btn.dataset.fb;
        const more = document.getElementById('fb-more');
        if (v === 'miss') {
          more.innerHTML = '<p class="fb-thanks">よければ' + esc(words.actual) + 'を教えてください（精度の改善に使います）</p><select id="actual" class="btn btn-sub"><option value="">選んでください</option>' + def.bins.map((bin, i) => '<option value="' + i + '">' + esc(bin.label) + '</option>').join('') + '</select>';
          document.getElementById('actual').onchange = (ev) => { if (ev.target.value !== '') { track('feedback', { fb: 'miss', guess: r.bin, actual: Number(ev.target.value) }); more.innerHTML = '<p class="fb-thanks">ありがとうございます！</p>'; } };
        } else {
          more.innerHTML = '<p class="fb-thanks">ありがとうございます！</p>';
        }
        track('feedback', { fb: v, guess: r.bin });
      };
    });
    const dataUrl = drawCard(r);
    document.getElementById('card').src = dataUrl;
    const shareText = def.shareText(r);
    const shareUrl = location.origin + location.pathname + '?ref=x_share';
    const onShare = () => track('share', { bin: r.bin });
    if (SH) {
      SH.bind({
        share: document.getElementById('share'), save: document.getElementById('dl'), dataUrl: dataUrl, fileName: 'ateru-' + def.id + '.png',
        text: shareText, url: shareUrl, onShare: onShare, onSave: () => track('download'),
      });
    } else { // atelabo-share.js が読めなかった時は、Xの投稿画面だけ開く（画像は長押しで保存できる）
      document.getElementById('dl').remove();
      document.getElementById('share').onclick = () => { onShare(); window.open('https://x.com/intent/post?text=' + encodeURIComponent(shareText + '\n' + shareUrl), '_blank', 'noopener'); };
    }
    if (pr) document.getElementById('pr-link').onclick = () => track('pr_click', { bin: r.bin });
    document.getElementById('again').onclick = () => { est.reset(); track('start', { replay: 1 }); bgm('play'); showQuestion(); };
    window.scrollTo(0, 0);
  }

  // 結果画像（1200×675）。サイト名とURLを焼き込んでコピーサイト対策にする
  function drawCard(r) {
    const W = 1200, H = 675, th = def.theme;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const font = (w, px) => w + ' ' + px + 'px "Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif';
    g.fillStyle = th.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = th.accent; g.fillRect(0, 0, W, 14); g.fillRect(0, H - 14, W, 14);
    g.fillStyle = th.ink; g.font = font(800, 34); g.fillText(def.title, 70, 95);
    g.fillStyle = '#6b7690'; g.font = font(700, 30); g.fillText('私の' + def.unit + 'は…', 70, 190);
    g.fillStyle = th.accent; g.font = font(900, 120); g.fillText(r.answerText, 70, 330);
    g.fillStyle = th.ink; g.font = font(800, 40); g.fillText('（' + r.label + '）', 70, 400);
    g.font = font(700, 30); g.fillText(r.questions + '問で当てられた', 70, 470);
    g.fillStyle = th.ink; g.font = font(900, 40); g.fillText('全国の' + r.positionText, 70, 550);
    // 右側：分布
    const maxP = Math.max.apply(null, est.prior), x0 = 760, bw = Math.floor(400 / def.bins.length) - 6, base = 520;
    def.bins.forEach((bin, i) => {
      const h = est.prior[i] / maxP * 300;
      g.fillStyle = i === r.bin ? th.accent2 : '#dbe3f3';
      g.fillRect(x0 + i * (bw + 6), base - h, bw, h);
    });
    g.fillStyle = '#6b7690'; g.font = font(700, 20); g.fillText(words.axisLow, x0, base + 30); g.textAlign = 'right'; g.fillText(words.axisHigh, x0 + def.bins.length * (bw + 6) - 6, base + 30);
    g.font = font(800, 24); g.fillText(def.site + '｜' + location.host + location.pathname.replace(/index\.html$/, ''), W - 60, H - 40);
    g.textAlign = 'left';
    return cv.toDataURL('image/png');
  }

  showTitle();
})();
