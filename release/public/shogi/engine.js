'use strict';
(function(root){
  // Square zero is 9一. Positive pieces belong to sente, moving toward row 0.
  const P=1,L=2,N=3,S=4,G=5,B=6,R=7,K=8;
  const names=['','步','香','桂','银','金','角','飞','王','と','杏','圭','全','','马','龙'];
  const titles=['','步兵','香车','桂马','银将','金将','角行','飞车','王将','成步','成香','成桂','成银','','龙马','龙王'];
  const directions=[
    [],[[0,-1]],[[0,-1,1]],[[-1,-2],[1,-2]],
    [[-1,-1],[0,-1],[1,-1],[-1,1],[1,1]],
    [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[0,1]],
    [[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
    [[0,-1,1],[-1,0,1],[1,0,1],[0,1,1]]
  ];
  directions[K]=directions[G].concat([[-1,1],[1,1]]);
  for(let i=9;i<=12;i++) directions[i]=directions[G];
  directions[14]=directions[B].concat(directions[R].map(([x,y])=>[x,y]));
  directions[15]=directions[R].concat(directions[B].map(([x,y])=>[x,y]));
  const rank=i=>Math.floor(i/9), row=(i,s)=>s===1?rank(i):8-rank(i);
  const base=p=>p>8?p-8:p, side=s=>s===1?0:1;
  const square=i=>String(9-i%9)+'一二三四五六七八九'[rank(i)];
  function position(pieces=[],plus=[],minus=[],turn=1){
    const p={b:Array(81).fill(0),h:[Array(8).fill(0),Array(8).fill(0)],turn};
    for(const [i,v] of pieces)p.b[i]=v;
    for(const t of plus)p.h[0][t]++;
    for(const t of minus)p.h[1][t]++;
    return p;
  }
  function initial(){
    const p=position();
    for(const [i,v] of [L,N,S,G,K,G,S,N,L,0,R,0,0,0,0,0,B,0,...Array(9).fill(P)].entries()){
      p.b[i]=v?-v:0;p.b[80-i]=v;
    }
    return p;
  }
  function advance(p,m){
    const s=p.turn,h=p.h.map(a=>a.slice()),b=p.b.slice(),hand=h[side(s)];
    if(b[m.to])hand[base(Math.abs(b[m.to]))]++;
    if(m.from<0){hand[-m.from]--;b[m.to]=-s*m.from}
    else{b[m.to]=b[m.from]+(m.up?s*8:0);b[m.from]=0}
    return {b,h,turn:-s};
  }
  // Reverse rays from the target: only the nearest blocker on each ray can attack.
  function attacked(b,i,s){
    const x=i%9,y=rank(i),ky=y+s*2;
    if(ky>=0&&ky<9&&((x&&b[ky*9+x-1]===s*N)||(x<8&&b[ky*9+x+1]===s*N)))return true;
    for(const [dx,dy] of directions[K]){
      let a=x+dx,c=y+dy,near=true;
      while(a>=0&&a<9&&c>=0&&c<9){
        let t=s*b[c*9+a];
        if(t){
          if(t>0){
            const diag=dx&&dy,forward=dy===s;
            if((diag?(t===B||t===14):(t===R||t===15))||(t===L&&!dx&&forward))return true;
            if(near&&(t===K||t===14||t===15||
              (t===P&&!dx&&forward)||(t===S&&(diag||forward))||
              ((t===G||(t>=9&&t<=12))&&(!diag||forward))))return true;
          }
          break;
        }
        near=false;a+=dx;c+=dy;
      }
    }
    return false;
  }
  function checked(p,s=p.turn){return attacked(p.b,p.b.indexOf(s*K),-s)}
  function dead(t,y){return y===0&&(t===P||t===L)||t===N&&y<2}
  function legal(p,first=false,noDrop=false,kind='all'){
    const {b,turn:s}=p,king=b.indexOf(s*K),foe=b.indexOf(-s*K),moves=[];
    const checksOnly=kind==='checks',tactical=kind==='tactical';
    let files=0;
    // Placing a piece can only block a line to our king, never open one.
    const mustBlock=!noDrop&&attacked(b,king,-s);
    function tryMove(from,to,piece,up){
      const old=b[to],original=b[from];
      if(tactical&&!old&&!up)return false;
      if(from>=0)b[from]=0;
      b[to]=piece*s;
      let valid=(from<0&&!mustBlock)||!attacked(b,piece===K?to:king,-s);
      if(valid&&checksOnly&&from>=0)valid=attacked(b,foe,s);
      // A dropped pawn touching the king cannot be blocked by a defensive drop.
      if(valid&&from===-P&&to-s*9===foe){
        valid=legal({turn:-s,b,h:p.h},true,true).length>0;
      }
      b[to]=old;if(from>=0)b[from]=original;
      if(valid)moves.push({from,to,up});
      return valid&&first;
    }
    for(let i=0;i<81;i++){
      const t=b[i]*s;
      if(t<=0)continue;
      if(t===P)files|=1<<(i%9);
      for(const [dx,dy,ray] of directions[t]){
        let x=i%9+dx,y=rank(i)+dy*s;
        while(x>=0&&x<9&&y>=0&&y<9){
          const to=y*9+x,target=b[to]*s;
          if(target>0||target===-K)break;
          if(t<K&&t!==G&&(row(i,s)<3||row(to,s)<3)&&tryMove(i,to,t+8,true))return moves;
          if(!dead(t,row(to,s))&&tryMove(i,to,t,false))return moves;
          if(target||!ray)break;
          x+=dx;y+=dy*s;
        }
      }
    }
    if(!noDrop&&!tactical)for(let t=1;t<=7;t++){
      if(!p.h[side(s)][t])continue;
      // A checking drop has to attack directly. Trace each possible direction
      // backwards from the enemy king, stopping at the first occupied square.
      if(checksOnly){
        for(const [dx,dy,ray] of directions[t]){
          let x=foe%9-dx,y=rank(foe)-dy*s;
          while(x>=0&&x<9&&y>=0&&y<9){
            const i=y*9+x;
            if(b[i])break;
            if(!dead(t,row(i,s))&&!(t===P&&(files&(1<<x)))&&tryMove(-t,i,t,false))return moves;
            if(!ray)break;
            x-=dx;y-=dy*s;
          }
        }
        continue;
      }
      for(let i=0;i<81;i++){
        if(b[i]||dead(t,row(i,s))||(t===P&&(files&(1<<(i%9)))))continue;
        if(tryMove(-t,i,t,false))return moves;
      }
    }
    return moves;
  }
  const checks=(p,first=false)=>legal(p,first,false,'checks');
  const tacticalMoves=p=>legal(p,false,true,'tactical');
  function mateInOne(p){
    for(const m of checks(p))if(!legal(advance(p,m),true).length)return m;
    return null;
  }
  const code=m=>(m.from+7)*162+m.to*2+Number(m.up);
  function notation(p,m){
    const t=m.from<0?-m.from:Math.abs(p.b[m.from]);
    const eligible=m.from>=0&&t<K&&t!==G&&(row(m.from,p.turn)<3||row(m.to,p.turn)<3);
    return square(m.to)+names[t]+(m.from<0?'打':m.up?'成':eligible?'不成':'')+(p.b[m.to]?' · 取'+names[Math.abs(p.b[m.to])]:'');
  }
  const key=p=>String.fromCharCode(...p.b,...p.h[0],...p.h[1],p.turn);
  const maxMoves=512;
  function repetition(history){
    const p=history.at(-1),s=p.turn;
    let count=0;
    const k=key(p);
    for(let i=history.length-1;i>=0;i-=2){
      if(key(history[i])!==k||++count!==4)continue;
      const checkers=[s,-s].filter(v=>history.slice(i+1).every(q=>q.turn===v||checked(q)));
      if(checkers.length===1)return {winner:-checkers[0],reason:'连续将军犯规'};
      return {winner:0,reason:'千日手'};
    }
    return null;
  }
  function result(history){
    const p=history.at(-1);
    if(!legal(p,true).length)return {winner:-p.turn,reason:checked(p)?'将死':'无棋可走'};
    return repetition(history)||(history.length>maxMoves?{winner:0,reason:'休闲手数上限'}:null);
  }
  function impasse(p){
    if([1,-1].some(s=>row(p.b.indexOf(K*s),s)>2||checked(p,s)))return null;
    const score=[1,-1].map(s=>{
      const value=t=>t===K?0:base(t)>=6?5:1;
      return p.b.reduce((a,v)=>v*s>0?a+value(v*s):a,0)+p.h[side(s)].reduce((a,n,i)=>a+n*value(i),0);
    });
    return {winner:score[0]<24?-1:score[1]<24?1:0,reason:'入玉计点 '+score.join(' 比 ')};
  }
  // Attacker must give check on every turn. The defender chooses the longest escape.
  // Optional bounded proof search for regular games. Never treat an unfinished
  // defense as a win, even when the last inspected branch was a mate.
  function solve(p,depth,attack=true,budget=null){
    if(budget&&--budget.left<0)return null;
    if(!attack&&!depth)return checked(p)&&!legal(p,true).length?[]:null;
    if(depth<=0)return null;
    if(attack&&depth===1){
      const m=mateInOne(p);
      return m?[m]:null;
    }
    const moves=attack?checks(p):legal(p);
    if(!attack&&!moves.length)return checked(p)?[]:null;
    let line=null;
    for(const m of moves){
      if(budget&&budget.left<=0)return attack?line:null;
      const next=advance(p,m);
      // A possible repetition is settled by the history-aware full search.
      // Do not certify mate through an earlier draw or perpetual-check loss.
      if(budget?.repeated?.has(key(next))){
        if(attack)continue;
        return null;
      }
      const tail=solve(next,depth-1,!attack,budget);
      if(!tail){if(!attack)return null;continue}
      if(!line||(attack?tail.length+1<line.length:tail.length+1>line.length))line=[m,...tail];
      if(attack){
        if(line.length===1)break;
        depth=line.length-2;
      }
    }
    return line;
  }
  const api={
    names,titles,directions,rank,row,base,side,square,position,initial,advance,attacked,checked,dead,
    legal,checks,tacticalMoves,mateInOne,code,notation,key,maxMoves,repetition,result,impasse,solve
  };
  if(typeof module==='object')module.exports=api;
  else root.Shogi=api;
})(globalThis);
