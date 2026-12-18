
'use strict';
const E=require('../release/public/echo/engine.js');
const runs=Math.min(200,Math.max(1,Math.floor(+process.argv[2]||12)));
for(const size of [2,4])for(const level of [0,1,2]){
 let total=[];
 for(let i=0;i<3;i++){
  const sums={k:0,e:0,c:0,t:0,r:0,w:0,idle:0,m:0,d:0};
  for(let k=0;k<runs;k++){
   const g=E.make(11862+k*125371,i,[],size,level);
   let maxShots=0,alive=0,dd=0;
   while(g.phase!=='end'&&g.tick<3000){
    E.step(g);maxShots=Math.max(maxShots,g.bullets.length);
    if(g.loop===6&&g.frame===170)alive=g.bodies.filter(a=>a.up).length;
   }
   if(g.phase!=='end')throw Error('unfinished');
   sums.m+=maxShots/runs;sums.d+=alive/runs;
   for(const p of g.players){
    sums.k+=p.kills;sums.e+=p.erased;sums.c+=p.cores;sums.r+=p.echoScore;sums.t+=p.score;
    if(!p.score)sums.idle++;if(p.rank===1&&p.id===0)sums.w+=1/runs;
   }
  }
  for(const key of ['k','e','c','r','t'])sums[key]/=size*runs;
  for(const key of Object.keys(sums))sums[key]=Math.round(sums[key]*100)/100;
  total.push([E.maps[i].name,sums]);
 }
 console.log(size,E.levels[level],JSON.stringify(total));
}
