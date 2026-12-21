// 育成スロットのルール部分のテスト
// 使い方: node tools/slot-test.js
'use strict';
const assert = require('assert');
const { Engine, seeded } = require('../slot/engine/core.js');
const owarai = require('../slot/owarai/scenario.js');
const juken = require('../slot/juken/scenario.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; }
}
function autoplay(eng, s, rng, pickChoice) {
  let guard = 0;
  while (!s.ended && guard++ < 300) {
    if (s.pending) { eng.choose(s, pickChoice ? pickChoice(s) : 0, rng); continue; }
    eng.step(s, rng);
  }
  return s;
}
function fresh(eng, seed, pick) {
  const rng = seeded(seed);
  const s = eng.create(rng);
  const opts = eng.setupOptions(s, rng);
  eng.applySetup(s, pick ? pick(opts) : opts[0]);
  return { s, rng };
}

const eo = new Engine(owarai);
const ej = new Engine(juken);

test('段位：境目の値で正しい段位になる', () => {
  assert.strictEqual(eo.rank(0).name, '地下ライブ 1');
  assert.strictEqual(eo.rank(299).name, '地下ライブ 3');
  assert.strictEqual(eo.rank(300).name, 'フリーライブ 1');
  assert.strictEqual(eo.rank(2289).name, 'ブレイク候補 2');
  assert.strictEqual(eo.rank(2490).name, '売れっ子');
  assert.strictEqual(eo.rank(99999).pt, 3600);
  assert.strictEqual(eo.rank(-5).pt, 0);
});

test('グレード：閾値どおりに F〜SS', () => {
  const g = (p) => eo.grade(p).name;
  assert.deepStrictEqual([0, 3, 4, 9, 10, 18, 28, 40, 54, 69, 70, 200].map(g), ['F', 'F', 'E', 'E', 'D', 'C', 'B', 'A', 'S', 'S', 'SS', 'SS']);
  assert.strictEqual(eo.grade(5).remaining, 5);
});

test('同じ種なら同じ結果になる（再現性）', () => {
  const a = autoplay(eo, fresh(eo, 42).s, seeded(1));
  const b = autoplay(eo, fresh(eo, 42).s, seeded(1));
  assert.deepStrictEqual(a.result, b.result);
  assert.deepStrictEqual(a.stats, b.stats);
});

test('芸人：前半は20ターン、2択は芸歴2・4・6・8年目の4回', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { s, rng } = fresh(eo, seed);
    autoplay(eo, s, rng);
    const choices = s.log.filter((e) => e.kind === 'choice').length;
    const turns = s.log.filter((e) => e.kind === 'turn').length;
    assert.strictEqual(turns, 20);
    assert.strictEqual(choices, 4);
    assert.deepStrictEqual(Object.keys(s.choicesDone).sort(), ['12', '16', '4', '8']);
  }
});

test('2択が出ている間は step が進まない', () => {
  const { s, rng } = fresh(eo, 3);
  for (let i = 0; i < 4; i++) eo.step(s, rng);
  assert.ok(s.pending, '4ターン後に2択が出る');
  assert.strictEqual(eo.step(s, rng), null);
  eo.choose(s, 1, rng);
  assert.strictEqual(s.pending, null);
  assert.ok(eo.step(s, rng));
});

test('2択の効果は×3で能力に入り、人気ptは変わらない', () => {
  const { s, rng } = fresh(eo, 5);
  for (let i = 0; i < 4; i++) eo.step(s, rng);
  const before = s.stats.slice(), pt = s.pt;
  const opt = s.pending.options[1];
  const ev = eo.choose(s, 1, rng);
  assert.strictEqual(s.pt, pt);
  if (!ev.failed) s.stats.forEach((v, i) => assert.strictEqual(v - before[i], opt.gains[i] * 3));
});

test('芸人：決勝進出ならブレイク編に入り、3回負けるか完走で終わる', () => {
  let finalists = 0;
  for (let seed = 1; seed <= 400 && finalists < 15; seed++) {
    const { s, rng } = fresh(eo, seed);
    autoplay(eo, s, rng);
    if (!s.ext.finalist) continue;
    finalists++;
    assert.ok(s.ended && s.result && owarai.endings[s.result.key]);
    assert.ok(s.attempts <= 3);
    const stageTurns = s.log.filter((e) => e.kind === 'stage');
    assert.ok(stageTurns.length >= 2);
  }
  assert.ok(finalists > 0, '決勝進出者が出る');
});

test('芸人：解散するとコンビ名が変わる', () => {
  for (let seed = 1; seed < 300; seed++) {
    const { s, rng } = fresh(eo, seed);
    for (let i = 0; i < 8; i++) { if (s.pending) eo.choose(s, 1, rng); eo.step(s, rng); }
    if (s.pending && s.pending.title === '相方と大ゲンカ') {
      const old = s.ext.combi;
      eo.choose(s, 0, rng);
      assert.notStrictEqual(s.ext.combi, old);
      assert.deepStrictEqual(s.ext.combiHistory, [old, s.ext.combi]);
      return;
    }
  }
  assert.fail('解散イベントが出なかった');
});

test('受験：文理選択で受験教科が伸びやすくなる', () => {
  const { s, rng } = fresh(ej, 8, (o) => o[2]);
  for (let i = 0; i < 6; i++) ej.step(s, rng);
  assert.strictEqual(s.pending.title, '文理選択');
  ej.choose(s, 1, rng);
  assert.strictEqual(s.ext.track, 'ri');
  assert.strictEqual(juken.rateMultiplier(s, 1), 1.2);
  assert.strictEqual(juken.rateMultiplier(s, 2), 0.8);
  assert.strictEqual(juken.rateMultiplier(s, 5), 1);
});

test('受験：判定は合格ラインとの差で A〜E', () => {
  const j = juken._judgeOf, line = 63, pt = (d) => (d - 35) * 90;
  assert.strictEqual(j(pt(66), line), 'A');
  assert.strictEqual(j(pt(63), line), 'B');
  assert.strictEqual(j(pt(60), line), 'C');
  assert.strictEqual(j(pt(57), line), 'D');
  assert.strictEqual(j(pt(56.9), line), 'E');
});

test('受験：不合格で浪人すると4ターン増え、最大2浪で終わる', () => {
  let checked = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const { s, rng } = fresh(ej, seed, (o) => o[4]);
    autoplay(ej, s, rng, (st) => 0); // 2択は先頭、合否後は「浪人」を選ぶ
    assert.ok(s.ended);
    assert.ok(s.attempts <= 3);
    assert.strictEqual(ej.totalTurns(s), 20 + 4 * (s.attempts - 1));
    assert.ok(juken.endings[s.result.key], 'エンディング ' + s.result.key);
    if (s.attempts === 3) checked++;
  }
  assert.ok(checked > 0, '2浪まで行くケースがある');
});

test('受験：合格した大学は滑り止めか第一志望のどれか', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { s, rng } = fresh(ej, seed, (o) => o[2]);
    autoplay(ej, s, rng, (st) => (st.pending.source === 'judge' ? st.pending.options.length - 1 : 0));
    const last = s.ext.exams[s.ext.exams.length - 1].results;
    assert.ok(last.length >= 1 && last.length <= 3);
    assert.ok(last[last.length - 1].first);
  }
});

test('セーブ：別の作品や版のデータは読み込まない', () => {
  const { s } = fresh(eo, 9);
  assert.ok(eo.migrate(JSON.parse(JSON.stringify(s))));
  assert.strictEqual(ej.migrate(s), null);
  assert.strictEqual(eo.migrate(Object.assign({}, s, { rulesVersion: 99 })), null);
  assert.strictEqual(eo.migrate(null), null);
});

test('どの終わり方でもエンディング・シェア文が作れる', () => {
  [[eo, owarai], [ej, juken]].forEach(([e, sc]) => {
    for (let seed = 1; seed <= 150; seed++) {
      const { s, rng } = fresh(e, seed, (o) => o[seed % o.length]);
      autoplay(e, s, rng, (st) => (seed % 2 ? 0 : st.pending.options.length - 1));
      assert.ok(s.result.title && s.result.facts.length === 4);
      assert.ok(sc.shareText(s, s.result).length < 140, 'シェア文が長すぎる');
    }
  });
});

console.log('\n' + passed + ' passed' + (process.exitCode ? ' (failures above)' : ''));
