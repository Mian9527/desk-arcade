'use strict';

// 华容脱困：4×5 棋盘，移动棋子让 2×2 的曹操从底部出口离开。
const Huarong = (() => {
  const W = 4, H = 5;
  const P = (n, w, h, x, y) => ({ n, w, h, x, y });
  const LAYOUTS = [
    { name: '横刀立马', pieces: [
      P('张飞', 1, 2, 0, 0), P('曹操', 2, 2, 1, 0), P('赵云', 1, 2, 3, 0),
      P('马超', 1, 2, 0, 2), P('关羽', 2, 1, 1, 2), P('黄忠', 1, 2, 3, 2),
      P('卒', 1, 1, 1, 3), P('卒', 1, 1, 2, 3), P('卒', 1, 1, 0, 4), P('卒', 1, 1, 3, 4)
    ] },
    { name: '指挥若定', pieces: [
      P('张飞', 1, 2, 0, 0), P('曹操', 2, 2, 1, 0), P('赵云', 1, 2, 3, 0),
      P('卒', 1, 1, 0, 2), P('关羽', 2, 1, 1, 2), P('卒', 1, 1, 3, 2),
      P('马超', 1, 2, 0, 3), P('黄忠', 1, 2, 3, 3), P('卒', 1, 1, 1, 4), P('卒', 1, 1, 2, 4)
    ] },
    { name: '齐头并进', pieces: [
      P('张飞', 1, 2, 0, 0), P('曹操', 2, 2, 1, 0), P('赵云', 1, 2, 3, 0),
      P('马超', 1, 2, 0, 2), P('卒', 1, 1, 1, 2), P('卒', 1, 1, 2, 2), P('黄忠', 1, 2, 3, 2),
      P('关羽', 2, 1, 1, 3), P('卒', 1, 1, 0, 4), P('卒', 1, 1, 3, 4)
    ] },
    { name: '将拥曹营', pieces: [
      P('卒', 1, 1, 0, 0), P('曹操', 2, 2, 1, 0), P('卒', 1, 1, 3, 0),
      P('张飞', 1, 2, 0, 1), P('赵云', 1, 2, 3, 1),
      P('关羽', 2, 1, 1, 2),
      P('马超', 1, 2, 0, 3), P('卒', 1, 1, 1, 3), P('卒', 1, 1, 2, 3), P('黄忠', 1, 2, 3, 3)
    ] }
  ];

  function load(index) {
    const layout = LAYOUTS[index];
    if (!layout) throw new Error('没有这一布局');
    return { index, name: layout.name, pieces: layout.pieces.map(p => ({ ...p })), moves: 0, history: [] };
  }

  function occupied(state, skip = -1) {
    const grid = new Int8Array(W * H).fill(-1);
    state.pieces.forEach((p, i) => {
      if (i === skip) return;
      for (let dy = 0; dy < p.h; dy++) for (let dx = 0; dx < p.w; dx++) grid[(p.y + dy) * W + p.x + dx] = i;
    });
    return grid;
  }

  function canMove(state, i, dx, dy) {
    const p = state.pieces[i];
    if (!p || Math.abs(dx) + Math.abs(dy) !== 1) return false;
    const nx = p.x + dx, ny = p.y + dy;
    if (nx < 0 || ny < 0 || nx + p.w > W || ny + p.h > H) return false;
    const grid = occupied(state, i);
    for (let yy = 0; yy < p.h; yy++) for (let xx = 0; xx < p.w; xx++) {
      const cell = grid[(ny + yy) * W + nx + xx];
      if (cell !== -1) return false;
    }
    return true;
  }

  function move(state, i, dx, dy) {
    if (!canMove(state, i, dx, dy)) return false;
    const p = state.pieces[i];
    p.x += dx; p.y += dy;
    state.moves++;
    state.history.push({ i, dx, dy });
    return true;
  }

  function undo(state) {
    const last = state.history.pop();
    if (!last) return false;
    const p = state.pieces[last.i];
    p.x -= last.dx; p.y -= last.dy;
    state.moves--;
    return true;
  }

  function reset(state) {
    const fresh = load(state.index);
    state.pieces = fresh.pieces;
    state.moves = 0;
    state.history = [];
    return state;
  }

  function won(state) {
    const boss = state.pieces.find(p => p.w === 2 && p.h === 2);
    return !!boss && boss.x === 1 && boss.y === 3;
  }

  return { W, H, LAYOUTS, load, canMove, move, undo, reset, won };
})();
if (typeof module !== 'undefined') module.exports = Huarong;
