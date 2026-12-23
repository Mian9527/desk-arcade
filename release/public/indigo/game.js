'use strict';

/**
 * 靛缸次第界面。
 * 负责菜单、对局渲染、合法操作和电脑回合。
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
  let botTimer = 0;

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
   * 生成带名称和纹样的色块。
   * @param {string} colorId 颜色编号。
   * @param {string} [caption] 附加说明。
   * @returns {string} 色块 HTML。
   */
  function swatch(colorId, caption) {
    const color = Indigo.colorOf(colorId);
    const tone = isDark(color.hex) ? ' light' : '';
    const pattern = color.pattern === 'none' ? '' : ' pattern-' + color.pattern;
    return '<div class="swatch' + tone + pattern + '" style="background-color:' + color.hex + '"><span class="meta"><span>' + color.name + '</span><small>' + (caption || color.pattern) + '</small></span></div>';
  }

  /**
   * 当前是否轮到电脑。
   * @returns {boolean} 单机且轮到乙方时返回 true。
   */
  function botTurn() {
    return Boolean(state && state.mode === 'solo' && state.winner === null && state.turn === 1);
  }

  /**
   * 执行玩家动作并刷新界面。
   * @param {{type:string,vat?:string,orderId?:string}} action 动作。
   * @returns {void}
   */
  function playAction(action) {
    if (!state || state.winner !== null || botTurn()) return;
    try {
      Indigo.act(state, action);
    } catch (error) {
      hud.querySelector('.note').textContent = error.message;
      return;
    }
    render();
    queueBot();
  }

  /**
   * 电脑在短暂间隔后走一步。
   * @returns {void}
   */
  function queueBot() {
    clearTimeout(botTimer);
    if (!botTurn()) return;
    botTimer = setTimeout(function step() {
      if (!botTurn()) return;
      Indigo.act(state, Indigo.bot(state));
      render();
      queueBot();
    }, 520);
  }

  /**
   * 渲染对局。
   * @returns {void}
   */
  function render() {
    if (!state) return;
    const names = state.mode === 'solo' ? ['你', '电脑'] : ['甲方', '乙方'];
    const turnName = state.winner === null ? names[state.turn] : names[state.winner];
    hud.innerHTML = '<strong>目标 ' + Indigo.TARGET + ' 分</strong><span>' + names[0] + ' ' + state.scores[0] + '</span><span>' + names[1] + ' ' + state.scores[1] + '</span><span>' + (state.winner === null ? '轮到' + turnName : turnName + '获胜') + '</span><button type="button" id="again">返回菜单</button>';
    document.getElementById('again').onclick = showMenu;

    const market = state.market.map(function (order) {
      const mine = state.turn === 0 || state.mode === 'hotseat';
      const enabled = mine && Indigo.can(state, { type: 'submit', orderId: order.id });
      return '<article class="ticket">' + swatch(order.color, order.points + ' 分') + '<button type="button" data-submit="' + order.id + '"' + (enabled ? '' : ' disabled') + '>交这张单</button></article>';
    }).join('');

    const vatNames = { indigo: '靛缸', madder: '茜缸', weld: '黄缸' };
    const vats = Indigo.VATS.map(function (vat) {
      const occupant = state.vats[vat].occupant;
      const owner = occupant === null ? '空缸' : names[occupant] + '的布';
      const canDip = !botTurn() && Indigo.can(state, { type: 'dip', vat: vat });
      return '<article class="vat"><strong>' + vatNames[vat] + '</strong><div class="liquid" style="background:' + Indigo.colorOf(vat).hex + '"></div><span>' + owner + '</span><button type="button" data-dip="' + vat + '"' + (canDip ? '' : ' disabled') + '>入缸</button></article>';
    }).join('');

    const racks = state.players.map(function (player, seat) {
      const where = player.vat ? '布在' + vatNames[player.vat] : '布在晾架';
      const active = seat === state.turn && !botTurn() && state.winner === null;
      return '<article class="rack"><strong>' + names[seat] + '</strong>' + swatch(player.color, where) + '<div class="actions">' +
        '<button type="button" data-lift="' + seat + '"' + (active && Indigo.can(state, { type: 'lift' }) ? '' : ' disabled') + '>出缸</button>' +
        '<button type="button" data-stay="' + seat + '"' + (active && Indigo.can(state, { type: 'stay' }) ? '' : ' disabled') + '>驻缸</button>' +
        '<button type="button" data-rinse="' + seat + '"' + (active && Indigo.can(state, { type: 'rinse' }) ? '' : ' disabled') + '>漂洗</button>' +
        '</div></article>';
    }).join('');

    studio.innerHTML = '<section class="market">' + market + '</section><section class="vats">' + vats + '</section><section class="racks">' + racks + '</section>' +
      (state.winner === null ? '' : '<div class="result">' + turnName + '先到 ' + Indigo.TARGET + ' 分。</div>');

    studio.querySelectorAll('[data-dip]').forEach(function (button) {
      button.onclick = function () { playAction({ type: 'dip', vat: button.getAttribute('data-dip') }); };
    });
    studio.querySelectorAll('[data-submit]').forEach(function (button) {
      button.onclick = function () { playAction({ type: 'submit', orderId: button.getAttribute('data-submit') }); };
    });
    studio.querySelectorAll('[data-lift]').forEach(function (button) {
      button.onclick = function () { playAction({ type: 'lift' }); };
    });
    studio.querySelectorAll('[data-stay]').forEach(function (button) {
      button.onclick = function () { playAction({ type: 'stay' }); };
    });
    studio.querySelectorAll('[data-rinse]').forEach(function (button) {
      button.onclick = function () { playAction({ type: 'rinse' }); };
    });
  }

  /**
   * 显示主菜单。
   * @returns {void}
   */
  function showMenu() {
    clearTimeout(botTimer);
    state = null;
    home.hidden = false;
    play.hidden = true;
    window.ArcadeSolo?.active?.(false);
  }

  /**
   * 按当前模式开局。
   * @returns {void}
   */
  function startGame() {
    state = Indigo.start({ mode: mode, seed: Date.now() % 100000 });
    home.hidden = true;
    play.hidden = false;
    window.ArcadeSolo?.active?.(true);
    render();
    queueBot();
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
})();
