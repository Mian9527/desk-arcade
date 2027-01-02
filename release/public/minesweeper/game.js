'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('minesweeper');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  const LEVEL_TEXT = { beginner: '初级', intermediate: '中级', expert: '高级' };
  let level = store.get('level', 'beginner');
  if (!LEVEL_TEXT[level]) level = 'beginner';
  let game = null, timer = null, flagMode = false, pressed = null;

  function bests() { return store.get('best', {}); }
  function showBests() {
    const b = bests();
    const parts = Object.keys(LEVEL_TEXT).map(k => {
      const v = b[k];
      return LEVEL_TEXT[k] + ' <b>' + (v ? v + ' 秒' : '—') + '</b>';
    });
    $('#bestline').innerHTML = '最佳成绩：' + parts.join('　');
  }

  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function startTimer() {
    stopTimer();
    timer = setInterval(() => {
      if (!game || game.over) { stopTimer(); return; }
      game.time++;
      $('#clock').textContent = String(game.time).padStart(3, '0');
    }, 1000);
  }

  function syncHud() {
    $('#mineCount').textContent = Math.max(0, game.mines - game.flagsUsed);
    $('#clock').textContent = String(game.time).padStart(3, '0');
    $('#levelName').textContent = LEVEL_TEXT[game.level];
    $('#flagMode').setAttribute('aria-pressed', String(flagMode));
    $('#flagMode').classList.toggle('sel', flagMode);
  }

  function cellText(i) {
    if (game.flags[i] && !game.opened[i]) return '⚑';
    if (!game.opened[i]) return '';
    if (game.mine[i]) return '✹';
    const n = game.counts ? game.counts[i] : 0;
    return n ? String(n) : '';
  }

  function paintCell(el, i) {
    el.className = 'cell';
    el.textContent = cellText(i);
    el.removeAttribute('aria-label');
    if (game.opened[i]) {
      el.classList.add('open');
      if (game.mine[i]) {
        el.classList.add('boom');
        if (i !== game.exploded) el.classList.add('dim');
      } else if (game.counts && game.counts[i]) el.classList.add('n' + game.counts[i]);
    } else if (game.flags[i]) el.classList.add('flag');
    if (game.over && !game.won && game.flags[i] && !game.mine[i] && !game.opened[i]) el.classList.add('wrong');
    const label = game.opened[i]
      ? (game.mine[i] ? '地雷' : (game.counts && game.counts[i] ? '已翻开，周围 ' + game.counts[i] + ' 颗雷' : '已翻开，空白'))
      : (game.flags[i] ? '已插旗' : '未翻开');
    el.setAttribute('aria-label', label);
  }

  function renderAll() {
    const board = $('#board');
    board.innerHTML = '';
    board.style.setProperty('--cols',game.cols);
    board.style.setProperty('--rows',game.rows);
    board.style.gridTemplateColumns = 'repeat(' + game.cols + ', max-content)';
    for (let i = 0; i < game.rows * game.cols; i++) {
      const el = document.createElement('button');
      el.type = 'button';
      el.dataset.i = i;
      el.setAttribute('role', 'gridcell');
      paintCell(el, i);
      board.append(el);
    }
    syncHud();
  }

  function refresh(changed) {
    const cells = $('#board').children;
    if (changed && changed.length) {
      for (const i of changed) if (cells[i]) paintCell(cells[i], i);
    } else {
      for (let i = 0; i < cells.length; i++) paintCell(cells[i], i);
    }
    syncHud();
  }

  function finish(won) {
    stopTimer();
    if (won) {
      const b = bests();
      if (!b[game.level] || game.time < b[game.level]) {
        b[game.level] = game.time;
        store.set('best', b);
        showBests();
        toast('🎉 排雷成功！' + game.time + ' 秒，刷新最佳成绩');
      } else toast('🎉 排雷成功！用时 ' + game.time + ' 秒');
      beep(660, 0.09); setTimeout(() => beep(880, 0.12), 90);
    } else {
      beep(160, 0.22, 'sawtooth', 0.07);
      toast('💥 踩到地雷了，再来一局');
    }
    refresh();
  }

  function newGame() {
    stopTimer();
    game = Minesweeper.create(level);
    flagMode = false;
    $('#play').hidden = false;
    $('#home').hidden = true;
    renderAll();
    window.ArcadeSolo?.active(true);
  }

  function clickCell(i) {
    if (!game || game.over) return;
    if (flagMode || pressed === 'flag') {
      if (Minesweeper.toggleFlag(game, i)) { beep(520, 0.04, 'triangle', 0.04); refresh([i]); }
      return;
    }
    if (game.opened[i]) {
      // 已翻开的数字：周围旗数吻合时展开。
      if (game.counts && game.counts[i]) {
        const changed = Minesweeper.chord(game, i);
        if (changed.length) {
          refresh();
          if (game.over) finish(game.won);
        }
      }
      return;
    }
    const first = !game.started;
    const changed = Minesweeper.reveal(game, i);
    if (first && game.started) startTimer();
    if (game.over) { finish(game.won); return; }
    if (changed.length) {
      beep(first ? 440 : 500 + Math.min(6, changed.length) * 30, 0.035, 'sine', 0.035);
      refresh(changed);
    }
  }

  function toggleFlag(i) {
    if (!game || game.over) return;
    if (Minesweeper.toggleFlag(game, i)) { beep(520, 0.04, 'triangle', 0.04); refresh([i]); }
  }

  const boardEl = $('#board');
  boardEl.addEventListener('click', e => {
    const btn = e.target.closest('.cell');
    if (!btn || longFired) { longFired = false; return; }
    clickCell(Number(btn.dataset.i));
  });
  boardEl.addEventListener('contextmenu', e => {
    const btn = e.target.closest('.cell');
    if (!btn) return;
    e.preventDefault();
    toggleFlag(Number(btn.dataset.i));
  });
  boardEl.addEventListener('dblclick', e => {
    const btn = e.target.closest('.cell');
    if (!btn) return;
    const i = Number(btn.dataset.i);
    if (game && game.opened[i] && game.counts && game.counts[i] && !game.over) {
      const changed = Minesweeper.chord(game, i);
      if (changed.length) { refresh(); if (game.over) finish(game.won); }
    }
  });
  let longTimer = null, longFired = false;
  boardEl.addEventListener('pointerdown', e => {
    const btn = e.target.closest('.cell');
    if (!btn || e.pointerType === 'mouse') return;
    longFired = false;
    longTimer = setTimeout(() => {
      longFired = true;
      toggleFlag(Number(btn.dataset.i));
    }, 480);
  });
  const cancelLong = () => { clearTimeout(longTimer); longTimer = null; };
  boardEl.addEventListener('pointerup', cancelLong);
  boardEl.addEventListener('pointercancel', cancelLong);
  boardEl.addEventListener('pointerleave', cancelLong);

  $('#levels').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    level = b.dataset.level;
    store.set('level', level);
    for (const x of $('#levels').children) x.classList.toggle('sel', x === b);
  });
  $('#start').onclick = () => { beep(600, 0.05); newGame(); };
  $('#restart').onclick = () => newGame();
  $('#backHome').onclick = () => {
    stopTimer();
    $('#play').hidden = true; $('#home').hidden = false;
    window.ArcadeSolo?.active(false);
  };
  $('#flagMode').onclick = () => {
    flagMode = !flagMode;
    $('#flagMode').classList.toggle('sel', flagMode);
    $('#flagMode').setAttribute('aria-pressed', String(flagMode));
  };
  $('#guideBtn').onclick = () => {
    const d = $('#guide'); d.showModal();
    window.ArcadeSolo?.guide?.('#guideTitle', '#guideClose');
  };
  $('#guideClose').onclick = () => $('#guide').close();
  $('#soundBtn').onclick = () => {
    sound = !sound; store.set('sound', sound);
    $('#soundBtn').setAttribute('aria-pressed', String(sound));
    if (!$('#soundBtn').hasAttribute('aria-label')) $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  };
  $('#soundBtn').setAttribute('aria-pressed', String(sound));
  $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');

  for (const b of $('#levels').children) b.classList.toggle('sel', b.dataset.level === level);
  showBests();
  window.ArcadeSolo?.track?.('puzzle', () => game && {
    mode: game.level, status: game.won ? 'won' : game.over ? 'lost' : game.started ? 'playing' : 'ready',
    time: game.time, flags: game.flagsUsed, opened: game.openedCount, mines: game.mines
  });
})();
