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

test('新道具、保底掉落与狂暴计分', () => {
  const s = B.create(0);
  s.phase = 'play';
  B.applyPowerup(s, 'wide', 100, 100);
  assert.equal(s.paddle.w, s.paddleBase + 60);
  assert.ok(s.wide > 0);
  B.applyPowerup(s, 'magnet', 100, 100);
  assert.ok(s.magnet > 0);
  B.applyPowerup(s, 'fire', 100, 100);
  assert.ok(s.fire > 0);
  B.applyPowerup(s, 'laser', 100, 100);
  assert.ok(s.laser > 0);
  B.applyPowerup(s, 'frenzy', 100, 100);
  assert.ok(s.frenzy > 0);
  B.applyPowerup(s, 'shield', 100, 100);
  assert.equal(s.shield, true);
  const before = s.score;
  const b = s.bricks.find(x => x.max === 1);
  B.hitBrick(s, b, () => 0.99);
  assert.ok(s.score - before >= 20, '狂暴时砖块双倍分');
  const pity = B.create(0);
  pity.dry = 12;
  pity.powerups = [];
  const pb = pity.bricks.find(x => x.max === 1);
  B.hitBrick(pity, pb, () => 0.99);
  assert.equal(pity.powerups.length, 1, '保底必掉道具');
  assert.equal(pity.dry, 0);
});

test('多球、磁力、火球穿透、激光与护盾', () => {
  const s = B.create(0);
  s.phase = 'play';
  s.ball.stuck = false;
  s.ball.x = 450; s.ball.y = 400; s.ball.vx = 120; s.ball.vy = -300;
  B.applyPowerup(s, 'multi', 450, 400);
  assert.equal(B.allBalls(s).length, 3);
  const lives = s.lives;
  s.ball.y = B.H + 30;
  B.step(s, 1 / 60, seeded(21));
  assert.equal(s.lives, lives, '还有其他球时不扣命');
  assert.equal(B.allBalls(s).length, 2);

  const m = B.create(0);
  m.phase = 'play';
  B.applyPowerup(m, 'magnet', 450, 400);
  m.ball.stuck = false;
  m.ball.x = m.paddle.x + m.paddle.w / 2;
  m.ball.y = m.paddle.y - m.ball.r - 2;
  m.ball.vx = 0; m.ball.vy = 300;
  B.step(m, 1 / 120, seeded(22));
  assert.equal(m.ball.stuck, true, '磁力球应粘住');
  assert.equal(B.launch(m, seeded(23)), true);
  assert.ok(m.ball.vy < 0 && !m.ball.stuck, '磁力球应可释放');

  const f = B.create(0);
  f.phase = 'play';
  f.powerups = [];
  B.applyPowerup(f, 'fire', 450, 400);
  const fb = f.bricks.find(x => x.max === 3);
  f.ball.stuck = false;
  f.ball.x = fb.x + fb.w / 2; f.ball.y = fb.y + fb.h + f.ball.r - 1;
  f.ball.vx = 0; f.ball.vy = -300;
  B.step(f, 1 / 120, seeded(24));
  assert.equal(fb.hp, fb.max - 1);
  assert.ok(f.ball.vy < 0, '火球穿透时不应反弹');
  const hpAfterPierce = fb.hp;
  B.step(f, 1 / 240, seeded(25));
  assert.equal(fb.hp, hpAfterPierce, '同一块砖穿透期间不重复扣血');

  const l = B.create(0);
  l.phase = 'play';
  l.powerups = [];
  B.applyPowerup(l, 'laser', 450, 400);
  B.step(l, 1 / 60, seeded(26));
  assert.ok(l.bolts.length > 0, '激光应生成光束');

  const sh = B.create(0);
  sh.phase = 'play';
  sh.ball.stuck = false;
  sh.ball.x = 100; sh.ball.y = B.H + 10; sh.ball.vx = 0; sh.ball.vy = 260;
  B.applyPowerup(sh, 'shield', 100, 400);
  B.step(sh, 1 / 60, seeded(27));
  assert.equal(sh.shield, false);
  assert.equal(sh.lives, 3);
  assert.ok(sh.ball.vy < 0, '护盾应弹回漏球');
});

test('炸弹连锁、钢砖不清关、移动砖与奖励砖', () => {
  assert.equal(B.LEVELS.length, 6);
  const ex = B.create(1);
  const bomb = ex.bricks.find(b => b.type === 'explosive');
  assert.ok(bomb, '第二关应有炸弹砖');
  const neighbors = ex.bricks.filter(b => b.alive && b !== bomb &&
    Math.abs(b.row - bomb.row) + Math.abs(b.col - bomb.col) === 1);
  const beforeHp = new Map(neighbors.map(b => [b, b.hp]));
  B.hitBrick(ex, bomb, () => 0.99);
  B.hitBrick(ex, bomb, () => 0.99);
  assert.equal(bomb.alive, false);
  assert.ok(neighbors.some(b => !b.alive || b.hp < beforeHp.get(b)), '爆炸应伤害相邻砖');

  const steel = B.create(2);
  steel.phase = 'play';
  steel.bricks.forEach(b => { if (!b.steel) b.alive = false; });
  assert.ok(steel.bricks.some(b => b.steel && b.alive));
  B.step(steel, 1 / 240, seeded(31));
  assert.equal(steel.phase, 'clear', '钢砖不应阻碍清关');

  const moving = B.create(3);
  const mb = moving.bricks.find(b => b.moving);
  assert.ok(mb);
  const x0 = mb.x;
  for (let i = 0; i < 30; i++) B.step(moving, 1 / 60, seeded(32 + i));
  assert.notEqual(mb.x, x0, '移动砖应改变位置');
  assert.ok(mb.x >= 40 && mb.x + mb.w <= B.W - 40);

  const bonusState = B.create(4);
  const bonus = bonusState.bricks.find(b => b.type === 'bonus');
  assert.ok(bonus);
  bonusState.powerups = [];
  B.hitBrick(bonusState, bonus, () => 0.99);
  B.hitBrick(bonusState, bonus, () => 0.99);
  assert.ok(bonusState.powerups.length >= 1, '奖励砖必定掉道具');
});

test('步进产生可供渲染与音效消费的事件，下一步会清空旧事件', () => {
  const s = B.create(0);
  s.phase = 'play';
  s.powerups = [];
  const brick = s.bricks.find(b => b.max === 1);
  s.ball.stuck = false;
  s.ball.x = brick.x + brick.w / 2;
  s.ball.y = brick.y + brick.h + s.ball.r - 1;
  s.ball.vx = 0;
  s.ball.vy = -300;
  B.step(s, 1 / 120, () => 0.99);
  const hit = s.events.find(e => e.type === 'brickHit');
  assert.ok(hit, '砖击事件');
  assert.equal(hit.broken, true);
  assert.equal(hit.brick, brick);
  assert.ok(hit.points > 0);
  B.step(s, 1 / 240, () => 0.99);
  assert.equal(s.events.some(e => e.type === 'brickHit'), false, '旧事件不应残留');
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
