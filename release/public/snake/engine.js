'use strict';

// 贪吃蛇：网格移动，可撞墙或穿墙。
const Snake = (() => {
  function create(w = 20, h = 20, wrap = false, rng = Math.random) {
    const cx = Math.floor(w / 2), cy = Math.floor(h / 2);
    const snake = [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }];
    const s = { w, h, wrap, snake, dir: { x: 1, y: 0 }, queue: [], food: null, score: 0, over: false, ticks: 0, ate: false };
    s.food = placeFood(s, rng);
    return s;
  }

  function placeFood(s, rng = Math.random) {
    const taken = new Set(s.snake.map(p => p.y * s.w + p.x));
    const free = [];
    for (let i = 0; i < s.w * s.h; i++) if (!taken.has(i)) free.push(i);
    if (!free.length) return null;
    const k = free[Math.floor(rng() * free.length)];
    return { x: k % s.w, y: Math.floor(k / s.w) };
  }

  function turn(s, x, y) {
    if (s.over || !Number.isInteger(x) || !Number.isInteger(y) || Math.abs(x) + Math.abs(y) !== 1) return false;
    const last = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
    if (x === -last.x && y === -last.y) return false;
    if (x === last.x && y === last.y) return false;
    if (s.queue.length >= 3) return false;
    s.queue.push({ x, y });
    return true;
  }

  function step(s, rng = Math.random) {
    if (s.over) return s;
    s.ate = false;
    if (s.queue.length) s.dir = s.queue.shift();
    const head = s.snake[0];
    let nx = head.x + s.dir.x, ny = head.y + s.dir.y;
    if (s.wrap) { nx = (nx + s.w) % s.w; ny = (ny + s.h) % s.h; }
    else if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) { s.over = true; return s; }
    const eating = s.food && nx === s.food.x && ny === s.food.y;
    const body = eating ? s.snake : s.snake.slice(0, -1);
    if (body.some(p => p.x === nx && p.y === ny)) { s.over = true; return s; }
    s.snake.unshift({ x: nx, y: ny });
    if (eating) {
      s.score++;
      s.ate = true;
      s.food = placeFood(s, rng);
      if (!s.food) s.over = true;
    } else s.snake.pop();
    s.ticks++;
    return s;
  }

  function speed(s, base = 150) {
    return Math.max(62, base - Math.floor(s.score / 4) * 8);
  }

  return { create, placeFood, turn, step, speed };
})();
if (typeof module !== 'undefined') module.exports = Snake;
