'use strict';

// 乒乓球：2D 球台物理，先到目标分者胜。
const Pingpong = (() => {
  const W = 900, H = 560, PADDLE_W = 14, PADDLE_H = 92, BALL_R = 9, BASE_SPEED = 360;

  function create(opts = {}) {
    const target = opts.target || 7;
    return {
      w: W, h: H, target, level: opts.level || 2,
      ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, r: BALL_R },
      p1: { x: 30, y: H / 2 - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H },
      p2: { x: W - 30 - PADDLE_W, y: H / 2 - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H },
      score: [0, 0], phase: 'serve', serveDir: 1, winner: -1, rally: 0, speed: BASE_SPEED, aiTarget: H / 2, aiError: 0, lastHit: -1
    };
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function movePaddle(state, who, y) {
    const p = who === 0 ? state.p1 : state.p2;
    p.y = clamp(y, 0, state.h - p.h);
    return p.y;
  }

  function serve(state, rng = Math.random) {
    if (state.phase === 'over') return false;
    const dir = state.serveDir;
    const angle = (rng() * 0.7 - 0.35);
    state.speed = BASE_SPEED;
    state.ball.x = state.w / 2;
    state.ball.y = state.h / 2;
    state.ball.vx = Math.cos(angle) * state.speed * dir;
    state.ball.vy = Math.sin(angle) * state.speed;
    state.rally = 0;
    state.phase = 'play';
    state.lastHit = -1;
    state.aiError = (rng() - 0.5) * [0, 90, 46, 18][state.level];
    return true;
  }

  function point(state, winner) {
    state.score[winner]++;
    state.serveDir = winner === 0 ? 1 : -1;
    state.ball = { x: state.w / 2, y: state.h / 2, vx: 0, vy: 0, r: BALL_R };
    if (state.score[winner] >= state.target) { state.phase = 'over'; state.winner = winner; }
    else state.phase = 'serve';
  }

  function step(state, dt) {
    if (state.phase !== 'play') return;
    const b = state.ball;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      b.x += b.vx * h;
      b.y += b.vy * h;
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); }
      if (b.y + b.r > state.h) { b.y = state.h - b.r; b.vy = -Math.abs(b.vy); }
      const p1 = state.p1, p2 = state.p2;
      if (b.vx < 0 && b.x - b.r <= p1.x + p1.w && b.x + b.r >= p1.x && b.y >= p1.y - b.r && b.y <= p1.y + p1.h + b.r) {
        const off = clamp((b.y - (p1.y + p1.h / 2)) / (p1.h / 2), -1, 1);
        state.speed = Math.min(820, state.speed * 1.045);
        const dir = Math.atan2(off * 0.9, 1);
        b.vx = Math.cos(dir) * state.speed;
        b.vy = Math.sin(dir) * state.speed;
        b.x = p1.x + p1.w + b.r;
        state.rally++;
        state.lastHit = 0;
        state.aiError = (Math.random() - 0.5) * [0, 90, 46, 18][state.level];
      } else if (b.vx > 0 && b.x + b.r >= p2.x && b.x - b.r <= p2.x + p2.w && b.y >= p2.y - b.r && b.y <= p2.y + p2.h + b.r) {
        const off = clamp((b.y - (p2.y + p2.h / 2)) / (p2.h / 2), -1, 1);
        state.speed = Math.min(820, state.speed * 1.045);
        const dir = Math.atan2(off * 0.9, 1);
        b.vx = -Math.cos(dir) * state.speed;
        b.vy = Math.sin(dir) * state.speed;
        b.x = p2.x - b.r;
        state.rally++;
        state.lastHit = 1;
      }
      if (b.x + b.r < -20) { point(state, 1); return; }
      if (b.x - b.r > state.w + 20) { point(state, 0); return; }
    }
  }

  // 预测球到右侧球拍位置时的纵坐标（含上下反弹）。
  function predictY(state, targetX) {
    const b = state.ball;
    if (state.phase !== 'play' || b.vx <= 0) return state.h / 2;
    let x = b.x, y = b.y, vx = b.vx, vy = b.vy;
    const minY = BALL_R, maxY = state.h - BALL_R;
    let guard = 0;
    while (x < targetX && guard++ < 20) {
      const tx = (targetX - x) / vx;
      let ty = vy > 0 ? (maxY - y) / vy : vy < 0 ? (minY - y) / vy : Infinity;
      if (ty >= tx || ty < 0) { y += vy * tx; break; }
      y += vy * ty; x += vx * ty; vy = -vy;
    }
    return clamp(y, minY, maxY);
  }

  function aiStep(state, dt) {
    if (state.phase !== 'play') { state.aiTarget = state.h / 2; return; }
    const b = state.ball;
    if (b.vx > 0) state.aiTarget = clamp(predictY(state, state.p2.x) + state.aiError, BALL_R, state.h - BALL_R);
    else state.aiTarget = clamp(state.h / 2 + (b.y - state.h / 2) * 0.25, BALL_R, state.h - BALL_R);
    const p = state.p2;
    const maxSpeed = [0, 330, 470, 620][state.level];
    const center = p.y + p.h / 2;
    const diff = state.aiTarget - center;
    const move = clamp(diff, -maxSpeed * dt, maxSpeed * dt);
    p.y = clamp(center + move - p.h / 2, 0, state.h - p.h);
  }

  return { W, H, PADDLE_W, PADDLE_H, BALL_R, create, movePaddle, serve, step, predictY, aiStep, point };
})();
if (typeof module !== 'undefined') module.exports = Pingpong;
