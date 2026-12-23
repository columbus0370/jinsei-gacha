/* 図星ゲームの共通部分（pick.js の上で動く）。本命1つと余罪2つを突きつけて、3つのうちいくつ図星だったかを数える
 * 使い方: AteruZuboshi({ id, title, ..., R, Q, ranks, ... })
 *   R: [[答え, 副題, ひとこと]]            答えの候補
 *   Q: [[id, 質問, [[選択肢, '番号:倍率 …']]]] その候補の人が選びやすいものに倍率を付ける（書かなければ1）。値は仮置き
 *   labels: [本命の呼び名, 余罪1, 余罪2] ／ ranks: 図星の数 0〜3 ごとの [見出し, 文]
 *   art: タイトルの絵 ／ scene(k, text): 結果の絵のSVG（text=true のときだけ文字入り） ／ share(r, n, 答え) ／ redact: 本命が図星の時、画像の答えを黒塗りにして添える文
 */
(function () {
  'use strict';
  const COUNT = 7, NOISE = 0.06, TEMPER = 0.9, esc = window.AteruPick ? window.AteruPick.esc : (x) => x;
  const norm = (p) => { const s = p.reduce((a, b) => a + b, 0); return p.map((x) => x / s); };
  const H = (p) => p.reduce((h, x) => (x > 0 ? h - x * Math.log2(x) : h), 0);
  window.AteruZuboshi = function (d) {
    const N = d.R.length;
    const Q = d.Q.map((q) => {
      const L = q[2].map((o) => { const v = Array(N).fill(1); o[1].split(' ').filter(Boolean).forEach((x) => { const a = x.split(':'); if (!(+a[0] < N && +a[1] > 0)) throw new Error(d.id + ' ' + q[0] + ' ' + x); v[+a[0]] = +a[1]; }); return v; });
      for (let k = 0; k < N; k++) { const s = L.reduce((a, r) => a + r[k], 0); L.forEach((r) => { r[k] = r[k] / s * (1 - NOISE) + NOISE / L.length; }); }
      return { id: q[0], text: q[1], options: q[2].map((o) => o[0]), L: L };
    });
    const get = (id) => Q.find((q) => q.id === id);
    const upd = (p, row) => norm(p.map((x, k) => x * Math.pow(row[k], TEMPER)));
    const post = (ans) => ans.reduce((p, a) => (a.o < 0 ? p : upd(p, get(a.q).L[a.o])), Array(N).fill(1 / N));
    function next(ans) {
      if (ans.length >= COUNT) return null;
      if (!ans.length) return Q[0];
      const p = post(ans); let best = null, low = Infinity;
      Q.forEach((q) => { if (ans.some((a) => a.q === q.id)) return; const h = q.L.reduce((s, row) => s + row.reduce((a, x, k) => a + x * p[k], 0) * H(upd(p, row)), 0); if (h < low - 1e-9) { low = h; best = q; } });
      return best;
    }
    const svg = (k, text) => d.scene(k, text);
    window.ATERU_PICK[d.id] = {
      id: d.id, title: d.title, titleParts: d.titleParts, tagline: d.tagline, description: d.description, startLabel: d.startLabel, theme: d.theme, pre: d.pre, thinking: d.thinking,
      checkTitle: d.checkTitle, notice: d.notice, art: d.art, long: true, skip: true, next: next, progress: (ans) => ans.length / COUNT,
      judge(ans) {
        const p = post(ans), o = p.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]).slice(0, 3), k = o[0];
        const best = ans.filter((a) => a.o >= 0).map((a) => { const l = get(a.q).L[a.o]; return { q: get(a.q), o: a.o, w: l[k] / (l.reduce((x, y) => x + y, 0) / N) }; }).sort((a, b) => b.w - a.w)[0];
        return { key: d.R[k][0], k: k, top: o, best: best, answer: (d.quote ? '「' + d.R[k][0] + '」' : d.R[k][0]), range: d.R[k][1], sub: d.sub, hits: [null, null, null] };
      },
      figure: (r) => svg(r.k, true),
      cardSvg: (r) => svg(r.k, false).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '),
      checkUI: (r) => '<div class="pk-judge">' + r.top.map((k, i) => '<div data-i="' + i + '"><b><small>' + esc(d.labels[i]) + '</small>' + esc(d.R[k][0]) + '</b><span><button type="button" data-v="1" aria-pressed="false">図星</button><button type="button" data-v="0" aria-pressed="false">セーフ</button></span></div>').join('') + '</div>',
      bindCheck(el, r, done) {
        el.querySelectorAll('[data-i]').forEach((row) => { const bs = row.querySelectorAll('button'); bs.forEach((b) => { b.onclick = () => {
          bs.forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); r.hits[+row.dataset.i] = +b.dataset.v;
          if (r.hits.every((x) => x !== null)) done(r.hits.reduce((a, x) => a + x, 0));
        }; }); });
      },
      verdict: (r) => ({ rank: d.ranks[r.actual][0], text: d.ranks[r.actual][1] }),
      panels: (r) => '<div class="panel"><h3>' + esc(d.whyTitle) + '</h3><p class="pk-key">' + (r.best ? '「' + esc(r.best.q.text) + '」に<strong>『' + esc(r.best.q.options[r.best.o]) + '』</strong>と答えたのが決め手です。<br>' : '') + esc(d.R[r.k][2]) + '</p></div>',
      shareText: (r) => '【' + d.title + '】' + d.share(r, r.actual, d.R[r.k][0]),
      drawCard(g, r, text) {
        const n = r.actual, a = d.R[r.k][0];
        if (r.img) { const w = 520, h = w * r.img.height / r.img.width; g.drawImage(r.img, 650, 330 - h / 2 - 10, w, h); }
        text(d.pre, 64, 180, 32, 560, '#5E6278');
        // 長い答えは2行に分ける
        const cut = a.length > 8 ? (a.indexOf('、') > 2 ? a.indexOf('、') + 1 : a.indexOf('の') > 2 && a.indexOf('の') < a.length - 3 ? a.indexOf('の') + 1 : Math.ceil(a.length / 2)) : 0;
        if (d.redact && r.hits[0] === 1 && n != null) { // 本命が図星なら、画像では黒塗りにする
          g.fillStyle = '#22264B'; g.fillRect(60, 215, 540, 74); g.fillRect(60, 305, 330, 74); text(d.redact, 64, 420, 26, 560, '#5E6278');
        } else if (cut) { text(a.slice(0, cut), 60, 275, 76, 560, d.theme.accent); text(a.slice(cut), 60, 365, 76, 560, d.theme.accent); } else text(a, 58, 320, 104, 570, d.theme.accent);
        if (n == null) { text(d.R[r.k][1], 64, 450, 32, 560); } else { text('図星 ' + n + '／3', 64, 480, 72, 560); text(d.ranks[n][0], 64, 560, 38, 560); }
      },
      _: { Q: Q, post: post, next: next, R: d.R },
    };
  };
})();
