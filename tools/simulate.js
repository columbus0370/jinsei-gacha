#!/usr/bin/env node
/* バランス確認：ランダムに遊ぶプレイを自動でN回走らせ、出方を集計する。
 * 使い方: node tools/simulate.js games/kaishain [回数=1000] [--write]
 * --write を付けると、称号とエンディングの理論上の出現率を games/<id>/rates.js に書き出す。
 */
'use strict';
const path = require('path');
const fs = require('fs');
const { Engine, makeRng } = require('../engine/core.js');

const dir = path.resolve(process.argv[2] || 'games/kaishain');
const N = parseInt(process.argv[3] || '1000', 10);
const write = process.argv.includes('--write');
const sc = require(path.join(dir, 'scenario.js'));
const eng = new Engine(sc);

const tally = (m, k) => { m[k] = (m[k] || 0) + 1; };
const ranks = {}, endings = {}, titles = {}, best = {};
let god = 0, worst = 0, fired = 0, turns = 0, lifetime = 0, assets = 0;
const pick = makeRng(12345);

for (let i = 0; i < N; i++) {
  const s = eng.newGame(1000 + i);
  let guard = 0;
  while (!s.ended && guard++ < 100) {
    if (eng.fireAvailable(s) && pick() < 0.6) { eng.chooseFire(s); break; }
    const ch = eng.getChoices(s);
    eng.choose(s, ch[Math.floor(pick() * ch.length)].id);
  }
  const e = s.ending;
  tally(ranks, e.rank); tally(endings, e.id); tally(best, e.bestTitle);
  e.titles.forEach((t) => tally(titles, t));
  if (s.counters.god) god++;
  if (s.counters.worst) worst++;
  if (s.flags.fired) fired++;
  turns += s.turn; lifetime += s.counters.lifetime || 0; assets += s.stats.assets || 0;
}

const pct = (n) => Math.round((n / N) * 1000) / 10;
const show = (label, m, order) => {
  console.log('\n■ ' + label);
  (order || Object.keys(m).sort((a, b) => m[b] - m[a])).forEach((k) => console.log('  ' + String(k).padEnd(14) + String(pct(m[k] || 0)).padStart(6) + '%'));
};
console.log(sc.title + ' / ' + N + '回');
show('ランク', ranks, sc.ranks.map((r) => r.name));
show('エンディング', endings, sc.endings.map((e) => e.id));
show('称号（1回でも付いた割合）', titles, sc.titles.map((t) => t.id));
console.log('\n■ その他');
console.log('  神イベントに1回以上当たった ' + pct(god) + '%');
console.log('  最悪イベントに1回以上当たった ' + pct(worst) + '%');
console.log('  FIRE ' + pct(fired) + '%');
console.log('  平均ターン数 ' + (turns / N).toFixed(1) + ' / ' + eng.totalTurns);
if (lifetime) console.log('  平均生涯年収 ' + Math.round(lifetime / N) + '万円 / 平均最終資産 ' + Math.round(assets / N) + '万円');
const never = sc.titles.filter((t) => !titles[t.id]).map((t) => t.id);
if (never.length) console.log('  一度も出なかった称号: ' + never.join(', '));

if (write) {
  const tRates = {}, eRates = {};
  sc.titles.forEach((t) => { tRates[t.id] = Math.max(0.1, pct(titles[t.id] || 0)); });
  sc.endings.forEach((e) => { eRates[e.id] = Math.max(0.1, pct(endings[e.id] || 0)); });
  const out = '/* tools/simulate.js が自動生成（' + N + '回の自動プレイによる理論上の出現率・%）。手で編集しない。 */\n' +
    'window.SCENARIO_RATES = ' + JSON.stringify({ runs: N, titles: tRates, endings: eRates }, null, 1) + ';\n';
  fs.writeFileSync(path.join(dir, 'rates.js'), out);
  console.log('\nrates.js を書き出しました');
}
