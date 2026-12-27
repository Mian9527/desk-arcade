'use strict';

/**
 * 青靛坊界面。
 * 玩家控制师傅在染坊里走动，走近染缸和其他工位后交互。
 */
(function () {
  const home = document.getElementById('home');
  const play = document.getElementById('play');
  const hud = document.getElementById('hud');
  const studio = document.getElementById('studio');
  const guide = document.getElementById('guide');
  const soundButton = document.getElementById('sound');
  let mode = 'solo';
  let state = null;
  let soundOn = true;
  let note = '';
  let busy = false;
  let built = false;
  let lastFrame = 0;
  let walkClock = 0;
  let goal = null;
  let pendingAct = false;
  let botGoal = null;
  let botAction = null;
  let pendingOrder = '';
  let scene = null;
  let sceneReady = null;
  const keys = new Set();
  const pose = [
    { x: Yard.HOMES[0].x, y: Yard.HOMES[0].y, face: 1, heading: Math.PI / 2, walking: false, pace: 0 },
    { x: Yard.HOMES[1].x, y: Yard.HOMES[1].y, face: -1, heading: -Math.PI / 2, walking: false, pace: 0 },
  ];
  const motion = [
    { vx: 0, vy: 0 },
    { vx: 0, vy: 0 },
  ];
  const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  const INTERACT_KEYS = new Set(['Space', 'KeyE', 'Enter']);

  /**
   * 判断颜色是否需要浅色文字。
   * @param {string} hex 六位色值。
   * @returns {boolean} 深色底返回 true。
   */
  function isDark(hex) {
    const value = hex.replace('#', '');
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 150;
  }

  /**
   * 当前是否轮到电脑。
   * @returns {boolean} 单机且轮到乙方时返回 true。
   */
  function botTurn() {
    return Boolean(state && state.mode === 'solo' && state.winner === null && state.turn === 1);
  }

  /**
   * 玩家现在能否控制当前师傅。
   * @returns {boolean} 可以走动和交互时返回 true。
   */
  function canControl() {
    return Boolean(state && !play.hidden && !guide.open && state.winner === null && !busy && !botTurn());
  }

  /**
   * 生成一块带纹样的布。
   * @param {string} colorId 颜色编号。
   * @param {string} label 无障碍名称。
   * @returns {string} 布块 HTML。
   */
  function clothHtml(colorId, label) {
    const color = Indigo.colorOf(colorId);
    const tone = isDark(color.hex) ? ' light' : '';
    const pattern = color.pattern === 'none' ? '' : ' pattern-' + color.pattern;
    return '<span class="cloth' + tone + pattern + '" style="background-color:' + color.hex + '" aria-hidden="true"></span><span class="sr">' + label + '</span>';
  }

  /**
   * 读取当前按下的移动方向。
   * @returns {{dx:number,dy:number}} 方向分量，范围 -1 到 1。
   */
  function moveAxis() {
    let dx = 0;
    let dy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    return { dx, dy };
  }

  /**
   * 把师傅的画面位置写回场景。
   * @param {number} seat 座位号，只能是 0 或 1。
   * @returns {void}
   */
  function paintWorker(seat) {
    if (!scene) return;
    scene.placeWorker(seat, pose[seat]);
  }

  /**
   * 让当前速度靠近目标速度，起步和停步都会缓一下。
   * @param {number} current 当前速度，单位为每秒百分比。
   * @param {number} target 目标速度，单位为每秒百分比。
   * @param {number} dt 本帧秒数，应为非负数。
   * @param {number} rate 靠近速度，应大于 0。
   * @returns {number} 更新后的速度。
   */
  function approachSpeed(current, target, dt, rate) {
    const blend = 1 - Math.exp(-rate * Math.max(0, dt));
    return current + (target - current) * blend;
  }

  /**
   * 站住时让师傅面向附近工位。
   * @param {number} seat 座位号，只能是 0 或 1。
   * @returns {void}
   */
  function faceNearby(seat) {
    const here = Yard.nearest(pose[seat]);
    if (!here) return;
    const dx = here.lookX - pose[seat].x;
    const dy = here.lookY - pose[seat].y;
    if (!dx && !dy) return;
    pose[seat].heading = Yard.headingOf(dx, dy);
    pose[seat].face = dx < 0 ? -1 : dx > 0 ? 1 : 0;
  }

  /**
   * 按期望方向推动一名师傅，并更新朝向和步态。
   * @param {number} seat 座位号，只能是 0 或 1。
   * @param {number} wishX 期望横向，范围约 -1 到 1。
   * @param {number} wishY 期望纵向，范围约 -1 到 1。
   * @param {number} dt 本帧秒数，应为非负数。
   * @returns {boolean} 这一帧仍在移动时返回 true。
   */
  function drive(seat, wishX, wishY, dt) {
    const body = motion[seat];
    const length = Math.hypot(wishX, wishY);
    const targetX = length ? (wishX / length) * Yard.SPEED : 0;
    const targetY = length ? (wishY / length) * Yard.SPEED : 0;
    const rate = length ? 7.5 : 9;
    body.vx = approachSpeed(body.vx, targetX, dt, rate);
    body.vy = approachSpeed(body.vy, targetY, dt, rate);
    const speed = Math.hypot(body.vx, body.vy);
    if (!length && speed < 0.6) {
      body.vx = 0;
      body.vy = 0;
    }
    const before = pose[seat];
    const next = Yard.clamp({
      x: before.x + body.vx * dt,
      y: before.y + body.vy * dt,
    });
    if (next.x === before.x) body.vx = 0;
    if (next.y === before.y) body.vy = 0;
    pose[seat].x = next.x;
    pose[seat].y = next.y;
    const moving = Math.hypot(body.vx, body.vy) > 1.1;
    pose[seat].walking = moving;
    pose[seat].pace = Math.min(1, Math.hypot(body.vx, body.vy) / Yard.SPEED);
    if (moving) {
      pose[seat].heading = Yard.headingOf(body.vx, body.vy);
      pose[seat].face = body.vx < -0.4 ? -1 : body.vx > 0.4 ? 1 : 0;
    } else {
      faceNearby(seat);
    }
    return moving;
  }

  /**
   * 清掉一名师傅的走动速度。
   * @param {number} seat 座位号，只能是 0 或 1。
   * @returns {void}
   */
  function stopMotion(seat) {
    motion[seat].vx = 0;
    motion[seat].vy = 0;
    pose[seat].walking = false;
    pose[seat].pace = 0;
  }

  // 到位时消除惯性，确保本帧只在指定工位结算一次。
  function walkTo(seat, target, dt) {
    const worker = pose[seat];
    if (Yard.distance(worker, target) > 1.2) {
      drive(seat, target.x - worker.x, target.y - worker.y, dt);
      return false;
    }
    worker.x = target.x;
    worker.y = target.y;
    stopMotion(seat);
    faceNearby(seat);
    return true;
  }

  /**
   * 同步布、染缸占用、订单和提示。不重建走动中的人物节点。
   * @returns {void}
   */
  function syncScene() {
    if (!state || !built) return;
    const names = state.mode === 'solo' ? ['你', '电脑'] : ['甲方', '乙方'];
    const turnName = state.winner === null ? names[state.turn] : names[state.winner];
    const here = canControl() ? Yard.prompt(state, pose[state.turn]) : '';
    const hint = note || (botTurn() ? '电脑正在染坊里走动。' : (here || Indigo.advice(state)));
    hud.innerHTML = '<strong>目标 ' + Indigo.TARGET + ' 分</strong><span>' + names[0] + ' ' + state.scores[0] + '</span><span>' + names[1] + ' ' + state.scores[1] + '</span><span>' + (state.winner === null ? '轮到' + turnName : turnName + '获胜') + '</span><p class="note" role="status">' + hint + '</p><button type="button" id="again">返回菜单</button>' +
      '<div class="market" role="group" aria-label="公开订单">' + state.market.map(function (order) {
        const color = Indigo.colorOf(order.color);
        return '<span style="--dye:' + color.hex + '"><b>' + color.name + ' · ' + order.points + ' 分</b> ' +
          Indigo.recipeText(order.steps) + '</span>';
      }).join('') + '</div>';
    document.getElementById('again').onclick = showMenu;

    pose.forEach(function (_body, seat) { paintWorker(seat); });
    if (scene) scene.syncState(state);
    const prompt = studio.querySelector('#yardPrompt');
    if (prompt) prompt.textContent = here;
    const result = studio.querySelector('.result');
    if (result) {
      if (state.winner === null) result.hidden = true;
      else {
        result.hidden = false;
        result.textContent = turnName + '先到 ' + Indigo.TARGET + ' 分。';
      }
    }
  }

  /**
   * 创建染坊场景。只在开局时建立一次，避免走动被重绘打断。
   * @returns {void}
   */
  function buildYard() {
    studio.innerHTML = '<div class="yard" id="stage">' +
      '<p class="prompt" id="yardPrompt" role="status"></p>' +
      '<div class="result" hidden></div>' +
      '</div>' +
      '<div class="pad" role="group" aria-label="走动和交互">' +
      '<button type="button" data-hold="ArrowLeft" aria-label="向左走">左</button>' +
      '<button type="button" data-hold="ArrowUp" aria-label="向上走">上</button>' +
      '<button type="button" data-hold="ArrowDown" aria-label="向下走">下</button>' +
      '<button type="button" data-hold="ArrowRight" aria-label="向右走">右</button>' +
      '<button type="button" data-act="interact">交互</button>' +
      '<button type="button" data-act="stay">驻缸</button>' +
      '</div>';
    built = true;
    bindPad();
  }

  /**
   * 绑定染坊点击、工位按钮和触控方向。
   * @returns {void}
   */
  function bindPad() {
    studio.querySelectorAll('[data-hold]').forEach(function (button) {
      const code = button.getAttribute('data-hold');
      /**
       * 按下方向键对应的触控按钮。
       * @param {PointerEvent} event 指针事件。
       * @returns {void}
       */
      function down(event) {
        event.preventDefault();
        keys.add(code);
        goal = null;
        pendingAct = false;
      }
      /**
       * 松开触控方向。
       * @returns {void}
       */
      function up() { keys.delete(code); }
      button.addEventListener('pointerdown', down);
      button.addEventListener('pointerup', up);
      button.addEventListener('pointerleave', up);
      button.addEventListener('pointercancel', up);
    });
    studio.querySelector('[data-act="interact"]').onclick = function () { tryInteract(false); };
    studio.querySelector('[data-act="stay"]').onclick = function () { tryInteract(true); };
  }

  /**
   * 绑定三维染坊的点选。点工位会走过去，点地面会走到该处。
   * @returns {void}
   */
  function bindScene() {
    const canvas = scene.canvas;
    canvas.addEventListener('pointerdown', function () { canvas.focus(); });
    canvas.addEventListener('click', function (event) {
      if (!canControl()) return;
      const hit = scene.pick(event.clientX, event.clientY);
      if (hit.station === 'counter') pendingOrder = '';
      if (hit.station) approachStation(hit.station);
      else if (hit.point) {
        note = '';
        pendingOrder = '';
        pendingAct = false;
        goal = hit.point;
      }
    });
  }

  /**
   * 等待三维场景就绪并完成首次加载。
   * @returns {Promise<void>} 场景可用后完成。
   */
  function ensureScene() {
    if (scene) return Promise.resolve();
    if (sceneReady) return sceneReady;
    sceneReady = new Promise(function (resolve, reject) {
      /**
       * 场景脚本就绪后创建染坊。
       * @returns {void}
       */
      function start() {
        if (!window.IndigoScene) return;
        window.IndigoScene.create(studio.querySelector('#stage')).then(function (created) {
          scene = created;
          bindScene();
          resolve();
        }).catch(reject);
      }
      if (window.IndigoScene) start();
      else window.addEventListener('indigo-scene-ready', start, { once: true });
    });
    return sceneReady;
  }

  /**
   * 走向指定工位。已经站在旁边时直接交互。
   * @param {string} id 工位编号。
   * @returns {void}
   */
  function approachStation(id) {
    if (!canControl()) return;
    const spot = Yard.station(id);
    note = '';
    if (Yard.nearest(pose[state.turn])?.id === id) {
      goal = null;
      pendingAct = false;
      tryInteract(false);
      return;
    }
    pendingAct = true;
    goal = { x: spot.x, y: spot.y };
  }

  /**
   * 在当前站位执行交互或驻缸。
   * @param {boolean} stay 是否驻缸。
   * @returns {void}
   */
  function tryInteract(stay) {
    if (!canControl()) return;
    const result = Yard.interact(state, pose[state.turn], { stay: stay, orderId: pendingOrder });
    pendingOrder = '';
    if (!result.action) {
      note = result.reason;
      syncScene();
      return;
    }
    note = '';
    const seat = state.turn;
    if (result.station) {
      pose[seat].x = result.station.x;
      pose[seat].y = result.station.y;
    }
    stopMotion(seat);
    faceNearby(seat);
    try {
      Indigo.act(state, result.action);
      if (scene && scene.playWork) scene.playWork(seat);
    } catch (error) {
      note = error.message;
    }
    goal = null;
    syncScene();
    queueBot();
  }

  /**
   * 电脑先走到目标工位，再执行动作。
   * @returns {void}
   */
  function queueBot() {
    botGoal = null;
    botAction = null;
    if (!botTurn()) return;
    botAction = Indigo.bot(state);
    const spot = Yard.stationForAction(botAction, state);
    botGoal = { x: spot.x, y: spot.y };
    syncScene();
  }

  /**
   * 走动时刷新脚下工位提示，不重绘整块状态栏。
   * @returns {void}
   */
  function refreshWalkHint() {
    if (!canControl()) return;
    const here = Yard.prompt(state, pose[state.turn]);
    const prompt = studio.querySelector('#yardPrompt');
    if (prompt && prompt.textContent !== here) prompt.textContent = here;
    const noteNode = hud.querySelector('.note');
    const text = note || here || Indigo.advice(state);
    if (noteNode && noteNode.textContent !== text) noteNode.textContent = text;
  }

  /**
   * 推进一帧走动。玩家用按键或点击移动，电脑走向工位。
   * @param {number} dt 本帧秒数，应为非负数。
   * @returns {void}
   */
  function tick(dt) {
    if (!state || play.hidden) return;
    walkClock += dt * 1000;
    if (botTurn() && botGoal && botAction) {
      const seat = 1;
      const arrived = walkTo(seat, botGoal, dt);
      paintWorker(seat);
      if (arrived) {
        const action = botAction;
        botGoal = null;
        botAction = null;
        try {
          Indigo.act(state, action);
          if (scene && scene.playWork) scene.playWork(seat);
        } catch (error) {
          note = error.message;
        }
        syncScene();
      }
      if (scene) scene.render(1, pose[1], dt);
      return;
    }
    if (!canControl()) {
      drive(0, 0, 0, dt);
      drive(1, 0, 0, dt);
      paintWorker(0);
      paintWorker(1);
      if (scene && state) scene.render(state.winner === null ? state.turn : 0, pose[state.winner === null ? state.turn : 0], dt);
      return;
    }
    const seat = state.turn;
    const axis = moveAxis();
    if (axis.dx || axis.dy) {
      goal = null;
      pendingAct = false;
      note = '';
      drive(seat, axis.dx, axis.dy, dt);
    } else if (goal) {
      if (walkTo(seat, goal, dt)) {
        goal = null;
        if (pendingAct) {
          pendingAct = false;
          tryInteract(false);
        }
      }
    } else {
      drive(seat, 0, 0, dt);
    }
    if (seat !== 0) drive(0, 0, 0, dt);
    if (seat !== 1) drive(1, 0, 0, dt);
    paintWorker(0);
    paintWorker(1);
    refreshWalkHint();
    if (scene) scene.render(state.turn, pose[state.winner === null ? state.turn : 0], dt);
  }

  /**
   * 动画循环。
   * @param {number} now 当前时间戳，单位毫秒。
   * @returns {void}
   */
  function frame(now) {
    const dt = Math.min(0.05, lastFrame ? (now - lastFrame) / 1000 : 0);
    lastFrame = now;
    tick(dt);
    requestAnimationFrame(frame);
  }

  /**
   * 判断按键是否发生在对局区域内。
   * @returns {boolean} 焦点在染坊或操作区时返回 true。
   */
  function playFocused() {
    const active = document.activeElement;
    return Boolean(active && (active.id === 'yard' || play.contains(active)));
  }

  /**
   * 显示主菜单，并清掉走动状态。
   * @returns {void}
   */
  function showMenu() {
    keys.clear();
    goal = null;
    botGoal = null;
    botAction = null;
    busy = false;
    state = null;
    note = '';
    home.hidden = false;
    play.hidden = true;
    window.ArcadeSolo?.active?.(false);
  }

  /**
   * 按当前模式开局，并把两位师傅放回起始位置。
   * @returns {void}
   */
  async function startGame() {
    state = Indigo.start({ mode: mode, seed: Date.now() % 100000 });
    pose[0] = { x: Yard.HOMES[0].x, y: Yard.HOMES[0].y, face: 1, heading: Math.PI / 2, walking: false, pace: 0 };
    pose[1] = { x: Yard.HOMES[1].x, y: Yard.HOMES[1].y, face: -1, heading: -Math.PI / 2, walking: false, pace: 0 };
    stopMotion(0);
    stopMotion(1);
    note = '';
    busy = true;
    goal = null;
    pendingAct = false;
    keys.clear();
    home.hidden = true;
    play.hidden = false;
    if (!built) buildYard();
    window.ArcadeSolo?.active?.(true);
    try {
      await ensureScene();
      scene.resize();
      busy = false;
      syncScene();
      scene.canvas.focus();
      queueBot();
    } catch (error) {
      busy = false;
      note = '三维染坊没能打开';
      syncScene();
    }
  }

  document.querySelectorAll('[data-mode]').forEach(function (button) {
    button.onclick = function () {
      mode = button.getAttribute('data-mode');
      document.querySelectorAll('[data-mode]').forEach(function (item) {
        item.setAttribute('aria-pressed', item === button ? 'true' : 'false');
      });
    };
  });
  document.getElementById('start').onclick = startGame;
  document.getElementById('rules').onclick = function () {
    guide.showModal();
    window.ArcadeSolo?.guide?.('#guideTitle', '#guideClose');
  };
  document.getElementById('guideClose').onclick = function () { guide.close(); };
  window.ArcadeSolo?.track?.('board', function () {
    return state ? { scores: state.scores.slice(), turn: state.turn, over: state.winner !== null, winner: state.winner } : { scores: [0, 0], turn: 0, over: false, winner: null };
  });
  soundButton.onclick = function () {
    soundOn = !soundOn;
    soundButton.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    soundButton.textContent = soundOn ? '音效开' : '音效关';
  };
  window.addEventListener('keydown', function (event) {
    if (!state || play.hidden || guide.open || !playFocused()) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (MOVE_KEYS.has(event.code)) {
      event.preventDefault();
      keys.add(event.code);
      goal = null;
      pendingAct = false;
      return;
    }
    if (INTERACT_KEYS.has(event.code) && !event.repeat) {
      event.preventDefault();
      tryInteract(false);
      return;
    }
    if (event.code === 'KeyQ' && !event.repeat) {
      event.preventDefault();
      tryInteract(true);
    }
  });
  window.addEventListener('keyup', function (event) {
    keys.delete(event.code);
  });
  window.addEventListener('blur', function () { keys.clear(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) keys.clear();
  });
  requestAnimationFrame(frame);
})();
