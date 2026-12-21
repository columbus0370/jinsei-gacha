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

  const scenario = {
    id: 'juken',
    version: 1,
    title: '合格スロット',
    audio: 'juken',
    url: 'https://atelabo.com/slot/juken/',
    names: NAMES,
    unit: 'pt',
    periods: [
      { turns: 6, base: 300, label: '高1' },
      { turns: 6, base: 300, label: '高2' },
      { turns: 8, base: 380, label: '高3' },
    ],
    config: {
      startPt: [650, 750, 950, 1050, 1250, 1350],
      startSpread: 60,
      floorFinal: 1300,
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
      catch: '1回でテスト1つ分。E判定から、逆転しよう。',
      rule: '高1の春から高3の冬まで、全20ターンで第一志望の合格を目指す。<br>落ちても、浪人して再挑戦できる。',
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
        s.ext.minJudge = 'Z'; s.ext.maxJudge = ''; // 最良（A寄り）と最悪（E寄り）の判定
      },
    },
    safeties(s) {
      const t = school(s.ext.target);
      return SCHOOLS.filter((x) => x.star < t.star && x.star >= t.star - 2).reverse();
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
      const tail = '偏差値 ' + ev.dev.toFixed(1) + '（' + d + '）/ 判定 ' + ev.judge;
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
    examChance(s, eng, sc) {
      const j = judgeOf(s.pt, sc.line);
      const use = USE[s.ext.track || 'bun'].concat([5]);
      const avg = use.reduce((a, i) => a + eng.grade(s.stats[i]).index, 0) / use.length;
      const bonus = Math.max(-0.1, Math.min(0.1, ((avg - 3) / 4) * 0.1));
      return { judge: j, chance: Math.max(0.02, Math.min(0.95, JUDGE_BASE[j] + bonus)) };
    },
    judge(s, eng, rng) {
      const t = school(s.ext.target);
      const list = this.safeties(s).concat([t]);
      const results = list.map((x) => {
        const c = this.examChance(s, eng, x);
        return { id: x.id, name: x.name, star: x.star, judge: c.judge, chance: Math.round(c.chance * 100), passed: rng() < c.chance, first: x.id === t.id };
      });
      s.ext.exams = s.ext.exams || [];
      s.ext.exams.push({ attempt: s.attempts, results: results });
      const first = results[results.length - 1];
      const passedAny = results.filter((r) => r.passed);
      s.ext.lastResults = results;
      const reveal = { results: results, number: 1000 + (s.seed % 8000) };
      if (first.passed) {
        s.ext.passed = t.id;
        eng.finish(s);
        return { kind: 'judge', tag: 'PASS', rare: true, title: t.name + ' 合格！', desc: '判定 ' + first.judge + ' から合格をつかんだ', reveal: reveal, deltas: [0, 0, 0, 0, 0, 0],
          cutin: { kicker: 'EXAM RESULT / 受験番号 ' + reveal.number, big: '合格!!', detail: t.name + '（★' + t.star + '）', sakura: true } };
      }
      const best = passedAny.length ? passedAny[passedAny.length - 1] : null;
      s.ext.bestPassed = best ? best.id : null;
      const canRetry = s.attempts < eng.cfg.maxAttempts;
      s.pending = {
        source: 'judge', key: 'exam' + s.attempts, kicker: 'EXAM RESULT / ' + (s.attempts === 1 ? '現役' : '浪人' + (s.attempts - 1) + '年目'),
        title: t.name + '、不合格…', locked: true,
        text: (best ? best.name + 'には合格しています。' : 'ほかの大学も、今回は届きませんでした。') + (canRetry ? 'もう1年、挑みますか？' : 'ここで受験は終わりです。'),
        options: (canRetry ? [{ label: '浪人して再挑戦する', text: 'もう1年（4ターン）。伸びは現役より小さめ。能力はそのまま' }] : [])
          .concat([{ label: best ? best.name + 'に進学する' : '新しい道へ進む', text: best ? '住めば都。新しい生活が始まる' : '就職・専門学校など、別の道で頑張る' }]),
      };
      return { kind: 'judge', tag: 'FAIL', rare: false, title: t.name + ' 不合格', desc: best ? best.name + 'は合格' : '全敗', reveal: reveal, deltas: [0, 0, 0, 0, 0, 0] };
    },
    judgeChoice(s, index, o, eng) {
      const retry = o.label.indexOf('浪人') === 0;
      if (retry) {
        s.attempts += 1;
        s.periods.push({ turns: 4, base: 300, growth: 0.6, label: '浪人' + (s.attempts - 1) + '年目' });
        s.floorStart = s.pt; s.floorStartTurn = s.turn; s.plan = null;
        s.ext.ronin = s.attempts - 1;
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
      if (s.ext.passed) {
        const ronin = s.attempts - 1;
        if (ronin === 2) key = 'ronin2';
        else if (ronin === 1) key = 'ronin1';
        else if (t.star === 5 && !s.ext.upgraded) key = 'first-a';
        else if (s.ext.maxJudge === 'E' && s.ext.minJudge === 'A') key = 'e-to-a';
        else if (s.ext.lastResults && 'DE'.indexOf(s.ext.lastResults[s.ext.lastResults.length - 1].judge) >= 0) key = 'comeback';
        else if (s.ext.upgraded) key = 'upgrade';
        else if (s.ext.maxJudge === 'A') key = 'a-all';
        else if (s.ext.club) key = 'club';
        else if (s.ext.self) key = 'self';
        else key = 'first';
      } else if (s.ext.bestPassed) key = s.attempts > 1 ? 'safety-r' : 'safety';
      else key = 'none';
      const e = this.endings[key];
      const passedSchool = s.ext.passed ? t : s.ext.bestPassed ? school(s.ext.bestPassed) : null;
      const score = passedSchool ? Math.round(dev(s.peakPt) * passedSchool.score * 10) : Math.round(dev(s.peakPt) * 5);
      const peak = eng.rank(s.peakPt);
      const badges = [];
      if (s.ext.track) badges.push(s.ext.track === 'bun' ? '文系' : '理系');
      if (s.attempts > 1) badges.push('浪人' + (s.attempts - 1) + '年');
      if (s.ext.club) badges.push('部活完走');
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
      ['テストごとに、偏差値を上げる', '高1の春から高3の冬までの全20ターン（高1・高2は各6、高3は8）。1回スロットを回すと、テスト1つ分の期間が進みます。', 'スロットは回してから0.7秒で止められます。もう一度押すとすぐ止まります。'],
      ['模試の判定', '毎ターン、第一志望に対する判定がA〜Eで出ます。偏差値が合格ライン＋3以上でA、ライン以上でB、−3まででC、−6まででD、それ未満がE。', '判定が上がると「A判定!!」のようなカットインが出ます。'],
      ['教科の6能力', '英語・数学・国語・理科・社会・メンタル。毎ターン+0〜+4ptずつ伸びます。高1の終わりの文理選択で、受験に使う3教科が決まり、伸びやすくなります。', '教科の力とメンタルは、本番の合格率に最大±10％効きます。'],
      ['本番の合格率', 'A判定：80％<br>B判定：60％<br>C判定：40％<br>D判定：20％<br>E判定：5％<br>＋教科の力で±10％', '第一志望の1つ下・2つ下の大学を滑り止めとして同時に受けます。確率はゲーム独自の設定で、現実の合格率ではありません。'],
      ['浪人編', '第一志望に落ちたら、浪人して再挑戦できます（最大2浪）。浪人1年は4ターンで、伸びは現役より小さめ。', '受かった大学に進学して終えることもできます。'],
      ['遊び方と保存', '「音」で効果音、「動き」で回転の演出を控えめにできます。途中経過と過去100人の結果は自動で保存されます。', '大学名・模試名はすべて架空です。'],
    ],
    _dev: dev, _judgeOf: judgeOf, _schools: SCHOOLS,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = scenario;
  else root.SLOT_SCENARIO = scenario;
})(typeof window !== 'undefined' ? window : globalThis);
