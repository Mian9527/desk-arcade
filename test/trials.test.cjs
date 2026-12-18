'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/dungeon/engine.js'),D=require('../release/public/dungeon/data.js');
const start=(w='fire',seed=427)=>{
 const g=E.init(seed);E.begin(g,w);return g;
};
function tick(g,n,input={}){
 for(let i=0;i<n;i++){g.events.length=0;E.step(g,input)}
}
function target(id){
 const g=start(id);
 g.mobs=[{kind:'slime',x:577,y:307,r:17,birth:0,hp:5000,max:5000,attack:0,speed:0,cd:100,ice:0,id:123,vx:0,vy:0,hit:0,spin:0}];
 g.nextSpawn=100;g.hazard=100;g.cool.attack=100;g.gear={};return g;
}
test('six different charged abilities, no empty casts, one cost, checkpoints restore a live effect',()=>{
 const ids=new Set();
 for(const w of D.arms){
  const g=target(w.id);ids.add(E.art(g).name);
  g.energy=9;tick(g,2,{cast:true});assert.equal(g.casts,0);
  g.energy=100;tick(g,1,{cast:true});assert.equal(g.casts,1);assert.equal(g.energy,0);
  if(w.group==='法术')assert.ok(g.mobs[0].ice>1);
  if(w.group==='召唤')assert.equal(E.escorts(g).length,4);
  if(w.group==='机关')assert.equal(g.fields.filter(f=>f.kind==='turret').length,3);
  if(w.group==='音律')assert.ok(g.mobs[0].hp<5000);
  if(w.group==='近战')assert.ok(g.effects.filter(e=>e.kind==='slash').length>=2);
  if(w.group==='远程')assert.ok(g.shots.some(s=>s.kind==='comet'));
  const other=E.restore(E.save(g));assert.ok(other);
  tick(g,280,{cast:true});tick(other,280,{cast:true});
  assert.equal(E.save(g),E.save(other));
  assert.ok(g.damage>100,w.id);assert.equal(g.casts,1);assert.equal(g.ult,null);
 }
 assert.equal(ids.size,6);
 const g=start();g.energy=100;tick(g,1,{cast:true});assert.equal(g.casts,0);assert.equal(g.energy,100);
});
test('whirlwind stops nearby hazards while frost clears the whole screen',()=>{
 for(const w of ['fire','sword','cross']){
  const g=target(w);g.energy=100;
  g.shots=[100,460].map(x=>({x,y:300,vx:0,vy:0,hostile:true,kind:'danger',r:8,time:3,damage:5}));
  tick(g,1,{cast:true});
  assert.equal(g.shots.filter(s=>s.hostile).length,w==='fire'?0:w==='sword'?1:2);
 }
});
function enterTrial(id,bonus='speed',area='bridge'){
 const g=start();
 g.phase='route';g.choices=[{area,bonus,trial:id}];E.choose(g,0);
 if(bonus==='skill'){
   assert.equal(g.phase,'skill');
   const h=E.restore(E.save(g));assert.ok(h);E.choose(h,0);Object.assign(g,h);
 }
 assert.equal(g.trial.id,id);
 g.p.ifr=100;g.cool.attack=100;return g;
}
test('three optional quests including a route bonus draft persist, pay once, and fit narrow boards',()=>{
 for(const kind of Object.keys(D.trials)){
  let g=enterTrial(kind,'skill');
  const before=[g.power,g.haste,g.p.max];
  g.p.hp=48;
  for(let i=0;i<440&&!g.trial.done;i++){
   const t=g.trial;
   for(const pos of t.points){
    assert.ok(pos.x>=50&&pos.x<=950&&pos.y>g.limit[0]&&pos.y<g.limit[1]);
   }
   const pt=t.points.find(x=>!x.lit);
   const v={x:pt.x-g.p.x,y:pt.y-g.p.y};
   if(i===42)g=E.restore(E.save(g));
   tick(g,1,Math.hypot(v.x,v.y)>4?v:{});
  }
  assert.ok(g.trial.done,kind);assert.deepEqual(g.completed,[kind]);
  tick(g,25);assert.deepEqual(g.completed,[kind]);
  if(kind==='lantern')assert.equal(g.power,before[0]+.15);
  if(kind==='chase')assert.equal(g.haste,before[1]+.12);
  if(kind==='guard'){assert.equal(g.p.max,before[2]+20);assert.equal(g.p.hp,78)}
 }
});
test('missing the trial never blocks progress and each branch has a different optional goal',()=>{
 for(let i=1;i<65;i++){
  let g=start('lamp',i*10623);const seen=[];
  for(let floor=1;floor<=4;floor++){
   g.floorKills=g.target;g.spawned=g.target;g.mobs=[];g.p.xp=0;
   tick(g,1);assert.equal(g.phase,'chest');
   if(g.trial)assert.ok(g.trial.missed);
   E.choose(g,-1);assert.equal(g.phase,'route');
   if(floor===4)break;
   const index=g.choices.findIndex(route=>route.trial);
   assert.equal(g.choices.filter(o=>o.trial).length,1);
   seen.push(g.choices[index].trial);E.choose(g,index);
   if(g.phase==='skill')E.choose(g,0);
   g=E.restore(E.save(g));assert.ok(g);assert.equal(g.trial.id,seen.at(-1));
  }
  assert.equal(new Set(seen).size,3);assert.equal(g.completed.length,0);
 }
});
