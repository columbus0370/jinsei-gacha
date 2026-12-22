/* 育成スロット 共通エンジン（画面・演出・音・保存）
 * index.html で core.js → scenario.js → ui.js の順に読み込む。
 */
(function () {
  'use strict';
  const sc = window.SLOT_SCENARIO;
  const eng = new window.SlotEngine.Engine(sc);
  const U = sc.ui;
  const KEY = 'slot:' + sc.id + ':';
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  const nl = (t) => esc(t).replace(/\n/g, '<br>');

  // ---------- 計測（アクセス解析が入っていれば送る） ----------
  const ref = new URLSearchParams(location.search).get('ref') || 'direct';
  function track(name, params) {
    const p = Object.assign({ game: sc.id, ref: ref }, params || {});
    try {
      if (window.gtag) window.gtag('event', name, p);
      if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'slot-' + sc.id + '/' + name, title: name, event: true });
    } catch (e) { /* 計測の失敗はゲームに影響させない */ }
  }

  // ---------- 保存 ----------
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 容量不足などは無視 */ } };
  let records = load(KEY + 'records', []);
  let sound = load('slot:sound', true);
  let light = load('slot:light', window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------- BGM（assets/atelabo-bgm.js と assets/bgm/<id>.js。オン・オフは下の「音」ボタンと一緒） ----------
  const bgm = (f, v) => { const B = window.AtelaboBGM; return B ? B[f](v) : undefined; };
  let bgmTimer = null;
  // 回転中・カットイン・合格発表・遊び方や記録を開いている間は小さくして、効果音と話の邪魔をしない
  function bgmLevel(wait) {
    clearTimeout(bgmTimer);
    const set = () => bgm('level', $('modal').open ? ($('modal').dataset.view === 'reveal' ? 0.25 : 0.35) : busy || revealing ? 0.55 : 1);
    if (wait) bgmTimer = setTimeout(set, wait); else set();
  }

  // ---------- 音（Web Audio で合成。音声ファイルなし） ----------
  const Audio = (function () {
    let ctx = null, master = null, spinTimer = null, noiseBuf = null;
    function init() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; } // 音が使えなくてもゲームは続ける
      const comp = ctx.createDynamicsCompressor();
      master = ctx.createGain(); master.gain.value = 0.32;
      master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); let s = 7;
      for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; }
      return ctx;
    }
    function tone(f, t, dur, type, vol) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    }
    function noise(t, dur, vol, hp) {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf; src.loop = true; f.type = 'highpass'; f.frequency.value = hp || 3000;
      g.gain.setValueAtTime(vol || 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.02);
    }
    function thump(t, v) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18); g.gain.setValueAtTime(v || 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.25); }
    // 拍手：短いノイズの粒をばらまく
    function clap(t, dur, density) { for (let i = 0; i < dur * (density || 40); i++) noise(t + Math.random() * dur, 0.03 + Math.random() * 0.04, 0.05 + Math.random() * 0.05, 1200 + Math.random() * 1500); }
    const flavor = sc.audio || 'arcade';
    const run = (n, b) => n.forEach((f, i) => tone(f, b + i * 0.07, 0.12, 'square', 0.13));
    const SOUNDS = {
      start(t) { thump(t, 0.4); run([523, 659, 784, 1047], t); },
      stop(t) { thump(t, 0.45); [1319, 1568, 2093].forEach((f, i) => tone(f, t + 0.05 + i * 0.05, 0.08, 'square', 0.09)); },
      up(t) { run([659, 784, 988, 1319], t); noise(t, 0.3, 0.04); if (flavor === 'owarai') clap(t + 0.1, 0.6, 30); },
      down(t) { thump(t, 0.35); [523, 466, 392, 311].forEach((f, i) => tone(f, t + i * 0.09, 0.14, 'triangle', 0.14)); },
      jump(t) { run([523, 659, 784, 1047, 1319, 1568], t); noise(t + 0.3, 0.5, 0.06); if (flavor === 'owarai') clap(t + 0.2, 1.4, 50); },
      big(t) { thump(t, 0.6); run([392, 523, 659, 784, 1047, 1319, 1568, 2093], t); [523, 659, 784].forEach((f) => tone(f, t + 0.6, 1.1, 'triangle', 0.1)); if (flavor === 'owarai') clap(t + 0.4, 2, 60); else noise(t + 0.6, 0.8, 0.04); },
      chime(t) { [659, 523, 587, 392, 392, 587, 659, 523].forEach((f, i) => tone(f, t + i * 0.32, 0.6, 'sine', 0.16)); },
      fail(t) { tone(330, t, 0.5, 'triangle', 0.12); tone(262, t + 0.25, 0.7, 'triangle', 0.1); },
      tick(t, i) { tone([784, 880, 988, 1047, 988, 880, 784, 698][i % 8], t, 0.03, flavor === 'juken' ? 'triangle' : 'square', 0.05); if (i % 4 === 0) thump(t, 0.18); if (flavor === 'juken' && i % 2) noise(t, 0.02, 0.06, 5000); },
    };
    return {
      play(kind) { if (!sound) return; if (!init()) return; if (ctx.state !== 'running') ctx.resume(); try { SOUNDS[kind] && SOUNDS[kind](ctx.currentTime + 0.01); } catch (e) { /* 音の失敗は無視 */ } },
      startSpin() { if (!sound || !init()) return; if (ctx.state !== 'running') ctx.resume(); let i = 0; clearInterval(spinTimer); spinTimer = setInterval(() => { try { SOUNDS.tick(ctx.currentTime + 0.005, i++); } catch (e) { /* */ } }, 78); },
      stopSpin() { clearInterval(spinTimer); spinTimer = null; },
      event(ev) {
        if (!ev) return;
        if (ev.tag === 'BREAKTHROUGH') return this.play('jump');
        if (ev.tag === 'RANK DOWN' || ev.tag === 'STAGE FAIL' || ev.tag === 'FAIL' || ev.tag === 'SICK' || ev.tag === 'JUDGE RESULT') return this.play('down');
        if (ev.tag === 'RANK UP' || ev.rare) return this.play('up');
        this.play('stop');
      },
    };
  })();

  // ---------- 画面の骨組み ----------
  document.title = sc.title + '｜アテラボ';
  document.body.innerHTML =
    '<header class="top"><div class="top-left"><a class="atelabo-home" href="../../?ref=' + esc(sc.id) + '_head">🏠 アテラボ</a><span class="brand"><b>' + esc(U.logo) + '</b><em>' + esc(U.brand) + '</em></span></div>' +
    '<nav><button id="help">遊び方</button><button id="records">記録</button><button id="effects" aria-pressed="true">動き 通常</button><button id="sound" aria-pressed="true">音 ON</button></nav></header>' +
    '<main id="app"></main>' +
    '<dialog id="modal"><button class="close" aria-label="閉じる">×</button><div id="modal-content"></div></dialog>' +
    '<dialog id="choice" aria-labelledby="choice-title"><div id="choice-content"></div></dialog>' +
    '<dialog id="cutin" class="cutin"><div class="rays"></div><div class="ring"></div><div class="confetti" id="confetti"></div><div class="cut-body">' +
    '<p class="cut-kicker" id="cut-kicker"></p><div class="cut-emblem" id="cut-emblem"></div><strong class="cut-name" id="cut-name"></strong>' +
    '<strong class="cut-big" id="cut-big"></strong><p class="cut-detail" id="cut-detail"></p></div></dialog>';
  const app = $('app');

  function syncToggles() {
    document.body.classList.toggle('lite', !!light);
    $('effects').textContent = light ? '動き 控えめ' : '動き 通常'; $('effects').setAttribute('aria-pressed', String(!light));
    $('sound').textContent = '音 ' + (sound ? 'ON' : 'OFF'); $('sound').setAttribute('aria-pressed', String(!!sound));
  }
  syncToggles(); bgm('use', !!sound);
  $('effects').onclick = () => { light = !light; save('slot:light', light); syncToggles(); };
  $('sound').onclick = () => { sound = !sound; save('slot:sound', sound); syncToggles(); bgm('use', !!sound); if (sound) Audio.play('start'); };
  $('help').onclick = () => showHelp(0);
  $('records').onclick = () => showRecords(0);
  document.querySelector('#modal .close').onclick = () => $('modal').close();
  $('modal').addEventListener('click', (e) => {
    if (e.target !== $('modal')) return;
    const r = $('modal').getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $('modal').close();
  });
  $('choice').addEventListener('cancel', (e) => e.preventDefault());
  // 合格発表などの一覧は、どう閉じても次の演出へ進める
  $('modal').addEventListener('close', () => { bgmLevel(); if ($('modal').dataset.view === 'reveal' && revealDone) revealDone(); });

  const emblem = (r, big) => '<span class="emblem' + (big ? ' big' : '') + '" style="--ec:' + (r.color || '#ccc') + '"><i>' + (r.icon || '★') + '</i></span>';

  let revealDone = null;
  let state = null, busy = false, timer = null, ticker = null, spinStarted = 0, revealing = false, cutTimer = null, cutDone = null;

  // ---------- ホーム ----------
  function showHome() {
    bgm('stop');
    clearTimers(); Audio.stopSpin();
    document.body.classList.remove('playing');
    const saved = eng.migrate(load(KEY + 'save', null));
    state = saved;
    const cont = state && !state.ended && state.phase !== 'setup';
    app.innerHTML =
      '<section class="home">' +
      '<div class="hero"><span class="badge">' + esc(U.kicker) + '</span>' +
      '<div class="hero-frame"><p class="hero-mini">' + esc(U.heroSub) + '</p>' +
      '<p class="hero-en"><span>◆</span>' + esc(U.heroEn[0]) + '<span>◆</span><br><b>' + esc(U.heroEn[1]) + '</b></p></div>' +
      '<h1 class="hero-ja"><span>' + esc(U.heroJa[0]) + '</span><strong>' + esc(U.heroJa[1]) + '</strong></h1>' +
      '<p class="hero-catch">' + esc(U.catch) + '</p></div>' +
      '<button class="cta" id="start">' + (cont ? '続きから遊ぶ' : 'ゲームを始める') + '</button>' +
      (cont ? '<button class="ghost" id="fresh">最初から始める</button>' : '') +
      (state && state.ended ? '<button class="ghost" id="last">前の結果を見る</button>' : '') +
      '<p class="rule">' + U.rule + '</p>' +
      '<p class="disclaimer">プレイ中は音が出ます（右上の「音」で消せます）。</p>' +
      '<div class="ad-slot" id="ad-home"></div>' +
      '<a class="atelabo-home wide" href="../../?ref=' + esc(sc.id) + '#slot">🏠 アテラボのホームへ</a>' +
      '<p class="disclaimer">' + esc(U.disclaimer) + '</p></section>';
    $('start').onclick = () => { if (cont) { bgm('play'); showGame(); } else newGame(); };
    if ($('fresh')) $('fresh').onclick = () => { if (window.confirm('今のプレイを捨てて、最初から始めますか？')) newGame(); };
    if ($('last')) $('last').onclick = () => showResult();
    window.scrollTo(0, 0);
  }

  function newGame() {
    state = eng.create();
    Audio.play('start'); bgm('play');
    track('start');
    showSetup();
  }

  // ---------- 最初の選択 ----------
  function showSetup() {
    const st = sc.setup;
    let rerolls = st.rerolls || 0;
    const draw = () => {
      const opts = eng.setupOptions(state);
      app.innerHTML = '<section class="setup"><span class="eyebrow">' + esc(st.kicker) + '</span><h2>' + esc(st.title) + '</h2><p class="lead">' + esc(st.lead) + '</p>' +
        '<div class="setup-list">' + opts.map((o, i) => '<button class="setup-card" data-i="' + i + '">' +
          (o.star ? '<span class="stars">' + '★'.repeat(o.star) + '<em>' + '★'.repeat(5 - o.star) + '</em></span>' : '') +
          '<b>' + esc(o.title) + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + (o.note ? '<span class="note">' + esc(o.note) + '</span>' : '') + '</button>').join('') + '</div>' +
        (st.rerolls ? '<button class="ghost" id="reroll"' + (rerolls ? '' : ' disabled') + '>' + esc(st.rerollLabel) + '（残り' + rerolls + '回）</button>' : '') +
        '<button class="ghost" id="back">ホームに戻る</button></section>';
      app.querySelectorAll('.setup-card').forEach((b) => { b.onclick = () => { eng.applySetup(state, opts[Number(b.dataset.i)]); save(KEY + 'save', state); showGame(); }; });
      if ($('reroll')) $('reroll').onclick = () => { if (rerolls > 0) { rerolls -= 1; Audio.play('stop'); draw(); } };
      $('back').onclick = showHome;
    };
    draw();
    window.scrollTo(0, 0);
  }

  // ---------- ゲーム画面 ----------
  function showGame() {
    document.body.classList.add('playing');
    app.innerHTML =
      '<section class="board' + (sc.actions ? ' compact' : '') + '" id="board">' +
      '<div class="strap"><span>' + esc(U.strap[0]) + '</span><b>' + esc(U.strap[1]) + '</b><span>' + esc(U.strap[2]) + '</span></div>' +
      '<div class="head"><div><small id="phase"></small><h2 id="headline"></h2></div><div class="count" id="count"></div></div>' +
      '<div class="rank-panel" id="rank-panel"><div id="emblem"></div><div class="rank-info"><small id="panel-label"></small><h3 id="panel-main"></h3><span id="panel-sub"></span></div>' +
      '<div class="rank-side"><span id="panel-side"></span><b class="stamp" id="stamp" hidden></b></div><div class="rank-bar"><i id="rank-bar"></i></div></div>' +
      (sc.gauge ? '<div class="gauge" id="gauge"><span id="gauge-label"></span><div class="gauge-bar"><i id="gauge-bar"></i></div><b id="gauge-text"></b></div>' : '') +
      '<div class="reel-head"><span>' + esc(U.reelIntro) + '</span><b id="callout">STANDBY</b></div>' +
      '<div class="reels" id="reels">' + sc.names.map((n, i) =>
        '<div class="reel"><div class="reel-top"><span>' + esc(n) + '</span><b class="grade" id="grade' + i + '">F</b></div>' +
        '<small class="reel-cap">今回の成長</small><div class="value" id="delta' + i + '">+0<small>pt</small></div>' +
        '<div class="sum">累計 <strong id="stat' + i + '">0</strong> pt</div><small class="next" id="next' + i + '"></small>' +
        '<div class="bar"><i id="bar' + i + '"></i></div></div>').join('') + '</div>' +
      '<div class="event"><span class="tag" id="tag">READY</span><div><h3 id="ev-title"></h3><p id="ev-desc"></p></div></div>' +
      '<div class="action-area' + (sc.actions ? ' has-actions' : '') + '"><div class="actions" id="actions" hidden></div>' +
      '<button class="cta spin" id="spin"><span id="spin-label"></span><kbd>SPACE</kbd></button></div>' +
      '<div class="subnav"><button class="ghost" id="show-history">履歴</button><button class="ghost" id="show-road">到達点</button><button class="ghost" id="back-home">ホーム</button></div>' +
      '<p class="hint" id="hint"></p></section>';
    $('spin').onclick = () => spin();
    $('show-history').onclick = () => showHistory(0);
    $('show-road').onclick = showRoad;
    $('back-home').onclick = showHome;
    const last = state.log[0];
    render(last && last.kind ? last : null);
    if (!last) { $('tag').textContent = 'READY'; $('ev-title').textContent = '最初の一歩を、回そう。'; $('ev-desc').textContent = eng.rank(state.pt).name + 'から挑戦。'; }
    window.scrollTo(0, 0);
    if (state.pending) openChoice();
  }

  function setLocked(locked) {
    ['help', 'records', 'effects', 'show-history', 'show-road', 'back-home'].forEach((id) => { if ($(id)) $(id).disabled = locked; });
  }

  function render(ev) {
    if (!$('board')) return;
    const stage = state.phase === 'stage';
    $('phase').textContent = stage ? U.stagePhase : (state.attempts > 1 && sc.id === 'juken' ? U.stagePhase + ' / ' + (state.attempts - 1) + '年目' : U.phase);
    $('headline').textContent = sc.headline(state, eng);
    const c = sc.counter(state, eng);
    $('count').innerHTML = String(c.now).padStart(2, '0') + ' <small>/ ' + String(c.total).padStart(2, '0') + '</small>' + (c.label ? '<em>' + esc(c.label) + '</em>' : '');
    const p = sc.panel(state, eng), r = eng.rank(state.pt);
    $('emblem').innerHTML = emblem(r);
    $('panel-label').textContent = p.label; $('panel-main').textContent = p.main; $('panel-sub').textContent = p.sub; $('panel-side').textContent = p.side || '';
    $('stamp').hidden = !p.stamp; if (p.stamp) { $('stamp').textContent = p.stamp; $('stamp').dataset.j = p.stamp; }
    $('rank-bar').style.width = Math.round((p.progress || 0) * 100) + '%';
    state.stats.forEach((v, i) => {
      const g = eng.grade(v);
      $('grade' + i).textContent = g.name; $('grade' + i).dataset.g = g.name;
      $('stat' + i).textContent = g.points;
      $('next' + i).textContent = g.next ? '次' + g.next + 'まで ' + g.remaining + 'pt' : '最高グレード';
      $('bar' + i).style.width = g.progress + '%';
      const d = ev && ev.deltas ? ev.deltas[i] || 0 : 0;
      $('delta' + i).innerHTML = '+' + d + '<small>pt</small>';
      $('delta' + i).className = 'value' + (d > 0 ? ' up' : '');
    });
    if (ev) {
      $('tag').textContent = ev.tag; $('ev-title').textContent = ev.title || ''; $('ev-desc').textContent = ev.desc || '';
      $('board').classList.toggle('rare', !!ev.rare);
    }
    if (sc.gauge) {
      const g = sc.gauge(state, eng);
      $('gauge').dataset.level = g.level; $('gauge-label').textContent = g.label + ' ' + g.value;
      $('gauge-bar').style.width = Math.round(g.value / g.max * 100) + '%'; $('gauge-text').textContent = g.text;
    }
    renderActions();
    const total = eng.totalTurns(state);
    $('spin-label').textContent = state.ended ? '結果を見る' : state.pending ? '選択する' : stage ? (U.stageSpin || U.spin) : (state.turn >= total ? U.ending : U.spin);
    $('hint').textContent = state.ended ? 'このプレイは終了しました。' : sc.nextHint(state, eng);
    save(KEY + 'save', state);
  }

  // 行動カード（sc.actions がある作品だけ）。押すとそのまま回る
  function canAct() { return !!sc.actions && !!state && !busy && !revealing && !state.ended && !state.pending && state.phase === 'main'; }
  function renderActions() {
    if (!sc.actions) return;
    const show = canAct();
    $('actions').hidden = !show; $('spin').hidden = show;
    if (!show) return;
    $('actions').innerHTML = sc.actions(state, eng).map((a, i) =>
      '<button class="action a' + i + '" data-id="' + esc(a.id) + '"><b><i>' + a.icon + '</i>' + esc(a.label) + '</b><small>' + esc(a.text) + '</small>' +
      (a.cost != null ? '<span class="cost ' + (a.cost < 0 ? 'minus' : 'plus') + '">体力' + (a.cost < 0 ? '−' + -a.cost : '+' + a.cost) + '</span>' : a.tag ? '<span class="cost tagline">' + esc(a.tag) + '</span>' : '') +
      (a.risk ? '<em>体調不良 ' + a.risk + '%</em>' : '') + '</button>').join('');
    $('actions').querySelectorAll('.action').forEach((b) => { b.onclick = () => spin(b.dataset.id); });
  }

  let action = null; // このターンに選んだ行動
  function clearTimers() { clearTimeout(timer); clearInterval(ticker); timer = ticker = null; busy = false; }

  function spin(id) {
    if (!state || revealing || $('choice').open || $('cutin').open) return;
    if (state.pending) { openChoice(); return; }
    if (busy) { finish(); return; }
    if (state.ended) { showResult(); return; }
    if (canAct()) {
      if (!id) return; // カードを選ぶまで回さない
      action = id;
    }
    busy = true; spinStarted = performance.now();
    renderActions();
    setLocked(true);
    $('reels').classList.add('spinning'); $('board').classList.remove('rare');
    $('spin-label').textContent = 'STOP';
    $('tag').textContent = 'ROLLING';
    const roll = state.phase === 'stage' ? (U.stageRolling || U.rolling) : U.rolling;
    $('callout').textContent = roll[state.turn % roll.length];
    $('ev-title').textContent = state.phase === 'stage' ? sc.stages[state.stage.index].label + 'に挑む。' : 'この期間で、どこまで行ける？';
    $('ev-desc').textContent = '';
    Audio.startSpin(); bgmLevel();
    ticker = setInterval(() => sc.names.forEach((_, i) => { $('delta' + i).innerHTML = '+' + Math.floor(Math.random() * 5) + '<small>pt</small>'; }), 65);
    timer = setTimeout(finish, light ? 850 : 1650);
  }

  function finish() {
    if (!busy) return;
    const el = performance.now() - spinStarted;
    if (el < 700) { clearTimeout(timer); timer = setTimeout(finish, 700 - el); return; }
    clearTimers(); Audio.stopSpin();
    $('reels').classList.remove('spinning');
    const ev = eng.step(state, Math.random, action == null ? undefined : action);
    if (action != null) track('action', { action: action });
    action = null;
    revealing = !!ev;
    render(ev); bgmLevel(900);
    if (!ev) { setLocked(false); return; }
    $('callout').textContent = ev.tag;
    Audio.event(ev);
    track('turn', { turn: state.turn });
    const queue = [];
    if (ev.cutin && !ev.final) queue.push((next) => showCutin(ev.cutin, next, ev));
    else if (ev.cutin && ev.final) queue.push((next) => showCutin(ev.cutin, next, ev));
    if (ev.final && state.judgeEvent) pushJudge(queue, state.judgeEvent);
    runQueue(queue, afterReveal);
  }
  function pushJudge(queue, je) {
    queue.push((next) => { render(je); next(); });
    if (je.reveal) queue.push((next) => showReveal(je, next));
    if (je.cutin) queue.push((next) => showCutin(je.cutin, next, je, true));
    else if (!je.reveal) queue.push((next) => { Audio.play(je.rare ? 'big' : 'fail'); next(); });
  }

  function runQueue(q, done) { const go = () => { const f = q.shift(); if (f) f(go); else done(); }; go(); }

  function afterReveal() {
    revealing = false; setLocked(false); bgmLevel(500);
    render(state.log[0]);
    if (state.pending) { openChoice(); return; }
    if (state.ended) { recordResult(); showResult(); }
  }

  // ---------- カットイン ----------
  function showCutin(c, done, ev, judge) {
    const d = $('cutin');
    $('cut-kicker').textContent = c.kicker || '';
    const r = eng.rank(state.pt);
    const showIcon = c.icon || (!c.stamp && !c.sakura && !judge);
    $('cut-emblem').innerHTML = c.stamp ? '<b class="stamp big" data-j="' + esc(c.stamp) + '">' + esc(c.stamp) + '</b>' : c.sakura ? '<span class="sakura-ic">🌸</span>' : showIcon ? emblem(r, true) : '';
    $('cut-name').textContent = c.icon ? r.name : '';
    $('cut-big').innerHTML = nl(c.big || '');
    $('cut-detail').textContent = c.detail || '';
    d.classList.toggle('gold', !!(c.gold || c.sakura)); d.classList.toggle('sakura', !!c.sakura); d.classList.toggle('soft', !!light);
    $('confetti').innerHTML = light ? '' : Array.from({ length: c.sakura ? 36 : 28 }, (_, i) =>
      '<i style="left:' + Math.round(Math.random() * 100) + '%;animation-delay:' + (Math.random() * 1.2).toFixed(2) + 's;animation-duration:' + (1.8 + Math.random() * 1.6).toFixed(2) + 's;--h:' + Math.round(Math.random() * 360) + '"></i>').join('');
    cutDone = done;
    d.showModal();
    if (judge || c.gold || c.sakura) Audio.play(c.sakura ? 'chime' : 'big');
    const ms = light ? 1100 : (c.sakura || c.gold || judge ? 3200 : ev && ev.tag === 'BREAKTHROUGH' ? 2700 : 2200);
    clearTimeout(cutTimer); cutTimer = setTimeout(closeCutin, ms);
  }
  function closeCutin() {
    clearTimeout(cutTimer); cutTimer = null;
    if ($('cutin').open) $('cutin').close();
    const f = cutDone; cutDone = null; if (f) f();
  }
  $('cutin').addEventListener('click', closeCutin);
  $('cutin').addEventListener('cancel', (e) => { e.preventDefault(); closeCutin(); });

  // ---------- 合格発表など（結果の一覧を順に出す） ----------
  function showReveal(je, done) {
    const rows = je.reveal.results;
    const num = je.reveal.number;
    const first = rows.find((r) => r.first);
    const board = [];
    for (let i = -10; i <= 9; i++) { const n = num + i * 3 + (i % 2); if (n === num ? first.passed : (n * 7) % 3 !== 0) board.push(n); }
    if (first.passed && board.indexOf(num) < 0) board.push(num);
    board.sort((a, b) => a - b);
    modal('<span class="eyebrow">EXAM RESULT / 受験番号 ' + num + '</span><h2>合格発表</h2>' +
      '<div class="exam-list">' + rows.map((r, i) => '<div class="exam-row" id="ex' + i + '"><span><b>' + esc(r.name) + '</b><small>★' + r.star + (r.first ? '・第一志望' : '・併願') + '・2月' + r.day + '日<br>判定' + r.judge + '・体力' + r.stamina + '・合格率' + r.chance + '%</small></span><em class="exam-mark">…</em></div>').join('') + '</div>' +
      '<p class="lead small">第一志望の掲示板</p><div class="num-board" id="num-board">' + board.map((n) => '<span' + (n === num ? ' class="me"' : '') + '>' + n + '</span>').join('') + '</div>' +
      '<button class="cta" id="reveal-next" disabled>…</button>', 'reveal');
    const step = light ? 350 : 900;
    rows.forEach((r, i) => setTimeout(() => {
      const row = $('ex' + i); if (!row) return;
      row.classList.add(r.passed ? 'pass' : 'fail');
      row.querySelector('.exam-mark').textContent = r.passed ? '合格' : '不合格';
      Audio.play(r.passed ? (r.first ? 'chime' : 'up') : 'fail');
      if (i === rows.length - 1) {
        $('num-board').classList.add('show', first.passed ? 'found' : 'missing');
        $('reveal-next').disabled = false; $('reveal-next').textContent = '次へ';
      }
    }, step * (i + 1)));
    let called = false;
    revealDone = () => { if (called) return; called = true; revealDone = null; done(); };
    $('reveal-next').onclick = () => { $('modal').close(); };
  }

  // ---------- 2択 ----------
  function openChoice() {
    const p = state.pending; if (!p || $('choice').open) return;
    if (p.source === 'submit') { openApply(p); return; }
    $('choice-content').innerHTML = '<span class="eyebrow">' + esc(p.kicker) + '</span><h2 id="choice-title">' + esc(p.title) + '</h2><p>' + esc(p.text) + '</p>' +
      '<div class="options">' + p.options.map((o, i) => '<button class="option" data-i="' + i + '"><strong>' + esc(o.label) + '</strong><span>' + esc(o.text) + '</span></button>').join('') + '</div>' +
      (p.source === 'choice' ? '<small class="choice-note">' + esc(p.note || sc.choiceNote || '') + '</small>' : '');
    $('choice').classList.toggle('surprise', !!p.surprise);
    if (p.surprise) Audio.play('jump');
    $('choice').showModal();
    $('choice').querySelectorAll('.option').forEach((b) => {
      b.onclick = () => {
        const ev = eng.choose(state, Number(b.dataset.i));
        $('choice').close();
        render(ev);
        $('callout').textContent = ev.tag;
        Audio.play(ev.failed ? 'down' : 'up');
        track('choice', { key: p.key, index: Number(b.dataset.i) });
        if (state.ended) { recordResult(); setTimeout(showResult, light ? 200 : 600); }
        else if (state.pending) openChoice();
      };
    });
  }

  // ---------- 出願（判定の前に、受ける組み合わせを決める） ----------
  function openApply(p) {
    const all = sc.schoolList(state).sort((a, b) => a.day - b.day);
    let ids = all.filter((x) => x.first).map((x) => x.id);
    const draw = () => {
      const plan = sc.examPlan(state, eng, ids);
      $('choice-content').innerHTML = '<span class="eyebrow">' + esc(p.kicker) + '</span><h2 id="choice-title">' + esc(p.title) + '</h2><p class="small">' + esc(p.text) + '</p>' +
        '<div class="apply-list">' + all.map((x) => {
          const on = ids.indexOf(x.id) >= 0, r = plan.find((q) => q.id === x.id);
          return '<button class="apply' + (on ? ' on' : '') + '" data-id="' + x.id + '" aria-pressed="' + on + '"' + (x.first || (!on && ids.length >= p.max) ? ' disabled' : '') + '>' +
            '<span class="day">2月<b>' + x.day + '</b>日</span><span class="apply-name"><b>' + esc(x.name) + '</b><small>★' + x.star + '・ライン' + x.line + (x.first ? '・第一志望' : '') + '</small></span>' +
            (r ? '<span class="apply-rate"><b>' + r.chance + '%</b><small>判定' + r.judge + ' 体力' + r.stamina + '</small></span>' : '<span class="apply-rate off">＋ 受ける</span>') + '</button>';
        }).join('') + '</div><button class="cta" id="apply-go">この' + ids.length + '校に出願する</button>';
      $('choice').querySelectorAll('.apply').forEach((b) => { b.onclick = () => {
        const id = b.dataset.id, k = ids.indexOf(id);
        if (k >= 0) ids.splice(k, 1); else ids.push(id);
        Audio.play('stop'); draw();
      }; });
      $('apply-go').onclick = () => {
        const je = eng.submit(state, ids);
        $('choice').close();
        track('apply', { count: ids.length });
        revealing = true; setLocked(true);
        const queue = []; pushJudge(queue, je);
        runQueue(queue, afterReveal);
      };
    };
    draw();
    $('choice').classList.remove('surprise');
    $('choice').showModal();
  }

  // ---------- 結果 ----------
  function recordResult() {
    if (!state.result || state.recorded) return;
    const r = state.result;
    records.unshift({ title: r.title, key: r.key, rank: r.rank, icon: r.icon, color: r.color, record: r.record, date: new Date().toLocaleDateString('ja-JP') });
    records = records.slice(0, 100);
    save(KEY + 'records', records);
    state.recorded = true; save(KEY + 'save', state);
    track('ending', { ending: r.key });
  }
  function showResult() {
    if (!state || !state.result) return;
    bgm('stop', 1.5);
    const r = state.result;
    const share = 'https://x.com/intent/post?text=' + encodeURIComponent(sc.shareText(state, r)) + '&url=' + encodeURIComponent(sc.url + '?ref=x_share');
    modal('<span class="eyebrow">RESULT / ' + esc(U.gameName) + '</span><h2>' + esc(r.title) + '</h2>' +
      '<div class="result-emblem">' + emblem({ icon: r.icon, color: r.color }, true) + '</div>' +
      (r.badges && r.badges.length ? '<div class="badges">' + r.badges.map((b) => '<span>' + esc(b) + '</span>').join('') + '</div>' : '') +
      '<div class="facts">' + r.facts.map((f) => '<div><span>' + esc(f[0]) + '</span><strong>' + esc(f[1]) + '</strong></div>').join('') + '</div>' +
      '<p>' + esc(r.text) + '</p>' +
      '<a class="cta share" id="share" href="' + esc(share) + '" target="_blank" rel="noopener noreferrer">Xで結果をポスト</a>' +
      '<button class="ghost" id="again">もう一度遊ぶ</button>' +
      '<a class="atelabo-home wide" href="../../?ref=' + esc(sc.id) + '_result#slot">🏠 アテラボのホームへ</a>', 'result');
    $('share').onclick = () => track('share', { ending: r.key });
    $('again').onclick = () => { $('modal').close(); newGame(); };
  }

  // ---------- モーダル各種 ----------
  function modal(html, view) {
    $('modal').dataset.view = view || 'default';
    $('modal-content').innerHTML = html;
    if (!$('modal').open) $('modal').showModal();
    bgmLevel();
    $('modal-content').scrollTop = 0;
  }
  function pager(page, pages, handler) {
    const safe = Math.max(0, Math.min(page, pages - 1));
    setTimeout(() => {
      if ($('page-prev')) $('page-prev').onclick = () => handler(safe - 1);
      if ($('page-next')) $('page-next').onclick = () => handler(safe + 1);
    }, 0);
    return '<div class="pager"><button class="ghost" id="page-prev"' + (safe === 0 ? ' disabled' : '') + '>前へ</button><span>' + (safe + 1) + ' / ' + pages + '</span><button class="ghost" id="page-next"' + (safe === pages - 1 ? ' disabled' : '') + '>次へ</button></div>';
  }
  function showHelp(page) {
    const pages = sc.help.length; page = Math.max(0, Math.min(page, pages - 1));
    const [title, ...ps] = sc.help[page];
    modal('<span class="eyebrow">HOW TO PLAY</span><h2>' + esc(title) + '</h2><div class="page-body">' + ps.map((p) => '<p>' + p + '</p>').join('') + '</div>' + pager(page, pages, showHelp), 'help');
  }
  function showRecords(page) {
    const size = window.innerHeight < 600 ? 3 : 4, pages = Math.max(1, Math.ceil(records.length / size));
    page = Math.max(0, Math.min(page, pages - 1));
    const rows = records.slice(page * size, (page + 1) * size).map((r, i) => '<div class="record-row">' + emblem({ icon: r.icon, color: r.color }) + '<div><small>' + esc(r.date) + ' / #' + (records.length - page * size - i) + '</small><b>' + esc(r.title) + '</b><span>' + esc(r.record) + '</span></div></div>').join('');
    modal('<span class="eyebrow">PAST PLAYS</span><h2>挑戦の記録</h2><div class="page-body">' + (rows || '<p>プレイを終えると、ここに結果が残ります。</p>') + '</div>' + pager(page, pages, showRecords), 'records');
  }
  function showHistory(page) {
    if (!state) return;
    const size = window.innerHeight < 650 ? 4 : 5, pages = Math.max(1, Math.ceil(state.log.length / size));
    page = Math.max(0, Math.min(page, pages - 1));
    const rows = state.log.slice(page * size, (page + 1) * size).map((e) => '<div class="entry"><small>' + esc(e.label || e.tag) + '</small><b>' + esc(e.title) + '<span>' + esc(e.desc) + '</span></b></div>').join('');
    modal('<span class="eyebrow">LOG</span><h2>これまでの履歴</h2><div class="page-body">' + (rows || '<p>まだ履歴はありません。</p>') + '</div>' + pager(page, pages, showHistory), 'history');
  }
  function showRoad() {
    const rd = sc.road();
    const reached = state ? rd.reached(state) : 0;
    modal('<span class="eyebrow">ROAD TO THE TOP</span><h2>到達点</h2><p>' + esc(rd.lead) + '</p><ol class="road">' +
      rd.steps.map((s, i) => '<li class="' + (sc.id === 'juken' ? (i + 1 === reached ? 'active' : '') : (i < reached ? 'active' : '')) + '"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></li>').join('') + '</ol>', 'road');
  }

  // ---------- 入力 ----------
  document.addEventListener('keydown', (e) => {
    if (['1', '2', '3'].includes(e.key) && $('board') && canAct() && !$('modal').open && !$('choice').open && !$('cutin').open) {
      const b = $('actions').children[Number(e.key) - 1]; if (b) b.click(); return;
    }
    if (e.code !== 'Space') return;
    if ($('cutin').open) { e.preventDefault(); closeCutin(); return; }
    if (!$('board') || $('modal').open || $('choice').open) return;
    if (['BUTTON', 'INPUT', 'SELECT', 'A'].includes(document.activeElement.tagName) && document.activeElement.id !== 'spin') return;
    e.preventDefault(); spin();
  });

  showHome();
  // テスト用の入口（本番の動作には使わない）
  window.__slot = { get state() { return state; }, eng: eng };
})();
