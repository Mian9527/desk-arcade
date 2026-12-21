'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('snake');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  const BASE_SPEED = [175, 135, 102];
  let wrap = false, speedIdx = 1, best = store.get('best', 0);
  let state = null, playing = false, paused = false, acc = 0, last = 0, raf = 0;

  const canvas = $('#canvas'), ctx = canvas.getContext('2d');
  const CELL = 24, GRID = 20;

  function showHome() {
    $('#bestline').innerHTML = '最高分 <b>' + best + '</b>';
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // 背景网格
    const grass = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grass.addColorStop(0, '#275844');
    grass.addColorStop(1, '#092729');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#bddc870b';
    for(let y=0;y<GRID;y++)for(let x=y%2;x<GRID;x+=2)ctx.fillRect(x*CELL,y*CELL,CELL,CELL);
    ctx.strokeStyle = '#ffffff0d';
    ctx.lineWidth = 1;
    for (let i = 1; i < GRID; i++) {
      ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, canvas.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(canvas.width, i * CELL); ctx.stroke();
    }
    if (!state) return;
    // 果子
    if (state.food) {
      const fx = state.food.x * CELL + CELL / 2, fy = state.food.y * CELL + CELL / 2;
      ctx.shadowColor = '#ff5b41';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ff4439';
      ctx.beginPath(); ctx.arc(fx, fy, CELL * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffd0d0';
      ctx.beginPath(); ctx.arc(fx - CELL * 0.12, fy - CELL * 0.12, CELL * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#67d6a3';
      ctx.fillRect(fx - 1.5, fy - CELL * 0.5, 3, 5);
    }
    // 蛇身
    const n = state.snake.length;
    state.snake.forEach((p, i) => {
      const t = i / Math.max(1, n - 1);
      const r = Math.round(103 - t * 40), g = Math.round(214 - t * 70), b = Math.round(163 - t * 40);
      ctx.fillStyle = i === 0 ? '#ffc963' : 'rgb(' + r + ',' + g + ',' + b + ')';
      const pad = i === 0 ? 2 : 3;
      roundRect(p.x * CELL + pad, p.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, 7);
      ctx.fill();
    });
    // 眼睛
    const head = state.snake[0];
    const cx = head.x * CELL + CELL / 2, cy = head.y * CELL + CELL / 2;
    const dx = state.dir.x, dy = state.dir.y;
    ctx.fillStyle = '#10202a';
    for (const s of [-1, 1]) {
      const ex = cx + dx * 4 + (dy ? s * 4 : 0), ey = cy + dy * 4 + (dx ? s * 4 : 0);
      ctx.beginPath(); ctx.arc(ex, ey, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function syncHud() {
    $('#score').textContent = state.score;
    $('#length').textContent = state.snake.length;
    $('#best').textContent = Math.max(best, state.score);
  }

  function showOverlay(title, text, btn) {
    const ov = $('#overlay');
    ov.hidden = false;
    $('#overTitle').textContent = title;
    $('#overText').textContent = text;
    $('#again').textContent = btn;
  }
  function hideOverlay() { $('#overlay').hidden = true; }

  function startGame() {
    state = Snake.create(GRID, GRID, wrap);
    playing = true; paused = false; acc = 0;
    $('#home').hidden = true; $('#play').hidden = false;
    hideOverlay();
    syncHud(); draw();
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(loop);
    window.ArcadeSolo?.active(true);
  }

  function begin() {
    if (!state) return;
    if (state.over) return;
    hideOverlay();
    last = performance.now(); acc = 0;
    if (!raf) raf = requestAnimationFrame(loop);
    $('#pause').textContent = '暂停';
  }

  function endGame() {
    playing = false;
    if (state.score > best) {
      best = state.score; store.set('best', best); showHome();
      showOverlay('🎉 新纪录！', '得分 ' + state.score + '，长度 ' + state.snake.length, '再来一局');
    } else {
      showOverlay('游戏结束', '得分 ' + state.score + '，长度 ' + state.snake.length, '再来一局');
    }
    syncHud();
    beep(180, 0.2, 'sawtooth', 0.06);
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!state || state.over) return;
    const dt = Math.min(120, now - last);
    last = now;
    if (paused || !$('#overlay').hidden) { draw(); return; }
    acc += dt;
    const interval = Snake.speed(state, BASE_SPEED[speedIdx]);
    while (acc >= interval && !state.over) {
      acc -= interval;
      const before = state.score;
      Snake.step(state);
      if (state.score > before) {
        beep(620, 0.06, 'triangle', 0.05);
        if (state.score > best) { best = state.score; store.set('best', best); }
      }
      if (state.over) { syncHud(); draw(); endGame(); return; }
    }
    syncHud();
    draw();
  }

  function turn(x, y) {
    if (!state || state.over) return;
    if ($('#overlay').hidden === false && !paused) begin();
    if (Snake.turn(state, x, y)) beep(240, 0.02, 'sine', 0.02);
  }
  function pause(on) {
    if (!state || state.over) return;
    paused = on === undefined ? !paused : on;
    $('#pause').textContent = paused ? '继续' : '暂停';
    if (paused) showOverlay('已暂停', '按空格或点「继续」回到游戏', '继续');
    else begin();
  }

  const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] };
  window.addEventListener('keydown', e => {
    if ($('#play').hidden || document.querySelector('dialog[open]')) return;
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (!state) return;
      if (state.over) return;
      pause();
      return;
    }
    const d = KEYS[e.key];
    if (!d) return;
    e.preventDefault();
    turn(d[0], d[1]);
  });

  $('#modes').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    wrap = b.dataset.wrap === '1';
    for (const x of $('#modes').children) x.classList.toggle('sel', x === b);
  });
  $('#speeds').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    speedIdx = Number(b.dataset.speed);
    for (const x of $('#speeds').children) x.classList.toggle('sel', x === b);
  });
  $('#start').onclick = () => { beep(560, 0.05); startGame(); };
  $('#again').onclick = () => {
    if (!state || state.over) startGame();
    else if (paused) pause(false);
    else begin();
  };
  $('#pause').onclick = () => pause();
  $('#restart').onclick = () => startGame();
  $('#backHome').onclick = () => {
    playing = false; paused = false; state = null;
    cancelAnimationFrame(raf); raf = 0;
    $('#play').hidden = true; $('#home').hidden = false;
    showHome();
    window.ArcadeSolo?.active(false);
  };
  document.querySelector('.dpad').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const map = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    turn(...map[b.dataset.dir]);
  });
  // 画布滑动转向
  let sx = 0, sy = 0, swiping = false;
  canvas.addEventListener('pointerdown', e => {
    swiping = true; sx = e.clientX; sy = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointerup', e => {
    if (!swiping) return;
    swiping = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) { if (state && !state.over && !paused) begin(); return; }
    if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 1 : -1, 0);
    else turn(0, dy > 0 ? 1 : -1);
  });
  canvas.addEventListener('pointercancel', () => { swiping = false; });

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
  window.ArcadeSolo?.track?.('action', () => state && {
    mode: wrap ? 'wrap' : 'classic', status: state.over ? 'over' : paused ? 'paused' : 'playing',
    score: state.score, moves: state.ticks, length: state.snake.length, speed: BASE_SPEED[speedIdx]
  });
})();
