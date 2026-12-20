'use strict';
const Oware = (() => {
  const sum = a => a.reduce((v,n)=>v+n,0);
  const side = pit => pit < 6 ? 0 : 1;
  const row = (p,s) => sum(p.slice(s*6,s*6+6));
  const key = s => s.turn + ':' + s.p.join(',');
  const integer = (n,max) => Number.isInteger(n) && n>=0 && n<=max;
  const requireValue = ok => { if (!ok) throw new Error('无效的棋局'); };

  function start(p=Array(12).fill(4), score=[0,0], turn=0) {
    requireValue(Array.isArray(p) && p.length===12 && Array.isArray(score) && score.length===2 &&
      [...p,...score].every(n=>integer(n,48)) && sum(p)+sum(score)===48 && integer(turn,1));
    const state={p:p.slice(),score:score.slice(),turn,quiet:0,seen:[],end:''};
    state.seen.push(key(state));
    return finish(state);
  }
  function legal(s) {
    if (s.end) return [];
    const offset=s.turn*6;
    const need=row(s.p,1-s.turn)===0;
    const moves=[];
    for(let i=0;i<6;i++) if(s.p[offset+i] >= (need ? 6-i : 1)) moves.push(offset+i);
    return moves;
  }
  function finish(s) {
    if(Math.max(...s.score)>=25) s.end='率先收满 25 粒';
    else if(Math.min(...s.score)===24) s.end='双方各收 24 粒';
    else {
      if(!legal(s).length) s.end='无子可喂';
      else if(s.quiet>=100) s.end='连续 100 手未收子';
      else {
        const k=key(s);
        let n=0;
        for(const a of s.seen) if(k===a && ++n===3) {s.end='同一局面出现三次';break}
      }
      if(s.end) {
        s.sweep=[row(s.p,0),row(s.p,1)];
        for(let i=0;i<2;i++) s.score[i]+=s.sweep[i];
        s.p.fill(0);
      }
    }
    return s;
  }
  // 0..5 go left to right in the south. 6..11 go right to left in the north.
  function sow(s,from) {
    const p=s.p.slice(), score=s.score.slice(), route=[], take=[];
    let n=p[from],i=from,gain=0;
    p[i]=0;
    while(n--) {
      i=(i+1)%12;
      if(i===from) i=(i+1)%12;
      p[i]++;
      route.push(i);
    }
    for(;side(i)!==s.turn && (p[i]===2||p[i]===3);i=(i+11)%12) {
      gain+=p[i];
      take.push(i);
    }
    const spare=gain>0 && gain===row(p,1-s.turn);
    if(spare) {take.length=0; gain=0}
    for(const j of take) p[j]=0;
    score[s.turn]+=gain;
    const next={p,score,turn:1-s.turn,quiet:gain?0:s.quiet+1,seen:[],end:''};
    next.seen=gain?[key(next)]:s.seen.concat(key(next));
    return {state:finish(next),from,route,take,spare,gain};
  }
  function play(s,from) {
    requireValue(legal(s).includes(from));
    return sow(s,from);
  }
  const outcome = (s,seat=0) => Math.sign(s.score[seat]-s.score[1-seat]);
  function evaluate(s,style) {
    if(s.end) return outcome(s,s.turn)*10000;
    let value=(s.score[s.turn]-s.score[1-s.turn])*100;
    for(let i=0;i<12;i++) {
      const n=s.p[i];
      let v=n===0?-11:n<3?-6:n<6?7:4;
      if(n>=11) v+=style==='store'?36:14;
      if(style==='guard' && n>0 && n<3) v-=16;
      if(style==='rush' && i%6>=3 && n>0 && n<=6) v+=13;
      value+=side(i)===s.turn?v:-v;
    }
    return value;
  }
  // Only a fully evaluated depth may change the selected move.
  function choose(s,level=1,style='plain') {
    requireValue(integer(level,2));
    const moves=legal(s);
    if(!moves.length) return null;
    const depth=[1,4,7][level];
    const budget=[50,1050,6000][level];
    let nodes=0,best=moves[0];
    function search(pos,d,a,b) {
      if(++nodes>budget) return 0;
      if(!d || pos.end) return evaluate(pos,style);
      const choices=legal(pos).map(i=>sow(pos,i)).sort((x,y)=>y.gain-x.gain);
      let top=-Infinity;
      for(const m of choices) {
        const val=-search(m.state,d-1,-b,-a);
        if(nodes>budget) return 0;
        top=Math.max(top,val);
        a=Math.max(a,val);
        if(a>=b) break;
      }
      return top;
    }
    for(let d=1;d<=depth;d++) {
      let pick=best,top=-Infinity;
      for(const i of moves) {
        const v=-search(sow(s,i).state,d-1,-Infinity,-top);
        if(nodes>budget) return best;
        if(v>top) {top=v;pick=i}
      }
      best=pick;
      if(top>=10000) break;
    }
    return best;
  }

  const lessons=[
    ['拾两粒','从南 4 出发，最后一粒落在北 5，刚好凑成两粒。',1,[1,0,0,4,1,0,0,1,0,0,0,1],[23,17]],
    ['串起果实','从尾坑往回数，连续的三粒、两粒都能带走。',1,[1,0,2,1,4,0,0,2,1,0,1,1],[22,13]],
    ['绕盘一周','数数南 6 的十二粒。转过一圈后别忘了跳过起点。',1,[0,2,0,0,4,12,0,0,0,0,0,2],[23,5]],
    ['播下诱饵','先让北岸右边的三个空坑各有一粒，再等对方移动。',2,[3,2,1,5,1,2,0,0,0,1,0,0],[24,9]],
    ['留一条路','先收北 5。若对手把北 1 的种子送到南 1，就从南 1 播一手，等他再走。',3,[0,0,0,2,3,1,0,1,0,0,0,1],[22,18]],
    ['远处的种子','离河口最远的一粒可以改变南 2 的落点。',3,[1,4,0,0,3,0,1,0,0,0,1,5],[24,9]]
  ];
  const stops=['榕树湾','赤陶集','高草坡','金沙渡','日轮台'];
  const openings=[
    [],[2,9,5,8],
    [0,6,1,7,2,8],[4,9,1,7,3,6,4,10,0,9],
    [3,8,2,7,1,6],[0,6,2,6,5,9,4,6,5,9],
    [2,8,3,9,4,10,5,11],[3,11,2,7,3,9,2,11,0,10],
    [1,9,2,10,3,11,4,6],[1,10,4,11,3,6,5,9,3,8]
  ];
  const opponents=[
    ['织匠','guard',0],['鼓手','rush',1],['陶师','store',0],['驿使','guard',1],
    ['牧人','rush',1],['商旅','store',2],['船夫','store',1],['猎手','rush',2],
    ['白鹭','guard',2],['金狮','rush',2]
  ];
  function initial(mode,index) {
    if(mode==='quick' && integer(index,3)) return start();
    if(mode==='cup' && integer(index,openings.length-1)) {
      // The opening sets up a position. Repetition and quiet moves count from the visible start.
      const setup=openings[index].reduce((s,i)=>play(s,i).state,start());
      return start(setup.p,setup.score,setup.turn);
    }
    if(mode==='lesson' && integer(index,lessons.length-1)) {
      const l=lessons[index];
      return start(l[3],l[4]);
    }
    throw new Error('未知对局');
  }
  function game(mode,index,moves=[]) {
    requireValue(Array.isArray(moves) && moves.length<=2500);
    const g={mode,index,moves:[],state:initial(mode,index)};
    for(const i of moves) advance(g,i);
    return g;
  }
  function done(g) {
    return !!g.state.end || (g.mode==='lesson' && g.moves.length>=2*lessons[g.index][2]-1);
  }
  function advance(g,i) {
    requireValue(!done(g));
    const m=play(g.state,i);
    g.moves.push(i);
    g.state=m.state;
    return m;
  }
  function machine(g) {
    return !done(g) && g.state.turn===1 && !(g.mode==='quick' && g.index===3);
  }
  // At most five plies. South seeks the quickest forced win. North first
  // refutes a mistake, otherwise makes the player finish the longest line.
  function lessonLine(g) {
    function solve(s,left) {
      if(!left || s.end) return {distance:s.end && outcome(s)>0 ? 0 : Infinity};
      let best;
      for(const i of legal(s)) {
        const distance=1+solve(sow(s,i).state,left-1).distance;
        if(!best || (s.turn ? distance>best.distance : distance<best.distance)) best={i,distance};
        if(s.turn ? distance===Infinity : distance===1) break;
      }
      return best;
    }
    return solve(g.state,2*lessons[g.index][2]-1-g.moves.length);
  }
  function hint(g) {
    requireValue(g.mode==='lesson' && !done(g) && g.state.turn===0);
    const plan=lessonLine(g);
    return plan.distance===Infinity ? null : plan.i;
  }
  function reply(g) {
    requireValue(machine(g));
    if(g.mode==='cup') {
      const [,style,level]=opponents[g.index];
      return choose(g.state,level,style);
    }
    if(g.mode==='lesson') return lessonLine(g).i;
    return choose(g.state,g.index);
  }
  function undo(g) {
    if(!g.moves.length || done(g)) return g;
    const count=g.state.turn || (g.mode==='quick' && g.index===3) ? 1 : 2;
    return game(g.mode,g.index,g.moves.slice(0,-count));
  }
  function points(i,result) {
    return i%2 ? (result>0?3:0) : 1+result;
  }
  function standings(rounds) {
    requireValue(Array.isArray(rounds) && rounds.length<=5);
    let total=0,phase='qualify';
    rounds.forEach((item,k)=>{
      requireValue(Array.isArray(item) && item.length===2);
      const [i,result]=item;
      requireValue(integer(i,9) && (i>>1)===k && [-1,0,1].includes(result));
      if(k<4) {
        total+=points(i,result);
        if(k===3) phase=total>=5?'final':'out';
      } else {
        requireValue(phase==='final' && result!==0);
        phase=result>0?'champion':'out';
      }
    });
    return {total,phase};
  }
  const fresh=()=>({version:1,rounds:[],crowns:0,passed:[],stats:[0,0,0],sound:true,fast:false});
  function settle(book,g) {
    requireValue(done(g));
    const result=outcome(g.state);
    if(g.mode==='cup') {
      requireValue((g.index>>1)===book.rounds.length);
      const current=standings(book.rounds);
      requireValue(current.phase==='qualify'||current.phase==='final');
      const next=g.index<8 || result!==0 ? [...book.rounds,[g.index,result]] : book.rounds;
      const status=standings(next);
      book.rounds=next;
      if(status.phase==='champion') book.crowns++;
    } else if(g.mode==='lesson') {
      if(g.state.end && result===1 && !book.passed.includes(g.index)) book.passed.push(g.index);
    } else if(g.index!==3) book.stats[1-result]++;
    delete book[g.mode];
  }
  function restore(raw) {
    const book=fresh();
    if(!raw) return book;
    try {
      requireValue(typeof raw==='string' && raw.length<=50000);
      const x=JSON.parse(raw);
      requireValue(x.version===1);
      if(Array.isArray(x.stats)&&x.stats.length===3&&x.stats.every(n=>integer(n,1e9))) book.stats=x.stats;
      if(integer(x.crowns,1e9)) book.crowns=x.crowns;
      if(Array.isArray(x.passed)) book.passed=lessons.map((_,i)=>i).filter(i=>x.passed.includes(i));
      for(const k of ['sound','fast']) if(typeof x[k]==='boolean') book[k]=x[k];
      try { standings(x.rounds); book.rounds=x.rounds } catch {book.damaged=true}
      for(const mode of ['quick','cup','lesson']) {
        const slot=x[mode];
        if(!slot) continue;
        try {
          requireValue(Array.isArray(slot.moves));
          const g=game(mode,slot.index,slot.moves);
          requireValue(!done(g));
          if(mode==='cup') requireValue((slot.index>>1)===book.rounds.length &&
            ['qualify','final'].includes(standings(book.rounds).phase));
          book[mode]={index:g.index,moves:g.moves};
        } catch {book.damaged=true}
      }
    } catch {book.damaged=true}
    return book;
  }
  return {start,legal,play,choose,outcome,row,lessons,stops,opponents,game,done,advance,machine,
    reply,hint,undo,points,standings,settle,fresh,restore};
})();
if(typeof module!=='undefined') module.exports=Oware;
