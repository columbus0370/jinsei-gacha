/* 長子・末っ子・一人っ子、当てます！
 * 選択肢ごとに「長子・中間子・末っ子・一人っ子がそれを選ぶ割合（％）」を持ち、ベイズ更新する。
 * 出典: きょうだい調査（20〜49歳 2,998人、2022年）https://prtimes.com/main/html/rd/p/000000004.000091676.html
 *   PRIOR＝回答者の構成（長子39.7・中間子12.5・末子32.1・一人っ子15.7）
 *   「おさがり」は中間子39.5・末子54.6、「写真が少ない」は末子33.0、「兄（姉）だからと我慢」は長子53.2、「上の子扱いも下の子扱いもされた」は中間子37.8 を目安にした。ほかの割合は仮置き
 * 性格より「上がいた／下がいた」が出る生活の場面を聞く。直球すぎる質問（late）は、最後まで迷った時だけ出す。
 */
(function () {
  'use strict';
  const T = ['長子', '中間子', '末っ子', '一人っ子'], PRIOR = [39.7, 12.5, 32.1, 15.7];
  const MIN = 6, MAX = 10, STOP = 0.93, TEMPER = 0.9, NOISE = 0.08;
  const Q = [
    ['ka', '大皿に唐揚げが1個だけ残った。どうする？', '唐揚げの残り方', [['「食べなよ」とゆずる', 40, 30, 15, 22], ['気づいたら食べてる', 15, 25, 45, 15], ['じゃんけんに持ちこむ', 30, 40, 30, 8], ['え、残りは普通に自分のでは？', 15, 5, 10, 55]]],
    ['ku', '子どものころ、家族の車での定位置は？', '車の定位置', [['助手席', 24, 8, 6, 30], ['後ろの窓側', 50, 28, 42, 14], ['後ろのまんなか', 6, 48, 34, 4], ['後ろをひとりで広々', 8, 3, 5, 42], ['車にはあまり乗らなかった', 12, 13, 13, 10]]],
    ['ge', '子どものころ、家でゲームをするときは？', 'ゲームの席順', [['1Pコントローラーは自分のもの', 55, 28, 10, 13], ['2Pか、見てるだけの係', 5, 35, 60, 4], ['ずっと一人で、CPUが相手', 12, 7, 6, 66], ['ゲームは家になかった', 28, 30, 24, 17]]],
    ['ke', '家でケーキの箱が開いた。自分が選ぶのは？', 'ケーキを選ぶ順番', [['小さい子が選んだあと', 52, 30, 3, 2], ['いちばん最初', 12, 10, 44, 24], ['毎回じゃんけんか、話し合い', 28, 50, 42, 4], ['順番なんて、あった？', 8, 10, 11, 70]]],
    ['fu', '子どものころの服は？', 'おさがり事情', [['ほぼ新品だった', 62, 14, 14, 72], ['家の中で回ってきたおさがり', 4, 48, 55, 3], ['いとこや近所からのおさがり', 16, 16, 12, 18], ['覚えてない', 18, 22, 19, 7]]],
    ['ph', '自分の赤ちゃん時代の写真は？', '赤ちゃん写真の量', [['引くほどある', 46, 10, 11, 55], ['ふつうにある', 38, 36, 42, 35], ['あきらかに少ない', 6, 39, 35, 4], ['見たことがない', 10, 15, 12, 6]]],
    ['na', '親に名前を呼び間違えられたことは？', '名前の呼び間違い', [['しょっちゅう。別の名前を経由する', 24, 56, 42, 2], ['たまにある', 38, 30, 34, 7], ['ペットの名前で呼ばれた', 8, 5, 8, 22], ['一度もない', 30, 9, 16, 69]]],
    ['se', '学校で、知らない先生に話しかけられた。最初のひとことは？', '先生のひとこと', [['「〇〇の弟（妹）か！」', 2, 46, 52, 1], ['「下の子、元気にしてる？」', 24, 14, 1, 1], ['「お母さん、元気？」', 10, 6, 7, 16], ['そういう経験はない', 64, 34, 40, 82]]],
    ['be', '子ども部屋は？', '子ども部屋', [['ずっと自分だけの部屋', 22, 8, 12, 68], ['最初は共同、先に個室をもらった', 40, 22, 3, 3], ['誰かが家を出て、やっと個室', 3, 26, 38, 2], ['ずっと共同だった', 25, 36, 33, 4], ['自分の部屋はなかった', 10, 8, 14, 23]]],
    ['na2', '子どものころの習い事、始めたきっかけは？', '習い事のきっかけ', [['自分がやりたいと言った', 40, 20, 18, 38], ['家族の誰かが先にやっていた', 3, 46, 50, 2], ['親が決めてきた', 37, 18, 17, 40], ['習い事はしていない', 20, 16, 15, 20]]],
    ['ok', '子どものころ、いちばん言われたのは？', '親の口ぐせ', [['「お兄ちゃん（お姉ちゃん）なんだから」', 60, 34, 1, 1], ['「お兄ちゃん（お姉ちゃん）を見習いなさい」', 1, 22, 34, 1], ['「ひとりで遊べて、えらいね」', 5, 4, 5, 46], ['どれも言われていない', 34, 40, 60, 52]], 1],
    ['ru', '親が出かけるときのひとことは？', '留守番のひとこと', [['「下の子をお願いね」', 62, 42, 1, 1], ['「言うことを聞いて、待っててね」', 4, 26, 52, 10], ['「戸じまりだけはしてね」', 34, 32, 47, 89]], 1],
    ['ta', '家のなかでの扱われ方は？', '家での扱い', [['だいたい「上の子」扱い', 62, 14, 2, 3], ['だいたい「下の子」扱い', 3, 18, 64, 8], ['都合によって変わった', 8, 52, 12, 4], ['考えたこともない', 27, 16, 22, 85]], 1],
  ].map((q) => ({ id: q[0], text: q[1], short: q[2], late: !!q[4], options: q[3].map((o) => o[0]), L: q[3].map((o) => o.slice(1)) }));
  // 列ごとに合計1へ。どの答えにも少しだけ確率を残し（NOISE）、1つの答えで決めつけないようにする
  Q.forEach((q) => { const n = q.L.length; for (let t = 0; t < 4; t++) { const s = q.L.reduce((a, r) => a + r[t], 0); q.L.forEach((r) => { r[t] = r[t] / s * (1 - NOISE) + NOISE / n; }); } });
  const get = (id) => Q.find((x) => x.id === id);
  const norm = (p) => { const s = p.reduce((a, b) => a + b, 0); return p.map((x) => x / s); };
  // TEMPER: 似た質問どうしの答えは重なるので、効き目を少し弱める
  const upd = (p, row) => norm(p.map((x, t) => x * Math.pow(row[t], TEMPER)));
  const post = (ans) => ans.reduce((p, a) => (a.o < 0 ? p : upd(p, get(a.q).L[a.o])), norm(PRIOR));
  const H = (p) => p.reduce((h, x) => (x > 0 ? h - x * Math.log2(x) : h), 0);
  function next(ans) {
    const p = post(ans), used = ans.map((a) => a.q), top = Math.max.apply(null, p);
    if (ans.length >= MAX || (ans.length >= MIN && top >= STOP)) return null;
    if (!ans.length) return Q[0]; // 1問目は唐揚げで固定
    let pool = Q.filter((q) => used.indexOf(q.id) < 0 && !q.late);
    if (ans.length >= MIN + 1 || !pool.length) pool = Q.filter((q) => used.indexOf(q.id) < 0);
    let best = null, gain = -1; // いちばん絞りこめる質問を選ぶ
    pool.forEach((q) => { let h = 0; q.L.forEach((row) => { const po = row.reduce((a, x, t) => a + x * p[t], 0); h += po * H(upd(p, row)); }); if (H(p) - h > gain) { gain = H(p) - h; best = q; } });
    return best;
  }
  const WORDS = {
    長子: { range: '気づくと場を仕切っている人', say: '「お姉ちゃん・お兄ちゃんでしょ」を浴びて育った気配があります。' },
    中間子: { range: '上と下を見て育った調整役', say: '写真の少なさを、いまだに少し根に持っている気配があります。' },
    末っ子: { range: '見て学ぶ、世渡りの達人', say: '上の失敗を特等席で見てきた気配があります。' },
    一人っ子: { range: '自分の時間を楽しめる人', say: '最後の1個を取り合うという文化に、いまも慣れていない気配があります。' },
  };
  // 顔の絵。t=0〜3、x,y=中心、s=大きさ
  const HAIR = ['#5B3A29', '#22264B', '#C2682B', '#7A4B8C'], WEAR = ['#D4362A', '#FFD93B', '#2B7FD6', '#0B7A75'];
  const FACE = (t, x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-74 150Q-74 74 0 74T74 150z" fill="' + WEAR[t] + '" stroke="#22264B" stroke-width="8"/><circle r="70" cy="14" fill="#FFE0C2" stroke="#22264B" stroke-width="8"/>' +
    ['<path d="M-70 10Q-70 -72 0 -70T70 10Q40 -26 -6 -26T-70 10z" fill="' + HAIR[0] + '" stroke="#22264B" stroke-width="8" stroke-linejoin="round"/>',
      '<path d="M-72 40Q-84 -72 0 -70T72 40Q60 -20 0 -20T-72 40z" fill="' + HAIR[1] + '" stroke="#22264B" stroke-width="8" stroke-linejoin="round"/>',
      '<path d="M-70 6Q-60 -60 -20 -58L0 -92L18 -58Q62 -56 70 6Q30 -20 0 -14T-70 6z" fill="' + HAIR[2] + '" stroke="#22264B" stroke-width="8" stroke-linejoin="round"/>',
      '<circle cx="-62" cy="-40" r="24" fill="' + HAIR[3] + '" stroke="#22264B" stroke-width="8"/><circle cx="62" cy="-40" r="24" fill="' + HAIR[3] + '" stroke="#22264B" stroke-width="8"/><path d="M-70 8Q-66 -66 0 -66T70 8Q34 -24 0 -24T-70 8z" fill="' + HAIR[3] + '" stroke="#22264B" stroke-width="8" stroke-linejoin="round"/>'][t] +
    '<circle cx="-24" cy="20" r="7" fill="#22264B"/><circle cx="24" cy="20" r="7" fill="#22264B"/>' + ['<path d="M-16 44q16 12 32 0"', '<path d="M-14 48h28"', '<path d="M-18 40q18 30 36 0z"', '<path d="M-12 44q12 16 24 0"'][t] + ' stroke="#22264B" stroke-width="7" fill="' + (t === 2 ? '#D4362A' : 'none') + '" stroke-linecap="round" stroke-linejoin="round"/></g>';
  const KARA = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-60 20Q-78 -20 -34 -38Q-6 -66 30 -42Q74 -34 62 10Q56 48 4 42Q-44 54 -60 20z" fill="#C9752B" stroke="#22264B" stroke-width="8"/><path d="M-34 -8q14 -16 28 -6M8 -20q16 -6 26 8M-14 20q14 8 28 0" stroke="#F3B261" stroke-width="8" fill="none" stroke-linecap="round"/></g>';
  window.ATERU_PICK.kyodai = {
    id: 'kyodai', title: '長子・末っ子・一人っ子、当てます！', titleParts: ['長子・末っ子・', '一人っ子、', '当てます！'],
    tagline: '最後の唐揚げの取り方で、だいたいバレます', description: '唐揚げ、ゲーム、赤ちゃん時代の写真。家での「あるある」6〜10問から、あなたがきょうだいの何番目かを当てます。約1分。',
    theme: { accent: '#0B7A75', accent2: '#FFC94A', bg: '#E8F7F1', ink: '#22264B' },
    pre: 'あなたはズバリ…', thinking: '唐揚げの取り方を分析中…', checkTitle: '答え合わせ。本当は？',
    notice: '遊びの判定です。上に少し年の離れた人がいるなど、家庭によって感じ方は変わります。',
    art: '<svg viewBox="0 0 1200 630" preserveAspectRatio="xMidYMid slice"><rect width="1200" height="630" fill="#8FDCC6"/><circle cx="600" cy="130" r="250" fill="#B9EDDD"/><path d="M560 0h80v34h-80z" fill="#22264B"/><path d="M500 84Q510 30 600 30T700 84z" fill="#FFD93B" stroke="#22264B" stroke-width="9"/>' +
      FACE(0, 190, 280, 1.35) + FACE(1, 455, 306, 1.2) + FACE(2, 745, 320, 1.12) + FACE(3, 1010, 290, 1.3) +
      '<rect y="470" width="1200" height="160" fill="#C98B4E"/><rect y="470" width="1200" height="18" fill="#22264B"/><ellipse cx="600" cy="548" rx="190" ry="44" fill="#22264B" opacity=".25"/><ellipse cx="600" cy="532" rx="190" ry="44" fill="#fff" stroke="#22264B" stroke-width="9"/><ellipse cx="600" cy="528" rx="130" ry="24" fill="#E3F3F8"/>' + KARA(600, 498, 1.05) + '</svg>',
    skip: true, next: next,
    progress: (ans) => Math.min(0.95, Math.max(ans.length / MAX, Math.min(ans.length / MIN, (Math.max.apply(null, post(ans)) - 0.397) / (STOP - 0.397)) * 0.95)),
    judge(ans) {
      const p = post(ans), k = p.indexOf(Math.max.apply(null, p));
      const keys = ans.filter((a) => a.o >= 0).map((a) => { const q = get(a.q), row = q.L[a.o]; return { q: q, o: a.o, w: row[k] / ((row.reduce((x, y) => x + y, 0) - row[k]) / 3) }; }).sort((a, b) => b.w - a.w);
      const pc = p.map((x) => Math.min(99, Math.round(x * 100)));
      return { key: T[k], k: k, pc: pc, best: keys[0], clue: keys[0] ? keys[0].q.short : 'ほぼ勘', answer: T[k], range: WORDS[T[k]].range, sub: T[k] + '度 ' + pc[k] + '％' };
    },
    figure(r) { return '<svg viewBox="-110 -110 220 266" style="max-width:190px;margin:auto" role="img" aria-label="' + r.answer + 'の似顔絵">' + FACE(r.k, 0, 0, 1) + '</svg>'; },
    panels(r) {
      const o = [0, 1, 2, 3].sort((a, b) => r.pc[b] - r.pc[a]);
      return (r.best ? '<div class="panel"><h3>決め手</h3><p class="pk-key">「' + r.best.q.text + '」に<strong>「' + r.best.q.options[r.best.o] + '」</strong>と答えた時点で、かなりバレました。' + WORDS[r.answer].say + '</p></div>' : '') +
        '<div class="panel"><h3>疑いの強さ</h3><div class="pk-rows">' + o.map((t, i) => '<div class="' + (i ? '' : 'top') + '"><span>' + T[t] + '</span><i><b style="width:' + r.pc[t] + '%"></b></i><span>' + r.pc[t] + '％</span></div>').join('') + '</div></div>';
    },
    checkUI: () => '<div class="pk-four">' + T.map((t) => '<button type="button" data-t="' + t + '" aria-pressed="false">' + t + '</button>').join('') + '</div>',
    bindCheck(el, r, done) { const bs = el.querySelectorAll('[data-t]'); bs.forEach((b) => { b.onclick = () => { bs.forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); done(b.dataset.t); }; }); },
    verdict(r) {
      if (r.actual === r.answer) return { rank: '当たり！', text: r.clue + 'でバレました。' };
      const n = r.pc[T.indexOf(r.actual)];
      return { rank: 'まさかの' + r.actual + '！', text: n >= 20 ? r.actual + 'も' + n + '％で疑っていました。惜しい。' : '中身は完全に' + r.answer + 'です。家で役割が入れ替わっていませんか。' };
    },
    shareText: (r) => '【長子・末っ子・一人っ子、当てます！】' + (r.actual == null ? r.answer + '度' + r.pc[r.k] + '％って言われた' : r.actual === r.answer ? r.answer + 'だと即バレした。決め手は「' + r.clue + '」' : '本当は' + r.actual + 'なのに、' + r.answer + '度' + r.pc[r.k] + '％って言われた') + '。きょうだいにもやらせたい',
    drawCard(g, r, text) {
      text(r.actual && r.actual !== r.answer ? '本当は' + r.actual + 'なのに…' : '私はズバリ…', 64, 190, 34, 520, '#5E6278'); text(r.answer, 58, 335, 140, 600, this.theme.accent);
      text(r.answer + '度 ' + r.pc[r.k] + '％', 64, 420, 52, 560); text('決め手：' + r.clue, 64, 500, 34, 600, '#5E6278'); if (r.verdict) text(r.verdict.rank, 64, 580, 44, 600);
      const x = 900, y = 310, s = 1.75, c = (cx, cy, rad, f) => { g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.fillStyle = f; g.fill(); g.stroke(); };
      g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 8; g.strokeStyle = '#22264B'; g.lineJoin = g.lineCap = 'round';
      const path = (d, f) => { const p = new Path2D(d); if (f) { g.fillStyle = f; g.fill(p); } g.stroke(p); };
      path('M-74 150Q-74 74 0 74T74 150z', WEAR[r.k]); c(0, 14, 70, '#FFE0C2');
      if (r.k === 3) { c(-62, -40, 24, HAIR[3]); c(62, -40, 24, HAIR[3]); }
      path(['M-70 10Q-70 -72 0 -70T70 10Q40 -26 -6 -26T-70 10z', 'M-72 40Q-84 -72 0 -70T72 40Q60 -20 0 -20T-72 40z', 'M-70 6Q-60 -60 -20 -58L0 -92L18 -58Q62 -56 70 6Q30 -20 0 -14T-70 6z', 'M-70 8Q-66 -66 0 -66T70 8Q34 -24 0 -24T-70 8z'][r.k], HAIR[r.k]);
      g.fillStyle = '#22264B'; [-24, 24].forEach((e) => { g.beginPath(); g.arc(e, 20, 7, 0, 7); g.fill(); });
      path(['M-16 44q16 12 32 0', 'M-14 48h28', 'M-18 40q18 30 36 0z', 'M-12 44q12 16 24 0'][r.k], r.k === 2 ? '#D4362A' : ''); g.restore();
    },
    _: { Q: Q, post: post, next: next, T: T, PRIOR: PRIOR },
  };
})();
