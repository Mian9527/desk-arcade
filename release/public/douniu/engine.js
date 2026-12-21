'use strict';

// 斗牛：每人 5 张牌，任取 3 张凑成 10 的倍数即有牛，余下两张之和的个位为牛几。
const Douniu = (() => {
  const RANK_TEXT = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const SUITS = ['♠', '♥', '♣', '♦'];
  const NAMES = ['你', '阿福', '小满', '老K'];
  const START_CHIPS = 200, MAX_STAKE = 3;

  function makeDeck() {
    const deck = [];
    for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) deck.push({ r, s });
    return deck;
  }
  function shuffle(list, rng = Math.random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const rankText = r => RANK_TEXT[r] || String(r);
  const cardText = c => SUITS[c.s] + rankText(c.r);
  const point = c => (c.r === 14 ? 1 : c.r >= 10 ? 10 : c.r);

  // 返回 { niu: 0..10, mult, name, high, key }。niu=0 为没牛，10 为牛牛。
  function evaluate(cards) {
    if (!Array.isArray(cards) || cards.length !== 5) throw new Error('斗牛需要五张牌');
    const ranks = cards.map(c => c.r).sort((a, b) => b - a);
    const suits = cards.map(c => c.s);
    const pts = cards.map(point);
    let best = null;
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) for (let k = j + 1; k < 5; k++) {
      if ((pts[i] + pts[j] + pts[k]) % 10 !== 0) continue;
      const rest = [0, 1, 2, 3, 4].filter(x => x !== i && x !== j && x !== k);
      const niu = (pts[rest[0]] + pts[rest[1]]) % 10;
      const value = niu === 0 ? 10 : niu;
      if (!best || value > best.niu) best = { niu: value, rest, triple: [i, j, k] };
    }
    const count = {};
    for (const c of cards) count[c.r] = (count[c.r] || 0) + 1;
    const four = Object.values(count).some(v => v === 4);
    const fiveFlower = cards.every(c => c.r >= 11 && c.r <= 13);
    const high = ranks[0];
    if (four) return { niu: 0, mult: 5, name: '炸弹', high, ranks, suits, kind: 5 };
    if (fiveFlower) return { niu: 0, mult: 4, name: '五花牛', high, ranks, suits, kind: 4 };
    if (!best) return { niu: 0, mult: 1, name: '没牛', high, ranks, suits, kind: 0 };
    const names = { 1: '牛一', 2: '牛二', 3: '牛三', 4: '牛四', 5: '牛五', 6: '牛六', 7: '牛七', 8: '牛八', 9: '牛九', 10: '牛牛' };
    const mult = best.niu === 10 ? 3 : best.niu >= 7 ? 2 : 1;
    return { niu: best.niu, mult, name: names[best.niu], high, ranks, suits, kind: 1, rest: best.rest, triple: best.triple };
  }

  function strengthOrder(e) {
    // 炸弹 > 五花牛 > 牛牛 > 牛九 ... > 牛一 > 没牛
    if (e.kind === 5) return 100;
    if (e.kind === 4) return 90;
    if (e.niu === 0) return 0;
    return e.niu;
  }

  function compare(a, b) {
    const ea = a.kind !== undefined ? a : evaluate(a), eb = b.kind !== undefined ? b : evaluate(b);
    const oa = strengthOrder(ea), ob = strengthOrder(eb);
    if (oa !== ob) return oa > ob ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      if (ea.ranks[i] !== eb.ranks[i]) return ea.ranks[i] > eb.ranks[i] ? 1 : -1;
    }
    // 点数完全相同比最大花色（仅作兜底）。
    const sa = Math.max(...ea.suits), sb = Math.max(...eb.suits);
    return sa === sb ? 0 : sa > sb ? 1 : -1;
  }

  function create() {
    return {
      players: NAMES.map(name => ({ name, chips: START_CHIPS, cards: [], stake: 0, hand: null, delta: 0 })),
      banker: 0, phase: 'ready', hand: 0, log: [], results: [], stake: 1
    };
  }

  function deal(state, rng = Math.random) {
    if (state.phase === 'bet') throw new Error('本局尚未结算');
    const deck = shuffle(makeDeck(), rng);
    state.hand++;
    state.log = [];
    state.results = [];
    for (let i = 0; i < 4; i++) {
      const p = state.players[i];
      if (p.chips < 20) p.chips += START_CHIPS;
      p.cards = deck.slice(i * 5, i * 5 + 5);
      p.hand = evaluate(p.cards);
      p.stake = 0;
      p.delta = 0;
    }
    state.phase = 'bet';
    state.stake = 1;
    return state;
  }

  function setStake(state, stake) {
    if (state.phase !== 'bet') return false;
    if (!Number.isInteger(stake) || stake < 1 || stake > MAX_STAKE) return false;
    if (state.banker === 0) return false;
    state.stake = stake;
    return true;
  }

  function settle(state, rng = Math.random) {
    if (state.phase !== 'bet') return null;
    const banker = state.players[state.banker];
    const results = [];
    for (let i = 0; i < 4; i++) {
      if (i === state.banker) continue;
      const p = state.players[i];
      if (i === 0) p.stake = state.stake;
      else if (!p.stake) {
        const h = p.hand;
        const bias = h.kind >= 4 || h.niu >= 8 ? 0.7 : h.niu >= 6 ? 0.45 : h.niu >= 3 ? 0.25 : 0.08;
        p.stake = rng() < bias * 0.5 ? 3 : rng() < bias ? 2 : 1;
      }
      const cmp = compare(p.hand, banker.hand);
      const winner = cmp > 0 ? i : state.banker;
      const mult = winner === i ? p.hand.mult : banker.hand.mult;
      const amount = Math.min(p.stake * mult, p.chips, banker.chips);
      const delta = winner === i ? amount : -amount;
      p.chips += delta;
      banker.chips -= delta;
      p.delta += delta;
      banker.delta -= delta;
      results.push({ seat: i, banker: state.banker, cmp, winner, mult, amount, delta });
    }
    state.results = results;
    state.phase = 'reveal';
    state.log = results.map(r => {
      const p = state.players[r.seat];
      return p.name + '（' + p.hand.name + '）' + (r.cmp > 0 ? ' 赢 ' : ' 输 ') + r.amount + ' ×' + r.mult;
    });
    return results;
  }

  function next(state, rng = Math.random) {
    if (state.phase !== 'reveal') throw new Error('请先结算');
    state.banker = (state.banker + 1) % 4;
    return deal(state, rng);
  }

  // 单机积分赛。决策时只传入四张明牌，末张在下注完成后才发。
  function tournament(rounds = 8, rng = Math.random) {
    if (![8, 16].includes(rounds)) throw new RangeError('局数无效');
    const s = create();
    s.rounds = rounds;
    s.history = [];
    s.players.forEach(p => p.chips = 0);
    return openRound(s, rng);
  }

  function openRound(s, rng = Math.random) {
    if (s.phase !== 'ready' && s.phase !== 'reveal') return false;
    const deck = shuffle(makeDeck(), rng);
    s.hand++;
    s.phase = 'bid';
    s.banker = -1;
    s.rate = 1;
    s.results = [];
    s.players.forEach((p, i) => {
      Object.assign(p, { cards: deck.slice(i * 4, i * 4 + 4), bid: 0, stake: 0, hand: null, delta: 0 });
    });
    s.river = deck.slice(16, 20);
    return s;
  }

  // 估计未知牌里有多少张能组成大牛。阿福谨慎，小满偏好高上限，老 K 进取。
  function choice(cards, i, bidding, rng) {
    const outs = makeDeck().filter(c => !cards.some(x => x.r === c.r && x.s === c.s));
    const ranks = outs.map(c => strengthOrder(evaluate([...cards, c])));
    const good = ranks.filter(n => n >= 7).length;
    const top = ranks.filter(n => n >= 10).length;
    const risk = [0, -4, top >= 4 ? 4 : -1, 3][i];
    const value = good + risk + rng() * 8;
    return bidding ? Math.max(0, Math.min(4, Math.floor((value - 10) / 3)))
      : value >= 21 ? 3 : value >= 15 ? 2 : 1;
  }

  function bid(s, n, rng = Math.random) {
    if (s.phase !== 'bid' || !Number.isInteger(n) || n < 0 || n > 4) return false;
    s.players.forEach((p, i) => p.bid = i ? choice(p.cards, i, true, rng) : n);
    return chooseBanker(s, rng);
  }

  function chooseBanker(s, rng) {
    const max = Math.max(...s.players.map(p => p.bid));
    const tied = s.players.map((p,i) => i).filter(i => s.players[i].bid === max);
    s.banker = tied[Math.floor(rng() * tied.length)];
    s.rate = max || 1;
    s.phase = 'stake';
    return true;
  }

  function stake(s, n, rng = Math.random) {
    if (s.phase !== 'stake' || !Number.isInteger(n) ||
        (s.banker === 0 ? n !== 0 : n < 1 || n > 3)) return false;
    s.players.forEach((p, i) => {
      if (i !== s.banker) p.stake = i ? choice(p.cards, i, false, rng) : n;
    });
    return dealFifth(s);
  }

  function dealFifth(s) {
    s.players.forEach((p,i) => {
      p.cards.push(s.river[i]);
    });
    delete s.river;
    s.phase = 'peek';
    return true;
  }

  function flip(s) {
    if (s.phase !== 'peek') return false;
    s.phase = 'group';
    return true;
  }

  function score(s, selected) {
    if (s.phase !== 'group') return false;
    if (!validGroup(s.players[0].cards, selected)) return false;
    return settleRound(s);
  }

  function validGroup(cards, selected) {
    if (!Array.isArray(selected)) return false;
    const own = evaluate(cards);
    if (own.triple) {
      if (selected.length !== 3 || new Set(selected).size !== 3 ||
          !selected.every(i => Number.isInteger(i) && cards[i]) ||
          selected.reduce((sum,i) => sum + point(cards[i]), 0) % 10) return false;
    } else if (selected.length) return false;
    return true;
  }

  function settleRound(s) {
    const bank = s.players[s.banker];
    s.players.forEach(p => p.hand = evaluate(p.cards));
    s.players.forEach((p, i) => {
      if (i === s.banker) return;
      const win = compare(p.hand, bank.hand) > 0;
      const mult = (win ? p : bank).hand.mult;
      p.delta = (win ? 1 : -1) * s.rate * p.stake * mult;
      bank.delta -= p.delta;
      s.results.push({ seat: i, mult, delta: p.delta });
    });
    s.players.forEach(p => p.chips += p.delta);
    s.history.push({ banker: bank.name, rate: s.rate, type: s.players[0].hand.name, delta: s.players[0].delta });
    s.phase = s.hand === s.rounds ? 'over' : 'reveal';
    return true;
  }

  return { choice, chooseBanker, dealFifth, validGroup, settleRound, tournament, openRound, bid, stake, flip, score, point, NAMES, SUITS, START_CHIPS, MAX_STAKE, makeDeck, shuffle, evaluate, compare, create, deal, setStake, settle, next, rankText, cardText, strengthOrder };
})();
if (typeof module !== 'undefined') module.exports = Douniu;
