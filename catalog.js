/* サイト内のゲーム一覧（トップページと各ゲームの「ほかのゲーム」で使う）。新作はここに1行足す
   thumb: トップのカード画像（node tools/make-thumbs.js で作る。同じ名前のまま絵を差し替えたら ?v= を上げる）/ time: 遊ぶ目安の分 / badge: 'new' でNEWマーク / pickup: true の1本をトップの「おすすめ」枠に出す */
// 題名の中で改行してほしくない部分を nb('…') で囲む（文字の間に見えない結合文字 U+2060 を入れる。せまいカードで「…当てま／す！」と割れるのを防ぐ）
var nb = function (t) { return t.split('').join('\u2060'); };
window.ATERU_OTHERS = [
  { id: 'smartphone', path: 'ateru/smartphone/', emoji: '📱', title: 'スマホ依存性診断', desc: '習慣の質問から、1日のスマホ使用時間を推定', kind: '当てる', thumb: 'img/thumbs/smartphone.jpg?v=2', time: 2 },
  { id: 'nenshu', path: 'ateru/nenshu/', emoji: '💴', title: 'あなたの' + nb('年収当てます！'), desc: '金額は聞かずに、働き方の質問から年収を当てます', kind: '当てる', thumb: 'img/thumbs/nenshu.jpg?v=2', time: 2, pickup: true },
  { id: 'shusshin', path: 'ateru/shusshin/', emoji: '🗾', title: 'あなたの' + nb('出身地当てます！'), desc: '絆創膏の呼び方や地元のスーパーから、出身の都道府県を当てます', kind: '当てる', thumb: 'img/thumbs/shusshin.jpg', time: 1, badge: 'new' },
  { id: 'kaishain', path: 'games/kaishain/', emoji: '💼', title: '会社員人生ガチャ', desc: '新卒からFIREまで、5分で会社員人生を生きる', kind: '人生ガチャ', thumb: 'img/thumbs/kaishain.jpg', time: 5 },
  { id: 'isekai', path: 'games/isekai/', emoji: '🗡️', title: '異世界転生ガチャ', desc: 'トラックは来なかった。でも転生はした。5分で異世界人生', kind: '人生ガチャ', thumb: 'img/thumbs/isekai.jpg', time: 5 },
  { id: 'haishin', path: 'games/haishin/', emoji: '🎙️', title: '配信者人生ガチャ', desc: '同接1人（母）から伝説の配信者へ。5分で配信者人生', kind: '人生ガチャ', thumb: 'img/thumbs/haishin.jpg', time: 5 },
  { id: 'anaake', path: 'mini/anaake/', emoji: '✂️', title: '穴あけ折り紙・逆算', desc: '広げた穴の模様がお題。折ってパンチして同じ形を作るパズル', kind: 'ミニゲーム', thumb: 'img/thumbs/anaake.jpg', time: 3, badge: 'new' },
  { id: 'reflow', path: 'mini/reflow/', emoji: '🟪', title: 'リフロー', desc: '1枚消すと、後ろが全部ずれる。列数を変えて縦の色をそろえるパズル', kind: 'ミニゲーム', thumb: 'img/thumbs/reflow.jpg', time: 4, badge: 'new' },
  { id: 'freehand', path: 'mini/freehand/', emoji: '🗾', title: 'フリーハンド都道府県', desc: 'ランダムで出た県の形を、記憶だけで30秒で描く', kind: 'ミニゲーム', thumb: 'img/thumbs/freehand.jpg', time: 1, badge: 'new' },
  { id: 'hanbun', path: 'mini/hanbun/', emoji: '🔪', title: '完璧な半分', desc: '食べ物を指でなぞって、ちょうど半分に切る', kind: 'ミニゲーム', thumb: 'img/thumbs/hanbun.jpg', time: 1, badge: 'new' },
  { id: 'mebunryo', path: 'mini/mebunryo/', emoji: '🍚', title: '目分量マスター', desc: 'お茶150ml、ごはん150g。長押しで盛って、ぴったりで離す', kind: 'ミニゲーム', thumb: 'img/thumbs/mebunryo.jpg', time: 1, badge: 'new' },
  { id: 'owarai', path: 'slot/owarai/', emoji: '🎤', title: '売れたい!! 芸人スロット', desc: '半年ずつスロットを回して、芸歴10年で漫才大会の決勝へ', kind: '育成スロット', thumb: 'img/thumbs/owarai.jpg', time: 5, badge: 'new' },
  { id: 'juken', path: 'slot/juken/', emoji: '🌸', title: '合格スロット', desc: 'テストごとに偏差値を回して、E判定から第一志望に逆転合格', kind: '育成スロット', thumb: 'img/thumbs/juken.jpg', time: 5, badge: 'new' },
  { id: 'aizuchi', path: 'mini/aizuchi/', emoji: '🗣️', title: '相槌タイムカード', desc: '上司の長話に正しい相槌を返して、定時退社を目指す', kind: 'ミニゲーム', thumb: 'img/thumbs/aizuchi.jpg', time: 3, badge: 'new' },
];

/* トップページのタブ。kind が一致するゲームをそのタブに出す（ゲームが0本のタブは出さない） */
window.ATERU_KINDS = [
  { key: 'ateru', label: '当てる', kind: '当てる' },
  { key: 'jinsei', label: '人生ガチャ', kind: '人生ガチャ' },
  { key: 'mini', label: 'ミニゲーム', kind: 'ミニゲーム' },
  { key: 'slot', label: 'スロット', kind: '育成スロット' },
];
