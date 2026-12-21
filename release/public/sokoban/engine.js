'use strict';

// 仓库推箱：'#' 墙，' ' 地面，'.' 目标，'$' 箱子，'*' 箱在目标上，'@' 工人，'+' 工人在目标上。
const Sokoban = (() => {
  const LEVELS = [
    { name: '第一箱', map: ['#####', '#@$.#', '#####'] },
    { name: '转个弯', map: ['######', '#    #', '# $@ #', '# .  #', '#    #', '######'] },
    { name: '双子星', map: ['#######', '#     #', '# $ $ #', '# . . #', '#  @  #', '#######'] },
    { name: '窄门', map: ['#########', '#   #   #', '# $   . #', '#   #   #', '# @ #   #', '#########'] },
    { name: '小院', map: ['########', '#   .  #', '# $ $  #', '#  @   #', '#  .   #', '########'] },
    { name: '回廊', map: ['########', '#  #   #', '#  $ . #', '# @#   #', '#  $ . #', '#      #', '########'] },
    { name: '一字长蛇', map: ['##########', '#        #', '# $ $ $  #', '# . . .  #', '#   @    #', '##########'] },
    { name: '四角', map: ['#########', '# .   . #', '#  $ $  #', '#   @   #', '#  $ $  #', '# .   . #', '#########'] },
    { name: '上下铺', map: ['#########', '#   #   #', '# $   . #', '#  @#   #', '#   # $ #', '# .     #', '#########'] },
    { name: '四角归位', map: ['#########', '#  . .  #', '#  $ $  #', '#   @   #', '#  $ $  #', '#  . .  #', '#########'] },
    { name: '仓库角', map: ['#########', '#  #    #', '#  $ .  #', '#  #  $ #', '# @ # . #', '#       #', '#########'] },
    { name: '三连推', map: ['##########', '#        #', '# $     .#', '# $     .#', '# $     .#', '#  @     #', '##########'] },
    { name: '错位', map: ['########', '#      #', '#  $$  #', '#  ..  #', '#  @   #', '########'] },
    { name: '双通道', map: ['##########', '#   #    #', '# $ # .  #', '#   #    #', '# $   .  #', '#   @    #', '##########'] },
    { name: '十字', map: ['#########', '#   .   #', '#   $   #', '# .$@$. #', '#   $   #', '#   .   #', '#########'] },
    { name: '四角回旋', map: ['##########', '# .    . #', '#  $  $  #', '#   @    #', '#  $  $  #', '# .    . #', '##########'] },
    { name: '口袋', map: ['##########', '#        #', '#  ####  #', '#  #  .  #', '#  # $   #', '#  #  @  #', '#  ####  #', '#        #', '##########'] },
    { name: '斜坡', map: ['#########', '#       #', '#  $ .  #', '#  #    #', '#  $ .  #', '#  #    #', '#  @    #', '#########'] },
    { name: '两室', map: ['##########', '#    #   #', '# $  # . #', '#    #   #', '#    $   #', '# @  # . #', '#    #   #', '##########'] },
    { name: '大库房', map: ['###########', '#    #    #', '# $  #  . #', '#    #    #', '# $  $  . #', '#      @  #', '#    .    #', '###########'] }
  ];

  function load(index) {
    const level = LEVELS[index];
    if (!level) throw new Error('没有这一关');
    const rows = level.map, h = rows.length, w = Math.max(...rows.map(r => r.length));
    const walls = new Set(), goals = new Set(), boxes = new Set();
    let player = -1;
    for (let r = 0; r < h; r++) {
      if (rows[r].length !== w) throw new Error('关卡宽度不一致');
      for (let c = 0; c < w; c++) {
        const ch = rows[r][c], i = r * w + c;
        if (ch === '#') walls.add(i);
        else if (ch === '.') goals.add(i);
        else if (ch === '$') boxes.add(i);
        else if (ch === '*') { boxes.add(i); goals.add(i); }
        else if (ch === '@') player = i;
        else if (ch === '+') { player = i; goals.add(i); }
        else if (ch !== ' ') throw new Error('未知地图字符 ' + ch);
      }
    }
    if (player < 0 || !boxes.size || boxes.size !== goals.size) throw new Error('关卡缺少工人或箱子与目标数量不符');
    return { index, w, h, walls, goals, boxes: new Set(boxes), player, moves: 0, pushes: 0, history: [] };
  }

  const inBounds = (s, r, c) => r >= 0 && r < s.h && c >= 0 && c < s.w;

  function move(s, dr, dc) {
    if (!dr && !dc) return false;
    const r = Math.floor(s.player / s.w) + dr, c = s.player % s.w + dc;
    if (!inBounds(s, r, c)) return false;
    const to = r * s.w + c;
    if (s.walls.has(to)) return false;
    let push = false;
    if (s.boxes.has(to)) {
      const br = r + dr, bc = c + dc;
      if (!inBounds(s, br, bc)) return false;
      const bto = br * s.w + bc;
      if (s.walls.has(bto) || s.boxes.has(bto)) return false;
      s.boxes.delete(to);
      s.boxes.add(bto);
      push = true;
    }
    s.player = to;
    s.moves++;
    if (push) s.pushes++;
    s.history.push({ dr, dc, push });
    return true;
  }

  function undo(s) {
    const last = s.history.pop();
    if (!last) return false;
    const r = Math.floor(s.player / s.w), c = s.player % s.w;
    if (last.push) {
      const br = r + last.dr, bc = c + last.dc;
      const bto = br * s.w + bc;
      s.boxes.delete(bto);
      s.boxes.add(s.player);
      s.pushes--;
    }
    s.player = (r - last.dr) * s.w + (c - last.dc);
    s.moves--;
    return true;
  }

  function reset(s) {
    const fresh = load(s.index);
    for (const k of ['player', 'moves', 'pushes', 'history']) s[k] = fresh[k];
    s.boxes = fresh.boxes;
    return s;
  }

  function won(s) {
    for (const b of s.boxes) if (!s.goals.has(b)) return false;
    return true;
  }

  return { LEVELS, load, move, undo, reset, won };
})();
if (typeof module !== 'undefined') module.exports = Sokoban;
