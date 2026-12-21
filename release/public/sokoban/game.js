'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('sokoban');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let level = 0, state = null, cleared = store.get('cleared', []), bests = store.get('best', {});
  const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };

  function renderLevels() {
    const grid = $('#levels');
    grid.innerHTML = '';
    Sokoban.LEVELS.forEach((lv, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.level = i;
      b.className = (cleared.includes(i) ? 'done ' : '') + (i === level ? 'sel' : '');
      b.innerHTML = (i + 1) + '<small>' + lv.name + '</small>';
      grid.append(b);
    });
    $('#progress').textContent = cleared.length + ' / ' + Sokoban.LEVELS.length;
  }

  function render() {
    const board = $('#board');
    board.innerHTML = '';
    board.style.gridTemplateColumns = 'repeat(' + state.w + ', max-content)';
    for (let i = 0; i < state.w * state.h; i++) {
      const d = document.createElement('div');
      let cls = 'cell';
      if (state.walls.has(i)) cls += ' wall';
      else {
        cls += ' floor';
        if (state.goals.has(i)) cls += ' goal';
        if (state.boxes.has(i)) cls += ' box' + (state.goals.has(i) ? ' on' : '');
        if (state.player === i) cls += ' player' + (state.goals.has(i) ? ' on' : '');
      }
      d.className = cls;
      board.append(d);
    }
    $('#levelName').textContent = (state.index + 1) + '. ' + Sokoban.LEVELS[state.index].name;
    $('#moves').textContent = state.moves;
    $('#pushes').textContent = state.pushes;
    const ov = $('#overlay');
    if (Sokoban.won(state)) {
      ov.hidden = false;
      const best = bests[state.index];
      $('#overText').textContent = '步数 ' + state.moves + '，推动 ' + state.pushes + ' 次' + (best ? '（最佳 ' + best + ' 步）' : '');
      $('#next').hidden = state.index >= Sokoban.LEVELS.length - 1;
    } else ov.hidden = true;
  }

  function startLevel(i) {
    level = Math.max(0, Math.min(Sokoban.LEVELS.length - 1, i));
    state = Sokoban.load(level);
    $('#home').hidden = true; $('#play').hidden = false;
    renderLevels();
    render();
    window.ArcadeSolo?.active(true);
  }

  function move(dir) {
    if (!state) return;
    if (Sokoban.won(state)) return;
    const [dr, dc] = DIRS[dir];
    const beforePush = state.pushes;
    if (!Sokoban.move(state, dr, dc)) return;
    if (state.pushes > beforePush) beep(300, 0.04, 'triangle', 0.04);
    else beep(220, 0.02, 'sine', 0.02);
    if (Sokoban.won(state)) {
      if (!cleared.includes(state.index)) { cleared.push(state.index); store.set('cleared', cleared); }
      if (!bests[state.index] || state.moves < bests[state.index]) { bests[state.index] = state.moves; store.set('best', bests); }
      beep(660, 0.09); setTimeout(() => beep(880, 0.12), 90);
      toast('🎉 过关！用了 ' + state.moves + ' 步');
      renderLevels();
    }
    render();
  }

  window.addEventListener('keydown', e => {
    if ($('#play').hidden || document.querySelector('dialog[open]')) return;
    const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
    if (map[e.key]) { e.preventDefault(); move(map[e.key]); return; }
    if (e.key === 'u' || e.key === 'z' || e.key === 'U' || e.key === 'Z') { e.preventDefault(); undo(); }
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); reset(); }
  });
  function undo() {
    if (!state || !Sokoban.undo(state)) return toast('没有可以撤销的步骤');
    beep(280, 0.03);
    render();
  }
  function reset() {
    if (!state) return;
    Sokoban.reset(state);
    beep(240, 0.04);
    render();
  }

  $('#levels').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    level = Number(b.dataset.level);
    startLevel(level);
  });
  $('#start').onclick = () => {
    beep(560, 0.05);
    const next = Sokoban.LEVELS.findIndex((_, i) => !cleared.includes(i));
    startLevel(next < 0 ? 0 : next);
  };
  $('#undo').onclick = () => undo();
  $('#reset').onclick = () => reset();
  $('#next').onclick = () => startLevel(state.index + 1);
  $('#again').onclick = () => startLevel(state.index);
  $('#toLevels').onclick = () => backHome();
  $('#backHome').onclick = () => backHome();
  function backHome() {
    state = null;
    $('#play').hidden = true; $('#home').hidden = false;
    renderLevels();
    window.ArcadeSolo?.active(false);
  }
  document.querySelector('.dpad').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) move(b.dataset.dir);
  });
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
  renderLevels();
  window.ArcadeSolo?.track?.('puzzle', () => state && {
    mode: '第' + (state.index + 1) + '关', status: Sokoban.won(state) ? 'won' : 'playing',
    moves: state.moves, pushes: state.pushes, grid: [...state.boxes]
  });
})();
