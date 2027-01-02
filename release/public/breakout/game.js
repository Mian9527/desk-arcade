'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const store = ArcadeKit.store('breakout');
  let sound = store.get('sound', true);
  const systemReduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let fx = store.get('effects', !systemReduced);
  const beep = (freq, dur, type, vol) => ArcadeKit.beep(freq, dur, type, vol, sound);
  const toast = (msg, ms) => ArcadeKit.toast(msg, ms);
  let state = null, paused = false, raf = 0, last = 0, best = store.get('best', 0);
  const keys = { left: false, right: false };
  const canvas = $('#canvas'), ctx = canvas.getContext('2d');
  const W = Breakout.W, H = Breakout.H;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const THEMES = [
    { name: '星尘训练场', bg: ['#0d2043', '#1b1545', '#071428'], accent: '#66c7ff', accent2: '#c77dff' },
    { name: '熔炉防线', bg: ['#2a1408', '#45151f', '#160a16'], accent: '#ff9a5c', accent2: '#ffd166' },
    { name: '镜像回廊', bg: ['#082b2e', '#102a4d', '#07121f'], accent: '#59f2d6', accent2: '#7fd3ff' },
    { name: '脉冲跑道', bg: ['#06281f', '#0b2f43', '#071426'], accent: '#5dffb0', accent2: '#59d7ff' },
    { name: '核心堡垒', bg: ['#1c1038', '#3a1230', '#0b1026'], accent: '#f28cff', accent2: '#ffb86b' },
    { name: '终焉核心', bg: ['#230812', '#31143a', '#090a18'], accent: '#ff6b81', accent2: '#c77dff' }
  ];
  const POWER_INFO = {
    wide: { label: '宽挡!', short: '宽', color: '#67d6a3', freq: 660 },
    slow: { label: '慢速!', short: '慢', color: '#7fd3ff', freq: 440 },
    magnet: { label: '磁力!', short: '磁', color: '#b79aff', freq: 580 },
    fire: { label: '火球穿透!', short: '火', color: '#ff9a3d', freq: 980 },
    laser: { label: '激光!', short: '激', color: '#ff5d7a', freq: 1040 },
    multi: { label: '三球!', short: '球', color: '#ffe066', freq: 760 },
    shield: { label: '护盾!', short: '盾', color: '#8affd1', freq: 700 },
    frenzy: { label: '狂暴双倍分!', short: '狂', color: '#ff7847', freq: 1180 },
    life: { label: '生命+1', short: '命', color: '#ff8fa3', freq: 880 }
  };
  const EFFECT_COLORS = {
    wide: '#67d6a3', slow: '#7fd3ff', magnet: '#b79aff', fire: '#ff9a3d',
    laser: '#ff5d7a', frenzy: '#ff7847', shield: '#8affd1', multi: '#ffe066'
  };
  const STARS = Array.from({ length: 90 }, (_, i) => ({
    x: (i * 167 + 37) % W,
    y: (i * i * 19 + 11) % H,
    r: i % 3 ? 1 : 1.8,
    speed: 3 + (i % 5) * 3,
    phase: i * 1.37,
    tw: 0.7 + (i % 4) * 0.35
  }));
  const glowSprite = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,244,196,0.9)');
    grad.addColorStop(0.35, 'rgba(255,201,99,0.45)');
    grad.addColorStop(1, 'rgba(255,201,99,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
  })();

  let particles = [], floaters = [], rings = [];
  let effectsSig = '';
  let shake = 0, paddleKick = 0, paddleVel = 0, paddlePrevX = null;
  let intro = 0, fxLevel = -1, announcedPhase = '';
  const MAX_PARTICLES = 260;

  const theme = () => THEMES[state?.level || 0] || THEMES[0];

  function fitCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    return true;
  }

  function resetFx() {
    particles = []; floaters = []; rings = [];
    shake = 0; paddleKick = 0; paddleVel = 0; paddlePrevX = null;
    intro = 0; fxLevel = state ? state.level : -1; effectsSig = '';
    if (state) {
      for (const b of state.bricks) b._flash = 0;
      for (const ball of Breakout.allBalls(state)) ball._trail = [];
    }
  }

  function pushParticle(p) {
    if (!fx) return;
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(p);
  }

  function burst(x, y, color, count = 12, speed = 260, life = 0.55, size = 4, kind = 'spark') {
    if (!fx) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      pushParticle({
        kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'shard' ? 90 : 0),
        life: life * (0.6 + Math.random() * 0.7), max: life,
        size: size * (0.6 + Math.random() * 0.9), rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 14, grav: kind === 'shard' ? 520 : 120, color
      });
    }
  }

  function ring(x, y, color, maxR = 46) {
    if (!fx) return;
    rings.push({ x, y, r: 6, maxR, life: 0.38, max: 0.38, color });
    if (rings.length > 24) rings.shift();
  }

  function floater(x, y, text, color = '#ffffff', size = 17) {
    if (!fx) return;
    floaters.push({ x, y, text, color, size, life: 0.9, max: 0.9 });
    if (floaters.length > 18) floaters.shift();
  }

  function celebrate() {
    if (!fx || !state) return;
    for (let i = 0; i < 5; i++) {
      const colors = ['#ffd166', '#66c7ff', '#ff8fa3', '#7dffb0', '#c77dff'];
      burst(120 + i * (W - 240) / 4, 110 + (i % 2) * 90, colors[i % colors.length], 18, 340, 0.8, 5, 'shard');
    }
  }

  function processEvents() {
    if (!state || !Array.isArray(state.events)) return;
    for (const ev of state.events) {
      if (ev.type === 'brickHit') {
        if (ev.brick) ev.brick._flash = 1;
        const color = ev.broken ? (ev.color || '#ffffff') : '#ffffff';
        burst(ev.x, ev.y, color, ev.broken ? 16 : 6, ev.broken ? 300 : 180, ev.broken ? 0.6 : 0.3, ev.broken ? 5 : 3, ev.broken ? 'shard' : 'spark');
        if (ev.broken) {
          ring(ev.x, ev.y, ev.color || '#ffffff', 52);
          floater(ev.x, ev.y - 6, '+' + ev.points, '#ffe9a8', 17);
        }
        if (ev.combo >= 5) floater(ev.x, ev.y - 30, ev.combo + ' 连击', '#ffd166', 15);
        beep(ev.broken ? 560 + Math.min(240, ev.combo * 12) : 330 + Math.min(180, ev.combo * 10), 0.04, ev.broken ? 'square' : 'triangle', 0.032);
      } else if (ev.type === 'paddleBounce') {
        paddleKick = 1;
        burst(ev.x, ev.y - 2, '#ffd166', 5, 150, 0.25, 3, 'spark');
        beep(230 + Math.abs(ev.off) * 130, 0.035, 'triangle', 0.035);
      } else if (ev.type === 'wallBounce') {
        burst(ev.x, ev.y, theme().accent, 3, 110, 0.22, 2.5, 'spark');
        beep(175, 0.025, 'sine', 0.016);
      } else if (ev.type === 'powerupSpawn') {
        const info = POWER_INFO[ev.kind];
        if (info) ring(ev.x, ev.y, info.color, 30);
      } else if (ev.type === 'powerupPickup') {
        const info = POWER_INFO[ev.kind];
        if (info) {
          burst(ev.x, ev.y, info.color, 16, 260, 0.55, 4, 'spark');
          ring(ev.x, ev.y, info.color, 58);
          floater(ev.x, ev.y - 22, info.label, info.color, 19);
          beep(info.freq, 0.09, 'triangle', 0.05);
        }
      } else if (ev.type === 'magnetCatch') {
        burst(ev.x, ev.y, '#b79aff', 8, 170, 0.35, 3, 'spark');
        floater(ev.x, ev.y - 18, '磁力吸附!', '#b79aff', 15);
        beep(480, 0.05, 'sine', 0.035);
      } else if (ev.type === 'shieldSave') {
        burst(ev.x, ev.y, '#8affd1', 16, 260, 0.5, 4, 'spark');
        ring(ev.x, ev.y, '#8affd1', 62);
        floater(ev.x, ev.y - 20, '护盾弹回!', '#8affd1', 18);
        beep(720, 0.09, 'triangle', 0.05);
      } else if (ev.type === 'multiSpawn') {
        burst(ev.x, ev.y, '#ffe066', 8, 190, 0.35, 3, 'spark');
      } else if (ev.type === 'ballLost') {
        burst(ev.x, ev.y, '#ffd166', 7, 180, 0.4, 3, 'spark');
        beep(250, 0.06, 'triangle', 0.03);
      } else if (ev.type === 'lifeLost') {
        if (fx) shake = Math.max(shake, 7);
        burst(ev.x, ev.y, '#ff7a7a', 18, 320, 0.7, 5, 'shard');
        ring(ev.x, ev.y, '#ff7a7a', 64);
        floater(ev.x, ev.y - 26, '漏球!', '#ff9a9a', 20);
        beep(180, 0.14, 'sawtooth', 0.05);
      }
    }
    state.events = [];
  }

  function updateFx(dt) {
    if (!state) return;
    if (state.level !== fxLevel) resetFx();
    intro += dt;
    const px = state.paddle.x + state.paddle.w / 2;
    if (paddlePrevX !== null && dt > 0) {
      const v = (px - paddlePrevX) / dt;
      paddleVel += (v - paddleVel) * Math.min(1, dt * 18);
    }
    paddlePrevX = px;
    paddleKick = Math.max(0, paddleKick - dt * 6);
    shake = Math.max(0, shake - dt * 26);
    for (const b of state.bricks) if (b._flash > 0) b._flash = Math.max(0, b._flash - dt * 5);
    if (!fx) {
      particles = []; floaters = []; rings = [];
      for (const ball of Breakout.allBalls(state)) ball._trail = [];
      return;
    }
    for (const ball of Breakout.allBalls(state)) {
      if (!Array.isArray(ball._trail)) ball._trail = [];
      if (!ball.stuck && state.phase === 'play') {
        ball._trail.push({ x: ball.x, y: ball.y, life: 0.3, max: 0.3 });
        if (ball._trail.length > 24) ball._trail.shift();
        if (state.fire > 0 && Math.random() < 0.45) {
          pushParticle({
            kind: 'spark', x: ball.x, y: ball.y,
            vx: -ball.vx * 0.08 + (Math.random() - 0.5) * 60,
            vy: -ball.vy * 0.08 + (Math.random() - 0.5) * 60,
            life: 0.3, max: 0.3, size: 3, rot: 0, vr: 0, grav: -40, color: '#ff9a3d'
          });
        }
      } else if (ball.stuck) ball._trail = [];
      for (const p of ball._trail) p.life -= dt;
      ball._trail = ball._trail.filter(p => p.life > 0);
    }
    for (const p of particles) {
      p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
    }
    particles = particles.filter(p => p.life > 0);
    for (const r of rings) { r.r += (r.maxR / r.max) * dt; r.life -= dt; }
    rings = rings.filter(r => r.life > 0);
    for (const f of floaters) { f.y -= 44 * dt; f.life -= dt; }
    floaters = floaters.filter(f => f.life > 0);
  }

  function showHome() {
    $('#bestline').innerHTML = '最高分 <b>' + best + '</b>';
  }

  function drawBackground(t) {
    const th = theme();
    const field = ctx.createLinearGradient(0, 0, W, H);
    field.addColorStop(0, th.bg[0]); field.addColorStop(0.52, th.bg[1]); field.addColorStop(1, th.bg[2]);
    ctx.fillStyle = field;
    ctx.fillRect(-28, -28, W + 56, H + 56);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, color) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color + '2e'); g.addColorStop(1, color + '00');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    glow(W * (fx ? 0.22 + Math.sin(t * 0.23) * 0.03 : 0.22), H * 0.16, 320, th.accent);
    glow(W * (fx ? 0.82 + Math.cos(t * 0.19) * 0.03 : 0.82), H * 0.72, 360, th.accent2);
    ctx.restore();
    for (const s of STARS) {
      const y = fx ? (s.y + t * s.speed) % H : s.y;
      ctx.globalAlpha = fx ? 0.22 + 0.5 * Math.abs(Math.sin(t * s.tw + s.phase)) : 0.35;
      ctx.fillStyle = '#dff6ff';
      ctx.beginPath(); ctx.arc(s.x, y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 底部透视网格，给球台增加纵深。
    ctx.save();
    ctx.strokeStyle = th.accent;
    ctx.globalAlpha = 0.09;
    ctx.lineWidth = 1;
    const horizon = H * 0.66;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo(W / 2 + i * 13, horizon); ctx.lineTo(W / 2 + i * 78, H); ctx.stroke();
    }
    for (let i = 1; i <= 5; i++) {
      const y = horizon + i * i * 7;
      ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(W - 18, y); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = th.accent + '99';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.strokeStyle = '#ffffff2e';
    ctx.lineWidth = 1;
    ctx.strokeRect(16, 16, W - 32, H - 32);
    ctx.fillStyle = '#ffffff70';
    ctx.font = '600 13px system-ui,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(th.name, W / 2, 36);
  }

  function drawBricks(t) {
    const brickW = (W - 80 - 6 * 9) / 10;
    for (const b of state.bricks) {
      if (!b.alive) continue;
      const row = Math.round((b.y - 78) / 30);
      const col = Math.round((b.x - 40) / (brickW + 6));
      const delay = (row * 0.7 + col) * 0.035;
      const p = fx ? clamp((intro - delay) / 0.35, 0, 1) : 1;
      if (p <= 0) continue;
      const flash = b._flash || 0;
      if (fx && b.moving) {
        ctx.save();
        ctx.globalAlpha = 0.12 * p;
        ctx.fillStyle = b.color;
        roundRect(ctx, b.x - 7, b.y, b.w, b.h, 6); ctx.fill();
        roundRect(ctx, b.x + 7, b.y, b.w, b.h, 6); ctx.fill();
        ctx.restore();
      }
      const jx = fx && flash > 0 ? (Math.random() - 0.5) * flash * 3 : 0;
      const jy = fx && flash > 0 ? (Math.random() - 0.5) * flash * 2 : 0;
      ctx.save();
      ctx.translate(b.x + b.w / 2 + jx, b.y + b.h / 2 + jy);
      const s = fx ? 0.94 + 0.06 * p : 1;
      ctx.scale(s, s);
      ctx.globalAlpha = p;
      if (fx && flash > 0.05) { ctx.shadowBlur = 14; ctx.shadowColor = b.color; }
      ctx.fillStyle = b.color;
      roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 6); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff59';
      roundRect(ctx, -b.w / 2 + 5, -b.h / 2 + 4, b.w - 10, 5, 2.5); ctx.fill();
      const pulse = b.hp === 1 && fx ? 0.17 + 0.09 * Math.sin(t * 5 + b.x * 0.05) : 0.17;
      ctx.fillStyle = 'rgba(255,255,255,' + pulse + ')';
      roundRect(ctx, -b.w / 2 + 9, -b.h / 2 + 7, b.w - 18, b.h - 14, 4); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      roundRect(ctx, -b.w / 2 + 4, b.h / 2 - 7, b.w - 8, 4, 2); ctx.fill();
      if (flash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + (flash * 0.55) + ')';
        roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 6); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.28 + flash * 0.5) + ')';
      ctx.lineWidth = 1.2;
      roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 6); ctx.stroke();
      if (b.steel) {
        ctx.strokeStyle = 'rgba(24,42,60,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-b.w / 2 + 12, b.h / 2 - 4);
        ctx.lineTo(-b.w * 0.18, -b.h / 2 + 4);
        ctx.moveTo(0, b.h / 2 - 4);
        ctx.lineTo(b.w * 0.32, -b.h / 2 + 4);
        ctx.stroke();
        ctx.fillStyle = '#e8f2f8';
        for (const [rx, ry] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          ctx.beginPath(); ctx.arc(rx * (b.w / 2 - 8), ry * (b.h / 2 - 6), 2.4, 0, Math.PI * 2); ctx.fill();
        }
      } else if (b.type === 'explosive') {
        ctx.fillStyle = '#2b0f14';
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(3, -7); ctx.lineTo(10, -13); ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 10px system-ui,sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✸', 11, -14);
      } else if (b.type === 'bonus') {
        ctx.fillStyle = '#7a4d00';
        ctx.font = 'bold 16px system-ui,sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
      } else if (b.moving) {
        ctx.fillStyle = 'rgba(4,42,28,0.8)';
        ctx.font = 'bold 15px system-ui,sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('‹', -b.w / 2 + 11, 0);
        ctx.fillText('›', b.w / 2 - 11, 0);
      }
      if (b.hp < b.max) {
        ctx.strokeStyle = 'rgba(42,12,0,0.42)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-b.w / 2 + 8, -b.h / 2 + 5);
        ctx.lineTo(-b.w * 0.12, -1);
        if (b.max - b.hp >= 1) ctx.lineTo(b.w * 0.18, b.h / 2 - 6);
        if (b.max - b.hp >= 2) { ctx.moveTo(b.w * 0.28, -b.h / 2 + 6); ctx.lineTo(b.w * 0.1, 2); }
        ctx.stroke();
      }
      if (b.max > 1 && Number.isFinite(b.max)) {
        for (let i = 0; i < b.max; i++) {
          const x = (i - (b.max - 1) / 2) * 11;
          ctx.fillStyle = i < b.hp ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.38)';
          ctx.beginPath(); ctx.arc(x, b.h / 2 - 7, 2.6, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawPowerups(t) {
    for (const pu of state.powerups) {
      if (!pu.alive) continue;
      const info = POWER_INFO[pu.kind] || POWER_INFO.wide;
      const bob = fx ? Math.sin(t * 5 + pu.x * 0.04) * 3 : 0;
      ctx.save();
      ctx.translate(pu.x, pu.y + bob);
      if (fx) ctx.rotate(Math.sin(t * 3 + pu.x * 0.03) * 0.07);
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = info.color;
      ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = info.color;
      roundRect(ctx, -19, -12, 38, 24, 12); ctx.fill();
      ctx.fillStyle = '#ffffff66';
      roundRect(ctx, -14, -9, 28, 6, 3); ctx.fill();
      ctx.strokeStyle = '#ffffffe0';
      ctx.lineWidth = 1.6;
      roundRect(ctx, -19, -12, 38, 24, 12); ctx.stroke();
      ctx.fillStyle = '#08202b';
      ctx.font = 'bold ' + (info.short.length > 1 ? 12 : 14) + 'px system-ui,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(info.short, 0, 1);
      ctx.restore();
    }
  }

  function drawPaddle(t) {
    const p = state.paddle;
    const th = theme();
    if (fx && Math.abs(paddleVel) > 260) {
      ctx.save();
      ctx.fillStyle = '#ffd16624';
      for (const k of [0.02, 0.04]) {
        const gx = p.x - paddleVel * k;
        ctx.fillRect(gx, p.y, p.w, p.h);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
    if (fx) {
      ctx.rotate(clamp(paddleVel * 0.00022, -0.09, 0.09));
      ctx.scale(1 + paddleKick * 0.04, 1 - paddleKick * 0.1);
    }
    const grad = ctx.createLinearGradient(0, -p.h / 2, 0, p.h / 2);
    grad.addColorStop(0, '#ffe9b0'); grad.addColorStop(0.55, '#f5bd57'); grad.addColorStop(1, '#cf7f2e');
    ctx.fillStyle = grad;
    roundRect(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.8)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 7); ctx.stroke();
    ctx.fillStyle = state.slow > 0 ? '#7fd3ff' : th.accent;
    ctx.fillRect(-p.w / 2 + 9, -p.h / 2 + 2, p.w - 18, 3);
    ctx.fillStyle = '#fff8e6';
    roundRect(ctx, -p.w / 4, -2, p.w / 2, 4, 2); ctx.fill();
    ctx.fillStyle = '#fff3cf';
    for (const x of [-p.w / 2 + 10, p.w / 2 - 10]) {
      ctx.beginPath(); ctx.arc(x, 0, 5, 0, Math.PI * 2); ctx.fill();
    }
    if (state.wide > 0) {
      ctx.fillStyle = 'rgba(103,214,163,0.75)';
      roundRect(ctx, -p.w / 2 + 10, p.h / 2 - 3, p.w - 20, 4, 2); ctx.fill();
    }
    if (state.magnet > 0) {
      ctx.strokeStyle = '#b79aff';
      ctx.lineWidth = 2.5;
      for (const mx of [-p.w / 2 + 18, p.w / 2 - 18]) {
        ctx.beginPath();
        ctx.arc(mx, -p.h / 2 - 2, 11, Math.PI * (1.05 + Math.sin(t * 6) * 0.08), Math.PI * (1.95 + Math.sin(t * 6) * 0.08));
        ctx.stroke();
      }
    }
    if (state.laser > 0) {
      ctx.fillStyle = '#ff5d7a';
      for (const mx of [-p.w / 2 + 14, p.w / 2 - 14]) {
        ctx.beginPath(); ctx.arc(mx, -p.h / 2 - 3, 4.5 + Math.sin(t * 18) * 0.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSingleBall(b, t) {
    const fire = state.fire > 0;
    const trailPts = Array.isArray(b._trail) ? b._trail : [];
    if (fx && trailPts.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const tp of trailPts) {
        const k = tp.life / tp.max;
        ctx.globalAlpha = k * (fire ? 0.45 : 0.32);
        ctx.fillStyle = fire ? '#ff9a3d' : '#ffc963';
        ctx.beginPath(); ctx.arc(tp.x, tp.y, b.r * (0.35 + 0.65 * k), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (fx) {
      ctx.save();
      ctx.globalAlpha = (fire ? 0.72 : 0.5) + 0.12 * Math.sin(t * 7 + b.x * 0.01);
      const gs = b.r * (fire ? 7.6 : 6.4);
      ctx.drawImage(glowSprite, b.x - gs / 2, b.y - gs / 2, gs, gs);
      ctx.restore();
    }
    const speed = Math.hypot(b.vx, b.vy);
    const stretch = fx && !b.stuck ? clamp(speed / 2600, 0, 0.22) : 0;
    ctx.save();
    ctx.translate(b.x, b.y);
    if (stretch > 0 && speed > 1) { ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.scale(1 + stretch, 1 - stretch * 0.45); }
    ctx.fillStyle = fire ? '#ffb36b' : '#fff3cf';
    ctx.beginPath(); ctx.arc(0, 0, fire ? b.r + 1.5 : b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-b.r * 0.32, -b.r * 0.32, b.r * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (fx && state.phase === 'play') {
      ctx.strokeStyle = fire ? '#ff9a3d88' : '#ffc96370';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + (fire ? 6 : 4) + Math.sin(t * 6) * 1.2, 0, Math.PI * 2); ctx.stroke();
    }
    if (b.stuck) {
      ctx.save();
      ctx.fillStyle = theme().accent + '66';
      for (let i = 0; i < 9; i++) {
        const y = b.y - 28 - i * 22;
        if (y < 52) break;
        ctx.beginPath(); ctx.arc(b.x, y, 2.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawBall(t) {
    for (const b of Breakout.allBalls(state)) drawSingleBall(b, t);
  }

  function drawBolts() {
    if (!state.bolts?.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (const bolt of state.bolts) {
      if (!bolt.alive) continue;
      ctx.strokeStyle = '#ff5d7a';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(bolt.x, bolt.y + 16); ctx.lineTo(bolt.x, bolt.y - 4); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bolt.x, bolt.y + 13); ctx.lineTo(bolt.x, bolt.y - 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawShield(t) {
    if (!state.shield) return;
    const y = H - 34;
    ctx.save();
    ctx.globalAlpha = fx ? 0.55 + 0.2 * Math.sin(t * 5) : 0.75;
    ctx.strokeStyle = '#8affd1';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(W - 20, y); ctx.stroke();
    ctx.fillStyle = '#8affd1';
    for (let x = 70; x < W - 40; x += 90) {
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawFx() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      if (p.kind !== 'spark') continue;
      const k = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = k;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    }
    ctx.restore();
    for (const p of particles) {
      if (p.kind !== 'shard') continue;
      const k = clamp(p.life / p.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      ctx.restore();
    }
    for (const r of rings) {
      const k = clamp(r.life / r.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = k * 0.75;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    for (const f of floaters) {
      const k = clamp(f.life / f.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.font = '800 ' + f.size + 'px system-ui,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  function draw() {
    if (!state) return;
    if (!fitCanvas()) return;
    const t = performance.now() / 1000;
    ctx.save();
    if (fx && shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBackground(t);
    drawBricks(t);
    drawPowerups(t);
    drawShield(t);
    drawPaddle(t);
    drawBolts();
    drawBall(t);
    drawFx();
    ctx.fillStyle = '#ffffff66';
    ctx.font = 'bold 14px system-ui,sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('生命 ' + '♥'.repeat(state.lives), 24, H - 16);
    ctx.restore();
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

  function syncEffects() {
    const entries = [];
    const timers = [
      ['wide', '宽挡', state.wide], ['slow', '慢速', state.slow],
      ['magnet', '磁力', state.magnet], ['fire', '火球', state.fire],
      ['laser', '激光', state.laser], ['frenzy', '狂暴', state.frenzy]
    ];
    for (const [kind, label, left] of timers) {
      if (left > 0) {
        const total = Breakout.POWER_DEFS[kind]?.duration || left;
        entries.push({ label, value: Math.ceil(left) + 's', pct: clamp(left / total * 100, 0, 100), color: EFFECT_COLORS[kind] });
      }
    }
    if (state.shield) entries.push({ label: '护盾', value: '1次', pct: 100, color: EFFECT_COLORS.shield });
    const balls = Breakout.allBalls(state).length;
    if (balls > 1) entries.push({ label: '球', value: '×' + balls, pct: 100, color: EFFECT_COLORS.multi });
    const sig = entries.map(e => e.label + e.value + Math.round(e.pct)).join('|');
    if (sig === effectsSig) return;
    effectsSig = sig;
    $('#effects').innerHTML = entries.map(e =>
      '<span class="chip" style="--chip:' + e.color + '">' + e.label + ' <b>' + e.value + '</b><i style="width:' + e.pct + '%"></i></span>'
    ).join('');
  }

  function syncHud() {
    $('#score').textContent = state.score;
    $('#lives').textContent = '♥'.repeat(Math.max(0, state.lives)) || '—';
    $('#level').textContent = (state.level + 1) + ' / ' + Breakout.LEVELS.length;
    $('#best').textContent = Math.max(best, state.score);
    syncEffects();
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
    announcedPhase = '';
    resetFx();
    $('#home').hidden = true; $('#play').hidden = false;
    $('#pause').textContent = '暂停';
    syncHud(); draw();
    showOverlay('准备发射', '点击球台或按空格发射，用挡板接住小球', '发射');
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    window.ArcadeSolo?.active(true);
  }

  function hasStuckBall() {
    return !!state && Breakout.allBalls(state).some(b => b.stuck);
  }

  function doLaunch() {
    if (!state || paused) return;
    if (state.phase === 'ready' || state.phase === 'play') {
      if (Breakout.launch(state)) {
        if (state.phase === 'play') hideOverlay();
        for (const b of Breakout.allBalls(state)) b._trail = [];
        beep(520, 0.04, 'triangle', 0.04);
        last = performance.now();
      }
    }
  }

  function nextLevel() {
    if (!state || state.phase !== 'clear') return;
    Breakout.nextLevel(state);
    announcedPhase = '';
    resetFx();
    hideOverlay();
    syncHud(); draw();
    toast('第 ' + (state.level + 1) + ' 关开始');
    beep(560, 0.05);
  }

  function endGame(win) {
    if (state.score > best) { best = state.score; store.set('best', best); showHome(); }
    syncHud();
    if (win) {
      celebrate();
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
      const beforeLives = state.lives;
      if (state.phase === 'play' || state.phase === 'ready') Breakout.step(state, dt);
      processEvents();
      updateFx(dt);
      if (state.lives < beforeLives) {
        if (state.phase === 'over') { draw(); endGame(false); }
        else { showOverlay('准备发射', '还剩 ' + state.lives + ' 条命，点击球台或按空格继续', '发射'); }
      }
      if (state.phase === 'clear' && announcedPhase !== 'clear') {
        announcedPhase = 'clear';
        celebrate();
        beep(660, 0.1, 'triangle', 0.05);
        showOverlay('🎉 过关！', '第 ' + (state.level + 1) + ' 关清空，得分 ' + state.score, '进入下一关');
      } else if (state.phase === 'win') {
        draw(); syncHud();
        if (announcedPhase !== 'win') { announcedPhase = 'win'; endGame(true); }
        return;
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
    if (state.phase === 'ready' || (state.phase === 'play' && hasStuckBall())) doLaunch();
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
      if (state.phase === 'ready' || (state.phase === 'play' && hasStuckBall())) doLaunch();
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
    $('#home').hidden = false; $('#play').hidden = true;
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
  function syncFxBtn() {
    const b = $('#fxBtn');
    b.textContent = '特效' + (fx ? '开' : '关');
    b.setAttribute('aria-pressed', String(fx));
  }
  $('#fxBtn').onclick = () => {
    fx = !fx;
    store.set('effects', fx);
    if (!fx) {
      particles = []; floaters = []; rings = []; shake = 0;
      if (state) for (const b of Breakout.allBalls(state)) b._trail = [];
    }
    syncFxBtn();
    beep(520, 0.04, 'triangle', 0.03);
  };
  $('#soundBtn').ariaPressed = String(sound);
  $('#soundBtn').textContent = '音效' + (sound ? '开' : '关');
  syncFxBtn();
  showHome();
  window.ArcadeSolo?.track?.('action', () => state && {
    mode: 'breakout', status: state.phase, score: state.score, lives: state.lives, level: state.level + 1,
    bricks: state.bricks.filter(b => b.alive).length
  });
})();
