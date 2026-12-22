/* 育成スロット 共通エンジン（ルール部分）
 * 画面に依存しない。ブラウザでは window.SlotEngine、Node では module.exports。
 * 作品ごとの中身は slot/<作品>/scenario.js（window.SLOT_SCENARIO）に書く。
 *
 * 流れ：create → setup(最初の選択) → step(1ターン) … → judge(最終判定) → [stage(後半)] → ended
 * 抽選は step / choose / judge の中だけで行う（画面の回転演出は見た目だけ）。
 */
(function (root) {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 決まった種から作る乱数（能力の伸び・バリエーション選びに使う。同じ状態なら同じ結果）
  function seeded(seed) {
    let s = seed >>> 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function hash() {
    let h = 2166136261;
    for (let i = 0; i < arguments.length; i++) {
      const t = String(arguments[i]);
      for (let j = 0; j < t.length; j++) { h ^= t.charCodeAt(j); h = Math.imul(h, 16777619); }
      h ^= 124; h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function normal(rng) {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function weighted(rng, list) {
    let r = rng(), acc = 0;
    for (let i = 0; i < list.length; i++) { acc += list[i][0]; if (r < acc) return i; }
    return list.length - 1;
  }

  const DEFAULTS = {
    maxPt: 3600,
    talents: [[0.10, -30], [0.25, 20], [0.40, 90], [0.18, 170], [0.06, 260], [0.01, 380]],
    startPt: [50, 150, 350, 450, 650, 750],
    startSpread: 50,
    growthBoost: 100,
    sd: 150,
    minDelta: -320,
    maxDelta: 550,
    walls: [{ start: 900, divisor: 12, max: 90 }, { start: 2100, divisor: 4, max: 140 }],
    bigPeriod: 250, // 1期間の伸びがこれ以上なら1ターンに集中させる（飛び級の山場）
    peakShare: 0.65,
    floorFinal: 1800,
    stuckChance: 0, // 伸び悩み枠（上限 stuckCap に固定）
    stuckCap: 299,
    abilityRates: [1.6, 1.35, 1.1, 0.95, 0.75, 0.55],
    choiceMultiplier: 3,
    maxAttempts: 3,
    stageUnits: 6,
    stageBase: 0.7,
    stageProfile: 0.55,
  };
  const GRADES = [['F', 0], ['E', 4], ['D', 10], ['C', 18], ['B', 28], ['A', 40], ['S', 54], ['SS', 70]];

  function Engine(sc) {
    this.sc = sc;
    this.cfg = Object.assign({}, DEFAULTS, sc.config || {});
    // 段位表を区分ごとに平らにする
    this.divisions = [];
    sc.ranks.forEach((t, tier) => {
      t.mins.forEach((min, d) => {
        this.divisions.push({ tier: tier, division: t.mins.length > 1 ? d + 1 : 0, name: t.mins.length > 1 ? t.name + ' ' + (d + 1) : t.name, tierName: t.name, min: min, icon: t.icon, color: t.color });
      });
    });
    this.grades = sc.grades || GRADES;
  }

  Engine.prototype.rank = function (pt) {
    const v = clamp(Math.round(pt), 0, this.cfg.maxPt);
    let idx = 0;
    for (let i = 0; i < this.divisions.length; i++) if (v >= this.divisions[i].min) idx = i;
    const d = this.divisions[idx];
    const next = this.divisions[idx + 1];
    const span = next ? next.min - d.min : 400;
    return Object.assign({}, d, { index: idx, pt: v, inDiv: v - d.min, progress: clamp((v - d.min) / span, 0, 1) });
  };

  Engine.prototype.grade = function (points) {
    const p = Math.max(0, Math.floor(points));
    let i = 0;
    for (let k = 0; k < this.grades.length; k++) if (p >= this.grades[k][1]) i = k;
    const cur = this.grades[i], nxt = this.grades[i + 1];
    return {
      name: cur[0], index: i, points: p,
      next: nxt ? nxt[0] : null, remaining: nxt ? nxt[1] - p : 0,
      progress: nxt ? Math.round(((p - cur[1]) / (nxt[1] - cur[1])) * 100) : 100,
    };
  };

  Engine.prototype.totalStats = function (s) { return s.stats.reduce((a, b) => a + b, 0); };

  Engine.prototype.create = function (rng) {
    rng = rng || Math.random;
    const c = this.cfg, sc = this.sc;
    const talent = weighted(rng, c.talents);
    const seed = Math.floor(rng() * 1e9);
    const cos = seeded(hash(seed, 'profile'));
    const rates = c.abilityRates.slice();
    for (let i = rates.length - 1; i > 0; i--) { const j = Math.floor(cos() * (i + 1)); const t = rates[i]; rates[i] = rates[j]; rates[j] = t; }
    const stuck = rng() < c.stuckChance;
    let pt = c.startPt[talent] + Math.floor(rng() * c.startSpread * 2) - c.startSpread;
    if (stuck) pt = Math.min(pt, c.stuckCap);
    pt = clamp(pt, 0, c.maxPt);
    const s = {
      game: sc.id, rulesVersion: sc.version || 1,
      phase: 'setup', turn: 0,
      periods: sc.periods.map((p) => Object.assign({}, p)),
      seed: seed, talent: talent, talentBonus: c.talents[talent][1], profile: rates, stuck: stuck,
      startPt: pt, pt: pt, peakPt: pt, floorStart: pt, floorStartTurn: 0,
      stats: [0, 0, 0, 0, 0, 0],
      plan: null, log: [], choicesDone: {}, pending: null,
      stage: null, attempts: 1, ended: false, result: null, ext: {},
    };
    if (sc.init) sc.init(s, this, rng);
    return s;
  };

  Engine.prototype.totalTurns = function (s) { return s.periods.reduce((a, p) => a + p.turns, 0); };

  Engine.prototype.periodAt = function (s, turn) {
    let start = 0;
    for (let i = 0; i < s.periods.length; i++) {
      const p = s.periods[i];
      if (turn < start + p.turns) return { index: i, start: start, offset: turn - start, p: p };
      start += p.turns;
    }
    return null;
  };

  // 最初の選択（コンビ名・志望校など）。sc.setup が作った選択肢から1つ
  Engine.prototype.setupOptions = function (s, rng) { return this.sc.setup ? this.sc.setup.options(s, this, rng || Math.random) : []; };
  Engine.prototype.applySetup = function (s, option) {
    if (this.sc.setup) this.sc.setup.apply(s, option, this);
    s.phase = 'main';
    return s;
  };

  function wallPenalty(walls, pt) {
    return walls.reduce((sum, w) => sum + Math.min(w.max, Math.max(0, (pt - w.start) / w.divisor)), 0);
  }

  Engine.prototype.planPeriod = function (s, at, rng) {
    const c = this.cfg, p = at.p;
    const mul = p.growth == null ? 1 : p.growth;
    const raw = (p.base + c.growthBoost + s.talentBonus) * mul - wallPenalty(c.walls, s.pt) + normal(rng) * c.sd;
    const delta = Math.round(clamp(raw, c.minDelta, c.maxDelta));
    const n = p.turns;
    let weights;
    if (delta >= c.bigPeriod && n > 1) {
      const peak = (at.index + s.talent + 1) % n;
      weights = Array.from({ length: n }, (_, i) => (i === peak ? c.peakShare : (1 - c.peakShare) / (n - 1)));
    } else {
      weights = Array.from({ length: n }, () => 1 / n);
    }
    s.plan = { period: at.index, delta: delta, weights: weights };
  };

  Engine.prototype.abilityGains = function (s, breakthrough) {
    const cos = seeded(hash(s.seed, 'gain', s.turn, s.attempts, s.log.length));
    const form = 0.65 + cos() * 0.7;
    return s.stats.map((_, i) => {
      const mul = this.sc.rateMultiplier ? this.sc.rateMultiplier(s, i) : 1;
      const prob = Math.min(0.9, (s.profile[i] * mul * form) / 4);
      let g = 0;
      for (let k = 0; k < 4; k++) if (cos() < prob) g += 1;
      if (breakthrough && cos() < 0.3) g += 1;
      return Math.min(4, g);
    });
  };

  // 1ターン進める。返り値は履歴に積んだ event
  // action：sc.actions がある作品で、そのターンに選んだ行動の id（省略時は先頭の行動）
  Engine.prototype.step = function (s, rng, action) {
    rng = rng || Math.random;
    if (s.ended || s.pending) return null;
    if (s.phase === 'setup') throw new Error('setup first');
    if (s.phase === 'stage') return this.stageStep(s, rng);
    const c = this.cfg, sc = this.sc;
    const at = this.periodAt(s, s.turn);
    if (!at) return null;
    if (at.offset === 0 || !s.plan || s.plan.period !== at.index) this.planPeriod(s, at, rng);
    const w = s.plan.weights;
    const cum = (k) => w.slice(0, k).reduce((a, b) => a + b, 0);
    let d = Math.round(s.plan.delta * cum(at.offset + 1)) - Math.round(s.plan.delta * cum(at.offset));
    let act = null;
    if (sc.actions) {
      const list = sc.actions(s, this);
      const picked = action == null ? list[0] : list.find((a) => a.id === action);
      if (!picked) throw new Error('bad action');
      act = sc.act(s, picked, d, this, rng); // { delta, gains, sick, note, … }
      d = Math.round(act.delta);
    }
    const before = s.pt, rb = this.rank(before);
    let after;
    if (s.stuck) {
      after = clamp(before + d, 0, c.stuckCap);
    } else {
      const total = this.totalTurns(s);
      const span = Math.max(1, total - s.floorStartTurn);
      const floor = s.floorStart + (Math.max(c.floorFinal, s.floorStart) - s.floorStart) * Math.min(1, (s.turn + 1 - s.floorStartTurn) / span);
      after = Math.max(Math.round(floor), clamp(before + d, 0, c.maxPt));
      if (after < before && d >= 0) after = before;
    }
    s.pt = after;
    s.peakPt = Math.max(s.peakPt, after);
    const ra = this.rank(after);
    const divs = ra.index - rb.index;
    const breakthrough = divs >= 2;
    const gains = this.abilityGains(s, breakthrough);
    if (act && act.gains) act.gains.forEach((g, i) => { gains[i] += g; });
    gains.forEach((g, i) => { s.stats[i] += g; });
    let tag = 'TRAINING';
    if (breakthrough) tag = 'BREAKTHROUGH';
    else if (divs > 0) tag = 'RANK UP';
    else if (divs < 0) tag = 'RANK DOWN';
    const ev = {
      kind: 'turn', tag: tag, rare: breakthrough, turn: s.turn, label: sc.turnLabel(s, s.turn, this),
      delta: after - before, pt: after, rank: ra.name, fromRank: rb.name,
      divisionsGained: divs, tierUp: ra.tier > rb.tier, deltas: gains,
    };
    if (act) ev.act = act;
    s.turn += 1;
    if (sc.afterStep) sc.afterStep(s, ev, this);
    const txt = sc.text(ev, s, this);
    ev.title = txt.title; ev.desc = txt.desc; if (txt.cutin) ev.cutin = txt.cutin;
    s.log.unshift(ev);
    if (s.turn >= this.totalTurns(s)) {
      // 判定の前に選ぶこと（出願など）があれば pending にして待つ。決まったら submit で判定する
      if (sc.beforeJudge && sc.beforeJudge(s, this)) return ev;
      ev.final = true;
      this.judge(s, rng);
    } else {
      this.queueChoice(s);
      // 突発イベントなど。sc.surprise が pending を入れることがある
      if (!s.pending && sc.surprise) sc.surprise(s, this, rng);
    }
    return ev;
  };

  // ターンの区切りに2択があれば pending に入れる
  Engine.prototype.queueChoice = function (s) {
    const sc = this.sc;
    if (!sc.choices) return;
    const key = sc.choiceKey ? sc.choiceKey(s, this) : String(s.turn);
    if (key == null || s.choicesDone[key]) return;
    let list = sc.choices[key];
    if (!list || !list.length) return;
    list = list.filter((v) => !v.when || v.when(s, this));
    if (!list.length) return;
    const v = list[hash(s.seed, 'choice', key) % list.length];
    s.pending = {
      source: 'choice', key: key, title: v.title, text: v.text, kicker: sc.choiceKicker ? sc.choiceKicker(s, key, this) : 'CHOOSE YOUR PATH',
      locked: !!v.locked,
      options: v.choices.map((ch) => ({ label: ch.label, text: ch.text, gains: ch.gains, risk: ch.risk || null, effect: ch.effect || null })),
    };
  };

  Engine.prototype.choose = function (s, index, rng) {
    rng = rng || Math.random;
    const p = s.pending;
    if (!p) return null;
    const o = p.options[index];
    if (!o) throw new Error('bad choice');
    if (p.source === 'judge') {
      s.pending = null;
      return this.sc.judgeChoice(s, index, o, this, rng);
    }
    const m = this.cfg.choiceMultiplier;
    let gains = (o.gains || [0, 0, 0, 0, 0, 0]).map((g) => g * m);
    let note = this.sc.choiceSuccess || '選んだ道で、確かな成長を積み重ねた。';
    let failed = false;
    if (o.risk && rng() < o.risk.chance) {
      failed = true;
      gains = (o.risk.fallback || [0, 0, 0, 0, 0, 0]).map((g) => g * m);
      note = o.risk.failure;
    } else if (o.risk) {
      note = o.risk.success || note;
    }
    const ptBefore = s.pt;
    gains.forEach((g, i) => { s.stats[i] += g; });
    if (o.effect && this.sc.effect) this.sc.effect(s, o.effect, this, failed);
    s.choicesDone[p.key] = { index: index, label: o.label, failed: failed };
    s.pending = null;
    const ev = {
      kind: 'choice', tag: 'YEAR CHOICE', rare: false, turn: s.turn, label: p.title,
      title: o.label, desc: note, deltas: gains, pt: s.pt, rank: this.rank(s.pt).name, failed: failed, delta: s.pt - ptBefore,
    };
    if (this.sc.afterChoice) this.sc.afterChoice(s, ev, p, this);
    s.log.unshift(ev);
    return ev;
  };

  // beforeJudge で待っていた内容を確定して判定する
  Engine.prototype.submit = function (s, value, rng) {
    if (!s.pending || s.pending.source !== 'submit') return null;
    this.sc.submit(s, value, this); // 不正な内容なら throw
    s.pending = null;
    return this.judge(s, rng || Math.random);
  };

  // 最終判定。作品ごとに sc.judge が state を書き換え、event を返す
  Engine.prototype.judge = function (s, rng) {
    const ev = this.sc.judge(s, this, rng);
    if (ev) s.log.unshift(ev);
    s.judgeEvent = ev || null;
    return ev;
  };

  // ---------- 後半（ステージ制） ----------
  Engine.prototype.startStages = function (s) {
    s.phase = 'stage';
    s.stage = { index: 0, roll: 0, units: 0, best: 0 };
    s.attempts = 1;
  };

  Engine.prototype.stageStep = function (s, rng) {
    const c = this.cfg, stages = this.sc.stages;
    const st = s.stage, def = stages[st.index];
    const unitsLeft = c.stageUnits - st.units;
    const rollsLeft = def.rolls - st.roll;
    const units = Math.ceil(unitsLeft / rollsLeft);
    const cos = seeded(hash(s.seed, 'stage', st.index, st.roll, s.attempts, s.log.length));
    const gains = [0, 0, 0, 0, 0, 0];
    const form = 0.4 + cos() * 1.2; // その年の調子（0.4〜1.6）。後半の結果にばらつきを出す
    for (let u = 0; u < units; u++) {
      s.stats.forEach((_, i) => {
        const prob = Math.min(1, ((c.stageBase + s.profile[i] * c.stageProfile) * form) / 4);
        for (let k = 0; k < 4; k++) if (cos() < prob) gains[i] += 1;
      });
    }
    gains.forEach((g, i) => { s.stats[i] += g; });
    st.units += units; st.roll += 1;
    s.turn += 1;
    const total = this.totalStats(s);
    const ev = { kind: 'stage', tag: 'TRAINING', rare: false, stage: def.id, label: def.label, deltas: gains, total: total, need: def.need, pt: s.pt, rank: this.rank(s.pt).name };
    if (st.roll >= def.rolls) {
      if (total >= def.need) {
        ev.tag = 'STAGE CLEAR'; ev.rare = true; ev.won = true;
        st.best = Math.max(st.best, st.index + 1);
        st.index += 1; st.roll = 0; st.units = 0;
        if (st.index >= stages.length) { ev.complete = true; s.ended = true; }
      } else {
        ev.tag = 'STAGE FAIL'; ev.lost = true;
        if (s.attempts >= c.maxAttempts) { s.ended = true; ev.over = true; }
        else { s.attempts += 1; st.index = def.restart; st.roll = 0; st.units = 0; }
      }
    }
    const txt = this.sc.stageText(ev, s, this);
    ev.title = txt.title; ev.desc = txt.desc; if (txt.cutin) ev.cutin = txt.cutin;
    s.log.unshift(ev);
    if (s.ended) s.result = this.sc.ending(s, this);
    return ev;
  };

  Engine.prototype.finish = function (s) {
    s.ended = true;
    s.phase = 'ended';
    s.result = this.sc.ending(s, this);
    return s.result;
  };

  Engine.prototype.migrate = function (saved) {
    if (saved && saved.game === this.sc.id && this.sc.upgrade) saved = this.sc.upgrade(saved);
    if (!saved || saved.game !== this.sc.id || saved.rulesVersion !== (this.sc.version || 1)) return null;
    if (!Array.isArray(saved.stats) || saved.stats.length !== 6 || !Array.isArray(saved.log)) return null;
    return saved;
  };

  const api = { Engine: Engine, seeded: seeded, hash: hash, normal: normal, clamp: clamp, DEFAULTS: DEFAULTS, GRADES: GRADES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SlotEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
