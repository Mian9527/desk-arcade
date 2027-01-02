'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('pingpong');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let target = 7, level = 2, state = null, paused = false, raf = 0, last = 0;
  const keys = { up: false, down: false };
  const wins = store.get('wins', { 7: 0, 11: 0 });

  function showHome() {
    $('#bestline').innerHTML = '胜场：7 分制 <b>' + (wins[7] || 0) + '</b> 场　11 分制 <b>' + (wins[11] || 0) + '</b> 场';
  }

  const canvas = $('#canvas'), ctx = canvas.getContext('2d');
  const W = Pingpong.W, H = Pingpong.H;

  function draw() {
    const g = ctx;
    const field = g.createLinearGradient(0, 0, W, H);
    field.addColorStop(0, '#095172');
    field.addColorStop(.52, '#178bb1');
    field.addColorStop(1, '#084669');
    g.fillStyle = field;
    g.fillRect(0, 0, W, H);
    // 球台边线
    g.strokeStyle = '#d2f9ffb0';
    g.lineWidth = 4;
    g.strokeRect(14, 14, W - 28, H - 28);
    g.setLineDash([12, 14]);
    g.beginPath(); g.moveTo(W / 2, 20); g.lineTo(W / 2, H - 20); g.stroke();
    g.setLineDash([]);
    // 中线与比分水印
    g.fillStyle = '#ffffff12';
    g.font = 'bold 150px system-ui,sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(state.score[0]), W / 2 - 170, H / 2);
    g.fillText(String(state.score[1]), W / 2 + 170, H / 2);
    // 球拍
    g.fillStyle = '#ffc963';
    roundRect(g, state.p1.x, state.p1.y, state.p1.w, state.p1.h, 7); g.fill();
    g.fillStyle = '#7fd3ff';
    roundRect(g, state.p2.x, state.p2.y, state.p2.w, state.p2.h, 7); g.fill();
    // 球
    const b = state.ball;
    g.shadowBlur = 14; g.shadowColor = '#ffce66';
    g.fillStyle = '#fff7e0';
    g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#ffc96388'; g.lineWidth = 3;
    g.beginPath(); g.arc(b.x, b.y, b.r + 5, 0, Math.PI * 2); g.stroke();
    // 台面提示
    g.fillStyle = '#ffffff55';
    g.font = 'bold 15px system-ui,sans-serif';
    g.textAlign = 'left'; g.fillText('你', 26, H - 26);
    g.textAlign = 'right'; g.fillText('电脑', W - 26, H - 26);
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
    $('#score1').textContent = state.score[0];
    $('#score2').textContent = state.score[1];
    $('#rally').textContent = state.rally;
  }
  function showOverlay(title, text, btn) {
    $('#overlay').hidden = false;
    $('#overTitle').textContent = title;
    $('#overText').textContent = text;
    $('#again').textContent = btn;
  }
  function hideOverlay() { $('#overlay').hidden = true; }

  function startGame() {
    state = Pingpong.create({ target, level });
    paused = false;
    $('#home').hidden = true; $('#play').hidden = false;
    $('#pause').textContent = '暂停';
    syncHud(); draw();
    showOverlay('准备发球', '点击球台发球，或按空格', '发球');
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    window.ArcadeSolo?.active(true);
  }

  function doServe() {
    if (!state || state.phase !== 'serve' || paused) return;
    if (Pingpong.serve(state)) {
      hideOverlay();
      beep(520, 0.04, 'triangle', 0.04);
      last = performance.now();
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!state || $('#play').hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!paused) {
      // 键盘控制
      const sp = 560 * dt;
      if (keys.up) Pingpong.movePaddle(state, 0, state.p1.y - sp);
      if (keys.down) Pingpong.movePaddle(state, 0, state.p1.y + sp);
      if (state.phase === 'play') {
        const before = state.score.slice();
        Pingpong.aiStep(state, dt);
        Pingpong.step(state, dt);
        if (state.score[0] !== before[0] || state.score[1] !== before[1]) {
          syncHud();
          if (state.phase === 'over') {
            beep(state.winner === 0 ? 760 : 220, 0.18, state.winner === 0 ? 'triangle' : 'sawtooth', 0.06);
            if (state.winner === 0) {
              wins[target] = (wins[target] || 0) + 1;
              store.set('wins', wins); showHome();
              showOverlay('🏓 你赢了！', '比分 ' + state.score[0] + ' : ' + state.score[1], '再来一局');
            } else {
              showOverlay('电脑获胜', '比分 ' + state.score[0] + ' : ' + state.score[1] + '，再试一次', '再来一局');
            }
          } else {
            beep(state.score[0] > before[0] ? 620 : 300, 0.08, 'sine', 0.05);
            showOverlay('准备发球', state.serveDir > 0 ? '该你发球，点击球台或按空格' : '对方发球，准备好接球', '发球');
          }
        } else syncHud();
      }
    }
    draw();
  }

  function pause(on) {
    if (!state || state.phase === 'over') return;
    paused = on === undefined ? !paused : on;
    $('#pause').textContent = paused ? '继续' : '暂停';
    if (paused) showOverlay('已暂停', '按空格或点「继续」回到对局', '继续');
    else if (state.phase === 'serve') showOverlay('准备发球', '点击球台或按空格发球', '发球');
    else hideOverlay();
  }

  function setPaddleFromEvent(e) {
    if (!state || paused) return;
    const rect = canvas.getBoundingClientRect();
    const y = (e.clientY - rect.top) / rect.height * H;
    Pingpong.movePaddle(state, 0, y - state.p1.h / 2);
  }
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons || e.pressure) setPaddleFromEvent(e); });
  canvas.addEventListener('pointerdown', e => {
    setPaddleFromEvent(e);
    if (!state || paused) return;
    if (state.phase === 'serve') doServe();
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointerup', e => { if (state && state.phase === 'serve' && !paused) doServe(); });

  const KEY = { ArrowUp: 'up', ArrowDown: 'down', w: 'up', s: 'down', W: 'up', S: 'down' };
  window.addEventListener('keydown', e => {
    if ($('#play').hidden || document.querySelector('dialog[open]')) return;
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (!state) return;
      if (paused) { pause(false); return; }
      if (state.phase === 'serve') doServe();
      else if (state.phase === 'play') pause(true);
      return;
    }
    const k = KEY[e.key];
    if (!k) return;
    e.preventDefault();
    keys[k] = true;
  });
  window.addEventListener('keyup', e => {
    const k = KEY[e.key];
    if (k) keys[k] = false;
  });

  $('#targets').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    target = Number(b.dataset.target);
    for (const x of $('#targets').children) x.classList.toggle('sel', x === b);
  });
  $('#levels').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    level = Number(b.dataset.level);
    for (const x of $('#levels').children) x.classList.toggle('sel', x === b);
  });
  $('#start').onclick = () => { beep(560, 0.05); startGame(); };
  $('#overlay').onclick = e => {
    if (!e.target.closest('button')) doServe();
  };
  $('#again').onclick = () => {
    if (!state || state.phase === 'over' || paused) {
      if (!state || state.phase === 'over') startGame(); else pause(false);
    } else if (state.phase === 'serve') doServe();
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
    $('#soundBtn').ariaPressed = String(sound);
    if (!$('#soundBtn').ariaLabel) $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  };
  $('#soundBtn').ariaPressed = String(sound);
  $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  showHome();
  window.ArcadeSolo?.track?.('sport', () => state && {
    mode: target + '分', status: state.phase === 'over' ? 'over' : 'playing', score: state.score[0] + state.score[1],
    points: state.score[0], sets: state.score[1], rally: state.rally
  });
})();
