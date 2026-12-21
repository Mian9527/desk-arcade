'use strict';

// 图片拼图：把一张图切成 n×n 块，相邻边用凸榫/凹槽互补。
const Jigsaw = (() => {
  function rngFrom(seed) {
    let a = (seed >>> 0) || 1;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 生成 n×n 块拼图。edges[i] = {top,right,bottom,left}，1 为凸出，-1 为凹入，0 为平边。
  function generate(n, seed = 1) {
    if (!Number.isInteger(n) || n < 2 || n > 8) throw new Error('难度只能是 2 到 8');
    const rng = rngFrom(seed);
    const edges = Array.from({ length: n * n }, () => ({ top: 0, right: 0, bottom: 0, left: 0 }));
    for (let r = 0; r < n; r++) for (let c = 0; c < n - 1; c++) {
      const v = rng() < 0.5 ? 1 : -1;
      edges[r * n + c].right = v;
      edges[r * n + c + 1].left = -v;
    }
    for (let r = 0; r < n - 1; r++) for (let c = 0; c < n; c++) {
      const v = rng() < 0.5 ? 1 : -1;
      edges[r * n + c].bottom = v;
      edges[(r + 1) * n + c].top = -v;
    }
    return { n, seed, edges };
  }

  function shuffle(n, rng = Math.random) {
    const order = Array.from({ length: n * n }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  // 检查相邻两块共边是否互补（用于自检或提示）。
  function compatible(puzzle, a, b) {
    if (a === b) return false;
    const { n, edges } = puzzle;
    const ar = Math.floor(a / n), ac = a % n, br = Math.floor(b / n), bc = b % n;
    if (ar === br && bc === ac + 1) return edges[a].right === -edges[b].left;
    if (ar === br && ac === bc + 1) return edges[a].left === -edges[b].right;
    if (ac === bc && br === ar + 1) return edges[a].bottom === -edges[b].top;
    if (ac === bc && ar === br + 1) return edges[a].top === -edges[b].bottom;
    return false;
  }

  function isComplete(placed, n = Math.round(Math.sqrt(placed.length))) {
    if (!Array.isArray(placed) || placed.length !== n * n) return false;
    return placed.every((piece, slot) => piece === slot);
  }

  function near(x1, y1, x2, y2, tol) {
    return Math.abs(x1 - x2) <= tol && Math.abs(y1 - y2) <= tol;
  }

  return { generate, shuffle, compatible, isComplete, near, rngFrom };
})();
if (typeof module !== 'undefined') module.exports = Jigsaw;
