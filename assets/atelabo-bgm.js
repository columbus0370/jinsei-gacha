/* アテラボ BGM 共通エンジン（Web Audio で合成。音声ファイルも外部ライブラリも使わない）
 * 使い方: atelabo-bgm.js → assets/bgm/<id>.js（曲データ）の順に読み込み、ゲームの流れに合わせて window.AtelaboBGM を呼ぶ。
 *   play()   開始・再開（ボタンを押した処理の中で呼ぶ。もう鳴っていれば何もしない）
 *   finish() 結果画面へ。締めの和音を鳴らして止める ／ stop() すっと消す ／ pause() 遊び方など。play() で続きから
 *   level(0〜1) 一時的に小さくする ／ mode('名前') 曲の中の場面を切り替える（曲データの modes）
 *   button() 音ボタンの HTML。置けばそのまま動く（保存キーは KEY。見た目は atelabo-game.css の .al-snd）
 *   use(on)  自分の音ボタンを持つゲーム用。オン・オフだけ伝える（こちらでは保存しない）
 * 一音ずつ波形を作って使い回すので、鳴っている間の負荷は「再生」と「音量」だけ。音が使えない時は何もしない。
 * 曲データの書き方は README.md の「BGM の足し方」。
 */
(function (root) {
  'use strict';
  const KEY = 'atelabo:sound', SR = 32000, AHEAD = 0.3, TAU = Math.PI * 2;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2147483648 - 1; };

  /* ---------- 楽譜を音の一覧に広げる ---------- */
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
    9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], add9: [0, 4, 7, 14], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], m7b5: [0, 3, 6, 10], '7b9': [0, 4, 7, 10, 13], dim7: [0, 3, 6, 9] };
  function midi(s) { const m = /^([A-G])([#b]?)(\d)$/.exec(s); if (!m) throw new Error('音名 ' + s); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
  function chord(s) {
    const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(s);
    if (!m || !QUAL[m[3]]) throw new Error('和音 ' + s);
    const r = (PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
    return { name: s, root: r, bass: m[4] ? (PC[m[4]] + (m[5] === '#' ? 1 : m[5] === 'b' ? 11 : 0)) % 12 : r, iv: QUAL[m[3]], pcs: QUAL[m[3]].map((x) => (r + x) % 12) };
  }
  const above = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12;
  function expand(S) {
    if (S._ev) return S._ev;
    const beats = S.beats, bars = S.chords.split('|').map((b) => b.trim().split(/\s+/).map(chord)), n = bars.length, ev = [];
    const unit = S.swingUnit || 0.5, sw = S.swing || 0.5;
    const swing = (b) => { const p = unit * 2, k = Math.floor(b / p + 1e-6), f = (b - k * p) / p; return k * p + p * (f < 0.5 ? f * 2 * sw : sw + (f - 0.5) * 2 * (1 - sw)); };
    const at = (bar, f) => { const c = bars[bar % n]; return c[Math.min(c.length - 1, Math.floor(f * c.length + 1e-6))]; };
    const R = rng(77), dk = Object.keys(S.dyn || {}).map(Number).sort((x, y) => x - y), dyn = (b) => { const k = dk.filter((x) => x <= b / beats + 1e-6).pop(); return k == null ? 1 : S.dyn[k]; }; // 部ごとの強弱
    S.parts.forEach((p, pi) => {
      const put = (b, len, m, vel, x) => {
        const t = swing(b), d = swing(b + len) - t;
        ev.push(Object.assign({ t: t + (p.tight ? 0 : R() * 0.004 * S.bpm / 60), d: d * (p.gate || 1), m: m, v: vel * dyn(b) * (1 + R() * 0.07), p: pi, b: b }, x || {}));
      };
      // 旋律: m = { 開始小節: '音名.長さ ...' }  r=休符 ' = 強く , = 弱く ^ = しゃくり上げ
      Object.keys(p.m || {}).forEach((k) => {
        let b = +k * beats;
        p.m[k].split(/[\s|]+/).filter(Boolean).forEach((w) => {
          const q = /^(\^?)(r|[A-G][#b]?\d(?:\+[A-G][#b]?\d)*)\.(\d+)([',]?)$/.exec(w); if (!q) throw new Error('旋律 ' + w);
          const len = +q[3] / S.grid;
          if (q[2] !== 'r') q[2].split('+').forEach((s) => put(b, len, midi(s) + (p.up || 0), q[4] === "'" ? 1.15 : q[4] === ',' ? 0.72 : 1, { mel: !!p.lead, g: q[1] ? 1 : 0 }));
          b += len;
        });
      });
      // 型: 小節ごとの文字列。{開始小節: '型|型'}（空文字で休み）。c=和音 b=低音 a=分散和音 d=打楽器
      ['c', 'b', 'a', 'd'].forEach((kind) => {
        if (!p[kind]) return;
        const map = typeof p[kind] === 'string' ? { 0: p[kind] } : p[kind], keys = Object.keys(map).map(Number).sort((x, y) => x - y);
        for (let bar = 0; bar < n; bar++) {
          const from = keys.filter((k) => k <= bar).pop(); if (from == null || !map[from]) continue;
          const pats = map[from].split('|'), pat = pats[(bar - from) % pats.length].replace(/\s/g, ''), N = pat.length;
          for (let i = 0; i < N; i++) {
            const ch = pat[i]; if (ch === '.' || ch === '-') continue;
            let L = 1; while (pat[i + L] === '-') L++;
            const b = (bar + i / N) * beats, len = L / N * beats, c = at(bar, i / N);
            if (kind === 'd') { put(b, len, 60, ch === 'X' ? 1.2 : ch === 'o' ? 0.55 : 1, { drum: 1 }); continue; }
            if (kind === 'b') {
              const lo = p.lo || 36, r = above(c.bass, lo), iv = (k) => c.iv[k] == null ? 7 : c.iv[k];
              const nx = above(at(i / N * bars[bar].length + 1 >= bars[bar].length ? bar + 1 : bar, i / N * bars[bar].length + 1 >= bars[bar].length ? 0 : i / N + 1 / bars[bar].length).bass, lo);
              const m = { r: r, R: r, 3: r + iv(1), 5: r + (c.iv.indexOf(6) > 0 ? 6 : 7), 8: r + 12, l: r - 5 + (c.iv.indexOf(6) > 0 ? -1 : 0), 7: r + iv(3), a: nx - 1, A: nx + 1, 2: r + 2 }[ch];
              put(b, len, m, ch === 'R' ? 1.15 : 1);
            } else {
              const lo = p.lo || 55; let v = c.pcs.map((x) => above(x, lo));
              if (p.skipRoot && v.length > 3) v = v.filter((x) => (x - c.root) % 12 !== 0);
              v.sort((x, y) => x - y);
              if (kind === 'a') { const k = parseInt(ch, 36); put(b, len, v[k % v.length] + 12 * Math.floor(k / v.length), 1); }
              else v.slice(0, p.max || 9).forEach((m, k) => put(b, len, m, ch === 'X' ? 1.2 : ch === 'o' ? 0.6 : 1, { roll: (p.roll || 0) * k }));
            }
          }
        }
      });
    });
    const T = n * beats; ev.forEach((e) => { e.t = Math.max(0, Math.min(T - 0.001, e.t)); });
    ev.sort((x, y) => x.t - y.t);
    S._T = T; S._bars = bars; return (S._ev = ev);
  }

  /* ---------- 楽器（1音ぶんの波形を作る） ---------- */
  const out = (sec) => new Float32Array(Math.max(64, Math.ceil(sec * SR)));
  function tail(y, sec) { const n = Math.min(y.length, Math.floor(sec * SR)); for (let i = 0; i < n; i++) y[y.length - 1 - i] *= i / n; return y; }
  function norm(y, a) { let m = 0; for (let i = 0; i < y.length; i++) { const v = Math.abs(y[i]); if (v > m) m = v; } if (m > 0) { m = a / m; for (let i = 0; i < y.length; i++) y[i] *= m; } return y; }
  // 減っていく正弦波の束（鍵盤・鉄琴・木琴・鐘・太鼓の胴）。parts = [周波数, 強さ, 60dB減る秒数]
  function modal(y, parts, atk) {
    parts.forEach((q) => {
      if (q[0] > SR * 0.42) return;
      const w = TAU * q[0] / SR, r = Math.pow(0.001, 1 / (q[2] * SR)), c = 2 * r * Math.cos(w), rr = r * r, n = Math.min(y.length, Math.floor(q[2] * 1.15 * SR));
      let a = 0, b = Math.sin(w) * q[1];
      for (let i = 0; i < n; i++) { y[i] += b; const z = c * b - rr * a; a = b; b = z; }
    });
    const k = Math.floor((atk || 0.001) * SR); for (let i = 0; i < k && i < y.length; i++) y[i] *= i / k;
    return y;
  }
  // 弦をはじく音（Karplus-Strong）
  function pluck(f, sec, o) {
    const y = out(sec), R = rng(Math.round(f * 7) + 3), s = o.damp, per = SR / f - s, N = Math.max(2, Math.floor(per - 0.2)), fr = per - N, ap = (1 - fr) / (1 + fr);
    const d = new Float32Array(N), g = Math.pow(0.001, 1 / (f * o.t60 * Math.pow(220 / f, 0.35)));
    let lp = 0, mean = 0; const br = o.bright;
    for (let i = 0; i < N; i++) { lp += br * (R() - lp); d[i] = lp; }
    const pk = Math.max(1, Math.floor(N * (o.pick || 0.2))), e = d.slice(); for (let i = 0; i < N; i++) { d[i] = e[i] - 0.9 * e[(i + N - pk) % N]; mean += d[i] / N; }
    for (let i = 0; i < N; i++) d[i] -= mean;
    let p = 0, x1 = 0, a1 = 0, y1 = 0;
    for (let i = 0; i < y.length; i++) {
      const x = d[p]; y[i] = x;
      const z = g * ((1 - s) * x + s * x1); x1 = x;
      const a = ap * z + a1 - ap * y1; a1 = z; y1 = a; d[p] = a; if (++p === N) p = 0;
    }
    if (o.body) o.body.forEach((q) => reson(y, q[0], q[1], q[2]));
    if (o.lp) lowpass(y, o.lp);
    norm(y, 1);
    if (o.hit) { const h = modal(out(0.09), o.hit, 0.0005), n = noise(0.02, 11, o.hitN || 0.3); for (let i = 0; i < h.length; i++) y[i] += h[i] + (n[i] || 0); }
    return tail(y, Math.min(0.12, sec * 0.3));
  }
  function reson(y, f, q, mix) { const w = TAU * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < y.length; i++) { const x = y[i], z = b * x - b * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = z; y[i] = x + mix * z; } }
  function lowpass(y, f) { const k = 1 - Math.exp(-TAU * f / SR); let a = 0, b = 0; for (let i = 0; i < y.length; i++) { a += k * (y[i] - a); b += k * (a - b); y[i] = b; } return y; }
  function highpass(y, f) { const k = 1 - Math.exp(-TAU * f / SR); let a = 0; for (let i = 0; i < y.length; i++) { a += k * (y[i] - a); y[i] -= a; } return y; }
  function noise(sec, seed, amp) { const y = out(sec), R = rng(seed); for (let i = 0; i < y.length; i++) y[i] = R() * (amp || 1) * Math.pow(1 - i / y.length, 2); return y; }
  function burst(sec, seed, hp, lp, t60) { const y = out(sec), R = rng(seed), r = Math.pow(0.001, 1 / (t60 * SR)); let e = 1; for (let i = 0; i < y.length; i++) { y[i] = R() * e; e *= r; } highpass(y, hp); if (lp) lowpass(y, lp); return tail(norm(y, 1), sec * 0.2); }
  // 息や弓で鳴らし続ける音。h=倍音の強さ（音の立ち上がりは暗く、だんだん h になる）
  const tables = {};
  function table(h, f) {
    const n = Math.min(h.length, Math.floor(Math.min(11000, SR * 0.4) / f)) || 1, k = h.join() + n; if (tables[k]) return tables[k];
    const T = new Float32Array(1025); for (let j = 0; j < n; j++) if (h[j]) for (let i = 0; i < 1025; i++) T[i] += h[j] * Math.sin(TAU * (j + 1) * i / 1024 + j * j * 0.7);
    return (tables[k] = norm(T, 1));
  }
  function sustain(f, dur, o, g) {
    const y = out(dur + o.rel), T = table(o.h, f), D = table(o.dark || [1], f), R = rng(Math.round(f)), nA = o.att * SR, nD = dur * SR, nR = o.rel * SR;
    const voices = o.det || [0]; let br = 0, br2 = 0;
    const bw = TAU * Math.min(7000, f * (o.bf || 2)) / SR, bk = 1 - Math.exp(-bw);
    voices.forEach((cents, vi) => {
      let ph = vi * 0.31; const base = f * Math.pow(2, cents / 1200) / SR * 1024;
      ph *= 1024;
      for (let i = 0; i < y.length; i++) {
        const t = i / SR, vd = Math.min(1, Math.max(0, (t - (o.vd || 0.2)) / 0.3)), gl = (g ? (o.gs || 2) * Math.exp(-t * (o.gt || 24)) : (o.scoop || 0) * Math.exp(-t * 30));
        const inc = base * (1 + (o.vib || 0) * 0.000578 * vd * Math.sin(TAU * (o.vr || 5.3) * t + vi)) * (gl > 0.002 ? Math.pow(2, -gl / 12) : 1);
        ph += inc; if (ph >= 1024) ph -= 1024;
        const k = ph | 0, q = ph - k, mix = Math.min(1, i / (nA * 2.5 + 1)) * (o.fade ? Math.exp(-t * o.fade) : 1);
        y[i] += (T[k] + q * (T[k + 1] - T[k])) * mix + (D[k] + q * (D[k + 1] - D[k])) * (1 - mix);
      }
    });
    for (let i = 0; i < y.length; i++) {
      let e = i < nA ? Math.sin(i / nA * Math.PI / 2) : 1 - (1 - (o.sus || 0.8)) * Math.min(1, (i - nA) / (0.35 * SR));
      if (i > nD) { const x = 1 - (i - nD) / nR; e *= x > 0 ? x * x : 0; }
      if (o.breath) { const n = R(); br += bk * (n - br); br2 += bk * 0.4 * (br - br2); y[i] += (br - br2) * o.breath * (1 + 2.5 * Math.exp(-i / SR * 28)); }
      if (o.trem) e *= 1 - o.trem * (0.5 + 0.5 * Math.sin(TAU * 5.2 * i / SR));
      y[i] *= e / voices.length;
    }
    if (o.lp) lowpass(y, o.lp);
    return norm(y, 1);
  }
  const odd = (n, p, even) => Array.from({ length: n }, (_, i) => (i % 2 ? even : 1) / Math.pow(i + 1, p));
  const S1 = {
    clarinet: { h: [1, 0.03, 0.55, 0.04, 0.3, 0.05, 0.16, 0.04, 0.09, 0.03, 0.04], dark: [1, 0, 0.12], att: 0.028, rel: 0.07, vib: 7, vr: 4.8, vd: 0.35, breath: 0.12, bf: 3, sus: 0.82, scoop: 0.35 },
    whistle: { h: [1, 0.05, 0.02], att: 0.035, rel: 0.09, vib: 22, vr: 5.6, vd: 0.18, breath: 0.5, bf: 1.3, sus: 0.85, scoop: 0.9, gs: 2.2 },
    flute: { h: [1, 0.42, 0.2, 0.08, 0.03], dark: [1, 0.1], att: 0.022, rel: 0.07, vib: 12, vr: 5.2, vd: 0.22, breath: 0.6, bf: 2.2, sus: 0.85, gs: 1 },
    shinobue: { h: [1, 0.55, 0.42, 0.18, 0.1, 0.05], dark: [1, 0.25], att: 0.018, rel: 0.06, vib: 26, vr: 6.1, vd: 0.25, breath: 1.1, bf: 2.6, sus: 0.88, gs: 2.6, gt: 18 },
    shaku: { h: [1, 0.3, 0.22, 0.06, 0.03], dark: [1, 0.05], att: 0.12, rel: 0.3, vib: 24, vr: 4.2, vd: 0.5, breath: 1.3, bf: 2, sus: 0.7, gs: 1.6, gt: 9 },
    mute: { h: [0.5, 0.75, 1, 0.9, 0.65, 0.5, 0.35, 0.22, 0.12, 0.07], dark: [1, 0.6, 0.4], att: 0.02, rel: 0.06, vib: 14, vr: 5.5, vd: 0.28, breath: 0.12, bf: 4, sus: 0.75, scoop: 0.5, gs: 1.5, lp: 5200 },
    accord: { h: [1, 0.8, 0.55, 0.42, 0.2, 0.22, 0.1, 0.12, 0.05, 0.04], dark: [1, 0.5, 0.2], det: [-7, 6], att: 0.045, rel: 0.09, sus: 0.92, lp: 6000 },
    strings: { h: odd(14, 1.35, 1), dark: [1, 0.3, 0.1], det: [-8, 0, 7], att: 0.22, rel: 0.4, vib: 6, sus: 0.9, lp: 3200 },
    fiddle: { h: [1, 0.7, 0.5, 0.45, 0.3, 0.16, 0.12, 0.06], dark: [1, 0.4], det: [-3, 3], att: 0.05, rel: 0.12, vib: 13, vr: 5.7, vd: 0.2, sus: 0.85, lp: 4200, gs: 1 },
    lead: { h: odd(11, 1.5, 0.22), dark: odd(7, 1.2, 0.5), det: [-5, 5], att: 0.006, rel: 0.09, vib: 9, vr: 6, vd: 0.22, sus: 0.68, lp: 6500 },
    pad: { h: odd(9, 1.5, 0.8), det: [-10, 9], att: 0.12, rel: 0.35, sus: 0.85, lp: 2300 },
    sub: { h: [0.8, 0.8, 0.5, 0.3, 0.16, 0.08], att: 0.006, rel: 0.05, sus: 0.6, lp: 2400 },
    tuba: { h: [1, 0.8, 0.5, 0.3, 0.15, 0.08], dark: [1, 0.3], att: 0.018, rel: 0.07, sus: 0.6, breath: 0.1, lp: 1500 },
  };
  const PL = {
    koto: { damp: 0.16, bright: 0.7, t60: 4.6, pick: 0.09, body: [[420, 1.5, 0.7], [1500, 1.2, 0.5]], len: 3.2, hit: [[1300, 0.12, 0.03]], hitN: 0.12 },
    kotolow: { damp: 0.3, bright: 0.5, t60: 5, pick: 0.12, body: [[300, 1.4, 0.8]], len: 3.4 },
    shami: { damp: 0.22, bright: 0.95, t60: 0.75, pick: 0.06, body: [[620, 2, 1.6], [1350, 2.2, 1.4], [2600, 2.5, 0.9]], len: 0.65, hit: [[330, 0.5, 0.05], [710, 0.3, 0.03]], hitN: 0.5 },
    guitar: { damp: 0.24, bright: 0.62, t60: 2.6, pick: 0.13, body: [[110, 1.5, 0.5], [230, 2, 0.6], [2400, 1.4, 0.3]], len: 1.9 },
    nylon: { damp: 0.42, bright: 0.34, t60: 1.5, pick: 0.2, body: [[200, 1.6, 0.8]], len: 1.2 },
    uke: { damp: 0.4, bright: 0.5, t60: 0.7, pick: 0.17, body: [[480, 1.8, 0.9]], len: 0.6 },
    harp: { damp: 0.4, bright: 0.42, t60: 3, pick: 0.4, body: [[350, 1, 0.4]], len: 1.9 },
    pizz: { damp: 0.5, bright: 0.3, t60: 0.42, pick: 0.25, body: [[280, 1.6, 0.9], [700, 2, 0.5]], len: 0.45 },
    ubass: { damp: 0.46, bright: 0.28, t60: 1.3, pick: 0.2, body: [[95, 1.4, 0.7], [380, 1.6, 0.9], [800, 2, 0.35]], len: 0.95, gated: 1 },
    pluckbass: { damp: 0.5, bright: 0.4, t60: 1.6, pick: 0.12, body: [[420, 1.4, 0.7]], len: 0.8, gated: 1 },
    synpluck: { damp: 0.34, bright: 0.85, t60: 0.7, pick: 0.5, len: 0.5 },
  };
  const bars3 = (f, L, k) => [[f, 1, L], [f * k[0], k[1], L * 0.35], [f * k[2], k[3], L * 0.12]];
  const MD = {
    vibes: (f) => ({ len: 2, p: [[f, 1, 2.6], [f * 1.0012, 0.35, 2.4], [f * 4.01, 0.22, 0.7], [f * 9.9, 0.05, 0.12]], a: 0.003, trem: 0.32 }),
    marimba: (f) => ({ len: 0.6, p: bars3(f, 0.62, [3.98, 0.34, 9.6, 0.12]), a: 0.0015, n: 0.12 }),
    glock: (f) => ({ len: 1.1, p: [[f, 1, 1.2], [f * 2.76, 0.3, 0.5], [f * 5.4, 0.08, 0.15]], a: 0.002 }),
    musicbox: (f) => ({ len: 1.5, p: [[f, 1, 1.5], [f * 2.0, 0.12, 0.9], [f * 3.02, 0.2, 0.5], [f * 5.9, 0.12, 0.16]], a: 0.0015, n: 0.05 }),
    ep: (f) => ({ len: 1.8, p: [[f, 1, 2.4], [f * 2, 0.32, 1.1], [f * 3, 0.16, 0.6], [f * 4, 0.08, 0.35], [f * 7.1, 0.12, 0.12]], a: 0.003 }),
    tape: (f) => ({ len: 2.4, p: [[f, 1, 2.6], [f * 1.004, 0.6, 2.2], [f * 2, 0.24, 1.2], [f * 3, 0.12, 0.6], [f * 5, 0.05, 0.25]], a: 0.006, lp: 2600, wow: 1 }),
    felt: (f) => ({ len: 1.8, p: [[f, 1, 2.2], [f * 1.0015, 0.5, 1.6], [f * 2.002, 0.4, 1.1], [f * 3.006, 0.16, 0.7], [f * 4.01, 0.06, 0.4]], a: 0.004, lp: 4200, n: 0.12 }),
    piano: (f) => ({ len: 1.9, p: Array.from({ length: 12 }, (_, i) => { const n = i + 1, B = 0.00035; return [f * n * Math.sqrt(1 + B * n * n), Math.pow(n, -0.95) * Math.exp(-n * f / 5200), 3.2 * Math.pow(220 / f, 0.35) / (1 + 0.28 * i)]; }).concat([[f * 1.0009, 0.5, 2.4], [f * 2.0025, 0.2, 1.4]]), a: 0.0015, n: 0.16 }),
    bell: (f) => ({ len: 1.6, p: [[f, 1, 1.5], [f * 2.001, 0.4, 1], [f * 3.01, 0.18, 0.5], [f * 4.2, 0.12, 0.25]], a: 0.002 }),
    pon: (f) => ({ len: 0.35, p: [[f, 1, 0.35], [f * 2, 0.15, 0.12]], a: 0.004 }),
  };
  // 打楽器（高さの指定なし）
  const DR = {
    kick: () => sweep(0.24, 135, 48, 0.035, 0.2, 0.25), softkick: () => lowpass(sweep(0.26, 110, 50, 0.03, 0.22, 0.12), 900),
    snare: () => mixdown([[burst(0.17, 5, 900, 5200, 0.16), 0.8], [modal(out(0.12), [[190, 1, 0.1], [330, 0.5, 0.07]]), 0.7]]),
    lofisnare: () => mixdown([[burst(0.2, 6, 500, 2600, 0.2), 0.8], [modal(out(0.12), [[175, 1, 0.12]]), 0.8]]),
    brush: () => { const y = burst(0.16, 8, 1400, 5000, 0.2); for (let i = 0; i < 700; i++) y[i] *= i / 700; return y; },
    clap: () => { const y = out(0.2); [0, 0.011, 0.023].forEach((o, k) => { const b = burst(0.17, 20 + k, 900, 3800, k === 2 ? 0.17 : 0.03), s = Math.floor(o * SR); for (let i = 0; i < b.length && i + s < y.length; i++) y[i + s] += b[i]; }); return norm(y, 1); },
    hat: () => burst(0.06, 9, 6000, 0, 0.05), softhat: () => burst(0.07, 10, 3500, 6000, 0.06), ohat: () => burst(0.2, 12, 5500, 9000, 0.2),
    ride: () => mixdown([[burst(0.4, 13, 5000, 8000, 0.45), 0.5], [modal(out(0.4), [[3150, 1, 0.5], [4270, 0.7, 0.4], [5480, 0.5, 0.3]]), 0.3]]),
    shaker: () => { const y = burst(0.09, 14, 4200, 8000, 0.09); for (let i = 0; i < 600; i++) y[i] *= i / 600; return y; },
    rim: () => mixdown([[modal(out(0.07), [[1720, 1, 0.05], [2480, 0.4, 0.03], [820, 0.5, 0.04]]), 1]]),
    type: () => mixdown([[burst(0.03, 15, 1500, 5000, 0.02), 0.7], [modal(out(0.05), [[1250, 1, 0.03], [2900, 0.5, 0.02]]), 0.6]]),
    ding: () => modal(out(1), [[2093, 1, 0.9], [5650, 0.12, 0.3]], 0.001),
    wood: () => modal(out(0.12), [[980, 1, 0.09], [2350, 0.35, 0.04]], 0.0008), woodlo: () => modal(out(0.14), [[690, 1, 0.1], [1720, 0.35, 0.05]], 0.0008),
    bodhran: () => mixdown([[sweep(0.3, 150, 88, 0.03, 0.26, 0.1), 1], [burst(0.04, 16, 300, 1800, 0.03), 0.25]]), bodhi: () => mixdown([[modal(out(0.12), [[210, 1, 0.12], [380, 0.4, 0.06]]), 1], [burst(0.03, 17, 500, 2500, 0.02), 0.3]]),
    taiko: () => mixdown([[sweep(0.55, 125, 72, 0.05, 0.5, 0.18), 1], [modal(out(0.3), [[196, 0.5, 0.25], [310, 0.25, 0.12]]), 1], [burst(0.03, 18, 400, 2500, 0.02), 0.3]]),
    shime: () => mixdown([[modal(out(0.12), [[520, 1, 0.09], [845, 0.6, 0.06], [1240, 0.3, 0.04]]), 1], [burst(0.03, 19, 800, 4000, 0.02), 0.4]]),
    kane: () => modal(out(0.35), [[1980, 1, 0.22], [2960, 0.7, 0.3], [4430, 0.4, 0.16]], 0.001),
    brushtrain: () => { const y = burst(0.1, 21, 1100, 4200, 0.12); for (let i = 0; i < 900; i++) y[i] *= i / 900; return y; },
    tick: () => modal(out(0.05), [[1500, 1, 0.035], [2700, 0.3, 0.02]], 0.0005),
    crackle: () => { const y = out(2.4), R = rng(5); for (let i = 0; i < y.length; i++) if (Math.abs(R()) > 0.9996) { const a = R() * 0.8; for (let k = 0; k < 40 && i + k < y.length; k++) y[i + k] += a * Math.exp(-k / 6) * Math.cos(k * 0.9); } return tail(lowpass(y, 4500), 0.1); },
    drop: () => modal(out(0.9), [[1174.66, 1, 0.8], [1760, 0.2, 0.4]], 0.004),
  };
  function sweep(sec, f0, f1, tc, t60, click) { const y = out(sec), r = Math.pow(0.001, 1 / (t60 * SR)); let ph = 0, e = 1; for (let i = 0; i < y.length; i++) { const f = f1 + (f0 - f1) * Math.exp(-i / SR / tc); ph += TAU * f / SR; y[i] = (Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph)) * e; e *= r; } for (let i = 0; i < 40; i++) y[i] *= i / 40; if (click) { const c = burst(0.012, 4, 800, 4000, 0.008); for (let i = 0; i < c.length; i++) y[i] += c[i] * click; } return tail(norm(y, 1), sec * 0.2); }
  function mixdown(l) { const y = out(Math.max.apply(null, l.map((q) => q[0].length)) / SR); l.forEach((q) => { for (let i = 0; i < q[0].length; i++) y[i] += q[0][i] * q[1]; }); return norm(y, 1); }
  function wave(inst, m, dur, g) {
    if (DR[inst]) return DR[inst]();
    const f = hz(m);
    if (S1[inst]) return sustain(f, dur, S1[inst], g);
    if (PL[inst]) { const o = PL[inst]; return pluck(f, o.gated ? Math.min(o.len, dur + 0.08) : o.len, o); }
    const o = MD[inst](f); let y = modal(out(o.gate ? Math.min(o.len, dur + 0.2) : o.len), o.p, o.a);
    if (o.lp) lowpass(y, o.lp);
    if (o.trem) for (let i = 0; i < y.length; i++) y[i] *= 1 - o.trem * (0.5 - 0.5 * Math.cos(TAU * 4.6 * i / SR));
    if (o.wow) { const z = new Float32Array(y.length); for (let i = 0; i < y.length; i++) { const p = Math.min(y.length - 2, Math.max(0, i + 26 * (1 - Math.cos(TAU * 0.9 * i / SR)))), k = p | 0; z[i] = y[k] + (p - k) * (y[k + 1] - y[k]); } y = z; }
    norm(y, 1);
    if (o.n) { const h = lowpass(noise(0.025, 31, o.n), 2600); for (let i = 0; i < h.length; i++) y[i] += h[i]; }
    return tail(y, 0.15);
  }

  /* ---------- 再生 ---------- */
  let ctx = null, lev = null, master = null, conv = null, song = null, cache = {}, run = null, timer = 0, idle = 0;
  let want = 'off', on = true, armed = false, own = false, level = 1, modeName = '', resumeBar = 0, seen = -1, stuck = 0, warmAt = 0;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* 保存できない環境ではオンから */ }
  const songs = {};

  function buffer(c, box, S, e) {
    const p = S.parts[e.p], drum = !!DR[p.i], sus = !!S1[p.i] || !!(PL[p.i] && PL[p.i].gated);
    const d = sus ? Math.max(0.05, Math.round(e.d * 60 / S.bpm * 40) / 40) : 0, k = drum ? p.i : p.i + '|' + e.m + '|' + d + '|' + (e.g || 0);
    if (box[k]) return box[k];
    const y = wave(p.i, e.m, d, e.g), b = c.createBuffer(1, y.length, SR); b.copyToChannel ? b.copyToChannel(y, 0) : b.getChannelData(0).set(y);
    return (box[k] = b);
  }
  function impulse(c, sec) {
    const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), R = rng(900 + ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += (0.55 - 0.4 * t) * (R() - lp); d[i] = lp * Math.pow(1 - t, 3.2) * Math.min(1, i / (c.sampleRate * 0.004)); } }
    return b;
  }
  // 曲1回ぶんの配線（止める時はここごと消す）
  function wire(c, S, dry, wet) {
    const bus = c.createGain(), send = c.createGain(); bus.connect(dry); send.connect(wet);
    const parts = S.parts.map((p) => {
      const g = c.createGain(), r = c.createGain(); g.gain.value = p.v; r.gain.value = p.r == null ? 0.18 : p.r;
      let o = g; if (p.p && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = p.p; g.connect(o); }
      o.connect(bus); o.connect(r); r.connect(send); return g;
    });
    return { bus: bus, send: send, parts: parts, act: new Set() };
  }
  function note(c, box, S, w, e, t) {
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = buffer(c, box, S, e); g.gain.value = e.v; s.connect(g); g.connect(w.parts[e.p]);
    s.onended = () => { w.act.delete(s); try { s.disconnect(); g.disconnect(); } catch (x) { /* 済み */ } };
    w.act.add(s); s.start(t);
  }
  const plays = (S, e, m) => { const k = S.parts[e.p].only; return !k || k.split(' ').indexOf(m) >= 0; };
  const rateOf = (S, m) => (S.modes && S.modes[m]) || 1;

  function build() {
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = new AC(); }
    master = ctx.createGain(); lev = ctx.createGain(); lev.gain.value = level;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 55;
    conv = ctx.createConvolver(); conv.buffer = impulse(ctx, song.room || 1.1);
    conv.connect(lev); lev.connect(hp); hp.connect(master); master.connect(ctx.destination); master.gain.value = (song.gain || 1) * (song.play || 1);
    ctx.onstatechange = () => { if (ctx && ctx.state !== 'running' && want === 'on' && !document.hidden) setTimeout(wakeUp, 300); };
    seen = -1; stuck = 0; return true;
  }
  function kick() { if (ctx && ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } }
  function wakeUp() { if (ctx && on && want === 'on' && !document.hidden) kick(); }

  function begin() {
    if (!song || !on || want !== 'on' || !armed || document.hidden) return;
    clearTimeout(idle);
    if (stuck > 25 && ctx) { const old = ctx; drop(0); ctx = null; try { old.close(); } catch (e) { /* */ } } // iOS の中断のあと時計が進まなくなった時は作り直す
    if (!ctx && !build()) return;
    kick();
    if (run) return;
    const ev = expand(song), w = wire(ctx, song, lev, conv);
    const beat = resumeBar * song.beats; let i = 0; while (i < ev.length && ev[i].t < beat) i++;
    run = Object.assign(w, { i: i, base: 0, ab: beat, at: ctx.currentTime + 0.09, spb: 60 / (song.bpm * rateOf(song, modeName)) });
    run.bus.gain.setValueAtTime(0, ctx.currentTime); run.bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.06);
    warmAt = i; clearInterval(timer); timer = setInterval(tick, 60); tick();
  }
  const timeOf = (b) => run.at + (b - run.ab) * run.spb;
  const beatNow = () => (ctx.currentTime - run.at) / run.spb + run.ab;
  function tick() {
    if (!run || !ctx) return;
    const now = ctx.currentTime;
    if (!document.hidden) { if (now === seen) { if (++stuck === 10) kick(); } else stuck = 0; } seen = now;
    const ev = song._ev, T = song._T;
    // 画面が止まっていた（確認ダイアログなど）あとは、たまった音をまとめて鳴らさず続きから
    const due = timeOf(run.base + ev[run.i].t); if (due < now - 0.05) { run.at += now + 0.04 - due; }
    for (let n = 0; n < 200; n++) {
      const e = ev[run.i], t = timeOf(run.base + e.t); if (t > now + AHEAD) break;
      if (plays(song, e, modeName)) note(ctx, cache, song, run, e, Math.max(now, t + (e.roll || 0)));
      if (++run.i >= ev.length) { run.i = 0; run.base += T; }
    }
    // これから使う音を少しずつ先に作る
    if (warmAt < ev.length * 2) { const t0 = Date.now(); while (warmAt < ev.length * 2 && Date.now() - t0 < 5) buffer(ctx, cache, song, ev[warmAt++ % ev.length]); }
  }
  // 今の曲を消す。fade 秒で小さくしてから配線ごと片づける
  function drop(fade) {
    clearInterval(timer); timer = 0; if (!run) return;
    const r = run, t = ctx.currentTime; run = null;
    [r.bus, r.send].forEach((g) => { try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); } catch (e) { /* */ } });
    r.act.forEach((s) => { try { s.stop(t + fade + 0.02); } catch (e) { /* */ } });
    setTimeout(() => { r.parts.concat(r.bus, r.send).forEach((g) => { try { g.disconnect(); } catch (e) { /* */ } }); }, fade * 1000 + 400);
  }
  function rest(ms) { clearTimeout(idle); idle = setTimeout(() => { if (!run && ctx && ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }, ms); }
  const barNow = () => { const b = Math.floor((beatNow() % song._T) / song.beats); return Math.max(0, b); };
  function setLevel(v, sec) { level = v; if (lev) { const t = ctx.currentTime; lev.gain.cancelScheduledValues(t); lev.gain.setTargetAtTime(v, t, sec == null ? 0.12 : sec); } }

  const api = {
    add(id, S) { songs[id] = S; S.id = id; song = S; },
    play() { if (want === 'on') { if (!run) begin(); return; } if (want !== 'paused') setLevel(1, 0.01); want = 'on'; begin(); },
    pause() { if (want !== 'on') return; want = 'paused'; if (run) { resumeBar = barNow(); drop(0.25); } rest(1500); },
    stop(fade) { if (want === 'off' && !run) return; leave(fade == null ? 0.6 : fade); rest(2500); },
    finish() {
      if (want === 'off' && !run) return;
      const live = !!run; leave(live ? 0.3 : 0);
      if (live && song.end && on && ctx.state === 'running') {
        const t = ctx.currentTime + 0.16, w = wire(ctx, song, lev, conv); setLevel(1, 0.05);
        song.end.forEach((q) => q[1].split(' ').forEach((s, k) => { const e = { p: song.parts.findIndex((p) => p.i === q[0]), m: s === 'x' ? 60 : midi(s), v: q[3] || 0.9, d: (q[4] || 1.5) * song.bpm / 60 }; if (e.p >= 0) note(ctx, cache, song, w, e, t + (q[2] || 0) + k * (q[5] == null ? 0.03 : q[5])); }));
        w.bus.gain.setValueAtTime(1, t + 1.6); w.bus.gain.linearRampToValueAtTime(0, t + 3); tailBus(w);
      }
      rest(4500);
    },
    level(v, sec) { if (v !== level) setLevel(v, sec); },
    mode(m) {
      m = m || ''; if (m === modeName) return; modeName = m; if (!run) return;
      const spb = 60 / (song.bpm * rateOf(song, m)), t = ctx.currentTime + AHEAD, b = (t - run.at) / run.spb + run.ab; run.at = t; run.ab = b; run.spb = spb; // 先に予約した音とぶつからない所から速さを変える
    },
    use(v) { own = true; setOn(v); },
    button() { return '<button type="button" class="al-snd" data-al-snd aria-pressed="' + on + '" aria-label="音">' + ICON + '<span>' + (on ? 'ON' : 'OFF') + '</span></button>'; },
    get on() { return on; },
    get state() { return { want: want, playing: !!run, ctx: ctx ? ctx.state : 'none', time: ctx ? ctx.currentTime : 0, active: run ? run.act.size : 0, buffers: Object.keys(cache).length, level: level, mode: modeName, bar: run ? barNow() : -1, rate: run ? 60 / run.spb : 0 }; },
    _: { pick(id) { api.stop(0.15); song = songs[id]; cache = {}; warmAt = 0; resumeBar = 0; if (ctx) { conv = ctx.createConvolver(); conv.buffer = impulse(ctx, song.room || 1.1); conv.connect(lev); master.gain.value = (song.gain || 1); } }, // 試聴ページ用: 曲を選び直す（スロットも同じ大きさで聞かせる）
      songs: songs, expand: expand, chord: chord, midi: midi, hz: hz, wave: wave, SR: SR, render: render, tap: () => ({ ctx: ctx, node: master }), song: () => song },
  };
  function tailBus(w) { setTimeout(() => { w.parts.concat(w.bus, w.send).forEach((g) => { try { g.disconnect(); } catch (e) { /* */ } }); }, 4500); }
  function leave(fade) {
    if (want === 'off' && !run) return;
    // 次に始める時は、続きの部（曲データの starts）から。短い回を何度も遊んでも同じ出だしばかりにならない
    if (run) { const b = barNow(), st = song.starts || [0]; resumeBar = st.filter((x) => x > b)[0] || 0; drop(fade); } else if (want === 'paused') resumeBar = 0;
    want = 'off';
  }
  function setOn(v) {
    v = !!v; if (v === on) return; on = v;
    if (!on) { if (run) { resumeBar = barNow(); drop(0.06); } rest(300); } else begin();
    sync();
  }
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="sp" d="M4 9.5v5h3.6L13 19V5L7.6 9.5Z"/><path class="wv" d="M16.2 9a4.4 4.4 0 0 1 0 6M18.8 6.6a8 8 0 0 1 0 10.8"/><path class="mt" d="M16.4 9.6l5 4.8M21.4 9.6l-5 4.8"/></svg>';
  function sync() { Array.prototype.forEach.call(document.querySelectorAll('[data-al-snd]'), (b) => { b.setAttribute('aria-pressed', String(on)); b.querySelector('span').textContent = on ? 'ON' : 'OFF'; }); }
  // 試聴・検証用: OfflineAudioContext に曲を書き込む
  function render(c, id, loops, m, gain) {
    const S = songs[id], ev = expand(S), g = c.createGain(), hp = c.createBiquadFilter(), cv = c.createConvolver(), box = {}; hp.type = 'highpass'; hp.frequency.value = 55; cv.buffer = impulse(c, S.room || 1.1);
    g.gain.value = (gain == null ? S.gain : gain) || 1; g.connect(hp); hp.connect(c.destination); cv.connect(g);
    const w = wire(c, S, g, cv), spb = 60 / (S.bpm * rateOf(S, m || ''));
    for (let l = 0; l < loops; l++) ev.forEach((e) => { if (plays(S, e, m || '')) note(c, box, S, w, e, (l * S._T + e.t) * spb + (e.roll || 0)); });
    return Object.keys(box).reduce((a, k) => a + box[k].length * 4, 0);
  }
  // どこかで失敗しても、ゲームの処理は止めない
  ['play', 'pause', 'stop', 'finish', 'level', 'mode', 'use'].forEach((k) => { const f = api[k]; api[k] = function () { try { return f.apply(api, arguments); } catch (e) { /* 音の失敗は無視 */ } }; });
  root.AtelaboBGM = api;
  if (typeof document === 'undefined') return;

  // 音を出してよいのは、画面を触った後だけ（途中から開き直した時は、最初のタップで鳴り始める）
  const tap = () => { armed = true; try { if (want === 'on' && on) { if (stuck > 25 || !run) begin(); else wakeUp(); } } catch (e) { /* */ } };
  ['touchend', 'click', 'keydown'].forEach((n) => document.addEventListener(n, tap, { capture: true, passive: true }));
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-al-snd]'); if (!b) return;
    try { setOn(!on); if (!own) localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (x) { /* */ }
    b.blur();
  });
  const sleep = () => { if (ctx && ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } };
  const back = () => { stuck = 0; if (want === 'on' && on) { if (run) wakeUp(); else begin(); } };
  document.addEventListener('visibilitychange', () => { try { if (document.hidden) sleep(); else back(); } catch (e) { /* */ } });
  root.addEventListener('pagehide', () => { try { sleep(); } catch (e) { /* */ } });
  root.addEventListener('pageshow', (e) => { if (e.persisted) try { back(); sync(); } catch (x) { /* */ } });
})(typeof window !== 'undefined' ? window : globalThis);
