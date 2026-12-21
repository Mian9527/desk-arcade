'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('matchthree');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  const SYMBOLS = ['', '◆', '●', '★', '▲', '✦', '✿'];
  let level = 1, state = null, selected = -1, hintPair = null, cleared = store.get('cleared', []), bests = store.get('best', {});
  let pointerStart = null;

  function renderLevels() {
    const grid = $('#levels');
    grid.innerHTML = '';
    MatchThree.LEVELS.forEach((conf, i) => {
      const n = i + 1;
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.level = n;
      b.className = (cleared.includes(n) ? 'done ' : '') + (n === level ? 'sel' : '');
      b.innerHTML = '第 ' + n + ' 关<small>' + (cleared.includes(n) ? '✓ ' + (bests[n] || conf.target) : '目标 ' + conf.target) + '</small>';
      grid.append(b);
    });
  }

  function render(popAll = false) {
    const board = $('#board');
    board.innerHTML = '';
    for (let i = 0; i < 64; i++) {
      const d = document.createElement('div');
      d.className = 'gem c' + state.cells[i] + (i === selected ? ' sel' : '') + (hintPair && hintPair.includes(i) ? ' hint' : '') + (popAll ? ' pop' : '');
      d.dataset.i = i;
      d.textContent = SYMBOLS[state.cells[i]];
      d.setAttribute('role', 'button');
      d.setAttribute('aria-label', '第 ' + (Math.floor(i / 8) + 1) + ' 行第 ' + (i % 8 + 1) + ' 列');
      board.append(d);
    }
    $('#level').textContent = state.level;
    $('#score').textContent = state.score;
    $('#target').textContent = state.target;
    $('#moves').textContent = state.moves;
    const pct = Math.min(100, Math.round(state.score / state.target * 100));
    $('#bar').style.width = pct + '%';
    $('#progressText').textContent = state.score + ' / ' + state.target;
    const ov = $('#overlay');
    if (state.over) {
      ov.hidden = false;
      if (state.won) {
        $('#overTitle').textContent = '🎉 过关！';
        $('#overText').textContent = '得分 ' + state.score + '，剩余 ' + state.moves + ' 步，最高连锁 ×' + state.bestCombo + '。';
        $('#next').hidden = state.level >= MatchThree.LEVELS.length;
      } else {
        $('#overTitle').textContent = '步数用完了';
        $('#overText').textContent = '离目标还差 ' + (state.target - state.score) + ' 分，再试一次。';
        $('#next').hidden = true;
      }
    } else ov.hidden = true;
  }

  function startLevel(n) {
    level = Math.max(1, Math.min(MatchThree.LEVELS.length, n));
    state = MatchThree.create(level, Math.random);
    selected = -1; hintPair = null;
    $('#home').hidden = true; $('#play').hidden = false;
    render();
    window.ArcadeSolo?.active(true);
  }

  function attempt(a, b) {
    if (!state || state.over) return;
    hintPair = null;
    const res = MatchThree.move(state, a, b, Math.random);
    if (!res.ok) {
      beep(170, 0.08, 'sawtooth', 0.04);
      toast(res.reason || '无法消除');
      const board = $('#board');
      board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake');
      selected = -1;
      render();
      return;
    }
    selected = -1;
    beep(420 + Math.min(6, res.cascades) * 90, 0.07, 'triangle', 0.05);
    if (state.score > (bests[state.level] || 0)) { bests[state.level] = state.score; store.set('best', bests); }
    if (state.won) {
      if (!cleared.includes(state.level)) { cleared.push(state.level); store.set('cleared', cleared); }
      beep(760, 0.12); setTimeout(() => beep(960, 0.12), 110);
      renderLevels();
    } else if (state.over) beep(180, 0.2, 'sawtooth', 0.05);
    render(true);
    if (res.reshuffled) toast('棋盘已自动重排，未额外扣步');
  }

  const board = $('#board');
  board.addEventListener('pointerdown', e => {
    const gem = e.target.closest('.gem');
    if (!gem || !state || state.over) return;
    pointerStart = { i: Number(gem.dataset.i), x: e.clientX, y: e.clientY };
    board.setPointerCapture?.(e.pointerId);
  });
  board.addEventListener('pointerup', e => {
    if (!pointerStart || !state || state.over) { pointerStart = null; return; }
    const start = pointerStart; pointerStart = null;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 16) {
      const r = Math.floor(start.i / 8), c = start.i % 8;
      let nr = r, nc = c;
      if (Math.abs(dx) > Math.abs(dy)) nc += dx > 0 ? 1 : -1; else nr += dy > 0 ? 1 : -1;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) return;
      attempt(start.i, nr * 8 + nc);
      return;
    }
    const up = document.elementFromPoint(e.clientX, e.clientY);
    const gem = up && up.closest && up.closest('.gem');
    const j = gem ? Number(gem.dataset.i) : start.i;
    if (j === start.i) {
      if (selected >= 0 && MatchThree.adjacent(selected, j)) {
        attempt(selected, j);
        return;
      }
      selected = selected === start.i ? -1 : start.i;
      beep(300, 0.025, 'sine', 0.02);
      render();
      return;
    }
    if (MatchThree.adjacent(start.i, j)) attempt(start.i, j);
    else { selected = j; render(); }
  });
  board.addEventListener('pointercancel', () => { pointerStart = null; });

  $('#levels').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    level = Number(b.dataset.level);
    renderLevels();
    startLevel(level);
  });
  $('#start').onclick = () => { beep(560, 0.05); startLevel(1); };
  $('#hint').onclick = () => {
    if (!state || state.over) return;
    const h = MatchThree.hint(state.cells);
    if (!h) return toast('暂时没有可消除的交换');
    hintPair = h; selected = -1;
    beep(520, 0.04);
    render();
  };
  $('#restart').onclick = () => startLevel(state ? state.level : level);
  $('#next').onclick = () => startLevel(state.level + 1);
  $('#again').onclick = () => startLevel(state.level);
  $('#toLevels').onclick = () => backToLevels();
  $('#backHome').onclick = () => backToLevels();
  function backToLevels() {
    $('#play').hidden = true; $('#home').hidden = false;
    renderLevels();
    window.ArcadeSolo?.active(false);
  }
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
    mode: 'level' + state.level, status: state.over ? (state.won ? 'won' : 'lost') : 'playing',
    level: state.level, score: state.score, moves: state.moves, target: state.target, grid: [...state.cells]
  });
})();
