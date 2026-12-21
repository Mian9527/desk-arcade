'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const Z = Zhajinhua;
  const store = ArcadeKit.store('zhajinhua');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  const SUIT_CLASS = ['', 'red', '', 'red'];
  let state = Z.create(), aiTimer = null, compareOpen = false;
  ArcadeKit.deck($('#deck'));

  function cardHtml(c, small) {
    const id = c.s * 13 + ((c.r === 14 ? 1 : c.r) - 1);
    return '<span class="pcard' + (small ? ' small' : '') + '">' + ArcadeKit.cardSvg(id) + '</span>';
  }
  function backHtml(small) { return '<span class="pcard' + (small ? ' small' : '') + '">' + ArcadeKit.cardSvg(52) + '</span>'; }

  function seatInner(i) {
    const p = state.players[i];
    const isMe = i === 0;
    const showFace = isMe ? (p.seen || state.reveal) : state.reveal;
    const cards = p.cards.map(c => showFace ? cardHtml(c, !isMe) : backHtml(!isMe)).join('');
    let statusText = p.last || '';
    let statusClass = p.folded ? 'fold' : p.seen ? 'seen' : '';
    if (state.phase === 'betting' && state.turn === i && !p.folded) statusText = (p.seen ? '看牌 · ' : '闷牌 · ') + (p.last || '行动中');
    return '<div class="head"><span class="name">' + p.name + (isMe ? '（你）' : '') + '</span><span class="chips">筹码 ' + p.chips + ' · 已下 ' + p.bet + '</span></div>' +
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
      cmp.textContent = '比牌（付 ' + (cost * 2) + '）';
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
    $('#aiSeats').innerHTML = [1, 2, 3].map(i => '<div class="' + seatClass(i) + '">' + seatInner(i) + '</div>').join('');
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
      const meWin = state.winner === 0;
      $('#overTitle').textContent = meWin ? '🎉 你赢了底池！' : w.name + ' 赢得本局';
      const hands = state.players.map(p => p.name + '：' + p.cards.map(c => Z.cardText(c)).join(' ') + '（' + Z.evaluate(p.cards).name + '）' + (p.folded ? ' · 已弃牌' : '')).join('；');
      $('#overText').textContent = '底池 ' + (state.wonPot || 0) + ' 已被 ' + w.name + ' 收走。' + hands;
      $('#nextHand').textContent = '下一局';
    } else ov.hidden = true;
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
    compareOpen = false;
    const res = Z.act(state, action);
    if (!res.ok) { toast(res.error || '当前不能这样操作'); return; }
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
    state = Z.create();
    Z.deal(state, Math.random);
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    scheduleAI();
    window.ArcadeSolo?.active(true);
  }

  $('#start').onclick = () => { beep(560, 0.05); start(); };
  $('#nextHand').onclick = () => newHand();
  $('#restart').onclick = () => start();
  $('#backHome').onclick = () => {
    clearTimeout(aiTimer);
    $('#play').hidden = true; $('#home').hidden = false;
    window.ArcadeSolo?.active(false);
  };
  $('#guideBtn').onclick = () => {
    const d = $('#guide'); d.showModal();
    window.ArcadeSolo?.guide?.('#guideTitle', '#guideClose');
  };
  $('#guideClose').onclick = () => $('#guide').close();
  $('#soundBtn').onclick = () => {
    sound = !sound; store.set('sound', sound);
    $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  };
  $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  window.ArcadeSolo?.track?.('cards', () => state && {
    mode: '炸金花', status: state.phase === 'over' ? 'over' : 'playing', pot: state.pot, chips: state.players[0].chips,
    hands: state.players.map(p => p.cards.length), bet: state.players[0].bet
  });
})();
