'use strict';

/**
 * 青靛坊染坊走动与工位判定。
 * 师傅在地板上移动，走近染缸、晾架、漂盆或柜台后才能交互。
 */
const Yard = (function () {
  const engine = typeof Indigo !== 'undefined' ? Indigo : require('./engine.js');

  /** 可走动的地板范围，坐标是染坊画面的百分比。 */
  const FLOOR = { minX: 8, maxX: 92, minY: 66, maxY: 92 };
  /** 走近工位后才能交互的距离，单位与地板坐标相同。 */
  const REACH = 8;
  /** 染缸要走到缸边才能操作，距离比其他工位更近。 */
  const VAT_REACH = 4.6;
  /** 每秒移动的百分比距离。 */
  const SPEED = 32;
  /** 师傅身体半径，单位米，用来从障碍物外推。范围应大于 0。 */
  const BODY = 0.38;
  /** 开局时两位师傅的落脚点。 */
  const HOMES = [{ x: 36, y: 88 }, { x: 66, y: 88 }];
  /**
   * 各工位的站立点。师傅要走到这里附近才能操作。
   * @type {{id:string,kind:string,vat?:string,x:number,y:number,name:string}[]}
   */
  const STATIONS = [
    { id: 'rinse', kind: 'rinse', x: 28, y: 86, name: '漂盆', lookX: 16, lookY: 82 },
    { id: 'indigo', kind: 'vat', vat: 'indigo', x: 35, y: 81, name: '靛缸', lookX: 35, lookY: 70.5 },
    { id: 'madder', kind: 'vat', vat: 'madder', x: 50, y: 81, name: '茜缸', lookX: 50, lookY: 70.5 },
    { id: 'weld', kind: 'vat', vat: 'weld', x: 65, y: 81, name: '黄缸', lookX: 65, lookY: 70.5 },
    { id: 'dry', kind: 'dry', x: 71, y: 82, name: '晾架', lookX: 74, lookY: 66 },
    { id: 'counter', kind: 'counter', x: 80, y: 88, name: '柜台', lookX: 84, lookY: 78 },
  ];
  /**
   * 场景障碍。圆用半径，盒子用半宽半深，单位都是米。
   * @type {{kind:string,x:number,z:number,r?:number,hx?:number,hz?:number}[]}
   */
  const SOLIDS = [
    { kind: 'circle', x: -2.1, z: -1.35, r: 0.74 },
    { kind: 'circle', x: 0.0, z: -1.35, r: 0.74 },
    { kind: 'circle', x: 2.1, z: -1.35, r: 0.74 },
    { kind: 'circle', x: -4.7, z: 0.55, r: 0.86 },
    { kind: 'circle', x: -3.5, z: -0.15, r: 0.28 },
    { kind: 'box', x: 4.7, z: 0.05, hx: 1.28, hz: 0.72 },
  ];
  /** 兼容旧测试：染缸占地仍按百分比椭圆给出。 */
  const BLOCKS = [
    { x: 35, y: 70.5, rx: 8.0, ry: 7.0 },
    { x: 50, y: 70.5, rx: 8.0, ry: 7.0 },
    { x: 65, y: 70.5, rx: 8.0, ry: 7.0 },
  ];

  /**
   * 把染坊百分比坐标换成三维地面坐标。
   * @param {{x:number,y:number}} point 画面百分比。
   * @returns {{x:number,z:number}} 地面坐标，单位米。
   */
  function toWorld(point) {
    return {
      x: (point.x - 50) * 0.14,
      z: -0.15 + (point.y - 78) * 0.16,
    };
  }

  /**
   * 把三维地面坐标换回染坊百分比。
   * @param {number} x 地面横坐标，单位米。
   * @param {number} z 地面纵坐标，单位米。
   * @returns {{x:number,y:number}} 百分比坐标。
   */
  function toYard(x, z) {
    return {
      x: x / 0.14 + 50,
      y: (z + 0.15) / 0.16 + 78,
    };
  }

  /**
   * 把点限制在地板矩形内。
   * @param {{x:number,y:number}} point 目标点。
   * @returns {{x:number,y:number}} 限制后的点。
   */
  function clampFloor(point) {
    return {
      x: Math.min(FLOOR.maxX, Math.max(FLOOR.minX, point.x)),
      y: Math.min(FLOOR.maxY, Math.max(FLOOR.minY, point.y)),
    };
  }

  /**
   * 把一个地面点从全部障碍里推出来。
   * @param {{x:number,z:number}} point 地面坐标，单位米。
   * @returns {{x:number,z:number}} 推开后的点。
   */
  function pushOut(point) {
    let next = { x: point.x, z: point.z };
    for (const solid of SOLIDS) {
      if (solid.kind === 'circle') {
        const dx = next.x - solid.x;
        const dz = next.z - solid.z;
        const min = solid.r + BODY;
        const dist = Math.hypot(dx, dz);
        if (dist >= min) continue;
        if (dist < 0.001) {
          next = { x: solid.x, z: solid.z + min };
          continue;
        }
        const scale = min / dist;
        next = { x: solid.x + dx * scale, z: solid.z + dz * scale };
        continue;
      }
      const hx = solid.hx + BODY;
      const hz = solid.hz + BODY;
      const dx = next.x - solid.x;
      const dz = next.z - solid.z;
      if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) continue;
      const ox = hx - Math.abs(dx);
      const oz = hz - Math.abs(dz);
      if (ox < oz) next = { x: solid.x + (dx >= 0 ? hx : -hx), z: next.z };
      else next = { x: next.x, z: solid.z + (dz >= 0 ? hz : -hz) };
    }
    return next;
  }

  /**
   * 把坐标限制在地板范围内，并挡在染缸、漂盆和柜台外面。
   * @param {{x:number,y:number}} point 目标点。x、y 为画面百分比。
   * @returns {{x:number,y:number}} 限制后的点。
   */
  function clamp(point) {
    let next = clampFloor(point);
    for (let index = 0; index < 4; index += 1) {
      const world = pushOut(toWorld(next));
      next = clampFloor(toYard(world.x, world.z));
    }
    return next;
  }

  /**
   * 由位移算出朝向。画面向上对应背对镜头。
   * @param {number} dx 横向位移，向右为正。
   * @param {number} dy 纵向位移，向下为正。
   * @returns {number} 朝向弧度，范围 -π 到 π。
   */
  function headingOf(dx, dy) {
    if (!dx && !dy) return 0;
    return Math.atan2(dx, dy);
  }

  /**
   * 计算两点距离。
   * @param {{x:number,y:number}} a 起点。
   * @param {{x:number,y:number}} b 终点。
   * @returns {number} 欧氏距离。
   */
  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  /**
   * 按编号查找工位。
   * @param {string} id 工位编号。
   * @returns {{id:string,kind:string,vat?:string,x:number,y:number,name:string}} 工位。
   * @throws {Error} 编号不存在时抛出。
   */
  function station(id) {
    const found = STATIONS.find((item) => item.id === id);
    if (!found) throw new Error('没有这个工位');
    return {
      id: found.id,
      kind: found.kind,
      vat: found.vat,
      x: found.x,
      y: found.y,
      name: found.name,
      lookX: found.lookX,
      lookY: found.lookY,
    };
  }

  /**
   * 返回某个工位允许交互的距离。
   * @param {{kind:string}} item 工位。kind 为 vat 时使用更近的缸边距离。
   * @returns {number} 可交互距离，单位与地板坐标相同。
   */
  function reachOf(item) {
    return item && item.kind === 'vat' ? VAT_REACH : REACH;
  }

  /**
   * 找出离落脚点最近、且已经走近的工位。
   * @param {{x:number,y:number}} point 师傅落脚点。
   * @returns {{id:string,kind:string,vat?:string,x:number,y:number,name:string}|null} 可交互工位；太远时返回 null。
   */
  function nearest(point) {
    let best = null;
    let bestDist = Infinity;
    for (const item of STATIONS) {
      const dist = distance(point, item);
      if (dist <= reachOf(item) && dist < bestDist) {
        best = item;
        bestDist = dist;
      }
    }
    return best ? station(best.id) : null;
  }

  /**
   * 按方向推进一小步，并限制在地板内。
   * @param {{x:number,y:number}} point 当前落脚点。
   * @param {number} dx 横向方向，范围约 -1 到 1。
   * @param {number} dy 纵向方向，范围约 -1 到 1。
   * @param {number} dt 经过的秒数，应为非负数。
   * @returns {{x:number,y:number,face:number,heading:number,moved:boolean}} 新位置、朝向和是否移动。face 为 1 朝右，-1 朝左；heading 为行进朝向弧度。
   */
  function step(point, dx, dy, dt) {
    const length = Math.hypot(dx, dy);
    const heading = headingOf(dx, dy);
    if (!length || dt <= 0) return { x: point.x, y: point.y, face: dx < 0 ? -1 : 1, heading: heading, moved: false };
    const next = clamp({
      x: point.x + (dx / length) * SPEED * dt,
      y: point.y + (dy / length) * SPEED * dt,
    });
    return {
      x: next.x,
      y: next.y,
      face: dx < 0 ? -1 : dx > 0 ? 1 : 0,
      heading: heading,
      moved: next.x !== point.x || next.y !== point.y,
    };
  }

  /**
   * 朝目标点走一小步。
   * @param {{x:number,y:number}} point 当前落脚点。
   * @param {{x:number,y:number}} target 目标点。
   * @param {number} dt 经过的秒数，应为非负数。
   * @returns {{x:number,y:number,face:number,heading:number,moved:boolean,arrived:boolean}} 新位置。到达目标附近时 arrived 为 true。
   */
  function toward(point, target, dt) {
    const goal = clamp(target);
    const dx = goal.x - point.x;
    const dy = goal.y - point.y;
    if (Math.hypot(dx, dy) <= 1.2) {
      return { x: goal.x, y: goal.y, face: dx < 0 ? -1 : 1, heading: headingOf(dx, dy), moved: false, arrived: true };
    }
    const next = step(point, dx, dy, dt);
    return { ...next, arrived: Math.hypot(goal.x - next.x, goal.y - next.y) <= 1.2 };
  }

  /**
   * 在柜台选出要交的订单。优先交与当前布色相同的订单。
   * @param {object} state 对局状态。
   * @returns {string} 订单编号。台面为空时返回空字符串。
   */
  function orderAtCounter(state) {
    const player = state.players[state.turn];
    const match = state.market.find((order) => order.color === player.color);
    if (match) return match.id;
    return state.market[0] ? state.market[0].id : '';
  }

  /**
   * 根据站位决定交互动作。远离工位、或规则不允许时只返回原因。
   * @param {object} state 对局状态。
   * @param {{x:number,y:number}} point 当前回合师傅的落脚点。
   * @param {{stay?:boolean,orderId?:string}} [options] stay 为 true 时表示驻缸；orderId 为柜台前指定要交的订单。
   * @returns {{action:{type:string,vat?:string,orderId?:string}|null,reason:string,station:object|null}} 可执行动作或中文原因。
   */
  function interact(state, point, options = {}) {
    if (!state) return { action: null, reason: '没有对局', station: null };
    const here = nearest(point);
    if (options.stay) {
      const player = state.players[state.turn];
      if (!player.vat) return { action: null, reason: '布不在缸里，不能驻缸', station: here };
      const vatSpot = station(player.vat);
      if (distance(point, vatSpot) > VAT_REACH) return { action: null, reason: '先走到自己的缸边再驻缸', station: here };
      const action = { type: 'stay' };
      const reason = engine.why(state, action);
      return reason ? { action: null, reason, station: vatSpot } : { action, reason: '', station: vatSpot };
    }
    if (!here) return { action: null, reason: '走近染缸、晾架、漂盆或柜台后再操作', station: null };
    const player = state.players[state.turn];
    let action = null;
    if (here.kind === 'vat') {
      if (player.vat && player.vat !== here.vat) {
        return { action: null, reason: '布还在' + engine.VAT_NAMES[player.vat] + '，先回到那口缸', station: here };
      }
      action = player.vat === here.vat ? { type: 'lift' } : { type: 'dip', vat: here.vat };
    } else if (here.kind === 'dry') action = { type: 'dry' };
    else if (here.kind === 'rinse') action = { type: 'rinse' };
    else if (here.kind === 'counter') {
      const orderId = options.orderId || orderAtCounter(state);
      if (!orderId) return { action: null, reason: '台面上没有订单', station: here };
      action = { type: 'submit', orderId };
    }
    const reason = engine.why(state, action);
    return reason ? { action: null, reason, station: here } : { action, reason: '', station: here };
  }

  /**
   * 给当前站位写一句短提示，供状态栏显示。
   * @param {object} state 对局状态。
   * @param {{x:number,y:number}} point 当前师傅落脚点。
   * @returns {string} 中文短提示。
   */
  function prompt(state, point) {
    const { station: here, reason } = interact(state, point);
    if (!here) return '';
    if (reason) return reason;
    const player = state.players[state.turn];
    if (here.kind === 'vat') {
      if (player.vat === here.vat) return player.stayed ? '空格出缸' : '空格出缸，Q 驻缸';
      const preview = engine.resultOf(player.color, player.dyes, here.vat);
      const name = preview ? engine.colorOf(preview).name : '';
      return '空格入' + here.name + (name ? '，会得到' + name : '');
    }
    if (here.kind === 'dry') return '空格晾布';
    if (here.kind === 'rinse') return '空格漂洗';
    return '空格交单';
  }

  /**
   * 按电脑选出的动作，找出它要走到的工位。
   * @param {{type:string,vat?:string}} action 规则动作。
   * @param {object} state 对局状态。
   * @returns {{id:string,kind:string,vat?:string,x:number,y:number,name:string}} 目标工位。
   */
  function stationForAction(action, state) {
    if (action.type === 'dip') return station(action.vat);
    if (action.type === 'lift' || action.type === 'stay') return station(state.players[state.turn].vat);
    if (action.type === 'dry') return station('dry');
    if (action.type === 'rinse') return station('rinse');
    return station('counter');
  }

  return {
    FLOOR, REACH, VAT_REACH, SPEED, HOMES, STATIONS, BLOCKS, BODY, SOLIDS,
    toWorld, toYard, clamp, headingOf, distance, station, reachOf, nearest, step, toward, interact, prompt, stationForAction,
  };
})();

if (typeof module !== 'undefined') module.exports = Yard;
