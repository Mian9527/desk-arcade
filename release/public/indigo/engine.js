'use strict';

/**
 * 靛缸次第规则引擎。
 * 双方共用三口染缸，按入缸顺序得到容易区分的颜色，先到目标分获胜。
 */
const Indigo = (function () {
  /** 获胜所需分数。 */
  const TARGET = 6;
  /** 三口共用染缸。 */
  const VATS = ['indigo', 'madder', 'weld'];
  /**
   * 全部布色。hex、纹样和名称同时不同，避免只靠相近色相区分。
   * @type {{id:string,name:string,hex:string,pattern:string,points:number}[]}
   */
  const COLORS = [
    { id: 'plain', name: '素白', hex: '#F4F0E6', pattern: 'none', points: 0 },
    { id: 'indigo', name: '靛蓝', hex: '#1E4F9A', pattern: 'vertical', points: 1 },
    { id: 'madder', name: '绛红', hex: '#C43333', pattern: 'horizontal', points: 1 },
    { id: 'weld', name: '缃黄', hex: '#E0B000', pattern: 'dots', points: 1 },
    { id: 'green', name: '翠绿', hex: '#1C8A45', pattern: 'diagonal', points: 2 },
    { id: 'cyan', name: '天青', hex: '#1296A8', pattern: 'waves', points: 2 },
    { id: 'purple', name: '紫棠', hex: '#6A3AA0', pattern: 'cross', points: 2 },
    { id: 'magenta', name: '品红', hex: '#D23286', pattern: 'diamond', points: 2 },
    { id: 'orange', name: '琥珀', hex: '#E07818', pattern: 'chevron', points: 2 },
    { id: 'brick', name: '赭红', hex: '#8A3E28', pattern: 'weave', points: 2 },
    { id: 'muddy', name: '浊褐', hex: '#5C564E', pattern: 'blot', points: 0 },
  ];
  /** 素布或一道色再入一口缸后的结果。键为「当前色:染缸」。 */
  const NEXT = {
    'plain:indigo': 'indigo',
    'plain:madder': 'madder',
    'plain:weld': 'weld',
    'indigo:weld': 'cyan',
    'indigo:madder': 'magenta',
    'madder:indigo': 'purple',
    'madder:weld': 'brick',
    'weld:indigo': 'green',
    'weld:madder': 'orange',
  };

  /**
   * 按编号查找布色。
   * @param {string} id 颜色编号。
   * @returns {{id:string,name:string,hex:string,pattern:string,points:number}} 颜色资料。
   * @throws {Error} 编号不存在时抛出。
   */
  function colorOf(id) {
    const found = COLORS.find((item) => item.id === id);
    if (!found) throw new Error('未知颜色');
    return found;
  }

  /**
   * 创建可复现的伪随机函数。
   * @param {number} seed 种子，任意整数。
   * @returns {function(): number} 返回 0 到 1 之间的小数。
   */
  function rng(seed) {
    let value = seed >>> 0;
    return function next() {
      value += 0x6D2B79F5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * 用指定随机源打乱数组。
   * @param {any[]} list 待打乱数组，会被原地修改。
   * @param {function(): number} random 随机函数。
   * @returns {any[]} 打乱后的同一数组。
   */
  function shuffle(list, random) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  /**
   * 生成一副订单牌。一道色 1 分，两道色 2 分。
   * @param {function(): number} random 随机函数。
   * @returns {{id:string,color:string,points:number}[]} 订单牌堆。
   */
  function buildDeck(random) {
    const deck = [];
    let serial = 1;
    for (const color of COLORS) {
      if (!color.points) continue;
      deck.push({ id: 'o' + serial++, color: color.id, points: color.points });
      deck.push({ id: 'o' + serial++, color: color.id, points: color.points });
    }
    return shuffle(deck, random);
  }

  /**
   * 从牌堆补一张订单。牌堆空时把弃牌洗回。
   * @param {object} state 对局状态。
   * @returns {{id:string,color:string,points:number}} 新订单。
   * @throws {Error} 牌堆和弃牌都空时抛出。
   */
  function drawOrder(state) {
    if (!state.deck.length) {
      if (!state.discard.length) throw new Error('没有可补的订单');
      state.deck = shuffle(state.discard.splice(0), state.random);
    }
    return state.deck.shift();
  }

  /**
   * 开一局。
   * @param {{mode?:string,seed?:number}} [options] mode 为 solo 或 hotseat，seed 为洗牌种子。
   * @returns {object} 对局状态。
   */
  function start(options = {}) {
    const seed = Number.isInteger(options.seed) ? options.seed : Date.now() % 100000;
    const random = rng(seed);
    const state = {
      mode: options.mode === 'hotseat' ? 'hotseat' : 'solo',
      seed,
      random,
      turn: 0,
      scores: [0, 0],
      winner: null,
      players: [
        { color: 'plain', dyes: [], vat: null, stayed: false },
        { color: 'plain', dyes: [], vat: null, stayed: false },
      ],
      vats: { indigo: { occupant: null }, madder: { occupant: null }, weld: { occupant: null } },
      deck: buildDeck(random),
      discard: [],
      market: [],
      log: [],
    };
    for (let i = 0; i < 3; i++) state.market.push(drawOrder(state));
    return state;
  }

  /**
   * 判断当前座位能否执行动作。
   * @param {object} state 对局状态。
   * @param {{type:string,vat?:string,orderId?:string}} action 动作。
   * @returns {boolean} 合法为 true。
   */
  function can(state, action) {
    if (!state || state.winner !== null || !action) return false;
    const player = state.players[state.turn];
    if (action.type === 'dip') {
      if (player.vat || player.color === 'muddy' || player.dyes.length >= 2) return false;
      if (!VATS.includes(action.vat) || state.vats[action.vat].occupant !== null) return false;
      return Boolean(NEXT[player.color + ':' + action.vat]);
    }
    if (action.type === 'lift') return Boolean(player.vat);
    if (action.type === 'stay') return Boolean(player.vat) && !player.stayed;
    if (action.type === 'rinse') return !player.vat && player.color !== 'plain';
    if (action.type === 'submit') {
      if (player.vat || player.color === 'plain' || player.color === 'muddy') return false;
      return state.market.some((order) => order.id === action.orderId && order.color === player.color);
    }
    return false;
  }

  /**
   * 列出当前座位的全部合法动作。
   * @param {object} state 对局状态。
   * @returns {{type:string,vat?:string,orderId?:string}[]} 合法动作。
   */
  function legal(state) {
    const actions = [];
    for (const vat of VATS) if (can(state, { type: 'dip', vat })) actions.push({ type: 'dip', vat });
    if (can(state, { type: 'lift' })) actions.push({ type: 'lift' });
    if (can(state, { type: 'stay' })) actions.push({ type: 'stay' });
    if (can(state, { type: 'rinse' })) actions.push({ type: 'rinse' });
    for (const order of state.market) if (can(state, { type: 'submit', orderId: order.id })) actions.push({ type: 'submit', orderId: order.id });
    return actions;
  }

  /**
   * 结束当前回合并检查胜负。
   * @param {object} state 对局状态。
   * @returns {void}
   */
  function finishTurn(state) {
    if (state.scores[state.turn] >= TARGET) state.winner = state.turn;
    else state.turn = 1 - state.turn;
  }

  /**
   * 执行一个合法动作。
   * @param {object} state 对局状态。
   * @param {{type:string,vat?:string,orderId?:string}} action 动作。
   * @returns {object} 更新后的状态。
   * @throws {Error} 动作不合法或已经分出胜负时抛出。
   */
  function act(state, action) {
    if (!can(state, action)) throw new Error('这一步不合法');
    const seat = state.turn;
    const player = state.players[seat];
    if (action.type === 'dip') {
      player.vat = action.vat;
      player.stayed = false;
      state.vats[action.vat].occupant = seat;
    } else if (action.type === 'stay') {
      player.stayed = true;
    } else if (action.type === 'lift') {
      const vat = player.vat;
      player.color = NEXT[player.color + ':' + vat];
      player.dyes.push(vat);
      player.vat = null;
      player.stayed = false;
      state.vats[vat].occupant = null;
    } else if (action.type === 'rinse') {
      player.color = 'plain';
      player.dyes = [];
    } else if (action.type === 'submit') {
      const index = state.market.findIndex((order) => order.id === action.orderId);
      const order = state.market[index];
      state.scores[seat] += order.points;
      state.discard.push(order);
      state.market[index] = drawOrder(state);
      player.color = 'plain';
      player.dyes = [];
    }
    state.log.push({ seat, action: { ...action }, color: player.color, scores: state.scores.slice() });
    finishTurn(state);
    return state;
  }

  /**
   * 找出从当前布色做到目标色的下一步染缸。
   * @param {string} color 当前颜色。
   * @param {string} target 目标颜色。
   * @returns {string|null} 下一缸编号；无法到达时返回 null。
   */
  function nextVatToward(color, target) {
    if (color === target) return null;
    for (const vat of VATS) {
      const mid = NEXT[color + ':' + vat];
      if (!mid) continue;
      if (mid === target) return vat;
      for (const vat2 of VATS) if (NEXT[mid + ':' + vat2] === target) return vat;
    }
    return null;
  }

  /**
   * 为当前座位选择一步。优先交高分订单，其次推进订单，必要时驻缸或漂洗。
   * @param {object} state 对局状态。
   * @returns {{type:string,vat?:string,orderId?:string}} 合法动作。
   * @throws {Error} 没有任何合法动作时抛出。
   */
  function bot(state) {
    const actions = legal(state);
    if (!actions.length) throw new Error('没有合法动作');
    const submits = actions.filter((item) => item.type === 'submit');
    if (submits.length) {
      submits.sort((a, b) => {
        const left = state.market.find((order) => order.id === a.orderId);
        const right = state.market.find((order) => order.id === b.orderId);
        return right.points - left.points;
      });
      return submits[0];
    }
    const player = state.players[state.turn];
    const foe = state.players[1 - state.turn];
    if (player.vat) {
      const foeWants = foe.vat ? null : nextVatToward(foe.color, state.market[0].color);
      if (!player.stayed && foeWants === player.vat) return { type: 'stay' };
      return { type: 'lift' };
    }
    if (player.color === 'muddy') return { type: 'rinse' };
    const ranked = state.market.slice().sort((a, b) => b.points - a.points);
    for (const order of ranked) {
      const vat = nextVatToward(player.color, order.color);
      if (vat && can(state, { type: 'dip', vat })) return { type: 'dip', vat };
    }
    const dip = actions.find((item) => item.type === 'dip');
    if (dip) return dip;
    if (can(state, { type: 'rinse' })) return { type: 'rinse' };
    return actions[0];
  }

  return { TARGET, VATS, COLORS, NEXT, colorOf, start, can, legal, act, bot };
})();

if (typeof module !== 'undefined') module.exports = Indigo;
