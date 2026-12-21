'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../release/public/pingpong/engine.js');
const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);

test('发球方向、挡板移动边界与上下反弹', () => {
  const s = P.create({ target: 3, level: 2 });
  assert.equal(s.phase, 'serve');
  assert.equal(P.serve(s, seeded(2)), true);
  assert.equal(s.phase, 'play');
  assert.ok(s.ball.vx > 0, '默认向右侧发球');
  assert.equal(P.movePaddle(s, 0, -500), 0);
  assert.equal(P.movePaddle(s, 0, 5000), s.h - s.p1.h);
  P.movePaddle(s, 0, s.h / 2);
  s.ball.x = 450; s.ball.y = 11; s.ball.vx = 200; s.ball.vy = -300;
  P.step(s, 1 / 60);
  assert.ok(s.ball.y >= P.BALL_R - 0.001);
  assert.ok(s.ball.vy > 0, '碰到上边界应向下反弹');
});

test('球拍反弹改变方向并加速，漏球后对方得分并重新发球', () => {
  const s = P.create({ target: 2, level: 2 });
  P.serve(s, seeded(1));
  s.ball.x = s.p1.x + s.p1.w + s.ball.r + 1;
  s.ball.y = s.p1.y + s.p1.h / 2;
  s.ball.vx = -300; s.ball.vy = 0; s.speed = 300;
  P.step(s, 1 / 60);
  assert.ok(s.ball.vx > 0, '被左拍挡回');
  assert.ok(s.speed > 300);
  assert.equal(s.lastHit, 0);
  s.ball.x = -30; s.ball.y = 200; s.ball.vx = -200;
  P.step(s, 1 / 60);
  assert.deepEqual(s.score, [0, 1]);
  assert.equal(s.phase, 'serve');
  s.score = [0, 1];
  s.ball.x = s.w + 40; s.ball.vx = 200; s.phase = 'play';
  P.step(s, 1 / 60);
  assert.deepEqual(s.score, [1, 1]);
  assert.equal(s.phase, 'serve');
});

test('先到目标分获胜，电脑预测落点在台面内', () => {
  const s = P.create({ target: 1, level: 3 });
  P.serve(s, seeded(4));
  s.ball.x = s.w + 40; s.ball.vx = 300; s.ball.y = 200;
  P.step(s, 1 / 60);
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 0);
  assert.equal(P.serve(s, seeded(4)), false);
  const g = P.create({ target: 5, level: 2 });
  P.serve(g, seeded(5));
  g.ball.x = 200; g.ball.y = 100; g.ball.vx = 300; g.ball.vy = 180;
  const y = P.predictY(g, g.p2.x);
  assert.ok(y >= P.BALL_R && y <= g.h - P.BALL_R);
  const before = g.p2.y;
  g.aiTarget = 500;
  P.aiStep(g, 1 / 60);
  assert.ok(g.p2.y >= before && g.p2.y <= g.h - g.p2.h);
});

test('电脑对打能正常分出胜负', () => {
  for (const level of [1, 2, 3]) {
    const rng = seeded(level * 13);
    const s = P.create({ target: 5, level });
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 60000) {
      if (s.phase === 'serve') P.serve(s, rng);
      else {
        // 左侧也交给简单跟踪，保证回合能打完。
        const target = s.ball.vx < 0 ? s.ball.y : s.h / 2;
        const c = s.p1.y + s.p1.h / 2;
        P.movePaddle(s, 0, c + Math.max(-150 / 60, Math.min(150 / 60, target - c)) - s.p1.h / 2);
        P.aiStep(s, 1 / 60);
        P.step(s, 1 / 60);
      }
    }
    assert.equal(s.phase, 'over', 'level ' + level + ' 未结束');
    assert.ok(s.score[0] === 5 || s.score[1] === 5);
    assert.equal(s.winner >= 0, true);
  }
});
