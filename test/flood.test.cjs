'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/flood/engine.js');
const L=require('../release/public/flood/lesson.js');
test('两种时限，40 人，近两轮预报可用',()=>{
 for(const rounds of [6,10]){
  const s=E.create(rounds);
  assert.equal(s.rounds,rounds);
  assert.equal(Object.values(s.people).reduce((a,b)=>a+b),40);
  assert.equal(E.forecast(s).length,2);
  assert.equal(s.round,1);
 }
});
const run=(s,p={})=>E.step(s,{...E.blank(),...p});
test('教学亮框始终指向可行操作，完成三轮后交还指挥权',()=>{
 let s=E.create(6);
 for(let i=1;i<=3;i++){
  let unit='bus',p=E.blank();
  for(let clicks=0;clicks<12;clicks++){
   const prompt=L.next(i,p,unit);
   if(prompt.focus==='#commit')break;
   if(prompt.job!==unit){
    unit=prompt.job;assert.equal(prompt.focus,'[data-unit='+unit+']');
   }else{
    p[unit]=L.rounds[i-1].target[unit];
    assert.deepEqual(E.preview(s,p).errors,{});
    assert.equal(prompt.focus,'[data-option="'+p[unit]+'"]');
   }
  }
  assert.equal(L.next(i,p,unit).focus,'#commit');
  s=E.step(s,p);
  assert.equal(s.saved,i*12);
  assert.equal(s.outages+s.lost,0);
 }
 assert.equal(L.next(4,E.blank(),'bus'),null);
 assert.equal(E.grade(run(run(run(s,{boat:'dock'}),{gate:2,work:'pump'}),{gate:1})),'完美救援');
});
test('试错后仍然能找到应更改的指令',()=>{
 const p={...E.blank(),bus:'school',boat:'dock',work:'pump'};
 assert.equal(L.next(1,p,'work').focus,'[data-option="pump"]');
 assert.equal(L.next(1,{...p,work:'',gate:2},'gate').focus,'[data-option="0"]');
});
test('教学第 2 轮用同一套规则比较开闸量，预演不改动原局',()=>{
 const s=run(E.create(),L.rounds[0].target);
 const original=JSON.stringify(s);
 const choices=L.build(s).cases;
 assert.deepEqual(choices.map(({h})=>[h.water,h.basin,h.power,h.saved,h.lost]),[
  [6,0,false,12,4],[5,1,true,12,0],[4,2,true,4,0]
 ]);
 assert.equal(choices[2].plan.bus,'');
 assert.deepEqual(choices[0].h.missing,{dock:2,hospital:2});
 assert.match(L.risk(s,choices[0].plan),/老码头.*医院/);
 assert.equal(L.risk(s,choices[1].plan),'');
 const t=run(s,choices[0].plan);
 assert.match(L.build(t).recap,/医院停电/);
 assert.equal(L.build(t).cases.some(c=>c.plan.work==='pump'),false);
 assert.equal(JSON.stringify(s),original);
});
test('自由改派后教学仍按实际局势推演，各种示范方案都能应用',()=>{
 let paths=0;
 const walk=s=>{
  if(s.done){paths++;return}
  const lesson=L.build(s);
  assert.ok(lesson.cases.length>=1);
  for(const sample of lesson.cases){
   const next=E.step(s,sample.plan);
   assert.deepEqual(next.history.at(-1),sample.h);
   assert.equal(next.saved+next.lost+Object.values(next.people).reduce((a,b)=>a+b),40);
   if(s.round<=3)assert.ok(L.next(s.round,sample.plan,'boat',lesson.recommended.plan));
   walk(next);
  }
 };
 walk(E.create());
 assert.ok(paths>100);
 let t=E.create();
 for(let i=0;i<6;i++){
  const c=L.build(t);
  if(i<3)assert.deepEqual(c.recommended.plan,L.rounds[i].target);
  t=E.step(t,c.recommended.plan);
 }
 assert.equal(E.grade(t),'完美救援');
});
test('开东闸改变东圩通行权，校车不得穿水',()=>{
 const s=E.create(),p={...E.blank(),gate:2,boat:'farm'};
 assert.equal(E.preview(s,p).routes.boat.farm,'');
 assert.throws(()=>run(s,{...p,bus:'farm'}));
 assert.throws(()=>run(s,{boat:'farm'}));
 const t=run(s,p);
 assert.deepEqual([t.water,t.basin,t.saved,s.saved],[1,2,4,0]);
});
test('工程、断电、抢修和蓄洪上限',()=>{
 const s=E.create(10);
 assert.throws(()=>run(s,{bus:'hospital'}));
 assert.equal(run(s,{work:'road',bus:'hospital'}).saved,8);
 const t=run(run(run(s)));
 assert.equal(t.power,false);
 assert.throws(()=>run(t,{work:'pump'}));
 assert.equal(run(t,{work:'power'}).power,true);
 assert.throws(()=>run({...s,basin:4},{gate:2}));
 assert.throws(()=>run({...s,stock:0},{work:'wall'}));
 assert.throws(()=>run(s,{work:'x'}));
 assert.throws(()=>run(s,{gate:-1}));
});
test('演算不改原局，断电与漫堤失联，耗尽轮次后封盘',()=>{
 let s=E.create();
 const copy=JSON.stringify(s);
 E.preview(s,{...E.blank(),gate:2});
 assert.equal(JSON.stringify(s),copy);
 for(let i=0;i<6;i++)s=run(s);
 assert.ok(s.done&&s.lost>0&&s.outages>0);
 assert.equal(E.grade(s),'救援未完成');
 assert.throws(()=>run(s));
 assert.deepEqual(E.retry(s,1),E.create());
 assert.equal(E.retry(s,4).round,4);
 assert.equal(E.grade({...s,saved:32}),'救援达标');
 assert.equal(E.grade({...s,saved:40}),'优秀救援');
});
for(const rounds of [6,10])test(rounds+' 轮可完美救援，逐轮序列化恢复',()=>{
 const plans=rounds===6?[
  {bus:'school',boat:'dock'},{gate:1,bus:'farm',boat:'dock'},
  {gate:2,boat:'farm',work:'road',bus:'hospital'},{boat:'dock'},
  {gate:2,work:'pump'},{gate:1}
 ]:[
  {bus:'school',boat:'dock'},{gate:1,boat:'dock'},{gate:1,bus:'farm',work:'pump'},
  {gate:2},{work:'road',bus:'hospital'},{gate:1,boat:'dock'},{gate:2},{gate:2,work:'pump',boat:'farm'},{gate:1},{gate:1}
 ];
 let s=E.create(rounds);
 for(const p of plans){
  s=run(s,p);
  assert.deepEqual(E.retry(JSON.parse(JSON.stringify(s)),s.history.length+1),s);
 }
 assert.equal(E.grade(s),'完美救援');
 assert.equal(s.saved,40);
});
test('标准救援两批居民在高地等候，集结前既不能上车也不会失联',()=>{
 let s=E.create(10);
 assert.equal(E.ready(s,'farm'),8);
 s=run(s,{bus:'farm',boat:'dock'});
 s=run(s,{boat:'dock'});
 assert.equal(E.ready(s,'farm'),0);
 assert.match(E.preview(s,E.blank()).routes.boat.dock,/第 6 轮集结/);
 assert.throws(()=>run(s,{boat:'dock'}));
 while(s.round<6)s=run(s);
 assert.equal(E.ready(s,'dock'),4);
 assert.equal(E.ready(s,'farm'),0);
 s=run(s,{boat:'dock'});
 assert.equal(s.people.dock,0);
 s=run(s);
 assert.equal(E.ready(s,'farm'),4);
 assert.equal(s.saved+s.lost+Object.values(s.people).reduce((a,b)=>a+b),40);
});
