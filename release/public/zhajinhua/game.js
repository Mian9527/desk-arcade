'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const Z = Zhajinhua;
  const store = ArcadeKit.store('zhajinhua');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let state = Z.create(), aiTimer = null, compareOpen = false;

  function seatInner(i) {
    const p = state.players[i];
    const isMe = i === 0;
    const showFace = isMe ? (p.seen || state.reveal) : state.reveal;
    const cards = ZjhCards.hand(showFace ? p.cards : null);
    let statusText = p.last || '';
    let statusClass = p.folded ? 'fold' : p.seen ? 'seen' : '';
    if (state.phase === 'betting' && state.turn === i && !p.folded) statusText = (p.seen ? '看牌 · ' : '闷牌 · ') + (p.last || '行动中');
    return '<div class="head"><span class="name">' + p.name + '</span><span class="chips">筹码 ' + p.chips + ' · 已下 ' + p.bet + '</span></div>' +
      '<div class="cards">' + cards + '</div>' +
      '<div class="head"><span class="status ' + statusClass + '">' + (statusText || '等待') + '</span>' + (isMe && !p.seen && !p.folded && state.phase === 'betting' ? '<span class="status">未看牌</span>' : '') + '</div>';
  }
  function seatClass(i) {
    const p = state.players[i];
    return 'seat' + (state.phase === 'betting' && state.turn === i ? ' active' : '') + (p.folded ? ' folded' : '') + (i === 0 ? ' me' : '');
  }

  function renderActions() {
    const box = $('#actions');
    box.innerHTML = '';
    if (state.phase === 'over') return;
    if (state.turn !== 0) {
      const p = state.players[state.turn];
      box.innerHTML = '<span class="wait">' + p.name + ' 正在思考…</span>';
      return;
    }
    const me = state.players[0], cost = Z.costOf(state, 0);
    const aliveOpponents = Z.alive(state).filter(i => i !== 0);
    if (!me.seen) {
      const seeBtn = document.createElement('button');
      seeBtn.textContent = '看牌';
      seeBtn.onclick = () => doAct({ type: 'see' });
      box.append(seeBtn);
    }
    const call = document.createElement('button');
    call.className = 'primary';
    call.textContent = '跟注 ' + cost;
    call.onclick = () => doAct({ type: 'call' });
    box.append(call);
    if (state.level < Z.MAX_LEVEL) {
      const raiseCost = me.seen ? (state.level + 1) * 2 : state.level + 1;
      const raise = document.createElement('button');
      raise.textContent = '加注到 ' + (state.level + 1) + '（付 ' + raiseCost + '）';
      raise.onclick = () => doAct({ type: 'raise' });
      box.append(raise);
    }
    if (state.turnCount >= state.players.length && aliveOpponents.length) {
      const cmp = document.createElement('button');
      cmp.className = 'target';
      cmp.setAttribute('aria-expanded', String(compareOpen));
      cmp.textContent = compareOpen ? '取消比牌' : '比牌（付 ' + (cost * 2) + '）';
      cmp.onclick = () => { compareOpen = !compareOpen; renderActions(); };
      box.append(cmp);
      if (compareOpen) {
        for (const i of aliveOpponents) {
          const b = document.createElement('button');
          b.className = 'target';
          b.textContent = '与 ' + state.players[i].name + ' 比牌';
          b.onclick = () => doAct({ type: 'compare', target: i });
          box.append(b);
        }
      }
    }
    const fold = document.createElement('button');
    fold.textContent = '弃牌';
    fold.onclick = () => doAct({ type: 'fold' });
    box.append(fold);
    if (me.chips < 20) {
      const top = document.createElement('button');
      top.textContent = '领取 200 补给';
      top.onclick = () => { me.chips += 200; Z.pushLog(state, '你领取了 200 筹码补给'); beep(520, 0.06); render(); };
      box.append(top);
    }
  }

  function render() {
    $('#aiSeats').innerHTML = state.players.slice(1).map((_, index) => '<div class="' + seatClass(index + 1) + '">' + seatInner(index + 1) + '</div>').join('');
    const meEl = $('#meSeat');
    meEl.className = seatClass(0);
    meEl.innerHTML = seatInner(0);
    $('#pot').textContent = state.pot;
    $('#potBig').textContent = state.pot;
    $('#level').textContent = state.level;
    $('#myChips').textContent = state.players[0].chips;
    $('#handNo').textContent = state.hand;
    $('#potHint').textContent = '当前闷注 ' + state.level + ' · 看牌跟注 ' + (state.level * 2);
    const log = $('#log');
    log.innerHTML = state.log.slice(-7).map(t => '<p>' + t + '</p>').join('');
    log.scrollTop = log.scrollHeight;
    renderActions();
    const ov = $('#overlay');
    if (state.phase === 'over') {
      ov.hidden = false;
      const w = state.players[state.winner];
      $('#overTitle').textContent = w.name + '赢得底池 ' + state.wonPot;
      globalThis.ArcadeShowdown?.show({
        title: $('#overTitle').textContent,
        rows: state.players.map((p, i) => ({
          name: p.name, hand: p.cards.map(ArcadeShowdown.face),
          place: Z.evaluate(p.cards).name + (i === state.winner ? ' · 赢家' : p.folded ? ' · ' + p.last : ''),
          score: (i === state.winner ? state.wonPot : 0) - p.bet, total: p.chips
        })),
        actions: [$('#backHome'), $('#restart'), $('#nextHand')]
      });
      ZjhCards.results($('#results'), state.players, state.winner, i => state.players[i].name);
    } else {
      ov.hidden = true;
      $('#results').replaceChildren();
    }
  }

  function scheduleAI() {
    clearTimeout(aiTimer);
    if (state.phase !== 'betting' || state.turn === 0) return;
    render();
    aiTimer = setTimeout(() => {
      if (state.phase !== 'betting' || state.turn === 0) return;
      const i = state.turn;
      const action = Z.aiAction(state, i, Math.random);
      const res = Z.act(state, action);
      if (!res.ok) Z.act(state, { type: 'fold' });
      beep(340, 0.03, 'sine', 0.03);
      afterStep();
    }, 720);
  }

  function afterStep() {
    if (state.phase === 'over') {
      render();
      if (state.winner === 0) { beep(760, 0.12); setTimeout(() => beep(940, 0.14), 110); }
      else beep(260, 0.16, 'sawtooth', 0.05);
      return;
    }
    render();
    scheduleAI();
  }

  function doAct(action) {
    if (state.phase !== 'betting' || state.turn !== 0) return;
    const res = Z.act(state, action);
    if (!res.ok) { toast(res.error || '当前不能这样操作'); return; }
    compareOpen = false;
    beep(action.type === 'raise' ? 520 : action.type === 'fold' ? 220 : 420, 0.04, 'triangle', 0.04);
    afterStep();
  }

  function newHand() {
    clearTimeout(aiTimer);
    const human = state.players[0];
    if (human.chips < 20) human.chips += 200;
    Z.deal(state, Math.random);
    compareOpen = false;
    render();
    scheduleAI();
  }

  function start() {
    clearTimeout(aiTimer);
    state = Z.create(Number($('#start').dataset.soloValue));
    compareOpen = false;
    Z.deal(state, Math.random);
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    scheduleAI();
    window.ArcadeSolo?.active(true);
  }

  $('#start').onclick = () => { beep(560, 0.05); start(); };
  if (!$('#multiplayer').hidden) {
    const entry = window.ArcadeRoomEntry, nick = $('#nick');
    $('.who').hidden = $('.roomRow').hidden = false;
    entry.facePicker($('.faceBtn'));
    entry.decorate();
    $('#prefs').hidden=false;
    const key='arcade-options:zhajinhua';
    $('#prefs').onclick=()=>{
      let fill=4;
      try{fill=JSON.parse(localStorage.getItem(key))?.fill??4}catch{}
      $('#fill').value=[0,3,4].includes(fill)?fill:4;
      $('#tablePrefs').showModal();
    };
    $('#closePrefs').onclick=()=>$('#tablePrefs').close();
    $('#tablePrefs form').onsubmit=()=>{
      try{localStorage.setItem(key,JSON.stringify({fill:Number($('#fill').value)}))}catch{toast('无法保存牌桌设置')}
    };
    nick.value = entry.nickname();
    $('#multiplayer').onclick = () => {
      if (!nick.value.trim()) { toast('请先输入昵称'); nick.focus(); return; }
      entry.launch(nick.value.trim());
    };
    $('#join').onclick = () => entry.join({name: nick.value, submit: entry.launch});
  }
  // This dedicated table does not register ArcadeTable.watch.
  const leave = $('#leave');
  function confirmExit(label, proceed) {
    if ($('#play').hidden || state.phase !== 'betting') return proceed();
    clearTimeout(aiTimer);
    leave.returnValue = '';
    $('#leaveTitle').textContent = label + '？';
    $('#confirmLeave').textContent = '确认' + label;
    leave.onclose = () => {
      if (leave.returnValue === 'leave') proceed();
      else scheduleAI();
    };
    leave.showModal();
  }
  const up = $('header a');
  up.addEventListener('click', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || $('#play').hidden || state.phase !== 'betting') return;
    e.preventDefault();
    confirmExit('离开', () => location.assign(up.href));
  });
  $('#nextHand').onclick = () => { if (state.phase === 'over') newHand(); };
  $('#restart').onclick = () => confirmExit('重新开局', start);
  $('#backHome').onclick = () => confirmExit('返回菜单', () => {
    clearTimeout(aiTimer);
    $('#play').hidden = true; $('#home').hidden = false;
    window.ArcadeSolo?.active(false);
  });
  $('#guideBtn').onclick = () => {
    const d = $('#guide'); d.onclose = () => $('#guideBtn').focus({preventScroll:true}); d.showModal();
    window.ArcadeSolo?.guide?.('#guideTitle', '#guideClose');
  };
  $('#guideClose').onclick = () => $('#guide').close();
  $('#soundBtn').onclick = () => {
    sound = !sound; store.set('sound', sound);
    $('#soundBtn').ariaPressed = String(sound);
    if (!$('#soundBtn').ariaLabel) $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  };
  $('#soundBtn').ariaPressed = String(sound);
  $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  window.ArcadeSolo?.track?.('cards', () => state && {
    mode: '炸金花', status: state.phase === 'over' ? 'over' : 'playing', winner: state.winner, pot: state.pot, chips: state.players[0].chips,
    hands: state.players.map(p => p.cards.length), bet: state.players[0].bet
  });
})();
