'use strict';
const DouqiMind = ((E)=>{
  const dist = (a,b)=>Math.abs(a%7-b%7)+Math.abs(Math.floor(a/7)-Math.floor(b/7));
  const value = (p,r)=>65+E.rank(p,r)*12+([1,6,7].includes(Math.abs(p))?26:0);
  function assess(b,side,r,quick) {
    let score=0;
    for(let i=0;i<63;i++){
      const p=b[i];
      if(!p) continue;
      const s=Math.sign(p), d=dist(i,E.den(-s));
      const pressure=d===1?145:d===2?40:d===3?18:0;
      const control=E.river(i)?10:Math.abs(p)>=6 && d<=6?7:0;
      score+=s*(value(p,r)+(quick?64:0)+(10-d)*6+pressure+control);
    }
    // Discount undefended material on the horizon and reward immediate threats.
    let target=0;
    for(const m of E.moves(b,side,r)) {
      if(m.to===E.den(-side)) return 8000;
      if(m.q) target=Math.max(target,value(m.q,r)+(quick?64:0));
    }
    return score*side+target*0.76;
  }
  function choose(state,level=2,rng=Math.random) {
    if(state.result) return null;
    const {format,r}=state, seen={...state.seen};
    const quick=format==='quick', depth=level===3?3:2;
    function ordered(b,side){
      const list=E.moves(b,side,r);
      for(const m of list) m.order=(m.to===E.den(-side)?500:0)+(m.q?value(m.q,r):0)-dist(m.to,E.den(-side));
      return list.sort((a,b)=>b.order-a.order);
    }
    function branch(b,side,m,n,alpha,beta) {
      const next=E.after(b,m), k=E.key(next,-side), times=seen[k]||0;
      seen[k]=times+1;
      const position={board:next,side:-side,format,r,seen,log:{length:state.log.length+n}};
      const end=E.outcome(position);
      let score;
      if(end) score=end.who*side*(10000-n);
      else if(n>=depth) score=-assess(next,-side,r,quick);
      else {
        score=Infinity;
        for(const reply of ordered(next,-side)){
          score=Math.min(score,-branch(next,-side,reply,n+1,-beta,-alpha));
          beta=Math.min(beta,score);
          if(beta<=alpha) break;
        }
      }
      seen[k]=times;
      if(n===1 && !end) score-=times*60;
      return score;
    }
    let best=null, high=-Infinity;
    for(const m of ordered(state.board,state.side)){
      let score=branch(state.board,state.side,m,1,-Infinity,Infinity);
      if(Math.abs(score)<8000) score+=rng()*[0,130,15,5][level];
      if(score>high){best=m;high=score}
    }
    return best;
  }
  return {choose};
})(typeof module!=='undefined'?require('./engine.js'):Douqi);
if(typeof module!=='undefined') module.exports=DouqiMind;
