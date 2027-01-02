'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('fourline');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  const LEVEL_TEXT = { 1: '轻松', 2: '标准', 3: '挑战' };
  let mode = 'first', level = 2, state = null, history = [], busy = false, wins = store.get('wins', { 1: 0, 2: 0 });

  function humanColor() { return mode === 'first' ? 1 : mode === 'second' ? 2 : 0; }
  function isHumanTurn() { return mode === 'two' || state.turn === humanColor(); }

  function render() {
    const board = $('#board');
    board.innerHTML = '';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
      const i = r * 7 + c;
      const d = document.createElement('div');
      d.className = 'cell' + (state.line.includes(i) ? ' win' : '');
      d.dataset.c = c;
      d.setAttribute('aria-label', '第 ' + (r + 1) + ' 行第 ' + (c + 1) + ' 列');
      const v = state.cells[i];
      if (v) {
        const disc = document.createElement('div');
        disc.className = 'disc p' + v;
        d.append(disc);
      }
      board.append(d);
    }
    $('#score1').textContent = wins[1] || 0;
    $('#score2').textContent = wins[2] || 0;
    $('#turnText').textContent = state.over ? '结束' : state.turn === 1 ? '红方' : '黄方';
    $('#levelText').textContent = mode === 'two' ? '双人' : LEVEL_TEXT[level];
    $('#tip').textContent = state.over ? '点击「再来一局」继续' : '点击任意一列落子 · 棋子会落到该列最底部空位';
    const ov = $('#overlay');
    if (state.over) {
      ov.hidden = false;
      let title;
      if (!state.winner) title = '平局';
      else if (mode === 'two') title = (state.winner === 1 ? '红方' : '黄方') + '获胜';
      else title = state.winner === humanColor() ? '🎉 你赢了！' : '电脑获胜';
      $('#overTitle').textContent = title;
      $('#overText').textContent = state.winner ? (state.winner === 1 ? '红方' : '黄方') + '连成四子，共下 ' + state.moves.length + ' 手。' : '棋盘已满，共下 ' + state.moves.length + ' 手。';
    } else ov.hidden = true;
  }

  const snap = () => FourLine.clone(state);

  function finish() {
    if (state.winner) {
      wins[state.winner] = (wins[state.winner] || 0) + 1;
      store.set('wins', wins);
      beep(state.winner === 1 ? 660 : 520, 0.14, 'triangle', 0.05);
    } else beep(300, 0.12);
    render();
  }

  function drop(c) {
    if (!state || state.over || busy || !isHumanTurn()) return;
    if (FourLine.dropRow(state.cells, c) < 0) return toast('这一列已满，请选其他列');
    history.push(snap());
    if (history.length > 50) history.shift();
    FourLine.play(state, c);
    beep(260 + state.moves.length * 12, 0.05, 'sine', 0.04);
    render();
    if (state.over) { finish(); return; }
    schedule();
  }

  function schedule() {
    if (!state || state.over) return;
    if (isHumanTurn()) { busy = false; render(); return; }
    busy = true;
    setTimeout(() => {
      if (!state || state.over || isHumanTurn()) { busy = false; return; }
      const c = FourLine.ai(state, level);
      if (c < 0) { busy = false; return; }
      history.push(snap());
      FourLine.play(state, c);
      beep(300, 0.05, 'sine', 0.04);
      busy = false;
      render();
      if (state.over) { finish(); return; }
      schedule();
    }, 300);
  }

  function start() {
    state = FourLine.create();
    history = []; busy = false;
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    window.ArcadeSolo?.active(true);
    if (!isHumanTurn()) schedule();
  }

  $('#board').addEventListener('click', e => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    drop(Number(cell.dataset.c));
  });

  $('#modes').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    mode = b.dataset.mode;
    if (mode !== 'two') store.set('mode', mode);
    for (const x of $('#modes').children) x.classList.toggle('sel', x === b);
  });
  $('#levels').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    level = Number(b.dataset.level);
    store.set('level', level);
    for (const x of $('#levels').children) x.classList.toggle('sel', x === b);
  });
  for (const button of $('#modes').children) if (button.dataset.mode === store.get('mode', mode)) button.click();
  for (const button of $('#levels').children) if (Number(button.dataset.level) === store.get('level', level)) button.click();
  $('#start').onclick = () => { beep(560, 0.05); start(); };
  $('#again').onclick = () => start();
  const leave = $('#leave');
  function confirmLeave(label, action) {
    if (!state || state.over) return action();
    $('#proceed').textContent = label;
    $('#proceed').onclick = () => {
      leave.close();
      action();
    };
    leave.showModal();
  }
  $('#stay').onclick = () => leave.close();
  $('header a').addEventListener('click', e => {
    if (!state || state.over) return;
    e.preventDefault();
    const href = e.currentTarget.href;
    confirmLeave('返回上一级', () => location.assign(href));
  });
  $('#restart').onclick = () => confirmLeave('重新开局', start);
  $('#undo').onclick = () => {
    if (busy) return;
    if (!history.length) return toast('没有可以悔的棋');
    state = history.pop();
    if (mode !== 'two' && state.turn !== humanColor() && history.length) state = history.pop();
    busy = false;
    beep(300, 0.04);
    render();
  };
  $('#backHome').onclick = () => confirmLeave('返回菜单', backHome);
  $('#toHome').onclick = () => backHome();
  function backHome() {
    state = null; busy = false;
    $('#play').hidden = true; $('#home').hidden = false;
    window.ArcadeSolo?.active(false);
  }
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
  window.ArcadeSolo?.track?.('board', () => state && {
    mode, status: state.over ? 'over' : 'playing', winner: state.winner, board: [...state.cells], turn: state.turn, moves: state.moves
  });
})();
