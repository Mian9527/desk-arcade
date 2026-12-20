'use strict';
(function (root, build) {
  const engine = build();
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
  else root.Dots = engine;
})(globalThis, () => {
  // Rows of horizontal edges first, then rows of vertical edges.
  function grid(w, h) {
    if (![w, h].every(n => Number.isInteger(n) && n >= 2 && n <= 8)) throw Error('棋盘尺寸无效');
    const edges = [], cells = [], base = w * (h + 1);
    for (let y = 0; y <= h; y++) for (let x = 0; x < w; x++) edges.push({ x, y, v: false, near: [] });
    for (let y = 0; y < h; y++) for (let x = 0; x <= w; x++) edges.push({ x, y, v: true, near: [] });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = y * w + x, l = base + y * (w + 1) + x;
      const sides = [t, l + 1, t + w, l];
      sides.forEach(i => edges[i].near.push(cells.length));
      cells.push(sides);
    }
    return { w, h, edges, cells };
  }

  // A1R means the right edge of square A1. Grey edges are part of the opening.
  const puzzles = [
    ['一箭双雕', 2, 2, 'A1R A2R A2B B2B', '先找共用的一条边，看看一笔能得几分。'],
    ['顺风连线', 3, 2, 'A1R B1R C1B B2R A2R A2L', '跟着缺一条边的方格走，得分后还是你的回合。'],
    ['小鱼换大鱼', 3, 2, 'A1L A1R B1R C1R A2L A2R B2B C2R C2B', '没法安全落笔时，先看每条链有多长。'],
    ['留给你两格', 4, 2, 'A1R B1R C1R D1R A2L A2R B2R C2R D2R', '上排还剩两格时，试试先画最右边的竖线。'],
    ['风车暗门', 4, 3, 'A1R A1B A2R B1B C1T C1B C2B C3R D2B D1B D1R A3L A3R B3B', '环可以从任意一侧打开。比较短链和环的代价。'],
    ['环岛调度', 4, 3, 'A1B A2R B1B A3L A3R B3R C2B C1B C1R D1B D2B D3B', '开过的环也能让出四格。想办法把右边长链留给自己。']
  ].map(([name,w,h,free,tip]) => ({name,w,h,free,tip}));
  const routes = [
    [['沙岸',3,3,1,1,''], ['栈桥',4,3,1,1,'B1B C2B']],
    [['潮汐',4,4,2,2,'A2R D3L B1B C4T'], ['长堤',5,3,2,2,'A1T E3B C1B C3T']],
    [['灯塔',5,5,2,1,'C2B B3R D3L A1L E5R'], ['风车',6,4,3,1,'B1R E4L A3B F2T C2B D3T']],
    [['星湾',6,6,3,2,'B2T B2L E5B E5R C3R D4L A4T F3B'], ['远洋',8,6,3,2,'C1B F6T A2R H5L C3R F4L B5B G2T D2R E5L']]
  ].map(pair => pair.map(([name,w,h,level,first,ink]) => ({name,w,h,level,first,ink})));
  const quick = {mode:'single',w:3,h:3,level:1,first:1};
  function options(spec) {
    if (!spec || typeof spec !== 'object') throw Error('未知对局');
    const {mode,w,h,level,first,id,round,path} = spec;
    if (mode === 'puzzle' && Number.isInteger(id) && puzzles[id])
      return {mode,id,...puzzles[id],level:3,first:1};
    if (mode === 'cup' && Number.isInteger(round) && routes[round] && (path === 0 || path === 1))
      return {mode,round,path,...routes[round][path]};
    if ((mode === 'single' || mode === 'local') && [1,2,3].includes(level) && [1,2].includes(first))
      return {mode,w,h,level,first};
    throw Error('对局设置无效');
  }
  function create(spec = quick) {
    const cfg = options(spec), g = grid(cfg.w, cfg.h);
    const lines = Array(g.edges.length).fill(cfg.free ? 3 : 0);
    const owners = Array(g.cells.length).fill(0), scores = [0,0,0,0];
    const setup = cfg.free || cfg.ink;
    if (setup) for (const key of setup.split(' ')) {
      const cell = (Number(key[1])-1)*g.w + key.charCodeAt(0)-65;
      lines[g.cells[cell]['TRBL'.indexOf(key[2])]] = cfg.free ? 0 : 3;
    }
    const gaps = g.cells.map((s,c) => {
      const n = s.filter(i => !lines[i]).length;
      if (!n) { owners[c] = 3; scores[3]++; }
      return n;
    });
    return {...g,cfg,lines,owners,gaps,scores,turn:cfg.first,history:[],left:lines.filter(v=>!v).length};
  }
  function gain(s,i) {
    return Number.isInteger(i) && s.lines[i] === 0 ? s.edges[i].near.filter(c => s.gaps[c] === 1).length : -1;
  }
  function move(s,i) {
    if (gain(s,i) < 0) return null;
    const actor = s.turn;
    s.lines[i] = actor;
    s.left--;
    s.history.push(i);
    const won = [];
    for (const c of s.edges[i].near) {
      if (--s.gaps[c] === 0) {
        won.push(c);
        s.owners[c] = actor;
        s.scores[actor]++;
      }
    }
    if (!won.length) s.turn = 3-actor;
    return {actor,won,i};
  }
  function replay(spec, history) {
    const s = create(spec);
    if (!Array.isArray(history) || history.length > s.left) throw Error('无效步数');
    for (const i of history) if (!move(s,i)) throw Error('无效落笔');
    return s;
  }
  function undo(s) {
    let n = s.history.length - 1;
    if (s.cfg.mode !== 'local') while (n >= 0 && s.lines[s.history[n]] !== 1) n--;
    return n < 0 ? s : replay(s.cfg,s.history.slice(0,n));
  }
  function free(s) {
    const list = [];
    s.lines.forEach((v,i) => { if (!v) list.push(i); });
    return list;
  }
  const safe = (s,i) => s.edges[i].near.every(c => s.gaps[c] > 2);
  // Value is future score difference from the side to move. Capturing does
  // not change perspective. A board with 14 edges has only 16384 subsets.
  function solve(s) {
    if (s.left > 14) throw RangeError('空边过多');
    const ids = free(s);
    const masks = s.cells.map(sides => sides.reduce((m,i) => s.lines[i] ? m : m | (1 << ids.indexOf(i)),0));
    const near = ids.map(i => s.edges[i].near.map(c => masks[c]));
    const memo = new Int8Array(1 << ids.length).fill(-100);
    memo[0] = 0;
    function take(mask,bit) {
      const [a,b] = near[31-Math.clz32(bit)];
      const next = mask ^ bit;
      const k = Number(!(a & next)) + Number(!!b && !(b & next));
      return k ? k + best(next) : -best(next);
    }
    function best(mask) {
      if (memo[mask] !== -100) return memo[mask];
      let v = -100;
      for (let m=mask; m; m &= m-1) v = Math.max(v,take(mask,m & -m));
      return memo[mask] = v;
    }
    const mask = memo.length-1;
    const values = ids.map((i,j) => ({i,value:take(mask,1<<j)})).sort((a,b)=>b.value-a.value);
    return {value:best(mask),values};
  }
  // Empty sides connect boxes into paths and cycles. A path with a forced
  // end has already been opened. Its other end may lead out of the board.
  function chains(s) {
    const seen = new Set(), result = [];
    for (let c=0; c<s.cells.length; c++) {
      if (seen.has(c) || !s.gaps[c] || s.gaps[c] > 2) continue;
      const queue = [c], edges = new Set();
      let forced=0, ports=0;
      seen.add(c);
      for (const x of queue) {
        if (s.gaps[x] === 1) forced++;
        for (const i of s.cells[x]) {
          if (s.lines[i]) continue;
          edges.add(i);
          const next = s.edges[i].near.find(n => n !== x);
          if (next === undefined || s.gaps[next] > 2) ports++;
          else if (!seen.has(next)) { seen.add(next); queue.push(next); }
        }
      }
      result.push({size:queue.length,forced,ports,edges:[...edges]});
    }
    return result;
  }
  // For isolated long chains and cycles compare taking all against keeping
  // control by handing back two (path) or four (cycle). Equal lengths share
  // a memo key. Outside this simple endgame the policy remains heuristic.
  function controlValue(parts) {
    const memo = new Map();
    function search(a) {
      if (!a.length) return 0;
      const key = a.join(',');
      if (memo.has(key)) return memo.get(key);
      let best = -100;
      for (let j=0; j<a.length; j++) {
        if (a[j] === a[j-1]) continue;
        const n = Math.abs(a[j]), cost = a[j] < 0 ? 4 : 2;
        const rest = search(a.slice(0,j).concat(a.slice(j+1)));
        best = Math.max(best,Math.min(-n-rest,2*cost-n+rest));
      }
      memo.set(key,best);
      return best;
    }
    return search(parts.map(p=>p.ports ? p.size : -p.size).sort((a,b)=>a-b));
  }
  function choose(s,level=s.cfg.level,random=Math.random) {
    if (!s.left) return null;
    const ids = free(s), eats=ids.filter(i=>gain(s,i)>0), calm=ids.filter(i=>safe(s,i));
    const pick = a => a[Math.floor(random()*a.length)];
    if (level === 3 && s.left <= 14) {
      const {value,values} = solve(s);
      const best = values.filter(x=>x.value===value).sort((a,b)=>gain(s,b.i)-gain(s,a.i))[0];
      return {i:best.i,reason:'exact',value};
    }
    if (eats.length) {
      if (level === 3 && !s.gaps.some(n=>n>2)) {
        const parts=chains(s), opened=parts.filter(p=>p.forced), rest=parts.filter(p=>!p.forced);
        if (opened.length === 1 && rest.length && rest.every(p=>!p.ports || p.size >= 3)) {
          const part=opened[0], cost=part.ports ? 2 : 4;
          if (part.size===cost && controlValue(rest) < -cost) {
            const cut=part.edges.find(i=>!gain(s,i));
            if (cut!==undefined) return {i:cut,reason:'handout',cost};
          }
        }
      }
      const doubles = eats.filter(i=>gain(s,i)===2);
      return {i:pick(doubles.length ? doubles : eats),reason:'capture'};
    }
    if (level===1 && random()<0.36) return {i:pick(ids),reason:'free'};
    if (calm.length) {
      if (level===3) {
        // Prefer creating another small exit rather than joining two paths.
        const distance = i => s.edges[i].near.reduce((n,c) => n + (s.gaps[c]===3 ? 1 : 0),0);
        const min=Math.min(...calm.map(distance));
        return {i:pick(calm.filter(i=>distance(i)===min)),reason:'safe'};
      }
      return {i:pick(calm),reason:'safe'};
    }
    if (level===1) return {i:pick(ids),reason:'free'};
    const parts = chains(s);
    if (level===3 && !s.gaps.some(n=>n>2) && parts.every(p=>!p.ports || p.size>=3)) {
      const value = p => {
        const rest=controlValue(parts.filter(q=>q!==p));
        return Math.min(-p.size-rest,(p.ports ? 4 : 8)-p.size+rest);
      };
      const order=parts.map(p=>({p,v:value(p)})).sort((a,b)=>b.v-a.v);
      return {i:pick(order[0].p.edges),reason:'open',cost:order[0].p.size};
    }
    const shortest=Math.min(...parts.map(p=>p.size));
    return {i:pick(pick(parts.filter(p=>p.size===shortest)).edges),reason:'open',cost:shortest};
  }
  function target(s) {
    const start = create(s.cfg);
    return (s.cells.length - start.scores[3] + solve(start).value)/2;
  }
  function outcome(s) {
    if (s.left) return null;
    if (s.cfg.mode==='puzzle') return s.scores[1] >= target(s) ? 1 : 2;
    return Math.sign(s.scores[1]-s.scores[2]) === 0 ? 0 : s.scores[1]>s.scores[2] ? 1 : 2;
  }
  const record = s => ({cfg:s.cfg,history:s.history});
  function restore(data) {
    if (!data || data.v!==1 || !data.game) throw Error('存档格式错误');
    const s = replay(data.game.cfg,data.game.history);
    if (!Array.isArray(data.past) || data.past.length !== (s.cfg.mode==='cup' ? s.cfg.round : 0)) throw Error('赛程无效');
    const past = data.past.map((entry,j)=>{
      const prev = replay(entry.cfg,entry.history);
      if (prev.cfg.mode!=='cup' || prev.cfg.round!==j || prev.left) throw Error('场次无效');
      return record(prev);
    });
    return {s,past};
  }
  function points(past) {
    return past.reduce((sum,r)=>sum+[1,2,0][outcome(replay(r.cfg,r.history))],0);
  }
  return {create,move,replay,undo,free,gain,safe,chains,solve,choose,quick,puzzles,routes,
    target,outcome,record,restore,points};
});
