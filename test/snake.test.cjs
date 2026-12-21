'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../release/public/snake/engine.js');
const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);

test('初始蛇身三节、食物不在蛇身上，不能反向掉头', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = S.create(12, 10, false, seeded(seed));
    assert.equal(s.snake.length, 3);
    assert.ok(s.food && s.food.x >= 0 && s.food.x < 12 && s.food.y >= 0 && s.food.y < 10);
    assert.equal(s.snake.some(p => p.x === s.food.x && p.y === s.food.y), false);
    assert.equal(S.turn(s, -1, 0), false);
    assert.equal(S.turn(s, 0, 1), true);
    assert.equal(S.turn(s, 0, -1), false);
  }
});

test('吃到食物变长加分，普通移动保持长度', () => {
  const s = S.create(10, 10, false, seeded(3));
  s.food = { x: s.snake[0].x + 1, y: s.snake[0].y };
  const len = s.snake.length;
  S.step(s, seeded(4));
  assert.equal(s.snake.length, len + 1);
  assert.equal(s.score, 1);
  assert.equal(s.ate, true);
  s.food = { x: 0, y: 0 };
  if (!(s.snake[0].x === 0 && s.snake[0].y === 0)) {
    S.step(s, seeded(5));
    assert.equal(s.snake.length, len + 1);
  }
});

test('撞墙、撞自身会结束；穿墙模式从另一侧出现', () => {
  const s = S.create(6, 6, false, seeded(2));
  s.food = { x: 0, y: 0 };
  let guard = 0;
  while (!s.over && guard++ < 10) S.step(s, seeded(1));
  assert.equal(s.over, true);
  const w = S.create(6, 6, true, seeded(2));
  w.food = { x: 0, y: 0 };
  w.snake = [{ x: 5, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 3 }];
  w.dir = { x: 1, y: 0 };
  S.step(w, seeded(1));
  assert.equal(w.over, false);
  assert.deepEqual(w.snake[0], { x: 0, y: 3 });
  const self = S.create(8, 8, false, seeded(2));
  self.snake = [{ x: 4, y: 4 }, { x: 4, y: 5 }, { x: 3, y: 5 }, { x: 3, y: 4 }, { x: 3, y: 3 }];
  self.dir = { x: 0, y: -1 };
  self.food = { x: 7, y: 7 };
  S.turn(self, -1, 0);
  S.step(self, seeded(1));
  assert.equal(self.over, true);
});

test('速度随得分提升且有下限', () => {
  const s = S.create();
  const base = S.speed(s);
  s.score = 4;
  assert.ok(S.speed(s) < base);
  s.score = 500;
  assert.equal(S.speed(s), 62);
});
