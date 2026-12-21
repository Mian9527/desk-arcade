'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../release/public/fourline/engine.js');

test('重力落子与四方向连子判定', () => {
  const s = F.create();
  assert.equal(F.play(s, 0), 5);
  assert.equal(F.play(s, 0), 4);
  assert.equal(s.turn, 1);
  assert.equal(F.dropRow(s.cells, 99), -1);
  const h = F.create();
  for (const c of [0, 5, 1, 6, 2, 5, 3]) F.play(h, c);
  assert.equal(h.winner, 1);
  assert.equal(h.over, true);
  assert.equal(h.line.length, 4);
  const v = F.create();
  for (let i = 0; i < 4; i++) { F.play(v, 2); F.play(v, 0); }
  assert.equal(v.winner, 1);
  assert.equal(v.line.length, 4);
  assert.equal(F.play(v, 3), -1);
  // 斜线：直接摆出两条方向的四连。
  const cells = new Int8Array(42);
  for (const [r, c] of [[5, 0], [4, 1], [3, 2], [2, 3]]) cells[r * 7 + c] = 1;
  const diag = F.winning(cells);
  assert.equal(diag.player, 1);
  assert.deepEqual(diag.cells.slice().sort((a, b) => a - b), [17, 23, 29, 35]);
  const anti = new Int8Array(42);
  for (const [r, c] of [[2, 3], [3, 4], [4, 5], [5, 6]]) anti[r * 7 + c] = 2;
  assert.equal(F.winning(anti).player, 2);
  assert.equal(F.winning(new Int8Array(42)), null);
  assert.equal(F.dropRow(new Int8Array(42).fill(1), 0), -1);
});

test('电脑会抢胜也会封堵对手的四连', () => {
  const take = F.create();
  for (let i = 0; i < 3; i++) { F.play(take, 0); F.play(take, 1); }
  assert.equal(take.turn, 1);
  assert.equal(F.ai(take, 2), 0);
  const block = F.create();
  for (const c of [1, 0, 1, 0, 1]) F.play(block, c);
  assert.equal(block.turn, 2);
  assert.equal(F.ai(block, 2), 1);
  assert.equal(F.ai(block, 1) >= 0, true);
});

test('电脑对电脑能正常下完一整局', () => {
  for (const level of [1, 2]) {
    const s = F.create();
    let guard = 0;
    while (!s.over && guard++ < 60) {
      const c = F.ai(s, level);
      assert.ok(c >= 0 && c < 7);
      assert.notEqual(F.play(s, c), -1);
    }
    assert.equal(s.over, true);
    assert.ok(s.winner === 0 || s.winner === 1 || s.winner === 2);
    assert.equal(s.moves.length <= 42, true);
  }
});
