'use strict';
(function (root) {
  const tiles = [];
  for (let i = 0; i <= 6; i++) for (let j = i; j <= 6; j++) tiles.push('' + i + j);
  Object.freeze(tiles);
  const target = 100;
  const flip = t => t[1] + t[0];
  const points = hand => hand.reduce((n, t) => n + Number(t[0]) + Number(t[1]), 0);
  const ends = chain => chain.length ? [chain[0][0], chain.at(-1)[1]] : [];
  const over = s => !!s.result && (s.mode === 'single' || Math.max(...s.scores) >= target);

  function shuffle(random) {
    const deck = tiles.slice();
    for (let i = deck.length - 1; i; i--) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function deal(mode, level, round, scores, starter, deck) {
    if (!['single','league'].includes(mode) || !['easy','sharp'].includes(level) ||
        !Number.isSafeInteger(round) || round < 1 || round > 1000000 ||
        !Array.isArray(scores) || scores.length !== 2 ||
        !scores.every(n => Number.isInteger(n) && n >= 0 && n < target) ||
        (round === 1 && scores.some(Boolean)) || (mode === 'single' && round !== 1) ||
        ![0,1].includes(starter) || !Array.isArray(deck) || deck.length !== 28 ||
        new Set(deck).size !== 28 || !deck.every(t => tiles.includes(t))) {
      throw new Error('无效牌局');
    }
    return {
      mode, level, round, starter, deck:deck.slice(), initial:scores.slice(), scores:scores.slice(),
      hands:[deck.slice(0,7), deck.slice(7,14)], stock:deck.slice(14),
      turn:starter, chain:[], passes:0, result:null, log:[]
    };
  }

  function start(mode = 'single', level = 'sharp', random = Math.random) {
    return deal(mode, level, 1, [0,0], random() < .5 ? 0 : 1, shuffle(random));
  }

  function next(s, random = Math.random) {
    if (!s.result || over(s)) throw new Error('不能进入下一盘');
    return deal(s.mode, s.level, s.round + 1, s.scores, 1 - s.starter, shuffle(random));
  }

  // Moves are canonical tile IDs prefixed with a side, or D (draw) / P (pass).
  function options(hand, chain, stockCount) {
    if (!chain.length) return hand.map(t => 'R' + t);
    const [left,right] = ends(chain);
    const moves = [];
    for (const t of hand) {
      if (t.includes(left)) moves.push('L' + t);
      if (t.includes(right)) moves.push('R' + t);
    }
    return moves.length ? moves : [stockCount ? 'D' : 'P'];
  }
  const legal = s => s.result ? [] : options(s.hands[s.turn], s.chain, s.stock.length);

  function place(chain, move) {
    const t = move.slice(1);
    if (!chain.length) return [t];
    const [left,right] = ends(chain);
    return move[0] === 'L'
      ? [t[1] === left ? t : flip(t), ...chain]
      : [...chain, t[0] === right ? t : flip(t)];
  }

  function settle(s, blocked) {
    const sums = s.hands.map(points);
    const winner = !blocked ? s.turn : sums[0] === sums[1] ? -1 : +(sums[0] > sums[1]);
    const gain = Math.abs(sums[0] - sums[1]);
    if (winner !== -1) s.scores[winner] += gain;
    s.result = {blocked, winner, sums, gain};
  }

  function act(s, move) {
    if (!legal(s).includes(move)) return false;
    const hand = s.hands[s.turn];
    s.log.push(move);
    if (move === 'D') {
      hand.push(s.stock.shift());
      return true;
    }
    if (move === 'P') {
      if (++s.passes === 2) settle(s, true);
    } else {
      s.passes = 0;
      s.chain = place(s.chain, move);
      hand.splice(hand.indexOf(move.slice(1)), 1);
      if (!hand.length) settle(s, false);
    }
    if (!s.result) s.turn = 1 - s.turn;
    return true;
  }

  // The decision function receives neither the other hand nor any draw order.
  function view(s) {
    return {
      hand:s.hands[s.turn].slice(), chain:s.chain.slice(), stockCount:s.stock.length,
      rival:s.hands[1-s.turn].length, passed:s.passes > 0, level:s.level
    };
  }

  function choose({hand, chain, stockCount, rival, passed, level}, random = Math.random) {
    const moves = options(hand, chain, stockCount);
    if (moves.length === 1) return moves[0];
    if (level === 'easy') return moves[Math.floor(random() * moves.length)];
    const old = ends(chain);
    const unseen = tiles.filter(t => !hand.includes(t) && !chain.includes(t) && !chain.includes(flip(t)));
    let best, top = -Infinity;
    for (const move of moves) {
      const t = move.slice(1);
      const edges = ends(place(chain, move));
      const rest = hand.filter(x => x !== t);
      const fits = x => edges.some(n => x.includes(n));
      const outs = rest.filter(fits).length;
      const threats = unseen.filter(fits).length;
      const trapped = passed && edges.every(n => old.includes(n));
      // Shed heavy tiles and doubles, keep follow-ups, deny a one-tile rival.
      const score = points([t]) * .78 + (t[0] === t[1] ? 2.6 : 0) +
        Math.min(outs,3) * 2 - (!outs && rest.length ? 7 : 0) -
        threats * (rival <= 2 ? 1.6 : .65) +
        ((trapped || threats === 0) && outs ? 16 : 0) + random() * 1.4;
      if (score > top) { top = score; best = move; }
    }
    return best;
  }

  // Restore by replay so a broken save cannot manufacture hands, turns or a result.
  function encode(s) {
    const {mode,level,round,initial,starter,deck,log} = s;
    return JSON.stringify({v:1, mode, level, round, initial, starter, deck, log});
  }
  function decode(raw) {
    try {
      if (typeof raw !== 'string' || raw.length > 4096) return null;
      const x = JSON.parse(raw);
      if (x.v !== 1 || !Array.isArray(x.log) || x.log.length > 72) return null;
      const s = deal(x.mode, x.level, x.round, x.initial, x.starter, x.deck);
      for (const move of x.log) if (!act(s, move)) return null;
      return s;
    } catch { return null; }
  }

  const api = Object.freeze({tiles, target, points, ends, over, start, next, legal, act, view, choose, encode, decode});
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Domino = api;
})(globalThis);
