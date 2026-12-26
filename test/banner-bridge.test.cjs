'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('../release/public/banner/rules.js'),AI=require('../release/banner-ai.cjs');
const {BannerRooms}=require('../release/banner-room.cjs');
const start=()=>R.bridgeBattle('领主');
const end=g=>R.play(g,g.turn,{kind:'end'});
test('守桥 · 第二轮挂旗，第三轮绕开堵桥部队，仅增援一次，完整六轮后胜利',()=>{
 const g=start();
 assert.equal(g.owner[30],0);
 assert.equal(g.bridge.stage,'north');
 end(g);end(g);
 assert.equal(g.bridge.stage,'warning');
 g.units[1].pos=84;
 const n=g.units.length;
 end(g);end(g);
 assert.equal(g.bridge.stage,'south');
 assert.equal(g.units.length,n+3);
 assert.equal(R.unitAt(g,84).side,0);
 assert.equal(new Set(g.units.map(u=>u.pos)).size,n+3);
 assert.ok(g.units.slice(n).every(u=>u.side===1&&u.pos%13>=6&&R.dist(g,u.pos,84)<=2));
 assert.ok(g.bridge.arrivals.every(p=>p%g.w>g.bridge.south%g.w),'堵桥后援军须在东岸落脚');
 while(g.ply<12)end(g);
 assert.equal(g.phase,'play');
 assert.equal(g.turn,1);
 end(g);
 assert.deepEqual([g.round,g.ply,g.phase,g.winner,g.bridge.grade,g.units.length],[6,12,'end',0,'S',n+3]);
 assert.throws(()=>end(g));
});
test('守桥 · 预警的南桥空置时突骑上桥，后队从东岸跟进，不空降河心圣坛',()=>{
 const g=start();
 for(let i=0;i<4;i++)end(g);
 const [rider,...column]=g.bridge.arrivals;
 assert.equal(rider,g.bridge.south);
 assert.equal(R.unitAt(g,rider).type,'rider');
 assert.ok(column.every(p=>p%g.w>rider%g.w&&R.dist(g,p,rider)<=2));
});
test('守桥 · 先夺敌城并击破敌帅也不能提前获胜，南桥援军仍会入场',()=>{
 const g=start();
 g.units=g.units.filter(u=>u.side===0);
 const marshal=g.units.find(u=>u.type==='marshal');
 marshal.pos=62;
 R.play(g,0,{id:marshal.id,kind:'take',to:63,target:63});
 assert.equal(g.phase,'play');
 assert.equal(g.owner[63],0);
 for(let i=0;i<4;i++)end(g);
 assert.deepEqual(g.units.filter(u=>u.side===1).map(u=>u.type),['rider','guard','bow']);
 assert.equal(g.phase,'play');
});
test('守桥 · 失村再夺回也只得 A，敌军最后行动突入主城立即失败',()=>{
 const g=start();
 const guard=g.units.find(u=>u.side===1&&u.type==='guard');
 guard.pos=31;end(g);
 R.play(g,1,{id:guard.id,kind:'take',to:30,target:30});
 assert.equal(g.bridge.saved,false);
 guard.pos=31;end(g);
 R.play(g,0,{id:2,kind:'take',to:30,target:30});
 while(g.ply<12)end(g);
 const loss=structuredClone(g);
 end(g);
 assert.equal(g.bridge.grade,'A');
 loss.units.find(u=>u.id===guard.id).pos=66;
 R.play(loss,1,{id:guard.id,kind:'wait',to:53,target:53});
 assert.deepEqual([loss.phase,loss.winner,loss.bridge.grade],['end',1,'败北']);
});
test('守桥 · 单人固定设置、重开，房间与普通单人不受影响',()=>{
 const rooms=new BannerRooms(),ws={readyState:1,send(){}};
 try{
  const opts={campaign:'bridge',map:6,gold:1200,mode:'teams'};
  rooms.message(ws,{op:'solo',...opts});
  const r=ws.banner;
  assert.deepEqual(r.game,start());
  rooms.message(ws,{op:'cmd',cmd:{kind:'resign'},rev:r.rev});
  rooms.message(ws,{op:'again'});
  assert.deepEqual(r.game,start());
  rooms.message(ws,{op:'leave'});
  rooms.message(ws,{op:'solo',map:6});
  assert.equal(ws.banner.game.bridge,undefined);
  assert.equal(ws.banner.game.map,6);
  rooms.message(ws,{op:'leave'});
  rooms.message(ws,{op:'create',name:'甲',...opts});
  rooms.message({readyState:1,send(){}},{op:'join',name:'乙',code:ws.banner.code});
  rooms.message(ws,{op:'start'});
  assert.equal(ws.banner.game.bridge,undefined);
  assert.equal(ws.banner.game.map,6);
 }finally{rooms.close()}
});

// Each order is [unit, destination, optional attack target]. Play every enemy
// command through the room AI, including the last counterattack of round six.
for(const [route,grade,orders] of [
 ['北桥前压','S',[
  [[1,53],[4,31,33],[2,30],[3,43]],
  [[2,30,31],[3,17,18]],
  [[1,53,40],[2,30,31],[3,55,56]],
  [[1,53,40],[2,40,41]],
  [[1,53,52]],
  [[1,53,54]]
 ]],
 ['主城固守','A',[
  [[1,53],[2,79],[3,66]],
  [[4,54,56],[2,55,56],[3,79]],
  [[1,53,40],[4,54,40],[3,40,41],[2,55,56]],
  [[1,53,66],[4,79,67],[3,54,67]],
  [[1,53,66],[4,66,52]],
  [[1,53,54],[4,66,40]]
 ]],
 ['放空城门','败北',[[],[]]]
])test('守桥 · 实战 '+route,()=>{
 const g=start();
 for(const round of orders){
  for(const [id,to,target] of round)
   R.play(g,0,{id,to,target:target??to,kind:target==null?'wait':'attack'});
  end(g);
  for(let i=0;i<=R.MAX&&g.turn===1&&g.phase==='play';i++)R.play(g,1,AI.choose(g));
  assert.ok(g.turn===0||g.phase==='end');
 }
 assert.deepEqual([g.phase,g.bridge.grade,g.round],['end',grade,orders.length]);
});
