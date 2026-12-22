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
    if (s.pending && s.pending.source === 'submit') { eng.submit(s, [s.ext.target], rng); continue; }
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
    const yearly = Object.keys(s.choicesDone).filter((k) => k.indexOf('surprise-') !== 0);
    const choices = yearly.length;
    const turns = s.log.filter((e) => e.kind === 'turn').length;
    assert.strictEqual(turns, 20);
    assert.strictEqual(choices, 4);
    assert.deepStrictEqual(yearly.sort(), ['12', '16', '4', '8']);
  }
});

test('2択が出ている間は step が進まない', () => {
  const { s, rng } = fresh(eo, 3);
  for (let i = 0; i < 4; i++) { if (s.pending) eo.choose(s, 1, rng); eo.step(s, rng); }
  assert.ok(s.pending, '4ターン後に2択が出る');
  assert.strictEqual(eo.step(s, rng), null);
  eo.choose(s, 1, rng);
  assert.strictEqual(s.pending, null);
  assert.ok(eo.step(s, rng));
});

test('2択の効果は×3で能力に入り、人気ptは変わらない', () => {
  const { s, rng } = fresh(eo, 5);
  for (let i = 0; i < 4; i++) { if (s.pending) eo.choose(s, 1, rng); eo.step(s, rng); }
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

test('受験：第一志望だけに出願すると結果は1校分', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const { s, rng } = fresh(ej, seed, (o) => o[2]);
    autoplay(ej, s, rng, (st) => (st.pending.source === 'judge' ? st.pending.options.length - 1 : 0));
    const last = s.ext.exams[s.ext.exams.length - 1].results;
    assert.strictEqual(last.length, 1);
    assert.ok(last[0].first);
  }
});

test('受験：方針は毎ターン3枚で、同じターンなら同じ3枚。出ていない方針は選べない', () => {
  const { s, rng } = fresh(ej, 4);
  const a = juken.actions(s).map((x) => x.id);
  assert.strictEqual(new Set(a).size, 3);
  assert.deepStrictEqual(juken.actions(s).map((x) => x.id), a);
  assert.ok(!a.includes('past'), '高1で過去問は出ない');
  const turn = s.turn;
  assert.throws(() => ej.step(s, rng, 'past'));
  assert.strictEqual(s.turn, turn);
});

test('受験：体力は方針どおり増減し、35以上なら体調不良にならない', () => {
  assert.strictEqual(juken._sickRisk(35), 0);
  assert.ok(juken._sickRisk(10) > juken._sickRisk(30));
  for (let seed = 1; seed <= 200; seed++) {
    const { s, rng } = fresh(ej, seed);
    const c = juken.actions(s)[1];
    const ev = ej.step(s, rng, c.id);
    assert.strictEqual(s.ext.stamina, 80 + c.cost);
    assert.strictEqual(ev.act.sick, false);
  }
});

test('受験：体力が低いまま攻めると、体調不良で偏差値が上がらない', () => {
  let sick = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const { s, rng } = fresh(ej, seed);
    s.ext.stamina = 5;
    const pt = s.pt;
    const ev = ej.step(s, rng, juken.actions(s)[1].id);
    if (ev.act.sick) { sick++; assert.strictEqual(ev.tag, 'SICK'); assert.ok(s.pt <= Math.max(pt, s.floorStart + 100)); }
  }
  assert.ok(sick > 60, '体調不良 ' + sick);
});

test('受験：出願は第一志望を含む3校まで。前に受けるほど本命の日の体力が減る', () => {
  const { s, rng } = fresh(ej, 11, (o) => o[2]);
  while (!(s.pending && s.pending.source === 'submit')) { if (s.pending) ej.choose(s, 0, rng); else ej.step(s, rng); }
  assert.strictEqual(ej.step(s, rng), null, '出願前は進まない');
  assert.throws(() => ej.submit(s, ['aoba'], rng));
  assert.throws(() => ej.submit(s, ['aoba', 'toto', 'meisei', 'teito'], rng));
  assert.throws(() => ej.submit(s, ['meisei', 'meisei'], rng));
  assert.ok(s.pending, '不正な出願では消えない');
  s.ext.stamina = 60;
  const days = juken.schoolList(s); const me = days.find((x) => x.first);
  assert.strictEqual(new Set(days.map((x) => x.day)).size, 5);
  const before = days.filter((x) => x.day < me.day), alone = juken.examPlan(s, ej, ['meisei'])[0];
  assert.strictEqual(alone.stamina, 60);
  if (before.length) assert.ok(juken.examPlan(s, ej, ['meisei', before[0].id]).find((x) => x.first).stamina < 60);
  ej.submit(s, ['meisei', 'aoba'], rng);
  assert.strictEqual(s.ext.exams[0].results.length, 2);
});

test('受験：第一志望より上の大学に受かると「まさかの上位合格」', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const { s, rng } = fresh(ej, seed);
    while (!(s.pending && s.pending.source === 'submit')) { if (s.pending) ej.choose(s, 1, rng); else ej.step(s, rng); }
    ej.submit(s, ['aoba', 'meisei', 'teito'], rng);
    const res = s.ext.exams[0].results;
    if (res.some((x) => x.passed && !x.first)) {
      assert.ok(s.ended); assert.strictEqual(s.result.key, 'upset');
      const top = res.filter((x) => x.passed).sort((a, b) => b.star - a.star)[0];
      assert.ok(s.result.facts[0][1].startsWith(top.name)); return;
    }
  }
  assert.fail('上位合格が出なかった');
});

test('受験：前の版の途中データを引き継いで最後まで遊べる', () => {
  const { s, rng } = fresh(ej, 21);
  const old = JSON.parse(JSON.stringify(s));
  old.rulesVersion = 1; delete old.ext.stamina; delete old.ext.past; delete old.ext.sick;
  const m = ej.migrate(old);
  assert.ok(m && m.ext.stamina === 70);
  autoplay(ej, m, rng);
  assert.ok(m.result);
});

test('芸人：活動カードは人気・芸・勝負の3枚で、能力の上乗せが入る', () => {
  const { s, rng } = fresh(eo, 6);
  const a = owarai.actions(s);
  assert.strictEqual(a.length, 3);
  assert.deepStrictEqual(owarai.actions(s), a);
  const other = Object.keys(owarai._acts).find((id) => !a.some((x) => x.id === id));
  assert.throws(() => eo.step(s, rng, other));
  const ev = eo.step(s, rng, a[1].id);
  owarai._acts[a[1].id].gains.forEach((g, i) => assert.ok(ev.deltas[i] >= g));
});

test('芸人：突発イベントは重複せず、2年ごとの2択とも重ならない', () => {
  const seenAll = new Set(); let n = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { s, rng } = fresh(eo, seed);
    const own = [];
    while (!s.ended) {
      if (s.pending) {
        if (s.pending.surprise) { own.push(s.pending.key); assert.ok(![4, 8, 12, 16, 20].includes(s.turn)); assert.strictEqual(s.phase, 'main'); }
        eo.choose(s, seed % 2, rng); continue;
      }
      eo.step(s, rng);
    }
    assert.strictEqual(new Set(own).size, own.length);
    own.forEach((k) => seenAll.add(k)); n += own.length;
  }
  assert.strictEqual(seenAll.size, owarai._surprises.length, '全種類が出る');
  assert.ok(n / 300 > 3 && n / 300 < 6, '平均 ' + n / 300);
});

test('芸人：突発イベントの結果どおりに人気ptと能力が動く', () => {
  owarai._surprises.forEach((e) => e.choices.forEach((c, i) => [0, 0.999].forEach((roll) => {
    const { s } = fresh(eo, 7);
    s.stuck = false; s.pt = 1000; s.peakPt = 1000; const before = s.stats.slice();
    s.pending = { source: 'choice', surprise: true, key: 'surprise-' + e.id, title: e.title, options: e.choices };
    const ev = eo.choose(s, i, () => roll);
    const failed = roll < c.risk.chance; const v = c.effect.split(':');
    assert.strictEqual(ev.failed, failed);
    assert.strictEqual(s.pt - 1000, Number(v[failed ? 2 : 1]), e.id);
    assert.strictEqual(s.peakPt, Math.max(1000, s.pt));
    if (!failed) s.stats.forEach((x, k) => assert.strictEqual(x - before[k], c.gains[k] * 3));
  })));
  const { s } = fresh(eo, 7);
  s.stuck = true; s.pt = 280;
  owarai.effect(s, 'pt:170:-70', eo, false);
  assert.strictEqual(s.pt, 299, '伸び悩み枠の上限は超えない');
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
