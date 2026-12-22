/* 芸人スロット（売れたい!! 芸人スロット）の中身
 * 仕様：プロジェクト「ゲーム」の 芸人スロット/仕様書.md
 */
(function (root) {
  'use strict';

  const NAMES = ['ネタ', '間', 'ワード', 'フリートーク', 'リアクション', 'メンタル'];

  // コンビ名ジェネレーター（前半 + 後半。実在のコンビ名と重なったら作り直す）
  const HEAD = ['真夜中', 'サンシャイン', 'からあげ', '月曜日', '三丁目', 'ねこぜ', '満月', '終電', '回転', '大盛り', '冷やし', '四畳半',
    '午前二時', '赤信号', '放課後', '雨上がり', '二度寝', '本日', 'ちくわ', '銀河', '昭和', '団地', '寿司', 'ハイパー', 'ミラクル',
    'ギリギリ', '再配達', '居残り', '入道雲', 'たまご', '電話帳', '自転車', '半額', '炊きたて', '超特急', '月刊', '裏口', '常連', 'ネオン', 'もぐら'];
  const TAIL = ['ボルト', '係長', 'クラブ', 'ブラザーズ', 'ロケット', 'パレード', '商店', '定食', 'ジャンボ', 'ステーション', 'マシーン',
    'ジャンクション', 'カルテット', '観光', 'ホームラン', 'レコード', 'ランチ', 'モーニング', 'ラジオ', 'フェスティバル', '温泉', '探偵団',
    'エクスプレス', 'シアター', 'ヒーローズ', 'ダイナマイト', 'カーニバル', 'ハイウェイ', 'ドリーム', 'サーカス'];
  const NG = []; // 実在のコンビ名と重なる組み合わせが見つかったらここに足す
  function combiName(rng) {
    for (let i = 0; i < 20; i++) {
      const n = HEAD[Math.floor(rng() * HEAD.length)] + TAIL[Math.floor(rng() * TAIL.length)];
      if (NG.indexOf(n) < 0 && n.length <= 11) return n;
    }
    return '真夜中ボルト';
  }
  const NETA = ['コンビニの店長', '引っ越し業者', '初めての歯医者', '結婚式のスピーチ', '迷子センター', '面接官', 'タクシー運転手', '回転寿司',
    '美容院', '修学旅行', 'お化け屋敷', '自動ドア', '駅員', '社長の息子', '天気予報', '道案内', '料理番組', '謝罪会見', '野球の監督', '新幹線の車掌',
    '宝くじ売り場', '忍者', '昔話', '健康診断', 'カーナビ', '動物園の飼育員', '合コン', '授業参観', '探偵', '銭湯'];

  // ---------- 活動カード（毎ターン「人気・芸・勝負」から1枚ずつ） ----------
  // mul：人気ptの伸びの倍率 / gains：能力pt / hit：当たる確率（外れると miss 倍）
  const ACTS = {
    live: { icon: '🎤', label: 'ライブに出る', text: '人気がしっかり伸びる', tag: '人気◎', mul: 1.25, gains: [0, 0, 0, 0, 0, 0] },
    eigyo: { icon: '🚐', label: '営業で全国へ', text: 'リアクション+2', tag: '人気○', mul: 1.1, gains: [0, 0, 0, 0, 2, 0] },
    radio: { icon: '📻', label: 'ラジオに出る', text: 'フリートーク+2', tag: '人気○', mul: 1.1, gains: [0, 0, 0, 2, 0, 0] },
    neta: { icon: '📓', label: 'ネタを練る', text: 'ネタ+4、ワード+1', tag: '芸◎ 人気△', mul: 0.75, gains: [4, 0, 1, 0, 0, 0] },
    keiko: { icon: '👥', label: '相方と稽古', text: '間+4、メンタル+1', tag: '芸◎ 人気△', mul: 0.75, gains: [0, 4, 0, 0, 0, 1] },
    ogiri: { icon: '💡', label: '大喜利修業', text: 'ワード+4、トーク+1', tag: '芸◎ 人気△', mul: 0.75, gains: [0, 0, 4, 1, 0, 0] },
    shinneta: { icon: '🎲', label: '新ネタで勝負', text: '五分五分。当たれば倍増', tag: '成功50%', mul: 2.1, miss: 0.3, hit: 0.5, gains: [1, 0, 0, 0, 0, 0], ok: '新ネタが大当たり！', ng: '新ネタは不発…' },
    audition: { icon: '📺', label: '番組オーディション', text: '受かれば一気に人気者', tag: '成功30%', mul: 2.8, miss: 0.5, hit: 0.3, gains: [0, 0, 0, 0, 1, 0], ok: 'オーディション合格！', ng: 'オーディション落選…' },
  };
  const SLOTS = [['live', 'live', 'eigyo', 'radio'], ['neta', 'keiko', 'ogiri'], ['shinneta', 'shinneta', 'audition']];
  function mix(a, b) { // 種から決まる0〜1
    let h = (Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 1, 1597334677)) >>> 0;
    h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }

  // ---------- 突発イベント（1プレイで同じものは出ない） ----------
  // win / lose：人気ptの増減。lose がある選択肢は risk の確率で失敗する。gains は×3前の値
  const BUZZ_MIN = 170;
  const G0 = [0, 0, 0, 0, 0, 0];
  const bet = (label, text, p, win, lose, ok, ng, gains) => ({ label: label, text: '成功率' + Math.round(p * 100) + '%。' + text + '（成功 人気+' + win + ' / 失敗 ' + lose + '）', gains: gains || G0, effect: 'pt:' + win + ':' + lose, risk: { chance: 1 - p, success: ok, failure: ng, fallback: G0 } });
  const sure = (label, text, pt, gains, note) => ({ label: label, text: text, gains: gains, effect: 'pt:' + pt + ':' + pt, risk: { chance: 0, success: note, failure: note } });
  const SURPRISES = [
    { id: 'daiyaku', title: '特番の代役、本番3時間後', text: '先輩が高熱でダウン。「誰でもいいから来てくれ！」とスタッフから電話が。', choices: [
      bet('代役で飛び込む', '台本は今から覚える', 0.6, 130, -60, '堂々の代役デビュー。「あの若手、誰？」と話題に。', '名前を間違えて紹介されたまま終わった。'),
      sure('同期に譲る', 'フリートーク+6、メンタル+3', 0, [0, 0, 0, 2, 0, 1], '同期に一生分の貸しができた。') ] },
    { id: 'enjo', title: '何気ない投稿が炎上', text: '朝起きたら、通知が9,999件。昨夜の「焼きそばにソースはいらない」がまずかった。', choices: [
      bet('ネタにして返す', '火に油か、笑いか', 0.5, 150, -110, '「ソース謝罪漫才」が大ウケ。鎮火どころか拡散。', '余計に燃えた。ソース派を敵に回した。'),
      sure('すぐに謝る', '人気−30、メンタル+9', -30, [0, 0, 0, 0, 0, 3], '丁寧に謝って鎮火。心が少し強くなった。') ] },
    { id: 'chikoku', title: '相方が来ない', text: '出番まであと1分。相方から「電車の中で寝て、今、終点」と連絡が。', choices: [
      bet('一人で舞台に出る', '二人分しゃべる', 0.5, 90, -50, '一人二役の漫才が伝説になった。', '沈黙の4分間だった。', [0, 0, 0, 1, 0, 0]),
      sure('出番を最後に回してもらう', '人気−15、間+9', -15, [0, 3, 0, 0, 0, 0], '息を切らした相方と、奇跡的に間が合った。') ] },
    { id: 'tobu', title: 'ネタが飛んだ！', text: '客席の視線が刺さる。次の言葉が、何ひとつ出てこない。', choices: [
      bet('アドリブで押し切る', '勢いだけが頼り', 0.55, 100, -70, 'アドリブのほうがウケた。台本って何だろう。', '相方も一緒に飛んだ。'),
      sure('正直に「飛びました」と言う', 'フリートーク+6、メンタル+6', 0, [0, 0, 0, 2, 0, 2], '客席から温かい拍手。素直さも芸のうち。') ] },
    { id: 'oomono', title: '客席に大物プロデューサー', text: '最前列でサングラスの男が腕を組んでいる。出番はもう次だ。', choices: [
      bet('封印していた勝負ネタをやる', '一世一代の賭け', 0.45, 170, -70, 'サングラスがずれるほど笑っていた。', 'ただの近所のおじさんだった。しかも寝ていた。'),
      sure('いつものネタをきっちりやる', '人気+30、間+6', 30, [0, 2, 0, 0, 0, 0], '「安定感あるね」と名刺をもらった。') ] },
    { id: 'mic', title: 'マイクが切れた', text: 'ネタの一番いいところで音が消えた。直るまで3分かかるらしい。', choices: [
      bet('客席に降りて生声でやる', '後ろの席まで届くか', 0.65, 80, -40, '客席と一体に。今日一番の拍手だった。', '最前列の人にしか聞こえなかった。'),
      sure('動きだけのネタに切り替える', 'リアクション+9', 0, [0, 0, 0, 0, 3, 0], '無言の3分間で、新しい武器を見つけた。') ] },
    { id: 'kaburi', title: '同期とネタがかぶった', text: '一つ前の出番の同期が、まったく同じ「歯医者」のネタを始めた。', choices: [
      bet('あえて同じネタをぶつける', '上書きできるか', 0.5, 110, -60, '「本家はこっちだ」と客席が沸いた。', '「さっきも聞いた」と聞こえた。'),
      sure('5分で設定を作り替える', 'ネタ+6、ワード+6', 0, [2, 0, 2, 0, 0, 0], '歯医者が3秒で宇宙船になった。追い込まれると書ける。') ] },
    { id: 'roke', title: '明日から無人島ロケ', text: 'マネージャーが笑顔で言う。「パスポートはいらないよ。帰りの船も未定だけど」', choices: [
      bet('行く！', '体を張って爪あとを残す', 0.6, 120, -40, '魚と会話する姿が放送され、街で声をかけられた。', '全カットされた。でも火は起こせるようになった。', [0, 0, 0, 0, 1, 0]),
      sure('断って稽古する', '間+6、ネタ+6', 0, [2, 2, 0, 0, 0, 0], 'その週、無人島には台風が来た。') ] },
    { id: 'letter', title: '1通のファンレター', text: '「二人の漫才を見て、久しぶりに笑えました」。差出人は、いつも後ろの席にいる人だった。', choices: [
      sure('壁に貼って毎日読む', 'メンタル+12', 0, [0, 0, 0, 0, 0, 4], 'この1通で、あと5年は続けられる。'),
      sure('舞台でお礼を言う', '人気+50、フリートーク+3', 50, [0, 0, 0, 1, 0, 0], '客席の後ろのほうで、誰かが手を振っていた。') ] },
    { id: 'gag', title: '一発ギャグが子どもに大流行', text: '楽屋で適当にやった「ぷりんの舞」が、全国の小学校で禁止された。', choices: [
      sure('とことん乗っかる', '人気+120。ほかの成長はなし', 120, G0, '1日200回踊った。もう夢でも踊っている。'),
      sure('封印して漫才で勝負', 'ネタ+9、ワード+6', 0, [3, 0, 2, 0, 0, 0], '「ぷりん」を超える漫才を作ると決めた。') ] },
    { id: 'bento', title: '楽屋の弁当が2つしかない', text: '先輩が1人、自分たちが2人。大先輩がじっと弁当を見ている。', choices: [
      bet('「じゃんけんしましょう」と言う', '先輩の機嫌しだい', 0.6, 90, -50, '先輩が大爆笑。「お前ら、おもろいな」と番組に呼ばれた。', '勝ってしまった。空気が凍った。'),
      sure('2つとも差し出す', 'メンタル+6、フリートーク+3', 0, [0, 0, 0, 1, 0, 2], '空腹のまま舞台へ。先輩は名前を覚えてくれた。') ] },
    { id: 'scout', title: '知らない番号からの着信', text: '「CMに出ませんか。衣装は、大きなネギです」', choices: [
      bet('ネギになる', '全身で演じきる', 0.7, 100, -30, '「あのネギの人」として全国区に。', 'ネギの後ろのゴボウ役に変更された。', [0, 0, 0, 0, 1, 0]),
      sure('芸で売れたいと断る', 'ネタ+6、メンタル+6', 0, [2, 0, 0, 0, 0, 2], 'かっこよく断ったが、ギャラの額は聞かなければよかった。') ] },
  ];

  const scenario = {
    id: 'owarai',
    version: 1,
    title: '売れたい!! 芸人スロット',
    audio: 'owarai',
    url: 'https://atelabo.com/slot/owarai/',
    names: NAMES,
    unit: 'pt',
    // 前半 2年×5期間＝全20ターン（1ターン＝半年）
    periods: [
      { turns: 4, base: 85, label: '芸歴1〜2年目' },
      { turns: 4, base: 85, label: '芸歴3〜4年目' },
      { turns: 4, base: 75, label: '芸歴5〜6年目' },
      { turns: 4, base: 65, label: '芸歴7〜8年目' },
      { turns: 4, base: 55, label: '芸歴9〜10年目' },
    ],
    config: { stuckChance: 0.05, floorFinal: 900 },
    ranks: [
      { name: '地下ライブ', mins: [0, 100, 200], icon: '🕯️', color: '#7b6a5c' },
      { name: 'フリーライブ', mins: [300, 400, 500], icon: '🎫', color: '#b07b4f' },
      { name: '事務所ライブ', mins: [600, 700, 800], icon: '🏢', color: '#9aa7b4' },
      { name: '若手劇場', mins: [900, 1000, 1100], icon: '🎭', color: '#e0b34a' },
      { name: '劇場レギュラー', mins: [1200, 1300, 1400], icon: '🎤', color: '#5fc0d8' },
      { name: '劇場の顔', mins: [1500, 1600, 1700], icon: '🌟', color: '#b48cff' },
      { name: 'テレビ若手枠', mins: [1800, 1900, 2000], icon: '📺', color: '#4fe0a0' },
      { name: 'ブレイク候補', mins: [2100, 2190, 2290], icon: '🔥', color: '#ff6a4a' },
      { name: '売れっ子', mins: [2490], icon: '👑', color: '#ffd84a' },
    ],
    // 後半：決勝〜ブレイク編（判定までの回数・必要な能力合計・負けたときの戻り先）
    stages: [
      { id: 'final-1st', label: '決勝1本目', rolls: 2, need: 320, restart: 0 },
      { id: 'final-2nd', label: '最終決戦', rolls: 2, need: 420, restart: 0 },
      { id: 'champion', label: '優勝', rolls: 2, need: 515, restart: 2 },
      { id: 'regular', label: 'レギュラー番組', rolls: 1, need: 600, restart: 3 },
      { id: 'crown', label: '冠番組', rolls: 1, need: 680, restart: 4 },
      { id: 'golden', label: 'ゴールデン進出', rolls: 2, need: 760, restart: 4 },
    ],

    ui: {
      logo: '笑', brand: 'OWARAI SLOT',
      strap: ['爆笑必至', 'OWARAI SLOT', '一発逆転'],
      kicker: '10 YEARS / ONE COMBI',
      heroEn: ['OWARAI', 'SLOT'], heroSub: 'SPOTLIGHT. PUNCHLINE. BREAKTHROUGH.',
      heroJa: ['売れたい!!', '芸人スロット'],
      catch: '活動を選んで、半年を回せ。スベっても、ウケるまで。',
      rule: '人気を取るか、芸を磨くか、勝負に出るか。突発イベントも乗り切って、<br>芸歴10年で漫才大会の決勝を目指す。全20ターン。',
      phase: 'ROAD TO FINAL / 芸歴1–10', stagePhase: 'BREAK THROUGH / 決勝〜ブレイク',
      spin: '半年を回す', stageSpin: '1年を回す', ending: '結果を見る',
      rolling: ['半年を刻め!!', 'ウケろ!!', 'スベるな!!'], stageRolling: ['この1年で、売れろ!!'],
      reelIntro: '芸の成長 F → E → D → C → B → A → S → SS',
      gameName: '芸人スロット',
      disclaimer: 'ファン作品ではなく架空のお笑いゲームです。登場するコンビ・大会・劇場・番組はすべて架空です。',
    },

    // 最初の選択：コンビ名を3つから選ぶ（引き直し3回）
    setup: {
      title: 'コンビ名を決めよう', kicker: 'NAME YOUR COMBI',
      lead: '20歳、養成所を卒業。相方と組むコンビの名前は？',
      rerolls: 3, rerollLabel: '別の名前を引く',
      options(s, eng, rng) {
        const seen = {}; const out = [];
        while (out.length < 3) { const n = combiName(rng); if (!seen[n]) { seen[n] = 1; out.push({ id: n, title: n, sub: '' }); } }
        return out;
      },
      apply(s, o) { s.ext.combi = o.id; s.ext.combiHistory = [o.id]; },
    },

    turnLabel(s, t) {
      if (s.phase === 'stage') return '';
      return '芸歴' + (Math.floor(t / 2) + 1) + '年目・' + (t % 2 === 0 ? '上期' : '下期');
    },
    headline(s, eng) {
      if (s.phase === 'stage') return (20 + 10 + Math.floor((s.turn - 20))) + '歳、' + (s.ext.combi || '') + 'の挑戦。';
      if (s.turn === 0) return '20歳、芸歴1年目の春。';
      const t = s.turn - 1;
      return '芸歴' + (Math.floor(t / 2) + 1) + '年目・' + (t % 2 === 0 ? '上期' : '下期') + 'の結果。';
    },
    nextHint(s) {
      if (s.phase === 'stage') return '次は ' + this.stages[s.stage.index].label + ' / 停止後に次へ';
      return '次は芸歴' + (Math.floor(s.turn / 2) + 1) + '年目・' + (s.turn % 2 === 0 ? '上期' : '下期') + ' / 停止後に次のターンへ';
    },
    panel(s, eng) {
      const r = eng.rank(s.pt);
      return {
        label: 'CURRENT STAGE', main: r.name, sub: '人気 ' + s.pt + 'pt',
        side: s.ext.combi ? '「' + s.ext.combi + '」' + (s.ext.pin ? '＋ピン' : '') : '',
        progress: r.progress,
      };
    },
    counter(s, eng) {
      if (s.phase === 'stage') return { now: s.stage.index + 1, total: this.stages.length, label: '挑戦 ' + s.attempts + '/3' };
      return { now: s.turn, total: 20 };
    },

    // ---------- 活動カード ----------
    actions(s) {
      return SLOTS.map((pool, i) => {
        const id = pool[Math.floor(mix(s.seed + s.turn * 101, i) * pool.length)], a = ACTS[id];
        return { id: id, icon: a.icon, label: a.label, text: a.text, tag: a.tag };
      });
    },
    act(s, a, d, eng, rng) {
      const p = ACTS[a.id];
      const hit = p.hit == null ? null : rng() < p.hit;
      const mul = hit === false ? p.miss : p.mul;
      return { id: a.id, label: p.label, gains: p.gains.slice(), hit: hit, note: hit == null ? '' : hit ? p.ok : p.ng,
        delta: d >= 0 ? d * mul : d * Math.max(0.2, 2 - mul) };
    },
    // 「バズった!!」は大きく伸びたときだけ（勝負カードで毎回出ないように）
    afterStep(s, ev) {
      if (ev.tag === 'BREAKTHROUGH' && ev.delta < BUZZ_MIN) { ev.tag = 'RANK UP'; ev.rare = false; }
    },

    // ---------- 突発イベント ----------
    // 出ない期間が続くほど出やすい。芸歴2・4・6・8年目の2択と同じターンには出ない
    surprise(s, eng, rng) {
      const x = s.ext;
      const gap = s.turn - (x.lastSurprise || 0);
      if (gap < 2 || rng() >= Math.min(0.75, 0.14 * gap)) return;
      const seen = x.surprises || (x.surprises = []);
      const left = SURPRISES.filter((e) => seen.indexOf(e.id) < 0);
      if (!left.length) return;
      const e = left[Math.floor(rng() * left.length)];
      seen.push(e.id); x.lastSurprise = s.turn;
      s.pending = { source: 'choice', surprise: true, key: 'surprise-' + e.id, kicker: '⚡ 突発イベント!!', title: e.title, text: e.text,
        note: '人気ptが動くことがあります。', locked: true, options: e.choices.map((c) => Object.assign({}, c)) };
    },
    afterChoice(s, ev, p) {
      if (!p.surprise) return;
      ev.tag = ev.failed ? 'HAPPENING…' : 'HAPPENING!'; ev.rare = !ev.failed && ev.delta >= 80;
      if (ev.delta) ev.desc += '（人気' + (ev.delta > 0 ? '+' : '') + ev.delta + 'pt）';
    },

    text(ev, s, eng) {
      const r = this._text(ev, s, eng);
      if (ev.act && ev.act.note) r.desc = ev.act.note + ' ' + r.desc;
      return r;
    },
    _text(ev, s, eng) {
      const neta = NETA[(s.seed + ev.turn * 7) % NETA.length];
      ev.neta = neta;
      if (ev.tag === 'BREAKTHROUGH') {
        return {
          title: 'バズった!! ' + ev.rank + 'へ', desc: '+' + ev.delta + 'pt / ネタ「' + neta + '」が切り抜かれて拡散',
          cutin: { kicker: 'BUZZ / +' + ev.divisionsGained + ' DIVISIONS', big: 'バズった!!', detail: ev.fromRank + ' → ' + ev.rank + ' / +' + ev.delta + 'pt', icon: true },
        };
      }
      if (ev.tag === 'RANK UP') {
        return {
          title: ev.rank + 'に昇格！', desc: '+' + ev.delta + 'pt / 新ネタ「' + neta + '」がウケた',
          cutin: ev.tierUp ? { kicker: 'PROMOTION', big: '昇格!!', detail: ev.fromRank + ' → ' + ev.rank, icon: true } : null,
        };
      }
      if (ev.tag === 'RANK DOWN') return { title: 'スベった…', desc: ev.delta + 'pt / ネタ「' + neta + '」が客席で凍った' };
      return { title: ['この半年、舞台に立ち続けた。', '客席の笑いが、少しずつ増えた。', 'ネタ帳が1冊埋まった。'][ev.turn % 3], desc: (ev.delta >= 0 ? '+' : '') + ev.delta + 'pt / ネタ「' + neta + '」' };
    },

    // 芸歴2・4・6・8年目の終わりに2択（gains は×3前の値。順に ネタ・間・ワード・フリートーク・リアクション・メンタル）
    choiceKicker(s, key) { return '芸歴' + (Number(key) / 2) + '年目の終わり / CHOOSE YOUR PATH'; },
    choiceNote: '選択は能力ptに反映。人気ptと決勝進出の確率は変わりません。',
    choices: {
      4: [
        { title: 'バイトか、芸か', text: 'バイトのシフトを減らせば、劇場の出番を増やせる。でも家賃は待ってくれない。', choices: [
          { label: 'バイトを減らして劇場に出る', text: 'ネタ+9、間+6、フリートーク+3。ただし生活が苦しくなるかも', gains: [3, 2, 0, 1, 0, 0], risk: { chance: 0.3, failure: '生活が苦しくなり、ネタどころではなかった。でも心は強くなった。', fallback: [0, 0, 0, 0, 0, 1] } },
          { label: 'バイトを続けて生活を守る', text: 'メンタル+9、ワード+6、フリートーク+3', gains: [0, 0, 2, 1, 0, 3] },
        ] },
        { title: '先輩の付き人', text: '劇場の大先輩から「付き人やらへんか」と声がかかった。', choices: [
          { label: '付き人になる', text: 'リアクション+9、フリートーク+6、間+3', gains: [0, 1, 0, 2, 3, 0] },
          { label: '断ってネタに集中', text: 'ネタ+9、ワード+6、間+3', gains: [3, 1, 2, 0, 0, 0] },
        ] },
      ],
      8: [
        { title: '相方と大ゲンカ', text: 'ネタ合わせの最中、相方と本気の言い合いになった。「もう無理かもしれん」', choices: [
          { label: '解散して新コンビを組む', text: 'コンビ名が変わる。ネタ+6、ワード+6、メンタル+6', gains: [2, 0, 2, 0, 0, 2], effect: 'breakup' },
          { label: '話し合って続ける', text: '間+9、メンタル+6、ネタ+3', gains: [1, 3, 0, 0, 0, 2] },
        ] },
        { title: '動画を始めるか', text: '同期が動画チャンネルで伸び始めた。自分たちもやるか？', choices: [
          { label: '動画チャンネルを始める', text: 'フリートーク+9、リアクション+6、ワード+3', gains: [0, 0, 1, 3, 2, 0], effect: 'channel' },
          { label: '劇場一本で行く', text: 'ネタ+9、間+9', gains: [3, 3, 0, 0, 0, 0] },
        ] },
      ],
      12: [
        { title: 'ピン芸人の誘い', text: '作家さんに「ピンの大会にも出てみたら」と言われた。', choices: [
          { label: 'ピンでも大会に出る', text: 'ワード+9、メンタル+6、ネタ+3', gains: [1, 0, 3, 0, 0, 2], effect: 'pin' },
          { label: 'コンビに専念する', text: '間+9、ネタ+6、フリートーク+3', gains: [2, 3, 0, 1, 0, 0] },
        ] },
        { title: '地方営業', text: 'ショッピングモールや商店街のお祭りから、営業の依頼が山ほど来た。', choices: [
          { label: '営業を全部受ける', text: 'リアクション+9、メンタル+6、フリートーク+3', gains: [0, 0, 0, 1, 3, 2] },
          { label: '新ネタ作りに専念', text: 'ネタ+12、ワード+6', gains: [4, 0, 2, 0, 0, 0] },
        ] },
      ],
      16: [
        { title: 'ラストイヤーの覚悟', text: '大会に出られるのはあと2年。すべてを懸けるか。', choices: [
          { label: '大会に全部懸ける', text: 'ネタ+9、間+9。ただし途中で燃え尽きるかも', gains: [3, 3, 0, 0, 0, 0], risk: { chance: 0.4, failure: '準々決勝で敗退。悔しさだけが残った。でも心は折れなかった。', fallback: [0, 0, 0, 0, 0, 2] } },
          { label: 'テレビの仕事を優先', text: 'リアクション+9、フリートーク+9', gains: [0, 0, 0, 3, 3, 0] },
        ] },
        { title: '事務所移籍の話', text: '大手事務所から「うちに来ないか」と誘われた。', choices: [
          { label: '移籍する', text: 'ワード+6、フリートーク+6、メンタル+6', gains: [0, 0, 2, 2, 0, 2] },
          { label: '今の事務所に残る', text: '間+6、ネタ+6、メンタル+6', gains: [2, 2, 0, 0, 0, 2] },
        ] },
      ],
    },
    effect(s, kind, eng, failed) {
      if (kind.indexOf('pt:') === 0) {
        const v = kind.split(':');
        s.pt = Math.max(0, Math.min(s.stuck ? eng.cfg.stuckCap : eng.cfg.maxPt, s.pt + Number(v[failed ? 2 : 1])));
        s.peakPt = Math.max(s.peakPt, s.pt);
        return;
      }
      if (kind === 'breakup') {
        const rng = root.SlotEngine ? root.SlotEngine.seeded(s.seed + 77) : Math.random;
        let n = combiName(rng);
        if (n === s.ext.combi) n = combiName(rng);
        s.ext.combiHistory.push(n); s.ext.combi = n; s.ext.breakup = true;
      }
      if (kind === 'channel') s.ext.channel = true;
      if (kind === 'pin') s.ext.pin = true;
    },

    // 芸歴10年目の終わり：漫才グランプリ（架空）決勝進出の判定
    judge(s, eng, rng) {
      const peak = s.peakPt;
      const chance = peak >= 2490 ? 0.83 : peak >= 2290 ? 0.65 : 0;
      const pass = rng() < chance;
      s.ext.judgeTotal = eng.totalStats(s);
      const r = eng.rank(peak);
      if (pass) {
        s.ext.finalist = true;
        eng.startStages(s);
        return { kind: 'judge', tag: 'FINALIST', rare: true, title: '漫才グランプリ 決勝進出！', desc: '最高ランク ' + r.name + ' / 準決勝を突破',
          cutin: { kicker: 'SEMIFINAL RESULT / ' + s.ext.combi, big: '決勝、\n行ける!!', detail: 'ここから、ブレイク編。' }, deltas: [0, 0, 0, 0, 0, 0] };
      }
      eng.finish(s);
      return { kind: 'judge', tag: 'JUDGE RESULT', rare: false, title: chance ? '準決勝で敗退…' : '準々決勝で敗退…', desc: '最高ランク ' + r.name + ' / 決勝進出ならず', deltas: [0, 0, 0, 0, 0, 0] };
    },

    stageText(ev, s) {
      const st = this.stages.find((x) => x.id === ev.stage);
      if (ev.won) {
        const big = { 'final-1st': '最終決戦へ!!', 'final-2nd': '王手!!', champion: '優勝!!', regular: 'レギュラー\n獲得!!', crown: '冠番組\n決定!!', golden: 'ゴールデン\n進出!!' }[ev.stage];
        return { title: st.label + ' クリア！', desc: '芸の総合 ' + ev.total + ' / 必要 ' + ev.need, cutin: { kicker: 'STAGE CLEAR / ' + s.ext.combi, big: big, detail: '芸の総合 ' + ev.total + ' / 必要 ' + ev.need, gold: ev.stage === 'champion' || ev.complete } };
      }
      if (ev.lost) return { title: st.label + ' 届かず…', desc: ev.over ? '挑戦はここまで。' : '芸の総合 ' + ev.total + ' / 必要 ' + ev.need + '　次の挑戦へ（' + s.attempts + '/3）' };
      return { title: st.label + 'に向けて、腕を磨く。', desc: '芸の総合 ' + ev.total + ' / 必要 ' + ev.need };
    },

    endings: {
      quit: { title: '普通の会社員に。でも宴会では無敵', text: '10年で舞台を降りた。でも、どの職場でも一番笑いを取るのはあなただ。' },
      writer: { title: '放送作家に転身', text: 'ネタを書く力は本物だった。今はテレビの裏側で、誰かを笑わせている。' },
      local: { title: '地元のローカル番組の顔', text: '全国区ではないけれど、地元に帰れば誰もが知っている。' },
      theater: { title: '劇場の主（ぬし）', text: '劇場に行けば必ずいる。若手が一番恐れて、一番慕う存在に。' },
      youtube: { title: '動画で人気者', text: 'テレビより先に、画面の向こうの何十万人があなたを見つけた。' },
      semi: { title: '準決勝の常連', text: 'あと一歩、何度も届かなかった。でも準決勝の常連は、誰もが認める実力者だ。' },
      final: { title: '漫才グランプリ ファイナリスト', text: '決勝の舞台に立った。それだけで、人生が変わった。' },
      last: { title: '準優勝', text: '最終決戦まで行った。翌日から仕事の電話が鳴りやまない。' },
      champ: { title: '漫才グランプリ 王者', text: '10年分の全部が、4分間で報われた。' },
      regular: { title: '売れっ子芸人', text: 'レギュラー番組を持つ、正真正銘の売れっ子に。' },
      crown: { title: '冠番組を持つコンビ', text: 'コンビ名がそのまま番組名に。夢がまたひとつ叶った。' },
      golden: { title: '国民的コンビ', text: 'ゴールデンタイムの顔。子どもたちがあなたのギャグを真似している。' },
      stuck: { title: '地下ライブの伝説', text: '10年間、地下から一歩も出なかった。でも、あの客席の5人は一生忘れない。' },
    },
    ending(s, eng) {
      const peak = eng.rank(s.peakPt);
      let key;
      if (s.ext.finalist) {
        const best = s.stage ? s.stage.best : 0;
        key = ['final', 'last', 'champ', 'regular', 'crown', 'crown', 'golden'][best];
        if (s.stage && s.stage.index >= this.stages.length) key = 'golden';
      } else if (s.stuck) key = 'stuck';
      else if (peak.tier >= 7) key = 'semi';
      else if (peak.tier === 6) key = s.ext.channel ? 'youtube' : 'theater';
      else if (peak.tier === 5) key = s.ext.channel ? 'youtube' : 'theater';
      else if (peak.tier === 4) key = 'local';
      else if (peak.tier === 3) key = eng.grade(s.stats[0]).index >= 4 ? 'writer' : 'local';
      else key = 'quit';
      const e = this.endings[key];
      const badges = [];
      if (s.ext.pin) badges.push('ピンでも勝負');
      if (s.ext.breakup) badges.push('再結成組');
      if (s.ext.channel) badges.push('動画チャンネル持ち');
      return {
        key: key, title: e.title, text: e.text, badges: badges,
        rank: peak.name, icon: peak.icon, color: peak.color,
        facts: [
          ['コンビ名', s.ext.combi || '-'],
          ['最高ランク', peak.name + '（' + s.peakPt + 'pt）'],
          ['漫才グランプリ', s.ext.finalist ? '決勝進出' : '決勝進出ならず'],
          ['芸の総合', String(eng.totalStats(s))],
        ],
        record: (s.ext.combi || '') + ' / ' + peak.name,
      };
    },
    shareText(s, r) {
      return '芸人スロット：「' + (s.ext.combi || '') + '」は' + r.title + '\n最高ランク ' + r.rank + ' / 芸歴10年\n#芸人スロット #アテラボ';
    },
    road() {
      return {
        lead: '芸歴10年目の終わりに、最高到達ランクで決勝進出を判定。',
        steps: [['準決勝', 'ブレイク候補3以上で挑戦権'], ['決勝1本目', '決勝の舞台へ'], ['最終決戦', '上位3組'], ['優勝', '漫才グランプリ王者'], ['レギュラー番組', '売れっ子の証'], ['冠番組', 'コンビ名が番組に'], ['ゴールデン進出', '国民的コンビ']],
        reached(s) { return !s.ext.finalist ? 0 : 1 + (s.stage ? s.stage.best : 0); },
      };
    },
    help: [
      ['半年ずつ、芸を磨く', '芸歴1〜10年目の全20ターン。1回スロットを回すと半年進みます。人気ptが上がると劇場ランクが上がり、2区分以上まとめて上がると「バズった!!」。', 'スロットは回してから0.7秒で止められます。もう一度押すとすぐ止まります。'],
      ['活動を選ぶ', '毎ターン、「人気・芸・勝負」の3枚から1枚選びます。押すとそのまま回ります。', '人気ptは決勝進出の判定に、芸の6能力は決勝後のブレイク編に効きます。人気ばかりだと決勝で苦しく、芸ばかりだと決勝に届きません。'],
      ['突発イベント', '代役、炎上、ネタが飛ぶなど、12種類の事件がランダムに起こります。賭けに出るか、堅実に乗り切るかを選びます。', '賭けの選択肢には成功率が出ます。成功すれば人気ptが大きく増え、失敗すると減ります。'],
      ['芸の6能力', 'ネタ・間・ワード・フリートーク・リアクション・メンタルの6つ。毎ターン+0〜+4ptずつ伸び、F→E→D→C→B→A→S→SSとグレードが上がります。', 'どの能力が伸びやすいかはコンビごとに違います。能力は後半の「ブレイク編」で効いてきます。'],
      ['2年ごとの2択', '芸歴2・4・6・8年目の終わりに、進む道を1つ選びます。解散、動画チャンネル、ピン芸人、事務所移籍など。', '選択は能力ptだけに反映されます。人気ptや決勝進出の確率は変わりません。'],
      ['決勝進出の判定', '芸歴10年目の終わりに、最高到達ランクで判定します。<br>売れっ子：83％<br>ブレイク候補3：65％<br>それ未満：0％', '最終ランクではなく、10年間の最高到達ランクで判定します。確率はゲーム独自の設定です。'],
      ['ブレイク編', '決勝に進んだコンビだけが挑戦できます。1回で1年。能力を伸ばして、決勝→最終決戦→優勝→レギュラー→冠番組→ゴールデンを目指します。', '挑戦は3回まで。負けても能力は減らず、負けた区切りの最初からやり直します。'],
      ['遊び方と保存', '「音」で効果音、「動き」で回転の演出を控えめにできます。途中経過と過去100組の結果は自動で保存されます。', 'このゲームは架空のお笑いゲームです。登場するコンビ・大会・劇場・番組はすべて架空です。'],
    ],
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Object.assign(scenario, { _surprises: SURPRISES, _acts: ACTS });
  else root.SLOT_SCENARIO = scenario;
})(typeof window !== 'undefined' ? window : globalThis);
