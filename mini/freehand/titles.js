/* 地方と称号の一覧（画面に依存しない。Nodeでも動く）
 * ids の県がすべて need% 以上になると獲得。test がある称号は、記録全体を見て決める。
 * 称号は記録（best）から毎回計算する。最高%は下がらないので、一度取った称号は消えない。
 */
var PASS = 70, GOLD = 90;
var REGIONS = [
  { name: '北海道', ids: [1], t70: '北の開拓者', t90: '北の大地の主' },
  { name: '東北', ids: [2, 3, 4, 5, 6, 7], t70: '奥州の独眼竜', t90: 'みちのくの帝王' },
  { name: '関東', ids: [8, 9, 10, 11, 12, 13, 14], t70: '坂東の荒武者', t90: '関八州の将軍' },
  { name: '中部', ids: [15, 16, 17, 18, 19, 20, 21, 22, 23], t70: 'アルプスの番人', t90: '東も西も名乗れる太守' },
  { name: '近畿', ids: [24, 25, 26, 27, 28, 29, 30], t70: '上方の顔役', t90: '畿内の関白' },
  { name: '中国', ids: [31, 32, 33, 34, 35], t70: '山陰山陽の大旦那', t90: '西国の覇王' },
  { name: '四国', ids: [36, 37, 38, 39], t70: '四国の船頭', t90: '四国統一の英雄' },
  { name: '九州・沖縄', ids: [40, 41, 42, 43, 44, 45, 46, 47], t70: '九州の豪族', t90: '九州の大王' }
];
var TITLES = (function () {
  const vals = (b) => Object.values(b), over = (b, n) => vals(b).filter((v) => v >= n).length;
  const list = [];
  REGIONS.forEach((r) => {
    list.push({ group: '地方の称号', name: r.t70, how: r.name + (r.ids.length > 1 ? 'をすべて' : 'を') + '70%以上', ids: r.ids, need: PASS });
    list.push({ group: '地方の称号', name: r.t90, how: r.name + (r.ids.length > 1 ? 'をすべて' : 'を') + '90%以上', ids: r.ids, need: GOLD });
  });
  [['はじめの一国', 1], ['十カ国の大名', 10], ['日本の半分の主', 24], ['天下人', 47]].forEach((a) =>
    list.push({ group: '全国の称号', name: a[0], how: a[1] === 47 ? '47都道府県すべて70%以上' : '70%以上を' + a[1] + '県', count: a[1], need: PASS }));
  list.push({ group: '全国の称号', name: '生ける日本地図', how: '47都道府県すべて90%以上', count: 47, need: GOLD });
  list.push({ group: '全国の称号', name: '全国行脚の達人', how: '47都道府県を1回ずつ描く', count: 47, need: 0 });
  [
    ['海を知らぬ一族', '海なし県8つを70%以上', [9, 10, 11, 19, 20, 21, 25, 29]],
    ['日本海の荒波船長', '日本海側の12府県を70%以上', [2, 5, 6, 15, 16, 17, 18, 26, 28, 31, 32, 35]],
    ['満員電車の支配者', '東京・愛知・大阪を70%以上', [13, 23, 27]],
    ['湯けむり仙人', '群馬・兵庫・愛媛・大分を70%以上', [10, 28, 38, 44]],
    ['くだもの長者', '青森・山梨・和歌山・岡山を70%以上', [2, 19, 30, 33]],
    ['山に呼ばれし者', '「山」がつく6県を70%以上', [6, 16, 19, 30, 33, 35]],
    ['島なのに陸の人', '「島」がつく5県を70%以上', [7, 32, 34, 36, 46]],
    ['福をかき集める人', '福島・福井・福岡を70%以上', [7, 18, 40]],
    ['小さくても一国の主', '香川・大阪・東京を70%以上', [13, 27, 37]],
    ['広すぎる土地の地主', '北海道・岩手・福島を70%以上', [1, 3, 7]]
  ].forEach((a) => list.push({ group: 'テーマの称号', name: a[0], how: a[1], ids: a[2], need: PASS }));
  list.push({ group: 'おまけの称号', name: '県の生き写し', how: 'どこかの県で100%を出す', test: (m) => vals(m.best).some((v) => v >= 100) });
  list.push({ group: 'おまけの称号', name: '幻の県の発見者', how: '10%未満を出す', test: (m) => !!m.low || vals(m.best).some((v) => v < 10) });
  list.forEach((t) => {
    t.now = (m) => t.test ? +t.test(m) : t.ids ? t.ids.filter((i) => m.best[i] >= t.need).length : Math.min(t.count, over(m.best, t.need));
    t.max = t.test ? 1 : t.ids ? t.ids.length : t.count;
    t.has = (m) => t.now(m) >= t.max;
  });
  return list;
})();
if (typeof module !== 'undefined') module.exports = { REGIONS: REGIONS, TITLES: TITLES };
