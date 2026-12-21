'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../release/public/breakout/engine.js');
const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);

test('初始砖块布局、发射与挡板边界', () => {
  const s = B.create(0);
  assert.equal(s.bricks.length, 40);
  assert.equal(s.bricks.filter(b => b.hp === 3).length, 10);
  assert.equal(s.phase, 'ready');
  assert.equal(s.ball.stuck, true);
  assert.equal(B.launch(s, seeded(1)), true);
  assert.equal(s.phase, 'play');
  assert.ok(s.ball.vy < 0, '发射向上');
  assert.equal(B.launch(s, seeded(1)), false);
  B.setPaddle(s, -500);
  B.step(s, 0.3, seeded(1));
  assert.ok(s.paddle.x >= 0);
  B.setPaddle(s, 99999);
  B.step(s, 0.5, seeded(1));
  assert.ok(s.paddle.x <= B.W - s.paddle.w);
});

test('击中砖块扣血、加分、反弹；血量归零移除', () => {
  const s = B.create(0);
  s.phase = 'play';
  s.powerups = [];
  const brick = s.bricks.at(-1);
  assert.equal(brick.max, 3);
  s.ball.stuck = false;
  s.ball.x = brick.x + brick.w / 2;
  s.ball.y = brick.y + brick.h + s.ball.r - 1;
  s.ball.vx = 0; s.ball.vy = -300;
  B.step(s, 1 / 120, seeded(2));
  assert.equal(brick.hp, brick.max - 1);
  assert.ok(s.score >= 10);
  assert.ok(s.ball.vy > 0, '应从砖块下方弹回');
  // 直接调用命中逻辑清空三血砖。
  const b3 = s.bricks.find(b => b.max === 3);
  const rng = () => 0.99;
  B.hitBrick(s, b3, rng); B.hitBrick(s, b3, rng); B.hitBrick(s, b3, rng);
  assert.equal(b3.alive, false);
  assert.equal(s.powerups.length, 0);
  // 概率触发道具。
  const s2 = B.create(0);
  const b1 = s2.bricks.find(b => b.max === 1);
  B.hitBrick(s2, b1, () => 0.01);
  assert.equal(b1.alive, false);
  assert.equal(s2.powerups.length, 1);
});

test('漏球扣命、命用完结束；清空全部砖块进入过关并可进入下一关', () => {
  const s = B.create(0);
  s.phase = 'play';
  s.ball.stuck = false;
  s.ball.x = 100; s.ball.y = B.H + 30; s.ball.vx = 0; s.ball.vy = 200;
  B.step(s, 1 / 60, seeded(3));
  assert.equal(s.lives, 2);
  assert.equal(s.phase, 'ready');
  assert.equal(s.ball.stuck, true);
  s.lives = 1;
  B.launch(s, seeded(4));
  s.ball.x = 100; s.ball.y = B.H + 30; s.ball.vy = 200;
  B.step(s, 1 / 60, seeded(3));
  assert.equal(s.phase, 'over');
  assert.equal(s.lives, 0);
  const c = B.create(0);
  c.phase = 'play'; c.score = 123; c.lives = 2;
  c.bricks.forEach(b => { b.alive = false; });
  c.bricks[0].alive = true; c.bricks[0].hp = 1;
  const target = c.bricks[0];
  c.ball.stuck = false; c.ball.x = target.x + target.w / 2; c.ball.y = target.y + target.h + c.ball.r - 1;
  c.ball.vx = 0; c.ball.vy = -300;
  B.step(c, 1 / 120, seeded(5));
  assert.equal(c.phase, 'clear');
  assert.equal(B.nextLevel(c), true);
  assert.equal(c.level, 1);
  assert.equal(c.score, 133);
  assert.equal(c.lives, 2);
  assert.ok(c.bricks.length > 0);
  assert.equal(c.phase, 'ready');
});
