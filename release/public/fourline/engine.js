'use strict';

// 四子连线：6 行 × 7 列，1 为先手（红），2 为后手（黄）。
const FourLine = (() => {
  const COLS = 7, ROWS = 6, N = COLS * ROWS;
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  function create() {
    return { cells: new Int8Array(N), turn: 1, moves: [], over: false, winner: 0, line: [] };
  }

  function dropRow(cells, c) {
    if (!Number.isInteger(c) || c < 0 || c >= COLS) return -1;
    for (let r = ROWS - 1; r >= 0; r--) if (!cells[r * COLS + c]) return r;
    return -1;
  }

  function winning(cells) {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const v = cells[r * COLS + c];
      if (!v) continue;
      for (const [dr, dc] of DIRS) {
        const line = [];
        for (let k = 0; k < 4; k++) {
          const rr = r + dr * k, cc = c + dc * k;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || cells[rr * COLS + cc] !== v) break;
          line.push(rr * COLS + cc);
        }
        if (line.length === 4) return { player: v, cells: line };
      }
    }
    return null;
  }

  function play(state, c) {
    if (state.over) return -1;
    const r = dropRow(state.cells, c);
    if (r < 0) return -1;
    state.cells[r * COLS + c] = state.turn;
    state.moves.push(c);
    const w = winning(state.cells);
    if (w) { state.over = true; state.winner = w.player; state.line = w.cells; }
    else if (state.moves.length === N) { state.over = true; state.winner = 0; }
    else state.turn = 3 - state.turn;
    return r;
  }

  function legal(cells) {
    const out = [];
    for (let c = 0; c < COLS; c++) if (!cells[c]) out.push(c);
    return out;
  }

  const ORDER = [3, 2, 4, 1, 5, 0, 6];

  function evaluate(cells, me) {
    let total = 0;
    const windows = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      for (const [dr, dc] of DIRS) {
        const w = [];
        for (let k = 0; k < 4; k++) {
          const rr = r + dr * k, cc = c + dc * k;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) break;
          w.push(cells[rr * COLS + cc]);
        }
        if (w.length === 4) windows.push(w);
      }
    }
    for (const w of windows) {
      let mine = 0, theirs = 0;
      for (const v of w) { if (v === me) mine++; else if (v) theirs++; }
      if (mine && theirs) continue;
      if (mine === 4) total += 100000;
      else if (mine === 3) total += 50;
      else if (mine === 2) total += 6;
      else if (theirs === 4) total -= 100000;
      else if (theirs === 3) total -= 60;
      else if (theirs === 2) total -= 7;
    }
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const v = cells[r * COLS + c];
        if (!v) continue;
        const bonus = (r === ROWS - 1 ? 6 : 0) + (c === 3 ? 4 : 0);
        total += v === me ? bonus : -bonus;
        break;
      }
    }
    return total;
  }

  function negamax(cells, turn, me, depth, alpha, beta, ply) {
    const w = winning(cells);
    if (w) return w.player === me ? 100000 - ply : -100000 + ply;
    const open = legal(cells);
    if (!open.length || depth <= 0) return evaluate(cells, me);
    const order = ORDER.filter(c => open.includes(c));
    if (turn === me) {
      let best = -Infinity;
      for (const c of order) {
        const r = dropRow(cells, c), next = cells.slice();
        next[r * COLS + c] = turn;
        best = Math.max(best, negamax(next, 3 - turn, me, depth - 1, alpha, beta, ply + 1));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for (const c of order) {
      const r = dropRow(cells, c), next = cells.slice();
      next[r * COLS + c] = turn;
      best = Math.min(best, negamax(next, 3 - turn, me, depth - 1, alpha, beta, ply + 1));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  // level 1: 只挡/抢一步；level 2: 4 层；level 3: 6 层。
  function ai(state, level = 2) {
    const me = state.turn, open = legal(state.cells);
    if (!open.length) return -1;
    if (level <= 1) {
      for (const c of open) {
        const r = dropRow(state.cells, c), next = state.cells.slice();
        next[r * COLS + c] = me;
        if (winning(next)) return c;
      }
      for (const c of open) {
        const r = dropRow(state.cells, c), next = state.cells.slice();
        next[r * COLS + c] = 3 - me;
        if (winning(next)) return c;
      }
      return [3, 2, 4, 1, 5, 0, 6].find(c => open.includes(c));
    }
    const depth = level >= 3 ? 6 : 4;
    let best = open[0], bestScore = -Infinity;
    for (const c of ORDER.filter(c => open.includes(c))) {
      const r = dropRow(state.cells, c), next = state.cells.slice();
      next[r * COLS + c] = me;
      const s = negamax(next, 3 - me, me, depth - 1, -Infinity, Infinity, 1);
      if (s > bestScore) { bestScore = s; best = c; }
    }
    return best;
  }

  function clone(s) {
    return { ...s, cells: s.cells.slice(), moves: s.moves.slice(), line: s.line.slice() };
  }

  return { COLS, ROWS, create, dropRow, winning, play, legal, ai, clone, evaluate };
})();
if (typeof module !== 'undefined') module.exports = FourLine;
