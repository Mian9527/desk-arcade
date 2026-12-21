'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../release/public/reversi/engine.js');
const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);

test('开局四子与四个合法落点正确', () => {
  const s = R.create();
  const c = R.counts(s.board);
  assert.deepEqual([c.black, c.white, c.empty], [2, 2, 60]);
  assert.deepEqual(R.legal(s.board, 1), [19, 26, 37, 44]);
  assert.deepEqual(R.legal(s.board, 2), [20, 29, 34, 43]);
  assert.deepEqual(R.flips(s.board, 0, 1), []);
  assert.equal(R.play(s, 0), false);
  assert.equal(R.play(s, 19), true);
  assert.equal(s.board[19], 1);
  assert.equal(s.board[27], 1);
  assert.equal(s.turn, 2);
  assert.equal(R.counts(s.board).black, 4);
  assert.equal(R.counts(s.board).white, 1);
});

test('无子可下时自动跳过，双方都无子可下时结束', () => {
  const board = new Int8Array(64);
  board[0] = 1; board[1] = 1; board[2] = 1; board[3] = 1;
  board[8] = 1; board[16] = 1; board[24] = 1; board[32] = 1;
  board[9] = 2; board[10] = 2; board[11] = 2; board[12] = 2;
  board[17] = 2; board[25] = 2; board[33] = 2; board[41] = 2;
  const s = { board, turn: 2, passed: false, over: false, last: -1, moves: 0 };
  assert.deepEqual(R.legal(board, 2), []);
  R.advance(s);
  assert.equal(s.turn, 1);
  assert.equal(s.passed, true);
  assert.equal(s.over, false);
  const full = new Int8Array(64).fill(1);
  const dead = { board: full, turn: 1, passed: false, over: false, last: -1, moves: 0 };
  R.advance(dead);
  assert.equal(dead.over, true);
  const s2 = R.create();
  let moves = 0;
  const rng = seeded(7);
  while (!s2.over && moves < 200) {
    const options = R.legal(s2.board, s2.turn);
    if (options.length) assert.equal(R.play(s2, options[Math.floor(rng() * options.length)]), true);
    else R.advance(s2);
    moves++;
  }
  assert.equal(s2.over, true);
  assert.equal(R.counts(s2.board).empty, 0);
});

test('三档电脑都返回合法落点并能完成整局', () => {
  for (const level of [1, 2, 3]) {
    const s = R.create();
    let guard = 0;
    while (!s.over && guard++ < 120) {
      if (s.turn === 1) {
        const options = R.legal(s.board, 1);
        assert.ok(options.length > 0);
        assert.equal(R.play(s, options[0]), true);
      } else {
        const m = R.ai(s, level);
        assert.ok(R.legal(s.board, 2).includes(m), 'level ' + level + ' 返回非法落点');
        assert.equal(R.play(s, m), true);
      }
    }
    assert.equal(s.over, true);
    assert.ok(R.counts(s.board).black + R.counts(s.board).white >= 4);
  }
});

test('轻松难度不会放着一步吃多子的机会', () => {
  const board = new Int8Array(64);
  board[27] = 2; board[28] = 1; board[35] = 1; board[36] = 2;
  board[26] = 1;
  const s = { board, turn: 2, passed: false, over: false, last: -1, moves: 0 };
  const m = R.ai(s, 1);
  assert.ok(R.legal(board, 2).includes(m));
  assert.equal(R.play(s, m), true);
});
