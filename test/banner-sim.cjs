'use strict';
const R=require('../release/public/banner/rules.js'),{choose}=require('../release/banner-ai.cjs');
function match(map,n,teams,seed,limit=80){
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const g=R.create(R.colors.slice(0,n),{map,teams});
  const counts={};
  let steps=0;
  while(g.phase==='play'&&g.round<=limit){
    const cmd=choose(g,random);
    counts[cmd.kind]=(counts[cmd.kind]||0)+1;
    R.play(g,g.turn,cmd);
    if(++steps>limit*200)throw Error('stalled turn');
  }
  return {map,n,teams,round:g.round,winner:g.winner,steps,counts};
}
if(require.main===module){
  const trials=Number(process.argv[2]||1);
  for(const n of [2,3,4,5])for(const map of R.maps.keys()){
    const games=Array.from({length:trials},(_,i)=>match(map,Math.min(4,n),n===5,713+i));
    console.log(R.maps[map],n===5?'组队':n,games.map(g=>g.round+'R/'+g.winner).join(' '),games.map(g=>g.steps).join(' '));
  }
}
module.exports={match};
