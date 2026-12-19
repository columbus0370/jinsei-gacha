/* アテラボ 推定エンジン（画面に依存しない。Nodeでも動く）
 *
 * 仕組み：候補（数値の区間）ごとの確率を、回答のたびにベイズ更新する。
 * 次の質問は、期待情報量（エントロピーの減り）が最大のものを選ぶ。
 * 確信度が threshold（既定85%）を超えるか、maxQuestions（既定20問）で判定する。
 * 確信度は「候補とその前後 window 個に収まる確率」。数値を当てるテーマでは window=1 にして
 * 「±1区間に収まる確率85%」で止める（区間1つだけで85%は20問ではほぼ届かないため）。
 *
 * テーマを変えるときは、質問データ（選択肢ごとの平均 mean と幅 sd）を差し替えるだけ。
 *   bins:      [{ label, lo, hi }]            候補。hi は含まない
 *   prior:     [数値]                          候補ごとの事前確率（合計は自動で1にそろえる）
 *   questions: [{ id, text, options: [{ label, mean, sd, weight? }] }]
 *     ある値 v の人がその選択肢を選ぶ確率 ∝ weight × 正規分布(v; mean, sd)
 */
(function (root) {
  'use strict';

  const SQRT2PI = Math.sqrt(2 * Math.PI);
  const normal = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * SQRT2PI);
  const entropy = (p) => p.reduce((h, x) => (x > 0 ? h - x * Math.log2(x) : h), 0);
  const normalize = (p) => { const s = p.reduce((a, b) => a + b, 0) || 1; return p.map((x) => x / s); };

  class Estimator {
    constructor(def, opts) {
      this.def = def;
      this.threshold = (opts && opts.threshold) || def.threshold || 0.85;
      this.maxQuestions = (opts && opts.maxQuestions) || def.maxQuestions || 20;
      this.window = (opts && opts.window != null) ? opts.window : (def.window || 0);
      this.prior = normalize(def.prior.slice());
      // L[q][o][b] = 値が候補bの人が、質問qで選択肢oを選ぶ確率（区間内を5点で平均）
      this.L = def.questions.map((q) => {
        const raw = q.options.map((o) => def.bins.map((b) => {
          let s = 0;
          for (let k = 0; k < 5; k++) s += normal(b.lo + (b.hi - b.lo) * (k + 0.5) / 5, o.mean, o.sd);
          return (o.weight == null ? 1 : o.weight) * s / 5;
        }));
        return raw.map((row) => row.map((x, bi) => x / raw.reduce((sum, r) => sum + r[bi], 0)));
      });
      this.reset();
    }

    reset() {
      this.post = this.prior.slice();
      this.history = []; // [{ q, o, before, after }]
      return this;
    }

    // 確信度：候補bとその前後 window 個の確率の合計（window=0なら候補そのものの確率）
    windowMass(b) {
      let s = 0;
      for (let k = b - this.window; k <= b + this.window; k++) if (k >= 0 && k < this.post.length) s += this.post[k];
      return s;
    }
    center() {
      let best = 0;
      for (let b = 1; b < this.post.length; b++) if (this.windowMass(b) > this.windowMass(best) + 1e-12) best = b;
      return best;
    }
    confidence() { return this.windowMass(this.center()); }
    // 判定する候補：確信度が一番高い範囲の中で、確率が一番高い候補（端の候補も選ばれるようにする）
    top() {
      const c = this.center();
      let best = c;
      for (let k = c - this.window; k <= c + this.window; k++) if (k >= 0 && k < this.post.length && this.post[k] > this.post[best]) best = k;
      return best;
    }
    isDone() {
      return this.confidence() >= this.threshold || this.history.length >= this.maxQuestions || this.next() === -1;
    }

    // 期待情報量が最大の未回答の質問の番号。なければ -1
    next() {
      const asked = new Set(this.history.map((h) => h.q));
      const h0 = entropy(this.post);
      let best = -1, bestGain = -Infinity;
      this.L.forEach((Lq, qi) => {
        if (asked.has(qi)) return;
        let expH = 0;
        Lq.forEach((row) => {
          const joint = this.post.map((p, b) => p * row[b]);
          const po = joint.reduce((a, b) => a + b, 0);
          if (po > 0) expH += po * entropy(joint.map((x) => x / po));
        });
        const gain = h0 - expH;
        if (gain > bestGain + 1e-12) { bestGain = gain; best = qi; }
      });
      return best;
    }

    answer(qi, oi) {
      const before = this.post;
      this.post = normalize(before.map((p, b) => p * this.L[qi][oi][b]));
      this.history.push({ q: qi, o: oi, before: before, after: this.post });
      return this;
    }

    // 「わからない」：質問を使ったことにして、確率は動かさない
    skip(qi) {
      this.history.push({ q: qi, o: -1, before: this.post, after: this.post });
      return this;
    }

    mean(p) { return (p || this.post).reduce((s, x, b) => s + x * (this.def.bins[b].lo + this.def.bins[b].hi) / 2, 0); }

    // 判定に一番効いた回答（推定値をどれだけ動かしたか）
    keyAnswers(n) {
      return this.history.filter((h) => h.o >= 0)
        .map((h) => ({ q: h.q, o: h.o, shift: this.mean(h.after) - this.mean(h.before), info: entropy(h.before) - entropy(h.after) }))
        .sort((a, b) => Math.abs(b.shift) - Math.abs(a.shift))
        .slice(0, n || 3);
    }

    // 事前分布（全国の分布）で、候補bより上にいる人の割合
    shareAbove(b) { return this.prior.slice(b + 1).reduce((a, x) => a + x, 0); }
    shareBelow(b) { return this.prior.slice(0, b).reduce((a, x) => a + x, 0); }
  }

  const api = { Estimator: Estimator };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AteruEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
