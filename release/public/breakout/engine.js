'use strict';

// 打砖块：挡板反弹小球，清空可破坏砖块过关。钢砖只改变路线，不计入清关。
const Breakout = (() => {
  const W = 900, H = 620, MARGIN = 40, TOP = 78, COLS = 10, GAP = 6;
  const LEVELS = [
    ['1111111111', '1111111111', '2222222222', '3333333333'],
    ['0111111110', '1222222221', '23X2222X32', '1222222221', '0111111110'],
    ['1S111111S1', '1122222211', '1132222311', '1122222211', '1S111111S1'],
    ['1111111111', '1mm2222mm1', '2222222222', '1nn2222nn1', '3333333333'],
    ['33X2222X33', '0222222220', '011**22110', '0222222220', '0333333330'],
    ['33X2222X33', '1Smm33mmS1', '22*2222*22', '1S111111S1', 'nn222222nn', '03X2222X30']
  ];
  const COLORS = { 1: '#ffd166', 2: '#ff8c61', 3: '#c77dff' };
  const POWER_DEFS = {
    wide: { duration: 12, weight: 18 },
    slow: { duration: 8, weight: 16 },
    magnet: { duration: 10, weight: 16 },
    fire: { duration: 6, weight: 14 },
    laser: { duration: 8, weight: 13 },
    multi: { duration: 0, weight: 10 },
    shield: { duration: 0, weight: 10 },
    frenzy: { duration: 8, weight: 8 },
    life: { duration: 0, weight: 4 }
  };
  const DROP_CHANCE = 0.18, PITY = 12, MAX_FALLING = 2, MAX_BALLS = 3;
  const BRICK_H = 24, PADDLE_W = 130, PADDLE_H = 14, BALL_R = 8, PADDLE_Y = H - 46;

  function makeBall(x, y) {
    return { x, y, vx: 0, vy: 0, r: BALL_R, stuck: true, _magnetOff: 0, _fireHits: new Set() };
  }

  function allBalls(s) {
    const out = [];
    if (s.ball) out.push(s.ball);
    for (const b of s.extraBalls || []) if (b && !out.includes(b)) out.push(b);
    return out;
  }

  function create(level = 0) {
    const s = {
      level: Math.max(0, Math.min(LEVELS.length - 1, level)), lives: 3, score: 0, combo: 0,
      paddle: { x: W / 2 - PADDLE_W / 2, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H, target: W / 2 },
      ball: makeBall(W / 2, PADDLE_Y - BALL_R - 1),
      extraBalls: [], bricks: [], powerups: [], bolts: [], events: [],
      phase: 'ready', won: false, time: 0, dry: 0, shield: false,
      slow: 0, wide: 0, magnet: 0, fire: 0, laser: 0, laserTimer: 0, frenzy: 0,
      paddleBase: PADDLE_W
    };
    buildBricks(s);
    return s;
  }

  function brickStyle(ch, hp) {
    if (ch === 'S') return { type: 'steel', hp: Infinity, max: Infinity, color: '#9fb3c8', steel: true, moving: false };
    if (ch === 'X') return { type: 'explosive', hp: 2, max: 2, color: '#ff5d5d', steel: false, moving: false };
    if (ch === '*') return { type: 'bonus', hp: 2, max: 2, color: '#ffd93d', steel: false, moving: false };
    if (ch === 'm') return { type: 'moving', hp: 2, max: 2, color: '#63f2a6', steel: false, moving: true };
    if (ch === 'n') return { type: 'moving', hp: 3, max: 3, color: '#2fd4a7', steel: false, moving: true };
    return { type: 'normal', hp, max: hp, color: COLORS[hp], steel: false, moving: false };
  }

  function buildBricks(s) {
    const pattern = LEVELS[s.level];
    const brickW = (W - 2 * MARGIN - GAP * (COLS - 1)) / COLS;
    s.bricks = [];
    let id = 1;
    pattern.forEach((row, r) => {
      for (let c = 0; c < COLS; c++) {
        const ch = row[c] || '0';
        if (ch === '0') continue;
        const style = brickStyle(ch, Number(ch) || 0);
        const x = MARGIN + c * (brickW + GAP);
        s.bricks.push({
          id: id++, row: r, col: c, ...style,
          x, baseX: x, y: TOP + r * (BRICK_H + GAP),
          w: brickW, h: BRICK_H, alive: true,
          moveRange: style.moving ? 34 : 0,
          moveSpeed: style.moving ? 1.15 + r * 0.12 : 0,
          movePhase: c * 0.7 + r * 0.35
        });
      }
    });
  }

  function emit(s, event) {
    if (Array.isArray(s.events)) s.events.push(event);
  }

  function releaseStuck(s, rng = null, randomAngle = false) {
    const balls = allBalls(s).filter(b => b.stuck);
    if (!balls.length) return false;
    const p = s.paddle;
    for (const b of balls) {
      const off = Math.max(-1, Math.min(1, ((b._magnetOff || 0) / (p.w / 2)) || 0));
      let speed = Math.hypot(b.vx || 0, b.vy || 0);
      if (!(speed >= 200)) speed = randomAngle ? 380 : 430;
      let angle = off * 1.05;
      if (randomAngle && rng && Math.abs(off) < 0.05) angle += rng() * 0.9 - 0.45;
      b.vx = Math.sin(angle) * speed;
      b.vy = -Math.cos(angle) * speed;
      b.stuck = false;
      if (b._magnetOff) b.x = p.x + p.w / 2 + b._magnetOff;
      b.y = p.y - b.r - 1;
      if (Array.isArray(b._fireHits)) b._fireHits.clear();
      emit(s, { type: 'magnetRelease', x: b.x, y: b.y });
    }
    return true;
  }

  function launch(s, rng = Math.random) {
    if (s.phase === 'ready' || s.phase === 'serve') {
      if (!releaseStuck(s, rng, true)) return false;
      s.phase = 'play';
      return true;
    }
    if (s.phase === 'play') return releaseStuck(s);
    return false;
  }

  function resetBall(s) {
    s.ball = makeBall(s.paddle.x + s.paddle.w / 2, s.paddle.y - BALL_R - 1);
    s.extraBalls = [];
    s.bolts = [];
    s.phase = s.lives > 0 ? 'ready' : 'over';
    s.combo = 0;
  }

  function setPaddle(s, x) {
    s.paddle.target = Math.max(s.paddle.w / 2, Math.min(W - s.paddle.w / 2, x));
  }

  function pickPowerupKind(rng) {
    const kinds = Object.keys(POWER_DEFS);
    const total = kinds.reduce((sum, k) => sum + POWER_DEFS[k].weight, 0);
    let roll = rng() * total;
    for (const kind of kinds) {
      roll -= POWER_DEFS[kind].weight;
      if (roll < 0) return kind;
    }
    return kinds[kinds.length - 1];
  }

  function maybeSpawnPowerup(s, b, rng) {
    const guaranteed = b.type === 'bonus';
    const falling = s.powerups.filter(p => p.alive).length;
    if (!guaranteed && falling >= MAX_FALLING) { s.dry++; return false; }
    if (!guaranteed && s.dry < PITY && rng() >= DROP_CHANCE) { s.dry++; return false; }
    const kind = pickPowerupKind(rng);
    const pu = { x: b.x + b.w / 2, y: b.y + b.h / 2, vy: 150, kind, alive: true };
    s.powerups.push(pu);
    s.dry = 0;
    emit(s, { type: 'powerupSpawn', kind, x: pu.x, y: pu.y });
    return true;
  }

  function neighborsOf(s, b) {
    return s.bricks.filter(o => o !== b && o.alive && !o.steel &&
      Math.abs(o.row - b.row) + Math.abs(o.col - b.col) === 1);
  }

  function damageBrick(s, b, rng, cause = 'ball') {
    if (!b || !b.alive || b.steel) return false;
    b.hp--;
    s.combo++;
    let points = 10 * b.max * (1 + Math.floor((s.combo - 1) / 5));
    if (s.frenzy > 0) points *= 2;
    const broken = b.hp <= 0;
    if (broken && b.type === 'bonus') points += 50;
    s.score += points;
    if (broken) b.alive = false;
    else if (b.type === 'normal') b.color = COLORS[b.hp];
    else if (b.type === 'moving') b.color = b.hp === 1 ? '#b8ff9d' : '#63f2a6';
    emit(s, {
      type: 'brickHit', brick: b, x: b.x + b.w / 2, y: b.y + b.h / 2,
      color: b.color, broken, hp: b.hp, max: b.max, combo: s.combo, points, cause
    });
    if (broken) {
      maybeSpawnPowerup(s, b, rng);
      if (b.type === 'explosive') {
        for (const nb of neighborsOf(s, b)) damageBrick(s, nb, rng, 'explosion');
      }
    }
    return true;
  }

  function hitBrick(s, b, rng) {
    return damageBrick(s, b, rng, 'ball');
  }

  function spawnExtraBalls(s) {
    const balls = allBalls(s);
    if (balls.length >= MAX_BALLS) { s.score += 150; return; }
    const src = balls.find(b => !b.stuck) || balls[0] || s.ball;
    const offsets = balls.length === 1 ? [-0.42, 0.42] : [(src.vx >= 0 ? 0.42 : -0.42)];
    const baseSpeed = Math.hypot(src.vx || 0, src.vy || 0) >= 200 ? Math.hypot(src.vx, src.vy) : 430;
    const baseAngle = Math.atan2(src.vy || -1, src.vx || 0);
    for (const off of offsets) {
      if (allBalls(s).length >= MAX_BALLS) break;
      const clone = {
        ...src, x: src.x, y: src.y, stuck: src.stuck,
        vx: Math.cos(baseAngle + off) * baseSpeed,
        vy: Math.sin(baseAngle + off) * baseSpeed,
        _fireHits: new Set(), _magnetOff: (src._magnetOff || 0) + off * 30
      };
      if (clone.stuck) { clone.vx = 0; clone.vy = 0; clone.x = src.x + off * 30; }
      s.extraBalls.push(clone);
      emit(s, { type: 'multiSpawn', x: clone.x, y: clone.y });
    }
  }

  function applyPowerup(s, kind, x, y) {
    const points = { x: x ?? s.ball?.x ?? W / 2, y: y ?? s.ball?.y ?? H / 2 };
    if (kind === 'wide') { s.paddle.w = s.paddleBase + 60; s.wide = POWER_DEFS.wide.duration; }
    else if (kind === 'slow') s.slow = POWER_DEFS.slow.duration;
    else if (kind === 'magnet') s.magnet = POWER_DEFS.magnet.duration;
    else if (kind === 'fire') {
      s.fire = POWER_DEFS.fire.duration;
      for (const b of allBalls(s)) if (Array.isArray(b._fireHits)) b._fireHits.clear();
    } else if (kind === 'laser') { s.laser = POWER_DEFS.laser.duration; s.laserTimer = 0; }
    else if (kind === 'multi') spawnExtraBalls(s);
    else if (kind === 'shield') {
      if (!s.shield) s.shield = true; else s.score += 100;
    } else if (kind === 'frenzy') s.frenzy = POWER_DEFS.frenzy.duration;
    else if (kind === 'life') {
      if (s.lives < 5) s.lives++; else s.score += 100;
    }
    emit(s, { type: 'powerupPickup', kind, x: points.x, y: points.y });
  }

  function overlaps(ball, brick) {
    return !(ball.x + ball.r < brick.x || ball.x - ball.r > brick.x + brick.w ||
      ball.y + ball.r < brick.y || ball.y - ball.r > brick.y + brick.h);
  }

  function bounceOffBrick(ball, brick) {
    const overlapX = Math.min(ball.x + ball.r - brick.x, brick.x + brick.w - (ball.x - ball.r));
    const overlapY = Math.min(ball.y + ball.r - brick.y, brick.y + brick.h - (ball.y - ball.r));
    if (overlapX < overlapY) {
      const left = ball.x < brick.x + brick.w / 2;
      if (left ? ball.vx <= 0 : ball.vx >= 0) return false;
      ball.vx = left ? -Math.abs(ball.vx) : Math.abs(ball.vx);
    } else {
      const above = ball.y < brick.y + brick.h / 2;
      if (above ? ball.vy <= 0 : ball.vy >= 0) return false;
      ball.vy = above ? -Math.abs(ball.vy) : Math.abs(ball.vy);
    }
    return true;
  }

  function approachingBrick(ball, brick) {
    const overlapX = Math.min(ball.x + ball.r - brick.x, brick.x + brick.w - (ball.x - ball.r));
    const overlapY = Math.min(ball.y + ball.r - brick.y, brick.y + brick.h - (ball.y - ball.r));
    if (overlapX < overlapY) {
      const left = ball.x < brick.x + brick.w / 2;
      return left ? ball.vx >= 0 : ball.vx <= 0;
    }
    const above = ball.y < brick.y + brick.h / 2;
    return above ? ball.vy >= 0 : ball.vy <= 0;
  }

  function pruneFireHits(s, ball) {
    if (!ball._fireHits || !ball._fireHits.size) return;
    for (const id of [...ball._fireHits]) {
      const brick = s.bricks.find(b => b.id === id);
      if (!brick || !brick.alive || !overlaps(ball, brick)) ball._fireHits.delete(id);
    }
  }

  function removeBall(s, ball) {
    if (ball === s.ball) {
      if (s.extraBalls.length) s.ball = s.extraBalls.shift();
      else s.ball = null;
    } else {
      s.extraBalls = s.extraBalls.filter(b => b !== ball);
    }
  }

  function step(s, dt, rng = Math.random) {
    s.events = [];
    if (s.phase === 'over' || s.phase === 'win') return;
    s.time = (s.time || 0) + dt;
    // 移动砖按时间正弦往返，始终保持在球台内。
    for (const brick of s.bricks) {
      if (!brick.moving) continue;
      const raw = brick.baseX + Math.sin(s.time * brick.moveSpeed + brick.movePhase) * brick.moveRange;
      brick.x = Math.max(MARGIN, Math.min(W - MARGIN - brick.w, raw));
    }
    // 挡板跟随目标位置。
    const p = s.paddle, targetX = p.target - p.w / 2;
    const move = Math.max(-1400 * dt, Math.min(1400 * dt, targetX - p.x));
    p.x = Math.max(0, Math.min(W - p.w, p.x + move));
    if (s.wide > 0) { s.wide -= dt; if (s.wide <= 0) { p.w = s.paddleBase; } }
    if (s.slow > 0) s.slow -= dt;
    if (s.magnet > 0) s.magnet -= dt;
    if (s.fire > 0) s.fire -= dt;
    if (s.laser > 0) s.laser -= dt;
    if (s.frenzy > 0) s.frenzy -= dt;
    if (s.magnet <= 0 && s.phase === 'play') releaseStuck(s);

    let lastBallLost = false;
    const speedFactor = (s.slow > 0 ? 0.62 : 1) * (s.frenzy > 0 ? 1.35 : 1);
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps * speedFactor;
    for (let k = 0; k < steps && !lastBallLost; k++) {
      for (const b of [...allBalls(s)]) {
        if (b.stuck) {
          b.x = p.x + p.w / 2 + (b._magnetOff || 0);
          b.y = p.y - b.r - 1;
          continue;
        }
        b.x += b.vx * h; b.y += b.vy * h;
        if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); b._fireHits?.clear(); emit(s, { type: 'wallBounce', side: 'left', x: b.x, y: b.y }); }
        if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); b._fireHits?.clear(); emit(s, { type: 'wallBounce', side: 'right', x: b.x, y: b.y }); }
        if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); b._fireHits?.clear(); emit(s, { type: 'wallBounce', side: 'top', x: b.x, y: b.y }); }
        if (b.vy > 0 && b.y + b.r >= p.y && b.y - b.r <= p.y + p.h && b.x >= p.x - b.r && b.x <= p.x + p.w + b.r) {
          const off = Math.max(-1, Math.min(1, (b.x - (p.x + p.w / 2)) / (p.w / 2)));
          b._fireHits?.clear();
          if (s.magnet > 0) {
            b.stuck = true;
            b._magnetOff = Math.max(-p.w / 2, Math.min(p.w / 2, b.x - (p.x + p.w / 2)));
            b.vx = 0; b.vy = 0;
            b.x = p.x + p.w / 2 + b._magnetOff;
            b.y = p.y - b.r - 1;
            s.combo = 0;
            emit(s, { type: 'magnetCatch', x: b.x, y: p.y, off });
          } else {
            const speed = Math.min(760, Math.hypot(b.vx, b.vy) * 1.02);
            const angle = off * 1.05;
            b.vx = Math.sin(angle) * speed;
            b.vy = -Math.cos(angle) * speed;
            b.y = p.y - b.r;
            s.combo = 0;
            emit(s, { type: 'paddleBounce', x: b.x, y: p.y, off });
          }
        }
        for (const brick of s.bricks) {
          if (!brick.alive || !overlaps(b, brick)) continue;
          if (s.fire > 0 && !brick.steel) {
            if (!b._fireHits) b._fireHits = new Set();
            if (approachingBrick(b, brick) && !b._fireHits.has(brick.id)) {
              b._fireHits.add(brick.id);
              damageBrick(s, brick, rng, 'fireball');
            }
            continue;
          }
          if (!bounceOffBrick(b, brick)) continue;
          b._fireHits?.clear();
          if (!brick.steel) damageBrick(s, brick, rng, 'ball');
          break;
        }
        pruneFireHits(s, b);
        if (b.y - b.r > H) {
          if (s.shield) {
            s.shield = false;
            b.y = H - b.r;
            b.vy = -Math.abs(b.vy);
            b._fireHits?.clear();
            emit(s, { type: 'shieldSave', x: b.x, y: H - 34 });
          } else if (allBalls(s).length > 1) {
            emit(s, { type: 'ballLost', x: b.x, y: H - 18 });
            removeBall(s, b);
          } else {
            emit(s, { type: 'lifeLost', x: b.x, y: H - 18, lives: s.lives - 1 });
            s.lives--;
            resetBall(s);
            if (s.lives <= 0) { s.phase = 'over'; s.won = false; }
            lastBallLost = true;
            break;
          }
        }
      }
    }
    if (lastBallLost) return;

    // 激光光束。
    if (s.laser > 0 && s.phase === 'play') {
      s.laserTimer -= dt;
      while (s.laserTimer <= 0) {
        s.bolts.push({ x: p.x + 14, y: p.y - 8, vy: -640, alive: true });
        s.bolts.push({ x: p.x + p.w - 14, y: p.y - 8, vy: -640, alive: true });
        s.laserTimer += 0.18;
      }
    }
    for (const bolt of s.bolts) {
      if (!bolt.alive) continue;
      bolt.y += bolt.vy * dt;
      if (bolt.y < -12) { bolt.alive = false; continue; }
      for (const brick of s.bricks) {
        if (!brick.alive) continue;
        if (bolt.x >= brick.x && bolt.x <= brick.x + brick.w && bolt.y >= brick.y && bolt.y <= brick.y + brick.h) {
          damageBrick(s, brick, rng, 'laser');
          bolt.alive = false;
          break;
        }
      }
    }
    s.bolts = s.bolts.filter(b => b.alive);

    for (const pu of s.powerups) {
      if (!pu.alive) continue;
      pu.y += pu.vy * dt;
      if (pu.y > H + 20) { pu.alive = false; continue; }
      if (pu.y >= p.y && pu.y <= p.y + p.h + 10 && pu.x >= p.x && pu.x <= p.x + p.w) {
        pu.alive = false;
        applyPowerup(s, pu.kind, pu.x, pu.y);
      }
    }
    if (s.phase === 'play' && s.bricks.every(br => !br.alive || br.steel)) {
      if (s.level >= LEVELS.length - 1) { s.phase = 'win'; s.won = true; emit(s, { type: 'levelWin' }); }
      else { s.phase = 'clear'; emit(s, { type: 'levelClear' }); }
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

  return {
    W, H, LEVELS, BRICK_H, COLORS, POWER_DEFS, DROP_CHANCE, PITY,
    create, launch, resetBall, setPaddle, step, nextLevel, hitBrick, damageBrick, applyPowerup, allBalls
  };
})();
if (typeof module !== 'undefined') module.exports = Breakout;
