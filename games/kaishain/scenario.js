/* 会社員人生ガチャ シナリオデータ
 * 金額の単位はすべて「万円」。実在の企業名・金融商品名は使わない。
 */
(function (root) {
  'use strict';

  const has = (s, id) => s.traits.indexOf(id) >= 0;
  const c = (s, k) => s.counters[k] || 0;
  const side = (s) => s.flags.sideIncome || 0;
  const living = (s) => 280 + (s.flags.married ? 50 : 0) + (s.flags.child ? 60 : 0) - (s.flags.house ? 30 : 0) - (s.flags.inaka ? 50 : 0);
  const fireLine = (s) => living(s) * 25;
  const man = (v) => {
    v = Math.round(v);
    if (Math.abs(v) >= 10000) return (v / 10000).toFixed(v % 10000 === 0 ? 0 : 1) + '億円';
    return v.toLocaleString('ja-JP') + '万円';
  };

  const SC = {
    id: 'kaishain',
    title: '会社員人生ガチャ',
    series: '人生ガチャ',
    tagline: 'あなたの会社員人生、5分でネタバレします。',
    description: '新卒入社の日から、定年かFIREまで。配属も上司も素質もガチャ。毎年の3択で、あなたの会社員人生が決まります。',
    hashtag: '会社員人生ガチャ',
    theme: { accent: '#ff6b3d', accent2: '#ffd23f', bg: '#fff8ee', ink: '#2b2118' },
    money: man,
    living: living,
    fireLine: fireLine,

    stats: [
      { key: 'income', label: '年収', icon: '💴', initial: [280, 360], min: 0, max: 9999, fmt: man },
      { key: 'assets', label: '資産', icon: '🏦', initial: [0, 30], min: -2000, max: 999999, fmt: man },
      { key: 'skill', label: 'スキル', icon: '🛠️', initial: [8, 22], min: 0, max: 100 },
      { key: 'network', label: '人脈', icon: '🤝', initial: [5, 20], min: 0, max: 100 },
      { key: 'mental', label: 'メンタル', icon: '🫀', initial: [60, 80], min: 0, max: 100 },
    ],

    traitCount: 2,
    traitRevealTurns: [3, 9],
    traits: [
      { id: 'teiji', name: '定時退社の才', desc: 'メンタルが減りにくい', weight: 10, loss: { mental: 0.7 } },
      { id: 'boss', name: '上司ガチャ運', desc: '良い上司を引きやすい', weight: 10 },
      { id: 'saver', name: '節約の鬼', desc: '貯まるお金が多い', weight: 10 },
      { id: 'kaigi', name: '会議で寝ない', desc: 'スキルが伸びやすい', weight: 10, gain: { skill: 1.3 } },
      { id: 'nomi', name: '飲み会の帝王', desc: '人脈が伸びやすい', weight: 10, gain: { network: 1.4 } },
      { id: 'fukugyo', name: '副業の獣', desc: '副業が当たりやすい', weight: 6 },
      { id: 'hikinuki', name: '引き抜かれ体質', desc: 'ヘッドハンターが寄ってくる', weight: 6, eventBoost: { headhunt: 4, g_global: 3 } },
      { id: 'kyoun', name: '強運', desc: '神イベントの確率が3倍', weight: 3, godBoost: 3 },
    ],

    stages: [
      { id: 'shinsotsu', name: '新卒期', ageFrom: 22, ageTo: 24, turns: 3 },
      { id: 'wakate', name: '若手期', ageFrom: 25, ageTo: 32, turns: 4 },
      { id: 'chuken', name: '中堅期', ageFrom: 33, ageTo: 42, turns: 5 },
      { id: 'bunki', name: '分岐期', ageFrom: 43, ageTo: 50, turns: 4 },
      { id: 'shuban', name: '終盤', ageFrom: 51, ageTo: 65, turns: 3 },
    ],

    eventRate: 0.7,

    onStart: function (s) { s.flags.saveRate = has(s, 'saver') ? 0.08 : 0; },

    // 毎年の自動変化
    yearly: function (s, ctx) {
      const st = s.stats;
      const income = st.income + side(s);
      s.counters.lifetime = c(s, 'lifetime') + income;
      // 手取りから生活費を引いた分が貯まる
      const takeHome = st.income * 0.75 + side(s) * 0.8;
      let save = takeHome - living(s) - (s.flags.lavish ? 40 : 0) + st.income * s.flags.saveRate;
      st.assets += save;
      // 運用
      if (st.assets > 0) {
        if (s.flags.invest) st.assets *= 1.035;
        else st.assets *= 1.002;
      }
      // 昇給
      if (s.flags.exec) st.income *= 1.03;
      else if (s.flags.madogiwa) st.income *= 0.99;
      else st.income *= 1.008 + st.skill / 6000;
      // 60歳で再雇用
      if (s.age === 60 && !s.flags.exec && !s.flags.founderSuccess && !s.flags.founder) { st.income *= 0.6; s.flags.reemp = true; }
      // メンタル
      let m = 2.5 + (s.flags.manager ? 2 : 0) + (s.flags.blackCo ? 3 : 0) - (s.flags.hobby ? 1.5 : 0) - (s.flags.inaka ? 1.5 : 0);
      if (has(s, 'teiji')) m *= 0.7;
      st.mental -= m;
      st.skill += 0.4;
      // 休職と復帰（1回だけ立ち直れる）
      if (st.mental <= 0 && !s.flags.rested) {
        s.flags.rested = true;
        st.mental = 40;
        st.income *= 0.85;
        s.flags.blackCo = false;
        s._notice = '心と体が限界を迎え、半年休職した。働き方を見直して、復帰できた。';
        s.log.push({ age: s.age, text: '半年間の休職を経て復帰した' });
      }
    },

    earlyEnd: function (s) {
      if (s.stats.mental <= 0 && s.flags.rested) { s.flags.breakdown = true; return true; }
      return false;
    },

    fire: {
      cond: (s) => s.stats.assets >= fireLine(s) && s.age < 65,
      label: (s) => '会社を辞めてFIREする（資産 ' + man(s.stats.assets) + '）',
      note: (s) => '資産が生活費の25年分（' + man(fireLine(s)) + '）を超えました',
      logText: (s) => Math.floor(s.age) + '歳、退職届を出してFIREした',
    },

    // ---------- 3択 ----------
    choices: [
      // 新卒期
      { id: 'teinei', type: 'safe', stages: ['shinsotsu'], text: '言われた仕事を丁寧にこなす', effects: { skill: 5, mental: -2 } },
      { id: 'tsumitate', type: 'safe', stages: ['shinsotsu', 'wakate'], text: '給料の1割を積み立て始める', cond: (s) => !s.flags.invest,
        effects: [{ flags: { invest: true }, count: { tsumitate: 1 } }, (s) => { s.flags.saveRate += 0.06; }] },
      { id: 'hayade', type: 'safe', stages: ['shinsotsu'], text: '毎朝30分早く出社する', effects: { skill: 4, network: 3, mental: -5, count: { hard: 1 } } },
      { id: 'shikaku', type: 'risk', stages: ['shinsotsu', 'wakate'], text: '資格の勉強に土日を全振りする',
        outcomes: [
          { chance: (s) => 0.4 + s.stats.skill / 200, good: true, text: '一発合格！資格手当がついた', effects: { skill: 12, income: 25, mental: -8 } },
          { chance: 0.5, good: false, text: 'あと3点足りず不合格。知識だけは残った', effects: { skill: 4, mental: -10 } },
        ] },
      { id: 'tensyoku1', type: 'risk', stages: ['shinsotsu'], text: '入社1年で転職を決意する', count: { job: 1 },
        outcomes: [
          { chance: 0.5, good: true, text: '第二新卒枠で年収アップの転職に成功', effects: { income: 60 } },
          { chance: 0.5, good: false, text: '転職先は求人票と全然違った', effects: { income: 10, mental: -12, flags: { blackCo: true } } },
        ] },
      { id: 'iken', type: 'risk', stages: ['shinsotsu', 'wakate'], text: '会議で上司に意見をぶつける',
        outcomes: [
          { chance: 0.45, good: true, text: '「よく言った」と部長の目に留まった', effects: { network: 8, skill: 3 } },
          { chance: 0.55, good: false, text: 'その日から資料作りしか回ってこなくなった', effects: { network: -6, mental: -6 } },
        ] },
      { id: 'nomikai', type: 'fun', stages: ['shinsotsu', 'wakate', 'chuken'], text: '飲み会は全部参加する', effects: { network: 8, assets: -15, mental: -3, count: { nomikai: 1 } } },
      { id: 'tabi', type: 'fun', stages: ['shinsotsu', 'wakate', 'chuken'], text: '有給を全部使って海外一人旅', effects: { mental: 15, assets: -25, skill: 2, count: { travel: 1 } } },
      { id: 'oshi', type: 'fun', stages: ['shinsotsu', 'wakate', 'chuken', 'bunki'], text: '推し活に給料をつぎ込む', effects: { mental: 18, assets: -30, count: { oshi: 1 } } },

      // 若手期
      { id: 'jisseki', type: 'safe', stages: ['wakate', 'chuken'], text: '黙々と実績を積む', effects: { skill: 6, income: 15, mental: -3 } },
      { id: 'tsumimashi', type: 'safe', stages: ['wakate', 'chuken'], text: '積立額を増やす', cond: (s) => s.flags.invest && s.flags.saveRate < 0.3,
        effects: [{ count: { tsumitate: 1 } }, (s) => { s.flags.saveRate += 0.05; }] },
      { id: 'benkyoukai', type: 'safe', stages: ['wakate'], text: '社内の勉強会を立ち上げる', effects: { network: 6, skill: 4, mental: -2 } },
      { id: 'teiji', type: 'safe', stages: ['wakate', 'chuken', 'bunki'], text: '定時で帰って自炊する', effects: { mental: 9, assets: 15, count: { teiji: 1 } } },
      { id: 'tensyoku2', type: 'risk', stages: ['wakate', 'chuken'], text: '年収の高い会社へ転職する', count: { job: 1 },
        outcomes: [
          { chance: (s) => 0.3 + s.stats.skill / 150, good: true, text: '面接で実績が刺さり、年収大幅アップ', effects: { income: (s) => 60 + s.stats.skill * 1.5 } },
          { chance: 0.45, good: false, text: '内定は出たが、社風が合わず消耗した', effects: { income: 10, mental: -14 } },
        ] },
      { id: 'fukugyo', type: 'risk', stages: ['wakate', 'chuken'], text: '夜に副業でスタンプを売る', count: { side: 1 },
        outcomes: [
          { chance: (s) => (has(s, 'fukugyo') ? 0.35 : 0.12), good: true, text: 'まさかの大ヒット。毎月お小遣い以上の収入に', effects: [(s) => { s.flags.sideIncome = side(s) + 120; }] },
          { chance: 0.4, good: true, text: 'ぼちぼち売れて、毎月の飲み代くらいになった', effects: [(s) => { s.flags.sideIncome = side(s) + 20; }] },
          { chance: 0.5, good: false, text: '3ヶ月で売れたのは2個。うち1個は母だった', effects: { mental: -5 } },
        ] },
      { id: 'ippatsu', type: 'risk', stages: ['wakate', 'chuken', 'bunki'], text: '貯金を全部、一点勝負で運用する', cond: (s) => s.stats.assets > 50,
        outcomes: [
          { chance: 0.35, good: true, text: '読みが当たって資産が1.8倍に', effects: [{ count: { gambleWin: 1 } }, (s) => { s.stats.assets *= 1.8; }] },
          { chance: 0.65, good: false, text: '翌週に暴落。資産が半分になった', effects: [{ count: { gambleLose: 1 }, mental: -10 }, (s) => { s.stats.assets *= 0.5; }] },
        ] },
      { id: 'kekkon', type: 'fun', stages: ['wakate', 'chuken'], text: '結婚する', cond: (s) => !s.flags.married, weight: 1.5, effects: { mental: 12, assets: -80, flags: { married: true } } },
      { id: 'shumi', type: 'fun', stages: ['wakate', 'chuken', 'bunki'], text: '全力で趣味に生きる', effects: { mental: 20, skill: -2, flags: { hobby: true }, count: { hobby: 1 } } },
      { id: 'konkatsu', type: 'fun', stages: ['wakate'], text: '合コンと婚活に精を出す', cond: (s) => !s.flags.married,
        outcomes: [
          { chance: 0.4, good: true, text: '運命の人に出会い、そのままゴールイン', effects: { mental: 12, assets: -100, network: 4, flags: { married: true } } },
          { chance: 0.6, good: false, text: '出会いは増えたが、お財布は減った', effects: { network: 6, assets: -25, mental: 3 } },
        ] },

      // 中堅期
      { id: 'shunin', type: 'safe', stages: ['chuken'], text: '昇進試験を受ける', cond: (s) => !s.flags.promoted,
        outcomes: [
          { chance: (s) => 0.4 + s.stats.skill / 200, good: true, text: '合格して課長代理に。名刺が少し立派になった', effects: { income: 60, count: { promo: 1 }, flags: { promoted: true } } },
          { chance: 0.4, good: false, text: '面接で緊張して噛みまくり、不合格', effects: { mental: -6 } },
        ] },
      { id: 'house', type: 'safe', stages: ['chuken', 'bunki'], text: '住宅ローンで家を買う', cond: (s) => !s.flags.house && s.stats.assets > 300, effects: { assets: -400, mental: 8, flags: { house: true } } },
      { id: 'ikusei', type: 'safe', stages: ['chuken', 'bunki'], text: '後輩の育成に力を入れる', effects: { network: 8, skill: 3, mental: 2 } },
      { id: 'shinjigyo', type: 'risk', stages: ['chuken'], text: '社内の新規事業に手を挙げる',
        outcomes: [
          { chance: (s) => 0.25 + s.stats.skill / 300, good: true, text: '新規事業が大当たり。社内のスターに', effects: { income: 120, network: 10, count: { promo: 1 }, flags: { star: true } } },
          { chance: 0.6, good: false, text: '1年で撤退。プロジェクトごと消えた', effects: { income: -30, mental: -10, network: -5 } },
        ] },
      { id: 'headhunter', type: 'risk', stages: ['chuken', 'bunki'], text: 'ヘッドハンターの話に乗る', count: { job: 1 }, weight: (s) => (has(s, 'hikinuki') ? 4 : 1),
        outcomes: [
          { chance: (s) => 0.3 + s.stats.skill / 250 + (has(s, 'hikinuki') ? 0.2 : 0), good: true, text: '外資系に転職。年収が一気に跳ね上がった', effects: { income: 180, mental: -6 } },
          { chance: 0.5, good: false, text: '期待値が高すぎて、半年で居場所がなくなった', effects: { income: -20, mental: -16 } },
        ] },
      { id: 'fukugyo2', type: 'risk', stages: ['chuken', 'bunki'], text: '副業を本気で伸ばす', cond: (s) => side(s) > 0, count: { side: 1 },
        outcomes: [
          { chance: (s) => (has(s, 'fukugyo') ? 0.4 : 0.18), good: true, text: '副業が法人化できる規模に育った', effects: [(s) => { s.flags.sideIncome = side(s) * 2 + 150; }] },
          { chance: 0.5, good: true, text: '常連さんがつき、収入がじわじわ増えた', effects: [(s) => { s.flags.sideIncome = side(s) + 40; }] },
          { chance: 0.3, good: false, text: '本業との両立で睡眠時間が消えた', effects: { mental: -16, count: { hard: 1 } } },
        ] },
      { id: 'mba', type: 'risk', stages: ['chuken'], text: '社会人大学院（MBA）に通う', cond: (s) => s.stats.assets > 200, effects: { assets: -250, skill: 15, network: 10, mental: -8, count: { mba: 1 } } },
      { id: 'zangyo', type: 'risk', stages: ['wakate', 'chuken', 'bunki'], text: '残業して出世レースに全力を出す', effects: { skill: 6, income: 30, mental: -14, count: { hard: 1 } } },
      { id: 'sauna', type: 'fun', stages: ['chuken', 'bunki', 'shuban'], text: 'サウナで整う習慣をつける', effects: { mental: 15, assets: -10, count: { sauna: 1 } } },
      { id: 'kazoku', type: 'fun', stages: ['chuken', 'bunki'], text: '家族との時間を最優先にする', cond: (s) => s.flags.married, effects: { mental: 16, income: -10, count: { family: 1 } } },

      // 分岐期
      { id: 'kanrisyoku', type: 'safe', stages: ['bunki'], text: '管理職になる', cond: (s) => !s.flags.manager && (s.stats.skill >= 35 || s.stats.network >= 35),
        effects: { income: 150, mental: -10, count: { promo: 1 }, flags: { manager: true } } },
      { id: 'senmon', type: 'safe', stages: ['bunki'], text: '現場の専門家として残る', effects: { skill: 8, income: 40 } },
      { id: 'chousei', type: 'safe', stages: ['bunki'], text: '社内の調整役に徹する', effects: { network: 10, mental: -4 } },
      { id: 'kigyou', type: 'risk', stages: ['bunki'], text: '独立して会社を起こす', cond: (s) => !s.flags.founder,
        outcomes: [
          { chance: (s) => 0.12 + (s.stats.skill + s.stats.network) / 400, good: true, text: '事業が軌道に乗り、社員10人の会社に', effects: [{ flags: { founder: true, founderSuccess: true }, network: 10 }, (s) => { s.stats.income = s.stats.income * 1.8 + 300; }] },
          { chance: 0.6, good: false, text: '2年で資金が尽きて会社をたたんだ', effects: [{ flags: { founder: true, founderFail: true }, mental: -20, assets: -500 }, (s) => { s.stats.income = 350; }] },
        ] },
      { id: 'soukitaisyoku', type: 'risk', stages: ['bunki'], text: '早期退職の募集に飛びつく', cond: (s) => !s.flags.early, count: { job: 1 },
        effects: [{ flags: { early: true }, mental: 5 }, (s) => { s.stats.assets += s.stats.income * 1.5; s.stats.income *= 0.7; }] },
      { id: 'kogaisya', type: 'risk', stages: ['bunki'], text: '子会社の社長に名乗り出る',
        outcomes: [
          { chance: (s) => 0.25 + s.stats.network / 300, good: true, text: '子会社社長に就任。社長室がついてきた', effects: { income: 200, network: 8, count: { promo: 1 }, flags: { subPres: true } } },
          { chance: 0.6, good: false, text: '落選し、なぜか資料室の担当に', effects: { mental: -10, flags: { madogiwa: true } } },
        ] },
      { id: 'madogiwa', type: 'fun', stages: ['bunki', 'shuban'], weight: 0.5, text: '窓際でのんびり過ごす', effects: { mental: 15, income: -30, flags: { madogiwa: true } } },
      { id: 'iju', type: 'fun', stages: ['bunki'], text: '地方に移住してリモートで働く', cond: (s) => !s.flags.inaka, effects: { mental: 15, income: -40, flags: { inaka: true } } },

      // 終盤
      { id: 'odayaka', type: 'safe', stages: ['shuban'], text: '定年まで穏やかに過ごす', effects: { mental: 10 } },
      { id: 'mamori', type: 'safe', stages: ['shuban'], text: '老後に向けて守りに入る', effects: [{ mental: 5, flags: { invest: true } }, (s) => { s.flags.saveRate += 0.05; }] },
      { id: 'yakuin', type: 'risk', stages: ['shuban'], text: '役員の椅子を狙う', cond: (s) => !s.flags.exec && !s.flags.founder,
        outcomes: [
          { chance: (s) => 0.1 + s.stats.network / 250 + (s.flags.manager || s.flags.subPres ? 0.15 : 0), good: true, text: '取締役に就任。黒塗りの車で送迎される日々', effects: { income: 400, count: { promo: 1 }, flags: { exec: true } } },
          { chance: 0.6, good: false, text: '派閥争いに敗れ、窓際へ', effects: { mental: -15, flags: { madogiwa: true } } },
        ] },
      { id: 'hitohana', type: 'risk', stages: ['shuban'], text: '定年前に転職してもう一花咲かせる', count: { job: 1 },
        outcomes: [
          { chance: (s) => 0.3 + s.stats.skill / 200, good: true, text: 'ベテラン枠で好待遇の転職に成功', effects: { income: 100, mental: 5 } },
          { chance: 0.5, good: false, text: '書類選考で全滅。現実を知った', effects: { mental: -10 } },
        ] },
      { id: 'yatai', type: 'fun', stages: ['shuban'], text: '定年後に屋台を開く準備をする', cond: (s) => !s.flags.yatai, effects: { mental: 10, assets: -100, flags: { yatai: true } } },
      { id: 'ikigai', type: 'fun', stages: ['shuban'], text: '孫と趣味に全振りする', effects: { mental: 20, assets: -30 } },
      { id: 'daigakuin', type: 'fun', stages: ['shuban'], text: '大学に入り直して学び直す', effects: { skill: 10, assets: -150, mental: 8 } },
    ],

    // ---------- イベント ----------
    events: [
      { id: 'bosschange', title: '上司が異動で代わった', weight: 10,
        outcomes: [
          { chance: (s) => (has(s, 'boss') ? 0.75 : 0.45), text: '新しい上司は神だった。仕事がみるみる楽しくなった', effects: { mental: 8, skill: 4, count: { goodBoss: 1 } } },
          { chance: 0.55, text: '新しい上司はハズレだった。毎日が圧迫面接', effects: { mental: -10, count: { badBoss: 1 } } },
        ] },
      { id: 'remoteend', title: '全社リモートが終わった', weight: 8, text: '満員電車が帰ってきた。そのぶん雑談は増えた', effects: { mental: -5, network: 4 } },
      { id: 'doki', title: '同期が先に昇進した', weight: 8,
        outcomes: [
          { chance: 0.5, text: '悔しさがエンジンになった', effects: { skill: 5, mental: -3 } },
          { chance: 0.5, text: '「おめでとう」と言える自分を褒めた', effects: { mental: 3 } },
        ] },
      { id: 'goshugi', title: 'ご祝儀ラッシュ', stages: ['wakate', 'chuken'], weight: 8, text: '今年は結婚式に5回呼ばれた', effects: { assets: -20, network: 3 } },
      { id: 'kenshu', title: '社内研修', weight: 8, text: '嫌々受けた研修が、意外と役に立った', effects: { skill: 5 } },
      { id: 'bonusup', title: 'ボーナスが多かった', weight: 8, text: '業績好調で、ボーナスが思ったより多かった', effects: { assets: 40, mental: 3 } },
      { id: 'bonusdown', title: 'ボーナスカット', weight: 7, text: '業績悪化で、ボーナスが寸志になった', effects: { assets: -20, mental: -3 } },
      { id: 'kaze', title: '1週間ダウン', weight: 6, text: '風邪をこじらせて1週間寝込んだ。久しぶりにゆっくりできた', effects: { mental: 4, skill: -1 } },
      { id: 'kaigi7', title: '会議地獄', weight: 8, text: '1日に会議が7本ある週が続いた', effects: { mental: -8, skill: 2 } },
      { id: 'homerare', title: '名指しで褒められた', weight: 7, text: '取引先から「あなたで良かった」と言われた', effects: { network: 6, mental: 6 } },
      { id: 'miss', title: '大きなミス', weight: 7, text: '発注の桁を1つ間違えた。始末書を書いた', effects: { mental: -8, skill: 3 } },
      { id: 'soshiki', title: '組織改編', weight: 6, text: '組織改編があった。部署の名前だけが変わった', effects: { mental: -1 } },
      { id: 'tenkin', title: '転勤の辞令', weight: 6,
        outcomes: [
          { chance: 0.5, text: '本社への栄転だった', effects: { income: 30, network: 4 } },
          { chance: 0.5, text: '縁もゆかりもない土地へ。でもご飯がおいしい', effects: { mental: -4, network: -3 } },
        ] },
      { id: 'akogare', title: '後輩のひとこと', stages: ['chuken', 'bunki'], weight: 6, text: '後輩に「憧れです」と言われた', effects: { mental: 8 } },
      { id: 'buyuden', title: '部長の武勇伝', weight: 7, text: '飲み会で部長の武勇伝を3時間聞いた', effects: { network: 3, mental: -4 } },
      { id: 'pc', title: 'PCが壊れた', weight: 6, text: '締め切り前日にPCが起動しなくなった', effects: { mental: -6, skill: 1 } },
      { id: 'furusato', title: 'ふるさと納税', weight: 6, text: 'ふるさと納税で届いた肉がおいしかった', effects: { mental: 4 } },
      { id: 'kenshin', title: '健康診断', stages: ['chuken', 'bunki', 'shuban'], weight: 7, text: '健康診断でD判定。ジムに入会した（通っていない）', effects: { mental: -4, assets: -5 } },
      { id: 'shoukyu', title: '定期昇給', weight: 8, text: '定期昇給がいつもより多かった', effects: { income: 15 } },
      { id: 'nakama', title: '趣味仲間', weight: 6, text: '休日に趣味仲間ができた', effects: { mental: 6, network: 3 } },
      { id: 'mukashi', title: '昔の同僚', weight: 6, text: '昔の同僚からSNSで久しぶりに連絡が来た', effects: { network: 5 } },
      { id: 'hanbouki', title: '繁忙期', weight: 7, text: '繁忙期で残業が月100時間を超えた', effects: { mental: -12, assets: 15, count: { hard: 1 } } },
      { id: 'hyosyo', title: '社内表彰', weight: 5, text: '年間MVPで表彰された', effects: { income: 20, network: 5, mental: 5 } },
      { id: 'yarigai', title: 'やりがい', weight: 6, text: 'この仕事をやっていて良かったと思えた', effects: { mental: 8 } },
      { id: 'aitool', title: 'AIツール導入', weight: 6, text: 'AIツールのおかげで仕事が半分になった', effects: { skill: 3, mental: 5 } },
      { id: 'hyouka', title: '人事評価', weight: 6, text: 'なぜか人事評価が最低だった', effects: { mental: -6, income: -10 } },
      { id: 'deai', title: '運命の出会い', weight: 4, once: true, cond: (s) => !s.flags.married && s.age < 45, text: '友人の紹介で出会った人と結婚した', effects: { flags: { married: true }, mental: 10, assets: -60 } },
      { id: 'kodomo', title: '子どもが生まれた', weight: 6, once: true, cond: (s) => s.flags.married && s.age < 45, text: '家族が増えた。寝不足だけど幸せ', effects: { flags: { child: true }, mental: 10 } },
      { id: 'kaigo', title: '親の介護', stages: ['bunki', 'shuban'], weight: 5, once: true, text: '親の介護が始まった', effects: { mental: -10, assets: -50 } },
      { id: 'syuzen', title: '家の修繕', weight: 5, cond: (s) => s.flags.house, text: '屋根と給湯器が同時に壊れた', effects: { assets: -80 } },
      { id: 'soubaup', title: '相場が好調', weight: 6, cond: (s) => s.flags.invest && s.stats.assets > 0, text: '相場が好調で、資産が増えていた', effects: [(s) => { s.stats.assets *= 1.12; }] },
      { id: 'soubadown', title: '相場が急落', weight: 5, cond: (s) => s.flags.invest && s.stats.assets > 0, text: '相場が急落した。見なかったことにした', effects: [{ mental: -5 }, (s) => { s.stats.assets *= 0.88; }] },
      { id: 'oguchi', title: '副業に大口依頼', weight: 6, cond: (s) => side(s) > 0, text: '副業に大口の依頼が舞い込んだ', effects: [(s) => { s.flags.sideIncome = side(s) + 30; }] },
      { id: 'golf', title: '接待ゴルフ', stages: ['chuken', 'bunki', 'shuban'], weight: 5, text: '接待ゴルフで部長と打ち解けた', effects: { network: 6, assets: -5 } },
      { id: 'zangyokinshi', title: '残業禁止令', weight: 5, text: '残業禁止令が出て、毎日定時で帰れるようになった', effects: { mental: 6, income: -5 } },
      { id: 'mentor', title: '社外のメンター', weight: 5, text: '社外の勉強会で尊敬できる人に出会った', effects: { skill: 5, network: 4 } },
      { id: 'dousoukai', title: '同窓会', weight: 5, text: '同窓会で年収マウントを取られた。静かに燃えた', effects: { mental: -5, skill: 2 } },
      { id: 'inemuri', title: '会議で居眠り', weight: 5, cond: (s) => !has(s, 'kaigi'), text: '会議で寝ているところを社長に見られた', effects: { network: -5, mental: -3 } },
      { id: 'headhunt', title: 'ヘッドハンターから連絡', weight: 3, stages: ['wakate', 'chuken', 'bunki'], text: '知らない番号からヘッドハンティングの電話。話を聞いたら年収が上がった', effects: { income: 80, count: { job: 1 } } },
      { id: 'shuyokka', title: '週4勤務', stages: ['chuken', 'bunki', 'shuban'], weight: 4, text: '週4勤務の制度ができた', effects: { mental: 10 } },

      // 神イベント
      { id: 'g_ipo', title: '同期の会社が上場', rarity: 'god', weight: 0.5, once: true, stages: ['wakate', 'chuken', 'bunki'], text: '起業した同期に誘われて手伝っていた会社が上場した', effects: { assets: 3000, network: 10 } },
      { id: 'g_buzz', title: '一夜でバズった', rarity: 'god', weight: 0.5, once: true, text: '趣味の発信が一夜でバズり、本業を超える収入に', effects: [{ mental: 10 }, (s) => { s.flags.sideIncome = side(s) + 300; }] },
      { id: 'g_takarakuji', title: '宝くじ高額当選', rarity: 'god', weight: 0.5, once: true, text: 'なんとなく買った宝くじが高額当選した', effects: { assets: 2000, mental: 10 } },
      { id: 'g_onsen', title: '山から温泉', rarity: 'god', weight: 0.4, once: true, text: '遠い親戚から相続した山から温泉が出た', effects: { assets: 2500 } },
      { id: 'g_global', title: '海外から破格のオファー', rarity: 'god', weight: 0.5, once: true, stages: ['wakate', 'chuken', 'bunki'], text: '海外企業から破格のオファーが届いた', effects: { income: 600, count: { job: 1 } } },

      // 最悪イベント
      { id: 'w_tousan', title: '会社が倒産', rarity: 'worst', weight: 1.5, once: true, text: 'ある朝、会社が倒産していた', effects: [{ mental: -15, count: { job: 1 } }, (s) => { s.stats.income *= 0.6; }] },
      { id: 'w_tegara', title: '手柄を取られた', rarity: 'worst', weight: 1.5, text: '信じていた先輩に手柄を全部取られた', effects: { network: -8, mental: -8 } },
      { id: 'w_sagi', title: 'うまい話', rarity: 'worst', weight: 1.2, once: true, cond: (s) => s.stats.assets > 100, text: 'うまい儲け話にだまされた', effects: [{ mental: -10 }, (s) => { s.stats.assets *= 0.6; }] },
      { id: 'w_power', title: '最悪の上司', rarity: 'worst', weight: 1.5, text: '社内で有名な怒鳴る上司の下に配属された', effects: { mental: -20, count: { badBoss: 1 } } },
      { id: 'w_sasen', title: '理由不明の左遷', rarity: 'worst', weight: 1.2, once: true, stages: ['chuken', 'bunki', 'shuban'], text: '理由もわからず左遷された', effects: { income: -60, mental: -10, flags: { madogiwa: true } } },
      { id: 'w_kega', title: '入院', rarity: 'worst', weight: 1.2, once: true, text: '階段で転んで3ヶ月入院した', effects: { mental: -8, assets: -60 } },
      { id: 'w_data', title: 'データ消失', rarity: 'worst', weight: 1.2, once: true, cond: (s) => side(s) > 0, text: '副業のデータが全部消えた', effects: [{ mental: -10 }, (s) => { s.flags.sideIncome = Math.round(side(s) * 0.3); }] },
    ],

    // ---------- エンディング（上から順に判定） ----------
    endings: [
      { id: 'breakdown', name: '一度立ち止まった', cond: (s) => s.flags.breakdown, text: (s) => Math.floor(s.age) + '歳で会社員を降りた。それもひとつの人生。次の人生はきっと違う。' },
      { id: 'legend', name: '伝説の社畜', secret: true, cond: (s) => c(s, 'hard') >= 5 && !s.flags.fired, text: '休むことを知らず、誰よりも働き抜いた。社史に名前が残った。' },
      { id: 'fireyoung', name: '若くしてFIRE', cond: (s) => s.flags.fired && s.flags.fireAge <= 45, text: (s) => s.flags.fireAge + '歳で会社を卒業。平日の昼から公園でコーヒーを飲んでいる。' },
      { id: 'firelate', name: 'ゆるっとFIRE', cond: (s) => s.flags.fired, text: (s) => s.flags.fireAge + '歳、定年より少し早く自由を手に入れた。' },
      { id: 'founder', name: '起業で一発逆転', cond: (s) => s.flags.founderSuccess, text: '会社員を卒業して社長に。満員電車とはもう無縁。' },
      { id: 'exec', name: '役員まで上り詰めた', cond: (s) => s.flags.exec, text: '新卒で入った会社の取締役に。若手からは雲の上の人。' },
      { id: 'yatai', name: '屋台の大将', cond: (s) => s.flags.yatai, text: '定年後、屋台を開いた。常連さんに「大将」と呼ばれている。' },
      { id: 'madogiwa', name: '窓際の哲学者', cond: (s) => s.flags.madogiwa, text: '窓際の席から季節の移ろいを眺め続けた。悟りに近い。' },
      { id: 'teinen', name: '円満定年', cond: () => true, text: '65歳、花束を受け取って定年退職。おつかれさまでした。' },
    ],

    score: function (s) {
      const st = s.stats;
      let p = Math.max(0, st.assets) / 150 + c(s, 'lifetime') / 1200 + st.mental / 4;
      if (s.flags.fired) p += (65 - s.flags.fireAge) * 2;
      if (s.flags.founderSuccess) p += 10;
      if (s.flags.exec) p += 10;
      return Math.round(p);
    },
    ranks: [
      { name: 'S', min: 160, comment: '人生の勝ち組。後輩から伝説として語られる' },
      { name: 'A', min: 120, comment: 'かなり良い人生。満足度高め' },
      { name: 'B', min: 85, comment: '堅実で悪くない人生' },
      { name: 'C', min: 58, comment: 'ふつうの会社員人生。それが一番むずかしい' },
      { name: 'D', min: 33, comment: '苦労は多かったけど、ネタは多い' },
      { name: 'F', min: -9999, comment: '生涯年収より推しへの課金が多かったかもしれない' },
    ],

    // ---------- 称号 ----------
    titles: [
      { id: 'teiji', name: '定時退社の魔術師', cond: (s) => c(s, 'teiji') >= 3 },
      { id: 'gypsy', name: '転職ジプシー', cond: (s) => c(s, 'job') >= 4 },
      { id: 'nomikai', name: '飲み会皆勤賞', cond: (s) => c(s, 'nomikai') >= 3 },
      { id: 'sidemain', name: '副業が本業', cond: (s) => side(s) > s.stats.income },
      { id: 'soitoge', name: '会社と添い遂げた人', cond: (s) => c(s, 'job') === 0 && !s.flags.fired && !s.flags.founder && !s.flags.breakdown },
      { id: 'bosszenpai', name: '上司ガチャ全敗', cond: (s) => c(s, 'badBoss') >= 3 },
      { id: 'bossshin', name: '神上司に恵まれた人', cond: (s) => c(s, 'goodBoss') >= 3 },
      { id: 'unonly', name: '運だけで生きてきた', cond: (s) => c(s, 'god') >= 2 },
      { id: 'hira1oku', name: '資産1億の平社員', cond: (s) => s.stats.assets >= 10000 && c(s, 'promo') === 0 },
      { id: 'oshi', name: '推しが生きがい', cond: (s) => c(s, 'oshi') >= 3 },
      { id: 'tabibito', name: '有給はすべて旅に', cond: (s) => c(s, 'travel') >= 3 },
      { id: 'hard', name: '働きすぎ注意報', cond: (s) => c(s, 'hard') >= 4 },
      { id: 'okuribito', name: '億り人', cond: (s) => s.stats.assets >= 10000 },
      { id: 'zero', name: '貯金ゼロの自由人', cond: (s) => s.stats.assets <= 0 },
      { id: 'kanri', name: '部下に慕われた管理職', cond: (s) => s.flags.manager && s.stats.mental >= 50 },
      { id: 'fire30', name: '30代でFIRE', cond: (s) => s.flags.fired && s.flags.fireAge < 40 },
      { id: 'comeback', name: '七転び八起き', cond: (s) => s.flags.rested && !s.flags.breakdown },
      { id: 'fuun', name: '不運の星の下に', cond: (s) => c(s, 'worst') >= 2 },
      { id: 'family', name: '家族が一番', cond: (s) => c(s, 'family') >= 2 },
      { id: 'myhome', name: 'マイホームの主', cond: (s) => s.flags.house },
      { id: 'katagaki', name: '肩書きコレクター', cond: (s) => c(s, 'mba') >= 1 && c(s, 'promo') >= 2 },
      { id: 'gamblewin', name: '一点勝負の勝者', cond: (s) => c(s, 'gambleWin') >= 1 },
      { id: 'gamblelose', name: '一点勝負で溶かした人', cond: (s) => c(s, 'gambleLose') >= 1 },
      { id: 'sauna', name: 'サウナで整った人生', cond: (s) => c(s, 'sauna') >= 2 },
      { id: 'jinmyaku', name: '人脈の帝王', cond: (s) => s.stats.network >= 90 },
      { id: 'dainin', name: 'その道の第一人者', cond: (s) => s.stats.skill >= 90 },
      { id: 'satori', name: '悟りの境地', cond: (s) => s.stats.mental >= 95 },
      { id: 'tsumitate', name: 'コツコツ積立の鬼', cond: (s) => c(s, 'tsumitate') >= 3 },
      { id: 'inaka', name: '移住で人生が変わった', cond: (s) => s.flags.inaka && s.stats.mental >= 60 },
      { id: 'futsuu', name: 'ザ・普通の会社員', fallback: true, cond: () => true },
    ],

    shareText: function (s, eng) {
      const e = s.ending;
      const best = e.bestTitle ? this.titles.find((t) => t.id === e.bestTitle) : null;
      const rate = best ? eng.titleRate(best.id) : null;
      const lines = ['私の会社員人生は「' + e.name + '」（ランク' + e.rank + '）でした'];
      lines.push('生涯年収 ' + man(c(s, 'lifetime')) + (s.flags.fired ? ' / ' + s.flags.fireAge + '歳でFIRE' : ' / 資産 ' + man(s.stats.assets)));
      if (best) lines.push('称号：' + best.name + (rate != null ? '（' + rate + '%）' : ''));
      lines.push('');
      lines.push('#' + this.hashtag);
      return lines.join('\n');
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = SC;
  else root.SCENARIO = SC;
})(typeof window !== 'undefined' ? window : globalThis);
