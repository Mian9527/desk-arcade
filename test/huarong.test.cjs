'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../release/public/huarong/engine.js');

const routes = [
  "8R 3D 4L 7U 9L 5D 7R 4R 3U 8L 9L 5L 7D 4R 6U 7D 9U 8R 3D 6L 4L 2D 2D 1R 0R 6U 3U 6U 3U 8L 9L 5L 7L 2D 4R 5U 7U 8R 8R 5D 0D 6R 3U 9U 5L 0D 0D 9R 9U 4L 2U 4L 8R 7D 2L 8U 7R 2D 4R 3D 4R 0U 6L 9U 0U 2L 7L 8D 4D 1D 9R 6R 3U 5U 9R 6R 0U 2U 7L 7L 8L 8L 4D 1D 6D 6R 0R 2U 2U 1L 6D 6D 9D 9D 0R 2R 3R 5U 5U 1L 6L 6U 4U 8R 7R 8R 7R 1D 6L 6L 9L 9L 4U 7U 7R 1R",
  "8U 8R 6R 3D 0D 3D 0D 1L 2L 5U 5U 7U 7U 8R 9R 6R 3R 0D 3U 4L 6U 9L 9L 6D 2D 5L 7U 8U 6R 2D 2D 8L 8U 4R 0U 4R 9L 3D 0R 9U 3L 0D 4L 4L 2U 7D 5R 8U 2U 0R 3R 9D 4D 1D 8L 5L 7U 6U 8L 5L 2U 0U 3R 3R 9R 9R 4D 1D 5D 5L 2L 0U 0U 1R 5D 5D 8D 8D 2L 0L 7L 6U 6U 1R 5R 5U 4U 9L 3L 9L 3L 1D 5R 5R 8R 8R 4U 3U 3L 1L",
  "7D 4D 4R 3R 8U 7L 9L 6D 5R 4U 9U 7R 8D 3L 4L 4D 5L 5L 6U 7R 4D 9L 6L 2D 2D 1R 5U 5U 9U 4U 8R 9U 4U 8U 7L 2D 7L 6D 1D 5R 5R 9U 4U 9R 4U 1L 2U 2U 6R 8R 8D 1D 4D 4R 0R 3U 3U 1L 4D 4D 9D 5L 2U 6U 8R 4D 1R 3D 3D 0L 5L 9L 2L 6U 6U 1R 3R 0D 5L 9U 3U 7U 4L 4L 8L 8L 1D 2D 6D 9R 5R 0U 9R 5R 3U 7U 4U 8L 1L",
  "7D 8D 5D 1D 0R 2L 3U 4U 6U 7L 9U 8R 5D 1D 0D 0R 3R 6U 6U 1L 9L 4D 2R 0U 8U 9U 8L 4D 4D 9R 8U 8U 1R 6D 6D 3L 0L 2L 8L 9U 4U 5R 7R 6D 3D 0L 2L 9L 4U 4U 1R 8D 2D 0R 3U 6U 7L 8D 8D 1L 4D 4D 9R 0R 2R 3R 6U 6U 1L 2D 0D 2D 0D 9L 4U 2R 4U 2U 5U 8R 7R 8R 7R 1D 0L 0L 2L 2L 5U 7U 7R 1R"
];
const step = (s, token) => {
  const ch = token.slice(-1), i = Number(token.slice(0, -1));
  const d = { R: [1, 0], L: [-1, 0], D: [0, 1], U: [0, -1] }[ch];
  return H.move(s, i, d[0], d[1]);
};

test('四种布局的棋子占满棋盘且无重叠', () => {
  assert.equal(H.LAYOUTS.length, 4);
  for (let i = 0; i < H.LAYOUTS.length; i++) {
    const s = H.load(i), grid = new Int8Array(H.W * H.H).fill(-1);
    for (let k = 0; k < s.pieces.length; k++) {
      const p = s.pieces[k];
      for (let dy = 0; dy < p.h; dy++) for (let dx = 0; dx < p.w; dx++) {
        const cell = (p.y + dy) * H.W + p.x + dx;
        assert.equal(grid[cell], -1, s.name + ' 重叠');
        grid[cell] = k;
      }
    }
    const free = [...grid].filter(v => v === -1).length;
    assert.equal(free, 2, s.name + ' 空格数应为 2');
  }
});

test('四种布局都能按路线让曹操脱困，步数与记录一致', () => {
  for (let i = 0; i < H.LAYOUTS.length; i++) {
    const s = H.load(i);
    assert.equal(H.won(s), false);
    const tokens = routes[i].trim().split(/\s+/);
    for (const token of tokens) assert.equal(step(s, token), true, H.LAYOUTS[i].name + ' ' + token);
    assert.equal(H.won(s), true, H.LAYOUTS[i].name);
    assert.equal(s.moves, tokens.length);
    assert.equal(s.history.length, tokens.length);
  }
});

test('只能移到相邻空格，不可越界、不可重叠，撤销与重置正确', () => {
  const s = H.load(0);
  const boss = s.pieces.findIndex(p => p.n === '曹操');
  assert.equal(H.canMove(s, boss, 0, 1), false);
  assert.equal(H.canMove(s, boss, 1, 0), false);
  assert.equal(H.canMove(s, boss, 2, 0), false);
  assert.equal(H.canMove(s, 0, 0, -1), false);
  assert.equal(H.move(s, 6, 0, -1), false);
  assert.equal(H.move(s, 6, 0, 1), true);
  assert.equal(s.moves, 1);
  assert.equal(H.move(s, 6, 0, -1), true);
  assert.equal(s.moves, 2);
  assert.equal(H.undo(s), true);
  assert.equal(s.pieces[6].y, 4);
  assert.equal(H.undo(s), true);
  assert.equal(s.pieces[6].y, 3);
  assert.equal(H.undo(s), false);
  for (const token of routes[0].trim().split(/\s+/)) step(s, token);
  assert.equal(H.won(s), true);
  H.reset(s);
  assert.equal(H.won(s), false);
  assert.equal(s.moves, 0);
  assert.equal(s.pieces[6].y, 3);
  assert.throws(() => H.load(9));
});
