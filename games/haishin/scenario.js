/* 配信者人生ガチャ シナリオデータ
 * 金額の単位は「万円」。実在のサービス名・配信者名・事務所名は使わない（「配信サイト」「動画サイト」と呼ぶ）。
 * トーンは「ゆるいあるある」。同接1人から始まる配信者人生を、ガチャで引いていく。
 */
(function (root) {
  'use strict';

  const has = (s, id) => s.traits.indexOf(id) >= 0;
  const c = (s, k) => s.counters[k] || 0;
  const living = (s) => 170 + (s.flags.married ? 50 : 0) + (s.flags.studio ? 60 : 0) - (s.flags.inaka ? 40 : 0);
  const fireLine = (s) => living(s) * 15;
  const man = (v) => {
    v = Math.round(v);
    if (Math.abs(v) >= 10000) return (v / 10000).toFixed(v % 10000 === 0 ? 0 : 1) + '億円';
    return v.toLocaleString('ja-JP') + '万円';
  };
  const ppl = (v) => {
    v = Math.round(v);
    if (v >= 10000) return (v / 10000).toFixed(v >= 100000 ? 0 : 1) + '万人';
    return v.toLocaleString('ja-JP') + '人';
  };
  // 登録者が増える（素質・ファンの愛で伸び方が変わる）
  const grow = (rate) => (s) => { s.stats.subs = s.stats.subs * (1 + 0.6 * rate * (has(s, 'buzz') ? 1.3 : 1)) + 50; };

  const SC = {
    id: 'haishin',
    title: '配信者人生ガチャ',
    series: '人生ガチャ',
    tagline: '同接1人（母）から、伝説の配信者へ。',
    description: '会社を辞めて配信者になった。企画も炎上もバズもガチャ。毎年の3択で、登録者100万人か、静かに卒業か、あなたの配信者人生が決まります。',
    hashtag: '配信者人生ガチャ',
    theme: { accent: '#ff3d7f', accent2: '#3dd6ff', bg: '#fff3f7', ink: '#2a1420' },
    money: man,

    stats: [
      { key: 'subs', label: '登録者', icon: '📈', initial: [3, 30], min: 0, max: 99999999, fmt: ppl },
      { key: 'assets', label: '貯金', icon: '🏦', initial: [50, 200], min: -2000, max: 999999, fmt: man },
      { key: 'talk', label: 'トーク力', icon: '🎙️', initial: [8, 25], min: 0, max: 100 },
      { key: 'love', label: 'ファンの愛', icon: '💗', initial: [10, 25], min: 0, max: 100 },
      { key: 'mental', label: 'メンタル', icon: '🫀', initial: [60, 80], min: 0, max: 100 },
    ],

    traitCount: 2,
    traitRevealTurns: [3, 9],
    traits: [
      { id: 'voice', name: '天性のイケボ', desc: 'トーク力が伸びやすい', weight: 10, gain: { talk: 1.4 } },
      { id: 'hagane', name: '鋼のメンタル', desc: 'メンタルが減りにくい', weight: 10, loss: { mental: 0.65 } },
      { id: 'buzz', name: 'バズ体質', desc: '登録者が伸びやすい', weight: 8 },
      { id: 'edit', name: '編集の鬼', desc: '動画企画が当たりやすい', weight: 10 },
      { id: 'fanservice', name: 'コメント全部読む', desc: 'ファンの愛が伸びやすい', weight: 10, gain: { love: 1.4 } },
      { id: 'kanyou', name: '炎上しにくい', desc: '炎上イベントが起きにくい', weight: 8, eventBoost: { w_enjou: 0.2, e_shoboya: 0.3 } },
      { id: 'kaishain', name: '元会社員の金銭感覚', desc: 'お金が貯まりやすい', weight: 8 },
      { id: 'kyoun', name: 'おすすめに愛される', desc: '神イベントの確率が3倍', weight: 3, godBoost: 3 },
    ],

    stages: [
      { id: 'teihen', name: '同接1桁期', ageFrom: 22, ageTo: 24, turns: 3 },
      { id: 'kakedashi', name: '駆け出し期', ageFrom: 25, ageTo: 29, turns: 4 },
      { id: 'nobi', name: '伸び盛り期', ageFrom: 30, ageTo: 36, turns: 5 },
      { id: 'bunki', name: '分岐期', ageFrom: 37, ageTo: 44, turns: 4 },
      { id: 'banen', name: 'ベテラン期', ageFrom: 45, ageTo: 55, turns: 3 },
    ],

    eventRate: 0.7,

    onStart: function (s) { s.flags.saveRate = has(s, 'kaishain') ? 0.15 : 0; s.counters.peak = s.stats.subs; },

    // 毎年の自動変化
    yearly: function (s, ctx) {
      const st = s.stats;
      // 収入：広告（登録者1万人あたり年40万円）＋メンバーシップ＋案件＋グッズ
      const ad = st.subs / 10000 * 40;
      const member = st.subs / 10000 * st.love / 100 * 20;
      const income = ad + member + (s.flags.sponsor ? 150 : 0) + (s.flags.goods ? st.subs / 10000 * 10 : 0) + (s.flags.company ? 300 : 0) + (s.flags.parttime ? 250 : 0);
      s.counters.lifetime = c(s, 'lifetime') + income;
      st.assets += income * (0.75 + s.flags.saveRate) - living(s) - (s.flags.lavish ? 60 : 0);
      if (s.flags.invest && st.assets > 0) st.assets *= 1.03;
      // 登録者の自然な増減：トーク力とファンの愛で伸び、何もしないと少しずつ減る
      const rate = (st.talk - 32) / 450 + (st.love - 32) / 700 + (ctx.rng() - 0.5) * 0.08;
      st.subs = Math.max(0, st.subs * (1 + rate * (has(s, 'buzz') && rate > 0 ? 1.3 : 1)));
      s.counters.peak = Math.max(c(s, 'peak'), st.subs);
      // メンタル
      let m = 1.8 + (st.subs > 100000 ? 2 : 0) + (s.flags.daily ? 2.5 : 0) - (s.flags.hobby ? 1.5 : 0) - (s.flags.married ? 1 : 0);
      if (has(s, 'hagane')) m *= 0.65;
      st.mental -= m;
      st.talk += 0.5;
      st.love -= 1; // 何もしないとファンの熱は少しずつ冷める
      // 活動休止と復帰（1回だけ）
      if (st.mental <= 0 && !s.flags.rested) {
        s.flags.rested = true; st.mental = 40; st.subs *= 0.85; s.flags.daily = false;
        s._notice = '心が限界を迎え、半年間の活動休止を発表した。戻ってきた日、たくさんの「おかえり」が届いた。';
        s.log.push({ age: s.age, text: '半年間の活動休止から復帰した' });
      }
    },

    earlyEnd: function (s) {
      if (s.stats.mental <= 0 && s.flags.rested) { s.flags.breakdown = true; return true; }
      return false;
    },

    fire: {
      cond: (s) => s.stats.assets >= fireLine(s) && s.age < 55,
      label: (s) => '配信を卒業して悠々自適に（貯金 ' + man(s.stats.assets) + '）',
      note: (s) => '貯金が生活費の15年分（' + man(fireLine(s)) + '）を超えました',
      logText: (s) => Math.floor(s.age) + '歳、最後の配信で卒業を発表した',
      confirm: '最後の配信で卒業を発表しますか？ここで人生がゴールします。',
    },

    // ---------- 3択 ----------
    choices: [
      // 同接1桁期
      { id: 'mainichi', type: 'safe', stages: ['teihen', 'kakedashi'], text: '毎日欠かさず配信する', effects: [{ talk: 5, mental: -6, love: 3, count: { daily: 1 } }, grow(0.25)] },
      { id: 'baito', type: 'safe', stages: ['teihen', 'kakedashi'], text: 'アルバイトで生活費を稼ぎながら続ける', cond: (s) => !s.flags.parttime, effects: { flags: { parttime: true }, mental: -3, count: { baito: 1 } } },
      { id: 'kikai', type: 'safe', stages: ['teihen'], text: '貯金をはたいてマイクとカメラを買う', effects: [{ assets: -40, talk: 4 }, grow(0.15)] },
      { id: 'kikaku', type: 'risk', stages: ['teihen', 'kakedashi', 'nobi'], text: '体を張った企画動画を撮る',
        outcomes: [
          { chance: (s) => (has(s, 'edit') ? 0.5 : 0.25), good: true, text: '企画がおすすめに乗り、一晩で登録者が倍に', effects: [{ count: { kikakuHit: 1 }, mental: 3 }, (s) => { s.stats.subs = s.stats.subs * 2 + 300; }] },
          { chance: 0.6, good: false, text: '3日かけて撮った動画の再生数は47回だった', effects: { mental: -8, talk: 2 } },
        ] },
      { id: 'collab1', type: 'risk', stages: ['teihen', 'kakedashi'], text: '格上の配信者にコラボのDMを送る',
        outcomes: [
          { chance: (s) => 0.25 + s.stats.talk / 200, good: true, text: 'まさかのOK。コラボ配信で新しいファンがついた', effects: [{ love: 4, count: { collab: 1 } }, grow(0.6)] },
          { chance: 0.6, good: false, text: '既読のまま1年が経った', effects: { mental: -5 } },
        ] },
      { id: 'zatsudan', type: 'fun', stages: ['teihen', 'kakedashi', 'nobi'], text: '深夜にだらだら雑談配信をする', effects: [{ love: 6, mental: 4, count: { zatsudan: 1 } }, grow(0.05)] },
      { id: 'game', type: 'fun', stages: ['teihen', 'kakedashi', 'nobi'], text: '話題のゲームを徹夜で全クリする', effects: [{ talk: 3, mental: -4, count: { game: 1 } }, grow(0.15)] },
      { id: 'haha', type: 'fun', stages: ['teihen'], text: '母にチャンネルを教える', effects: [{ love: 5, mental: 6, count: { haha: 1 } }, (s) => { s.stats.subs += 1; }] },

      // 駆け出し期
      { id: 'tag', type: 'safe', stages: ['kakedashi', 'nobi'], text: 'サムネとタイトルを研究し直す', effects: [{ talk: 3 }, grow(0.2)] },
      { id: 'shiru', type: 'safe', stages: ['kakedashi', 'nobi', 'bunki'], text: 'コメントに一つずつ返信する', effects: { love: 10, mental: -3, count: { reply: 1 } } },
      { id: 'tsumitate', type: 'safe', stages: ['kakedashi', 'nobi'], text: '収入の一部を積み立てる', cond: (s) => !s.flags.invest, effects: [{ flags: { invest: true }, count: { save: 1 } }, (s) => { s.flags.saveRate += 0.08; }] },
      { id: 'jimusho', type: 'risk', stages: ['kakedashi', 'nobi'], text: '配信者事務所のオーディションを受ける', cond: (s) => !s.flags.agency,
        outcomes: [
          { chance: (s) => 0.25 + s.stats.talk / 200, good: true, text: '合格して事務所所属に。案件が回ってくるようになった', effects: [{ flags: { agency: true, sponsor: true }, count: { promo: 1 } }, grow(0.4)] },
          { chance: 0.6, good: false, text: '最終面接で「キャラが薄い」と言われた', effects: { mental: -8, talk: 2 } },
        ] },
      { id: 'taikyuu', type: 'risk', stages: ['kakedashi', 'nobi'], text: '48時間の耐久配信に挑む',
        outcomes: [
          { chance: 0.45, good: true, text: '最後の1時間、同接が過去最高に。伝説の回になった', effects: [{ love: 10, mental: -10, count: { taikyuu: 1 } }, grow(0.4)] },
          { chance: 0.55, good: false, text: '26時間目に寝落ちして配信が終わった', effects: { mental: -12, love: 3 } },
        ] },
      { id: 'tenshoku', type: 'risk', stages: ['kakedashi'], text: '思い切ってジャンルを変える', count: { genre: 1 },
        outcomes: [
          { chance: 0.4, good: true, text: '新ジャンルが水に合い、別人のように伸び始めた', effects: [{ talk: 4 }, grow(0.8)] },
          { chance: 0.6, good: false, text: '古参ファンが離れ、新規も来なかった', effects: [{ love: -10, mental: -6 }, (s) => { s.stats.subs *= 0.7; }] },
        ] },
      { id: 'offkai', type: 'fun', stages: ['kakedashi', 'nobi', 'bunki'], text: 'ファンとのオフ会を開く', effects: { love: 12, assets: -20, mental: 5, count: { offkai: 1 } } },
      { id: 'utawaku', type: 'fun', stages: ['kakedashi', 'nobi'], text: '歌がうまくないのに歌枠をやる', effects: [{ love: 6, mental: 3, count: { uta: 1 } }, grow(0.1)] },
      { id: 'kekkon', type: 'fun', stages: ['kakedashi', 'nobi', 'bunki'], text: '結婚を配信で報告する', cond: (s) => !s.flags.married,
        outcomes: [
          { chance: 0.6, good: true, text: 'お祝いのコメントで画面が埋まった', effects: { flags: { married: true }, mental: 12, love: 5, assets: -80 } },
          { chance: 0.4, good: false, text: '祝福と同じくらい、静かに去っていくファンもいた', effects: [{ flags: { married: true }, mental: 8, assets: -80 }, (s) => { s.stats.subs *= 0.9; }] },
        ] },

      // 伸び盛り期
      { id: 'anken', type: 'safe', stages: ['nobi', 'bunki'], text: '企業案件を受ける', cond: (s) => !s.flags.sponsor && s.stats.subs >= 10000, effects: { flags: { sponsor: true }, assets: 100, love: -3 } },
      { id: 'goods', type: 'safe', stages: ['nobi', 'bunki'], text: 'オリジナルグッズを作る', cond: (s) => !s.flags.goods && s.stats.subs >= 5000, effects: { flags: { goods: true }, assets: -50, love: 4 } },
      { id: 'henshu', type: 'safe', stages: ['nobi', 'bunki'], text: '編集者を雇って動画の本数を増やす', cond: (s) => !s.flags.editor && s.stats.assets > 200, effects: [{ flags: { editor: true }, assets: -150, mental: 6 }, grow(0.3)] },
      { id: 'big', type: 'risk', stages: ['nobi', 'bunki'], text: '大型コラボ企画を自分で主催する',
        outcomes: [
          { chance: (s) => 0.2 + (s.stats.talk + s.stats.love) / 400, good: true, text: '同接が5万人を超え、トレンド1位に', effects: [{ love: 8, count: { bigHit: 1, collab: 1 } }, grow(1.0)] },
          { chance: 0.55, good: false, text: '段取りが崩壊し、出演者に頭を下げて回った', effects: { mental: -14, assets: -60 } },
        ] },
      { id: 'kaigai', type: 'risk', stages: ['nobi', 'bunki'], text: '海外向けに字幕をつけて発信する', cond: (s) => !s.flags.global,
        outcomes: [
          { chance: 0.3, good: true, text: '海外で切り抜きが広まり、世界中から登録者が来た', effects: [{ flags: { global: true } }, grow(1.2)] },
          { chance: 0.7, good: false, text: '翻訳の手間だけが増えた', effects: { mental: -6, assets: -30 } },
        ] },
      { id: 'gekiron', type: 'risk', stages: ['nobi', 'bunki'], text: '話題のニュースに強めの意見を言う',
        outcomes: [
          { chance: 0.35, good: true, text: '「よく言ってくれた」と共感が集まった', effects: [{ talk: 4 }, grow(0.3)] },
          { chance: 0.65, good: false, text: '切り抜かれて炎上。3日間通知が鳴りやまなかった', effects: [{ mental: -16, love: -6, count: { enjou: 1 } }, (s) => { s.stats.subs *= 0.85; }] },
        ] },
      { id: 'zeitaku', type: 'fun', stages: ['nobi', 'bunki'], text: 'タワーマンションに引っ越して部屋紹介をする', cond: (s) => !s.flags.lavish && s.stats.assets > 500, effects: [{ flags: { lavish: true }, mental: 10, assets: -200, count: { tower: 1 } }, grow(0.15)] },
      { id: 'kyuuka', type: 'fun', stages: ['nobi', 'bunki', 'banen'], text: '1ヶ月配信を休んで旅に出る', effects: [{ mental: 20, assets: -40, count: { travel: 1 } }, (s) => { s.stats.subs *= 0.95; }] },
      { id: 'pet', type: 'fun', stages: ['nobi', 'bunki', 'banen'], text: '猫を迎えて配信に出演してもらう', cond: (s) => !s.flags.cat, effects: [{ flags: { cat: true }, mental: 12, love: 6 }, grow(0.1)] },

      // 分岐期
      { id: 'kigyou', type: 'safe', stages: ['bunki'], text: '会社を作って後輩配信者を支える', weight: 4, cond: (s) => !s.flags.company && s.stats.subs >= 10000, effects: { flags: { company: true }, mental: -8, count: { promo: 1 } } },
      { id: 'studio', type: 'safe', stages: ['bunki'], text: '自分のスタジオを持つ', cond: (s) => !s.flags.studio && s.stats.assets > 800, effects: [{ flags: { studio: true }, assets: -500, talk: 5 }, grow(0.2)] },
      { id: 'honmono', type: 'safe', stages: ['bunki', 'banen'], text: '得意なジャンルの専門家として深掘りする', effects: [{ talk: 6, love: 4 }, grow(0.1)] },
      { id: 'geinou', type: 'risk', stages: ['bunki'], text: 'テレビ番組のレギュラーに挑戦する', weight: 4, cond: (s) => !s.flags.tv && s.stats.subs >= 8000,
        outcomes: [
          { chance: (s) => 0.25 + s.stats.talk / 250, good: true, text: '深夜番組のレギュラーに。親戚からの扱いが変わった', effects: [{ flags: { tv: true }, assets: 200 }, grow(0.4)] },
          { chance: 0.6, good: false, text: '1クールで番組が終わった', effects: { mental: -8 } },
        ] },
      { id: 'shoseki', type: 'risk', stages: ['bunki', 'banen'], text: '配信の裏話を本にする',
        outcomes: [
          { chance: (s) => 0.2 + s.stats.love / 250, good: true, text: '本が重版になり、サイン会に行列ができた', effects: { assets: 300, love: 6, count: { book: 1 } } },
          { chance: 0.6, good: false, text: '初版の半分が自宅に積まれている', effects: { assets: -40, mental: -4 } },
        ] },
      { id: 'shuushi', type: 'risk', stages: ['bunki'], text: 'チャンネルを一度リセットして出直す', cond: (s) => s.stats.subs < 30000,
        outcomes: [
          { chance: 0.35, good: true, text: '原点に戻った配信が刺さり、前より伸びた', effects: [{ talk: 5, mental: 8 }, (s) => { s.stats.subs = s.stats.subs * 1.5 + 5000; }] },
          { chance: 0.65, good: false, text: '登録者0人からの再出発は想像以上に寒かった', effects: [{ mental: -12 }, (s) => { s.stats.subs *= 0.3; }] },
        ] },
      { id: 'inaka', type: 'fun', stages: ['bunki', 'banen'], text: '地方に移住して田舎暮らしを配信する', cond: (s) => !s.flags.inaka, effects: [{ flags: { inaka: true }, mental: 15 }, grow(0.1)] },
      { id: 'shumi', type: 'fun', stages: ['bunki', 'banen'], text: '再生数を気にせず好きなことだけ配信する', effects: { mental: 18, love: 5, flags: { hobby: true }, count: { hobby: 1 } } },

      // ベテラン期
      { id: 'odayaka', type: 'safe', stages: ['banen'], text: '週1回の配信をのんびり続ける', effects: { mental: 10, love: 3 } },
      { id: 'kouhai', type: 'safe', stages: ['banen'], text: '若手配信者の相談に乗る', effects: { talk: 3, love: 4, count: { mentor: 1 } } },
      { id: 'saigo', type: 'risk', stages: ['banen'], text: '活動10年記念のリアルイベントを開く',
        outcomes: [
          { chance: (s) => 0.25 + s.stats.love / 200, good: true, text: '会場が満員になり、ステージで泣いた', effects: { love: 15, assets: 200, flags: { event: true } } },
          { chance: 0.6, good: false, text: '客席の半分が空いていた。来てくれた人には一生感謝', effects: { assets: -150, mental: -6, love: 5 } },
        ] },
      { id: 'fukkatsu', type: 'risk', stages: ['banen'], text: '昔の人気企画を復活させる',
        outcomes: [
          { chance: 0.4, good: true, text: '懐かしさで古参ファンが帰ってきた', effects: [{ love: 10 }, grow(0.3)] },
          { chance: 0.6, good: false, text: '時代が変わっていた', effects: { mental: -6 } },
        ] },
      { id: 'mago', type: 'fun', stages: ['banen'], text: '家族と過ごす様子を配信する', cond: (s) => s.flags.married, effects: { mental: 16, love: 6 } },
      { id: 'raamen', type: 'fun', stages: ['banen'], text: '引退後のためにラーメン屋の修行を始める', cond: (s) => !s.flags.raamen, effects: { mental: 10, assets: -100, flags: { raamen: true } } },
    ],

    // ---------- イベント ----------
    events: [
      { id: 'e_dousetsu', title: '同接0人', stages: ['teihen', 'kakedashi'], weight: 8, text: '同接0人の画面に向かって1時間しゃべり続けた', effects: { mental: -5, talk: 3 } },
      { id: 'e_hatsu', title: '初めてのスパチャ', stages: ['teihen', 'kakedashi'], weight: 7, once: true, text: '初めての投げ銭が届いた。金額より、気持ちがうれしかった', effects: { mental: 10, love: 5 } },
      { id: 'e_algo', title: '仕様変更', weight: 8, text: '配信サイトのおすすめの仕組みが変わった。理由はだれにもわからない', effects: [{ mental: -4 }, (s, ctx) => { s.stats.subs *= ctx.rng() < 0.5 ? 1.1 : 0.9; }] },
      { id: 'e_kirinuki', title: '切り抜き', weight: 7, text: 'ファンが作った切り抜きがじわじわ広まった', effects: [{ love: 3 }, grow(0.2)] },
      { id: 'e_shoboya', title: 'ボヤ', weight: 6, text: '言い間違いが切り抜かれ、小さく炎上した', effects: { mental: -8, love: -3, count: { enjou: 1 } } },
      { id: 'e_kiki', title: '機材トラブル', weight: 7, text: '大事な配信の日に、マイクの音が入っていなかった', effects: { mental: -6, love: 2 } },
      { id: 'e_anti', title: 'アンチコメント', weight: 7, text: '毎回同じ人から長文のアンチコメントが届く', effects: { mental: -7 } },
      { id: 'e_kodokuna', title: '深夜の孤独', weight: 6, text: '配信を切ったあとの静けさに、急にさみしくなった', effects: { mental: -5 } },
      { id: 'e_fanart', title: 'ファンアート', weight: 7, text: 'ファンが描いてくれた絵が、自分よりかっこよかった', effects: { mental: 8, love: 4 } },
      { id: 'e_zei', title: '確定申告', weight: 7, text: '確定申告の締め切り前夜、レシートの山と格闘した', effects: { mental: -5, assets: -20 } },
      { id: 'e_tomodachi', title: '配信者仲間', weight: 6, text: '同期デビューの配信者と、朝まで語り合った', effects: { mental: 8, talk: 2 } },
      { id: 'e_oya', title: '親の一言', weight: 6, text: '親戚の集まりで「で、仕事は何してるの？」と聞かれた', effects: { mental: -4 } },
      { id: 'e_kaze', title: 'のどを痛めた', weight: 6, text: 'のどを痛めて2週間しゃべれなかった。筆談配信が意外とウケた', effects: { talk: 2, love: 3 } },
      { id: 'e_ninki', title: 'ゲームの流行', weight: 7, text: '新作ゲームが大流行。どのチャンネルも同じゲーム一色になった', effects: [grow(0.1)] },
      { id: 'e_shinki', title: '新規ファン', weight: 7, text: '「最近知りました」というコメントが増えた', effects: [{ love: 2 }, grow(0.15)] },
      { id: 'e_kosan', title: '古参の卒業', weight: 6, text: '最初期から見てくれていたファンが、就職で見られなくなると挨拶に来た', effects: { mental: -3, love: 3 } },
      { id: 'e_anken', title: '案件の打診', stages: ['nobi', 'bunki'], weight: 6, text: '有名メーカーから案件の打診が来た', effects: { assets: 80 } },
      { id: 'e_hanbaku', title: '燃え尽き', weight: 6, text: '何を配信しても楽しくない時期が来た', effects: { mental: -10 } },
      { id: 'e_offline', title: '街で声をかけられた', stages: ['nobi', 'bunki', 'banen'], weight: 6, cond: (s) => s.stats.subs >= 10000, text: 'コンビニで「いつも見てます」と声をかけられた', effects: { mental: 8, love: 3 } },
      { id: 'e_houkoku', title: '登録者の節目', weight: 5, cond: (s) => s.stats.subs >= 10000, text: '登録者の節目を記念して、お祝い配信をした', effects: { love: 6, mental: 5 } },
      { id: 'e_deai', title: '運命の出会い', weight: 4, once: true, cond: (s) => !s.flags.married && s.age < 45, text: 'コラボ先のスタッフと意気投合し、結婚した', effects: { flags: { married: true }, mental: 10, assets: -60 } },
      { id: 'e_kodomo', title: '子どもが生まれた', weight: 5, once: true, cond: (s) => s.flags.married && s.age < 45, text: '子どもが生まれた。配信は夜泣きの合間に', effects: { mental: 10, love: 4 } },
      { id: 'e_soubaup', title: '相場が好調', weight: 5, cond: (s) => s.flags.invest && s.stats.assets > 0, text: '積立の評価額が増えていた', effects: [(s) => { s.stats.assets *= 1.1; }] },
      { id: 'e_hikkoshi', title: '騒音の苦情', weight: 5, text: '絶叫しすぎて隣の部屋から苦情が来た。防音室を買った', effects: { assets: -60, talk: 2 } },

      // 神イベント
      { id: 'g_buzz', title: '世界的にバズった', rarity: 'god', weight: 0.5, once: true, text: '何気ない一言が世界中でミームになった', effects: [{ love: 10 }, (s) => { s.stats.subs = s.stats.subs * 3 + 200000; }] },
      { id: 'g_legend', title: '伝説の配信者からの指名', rarity: 'god', weight: 0.5, once: true, text: '子どものころ憧れていた伝説の配信者から、コラボの指名が来た', effects: [{ talk: 10, mental: 15 }, grow(1.5)] },
      { id: 'g_cm', title: 'CM出演', rarity: 'god', weight: 0.4, once: true, cond: (s) => s.stats.subs >= 10000, text: '全国放送のCMに出演が決まった', effects: [{ assets: 1500 }, grow(0.5)] },
      { id: 'g_game', title: '自作ゲームが大ヒット', rarity: 'god', weight: 0.4, once: true, text: '配信で作った小さなゲームが、ランキング1位になった', effects: { assets: 3000, love: 8 } },
      { id: 'g_kami', title: '神回', rarity: 'god', weight: 0.5, once: true, text: '偶然が重なった配信が「神回」として語り継がれることになった', effects: [{ love: 15 }, grow(1.0)] },

      // 最悪イベント
      { id: 'w_enjou', title: '大炎上', rarity: 'worst', weight: 1.5, text: '過去の発言が掘り起こされ、大炎上した', effects: [{ mental: -20, love: -10, count: { enjou: 1 } }, (s) => { s.stats.subs *= 0.7; }] },
      { id: 'w_ban', title: 'チャンネル停止', rarity: 'worst', weight: 1.2, once: true, text: '身に覚えのない規約違反でチャンネルが一時停止された', effects: [{ mental: -15 }, (s) => { s.stats.subs *= 0.8; }] },
      { id: 'w_nottori', title: 'アカウント乗っ取り', rarity: 'worst', weight: 1.2, once: true, text: 'アカウントを乗っ取られ、取り戻すのに3ヶ月かかった', effects: [{ mental: -12, assets: -50 }, (s) => { s.stats.subs *= 0.85; }] },
      { id: 'w_jimusho', title: '事務所トラブル', rarity: 'worst', weight: 1.2, once: true, cond: (s) => s.flags.agency, text: '事務所と方針が合わず、契約を解除した', effects: { mental: -12, flags: { sponsor: false, agency: false } } },
      { id: 'w_pakuri', title: '企画をパクられた', rarity: 'worst', weight: 1.2, text: '大事に温めていた企画を、大手に先にやられた', effects: { mental: -10 } },
    ],

    // ---------- エンディング（上から順に判定） ----------
    endings: [
      { id: 'breakdown', name: '一度マイクを置いた', cond: (s) => s.flags.breakdown, text: (s) => Math.floor(s.age) + '歳で配信者を引退した。画面の向こうにいた人たちのことは、ずっと忘れない。' },
      { id: 'million', name: '登録者100万人の伝説', cond: (s) => c(s, 'peak') >= 1000000, text: '登録者100万人を超え、配信者を目指す子どもたちの憧れになった。' },
      { id: 'fireyoung', name: '若くして悠々自適', cond: (s) => s.flags.fired && s.flags.fireAge <= 40, text: (s) => s.flags.fireAge + '歳で配信を卒業。今は気が向いたときだけ、たまに配信している。' },
      { id: 'fire', name: '惜しまれつつ卒業', cond: (s) => s.flags.fired, text: (s) => s.flags.fireAge + '歳、卒業配信には過去最高の同接が集まった。' },
      { id: 'company', name: '配信者を育てる社長', cond: (s) => s.flags.company, text: '自分の会社から、次の人気配信者が何人も生まれた。' },
      { id: 'tv', name: 'テレビでもおなじみの顔', cond: (s) => s.flags.tv, text: '配信とテレビを行き来する、おなじみの顔になった。' },
      { id: 'raamen', name: '配信者が作るラーメン屋', cond: (s) => s.flags.raamen, text: '引退後に開いたラーメン屋は、ファンの聖地になった。' },
      { id: 'niche', name: '小さな部屋の人気者', cond: (s) => s.stats.love >= 70 && c(s, 'peak') < 100000, text: '登録者は多くないけれど、毎回来てくれる常連さんに囲まれ続けた。' },
      { id: 'tsuzukeru', name: '細く長く、配信を続けた', cond: () => true, text: '大きなバズはなかったけれど、55歳の今日もマイクの前に座っている。' },
    ],

    score: function (s) {
      const st = s.stats;
      let p = Math.log10(Math.max(10, c(s, 'peak'))) * 22 + Math.max(0, st.assets) / 150 + st.love / 3 + st.mental / 4;
      if (s.flags.fired) p += (55 - s.flags.fireAge) * 1.5;
      if (s.flags.company || s.flags.tv) p += 8;
      return Math.round(p);
    },
    ranks: [
      { name: 'S', min: 207, comment: '配信の歴史に名前が残る、伝説の配信者' },
      { name: 'A', min: 151, comment: 'かなり当たりの配信者人生' },
      { name: 'B', min: 124, comment: '好きなことで生きていけた。それだけですごい' },
      { name: 'C', min: 113, comment: 'ふつうの配信者人生。それが一番むずかしい' },
      { name: 'D', min: 94, comment: '苦労は多かったけど、ネタは多い' },
      { name: 'F', min: -9999, comment: '同接の最高記録は、たぶん母と親戚' },
    ],

    // ---------- 称号 ----------
    titles: [
      { id: 'mainichi', name: '毎日配信の鬼', cond: (s) => c(s, 'daily') >= 2 },
      { id: 'haha', name: '母が最古参', cond: (s) => c(s, 'haha') >= 1 },
      { id: 'kikaku', name: '企画屋', cond: (s) => c(s, 'kikakuHit') >= 2 },
      { id: 'collab', name: 'コラボの達人', cond: (s) => c(s, 'collab') >= 3 },
      { id: 'enjou', name: '炎上の常連', cond: (s) => c(s, 'enjou') >= 3 },
      { id: 'seijin', name: '一度も燃えなかった人', cond: (s) => c(s, 'enjou') === 0 && c(s, 'peak') >= 50000 },
      { id: 'reply', name: 'コメント返しの神', cond: (s) => c(s, 'reply') >= 3 },
      { id: 'offkai', name: 'オフ会の主', cond: (s) => c(s, 'offkai') >= 2 },
      { id: 'uta', name: '歌枠は心で歌う', cond: (s) => c(s, 'uta') >= 2 },
      { id: 'taikyuu', name: '耐久配信の覇者', cond: (s) => c(s, 'taikyuu') >= 1 },
      { id: 'zatsudan', name: '雑談だけで生きてきた', cond: (s) => c(s, 'zatsudan') >= 3 },
      { id: 'tower', name: 'タワマン配信者', cond: (s) => c(s, 'tower') >= 1 },
      { id: 'global', name: '世界の配信者', cond: (s) => s.flags.global },
      { id: 'million', name: 'ミリオン達成', cond: (s) => c(s, 'peak') >= 1000000 },
      { id: 'juman', name: '10万人の壁を越えた', cond: (s) => c(s, 'peak') >= 100000 },
      { id: 'kesshou', name: '少数精鋭', cond: (s) => c(s, 'peak') < 5000 && s.stats.love >= 60 },
      { id: 'unonly', name: 'おすすめの神に愛された', cond: (s) => c(s, 'god') >= 2 },
      { id: 'cat', name: '猫が本体', cond: (s) => s.flags.cat },
      { id: 'mentor', name: '若手の兄貴分', cond: (s) => c(s, 'mentor') >= 2 },
      { id: 'baito', name: '二足のわらじ', cond: (s) => c(s, 'baito') >= 1 && !s.flags.breakdown },
      { id: 'tabibito', name: '旅する配信者', cond: (s) => c(s, 'travel') >= 2 },
      { id: 'book', name: '作家デビュー', cond: (s) => c(s, 'book') >= 1 },
      { id: 'futsuu', name: 'ザ・普通の配信者', fallback: true, cond: () => true },
    ],

    summary: function (s) {
      return [
        ['最高登録者', ppl(c(s, 'peak'))],
        s.flags.fired ? ['卒業', s.flags.fireAge + '歳'] : ['貯金', man(s.stats.assets)],
        ['生涯収入', man(c(s, 'lifetime'))],
      ];
    },

    shareText: function (s, eng) {
      const e = s.ending;
      const best = e.bestTitle ? this.titles.find((t) => t.id === e.bestTitle) : null;
      const rate = best ? eng.titleRate(best.id) : null;
      const lines = ['私の配信者人生は「' + e.name + '」（ランク' + e.rank + '）でした'];
      lines.push('最高登録者 ' + ppl(c(s, 'peak')) + (s.flags.fired ? ' / ' + s.flags.fireAge + '歳で卒業' : ''));
      if (best) lines.push('称号：' + best.name + (rate != null ? '（' + rate + '%）' : ''));
      lines.push('');
      lines.push('#' + this.hashtag);
      return lines.join('\n');
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = SC;
  else root.SCENARIO = SC;
})(typeof window !== 'undefined' ? window : globalThis);
