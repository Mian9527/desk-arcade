'use strict';
// Run with node scripts/spy-balance.cjs [games per size] [seed].
const S=require('../release/public/spy/engine.js');
const total=Number(process.argv[2]||10000),seed=Number(process.argv[3]||20261223);
for(const n of [2,3,4]){
  let state=(seed+n)>>>0,draws=0,rounds=0;
  const random=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  const wins=Array(n).fill(0);
  for(let t=0;t<total;t++){
    const s=S.start(n);
    while(!s.finish){
      const round=s.round;
      const plans=s.pos.map((_,i)=>S.bot(S.view(s,i),random));
      plans.forEach((plan,i)=>S.submit(s,i,{round,plan}));
    }
    rounds+=s.round;
    if(s.winner==null)draws++;else wins[s.winner]++;
  }
  console.log(JSON.stringify({seed,total,n,wins,draws,meanRounds:rounds/total}));
}
