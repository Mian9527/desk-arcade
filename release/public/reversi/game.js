'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('reversi');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  const LEVEL_TEXT = { 1: '轻松', 2: '标准', 3: '挑战' };
  let mode = 'black', level = 2, state = null, human = 1, history = [], busy = false;

  function humanColor() { return mode === 'black' ? 1 : mode === 'white' ? 2 : 0; }
  function isHumanTurn() { return mode === 'two' || state.turn === humanColor(); }

  function render() {
    const board = $('#board');
    board.innerHTML = '';
    const legal = !state.over && isHumanTurn() ? Reversi.legal(state.board, state.turn) : [];
    for (let i = 0; i < 64; i++) {
      const d = document.createElement('div');
      d.className = 'cell' + (legal.includes(i) ? ' legal' : '') + (state.last === i ? ' last' : '');
      d.dataset.i = i;
      const v = state.board[i];
      if (v) {
        const disc = document.createElement('div');
        disc.className = 'disc ' + (v === 1 ? 'b' : 'w');
        d.append(disc);
      }
      d.setAttribute('aria-label', '第 ' + (Math.floor(i / 8) + 1) + ' 行第 ' + (i % 8 + 1) + ' 列' + (v ? (v === 1 ? '，黑子' : '，白子') : legal.includes(i) ? '，可落子' : '，空'));
      board.append(d);
    }
    const c = Reversi.counts(state.board);
    $('#blackCount').textContent = c.black;
    $('#whiteCount').textContent = c.white;
    $('#turnText').textContent = state.over ? '终局' : (state.turn === 1 ? '黑方' : '白方');
    $('#levelText').textContent = mode === 'two' ? '双人' : LEVEL_TEXT[level];
    $('#tip').textContent = state.passed && !state.over ? '对方无子可下，已自动跳过' : '点击有圆点的位置落子 · 无子可下时自动跳过';
    if (state.over) {
      const ov = $('#overlay');
      ov.hidden = false;
      let title;
      if (c.black === c.white) title = '平局';
      else if (mode === 'two') title = (c.black > c.white ? '黑方' : '白方') + '获胜';
      else title = ((c.black > c.white) === (humanColor() === 1)) ? '🎉 你赢了！' : '电脑获胜';
      $('#overTitle').textContent = title;
      $('#overText').textContent = '黑 ' + c.black + ' 子 · 白 ' + c.white + ' 子';
    } else $('#overlay').hidden = true;
  }

  function snap() { return Reversi.clone(state); }

  function doMove(i) {
    if (!state || state.over || busy) return;
    const before = snap();
    if (!Reversi.play(state, i)) return;
    history.push(before);
    if (history.length > 60) history.shift();
    beep(420 + (state.board[i] === 1 ? 0 : 60), 0.04, 'triangle', 0.04);
    render();
    schedule();
  }

  function schedule() {
    if (!state || state.over) return;
    if (state.passed) toast('对方无子可下，跳过一轮');
    if (isHumanTurn()) { busy = false; render(); return; }
    busy = true;
    setTimeout(() => {
      if (!state || state.over || isHumanTurn()) { busy = false; return; }
      const m = Reversi.ai(state, level);
      if (m < 0) { busy = false; return; }
      history.push(snap());
      Reversi.play(state, m);
      beep(400, 0.04, 'triangle', 0.04);
      busy = false;
      render();
      if (state.over) { beep(state.winner === 0 ? 660 : 300, 0.12); return; }
      schedule();
    }, 320);
  }

  function start() {
    state = Reversi.create();
    history = []; busy = false;
    human = humanColor();
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    window.ArcadeSolo?.active(true);
    if (!isHumanTurn()) schedule();
  }

  $('#board').addEventListener('click', e => {
    const cell = e.target.closest('.cell');
    if (!cell || !state || state.over) return;
    if (busy || !isHumanTurn()) return toast('请等待电脑落子');
    const i = Number(cell.dataset.i);
    if (state.board[i]) return toast('这里已有棋子，请选有圆点的空格');
    if (!Reversi.legal(state.board, state.turn).includes(i)) return toast('这里无法夹住对方棋子，请选有圆点的空格');
    doMove(i);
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
  function confirmLoss(label, action) {
    if (!state || state.over) return action();
    const dialog = $('#leave');
    $('#confirmLeave').textContent = label;
    $('#confirmLeave').onclick = () => {
      dialog.close();
      action();
    };
    dialog.showModal();
  }
  $('#cancelLeave').onclick = () => $('#leave').close();
  const parentLink = $('header a');
  parentLink.onclick = e => {
    if (!state || state.over || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    confirmLoss('返回上一级', () => location.assign(parentLink.href));
  };
  $('#restart').onclick = () => confirmLoss('重新开局', start);
  $('#undo').onclick = () => {
    if (busy) return;
    if (!history.length) return toast('没有可以悔的棋');
    // 双人退一步；人机一直退到重新轮到己方为止。
    do { state = history.pop(); } while (history.length && mode !== 'two' && state.turn !== humanColor());
    busy = false;
    beep(300, 0.04);
    render();
  };
  $('#backHome').onclick = () => confirmLoss('返回菜单', backHome);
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
    mode, status: state.over ? 'over' : 'playing', board: [...state.board], turn: state.turn, moves: history.length
  });
})();
