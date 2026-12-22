'use strict';

(function (root) {
  const suits = [0, 1, 2, 3];
  const rank = c => c % 13 + 1;
  const suit = c => Math.floor(c / 13);
  const wild = c => rank(c) === 8;
  const value = c => wild(c) ? 50 : Math.min(rank(c), 10);
  const total = cards => cards.reduce((n, c) => n + value(c), 0);
  const top = s => s.pile.at(-1);
  const integer = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const matches = (s, c) => wild(c) || suit(c) === s.color || rank(c) === rank(top(s));
  const legal = s => s.result ? [] : s.hands[s.turn].filter(c => matches(s, c));

  function shuffle(s, a) {
    // Keep the shuffle stream separate from cosmetic effects and AI decisions.
    for (let i = a.length - 1; i > 0; i--) {
      let x = s.rng = (s.rng + 0x6d2b79f5) >>> 0;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      const j = Math.floor(((x ^ (x >>> 14)) >>> 0) / 4294967296 * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function deal(s) {
    s.front=[];
    s.round++;
    s.turn = (s.round - 1) % s.n;
    s.stock = shuffle(s, Array.from({length:52}, (_, i) => i));
    s.hands = Array.from({length:s.n}, () => s.stock.splice(- (s.n === 2 ? 7 : 5)).sort((a,b) => a-b));
    // Opening eights go back in the stock.
    const first = s.stock.findLastIndex(c => !wild(c));
    s.pile = s.stock.splice(first, 1);
    s.color = suit(top(s));
    s.result = null;
    s.passes = 0;
    s.log = [{type:'open', card:top(s)}];
    s.recycle = 0;
    return s;
  }

  function start({n=3, style=0, goal=0, seed=Math.floor(Math.random()*4294967296)} = {}) {
    if (![2,3,4].includes(n) || !integer(style,2) || ![0,100].includes(goal) || !integer(seed,0xffffffff))
      throw new RangeError('开局参数无效');
    return deal({n, style, goal, seed, rng:seed, round:0, scores:Array(n).fill(0), moves:[]});
  }

  function settle(s, blocked) {
    const left = s.hands.map(total);
    const low = Math.min(...left);
    const winners = left.flatMap((x,i) => x === low ? [i] : []);
    const bonus = winners.length === 1 ? left.reduce((n,x) => n+x-low,0) : 0;
    if (bonus) s.scores[winners[0]] += bonus;
    s.result = {winners, left, bonus, blocked, final:Math.max(...s.scores) >= s.goal};
  }

  function play(s, card, color) {
    if (!legal(s).includes(card) || (wild(card) && !integer(color,3))) return false;
    const seat = s.turn;
    const hand = s.hands[seat];
    hand.splice(hand.indexOf(card), 1);
    (s.front??=[])[seat]=[card];
    s.pile.push(card);
    s.color = wild(card) ? color : suit(card);
    s.moves.push(wild(card) ? 52 + suit(card) * 4 + color : card);
    s.log.push({type:'play', seat, card, color:s.color, left:hand.length});
    s.passes = 0;
    if (!hand.length) settle(s, false);
    else s.turn = (seat+1) % s.n;
    return true;
  }

  function draw(s) {
    if (s.result || legal(s).length) return false;
    const seat = s.turn;
    s.moves.push(-1);
    if (!s.stock.length && s.pile.length > 1) {
      s.stock = shuffle(s, s.pile.splice(0,s.pile.length-1));
      s.recycle++;
      s.log.push({type:'shuffle'});
    }
    if (!s.stock.length) {
      (s.front??=[])[seat]=[];
      s.log.push({type:'pass', seat});
      if (++s.passes >= s.n) settle(s, true);
    } else {
      s.passes = 0;
      const card = s.stock.pop();
      s.hands[seat].push(card);
      s.hands[seat].sort((a,b) => a-b);
      const can = matches(s, card);
      s.log.push({type:'draw', seat, color:s.color, can, card:seat===0 ? card : null});
      if (can) return true;
    }
    if (!s.result) s.turn = (seat+1) % s.n;
    return true;
  }

  function next(s) {
    if (!s.result || s.result.final) return false;
    s.moves.push(-2);
    deal(s);
    return true;
  }

  // Only use own cards, exposed counts and public actions. The last player
  // to draw on a suit may lack it, but a recent eight call suggests strength.
  function choose(s, style = (s.style + s.turn - 1 + 3) % 3) {
    const hand = s.hands[s.turn];
    const rival = (s.turn + 1) % s.n;
    const danger = s.hands[rival].length <= 2;
    const signal = [0,0,0,0];
    for (const e of s.log.slice(-12)) {
      if (e.seat !== rival) continue;
      if (e.type === 'draw') signal[e.color] = e.can ? -1 : -2;
      if (e.type === 'play') signal[e.color] = wild(e.card) ? 3 : 1;
    }
    let best = null;
    for (const card of legal(s)) {
      const rest = hand.filter(c => c !== card);
      for (const color of wild(card) ? suits : [suit(card)]) {
        const length = rest.filter(c => suit(c) === color && !wild(c)).length;
        const chain = rest.filter(c => wild(c) || suit(c) === color || rank(c) === rank(card)).length;
        const shed = wild(card) ? (danger ? 12 : -5) : value(card);
        const block = -signal[color] * (danger ? 3 : 1);
        let score;
        if (style === 0) score = shed * 2 + length * 2 + chain;
        if (style === 1) score = chain * 5 + length * 2 + shed * .3 - (wild(card) ? 9 : 0);
        if (style === 2) score = block * 4 + length * 2 + chain + shed * .45;
        if (rest.length === 1 && chain) score += 12;
        if (!best || score > best.score) best = {card, color, score};
      }
    }
    return best;
  }

  function step(s) {
    if (!s.turn || s.result) return false;
    const pick = choose(s);
    return pick ? play(s,pick.card,pick.color) : draw(s);
  }

  // A save is a replay, never a trusted snapshot of hands or scores.
  function encode(s) {
    return JSON.stringify([1,s.n,s.style,s.goal,s.seed,s.moves]);
  }

  function restore(raw) {
    try {
      if (typeof raw !== 'string' || raw.length > 300000) return null;
      const record = JSON.parse(raw);
      if (!Array.isArray(record) || record.length !== 6 || record[0] !== 1) return null;
      const [,n,style,goal,seed,moves] = record;
      const s = start({n,style,goal,seed});
      if (!Array.isArray(moves)) return null;
      for (const m of moves) {
        const ok = m === -2 ? next(s) : m === -1 ? draw(s) :
          !integer(m,67) ? false : m < 52 ? play(s,m) :
          play(s, Math.floor((m-52)/4)*13+7, m%4);
        if (!ok) return null;
      }
      return s;
    } catch { return null; }
  }

  const api = {rank,suit,wild,value,total,top,matches,legal,start,play,draw,next,choose,step,encode,restore};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Eights = Object.freeze(api);
})(globalThis);
