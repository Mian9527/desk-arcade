'use strict';
// Local rules only. Fixed maps, varied legal actions and tie breaks. These
// results compare scripted policies, not human win rates or elapsed play time.
const E=require('../release/public/flood/engine.js');
const assert=require('node:assert/strict');
const perPolicy=Number(process.argv[2]||1000);
if(!Number.isInteger(perPolicy)||perPolicy<1||perPolicy>50000)throw Error('请输入 1 到 50000 之间的整数');
const names=['随机下令','只管运输','优先分洪','优先施工','协同调度'];
const choose=(arr,rng)=>arr[Math.floor(rng()*arr.length)];
function seeded(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
function options(s,kind){
 const candidates=[];
 const gates=kind===1||kind===3?[0]:[0,1,2];
 const works=kind===1?['']:kind===2?['','road']:['',...Object.keys(E.works)];
 for(const gate of gates)for(const work of works){
  const base={...E.blank(),gate,work};
  const v=E.preview(s,base);if(Object.keys(v.errors).length)continue;
  const available=k=>['',...Object.keys(E.places).filter(id=>!v.routes[k][id])];
  for(const bus of available('bus'))for(const boat of available('boat')){
   const p={...base,bus,boat},t=E.step(s,p),h=t.history.at(-1);
   let score=h.saved*10;
   if(kind>=2)score+=-h.lost*18+Number(h.power)*16-Number(Boolean(work))*3;
   if(kind===4){
    // Only the two public forecasts are used. Keep space for the next rise.
    const next=E.forecast(s)[1]||0;
    const nextRiver=Math.max(0,h.water+next-2);
    score-=Math.max(0,nextRiver-(v.wall?7:5))*2+Math.max(0,h.basin-2)*2;
    if(nextRiver>=4)score-=E.ready(t,'school')*.2;
    if(t.stock===0&&s.round<s.rounds-1)score-=2;
   }
   candidates.push({p,score});
  }
 }
 assert.ok(candidates.length);
 if(!kind)return candidates.map(c=>c.p);
 const best=Math.max(...candidates.map(c=>c.score));
 return candidates.filter(c=>c.score===best).map(c=>c.p);
}
const results=[];
for(const rounds of [6,10])for(let policy=0;policy<names.length;policy++){
 const cache=new Map(),variation=new Set();
 let saved=0,pass=0,all=0,perfect=0,outages=0;
 for(let i=1;i<=perPolicy;i++){
  const rng=seeded((i*2654435761+rounds)>>>0);
  let s=E.create(rounds);
  while(!s.done){
   const key=[s.round,s.water,s.basin,+s.power,s.stock,+s.road,+s.wall,+s.busy,...Object.values(s.people)].join();
   if(!cache.has(key))cache.set(key,options(s,policy));
   const p=choose(cache.get(key),rng);
   s=E.step(s,p);
   assert.equal(s.saved+s.lost+Object.values(s.people).reduce((a,b)=>a+b),40);
   assert.ok(s.stock>=0&&s.water>=0&&s.basin>=0&&s.basin<=4);
   assert.ok(Object.values(s.people).every(n=>n>=0&&n%2===0));
  }
  assert.deepEqual(E.retry(s,rounds+1),s);
  variation.add(s.history.map(h=>[h.plan.bus,h.plan.boat,h.plan.gate,h.plan.work].join('-')).join(';'));
  saved+=s.saved;outages+=s.outages;
  pass+=Number(s.saved>=32);all+=Number(s.saved===40);perfect+=Number(s.saved===40&&!s.outages);
 }
 results.push({rounds,policy:names[policy],runs:perPolicy,distinctPlans:variation.size,meanSaved:saved/perPolicy,
  meanOutages:outages/perPolicy,pass,all,perfect});
}
console.log(JSON.stringify(results,null,2));
