'use strict';

// 打砖块：挡板反弹小球，清空所有砖块过关。
const Breakout = (() => {
  const W = 900, H = 620, MARGIN = 40, TOP = 78, COLS = 10, GAP = 6;
  const LEVELS = [
    ['1111111111', '1111111111', '2222222222', '3333333333'],
    ['0111111110', '1222222221', '2333333332', '1222222221'],
    ['1010101010', '0202020202', '1010101010', '0303030303', '0202020202'],
    ['3333333333', '0222222220', '0111111110', '0222222220', '0333333330']
  ];
  const COLORS = { 1: '#ffd166', 2: '#ff8c61', 3: '#c77dff' };
  const BRICK_H = 24, PADDLE_W = 130, PADDLE_H = 14, BALL_R = 8, PADDLE_Y = H - 46;

  function create(level = 0) {
    const s = {
      level: Math.max(0, Math.min(LEVELS.length - 1, level)), lives: 3, score: 0, combo: 0,
      paddle: { x: W / 2 - PADDLE_W / 2, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H, target: W / 2 },
      ball: { x: W / 2, y: PADDLE_Y - BALL_R - 1, vx: 0, vy: 0, r: BALL_R, stuck: true },
      bricks: [], powerups: [], phase: 'ready', won: false, slow: 0, wide: 0, paddleBase: PADDLE_W
    };
    buildBricks(s);
    return s;
  }

  function buildBricks(s) {
    const pattern = LEVELS[s.level];
    const brickW = (W - 2 * MARGIN - GAP * (COLS - 1)) / COLS;
    s.bricks = [];
    pattern.forEach((row, r) => {
      for (let c = 0; c < COLS; c++) {
        const hp = Number(row[c] || 0);
        if (!hp) continue;
        s.bricks.push({
          x: MARGIN + c * (brickW + GAP), y: TOP + r * (BRICK_H + GAP),
          w: brickW, h: BRICK_H, hp, max: hp, alive: true, color: COLORS[hp]
        });
      }
    });
  }

  function launch(s, rng = Math.random) {
    if (s.phase !== 'ready' && s.phase !== 'serve') return false;
    const angle = (-Math.PI / 2) + (rng() * 0.9 - 0.45);
    const speed = 380;
    s.ball.vx = Math.cos(angle) * speed;
    s.ball.vy = Math.sin(angle) * speed;
    s.ball.stuck = false;
    s.phase = 'play';
    return true;
  }

  function resetBall(s) {
    s.ball = { x: s.paddle.x + s.paddle.w / 2, y: s.paddle.y - BALL_R - 1, vx: 0, vy: 0, r: BALL_R, stuck: true };
    s.phase = s.lives > 0 ? 'ready' : 'over';
    s.combo = 0;
  }

  function setPaddle(s, x) {
    s.paddle.target = Math.max(s.paddle.w / 2, Math.min(W - s.paddle.w / 2, x));
  }

  function hitBrick(s, b, rng) {
    b.hp--;
    s.combo++;
    s.score += 10 * b.max * (1 + Math.floor((s.combo - 1) / 5));
    if (b.hp <= 0) {
      b.alive = false;
      if (rng() < 0.16) {
        const kind = ['wide', 'slow', 'life'][Math.floor(rng() * 3)];
        s.powerups.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vy: 150, kind, alive: true });
      }
    } else b.color = COLORS[b.hp];
  }

  function step(s, dt, rng = Math.random) {
    if (s.phase === 'over' || s.phase === 'win') return;
    // 挡板跟随目标位置。
    const p = s.paddle, targetX = p.target - p.w / 2;
    const move = Math.max(-1400 * dt, Math.min(1400 * dt, targetX - p.x));
    p.x = Math.max(0, Math.min(W - p.w, p.x + move));
    if (s.wide > 0) { s.wide -= dt; if (s.wide <= 0) { p.w = s.paddleBase; } }
    if (s.slow > 0) s.slow -= dt;
    const b = s.ball;
    if (b.stuck) {
      b.x = p.x + p.w / 2;
      b.y = p.y - b.r - 1;
    } else {
      const slow = s.slow > 0 ? 0.62 : 1;
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps * slow;
      for (let k = 0; k < steps; k++) {
        b.x += b.vx * h; b.y += b.vy * h;
        if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); }
        if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); }
        if (b.vy > 0 && b.y + b.r >= p.y && b.y - b.r <= p.y + p.h && b.x >= p.x - b.r && b.x <= p.x + p.w + b.r) {
          const off = Math.max(-1, Math.min(1, (b.x - (p.x + p.w / 2)) / (p.w / 2)));
          const speed = Math.min(760, Math.hypot(b.vx, b.vy) * 1.02);
          const angle = off * 1.05;
          b.vx = Math.sin(angle) * speed;
          b.vy = -Math.cos(angle) * speed;
          b.y = p.y - b.r;
          s.combo = 0;
        }
        for (const brick of s.bricks) {
          if (!brick.alive) continue;
          if (b.x + b.r < brick.x || b.x - b.r > brick.x + brick.w || b.y + b.r < brick.y || b.y - b.r > brick.y + brick.h) continue;
          // 按穿透方向反弹，只处理朝砖块运动的那一侧，避免离开时重复扣血。
          const overlapX = Math.min(b.x + b.r - brick.x, brick.x + brick.w - (b.x - b.r));
          const overlapY = Math.min(b.y + b.r - brick.y, brick.y + brick.h - (b.y - b.r));
          if (overlapX < overlapY) {
            const left = b.x < brick.x + brick.w / 2;
            if (left ? b.vx <= 0 : b.vx >= 0) continue;
            b.vx = left ? -Math.abs(b.vx) : Math.abs(b.vx);
          } else {
            const above = b.y < brick.y + brick.h / 2;
            if (above ? b.vy <= 0 : b.vy >= 0) continue;
            b.vy = above ? -Math.abs(b.vy) : Math.abs(b.vy);
          }
          hitBrick(s, brick, rng);
          break;
        }
        if (b.y - b.r > H) {
          s.lives--;
          resetBall(s);
          if (s.lives <= 0) { s.phase = 'over'; s.won = false; }
          return;
        }
      }
    }
    for (const pu of s.powerups) {
      if (!pu.alive) continue;
      pu.y += pu.vy * dt;
      if (pu.y > H + 20) { pu.alive = false; continue; }
      if (pu.y >= p.y && pu.y <= p.y + p.h + 10 && pu.x >= p.x && pu.x <= p.x + p.w) {
        pu.alive = false;
        if (pu.kind === 'wide') { p.w = s.paddleBase + 60; s.wide = 12; }
        else if (pu.kind === 'slow') s.slow = 8;
        else if (pu.kind === 'life') s.lives = Math.min(5, s.lives + 1);
      }
    }
    if (s.phase === 'play' && s.bricks.every(br => !br.alive)) {
      if (s.level >= LEVELS.length - 1) { s.phase = 'win'; s.won = true; }
      else { s.phase = 'clear'; }
    }
  }

  function nextLevel(s) {
    if (s.phase !== 'clear') return false;
    const keep = { lives: s.lives, score: s.score };
    const fresh = create(s.level + 1);
    fresh.lives = keep.lives; fresh.score = keep.score;
    Object.assign(s, fresh);
    return true;
  }

  return { W, H, LEVELS, BRICK_H, COLORS, create, launch, resetBall, setPaddle, step, nextLevel, hitBrick };
})();
if (typeof module !== 'undefined') module.exports = Breakout;
