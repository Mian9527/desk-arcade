'use strict';
(function (root) {
  // Clockwise from South. Suits are spades, hearts, clubs, diamonds.
  const suit = c => Math.floor(c / 13);
  const rank = c => c % 13 + 2;
  const deck = Array.from({ length: 52 }, (_, i) => i);
  const charts = [1222, 164, 556, 1316, 500, 745, 61, 943, 1051, 629, 521, 537, 205, 662, 974, 915];
  function shuffle(seed, round) {
    let x = (seed + Math.imul(round, 0x9e3779b9)) >>> 0;
    function roll() {
      x = (x + 0x6d2b79f5) >>> 0;
      let t = Math.imul(x ^ x >>> 15, 1 | x);
      t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    const cards = deck.slice();
    for (let i = 51; i; i--) {
      const j = Math.floor(roll() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }
  function deal(g) {
    g.front=[];
    const dealer = (3 + g.scores.length) % 4;
    const cards = shuffle(g.seed, g.scores.length);
    const hands = [[], [], [], []];
    cards.forEach((card, i) => hands[(dealer + i + 1) % 4].push(card));
    hands.forEach(h => h.sort((a, b) => a - b));
    Object.assign(g, {
      dealer, hands, face: cards[51], trump: suit(cards[51]),
      leader: (dealer + 1) % 4, table: [], history: [], tricks: [0, 0], phase: 'play'
    });
  }
  function legal(hand, table) {
    if (!table.length) return hand.slice();
    const follow = hand.filter(c => suit(c) === suit(table[0]));
    return follow.length ? follow : hand.slice();
  }
  function power(c, lead, trump) {
    return (suit(c) === trump ? 30 : suit(c) === lead ? 15 : 0) + rank(c);
  }
  function winningIndex(table, trump) {
    if (!table.length) return -1;
    const value = c => power(c, suit(table[0]), trump);
    return table.reduce((best, c, i) => value(c) > value(table[best]) ? i : best, 0);
  }
  const turn = g => g.phase === 'play' ? (g.leader + g.table.length) % 4 : -1;
  const ahead = g => g.table.length ? (g.leader + winningIndex(g.table, g.trump)) % 4 : -1;
  function missing(history, table, leader) {
    const voids = [[], [], [], []];
    function count(cards, start) {
      cards.forEach((c, i) => {
        const s = suit(cards[0]), p = (start + i) % 4;
        if (suit(c) !== s && !voids[p].includes(s)) voids[p].push(s);
      });
    }
    for (const t of history) count(t.cards, t.leader);
    count(table, leader);
    return voids;
  }
  // No seed, other hands, or future deals cross the decision boundary.
  function view(g, seat = turn(g)) {
    const { leader, dealer, trump, face, table, history } = g;
    return {
      seat, leader, dealer, trump, face, table: table.slice(), hand: g.hands[seat].slice(),
      history: history.map(t => ({ ...t, cards: t.cards.slice() })),
      voids: missing(history, table, leader)
    };
  }
  function choose(v) {
    const { seat, hand, table, trump, voids, history, dealer, face } = v;
    const options = legal(hand, table);
    const mate = (seat + 2) % 4, left = (seat + 1) % 4, right = (seat + 3) % 4;
    const seen = new Set([...hand, ...table, ...history.flatMap(t => t.cards)]);
    const out = deck.filter(c => !seen.has(c));
    const length = s => hand.filter(c => suit(c) === s).length;
    const higher = c => out.filter(x => suit(x) === suit(c) && x > c).length;
    const boss = c => !higher(c);
    const best = (list, score) => list.reduce((a, b) => score(b) > score(a) ? b : a);
    const pick = (card, why) => ({card, why});
    if (options.length === 1) return pick(options[0], hand.length === 1 ? '最后一张，直接打出。' : '手里只有这张能跟花。');
    const canRuff = (p, s) => s !== trump && voids[p].includes(s) && !voids[p].includes(trump) &&
      out.some(x => suit(x) === trump && (x !== face || p === dealer));
    if (!table.length) {
      const draw = length(trump) >= 3 && length(trump) * 2 >= hand.length &&
        out.some(c => suit(c) === trump) && !(voids[left].includes(trump) && voids[right].includes(trump));
      const returned = history.find(t => t.leader === mate);
      const score = c => {
        const s = suit(c), n = length(s);
        let value = boss(c) ? 35 - rank(c) / 3 : 5 - rank(c);
        if (s === trump) value += draw ? 22 : -19;
        else if (canRuff(left, s) || canRuff(right, s)) value -= 32;
        else if (canRuff(mate, s)) value += 21;
        else if (n === 1 && length(trump)) value += 10;
        if (returned && suit(returned.cards[0]) === s) value += 5;
        if (!boss(c) && n >= 3 && higher(c) === 1 && hand.includes(c - 1) && rank(c) > 10) value += 14;
        return value;
      };
      const c = best(options, score), s = suit(c);
      return pick(c, s === trump && draw ? '将牌多，先调走对手的将牌。' :
        boss(c) ? '其他人没有更大的同花牌，争取连赢。' :
        canRuff(mate, s) ? '搭档缺这门，可能用将牌接手。' :
        s !== trump && length(s) === 1 && length(trump) ? '先清掉这门，下次缺门就能用将牌。' : '试探这一门，给搭档留机会。');
    }
    const lead = suit(table[0]), val = c => power(c, lead, trump);
    const top = winningIndex(table, trump), high = table[top];
    const partnerHigh = (v.leader + top) % 4 === mate;
    const wins = options.filter(c => val(c) > val(high));
    const discard = () => best(options, c =>
      -rank(c) - 19 * (suit(c) === trump) - 9 * boss(c) + 3 * (length(suit(c)) === 1));
    const cheapest = list => best(list, c => -val(c));
    if (partnerHigh) {
      if (table.length === 2 && wins.length && !boss(high) && suit(high) === lead) {
        const secure = wins.filter(c => suit(c) === lead && boss(c));
        if (secure.length && rank(high) < 11) return pick(cheapest(secure), '后面还有对手，用顶张守住这一墩。');
      }
      return pick(discard(), '搭档暂时领先，尽量把大牌留下。');
    }
    if (!wins.length) return pick(discard(), '压不过对方，垫一张代价小的牌。');
    if (table.length === 3 || suit(wins[0]) !== lead) {
      return pick(cheapest(wins), table.length === 3 ? '最后一家，刚好压过就够。' : '缺门了，用最小的可赢将牌截下。');
    }
    const masters = wins.filter(boss);
    if (masters.length) return pick(cheapest(masters), '用这门的顶张争取领出权。');
    if (table.length === 1 && !voids[mate].includes(lead) && rank(high) < 10) {
      return pick(discard(), '第二家先跟小牌，让搭档在末位决定。');
    }
    let c = best(wins, val);
    for (const x of wins) if (x < c && !out.some(o => x < o && o < c)) c = x;
    return pick(c, '后面还有人出牌，尽量抬高对方的代价。');
  }
  function points(tricks) {
    return tricks.map(n => Math.max(0, n - 6));
  }
  function act(g, card, remote=false) {
    const p = turn(g);
    if (p >= 0) {
      if (p !== 0 && !remote) {
        if (card !== undefined) return false;
        card = choose(view(g)).card;
      }
      if (!legal(g.hands[p], g.table).includes(card)) return false;
      if (!p) g.moves.push(card);
      g.hands[p].splice(g.hands[p].indexOf(card), 1);
      (g.front??=[])[p]=[card];
      g.table.push(card);
      if (g.table.length === 4) g.phase = 'trick';
    } else if (card !== undefined) return false;
    else if (g.phase === 'trick') {
      const winner = ahead(g);
      g.history.push({ leader: g.leader, cards: g.table, winner });
      g.tricks[winner % 2]++;
      g.leader = winner;
      g.table = [];
      g.phase = 'play';
      if (g.history.length === 13) {
        const gain = points(g.tricks);
        g.scores.push(g.tricks.slice());
        g.total = g.total.map((n, i) => n + gain[i]);
        g.phase = g.mode === 'short' || Math.max(...g.total) >= 5 ? 'end' : 'deal';
      }
    } else if (g.phase === 'deal') deal(g);
    else return false;
    g.steps++;
    return true;
  }
  function start(mode, seed) {
    if (!['short','long'].includes(mode) || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error('牌局参数有误');
    const g = { mode, seed, steps: 0, moves: [], scores: [], total: [0, 0] };
    deal(g);
    if (mode === 'short') {
      while (g.history.length < 9) act(g, turn(g) === 0 ? choose(view(g)).card : undefined);
      g.moves = [];
      g.steps = 0;
    }
    return g;
  }
  // Saves are command logs. Rebuild every legal transition including a pending trick.
  function pack(g) {
    return [1, g.mode, g.seed, g.steps, ...g.moves];
  }
  function restore(raw, mode) {
    if (!Array.isArray(raw) || raw.length < 4 || raw.length > 121) return null;
    const [version, name, seed, steps, ...moves] = raw;
    if (version !== 1 || name !== mode || !['long', 'short'].includes(name) ||
        !Number.isInteger(steps) || steps < 0 || steps > (mode === 'long' ? 593 : 20) ||
        (mode === 'short' && !charts.includes(seed))) return null;
    try {
      const g = start(mode, seed);
      while (g.steps < steps) {
        if (!act(g, turn(g) === 0 ? moves.shift() : undefined)) return null;
      }
      return moves.length ? null : g;
    } catch { return null; }
  }
  function notebook(getStore) {
    const key = 'whist.v1';
    let warning = '';
    const state = { sound: true, fast: false, short: null, long: null, best: charts.map(() => 0), wins: 0 };
    try {
      const raw = getStore().getItem(key);
      if (raw !== null) {
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.best)) throw new SyntaxError();
        for (const mode of ['short', 'long']) {
          state[mode] = restore(data[mode], mode);
          if (data[mode] != null && !state[mode]) warning = '已跳过损坏的牌局';
        }
        state.best = charts.map((_, i) => Number.isInteger(data.best[i]) && data.best[i] >= 4 && data.best[i] <= 10 ? data.best[i] : 0);
        state.wins = Number.isSafeInteger(data.wins) && data.wins >= 0 ? data.wins : 0;
        state.sound = data.sound !== false;
        state.fast = data.fast === true;
      }
    } catch (error) {
      warning = error instanceof SyntaxError ? '存档损坏，已重置' : '无法读取存档';
    }
    function save() {
      try {
        getStore().setItem(key, JSON.stringify({ ...state, short: state.short && pack(state.short), long: state.long && pack(state.long) }));
      } catch { warning = '浏览器拒绝保存，进度仅本页有效'; }
    }
    return { state, save, get warning() { return warning; } };
  }
  const api = { suit, rank, charts, legal, winningIndex, ahead, turn, view, choose, points, act, start, pack, restore, notebook };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Whist = Object.freeze(api);
})(globalThis);
