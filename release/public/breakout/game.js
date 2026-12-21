'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('breakout');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let state = null, paused = false, raf = 0, last = 0, best = store.get('best', 0);
  const keys = { left: false, right: false };
  const canvas = $('#canvas'), ctx = canvas.getContext('2d');
  const W = Breakout.W, H = Breakout.H;

  function showHome() {
    $('#bestline').innerHTML = '最高分 <b>' + best + '</b>';
  }

  function draw() {
    const g = ctx;
    const field = g.createLinearGradient(0, 0, W, H);
    field.addColorStop(0, '#0d2043');
    field.addColorStop(.52, '#221544');
    field.addColorStop(1, '#071428');
    g.fillStyle = field;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#c7f4ff55';
    for(let i=1;i<110;i++)g.fillRect(i*167%W,i*i*19%H,i%3+1,1.5);
    g.strokeStyle = '#66c7ff60';
    g.lineWidth = 2;
    g.strokeRect(10, 10, W - 20, H - 20);
    // 砖块
    for (const b of state.bricks) {
      if (!b.alive) continue;
      g.shadowBlur = 8;
      g.shadowColor = b.color;
      g.fillStyle = b.color;
      roundRect(g, b.x, b.y, b.w, b.h, 6); g.fill();
      g.shadowBlur = 0;
      g.fillStyle = '#ffffff55';
      g.fillRect(b.x + 5, b.y + 4, b.w - 10, 4);
      if (b.hp > 1) {
        g.fillStyle = '#00000055';
        g.font = 'bold 12px system-ui,sans-serif';
        g.textAlign = 'right'; g.textBaseline = 'middle';
        g.fillText(String(b.hp), b.x + b.w - 6, b.y + b.h / 2 + 1);
      }
    }
    // 道具
    for (const pu of state.powerups) {
      if (!pu.alive) continue;
      const label = pu.kind === 'wide' ? '宽' : pu.kind === 'slow' ? '慢' : '命';
      const color = pu.kind === 'wide' ? '#67d6a3' : pu.kind === 'slow' ? '#7fd3ff' : '#ff8fa3';
      g.fillStyle = color;
      roundRect(g, pu.x - 17, pu.y - 11, 34, 22, 11); g.fill();
      g.fillStyle = '#08202b';
      g.font = 'bold 14px system-ui,sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, pu.x, pu.y + 1);
    }
    // 挡板
    const p = state.paddle;
    const grad = g.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
    grad.addColorStop(0, '#ffe3a1'); grad.addColorStop(1, '#e09b3d');
    g.fillStyle = grad;
    roundRect(g, p.x, p.y, p.w, p.h, 7); g.fill();
    // 小球
    const b = state.ball;
    g.shadowBlur = 14; g.shadowColor = '#ffce66';
    g.fillStyle = '#fff7e0';
    g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#ffc96388'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2); g.stroke();
    // 底部生命提示
    g.fillStyle = '#ffffff55';
    g.font = 'bold 14px system-ui,sans-serif';
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText('生命 ' + '♥'.repeat(state.lives), 24, H - 16);
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function syncHud() {
    $('#score').textContent = state.score;
    $('#lives').textContent = '♥'.repeat(Math.max(0, state.lives)) || '—';
    $('#level').textContent = (state.level + 1) + ' / ' + Breakout.LEVELS.length;
    $('#best').textContent = Math.max(best, state.score);
  }
  function showOverlay(title, text, btn) {
    $('#overlay').hidden = false;
    $('#overTitle').textContent = title;
    $('#overText').textContent = text;
    $('#again').textContent = btn;
  }
  function hideOverlay() { $('#overlay').hidden = true; }

  function startGame() {
    state = Breakout.create(0);
    paused = false;
    $('#home').hidden = true; $('#play').hidden = false;
    $('#pause').textContent = '暂停';
    syncHud(); draw();
    showOverlay('准备发射', '点击球台或按空格发射，用挡板接住小球', '发射');
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    window.ArcadeSolo?.active(true);
  }

  function doLaunch() {
    if (!state || paused) return;
    if (state.phase === 'ready') {
      if (Breakout.launch(state)) {
        hideOverlay();
        beep(520, 0.04, 'triangle', 0.04);
        last = performance.now();
      }
    }
  }

  function nextLevel() {
    if (!state || state.phase !== 'clear') return;
    Breakout.nextLevel(state);
    hideOverlay();
    syncHud(); draw();
    toast('第 ' + (state.level + 1) + ' 关开始');
    beep(560, 0.05);
  }

  function endGame(win) {
    if (state.score > best) { best = state.score; store.set('best', best); showHome(); }
    syncHud();
    if (win) {
      showOverlay('🏆 全部通关！', '最终得分 ' + state.score, '再来一局');
      beep(760, 0.16, 'triangle', 0.06);
    } else {
      showOverlay('游戏结束', '得分 ' + state.score + '，再试一次', '再来一局');
      beep(180, 0.2, 'sawtooth', 0.06);
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!state || $('#play').hidden) return;
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
    last = now;
    if (!paused) {
      const p = state.paddle;
      const stepPx = 620 * dt;
      if (keys.left) Breakout.setPaddle(state, p.x + p.w / 2 - stepPx);
      if (keys.right) Breakout.setPaddle(state, p.x + p.w / 2 + stepPx);
      const beforeScore = state.score, beforeLives = state.lives, beforePhase = state.phase;
      if (state.phase === 'play' || state.phase === 'ready') Breakout.step(state, dt);
      if (state.score > beforeScore) beep(360 + Math.min(500, (state.score - beforeScore) * 6), 0.035, 'square', 0.025);
      if (state.lives < beforeLives) {
        beep(200, 0.12, 'sawtooth', 0.05);
        if (state.phase === 'over') { draw(); endGame(false); }
        else { showOverlay('准备发射', '还剩 ' + state.lives + ' 条命，点击球台或按空格继续', '发射'); }
      }
      if (state.phase === 'clear') {
        beep(660, 0.1, 'triangle', 0.05);
        showOverlay('🎉 过关！', '第 ' + (state.level + 1) + ' 关清空，得分 ' + state.score, '进入下一关');
      } else if (state.phase === 'win') {
        draw(); syncHud(); endGame(true); return;
      }
      syncHud();
    }
    draw();
  }

  function pause(on) {
    if (!state || state.phase === 'over' || state.phase === 'win') return;
    paused = on === undefined ? !paused : on;
    $('#pause').textContent = paused ? '继续' : '暂停';
    if (paused) showOverlay('已暂停', '按空格或点「继续」回到游戏', '继续');
    else if (state.phase === 'ready') showOverlay('准备发射', '点击球台或按空格发射', '发射');
    else hideOverlay();
  }

  function movePaddle(e) {
    if (!state || paused) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * W;
    Breakout.setPaddle(state, x);
  }
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons || e.pressure) movePaddle(e); });
  canvas.addEventListener('pointerdown', e => {
    movePaddle(e);
    if (!state || paused) return;
    if (state.phase === 'ready') doLaunch();
    else if (state.phase === 'clear') nextLevel();
    canvas.setPointerCapture?.(e.pointerId);
  });

  const KEY = { ArrowLeft: 'left', ArrowRight: 'right', a: 'left', d: 'right', A: 'left', D: 'right' };
  window.addEventListener('keydown', e => {
    if ($('#play').hidden || document.querySelector('dialog[open]')) return;
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (!state) return;
      if (paused) { pause(false); return; }
      if (state.phase === 'ready') doLaunch();
      else if (state.phase === 'clear') nextLevel();
      else if (state.phase === 'play') pause(true);
      return;
    }
    const k = KEY[e.key];
    if (!k) return;
    e.preventDefault();
    keys[k] = true;
  });
  window.addEventListener('keyup', e => { const k = KEY[e.key]; if (k) keys[k] = false; });

  $('#start').onclick = () => { beep(560, 0.05); startGame(); };
  $('#overlay').onclick = e => {
    if (!e.target.closest('button')) doLaunch();
  };
  $('#again').onclick = () => {
    if (!state || state.phase === 'over' || state.phase === 'win') startGame();
    else if (paused) pause(false);
    else if (state.phase === 'clear') nextLevel();
    else doLaunch();
  };
  $('#pause').onclick = () => pause();
  $('#restart').onclick = () => startGame();
  $('#backHome').onclick = () => {
    cancelAnimationFrame(raf); raf = 0; state = null; paused = false;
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
  window.ArcadeSolo?.track?.('action', () => state && {
    mode: 'breakout', status: state.phase, score: state.score, lives: state.lives, level: state.level + 1,
    bricks: state.bricks.filter(b => b.alive).length
  });
})();
