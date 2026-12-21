'use strict';

// 空当接龙：52 张牌、8 列、4 个自由格、4 个回收位。
const Freecell = (() => {
  const SUIT_TEXT = ['♠', '♥', '♣', '♦'];
  const RANK_TEXT = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
  const color = c => (c.s === 1 || c.s === 3) ? 1 : 0;
  const rankText = r => RANK_TEXT[r] || String(r);
  const cardText = c => SUIT_TEXT[c.s] + rankText(c.r);

  function rngFrom(seed) {
    let a = (seed >>> 0) || 1;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(seed = 1, rng) {
    if (!rng) rng = rngFrom(seed);
    const deck = [];
    for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ r, s, color: color({ s }) });
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const cols = Array.from({ length: 8 }, () => []);
    deck.forEach((card, i) => cols[i % 8].push(card));
    return { seed, cols, free: [null, null, null, null], found: [0, 0, 0, 0], moves: 0, history: [], won: false };
  }

  function snapshot(s) {
    return {
      cols: s.cols.map(col => col.slice()), free: s.free.slice(), found: s.found.slice(), moves: s.moves, won: s.won
    };
  }
  function restore(s, snap) {
    s.cols = snap.cols; s.free = snap.free; s.found = snap.found; s.moves = snap.moves; s.won = snap.won;
  }
  function push(s) { s.history.push(snapshot(s)); }
  function undo(s) {
    const snap = s.history.pop();
    if (!snap) return false;
    restore(s, snap);
    return true;
  }

  function canRun(cards) {
    for (let i = 0; i < cards.length - 1; i++) {
      if (cards[i].color === cards[i + 1].color) return false;
      if (cards[i].r !== cards[i + 1].r + 1) return false;
    }
    return true;
  }

  function capacity(s, from, to) {
    const freeCount = s.free.filter(c => !c).length;
    let empty = 0;
    for (let i = 0; i < 8; i++) {
      if (i !== from && i !== to && s.cols[i].length === 0) empty++;
    }
    return (freeCount + 1) * Math.pow(2, empty);
  }

  function canColToCol(s, from, count, to) {
    if (from === to || from < 0 || from > 7 || to < 0 || to > 7) return false;
    const src = s.cols[from], dest = s.cols[to];
    if (count < 1 || count > src.length) return false;
    const moving = src.slice(src.length - count);
    if (!canRun(moving)) return false;
    if (dest.length) {
      const top = dest[dest.length - 1];
      if (top.r !== moving[0].r + 1 || top.color === moving[0].color) return false;
    }
    return count <= capacity(s, from, to);
  }

  function moveColToCol(s, from, count, to) {
    if (s.won || !canColToCol(s, from, count, to)) return false;
    push(s);
    const moving = s.cols[from].splice(s.cols[from].length - count, count);
    s.cols[to].push(...moving);
    s.moves++;
    return true;
  }

  function moveColToFree(s, col, cell) {
    if (s.won || cell < 0 || cell > 3 || s.free[cell] || !s.cols[col] || !s.cols[col].length) return false;
    push(s);
    s.free[cell] = s.cols[col].pop();
    s.moves++;
    return true;
  }

  function moveFreeToCol(s, cell, col) {
    if (s.won || cell < 0 || cell > 3 || !s.free[cell] || !s.cols[col]) return false;
    const card = s.free[cell], dest = s.cols[col];
    if (dest.length) {
      const top = dest[dest.length - 1];
      if (top.r !== card.r + 1 || top.color === card.color) return false;
    }
    push(s);
    s.free[cell] = null;
    dest.push(card);
    s.moves++;
    return true;
  }

  function canFoundation(s, card) {
    return card.r === s.found[card.s] + 1;
  }

  function moveToFoundation(s, src) {
    if (s.won) return false;
    let card, take;
    if (src.type === 'col') {
      const col = s.cols[src.i];
      if (!col || !col.length) return false;
      card = col[col.length - 1];
      take = () => col.pop();
    } else if (src.type === 'free') {
      card = s.free[src.i];
      if (!card) return false;
      take = () => { s.free[src.i] = null; };
    } else return false;
    if (!canFoundation(s, card)) return false;
    push(s);
    take();
    s.found[card.s] = card.r;
    s.moves++;
    s.won = s.found.every(v => v === 13);
    return true;
  }

  // 只自动收绝对安全的牌：2 以下，或两种异色回收位都至少到了上一级。
  function safeFoundation(s, card) {
    if (!canFoundation(s, card)) return false;
    if (card.r <= 2) return true;
    const opp = [0, 1, 2, 3].filter(suit => (suit === 1 || suit === 3) !== (card.s === 1 || card.s === 3));
    return opp.every(suit => s.found[suit] >= card.r - 1);
  }

  function autoPlay(s) {
    let moved = 0, guard = 0;
    while (guard++ < 80) {
      let done = false;
      for (let i = 0; i < 4 && !done; i++) {
        const card = s.free[i];
        if (card && safeFoundation(s, card)) { done = moveToFoundation(s, { type: 'free', i }); }
      }
      for (let c = 0; c < 8 && !done; c++) {
        const col = s.cols[c];
        if (col.length) {
          const card = col[col.length - 1];
          if (safeFoundation(s, card)) done = moveToFoundation(s, { type: 'col', i: c });
        }
      }
      if (!done) break;
      moved++;
    }
    return moved;
  }

  function hint(s) {
    for (let c = 0; c < 8; c++) {
      const col = s.cols[c];
      if (col.length && canFoundation(s, col[col.length - 1])) return { type: 'foundation', from: { type: 'col', i: c } };
    }
    for (let i = 0; i < 4; i++) {
      if (s.free[i] && canFoundation(s, s.free[i])) return { type: 'foundation', from: { type: 'free', i } };
    }
    for (let from = 0; from < 8; from++) {
      const col = s.cols[from];
      if (!col.length) continue;
      let count = 1;
      while (count < col.length && canRun(col.slice(col.length - count - 1))) count++;
      for (let k = count; k >= 1; k--) {
        for (let to = 0; to < 8; to++) {
          if (to !== from && canColToCol(s, from, k, to)) return { type: 'move', from, count: k, to };
        }
      }
    }
    for (let cell = 0; cell < 4; cell++) {
      if (s.free[cell]) continue;
      for (let col = 0; col < 8; col++) {
        if (s.cols[col].length > 1) return { type: 'toFree', from: col, cell };
      }
    }
    for (let cell = 0; cell < 4; cell++) {
      if (!s.free[cell]) continue;
      for (let col = 0; col < 8; col++) {
        if (moveFreeToCol(s, cell, col)) { return { type: 'moveFree', cell, to: col }; }
      }
    }
    return null;
  }

  return { SUIT_TEXT, create, rngFrom, canRun, capacity, canColToCol, moveColToCol, moveColToFree, moveFreeToCol, moveToFoundation, autoPlay, undo, hint, canFoundation, safeFoundation, rankText, cardText, color };
})();
if (typeof module !== 'undefined') module.exports = Freecell;
