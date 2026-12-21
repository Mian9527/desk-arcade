'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../release/public/jigsaw/engine.js');
const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);

test('边缘平直、内部凸凹互补，同种子可复现', () => {
  for (const n of [2, 3, 4, 5]) {
    const p = J.generate(n, 12345 + n);
    const q = J.generate(n, 12345 + n);
    assert.deepEqual(p.edges, q.edges);
    assert.equal(p.edges.length, n * n);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const e = p.edges[r * n + c];
      if (r === 0) assert.equal(e.top, 0);
      if (r === n - 1) assert.equal(e.bottom, 0);
      if (c === 0) assert.equal(e.left, 0);
      if (c === n - 1) assert.equal(e.right, 0);
      if (c < n - 1) {
        assert.ok(e.right === 1 || e.right === -1);
        assert.equal(p.edges[r * n + c + 1].left, -e.right);
        assert.equal(J.compatible(p, r * n + c, r * n + c + 1), true);
      }
      if (r < n - 1) {
        assert.ok(e.bottom === 1 || e.bottom === -1);
        assert.equal(p.edges[(r + 1) * n + c].top, -e.bottom);
        assert.equal(J.compatible(p, r * n + c, (r + 1) * n + c), true);
      }
    }
    assert.equal(J.compatible(p, 0, 0), false);
    assert.equal(J.compatible(p, 0, n * n - 1), false);
  }
  assert.throws(() => J.generate(1, 1));
  assert.throws(() => J.generate(9, 1));
});

test('洗牌是完整排列，判定与吸附容差正确', () => {
  const rng = seeded(5);
  for (const n of [3, 4, 5]) {
    const order = J.shuffle(n, rng);
    assert.equal(order.length, n * n);
    assert.deepEqual(order.slice().sort((a, b) => a - b), Array.from({ length: n * n }, (_, i) => i));
  }
  assert.equal(J.isComplete([0, 1, 2, 3]), true);
  assert.equal(J.isComplete([0, 1, 3, 2]), false);
  assert.equal(J.isComplete([0, 1, 2]), false);
  assert.equal(J.near(100, 100, 106, 95, 10), true);
  assert.equal(J.near(100, 100, 112, 100, 10), false);
  const a = J.rngFrom(99), b = J.rngFrom(99);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});
