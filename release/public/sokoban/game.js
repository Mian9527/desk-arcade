'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('sokoban');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let level = 0, state = null, cleared = store.get('cleared', []), bests = store.get('best', {});
  const ratings = store.get('stars', {});
  let challenge = store.get('pack', 'classic') === 'challenge';
  const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };

  function renderLevels() {
    const grid = $('#levels');
    grid.innerHTML = '';
    for (const b of $('#packs').children) {
      const active = (b.dataset.pack === 'challenge') === challenge;
      b.classList.toggle('sel',active);
      b.setAttribute('aria-pressed',String(active));
    }
    const first = Sokoban.LEVELS.findIndex((lv,i)=>!!lv.par === challenge && !cleared.includes(i));
    const next = first < 0 ? Sokoban.LEVELS.findIndex(lv=>!!lv.par === challenge) : first;
    const start = $('#start');
    delete start.dataset.picked;
    start.dataset.next = next;
    start.dataset.label = (challenge ? '挑战第 ' : '开始第 ') + (next + 1) + ' 关';
    if (!start.classList.contains('gdyStart')) start.textContent = start.dataset.label;
    Sokoban.LEVELS.forEach((lv, i) => {
      if (!!lv.par !== challenge) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.level = i;
      b.classList.toggle('done', cleared.includes(i));
      b.classList.toggle('sel', i === next);
      b.setAttribute('aria-pressed', String(i === next));
      b.innerHTML = (i + 1) + '<small>' + (ratings[i] ? '★'.repeat(ratings[i]) : lv.name) + '</small>';
      b.title = lv.name + (lv.par ? ' · 三星目标 ' + lv.par + ' 推' : '');
      grid.append(b);
    });
    $('#progress').textContent = cleared.length + ' / ' + Sokoban.LEVELS.length;
  }

  function render() {
    const board = $('#board');
    board.innerHTML = '';
    board.style.setProperty('--cols', state.w);
    board.style.setProperty('--rows', state.h);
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
      if (state.player === i) d.append($('#worker').content.cloneNode(true));
      board.append(d);
    }
    $('#levelName').textContent = (state.index + 1) + '. ' + Sokoban.LEVELS[state.index].name;
    $('#moves').textContent = state.moves;
    const par = Sokoban.LEVELS[state.index].par;
    $('#pushes').textContent = state.pushes + (par ? ' / ' + par + ' ★' : '');
    const ov = $('#overlay');
    if (Sokoban.won(state)) {
      ov.hidden = false;
      const best = bests[state.index];
      const stars = Sokoban.stars(state);
      if (stars > (ratings[state.index] || 0)) {
        ratings[state.index] = stars;
        store.set('stars', ratings);
      }
      $('#overlay h2').textContent = stars ? '★'.repeat(stars) + ' 过关！' : '过关！';
      $('#overText').textContent = '步数 ' + state.moves + '，推动 ' + state.pushes + ' 次' + (best ? '（最佳 ' + best + ' 步）' : '');
      $('#next').hidden = state.index >= Sokoban.LEVELS.length - 1;
    } else ov.hidden = true;
  }

  function startLevel(i) {
    level = Math.max(0, Math.min(Sokoban.LEVELS.length - 1, i));
    challenge = !!Sokoban.LEVELS[level].par;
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

  $('#packs').onclick = e => {
    const b=e.target.closest('button');
    if (!b) return;
    challenge=b.dataset.pack==='challenge';
    store.set('pack', b.dataset.pack);
    renderLevels();
  };
  $('#levels').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const start = $('#start');
    if (!start.classList.contains('gdyStart')) return startLevel(Number(b.dataset.level));
    start.dataset.picked = b.dataset.level;
    for (const button of $('#levels').children) {
      button.classList.toggle('sel', button === b);
      button.setAttribute('aria-pressed', String(button === b));
    }
  });
  $('#start').onclick = () => {
    beep(560, 0.05);
    const start = $('#start');
    const { picked, next } = start.dataset;
    startLevel(Number(start.classList.contains('gdyStart') ? picked ?? next : next));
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
    $('#soundBtn').setAttribute('aria-pressed', String(sound));
    if (!$('#soundBtn').hasAttribute('aria-label')) $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  };
  $('#soundBtn').setAttribute('aria-pressed', String(sound));
  $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  renderLevels();
  window.ArcadeSolo?.track?.('puzzle', () => state && {
    mode: '第' + (state.index + 1) + '关', status: Sokoban.won(state) ? 'won' : 'playing',
    moves: state.moves, pushes: state.pushes, grid: [...state.boxes]
  });
})();
