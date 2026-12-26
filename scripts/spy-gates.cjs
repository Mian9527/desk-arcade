'use strict';
// node scripts/spy-gates.cjs [games per size] [seed] [sizes...]
const S=require('../release/public/spy/engine.js');
const games=Number(process.argv[2]??10000),seed=Number(process.argv[3]??20261226);
const sizes=process.argv.length>4?process.argv.slice(4).map(Number):[2,3];
if(!Number.isSafeInteger(games)||games<1||!Number.isSafeInteger(seed)||sizes.some(n=>![2,3,4].includes(n)))
  throw Error('请输入正整数局数、整数种子和 2～4 人的座位数');

function play(s,plans){
  const round=s.round;
  plans.forEach((plan,i)=>S.submit(s,i,{round,plan}));
}

// Retrospective only. Keep all other plans fixed. Only the actions up to
// the crossing matter, and the agent must be able to reach the switch.
function alternatives(k,distance){
  let prefixes=[''];
  for(let t=0;t<=k;t++)prefixes=prefixes.flatMap(p=>[...'UDLRGTJW']
    .filter(a=>a!=='J'||!p.includes('J')).map(a=>p+a));
  return prefixes.filter(p=>p.lastIndexOf('T')>=distance-1).map(p=>p.padEnd(3,'W'));
}
const candidates=[0,1,2].map(k=>[1,2,3].map(d=>alternatives(k,d)));
function blockers(start,plans,k,rival,gate,from){
  const ids=[];
  for(const [i,p] of start.pos.entries()){
    const distance=S.dist(p,gate);
    if(i===rival||distance>k+1)continue;
    for(const alternative of candidates[k][Math.max(1,distance)-1]){
      if(distance===k+1){
        let q=p;
        for(const a of alternative.slice(0,k))q=S.walk({closed:[]},q,a);
        if(S.dist(q,gate)!==1)continue;
      }
      const trial=S.start(plans.length,null,'audit');
      trial.pos=start.pos.slice();trial.closed=start.closed.slice();
      trial.owner=start.owner;trial.round=start.round;
      play(trial,plans.with(i,alternative));
      const f=trial.frames[k],prev=trial.frames[k-1]||start;
      if(f?.notes[rival]!=='受阻'||prev.pos[rival]!==from||!f.closed.includes(gate))continue;
      const change=trial.frames.slice(0,k+1).findLast((frame,t)=>
        frame.closed.includes(gate)&&!(trial.frames[t-1]||start).closed.includes(gate));
      if(change?.notes[i]==='关门'&&S.dist(change.pos[i],gate)===1){
        ids.push(i);
        break;
      }
    }
  }
  return ids;
}

for(const n of sizes){
  const stats={games,seed,n,wins:Array(n).fill(0),draws:0,rounds:0,steps:0,
    planned:0,executed:0,opened:0,closed:0,gateGames:0,adjacentGames:0,
    sharedGateGames:0,crossings:0,blockableCrossings:0,blockableGames:0,alreadyWinning:0};
  for(let t=0;t<games;t++){
    // Reset for each game so a policy change cannot shift later seeds.
    let x=(seed+Math.imul(n,0x9e3779b9)+Math.imul(t,0x85ebca6b))>>>0;
    const random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
    const s=S.start(n,null,String(t));
    let used=false,adjacent=false,shared=false,blockable=false;
    while(!s.finish){
      const start=S.view(s,0);
      const plans=s.pos.map((_,i)=>S.hardBot(S.view(s,i),random));
      play(s,plans);
      stats.rounds++;
      stats.planned+=plans.join('').split('T').length-1;
      let prev=start;
      for(const [k,f] of s.frames.entries()){
        stats.steps++;
        for(const gate of S.doors){
          if(prev.pos.includes(gate)||prev.closed.includes(gate))continue;
          const neighbors=prev.pos.filter(p=>S.dist(p,gate)===1).length;
          if(neighbors)adjacent=true;
          if(neighbors>=2)shared=true;
          const rival=f.pos.indexOf(gate);
          if(rival<0)continue;
          stats.crossings++;
          const ids=blockers(start,plans,k,rival,gate,prev.pos[rival]);
          if(ids.length){
            stats.blockableCrossings++;
            blockable=true;
            if(ids.every(i=>s.winner===i))stats.alreadyWinning++;
          }
        }
        stats.executed+=f.acts.filter(a=>a==='T').length;
        // Count changed doors, not duplicate operators of the same door.
        const opened=prev.closed.filter(d=>!f.closed.includes(d)).length;
        const closed=f.closed.filter(d=>!prev.closed.includes(d)).length;
        stats.opened+=opened;stats.closed+=closed;
        if(opened||closed)used=true;
        prev=f;
      }
    }
    if(s.winner==null)stats.draws++;else stats.wins[s.winner]++;
    if(used)stats.gateGames++;
    if(adjacent)stats.adjacentGames++;
    if(shared)stats.sharedGateGames++;
    if(blockable)stats.blockableGames++;
  }
  console.log(JSON.stringify(stats));
}
