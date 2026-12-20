'use strict';
const AnqiBrain = (E=>{
  // No deck or replay seed reaches this function. Unknown captures and
  // revelations are assessed only by the visible position and material.
  function suggest(s,rng=Math.random){
    const c=s.turn,b=s.board,full=s.mode==='yue',w=E.width(s);
    const values=full?[0,100,3,3,10,5,5,2]:[0,8,7,6,5,4,6,2];
    const value=p=>E.dark(p)?4:values[E.role(p)];
    const dist=(i,j)=>Math.abs(i%w-j%w)+Math.abs(Math.floor(i/w)-Math.floor(j/w));
    const danger=(state,color)=>{
      let worst=0;
      state.board.forEach((p,i)=>{
        if(p===8||p*color<=0)return;
        for(const j of E.targets(state,i)){
          const q=state.board[j];
          if(q*color<0 && q!==8)worst=Math.max(worst,value(q));
        }
      });
      return worst;
    };
    const before=danger(s,-c);
    const enemy=b.flatMap((p,i)=>p!==8&&p*c<0?[i]:[]);
    const remaining=16-s.lost[Number(c>0)].length-enemy.length;
    const odds=remaining/Math.max(1,b.filter(p=>p===8).length);
    let best=null,high=-Infinity;
    for(const m of E.legal(s)){
      const {from,to}=m,p=b[from],q=b[to];
      let score=rng()*.65;
      if(from===to){
        const near=enemy.filter(j=>dist(j,to)===1).length;
        score+=1.55-.24*near-.78*before;
      }else{
        const next=E.shifted(s,from,to,p);
        // Do not use the assumed starting role for an unknown follow-up attack.
        const known=!E.dark(p);
        if(q===8)score+=(odds*2-1)*5;
        else if(q)score+=value(q)+(s.short?2:0);
        if(q&&q!==8&&s.short&&s.lost[Number(c>0)].length===2)score+=100;
        if(!known)score+=1.1;
        if(full&&known&&E.check(next,-c)){
          score+=1.3;
          if(!E.legal({...next,turn:-c}).length)score+=200;
        }
        const worst=danger(next,-c);
        score-=worst*.76;
        if(E.hit(next,-c,to)){
          score-=value(p)*.25;
          // Estimate a recapture against the visible attacker, not our own piece.
          const counter=next.board.some((attacker,i)=>attacker!==8 && attacker*c<0 &&
            E.targets(next,i).includes(to) && E.hit(E.shifted(next,i,to,attacker),c,to));
          if(counter)score+=Math.min(1.5,value(p)*.2);
        }else if(known){
          let threat=0;
          for(const j of E.targets(next,to)){
            if(b[j] && b[j]!==8 && b[j]*c<0)threat=Math.max(threat,Math.min(10,value(b[j])));
          }
          score+=threat*.22;
        }
        if(!q&&known){
          const prey=full?[b.indexOf(-c)]:enemy.filter(j=>E.role(p)===6||
            (E.role(p)===7? [1,7].includes(E.role(b[j])):E.role(p)<=E.role(b[j])&&!(E.role(p)===1&&E.role(b[j])===7)));
          if(prey.length){
            const nearest=i=>Math.min(...prey.map(j=>dist(i,j)));
            score+=(nearest(from)-nearest(to))*(full?.055:.52);
          }
          const k=E.key({...next,turn:-c});
          score-=s.history.filter(h=>h.key===k).length*1.35;
        }
      }
      if(score>high){best=m;high=score;}
    }
    return best;
  }
  return {suggest};
})(typeof module!=='undefined'?require('./engine.js'):Anqi);
if(typeof module!=='undefined')module.exports=AnqiBrain;
