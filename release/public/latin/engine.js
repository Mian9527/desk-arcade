'use strict';

const Latin = (() => {
  const indices = Array.from({length:81}, (_,i) => i);
  const digits = [1,2,3,4,5,6,7,8,9];
  const row = i => Math.floor(i/9);
  const col = i => i%9;
  const box = i => Math.floor(row(i)/3)*3 + Math.floor(col(i)/3);
  const units = [row,col,box].flatMap(group =>
    digits.map(n => indices.filter(i => group(i) === n-1)));
  const peers = indices.map(i => indices.filter(j =>
    i !== j && (row(i)===row(j) || col(i)===col(j) || box(i)===box(j))));
  const bit = d => 1 << (d-1);
  const choices = Array.from({length:512}, (_,m) => digits.filter(d => m & bit(d)));
  const cell = i => Number.isInteger(i) && i >= 0 && i < 81;
  const where = i => `第${row(i)+1}行第${col(i)+1}列`;
  const unitName = u => `第${u%9+1}${['行','列','宫'][Math.floor(u/9)]}`;
  function mask(grid,i) {
    if (grid[i]) return 0;
    let m = 511;
    for (const j of peers[i]) if (grid[j]) m &= ~bit(grid[j]);
    return m;
  }
  function random(seed) {
    let x = 2166136261;
    for (const c of String(seed)) x = Math.imul(x ^ c.charCodeAt(0),16777619);
    return () => {
      x |= 0; x = x + 0x6d2b79f5 | 0;
      let t = Math.imul(x ^ x>>>15,1|x);
      t ^= t + Math.imul(t ^ t>>>7,61|t);
      return ((t ^ t>>>14)>>>0)/4294967296;
    };
  }
  function shuffle(list,rng) {
    const a = list.slice();
    for (let i=a.length-1;i>0;i--) {
      const j = Math.floor(rng()*(i+1));
      [a[i],a[j]] = [a[j],a[i]];
    }
    return a;
  }
  // Search the most constrained square first. Stop at the second completion
  // during clue removal, or at the first one during randomized construction.
  function solve(grid,limit=2,rng=null,trace=null) {
    const result = {count:0, solution:null};
    if (!Array.isArray(grid) || grid.length !== 81 || ![1,2].includes(limit)) return result;
    const a = grid.slice(), used = new Uint16Array(27);
    function flip(i,d) {
      const b = bit(d);
      used[row(i)] ^= b; used[9+col(i)] ^= b; used[18+box(i)] ^= b;
    }
    const free = i => 511 ^ (used[row(i)] | used[9+col(i)] | used[18+box(i)]);
    for (const i of indices) {
      const d = a[i];
      if (!Number.isInteger(d) || d<0 || d>9 || (d && !(free(i)&bit(d)))) return result;
      if (d) flip(i,d);
    }
    function visit() {
      let k = -1, options;
      for (const i of indices) if (!a[i]) {
        const ds = choices[free(i)];
        if (!ds.length) {
          if (trace) {
            trace.deadEnds++;
            trace.first ??= i;
          }
          return;
        }
        if (k<0 || ds.length < options.length) {
          k = i; options = ds;
          if (ds.length === 1) break;
        }
      }
      if (k<0) {
        result.count++;
        if (!result.solution) result.solution = a.slice();
        return;
      }
      for (const d of rng ? shuffle(options,rng) : options) {
        a[k] = d; flip(k,d);
        visit();
        flip(k,d); a[k] = 0;
        if (result.count >= limit) return;
      }
    }
    visit();
    return result;
  }
  function generate(seed,holes) {
    if (!Number.isInteger(holes) || holes<1 || holes>60) throw new RangeError('空格数无效');
    const rng = random(seed);
    const solution = solve(Array(81).fill(0),1,rng).solution;
    const puzzle = solution.slice();
    if (holes===9) {
      shuffle(digits,rng).forEach((d,r) => {puzzle[9*r+d-1] = 0});
    } else {
      for (const i of shuffle(indices,rng)) {
        puzzle[i] = 0;
        if (solve(puzzle).count !== 1) puzzle[i] = solution[i];
        else if (--holes === 0) break;
      }
    }
    return {puzzle,solution};
  }

  // Hints recompute legal values independently of the player's pencil marks.
  function reason(grid,focus=-1) {
    const available = indices.map(i => choices[mask(grid,i)]);
    const empty = indices.filter(i => !grid[i]);
    if (!empty.length) return null;
    if (empty.includes(focus)) empty.unshift(...empty.splice(empty.indexOf(focus),1));
    const i = empty.find(j => available[j].length<=1);
    if (i!==undefined) {
      const d = available[i][0];
      if (!d) return {kind:'dead',i};
      const group = [row(i),9+col(i),18+box(i)].find(u => units[u].filter(j=>!grid[j]).length===1);
      const area = group===undefined ? peers[i] : units[group];
      const shown = [...new Set(area.map(j=>grid[j]).filter(Boolean))].sort().join('、');
      return {kind:'single',i,d,area,title:'唯一候选',
        clue:group===undefined ? '合看这一格的行、列和宫。' : `${unitName(group)}只剩一个空格。`,
        why:`已有 ${shown}，只缺 ${d}。`};
    }
    for (const [u,area] of units.entries()) {
      for (const d of digits) {
        const spots = area.filter(j=>available[j].includes(d));
        if (spots.length===1) {
          return {kind:'hidden',i:spots[0],d,area,title:'唯一位置',
            clue:`在${unitName(u)}找能放 ${d} 的格子。`,
            why:`其余空格所在的行、列或宫已有 ${d}，只有${where(spots[0])}能填 ${d}。`};
        }
      }
    }
    const k = empty.reduce((a,b)=>available[a].length<=available[b].length ? a : b);
    const rejected = [];
    let answer;
    for (const d of available[k]) {
      const copy = grid.slice();
      copy[k] = d;
      const trace = {deadEnds:0};
      if (solve(copy,1,null,trace).count) answer = d;
      else rejected.push({d,...trace});
    }
    const proof = rejected.map(({d,deadEnds,first}) => deadEnds===1
      ? `若填 ${d}，逐格排除后${where(first)}无数可填`
      : `若填 ${d}，推演的 ${deadEnds} 条分支均遇到无候选的格子`).join('。');
    return {kind:'trial',i:k,d:answer,area:peers[k],title:'反证排除',
      clue:`候选为 ${available[k].join('、')}。逐个假设，再检查余格。`,
      why:`${proof}。所以填 ${answer}。`};
  }
  // Seed lists are curated by solving the generated puzzles with reason().
  const seeds = [
    [61,62,63,64,65,66,67,68,69,70,71,72],
    [22,24,48,53,27,73,76,99,100,122,120,58],
    [14,33,18,28,35,11,56,25,39,9,55,21],
    [12,59,6,29,50,19,54,17,8,45,16,10]
  ];
  const levels = ['入门','进阶','高手','大师'];
  const holes = [32,43,51,57];
  function spec(key) {
    if (typeof key!=='string') return null;
    if (/^q[0-9]{1,10}$/.test(key)) return {name:'九格尾盘',holes:9,seed:key};
    if (/^d\d{4}-\d{2}-\d{2}$/.test(key)) {
      const iso = key.slice(1), date = new Date(iso);
      if (Number.isFinite(+date) && date.toISOString().startsWith(iso))
        return {name:'每日题 · '+iso.slice(5),holes:48,seed:key};
    }
    if (/^p([0-9]|[1-3][0-9]|4[0-7])$/.test(key)) {
      const id = +key.slice(1), level = Math.floor(id/12);
      return {name:levels[level]+' · 第 '+(id%12+1)+' 题',holes:holes[level],seed:'book'+seeds[level][id%12]};
    }
    return null;
  }
  function create(key) {
    const s = spec(key);
    if (!s) throw new RangeError('题号无效');
    const {puzzle,solution} = generate(s.seed,s.holes);
    return {key,puzzle,solution,grid:puzzle.slice(),notes:Array(81).fill(0),
      selected:puzzle.indexOf(0),history:[],mistakes:0,hints:0,elapsed:0};
  }
  const status = g => g.mistakes>=3 ? 'lost' : g.grid.includes(0) ? 'playing' : 'won';
  function snapshot(g) {
    return [g.grid.join(''),g.notes.map(m=>m.toString(36).padStart(2,'0')).join(''),g.selected];
  }
  function unpack(g,data) {
    if (!Array.isArray(data) || data.length!==3 || typeof data[0]!=='string' ||
        typeof data[1]!=='string' || !/^\d{81}$/.test(data[0]) ||
        !/^[a-z0-9]{162}$/.test(data[1]) || !cell(data[2])) throw Error('数据损坏');
    const grid = Array.from(data[0],Number);
    const notes = data[1].match(/../g).map(n=>parseInt(n,36));
    for (const i of indices) {
      if ((grid[i] || g.puzzle[i]) && grid[i]!==g.solution[i] || (notes[i]&~mask(grid,i)))
        throw Error('棋盘无效');
    }
    if (!grid.includes(0)) throw Error('棋局已结束');
    return {grid,notes,selected:data[2]};
  }
  function save(g) {
    const {key,mistakes,hints,elapsed,history} = g;
    return {key,mistakes,hints,elapsed,history:history.slice(),board:snapshot(g)};
  }
  function restore(data) {
    try {
      if (!data || !spec(data.key) || ![0,1,2].includes(data.mistakes) ||
          !Number.isSafeInteger(data.hints) || data.hints<0 || !Number.isFinite(data.elapsed) ||
          data.elapsed<0 || data.elapsed>1e12 || !Array.isArray(data.history) || data.history.length>100) return null;
      const g = create(data.key);
      for (const item of data.history) unpack(g,item);
      return Object.assign(g,unpack(g,data.board),{mistakes:data.mistakes,hints:data.hints,
        elapsed:data.elapsed,history:data.history.slice()});
    } catch {return null}
  }
  function move(g,action,d) {
    if (status(g)!=='playing') return 'ended';
    const i = g.selected;
    if (!cell(i)) return 'invalid';
    if (action==='undo') {
      if (!g.history.length) return 'empty';
      Object.assign(g,unpack(g,g.history.pop()));
      return 'undo';
    }
    const before = snapshot(g);
    if (action==='auto') {
      const next = indices.map(j=>mask(g.grid,j));
      if (next.every((m,j)=>m===g.notes[j])) return 'same';
      g.notes = next;
    } else {
      if (g.puzzle[i]) return 'fixed';
      if (action==='erase') {
        if (!g.grid[i] && !g.notes[i]) return 'empty';
        g.grid[i] = g.notes[i] = 0;
      } else {
        if (!digits.includes(d) || !['write','note'].includes(action)) return 'invalid';
        if (g.grid[i]) return 'filled';
        if (action==='note') {
          if (!(mask(g.grid,i)&bit(d))) return 'conflict';
          g.notes[i] ^= bit(d);
        } else {
          if (d!==g.solution[i]) {g.mistakes++; return 'wrong'}
          g.grid[i] = d;
          g.notes[i] = 0;
          for (const j of peers[i]) g.notes[j] &= ~bit(d);
          for (let step=1;step<81;step++) {
            const j = (i+step)%81;
            if (!g.grid[j]) {g.selected = j; break}
          }
        }
      }
    }
    g.history.push(before);
    if (g.history.length>100) g.history.shift();
    return action;
  }
  return {row,col,box,units,peers,digits,mask,bit,where,solve,generate,reason,levels,spec,create,status,save,restore,move};
})();
if (typeof module!=='undefined') module.exports = Latin;
