'use strict';

// 黑白棋：1 为黑（先手），2 为白，0 为空。
const Reversi = (() => {
  const SIZE = 8, N = 64;
  const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const WEIGHTS = [
    120, -30, 20, 8, 8, 20, -30, 120,
    -30, -60, -4, -4, -4, -4, -60, -30,
    20, -4, 12, 2, 2, 12, -4, 20,
    8, -4, 2, 0, 0, 2, -4, 8,
    8, -4, 2, 0, 0, 2, -4, 8,
    20, -4, 12, 2, 2, 12, -4, 20,
    -30, -60, -4, -4, -4, -4, -60, -30,
    120, -30, 20, 8, 8, 20, -30, 120
  ];

  function create() {
    const board = new Int8Array(N);
    board[27] = 2; board[28] = 1; board[35] = 1; board[36] = 2;
    return { board, turn: 1, passed: false, over: false, last: -1, moves: 0 };
  }

  function flips(board, i, player) {
    if (i < 0 || i >= N || board[i]) return [];
    const r = Math.floor(i / 8), c = i % 8, out = [];
    for (const [dr, dc] of DIRS) {
      let rr = r + dr, cc = c + dc;
      const line = [];
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && board[rr * 8 + cc] === 3 - player) {
        line.push(rr * 8 + cc); rr += dr; cc += dc;
      }
      if (line.length && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && board[rr * 8 + cc] === player) out.push(...line);
    }
    return out;
  }

  function legal(board, player) {
    const out = [];
    for (let i = 0; i < N; i++) if (!board[i] && flips(board, i, player).length) out.push(i);
    return out;
  }

  function advance(state) {
    if (state.over) return;
    if (legal(state.board, state.turn).length) { state.passed = false; return; }
    if (state.passed) { state.over = true; return; }
    state.passed = true;
    state.turn = 3 - state.turn;
    if (!legal(state.board, state.turn).length) state.over = true;
  }

  function play(state, i) {
    if (state.over) return false;
    const f = flips(state.board, i, state.turn);
    if (!f.length) return false;
    state.board[i] = state.turn;
    for (const j of f) state.board[j] = state.turn;
    state.last = i;
    state.moves++;
    state.turn = 3 - state.turn;
    state.passed = false;
    advance(state);
    return true;
  }

  function counts(board) {
    let black = 0, white = 0;
    for (let i = 0; i < N; i++) { if (board[i] === 1) black++; else if (board[i] === 2) white++; }
    return { black, white, empty: N - black - white };
  }

  function score(board, me) {
    let s = 0;
    for (let i = 0; i < N; i++) {
      if (board[i] === me) s += WEIGHTS[i];
      else if (board[i]) s -= WEIGHTS[i];
    }
    const mine = legal(board, me).length, theirs = legal(board, 3 - me).length;
    return s + (mine - theirs) * 8;
  }

  function search(board, turn, me, depth, alpha, beta) {
    const moves = legal(board, turn);
    if (!moves.length) {
      if (!legal(board, 3 - turn).length) {
        const c = counts(board);
        const diff = me === 1 ? c.black - c.white : c.white - c.black;
        return diff * 1000;
      }
      return search(board, 3 - turn, me, depth, alpha, beta);
    }
    if (depth <= 0) return score(board, me);
    const ordered = moves.slice().sort((a, b) => WEIGHTS[b] - WEIGHTS[a]);
    if (turn === me) {
      let best = -Infinity;
      for (const m of ordered) {
        const copy = board.slice();
        copy[m] = turn;
        for (const j of flips(board, m, turn)) copy[j] = turn;
        best = Math.max(best, search(copy, 3 - turn, me, depth - 1, alpha, beta));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for (const m of ordered) {
      const copy = board.slice();
      copy[m] = turn;
      for (const j of flips(board, m, turn)) copy[j] = turn;
      best = Math.min(best, search(copy, 3 - turn, me, depth - 1, alpha, beta));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  // level: 1 轻松（贪心翻子） 2 标准（搜索 3 层） 3 挑战（搜索 4 层）
  function ai(state, level = 2, rng = Math.random) {
    const moves = legal(state.board, state.turn);
    if (!moves.length) return -1;
    if (level <= 1) {
      let best = -1, bestScore = -Infinity;
      for (const m of moves) {
        const s = flips(state.board, m, state.turn).length + WEIGHTS[m] * 0.05 + rng() * 0.5;
        if (s > bestScore) { bestScore = s; best = m; }
      }
      return best;
    }
    const depth = level >= 3 ? 4 : 2;
    let best = moves[0], bestScore = -Infinity;
    for (const m of moves) {
      const copy = state.board.slice();
      copy[m] = state.turn;
      for (const j of flips(state.board, m, state.turn)) copy[j] = state.turn;
      const s = search(copy, 3 - state.turn, state.turn, depth - 1, -Infinity, Infinity);
      if (s > bestScore) { bestScore = s; best = m; }
    }
    return best;
  }

  function clone(s) {
    return { ...s, board: s.board.slice() };
  }

  return { SIZE, create, flips, legal, play, counts, advance, ai, clone, score };
})();
if (typeof module !== 'undefined') module.exports = Reversi;
