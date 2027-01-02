'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('freecell');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  const SUITS = ['♠', '♥', '♣', '♦'];
  let state = null, selected = null, hint = null, seed = store.get('seed', 1);
  const stats = store.get('stats', { wins: 0, bestMoves: {} });
  let winCounted = false, winToastTimer, winSoundTimer;
  const deck = document.createElement('template');
  deck.innerHTML = Array.from({ length: 52 }, (_, id) => Cards.front(id)).join('');

  function showHome() {
    $('#seedInput').value = seed;
    showStats(seed);
  }

  function showStats(number) {
    const b = stats.bestMoves?.[number];
    $('#bestline').innerHTML = '累计通关 <b>' + (stats.wins || 0) + '</b> 局' + (b ? '　本局号最佳 <b>' + b + '</b> 步' : '');
  }

  function cardFace(c, isSelected = false) {
    // 干瞪眼按 3 … K、A、2 排列，每个点数内的花色顺序与空当接龙相同。
    const rank = c.r < 3 ? c.r + 13 : c.r;
    const card = deck.content.children[(rank - 3) * 4 + c.s].cloneNode(true);
    if (isSelected) card.classList.add('sel');
    return card;
  }

  function render() {
    const freeBox = $('#free');
    freeBox.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const slot = document.createElement('div');
      slot.className = 'slot' + (selected && selected.type === 'col' && selected.count === 1 && !hint && !state.free[i] ? ' drop' : '') + (hint && hint.type === 'toFree' && hint.cell === i ? ' hint' : '');
      slot.dataset.free = i;
      if (state.free[i]) slot.append(cardFace(state.free[i], selected?.type === 'free' && selected.i === i));
      freeBox.append(slot);
    }
    const foundBox = $('#found');
    foundBox.innerHTML = '';
    for (let s = 0; s < 4; s++) {
      const slot = document.createElement('div');
      slot.className = 'slot found' + (hint?.suit === s ? ' hint' : '');
      slot.dataset.found = s;
      slot.dataset.suit = SUITS[s];
      if (state.found[s] > 0) {
        const c = { r: state.found[s], s };
        slot.append(cardFace(c));
        slot.dataset.suit = '';
      }
      foundBox.append(slot);
    }
    const tab = $('#tableau');
    tab.innerHTML = '';
    for (let ci = 0; ci < 8; ci++) {
      const col = state.cols[ci];
      const el = document.createElement('div');
      el.className = 'col' + (col.length === 0 ? ' empty' : '') + (hint && hint.to === ci && ci >= 0 ? ' drop' : '');
      el.dataset.col = ci;
      col.forEach((c, idx) => {
        const isSel = selected && selected.type === 'col' && selected.col === ci && idx >= col.length - selected.count;
        const card = cardFace(c, isSel);
        card.dataset.col = ci;
        card.dataset.idx = idx;
        el.append(card);
      });
      tab.append(el);
    }
    let total = 0;
    for (const v of state.found) total += v;
    $('#progress').textContent = total + ' / 52';
    $('#moves').textContent = state.moves;
    $('#seedText').textContent = state.seed;
  }

  function clearFeedback() {
    clearTimeout(winToastTimer);
    clearTimeout(winSoundTimer);
    const el = $('#toast');
    el.classList.remove('on');
    el.textContent = '';
  }

  function renderMove() {
    render();
    if (!state.won) return;
    // 撤销只恢复牌局，累计通关按开局次数去重，最佳步数仍可改善。
    const { seed, moves } = state;
    stats.bestMoves ??= {};
    const improved = !stats.bestMoves[seed] || moves < stats.bestMoves[seed];
    if (!winCounted || improved) {
      if (!winCounted) stats.wins = (stats.wins || 0) + 1;
      winCounted = true;
      if (improved) stats.bestMoves[seed] = moves;
      store.set('stats', stats);
      showStats(seed);
    }
    beep(660, 0.1);
    winSoundTimer = setTimeout(() => beep(880, 0.14), 110);
    winToastTimer = setTimeout(() => toast('🎉 通关！' + moves + ' 步收齐 52 张牌', 3600), 60);
  }

  function afterMove(ok) {
    if (!ok) return false;
    // One undo restores the position before the player's move and its automatic follow-ups.
    const historyLength = state.history.length;
    const auto = Freecell.autoPlay(state);
    state.history.length = historyLength;
    selected = null; hint = null;
    beep(auto ? 560 : 420, 0.045, 'triangle', 0.04);
    renderMove();
    return true;
  }

  function start(s) {
    clearFeedback();
    winCounted = false;
    seed = Math.max(1, Math.min(999999, Math.floor(s) || 1));
    store.set('seed', seed);
    state = Freecell.create(seed);
    selected = null; hint = null;
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    window.ArcadeSolo?.active(true);
  }

  function clickCard(ci, idx) {
    if (!state || state.won) return;
    hint = null;
    const col = state.cols[ci];
    if (selected) {
      if (selected.type === 'free') {
        if (Freecell.moveFreeToCol(state, selected.i, ci)) { afterMove(true); return; }
        selected = null;
      } else if (selected.type === 'col') {
        if (selected.col === ci) { selected = null; render(); return; }
        if (Freecell.moveColToCol(state, selected.col, selected.count, ci)) { afterMove(true); return; }
        toast('这组牌放不到这里');
        selected = null;
      }
    }
    if (idx < 0) { render(); return; }
    // 从点击的牌开始向上取最长可移动牌串。
    const run = col.slice(idx);
    if (!Freecell.canRun(run)) { selected = null; render(); return; }
    selected = { type: 'col', col: ci, count: run.length };
    beep(300, 0.025, 'sine', 0.025);
    render();
  }

  function dbl(ci, idx) {
    if (!state || state.won) return;
    const col = state.cols[ci];
    if (idx !== col.length - 1) return;
    selected = null; hint = null;
    if (Freecell.moveToFoundation(state, { type: 'col', i: ci })) return afterMove(true);
    // 尝试移到合适的列或自由格。
    for (let to = 0; to < 8; to++) {
      if (to !== ci && Freecell.moveColToCol(state, ci, 1, to)) return afterMove(true);
    }
    for (let cell = 0; cell < 4; cell++) {
      if (Freecell.moveColToFree(state, ci, cell)) return afterMove(true);
    }
    toast('这张牌暂时没有可去的位置');
  }

  const wrap = $('.boardWrap');
  wrap.addEventListener('click', e => {
    if (!state || state.won) return;
    const card = e.target.closest('.card');
    // Selection redraws the card before the browser can dispatch dblclick.
    if (e.detail === 2 && card?.dataset.col !== undefined) {
      return dbl(Number(card.dataset.col), Number(card.dataset.idx));
    }
    const freeSlot = e.target.closest('.slot[data-free]');
    const foundSlot = e.target.closest('.slot[data-found]');
    const colEl = e.target.closest('.col');
    hint = null;
    if (freeSlot) {
      const cell = Number(freeSlot.dataset.free);
      if (selected) {
        if (selected.type === 'col' && selected.count === 1 && Freecell.moveColToFree(state, selected.col, cell)) return afterMove(true);
        if (selected.type === 'free' && selected.i === cell) { selected = null; render(); return; }
        if (state.free[cell]) toast('这个自由格已经占用');
        selected = null;
        render();
        return;
      }
      if (state.free[cell]) { selected = { type: 'free', i: cell }; beep(300, 0.025, 'sine', 0.025); render(); }
      return;
    }
    if (foundSlot) {
      const suit = Number(foundSlot.dataset.found);
      if (!selected) return;
      if (selected.type === 'free') {
        if (Freecell.moveToFoundation(state, { type: 'free', i: selected.i })) return afterMove(true);
      } else if (selected.type === 'col') {
        if (Freecell.moveToFoundation(state, { type: 'col', i: selected.col })) return afterMove(true);
        // 选中的是整串时，只尝试最上面那张。
        const ci = selected.col;
        selected = { type: 'col', col: ci, count: 1 };
        if (Freecell.moveToFoundation(state, { type: 'col', i: ci })) return afterMove(true);
      }
      selected = null;
      toast('回收位要按花色从 A 到 K 依次放牌');
      render();
      return;
    }
    if (colEl) {
      const ci = Number(colEl.dataset.col);
      if (card && card.dataset.col !== undefined) clickCard(Number(card.dataset.col), Number(card.dataset.idx));
      else if (selected && selected.type === 'col' && Freecell.moveColToCol(state, selected.col, selected.count, ci)) afterMove(true);
      else if (selected && selected.type === 'free' && Freecell.moveFreeToCol(state, selected.i, ci)) afterMove(true);
      else if (selected) { selected = null; render(); }
    }
  });

  $('#seedInput').oninput = e => {
    const value = Number(e.target.value);
    seed = value || 1;
    showStats(value);
  };
  $('#randomSeed').onclick = () => {
    seed = Math.floor(Math.random() * 999999) + 1;
    showHome();
  };
  $('#start').onclick = () => { beep(560, 0.05); start(seed); };
  $('#restart').onclick = () => start(state ? state.seed : seed);
  $('#autoBtn').onclick = () => {
    if (!state || state.won) return;
    const n = Freecell.autoPlay(state);
    if (n) { beep(560, 0.05, 'triangle', 0.04); renderMove(); }
    else toast('现在没有可安全自动回收的牌');
  };
  $('#undo').onclick = () => {
    if (!state || !Freecell.undo(state)) return toast('没有可以撤销的步骤');
    clearFeedback();
    selected = null; hint = null;
    beep(300, 0.04);
    render();
  };
  $('#hint').onclick = () => {
    if (!state || state.won) return;
    const h = Freecell.hint(state);
    if (!h) {
      hint = selected = null;
      render();
      return toast('暂无新的建议，可自行移牌或撤销');
    }
    hint = h;
    if (h.type === 'foundation') {
      const card = h.from.type === 'free' ? state.free[h.from.i] : state.cols[h.from.i].at(-1);
      hint = { suit: card.s };
      if (h.from.type === 'free') selected = { type: 'free', i: h.from.i };
      else { selected = { type: 'col', col: h.from.i, count: 1 }; }
    } else if (h.type === 'move') selected = { type: 'col', col: h.from, count: h.count };
    else if (h.type === 'toFree') selected = { type: 'col', col: h.from, count: 1 };
    else if (h.type === 'moveFree') selected = { type: 'free', i: h.cell };
    beep(520, 0.04);
    render();
  };
  $('#backHome').onclick = () => {
    clearFeedback();
    state = null; selected = null;
    $('#play').hidden = true; $('#home').hidden = false;
    showHome();
    window.ArcadeSolo?.active(false);
  };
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
    mode: 'seed' + state.seed, status: state.won ? 'won' : 'playing', moves: state.moves,
    found: state.found.reduce((a, b) => a + b, 0), piles: state.cols.map(c => c.length)
  });
})();
