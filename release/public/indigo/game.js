'use strict';

/**
 * 靛缸次第界面。
 * 负责菜单、对局渲染、合法操作、禁用原因和电脑回合。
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
  let note = '';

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
   * 给按钮写上可用状态和禁用原因。
   * @param {boolean} enabled 当前是否可点。
   * @param {string} reason 禁用原因，可空。
   * @returns {string} 属性字符串。
   */
  function controlAttrs(enabled, reason) {
    if (enabled) return '';
    return ' disabled title="' + (reason || '现在不能做这一步') + '"';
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
      note = '';
    } catch (error) {
      note = error.message;
      render();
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
   * 写出九种颜色的工序，方便对照订单。
   * @returns {string} 工序条 HTML。
   */
  function recipeStrip() {
    return '<section class="recipes" aria-label="染色工序">' + Indigo.COLORS.filter(function (color) {
      return color.points > 0;
    }).map(function (color) {
      return '<span>' + color.name + ' · ' + Indigo.recipeText(Indigo.recipeOf(color.id)) + '</span>';
    }).join('') + '</section>';
  }

  /**
   * 渲染对局。
   * @returns {void}
   */
  function render() {
    if (!state) return;
    const names = state.mode === 'solo' ? ['你', '电脑'] : ['甲方', '乙方'];
    const turnName = state.winner === null ? names[state.turn] : names[state.winner];
    const hint = note || (botTurn() ? '电脑正在按工序行动。' : Indigo.advice(state));
    hud.innerHTML = '<strong>目标 ' + Indigo.TARGET + ' 分</strong><span>' + names[0] + ' ' + state.scores[0] + '</span><span>' + names[1] + ' ' + state.scores[1] + '</span><span>' + (state.winner === null ? '轮到' + turnName : turnName + '获胜') + '</span><p class="note" role="status">' + hint + '</p><button type="button" id="again">返回菜单</button>';
    document.getElementById('again').onclick = showMenu;

    const player = state.players[state.turn];
    const market = state.market.map(function (order) {
      const mine = state.turn === 0 || state.mode === 'hotseat';
      const enabled = mine && Indigo.can(state, { type: 'submit', orderId: order.id });
      const reason = enabled ? '' : Indigo.why(state, { type: 'submit', orderId: order.id });
      const steps = Indigo.recipeText(order.steps || Indigo.recipeOf(order.color));
      return '<article class="ticket">' + swatch(order.color, order.points + ' 分') + '<p class="recipe">工序 ' + steps + '</p><button type="button" data-submit="' + order.id + '"' + controlAttrs(enabled, reason) + '>交这张单</button></article>';
    }).join('');

    const vats = Indigo.VATS.map(function (vat) {
      const occupant = state.vats[vat].occupant;
      const owner = occupant === null ? '空缸' : names[occupant] + '的布';
      const canDip = !botTurn() && Indigo.can(state, { type: 'dip', vat: vat });
      const reason = canDip ? '' : Indigo.why(state, { type: 'dip', vat: vat });
      const previewId = Indigo.resultOf(player.color, player.dyes, vat);
      const preview = previewId ? '入缸得' + Indigo.colorOf(previewId).name : '不能入缸';
      const spoil = previewId === 'muddy' ? ' risk' : '';
      return '<article class="vat' + spoil + '"><strong>' + Indigo.VAT_NAMES[vat] + '</strong><div class="liquid" style="background:' + Indigo.colorOf(vat).hex + '"></div><span>' + owner + '</span><small class="preview">' + preview + '</small><button type="button" data-dip="' + vat + '"' + controlAttrs(canDip, reason) + '>入缸</button></article>';
    }).join('');

    const racks = state.players.map(function (seatPlayer, seat) {
      const where = seatPlayer.vat ? '布在' + Indigo.VAT_NAMES[seatPlayer.vat] : (seatPlayer.wet ? '湿布待晾' : '布已晾干');
      const active = seat === state.turn && !botTurn() && state.winner === null;
      const liftOn = active && Indigo.can(state, { type: 'lift' });
      const stayOn = active && Indigo.can(state, { type: 'stay' });
      const dryOn = active && Indigo.can(state, { type: 'dry' });
      const rinseOn = active && Indigo.can(state, { type: 'rinse' });
      return '<article class="rack"><strong>' + names[seat] + '</strong>' + swatch(seatPlayer.color, where) + '<div class="actions">' +
        '<button type="button" data-lift="' + seat + '"' + controlAttrs(liftOn, active ? Indigo.why(state, { type: 'lift' }) : '还没轮到这一方') + '>出缸</button>' +
        '<button type="button" data-stay="' + seat + '"' + controlAttrs(stayOn, active ? Indigo.why(state, { type: 'stay' }) : '还没轮到这一方') + '>驻缸</button>' +
        '<button type="button" data-dry="' + seat + '"' + controlAttrs(dryOn, active ? Indigo.why(state, { type: 'dry' }) : '还没轮到这一方') + '>晾布</button>' +
        '<button type="button" data-rinse="' + seat + '"' + controlAttrs(rinseOn, active ? Indigo.why(state, { type: 'rinse' }) : '还没轮到这一方') + '>漂洗</button>' +
        '</div></article>';
    }).join('');

    studio.innerHTML = recipeStrip() + '<section class="market">' + market + '</section><section class="vats">' + vats + '</section><section class="racks">' + racks + '</section>' +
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
    studio.querySelectorAll('[data-dry]').forEach(function (button) {
      button.onclick = function () { playAction({ type: 'dry' }); };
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
    note = '';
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
    note = '';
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
