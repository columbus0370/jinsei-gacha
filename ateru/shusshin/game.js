/* あなたの出身地当てます！ 47都道府県ごとの「その答えを選ぶ割合」でベイズ更新する。
 * 出典（2026-12-23 確認）
 *  丸いあんこ菓子: マイナビニュース会員アンケートの都道府県別割合 https://news.mynavi.jp/article/20230324-2631097/
 *  絆創膏: ニチバン調べ（日刊ゲンダイ）・阿蘇製薬の呼び方マップ（PRESIDENT Online）・プラネット調べ（DIME）
 *  模造紙: Jタウンネット調べ https://news.livedoor.com/article/detail/20462829/
 *  雑煮の餅: 農林水産省 aff 2020年1月号 https://www.maff.go.jp/j/pr/aff/2001/spe2_02.html
 *  手袋を「はく」: ウェザーニュース調べ https://weathernews.jp/news/202611/210121/
 *  県民の日の休校: 東京・千葉・埼玉・群馬・茨城（と山梨）。栃木は休みではない https://nlab.itmedia.co.jp/cont/articles/3256067/ ・DIME
 *  スーパー: JAF会員アンケート https://jafmate.jp/lifestyle/jafmatesouken_20240703.html ほか
 *  出典に県別の数字がない所と、「捨てる」「雪かき」、地方ごとの追加質問の割合は仮置き。
 */
(function () {
  'use strict';
  const NAMES = '北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄'.split(' ');
  const FULL = NAMES.map((n) => n === '北海道' ? n : n === '東京' ? '東京都' : n === '京都' || n === '大阪' ? n + '府' : n + '県');
  const R = [['北海道・東北', 0, 6], ['関東', 7, 13], ['甲信越・北陸', 14, 19], ['東海', 20, 23], ['近畿', 24, 29], ['中国地方', 30, 34], ['四国', 35, 38], ['九州・沖縄', 39, 46]];
  // 人口の目安（万人）。同じ手がかりなら人の多い県を少しだけ優先する
  const POP = [510, 118, 116, 226, 91, 103, 177, 283, 190, 190, 733, 626, 1400, 922, 213, 101, 111, 74, 80, 200, 193, 355, 748, 173, 141, 254, 877, 536, 129, 90, 54, 65, 185, 274, 130, 70, 93, 129, 67, 511, 80, 127, 171, 110, 104, 155, 147];
  const PRIOR = POP.map((x) => Math.pow(x, 0.5));
  // 'base; 県,県=値; …' を47個の数にする
  const row = (s) => { const a = s.split(';').map((x) => x.trim()), v = Array(47).fill(+a[0]); a.slice(1).filter(Boolean).forEach((x) => { const q = x.split('='); q[0].split(',').forEach((n) => { const r = R.find((z) => z[0] === n.trim()), i = NAMES.indexOf(n.trim()); if (r) for (let k = r[1]; k <= r[2]; k++) v[k] = +q[1]; else if (i >= 0) v[i] = +q[1]; else throw new Error(n); }); }); return v; };
  const IMA = [61.7, 59.6, 36.8, 41.9, 25.7, 55.6, 73.7, 50.8, 65.6, 71.7, 74.1, 69.9, 75.3, 69.4, 28.7, 45.8, 37.8, 65.4, 66.7, 81.3, 28.8, 52.9, 29.2, 36.1, 44.2, 71.6, 29.3, 34.2, 25.8, 23.8, 21.1, 31.3, 30.6, 45, 25, 5.6, 33.3, 39.4, 10, 21.4, 14.3, 18.2, 17.2, 2, 22.2, 40, 52.5];
  const OBA = [18.5, 29.8, 50, 48.4, 71.4, 44.4, 15.8, 47.5, 34.4, 28.3, 22.5, 22.9, 19.8, 25.9, 70.1, 52.1, 62.2, 30.8, 33.3, 18.8, 68.2, 44.9, 66.4, 50.8, 46.2, 19.8, 11.3, 20.2, 16.1, 38.1, 57.9, 68.8, 57.1, 50, 34.4, 88.9, 63, 57.6, 80, 2.3, 7.1, 3, 6.9, 2, 22.2, 2.9, 35];
  const KAI = [2.5, 6.4, 10.5, 8.6, 2.9, 1.5, 10.5, 1.5, 1.5, 1.5, 3.2, 7.2, 4.3, 4.5, 1.5, 2.1, 1.5, 3.8, 1.5, 1.5, 3, 2.2, 3.8, 11.5, 9.6, 8.1, 59.5, 45.6, 58.1, 38.1, 21.1, 1.5, 12.2, 5, 40.6, 5.6, 3.7, 3, 10, 76.3, 78.6, 78.8, 75.9, 96, 55.6, 57.1, 12.5];
  const COMMON = [
    { id: 'imagawa', text: '丸くて、あんこが入った焼き菓子。何と呼ぶ？', options: ['今川焼き', '大判焼き', '回転焼き', 'おやき', '御座候（ござそうろう）'],
      L: [IMA, OBA, KAI, row('1.5; 北海道=45; 青森=25; 岩手,秋田=5'), row('1; 兵庫=28; 大阪,奈良=9; 京都,岡山=5; 滋賀,和歌山=4')] },
    { id: 'bansoko', text: '指を切った。貼るものは？', options: ['絆創膏（ばんそうこう）', 'バンドエイド', 'カットバン', 'サビオ', 'リバテープ', 'キズバン'],
      L: [row('38; 関東,甲信越・北陸,東海=50; 富山=25; 熊本=14; 沖縄=25'), row('18; 関東,東海,近畿=38; 東京,大阪,京都,兵庫=45; 北海道・東北=12; 熊本=6'), row('6; 北海道・東北,中国地方=42; 北海道=8; 四国=38; 九州・沖縄=32; 山梨=20; 新潟,長野=15; 熊本=8; 広島=30; 沖縄=8'), row('0.7; 北海道=35; 広島,和歌山=25'), row('0.7; 熊本=70; 沖縄=50; 大分,宮崎=40; 福岡=16; 鹿児島=15; 奈良=8; 佐賀,長崎=6'), row('0.7; 富山=50; 石川=4')] },
    { id: 'mozoshi', text: '自由研究の発表で使う、大きな白い紙は？', options: ['模造紙（もぞうし）', 'B紙（びーし）', '大洋紙（たいようし）', 'ガンピ', '鳥の子用紙', '広用紙（ひろようし）'],
      L: [row('95; 愛知,岐阜=28; 三重=72; 新潟=32; 富山=42; 愛媛=38; 香川=48; 佐賀,熊本=40; 沖縄=80; 福岡,長崎=82'), row('0.7; 愛知,岐阜=70; 三重=24'), row('0.7; 新潟=65'), row('0.7; 富山=55'), row('0.7; 愛媛=60; 香川=50; 沖縄=12; 徳島,高知=5'), row('0.7; 佐賀,熊本=57; 福岡,長崎=14; 鹿児島,大分,宮崎=6')] },
    { id: 'mochi', text: '子どものころ、家のお雑煮に入っていた餅は？', options: ['四角い餅', '丸い餅', 'あんこ入りの丸餅', '小豆のお汁に入った餅', 'お雑煮は食べなかった'],
      L: [row('86; 近畿,中国地方,四国,九州・沖縄=12; 三重,岐阜,石川,福井,和歌山=45; 鹿児島=42; 高知=40; 山形=62; 岩手=74; 沖縄=12; 鳥取,島根=8'), row('10; 近畿,中国地方,四国,九州・沖縄=82; 三重,岐阜,石川,福井,和歌山=50; 鹿児島=52; 高知=54; 山形=34; 岩手=22; 沖縄=22; 香川=42; 鳥取=48; 島根=62'), row('0.6; 香川=48; 愛媛,徳島=3'), row('0.6; 鳥取=42; 島根=28; 石川=3'), row('3; 沖縄=65')] },
    { id: 'suteru', text: '家の人は「ゴミを捨てる」を何と言ってた？', options: ['捨てる', 'ほかす・ほる', 'なげる'],
      L: [row('92; 北海道・東北=35; 近畿=40; 三重=66; 徳島=70; 東京,神奈川=97; 新潟=80'), row('3; 近畿=58; 三重=30; 徳島=26; 香川=12; 岐阜,愛知,福井,石川=10'), row('2; 北海道・東北=62; 新潟=16; 茨城,栃木=12')] },
    { id: 'yuki', text: '子どものころの冬。雪かきは？', options: ['毎年の仕事だった', '何年かに一度', 'ほぼしたことがない', '雪が積もるのを見たことがない'],
      L: [row('4; 北海道,青森,秋田,山形,新潟=92; 岩手,富山,石川,福井,長野=82; 福島,鳥取=62; 宮城,島根=42; 岐阜,滋賀=36; 群馬,京都=16; 兵庫,広島,栃木=12; 沖縄=0.3; 宮崎,高知,鹿児島=1'), row('34; 北海道,青森,秋田,山形,新潟=6; 岩手,富山,石川,福井,長野=15; 福島,鳥取=26; 宮城,島根,岐阜,滋賀=40; 関東=50; 山梨=55; 沖縄=0.5; 宮崎,高知,静岡,鹿児島,和歌山=12'), row('56; 北海道,青森,秋田,山形,新潟=2; 岩手,富山,石川,福井,長野=3; 福島,鳥取=11; 宮城,島根,岐阜,滋賀=20; 関東=44; 山梨=36; 沖縄=8; 宮崎,高知,静岡,鹿児島,和歌山=66'), row('3; 北海道・東北,甲信越・北陸=0.5; 沖縄=91; 宮崎,高知,静岡,鹿児島,和歌山=20')] },
  ];
  // 地方ごとの追加質問。[質問, [選択肢, 県]…]。県のない地方では「どれもちがう」になる
  const LOCAL = [
    [['このなかで、地元でふつうに通じるのは？', ['手袋は「はく」もの', '北海道 青森'], ['「わ」だけで「私」', '青森'], ['「ジャス」で体操着', '宮城'], ['「しったげ」で「すごく」', '秋田'], ['「んだず」であいづち', '山形'], ['「さすけねえ」で「大丈夫」', '福島'], ['「じゃじゃじゃ」で驚く', '岩手']],
      ['いちばん身近だったスーパーは？', ['セイコーマート', '北海道'], ['ユニバース', '青森'], ['ジョイス', '岩手'], ['ウジエスーパー', '宮城'], ['いとく', '秋田'], ['ヤマザワ', '山形'], ['ヨークベニマル', '福島']],
      ['見ると「地元だ」と思う食べ物は？', ['ジンギスカン', '北海道'], ['せんべい汁', '青森'], ['福田パン', '岩手'], ['笹かまぼこ', '宮城'], ['きりたんぽ', '秋田'], ['牛肉としょうゆの芋煮', '山形'], ['ままどおる', '福島']]],
    [['「県民の日」や「都民の日」で、学校が休みだったのは？', ['10月1日', '東京'], ['10月28日', '群馬'], ['11月13日', '茨城'], ['11月14日', '埼玉'], ['6月15日', '千葉'], ['そんな休みはなかった', '神奈川 栃木']],
      ['いちばん身近だったスーパーは？', ['カスミ', '茨城'], ['かましん', '栃木'], ['フレッセイ', '群馬'], ['ヤオコー', '埼玉'], ['せんどう', '千葉'], ['サミット', '東京'], ['そうてつローゼン', '神奈川']],
      ['見ると「地元だ」と思う食べ物は？', ['干しいも', '茨城'], ['レモン牛乳', '栃木'], ['焼きまんじゅう', '群馬'], ['十万石まんじゅう', '埼玉'], ['みそピー', '千葉'], ['もんじゃ焼き', '東京'], ['シウマイ弁当', '神奈川']]],
    [['このなかで、地元でふつうに通じるのは？', ['職員室のことを「教務室」', '新潟'], ['新鮮で「きときと」', '富山'], ['うっとうしくて「いじっかしい」', '石川'], ['テレビの砂嵐が「じゃみじゃみ」', '福井'], ['「〜しちょ」で「するな」', '山梨'], ['やる気のことを「ずく」', '長野']],
      ['いちばん身近だったお店は？', ['原信・ナルス', '新潟'], ['大阪屋ショップ', '富山'], ['マルエー', '石川'], ['ハニー', '福井'], ['オギノ', '山梨'], ['ツルヤ', '長野']],
      ['見ると「地元だ」と思う食べ物は？', ['笹だんご', '新潟'], ['ます寿司', '富山'], ['ハントンライス', '石川'], ['ソースカツ丼', '福井'], ['ほうとう', '山梨'], ['野沢菜のおやき', '長野']]],
    [['このなかで、地元でふつうに通じるのは？', ['休み時間のことを「放課」', '愛知'], ['「〜だら？」で同意を求める', '静岡'], ['3日後のことを「ささって」', '三重 岐阜'], ['「机をつって」で運ぶ', '岐阜 愛知']],
      ['いちばん身近だったスーパーは？', ['バロー', '岐阜'], ['遠鉄ストア・しずてつストア', '静岡'], ['アオキスーパー', '愛知'], ['ぎゅーとら', '三重']],
      ['見ると「地元だ」と思う食べ物は？', ['鶏ちゃん（けいちゃん）', '岐阜'], ['さわやかのハンバーグ', '静岡'], ['味噌煮込みうどん', '愛知'], ['伊勢うどん', '三重']]],
    [['小中学校の思い出に近いのは？', ['学習船「うみのこ」に乗った', '滋賀'], ['「トライやる・ウィーク」があった', '兵庫'], ['鹿が近すぎて、珍しくない', '奈良'], ['遠足で太陽の塔を見た', '大阪'], ['修学旅行生をよく見かけた', '京都'], ['みかんは買わずに、もらう', '和歌山']],
      ['いちばん身近だったスーパーは？', ['平和堂', '滋賀'], ['フレスコ', '京都'], ['万代', '大阪'], ['マルアイ', '兵庫'], ['いそかわ', '奈良'], ['オークワ', '和歌山']],
      ['見ると「地元だ」と思う食べ物は？', ['サラダパン', '滋賀'], ['生八つ橋', '京都'], ['551の豚まん', '大阪'], ['いかなごのくぎ煮', '兵庫'], ['柿の葉寿司', '奈良'], ['グリーンソフト', '和歌山']]],
    [['このなかで、地元でふつうに通じるのは？', ['「がいな」で「大きい」', '鳥取'], ['「だんだん」で「ありがとう」', '島根'], ['「でーれー」「ぼっけえ」', '岡山'], ['「たいぎい」で「めんどう」', '広島'], ['「ぶち」と、語尾の「っちゃ」', '山口']],
      ['いちばん身近だったお店は？', ['まるごう', '鳥取'], ['みしまや', '島根'], ['天満屋ハピータウン', '岡山'], ['フレスタ', '広島'], ['丸久', '山口']],
      ['見ると「地元だ」と思う食べ物は？', ['牛骨ラーメン', '鳥取'], ['割子そば', '島根'], ['デミカツ丼', '岡山'], ['そば入りのお好み焼き', '広島'], ['瓦そば', '山口']]],
    [['このなかで、地元でふつうに通じるのは？', ['おなかが苦しくて「せこい」', '徳島'], ['味が濃くて「むつごい」', '香川'], ['散らかって「らっしもない」', '愛媛'], ['「〜しちゅう」「〜やき」', '高知']],
      ['いちばん身近だったスーパーは？', ['キョーエイ', '徳島'], ['マルナカ', '香川'], ['フジ', '愛媛'], ['サニーマート', '高知']],
      ['見ると「地元だ」と思う食べ物は？', ['フィッシュカツ', '徳島'], ['朝からうどん', '香川'], ['じゃこ天', '愛媛'], ['塩たたき', '高知']]],
    [['このなかで、地元でふつうに通じるのは？', ['「なんしよーと？」', '福岡'], ['「がばい」で「とても」', '佐賀'], ['「でんでらりゅう」を歌える', '長崎'], ['「あとぜき」の貼り紙', '熊本'], ['渋滞は「いっすんずり」', '大分'], ['「てげ」で「とても」', '宮崎'], ['黒板消しは「ラーフル」', '鹿児島'], ['「なんくるないさー」', '沖縄']],
      ['いちばん身近だったスーパーは？', ['マルキョウ', '福岡'], ['スーパーモリナガ', '佐賀'], ['エレナ', '長崎'], ['みやはら', '熊本'], ['マルミヤストア', '大分'], ['ながの屋', '宮崎'], ['タイヨー', '鹿児島'], ['サンエー', '沖縄']],
      ['見ると「地元だ」と思う食べ物は？', ['やわらかいうどん', '福岡'], ['シシリアンライス', '佐賀'], ['皿うどん', '長崎'], ['いきなり団子', '熊本'], ['とり天', '大分'], ['チキン南蛮', '宮崎'], ['白熊', '鹿児島'], ['ポーク玉子', '沖縄']]],
  ].map((qs, ri) => qs.map((q, qi) => {
    const op = q.slice(1), n = op.length;
    const L = op.map((o) => { const hit = o[1].split(' '), v = Array(47).fill(0.06 / n * 2); for (let k = R[ri][1]; k <= R[ri][2]; k++) v[k] = 0.18 / n; hit.forEach((h) => { v[NAMES.indexOf(h)] = 0.7 / op.filter((x) => x[1].split(' ').indexOf(h) >= 0).length; }); return v; });
    // 県の日の質問は、休みがなかったと答える人がほかの県にも多い
    if (ri === 1 && qi === 0) for (let k = 0; k < 47; k++) if (k < 7 || k > 13) L[5][k] = k === 18 ? 0.1 : 0.8; // 山梨は県民の日（11月20日）が休み
    const none = Array(47).fill(0.88); for (let k = R[ri][1]; k <= R[ri][2]; k++) none[k] = 0.14;
    return { id: 'r' + ri + '_' + qi, region: ri, text: q[0], options: op.map((o) => o[0]).concat('どれもちがう'), L: L.concat([none]) };
  }));
  const ALL = {}; COMMON.concat.apply(COMMON, LOCAL).forEach((q) => { ALL[q.id] = q; });
  Object.keys(ALL).forEach((id) => { const L = ALL[id].L.map((r) => r.slice()); for (let k = 0; k < 47; k++) { const s = L.reduce((a, r) => a + r[k], 0); L.forEach((r) => { r[k] /= s; }); } ALL[id].L = L; });

  function post(ans) { let p = PRIOR.slice(); ans.forEach((a) => { if (a.o < 0) return; const l = ALL[a.q].L[a.o]; p = p.map((x, k) => x * l[k]); }); const s = p.reduce((a, b) => a + b, 0); return p.map((x) => x / s); }
  const regions = (p) => R.map((r, i) => ({ i: i, name: r[0], p: p.slice(r[1], r[2] + 1).reduce((a, b) => a + b, 0) })).sort((a, b) => b.p - a.p);
  const order = (p) => p.map((x, i) => [i, x]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const MAX = 10;
  function next(ans) {
    if (ans.length < COMMON.length) return COMMON[ans.length];
    if (ans.length >= MAX) return null;
    const p = post(ans), used = ans.map((a) => a.q);
    if (ans.length > COMMON.length && Math.max.apply(null, p) >= 0.93) return null;
    // いちばん怪しい地方の質問から出す。「どれもちがう」と言われた地方は後回しにする
    const out = ans.filter((a) => ALL[a.q].region != null && ALL[a.q].options[a.o] === 'どれもちがう').map((a) => ALL[a.q].region);
    for (const r of regions(p).sort((a, b) => out.includes(a.i) - out.includes(b.i))) { const q = LOCAL[r.i].find((x) => used.indexOf(x.id) < 0); if (q) return q; }
    return null;
  }

  /* ---------- 地図（mini/freehand/prefs.js の輪郭を1枚に並べる） ---------- */
  const KX = 0.81, S = 40, X0 = 128.4, Y0 = 45.7; let SHAPES = null;
  function shapes() {
    if (SHAPES) return SHAPES;
    return (SHAPES = window.PREFS.map((q) => {
      const off = q.id === 47 ? [3.2, 16.4] : [0, 0], z = q.id === 47 ? 1.8 : 1; // 沖縄は左上の枠に寄せて、見えるように大きくする
      const X = (lon) => ((lon + off[0] - X0) * KX * S).toFixed(1), Y = (lat) => ((Y0 - lat - off[1]) * S).toFixed(1);
      return q.p.map((ring) => { let d = ''; for (let i = 0; i < ring.length; i += 2) d += (i ? 'L' : 'M') + X(q.c[0] + ring[i] * z / 1000) + ' ' + Y(q.c[1] + ring[i + 1] * z / 1000); return d + 'z'; }).join('');
    }));
  }
  const VB = '0 0 572 592', BOX = 'M20 176h140l44 -44V92';
  function map(fill, extra) { return '<svg viewBox="' + VB + '" role="img" aria-label="日本地図"' + (extra || '') + '><path d="' + BOX + '" fill="none" stroke="#22264B" stroke-width="2" stroke-dasharray="6 5"/>' + shapes().map((d, i) => '<path d="' + d + '" fill="' + fill(i) + '" stroke="#22264B" stroke-width="' + (fill(i) === '#fff' ? 0.8 : 1.4) + '" stroke-linejoin="round"/>').join('') + '</svg>'; }
  const heat = (r) => (i) => r.actual === FULL[i] && i !== r.k ? '#2B7FD6' : i === r.k ? '#C8321F' : i === r.top[1] || i === r.top[2] ? '#FFC94A' : '#fff';

  window.ATERU_PICK.shusshin = {
    id: 'shusshin', title: 'あなたの出身地当てます！', titleParts: ['あなたの', '出身地当てます！'],
    tagline: '絆創膏の呼び方で、だいたいバレます', description: '呼び方や食べ物の質問から、まず地方を、次に都道府県を当てます。いちばん長く育った場所を思い浮かべて答えてください。7〜10問・約1分。',
    theme: { accent: '#C8321F', accent2: '#FFC94A', bg: '#FFF1DC', ink: '#22264B' },
    pre: 'あなたが育ったのは…', thinking: '全国の方言と照らし合わせています…', checkTitle: '当たっていましたか？',
    notice: '呼び方は同じ県でも家や世代でちがいます。遊びの判定です。当てた県と「本当の県」は、改善のためアクセス解析に送ることがあります（名前などは扱いません）。地図：Made with Natural Earth',
    get art() {
      const c = ['#2DA866', '#58B7F0', '#FFD93B', '#FF9A3D', '#C8321F', '#9BD36A', '#F48FB1', '#FFB400'];
      const g = shapes().map((d, i) => '<path d="' + d + '" fill="' + c[R.findIndex((r) => i >= r[1] && i <= r[2])] + '" stroke="#22264B" stroke-width="2.4" stroke-linejoin="round"/>').join('');
      return '<svg viewBox="0 0 1200 630" preserveAspectRatio="xMidYMid slice"><rect width="1200" height="630" fill="#8AD3F2"/><path d="M0 520q75 -34 150 0t150 0t150 0t150 0t150 0t150 0t150 0t150 0V630H0z" fill="#5FBDE8"/><g transform="translate(330 14) scale(1.02)">' + g + '</g>' +
        '<g transform="translate(330 330)"><path d="M96 96L214 232" stroke="#22264B" stroke-width="58" stroke-linecap="round"/><path d="M100 100L210 228" stroke="#C98B4E" stroke-width="34" stroke-linecap="round"/><circle r="138" fill="#fff" fill-opacity=".72" stroke="#22264B" stroke-width="40"/><circle r="138" fill="none" stroke="#FFD93B" stroke-width="20"/><circle cx="-44" cy="-16" r="15" fill="#22264B"/><circle cx="44" cy="-16" r="15" fill="#22264B"/><path d="M-34 36q34 34 68 0" stroke="#22264B" stroke-width="13" fill="none" stroke-linecap="round"/></g></svg>';
    },
    skip: true, next: next,
    progress(ans) { return ans.length < 6 ? ans.length / 6 * 0.6 : Math.min(0.95, 0.6 + (ans.length - 6) * 0.13); },
    interlude(ans) {
      if (ans.length !== COMMON.length) return null;
      const r = regions(post(ans)), top = R[r[0].i];
      return '<p class="pre">においます。この空気は…</p><h2 class="answer">' + r[0].name + '</h2><p class="range">の人ですね？</p><div class="pk-figure">' + map((i) => i >= top[1] && i <= top[2] ? '#C8321F' : '#fff', ' style="max-width:320px;margin:auto"') + '</div><p class="sub">次点は' + r[1].name + '。ここから都道府県を当てます。</p>';
    },
    judge(ans) {
      const p = post(ans), o = order(p), k = o[0];
      const best = ans.filter((a) => a.o >= 0).map((a) => { const l = ALL[a.q].L[a.o]; return { q: ALL[a.q], o: a.o, w: l[k] / (l.reduce((x, y) => x + y, 0) / 47) }; }).filter((x) => x.q.options[x.o] !== 'どれもちがう').sort((a, b) => b.w - a.w);
      const pc = (x) => Math.max(1, Math.min(99, Math.round(p[x] * 100)));
      return { key: FULL[k], k: k, top: o.slice(0, 3), pc: o.slice(0, 3).map(pc), p: p, best: best, clue: best[0] ? best[0].q.options[best[0].o] : '', answer: FULL[k], range: '確信度 ' + pc(k) + '％', sub: ans.length + '問で判定' };
    },
    figure: (r) => '<div id="map">' + map(heat(r), ' style="max-width:340px;margin:auto"') + '</div>',
    panels: (r) => (r.clue ? '<div class="panel"><h3>決め手になった回答</h3><p class="pk-key">' + r.best.slice(0, 2).map((b) => b.q.text + '<br><strong>→ ' + b.q.options[b.o] + '</strong>').join('<br>') + '</p></div>' : '') +
      '<div class="panel"><h3>最後まで迷った3つ</h3><div class="pk-rows">' + r.top.map((k, i) => '<div class="' + (i ? '' : 'top') + '"><span>' + FULL[k] + '</span><i><b style="width:' + r.pc[i] + '%"></b></i><span>' + r.pc[i] + '％</span></div>').join('') + '</div></div>',
    checkUI: (r) => '<div class="pk-four"><button type="button" data-v="hit">' + r.answer + '、正解！</button><button type="button" data-v="miss">ちがう</button></div><div id="which" hidden><label for="pref" class="pk-hint" style="display:block;margin:14px 0 6px">本当はどこで育ちましたか？</label><select id="pref" class="btn btn-sub"><option value="">選んでください</option>' + R.map((g) => '<optgroup label="' + g[0] + '">' + FULL.slice(g[1], g[2] + 1).filter((n) => n !== r.answer).map((n) => '<option>' + n + '</option>').join('') + '</optgroup>').join('') + '</select></div>',
    bindCheck(el, r, done) {
      const b = el.querySelectorAll('[data-v]'), w = el.querySelector('#which'), sel = el.querySelector('#pref');
      const fin = (v) => { done(v); document.getElementById('map').innerHTML = map(heat(r), ' style="max-width:340px;margin:auto"'); };
      b.forEach((x) => { x.onclick = () => { b.forEach((y) => y.classList.toggle('on', x === y)); w.hidden = x.dataset.v === 'hit'; if (x.dataset.v === 'hit') fin(r.answer); else sel.focus(); }; });
      sel.onchange = () => { if (sel.value) fin(sel.value); };
    },
    verdict(r) {
      if (r.actual === r.answer) return { rank: '的中！', text: r.clue ? '「' + r.clue + '」でバレました。' : 'ほとんど勘です。' };
      const a = FULL.indexOf(r.actual), n = order(r.p).indexOf(a) + 1, same = (x) => R.findIndex((q) => x >= q[1] && x <= q[2]);
      if (n <= 3) return { rank: 'くやしい、' + n + '番手！', text: r.actual + 'も最後まで疑っていました。' };
      if (same(a) === same(r.k)) return { rank: '地方までは合ってた！', text: r.actual + 'は47都道府県中' + n + '番目の候補でした。' };
      return { rank: r.actual + '、擬態がうまい', text: r.answer + 'の人としてやっていけます。' };
    },
    shareText: (r) => '【あなたの出身地当てます！】' + (r.actual == null ? '「' + r.answer + 'ですね？」って言われた' : r.actual === r.answer ? '出身地が' + r.answer + 'だとバレた' + (r.clue ? '。決め手は「' + r.clue + '」' : '') : r.actual + '育ちなのに「' + r.answer + '」と言われた。擬態がうまいらしい'),
    drawCard(g, r, text) {
      const miss = r.actual && r.actual !== r.answer;
      text(miss ? r.actual + '育ちなのに…' : '私が育ったのは…', 64, 190, 34, 520, '#5E6278'); text(r.answer, 58, 335, 140, 580, this.theme.accent);
      text(r.verdict ? r.verdict.rank : r.range, 64, 425, 48, 560); if (r.clue) { text('決め手', 64, 505, 28, 300, '#5E6278'); text('「' + r.clue + '」', 52, 560, 38, 580); }
      g.save(); g.translate(640, 34); g.scale(0.98, 0.98); g.strokeStyle = '#22264B'; g.lineJoin = 'round';
      g.lineWidth = 2; g.setLineDash([6, 5]); g.stroke(new Path2D(BOX)); g.setLineDash([]); g.lineWidth = 1.2;
      const f = heat(r); shapes().forEach((d, i) => { const p = new Path2D(d); g.fillStyle = f(i); g.fill(p); g.stroke(p); }); g.restore();
    },
    _: { ALL: ALL, post: post, order: order, next: next, NAMES: NAMES, PRIOR: PRIOR, POP: POP, R: R, regions: regions },
  };
})();
