/* 人生ガチャ 共通エンジン（画面部分）
 * index.html で core.js → scenario.js → rates.js → ui.js の順に読み込む。
 */
(function () {
  'use strict';
  const sc = window.SCENARIO;
  if (window.SCENARIO_RATES) sc.titleRates = window.SCENARIO_RATES.titles;
  const eng = new window.LifeEngine.Engine(sc);
  const SAVE = 'jg:' + sc.id + ':save';
  const BOOK = 'jg:' + sc.id + ':book';
  const app = document.getElementById('app');
  const TYPE_LABEL = { safe: '安全', risk: '勝負', fun: 'ネタ' };

  Object.keys(sc.theme || {}).forEach((k) => document.documentElement.style.setProperty('--' + k, sc.theme[k]));

  // ---------- 計測（アクセス解析を入れたらここから送る） ----------
  const ref = new URLSearchParams(location.search).get('ref') || 'direct';
  function track(name, params) {
    const p = Object.assign({ game: sc.id, ref: ref }, params || {});
    try {
      if (window.gtag) window.gtag('event', name, p);
      if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: sc.id + '/' + name, title: name, event: true });
    } catch (e) { /* 計測の失敗はゲームに影響させない */ }
  }

  // ---------- 保存 ----------
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 容量不足などは無視 */ } };
  const book = () => load(BOOK, { plays: 0, endings: {}, titles: {}, events: {}, traits: {} });
  function recordBook(s) {
    const b = book();
    if (s.ending) { b.plays += 1; b.endings[s.ending.id] = 1; s.ending.titles.forEach((t) => { b.titles[t] = 1; }); }
    s.seenEvents.forEach((e) => { b.events[e] = 1; });
    s.revealed.forEach((t) => { b.traits[t] = 1; });
    save(BOOK, b);
  }

  const esc = (t) => String(t).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  // ヘッダー・フッター・タイトルの絵・ほかのゲームは assets/atelabo-game.js（トップと同じ見た目）。読めなかった時は今までの形で出す
  const AG = window.AtelaboGame;
  // 結果のシェアと画像の保存は assets/atelabo-share.js（当てる系・人生ガチャ共通）
  const SH = window.AtelaboShare;
  // BGM は assets/atelabo-bgm.js と assets/bgm/<id>.js。読めなかった時は音なしで遊べる
  const bgm = (f, v) => { const B = window.AtelaboBGM; return B ? B[f](v) : undefined; };
  const ROOT = '../../';
  const homeHead = () => AG ? AG.head(ROOT, sc.id) : '<div class="atelabo-home-row"><a class="atelabo-home" href="' + ROOT + '?ref=' + esc(sc.id) + '#jinsei">🏠 アテラボ</a></div>';
  const statDef = (k) => sc.stats.find((x) => x.key === k);
  const fmt = (k, v) => { const d = statDef(k); return d && d.fmt ? d.fmt(v) : String(Math.round(v)); };
  const fmtDelta = (k, d) => {
    const def = statDef(k);
    const sign = d > 0 ? '+' : '−';
    const body = def && def.fmt ? def.fmt(Math.abs(d)) : String(Math.abs(Math.round(d)));
    return (def.icon || '') + ' ' + def.label + ' ' + sign + body;
  };
  const chips = (deltas, delay) => deltas.map((d, i) => '<span class="chip ' + (d.delta > 0 ? 'up' : 'down') + '" style="animation-delay:' + ((delay || 0) + i * 0.08) + 's">' + esc(fmtDelta(d.key, d.delta)) + '</span>').join('');

  let state = null;

  // ---------- タイトル ----------
  function showTitle() {
    bgm('stop');
    const saved = load(SAVE, null);
    const canContinue = saved && !saved.ended && saved.scenario === sc.id;
    // タイトルの2行目（色つき）。既定はシリーズ名（例：会社員／人生ガチャ）
    const parts = sc.titleLines || [sc.title.split(sc.series)[0], sc.series];
    app.innerHTML =
      homeHead() +
      '<div class="title-screen">' +
      (AG ? AG.hero(ROOT, sc.id) : '') +
      '<span class="series">' + esc(sc.series) + ' シリーズ</span>' +
      '<div class="capsule">💊</div>' +
      '<h1>' + esc(parts[0]) + '<span class="gacha">' + esc(parts[1]) + '</span></h1>' +
      '<p class="tagline">' + esc(sc.tagline) + '</p>' +
      '<p class="desc">' + esc(sc.description) + '</p>' +
      '<button class="btn btn-primary" id="start">新しい人生を始める</button>' +
      (canContinue ? '<button class="btn btn-sub" id="cont">続きから（' + Math.floor(saved.age) + '歳）</button>' : '') +
      '<button class="btn btn-sub" id="book">図鑑（' + Object.keys(book().titles).length + '/' + sc.titles.length + '）</button>' +
      '<p class="footer">1プレイ約5分・自動でセーブされます<br>プレイ中は音が出ます（消せます）<br><button class="small-link" id="reset">セーブデータを消す</button></p>' +
      '</div>' + (AG ? AG.foot(ROOT) : '');
    document.getElementById('start').onclick = () => {
      if (canContinue && !window.confirm('今の人生を捨てて、新しい人生を始めますか？')) return;
      state = eng.newGame();
      save(SAVE, state);
      track('start'); bgm('play');
      showPlay();
    };
    if (canContinue) document.getElementById('cont').onclick = () => { state = saved; bgm('play'); showPlay(); };
    document.getElementById('book').onclick = showBook;
    document.getElementById('reset').onclick = () => {
      if (window.confirm('セーブデータと図鑑をすべて消します。よろしいですか？')) { localStorage.removeItem(SAVE); localStorage.removeItem(BOOK); showTitle(); }
    };
    window.scrollTo(0, 0);
  }

  // ---------- プレイ ----------
  function statsHtml(s) {
    return sc.stats.map((d) => {
      const bar = d.max <= 100 ? '<div class="bar"><div style="width:' + Math.max(0, Math.min(100, s.stats[d.key])) + '%"></div></div>' : '';
      return '<div class="stat" data-k="' + d.key + '"><div class="k">' + d.icon + ' ' + esc(d.label) + '</div><div class="v">' + esc(fmt(d.key, s.stats[d.key])) + '</div>' + bar + '</div>';
    }).join('');
  }

  function showPlay(flash) {
    const s = state;
    if (s.ended) { showEnding(); return; }
    const info = eng.stageAt(s.turn);
    const choices = eng.getChoices(s);
    save(SAVE, s);
    const traits = s.traits.map((id) => {
      if (s.revealed.indexOf(id) >= 0) { const t = eng.trait(id); return '<div class="trait"><b>' + esc(t.name) + '</b>' + esc(t.desc) + '</div>'; }
      return '<div class="trait unknown">素質 ???</div>';
    }).join('');
    const fire = eng.fireAvailable(s)
      ? '<button class="fire-btn" id="fire">🔥 ' + esc(sc.fire.label(s)) + '<small>' + esc(sc.fire.note(s)) + '</small></button>' : '';
    app.innerHTML =
      '<div class="topbar"><span class="stage-name">' + esc(info.stage.name) + '</span><span class="topbar-right">' + (bgm('button') || '') + '<span class="age">' + Math.floor(s.age) + '<small>歳</small></span></span></div>' +
      '<div class="progress"><div style="width:' + (s.turn / eng.totalTurns * 100) + '%"></div></div>' +
      '<div class="stats">' + statsHtml(s) + '</div>' +
      '<div class="traits">' + traits + '</div>' +
      fire +
      '<p class="question">この時期、どうする？</p>' +
      choices.map((ch) => '<button class="choice" data-id="' + ch.id + '"><span class="tag tag-' + ch.type + '">' + TYPE_LABEL[ch.type] + '</span><br>' + esc(ch.text) + '</button>').join('');
    app.querySelectorAll('.choice').forEach((b) => { b.onclick = () => onChoose(b.dataset.id); });
    if (fire) document.getElementById('fire').onclick = onFire;
    if (flash) flash.forEach((d) => { const el = app.querySelector('.stat[data-k="' + d.key + '"]'); if (el) el.classList.add(d.delta > 0 ? 'flash-up' : 'flash-down'); });
    window.scrollTo(0, 0);
  }

  function onFire() {
    if (!window.confirm(sc.fire.confirm || '本当に会社を辞めてFIREしますか？ここで人生がゴールします。')) return;
    eng.chooseFire(state);
    track('fire', { age: Math.floor(state.age) });
    finishAndShow();
  }

  function onChoose(id) {
    const res = eng.choose(state, id);
    if (!res) return;
    save(SAVE, state);
    track('turn', { turn: state.turn });
    showResult(res);
  }

  function showResult(res) {
    const bg = document.createElement('div');
    bg.className = 'sheet-bg';
    let h = '<div class="sheet">';
    h += '<h3>' + res.age + '歳・' + esc(res.stage.name) + '</h3>';
    h += '<p class="outcome">' + esc(res.outcome.text) + '</p>';
    if (res.deltas.length) h += '<div class="chips">' + chips(res.deltas) + '</div>';
    if (res.event) {
      const label = res.event.rarity === 'god' ? '★ 神イベント' : res.event.rarity === 'worst' ? '⚡ 最悪イベント' : 'イベント';
      h += '<div class="event ' + res.event.rarity + '"><div class="ev-label">' + label + '</div><div class="ev-title">' + esc(res.event.title) + '</div><div>' + esc(res.event.text) + '</div>' +
        (res.eventDeltas.length ? '<div class="chips" style="margin:8px 0 0">' + chips(res.eventDeltas, 0.3) + '</div>' : '') + '</div>';
    }
    if (res.notice) h += '<div class="notice">' + esc(res.notice) + '</div>';
    if (res.reveal) {
      h += '<h3>隠れ素質が判明！</h3><div class="reveal"><div class="inner"><div class="face front">???</div><div class="face back"><b>' + esc(res.reveal.name) + '</b><span>' + esc(res.reveal.desc) + '</span></div></div></div>';
      track('reveal', { trait: res.reveal.id });
    }
    if (res.yearDeltas.length && !res.ending) h += '<div class="yeardelta">この期間の変化：' + res.yearDeltas.map((d) => esc(fmtDelta(d.key, d.delta))).join(' / ') + '</div>';
    h += '<button class="btn btn-primary" id="next">' + (res.ending ? '人生の結果を見る' : '次へ') + '</button></div>';
    bg.innerHTML = h;
    document.body.appendChild(bg);
    if (res.event && res.event.rarity === 'god' && navigator.vibrate) navigator.vibrate([60, 40, 60]);
    document.getElementById('next').onclick = () => {
      bg.remove();
      if (res.ending) finishAndShow();
      else showPlay(res.deltas.concat(res.eventDeltas));
    };
  }

  function finishAndShow() {
    save(SAVE, state);
    recordBook(state);
    track('ending', { ending: state.ending.id, rank: state.ending.rank });
    showEnding();
  }

  // エンディングに出す3つの数字（作品ごとに scenario.js の summary で決める）
  function summary(s, forCard) {
    if (sc.summary) return sc.summary(s, forCard);
    return [
      ['生涯年収', sc.money(s.counters.lifetime || 0)],
      s.flags.fired ? [forCard ? 'FIRE達成' : 'FIRE', s.flags.fireAge + '歳'] : ['最終資産', sc.money(s.stats.assets)],
      ['転職', (s.counters.job || 0) + '回'],
    ];
  }

  // ---------- アフィリエイト枠（PR） ----------
  // 作品の index.html に <template id="aff-result">（A8.netなどの広告リンクのコード）があれば、
  // エンディング画面の結果カードと「結果をシェア！」の間に「PR」表記つきで出す。テンプレートが空なら枠ごと出さない。
  function affTemplate() {
    const t = document.getElementById('aff-result');
    return t && t.content && t.content.querySelector('a[href]') ? t : null;
  }
  function affSlot() {
    return affTemplate() ? '<aside class="aff-slot" aria-label="広告"><span class="aff-label">PR</span><div class="aff-body" id="aff-body"></div></aside>' : '';
  }
  function fillAff() {
    const t = affTemplate();
    const body = document.getElementById('aff-body');
    if (!t || !body) return;
    body.appendChild(t.content.cloneNode(true));
    body.querySelectorAll('a[href]').forEach((a) => {
      a.target = '_blank';
      const rel = (a.getAttribute('rel') || '').split(/\s+/).filter(Boolean);
      ['nofollow', 'sponsored', 'noopener'].forEach((r) => { if (rel.indexOf(r) < 0) rel.push(r); });
      a.setAttribute('rel', rel.join(' '));
      a.addEventListener('click', () => track('aff_click', { slot: 'result' }));
    });
  }

  // ---------- エンディング ----------
  function showEnding() {
    bgm('finish');
    const s = state;
    const e = s.ending;
    const best = e.bestTitle ? sc.titles.find((t) => t.id === e.bestTitle) : null;
    const rate = best ? eng.titleRate(best.id) : null;
    const nums = summary(s);
    const others = e.titles.filter((t) => t !== e.bestTitle).map((id) => sc.titles.find((t) => t.id === id).name);
    app.innerHTML = (AG ? homeHead() : '') +
      '<div class="ending">' +
      '<p class="pre">あなたの' + esc(sc.lifeLabel || sc.title.replace(sc.series, '')) + '人生は…</p>' +
      '<h2>' + esc(e.name) + '</h2>' +
      '<div class="rank ' + e.rank + '">' + e.rank + '</div>' +
      '<p class="rank-comment">' + esc(e.rankComment) + '</p>' +
      '<p class="ending-text">' + esc(e.text) + '</p>' +
      '<div class="numbers">' + nums.map((n) => '<div><span class="k">' + n[0] + '</span><span class="v">' + esc(n[1]) + '</span></div>').join('') + '</div>' +
      (best ? '<div class="best-title"><div class="k">獲得した称号</div><div class="v">' + esc(best.name) + '</div>' + (rate != null ? '<div class="r">理論上の出現率 ' + rate + '%</div>' : '') + '</div>' : '') +
      (others.length ? '<div class="title-list">' + others.map((n) => '<span>' + esc(n) + '</span>').join('') + '</div>' : '') +
      '<div class="traits">' + s.traits.map((id) => { const t = eng.trait(id); return '<div class="trait"><b>' + esc(t.name) + '</b>' + esc(t.desc) + '</div>'; }).join('') + '</div>' +
      '<img class="card-preview" id="card" alt="結果カード">' +
      affSlot() +
      '<button class="btn btn-share" id="share">' + (SH ? SH.icon : '') + '結果をシェア！</button>' +
      '<button class="btn btn-sub" id="dl">画像を保存</button>' +
      '<button class="btn btn-primary" id="again">もう一度、人生をやり直す</button>' +
      '<button class="btn btn-sub" id="book">図鑑を見る</button>' +
      (AG ? '' : '<a class="atelabo-home wide" href="../../?ref=' + esc(sc.id) + '_result#jinsei">🏠 アテラボのホームへ</a>') +
      '<details class="log"><summary>人生の振り返り</summary><ul>' + s.log.map((l) => '<li class="' + (l.rarity || '') + '">' + (l.age != null ? Math.floor(l.age) + '歳：' : '') + esc(l.text) + '</li>').join('') + '</ul></details>' +
      '<p class="footer"><button class="small-link" id="top">タイトルに戻る</button></p>' +
      (AG ? AG.others(ROOT, sc.id, sc.id + '_result') : '') +
      '</div>' + (AG ? AG.foot(ROOT) : '');
    fillAff();
    const dataUrl = drawCard(s, best, rate);
    document.getElementById('card').src = dataUrl;
    const shareText = sc.shareText(s, eng);
    const shareUrl = location.origin + location.pathname + '?ref=x_share';
    const onShare = () => track('share', { ending: e.id });
    if (SH) {
      SH.bind({
        share: document.getElementById('share'), save: document.getElementById('dl'), dataUrl: dataUrl, fileName: sc.id + '-result.png',
        text: shareText, url: shareUrl, onShare: onShare, onSave: () => track('download'),
      });
    } else { // atelabo-share.js が読めなかった時は、Xの投稿画面だけ開く（画像は長押しで保存できる）
      document.getElementById('dl').remove();
      document.getElementById('share').onclick = () => { onShare(); window.open('https://x.com/intent/post?text=' + encodeURIComponent(shareText + '\n' + shareUrl), '_blank', 'noopener'); };
    }
    document.getElementById('again').onclick = () => { state = eng.newGame(); save(SAVE, state); track('start', { replay: 1 }); bgm('play'); showPlay(); };
    document.getElementById('book').onclick = showBook;
    document.getElementById('top').onclick = showTitle;
    window.scrollTo(0, 0);
  }

  // 結果カード画像（1200×675、Xでそのまま全体が見える比率）
  function drawCard(s, best, rate) {
    const W = 1200, H = 675;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const th = sc.theme;
    const font = (w, px) => w + ' ' + px + 'px "Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif';
    g.fillStyle = th.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = th.accent; g.fillRect(0, 0, W, 14); g.fillRect(0, H - 14, W, 14);
    // 左：エンディングとランク
    g.fillStyle = th.ink; g.font = font(700, 30); g.fillText(sc.title, 60, 80);
    g.fillStyle = '#8a7b6c'; g.font = font(700, 26); g.fillText('私の人生は…', 60, 150);
    const e = s.ending;
    g.fillStyle = th.ink; g.font = font(900, e.name.length > 8 ? Math.floor(520 / e.name.length) : 64);
    g.fillText(e.name, 60, 230);
    g.fillStyle = th.accent; g.font = font(900, 230); g.fillText(e.rank, 60, 480);
    g.fillStyle = th.ink; g.font = font(700, 26); wrap(g, e.rankComment, 60, 540, 520, 36);
    // 右：数字と称号
    const x = 640;
    const rows = summary(s, true);
    rows.forEach((r, i) => {
      const y = 130 + i * 92;
      g.fillStyle = '#fff'; roundRect(g, x, y - 52, 500, 76, 16); g.fill();
      g.fillStyle = '#8a7b6c'; g.font = font(700, 22); g.fillText(r[0], x + 24, y - 10);
      g.fillStyle = th.ink; g.font = font(900, 38); g.textAlign = 'right'; g.fillText(r[1], x + 476, y); g.textAlign = 'left';
    });
    if (best) {
      g.fillStyle = th.ink; roundRect(g, x, 395, 500, 165, 18); g.fill();
      g.fillStyle = th.accent2; g.font = font(800, 22); g.fillText('称号', x + 28, 442);
      g.fillStyle = '#fff'; g.font = font(900, best.name.length > 10 ? 36 : 44); g.fillText(best.name, x + 28, 500);
      if (rate != null) { g.fillStyle = '#d8cbbb'; g.font = font(700, 20); g.fillText('理論上の出現率 ' + rate + '%', x + 28, 540); }
    }
    g.fillStyle = '#8a7b6c'; g.font = font(700, 22); g.textAlign = 'right';
    g.fillText('#' + sc.hashtag, W - 60, H - 40); g.textAlign = 'left';
    return cv.toDataURL('image/png');
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrap(g, text, x, y, maxW, lh) {
    let line = '';
    for (const ch of text) { if (g.measureText(line + ch).width > maxW) { g.fillText(line, x, y); line = ch; y += lh; } else line += ch; }
    if (line) g.fillText(line, x, y);
  }

  // ---------- 図鑑 ----------
  function showBook() {
    const b = book();
    const items = (list, got, label, cls) => list.map((it) => got[it.id]
      ? '<div class="book-item ' + (cls ? cls(it) : '') + '">' + esc(label(it)) + (it.desc ? '<small>' + esc(it.desc) + '</small>' : '') + '</div>'
      : '<div class="book-item locked">？？？</div>').join('');
    const gods = sc.events.filter((e) => e.rarity === 'god');
    const cnt = (list, got) => list.filter((x) => got[x.id]).length + ' / ' + list.length;
    app.innerHTML = (AG ? homeHead() : '') +
      '<div class="book"><h2>図鑑</h2><p class="count">遊んだ回数：' + b.plays + '回</p>' +
      '<h4>エンディング <span class="count">' + cnt(sc.endings, b.endings) + '</span></h4><div class="book-grid">' + items(sc.endings, b.endings, (x) => x.name) + '</div>' +
      '<h4>称号 <span class="count">' + cnt(sc.titles, b.titles) + '</span></h4><div class="book-grid">' + items(sc.titles, b.titles, (x) => x.name) + '</div>' +
      '<h4>神イベント <span class="count">' + cnt(gods, b.events) + '</span></h4><div class="book-grid">' + items(gods, b.events, (x) => x.title, () => 'god') + '</div>' +
      '<h4>隠れ素質 <span class="count">' + cnt(sc.traits, b.traits) + '</span></h4><div class="book-grid">' + items(sc.traits, b.traits, (x) => x.name) + '</div>' +
      '<button class="btn btn-primary" id="back" style="margin-top:20px">戻る</button></div>';
    document.getElementById('back').onclick = () => (state && state.ended ? showEnding() : showTitle());
    window.scrollTo(0, 0);
  }

  showTitle();
})();
