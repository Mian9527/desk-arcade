'use strict';

/**
 * 靛缸次第界面。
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
  let botGoal = null;
  let botAction = null;
  let pendingOrder = '';
  let scene = null;
  let sceneReady = null;
  const keys = new Set();
  const pose = [
    { x: Yard.HOMES[0].x, y: Yard.HOMES[0].y, face: 1, walking: false },
    { x: Yard.HOMES[1].x, y: Yard.HOMES[1].y, face: -1, walking: false },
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
   * 同步布、染缸占用、订单和提示。不重建走动中的人物节点。
   * @returns {void}
   */
  function syncScene() {
    if (!state || !built) return;
    const names = state.mode === 'solo' ? ['你', '电脑'] : ['甲方', '乙方'];
    const turnName = state.winner === null ? names[state.turn] : names[state.winner];
    const here = canControl() ? Yard.prompt(state, pose[state.turn]) : '';
    const hint = note || (botTurn() ? '电脑正在染坊里走动。' : (here || Indigo.advice(state)));
    hud.innerHTML = '<strong>目标 ' + Indigo.TARGET + ' 分</strong><span>' + names[0] + ' ' + state.scores[0] + '</span><span>' + names[1] + ' ' + state.scores[1] + '</span><span>' + (state.winner === null ? '轮到' + turnName : turnName + '获胜') + '</span><p class="note" role="status">' + hint + '</p><button type="button" id="again">返回菜单</button>';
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
        pendingOrder = '';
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
    if (Yard.distance(pose[state.turn], spot) <= Yard.REACH) tryInteract(false);
    else goal = { x: spot.x, y: spot.y };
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
    try {
      Indigo.act(state, result.action);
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
      const next = Yard.toward(pose[seat], botGoal, dt);
      pose[seat].x = next.x;
      pose[seat].y = next.y;
      if (next.face) pose[seat].face = next.face;
      pose[seat].walking = next.moved;
      paintWorker(seat);
      if (next.arrived) {
        const action = botAction;
        botGoal = null;
        botAction = null;
        pose[seat].walking = false;
        try {
          Indigo.act(state, action);
        } catch (error) {
          note = error.message;
        }
        syncScene();
      }
      if (scene) scene.render(1, pose[1], dt);
      return;
    }
    pose[0].walking = false;
    pose[1].walking = false;
    if (!canControl()) {
      paintWorker(0);
      paintWorker(1);
      if (scene && state) scene.render(state.winner === null ? state.turn : 0, pose[state.winner === null ? state.turn : 0], dt);
      return;
    }
    const seat = state.turn;
    const axis = moveAxis();
    if (axis.dx || axis.dy) {
      goal = null;
      const next = Yard.step(pose[seat], axis.dx, axis.dy, dt);
      pose[seat].x = next.x;
      pose[seat].y = next.y;
      if (next.face) pose[seat].face = next.face;
      pose[seat].walking = next.moved;
    } else if (goal) {
      const next = Yard.toward(pose[seat], goal, dt);
      pose[seat].x = next.x;
      pose[seat].y = next.y;
      if (next.face) pose[seat].face = next.face;
      pose[seat].walking = next.moved;
      if (next.arrived) goal = null;
    }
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
    pose[0] = { x: Yard.HOMES[0].x, y: Yard.HOMES[0].y, face: 1, walking: false };
    pose[1] = { x: Yard.HOMES[1].x, y: Yard.HOMES[1].y, face: -1, walking: false };
    note = '';
    busy = true;
    goal = null;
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
