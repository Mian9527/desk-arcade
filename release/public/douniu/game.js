'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const D = Douniu;
  const store = ArcadeKit.store('douniu');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  const SUIT_CLASS = ['', 'red', '', 'red'];
  let state = D.create();
  ArcadeKit.deck($('#deck'));

  function cardHtml(c) {
    const id = c.s * 13 + ((c.r === 14 ? 1 : c.r) - 1);
    return '<span class="pcard">' + ArcadeKit.cardSvg(id) + '</span>';
  }
  function backHtml() { return '<span class="pcard">' + ArcadeKit.cardSvg(52) + '</span>'; }

  function resultOf(seat) { return state.results.find(r => r.seat === seat); }

  function seatClass(i, me) {
    const p = state.players[i], reveal = state.phase === 'reveal', res = resultOf(i);
    let cls = 'seat' + (me ? ' me' : '') + (state.banker === i ? ' banker' : '');
    if (reveal) {
      const delta = i === state.banker ? p.delta : res ? res.delta : 0;
      cls += delta >= 0 ? ' win' : ' lose';
    }
    return cls;
  }
  function seatInner(i, me) {
    const p = state.players[i];
    const reveal = state.phase === 'reveal';
    const showFace = reveal || me;
    const cards = p.cards.map(c => showFace ? cardHtml(c) : backHtml()).join('');
    const isBanker = state.banker === i;
    const delta = reveal ? '<span class="delta ' + (p.delta >= 0 ? 'plus' : 'minus') + '">' + (p.delta >= 0 ? '+' : '') + p.delta + '</span>' : '';
    return '<div class="head"><span class="name">' + p.name + (me ? '（你）' : '') + (isBanker ? '<span class="badge">庄</span>' : '') + '</span><span class="chips">筹码 ' + p.chips + '</span></div>' +
      '<div class="cards">' + cards + '</div>' +
      '<div class="head">' +
        (showFace ? '<span class="hand">' + p.hand.name + (p.hand.mult > 1 ? ' ×' + p.hand.mult : '') + '</span>' : '<span class="chips">等待开牌</span>') +
        delta +
      '</div>' +
      (reveal && !isBanker && p.stake ? '<div class="chips">下注 ' + p.stake + ' 倍</div>' : '');
  }

  function render() {
    $('#aiSeats').innerHTML = [1, 2, 3].map(i => '<div class="' + seatClass(i, false) + '">' + seatInner(i, false) + '</div>').join('');
    const meEl = $('#meSeat');
    meEl.className = seatClass(0, true);
    meEl.innerHTML = seatInner(0, true);
    $('#handNo').textContent = state.hand;
    $('#bankerName').textContent = state.players[state.banker].name;
    $('#myChips').textContent = state.players[0].chips;
    const info = $('#infoBox');
    if (state.phase === 'bet') {
      const mine = state.players[0].hand;
      info.innerHTML = '你的牌型：<b>' + mine.name + (mine.mult > 1 ? ' ×' + mine.mult : '') + '</b><br>' +
        (state.banker === 0 ? '本局你坐庄，闲家会自动下注，直接开牌即可。' : '选择下注倍数后开牌。');
    } else if (state.phase === 'reveal') {
      const lines = state.results.map(r => {
        const p = state.players[r.seat];
        return p.name + '（' + p.hand.name + '）' + (r.cmp > 0 ? ' 赢 ' : r.cmp < 0 ? ' 输 ' : ' 平 ') + r.amount + ' ×' + r.mult + ' 倍';
      });
      info.innerHTML = '<b>开牌结果</b><div class="results">' + lines.map(l => '<span>' + l + '</span>').join('') + '</div>';
    }
    renderActions();
  }

  function renderActions() {
    const box = $('#actions');
    box.innerHTML = '';
    if (state.phase === 'bet') {
      if (state.banker !== 0) {
        const label = document.createElement('span');
        label.className = 'wait';
        label.textContent = '下注倍数';
        box.append(label);
        for (const n of [1, 2, 3]) {
          const b = document.createElement('button');
          b.textContent = n + ' 倍';
          if (state.stake === n) b.classList.add('sel');
          b.onclick = () => { if (D.setStake(state, n)) { state.stake = n; beep(420, 0.03); render(); } };
          box.append(b);
        }
      }
      const go = document.createElement('button');
      go.className = 'primary';
      go.textContent = '开牌结算';
      go.onclick = () => {
        if (state.banker !== 0) state.players[0].stake = state.stake;
        const res = D.settle(state, Math.random);
        if (!res) return;
        const meRes = res.find(r => r.seat === 0);
        beep(meRes && meRes.delta > 0 ? 760 : 280, 0.1, meRes && meRes.delta > 0 ? 'triangle' : 'sawtooth', 0.05);
        render();
      };
      box.append(go);
    } else if (state.phase === 'reveal') {
      const next = document.createElement('button');
      next.className = 'primary';
      next.textContent = '下一局（换庄）';
      next.onclick = () => {
        const human = state.players[0];
        if (human.chips < 20) human.chips += 200;
        D.next(state, Math.random);
        beep(520, 0.04);
        render();
      };
      box.append(next);
    }
  }

  function start() {
    state = D.create();
    D.deal(state, Math.random);
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    window.ArcadeSolo?.active(true);
  }

  $('#start').onclick = () => { beep(560, 0.05); start(); };
  $('#restart').onclick = () => start();
  $('#backHome').onclick = () => {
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
    mode: '斗牛', status: state.phase === 'reveal' ? 'over' : 'playing', chips: state.players[0].chips,
    hands: state.players.map(p => p.cards.length), bet: state.stake, multiplier: state.players[0].hand ? state.players[0].hand.mult : 1
  });
})();
