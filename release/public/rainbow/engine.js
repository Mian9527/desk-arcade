'use strict';

(function (root) {
  // 牌表：四种「色系」各 24 张（数字 1–9 各两张，回旋/截停/追二各两张），外加 4 张虹牌与 4 张虹雨。
  const table = [];
  for (let color = 0; color < 4; color++) {
    for (let n = 1; n <= 9; n++) table.push({color, kind: 0, n}, {color, kind: 0, n});
    for (const kind of [1, 2, 3]) table.push({color, kind, n: 0}, {color, kind, n: 0});
  }
  for (let i = 0; i < 4; i++) table.push({color: 4, kind: 4, n: 0});
  for (let i = 0; i < 4; i++) table.push({color: 4, kind: 5, n: 0});
  const N = table.length;
  const DEAL = 7;
  const SHOUT_MS = 4000;
  const suit = c => table[c].color;
  const kind = c => table[c].kind;
  const num = c => table[c].n;
  const wild = c => table[c].kind >= 4;
  const value = c => {
    const k = table[c].kind;
    return k === 0 ? table[c].n : k <= 3 ? 20 : 50;
  };
  const total = cards => cards.reduce((n, c) => n + value(c), 0);
  const top = s => s.pile.at(-1);
  const integer = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const seatOf = (s, from, steps) => ((from + s.dir * steps) % s.n + s.n) % s.n;

  function shuffle(s, a) {
    // 洗牌与界面动画、电脑决策共用同一条随机流，保证同种子可复现。
    for (let i = a.length - 1; i > 0; i--) {
      let x = s.rng = (s.rng + 0x6d2b79f5) >>> 0;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      const j = Math.floor(((x ^ (x >>> 14)) >>> 0) / 4294967296 * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 跟色、跟数字或跟行动牌；虹雨只有在手里没有当前颜色的牌时才允许打出。
  function matches(s, c) {
    if (wild(c)) return true;
    const t = top(s);
    if (suit(c) === s.color) return true;
    const k = kind(c), tk = kind(t);
    if (k === 0 && tk === 0) return num(c) === num(t);
    return k > 0 && k < 4 && k === tk;
  }
  const fits = (s, c, hand) => matches(s, c) &&
    (kind(c) !== 5 || !hand.some(x => suit(x) === s.color));
  const legal = s => s.result ? [] :
    s.drawn !== null ? [s.drawn] : s.hands[s.turn].filter(c => fits(s, c, s.hands[s.turn]));

  function take(s) {
    if (!s.stock.length && s.pile.length > 1) {
      s.stock = shuffle(s, s.pile.splice(0, s.pile.length - 1));
      s.recycle++;
      s.log.push({type: 'shuffle'});
    }
    return s.stock.pop();
  }
  function give(s, seat, count) {
    for (let i = 0; i < count; i++) {
      const card = take(s);
      if (card === undefined) break;
      s.hands[seat].push(card);
    }
    s.hands[seat].sort((a, b) => a - b);
  }

  function deal(s) {
    s.front=[];
    s.round++;
    s.turn = (s.round - 1) % s.n;
    s.dir = 1;
    s.stock = shuffle(s, Array.from({length: N}, (_, i) => i));
    s.hands = Array.from({length: s.n}, () => s.stock.splice(-DEAL).sort((a, b) => a - b));
    // 底牌必须是数字牌，避免开局就触发行动效果。
    const first = s.stock.findLastIndex(c => kind(c) === 0);
    s.pile = s.stock.splice(first, 1);
    s.color = suit(top(s));
    s.result = null;
    s.drawn = null;
    s.alert = null;
    s.passes = 0;
    s.log = [{type: 'open', card: top(s)}];
    s.recycle = 0;
    return s;
  }

  function start({n = 3, style = 0, goal = 0, seed = Math.floor(Math.random() * 4294967296)} = {}) {
    if (![2, 3, 4].includes(n) || !integer(style, 2) || ![0, 100].includes(goal) || !integer(seed, 0xffffffff))
      throw new RangeError('开局参数无效');
    return deal({n, style, goal, seed, rng: seed, round: 0, scores: Array(n).fill(0), moves: []});
  }

  function settle(s, blocked) {
    const left = s.hands.map(total);
    const low = Math.min(...left);
    const winners = left.flatMap((x, i) => x === low ? [i] : []);
    const bonus = winners.length === 1 ? left.reduce((n, x) => n + x - low, 0) : 0;
    if (bonus) s.scores[winners[0]] += bonus;
    s.result = {winners, left, bonus, blocked, final: Math.max(...s.scores) >= s.goal};
  }

  // 有人只剩一张却没喊彩，在他下一次轮到别人行动时罚摸两张。
  function penalty(s, seat) {
    if (s.alert === null || s.alert === seat) return;
    const victim = s.alert;
    s.alert = null;
    const before = s.hands[victim].length;
    give(s, victim, 2);
    s.log.push({type: 'penalty', seat: victim, taken: s.hands[victim].length - before});
  }

  function play(s, card, color, legacy = false) {
    if (s.result) return false;
    const seat = s.turn;
    const hand = s.hands[seat];
    if (!legal(s).includes(card)) return false;
    if (wild(card) && !integer(color, 3)) return false;
    penalty(s, seat);
    hand.splice(hand.indexOf(card), 1);
    (s.front??=[])[seat]=[card];
    s.pile.push(card);
    s.color = wild(card) ? color : suit(card);
    s.moves.push(wild(card) ? card + N * (color + 1) : card);
    s.drawn = null;
    s.passes = 0;
    const event = {type: 'play', seat, card, color: s.color, left: hand.length};
    s.log.push(event);
    // A closing attack also contributes to the opponent's remaining points.
    const k = kind(card);
    if ((k === 3 || k === 5) && (hand.length || !legacy)) {
      const target = seatOf(s, seat, 1);
      const before = s.hands[target].length;
      give(s, target, k === 3 ? 2 : 4);
      event.target = target;
      event.taken = s.hands[target].length - before;
    }
    if (!hand.length) {
      s.alert = null;
      settle(s, false);
      return true;
    }
    s.alert = hand.length === 1 ? seat : null;
    let steps = 1;
    if (k === 1) {
      s.dir = -s.dir;
      if (s.n === 2) steps = 2;
    } else if (k === 2) steps = 2;
    else if (k === 3 || k === 5) {
      steps = 2;
    }
    s.turn = seatOf(s, seat, steps);
    return true;
  }

  function draw(s, legacy = false) {
    if (s.result || s.drawn !== null || legal(s).length) return false;
    const seat = s.turn;
    s.moves.push(-1);
    penalty(s, seat);
    const card = take(s);
    if (!legacy && card !== undefined && s.alert === seat) s.alert = null;
    if (card === undefined) {
      (s.front??=[])[seat]=[];
      s.log.push({type: 'pass', seat});
      if (++s.passes >= s.n) settle(s, true);
      else s.turn = seatOf(s, seat, 1);
      return true;
    }
    s.passes = 0;
    s.hands[seat].push(card);
    s.hands[seat].sort((a, b) => a - b);
    const can = fits(s, card, s.hands[seat]);
    s.log.push({type: 'draw', seat, color: s.color, can, card: seat === 0 ? card : null});
    if (can) s.drawn = card;
    else s.turn = seatOf(s, seat, 1);
    return true;
  }

  // 摸到能出的牌后也可以选择留下不出。
  function keep(s) {
    if (s.result || s.drawn === null) return false;
    const seat = s.turn;
    s.moves.push(-4);
    (s.front??=[])[seat]=[];
    s.log.push({type: 'keep', seat, color: s.color});
    s.drawn = null;
    s.turn = seatOf(s, seat, 1);
    return true;
  }

  function shout(s) {
    if (s.result || s.alert === null) return false;
    s.moves.push(-3);
    s.log.push({type: 'shout', seat: s.alert});
    s.alert = null;
    return true;
  }

  function next(s) {
    if (!s.result || s.result.final) return false;
    s.moves.push(-2);
    deal(s);
    return true;
  }

  // 只看自己的手牌、公开张数与已亮出的行动，不偷看暗牌。
  function choose(s, style = (s.style + s.turn - 1 + 3) % 3) {
    const hand = s.hands[s.turn];
    const options = legal(s);
    if (!options.length) return null;
    const rival = seatOf(s, s.turn, 1);
    const danger = s.hands[rival].length <= 2;
    const signal = [0, 0, 0, 0];
    for (const e of s.log.slice(-12)) {
      if (e.seat !== rival) continue;
      if (e.type === 'draw') signal[e.color] = e.can ? -1 : -2;
      if (e.type === 'play') signal[e.color] = wild(e.card) ? 3 : 1;
    }
    let best = null;
    for (const card of options) {
      const rest = hand.filter(c => c !== card);
      const k = kind(card);
      const attack = k === 2 || k === 3 || k === 5 ? 1 : 0;
      const shed = wild(card) ? 0 : value(card);
      const hold = wild(card) && !danger ? 1 : 0;
      for (const color of wild(card) ? [0, 1, 2, 3] : [suit(card)]) {
        const length = rest.filter(c => suit(c) === color).length;
        const chain = rest.filter(c => wild(c) || suit(c) === color ||
          (k === 0 ? kind(c) === 0 && num(c) === num(card) : kind(c) === k)).length;
        let score;
        if (style === 0) score = shed * 2 + length * 2 + chain - hold * 40;
        if (style === 1) score = chain * 5 + length * 2 + shed * .3 - hold * 40;
        if (style === 2) score = attack * (danger ? 14 : 1) - signal[color] * (danger ? 3 : 2) +
          length * 2 + chain + shed * .4 - hold * 30;
        if (rest.length === 1 && chain) score += 12;
        if (!best || score > best.score) best = {card, color, score};
      }
    }
    return best;
  }

  function step(s) {
    if (s.turn === 0 || s.result) return false;
    const seat = s.turn;
    const pick = choose(s);
    if (!pick) return s.drawn !== null ? keep(s) : draw(s);
    if (!play(s, pick.card, pick.color)) return false;
    if (s.alert === seat) shout(s);
    return true;
  }

  // 存档只记录行动序列，读取时重放，绝不信任快照里的手牌与分数。
  function encode(s) {
    return JSON.stringify([2, s.n, s.style, s.goal, s.seed, s.moves, s.legacyMoves || 0]);
  }

  function restore(raw) {
    try {
      if (typeof raw !== 'string' || raw.length > 400000) return null;
      const record = JSON.parse(raw);
      if (!Array.isArray(record) || !(record[0] === 1 && record.length === 6 ||
          record[0] === 2 && record.length === 7)) return null;
      const [, n, style, goal, seed, moves] = record;
      const s = start({n, style, goal, seed});
      if (!Array.isArray(moves)) return null;
      // Preserve the old shuffle sequence only for actions already recorded.
      const boundary = record[0] === 1 ? moves.length : record[6];
      if (!integer(boundary, moves.length)) return null;
      if (boundary) s.legacyMoves = boundary;
      for (const m of moves) {
        const legacy = s.moves.length < boundary;
        let ok;
        if (m === -2) ok = next(s);
        else if (m === -1) ok = draw(s, legacy);
        else if (m === -3) ok = shout(s);
        else if (m === -4) ok = keep(s);
        else if (!integer(m, N * 5 - 1)) ok = false;
        else if (m < N) ok = play(s, m, undefined, legacy);
        else {
          const card = (m - N) % N;
          ok = wild(card) && play(s, card, Math.floor((m - N) / N), legacy);
        }
        if (!ok) return null;
      }
      return s;
    } catch { return null; }
  }

  function lastPenalty(s) {
    // A reshuffle or automatic shout can follow the move that triggered the penalty.
    let seen=false;
    for(let i=s.log.length-1;i>=0;i--){
      const e=s.log[i];
      if(e.type==='penalty')return e;
      if(['play','draw','keep','pass'].includes(e.type)){
        if(seen)break;
        seen=true;
      }
    }
    return null;
  }

  // Exclude the replay-only legacy switch from the public move API.
  const currentPlay = (s,card,color) => play(s,card,color);
  const currentDraw = s => draw(s);
  const api = {N, DEAL, SHOUT_MS, lastPenalty, suit, kind, num, wild, value, total, top, matches, legal, start, play:currentPlay, draw:currentDraw, keep, shout, next, choose, step, encode, restore};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rainbow = Object.freeze(api);
})(globalThis);
