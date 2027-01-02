'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('jigsaw');
  let sound = store.get('sound', true);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  const PICS = [
    { id: 'harvest', name: '月兔农场' }, { id: 'beacon', name: '灯塔守夜' }, { id: 'brass', name: '百械斗场' },
    { id: 'bazaar', name: '锦市行会' }, { id: 'fable', name: '灵兽山谷' }, { id: 'convoy', name: '蒸汽商队' }
  ];
  let picIdx = PICS.findIndex(p => p.id === store.get('picture', 'harvest'));
  if (picIdx < 0) picIdx = 0;
  let n = store.get('size', 3), showGhost = false;
  if (![3,4,5].includes(n)) n = 3;
  let puzzle = null, pieces = [], placed = 0, moves = 0, seconds = 0, timer = null, started = 0, finished = false;
  const CELL = 160, TAB = 0.24;

  function renderHome() {
    const box = $('#pics');
    box.innerHTML = '';
    PICS.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.i = i;
      b.setAttribute('aria-pressed', String(i === picIdx));
      b.className = i === picIdx ? 'sel' : '';
      b.innerHTML = '<img src="/art/' + p.id + '-thumb.webp" alt=""><span>' + p.name + '</span>';
      box.append(b);
    });
    for (const b of $('#sizes').children) b.classList.toggle('sel', Number(b.dataset.n) === n);
  }

  function trace(ctx, ax, ay, bx, by, sign, S) {
    if (!sign) { ctx.lineTo(bx, by); return; }
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = uy, ny = -ux;
    const r = S * TAB * sign;
    const P = (t, off) => [ax + dx * t + nx * off, ay + dy * t + ny * off];
    const p1 = P(0.36, 0), c1 = P(0.40, r * 0.55), c2 = P(0.44, r), apex = P(0.5, r);
    const c3 = P(0.56, r), c4 = P(0.60, r * 0.55), p4 = P(0.64, 0);
    ctx.lineTo(...p1);
    ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], apex[0], apex[1]);
    ctx.bezierCurveTo(c3[0], c3[1], c4[0], c4[1], p4[0], p4[1]);
    ctx.lineTo(bx, by);
  }

  function buildPath(S, e) {
    const ctx = new Path2D();
    ctx.moveTo(0, 0);
    trace(ctx, 0, 0, S, 0, e.top, S);
    trace(ctx, S, 0, S, S, e.right, S);
    trace(ctx, S, S, 0, S, e.bottom, S);
    trace(ctx, 0, S, 0, 0, e.left, S);
    ctx.closePath();
    return ctx;
  }

  function drawPiece(canvas, img, r, c, e) {
    const margin = Math.round(CELL * TAB);
    canvas.width = CELL + margin * 2;
    canvas.height = CELL + margin * 2;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(margin, margin);
    const path = buildPath(CELL, e);
    ctx.clip(path);
    ctx.translate(-c * CELL, -r * CELL);
    ctx.drawImage(img, 0, 0, CELL * n, CELL * n);
    ctx.restore();
    ctx.save();
    ctx.translate(margin, margin);
    ctx.strokeStyle = '#00000066'; ctx.lineWidth = 2; ctx.stroke(path);
    ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 0.8; ctx.stroke(path);
    ctx.restore();
    return (x,y) => ctx.isPointInPath(path, x * canvas.width - margin, y * canvas.height - margin);
  }

  function fmt(sec) { return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); }
  function syncHud() {
    $('#placed').textContent = placed + ' / ' + (n * n);
    $('#clock').textContent = fmt(seconds);
    $('#moves').textContent = moves;
    $('#sizeName').textContent = n + ' × ' + n;
  }

  let loadVersion = 0;
  function startPuzzle() {
    cancelDrag();
    const version = ++loadVersion;
    clearInterval(timer);
    const pic = PICS[picIdx];
    const img = new Image();
    img.onload = () => {
      if (version !== loadVersion) return;
      const board = $('#board');
      for (const el of [...board.querySelectorAll('.piece')]) el.remove();
      $('#overlay').hidden = true;
      $('#ghost').src = img.src;
      board.classList.toggle('showGhost', showGhost);
      puzzle = Jigsaw.generate(n, Math.floor(Math.random() * 1e9) + 1);
      pieces = []; placed = 0; moves = 0; seconds = 0; finished = false;
      started = Date.now();
      const order = Jigsaw.shuffle(n, Math.random);
      const wFrac = (1 + TAB * 2) / n;
      const maxPos = 1 - wFrac;
      const targets = [];
      for (let id = 0; id < n * n; id++) targets.push({ left: (id % n) / n - TAB / n, top: Math.floor(id / n) / n - TAB / n });
      const slots = [];
      const step = n > 1 ? maxPos / (n - 1) : 0;
      for (let k = 0; k < n * n; k++) {
        // 把打乱后的拼块按网格散布在棋盘内，再加一点抖动，避免叠在一起。
        const col = k % n, row = Math.floor(k / n);
        const jitter = step * 0.18;
        const left = Math.max(0, Math.min(maxPos, col * step + (Math.random() - 0.5) * jitter));
        const top = Math.max(0, Math.min(maxPos, row * step + (Math.random() - 0.5) * jitter));
        slots.push({ left, top });
      }
      order.forEach((id, k) => {
        const r = Math.floor(id / n), c = id % n;
        const el = document.createElement('div');
        el.className = 'piece';
        el.dataset.id = id;
        const canvas = document.createElement('canvas');
        const contains = drawPiece(canvas, img, r, c, puzzle.edges[id]);
        el.append(canvas);
        el.style.width = (wFrac * 100) + '%';
        el.style.height = (wFrac * 100) + '%';
        const pos = slots[k];
        el.style.left = (pos.left * 100) + '%';
        el.style.top = (pos.top * 100) + '%';
        el.setAttribute('aria-label', '拼块 ' + (id + 1));
        board.append(el);
        pieces.push({ id, el, contains, target: targets[id], locked: false, left: pos.left, top: pos.top });
      });
      $('#home').hidden = true; $('#play').hidden = false;
      syncHud();
      timer = setInterval(() => {
        if (finished) return;
        seconds = Math.floor((Date.now() - started) / 1000);
        $('#clock').textContent = fmt(seconds);
      }, 500);
      window.ArcadeSolo?.active(true);
    };
    img.onerror = () => version === loadVersion && toast('图片加载失败，请刷新重试');
    img.src = '/art/' + pic.id + '-cover.webp';
  }

  function win() {
    finished = true;
    clearInterval(timer);
    beep(660, 0.1); setTimeout(() => beep(880, 0.14), 110);
    $('#overlay').hidden = false;
    $('#overText').textContent = PICS[picIdx].name + ' · ' + n + ' × ' + n + '，用时 ' + fmt(seconds) + '，拖动 ' + moves + ' 次。';
    syncHud();
  }

  const board = $('#board');
  let drag = null;
  function pieceAt(x, y) {
    // Follow paint order, skipping the transparent margin and sockets.
    for (const el of document.elementsFromPoint(x, y)) {
      if (el === board) break;
      const p = pieces.find(piece => piece.el === el);
      if (!p || p.locked) continue;
      const r = el.getBoundingClientRect();
      if (p.contains((x - r.left) / r.width, (y - r.top) / r.height)) return p;
    }
  }
  board.addEventListener('pointerdown', e => {
    if (finished || drag || e.button !== 0) return;
    const p = pieceAt(e.clientX, e.clientY);
    if (!p) return;
    drag = { p, pointerId:e.pointerId, x:e.clientX, y:e.clientY, left:p.left, top:p.top };
    p.el.classList.add('drag');
    board.append(p.el);
    board.setPointerCapture?.(e.pointerId);
  });
  function position(p,left,top) {
    p.left = left; p.top = top;
    p.el.style.left = (left * 100) + '%';
    p.el.style.top = (top * 100) + '%';
  }
  function moveDrag(e) {
    if (drag?.pointerId !== e.pointerId) return;
    const { p } = drag;
    const w = (1 + TAB * 2) / n;
    const clamp = v => Math.max(-TAB / n, Math.min(1 - w + TAB / n, v));
    position(p, clamp(drag.left + (e.clientX - drag.x) / board.clientWidth),
      clamp(drag.top + (e.clientY - drag.y) / board.clientHeight));
  }
  function cancelDrag(e) {
    if (!drag || (e && drag.pointerId !== e.pointerId)) return;
    position(drag.p,drag.left,drag.top);
    drag.p.el.classList.remove('drag');
    drag = null;
  }
  board.addEventListener('pointermove', moveDrag);
  function endDrag(e) {
    if (drag?.pointerId !== e.pointerId) return;
    moveDrag(e);
    const { p } = drag;
    drag = null;
    p.el.classList.remove('drag');
    moves++;
    const tol = 0.3 / n;
    if (Jigsaw.near(p.left, p.top, p.target.left, p.target.top, tol)) {
      position(p,p.target.left,p.target.top);
      p.locked = true;
      p.el.classList.add('locked');
      placed++;
      beep(520 + placed * 12, 0.05, 'triangle', 0.045);
      if (placed === n * n) win();
    }
    syncHud();
  }
  board.addEventListener('pointerup', endDrag);
  board.addEventListener('pointercancel', cancelDrag);
  board.addEventListener('lostpointercapture', cancelDrag);

  $('#pics').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    picIdx = Number(b.dataset.i); store.set('picture', PICS[picIdx].id); renderHome();
  });
  $('#sizes').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    n = Number(b.dataset.n); store.set('size', n); renderHome();
  });
  $('#start').onclick = () => { beep(560, 0.05); startPuzzle(); };
  $('#restart').onclick = () => { clearInterval(timer); startPuzzle(); };
  $('#hintBtn').onclick = () => {
    showGhost = !showGhost;
    $('#hintBtn').classList.toggle('sel', showGhost);
    $('#hintBtn').setAttribute('aria-pressed', String(showGhost));
    $('#board').classList.toggle('showGhost', showGhost);
  };
  $('#again').onclick = () => startPuzzle();
  $('#toHome').onclick = () => backHome();
  $('#backHome').onclick = () => backHome();
  function backHome() {
    loadVersion++;
    finished = true;
    clearInterval(timer);
    cancelDrag();
    $('#play').hidden = true; $('#home').hidden = false;
    renderHome();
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
  renderHome();
  window.ArcadeSolo?.track?.('puzzle', () => puzzle && {
    mode: n + 'x' + n, status: finished ? 'won' : 'playing', moves, placed, time: seconds, grid: pieces.map(p => p.locked ? 1 : 0)
  });
})();
