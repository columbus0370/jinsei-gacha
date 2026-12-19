/* 異世界転生ガチャ シナリオデータ
 * お金の単位は「ゴールド（G）」。特定の作品の名前・キャラクター・用語は使わない。
 * トーンは「ゆるいあるある」。異世界ものによくある展開を、ガチャで引いていく。
 */
(function (root) {
  'use strict';

  const has = (s, id) => s.traits.indexOf(id) >= 0;
  const c = (s, k) => s.counters[k] || 0;
  const living = (s) => 90 + (s.flags.married ? 25 : 0) + (s.flags.child ? 25 : 0) + (s.flags.noble ? 60 : 0) - (s.flags.cookCheat ? 10 : 0);
  const slowLine = (s) => living(s) * 60;
  const g = (v) => {
    v = Math.round(v);
    if (Math.abs(v) >= 10000) return (v / 10000).toFixed(v % 10000 === 0 ? 0 : 1) + '万G';
    return v.toLocaleString('ja-JP') + 'G';
  };

  const SC = {
    id: 'isekai',
    title: '異世界転生ガチャ',
    series: '人生ガチャ',
    titleLines: ['異世界', '転生ガチャ'],
    lifeLabel: '異世界',
    tagline: 'トラックは来なかった。でも転生はした。',
    description: '目が覚めたら異世界の村人A。転生特典もジョブも出来事もガチャ。毎年の3択で、勇者になるか、スローライフか、それとも…。',
    hashtag: '異世界転生ガチャ',
    theme: { accent: '#7b5cff', accent2: '#ffd23f', bg: '#f6f3ff', ink: '#221a3d' },
    money: g,

    stats: [
      { key: 'level', label: 'レベル', icon: '⚔️', initial: [1, 3], min: 1, max: 99, fmt: (v) => 'Lv.' + Math.round(v) },
      { key: 'gold', label: 'ゴールド', icon: '💰', initial: [10, 80], min: -2000, max: 9999999, fmt: g },
      { key: 'magic', label: '魔力', icon: '🔮', initial: [5, 25], min: 0, max: 100 },
      { key: 'party', label: '仲間', icon: '🤝', initial: [0, 10], min: 0, max: 100 },
      { key: 'hp', label: '体力', icon: '❤️', initial: [65, 85], min: 0, max: 100 },
    ],

    traitCount: 2,
    traitRevealTurns: [3, 9],
    traits: [
      { id: 'kantei', name: '鑑定スキル', desc: '掘り出し物を見抜ける（お金が増えやすい）', weight: 10 },
      { id: 'shuunou', name: '無限収納', desc: '荷物持ちとして重宝される（仲間が増えやすい）', weight: 10, gain: { party: 1.3 } },
      { id: 'mahou', name: '魔力の器が規格外', desc: '魔力が伸びやすい', weight: 8, gain: { magic: 1.5 } },
      { id: 'cook', name: '前世の料理知識', desc: '料理で一儲けしやすい', weight: 10, eventBoost: { e_ryouri: 4 } },
      { id: 'mofu', name: 'もふもふに好かれる', desc: '魔獣が懐きやすい', weight: 8, eventBoost: { e_mofu: 4, g_fenrir: 3 } },
      { id: 'shachiku', name: '前世の社畜根性', desc: '体力が減りにくい', weight: 10, loss: { hp: 0.7 } },
      { id: 'jimi', name: '地味スキル（実は最強）', desc: '後半に化けやすい', weight: 6 },
      { id: 'hosei', name: '主人公補正', desc: '神イベントの確率が3倍', weight: 3, godBoost: 3 },
    ],

    stages: [
      { id: 'minarai', name: '見習い期', ageFrom: 15, ageTo: 17, turns: 3 },
      { id: 'kakedashi', name: '駆け出し期', ageFrom: 18, ageTo: 25, turns: 4 },
      { id: 'chuken', name: '中堅期', ageFrom: 26, ageTo: 35, turns: 5 },
      { id: 'bunki', name: '分岐期', ageFrom: 36, ageTo: 45, turns: 4 },
      { id: 'banen', name: '晩年', ageFrom: 46, ageTo: 60, turns: 3 },
    ],

    eventRate: 0.7,

    onStart: function (s) { s.flags.earn = has(s, 'kantei') ? 1.25 : 1; },

    // 毎年の自動変化
    yearly: function (s) {
      const st = s.stats;
      let income = (st.level * 4 + st.magic * 1 + (s.flags.shop ? 120 : 0) + (s.flags.guildMaster ? 250 : 0) + (s.flags.courtMage ? 200 : 0) + (s.flags.noble ? 300 : 0)) * s.flags.earn;
      if (s.flags.jimiAwake) income *= 1.3;
      s.counters.earned = c(s, 'earned') + income;
      st.gold += income - living(s);
      if (s.flags.shop && st.gold > 0) st.gold *= 1.02;
      // 冒険で体力が削られる
      let d = 0.3 + (s.flags.hero ? 3 : 0) + (s.flags.blackGuild ? 3 : 0) - (s.flags.slowHobby ? 1.5 : 0) - (s.flags.married ? 1 : 0);
      if (has(s, 'shachiku')) d *= 0.7;
      st.hp -= d;
      st.level += 0.6;
      // 地味スキルが30歳で目覚める
      if (has(s, 'jimi') && s.age === 30 && !s.flags.jimiAwake) {
        s.flags.jimiAwake = true; st.level += 15; st.magic += 15;
        s._notice = '30歳の朝、地味だと思っていたスキルの本当の使い方に気づいた。世界の見え方が変わった。';
        s.log.push({ age: s.age, text: '地味スキルが覚醒した' });
      }
      // 大けがからの復帰（1回だけ）
      if (st.hp <= 0 && !s.flags.rested) {
        s.flags.rested = true; st.hp = 40; st.gold *= 0.8;
        s._notice = '無理がたたって倒れた。教会で半年療養し、なんとか冒険者に戻れた。';
        s.log.push({ age: s.age, text: '半年の療養を経て復帰した' });
      }
    },

    earlyEnd: function (s) {
      if (s.stats.hp <= 0 && s.flags.rested) { s.flags.retired = true; return true; }
      return false;
    },

    // FIREの代わりに「スローライフ宣言」
    fire: {
      cond: (s) => s.stats.gold >= slowLine(s) && s.age < 58,
      label: (s) => '冒険者を引退してスローライフ（' + g(s.stats.gold) + '）',
      note: (s) => '蓄えが暮らしの60年分（' + g(slowLine(s)) + '）を超えました',
      logText: (s) => Math.floor(s.age) + '歳、剣を置いて辺境でスローライフを始めた',
      confirm: '剣を置いて、辺境でスローライフを始めますか？ここで人生がゴールします。',
    },

    // ---------- 3択 ----------
    choices: [
      // 見習い期
      { id: 'suburi', type: 'safe', stages: ['minarai'], text: '村はずれで毎朝素振りをする', effects: { level: 3, hp: -2 } },
      { id: 'yakusou', type: 'safe', stages: ['minarai', 'kakedashi'], text: '薬草採取の依頼をこつこつ受ける', effects: { gold: 40, level: 1, count: { yakusou: 1 } } },
      { id: 'tosho', type: 'safe', stages: ['minarai'], text: '村の図書館で魔法書を読みあさる', effects: { magic: 8, hp: -2, count: { study: 1 } } },
      { id: 'gakuen', type: 'risk', stages: ['minarai'], text: '王都の魔法学園の入学試験を受ける',
        outcomes: [
          { chance: (s) => 0.35 + s.stats.magic / 150, good: true, text: '特待生で合格。ただし同級生がほぼ貴族だった', effects: { magic: 15, party: 6, flags: { gakuen: true } } },
          { chance: 0.6, good: false, text: '筆記で落ちた。異世界にも受験はあった', effects: { hp: -8, magic: 3 } },
        ] },
      { id: 'tsuihou', type: 'risk', stages: ['minarai', 'kakedashi'], text: '勇者パーティの荷物持ちに志願する',
        outcomes: [
          { chance: 0.4, good: true, text: '雑用をこなすうちに、なぜか一番頼られる存在に', effects: { level: 6, party: 8 } },
          { chance: 0.6, good: false, text: '「お前は役立たずだ」と追放された。…この展開、知ってる', effects: { hp: -10, flags: { exiled: true }, count: { exiled: 1 } } },
        ] },
      { id: 'mura', type: 'fun', stages: ['minarai', 'kakedashi'], text: '村の収穫祭で踊り明かす', effects: { hp: 12, party: 4, gold: -10, count: { matsuri: 1 } } },
      { id: 'maeyo', type: 'fun', stages: ['minarai', 'kakedashi', 'chuken'], text: '前世の知識でリバーシを作って売る', effects: { gold: 60, party: 2, count: { zensei: 1 } } },
      { id: 'neko', type: 'fun', stages: ['minarai', 'kakedashi', 'chuken'], text: '迷い込んだ子猫（っぽい魔獣）を拾う', effects: { hp: 10, gold: -15, count: { pet: 1 } } },

      // 駆け出し期
      { id: 'guild', type: 'safe', stages: ['kakedashi', 'chuken'], text: 'ギルドの依頼を地道にこなす', effects: { level: 4, gold: 50, hp: -3 } },
      { id: 'party', type: 'safe', stages: ['kakedashi'], text: '同じくらいの実力の仲間とパーティを組む', cond: (s) => !s.flags.party, effects: { party: 12, flags: { party: true } } },
      { id: 'chokin', type: 'safe', stages: ['kakedashi', 'chuken'], text: '稼ぎの半分をギルド銀行に預ける', effects: [{ count: { save: 1 } }, (s) => { s.flags.earn += 0.08; }] },
      { id: 'dungeon', type: 'risk', stages: ['kakedashi', 'chuken'], text: '未踏破ダンジョンの最深部に挑む',
        outcomes: [
          { chance: (s) => 0.25 + s.stats.level / 120, good: true, text: '最深部で伝説級の宝箱を発見', effects: { gold: 800, level: 8, count: { dungeon: 1 } } },
          { chance: 0.5, good: false, text: '宝箱がミミックだった。命からがら逃げ帰った', effects: { hp: -18, count: { mimic: 1 } } },
        ] },
      { id: 'kenja', type: 'risk', stages: ['kakedashi', 'chuken'], text: '山奥の大賢者に弟子入りを頼み込む',
        outcomes: [
          { chance: (s) => 0.3 + s.stats.magic / 200, good: true, text: '3日間土下座して弟子入り成功。地獄の修行が始まった', effects: { magic: 20, hp: -10, flags: { deshi: true } } },
          { chance: 0.6, good: false, text: '大賢者はただの頑固なおじいさんだった', effects: { hp: -6, magic: 2 } },
        ] },
      { id: 'kakekin', type: 'risk', stages: ['kakedashi', 'chuken', 'bunki'], text: '闘技場の賭けに全財産を張る', cond: (s) => s.stats.gold > 50,
        outcomes: [
          { chance: 0.35, good: true, text: '大穴の魔物が勝った。財産が2倍に', effects: [{ count: { betWin: 1 } }, (s) => { s.stats.gold *= 2; }] },
          { chance: 0.65, good: false, text: '本命が普通に勝った。財産が半分に', effects: [{ count: { betLose: 1 }, hp: -6 }, (s) => { s.stats.gold *= 0.5; }] },
        ] },
      { id: 'kokuhaku', type: 'fun', stages: ['kakedashi', 'chuken'], text: 'ギルドの受付さんに告白する', cond: (s) => !s.flags.married,
        outcomes: [
          { chance: 0.35, good: true, text: 'まさかのOK。翌年、村で結婚式を挙げた', effects: { hp: 12, gold: -100, flags: { married: true } } },
          { chance: 0.65, good: false, text: '「冒険者さんとはちょっと…」と笑顔で断られた', effects: { hp: -5, party: 2 } },
        ] },
      { id: 'onsen', type: 'fun', stages: ['kakedashi', 'chuken', 'bunki'], text: '温泉の湧く村で長めの休暇をとる', effects: { hp: 18, gold: -40, count: { onsen: 1 } } },
      { id: 'bard', type: 'fun', stages: ['kakedashi', 'chuken'], text: '吟遊詩人になって酒場を回る', effects: { party: 8, gold: 20, level: -1, count: { bard: 1 } } },

      // 中堅期
      { id: 'shoukaku', type: 'safe', stages: ['chuken'], text: 'ギルドのランク昇格試験を受ける', cond: (s) => !s.flags.rankA,
        outcomes: [
          { chance: (s) => 0.4 + s.stats.level / 150, good: true, text: 'Aランクに昇格。ギルドカードが金色になった', effects: { level: 6, gold: 100, flags: { rankA: true }, count: { promo: 1 } } },
          { chance: 0.4, good: false, text: '試験官が強すぎた。来年また挑戦', effects: { hp: -6 } },
        ] },
      { id: 'mise', type: 'safe', stages: ['chuken', 'bunki'], text: '前世の料理で食堂を開く', cond: (s) => !s.flags.shop && s.stats.gold > 300,
        outcomes: [
          { chance: (s) => (has(s, 'cook') ? 0.8 : 0.45), good: true, text: '「マヨネーズ」という未知の調味料で行列店に', effects: { gold: -300, hp: 6, flags: { shop: true, cookCheat: true }, count: { shop: 1 } } },
          { chance: 0.4, good: false, text: '素材が違いすぎて、前世の味が再現できなかった', effects: { gold: -300, hp: -6 } },
        ] },
      { id: 'kouhai', type: 'safe', stages: ['chuken', 'bunki'], text: '駆け出しの冒険者たちを鍛える', effects: { party: 10, level: 2, hp: 2, count: { mentor: 1 } } },
      { id: 'dragon', type: 'risk', stages: ['chuken', 'bunki'], text: '国を荒らすドラゴンの討伐隊に加わる',
        outcomes: [
          { chance: (s) => 0.2 + (s.stats.level + s.stats.magic) / 300, good: true, text: 'とどめの一撃を決めた。竜殺しの名が国中に広まった', effects: { level: 12, gold: 1500, party: 10, flags: { dragon: true } } },
          { chance: 0.55, good: false, text: 'ブレス一発で装備が全部溶けた', effects: { hp: -20, gold: -200 } },
        ] },
      { id: 'zamaa', type: 'risk', stages: ['chuken', 'bunki'], text: '自分を追放した元パーティを見返しに行く', cond: (s) => s.flags.exiled,
        outcomes: [
          { chance: (s) => 0.3 + s.stats.level / 120, good: true, text: '「戻ってきてくれ」と頭を下げられた。丁重にお断りした', effects: { hp: 15, party: 6, count: { zamaa: 1 } } },
          { chance: 0.5, good: false, text: '元パーティは普通に順調だった。気まずい', effects: { hp: -8 } },
        ] },
      { id: 'kizoku', type: 'risk', stages: ['chuken', 'bunki'], text: '功績を武器に貴族の爵位を狙う', cond: (s) => !s.flags.noble && s.stats.party >= 30,
        outcomes: [
          { chance: (s) => 0.2 + s.stats.party / 200, good: true, text: '辺境の男爵に叙された。領地の経営は前世の知識で', effects: { gold: 300, flags: { noble: true }, count: { promo: 1 } } },
          { chance: 0.6, good: false, text: '社交界の作法がわからず、晩餐会で大恥をかいた', effects: { hp: -12, party: -5 } },
        ] },
      { id: 'black', type: 'risk', stages: ['kakedashi', 'chuken', 'bunki'], text: '報酬が破格の怪しいギルドに移籍する', count: { move: 1 },
        outcomes: [
          { chance: 0.4, good: true, text: '本当に破格だった。ただし休みもなかった', effects: { gold: 400, hp: -10, flags: { blackGuild: true } } },
          { chance: 0.6, good: false, text: '報酬は「やりがい」で払われた', effects: { hp: -15, flags: { blackGuild: true }, count: { hard: 1 } } },
        ] },
      { id: 'tsuri', type: 'fun', stages: ['chuken', 'bunki', 'banen'], text: '釣りと家庭菜園にハマる', effects: { hp: 15, level: -1, flags: { slowHobby: true }, count: { slow: 1 } } },
      { id: 'kazoku', type: 'fun', stages: ['chuken', 'bunki'], text: '家族との時間を最優先にする', cond: (s) => s.flags.married, effects: { hp: 16, gold: -30, count: { family: 1 } } },
      { id: 'hoshi', type: 'fun', stages: ['chuken', 'bunki', 'banen'], text: '夜空の星座に前世の星座の名前をつけて回る', effects: { hp: 8, magic: 3, count: { zensei: 1 } } },

      // 分岐期
      { id: 'yuusha', type: 'safe', stages: ['bunki'], text: '王の依頼で勇者パーティのリーダーになる', cond: (s) => !s.flags.hero && s.stats.level >= 40,
        effects: { party: 15, gold: 300, hp: -10, flags: { hero: true }, count: { promo: 1 } } },
      { id: 'guildmaster', type: 'safe', stages: ['bunki'], text: 'ギルドマスターに就任する', cond: (s) => !s.flags.guildMaster && s.stats.party >= 35,
        effects: { party: 8, hp: -6, flags: { guildMaster: true }, count: { promo: 1 } } },
      { id: 'kyuutei', type: 'safe', stages: ['bunki'], text: '宮廷魔導師の試験を受ける', cond: (s) => !s.flags.courtMage && s.stats.magic >= 45,
        outcomes: [
          { chance: (s) => 0.35 + s.stats.magic / 200, good: true, text: '宮廷魔導師に任命された。ローブが無駄に豪華', effects: { flags: { courtMage: true }, magic: 8, count: { promo: 1 } } },
          { chance: 0.5, good: false, text: '試験中に魔法が暴発し、試験会場が半壊した', effects: { hp: -8, gold: -150 } },
        ] },
      { id: 'maou', type: 'risk', stages: ['bunki', 'banen'], text: '魔王城に乗り込む', cond: (s) => s.stats.level >= 50,
        outcomes: [
          { chance: (s) => 0.15 + (s.stats.level + s.stats.party) / 400 + (s.flags.hero ? 0.15 : 0), good: true, text: '激闘の末、魔王を討ち果たした。世界に平和が戻った', effects: { level: 15, gold: 3000, flags: { maouDown: true } } },
          { chance: 0.25, good: true, text: '話してみたら魔王も苦労人だった。和平を結んだ', effects: { party: 20, flags: { maouPeace: true } } },
          { chance: 0.5, good: false, text: '四天王の1人目で撤退した', effects: { hp: -20 } },
        ] },
      { id: 'shoukai', type: 'risk', stages: ['bunki'], text: '冒険者をやめて商会を立ち上げる', cond: (s) => !s.flags.merchant,
        outcomes: [
          { chance: (s) => 0.15 + (s.stats.party + (has(s, 'kantei') ? 40 : 0)) / 300, good: true, text: '大陸中に支店を持つ大商会に育った', effects: [{ flags: { merchant: true, merchantSuccess: true } }, (s) => { s.flags.earn += 1; s.stats.gold += 1000; }] },
          { chance: 0.6, good: false, text: '仕入れた魔石が全部偽物だった', effects: [{ flags: { merchant: true }, hp: -15 }, (s) => { s.stats.gold *= 0.4; }] },
        ] },
      { id: 'tabi', type: 'fun', stages: ['bunki', 'banen'], text: '大陸の果てを目指して一人旅に出る', effects: { hp: 12, gold: -80, level: 3, count: { travel: 1 } } },
      { id: 'inaka', type: 'fun', stages: ['bunki', 'banen'], text: '生まれた村に帰って村長を手伝う', cond: (s) => !s.flags.home, effects: { hp: 15, party: 5, flags: { home: true } } },

      // 晩年
      { id: 'odayaka', type: 'safe', stages: ['banen'], text: '若い冒険者に装備を譲って穏やかに過ごす', effects: { hp: 10, party: 4 } },
      { id: 'jiden', type: 'safe', stages: ['banen'], text: '自分の冒険を本にまとめる', effects: { gold: 150, party: 3, count: { book: 1 } } },
      { id: 'saigo', type: 'risk', stages: ['banen'], text: '最後の大冒険として伝説の島を目指す',
        outcomes: [
          { chance: (s) => 0.25 + s.stats.level / 200, good: true, text: '伝説の島は実在した。地図に自分の名前がついた', effects: { gold: 1200, level: 5, flags: { legendIsland: true } } },
          { chance: 0.6, good: false, text: '船酔いで3日で引き返した', effects: { hp: -10 } },
        ] },
      { id: 'kaeru', type: 'risk', stages: ['banen'], text: '元の世界に帰る魔法を研究する', cond: (s) => s.stats.magic >= 50,
        outcomes: [
          { chance: 0.15, good: true, text: '一瞬だけ前世の街が見えた。…やっぱりこっちの世界が好きだ', effects: { magic: 10, hp: 10, flags: { glimpse: true } } },
          { chance: 0.85, good: false, text: '研究室が3回爆発した', effects: { hp: -8, gold: -100 } },
        ] },
      { id: 'mago', type: 'fun', stages: ['banen'], text: '孫に冒険の話を盛って聞かせる', effects: { hp: 18 } },
      { id: 'cafe', type: 'fun', stages: ['banen'], text: '引退後のために小さな喫茶店を準備する', cond: (s) => !s.flags.cafe, effects: { hp: 10, gold: -150, flags: { cafe: true } } },
    ],

    // ---------- イベント ----------
    events: [
      { id: 'e_slime', title: 'スライムの群れ', weight: 9, text: '街道でスライムの群れに囲まれた。地味に痛い', effects: { hp: -4, level: 1 } },
      { id: 'e_status', title: 'ステータス画面', weight: 7, text: '「ステータスオープン」と言ってみたら、本当に開いた', effects: { magic: 3 } },
      { id: 'e_ryouri', title: '前世の料理', weight: 6, text: '前世で作っていた唐揚げを再現したら、村中の人が集まった', effects: { party: 6, gold: 40, count: { cook: 1 } } },
      { id: 'e_mofu', title: 'もふもふ', weight: 5, text: '森で傷ついた白い狼を手当てしたら、ついてくるようになった', effects: { hp: 8, party: 4, count: { pet: 1 } } },
      { id: 'e_kizoku', title: '貴族に絡まれた', weight: 7,
        outcomes: [
          { chance: 0.5, text: 'わがまま貴族に決闘を申し込まれ、うっかり勝ってしまった', effects: { level: 3, party: -3 } },
          { chance: 0.5, text: '平謝りでなんとかやり過ごした。前世の営業スキルが光った', effects: { hp: -3 } },
        ] },
      { id: 'e_sakaba', title: '酒場のケンカ', weight: 7, text: '酒場のケンカを止めたら、なぜか全員と友達になった', effects: { party: 6, gold: -15 } },
      { id: 'e_shousho', title: '王都からの手紙', weight: 6, text: '王都の学者から「あなたの論文を読んだ」と手紙が来た', effects: { magic: 4, party: 3 } },
      { id: 'e_kaze', title: '異世界の風邪', weight: 6, text: '異世界の風邪は治癒魔法で一瞬で治った。前世より便利', effects: { hp: 3 } },
      { id: 'e_zeikin', title: '税の取り立て', weight: 7, text: '領主が税を上げた。異世界でも税からは逃げられない', effects: { gold: -60 } },
      { id: 'e_bonus', title: '討伐報酬', weight: 8, text: '依頼主が太っ腹で、報酬に金貨を上乗せしてくれた', effects: { gold: 80, hp: 2 } },
      { id: 'e_kaigi', title: '王城の会議', stages: ['chuken', 'bunki', 'banen'], weight: 6, text: '王城の会議に呼ばれた。前世の会議と同じくらい長かった', effects: { hp: -6, party: 3 } },
      { id: 'e_hatake', title: '畑の改革', weight: 6, text: '前世の知識で村の畑を改良したら、収穫が倍になった', effects: { party: 5, gold: 30, count: { zensei: 1 } } },
      { id: 'e_namae', title: '二つ名', weight: 6, text: '知らないうちに恥ずかしい二つ名がついていた', effects: { party: 4, hp: -2 } },
      { id: 'e_kenka', title: '仲間割れ', weight: 6, cond: (s) => s.stats.party > 10, text: '報酬の分け方でパーティがもめた', effects: { party: -6, hp: -4 } },
      { id: 'e_mimic', title: '宝箱', weight: 7,
        outcomes: [
          { chance: 0.5, text: '道ばたの宝箱に金貨が詰まっていた', effects: { gold: 120 } },
          { chance: 0.5, text: '道ばたの宝箱はミミックだった（2回目）', effects: { hp: -8, count: { mimic: 1 } } },
        ] },
      { id: 'e_kanteishi', title: '鑑定', weight: 6, text: '露店で買った古い指輪が、実は魔法の指輪だった', effects: [{ magic: 4 }, (s) => { s.stats.gold += has(s, 'kantei') ? 300 : 60; }] },
      { id: 'e_matsuri', title: '王都の祭り', weight: 6, text: '王都の建国祭で屋台を回った。焼きトウモロコシの味は世界共通', effects: { hp: 6, gold: -20 } },
      { id: 'e_kouhai', title: '後輩のあこがれ', stages: ['chuken', 'bunki'], weight: 6, text: '駆け出しの冒険者に「あなたみたいになりたい」と言われた', effects: { hp: 8, party: 2 } },
      { id: 'e_yuusha', title: '本物の勇者', weight: 5, text: '本物の勇者に会った。思ったより普通の若者だった', effects: { party: 3 } },
      { id: 'e_meikyu', title: '迷子', weight: 6, text: 'ダンジョンで3日迷子になった。方向音痴は転生しても治らない', effects: { hp: -6, level: 2 } },
      { id: 'e_shokuji', title: '異世界グルメ', weight: 6, text: '名物の魔物料理が想像の100倍おいしかった', effects: { hp: 6 } },
      { id: 'e_karou', title: '指名依頼ラッシュ', weight: 6, text: '指名依頼が殺到して、半年休みがなかった', effects: { hp: -12, gold: 150, count: { hard: 1 } } },
      { id: 'e_tenki', title: '大嵐', weight: 5, text: '大嵐で街道が通れず、宿で1ヶ月足止めされた', effects: { gold: -40, hp: 4 } },
      { id: 'e_deai', title: '運命の出会い', weight: 4, once: true, cond: (s) => !s.flags.married && s.age < 45, text: '依頼で助けた相手と意気投合し、結婚した', effects: { flags: { married: true }, hp: 10, gold: -60 } },
      { id: 'e_kodomo', title: '子どもが生まれた', weight: 6, once: true, cond: (s) => s.flags.married && s.age < 45, text: '子どもが生まれた。もう魔法で光る積み木を作っている', effects: { flags: { child: true }, hp: 10 } },
      { id: 'e_ryousei', title: '領地の悩み', weight: 5, cond: (s) => s.flags.noble, text: '領地で麦が不作。領民のために私財を出した', effects: { gold: -200, party: 6 } },
      { id: 'e_mise', title: '食堂が雑誌に', weight: 6, cond: (s) => s.flags.shop, text: '食堂が王都の情報誌に載り、遠くから客が来るようになった', effects: { gold: 200 } },
      { id: 'e_sasoi', title: 'ギルドの勧誘', stages: ['kakedashi', 'chuken', 'bunki'], weight: 4, text: '隣国の大ギルドから破格の条件で誘われた', effects: { gold: 250, count: { move: 1 } } },

      // 神イベント
      { id: 'g_fenrir', title: '伝説の神獣が懐いた', rarity: 'god', weight: 0.5, once: true, text: '伝説の神獣が「主」と呼んでついてきた。移動がとても楽になった', effects: { level: 15, party: 15, count: { pet: 1 } } },
      { id: 'g_megami', title: '女神の再降臨', rarity: 'god', weight: 0.5, once: true, text: '転生させてくれた女神が「渡し忘れた」と特典を追加してきた', effects: { magic: 30, level: 10 } },
      { id: 'g_kouzan', title: '裏山がミスリル鉱山', rarity: 'god', weight: 0.5, once: true, text: '家の裏山からミスリルが出た', effects: { gold: 6000 } },
      { id: 'g_seijo', title: '聖女の加護', rarity: 'god', weight: 0.4, once: true, text: '聖女に命を救われ、一生分の加護を授かった', effects: { hp: 40, party: 10 } },
      { id: 'g_ouke', title: '実は王家の血筋', rarity: 'god', weight: 0.4, once: true, stages: ['kakedashi', 'chuken', 'bunki'], text: '育ての親の遺品から、王家の血筋の証が出てきた', effects: { gold: 3000, flags: { noble: true }, party: 10 } },

      // 最悪イベント
      { id: 'w_noroi', title: '呪いの装備', rarity: 'worst', weight: 1.5, once: true, text: 'かっこいい兜をかぶったら、外れなくなった', effects: { hp: -15, party: -5 } },
      { id: 'w_uragiri', title: '仲間の裏切り', rarity: 'worst', weight: 1.4, cond: (s) => s.stats.gold > 100, text: '信じていた仲間がパーティの財布を持って消えた', effects: [{ party: -10, hp: -8 }, (s) => { s.stats.gold *= 0.6; }] },
      { id: 'w_level', title: 'レベルドレイン', rarity: 'worst', weight: 1.2, once: true, text: '亡霊の魔物にレベルを吸われた', effects: { level: -10, hp: -6 } },
      { id: 'w_hanzai', title: 'ぬれぎぬ', rarity: 'worst', weight: 1.2, once: true, text: '身に覚えのない罪で、1年間牢屋に入れられた', effects: { hp: -12, gold: -200, party: -6 } },
      { id: 'w_maou', title: '魔王軍の襲来', rarity: 'worst', weight: 1.2, once: true, stages: ['chuken', 'bunki', 'banen'], text: '魔王軍が街を襲い、家も店も焼けた', effects: [{ hp: -15 }, (s) => { s.stats.gold *= 0.5; s.flags.shop = false; }] },
    ],

    // ---------- エンディング（上から順に判定） ----------
    endings: [
      { id: 'retired', name: '冒険者を降りた', cond: (s) => s.flags.retired, text: (s) => Math.floor(s.age) + '歳で冒険者を引退した。生きているだけで丸もうけ。次の転生はきっと違う。' },
      { id: 'maoudown', name: '魔王を倒した英雄', cond: (s) => s.flags.maouDown, text: '魔王を討ち果たし、世界を救った。王都の広場に銅像が立った（あまり似ていない）。' },
      { id: 'maoupeace', name: '魔王と茶飲み友達', cond: (s) => s.flags.maouPeace, text: '戦うかわりに話し合った。今では月に一度、魔王とお茶をしている。' },
      { id: 'slowyoung', name: '早めのスローライフ', cond: (s) => s.flags.fired && s.flags.fireAge <= 40, text: (s) => s.flags.fireAge + '歳で剣を置いた。辺境で畑を耕し、もふもふと昼寝をする毎日。' },
      { id: 'slow', name: 'ゆるっとスローライフ', cond: (s) => s.flags.fired, text: (s) => s.flags.fireAge + '歳、冒険の蓄えで辺境に小さな家を建てた。' },
      { id: 'merchant', name: '大陸一の大商人', cond: (s) => s.flags.merchantSuccess, text: '剣より算盤。大陸中に商会の看板が並んだ。' },
      { id: 'noble', name: '成り上がり領主', cond: (s) => s.flags.noble, text: '村人Aから領主へ。前世の知識で領地は大いに栄えた。' },
      { id: 'courtmage', name: '宮廷魔導師', cond: (s) => s.flags.courtMage, text: '王国の魔法を背負う宮廷魔導師に。弟子が百人を超えた。' },
      { id: 'guildmaster', name: '頼れるギルドマスター', cond: (s) => s.flags.guildMaster, text: 'ギルドマスターとして、駆け出しの冒険者たちの面倒を見続けた。' },
      { id: 'cafe', name: '冒険者喫茶のマスター', cond: (s) => s.flags.cafe, text: '引退後に開いた喫茶店は、冒険者たちのたまり場になった。' },
      { id: 'murabito', name: '村人Aのまま、幸せに', cond: () => true, text: '大きな冒険はなかったけれど、村のみんなに愛されて60歳を迎えた。' },
    ],

    score: function (s) {
      const st = s.stats;
      let p = st.level * 1.2 + Math.max(0, st.gold) / 120 + st.party / 3 + st.hp / 4;
      if (s.flags.fired) p += (58 - s.flags.fireAge) * 1.5;
      if (s.flags.maouDown || s.flags.maouPeace) p += 25;
      if (s.flags.noble || s.flags.merchantSuccess || s.flags.courtMage) p += 10;
      return Math.round(p);
    },
    ranks: [
      { name: 'S', min: 298, comment: '吟遊詩人が百年歌い継ぐ伝説の転生者' },
      { name: 'A', min: 231, comment: 'かなり当たりの転生。女神も満足' },
      { name: 'B', min: 183, comment: '堅実で悪くない異世界ライフ' },
      { name: 'C', min: 165, comment: 'ふつうの冒険者人生。それが一番むずかしい' },
      { name: 'D', min: 143, comment: '苦労は多かったけど、ネタは多い' },
      { name: 'F', min: -9999, comment: '転生特典はたぶん使い忘れた' },
    ],

    // ---------- 称号 ----------
    titles: [
      { id: 'tsuihou', name: '追放からの成り上がり', cond: (s) => s.flags.exiled && (s.flags.noble || s.flags.maouDown || s.flags.guildMaster || s.flags.merchantSuccess) },
      { id: 'zamaa', name: '見返し完了', cond: (s) => c(s, 'zamaa') >= 1 },
      { id: 'mimic', name: 'ミミックに好かれる人', cond: (s) => c(s, 'mimic') >= 2 },
      { id: 'mofumofu', name: 'もふもふ使い', cond: (s) => c(s, 'pet') >= 2 },
      { id: 'zensei', name: '前世の知識で無双', cond: (s) => c(s, 'zensei') >= 3 },
      { id: 'cook', name: '異世界の料理人', cond: (s) => s.flags.cookCheat || c(s, 'cook') >= 2 },
      { id: 'dragon', name: '竜殺し', cond: (s) => s.flags.dragon },
      { id: 'yakusou', name: '薬草採取のプロ', cond: (s) => c(s, 'yakusou') >= 3 },
      { id: 'onsen', name: '温泉めぐりの達人', cond: (s) => c(s, 'onsen') >= 3 },
      { id: 'gambler', name: '闘技場の常連', cond: (s) => c(s, 'betWin') + c(s, 'betLose') >= 3 },
      { id: 'hard', name: '異世界でも社畜', cond: (s) => c(s, 'hard') >= 3 },
      { id: 'unonly', name: '主人公補正で生きてきた', cond: (s) => c(s, 'god') >= 2 },
      { id: 'level99', name: 'レベルカンスト', cond: (s) => s.stats.level >= 99 },
      { id: 'okane', name: '万G長者', cond: (s) => s.stats.gold >= 10000 },
      { id: 'heimin', name: '金持ちの村人A', cond: (s) => s.stats.gold >= 5000 && c(s, 'promo') === 0 },
      { id: 'mentor', name: 'みんなの師匠', cond: (s) => c(s, 'mentor') >= 2 },
      { id: 'tabibito', name: '大陸の旅人', cond: (s) => c(s, 'travel') >= 2 },
      { id: 'family', name: '家族がいちばん', cond: (s) => c(s, 'family') >= 2 },
      { id: 'jimi', name: '大器晩成', cond: (s) => s.flags.jimiAwake },
      { id: 'glimpse', name: '元の世界をのぞいた人', cond: (s) => s.flags.glimpse },
      { id: 'bard', name: '酒場の歌うたい', cond: (s) => c(s, 'bard') >= 2 },
      { id: 'futsuu', name: 'ザ・普通の転生者', fallback: true, cond: () => true },
    ],

    // エンディングに出す3つの数字
    summary: function (s, forCard) {
      return [
        ['最終レベル', 'Lv.' + Math.round(s.stats.level)],
        s.flags.fired ? ['スローライフ', s.flags.fireAge + '歳から'] : ['所持金', g(s.stats.gold)],
        ['仲間', Math.round(s.stats.party) + '人'],
      ];
    },

    shareText: function (s, eng) {
      const e = s.ending;
      const best = e.bestTitle ? this.titles.find((t) => t.id === e.bestTitle) : null;
      const rate = best ? eng.titleRate(best.id) : null;
      const lines = ['私の異世界人生は「' + e.name + '」（ランク' + e.rank + '）でした'];
      lines.push('Lv.' + Math.round(s.stats.level) + (s.flags.fired ? ' / ' + s.flags.fireAge + '歳でスローライフ' : ' / 所持金 ' + g(s.stats.gold)));
      if (best) lines.push('称号：' + best.name + (rate != null ? '（' + rate + '%）' : ''));
      lines.push('');
      lines.push('#' + this.hashtag);
      return lines.join('\n');
    },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = SC;
  else root.SCENARIO = SC;
})(typeof window !== 'undefined' ? window : globalThis);
