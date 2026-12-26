'use strict';

/**
 * 青靛坊规则引擎。
 * 双方共用三口染缸。出缸后须先晾布，错误入缸会把布染成浊褐。先到目标分获胜。
 */
const Indigo = (function () {
  /** 获胜所需分数。 */
  const TARGET = 9;
  /** 三口共用染缸。 */
  const VATS = ['indigo', 'madder', 'weld'];
  /** 染缸的中文名。 */
  const VAT_NAMES = { indigo: '靛缸', madder: '茜缸', weld: '黄缸' };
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
  /** 素布或一道色再入一口缸后的结果。键为「当前色:染缸」。没有记录的组合会染成浊褐。 */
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
  /** 每种可交单颜色对应的入缸顺序。 */
  const RECIPES = {
    indigo: ['indigo'],
    madder: ['madder'],
    weld: ['weld'],
    cyan: ['indigo', 'weld'],
    magenta: ['indigo', 'madder'],
    purple: ['madder', 'indigo'],
    brick: ['madder', 'weld'],
    green: ['weld', 'indigo'],
    orange: ['weld', 'madder'],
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
   * 返回目标色的入缸顺序。
   * @param {string} color 颜色编号。
   * @returns {string[]} 染缸编号列表；素白或浊褐返回空数组。
   */
  function recipeOf(color) {
    return (RECIPES[color] || []).slice();
  }

  /**
   * 把入缸顺序写成可读工序。
   * @param {string[]} steps 染缸编号列表，长度 0 到 2。
   * @returns {string} 例如「黄缸 → 靛缸」。空列表返回「无需再染」。
   */
  function recipeText(steps) {
    if (!steps || !steps.length) return '无需再染';
    return steps.map((vat) => VAT_NAMES[vat] || vat).join(' → ');
  }

  /**
   * 计算当前布再入一口缸后的颜色。
   * @param {string} color 当前颜色编号。
   * @param {string[]} dyes 已经完成的入缸记录，长度 0 到 2。
   * @param {string} vat 即将进入的染缸编号。
   * @returns {string|null} 结果颜色；布已是浊褐或染缸无效时返回 null。
   */
  function resultOf(color, dyes, vat) {
    if (color === 'muddy' || !VATS.includes(vat)) return null;
    if ((dyes || []).length >= 2) return 'muddy';
    return NEXT[color + ':' + vat] || 'muddy';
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
   * 生成一张带工序的订单。
   * @param {string} id 订单编号。
   * @param {string} color 目标颜色编号。
   * @returns {{id:string,color:string,points:number,steps:string[]}} 订单。
   * @throws {Error} 颜色没有对应工序时抛出。
   */
  function makeOrder(id, color) {
    const info = colorOf(color);
    if (!info.points) throw new Error('这张订单没有可交的颜色');
    return { id: id, color: color, points: info.points, steps: recipeOf(color) };
  }

  /**
   * 生成一副订单牌。一道色 1 分，两道色 2 分。
   * @param {function(): number} random 随机函数。
   * @returns {{id:string,color:string,points:number,steps:string[]}[]} 订单牌堆。
   */
  function buildDeck(random) {
    const deck = [];
    let serial = 1;
    for (const color of COLORS) {
      if (!color.points) continue;
      deck.push(makeOrder('o' + serial++, color.id));
      deck.push(makeOrder('o' + serial++, color.id));
    }
    return shuffle(deck, random);
  }

  /**
   * 从同一副牌中补单，尽量避免同色或三单都要抢同一口起始缸。
   * @param {object} state 对局状态。
   * @param {number} [slot] 正在补单的位置，开局时向后追加。
   * @returns {{id:string,color:string,points:number,steps:string[]}} 新订单。
   * @throws {Error} 牌堆和弃牌都空时抛出。
   */
  function drawOrder(state, slot = state.market.length) {
    if (!state.deck.length) {
      if (!state.discard.length) throw new Error('没有可补的订单');
      state.deck = shuffle(state.discard.splice(0), state.random);
    }
    const remaining = state.market.filter((_, i) => i !== slot);
    const singleStart = remaining.length === 2 && remaining[0].steps[0] === remaining[1].steps[0];
    const usable = order => !singleStart || order.steps[0] !== remaining[0].steps[0];
    let index = state.deck.findIndex(order => usable(order) && !remaining.some(o => o.color === order.color));
    if (index < 0) index = state.deck.findIndex(usable);
    return state.deck.splice(Math.max(0, index), 1)[0];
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
        { color: 'plain', dyes: [], vat: null, stayed: false, wet: false },
        { color: 'plain', dyes: [], vat: null, stayed: false, wet: false },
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
   * 说明当前座位为什么不能执行该动作。
   * @param {object} state 对局状态。
   * @param {{type:string,vat?:string,orderId?:string}} action 动作。
   * @returns {string} 不能执行时的中文原因；可以执行时返回空字符串。
   */
  function why(state, action) {
    if (!state || !action) return '没有可执行的动作';
    if (state.winner !== null) return '本局已经结束';
    const player = state.players[state.turn];
    if (action.type === 'dip') {
      if (player.vat) return '布还在缸里，先出缸';
      if (player.wet) return '布还湿着，先晾布';
      if (player.color === 'muddy') return '浊褐布只能先漂洗';
      if (!VATS.includes(action.vat)) return '没有这口缸';
      if (state.vats[action.vat].occupant !== null) return VAT_NAMES[action.vat] + '里已有布';
      return '';
    }
    if (action.type === 'lift') return player.vat ? '' : '布不在缸里';
    if (action.type === 'stay') {
      if (!player.vat) return '布不在缸里，不能驻缸';
      if (player.stayed) return '这次入缸已经驻过一次';
      return '';
    }
    if (action.type === 'dry') {
      if (player.vat) return '布还在缸里，不能晾布';
      if (player.color === 'muddy') return '浊褐布只能漂洗';
      if (!player.wet) return '布已经干了';
      return '';
    }
    if (action.type === 'rinse') {
      if (player.vat) return '布还在缸里，不能漂洗';
      if (player.color === 'plain') return '素布不用漂洗';
      return '';
    }
    if (action.type === 'submit') {
      if (player.vat) return '布还在缸里，不能交单';
      if (player.wet) return '布还湿着，先晾布再交单';
      if (player.color === 'plain') return '素布不能交单';
      if (player.color === 'muddy') return '浊褐布不能交单';
      const order = state.market.find((item) => item.id === action.orderId);
      if (!order) return '台面上没有这张订单';
      if (order.color !== player.color) return '布色和这张订单不一致';
      return '';
    }
    return '未知动作';
  }

  /**
   * 判断当前座位能否执行动作。
   * @param {object} state 对局状态。
   * @param {{type:string,vat?:string,orderId?:string}} action 动作。
   * @returns {boolean} 合法为 true。
   */
  function can(state, action) {
    return why(state, action) === '';
  }

  // 缸上的预告和点缸动作共用同一次判断。点别的缸不会把自己的布捞出。
  function vatChoice(state, vat) {
    const player = state.players[state.turn];
    const action = player.vat === vat ? { type: 'lift' } : { type: 'dip', vat };
    const reason = why(state, action);
    return { action, reason, color: reason ? null : resultOf(player.color, player.dyes, vat) };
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
    if (can(state, { type: 'dry' })) actions.push({ type: 'dry' });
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
    const reason = why(state, action);
    if (reason) throw new Error(reason);
    const seat = state.turn;
    const player = state.players[seat];
    const before = player.color;
    const vat = player.vat || action.vat;
    const score = state.scores[seat];
    if (action.type === 'dip') {
      player.vat = action.vat;
      player.stayed = false;
      state.vats[action.vat].occupant = seat;
    } else if (action.type === 'stay') {
      player.stayed = true;
    } else if (action.type === 'lift') {
      const vat = player.vat;
      player.color = resultOf(player.color, player.dyes, vat);
      player.dyes.push(vat);
      player.vat = null;
      player.stayed = false;
      player.wet = true;
      state.vats[vat].occupant = null;
    } else if (action.type === 'dry') {
      player.wet = false;
    } else if (action.type === 'rinse') {
      player.color = 'plain';
      player.dyes = [];
      player.wet = false;
    } else if (action.type === 'submit') {
      const index = state.market.findIndex((order) => order.id === action.orderId);
      const order = state.market[index];
      state.scores[seat] += order.points;
      state.discard.push(order);
      state.market[index] = drawOrder(state, index);
      player.color = 'plain';
      player.dyes = [];
      player.wet = false;
    }
    state.log.push({ seat, action: { ...action }, before, vat, color: player.color,
      points: state.scores[seat] - score, scores: state.scores.slice() });
    finishTurn(state);
    return state;
  }

  /**
   * 找出从当前布色做到目标色的下一步染缸。
   * @param {string} color 当前颜色。
   * @param {string[]} dyes 已经完成的入缸记录。
   * @param {string} target 目标颜色。
   * @returns {string|null} 下一缸编号；已经到达或无法安全到达时返回 null。
   */
  function nextVatToward(color, dyes, target) {
    if (color === target || color === 'muddy') return null;
    const steps = recipeOf(target);
    const done = dyes || [];
    if (done.length > steps.length) return null;
    for (let i = 0; i < done.length; i++) if (done[i] !== steps[i]) return null;
    return steps[done.length] || null;
  }

  /**
   * 判断这块布还能不能走向某张订单。
   * @param {object} player 玩家状态。
   * @param {{color:string,steps?:string[]}} order 订单。
   * @returns {boolean} 还能安全完成时返回 true。
   */
  function canReach(player, order) {
    if (!player || !order) return false;
    if (player.color === order.color) return true;
    if (player.color === 'muddy') return false;
    return Boolean(nextVatToward(player.color, player.dyes, order.color));
  }

  /**
   * 估计一方还要几步才能交某张订单。步数越少越接近。
   * @param {object} player 玩家状态。
   * @param {{color:string}} order 订单。
   * @returns {number} 估计步数；走不到时返回 99。
   */
  function stepsLeft(player, order) {
    if (!canReach(player, order)) return 99;
    const recipe = recipeOf(order.color);
    if (player.vat && recipe[player.dyes.length] !== player.vat) return 99;
    // 每道工序都是入缸、出缸、晾布，已经入缸时少一步，另算交单。
    const remain = recipe.length - player.dyes.length;
    return remain * 3 + 1 + Number(player.wet) - Number(Boolean(player.vat));
  }

  /**
   * 给当前座位写一句下一步提示。
   * @param {object} state 对局状态。
   * @param {number} [seat] 座位号，默认当前回合座位。只能是 0 或 1。
   * @param {string} [orderId] 玩家标记的订单，不锁定订单或消耗回合。
   * @returns {string} 中文提示。
   */
  function advice(state, seat, orderId) {
    if (!state) return '';
    if (state.winner !== null) return '本局已经结束。';
    const index = seat === 0 || seat === 1 ? seat : state.turn;
    const player = state.players[index];
    if (player.vat) {
      const preview = colorOf(resultOf(player.color, player.dyes, player.vat)).name;
      return '点' + VAT_NAMES[player.vat] + '出缸得' + preview + (player.stayed ? '，已驻过缸。' : '，也可驻缸一回合。');
    }
    if (player.color === 'muddy') return '布已染成浊褐，直接漂洗就能恢复素白。';
    const target = state.market.find(o => o.id === orderId);
    const ready = state.market.find(o => o.color === player.color);
    const name = order => colorOf(order.color).name;
    if (target && !canReach(player, target)) {
      return '要做「' + name(target) + '」需先漂洗，也可以换单。';
    }
    if (!state.market.some(o => canReach(player, o))) return '布色与订单都不符，漂洗后再选一单。';
    if (player.wet) {
      if (ready && (!target || target.color === ready.color)) return '先晾布，下一手就能交「' + name(ready) + '」。';
      return '先晾布，再继续染色。';
    }
    if (ready && (!target || target.color === ready.color)) {
      return '点「' + name(ready) + '」交单，得 ' + ready.points + ' 分。';
    }
    const ranked = state.market.slice().sort((a,b) => Number(b === target) - Number(a === target) || b.points - a.points);
    let blocked = '';
    for (const order of ranked) {
      const vat = nextVatToward(player.color, player.dyes, order.color);
      if (!vat) continue;
      if (state.vats[vat].occupant !== null) {
        if (order === target) blocked = VAT_NAMES[vat] + '被占，';
        continue;
      }
      const preview = colorOf(resultOf(player.color, player.dyes, vat)).name;
      return blocked + '做「' + name(order) + '」可入' + VAT_NAMES[vat] + '，染出' + preview + '。';
    }
    if (ready) return '下一缸被占，可先交「' + name(ready) + '」。';
    return player.color === 'plain' ? '订单首缸被占，点其他空缸先备色。' : '下一缸被占，可以先漂洗改做其他单。';
  }

  /**
   * 为当前座位选择一步。先晾湿布，再交高分订单，并避免把布染浊。
   * @param {object} state 对局状态。
   * @returns {{type:string,vat?:string,orderId?:string}} 合法动作。
   * @throws {Error} 没有任何合法动作时抛出。
   */
  function bot(state) {
    const actions = legal(state);
    if (!actions.length) throw new Error('没有合法动作');
    const player = state.players[state.turn];
    const foe = state.players[1 - state.turn];
    if (can(state, { type: 'dry' })) return { type: 'dry' };
    const submits = actions.filter((item) => item.type === 'submit');
    if (submits.length) {
      submits.sort((a, b) => {
        const left = state.market.find((order) => order.id === a.orderId);
        const right = state.market.find((order) => order.id === b.orderId);
        return right.points - left.points;
      });
      return submits[0];
    }
    if (player.vat) {
      const foeWants = !foe.vat && state.market.some((order) => nextVatToward(foe.color, foe.dyes, order.color) === player.vat);
      if (!player.stayed && foeWants) return { type: 'stay' };
      return { type: 'lift' };
    }
    if (player.color === 'muddy') return { type: 'rinse' };
    if (player.color !== 'plain' && !state.market.some((order) => canReach(player, order))) return { type: 'rinse' };
    const ranked = state.market.slice().sort((a, b) => {
      const threat = stepsLeft(foe, a) - stepsLeft(foe, b);
      const mine = stepsLeft(player, a) - stepsLeft(player, b);
      if (mine !== 0) return mine;
      if (b.points !== a.points) return b.points - a.points;
      return threat;
    });
    for (const order of ranked) {
      const vat = nextVatToward(player.color, player.dyes, order.color);
      if (vat && can(state, { type: 'dip', vat }) && resultOf(player.color, player.dyes, vat) !== 'muddy') {
        return { type: 'dip', vat };
      }
    }
    const safe = actions.find((item) => item.type === 'dip' && resultOf(player.color, player.dyes, item.vat) !== 'muddy');
    if (safe) return safe;
    if (can(state, { type: 'rinse' })) return { type: 'rinse' };
    return actions[0];
  }

  return {
    TARGET, VATS, VAT_NAMES, COLORS, NEXT, RECIPES,
    colorOf, recipeOf, recipeText, resultOf,
    start, can, why, legal, act, advice, bot, vatChoice,
  };
})();

if (typeof module !== 'undefined') module.exports = Indigo;
