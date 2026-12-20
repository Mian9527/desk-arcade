'use strict';

(function (root, build) {
  if (typeof module !== 'undefined' && module.exports) module.exports = build();
  else root.Forge = build();
})(globalThis, function () {
  const W = 640, H = 820, X = 16, Y = 22, CW = 76, CH = 68;
  const R = 9, FLOOR = Y + 10 * CH, BASE = FLOOR + 36, STEP = 1 / 150;
  const LIMIT = 1.47, SPEED = 880, FLIGHT = 6, CAP = 60, SHOCK_RADIUS = 110;
  const BAND = 32, FIELD = 230;
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const pickups = ['split', 'magnet', 'plus'];
  const types = ['ore', 'bomb', 'core', 'rotor', ...pickups];
  const solid = o => o.kind === 'ore' || o.kind === 'core' || o.kind === 'bomb';
  const target = g => 22 + (g.stage - 1) * 19 - (5 + 2 * (g.stage - 1)) * g.perks.heat;
  // Current drafts stop at 3. The remaining entries preserve older saves.
  const pullDurations = [0, 1, 1.8, 2.4, 2.6, 2.8, 3, 3.2];
  const pullTime = g => pullDurations[Math.min(g.perks.pull, pullDurations.length - 1)];
  const drillCount = ammo => Math.max(4, Math.ceil(ammo / 8));
  const blastDamage = g => 5 + g.stage + (5 + Math.floor(g.stage / 2)) * g.perks.blast;
  const chipDamage = g => g.perks.blast ? 1 + g.perks.blast * 2 + Math.floor(g.stage / 3) : 0;
  const shockDamage = g => 4 + g.stage * 3 + g.perks.hammer * (4 + g.stage);
  const echoDamage = g => g.perks.hammer * (3 + Math.ceil(g.stage / 2.7));
  const shards = rank => rank ? Math.min(25, 1 + rank * 3) : 0;
  const perks = {
    hammer: ['余震锻锤', 'hammer'],
    rack: ['扩容弹仓', 'plus'],
    drill: ['钨钢弹头', 'ore'],
    blast: ['高爆火药', 'bomb'],
    twin: ['多重折射', 'split'],
    heat: ['快速升温', 'core'],
    pull: ['强磁线圈', 'magnet']
  };
  // Draft descriptions and live physics must use the same numbers.
  function description(g, key) {
    const next = { ...g, perks: {...g.perks, [key]:g.perks[key]+1} };
    switch (key) {
      case 'rack': return '每轮钢珠 ' + g.ammo + ' → ' + Math.min(CAP, g.ammo + 3) +
        ' 颗，满仓后每级强化 1 颗尾珠';
      case 'drill': return '每轮前 ' + drillCount(g.ammo) + ' 颗伤害 +1，随弹仓扩大增加颗数';
      case 'blast': return '爆破伤害 ' + blastDamage(g) + ' → ' + blastDamage(next) +
        '，直击碎矿溅射 ' + chipDamage(next) + ' 点' + (g.perks.blast ? '' : '，爆破范围扩大一格');
      case 'twin': return g.perks.twin >= 8 ? '保持 25 颗分裂珠，合计基础伤害再加 3 点' :
        '首珠首次命中时分裂 ' + shards(g.perks.twin) + ' → ' + shards(next.perks.twin) + ' 颗';
      case 'heat': return '本炉过载门槛 ' + target(g) + ' → ' + target(next) + ' 连击';
      case 'pull': return '开场磁吸 ' + pullTime(g) + ' → ' + pullTime(next) + ' 秒，只引导弹仓发出的钢珠';
      case 'hammer': return '震击伤害 ' + shockDamage(g) + ' → ' + shockDamage(next) +
        '，命中弱点震伤周围 ' + echoDamage(next) + ' 点';
    }
  }
  function random(g) {
    g.seed = (Math.imul(1664525, g.seed) + 1013904223) >>> 0;
    return g.seed / 4294967296;
  }
  function block(col, row, kind, hp = 1) {
    const w = kind === 'core' ? CW * 2 - 8 : CW - 8;
    return {kind, col, row, x: X + col * CW + 4 + w / 2, y: Y + (row + .5) * CH,
      w, h: CH - 8, hp, max: hp, cooldown: 0};
  }
  function create(mode = 'rush', seed = Date.now()) {
    const g = {v: 1, mode, seed: seed >>> 0, phase: 'aim', stage: 1, round: 1, turn: 1,
      score: 0, best: 0, combo: 0, ammo: 8, origin: W / 2, angle: -.437,
      perks: Object.fromEntries(Object.keys(perks).map(k => [k, 0])),
      blocks: [], balls: [], events: [], offers: [], magnet: 0, pickupTime: 0, pending: 0, time: 0, spent: false};
    ['56.4.645','3.b..r.3','.4.65.4.', '4.s..+.4', '.6....6.'].forEach((line, row) => {
      [...line].forEach((symbol, col) => {
        if (symbol === '.') return;
        const kind = ({b:'bomb', r:'rotor', s:'split', '+':'plus'})[symbol] || 'ore';
        g.blocks.push(block(col, row, kind, Number(symbol) || (kind === 'bomb' ? 2 : 1)));
      });
    });
    return g;
  }
  // Ease the slope as the magazine approaches its cap, then resume gradual growth.
  function durability(level) {
    if (level < 8) return 6 + level * 1.75 + level ** 2 * .022;
    const armor = 5.5 + level * 1.27 + Math.min(68, level) ** 2 * .028 +
      Math.max(0, level - 68) * 3 + Math.max(0, level - 90) ** 2 * .013;
    return armor * (1 - .145 * clamp((level - 7) / 62, 0, 1));
  }
  function addRow(g, row) {
    const level = (g.stage - 1) * 8 + g.round;
    const count = 3 + (random(g) < .7 ? 1 : 0) + (level > 5 && random(g) < .55 ? 1 : 0);
    const cols = Array.from({length: 8}, (_, i) => i);
    const take = () => cols.splice(Math.floor(random(g) * cols.length), 1)[0];
    for (let i = 0; i < count; i++) {
      const hp = Math.round(durability(level) * (.55 + random(g) * .46));
      g.blocks.push(block(take(), row, 'ore', hp));
    }
    // Each subsequent furnace has four initial rows and six incoming rows.
    // Rotate a full set so no furnace loses its bombs or its rotors.
    const bonus = ['split','magnet','bomb','plus','rotor','bomb','magnet','split','plus','rotor'];
    const index = g.stage === 1 ? g.round : g.stage * 3 + (g.round === 1 ? row : g.round + 2);
    const bonusKind = bonus[index % bonus.length];
    const kind = bonusKind === 'plus' && g.ammo >= CAP ? 'split' : bonusKind;
    g.blocks.push(block(take(), row, kind, kind === 'bomb' ? 2 : 1));
    if (g.ammo < CAP && kind !== 'plus' && g.round % 2 === 0) g.blocks.push(block(take(), row, 'plus'));
  }
  function weakPoint(g) {
    let front = null, core = null;
    for (const o of g.blocks) {
      if (!o.hp || (o.kind !== 'ore' && o.kind !== 'core')) continue;
      if (o.kind === 'core') core = o;
      if (!front || front.row < o.row) front = o;
    }
    return core && front.row < 7 ? core : front;
  }
  const weakBonus = o => Math.ceil(o.max * (o.kind === 'core' ? .15 : .5));
  function event(g, type, at, value = 0, marble = null) {
    const e = {type, x: at.x, y: at.y, value, combo:g.combo};
    if (at.kind) e.kind = at.kind;
    if (marble) {
      e.nx = marble.nx; e.ny = marble.ny;
      e.hitX = marble.x - R * e.nx; e.hitY = marble.y - R * e.ny;
    }
    g.events.push(e);
  }
  function ball(x, y, angle, power = 1, split = 0) {
    return {x, y, vx: Math.sin(angle) * SPEED, vy: -Math.cos(angle) * SPEED, power, split};
  }
  function fire(g, angle) {
    if (g.phase !== 'aim' || !Number.isFinite(angle)) return false;
    g.angle = clamp(angle, -LIMIT, LIMIT);
    g.phase = 'flight';
    // Stations don't move during a volley. Keep their original order within each band.
    g.bands = Array.from({length: Math.ceil((BASE + R) / BAND)}, (_, i) => {
      const center = (i + .5) * BAND;
      return {
        nearby: g.blocks.filter(o => Math.abs(o.y - center) <= CH),
        magnetic: g.blocks.filter(o => solid(o) && Math.abs(o.y - center) <= FIELD + BAND / 2)
      };
    });
    g.pending = g.volley = g.ammo; g.fired = 0;
    g.mark = weakPoint(g);
    g.combo = g.time = g.delay = 0;
    g.magnet = pullTime(g);
    g.pickupTime = 0;
    g.landing = null;
    return true;
  }
  function split(g, b, count) {
    const angle = Math.atan2(b.vx, -b.vy);
    // Past 25 shards, distribute extra power instead of spawning more bodies.
    const bonus = count === 25 ? Math.max(0, g.perks.twin - 8) * 3 : 0;
    for (let i = 0; i < count && g.balls.length < 90; i++) {
      const spread = (i % 2 ? -1 : 1) * (.48 + .44 * Math.floor(i / 2));
      g.balls.push(ball(b.x, b.y, angle + spread, 1 + Math.floor((bonus + i) / count)));
    }
    event(g, 'split', b);
  }
  function hurt(g, o, amount, marble = null) {
    if (o.hp <= 0 || !solid(o)) return;
    const damage = Math.min(amount, o.hp);
    o.hp -= damage;
    g.combo++;
    g.best = Math.max(g.best, g.combo);
    g.score += (damage * 10 + (o.hp === 0 ? 50 : 0)) * Math.min(5, 1 + Math.floor(g.combo / 10));
    event(g, o.hp ? 'hit' : 'break', o, damage, marble);
    if (g.combo === target(g)) event(g, 'hot', o);
    if (o.hp) return;
    if (o.kind === 'core') {
      g.cleared = true;
      event(g, 'clear', o);
    }
    // Only direct kills create shrapnel. Bomb chains can still propagate.
    if (marble && o.kind === 'ore' && g.perks.blast) pulse(g, o, 1, chipDamage(g));
    if (o.kind === 'bomb') {
      const range = g.perks.blast ? 2 : 1;
      event(g, 'bomb', o, range);
      pulse(g, o, range, blastDamage(g));
    }
  }
  function pulse(g, o, range, damage) {
    for (const n of g.blocks) {
      if (n === o) continue;
      const dx = Math.abs(n.x - o.x) - (n.kind === 'core' ? CW / 2 : 0);
      if (dx <= CW * range && Math.abs(o.y - n.y) <= CH * range) hurt(g, n, damage);
    }
  }
  // A target is hit once even if dozens of balls overlap it. A miss costs nothing.
  function shockTargets(g) {
    const hits = new Map();
    if (g.phase !== 'flight' || g.spent || g.cleared) return hits;
    for (const o of g.blocks) {
      if (!o.hp || !solid(o)) continue;
      const near = g.balls.find(b => {
        const dx = o.kind === 'core' ? Math.max(0, Math.abs(o.x - b.x) - CW / 2) : o.x - b.x;
        return dx * dx + (o.y - b.y) ** 2 <= SHOCK_RADIUS ** 2;
      });
      if (near) hits.set(o, near);
    }
    return hits;
  }
  function shock(g) {
    const hits = shockTargets(g);
    if (!hits.size) return false;
    g.spent = true;
    event(g, 'shock', hits.keys().next().value, hits.size);
    for (const [o, b] of hits) {
      event(g, 'arc', o, 0, { x:b.x, y:b.y, nx:0, ny:0 });
      hurt(g, o, shockDamage(g));
    }
    return true;
  }
  // Distance to the inset rectangle gives a continuous normal along each rounded corner.
  function contact(b, o) {
    if (Math.abs(b.x - o.x) > o.w / 2 + R || Math.abs(b.y - o.y) > o.h / 2 + R) return false;
    const rotor = o.kind === 'rotor';
    const radius = rotor ? 25 : 10;
    const x = rotor ? 0 : o.w / 2 - radius;
    const y = rotor ? 0 : o.h / 2 - radius;
    const dx = b.x - o.x - clamp(b.x - o.x, -x, x);
    const dy = b.y - o.y - clamp(b.y - o.y, -y, y);
    const dist = Math.hypot(dx, dy);
    if (dist >= R + radius || !dist) return false;
    const nx = dx / dist, ny = dy / dist;
    const dot = b.vx * nx + b.vy * ny;
    b.x += nx * (R + radius - dist + .01);
    b.y += ny * (R + radius - dist + .01);
    if (dot >= 0) return false;
    b.nx = nx; b.ny = ny;
    b.vx -= 2 * dot * nx;
    b.vy -= 2 * dot * ny;
    return true;
  }
  function walls(b) {
    let bounce = false;
    if (b.x < X + R || b.x > W - X - R) {
      b.x = clamp(b.x, X + R, W - X - R);
      b.vx *= -1;
      bounce = true;
    }
    if (b.y < Y + R) { b.y = Y + R; b.vy = Math.abs(b.vy); bounce = true; }
    return bounce;
  }
  function attract(g, b) {
    let nearest, distance2 = FIELD ** 2;
    const targets = g.bands ? g.bands[Math.floor(b.y / BAND)].magnetic : g.blocks;
    for (const n of targets) {
      if (!n.hp || (!g.bands && !solid(n))) continue;
      const dx = n.x - b.x, dy = n.y - b.y, d = dx * dx + dy * dy;
      // Don't turn a reflected ball back into the surface it just left.
      if (d < distance2 && dx * b.vx + dy * b.vy > 0) { nearest = n; distance2 = d; }
    }
    if (!nearest) return;
    const factor = 2450 * STEP / Math.sqrt(distance2);
    b.vx += (nearest.x - b.x) * factor;
    b.vy += (nearest.y - b.y) * factor;
    const scale = SPEED / Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    b.vx *= scale; b.vy *= scale;
  }
  const guided = (g, b) => g.pickupTime > 0 || (g.magnet > 0 && b.steel === true);
  function move(g, b) {
    // The coil guides launched steel. Only a collected magnet can bend split shards.
    if (guided(g, b)) attract(g, b);
    for (let i = 0; i < 2; i++) {
      b.x += b.vx * STEP / 2; b.y += b.vy * STEP / 2;
      if (b.y >= BASE) {
        if (g.landing === null) g.landing = b.x;
        if (b.lead) g.mark = null;
        return true;
      }
      if (walls(b)) event(g, 'wall', b);
      for (const o of g.bands[Math.floor(b.y / BAND)].nearby) {
        if (!o.hp || Math.abs(b.y - o.y) > 40) continue;
        if (pickups.includes(o.kind)) {
          if ((b.x - o.x) ** 2 + (b.y - o.y) ** 2 > 32 ** 2) continue;
          o.hp = 0;
          if (o.kind === 'split' || (o.kind === 'plus' && g.ammo === CAP)) split(g, b, 4);
          else {
            if (o.kind === 'magnet') {
              g.pickupTime = 2.5;
              g.magnet = Math.max(g.magnet, g.pickupTime);
            }
            if (o.kind === 'plus') g.ammo++;
            event(g, o.kind, o);
          }
        } else if (contact(b, o)) {
          if (o.kind === 'rotor') {
            if (!o.cooldown) {
              o.cooldown = .23;
              pulse(g, o, 1, 2 + Math.floor(g.stage * .55));
              event(g, 'rotor', o);
            }
          } else {
            const bonus = b.lead && g.mark === o ? weakBonus(o) : 0;
            if (bonus) event(g, 'crit', o, bonus, b);
            if (b.lead) g.mark = null;
            b.lead = false;
            hurt(g, o, b.power + Number(g.combo >= target(g)) + bonus, b);
            if (bonus && g.perks.hammer) pulse(g, o, 1, echoDamage(g));
            if (b.split) { split(g, b, b.split); b.split = 0; }
          }
          if (Math.abs(b.vy) < 60) {
            b.vy = b.vy < 0 ? -60 : 60;
            b.vx = Math.sign(b.vx) * Math.sqrt(SPEED ** 2 - 3600);
          }
        }
      }
    }
    return false;
  }
  function draft(g) {
    const pool = Object.keys(perks).filter(key => {
      if (key === 'hammer') return g.stage >= 4;
      if (key === 'heat') return g.perks.heat < 3;
      if (key === 'rack') return g.ammo < CAP;
      if (key === 'pull') return g.perks.pull < 3;
      return true;
    });
    g.offers = [];
    while (g.offers.length < 3) g.offers.push(pool.splice(Math.floor(random(g) * pool.length), 1)[0]);
    g.phase = 'draft';
  }
  function upgrade(g, key) {
    if (g.phase !== 'draft' || !g.offers.includes(key)) return false;
    g.perks[key]++;
    if (key === 'rack') g.ammo = Math.min(CAP, g.ammo + 3);
    g.offers = [];
    g.phase = 'aim';
    return true;
  }
  function finish(g) {
    g.balls = [];
    g.bands = null;
    g.mark = null;
    g.cleared = false;
    g.pending = g.magnet = g.pickupTime = 0;
    g.origin = clamp(g.landing ?? g.origin, X + 18, W - X - 18);
    g.angle = (W / 2 - g.origin) / W;
    g.blocks = g.blocks.filter(o => o.hp > 0);
    if (g.round >= 8 && !g.blocks.some(o => o.kind === 'core')) {
      g.score += 2000 * g.stage;
      if (g.mode === 'rush') { g.phase = 'won'; return; }
      g.stage++; g.turn++; g.round = 1;
      g.spent = false;
      g.blocks = [];
      for (let row = 0; row < 4; row++) addRow(g, row);
      draft(g);
      return;
    }
    for (const o of g.blocks) { o.row++; o.y += CH; o.cooldown = 0; }
    g.blocks = g.blocks.filter(o => o.row < 10 || solid(o));
    if (g.blocks.some(o => o.row >= 10)) { g.phase = 'lost'; return; }
    g.round++; g.turn++;
    if (g.round === 8) {
      g.spent = false;
      g.blocks.push(block(3, 0, 'core', 46 + (g.stage - 1) * 40));
    }
    else if (g.round < 8) addRow(g, 0);
    g.phase = 'aim';
    if (g.round === 4 || g.round === 7) draft(g);
  }
  function recall(g) {
    if (g.phase !== 'flight') return false;
    finish(g);
    return true;
  }
  function tick(g) {
    if (g.phase !== 'flight') return;
    if (g.cleared) { finish(g); return; }
    g.time += STEP;
    g.delay -= STEP;
    g.magnet = Math.max(0, g.magnet - STEP);
    g.pickupTime = Math.max(0, g.pickupTime - STEP);
    for (const o of g.blocks) o.cooldown = Math.max(0, o.cooldown - STEP);
    if (g.pending && g.delay <= 0) {
      const index = g.fired++;
      const b = ball(g.origin, BASE, g.angle, 1 + (index < drillCount(g.volley) ? g.perks.drill : 0),
        index === 0 ? shards(g.perks.twin) : 0);
      if (g.volley === CAP && index >= CAP - g.perks.rack) b.power++;
      b.steel = true;
      b.lead = index === 0;
      g.balls.push(b);
      g.pending--;
      g.delay += Math.min(.076, 2.3 / g.volley);
    }
    for (let i = g.balls.length - 1; i >= 0; i--) {
      if (move(g, g.balls[i])) g.balls.splice(i, 1);
    }
    if (g.cleared) return;
    const empty = g.landing !== null && !g.blocks.some(o => o.hp && o.kind !== 'rotor');
    if ((!g.pending && (!g.balls.length || empty)) || g.time >= FLIGHT) finish(g);
  }
  function preview(g, angle) {
    const b = ball(g.origin, BASE, angle);
    const path = [{x: b.x, y: b.y}];
    const magnets = new Set(g.blocks.filter(o => o.kind === 'magnet' && o.hp));
    let magnetic = pullTime(g), hit;
    for (let i = 0; i < 460; i++) {
      if (i % 2 === 0 && (magnetic -= STEP) > 0) {
        attract(g, b);
        if (i && i % 10 === 0) path.push({x: b.x, y: b.y});
      }
      b.x += b.vx * STEP / 2; b.y += b.vy * STEP / 2;
      if (walls(b)) path.push({x: b.x, y: b.y});
      if (b.y >= BASE) break;
      hit = g.blocks.find(o => o.hp && !pickups.includes(o.kind) && contact(b, o));
      if (hit) break;
      for (const o of magnets) {
        if (Math.hypot(b.x-o.x,b.y-o.y) <= 32) {
          magnetic = Math.max(magnetic, 2.5);
          magnets.delete(o);
        }
      }
    }
    path.push({x: b.x, y: b.y, bonus: hit && hit === weakPoint(g) ? weakBonus(hit) : 0});
    return path;
  }
  function save(g) {
    if (!['aim','draft'].includes(g.phase)) return null;
    return JSON.stringify({...g, events: [], balls: []});
  }
  function restore(data, mode) {
    try {
      const g = JSON.parse(data);
      const positive = n => Number.isSafeInteger(n) && n > 0;
      // Version 1 saves before the shock skill had six perks and no charge flag.
      g.perks.hammer ??= 0;
      g.spent ??= false;
      if (g.v !== 1 || g.mode !== mode || !['aim','draft'].includes(g.phase) ||
          ![g.turn,g.round,g.stage,g.ammo].every(positive) || g.ammo > CAP ||
          typeof g.spent !== 'boolean' || g.perks.heat > 3 ||
          ![g.best,g.combo,g.score,g.seed,g.angle,g.origin].every(Number.isFinite) ||
          g.origin < X || g.origin > W - X || Math.abs(g.angle) > LIMIT ||
          !Array.isArray(g.offers) || g.offers.length !== (g.phase === 'draft' ? 3 : 0) ||
          !g.offers.every(k => Object.hasOwn(perks,k)) ||
          !Object.keys(perks).every(k => positive(g.perks[k] + 1)) ||
          Object.keys(g.perks).some(k => !Object.hasOwn(perks,k)) ||
          !Array.isArray(g.blocks) || g.blocks.length > 80) return null;
      g.blocks = g.blocks.map(o => {
        if (!types.includes(o.kind) || !positive(o.hp) || !positive(o.max) ||
            !positive(o.col + 1) || !positive(o.row + 1) || o.col > 7 || o.row > 9) throw Error();
        return {...block(o.col,o.row,o.kind,o.max), hp:o.hp};
      });
      return {...g, balls: [], events: [], magnet: 0, pickupTime: 0, pending: 0, cleared: false, mark: null, bands: null};
    } catch { return null; }
  }
  return {create, block, fire, tick, preview, recall, upgrade, save, restore, target, shock,
    shockTargets, shockDamage, weakPoint, weakBonus, pullTime, guided, description, perks, clamp,
    W, H, X, Y, FLOOR, BASE, R, STEP, LIMIT, FLIGHT, SHOCK_RADIUS, CAP};
});
