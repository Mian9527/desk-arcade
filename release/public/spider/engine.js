'use strict';

// 蜘蛛纸牌：104 张牌，10 列，同花色降序成组移牌，收齐 8 组 K→A 获胜。
const Spider = (() => {
  const SUIT_POOL = [0, 1, 2, 3];
  const SUIT_TEXT = ['♠', '♥', '♣', '♦'];
  const RANK_TEXT = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
  const rankText = r => RANK_TEXT[r] || String(r);
  const cardText = c => SUIT_TEXT[c.s] + rankText(c.r);

  function makeDeck(suits, rng) {
    const deck = [];
    const copies = 8 / suits;
    for (let k = 0; k < copies; k++) {
      for (let si = 0; si < suits; si++) {
        for (let r = 1; r <= 13; r++) deck.push({ r, s: SUIT_POOL[si], up: false });
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function create(suits = 1, rng = Math.random) {
    if (![1, 2, 4].includes(suits)) throw new Error('花色数只能是 1、2 或 4');
    const deck = makeDeck(suits, rng);
    const cols = Array.from({ length: 10 }, () => []);
    for (let i = 0; i < 54; i++) cols[i % 10].push(deck[i]);
    for (const col of cols) col[col.length - 1].up = true;
    return { suits, cols, stock: deck.slice(54), completed: 0, moves: 0, score: 500, history: [], won: false, deals: 5 };
  }

  function snapshot(state) {
    return {
      cols: state.cols.map(col => col.map(c => ({ ...c }))),
      stock: state.stock.map(c => ({ ...c })),
      completed: state.completed, moves: state.moves, score: state.score, won: state.won, deals: state.deals
    };
  }
  function restore(state, snap) {
    state.cols = snap.cols; state.stock = snap.stock;
    state.completed = snap.completed; state.moves = snap.moves; state.score = snap.score; state.won = snap.won; state.deals = snap.deals;
  }
  function undo(state) {
    const snap = state.history.pop();
    if (!snap) return false;
    restore(state, snap);
    return true;
  }

  function canPick(state, col, idx) {
    const cards = state.cols[col];
    if (!cards || idx < 0 || idx >= cards.length || !cards[idx].up) return false;
    for (let k = idx; k < cards.length - 1; k++) {
      if (!cards[k + 1].up || cards[k + 1].s !== cards[k].s || cards[k + 1].r !== cards[k].r - 1) return false;
    }
    return true;
  }

  function flipTop(col) {
    if (col.length && !col[col.length - 1].up) col[col.length - 1].up = true;
  }

  function checkComplete(state, colIndex) {
    const col = state.cols[colIndex];
    if (col.length < 13) return false;
    const tail = col.slice(-13);
    if (tail[0].r !== 13 || tail[12].r !== 1) return false;
    for (let k = 1; k < 13; k++) {
      if (tail[k].r !== 13 - k || tail[k].s !== tail[0].s || !tail[k].up) return false;
    }
    col.length -= 13;
    flipTop(col);
    state.completed++;
    if (state.completed === 8) state.won = true;
    return true;
  }

  function canDrop(state, card, toCol) {
    const dest = state.cols[toCol];
    if (!dest) return false;
    return dest.length === 0 || (dest[dest.length - 1].r === card.r + 1);
  }

  function move(state, from, idx, to) {
    if (state.won || from === to || !canPick(state, from, idx)) return false;
    const cards = state.cols[from].slice(idx);
    if (!canDrop(state, cards[0], to)) return false;
    state.history.push(snapshot(state));
    state.cols[from].length = idx;
    flipTop(state.cols[from]);
    state.cols[to].push(...cards);
    state.moves++;
    state.score = Math.max(0, state.score - 1);
    if (checkComplete(state, to)) state.score += 100;
    return true;
  }

  function drawStock(state) {
    if (state.won || !state.stock.length) return false;
    if (state.cols.some(col => col.length === 0)) return false;
    state.history.push(snapshot(state));
    for (let i = 0; i < 10; i++) {
      const card = state.stock.shift();
      card.up = true;
      state.cols[i].push(card);
    }
    state.deals = Math.floor(state.stock.length / 10);
    state.moves++;
    state.score = Math.max(0, state.score - 1);
    for (let i = 0; i < 10; i++) checkComplete(state, i);
    return true;
  }

  function autoMove(state, from, idx) {
    if (!canPick(state, from, idx)) return -1;
    const moving = state.cols[from][idx];
    let best = -1, bestSame = false;
    for (let to = 0; to < 10; to++) {
      if (to === from) continue;
      if (!canDrop(state, moving, to)) continue;
      const dest = state.cols[to];
      if (!dest.length) continue;
      const top = dest[dest.length - 1];
      const same = top.s === moving.s;
      if (!same) continue;
      if (!bestSame) { best = to; bestSame = true; }
    }
    if (best >= 0) return best;
    // 允许移到空列，但避免把整列又挪到另一空列。
    const empty = [];
    for (let to = 0; to < 10; to++) {
      if (to !== from && state.cols[to].length === 0) empty.push(to);
    }
    if (empty.length && !(idx === 0 && state.cols[from].length === state.cols[from].length)) {
      if (idx > 0 || state.cols[from].length > 0) return empty[0];
    }
    return -1;
  }

  // Only use visible information. Preserve the number of hidden cards per pile.
  function position(cols) {
    return cols.map(col => col.map(c => c.up ? String.fromCharCode(65 + c.s * 13 + c.r) : '?')
      .join('')).sort().join('|');
  }

  function hint(state) {
    if (state.won) return null;
    const recent = new Set(state.history.slice(-24)
      .filter(s => s.stock.length === state.stock.length && s.completed === state.completed)
      .map(s => position(s.cols)));
    let best = null, score = -Infinity;
    for (let from = 0; from < 10; from++) {
      const col = state.cols[from];
      for (let idx = col.length - 1; idx >= 0 && canPick(state, from, idx); idx--) {
        const card = col[idx], exposes = idx > 0 && !col[idx - 1].up;
        for (let to = 0; to < 10; to++) {
          const dest = state.cols[to];
          if (to === from || !canDrop(state, card, to) || (!dest.length && !idx)) continue;
          const same = dest.at(-1)?.s === card.s;
          const joins = same && col.at(-1).r === 1 && dest.length + col.length - idx >= 13;
          const value = (exposes ? 100 : 0) + (same ? 50 : 0) + (idx === 0 ? 25 : 0) +
            (joins ? 80 : 0) + col.length - idx;
          if (value <= score) continue;
          if (!exposes) {
            const cols = state.cols.slice();
            cols[from] = col.slice(0, idx);
            cols[to] = dest.concat(col.slice(idx));
            if (recent.has(position(cols))) continue;
          }
          best = { from, idx, to };
          score = value;
        }
      }
    }
    if (score < 25 && state.stock.length && state.cols.every(col => col.length)) return { stock: true };
    return best;
  }

  return { SUITS: [1, 2, 4], SUIT_TEXT, create, canPick, canDrop, move, drawStock, undo, autoMove, hint, checkComplete, rankText, cardText };
})();
if (typeof module !== 'undefined') module.exports = Spider;
