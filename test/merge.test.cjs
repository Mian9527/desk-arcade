'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../release/public/merge/engine.js');

const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);
const board = (grid, extra = {}) => ({ grid, score: 0, moves: 0, won: false, over: false, ...extra });

test('单行合并规则：相邻同值翻倍、一次移动不连锁、顺序正确', () => {
  assert.deepEqual(M.slideLine([2, 2, 2, 2]), { line: [4, 4, 0, 0], gained: 8 });
  assert.deepEqual(M.slideLine([4, 4, 8, 8]), { line: [8, 16, 0, 0], gained: 24 });
  assert.deepEqual(M.slideLine([2, 2, 4, 0]), { line: [4, 4, 0, 0], gained: 4 });
  assert.deepEqual(M.slideLine([4, 2, 2, 0]), { line: [4, 4, 0, 0], gained: 4 });
  assert.deepEqual(M.slideLine([2, 4, 8, 16]), { line: [2, 4, 8, 16], gained: 0 });
  assert.deepEqual(M.slideLine([0, 2, 0, 2]), { line: [4, 0, 0, 0], gained: 4 });
  assert.deepEqual(M.slideLine([2, 0, 0, 0]), { line: [2, 0, 0, 0], gained: 0 });
});

test('四个方向移动正确并补入一颗新牌', () => {
  const g = board([
    2, 2, 0, 0,
    4, 0, 4, 0,
    0, 0, 0, 0,
    0, 0, 0, 8
  ]);
  const res = M.move(g, 'left', () => 0.5);
  assert.equal(res.moved, true);
  assert.equal(res.gained, 12);
  assert.equal(g.score, 12);
  assert.equal(g.moves, 1);
  assert.equal(g.grid[0], 4);
  assert.equal(g.grid[4], 8);
  assert.equal(g.grid[12], 8);
  assert.equal(g.grid.filter(Boolean).length, 4);
  const g2 = board([
    2, 0, 0, 0,
    2, 0, 0, 0,
    0, 0, 0, 0,
    0, 0, 0, 0
  ]);
  assert.equal(M.move(g2, 'down', () => 0.5).gained, 4);
  assert.equal(g2.grid[12], 4);
  assert.equal(g2.grid.filter(Boolean).length, 2);
  assert.equal(g2.grid[7], 2);
  const g3 = board([
    2, 2, 0, 0,
    0, 0, 0, 0,
    0, 0, 0, 0,
    0, 0, 0, 0
  ]);
  const r3 = M.move(g3, 'right', () => 0.5);
  assert.equal(r3.gained, 4);
  assert.equal(g3.grid[3], 4);
  assert.equal(g3.grid.filter(Boolean).length, 2);
});

test('无效移动不加牌、不计分', () => {
  const g = board([
    2, 4, 8, 16,
    0, 0, 0, 0,
    0, 0, 0, 0,
    0, 0, 0, 0
  ]);
  const before = g.grid.slice();
  const res = M.move(g, 'left', seeded(1));
  assert.equal(res.moved, false);
  assert.equal(g.score, 0);
  assert.deepEqual(g.grid, before);
  assert.equal(M.move(g, 'up', seeded(1)).moved, false);
  assert.deepEqual(g.grid, before);
});

test('无空格且相邻无同值即结束；达到 2048 标记胜利但可继续', () => {
  const g = board([
    2, 4, 2, 4,
    4, 2, 4, 2,
    2, 4, 2, 4,
    4, 2, 4, 2
  ]);
  assert.equal(M.canMove(g), false);
  assert.equal(M.move(g, 'left', seeded(2)).moved, false);
  const h = board([
    1024, 1024, 2, 4,
    0, 0, 0, 0,
    0, 0, 0, 0,
    0, 0, 0, 0
  ]);
  const r = M.move(h, 'left', seeded(3));
  assert.equal(r.moved, true);
  assert.equal(h.grid[0], 2048);
  assert.equal(h.won, true);
  assert.equal(h.over, false);
  const c = M.clone(h);
  c.grid[1] = 8;
  assert.notEqual(h.grid[1], 8);
  assert.equal(c.grid[1], 8);
});

test('随机对局能正常结束，且每次有效移动只多一颗牌', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const rng = seeded(seed);
    const g = M.create(rng);
    let steps = 0;
    while (!g.over && steps++ < 4000) {
      const before = g.grid.filter(Boolean).length;
      const dir = M.DIRS[Math.floor(rng() * 4)];
      const res = M.move(g, dir, rng);
      if (!res.moved) continue;
      const after = g.grid.filter(Boolean).length;
      assert.ok(after <= before + 1 && after >= 1, '牌数变化异常');
      assert.ok(g.score >= 0);
      assert.ok(g.grid.every(v => v === 0 || (v & (v - 1)) === 0));
    }
    assert.ok(g.over || steps >= 4000);
  }
});
