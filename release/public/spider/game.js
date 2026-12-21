'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('spider');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let suits = 1, state = null, selected = null, hint = null;
  let stats = store.get('stats', { wins: 0, played: 0 });
  ArcadeKit.deck($('#deck'));

  function showHome() {
    $('#bestline').innerHTML = '累计通关 <b>' + (stats.wins || 0) + '</b> 局';
  }

  function cardEl(c, idx, colIndex) {
    const el = document.createElement('div');
    if (!c.up) {
      el.className = 'card back';
      el.innerHTML = ArcadeKit.cardSvg(52);
    } else {
      el.className = 'card up';
      el.innerHTML = ArcadeKit.cardSvg(c.s * 13 + (c.r - 1));
    }
    el.dataset.col = colIndex;
    el.dataset.idx = idx;
    if (selected && selected.from === colIndex && idx >= selected.idx) el.classList.add('sel');
    return el;
  }

  function render() {
    const table = $('#table');
    table.innerHTML = '';
    // 牌堆
    $('#stockRow').innerHTML = '<div class="stock" id="stock"><div class="mini"></div><span>' +
      (state.stock.length ? '牌堆 ' + state.stock.length + ' 张 · 可发 ' + Math.floor(state.stock.length / 10) + ' 轮' : '牌堆已空') + '</span></div>';

    for (let ci = 0; ci < 10; ci++) {
      const col = state.cols[ci];
      const el = document.createElement('div');
      el.className = 'col' + (col.length === 0 ? ' empty' : '') + (hint && hint.to === ci ? ' drop' : '') + (selected && selected.from !== ci && selected.to === ci ? ' drop' : '');
      el.dataset.col = ci;
      col.forEach((c, i) => el.append(cardEl(c, i, ci)));
      table.append(el);
    }
    $('#done').textContent = state.completed + ' / 8';
    $('#moves').textContent = state.moves;
    $('#score').textContent = state.score;
    $('#deals').textContent = Math.floor(state.stock.length / 10);
    if (state.won) {
      stats.wins = (stats.wins || 0) + 1;
      store.set('stats', stats); showHome();
      setTimeout(() => toast('🎉 恭喜通关！得分 ' + state.score, 4000), 60);
      beep(660, 0.1); setTimeout(() => beep(880, 0.14), 110);
    }
  }

  function start() {
    state = Spider.create(suits, Math.random);
    selected = null; hint = null;
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    window.ArcadeSolo?.active(true);
  }

  function clickCol(ci, idx) {
    if (!state || state.won) return;
    hint = null;
    // 有选中的牌串：优先尝试移到这一列。
    if (selected) {
      if (selected.from === ci && idx >= selected.idx) { selected = null; render(); return; }
      if (selected.from !== ci) {
        if (Spider.move(state, selected.from, selected.idx, ci)) {
          beep(420, 0.05, 'triangle', 0.045);
          selected = null;
          render();
          return;
        }
        toast('这里放不下：只能放到点数大 1 的牌上，或空列');
      }
      selected = null;
    }
    if (idx < 0) return;
    const col = state.cols[ci];
    // 允许点选可整组拿起的牌。
    for (let k = idx; k < col.length; k++) {
      if (Spider.canPick(state, ci, k)) {
        selected = { from: ci, idx: k };
        beep(300, 0.025, 'sine', 0.025);
        render();
        return;
      }
    }
    if (!col[idx].up) toast('暗牌不能移动');
  }

  function autoMove(ci, idx) {
    if (!state || state.won) return;
    const col = state.cols[ci];
    if (!col[idx] || !col[idx].up) return;
    let from = idx;
    // 双击的是牌串中的一张时，尝试移动从它开始的牌串。
    if (!Spider.canPick(state, ci, from)) return;
    const to = Spider.autoMove(state, ci, from);
    if (to < 0) return toast('没有可自动移动的位置');
    if (Spider.move(state, ci, from, to)) {
      selected = null; hint = null;
      beep(420, 0.05, 'triangle', 0.045);
      render();
    }
  }

  const tableWrap = $('.tableWrap');
  tableWrap.addEventListener('click', e => {
    if (e.target.closest('#stock')) {
      if (!state || state.won) return;
      if (Spider.drawStock(state)) {
        selected = null; hint = null;
        beep(360, 0.06, 'triangle', 0.04);
        render();
      } else toast(state.stock.length ? '有空列时不能发新牌' : '牌堆已经发完');
      return;
    }
    const colEl = e.target.closest('.col');
    if (!colEl) return;
    const ci = Number(colEl.dataset.col);
    const card = e.target.closest('.card');
    // The first click replaces the card, so use the second click's count.
    if (card && e.detail === 2) return autoMove(ci, Number(card.dataset.idx));
    clickCol(ci, card ? Number(card.dataset.idx) : -1);
  });

  $('#suits').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    suits = Number(b.dataset.suits);
    for (const x of $('#suits').children) x.classList.toggle('sel', x === b);
  });
  $('#start').onclick = () => { beep(560, 0.05); start(); };
  $('#restart').onclick = () => start();
  $('#undo').onclick = () => {
    if (!state || !Spider.undo(state)) return toast('没有可以撤销的步骤');
    selected = null; hint = null;
    beep(300, 0.04);
    render();
  };
  $('#hint').onclick = () => {
    if (!state || state.won) return;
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
  $('#backHome').onclick = () => {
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
    $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  };
  $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  showHome();
  window.ArcadeSolo?.track?.('cards', () => state && {
    mode: state.suits + '花色', status: state.won ? 'won' : 'playing', moves: state.moves, score: state.score,
    completed: state.completed, stock: state.stock.length, piles: state.cols.map(c => c.length)
  });
})();
