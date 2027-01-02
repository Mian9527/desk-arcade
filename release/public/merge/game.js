'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('merge');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let game = null, undoStack = [], playing = false;
  let best = store.get('best', 0);

  const saved = () => store.get('save', null);
  function showHome() {
    $('#bestline').innerHTML = '最高分 <b>' + best + '</b>';
    const s = saved();
    const btn = $('#resume');
    if (s && !s.over && s.grid.some(Boolean)) {
      btn.hidden = false;
      $('#resumeInfo').textContent = '得分 ' + s.score + ' · 步数 ' + s.moves;
    } else btn.hidden = true;
  }

  function save() { if (game) store.set('save', { ...game, grid: game.grid.slice() }); }

  function render(popIdx = []) {
    const board = $('#board');
    board.innerHTML = '';
    for (let i = 0; i < 16; i++) {
      const v = game.grid[i];
      const d = document.createElement('div');
      d.className = 'tile' + (v ? ' v' + v : '');
      if (v >= 1024) d.classList.add('big');
      if (popIdx.includes(i)) d.classList.add('pop');
      d.textContent = v || '';
      board.append(d);
    }
    $('#score').textContent = game.score;
    $('#best').textContent = Math.max(best, game.score);
    $('#moves').textContent = game.moves;
    const ov = $('#overlay');
    if (game.over || (game.won && !game.keep)) {
      ov.hidden = false;
      if (game.won && !game.over) {
        $('#overTitle').textContent = '🎉 合成 2048！';
        $('#overText').textContent = '得分 ' + game.score + '，可以继续挑战更高数字。';
        $('#keep').hidden = false;
        $('#again').textContent = '重开一局';
      } else if (game.won) {
        $('#overTitle').textContent = '🎉 2048 完成';
        $('#overText').textContent = '最终得分 ' + game.score + '。';
        $('#keep').hidden = true;
        $('#again').textContent = '再来一局';
      } else {
        $('#overTitle').textContent = '棋盘满了';
        $('#overText').textContent = '没有可以合并的数字，本局得分 ' + game.score + '。';
        $('#keep').hidden = true;
        $('#again').textContent = '再来一局';
      }
    } else ov.hidden = true;
  }

  function start(fresh = true) {
    if (fresh) {
      game = Merge.create();
      save();
      undoStack = [];
    }
    playing = true;
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    window.ArcadeSolo?.active(true);
  }

  function move(dir) {
    if (!game || game.over || (game.won && !game.keep)) return;
    const snap = Merge.clone(game);
    const res = Merge.move(game, dir);
    if (!res.moved) return;
    undoStack.push(snap);
    if (undoStack.length > 20) undoStack.shift();
    if (game.score > best) { best = game.score; store.set('best', best); }
    if (res.gained) beep(360 + Math.min(6, Math.log2(res.gained)) * 70, 0.06, 'triangle', 0.05);
    else beep(220, 0.03, 'sine', 0.025);
    if (game.won && !game.keep && !game.over) beep(880, 0.12);
    save();
    render();
  }

  // 键盘
  window.addEventListener('keydown', e => {
    if ($('#play').hidden || document.querySelector('dialog[open]')) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', A: 'left', D: 'right', W: 'up', S: 'down' };
    const dir = map[e.key];
    if (!dir) return;
    e.preventDefault();
    move(dir);
  });

  // 触摸/鼠标滑动
  let sx = 0, sy = 0, tracking = false;
  const board = $('#board');
  board.addEventListener('pointerdown', e => {
    if ($('#play').hidden) return;
    tracking = true; sx = e.clientX; sy = e.clientY;
    board.setPointerCapture?.(e.pointerId);
  });
  board.addEventListener('pointerup', e => {
    if (!tracking) return;
    tracking = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  });
  board.addEventListener('pointercancel', () => { tracking = false; });

  $('#start').onclick = () => { beep(560, 0.05); start(true); };
  $('#resume').onclick = () => {
    const s = saved();
    if (!s) return;
    game = { ...s, grid: s.grid.slice() };
    undoStack = [];
    start(false);
  };
  $('#again').onclick = () => start(true);
  $('#restart').onclick = () => {
    if (!game || game.moves === 0) return start(true);
    start(true);
  };
  $('#undo').onclick = () => {
    if (!undoStack.length) return toast('没有可以撤销的步骤');
    game = undoStack.pop();
    game.keep = game.keep || false;
    save(); render();
    beep(300, 0.04);
  };
  $('#keep').onclick = () => {
    game.keep = true;
    save(); render();
  };
  $('#backHome').onclick = () => {
    playing = false;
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
    $('#soundBtn').setAttribute('aria-pressed', String(sound));
    if (!$('#soundBtn').hasAttribute('aria-label')) $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  };
  $('#soundBtn').setAttribute('aria-pressed', String(sound));
  $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  showHome();
  window.ArcadeSolo?.track?.('puzzle', () => game && {
    mode: 'merge', status: game.over ? 'over' : game.won ? 'won' : 'playing',
    score: game.score, moves: game.moves, grid: game.grid.slice()
  });
})();
