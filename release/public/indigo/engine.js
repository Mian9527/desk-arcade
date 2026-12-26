'use strict';

// 一口缸就是一步。状态不原地修改，撤回、复盘和电脑试走共用同一份结算规则。
const Indigo = (() => {
  const colors = [0, 1, 2];
  const vats = ['靛', '茜', '黄'];
  // 订单编号 = 底色 × 3 + 收尾缸色。同色也要先备底布，下一手才能用它交单。
  const names = ['靛蓝', '品红', '天青', '紫棠', '绛红', '赭红', '翠绿', '琥珀', '缃黄'];
  const from = code => Math.floor(code / 3);
  const to = code => code % 3;

  function pick(state, n) {
    let x = state.seed = (state.seed + 0x6d2b79f5) >>> 0;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return Math.floor((((x ^ (x >>> 14)) >>> 0) / 4294967296) * n);
  }

  // 十轮对局只公示两张候单。随机数在实际发单时才推进，不用于电脑预判。
  function refill(state) {
    const pool = names.map((_, i) => i).filter(c =>
      !state.next.includes(c) && !state.market.some(o => o.code === c));
    while (state.next.length < 2) state.next.push(pool.splice(pick(state, pool.length), 1)[0]);
    return state;
  }

  function start(seed, level = null) {
    const state = {
      seed: level ? 0 : seed >>> 0, moves: 0, limit: level ? level.turns * 2 - 1 : 20,
      level: level?.id || 0, racks: [[], []], scores: [0, 0], last: -1, market: [], next: []
    };
    if (level) {
      state.racks = level.racks.map(r => r.slice());
      state.scores = [5, 5 + level.gap];
      state.market = level.deck.slice(0, 3).map((code, i) => ({code, price: level.prices[i]}));
      state.next = level.deck.slice(3);
      return state;
    }
    do {
      const deck = names.map((_, i) => i);
      state.market = colors.map(() => ({code: deck.splice(pick(state, deck.length), 1)[0], price: 2}));
    } while (new Set(state.market.map(o => from(o.code))).size < 2 ||
             new Set(state.market.map(o => to(o.code))).size < 2);
    return refill(state);
  }

  function move(s, c) {
    if (s.moves >= s.limit || !colors.includes(c)) return null;
    const i = s.moves % 2, rack = s.racks[i];
    const hits = s.market.filter(o => o && to(o.code) === c && rack.includes(from(o.code)));
    if (!hits.length && rack.includes(c)) return null;
    const keep = rack.filter(x => x !== c && !hits.some(o => from(o.code) === x));
    const drop = keep.length === 2 ? keep.shift() : -1;
    keep.push(c);
    return {i, c, hits, keep, drop, cost: Number(s.last === c),
      earned: hits.reduce((sum, order) => sum + order.price, 0)};
  }

  const options = s => colors.map(c => move(s, c)).filter(Boolean);
  const winner = s => s.moves < s.limit ? null : Number(s.scores[1] > s.scores[0]);

  function advance(s, action, deal) {
    const {c, i, hits, keep, earned, cost} = action;
    const t = {...s, moves: s.moves + 1, last: c, racks: s.racks.slice(), scores: s.scores.slice()};
    t.racks[i] = keep;
    t.scores[i] += earned;
    t.scores[1-i] += cost;
    if (!hits.length) return t;

    // 按原槽位从左向右一次结清。涨价只影响旧单，补进来的单从下一手起才能交。
    t.next = s.next.slice();
    t.market = s.market.map(o => {
      if (!o) return null;
      if (!hits.includes(o)) return {code: o.code, price: Math.min(4, o.price + 1)};
      return t.next.length ? {code: t.next.shift(), price: 2} : null;
    });
    if (s.level) t.next.push(...hits.map(o => o.code));
    else if (deal) refill(t);
    return t;
  }

  function play(s, c) {
    const action = move(s, c);
    if (!action) throw new RangeError('此时不能选择这口缸');
    return advance(s, action, true);
  }

  function estimate(s) {
    const i = s.moves % 2, diff = s.scores[i] - s.scores[1-i];
    if (s.moves === s.limit) return diff;
    const us = s.racks[i], them = s.racks[1-i];
    const strength = [[0, 0, 0], [0, 0, 0]];
    let routes = 0;
    for (const o of s.market) {
      if (!o) continue;
      const x = from(o.code), y = to(o.code);
      if (us.includes(x)) {
        strength[0][y] += o.price;
        routes += o.price;
      }
      if (them.includes(x)) strength[1][y] += o.price;
    }
    const best = Math.max(...strength[0].map((v, c) => v - Number(s.last === c)));
    if (s.limit - s.moves === 1) return diff + best;
    return diff + .55 * best + .07 * routes - .4 * Math.max(...strength[1]) + .21 * (us.length - them.length);
  }

  // 挑战中九张单的先后顺序完全公开，可以一直推演到结算。
  // 十轮对局只用公开信息，未知的新单不填入搜索局面。
  function search(s, depth, low = -Infinity, high = Infinity) {
    if (!depth || s.moves === s.limit) return estimate(s);
    let best = -Infinity;
    for (const action of options(s)) {
      const value = -search(advance(s, action, false), depth - 1, -high, -low);
      best = Math.max(best, value);
      low = Math.max(low, best);
      if (low >= high) break;
    }
    return best;
  }

  function choose(s, depth = 3) {
    if (winner(s) !== null) return -1;
    depth = s.level ? s.limit - s.moves : (depth === 1 ? 1 : 3);
    let best = -1, score = -Infinity;
    for (const action of options(s)) {
      const value = -search(advance(s, action, false), depth - 1);
      // 同分优先交单，再考虑多留一匹底布。同一关重试时对手的选择固定。
      const merit = value + action.earned * .01 + (action.keep.length - s.racks[action.i].length) * .002;
      if (merit > score) {
        best = action.c;
        score = merit;
      }
    }
    return best;
  }

  // 输局中回看最近四次选择。挑战最多五次，允许一直回到第一手。
  // 使用这一局的候单和相同的电脑策略，确认存在反胜走法后才提供重试点。
  function replayPoint(log, seat, depth) {
    function canWin(s) {
      if (s.moves === s.limit) return winner(s) === seat;
      if (s.level) {
        // 关卡由玩家先手，可打平。搜索分差以当前行动方为正。
        const diff = search(s, s.limit - s.moves);
        return (s.moves % 2 === seat ? diff : -diff) >= 0;
      }
      if (s.moves % 2 !== seat) return canWin(play(s, choose(s, depth)));
      return options(s).some(a => canWin(play(s, a.c)));
    }
    let count = 0;
    for (let k = log.length - 1; k >= 0; k--) {
      const {before, m} = log[k];
      if (m.i !== seat) continue;
      if (++count > 4 && !before.level) break;
      if (options(before).some(a => a.c !== m.c && canWin(play(before, a.c)))) return k;
    }
    return -1;
  }
  return {vats, names, from, to, start, move, options, play, winner, choose, replayPoint};
})();
if (typeof module !== 'undefined') module.exports = Indigo;
