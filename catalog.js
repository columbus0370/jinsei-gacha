/* サイト内のゲーム一覧（トップページと各ゲームの「ほかのゲーム」で使う）。新作はここに1行足す */
window.ATERU_OTHERS = [
  { id: 'smartphone', path: 'ateru/smartphone/', emoji: '📱', title: 'スマホ使用時間当て', desc: '習慣の質問から、1日のスマホ時間を当てます', kind: '当てる' },
  { id: 'nenshu', path: 'ateru/nenshu/', emoji: '💴', title: '年収当て', desc: '金額は聞かずに、働き方の質問から年収を当てます', kind: '当てる' },
  { id: 'kaishain', path: 'games/kaishain/', emoji: '💼', title: '会社員人生ガチャ', desc: '新卒からFIREまで、5分で会社員人生を生きる', kind: '人生ガチャ' },
  { id: 'isekai', path: 'games/isekai/', emoji: '🗡️', title: '異世界転生ガチャ', desc: 'トラックは来なかった。でも転生はした。5分で異世界人生', kind: '人生ガチャ' },
  { id: 'haishin', path: 'games/haishin/', emoji: '🎙️', title: '配信者人生ガチャ', desc: '同接1人（母）から伝説の配信者へ。5分で配信者人生', kind: '人生ガチャ' },
];

/* トップページのタブ。kind が一致するゲームをそのタブに出す（ゲームが0本のタブは出さない） */
window.ATERU_KINDS = [
  { key: 'ateru', label: '当てる', kind: '当てる' },
  { key: 'jinsei', label: '人生ガチャ', kind: '人生ガチャ' },
  { key: 'mini', label: 'ミニゲーム', kind: 'ミニゲーム' },
];
