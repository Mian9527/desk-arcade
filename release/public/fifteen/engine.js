'use strict';

const Fifteen = (() => {
  const stops = [
    ['出站信号', 3, 'row', 5], ['沿湖小径', 3, 'edge', 9, 12],
    ['钟楼广场', 3, 'all', 14], ['折返坡道', 3, 'all', 18, 20],
    ['松林栈桥', 4, 'row', 14], ['山腰花圃', 4, 'heart', 18, 19],
    ['并行铁轨', 4, 'pair', 25], ['湖上长桥', 4, 'all', 24, 28],
    ['高原牧场', 5, 'edge', 24], ['星光驿站', 5, 'cross', 31, 36],
    ['山口快车', 5, 'all', 38, 44], ['雪峰终点', 5, 'all', 150]
  ];
  const titles = {row:'最顶一行', edge:'最左一列', heart:'中心四格', pair:'顶部两行', cross:'中央十字', all:'全部木块'};
  const modes = {quick:'三步启程', tour:'环湖之旅', race:'全盘竞速', limit:'限步挑战'};
  const solved = n => Array.from({length:n*n}, (_,i) => (i+1)%(n*n));
  const hit = (b, targets) => targets.every(t => b[t-1]===t);
  function targets(n, goal) {
    return solved(n).filter((t,i) => t && ({
      row:i<n, edge:i%n===0, heart:[5,6,9,10].includes(i),
      pair:i<2*n, cross:i%n===2||Math.floor(i/n)===2, all:true
    })[goal]);
  }
  function options(mode, n=4, seed=1, level=0) {
    if (typeof mode!=='string' || !Object.hasOwn(modes, mode) || !Number.isInteger(level) || level<0 || level>=stops.length ||
        ![3,4,5].includes(n) || !Number.isInteger(seed) || seed<1 || seed>999999999) throw Error('无效车票');
    let goal='all', title=modes[mode], depth=6*n*n, limit=0;
    if (mode==='tour') {
      [title,n,goal,depth,limit=0]=stops[level];
      seed=5039+level*7717;
    } else {
      level=0;
      if (mode==='quick') { n=3; goal='row'; seed=1; depth=4; }
      if (mode==='limit') { depth=[0,0,0,11,20,32][n]; limit=depth+2; }
    }
    return {mode,n,seed,level,title,depth,limit,goal,targets:targets(n,goal)};
  }

  // Moves are recorded by the new position of the empty square.
  function legal(n, z, p) {
    return Number.isInteger(p) && p>=0 && p<n*n && z!==p &&
      (z%n===p%n || Math.floor(z/n)===Math.floor(p/n));
  }
  function slide(b, n, z, p) {
    const d=Math.sign(p-z)*(p%n===z%n?n:1);
    for(let i=z;i!==p;i+=d) b[i]=b[i+d];
    b[p]=0;
  }
  function neighbors(n,z) {
    const list=[];
    for(let p=0;p<n*n;p++) if(legal(n,z,p)) list.push(p);
    return list;
  }
  function shuffle(o) {
    const {n,depth,targets,mode}=o;
    let state=o.seed;
    function pick(length) {
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return Math.floor(state/4294967296*length);
    }
    let best, score=-1;
    for(let trial=0;trial<32;trial++) {
      const board=solved(n), trace=[], seen=new Set([board.join()]);
      let z=n*n-1, prev=-1;
      for(let i=0;i<depth;i++) {
        const choices=neighbors(n,z).filter(p=>prev<0 || (prev%n===z%n)!==(p%n===z%n));
        let next=-1;
        while(choices.length) {
          const p=mode==='quick'?[5,2,1,4][i]:choices.splice(pick(choices.length),1)[0];
          slide(board,n,z,p);
          const key=board.join();
          if(!seen.has(key)) {seen.add(key);next=p;break;}
          slide(board,n,p,z);
          if(mode==='quick') break;
        }
        if(next<0) break;
        trace.push(z); prev=z; z=next;
      }
      const moved=targets.filter(t=>board[t-1]!==t).length;
      if(moved>score) {best={board,path:trace.reverse()};score=moved;}
      if(moved>=Math.ceil(targets.length*0.78)||mode==='quick') break;
    }
    if(score<1) throw Error('未生成局面');
    return best;
  }
  function create(mode,n,seed,level) {
    const o=options(mode,n,seed,level), {board,path}=shuffle(o);
    return {...o,board,initial:board.slice(),path,moves:[],events:'',elapsed:0,hints:0,undos:0,status:'play'};
  }
  function move(g,p) {
    const z=g.board.indexOf(0);
    if(g.status!=='play'||!legal(g.n,z,p)) return false;
    slide(g.board,g.n,z,p);
    g.moves.push(z);
    g.events+=p.toString(36);
    if(hit(g.board,g.targets)) g.status='won';
    else if(g.limit && g.moves.length>=g.limit) g.status='lost';
    return true;
  }
  function undo(g) {
    if(g.status!=='play'||!g.moves.length) return false;
    slide(g.board,g.n,g.board.indexOf(0),g.moves.pop());
    g.events+='-'; g.undos++;
    return true;
  }
  function encode(g) {
    const {mode,n,seed,level,events,elapsed,hints}=g;
    return {v:1,mode,n,seed,level,events,elapsed:Math.floor(elapsed),hints};
  }
  const count = x=>Number.isSafeInteger(x)&&x>=0;
  function decode(data) {
    try {
      const {v,mode,n,seed,level,events,elapsed,hints}=data;
      if(v!==1 || !Object.hasOwn(modes,mode) || typeof mode!=='string' || !count(level) || !count(seed) ||
         !count(n) || !count(hints) || !count(elapsed) || elapsed>315360000000 ||
         typeof events!=='string'||events.length>500000||/[^0-9a-o-]/.test(events)) return null;
      const g=create(mode,n,seed,level);
      if(g.n!==n||g.seed!==seed||g.level!==level) return null;
      for(const c of events) if(!(c==='-'?undo(g):move(g,parseInt(c,36)))) return null;
      return Object.assign(g,{elapsed,hints});
    } catch { return null; }
  }

  // Reduce the guaranteed route home by erasing loops and combining collinear slides.
  function shorten(board,n,path,goals) {
    const b=board.slice(), seen=new Map([[b.join(),0]]), steps=[], keys=[], zeros=[b.indexOf(0)];
    function pop() {seen.delete(keys.pop());steps.pop();zeros.pop();}
    for(const p of path) {
      const z=zeros.at(-1);
      slide(b,n,z,p);
      const key=b.join();
      if(seen.has(key)) {
        const len=seen.get(key);
        while(steps.length>len) pop();
      } else {
        if(steps.length && legal(n,zeros.at(-2),p)) pop();
        steps.push(p); zeros.push(p); keys.push(key); seen.set(key,steps.length);
      }
      if(hit(b,goals)) break;
    }
    return steps;
  }

  // Abstract BFS tracks only the blank and one or two tiles. Finish each
  // border with a pair so the last tile is never trapped in a corner.
  function construct(board,n,goals) {
    const b=board.slice(), fixed=new Set(), path=[];
    const near=b.map((_,i)=>neighbors(n,i).filter(j=>Math.abs(i-j)===1||Math.abs(i-j)===n));
    const place = indices=>{
      const initial=[b.indexOf(0),...indices.map(i=>b.indexOf(i+1))];
      const queue=[initial], parent=[-1], seen=new Set([initial.join()]);
      for(let k=0;k<queue.length;k++) {
        const s=queue[k];
        if(indices.every((t,j)=>s[j+1]===t)) {
          const route=[];
          for(let i=k;i>0;i=parent[i]) route.push(queue[i][0]);
          for(const p of route.reverse()) {slide(b,n,b.indexOf(0),p);path.push(p);}
          indices.forEach(i=>fixed.add(i));
          return true;
        }
        for(const p of near[s[0]]) {
          if(fixed.has(p)) continue;
          const t=s.map((x,i)=>i===0?p:x===p?s[0]:x), key=t.join();
          if(!seen.has(key)) {queue.push(t);parent.push(k);seen.add(key);}
        }
      }
      return false;
    };
    const border=indices=>{
      while(indices.length>2) if(!place([indices.shift()])) return false;
      return place(indices);
    };
    for(let a=0;a<n-2;a++) {
      if(!border(Array.from({length:n-a},(_,i)=>a*n+a+i))) return null;
      if(hit(b,goals)) return path;
      if(!border(Array.from({length:n-a-1},(_,i)=>(a+1+i)*n+a))) return null;
      if(hit(b,goals)) return path;
    }
    if(!place([n*n-n-2,n*n-n-1]) || !place([n*n-2])) return null;
    return path;
  }

  // Seek a short finish with a bounded iterative deepening search. A line
  // slide can remove at most n-1 units of distance on one axis.
  function finish(g,max) {
    const {n,targets}=g,b=g.board.slice(), path=[], near=b.map((_,i)=>neighbors(n,i));
    let budget=18000;
    const wants=new Set(targets);
    function search(z,prev,left) {
      if(--budget<0) return false;
      let x=0,y=0;
      for(let i=0;i<b.length;i++) if(wants.has(b[i])) {
        x+=Math.abs(i%n-(b[i]-1)%n);
        y+=Math.abs(Math.floor(i/n)-Math.floor((b[i]-1)/n));
      }
      if(!x&&!y) return true;
      if(Math.ceil(x/(n-1))+Math.ceil(y/(n-1))>left) return false;
      for(const p of near[z]) {
        if(prev>=0 && (prev%n===z%n)===(p%n===z%n)) continue;
        slide(b,n,z,p);path.push(p);
        if(search(p,z,left-1)) return true;
        path.pop();slide(b,n,p,z);
        if(budget<0) break;
      }
      return false;
    }
    for(let d=1;d<=Math.min(max,16)&&budget>0;d++) if(search(b.indexOf(0),-1,d)) return path;
    return null;
  }
  function plan(g) {
    if(g.status!=='play') return [];
    const fast=finish(g, g.limit||20);
    if(fast) return fast;
    let path=shorten(g.board,g.n,g.moves.slice().reverse().concat(g.path),g.targets);
    if(path.length>20) {
      const route=construct(g.board,g.n,g.targets);
      if(route) {
        const other=shorten(g.board,g.n,route,g.targets);
        if(other.length<path.length) path=other;
      }
    }
    return path;
  }
  return {stops,titles,modes,solved,create,move,undo,plan,encode,decode,legal,hit,neighbors};
})();
if(typeof module!=='undefined') module.exports=Fifteen;
