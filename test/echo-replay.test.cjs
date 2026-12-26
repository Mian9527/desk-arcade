'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/echo/engine.js'),Net=require('../release/public/echo/net.js');

function match(wire){
 const g=E.make(82,1,[],4),records=Array.from({length:6},()=>[]);
 while(g.phase!=='end'){
  E.step(g);
  if(g.phase==='prep'||g.phase==='rewind'&&g.countdown!==E.GAP)continue;
  const s=g.phase==='rewind'?g.lastRound:E.view(g);
  if(s.frame%2===0||s.events.some(e=>e.points&&e.t===s.tick))
   records[s.loop-1].push(wire?Net.unpack(Net.pack(s)):s);
 }
 return records;
}
for(const wire of [false,true])test((wire?'联机':'单人')+' 同秒双轨独立采样、反复拖动不改成绩',()=>{
 const records=match(wire),before=JSON.stringify(records);
 const me=wire?2:0,events=Net.momentsFor(records,me);
 const m=events.find(e=>e.paired);
 assert.ok(m);
 assert.equal(events.reduce((n,e)=>n+e.points,0),records[5].at(-1).players[me].score);
 assert.match(m.desc,/击倒对手|打散分身/);
 assert.equal(m.src,4*m.clone+me);
 const old=new Net.Blend(),now=new Net.Blend();
 for(const frame of [31,180.5,m.frame,300,0,31]){
  const a=Net.sample(records[m.clone-1],frame,old),b=Net.sample(records[m.round],frame,now);
  assert.equal(a.loop,m.clone);assert.equal(b.loop,m.round+1);
  assert.notEqual(a.bodies,b.bodies);
  assert.ok(Math.abs(a.frame-frame)<=2&&Math.abs(b.frame-frame)<=2);
 }
 assert.equal(JSON.stringify(records),before);
});
test('缺失来源、错轮、错位、断档和非分身得分不提供对照',()=>{
 const records=match(true),m=Net.momentsFor(records,0).find(e=>e.paired);
 assert.ok(m);
 const src=records[m.clone-1];
 for(const tape of [[],records[m.round],src.slice(30),src.filter(s=>s.frame<60||s.frame>90),
  src.map(s=>({...s,bodies:s.bodies.filter(a=>a.id!==0)})),
  src.map(s=>({...s,bodies:s.bodies.map(a=>({...a,x:a.x+1}))}))]){
  const bad=records.with(m.clone-1,tape);
  assert.equal(Net.canPair(bad,m,0),false);
 }
 assert.equal(Net.canPair(records,m,1),false);
 assert.equal(Net.canPair(records,{...m,src:0},0),false);
 assert.ok(Net.momentsFor(records,0).every(e=>e.clone||!e.paired));
});
