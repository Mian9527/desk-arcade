
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/echo/engine.js');
const step=(g,n)=>{for(let k=0;k<n;k++)E.step(g)};
const cr=(n=2,map=0,seed=102)=>E.make(seed,map,['青','红','黄','紫'].slice(0,n),n,1);
function free(g,v,r){
 assert.ok(Math.abs(v.x)+r<E.W&&Math.abs(v.z)+r<E.H);
 for(const b of g.tr.walls){
  const near={x:E.clamp(v.x,b.l,b.u),z:E.clamp(v.z,b.f,b.k)};
  assert.ok(E.sq(v,near)>=r*r,`overlap ${JSON.stringify(v)} in map ${g.map}`);
 }
 assert.ok(g.players.every(p=>E.sq(p.base,v)>2.5**2));
 assert.ok(g.tr.nav.some(q=>E.clear(g.tr,v,q,E.R)));
}
test('seeds vary core positions and spawn timers, keeping all rooms in sync',()=>{
 const pos=new Set(),opens=new Set();
 for(let i=11;i<=42;i++){
  const g=cr(4,0,908629*i),b=cr(4,0,908629*i);
  pos.add(g.core.x+'/'+g.core.z);opens.add(g.core.open);
  assert.deepEqual(b.core,g.core);
 }
 assert.ok(pos.size>15,`only ${pos.size} distinct first positions`);
 assert.ok(opens.size>=8);
});
test('three accessible non-overlapping capture zones and spaced unique pickups on every layout',()=>{
 const found=new Set();
 for(const n of [2,3,4])for(let map=0;map<3;map++)for(let i=0;i<80;i++){
  const g=cr(n,map,679124+912734*i);
  assert.equal(g.plan.cores.length,3);assert.equal(g.plan.drops.length,n===4?3:2);
  let last=-100;
  for(const [j,v] of g.plan.cores.entries()){
   free(g,v,1.31);assert.ok(v.open>=last+12&&v.until-v.open>=38);last=v.until;
   if(j)assert.ok(E.sq(v,g.plan.cores[j-1])>=3.2**2);
  }
  const types=new Set();
  for(const [k,v] of g.plan.drops.entries()){
   free(g,v,.64);assert.ok(v.at>0&&v.at<246&&v.until<=300&&v.until-v.at>=52);
   assert.ok(g.plan.cores.every(c=>E.sq(v,c)>2.28**2));
   assert.ok(g.plan.drops.slice(0,k).every(c=>E.sq(v,c)>2.6**2));
   assert.ok(E.items[v.kind]&&!types.has(v.kind));types.add(v.kind);found.add(v.kind);
  }
  assert.equal(E.view(g).plan,undefined);
 }
 assert.equal(found.size,E.items.length);
});
function battle(kind){
 const g=cr();step(g,E.PREP);g.plan.drops=[];g.drops=[];
 const [a,b]=g.players;Object.assign(a.actor,{x:0,z:0});Object.assign(b.actor,{x:5,z:0});
 for(const p of g.players)E.input(g,p.id,{x:0,z:0,manual:true,angle:Math.PI/2});
 g.drops=[{id:1,x:0,z:0,kind:E.items.findIndex(v=>v.id===kind),at:0,until:100}];
 return g;
}
test('a pickup belongs to the nearest original only, even when a clone stands in it',()=>{
 const g=cr();step(g,E.PREP+E.LENGTH+E.GAP);g.plan.drops=[];
 const [a,b]=g.players;
 for(const f of a.tapes[0]){f.x=0;f.z=0;f.shot=false}
 g.drops=[{id:9,kind:0,x:0,z:0,at:0,until:40}];E.step(g);assert.equal(g.drops.length,1);
 Object.assign(a.actor,{x:.52,z:0});Object.assign(b.actor,{x:.11,z:0});E.step(g);
 const s=E.view(g);assert.equal(s.drops.length,0);
 const taken=s.events.filter(v=>v.type==='pickup');assert.equal(taken.length,1);assert.equal(taken[0].owner,1);
 E.step(g);assert.equal(E.view(g).events.filter(v=>v.type==='pickup').length,1);
});
test('pickup effects are temporary, capped and cannot be forged by a control message',()=>{
 for(const item of E.items){
  const g=battle(item.id),p=g.players[0];p.actor.hp=53;p.cd=29;
  if(item.id==='pulse')g.bullets.push({id:1000,owner:1,src:1,x:2,z:0,vx:-23,vz:0,power:10,gun:0,left:20});
  E.step(g);
  const v=E.view(g).players[0];
  assert.equal(g.drops.length,0);assert.equal(p.score,0);
  if(item.id==='heal')assert.equal(v.hp,89);
  if(item.id==='guard')assert.equal(v.guard,36);
  if(item.id==='speed'){assert.ok(v.speed>0);assert.equal(v.cd,0)}
  if(item.id==='rapid'){assert.ok(v.rapid>0);assert.ok(p.ready<E.guns[p.gun].delay)}
  if(item.id==='pulse'){assert.equal(g.bullets.filter(v=>v.id===1000).length,0);assert.ok(p.actor.shield>0)}
  step(g,113);assert.equal(E.view(g).players[0].speed,0);assert.equal(E.view(g).players[0].rapid,0);
  step(g,E.LENGTH-g.frame);const reset=E.view(g).players[0];assert.equal(reset.guard,0);assert.equal(reset.hp,100);
  E.input(g,0,{x:0,z:0,guard:1000,rapid:999,speed:999,kind:1});assert.equal(E.view(g).players[0].guard,0);
 }
});
test('armor intercepts actual hits first, surplus healing grants limited armor',()=>{
 const g=battle('guard'),p=g.players[0];
 E.input(g,1,{x:0,z:0,manual:true,angle:Math.PI,gun:2});E.step(g);
 assert.equal(E.view(g).players[0].guard,5);assert.equal(p.actor.hp,100);
 const h=battle('heal');E.step(h);assert.equal(E.view(h).players[0].guard,18);
});
test('expired pickup cannot be consumed and a new round has an independent plan',()=>{
 const g=battle('speed');g.drops[0].until=0;const plan=g.plan;
 E.step(g);assert.deepEqual(g.drops,[]);assert.equal(E.view(g).players[0].speed,0);
 step(g,299);assert.notDeepEqual(g.plan.cores,plan.cores);
});

test('first point moves beyond the central capture circle across games, including four seats',()=>{
 for(let map=0;map<3;map++)for(const n of [2,3,4]){
  let center=0;
  for(let i=1;i<=120;i++){
   const g=cr(n,map,915147*i+117);
   if(Math.hypot(g.core.x,g.core.z)<1.31)center++;
  }
  assert.ok(center<=54,`map ${map}, ${n} players, ${center}/120 still reachable by camping center`);
 }
});
test('in a three-seat arena the lone upper base does not get most nearby supplies',()=>{
 for(let map=0;map<E.maps.length;map++){
  const wins=[0,0,0],memo=new Map();
  for(let i=1;i<=270;i++){
   const g=cr(3,map,Math.imul(2654435761,i)>>>0),tr=g.tr;
   for(const v of g.plan.drops){
    const key=v.x+','+v.z;
    if(!memo.has(key)){
     const d=g.players.map(({base})=>{
      if(E.clear(tr,base,v,E.R))return Math.sqrt(E.sq(base,v));
      let best=Infinity;
      for(const [i,a] of tr.nav.entries())if(E.clear(tr,base,a,E.R))
       for(const [j,b] of tr.nav.entries())if(E.clear(tr,b,v,E.R))
        best=Math.min(best,Math.sqrt(E.sq(base,a))+tr.cost[i][j]+Math.sqrt(E.sq(v,b)));
      return best;
     });
     memo.set(key,d);
    }
    const dist=memo.get(key),best=Math.min(...dist);
    const tied=dist.filter(n=>Math.abs(n-best)<1e-6).length;
    dist.forEach((n,k)=>{if(Math.abs(n-best)<1e-6)wins[k]+=1/tied});
   }
  }
  for(const n of wins)assert.ok(n>540*.25&&n<540*.41,`map ${map} nearest: ${wins}`);
 }
});
test('movement and fire buffs affect the recording but are never applied twice by replay',()=>{
 for(const id of ['speed','rapid']){
  const g=battle(id),p=g.players[0];
  E.step(g);E.input(g,0,{x:0,z:-1,gun:0,manual:true,angle:0});
  step(g,12);const dist=Math.abs(p.actor.z),shots=p.tape.filter(a=>a.shot).length;
  assert.equal(shots,id==='speed'?2:4);
  assert.ok(Math.abs(dist-6.24/E.HZ*12*(id==='speed'?1.32:1))<.001);
  step(g,287+E.GAP);g.plan.drops=[];
  E.input(g,1,{x:0,z:0,manual:true,angle:0});
  for(let k=0;k<13;k++){
   E.step(g);const e=g.bodies.find(a=>a.id===4),f=p.tapes[0][k];
   assert.equal(e.z,f.z);assert.equal(e.shot,f.shot);
   assert.equal(p.speed,0);assert.equal(p.rapid,0);
  }
 }
});
