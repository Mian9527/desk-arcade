'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../release/public/minesweeper/engine.js');

const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);

test('首点安全且雷数与数字准确', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const g = M.create('intermediate');
    const first = (seed * 37) % (g.rows * g.cols);
    const changed = M.reveal(g, first, seeded(seed));
    assert.ok(changed.includes(first));
    assert.equal(g.opened[first], 1);
    assert.equal(g.mine[first], 0);
    assert.equal(M.count(g, first), 0);
    assert.equal([...M.near(g.rows, g.cols, first)].some(j => g.mine[j]), false);
    let mines = 0;
    for (let i = 0; i < g.mine.length; i++) {
      if (g.mine[i]) { mines++; assert.notEqual(i, first); continue; }
      let n = 0;
      for (const j of M.near(g.rows, g.cols, i)) n += g.mine[j];
      assert.equal(M.count(g, i), n);
    }
    assert.equal(mines, 40);
  }
});

test('首次点击在角落也能避开周围 8 格', () => {
  const g = M.create('beginner');
  M.reveal(g, 0, seeded(9));
  for (const j of M.near(g.rows, g.cols, 0)) assert.equal(g.mine[j], 0);
  assert.equal(g.mine[0], 0);
  assert.equal(g.opened[0], 1);
});

test('翻到地雷即结束，旗帜格不可翻开', () => {
  const g = M.create('beginner');
  M.reveal(g, 40, seeded(3));
  const mine = [...g.mine].findIndex(v => v === 1);
  assert.equal(M.toggleFlag(g, mine), true);
  assert.equal(g.flagsUsed, 1);
  assert.deepEqual(M.reveal(g, mine), []);
  assert.equal(g.opened[mine], 0);
  assert.equal(M.toggleFlag(g, mine), true);
  assert.equal(g.flagsUsed, 0);
  const boom = M.reveal(g, mine);
  assert.deepEqual(boom, [mine]);
  assert.equal(g.over, true);
  assert.equal(g.exploded, mine);
  assert.equal(g.won, false);
  assert.deepEqual(M.reveal(g, 41), []);
  assert.equal(M.toggleFlag(g, 41), false);
});

test('空白区域扩散、数字格只开自身，且可正常判胜', () => {
  const g = M.create('beginner');
  M.reveal(g, 0, seeded(5));
  const safe = [...g.opened].reduce((a, b) => a + b, 0);
  assert.ok(safe > 1);
  for (let i = 0; i < g.mine.length; i++) {
    if (!g.opened[i]) continue;
    if (g.counts[i] > 0) {
      for (const j of M.near(g.rows, g.cols, i)) if (!g.mine[j] && g.counts[j] === 0) assert.equal(g.opened[j], 1);
    } else {
      for (const j of M.near(g.rows, g.cols, i)) if (!g.mine[j]) assert.equal(g.opened[j], 1);
    }
  }
  // 翻开全部安全格后自动判胜并补齐旗子。
  for (let i = 0; i < g.mine.length; i++) if (!g.mine[i] && !g.opened[i]) M.reveal(g, i);
  assert.equal(g.won, true);
  assert.equal(g.over, true);
  assert.equal(g.openedCount, g.rows * g.cols - g.mines);
  assert.equal(g.flagsUsed, g.mines);
});

test('双击已开数字格：旗帜数吻合才翻开周围，踩雷则失败', () => {
  const g = M.create('beginner');
  M.reveal(g, 0, seeded(11));
  const num = [...Array(g.mine.length).keys()].find(i => g.opened[i] && g.counts[i] > 0);
  assert.ok(num !== undefined);
  const around = M.near(g.rows, g.cols, num);
  assert.deepEqual(M.chord(g, num), []);
  // 只标一部分雷时不动作。
  const mines = around.filter(j => g.mine[j]);
  if (g.counts[num] > 1) {
    M.toggleFlag(g, mines[0]);
    assert.deepEqual(M.chord(g, num), []);
  }
  for (const j of mines) if (!g.flags[j]) M.toggleFlag(g, j);
  const changed = M.chord(g, num);
  assert.ok(changed.length > 0);
  assert.equal(g.over, false);
  for (const j of around) if (!g.mine[j]) assert.equal(g.opened[j], 1);

  // 旗帜数吻合但标错位置时，双击会翻开未标旗的雷。
  const g2 = M.create('beginner');
  M.reveal(g2, 0, seeded(11));
  let target = -1, wrong = -1;
  for (let i = 0; i < g2.mine.length && target < 0; i++) {
    if (!g2.opened[i] || !g2.counts[i]) continue;
    const ring = M.near(g2.rows, g2.cols, i);
    const w = ring.find(j => !g2.mine[j] && !g2.opened[j]);
    if (w !== undefined && ring.some(j => g2.mine[j])) { target = i; wrong = w; }
  }
  assert.ok(target >= 0);
  const ring = M.near(g2.rows, g2.cols, target);
  M.toggleFlag(g2, wrong);
  for (const j of ring) {
    if (g2.flagsUsed >= g2.counts[target]) break;
    if (g2.mine[j] && !g2.flags[j]) M.toggleFlag(g2, j);
  }
  // 少标一颗雷（把一颗真雷换成错旗），旗数正好等于数字。
  const lastMine = ring.filter(j => g2.mine[j]).at(-1);
  if (g2.flags[lastMine]) M.toggleFlag(g2, lastMine);
  let wrongCount = ring.filter(j => g2.flags[j] && !g2.mine[j]).length;
  while (g2.flagsUsed < g2.counts[target] && wrongCount < 4) {
    const cand = ring.find(j => !g2.mine[j] && !g2.flags[j] && !g2.opened[j]);
    if (cand === undefined) break;
    M.toggleFlag(g2, cand); wrongCount++;
  }
  const boom = M.chord(g2, target);
  assert.ok(boom.length > 0);
  assert.equal(g2.over, true);
  assert.equal(g2.exploded >= 0, true);
});
