'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('spider');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let suits = 1, state = null, selected = null, hint = null;
  const stats = store.get('stats', { wins: 0, played: 0 });
  let countedWin = false, winChime;
  const table = $('#table');
  let drag = null, suppressClick = false;
  const faces = document.createElement('template');
  faces.innerHTML = Array.from({ length: 52 }, (_, id) => Cards.front(id)).join('');
  const groups = Array.from({ length: 8 }, () => {
    const slot = document.createElement('span');
    slot.textContent = 'K–A';
    $('#groups').append(slot);
    return slot;
  });

  function showHome() {
    $('#bestline').innerHTML = '累计通关 <b>' + (stats.wins || 0) + '</b> 局';
  }

  function cardEl(c, idx, colIndex) {
    let el;
    if (c.up) {
      // 干瞪眼按 3…K、A、2 编号，每个点数依次为黑桃、红桃、梅花、方块。
      const id = ((c.r + 10) % 13) * 4 + c.s;
      el = faces.content.children[id].cloneNode(true);
      el.classList.add('up');
    } else {
      el = document.createElement('span');
      el.className = 'card back gdy-back';
    }
    el.dataset.col = colIndex;
    el.dataset.idx = idx;
    if (selected && selected.from === colIndex && idx >= selected.idx) el.classList.add('sel');
    return el;
  }

  function render() {
    clearDrag();
    table.innerHTML = '';
    // 牌堆
    $('#stockText').textContent = state.stock.length
      ? '牌堆 ' + state.stock.length + ' 张 · 可发 ' + Math.floor(state.stock.length / 10) + ' 轮'
      : '牌堆已空';
    $('#stock .mini').hidden = !state.stock.length;
    groups.forEach((slot, i) => slot.classList.toggle('complete', i < state.completed));

    for (let ci = 0; ci < 10; ci++) {
      const col = state.cols[ci];
      const el = document.createElement('div');
      const drop = hint ? hint.to === ci : selected && selected.from !== ci &&
        Spider.canDrop(state, state.cols[selected.from][selected.idx], ci);
      el.className = 'col' + (col.length ? '' : ' empty') + (drop ? ' drop' : '');
      el.dataset.col = ci;
      col.forEach((c, i) => el.append(cardEl(c, i, ci)));
      table.append(el);
    }
    $('#done').textContent = state.completed + ' / 8';
    $('#moves').textContent = state.moves;
    $('#score').textContent = state.score;
    $('#deals').textContent = Math.floor(state.stock.length / 10);
  }

  function clearFeedback() {
    clearTimeout(winChime);
    $('#toast').classList.remove('on');
    $('#toast').textContent = '';
  }

  function resetTurn() {
    selected = hint = null;
    clearFeedback();
    render();
  }

  function afterPlay() {
    resetTurn();
    if (!state.won) return;
    // 撤销会还原牌局，但同一局已经记过的胜利不再累加。
    if (!countedWin) {
      countedWin = true;
      stats.wins = (stats.wins || 0) + 1;
      store.set('stats', stats); showHome();
    }
    toast('🎉 恭喜通关！得分 ' + state.score, 4000);
    beep(660, 0.1);
    winChime = setTimeout(() => beep(880, 0.14), 110);
  }

  function start() {
    state = Spider.create(suits, Math.random);
    countedWin = false;
    $('#home').hidden = true; $('#play').hidden = false;
    resetTurn();
    window.ArcadeSolo?.active(true);
  }

  function move(from, idx, to) {
    if (!Spider.move(state, from, idx, to)) {
      return toast('这里放不下：只能放到点数大 1 的牌上，或空列');
    }
    beep(420, 0.05, 'triangle', 0.045);
    afterPlay();
  }

  function clickCol(ci, idx) {
    if (!state || state.won) return;
    if (selected) {
      if (selected.from !== ci) return move(selected.from, selected.idx, ci);
      if (idx < 0 || idx >= selected.idx) return resetTurn();
    }
    if (idx < 0) return;
    const col = state.cols[ci];
    if (!col[idx].up) return toast('暗牌不能移动');
    // 允许点选可整组拿起的牌。
    for (let k = idx; k < col.length; k++) {
      if (Spider.canPick(state, ci, k)) {
        clearFeedback();
        hint = null;
        selected = { from: ci, idx: k };
        beep(300, 0.025, 'sine', 0.025);
        render();
        return;
      }
    }
  }

  function autoMove(ci, idx) {
    if (!state || state.won || !Spider.canPick(state, ci, idx)) return;
    const to = Spider.autoMove(state, ci, idx);
    if (to < 0) return toast('没有可自动移动的位置');
    move(ci, idx, to);
  }

  // 按下只记录起点。超过手指轻微抖动的距离才拖动，点选和双击仍走 click。
  table.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || !state || state.won) return;
    suppressClick = false;
    const card = e.target.closest('.card.up');
    if (!card) return;
    const from = Number(card.dataset.col);
    let idx = Number(card.dataset.idx);
    if (selected?.from === from && idx >= selected.idx) idx = selected.idx;
    if (!Spider.canPick(state, from, idx)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, card, from, idx };
    card.setPointerCapture(e.pointerId);
  });

  function targetColumn(e) {
    return document.elementFromPoint(e.clientX, e.clientY)?.closest('#table .col');
  }

  table.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.cards) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.cards = Array.from(drag.card.parentElement.children).slice(drag.idx);
      for (const c of drag.cards) c.classList.add('dragging');
    }
    for (const c of drag.cards) c.style.translate = dx + 'px ' + dy + 'px';
    const target = targetColumn(e);
    if (target !== drag.target) {
      drag.target?.classList.remove('dragOver');
      drag.target = target;
      const to = Number(target?.dataset.col);
      if (target && to !== drag.from && Spider.canDrop(state, state.cols[drag.from][drag.idx], to)) {
        target.classList.add('dragOver');
      }
    }
  });

  function clearDrag() {
    if (!drag) return;
    const { id, card, cards, target } = drag;
    drag = null;
    if (card.hasPointerCapture(id)) card.releasePointerCapture(id);
    if (!cards) return;
    suppressClick = true;
    target?.classList.remove('dragOver');
    for (const c of cards) {
      c.style.translate = '';
      c.classList.remove('dragging');
    }
  }

  table.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { from, idx, cards } = drag;
    const target = cards && targetColumn(e);
    clearDrag();
    if (target && Number(target.dataset.col) !== from) move(from, idx, Number(target.dataset.col));
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    table.addEventListener(type, e => { if (drag?.id === e.pointerId) clearDrag(); });
  }
  window.addEventListener('blur', clearDrag);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') clearDrag(); });

  const tableWrap = $('.tableWrap');
  tableWrap.addEventListener('click', e => {
    if (e.target.closest('#stock')) {
      if (!state || state.won) return;
      if (Spider.drawStock(state)) {
        beep(360, 0.06, 'triangle', 0.04);
        afterPlay();
      } else toast(state.stock.length ? '有空列时不能发新牌' : '牌堆已经发完');
      return;
    }
    // 拖放松手后，浏览器可能仍向起点补发一次 click。
    if (suppressClick && e.detail) { suppressClick = false; return; }
    const colEl = e.target.closest('.col');
    if (!colEl) return;
    const ci = Number(colEl.dataset.col);
    const card = e.target.closest('.card');
    // The first click replaces the card, so use the second click's count.
    if (card && e.detail === 2 && (!selected || selected.from === ci)) return autoMove(ci, Number(card.dataset.idx));
    clickCol(ci, card ? Number(card.dataset.idx) : -1);
  });

  $('#suits').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    suits = Number(b.dataset.suits);
    store.set('suits', suits);
    for (const x of $('#suits').children) x.classList.toggle('sel', x === b);
  });
  const savedSuits = store.get('suits', 1);
  if ([2, 4].includes(savedSuits)) $('#suits [data-suits="' + savedSuits + '"]').click();
  $('#start').onclick = () => { beep(560, 0.05); start(); };
  $('#restart').onclick = () => askLeave('重开', start);
  $('#undo').onclick = () => {
    if (!state || !Spider.undo(state)) return toast('没有可以撤销的步骤');
    beep(300, 0.04);
    resetTurn();
  };
  $('#hint').onclick = () => {
    if (!state || state.won) return;
    clearFeedback();
    const h = Spider.hint(state);
    if (!h) {
      hint = selected = null;
      render();
      return toast('暂无新的建议，可自行移牌或撤销');
    }
    if (h.stock) { selected = hint = null; render(); return toast('可以点牌堆发新一轮牌了'); }
    hint = h; selected = { from: h.from, idx: h.idx };
    beep(520, 0.04);
    render();
  };
  const leave = $('#leaveGame');
  function askLeave(action, proceed) {
    if (!state || state.won) return proceed();
    clearDrag();
    $('#leaveTitle').textContent = '确定' + action + '吗？';
    $('#confirmLeave').textContent = '确认' + action;
    $('#confirmLeave').onclick = () => {
      if (!leave.open) return;
      leave.close();
      proceed();
    };
    leave.showModal();
  }
  $('#keepPlaying').onclick = () => leave.close();
  $('#backHome').onclick = () => askLeave('返回菜单', () => {
    clearFeedback();
    state = selected = hint = null;
    table.innerHTML = '';
    $('#play').hidden = true; $('#home').hidden = false;
    showHome();
    window.ArcadeSolo?.active(false);
  });
  $('.hallReturn').addEventListener('click', e => {
    if (!state || state.won || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const href = e.currentTarget.href;
    askLeave('返回街机厅', () => location.assign(href));
  });
  $('#guideBtn').onclick = () => {
    const d = $('#guide'); d.showModal();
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
  showHome();
  window.ArcadeSolo?.track?.('cards', () => state && {
    mode: state.suits + '花色', status: state.won ? 'won' : 'playing', moves: state.moves, score: state.score,
    completed: state.completed, stock: state.stock.length, piles: state.cols.map(c => c.length)
  });
})();
