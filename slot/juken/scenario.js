/* 受験スロット（合格スロット）の中身
 * 仕様：プロジェクト「ゲーム」の 受験スロット/仕様書.md
 * 偏差値 = 35 + pt / 90（内部ptは0〜3600）
 */
(function (root) {
  'use strict';

  const NAMES = ['英語', '数学', '国語', '理科', '社会', 'メンタル'];
  const USE = { bun: [0, 2, 4], ri: [0, 1, 3] }; // 文系・理系で本番に使う3教科
  const SCHOOLS = [
    { id: 'aoba', name: '青葉学園大学', star: 1, line: 50, score: 1.0 },
    { id: 'toto', name: '東都中央大学', star: 2, line: 57, score: 1.2 },
    { id: 'meisei', name: '明晴大学', star: 3, line: 63, score: 1.5 },
    { id: 'hokushin', name: '北辰国立大学', star: 4, line: 67, score: 1.8 },
    { id: 'teito', name: '帝都大学', star: 5, line: 71, score: 2.2 },
  ];
  const JUDGE_BONUS = { A: 1, B: 1, C: 1, D: 0.6, E: 0.3 }; // 判定が低いほど、体力や過去問の上乗せも小さい
  const JUDGE_BASE = { A: 0.8, B: 0.6, C: 0.4, D: 0.2, E: 0.05 };
  const TERMS = {
    0: ['1学期中間', '1学期期末', '夏休み', '2学期中間', '2学期期末', '学年末'],
    1: ['1学期中間', '1学期期末', '夏休み', '2学期中間', '2学期期末', '学年末'],
    2: ['5月模試', '6月模試', '7月模試', '夏期模試', '9月模試', '10月模試', '11月模試', '直前模試'],
  };
  const RONIN_TERMS = ['春〜初夏', '夏', '秋', '直前期'];

  const dev = (pt) => Math.round((35 + pt / 90) * 10) / 10;
  const school = (id) => SCHOOLS.find((x) => x.id === id);
  function judgeOf(pt, line) {
    const d = dev(pt) - line;
    return d >= 3 ? 'A' : d >= 0 ? 'B' : d >= -3 ? 'C' : d >= -6 ? 'D' : 'E';
  }

  // ---------- 勉強方針（毎ターン3枚から1枚） ----------
  // mul：偏差値の伸びの倍率 / st：体力の増減
  const POLICIES = {
    steady: { icon: '📖', label: '基礎固め', text: '堅実に伸びる', mul: 1, st: -11 },
    weak: { icon: '🔧', label: '苦手つぶし', text: '伸び控えめ、苦手教科+4', mul: 0.8, st: -9 },
    strong: { icon: '🎲', label: '得意で勝負', text: '五分五分で大当たり', mul: 1.9, miss: 0.4, st: -14 },
    cram: { icon: '🔥', label: '徹夜で追込み', text: '大きく伸びる', mul: 1.75, st: -28 },
    past: { icon: '📝', label: '過去問演習', text: '第一志望の合格率+2%', mul: 1.05, st: -15 },
    rest: { icon: '😴', label: 'しっかり休む', text: 'ほぼ伸びない、メンタル+2', mul: 0.2, st: 34 },
    group: { icon: '🤝', label: '友だちと勉強', text: '伸び控えめ、メンタル+1', mul: 0.7, st: 10 },
  };
  const PAST_MAX = 4; // 過去問の効果は4回分（+8%）まで
  const clampSt = (v) => Math.max(0, Math.min(100, Math.round(v)));
  const sickRisk = (st) => (st >= 35 ? 0 : Math.min(0.6, (35 - st) * 0.018));
  const condition = (st) => (st >= 65 ? { key: 'good', name: '絶好調', mul: 1.1, exam: 0.05 }
    : st >= 35 ? { key: 'ok', name: 'ふつう', mul: 1, exam: 0 }
      : st >= 15 ? { key: 'low', name: '疲れ気味', mul: 0.8, exam: -0.08 }
        : { key: 'bad', name: '限界', mul: 0.6, exam: -0.15 });
  const EXAM_DAYS = [1, 3, 4, 6, 8]; // 2月の入試日。どの大学がどの日かは年ごとに変わる
  const EXAM_COST = 22, EXAM_REST = 4, MAX_APPLY = 3;
  function mix(a, b) { // 種から決まる0〜1
    let h = (Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 1, 1597334677)) >>> 0;
    h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }

  const scenario = {
    id: 'juken',
    version: 2,
    title: '合格スロット',
    audio: 'juken',
    url: 'https://atelabo.com/slot/juken/',
    names: NAMES,
    unit: 'pt',
    periods: [
      { turns: 6, base: 370, label: '高1' },
      { turns: 6, base: 380, label: '高2' },
      { turns: 8, base: 520, label: '高3' },
    ],
    config: {
      startPt: [650, 750, 950, 1050, 1250, 1350],
      startSpread: 60,
      floorFinal: 900,
      stuckChance: 0,
      sd: 190,
      minDelta: -200,
      maxDelta: 700,
      bigPeriod: 480,
      peakShare: 0.45,
      walls: [{ start: 1500, divisor: 10, max: 90 }, { start: 2400, divisor: 5, max: 120 }],
    },
    ranks: [
      { name: '基礎固め', mins: [0, 100, 200], icon: '✏️', color: '#8fa0b8' },
      { name: '標準', mins: [300, 400, 500], icon: '📒', color: '#7fb6ff' },
      { name: '平均越え', mins: [600, 700, 800], icon: '📗', color: '#7de0a8' },
      { name: '中堅', mins: [900, 1000, 1100], icon: '📘', color: '#5fa8ff' },
      { name: '上位', mins: [1200, 1300, 1400], icon: '📙', color: '#ffb35a' },
      { name: '難関圏', mins: [1500, 1600, 1700], icon: '🎯', color: '#ff7fb0' },
      { name: '最難関圏', mins: [1800, 1900, 2000], icon: '🏅', color: '#c69bff' },
      { name: 'トップ層', mins: [2100, 2300, 2500], icon: '🎓', color: '#ffe14a' },
      { name: '全国上位', mins: [2700], icon: '👑', color: '#ffd24a' },
    ],

    ui: {
      logo: '合', brand: 'GOKAKU SLOT',
      strap: ['現役合格', 'GOKAKU SLOT', '一発逆転'],
      kicker: '3 YEARS / ONE EXAM',
      heroEn: ['GOKAKU', 'SLOT'], heroSub: 'STUDY. RANK UP. PASS.',
      heroJa: ['回せ、偏差値。', '合格スロット'],
      catch: '方針を選んで、回せ。E判定から、逆転しよう。',
      rule: '毎ターン勉強方針を選び、体力を保ちながら第一志望の合格を目指す。<br>最後は出願先も自分で決める。全20ターン。',
      phase: 'ROAD TO 合格 / 高1–高3', stagePhase: '浪人編',
      spin: '次のテストへ', ending: '合格発表へ',
      rolling: ['偏差値を刻め!!', '集中!!', 'あと1点!!'],
      reelIntro: '教科の成長 F → E → D → C → B → A → S → SS',
      gameName: '合格スロット',
      disclaimer: '大学名・模試名はすべて架空です。合格の確率はゲーム独自の設定で、現実の合格率ではありません。',
    },

    // 最初の選択：第一志望
    setup: {
      title: '第一志望を決めよう', kicker: 'CHOOSE YOUR GOAL',
      lead: '高1の春。3年後に目指す大学は？　高いほど受かりにくく、受かったときのスコアが上がります。',
      rerolls: 0,
      options() {
        return SCHOOLS.map((x) => ({ id: x.id, title: x.name, star: x.star, sub: '合格ライン 偏差値' + x.line, note: '受かったらスコア×' + x.score.toFixed(1) }));
      },
      apply(s, o) {
        const t = school(o.id);
        s.ext.target = t.id; s.ext.firstTarget = t.id;
        s.ext.track = null; s.ext.judges = [];
        s.ext.stamina = 80; s.ext.past = 0; s.ext.sick = 0;
        s.ext.minJudge = 'Z'; s.ext.maxJudge = ''; // 最良（A寄り）と最悪（E寄り）の判定
      },
    },
    // 前の版（方針・体力なし）の途中データを引き継ぐ
    upgrade(s) {
      if (s.rulesVersion === 1 && s.ext) {
        s.rulesVersion = 2;
        s.ext.stamina = 70; s.ext.past = 0; s.ext.sick = 0;
      }
      return s;
    },

    // ---------- 勉強方針と体力 ----------
    gauge(s) {
      const c = condition(s.ext.stamina);
      return { label: '体力', value: s.ext.stamina, max: 100, text: c.name, level: c.key };
    },
    // 「堅実・攻め・回復」から1枚ずつ。同じターンなら何度開いても同じ3枚
    actions(s) {
      const r = (k) => mix(s.seed + s.turn * 101, k);
      const third = s.turn >= 12;
      const attack = third ? ['strong', 'cram', 'past', 'past'] : ['strong', 'cram'];
      const ids = [r(1) < 0.6 ? 'steady' : 'weak', attack[Math.floor(r(2) * attack.length)], r(3) < 0.65 ? 'rest' : 'group'];
      return ids.map((id) => {
        const p = POLICIES[id];
        const text = id === 'past' && s.ext.past >= PAST_MAX ? '堅実に伸びる（合格率は上限）' : p.text;
        return { id: id, icon: p.icon, label: p.label, text: text, cost: p.st, risk: p.st < 0 ? Math.round(sickRisk(clampSt(s.ext.stamina + p.st)) * 100) : 0 };
      });
    },
    act(s, a, d, eng, rng) {
      const p = POLICIES[a.id];
      const use = s.ext.track ? USE[s.ext.track] : [0, 1, 2, 3, 4];
      const gains = [0, 0, 0, 0, 0, 0];
      const pick = (better) => use.reduce((b, i) => (better(s.stats[i], s.stats[b]) ? i : b), use[0]);
      const cond = condition(s.ext.stamina);
      const after = clampSt(s.ext.stamina + p.st);
      const out = { id: a.id, label: p.label, gains: gains, sick: false, hit: null, note: '' };
      if (p.st < 0 && rng() < sickRisk(after)) {
        s.ext.stamina = clampSt(after + 25); s.ext.sick += 1;
        out.sick = true; out.delta = -70; out.note = '無理がたたって寝込んだ';
        return out;
      }
      s.ext.stamina = after;
      let mul = p.mul;
      if (a.id === 'strong') {
        out.hit = rng() < 0.5;
        if (out.hit) gains[pick((x, y) => x > y)] += 3; else mul = p.miss;
        out.note = out.hit ? '得意教科が大当たり！' : '得意教科が不発…';
      }
      if (a.id === 'weak') { const i = pick((x, y) => x < y); gains[i] += 4; out.note = NAMES[i] + 'の苦手をつぶした'; }
      if (a.id === 'past') { s.ext.past = Math.min(PAST_MAX, s.ext.past + 1); out.note = '過去問 ' + s.ext.past + '/' + PAST_MAX; }
      if (a.id === 'rest') { gains[5] += 2; out.note = '体力が回復した'; }
      if (a.id === 'group') { gains[5] += 1; out.note = '教え合って気分転換'; }
      mul *= cond.mul;
      out.delta = d >= 0 ? d * mul : d * Math.max(0.2, 2 - mul);
      return out;
    },

    // ---------- 出願 ----------
    schoolList(s) {
      const days = EXAM_DAYS.slice();
      for (let i = days.length - 1; i > 0; i--) { const j = Math.floor(mix(s.seed + s.attempts * 977, i + 20) * (i + 1)); const t = days[i]; days[i] = days[j]; days[j] = t; }
      return SCHOOLS.map((x, i) => Object.assign({ day: days[i], first: x.id === s.ext.target }, x));
    },
    // 受ける順に、その日の体力・判定・合格率を出す
    examPlan(s, eng, ids) {
      const list = this.schoolList(s).filter((x) => ids.indexOf(x.id) >= 0).sort((a, b) => a.day - b.day);
      let st = s.ext.stamina, prev = null;
      return list.map((x) => {
        if (prev != null) st = clampSt(st - EXAM_COST + (x.day - prev) * EXAM_REST);
        prev = x.day;
        const c = this.examChance(s, eng, x, st);
        return { id: x.id, name: x.name, star: x.star, day: x.day, first: x.first, stamina: st, cond: condition(st).name, judge: c.judge, chance: Math.round(c.chance * 100), p: c.chance };
      });
    },
    beforeJudge(s) {
      s.pending = { source: 'submit', key: 'apply' + s.attempts, locked: true, kicker: '出願 / CHOOSE YOUR EXAMS', title: '出願先を決めよう',
        text: '第一志望のほかに2校まで受けられます。受けるたびに体力が' + EXAM_COST + '減り、1日あくごとに' + EXAM_REST + '回復。疲れると合格率が下がります。', max: MAX_APPLY, options: [] };
      return true;
    },
    submit(s, ids) {
      const ok = Array.isArray(ids) && ids.length >= 1 && ids.length <= MAX_APPLY && ids.indexOf(s.ext.target) >= 0 && ids.every((x, i) => school(x) && ids.indexOf(x) === i);
      if (!ok) throw new Error('bad application');
      s.ext.applied = ids.slice();
    },
    rateMultiplier(s, i) {
      if (!s.ext.track) return 1;
      if (i === 5) return 1;
      return USE[s.ext.track].indexOf(i) >= 0 ? 1.2 : 0.8;
    },

    turnLabel(s, t) {
      const at = this._period(s, t);
      if (!at) return '';
      if (at.index >= 3) return '浪人' + (at.index - 2) + '年目・' + RONIN_TERMS[at.offset];
      return '高' + (at.index + 1) + '・' + TERMS[at.index][at.offset];
    },
    _period(s, t) {
      let start = 0;
      for (let i = 0; i < s.periods.length; i++) { if (t < start + s.periods[i].turns) return { index: i, offset: t - start }; start += s.periods[i].turns; }
      return null;
    },
    headline(s) {
      if (s.turn === 0) return '高1の春。ここから始まる。';
      return this.turnLabel(s, s.turn - 1) + 'の結果。';
    },
    nextHint(s) {
      const total = s.periods.reduce((a, p) => a + p.turns, 0);
      if (s.turn >= total) return '本番の結果が出ました';
      return '次は ' + this.turnLabel(s, s.turn) + ' / 停止後に次のターンへ';
    },
    panel(s, eng) {
      const r = eng.rank(s.pt);
      const t = school(s.ext.target);
      const j = t ? judgeOf(s.pt, t.line) : '-';
      return {
        label: 'CURRENT 偏差値', main: dev(s.pt).toFixed(1), sub: r.name,
        side: t ? t.name + '（ライン' + t.line + '）' : '', stamp: j, progress: r.progress,
      };
    },
    counter(s) {
      const total = s.periods.reduce((a, p) => a + p.turns, 0);
      return { now: s.turn, total: total, label: s.attempts > 1 ? '浪人' + (s.attempts - 1) + '年目' : '' };
    },

    afterStep(s, ev) {
      // 「覚醒」は偏差値がおよそ2.2以上伸びたときだけ（攻めの方針で毎回出ないように）
      if (ev.tag === 'BREAKTHROUGH' && ev.delta < 200) { ev.tag = 'RANK UP'; ev.rare = false; }
      const t = school(s.ext.target);
      const j = judgeOf(s.pt, t.line);
      const prev = s.ext.judges.length ? s.ext.judges[s.ext.judges.length - 1] : null;
      s.ext.judges.push(j);
      if (j < s.ext.minJudge) s.ext.minJudge = j; // 'A' < 'E'
      if (j > s.ext.maxJudge) s.ext.maxJudge = j;
      ev.judge = j; ev.prevJudge = prev; ev.dev = dev(s.pt);
    },
    text(ev, s, eng) {
      const d = (ev.delta >= 0 ? '+' : '') + (Math.round(ev.delta / 9) / 10).toFixed(1);
      const tail = '偏差値 ' + ev.dev.toFixed(1) + '（' + d + '）/ 判定 ' + ev.judge + (ev.act && ev.act.note ? ' / ' + ev.act.note : '');
      if (ev.act && ev.act.sick) { ev.tag = 'SICK'; ev.rare = false; return { title: '体調を崩してしまった…', desc: tail }; }
      const up = ev.prevJudge && ev.judge < ev.prevJudge;
      const cut = up ? { kicker: 'JUDGE UP / ' + ev.prevJudge + ' → ' + ev.judge, big: ev.judge + '判定!!', detail: school(s.ext.target).name + ' / 偏差値 ' + ev.dev.toFixed(1), stamp: ev.judge } : null;
      if (ev.tag === 'BREAKTHROUGH') return { title: '覚醒！ 偏差値が一気に伸びた', desc: tail, cutin: cut || { kicker: 'BREAKTHROUGH', big: '覚醒!!', detail: '偏差値 ' + ev.dev.toFixed(1) } };
      if (up) return { title: '判定が' + ev.judge + 'に上がった！', desc: tail, cutin: cut };
      if (ev.prevJudge && ev.judge > ev.prevJudge) return { title: '判定が' + ev.judge + 'に下がった…', desc: tail };
      if (ev.tag === 'RANK UP') return { title: ev.rank + 'に到達！', desc: tail };
      if (ev.tag === 'RANK DOWN') return { title: '今回は伸び悩み…', desc: tail };
      return { title: ['コツコツ積み上げた。', '机に向かう時間が増えた。', '解ける問題が増えてきた。'][ev.turn % 3], desc: tail };
    },

    choiceKicker(s, key) { return ({ 6: '高1の終わり', 8: '高2の夏', 12: '高2の終わり', 15: '高3の夏' }[key] || '') + ' / CHOOSE YOUR PATH'; },
    choiceNote: '選択は教科ptに反映。偏差値は変わりません。',
    choices: {
      6: [
        { title: '文理選択', text: '高2からのクラスを決める。選んだ側の3教科が伸びやすくなる。あとから変えられない。', locked: true, choices: [
          { label: '文系に進む', text: '英語・国語・社会で受験。国語+9、社会+9', gains: [0, 0, 3, 0, 3, 0], effect: 'track:bun' },
          { label: '理系に進む', text: '英語・数学・理科で受験。数学+9、理科+9', gains: [0, 3, 0, 3, 0, 0], effect: 'track:ri' },
        ] },
      ],
      8: [
        { title: '部活の最後の大会', text: '部活の最後の大会は高3の春。続けるか、早めに引退するか。', choices: [
          { label: '最後まで続ける', text: 'メンタル+12、英語+3、国語+3', gains: [1, 0, 1, 0, 0, 4], effect: 'club' },
          { label: '早めに引退して勉強', text: '受験の3教科+6ずつ', gains: [0, 0, 0, 0, 0, 0], effect: 'strong:2' },
        ] },
        { title: '塾に行くか', text: '友だちが次々と塾に通い始めた。', choices: [
          { label: '塾に通う', text: '受験の3教科+6ずつ、メンタル+3', gains: [0, 0, 0, 0, 0, 1], effect: 'strong:2' },
          { label: '独学で行く', text: 'メンタル+9、いちばん苦手な受験教科+9', gains: [0, 0, 0, 0, 0, 3], effect: 'weak:3,self' },
        ] },
      ],
      12: [
        { title: 'スマホ問題', text: '気づけば1日5時間。このままでいいのか。', choices: [
          { label: 'スマホを封印する', text: '全教科+3。ただし反動が来るかも', gains: [1, 1, 1, 1, 1, 1], risk: { chance: 0.3, failure: '3日で封印が解けた。でも自分の弱さを知った。', fallback: [0, 0, 0, 0, 0, 1] } },
          { label: '時間を決めて使う', text: 'メンタル+9、英語+6、国語+3', gains: [2, 0, 1, 0, 0, 3] },
        ] },
        { title: '推薦の話', text: '担任から「推薦も考えてみたら」と言われた。', choices: [
          { label: '推薦の準備もする', text: '国語+9、メンタル+6、英語+3', gains: [1, 0, 3, 0, 0, 2] },
          { label: '一般入試一本', text: '英語+9、受験の3教科+3ずつ', gains: [3, 0, 0, 0, 0, 0], effect: 'strong:1' },
        ] },
      ],
      15: [
        { title: '夏期講習', text: '高3の夏。合宿形式の講習に参加するか。', choices: [
          { label: '合宿形式の講習に行く', text: '受験の3教科+9ずつ。ただし夏バテするかも', gains: [0, 0, 0, 0, 0, 0], effect: 'strong:3', risk: { chance: 0.25, failure: '夏バテで寝込んだ。それでも少しは前に進んだ。', fallback: [0, 0, 0, 0, 0, 1] } },
          { label: '家で自分のペース', text: 'メンタル+9、いちばん苦手な受験教科+9', gains: [0, 0, 0, 0, 0, 3], effect: 'weak:3' },
        ] },
        { title: '志望校を変えるか', text: '模試の判定が良い。もう1ランク上を狙えるかもしれない。', when: (s) => {
          const t = school(s.ext.target); return t.star < 5 && judgeOf(s.pt, t.line) <= 'B';
        }, choices: [
          { label: '1ランク上に挑戦する', text: '第一志望が1つ上がる。メンタル+6', gains: [0, 0, 0, 0, 0, 2], effect: 'target:up' },
          { label: '今の志望校で固める', text: 'メンタル+12、英語+6', gains: [2, 0, 0, 0, 0, 4] },
        ] },
      ],
    },
    effect(s, spec, eng, failed) {
      const m = eng.cfg.choiceMultiplier;
      String(spec).split(',').forEach((e) => {
        const [k, v] = e.split(':');
        if (k === 'track') s.ext.track = v;
        if (k === 'club') s.ext.club = true;
        if (k === 'self') s.ext.self = true;
        if (k === 'target' && v === 'up') {
          const t = school(s.ext.target);
          const up = SCHOOLS.find((x) => x.star === t.star + 1);
          if (up) { s.ext.target = up.id; s.ext.upgraded = true; }
        }
        const use = USE[s.ext.track || 'bun'];
        if (k === 'strong' && !failed) use.forEach((i) => { s.stats[i] += Number(v) * m; });
        if (k === 'strong' && failed) use.forEach((i) => { s.stats[i] += 1 * m; });
        if (k === 'weak' && !failed) {
          let w = use[0]; use.forEach((i) => { if (s.stats[i] < s.stats[w]) w = i; });
          s.stats[w] += Number(v) * m;
        }
      });
    },

    // 本番：滑り止め → 第一志望の順に合否を出す
    examChance(s, eng, sc, st) {
      const j = judgeOf(s.pt, sc.line);
      const use = USE[s.ext.track || 'bun'].concat([5]);
      const avg = use.reduce((a, i) => a + eng.grade(s.stats[i]).index, 0) / use.length;
      const bonus = Math.max(-0.1, Math.min(0.1, ((avg - 3) / 4) * 0.1));
      const past = sc.id === s.ext.target ? s.ext.past * 0.02 : 0;
      return { judge: j, chance: Math.max(0.02, Math.min(0.95, JUDGE_BASE[j] + (bonus + past + condition(st).exam) * JUDGE_BONUS[j])) };
    },
    judge(s, eng, rng) {
      const t = school(s.ext.target);
      const results = this.examPlan(s, eng, s.ext.applied || [t.id]).map((x) => Object.assign(x, { passed: rng() < x.p }));
      s.ext.exams = s.ext.exams || [];
      s.ext.exams.push({ attempt: s.attempts, results: results });
      const first = results.find((r) => r.first);
      const best = results.filter((r) => r.passed).sort((a, b) => b.star - a.star)[0] || null; // いちばん難しい合格校
      const over = best && best.star > t.star; // 第一志望より上の挑戦校に合格
      s.ext.lastResults = results;
      const reveal = { results: results, number: 1000 + (s.seed % 8000) };
      if (first.passed || over) {
        s.ext.passed = first.passed ? t.id : null;
        s.ext.over = over ? best.id : null;
        s.ext.bestPassed = best.id;
        eng.finish(s);
        return { kind: 'judge', tag: 'PASS', rare: true, title: best.name + ' 合格！', desc: '判定 ' + best.judge + ' から合格をつかんだ', reveal: reveal, deltas: [0, 0, 0, 0, 0, 0],
          cutin: { kicker: 'EXAM RESULT / 受験番号 ' + reveal.number, big: '合格!!', detail: best.name + '（★' + best.star + '）', sakura: true } };
      }
      s.ext.bestPassed = best ? best.id : null;
      const canRetry = s.attempts < eng.cfg.maxAttempts;
      s.pending = {
        source: 'judge', key: 'exam' + s.attempts, kicker: 'EXAM RESULT / ' + (s.attempts === 1 ? '現役' : '浪人' + (s.attempts - 1) + '年目'),
        title: t.name + '、不合格…', locked: true,
        text: (best ? best.name + 'には合格しています。' : 'ほかの大学も、今回は届きませんでした。') + (canRetry ? 'もう1年、挑みますか？' : 'ここで受験は終わりです。'),
        options: (canRetry ? [{ label: '浪人して再挑戦する', text: 'もう1年（4ターン）。伸びは現役より小さめ。偏差値と教科の力はそのまま' }] : [])
          .concat([{ label: best ? best.name + 'に進学する' : '新しい道へ進む', text: best ? '住めば都。新しい生活が始まる' : '就職・専門学校など、別の道で頑張る' }]),
      };
      return { kind: 'judge', tag: 'FAIL', rare: false, title: t.name + ' 不合格', desc: best ? best.name + 'は合格' : '全敗', reveal: reveal, deltas: [0, 0, 0, 0, 0, 0] };
    },
    judgeChoice(s, index, o, eng) {
      const retry = o.label.indexOf('浪人') === 0;
      if (retry) {
        s.attempts += 1;
        s.periods.push({ turns: 4, base: 300, growth: 0.45, label: '浪人' + (s.attempts - 1) + '年目' });
        s.floorStart = s.pt; s.floorStartTurn = s.turn; s.plan = null;
        s.ext.ronin = s.attempts - 1;
        s.ext.stamina = 80; s.ext.past = 0; s.ext.applied = null;
        s.phase = 'main';
        const ev = { kind: 'choice', tag: 'RONIN', rare: false, turn: s.turn, title: '浪人' + (s.attempts - 1) + '年目、スタート', desc: 'もう一度、' + school(s.ext.target).name + 'へ。', deltas: [0, 0, 0, 0, 0, 0], pt: s.pt, rank: eng.rank(s.pt).name };
        s.log.unshift(ev);
        return ev;
      }
      eng.finish(s);
      const ev = { kind: 'choice', tag: 'NEW PATH', rare: false, turn: s.turn, title: o.label, desc: o.text, deltas: [0, 0, 0, 0, 0, 0], pt: s.pt, rank: eng.rank(s.pt).name };
      s.log.unshift(ev);
      return ev;
    },
    stageText() { return { title: '', desc: '' }; },

    endings: {
      upset: { title: 'まさかの上位合格', text: '記念受験のつもりだった。掲示板の前で、番号を3回見直した。' },
      'first-a': { title: '帝都大学 現役合格', text: '最難関を、現役で。3年間の積み重ねが、ひとつの番号になった。' },
      'e-to-a': { title: 'E判定からの大逆転', text: 'E判定の紙を、何度も見返した。最後に笑ったのは、あなただった。' },
      comeback: { title: '奇跡の逆転合格', text: '判定は厳しかった。それでも本番で、全部を出し切った。' },
      upgrade: { title: '下剋上合格', text: '志望校を上げる勇気が、そのまま合格につながった。' },
      'a-all': { title: '安定のA判定', text: '一度もA判定を落とさなかった。合格は、必然だった。' },
      club: { title: '文武両道', text: '部活も受験も、どちらも諦めなかった。' },
      self: { title: '独学の星', text: '塾に頼らず、自分のやり方で合格をつかんだ。' },
      first: { title: '第一志望、現役合格！', text: '春から、ずっと行きたかった大学の学生だ。' },
      ronin2: { title: '3度目の正直', text: '2年の回り道は、誰よりも粘り強い自分をくれた。' },
      ronin1: { title: '1年越しの第一志望', text: 'もう1年、を選んだ自分を褒めてあげよう。' },
      'safety-r': { title: '回り道も、道のうち', text: '第一志望ではなかった。でも、ここで出会う人がきっといる。' },
      safety: { title: '住めば都の大学生活', text: '第一志望ではなかった。でも、4年後に笑っているのはきっとあなただ。' },
      none: { title: '新しい道へ', text: '受験がすべてじゃない。ここまでの挑戦で身につけた粘り強さは、本物だ。' },
    },
    ending(s, eng) {
      const t = school(s.ext.target);
      let key;
      if (s.ext.over) key = 'upset';
      else if (s.ext.passed) {
        const ronin = s.attempts - 1;
        if (ronin === 2) key = 'ronin2';
        else if (ronin === 1) key = 'ronin1';
        else if (t.star === 5 && !s.ext.upgraded) key = 'first-a';
        else if (s.ext.maxJudge === 'E' && s.ext.minJudge === 'A') key = 'e-to-a';
        else if (s.ext.lastResults && 'DE'.indexOf(s.ext.lastResults.find((r) => r.first).judge) >= 0) key = 'comeback';
        else if (s.ext.upgraded) key = 'upgrade';
        else if (s.ext.maxJudge === 'A') key = 'a-all';
        else if (s.ext.club) key = 'club';
        else if (s.ext.self) key = 'self';
        else key = 'first';
      } else if (s.ext.bestPassed) key = s.attempts > 1 ? 'safety-r' : 'safety';
      else key = 'none';
      const e = this.endings[key];
      const passedSchool = s.ext.over ? school(s.ext.over) : s.ext.passed ? t : s.ext.bestPassed ? school(s.ext.bestPassed) : null;
      const score = passedSchool ? Math.round(dev(s.peakPt) * passedSchool.score * 10) : Math.round(dev(s.peakPt) * 5);
      const peak = eng.rank(s.peakPt);
      const badges = [];
      if (s.ext.track) badges.push(s.ext.track === 'bun' ? '文系' : '理系');
      if (s.attempts > 1) badges.push('浪人' + (s.attempts - 1) + '年');
      if (s.ext.club) badges.push('部活完走');
      if (!s.ext.sick) badges.push('無欠席');
      if (s.ext.past >= PAST_MAX) badges.push('過去問マスター');
      return {
        key: key, title: e.title, text: e.text, badges: badges,
        rank: peak.name, icon: passedSchool ? '🌸' : '🌱', color: passedSchool ? '#ff9cc2' : '#7de0a8',
        facts: [
          ['進学先', passedSchool ? passedSchool.name + '（★' + passedSchool.star + '）' : 'なし'],
          ['第一志望', t.name + (s.ext.passed ? ' 合格' : ' 不合格')],
          ['最高偏差値', dev(s.peakPt).toFixed(1)],
          ['受験スコア', String(score)],
        ],
        record: (passedSchool ? passedSchool.name : '進学なし') + ' / 偏差値' + dev(s.peakPt).toFixed(1),
        exams: s.ext.exams,
      };
    },
    shareText(s, r) {
      const t = school(s.ext.target);
      return '合格スロット：' + r.title + '\n' + r.facts[0][1] + ' / 最高偏差値 ' + dev(s.peakPt).toFixed(1) + '\n第一志望 ' + t.name + '（★' + t.star + '）\n#合格スロット #アテラボ';
    },
    road() {
      return {
        lead: '高3の最後に本番。最終の判定（A〜E）と教科の力で合否が決まる。',
        steps: SCHOOLS.map((x) => [x.name + '（★' + x.star + '）', '合格ライン 偏差値' + x.line]),
        reached(s) { const t = school(s.ext.target); return t ? t.star : 0; },
      };
    },
    help: [
      ['テストごとに、偏差値を上げる', '高1の春から高3の冬までの全20ターン（高1・高2は各6、高3は8）。方針を選んでスロットを回すと、テスト1つ分の期間が進みます。', 'スロットは回してから0.7秒で止められます。もう一度押すとすぐ止まります。'],
      ['勉強方針を選ぶ', '毎ターン、「堅実・攻め・回復」の3枚から1枚選びます。押すとそのまま回ります。攻めるほど偏差値は伸びますが、体力も減ります。', '「過去問演習」は高3から出ます。1回ごとに第一志望の合格率が+2％（4回まで）。'],
      ['体力と体調', '体力65以上は絶好調で伸びが1割増し。35を切ると伸びが落ち、体調不良で偏差値が下がることがあります。危険なカードには確率が出ます。', '体力は本番にも影響します。絶好調なら合格率+5％、疲れ気味は−8％、限界は−15％（D・E判定では影響が小さめ）。直前に休むのも作戦です。'],
      ['出願', '最後に、第一志望のほかに2校まで出願できます。入試日は年ごとに変わり、1校受けるたびに体力が22減り、1日あくごとに4回復します。', '第一志望の前に何校も受けると、本命の日に疲れが残ります。第一志望より上の大学に挑戦することもできます。'],
      ['模試の判定', '毎ターン、第一志望に対する判定がA〜Eで出ます。偏差値が合格ライン＋3以上でA、ライン以上でB、−3まででC、−6まででD、それ未満がE。', '判定が上がると「A判定!!」のようなカットインが出ます。'],
      ['教科の6能力', '英語・数学・国語・理科・社会・メンタル。毎ターン+0〜+4ptずつ伸びます。高1の終わりの文理選択で、受験に使う3教科が決まり、伸びやすくなります。', '教科の力とメンタルは、本番の合格率に最大±10％効きます。'],
      ['本番の合格率', 'A判定：80％<br>B判定：60％<br>C判定：40％<br>D判定：20％<br>E判定：5％<br>＋教科の力で±10％、体力、過去問の回数', '出願画面に、その組み合わせでの合格率が出ます。確率はゲーム独自の設定で、現実の合格率ではありません。'],
      ['浪人編', '第一志望に落ちたら、浪人して再挑戦できます（最大2浪）。浪人1年は4ターンで、伸びは現役より小さめ。', '受かった大学に進学して終えることもできます。'],
      ['遊び方と保存', '「音」で効果音、「動き」で回転の演出を控えめにできます。途中経過と過去100人の結果は自動で保存されます。', '大学名・模試名はすべて架空です。'],
    ],
    _dev: dev, _judgeOf: judgeOf, _schools: SCHOOLS, _policies: POLICIES, _sickRisk: sickRisk,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = scenario;
  else root.SLOT_SCENARIO = scenario;
})(typeof window !== 'undefined' ? window : globalThis);
