'use strict';

const Minesweeper = (() => {
  const LEVELS = {
    beginner: { name: '初级', rows: 9, cols: 9, mines: 10 },
    intermediate: { name: '中级', rows: 16, cols: 16, mines: 40 },
    expert: { name: '高级', rows: 16, cols: 30, mines: 99 }
  };
  const key = level => LEVELS[level] ? level : 'beginner';

  function near(rows, cols, i) {
    const r = Math.floor(i / cols), c = i % cols, out = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
    }
    return out;
  }

  function create(level, rng = Math.random) {
    const conf = LEVELS[key(level)], total = conf.rows * conf.cols;
    return {
      level: key(level), rows: conf.rows, cols: conf.cols, mines: conf.mines,
      mine: new Int8Array(total), opened: new Uint8Array(total), flags: new Uint8Array(total),
      started: false, over: false, won: false, exploded: -1, openedCount: 0, flagsUsed: 0,
      time: 0
    };
  }

  function plant(g, safe, rng) {
    const total = g.rows * g.cols, ban = new Set([safe, ...near(g.rows, g.cols, safe)]);
    const pool = [];
    for (let i = 0; i < total; i++) if (!ban.has(i)) pool.push(i);
    // 首次点击附近放不下全部雷时退回只保护点击格。
    if (pool.length < g.mines) {
      pool.length = 0;
      for (let i = 0; i < total; i++) if (i !== safe) pool.push(i);
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    for (let i = 0; i < g.mines; i++) g.mine[pool[i]] = 1;
    for (let i = 0; i < total; i++) {
      if (g.mine[i]) continue;
      let n = 0;
      for (const j of near(g.rows, g.cols, i)) n += g.mine[j];
      g.mine[i] = 0;
      g.counts = g.counts || new Int8Array(total);
      g.counts[i] = n;
    }
    g.started = true;
  }

  function count(g, i) {
    if (!g.counts) {
      let n = 0;
      for (const j of near(g.rows, g.cols, i)) n += g.mine[j];
      return n;
    }
    return g.counts[i];
  }

  function settle(g) {
    if (g.openedCount === g.rows * g.cols - g.mines) {
      g.won = true;
      g.over = true;
      for (let i = 0; i < g.mine.length; i++) if (g.mine[i] && !g.flags[i]) { g.flags[i] = 1; g.flagsUsed++; }
    }
  }

  function open(g, i) {
    const stack = [i], changed = [];
    while (stack.length) {
      const cur = stack.pop();
      if (g.opened[cur] || g.flags[cur]) continue;
      g.opened[cur] = 1;
      g.openedCount++;
      changed.push(cur);
      if (count(g, cur) === 0) {
        for (const j of near(g.rows, g.cols, cur)) if (!g.opened[j] && !g.flags[j] && !g.mine[j]) stack.push(j);
      }
    }
    return changed;
  }

  function reveal(g, i, rng = Math.random) {
    if (g.over || i < 0 || i >= g.rows * g.cols || g.opened[i] || g.flags[i]) return [];
    if (!g.started) plant(g, i, rng);
    if (g.mine[i]) {
      g.opened[i] = 1;
      g.over = true;
      g.exploded = i;
      return [i];
    }
    const changed = open(g, i);
    settle(g);
    return changed;
  }

  function toggleFlag(g, i) {
    if (g.over || i < 0 || i >= g.rows * g.cols || g.opened[i]) return false;
    if (g.flags[i]) { g.flags[i] = 0; g.flagsUsed--; }
    else { g.flags[i] = 1; g.flagsUsed++; }
    return true;
  }

  // 已翻开数字周围旗帜数等于数字时，一次翻开其余邻格。
  function chord(g, i, rng = Math.random) {
    if (g.over || !g.started || !g.opened[i] || g.mine[i]) return [];
    const n = count(g, i);
    if (!n) return [];
    const around = near(g.rows, g.cols, i);
    let flags = 0;
    for (const j of around) if (g.flags[j]) flags++;
    if (flags !== n) return [];
    const changed = [];
    for (const j of around) {
      if (g.flags[j] || g.opened[j]) continue;
      if (g.mine[j]) { g.opened[j] = 1; g.over = true; g.exploded = j; return [j]; }
      changed.push(...open(g, j));
    }
    settle(g);
    return changed;
  }

  return { LEVELS, key, near, create, reveal, toggleFlag, chord, count };
})();
if (typeof module !== 'undefined') module.exports = Minesweeper;
