'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const E = require('../release/public/indigo/engine.js');
const {levels} = require('../release/public/indigo/levels.js');

// 独立穷举，不用游戏的出招、计分或搜索函数。每份订单只在这一手开始时匹配一次。
function branch(s, c) {
  const i = s.moves % 2;
  const rack = s.racks[i].slice(), scores = s.scores.slice(), next = s.next.slice();
  const taken = [];
  const market = s.market.map(({code, price}) => {
    const index = rack.indexOf(Math.floor(code / 3));
    if (index < 0 || code % 3 !== c) return {code, price};
    rack.splice(index, 1);
    scores[i] += price;
    taken.push(code);
    return {code: next.shift(), price: 2};
  });
  if (!taken.length && rack.includes(c)) return null;
  if (taken.length) {
    for (const o of market) if (s.market.some(old => old.code === o.code)) o.price = Math.min(4, o.price + 1);
    next.push(...taken);
  }
  if (c === s.last) scores[1-i]++;
  const kept = rack.filter(x => x !== c);
  kept.push(c);
  const racks = s.racks.slice();
  racks[i] = kept.slice(-2);
  return {market, next, racks, scores, last:c, moves:s.moves + 1, limit:s.limit};
}

// 用终局真实分差求双方最优值；平局先手赢。同价值时水獭依次优先得分、多留布、缸序。
function oracle(s) {
  if (s.moves === s.limit) {
    const value = s.scores[0] - s.scores[1];
    return {value, paths:1, winners:Number(value >= 0), line:[]};
  }
  const player = s.moves % 2, choices = [];
  for (let c = 0; c < 3; c++) {
    const t = branch(s, c);
    if (!t) continue;
    const next = oracle(t);
    choices.push({...next, c, immediate:t.scores[player], kept:t.racks[player].length, line:[c, ...next.line]});
  }
  if (!choices.length) throw Error('无合法选缸');
  if (player === 1) {
    return choices.sort((a, b) => a.value - b.value || b.immediate - a.immediate || b.kept - a.kept || a.c - b.c)[0];
  }
  const best = choices.sort((a, b) => b.value - a.value)[0];
  return {...best, winners:choices.reduce((n, x) => n + x.winners, 0), paths:choices.reduce((n, x) => n + x.paths, 0)};
}

function canonical({racks, deck}) {
  // 忽略桌上三张单的位置、价格、分差和补单顺序，连整体换色的相同起局也排除。
  return ['012','021','102','120','201','210'].map(p => {
    const ids = deck.slice(0, 3).map(x => p[Math.floor(x/3)] + p[x%3]).sort();
    return racks.map(r => r.map(c => p[c]).join('')).join('-') + ':' + ids.join('/');
  }).sort()[0];
}

test('80 个起局互异，非颜色置换；顺序、底布、单价与分差有效', () => {
  assert.equal(new Set(levels.map(canonical)).size, 80);
  for (const level of levels) {
    assert.deepEqual(level.deck.slice().sort(), [0,1,2,3,4,5,6,7,8]);
    assert.equal(level.prices.length, 3);
    assert.ok(level.prices.every(x => [2,3,4].includes(x)));
    assert.ok(level.gap > 0);
    for (const rack of level.racks) {
      assert.equal(new Set(rack).size, rack.length);
      assert.ok([1,2].includes(rack.length) && rack.every(c => [0,1,2].includes(c)));
    }
  }
});

test('穷举全部 80 关，每关仅一条通关路线；每次选缸都有取舍且各级路线数递增', () => {
  const ranges = [[], [], [], []];
  for (const lv of levels) {
    let s = E.start(9, lv);
    const answer = oracle(s), id = '第 ' + lv.id + ' 关';
    assert.equal(answer.winners, 1, id);
    assert.ok(answer.value >= 0, id);
    ranges[lv.tier].push(answer.paths);
    for (const c of answer.line) {
      if (s.moves % 2) assert.equal(E.choose(s), c, id);
      else assert.ok(E.options(s).length >= 2, id);
      const expected = branch(s, c);
      s = E.play(s, c);
      for (const key of Object.keys(expected)) assert.deepEqual(s[key], expected[key], id + ' ' + key);
    }
    assert.equal(E.winner(s), 0, id);
    assert.equal(s.scores[0] - s.scores[1], answer.value, id);
  }
  for (let i = 1; i < ranges.length; i++) assert.ok(Math.min(...ranges[i]) > Math.max(...ranges[i-1]));
});

test('逐一实走所有玩家路线，回退点必须是首次走偏的那一手', () => {
  for (const lv of levels) {
    const start = E.start(0, lv);
    const correct = oracle(start);
    let total = 0, won = 0;
    const log = [];
    function check(s) {
      if (E.winner(s) !== null) {
        total++;
        if (E.winner(s) === 0) {
          won++;
          assert.deepEqual(log.map(r => r.m.c), correct.line);
        } else {
          const firstMistake = log.findIndex((r, i) => r.m.c !== correct.line[i]);
          assert.equal(firstMistake % 2, 0, lv.name);
          assert.equal(E.replayPoint(log, 0, 3), firstMistake, lv.name);
        }
        return;
      }
      const actions = s.moves % 2 === 0 ? E.options(s) : [E.move(s, E.choose(s))];
      for (const m of actions) {
        log.push({before:s, m});
        check(E.play(s, m.c));
        log.pop();
      }
    }
    check(start);
    assert.equal(total, correct.paths, lv.name);
    assert.equal(won, 1, lv.name);
  }
});

test('进度只认有效关号，可跨难度续玩、全通重玩，重复通关不重复计数', () => {
  const {progress} = require('../release/public/indigo/levels.js');
  let memory = '{"last":42,"cleared":[0,1,1,2.5,-1,"7",81]}';
  const store = () => ({getItem:() => memory, setItem:(key, value) => { memory = value; }});
  const a = progress(store), b = progress(store);
  assert.deepEqual([...a.cleared], [1]);
  assert.equal(a.current().id, 42);
  a.save(20, true);
  assert.equal(a.current().id, 21);
  b.save(42, true);
  b.save(42, true);
  a.read();
  assert.deepEqual([...a.cleared], [1, 20, 42]);
  assert.equal(progress(store).current().id, 43);
  for (const lv of levels) a.save(lv.id, true);
  assert.equal(progress(store).cleared.size, 80);
  assert.equal(a.current().id, 80);
  a.save(1);
  assert.equal(a.current().id, 1);
  memory = 'invalid';
  assert.equal(progress(store).current().id, 1);
  const offline = progress(() => { throw Error('浏览器禁用存储'); });
  offline.save(80, true);
  assert.equal(offline.cleared.size, 1);
  assert.equal(offline.local, false);
  assert.equal(offline.current().id, 1);
});
