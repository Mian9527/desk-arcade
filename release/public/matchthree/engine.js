'use strict';

// 三消：8×8 棋盘，6 种图案，交换相邻两块凑成三个或以上连线。
const MatchThree = (() => {
  const SIZE = 8, COLORS = 6;
  const LEVELS = [
    { target: 500, moves: 20 }, { target: 800, moves: 20 }, { target: 1100, moves: 21 }, { target: 1500, moves: 21 },
    { target: 1900, moves: 22 }, { target: 2400, moves: 22 }, { target: 2900, moves: 23 }, { target: 3500, moves: 23 },
    { target: 4100, moves: 24 }, { target: 4800, moves: 24 }
  ];

  // 图案用 1..COLORS 表示，0 仅作消除后的空位。
  function pick(rng, ban = []) {
    for (let tries = 0; tries < 40; tries++) {
      const c = 1 + Math.floor(rng() * COLORS);
      if (!ban.includes(c)) return c;
    }
    for (let c = 1; c <= COLORS; c++) if (!ban.includes(c)) return c;
    return 1;
  }

  function fill(cells, rng) {
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const ban = [];
      if (c >= 2 && cells[r * SIZE + c - 1] === cells[r * SIZE + c - 2]) ban.push(cells[r * SIZE + c - 1]);
      if (r >= 2 && cells[(r - 1) * SIZE + c] === cells[(r - 2) * SIZE + c]) ban.push(cells[(r - 1) * SIZE + c]);
      cells[r * SIZE + c] = pick(rng, ban);
    }
  }

  function findMatches(cells) {
    const out = new Set();
    for (let r = 0; r < SIZE; r++) {
      let run = 1;
      for (let c = 1; c <= SIZE; c++) {
        const same = c < SIZE && cells[r * SIZE + c] !== 0 && cells[r * SIZE + c] === cells[r * SIZE + c - 1];
        if (same) run++;
        else {
          if (run >= 3) for (let k = c - run; k < c; k++) out.add(r * SIZE + k);
          run = 1;
        }
      }
    }
    for (let c = 0; c < SIZE; c++) {
      let run = 1;
      for (let r = 1; r <= SIZE; r++) {
        const same = r < SIZE && cells[r * SIZE + c] !== 0 && cells[r * SIZE + c] === cells[(r - 1) * SIZE + c];
        if (same) run++;
        else {
          if (run >= 3) for (let k = r - run; k < r; k++) out.add(k * SIZE + c);
          run = 1;
        }
      }
    }
    return out;
  }

  function swap(cells, i, j) {
    const t = cells[i]; cells[i] = cells[j]; cells[j] = t;
  }

  function hasMove(cells) {
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const i = r * SIZE + c;
      if (c + 1 < SIZE) {
        swap(cells, i, i + 1);
        const ok = findMatches(cells).size > 0;
        swap(cells, i, i + 1);
        if (ok) return true;
      }
      if (r + 1 < SIZE) {
        swap(cells, i, i + SIZE);
        const ok = findMatches(cells).size > 0;
        swap(cells, i, i + SIZE);
        if (ok) return true;
      }
    }
    return false;
  }

  function playable(cells) {
    return !findMatches(cells).size && hasMove(cells);
  }

  function freshBoard(cells, rng) {
    for (let tries = 0; tries < 80; tries++) {
      fill(cells, rng);
      if (playable(cells)) return;
    }
    // Even a constant RNG must terminate with a playable board.
    for (let i = 0; i < cells.length; i++) cells[i] = 1 + (i % SIZE + Math.floor(i / SIZE)) % COLORS;
    cells.set([1, 2, 1]);
    cells[SIZE + 1] = 1;
  }

  function reshuffle(cells, rng) {
    // Prefer a small rearrangement that retains every gem and most of the board.
    if (!findMatches(cells).size) {
      for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
        if (cells[i] === cells[j]) continue;
        swap(cells, i, j);
        if (playable(cells)) return;
        swap(cells, i, j);
      }
    }
    freshBoard(cells, rng);
  }

  function create(level = 1, rng = Math.random) {
    const index = Math.max(0, Math.min(LEVELS.length - 1, level - 1));
    const conf = LEVELS[index];
    const cells = new Int8Array(SIZE * SIZE);
    freshBoard(cells, rng);
    return { level: index + 1, cells, score: 0, moves: conf.moves, target: conf.target, over: false, won: false, bestCombo: 1, cleared: 0 };
  }

  function collapse(cells) {
    for (let c = 0; c < SIZE; c++) {
      let write = SIZE - 1;
      for (let r = SIZE - 1; r >= 0; r--) {
        const v = cells[r * SIZE + c];
        if (v) { cells[write * SIZE + c] = v; write--; }
      }
      for (let r = write; r >= 0; r--) cells[r * SIZE + c] = 0;
    }
  }

  function refill(cells, rng) {
    for (let i = 0; i < cells.length; i++) if (!cells[i]) cells[i] = 1 + Math.floor(rng() * COLORS);
  }

  function resolve(cells, rng, limit = 30) {
    let combo = 1, gained = 0, cleared = 0, cascades = 0;
    while (combo <= limit) {
      const matches = findMatches(cells);
      if (!matches.size) break;
      gained += matches.size * 10 * combo;
      cleared += matches.size;
      cascades++;
      for (const i of matches) cells[i] = 0;
      collapse(cells);
      refill(cells, rng);
      combo++;
    }
    return { gained, cleared, cascades, bestCombo: Math.max(1, combo - 1) };
  }

  const adjacent = (a, b) => {
    const r1 = Math.floor(a / SIZE), c1 = a % SIZE, r2 = Math.floor(b / SIZE), c2 = b % SIZE;
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  };

  function move(state, a, b, rng = Math.random) {
    if (state.over) return { ok: false, reason: '本局已结束' };
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= 64 || b >= 64) return { ok: false, reason: '位置无效' };
    if (!adjacent(a, b)) return { ok: false, reason: '只能交换相邻方块' };
    swap(state.cells, a, b);
    if (!findMatches(state.cells).size) {
      swap(state.cells, a, b);
      return { ok: false, reason: '这样换不会消除' };
    }
    const res = resolve(state.cells, rng);
    state.score += res.gained;
    state.cleared += res.cleared;
    state.bestCombo = Math.max(state.bestCombo, res.bestCombo);
    state.moves--;
    if (state.score >= state.target) { state.over = true; state.won = true; }
    else if (state.moves <= 0) { state.over = true; state.won = false; }
    const reshuffled = !state.over && !playable(state.cells);
    if (reshuffled) reshuffle(state.cells, rng);
    return { ok: true, ...res, reshuffled };
  }

  // 找一处可行交换，供提示使用。
  function hint(cells) {
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const i = r * SIZE + c;
      for (const j of [c + 1 < SIZE ? i + 1 : -1, r + 1 < SIZE ? i + SIZE : -1]) {
        if (j < 0) continue;
        swap(cells, i, j);
        const ok = findMatches(cells).size > 0;
        swap(cells, i, j);
        if (ok) return [i, j];
      }
    }
    return null;
  }

  return { SIZE, COLORS, LEVELS, create, findMatches, swap, hasMove, resolve, collapse, refill, move, adjacent, hint };
})();
if (typeof module !== 'undefined') module.exports = MatchThree;
