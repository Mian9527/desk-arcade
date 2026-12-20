'use strict';
if(typeof importScripts==='function')importScripts('engine.js');
(function(root){
  const E=typeof module==='object'?require('./engine.js'):root.Shogi;
  const value=[0,100,310,355,495,570,840,1010,0,560,565,570,585,0,1130,1310];
  const mate=100000;
  const distance=(a,b)=>Math.max(Math.abs(a%9-b%9),Math.abs(E.rank(a)-E.rank(b)));
  function evaluate(p,check){
    let score=0;
    for(const s of [1,-1]){
      const k=p.b.indexOf(8*s),enemy=p.b.indexOf(-8*s);
      let total=0,guards=0;
      for(let i=0;i<81;i++){
        const t=p.b[i]*s;
        if(t<=0||t===8)continue;
        const y=E.row(i,s),center=4-Math.abs(4-i%9);
        total+=value[t]+center*2;
        if(t===4||t===5||t>=9&&t<=12){
          const d=distance(i,k);
          if(d<2)guards++;
          total+=d<2?32:d===2?13:0;
        }
        if(t===1){
          total+=(6-y)*(5+center)+(i%9===4+s*3?9:0);
          if(distance(i,k)===1&&E.row(k,s)>y)total+=10;
        }
        if(t===3||t===4)total+=y<8?10:0;
        if(t===2||t===6||t===7||t>=14){
          let reach=0;
          for(const [dx,dy,ray] of E.directions[t]){
            let x=i%9+dx,r=E.rank(i)+dy*s;
            while(x>=0&&x<9&&r>=0&&r<9){
              const target=p.b[r*9+x]*s;
              if(target<=0)reach++;
              if(target||!ray)break;
              x+=dx;r+=dy*s;
            }
          }
          total+=reach*3;
        }
        const d=distance(i,enemy);
        if(d<=2)total+=(d===1?40:21)*(t===1 ? .7 : 1);
      }
      if(guards>=2)total+=26;
      // Reward a sheltered king away from the central files. Exposed entry
      // into the middle of the board gets no such bonus.
      if(E.row(k,s)>=6&&guards)total+=8*Math.min(3,Math.abs(k%9-4));
      for(let i=1;i<=7;i++)total+=p.h[E.side(s)][i]*value[i]*1.07;
      score+=total*s;
    }
    return Math.round(score*p.turn)-(check?48:0);
  }
  function opening(p,m){
    const s=p.turn;
    if(m.from<0||p.b[m.to])return 0;
    const from=s===1?m.from:80-m.from,to=s===1?m.to:80-m.to;
    const t=p.b[m.from]*s;
    if(t===1){
      if(from===56)return 68;
      if(from===61||from===52)return 58;
      if(from===58)return 20;
    }
    if(t===4&&(to===68||to===66))return 23;
    if(t===8&&to===75)return 14;
    if(t===7&&E.row(m.to,s)===7)return -32;
    return 0;
  }
  function rankMove(p,m,king){
    const t=Math.abs(p.b[m.to]);
    let rank=t?10000+value[t]*10-value[Math.abs(p.b[m.from])]:0;
    if(m.up)rank+=4500;
    if(m.from<0)rank+=240-distance(m.to,king)*40;
    return rank;
  }
  function choose(p,mode,history=[],random=Math.random){
    const easy=mode==='easy',hard=mode==='hard',limit=hard?19000:5200;
    const path=history.slice();
    if(!path.length||E.key(path.at(-1))!==E.key(p))path.push(p);
    const rootIndex=path.length-1,remaining=E.maxMoves-rootIndex;
    if(remaining<=0)return null;
    const seen=new Set(),repeated=new Set();
    for(const q of path){
      const k=E.key(q);
      if(seen.has(k))repeated.add(k);
      seen.add(k);
    }
    if(repeated.has(E.key(p))&&E.repetition(path))return null;
    const win=E.mateInOne(p);
    if(win)return win;
    // Prove forcing lines before evaluating material. Limit the number of
    // visited positions separately so broad hands cannot monopolize the turn.
    if(!easy&&remaining>=3){
      const budget={left:hard?1150:260,repeated:repeated.size?repeated:null};
      for(let d=3;d<=Math.min(remaining,hard?5:3)&&budget.left>0;d+=2){
        const line=E.solve(p,d,true,budget);
        if(line)return line[0];
      }
    }
    // A position cannot recur in less than four plies. With a six-ply search,
    // only positions seen at least twice before the root can reach four.
    function adjudicate(q,ply){
      if(repeated.size){
        path.length=rootIndex+ply;
        path.push(q);
        if(repeated.has(E.key(q))){
          const end=E.repetition(path);
          if(end)return end.winner*q.turn*(mate-ply);
        }
      }
      if(ply>=remaining)return E.legal(q,true).length?0:-mate+ply;
      return null;
    }
    const moves=E.legal(p);
    if(!moves.length)return null;
    const candidates=[],preferences=new Map(),inCheck=E.checked(p),king=p.b.indexOf(-8*p.turn);
    let safe=false;
    for(const m of moves){
      const q=E.advance(p,m);
      if(!E.legal(q,true).length)return m;
      const terminal=adjudicate(q,1);
      if(terminal!==null&&terminal<0)return m;
      // Every difficulty checks the entire opponent reply list for immediate
      // mate, even when a complete two-ply material search would be too large.
      const lost=terminal===null?E.impasse(q)?.winner===q.turn||!!E.mateInOne(q):terminal>0;
      if(!lost)safe=true;
      const development=rootIndex<8&&!inCheck?opening(p,m):0;
      // Promotion and non-promotion at the same destination get identical
      // variety. When two lines are otherwise equal, keep the extra power.
      const route=E.code(m)>>1;
      if(!preferences.has(route))preferences.set(route,Math.round((random()-.5)*(easy?125:hard?15:29)));
      const bonus=development+preferences.get(route)+(m.up?2:0)-(seen.has(E.key(q))?85:0);
      const rank=rankMove(p,m,king)+(E.checked(q)?4800:0)+bonus;
      candidates.push({m,q,rank,lost,terminal,bonus});
    }
    const roots=safe?candidates.filter(v=>!v.lost):candidates;
    const killers=[],table=new Map();
    const guard={left:hard?960:320,repeated:repeated.size?repeated:null};
    let nodes=0,cut=false,best=null;
    function search(q,depth,a,b,ply){
      if(++nodes>limit){cut=true;return 0}
      if(ply>1||repeated.size){
        const terminal=adjudicate(q,ply);
        if(terminal!==null)return terminal;
      }
      const check=E.checked(q);
      let moves;
      if(depth<=0&&(!check||depth<=-2)){
        if(!E.legal(q,true).length)return -mate+ply;
        const v=evaluate(q,check);
        if(easy||depth<=(hard?-2:-1)||v>=b)return v;
        a=Math.max(a,v);
        moves=E.tacticalMoves(q);
        if(!moves.length)return a;
      }
      // A cached score is only reused with the same horizon and no repetition
      // dependency. Fail-high and fail-low results are bounds, not exact values.
      const id=depth>0&&!repeated.size?E.key(q):null;
      const cached=id&&table.get(id);
      if(cached&&cached.ply===ply&&cached.depth===depth){
        if(cached.type===0||cached.type===1&&cached.score>=b||cached.type===-1&&cached.score<=a)return cached.score;
      }
      moves??=E.legal(q);
      if(!moves.length)return -mate+ply;
      const start=a,foe=q.b.indexOf(-8*q.turn);
      let choice=null;
      const ordered=moves.map(m=>{
        const k=E.code(m);
        const rank=rankMove(q,m,foe)+(cached?.move===k?40000:killers[ply]===k?6000:0);
        return {m,rank};
      }).sort((x,y)=>y.rank-x.rank);
      for(const {m} of ordered){
        const score=-search(E.advance(q,m),depth-1,-b,-a,ply+1);
        if(cut)return 0;
        if(score>a){a=score;choice=E.code(m)}
        if(a>=b){
          if(!q.b[m.to])killers[ply]=E.code(m);
          break;
        }
      }
      if(id)table.set(id,{score:a,move:choice,type:a>=b?1:a<=start?-1:0,ply,depth});
      return a;
    }
    for(let depth=1;depth<=(easy?1:hard?4:3);depth++){
      roots.sort((u,v)=>u.m===best?-1:v.m===best?1:v.rank-u.rank);
      let high=-Infinity,choice=null;
      for(const candidate of roots){
        const {m,q,bonus,terminal,lost}=candidate;
        let v;
        if(terminal!==null)v=-terminal;
        else if(lost)v=-mate+2;
        else if(candidate.forcedLoss)v=-mate+4;
        else{
          const penalty=easy&&E.attacked(q.b,m.to,q.turn)?Math.round(value[Math.abs(q.b[m.to])]*.62):0;
          const bias=bonus-penalty;
          // Compare raw bounds before restoring the root preference. A cutoff
          // is not an exact tie: floating-point cancellation used to turn a
          // rejected branch into a tiny "improvement" over a sound recapture.
          const floor=Math.abs(high)>mate-1000?high:high-bias;
          const score=-search(q,depth-1,-Infinity,-floor,1);
          if(cut)break;
          if(score<=floor)continue;
          v=Math.abs(score)>mate-1000?score:score+bias;
          // With a broad hand, iterative search may finish only one ply.
          // Before adopting a new leader, test for the opponent's forcing
          // three-ply reply. This is bounded and shared across iterations.
          if(v>high&&!easy&&remaining>=4&&guard.left>0&&candidate.forcedLoss===undefined){
            candidate.forcedLoss=!!E.solve(q,3,true,guard);
            if(candidate.forcedLoss)v=-mate+4;
          }
        }
        if(v>high){high=v;choice=m}
      }
      if(!cut||!best)best=choice||roots[0].m;
      if(cut||Math.abs(high)>mate-1000)break;
    }
    return best;
  }
  function reply({p,mode,depth,history}){
    if(mode==='lesson'){
      const line=E.solve(p,depth,p.turn===1);
      if(line)return line[0];
      if(p.turn===1)return null;
      return E.legal(p).find(m=>!E.solve(E.advance(p,m),depth-1))||null;
    }
    if(E.impasse(p)?.winner===p.turn)return {claim:true};
    return choose(p,mode,history);
  }
  if(typeof module==='object')module.exports={choose,reply};
  else if(typeof importScripts==='function')root.onmessage=e=>root.postMessage(reply(e.data));
  else E.reply=reply;
})(globalThis);
