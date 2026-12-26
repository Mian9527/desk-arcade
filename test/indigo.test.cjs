'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const E = require('../release/public/indigo/engine.js');
const {tiers, levels} = require('../release/public/indigo/levels.js');

test('青靛坊 · 一缸双单同时消耗两色，剩下的单只涨一次，候单不能连交', () => {
  const s = E.start(1, levels[0]);
  const ready = E.play(E.play(s, 2), 0);
  const before = structuredClone(ready);
  assert.deepEqual(ready.racks[0], [0, 2]);
  assert.deepEqual(ready.scores, [5, 11]);
  assert.deepEqual(ready.market.map(o => o.price), [4, 3, 2]);
  assert.deepEqual(E.move(ready, 1).hits.map(o => o.code), [1, 7]);
  const end = E.play(ready, 1);
  assert.deepEqual(ready, before);
  assert.deepEqual(end.scores, [12, 11]);
  assert.deepEqual(end.racks[0], [1]);
  assert.deepEqual(end.market.map(o => o.price), [2, 2, 3]);
  assert.deepEqual(end.market.slice(0, 2).map(o => o.code), before.next.slice(0, 2));
  assert.deepEqual(end.next.slice(-2), [1, 7]);
  assert.equal(E.winner(end), 0);
  assert.deepEqual(E.options(end), []);
  assert.throws(() => E.play(end, 2));
});

test('第二关只变对手的底布，必须改走抢单、借缸，双方分别计分', () => {
  const a = E.start(1, levels[0]), b = E.start(2, levels[1]);
  assert.deepEqual(a.market, b.market);
  assert.deepEqual(a.next, b.next);
  assert.deepEqual(a.racks[1], [1]);
  assert.deepEqual(b.racks[1], [0]);
  const first = E.play(b, 1);
  assert.equal(E.choose(first), 0);
  const last = E.play(first, 0);
  assert.equal(E.move(last, 0).cost, 1);
  assert.deepEqual(E.play(last, 0).scores, [12, 11]);
});

test('重复备布无效，能交单则可重选；底布按先后换色，借缸备布也送分', () => {
  const g = {...E.start(7), racks:[[0, 1], []], last:2,
    market:[{code:0,price:4},{code:7,price:3},{code:6,price:2}], next:[2, 4]};
  assert.equal(E.move(g, 1), null);
  for (const c of [1, -1, 3, 0.5, null, '0', NaN]) assert.throws(() => E.play(g, c));
  const repeat = E.play(g, 0);
  assert.deepEqual(repeat.racks[0], [1, 0]);
  assert.deepEqual(repeat.scores, [4, 0]);
  assert.equal(E.move(g, 2).drop, 0);
  const prep = E.play(g, 2);
  assert.deepEqual(prep.racks[0], [1, 2]);
  assert.deepEqual(prep.scores, [0, 1]);
  assert.deepEqual(prep.market, g.market);
  assert.deepEqual(prep.next, g.next);
});

test('关卡按四级分组，每级 20 关，个人选缸次数随难度递增', () => {
  assert.deepEqual(tiers.map(t => t.name), ['入门','进阶','困难','大师']);
  assert.equal(levels.length, 80);
  assert.equal(new Set(levels.map(l => l.name)).size, 80);
  for (const [i, lv] of levels.entries()) {
    assert.equal(lv.id, i + 1);
    assert.equal(lv.tier, Math.floor(i / 20));
    const s = E.start(1, lv);
    assert.equal(s.limit, 3 + 2 * lv.tier);
    assert.equal(s.level, lv.id);
    assert.equal(s.next.length, 6);
    assert.deepEqual(s, E.start(91, lv));
  }
});

test('十轮起局、补单和重试可重复，公开信息相同时电脑不看以后的随机数', () => {
  for (let seed = 0; seed < 120; seed++) {
    const start = E.start(seed);
    assert.deepEqual(start, E.start(seed));
    assert.ok(new Set(start.market.map(o => E.from(o.code))).size >= 2);
    assert.ok(new Set(start.market.map(o => E.to(o.code))).size >= 2);
    let s = start;
    for (let k = 0; k < 20; k++) {
      assert.equal(E.winner(s), null);
      const depth = k % 2 === seed % 2 ? 1 : 3;
      const c = E.choose(s, depth);
      assert.equal(E.choose({...s, seed:seed + 537}, depth), c);
      const m = E.move(s, c);
      const t = E.play(s, c);
      assert.equal(t.scores[m.i], s.scores[m.i] + m.earned);
      assert.equal(t.scores[1-m.i], s.scores[1-m.i] + m.cost);
      assert.ok(t.racks.every(r => r.length <= 2 && r.length === new Set(r).size));
      assert.equal(t.next.length, 2);
      assert.equal(new Set([...t.market.map(o => o.code), ...t.next]).size, 5);
      assert.ok(t.market.every(o => o.price >= 2 && o.price <= 4));
      s = t;
    }
    assert.equal(E.winner(s), s.scores[0] >= s.scores[1] ? 0 : 1);
    assert.equal(E.winner({...s, scores:[13, 13]}), 0);
    assert.equal(E.choose(s), -1);
    assert.deepEqual(start, E.start(seed));
  }
});

test('交双单后只加价一次，四分封顶，新补两单均为两分', () => {
  const s = {...E.start(123), racks:[[0, 2], [2]],
    market:[{code:7,price:4},{code:4,price:4},{code:1,price:3}], next:[3, 6]};
  const t = E.play(s, 1);
  assert.deepEqual(t.market, [{code:3,price:2},{code:4,price:4},{code:6,price:2}]);
  assert.deepEqual(t.scores, [7, 0]);
  assert.deepEqual(t.racks, [[1], [2]]);
});

test('十轮失利只在最近四次选择确有反胜路径时才给出改招点，覆盖换先', () => {
  function canWin(s, human, depth) {
    if (E.winner(s) !== null) return E.winner(s) === human;
    const legal = s.moves % 2 === human ? E.options(s).map(m => m.c) : [E.choose(s, depth)];
    return legal.some(c => canWin(E.play(s, c), human, depth));
  }
  const outcomes = new Set();
  for (let seed = 0; seed < 60; seed++) {
    let s = E.start(seed);
    const human = seed % 2, depth = (seed & 2) ? 3 : 1, log = [];
    while (E.winner(s) === null) {
      const c = s.moves % 2 === human ? E.options(s)[0].c : E.choose(s, depth);
      log.push({before:s, m:E.move(s, c)});
      s = E.play(s, c);
    }
    if (E.winner(s) === human) continue;
    let expected = -1;
    for (let i = 18 + human; i >= 12 + human; i -= 2) {
      const {before, m} = log[i];
      if (E.options(before).some(a => a.c !== m.c && canWin(E.play(before, a.c), human, depth))) {
        expected = i;
        break;
      }
    }
    outcomes.add(expected >= 0);
    assert.equal(E.replayPoint(log, human, depth), expected);
  }
  assert.equal(outcomes.size, 2);
});
