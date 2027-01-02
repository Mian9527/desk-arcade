'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('huarong');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let layoutIndex = store.get('layout', 0);
  if (!Huarong.LAYOUTS[layoutIndex]) layoutIndex = 0;
  let state = null, selected = -1;

  const bests = () => store.get('best', {});
  function showHome() {
    const seg = $('#layouts');
    seg.innerHTML = '';
    Huarong.LAYOUTS.forEach((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = l.name;
      b.dataset.i = i;
      if (i === layoutIndex) b.classList.add('sel');
      seg.append(b);
    });
    const b = bests()[Huarong.LAYOUTS[layoutIndex].name];
    $('#bestline').innerHTML = '当前布局最少步数纪录：<b>' + (b || '—') + '</b>';
  }

  function render() {
    const board = $('#board');
    for (const el of [...board.querySelectorAll('.piece')]) el.remove();
    state.pieces.forEach((p, i) => {
      const el = document.createElement('div');
      el.className = 'piece ' + (p.w === 2 && p.h === 2 ? 'boss' : p.w === 1 && p.h === 1 ? 'pawn' : 'gen') + (i === selected ? ' sel' : '');
      el.dataset.i = i;
      el.dataset.n = p.n;
      el.style.left = (p.x / Huarong.W * 100) + '%';
      el.style.top = (p.y / Huarong.H * 100) + '%';
      el.style.width = (p.w / Huarong.W * 100) + '%';
      el.style.height = (p.h / Huarong.H * 100) + '%';
      const body = document.createElement('div');
      body.className = 'body';
      body.textContent = p.n;
      el.append(body);
      el.setAttribute('aria-label', p.n + '，位于第 ' + (p.y + 1) + ' 行第 ' + (p.x + 1) + ' 列');
      board.append(el);
    });
    $('#moves').textContent = state.moves;
    const b = bests()[state.name];
    $('#best').textContent = b ? b + ' 步' : '—';
    $('#layoutName').textContent = state.name;
    const ov = $('#overlay');
    if (Huarong.won(state)) {
      ov.hidden = false;
      $('#overText').textContent = '「' + state.name + '」用了 ' + state.moves + ' 步。';
    } else ov.hidden = true;
  }

  function start() {
    state = Huarong.load(layoutIndex);
    selected = -1;
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    window.ArcadeSolo?.active(true);
  }

  function tryMove(i, dx, dy) {
    if (!state || Huarong.won(state)) return false;
    if (!Huarong.move(state, i, dx, dy)) return false;
    beep(300 + (i % 5) * 40, 0.04, 'triangle', 0.04);
    if (Huarong.won(state)) {
      const b = bests(), name = state.name;
      if (!b[name] || state.moves < b[name]) {
        b[name] = state.moves; store.set('best', b);
        beep(660, 0.09); setTimeout(() => beep(880, 0.12), 90);
        toast('🎉 脱困成功！' + state.moves + ' 步，刷新纪录');
      } else {
        beep(660, 0.09); setTimeout(() => beep(880, 0.12), 90);
      }
      selected = -1;
    }
    render();
    return true;
  }

  const board = $('#board');
  let drag = null;
  board.addEventListener('pointerdown', e => {
    const piece = e.target.closest('.piece');
    if (!piece) return;
    selected = Number(piece.dataset.i);
    drag = { i: selected, x: e.clientX, y: e.clientY };
    render();
    board.setPointerCapture?.(e.pointerId);
  });
  board.addEventListener('pointerup', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const i = drag.i; drag = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 22) {
      if (Math.abs(dx) > Math.abs(dy)) tryMove(i, dx > 0 ? 1 : -1, 0);
      else tryMove(i, 0, dy > 0 ? 1 : -1);
    }
  });
  board.addEventListener('pointercancel', () => { drag = null; });
  board.addEventListener('click', e => {
    if (e.target.closest('.piece')) return;
    if (selected < 0 || !state) return;
    const rect = board.getBoundingClientRect();
    const col = Math.floor((e.clientX - rect.left) / rect.width * Huarong.W);
    const row = Math.floor((e.clientY - rect.top) / rect.height * Huarong.H);
    if (col < 0 || col >= Huarong.W || row < 0 || row >= Huarong.H) return;
    const p = state.pieces[selected];
    const dirs = [];
    if (col < p.x) dirs.push([-1, 0]);
    else if (col >= p.x + p.w) dirs.push([1, 0]);
    if (row < p.y) dirs.push([0, -1]);
    else if (row >= p.y + p.h) dirs.push([0, 1]);
    for (const [dx, dy] of dirs) if (tryMove(selected, dx, dy)) return;
  });

  window.addEventListener('keydown', e => {
    if ($('#play').hidden || document.querySelector('dialog[open]')) return;
    if (selected < 0 || !state) return;
    const map = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1] };
    const d = map[e.key];
    if (!d) return;
    e.preventDefault();
    tryMove(selected, d[0], d[1]);
  });

  $('#layouts').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    layoutIndex = Number(b.dataset.i);
    store.set('layout', layoutIndex);
    showHome();
  });
  $('#start').onclick = () => { beep(560, 0.05); start(); };
  $('#undo').onclick = () => {
    if (!state || !Huarong.undo(state)) return toast('没有可以撤销的步骤');
    selected = -1; beep(300, 0.04); render();
  };
  $('#reset').onclick = () => {
    if (!state) return;
    Huarong.reset(state); selected = -1; render();
  };
  $('#backHome').onclick = () => {
    $('#play').hidden = true; $('#home').hidden = false;
    showHome();
    window.ArcadeSolo?.active(false);
  };
  $('#again').onclick = () => start();
  $('#nextLayout').onclick = () => {
    layoutIndex = (layoutIndex + 1) % Huarong.LAYOUTS.length;
    store.set('layout', layoutIndex);
    start();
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
  window.ArcadeSolo?.track?.('puzzle', () => state && {
    mode: state.name, status: Huarong.won(state) ? 'won' : 'playing', moves: state.moves, history: state.history
  });
})();
