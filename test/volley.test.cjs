'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const V=require('../release/public/volley/engine.js');
const pass={pass:true},hit={attack:true};
function until(g,condition,controls=()=>[],limit=600){
 for(let i=0;i<limit;i++){
  if(condition(g))return;
  V.tick(g,controls(g));
 }
 assert.ok(condition(g),'timeout at '+[g.phase,g.ball.kind,g.score,g.hits].join('/'));
}
test('独立资源与街机厅接入',()=>{
 const dir=path.join(__dirname,'../release/public/volley');
 const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
 const cover=fs.readFileSync(path.join(dir,'cover.svg'),'utf8');
 assert.match(html,/<title>沙滩排球<\/title>/);
 assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
 assert.match(html,/href="\/"/);
 assert.doesNotMatch(html,/https?:|\son\w+=|<script(?! defer src=)/);
 assert.match(cover,/viewBox="0 0 800 600"/);
 assert.doesNotMatch(cover,/<text|<image|<script/);
 for(const name of fs.readdirSync(dir))assert.match(name,/^[a-z]+\.(html|js|css|svg)$/);
});
test('发球手动触发，绿区强发加速，准星不越界',()=>{
 const g=V.start('quick',null,2);
 for(let i=0;i<90;i++)V.tick(g,[{x:1,y:-1}]);
 assert.equal(g.phase,'serve');
 assert.deepEqual(g.aim[0],{x:967,y:51.25});
 assert.ok(V.power(g)>.76);
 V.tick(g,[hit]);
 assert.ok(g.ball.quality);
 const h=V.start();
 V.tick(h,[{pass:true,aim:{x:-1,y:999}}]);
 assert.deepEqual(h.ball.to,{x:608,y:371});
 assert.ok(g.ball.duration<h.ball.duration);
 const p=V.start();V.tick(p,[hit]);
 assert.ok(p.ball.duration>g.ball.duration);
});
test('看站位发球，首球强发打空角得分，换位后同一落点可防',()=>{
 const g=V.start('quick',null,3);
 for(let i=0;i<2;i++){
  until(g,g=>g.phase==='serve'&&g.age>=.78);
  V.tick(g,[{attack:true,aim:{x:967,y:29}}]);
  until(g,g=>g.phase==='point'||g.hits>1);
  if(!i)assert.equal(g.reason,'发球得分');
  else assert.equal(g.ball.kind,'pass');
 }
});
test('接球方无人出手即失分，按住动作键不会误发下一分',()=>{
 const g=V.start('duo');
 until(g,g=>g.phase==='point',()=>[pass]);
 assert.deepEqual(g.score,[1,0]);assert.equal(g.reason,'发球得分');
 until(g,g=>g.phase==='serve',()=>[pass]);
 V.tick(g,[pass]);assert.equal(g.phase,'serve');
 V.tick(g);V.tick(g,[pass]);assert.equal(g.phase,'live');
});
test('切人后由离落点最近的搭档补位，下一触交回本人',()=>{
 const g=V.start('duo');
 V.tick(g,[pass,{swap:true}]);
 assert.equal(g.selected[1],1);
 until(g,g=>g.ball.kind==='pass');
 assert.equal(g.ball.id,1);assert.equal(g.ball.side,1);
 until(g,g=>g.phase==='point');
 assert.equal(g.reason,'配合失误');assert.equal(g.server,0);
});
test('垫、托、三触扣球或轻吊，选择改变落点与球速',()=>{
 const g=V.start('duo',null,4);
 until(g,g=>g.ball.kind==='set',()=>[pass,pass]);
 assert.equal(g.ball.id,0);
 const h=structuredClone(g);
 until(g,g=>g.ball.kind==='smash',()=>[pass,hit]);
 until(h,h=>h.ball.kind==='drop',()=>[pass,pass]);
 assert.deepEqual(g.events.map(e=>e.kind),['serve','pass','set','smash']);
 assert.equal(g.ball.side,0);assert.equal(h.ball.side,0);
 assert.ok(g.ball.to.x<h.ball.to.x&&g.ball.duration<h.ball.duration);
 assert.equal(h.ball.to.x,399);
});
test('前排迎网按扣拦反弹回对方，轻吊越过封锁',()=>{
 const g=V.start('duo');
 until(g,g=>g.ball.kind==='set',()=>[pass,pass]);
 const h=structuredClone(g);
 const controls=(s,shot)=>[{attack:true,swap:s.selected[0]===0,move:{x:471,y:s.ball.kind==='set'?s.ball.to.y:308}},{...shot,aim:{x:110,y:310}}];
 until(g,g=>g.ball.kind==='block',s=>controls(s,hit));
 assert.equal(g.ball.side,1);assert.equal(g.stats[2],1);
 until(h,h=>h.ball.kind==='drop',s=>controls(s,pass));
 until(h,h=>h.ball.crossed,s=>controls(s,pass));
 assert.equal(h.ball.kind,'drop');assert.equal(h.stats[2],0);
});
test('过网高度不足判触网，球权转移且只计一次分',()=>{
 const g=V.start('duo');V.tick(g,[pass]);
 g.ball.arc=0;
 until(g,g=>g.phase==='point');
 assert.equal(g.reason,'触网');assert.equal(g.server,1);
 assert.deepEqual(g.score,[0,1]);
 until(g,g=>g.phase==='serve');
 assert.deepEqual(g.score,[0,1]);V.tick(g,[pass,hit]);
 assert.equal(g.ball.from,1);assert.equal(g.ball.side,0);
});
test('跑位受半场限制，主动跑动能抢在自动追球前面',()=>{
 const g=V.start('duo');V.tick(g,[pass]);
 const h=structuredClone(g);
 for(let i=0;i<110;i++){
  V.tick(g,[{x:1,y:-1},{x:1,y:1}]);V.tick(h);
 }
 assert.ok(g.teams[0][0].x>h.teams[0][0].x);
 for(const team of g.teams)for(const p of team){
  assert.ok(V.world(p.s,p.x)>=10&&V.world(p.s,p.x)<=480);
  assert.ok(p.y>=8&&p.y<=392);
 }
});
test('同屏右队可接管比赛并从零分打到胜利',()=>{
 const g=V.start('duo',null,3);
 until(g,g=>g.phase==='end',s=>{
  if(s.phase==='serve')return s.server?[{},s.waitRelease[1]?{}:pass]:[pass];
  return [{},s.ball.kind==='set'?hit:pass];
 },12000);
 assert.equal(g.winner,1);assert.equal(g.score[1],5);
 const d=V.fresh();V.checkpoint(d,g);assert.equal(d.wins,0);
});
test('4 比 4 下一球决胜，结束后冻结，重开清分',()=>{
 const g=V.start('duo');g.score=[4,4];
 until(g,g=>g.phase==='end',()=>[pass]);
 assert.equal(g.winner,0);assert.deepEqual(g.score,[5,4]);
 const finished=structuredClone(g);V.tick(g,[hit,pass]);assert.deepEqual(g,finished);
 const again=V.restart(g);
 assert.equal(again.mode,'duo');assert.equal(again.phase,'serve');
 assert.deepEqual(again.score,[0,0]);assert.equal(again.winner,null);
});
test('拒写与损坏存档可恢复，异常站点、比分、奖励不能进入比赛',()=>{
 const d=V.fresh();d.tour=V.tour();d.wins=3;
 assert.equal(V.save({setItem(){throw Error('denied')}},d),false);
 assert.equal(V.save(undefined,d),false);
 assert.deepEqual(V.restore('['),V.fresh());
 for(const tamper of [{score:[7,3]},{stage:-1},{stage:2.5},{skills:[1,0,0]},{server:2},{reward:true},{score:[0,1]}]){
  const read=V.restore(JSON.stringify({...d,tour:{...d.tour,...tamper}}));
  assert.equal(read.tour,null);assert.equal(read.wins,3);
 }
 let raw;
 assert.ok(V.save({setItem(k,v){assert.ok(k.startsWith('volley.'));raw=v}},d));
 assert.deepEqual(V.restore(raw),d);
});
test('每分保存并恢复发球权，本站落败及重开保留强化',()=>{
 const d=V.fresh(),t={...V.tour(),stage:2,skills:[1,0,1],score:[3,4],server:1};
 const g=V.start('tour',t,89);
 until(g,g=>g.phase==='point',()=>[],1600);V.checkpoint(d,g);
 const h=V.start('tour',V.restore(JSON.stringify(d)).tour);
 assert.deepEqual(h.score,g.score);assert.equal(h.server,g.server);
 assert.deepEqual(V.restart(h).skills,[1,0,1]);assert.deepEqual(V.restart(h).score,[0,0]);
 h.score=[3,6];h.server=1;
 until(h,h=>h.phase==='end',()=>[],2500);
 assert.equal(h.winner,1);V.checkpoint(d,h);
 assert.deepEqual(d.tour.score,[0,0]);assert.equal(d.tour.stage,2);
 assert.deepEqual(d.tour.skills,[1,0,1]);
});
function strategy(g){
 const b=g.ball;
 if(g.phase==='serve')return g.waitRelease[0]?[]:[pass];
 const c={...(b.kind==='set'||b.kind==='smash'?hit:pass),aim:{x:960,y:b.y<200?366:33}};
 if(b.side===0&&!b.build&&b.to)c.move=b.to;
 return [c];
}
test('电脑快赛可赢可输，无人防守会落败',()=>{
 const g=V.start('quick',null,135);
 until(g,g=>g.phase==='end',strategy,22000);
 assert.equal(g.winner,0);assert.ok(g.longest>=4);
 const h=V.start('quick',null,135);
 until(h,h=>h.phase==='end',s=>s.phase==='serve'?[pass]:[],12000);
 assert.equal(h.winner,1);
});
test('模拟完整六站夺冠，奖励跨刷新只可领取一次',()=>{
 let d=V.fresh();d.tour=V.tour();
 for(let i=0;i<6;i++){
  const g=V.start('tour',d.tour,135+i);
  assert.equal(g.stage,i);assert.equal(g.goal,7);
  until(g,g=>g.phase==='end',strategy,30000);
  assert.equal(g.winner,0,'stage '+i);
  V.checkpoint(d,g);d=V.restore(JSON.stringify(d));
  if(i<5){
   assert.ok(d.tour.reward);assert.equal(d.tour.stage,i+1);
   assert.ok(V.train(d.tour,i%3));assert.ok(!V.train(d.tour,i%3));
   assert.ok(!V.train(d.tour,-1));
  }
 }
 assert.equal(d.tour,null);assert.equal(d.cups,1);assert.equal(d.wins,6);
});
