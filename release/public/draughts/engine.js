'use strict';
(function (root, build) {
  const engine = build();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else if(typeof WorkerGlobalScope!=='undefined'&&root instanceof WorkerGlobalScope){
    // The same file runs in a dedicated local worker, with no UI or storage.
    root.onmessage=({data:{s,level,style}})=>{
      const move=engine.choose(s,level,style);
      root.postMessage(move?.path??null);
    };
  }
  else root.Draughts = engine;
})(globalThis, () => {
  // Dark squares only, from a1 to h8. Capitals denote kings.
  const files = 'abcdefgh';
  const names = Array.from({length:32}, (_,i) => files[(i%4)*2 + ((i>>2)&1)] + (1+(i>>2)));
  const idx = name => names.indexOf(name);
  const steps = names.map(name => [0,1,2,3].map(i => {
    const f = files.indexOf(name[0]), r = +name[1], dx = i%2 ? 1 : -1, dy = i<2 ? 1 : -1;
    return [1,2].map(k => idx(files[f+k*dx] + String(r+k*dy)));
  }));
  const red = 'r', white = 'w', other = side => side===red ? white : red;
  const king = c => c==='R'||c==='W';
  const owns = (c,s) => c===s || c===(s==='r'?'R':'W');
  const promotes = (p,to) => (p==='r' && to>=28) || (p==='w' && to<4);
  const start = 'rrrrrrrrrrrr........wwwwwwwwwwww';
  function layout(spec) {
    const b = Array(32).fill('.');
    for (const token of spec.split(' ')) {
      const i = idx(token.slice(1)), p = token[0];
      if (b[i]!=='.'||!/[rwRW]/.test(p)||promotes(p,i)) throw Error('棋谱错误 '+token);
      b[i]=p;
    }
    return b.join('');
  }
  const directions={r:steps.map(d=>d.slice(0,2)),w:steps.map(d=>d.slice(2)),R:steps,W:steps};
  function moves(board,side,onlyJumps=false) {
    // Delay making quiet boards until all potential compulsory captures are checked.
    const legal=[],quiet=[];
    let b;
    function advance(i,p,path,taken) {
      let further=false;
      for(const [mid,to] of directions[p][i]){
        if(to<0||b[to]!=='.'||b[mid]==='.'||owns(b[mid],side)) continue;
        further=true;
        const enemy=b[mid],crown=promotes(p,to);
        b[i]='.'; b[mid]='.'; b[to]=crown?p.toUpperCase():p;
        path.push(to); taken.push(mid);
        if (crown) legal.push({path:path.slice(),taken:taken.slice(),board:b.join(''),crown});
        else advance(to,p,path,taken);
        path.pop(); taken.pop();
        b[i]=p; b[mid]=enemy; b[to]='.';
      }
      if (!further && taken.length) legal.push({path:path.slice(),taken:taken.slice(),board:b.join(''),crown:false});
    }
    for(let i=0;i<32;i++) {
      const p=board[i];
      if(!owns(p,side))continue;
      for(const [mid,to] of directions[p][i]) {
        if(mid<0)continue;
        if(board[mid]==='.') {
          if(!onlyJumps&&!legal.length)quiet.push(i,mid);
        } else if(to>=0 && board[to]==='.'&&!owns(board[mid],side)){
          b??=board.split('');
          advance(i,p,[i],[]);
          break;
        }
      }
    }
    if(legal.length)return legal;
    for(let j=0;j<quiet.length;j+=2){
      const i=quiet[j],to=quiet[j+1],p=board[i],crown=promotes(p,to),dest=crown?p.toUpperCase():p;
      const after=i<to
        ?board.slice(0,i)+'.'+board.slice(i+1,to)+dest+board.slice(to+1)
        :board.slice(0,to)+dest+board.slice(to+1,i)+'.'+board.slice(i+1);
      legal.push({path:[i,to],taken:[],board:after,crown});
    }
    return legal;
  }
  const same = (a,b) => a.length===b.length && prefix(a,b);
  function prefix(path,part) { return part.every((v,i)=>path[i]===v); }
  const notation = move => move.path.map(i=>names[i]).join(move.taken.length?'×':'–')+(move.crown?'♔':'');
  function partial(board,m,n) {
    if(n===m.path.length-1) return m.board;
    const b=board.split(''), p=b[m.path[0]];
    b[m.path[0]]='.';
    for(let i=0;i<n;i++) b[m.taken[i]]='.';
    b[m.path[n]]=p;
    return b.join('');
  }
  function position(board,side,legal){
    return {board,side,legal,quiet:0,trail:[board+side],winner:legal.length?null:other(side),reason:legal.length?'':'block'};
  }
  function state(board=start,side='r') {
    return position(board,side,moves(board,side));
  }
  function transition(s,move,legal) {
    const t=position(move.board,other(s.side),legal);
    if(!move.taken.length && king(s.board[move.path[0]])) {
      t.quiet=s.quiet+1;
      const key=t.trail[0];
      t.trail=s.trail.concat(key);
      if(!t.winner) {
        const first=s.trail.indexOf(key);
        if(first>=0&&s.trail.indexOf(key,first+1)>=0) t.reason='repeat';
        else if(t.quiet>=80) t.reason='quiet';
        if(t.reason) t.winner='draw';
      }
    }
    return t;
  }
  function next(s,move){
    if(s.winner||!s.legal.includes(move)) throw Error('非法走法');
    return transition(s,move,moves(move.board,other(s.side)));
  }
  // Search all replies within the puzzle budget. Shortest force, longest defence.
  function force(s,ply,attacker='r') {
    if(s.winner || ply<=0) return {win:s.winner===attacker,n:0};
    const attack=s.side===attacker;
    let best=null;
    for(const m of s.legal) {
      const child=force(next(s,m),ply-1,attacker), line={win:child.win,n:child.n+1,m};
      if(!attack && !child.win) return line;
      if(!best || (attack ? child.win && (!best.win||line.n<best.n) : line.n>best.n)) best=line;
      if(attack && best.win && best.n===1) break;
    }
    return best;
  }
  const x=names.map((_,i)=>(i%4)*2+((i>>2)&1));
  const centre=x.map((f,i)=>Math.min(f,7-f,i>>2,7-(i>>2)));
  const distance=x.map((f,i)=>x.map((g,j)=>Math.max(Math.abs(f-g),Math.abs((i>>2)-(j>>2)))));
  function evaluate(board,side,style) {
    const r=[],w=[];
    let rm=0,wm=0;
    for(let i=0;i<32;i++){
      const p=board[i];
      if(p==='.') continue;
      if(owns(p,red)){r.push(i);rm+=king(p)?170:100;}
      else{w.push(i);wm+=king(p)?170:100;}
    }
    const total=r.length+w.length,late=total<=8;
    const flank=style==='guard',rush=style==='race',central=style==='center';
    function position(team,color,ahead){
      let score=0;
      for(const i of team){
        const p=board[i],rank=color===red?i>>2:7-(i>>2);
        if(king(p)){
          // The king is equally valuable facing either direction. In a defence
          // against superior numbers it needs exits, not just a central square.
          let exits=0;
          for(const [mid,to] of steps[i]){
            if(mid>=0&&(board[mid]==='.'||(to>=0&&board[to]==='.'&&!owns(board[mid],color))))exits++;
          }
          score+=centre[i]*(late&&ahead?1:central?5:3)+exits*(late?4:2);
        } else {
          const progress=late?6:rush?5:3;
          score+=rank*progress+centre[i]*(central?4:2);
          if(!rank&&!late)score+=flank?16:9;
          if(rank===6&&directions[p][i].some(([j])=>board[j]==='.'))score+=late?22:11;
          if(!directions[p][i].some(([j])=>board[j]==='.'))score-=late?14:3;
          for(const [j] of directions[other(color)][i]){
            if(j>=0&&owns(board[j],color))score+=flank?5:3;
          }
        }
      }
      return score;
    }
    const advantage=rm-wm;
    let score=advantage+position(r,red,advantage>0)-position(w,white,advantage<0);
    if(advantage && r.length && w.length){
      // Trading evenly is worth more when ahead. Bring the extra kings to bear
      // together and herd the short side toward the rail.
      score+=advantage*95/(rm+wm);
      if(late){
        let separation=0;
        for(const a of r)for(const b of w)separation+=distance[a][b];
        const weak=advantage>0?w:r;
        let space=0;
        for(const i of weak)space+=centre[i];
        score+=Math.sign(advantage)*(32-7*separation/(r.length*w.length)-6*space/weak.length);
      }
    }
    return side===red ? score : -score;
  }
  // Two or three kings fit in a small graph. Build it once, locally, using
  // the same legal move generator as play. Mirror colours so a,b are the pair
  // (a=b for one king), c the singleton. Bit 0 indicates whose turn it is.
  const code=(a,b,c,lone)=>Math.min(a,b)*2048+Math.max(a,b)*64+c*2+lone;
  let kingScores;
  function solveKings(){
    const scores=new Int16Array(65536), pending=new Uint8Array(65536);
    const parents=new Int32Array(65536),queue=new Uint16Array(32768);
    // At most 31,744 nodes, each with at most eight possible moves.
    const from=new Uint16Array(32768*8),prev=new Int32Array(from.length);
    let edges=0,head=0,tail=0;
    scores[0]=-1;queue[tail++]=0; // no remaining king
    const pieces=Array(32).fill('.');
    for(let a=0;a<32;a++)for(let b=a;b<32;b++)for(let c=0;c<32;c++){
      if(c===a||c===b)continue;
      pieces[a]=pieces[b]='R';pieces[c]='W';
      const board=pieces.join('');
      pieces[a]=pieces[b]=pieces[c]='.';
      for(let lone=0;lone<2;lone++){
        const source=code(a,b,c,lone),legal=moves(board,lone?'w':'r');
        pending[source]=legal.length;
        if(!legal.length){scores[source]=-1;queue[tail++]=source;}
        for(const m of legal){
          const to=m.path.at(-1);
          let target=0;
          if(!m.taken.length){
            const partner=a===b?to:m.path[0]===a?b:a;
            target=lone?code(a,b,to,0):code(to,partner,c,1);
          }else if(lone&&a!==b&&m.taken.length===1){
            const remaining=m.taken[0]===a?b:a;
            target=code(remaining,remaining,to,0);
          }
          ++edges;from[edges]=source;prev[edges]=parents[target];parents[target]=edges;
        }
      }
    }
    // A player wins with one losing child, loses when every child wins.
    // Breadth first gives fastest wins and longest defences. Cycles stay zero.
    while(head<tail){
      const node=queue[head++],score=scores[node];
      for(let edge=parents[node];edge;edge=prev[edge]){
        const parent=from[edge];
        if(scores[parent])continue;
        if(score<0)scores[parent]=1-score;
        else if(!--pending[parent])scores[parent]=-1-score;
        else continue;
        queue[tail++]=parent;
      }
    }
    return scores;
  }
  // Sign is from the mover's perspective, absolute value is plies to mate
  // plus one. History-dependent draws are adjudicated by transition first.
  function kingScore(board,side){
    if(board.includes('r')||board.includes('w'))return null;
    const r=board.indexOf('R'),w=board.indexOf('W');
    if(r<0||w<0)return null;
    const second=board.indexOf('R',r+1),pair=second>=0?'R':'W';
    const a=pair==='R'?r:w,b=board.indexOf(pair,a+1),c=pair==='R'?w:r;
    if(board.indexOf(pair==='R'?'W':'R',c+1)>=0||(b>=0&&board.indexOf(pair,b+1)>=0))return null;
    kingScores??=solveKings();
    return kingScores[code(a,b<0?a:b,c,owns(pair,side)?0:1)];
  }
  // Nominal plies, extra compulsory replies, node cap, tie-breaking range.
  const budgets=[[1,1,120,44],[3,3,900,12],[6,4,4200,4],[9,6,11000,1]];
  function choose(s,level=1,style='balanced',random=Math.random) {
    if(s.winner) return null;
    if(s.legal.length===1) return s.legal[0];
    const [depth,extension,limit,noise]=budgets[level], stop={},cache=new Map();
    let nodes=0, best=s.legal[0];
    const ending=level>=1&&kingScore(s.board,s.side)!==null;
    function search(parent,m,d,alpha,beta,ply) {
      if(++nodes>limit) throw stop;
      const key=m.board+other(parent.side);
      let entry=cache.get(key);
      if(!entry){
        entry={legal:moves(m.board,other(parent.side))};
        cache.set(key,entry);
      }
      const t=transition(parent,m,entry.legal);
      if(t.winner) return t.winner==='draw'?0:ply*128-30000;
      if(ending||(level>=2&&m.taken.length)){
        const exact=kingScore(t.board,t.side);
        if(exact!==null){
          const distance=Math.abs(exact)-1;
          if(!exact||t.quiet+distance>80)return 0;
          return Math.sign(exact)*(30000-128*(ply+distance));
        }
      }
      if(d<=0 && (!t.legal[0].taken.length || d<=-extension)) {
        const staticScore=entry.value??=evaluate(t.board,t.side,style);
        // As the draw approaches, prefer converting a lead over shuffling.
        // Keep the position-only value in the cache, never the clock adjustment.
        return t.quiet<6?staticScore:staticScore*(1-Math.min(.68,(t.quiet-5)*.014));
      }
      // Reuse scores only after irreversible moves. Reversible lines may have
      // different repetition counts, but can still share move ordering.
      const low=alpha;
      if(!t.quiet&&entry.depth===d&&entry.ply===ply){
        if(entry.bound===0 || (entry.bound>0?entry.score>=beta:entry.score<=alpha))return entry.score;
      }
      let score=-Infinity,preferred=entry.first;
      for(let i=preferred?-1:0;i<t.legal.length;i++) {
        const child=i<0?preferred:t.legal[i];
        if(i>=0&&child===preferred)continue;
        const val=-search(t,child,d-1,-beta,-alpha,ply+1);
        if(val>score){score=val;entry.first=child;}
        alpha=Math.max(alpha,score);
        if(alpha>=beta) break;
      }
      if(!t.quiet){
        entry.depth=d;entry.ply=ply;entry.score=score;
        entry.bound=score<=low?-1:score>=beta?1:0;
      }
      return score;
    }
    const previous=s.trail.at(-3);
    const even=s.quiet>=8&&s.board.split('R').length===s.board.split('W').length&&
      !s.board.includes('r')&&!s.board.includes('w');
    const choices=s.legal.map(m=>{
      const reversible=!m.taken.length&&king(s.board[m.path[0]]);
      const repeats=reversible&&s.trail.includes(m.board+other(s.side));
      const reverses=reversible&&previous&&previous[m.path[1]]===s.board[m.path[0]]&&previous[m.path[0]]==='.';
      const loop=even?(repeats?22:reverses?11:0):repeats?-12:reverses?-5:0;
      return {m,bonus:(random()-.5)*noise+loop,score:0};
    });
    try{
      for(let d=1;d<=depth;d++){
        let high=-Infinity,candidate=best;
        for(const item of choices){
          const score=-search(s,item.m,d-1,-Infinity,-high+item.bonus,1)+item.bonus;
          item.score=score;
          if(score>high) {high=score;candidate=item.m;}
        }
        best=candidate;
        if(ending||high>25000) break;
        choices.sort((a,b)=>b.score-a.score);
      }
    }catch(e){if(e!==stop) throw e;}
    return best;
  }
  return {names,idx,other,king,owns,start,layout,moves,prefix,same,partial,notation,state,next,force,choose,evaluate,kingScore};
});
