'use strict';
(() => {
  // Each ring starts in the northwest and runs clockwise. The centre is a well.
  const points = [], lines = [], links = [], through = [];
  for (let r = 0; r < 3; r++) {
    const e = 6 - r;
    points.push([r,r],[3,r],[e,r],[e,3],[e,e],[3,e],[r,e],[r,3]);
    for (let i = 0; i < 8; i += 2) lines.push([8*r+i,8*r+i+1,8*r+(i+2)%8]);
  }
  for (let i = 1; i < 8; i += 2) lines.push([i,i+8,i+16]);
  points.forEach((_,i) => {
    through.push(lines.filter(row => row.includes(i)));
    links.push(through[i].flatMap(row => row.filter(p => Math.abs(row.indexOf(i)-row.indexOf(p)) === 1)));
  });
  const names = points.map(([x,y]) => 'ABCDEFG'[x] + (7-y));
  const puzzles = [
    ['城门初开','最后一枚手子落下，成磨并提一子。',1,'take',[0,1,6,11,14,17,21],[4,5,8,10,15,18,20],1],
    ['盾墙之外','移一步成磨，提走 G1 的铸铜棋。磨内的棋子受保护。',1,'target',[0,1,3,12],[4,6,8,9,10],0],
    ['渡鸦飞越','双方只剩三子。飞到任意空点，一手取胜。',1,'win',[8,9,22],[4,5,6],0],
    ['十字吊桥','落一子同时连成两磨，再提一子。',1,'double',[0,2,9,17,12,22],[3,5,6,10,13,20,23],1],
    ['四角围城','不用提子，移一步封死对手的全部出路。',1,'block',[1,3,5,15,14],[0,2,4,6],0],
    ['两翼伏兵','两次布子内提一子。先占交点，同时威胁两条线。',2,'take',[0,9,14,19,21],[4,7,8,12,18,22],2],
    ['往复之门','两步提两子。拆开旧磨，滑入新磨，再沿原路折返。',2,'pair',[0,1,2,11,19],[4,6,8,13,16],0]
  ].map(([name,goal,limit,kind,white,red,stock]) => ({name,goal,limit,kind,white,red,stock}));
  const count = (s,c) => s.board.reduce((n,x) => n + (x === c),0);
  const mills = (board,c,rows = lines) => rows.filter(row => row.every(i => board[i] === c));
  const key = s => s.turn + '/' + s.board.join('');
  const phase = s => s.pending ? 'take' : s.stock[1]+s.stock[2] ? 'drop' : count(s,s.turn) === 3 ? 'fly' : 'move';

  function initial(id = -1) {
    if (!Number.isInteger(id) || id < -1 || id >= puzzles.length) throw Error('题号无效');
    const p = puzzles[id], board = Array(24).fill(0), n = p ? p.stock : 9;
    if (p) {
      p.white.forEach(i => board[i] = 1);
      p.red.forEach(i => board[i] = 2);
    }
    const s = {id,board,turn:1,stock:[0,n,n],pending:false,ply:0,quiet:0,seen:[],
      last:null,result:null};
    if (!n) s.seen.push(key(s));
    return s;
  }
  function targets(s) {
    const c = 3-s.turn, all = [];
    s.board.forEach((x,i) => { if (x === c) all.push(i); });
    const free = all.filter(i => !through[i].some(row => row.every(j => s.board[j] === c)));
    return free.length ? free : all;
  }
  // Actions are [source, destination]. -1 denotes the hand, -2 a capture.
  function legal(s) {
    if (s.result) return [];
    const mode = phase(s), out = [];
    if (mode === 'take') return targets(s).map(i => [-2,i]);
    const empty = points.map((_,i) => i).filter(i => !s.board[i]);
    if (mode === 'drop') return empty.map(i => [-1,i]);
    s.board.forEach((x,i) => {
      if (x !== s.turn) return;
      for (const j of mode === 'fly' ? empty : links[i]) if (!s.board[j]) out.push([i,j]);
    });
    return out;
  }
  function finish(s) {
    const mover = s.turn, opp = 3-mover;
    s.turn = opp;
    s.ply++;
    const end = (winner,reason) => { s.result = {winner,reason}; };
    if (count(s,opp)+s.stock[opp] < 3) end(mover,'不足三子');
    else if (!s.stock[1] && !s.stock[2]) {
      const mobile = count(s,opp) === 3 ||
        s.board.some((c,i) => c === opp && links[i].some(j => !s.board[j]));
      if (!mobile) end(mover,'无路可走');
      // A pending capture is part of the same turn. Only finished quiet turns count.
      if (s.last.from >= 0 && s.last.take === -1) s.quiet++;
      const k = key(s);
      // Material can never return after a capture in the movement phase.
      s.seen = s.last.take >= 0 ? [k] : [...s.seen,k];
      if (!s.result && s.seen.filter(v => v === k).length >= 3) end(0,'三次重复');
      if (!s.result && s.quiet >= 50) end(0,'连续五十手未提子');
    }
    const p = puzzles[s.id];
    if (p && mover === 1) {
      const success = {win:s.result?.winner === 1, take:s.last.take >= 0,
        double:s.last.rows.length === 2 && s.last.take >= 0, target:s.last.take === 4,
        pair:count(s,2) === 3,
        block:s.result?.reason === '无路可走' && s.last.take === -1}[p.kind];
      if (success) end(1,'破阵成功');
      else if (s.result || s.ply >= p.limit*2-1) end(2,'未达目标');
    }
    return s;
  }
  function apply(s,[from,to]) {
    const n = {...s,board:s.board.slice(),pending:false};
    if (from === -2) {
      n.board[to] = 0;
      n.quiet = 0;
      n.last = {...s.last,take:to};
    } else {
      if (from === -1) {
        n.stock = s.stock.slice();
        n.stock[s.turn]--;
      } else n.board[from] = 0;
      n.board[to] = s.turn;
      const rows = mills(n.board,s.turn,through[to]);
      n.last = {from,to,rows,take:-1,side:s.turn};
      if (rows.length && n.board.includes(3-s.turn)) {
        n.pending = true;
        return n;
      }
    }
    return finish(n);
  }
  function step(s,a) {
    if (!Array.isArray(a) || a.length !== 2 || !legal(s).some(m => m[0] === a[0] && m[1] === a[1]))
      throw Error('非法着法');
    return apply(s,a);
  }
  // The short challenges last at most two player turns. Verify the line from
  // the current position, including every legal reply and choice of victim.
  function puzzleHint(s) {
    if (!puzzles[s.id] || s.result || s.turn !== 1) return null;
    function solves(pos) {
      if (pos.result) return pos.result.winner === 1;
      const moves = legal(pos);
      return pos.turn === 1 ? moves.some(a => solves(apply(pos,a))) :
        moves.every(a => solves(apply(pos,a)));
    }
    return legal(s).find(a => solves(apply(s,a))) ?? null;
  }
  function weight(s,c,deep) {
    const alive = count(s,c), hand = s.stock[c];
    const flying = !hand && alive === 3;
    let total = (alive+hand)*160, threats = 0, mobile = 0;
    for (const row of lines) {
      let mine = 0, empty = -1, blocked = false;
      for (const i of row) {
        if (!s.board[i]) empty = i;
        else if (s.board[i] === c) mine++;
        else { blocked = true; break; }
      }
      if (!blocked && mine === 3) {
        if (!deep) total += 32;
        else {
          // A sealed mill protects its stones but cannot be reopened for a capture.
          const open = row.some(i => links[i].some(j => !s.board[j]));
          total += open ? 36 : 7;
        }
      }
      if (!blocked && mine === 2) {
        total += 12;
        if (hand || flying || links[empty].some(i => s.board[i] === c && !row.includes(i))) {
          if (deep) threats |= 1 << empty;
          else total += 43;
        }
      }
    }
    if (threats) {
      total += c === s.turn ? 118 : 38;
      if (threats & (threats-1)) total += 55;
      if (s.turn === c && count(s,3-c)+s.stock[3-c] === 3) return Infinity;
    }
    for (let i=0;i<24;i++) if (s.board[i] === c) {
      total += links[i].length * (hand ? 5 : 2);
      if (deep && !flying) {
        let exits = 0;
        for (const j of links[i]) if (!s.board[j]) exits++;
        if (exits) mobile++;
        total += (exits ? 5*exits : -12) * (hand > 3 ? .4 : 1);
      } else if (!hand && alive > 3) total += links[i].filter(j => !s.board[j]).length*5;
    }
    if (deep && !flying && hand <= 1 && mobile < 3) total -= (3-mobile)*45;
    return total;
  }
  function evaluate(s,c,deep) {
    if (s.result) return s.result.winner === 0 ? 0 : (s.result.winner === c ? 1 : -1)*(20000-s.ply);
    const balance = weight(s,c,deep)-weight(s,3-c,deep);
    // An unavoidable last capture is one turn away, regardless of the other stones.
    return Number.isFinite(balance) ? balance : Math.sign(balance)*(20000-s.ply-1);
  }
  // A move and its capture must be evaluated and played as one decision.
  // A visitor can stop as soon as a branch is refuted.
  function visitTurns(pos,visit) {
    for (const a of legal(pos)) {
      const next = apply(pos,a);
      if (next.pending) {
        for (const i of targets(next)) {
          const t = [-2,i];
          if (visit(apply(next,t),a,t)) return;
        }
      } else if (visit(next,a,null)) return;
    }
  }
  function plan(s,level = 1,random = Math.random) {
    if (s.result) return null;
    const root = s.turn;
    const deep = level === 2;
    const exhausted = {};
    let fuel = 10000;
    function branches(pos) {
      const list = [];
      visitTurns(pos,(child,a,t) => {
        list.push({a,t,child,value:evaluate(child,root,deep)});
      });
      fuel -= list.length;
      return list.sort((l,r) => (pos.turn === root ? 1 : -1)*(r.value-l.value));
    }
    const moves = branches(s);
    if (!moves.length) return null;
    const actions = m => m.t ? [m.a,m.t] : [m.a];
    if (moves[0].child.result?.winner === root) return actions(moves[0]);
    if (!level) {
      const pool = moves.filter(m => m.value >= moves[0].value-90);
      return actions(pool[Math.floor(random()*pool.length)]);
    }
    function search(pos,d,lo,hi,limited) {
      if (limited && fuel <= 0) throw exhausted;
      const bestForRoot = pos.turn === root;
      let best = bestForRoot ? -Infinity : Infinity;
      function update(score) {
        if (bestForRoot) { best = Math.max(best,score); lo = Math.max(lo,best); }
        else { best = Math.min(best,score); hi = Math.min(hi,best); }
        return hi <= lo;
      }
      if (d === 1) {
        visitTurns(pos,child => {
          fuel--;
          return update(evaluate(child,root,deep));
        });
      } else {
        for (const m of branches(pos)) {
          if (update(m.child.result ? m.value : search(m.child,d-1,lo,hi,limited))) break;
        }
      }
      return best;
    }
    let best = moves[0];
    // Always finish the first reply search, even when both sides can fly.
    for (let d=1;d<=(level === 1 ? 1 : 4);d++) {
      let top = -Infinity, pick = best;
      try {
        for (const m of moves) {
          const score = m.child.result ? m.value : search(m.child,d,top,Infinity,d>1);
          if (score > top) { top = score; pick = m; }
        }
        best = pick;
        moves.splice(moves.indexOf(best),1);
        moves.unshift(best);
      } catch (e) {
        if (e !== exhausted) throw e;
        break;
      }
    }
    return actions(best);
  }
  function choose(s,level,random) {
    return plan(s,level,random)?.[0] ?? null;
  }
  // Save only validated settings and actions. Reconstruct all derived state on read.
  function restore(raw) {
    const {id,human,level,actions} = raw;
    if (![0,1,2].includes(human) || ![0,1,2].includes(level) || !Number.isInteger(id)
      || (id !== -1 && (human !== 1 || level !== 1))
      || !Array.isArray(actions) || actions.length > 800) throw Error('棋谱损坏');
    const states = [initial(id)];
    for (const a of actions) states.push(step(states.at(-1),a));
    return {id,human,level,actions:actions.map(a=>a.slice()),states};
  }
  function record(g) {
    const {id,human,level,actions} = g;
    return {id,human,level,actions:actions.map(a=>a.slice())};
  }
  function play(g,a) {
    const n = step(g.states.at(-1),a);
    g.actions.push(a.slice());
    g.states.push(n);
    return n;
  }
  function undoIndex(g) {
    for (let i=g.actions.length-1;i>=0;i--) {
      const s = g.states[i];
      if (!s.pending && (!g.human || s.turn === g.human)) return i;
    }
    return -1;
  }
  function undo(g) {
    const i = undoIndex(g);
    if (i < 0) return false;
    g.actions.length = i;
    g.states.length = i+1;
    return true;
  }
  const api = {points,lines,links,names,puzzles,count,mills,phase,initial,targets,legal,step,puzzleHint,plan,choose,restore,record,play,undoIndex,undo};
  if (typeof module !== 'undefined') module.exports = api;
  else window.Morris = api;
})();
