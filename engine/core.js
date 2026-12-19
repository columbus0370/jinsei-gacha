/* 人生ガチャ 共通エンジン（ロジック部分）
 * 画面に依存しないので、ブラウザでもNode（バランス確認）でも動く。
 * 作品ごとの中身は scenario.js に書く。
 */
(function (root) {
  'use strict';

  // ---------- 乱数（シード付き。再現テスト用） ----------
  function makeRng(seed) {
    let s = (seed >>> 0) || (Math.random() * 2 ** 32) >>> 0;
    const rng = function () {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rng.state = () => s;
    rng.setState = (v) => { s = v >>> 0; };
    return rng;
  }

  function pickWeighted(rng, items, weightOf) {
    let total = 0;
    const ws = items.map((it) => { const w = Math.max(0, weightOf(it)); total += w; return w; });
    if (total <= 0) return null;
    let r = rng() * total;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r < 0) return items[i]; }
    return items[items.length - 1];
  }

  function shuffle(rng, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  const val = (v, s, ctx) => (typeof v === 'function' ? v(s, ctx) : v);

  // ---------- ゲーム本体 ----------
  function Engine(scenario) {
    this.sc = scenario;
    this.totalTurns = scenario.stages.reduce((n, st) => n + st.turns, 0);
  }

  Engine.prototype.stageAt = function (turn) {
    let t = turn;
    for (let i = 0; i < this.sc.stages.length; i++) {
      const st = this.sc.stages[i];
      if (t < st.turns) return { stage: st, index: i, turnInStage: t };
      t -= st.turns;
    }
    return null;
  };

  Engine.prototype.newGame = function (seed) {
    const sc = this.sc;
    const rng = makeRng(seed);
    const s = {
      v: 1, scenario: sc.id, seed: rng.state(), turn: 0, age: sc.stages[0].ageFrom,
      stats: {}, traits: [], revealed: [], flags: {}, counters: {}, seenEvents: [], log: [],
      ended: false, ending: null, pendingChoices: null,
    };
    sc.stats.forEach((st) => {
      const [a, b] = st.initial;
      s.stats[st.key] = Math.round(a + rng() * (b - a));
    });
    // 隠れ素質を重複なしで抽選
    const pool = sc.traits.slice();
    for (let i = 0; i < sc.traitCount && pool.length; i++) {
      const t = pickWeighted(rng, pool, (x) => x.weight);
      s.traits.push(t.id);
      pool.splice(pool.indexOf(t), 1);
    }
    s.traits.forEach((id) => { const t = this.trait(id); if (t.onStart) t.onStart(s); });
    if (sc.onStart) sc.onStart(s, rng);
    s.rng = rng.state();
    this.clamp(s);
    return s;
  };

  Engine.prototype.trait = function (id) { return this.sc.traits.find((t) => t.id === id); };
  Engine.prototype.hasTrait = function (s, id) { return s.traits.indexOf(id) >= 0; };

  Engine.prototype.rngFor = function (s) { const r = makeRng(1); r.setState(s.rng); return r; };

  Engine.prototype.clamp = function (s) {
    this.sc.stats.forEach((st) => {
      let v = s.stats[st.key];
      if (st.min != null) v = Math.max(st.min, v);
      if (st.max != null) v = Math.min(st.max, v);
      s.stats[st.key] = Math.round(v);
    });
  };

  // 効果を適用し、画面用の差分を返す
  Engine.prototype.applyEffects = function (s, effects, ctx) {
    const before = Object.assign({}, s.stats);
    if (!effects) return [];
    const list = Array.isArray(effects) ? effects : [effects];
    list.forEach((eff) => {
      if (typeof eff === 'function') { eff(s, ctx); return; }
      Object.keys(eff).forEach((k) => {
        if (k === 'flags') { Object.assign(s.flags, eff.flags); return; }
        if (k === 'count') { Object.keys(eff.count).forEach((c) => { s.counters[c] = (s.counters[c] || 0) + eff.count[c]; }); return; }
        if (k === 'do') { eff.do(s, ctx); return; }
        if (s.stats[k] == null) return;
        let d = val(eff[k], s, ctx);
        // 素質による伸びやすさ補正
        if (d > 0) s.traits.forEach((id) => { const t = this.trait(id); if (t.gain && t.gain[k]) d *= t.gain[k]; });
        if (d < 0) s.traits.forEach((id) => { const t = this.trait(id); if (t.loss && t.loss[k]) d *= t.loss[k]; });
        s.stats[k] += d;
      });
    });
    this.clamp(s);
    return this.sc.stats
      .map((st) => ({ key: st.key, label: st.label, delta: s.stats[st.key] - before[st.key] }))
      .filter((x) => x.delta !== 0);
  };

  Engine.prototype.eligible = function (s, item) {
    const info = this.stageAt(s.turn);
    if (!info) return false;
    if (item.stages && item.stages.indexOf(info.stage.id) < 0) return false;
    if (item.once && s.seenEvents.indexOf(item.id) >= 0) return false;
    if (item.cond && !item.cond(s, this)) return false;
    return true;
  };

  // 3択：type（safe / risk / fun）ごとに1つずつ
  Engine.prototype.getChoices = function (s) {
    if (s.pendingChoices) return s.pendingChoices.map((id) => this.sc.choices.find((c) => c.id === id));
    const rng = this.rngFor(s);
    const out = [];
    ['safe', 'risk', 'fun'].forEach((type) => {
      const pool = this.sc.choices.filter((c) => c.type === type && this.eligible(s, c) && out.indexOf(c) < 0);
      const lastIds = s.lastChoices || [];
      const fresh = pool.filter((c) => lastIds.indexOf(c.id) < 0);
      const pick = pickWeighted(rng, fresh.length ? fresh : pool, (c) => val(c.weight || 1, s));
      if (pick) out.push(pick);
    });
    s.pendingChoices = out.map((c) => c.id);
    s.rng = rng.state();
    return out;
  };

  Engine.prototype.fireAvailable = function (s) {
    return !s.ended && this.sc.fire && this.sc.fire.cond(s, this);
  };

  Engine.prototype.chooseFire = function (s) {
    if (!this.fireAvailable(s)) return null;
    s.log.push({ turn: s.turn, age: s.age, text: this.sc.fire.logText(s) });
    s.flags.fired = true;
    s.flags.fireAge = Math.floor(s.age);
    return this.finish(s);
  };

  // 1ターン進める
  Engine.prototype.choose = function (s, choiceId) {
    const choice = this.sc.choices.find((c) => c.id === choiceId);
    if (!choice || s.ended) return null;
    const rng = this.rngFor(s);
    const ctx = { rng: rng, engine: this };
    const info = this.stageAt(s.turn);
    const res = { choice: choice, stage: info.stage, age: Math.floor(s.age), outcome: null, deltas: [], event: null, eventDeltas: [], reveal: null, yearDeltas: [], ending: null };

    // 1. 選択の結果
    let outcome = { text: choice.text, effects: choice.effects };
    if (choice.outcomes) {
      outcome = pickWeighted(rng, choice.outcomes, (o) => val(o.chance == null ? 1 : o.chance, s, ctx));
    }
    res.outcome = { text: val(outcome.text, s, ctx), good: outcome.good };
    res.deltas = this.applyEffects(s, outcome.effects, ctx);
    if (choice.count) Object.keys(choice.count).forEach((c) => { s.counters[c] = (s.counters[c] || 0) + choice.count[c]; });
    s.counters['choice:' + choice.id] = (s.counters['choice:' + choice.id] || 0) + 1;
    s.log.push({ turn: s.turn, age: Math.floor(s.age), text: res.outcome.text });

    // 2. イベント
    const evRate = val(this.sc.eventRate, s, ctx);
    if (!s.ended && rng() < evRate) {
      const pool = this.sc.events.filter((e) => this.eligible(s, e));
      const godBoost = s.traits.reduce((m, id) => m * ((this.trait(id).godBoost) || 1), 1);
      const ev = pickWeighted(rng, pool, (e) => {
        let w = val(e.weight || 1, s, ctx);
        if (e.rarity === 'god') w *= godBoost;
        s.traits.forEach((id) => { const t = this.trait(id); if (t.eventBoost && t.eventBoost[e.id]) w *= t.eventBoost[e.id]; });
        return w;
      });
      if (ev) {
        let evOut = { text: ev.text, effects: ev.effects };
        if (ev.outcomes) evOut = pickWeighted(rng, ev.outcomes, (o) => val(o.chance == null ? 1 : o.chance, s, ctx));
        res.event = { id: ev.id, title: ev.title, rarity: ev.rarity || 'normal', text: val(evOut.text, s, ctx) };
        res.eventDeltas = this.applyEffects(s, evOut.effects, ctx);
        s.seenEvents.push(ev.id);
        if (ev.rarity === 'god') s.counters.god = (s.counters.god || 0) + 1;
        if (ev.rarity === 'worst') s.counters.worst = (s.counters.worst || 0) + 1;
        s.log.push({ turn: s.turn, age: Math.floor(s.age), text: '【' + ev.title + '】' + res.event.text, rarity: res.event.rarity });
      }
    }

    // 3. 時間を進める（毎年の自動変化）
    const years = (info.stage.ageTo - info.stage.ageFrom + 1) / info.stage.turns;
    const yb = Object.assign({}, s.stats);
    for (let y = 0; y < years; y++) { if (this.sc.yearly) this.sc.yearly(s, ctx); s.age += 1; this.clamp(s); }
    if (s._notice) { res.notice = s._notice; delete s._notice; }
    res.yearDeltas = this.sc.stats.map((st) => ({ key: st.key, label: st.label, delta: s.stats[st.key] - yb[st.key] })).filter((x) => x.delta !== 0);
    s.turn += 1;
    s.pendingChoices = null;
    s.lastChoices = [choice.id];

    // 4. 素質の公開
    (this.sc.traitRevealTurns || []).forEach((t, i) => {
      if (s.turn === t && s.revealed.length <= i && s.traits[i]) { s.revealed.push(s.traits[i]); res.reveal = this.trait(s.traits[i]); }
    });

    // 5. 途中終了・最終ターン
    s.rng = rng.state();
    const early = this.sc.earlyEnd && this.sc.earlyEnd(s, this);
    if (early || s.turn >= this.totalTurns) res.ending = this.finish(s);
    return res;
  };

  Engine.prototype.finish = function (s) {
    const sc = this.sc;
    s.ended = true;
    s.revealed = s.traits.slice();
    const ending = sc.endings.find((e) => e.cond(s, this)) || sc.endings[sc.endings.length - 1];
    const score = sc.score(s, this);
    const rank = sc.ranks.find((r) => score >= r.min) || sc.ranks[sc.ranks.length - 1];
    let titles = sc.titles.filter((t) => !t.fallback && t.cond(s, this));
    if (!titles.length) titles = sc.titles.filter((t) => t.fallback);
    const rate = (id) => (sc.titleRates && sc.titleRates[id] != null ? sc.titleRates[id] : 50);
    titles.sort((a, b) => rate(a.id) - rate(b.id));
    s.ending = {
      id: ending.id, name: ending.name, text: val(ending.text, s), rank: rank.name, rankComment: val(rank.comment, s), score: score,
      titles: titles.map((t) => t.id), bestTitle: titles[0] ? titles[0].id : null,
    };
    return s.ending;
  };

  Engine.prototype.titleRate = function (id) {
    const r = this.sc.titleRates && this.sc.titleRates[id];
    return r == null ? null : r;
  };

  const api = { Engine: Engine, makeRng: makeRng, pickWeighted: pickWeighted, shuffle: shuffle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LifeEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
