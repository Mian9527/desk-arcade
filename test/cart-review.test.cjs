'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../release/public/cart/engine.js');
const review=require('../release/public/cart/review.js');

test('unfinished second lap retains only complete comparisons and actual drift releases',()=>{
 const tr=C.course(1),r=review(tr,0);
 const c={rank:3,x:0,v:30,dir:0};
 for(let i=0;i<tr.L+210;i++){
  c.s=i;
  const second=i>=tr.L;
  c.x=second?2:-2;
  c.v=second?20:30;
  const time=second?tr.L/30+(i-tr.L)/20:i/30;
  r.observe({cars:[c],events:[],time});
  if(i===25||i===65)r.release({...c,dir:1},time);
  if(i===35)r.release(c,time);
 }
 const rows=r.rows();
 assert.equal(rows.length,1);
 const [{laps:[a,b],loss,end}]=rows;
 assert.deepEqual(a.times,[25/30,65/30]);assert.deepEqual(b.times,[]);
 assert.equal(a.line[30],-2);assert.equal(b.line[30],2);
 assert.equal(a.speed,108);assert.equal(b.speed,72);
 assert.ok(Math.abs(loss-end/60)<.01);
});

test('same station split, fork exclusion, personal events and incomplete sectors',()=>{
 const tr=C.course(0),r=review(tr,0),L=tr.L;
 const sample=(s,time,events=[],rank=5)=>r.observe({time,events,cars:[{s,v:30,x:1,rank}]});
 sample(-1,0);sample(1,.1);sample(99,5);sample(101,5.1);
 sample(L-1,60);sample(L+1,60.1);
 sample(L+100,66.05,[],4);
 assert.ok(Math.abs(r.delta-1)<1e-6);
 assert.equal(r.gain,1);
 assert.equal(r.rows().length,0);
 const events=['rock','cut','hit','shock'].map((type,id)=>({type,id:id+1,car:id===3?1:0,s:L+151,t:68}));
 sample(L+151,68,events);sample(L+170,69,events);
 assert.equal(r.delta,null);
 assert.deepEqual(r.counts[1],{hits:1,cuts:1});
 sample(L+270,74);
 assert.ok(Number.isFinite(r.delta));
 assert.equal(r.rows().length,1);
 assert.equal(r.rows()[0].end,tr.gates[0].start);
});
test('fresh runs, three maps, full finish from local steps and network views',()=>{
 for(let map=0;map<3;map++){
  const g=C.make(82,map,['我'],0),r=review(g.tr,0),net=review(g.tr,0);
  assert.equal(r.delta,null);assert.deepEqual(r.rows(),[]);
  while(g.phase!=='end'){
   C.step(g);r.observe(g);
   if(g.tick%2===0||g.phase==='end')net.observe(C.view(g));
  }
  assert.ok(g.cars[0].finish);
  for(const log of [r,net]){
   const rows=log.rows();
   assert.ok(rows.length>=5);
   assert.ok(rows.some(a=>a.end===g.tr.L));
   assert.ok(rows.every((a,i)=>!g.tr.gates.some(b=>a.start<b.end&&a.end>b.start)&&(!i||rows[i-1].loss>=a.loss)));
   assert.ok(rows.every(a=>a.laps.every(l=>l.line.length>5&&l.speed>0)));
   assert.ok(Math.abs(log.delta-r.delta)<.01);
  }
 }
});
