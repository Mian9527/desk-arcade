'use strict';

// 炸金花：52 张牌（无王），每人 3 张，比牌型后比点数。
const Zhajinhua = (() => {
  const RANK_TEXT = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const SUITS = ['♠', '♥', '♣', '♦'];
  const TYPES = { 1: '单张', 2: '对子', 3: '顺子', 4: '金花', 5: '顺金', 6: '豹子' };
  const NAMES = ['你', '阿福', '小满', '老K'];
  const START_CHIPS = 200, ANTE = 1, MAX_LEVEL = 5, MAX_TURNS = 36;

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

  function evaluate(cards) {
    const ranks = cards.map(c => c.r).sort((a, b) => b - a);
    const suits = cards.map(c => c.s);
    const flush = suits[0] === suits[1] && suits[1] === suits[2];
    const trips = ranks[0] === ranks[2];
    let straight = false, high = ranks[0];
    if (ranks[0] === ranks[1] + 1 && ranks[1] === ranks[2] + 1) straight = true;
    // A-2-3 是最小的顺子。
    if (ranks[0] === 14 && ranks[1] === 3 && ranks[2] === 2) { straight = true; high = 3; }
    if (trips) return { type: 6, name: '豹子', key: [ranks[0]] };
    if (straight && flush) return { type: 5, name: '顺金', key: [high] };
    if (flush) return { type: 4, name: '金花', key: ranks };
    if (straight) return { type: 3, name: '顺子', key: [high] };
    if (ranks[0] === ranks[1]) return { type: 2, name: '对子', key: [ranks[0], ranks[2]] };
    if (ranks[1] === ranks[2]) return { type: 2, name: '对子', key: [ranks[1], ranks[0]] };
    return { type: 1, name: '单张', key: ranks };
  }

  function compare(a, b) {
    const ea = a.type !== undefined ? a : evaluate(a), eb = b.type !== undefined ? b : evaluate(b);
    if (ea.type !== eb.type) return ea.type > eb.type ? 1 : -1;
    for (let i = 0; i < Math.max(ea.key.length, eb.key.length); i++) {
      const x = ea.key[i] || 0, y = eb.key[i] || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }

  // 0~1 的粗略牌力，供电脑决策。
  function strength(cards) {
    const e = evaluate(cards);
    const base = { 1: 0, 2: 0.32, 3: 0.5, 4: 0.6, 5: 0.86, 6: 0.95 }[e.type];
    let extra = 0;
    if (e.type === 1) extra = (e.key[0] - 5) / 30;
    else if (e.type === 2) extra = (e.key[0] - 2) / 40 + (e.key[1] - 2) / 120;
    else if (e.type === 3 || e.type === 5) extra = (e.key[0] - 3) / 40;
    else if (e.type === 4) extra = (e.key[0] - 5) / 40;
    return Math.max(0, Math.min(1, base + extra));
  }

  function create(count = 4) {
    if (![2, 3, 4].includes(count)) count = 4;
    const players = NAMES.slice(0, count).map((name, i) => ({ name, chips: START_CHIPS, cards: [], seen: false, folded: false, bet: 0, last: '' }));
    return { players, pot: 0, level: 1, turn: 0, turnCount: 0, phase: 'ready', log: [], winner: -1, reveal: false, hand: 0, dealt: 0 };
  }

  function deal(state, rng = Math.random) {
    if (state.phase === 'betting') throw new Error('本局尚未结束');
    const deck = shuffle(makeDeck(), rng);
    state.pot = 0;
    state.level = 1;
    state.turnCount = 0;
    state.hand++;
    state.winner = -1;
    state.reveal = false;
    state.log = [];
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (p.chips < ANTE) p.chips += START_CHIPS;
      p.cards = deck.slice(i * 3, i * 3 + 3);
      p.seen = false; p.folded = false; p.bet = ANTE; p.last = '底注';
      p.chips -= ANTE;
      state.pot += ANTE;
    }
    state.turn = 0;
    state.phase = 'betting';
    pushLog(state, '新的一局，每人底注 ' + ANTE + '，当前闷注 ' + state.level);
    return state;
  }

  function pushLog(state, text) {
    state.log.push(text);
    if (state.log.length > 60) state.log.shift();
  }

  const alive = state => state.players.map((p, i) => p.folded ? -1 : i).filter(i => i >= 0);
  const costOf = (state, i) => state.players[i].seen ? state.level * 2 : state.level;

  function pay(state, i, amount) {
    const p = state.players[i];
    const paid = Math.min(amount, p.chips);
    p.chips -= paid;
    p.bet += paid;
    state.pot += paid;
    return paid;
  }

  function finish(state, winner) {
    state.phase = 'over';
    state.winner = winner;
    state.reveal = true;
    if (winner >= 0) {
      state.wonPot = state.pot;
      state.players[winner].chips += state.pot;
      pushLog(state, state.players[winner].name + ' 赢得底池 ' + state.pot);
      state.pot = 0;
    }
  }

  function advance(state) {
    state.turnCount++;
    const aliveNow = alive(state);
    if (aliveNow.length === 1) { finish(state, aliveNow[0]); return; }
    if (state.turnCount >= MAX_TURNS) { showdown(state); return; }
    let next = state.turn;
    for (let k = 1; k <= state.players.length; k++) {
      const i = (state.turn + k) % state.players.length;
      if (!state.players[i].folded) { next = i; break; }
    }
    state.turn = next;
    // 轮到的人如果筹码不够跟注，自动弃牌。
    const p = state.players[next];
    if (p.chips < costOf(state, next)) {
      p.folded = true; p.last = '筹码不足弃牌';
      pushLog(state, p.name + ' 筹码不足，自动弃牌');
      const left = alive(state);
      if (left.length === 1) finish(state, left[0]);
      else advance(state);
    }
  }

  function showdown(state) {
    const aliveNow = alive(state);
    let best = aliveNow[0];
    for (const i of aliveNow.slice(1)) if (compare(state.players[i].cards, state.players[best].cards) > 0) best = i;
    pushLog(state, '达到回合上限，直接摊牌');
    finish(state, best);
  }

  function act(state, action) {
    if (state.phase !== 'betting') return { ok: false, error: '当前不能行动' };
    const i = state.turn, p = state.players[i];
    const type = action && action.type;
    if (type === 'see') {
      if (p.seen) return { ok: false, error: '已经看过牌了' };
      p.seen = true; p.last = '看牌';
      pushLog(state, p.name + ' 看了牌');
      return { ok: true };
    }
    if (type === 'fold') {
      p.folded = true; p.last = '弃牌';
      pushLog(state, p.name + ' 弃牌');
      const left = alive(state);
      if (left.length === 1) finish(state, left[0]); else advance(state);
      return { ok: true };
    }
    if (type === 'call') {
      const cost = costOf(state, i);
      if (p.chips < cost) return { ok: false, error: '筹码不足' };
      pay(state, i, cost);
      p.last = '跟注 ' + cost;
      pushLog(state, p.name + ' 跟注 ' + cost);
      advance(state);
      return { ok: true };
    }
    if (type === 'raise') {
      if (state.level >= MAX_LEVEL) return { ok: false, error: '已到封顶注' };
      const nextLevel = state.level + 1;
      const cost = p.seen ? nextLevel * 2 : nextLevel;
      if (p.chips < cost) return { ok: false, error: '筹码不足' };
      state.level = nextLevel;
      pay(state, i, cost);
      p.last = '加注 ' + cost;
      pushLog(state, p.name + ' 加注到 ' + state.level + '（付 ' + cost + '）');
      advance(state);
      return { ok: true };
    }
    if (type === 'compare') {
      if (state.turnCount < state.players.length) return { ok: false, error: '第一轮过后才能比牌' };
      const target = action.target;
      if (!Number.isInteger(target) || target === i || !state.players[target] || state.players[target].folded) {
        return { ok: false, error: '请选择一位还在桌上的对手' };
      }
      const cost = costOf(state, i) * 2;
      if (p.chips < cost) return { ok: false, error: '筹码不足' };
      pay(state, i, cost);
      const result = compare(p.cards, state.players[target].cards);
      p.last = '比牌';
      if (result > 0) {
        state.players[target].folded = true;
        state.players[target].last = '比牌落败';
        pushLog(state, p.name + ' 花 ' + cost + ' 与 ' + state.players[target].name + ' 比牌，获胜');
      } else {
        p.folded = true;
        p.last = '比牌落败';
        pushLog(state, p.name + ' 花 ' + cost + ' 与 ' + state.players[target].name + ' 比牌，' + (result === 0 ? '平局算发起方输' : '落败'));
      }
      const left = alive(state);
      if (left.length === 1) finish(state, left[0]); else advance(state);
      return { ok: true };
    }
    return { ok: false, error: '未知操作' };
  }

  // 闷牌决策只看公开信息。看牌后再按牌型、对手人数和比牌费用决定。
  function aiAction(state, i, rng = Math.random) {
    const p = state.players[i], cost = costOf(state, i);
    if (p.chips < cost) return { type: 'fold' };
    const first = state.turnCount < state.players.length;
    const r = rng();
    if (!p.seen) {
      if (p.chips < cost * 2) return { type: 'call' };
      if (first && state.level <= 2 && r < .65) return { type: 'call' };
      return { type: 'see' };
    }

    const { type, key } = evaluate(p.cards);
    const others = alive(state).filter(k => k !== i);
    const blind = others.filter(k => !state.players[k].seen);
    const headsUp = others.length === 1;
    const canCompare = !first && others.length && p.chips >= cost * 2;
    const canRaise = state.level < MAX_LEVEL && p.chips >= cost + 2;
    const expensive = state.level >= 4 || cost * 5 > p.chips;
    const compare = () => {
      const targets = blind.length ? blind : others;
      return { type: 'compare', target: targets[Math.floor(rng() * targets.length)] };
    };

    if (type === 1) {
      const high = key[0] >= 13;
      // 单挑闷牌时，底池已足够大就用高单张比牌，避免被连续加注逼退。
      if (canCompare && headsUp && blind.length && state.pot >= cost * 3 &&
          r < (high ? .85 : key[0] >= 11 ? .45 : .12)) return compare();
      const stay = (high ? .72 : key[0] >= 11 ? .42 : .17) / state.level;
      return { type: !expensive && r < stay ? 'call' : 'fold' };
    }

    const strong = type >= 3 || key[0] >= 10;
    if (canCompare && (headsUp || expensive || state.turnCount >= 8 || blind.length)) {
      if (headsUp && (expensive || state.pot >= 6 * cost)) return compare();
      if (r < (strong ? .6 : .4)) return compare();
    }
    if (type === 2 && !strong && expensive && !blind.length && !headsUp && r > .7) return { type: 'fold' };
    if (canRaise && r < (type >= 3 ? .55 : strong ? .32 : .12)) return { type: 'raise' };
    return { type: 'call' };
  }

  return { NAMES, SUITS, TYPES, START_CHIPS, ANTE, MAX_LEVEL, makeDeck, shuffle, evaluate, compare, strength, create, deal, act, aiAction, alive, costOf, rankText, cardText, pushLog };
})();
if (typeof module !== 'undefined') module.exports = Zhajinhua;
