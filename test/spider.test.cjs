'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../release/public/spider/engine.js');
const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);
const card = (r, s = 0, up = true) => ({ r, s, up });

test('发牌：10 列共 54 张，前 4 列 6 张其余 5 张，牌堆 50 张，牌不重复', () => {
  for (const suits of [1, 2, 4]) {
    const s = S.create(suits, seeded(suits * 7));
    assert.equal(s.cols.length, 10);
    s.cols.forEach((col, i) => {
      assert.equal(col.length, i < 4 ? 6 : 5);
      assert.equal(col[col.length - 1].up, true);
      assert.ok(col.slice(0, -1).every(c => !c.up));
    });
    assert.equal(s.stock.length, 50);
    assert.ok(s.stock.every(c => !c.up));
    const all = [...s.cols.flat(), ...s.stock];
    assert.equal(all.length, 104);
    const seen = new Set(all.map(c => c.r + '-' + c.s));
    assert.equal(seen.size, 13 * suits);
    const counts = {};
    for (const c of all) { const k = c.r + '-' + c.s; counts[k] = (counts[k] || 0) + 1; }
    assert.ok(Object.values(counts).every(n => n === 8 / suits));
    assert.equal(s.completed, 0);
    assert.equal(s.won, false);
  }
});

test('同花色降序连续才能整组拿起，暗牌和不同花色不可拿', () => {
  const s = S.create(1, seeded(3));
  s.cols[0] = [card(9, 0, true), card(8, 0, true), card(7, 0, true)];
  s.cols[1] = [card(8, 1, false), card(5, 2, true)];
  s.cols[2] = [card(10, 1, true), card(9, 0, true), card(8, 0, true)];
  assert.equal(S.canPick(s, 0, 0), true);
  assert.equal(S.canPick(s, 0, 2), true);
  assert.equal(S.canPick(s, 1, 0), false);
  assert.equal(S.canPick(s, 2, 0), false, '花色不同不可整组拿');
  assert.equal(S.canPick(s, 2, 1), true, '9-8 同花色连续可拿');
  assert.equal(S.canPick(s, 0, 3), false);
  assert.equal(S.canPick(s, 0, -1), false);
});

test('合法移动、翻开暗牌、撤销，点数大 1 即可落牌', () => {
  const s = S.create(1, seeded(4));
  s.cols[0] = [card(9, 0, true), card(8, 0, true), card(7, 0, true)];
  s.cols[1] = [card(8, 1, false), card(5, 2, true)];
  s.cols[2] = [card(9, 3, true)];
  s.cols[3] = [card(10, 1, false), card(9, 0, true)];
  s.cols[4] = [card(10, 2, true)];
  assert.equal(S.move(s, 0, 1, 2), true, '8-7 放到 9 上');
  assert.deepEqual(s.cols[2].map(c => c.r), [9, 8, 7]);
  assert.equal(s.cols[0].length, 1);
  assert.equal(S.undo(s), true);
  assert.deepEqual(s.cols[0].map(c => c.r), [9, 8, 7]);
  assert.deepEqual(s.cols[2].map(c => c.r), [9]);
  assert.equal(S.move(s, 0, 0, 2), false, '9 不能放到 9 上');
  assert.equal(S.move(s, 3, 1, 4), true, '9 放到 10 上，翻开暗牌');
  assert.equal(s.cols[3][0].up, true);
  assert.equal(S.move(s, 0, 0, 0), false);
});

test('收齐 K 到 A 自动移出并计完成组', () => {
  const s = S.create(1, seeded(5));
  const run = [];
  for (let r = 13; r >= 2; r--) run.push(card(r, 0, true));
  s.cols[0] = run;
  s.cols[1] = [card(1, 0, true)];
  assert.equal(S.move(s, 1, 0, 0), true, 'A 放到 2 上');
  assert.equal(s.completed, 1);
  assert.equal(s.cols[0].length, 0);
  assert.equal(s.score, 500 - 1 + 100);
  assert.equal(s.moves, 1);
});

test('有空列时不能发新牌，牌堆发牌每列一张', () => {
  const s = S.create(1, seeded(6));
  s.cols[0] = [];
  assert.equal(S.drawStock(s), false);
  s.cols[0] = [card(5, 0, true)];
  const before = s.cols.map(c => c.length);
  assert.equal(S.drawStock(s), true);
  s.cols.forEach((c, i) => assert.equal(c.length, before[i] + 1));
  assert.equal(s.stock.length, 40);
  assert.equal(s.deals, 4);
  assert.equal(S.undo(s), true);
  assert.equal(s.stock.length, 50);
});

test('自动移动与提示只给出合法目标', () => {
  const s = S.create(1, seeded(8));
  s.cols[0] = [card(6, 0, true), card(5, 0, true)];
  s.cols[1] = [card(7, 0, true)];
  s.cols[2] = [];
  assert.equal(S.autoMove(s, 0, 0), 1);
  const h = S.hint(s);
  assert.ok(h);
  if (h.stock) {
    assert.ok(s.stock.length > 0);
  } else {
    assert.equal(S.canPick(s, h.from, h.idx), true);
    assert.equal(S.canDrop(s, s.cols[h.from][h.idx], h.to), true);
  }
});

test('蜘蛛提示只读，连续执行不回到最近牌面',()=>{
  for(const suits of [1,2,4]){
    const s=S.create(suits,seeded(1)),seen=new Set();
    for(let n=0;n<24;n++){
      const key=JSON.stringify([s.cols,s.stock.length,s.completed]);
      assert.ok(!seen.has(key));seen.add(key);
      const before=JSON.stringify(s);
      const h=S.hint(s);
      assert.equal(JSON.stringify(s),before);
      if(!h)break;
      assert.ok(h.stock?S.drawStock(s):S.move(s,h.from,h.idx,h.to));
    }
  }
});
