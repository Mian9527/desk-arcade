'use strict';

// 数字合并：4×4 棋盘，同值相撞合并翻倍。
const Merge = (() => {
  const SIZE = 4, DIRS = ['left', 'right', 'up', 'down'];

  function create(rng = Math.random) {
    const s = { grid: new Array(16).fill(0), score: 0, moves: 0, won: false, over: false };
    addTile(s, rng); addTile(s, rng);
    return s;
  }

  function addTile(s, rng = Math.random) {
    const empty = [];
    for (let i = 0; i < 16; i++) if (!s.grid[i]) empty.push(i);
    if (!empty.length) return -1;
    const i = empty[Math.floor(rng() * empty.length)];
    s.grid[i] = rng() < 0.9 ? 2 : 4;
    return i;
  }

  function slideLine(line) {
    const nums = line.filter(Boolean), out = [];
    let gained = 0;
    for (let i = 0; i < nums.length; i++) {
      if (i + 1 < nums.length && nums[i] === nums[i + 1]) {
        const v = nums[i] * 2;
        out.push(v); gained += v; i++;
      } else out.push(nums[i]);
    }
    while (out.length < SIZE) out.push(0);
    return { line: out, gained };
  }

  function order(dir, i) {
    const idx = [];
    for (let j = 0; j < SIZE; j++) {
      const r = dir === 'left' || dir === 'right' ? i : j;
      const c = dir === 'left' || dir === 'right' ? j : i;
      idx.push(r * SIZE + c);
    }
    if (dir === 'right' || dir === 'down') idx.reverse();
    return idx;
  }

  function move(s, dir, rng = Math.random) {
    if (!DIRS.includes(dir) || s.over) return { moved: false, gained: 0 };
    const before = s.grid.slice();
    let gained = 0;
    for (let i = 0; i < SIZE; i++) {
      const idx = order(dir, i);
      const res = slideLine(idx.map(k => s.grid[k]));
      gained += res.gained;
      idx.forEach((k, j) => { s.grid[k] = res.line[j]; });
    }
    const moved = s.grid.some((v, i) => v !== before[i]);
    if (!moved) return { moved: false, gained: 0 };
    s.moves++;
    s.score += gained;
    if (!s.won && s.grid.includes(2048)) s.won = true;
    addTile(s, rng);
    if (!canMove(s)) s.over = true;
    return { moved: true, gained };
  }

  function canMove(s) {
    if (s.grid.includes(0)) return true;
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const v = s.grid[r * SIZE + c];
      if (c + 1 < SIZE && s.grid[r * SIZE + c + 1] === v) return true;
      if (r + 1 < SIZE && s.grid[(r + 1) * SIZE + c] === v) return true;
    }
    return false;
  }

  const clone = s => ({ ...s, grid: s.grid.slice() });
  return { SIZE, DIRS, create, addTile, slideLine, move, canMove, clone };
})();
if (typeof module !== 'undefined') module.exports = Merge;
