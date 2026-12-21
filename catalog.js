/* サイト内のゲーム一覧（トップページと各ゲームの「ほかのゲーム」で使う）。新作はここに1行足す */
window.ATERU_OTHERS = [
  { id: 'smartphone', path: 'ateru/smartphone/', emoji: '📱', title: 'スマホ使用時間当て', desc: '習慣の質問から、1日のスマホ時間を当てます', kind: '当てる' },
  { id: 'nenshu', path: 'ateru/nenshu/', emoji: '💴', title: '年収当て', desc: '金額は聞かずに、働き方の質問から年収を当てます', kind: '当てる' },
  { id: 'kaishain', path: 'games/kaishain/', emoji: '💼', title: '会社員人生ガチャ', desc: '新卒からFIREまで、5分で会社員人生を生きる', kind: '人生ガチャ' },
  { id: 'isekai', path: 'games/isekai/', emoji: '🗡️', title: '異世界転生ガチャ', desc: 'トラックは来なかった。でも転生はした。5分で異世界人生', kind: '人生ガチャ' },
  { id: 'haishin', path: 'games/haishin/', emoji: '🎙️', title: '配信者人生ガチャ', desc: '同接1人（母）から伝説の配信者へ。5分で配信者人生', kind: '人生ガチャ' },
  { id: 'anaake', path: 'mini/anaake/', emoji: '✂️', title: '穴あけ折り紙・逆算', desc: '広げた穴の模様がお題。折ってパンチして同じ形を作るパズル', kind: 'ミニゲーム' },
  { id: 'owarai', path: 'slot/owarai/', emoji: '🎤', title: '売れたい!! 芸人スロット', desc: '半年ずつスロットを回して、芸歴10年で漫才大会の決勝へ', kind: '育成スロット' },
  { id: 'juken', path: 'slot/juken/', emoji: '🌸', title: '合格スロット', desc: 'テストごとに偏差値を回して、E判定から第一志望に逆転合格', kind: '育成スロット' },
  { id: 'aizuchi', path: 'mini/aizuchi/', emoji: '🗣️', title: '相槌タイムカード', desc: '上司の長話に正しい相槌を返して、定時退社を目指す', kind: 'ミニゲーム' },
];

/* トップページのタブ。kind が一致するゲームをそのタブに出す（ゲームが0本のタブは出さない） */
window.ATERU_KINDS = [
  { key: 'ateru', label: '当てる', kind: '当てる' },
  { key: 'jinsei', label: '人生ガチャ', kind: '人生ガチャ' },
  { key: 'mini', label: 'ミニゲーム', kind: 'ミニゲーム' },
  { key: 'slot', label: 'スロット', kind: '育成スロット' },
];
