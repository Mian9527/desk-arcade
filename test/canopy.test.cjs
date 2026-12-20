'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../release/public/canopy/rules.js');

// A controller acting only through directional inputs and single flap presses.
// Aim for the highest reachable branch, then let friction stop near its centre.
function play(s,order){
  let target;
  const events=[];
  while(s.phase==='run'){
    const start=!target;
    if(start){
      const a=R.route(s).branches;
      if(s.bag){
        target=a.filter(b=>b.y>s.y+12&&b.y<s.y+s.vy*s.vy/2400+88)
          .sort((u,v)=>v.row-u.row||Math.abs(u.x-s.x)-Math.abs(v.x-s.x))[0];
      }else target=a.find(b=>b.weight===order);
      assert.ok(target);
    }
    const dir=Math.abs(s.x-target.x)<16?0:Math.sign(target.x-s.x);
    const e=R.step(s,dir,start&&!!s.bag);
    if(e.some(k=>!['fly','gold'].includes(k.kind)))target=null;
    events.push(...e.map(a=>a.kind));
    if(s.level&&s.phase==='run'&&s.tick%R.HZ===0)assert.deepEqual(R.restore(s),s);
  }
  return events;
}
function pickup(level,weight){
  const s=R.create(level,level*173+8);
  const branch=R.route(s).branches.find(b=>b.weight===weight);
  for(let i=0;i<R.HZ&&!s.bag;i++)R.step(s,Math.sign(branch.x-240));
  assert.equal(s.bag,weight);
  return s;
}
test('首次空跳可原地练习，倒计时结束后规则冻结，重开完全清零',()=>{
  const s=R.create(0,32);
  for(let i=0;i<60*R.HZ-1;i++)R.step(s);
  assert.equal(s.phase,'run');assert.equal(s.left,1);assert.equal(s.miss,0);
  assert.equal(R.step(s)[0].kind,'lose');
  const frozen={...s};assert.deepEqual(R.step(s,1,true),[]);assert.deepEqual(s,frozen);
  assert.equal(s.phase,'lost');
  assert.deepEqual(R.create(s.level,s.seed),R.create(0,32));
  assert.throws(()=>R.create(16),RangeError);
});
test('两个方向按住都能取件，重件弹性更小且多两层路，振翅每跳限一次',()=>{
  const a=pickup(1,1),b=pickup(1,2);
  assert.ok(a.vy>b.vy);assert.equal(R.route(a).end+2,R.route(b).end);
  const e=[];
  for(let i=0;i<80;i++)e.push(...R.step(b,0,true));
  assert.equal(e.filter(f=>f.kind==='fly').length,1);
  assert.equal(b.flap,2);assert.ok(b.y>R.GAP*2);
  assert.ok(b.x>=38&&b.x<=442);
});
test('第一路示范操作，右取轻信、左到中枝、右投筒',()=>{
  const s=R.create(1,181),events=[];
  for(const [direction,ticks] of [[1,95],[-1,117],[1,146]]){
    for(let i=0;i<ticks;i++){
      const e=R.step(s,i<46?direction:0,s.tick>=95&&i===0);
      events.push(...e.map(f=>f.kind));
    }
  }
  assert.deepEqual(events,['pick','fly','bounce','fly','post']);
  assert.equal(s.stamps,1);assert.equal(s.score,200);assert.equal(s.miss,0);
});
test('雨停后枝条仍下垂并逐渐恢复，高林区逐步加入弹菇、摇枝、蜂与横风',()=>{
  const s=pickup(4,1);
  s.tick=2*R.HZ;
  const wet=R.route(s);assert.ok(!wet.rain&&wet.wet>0);
  s.tick=7*R.HZ;
  const dry=R.route(s);assert.equal(dry.wet,0);
  assert.ok(dry.branches[1].y>wet.branches[1].y);
  assert.equal(dry.bee,null);
  const map=R.route(pickup(13,2));
  assert.ok(map.bee&&map.wind&&map.branches.some(b=>b.moving)&&map.branches.some(b=>b.kind==='cap'));
});
test('跌落保留信件、回到收件点并断连，保护期内不会重复扣时',()=>{
  const s=pickup(1,2);s.chain=2;
  for(let i=0;i<2;i++){
    const time=s.left;
    s.y=s.base*R.GAP-64;s.vy=-80;
    const event=R.step(s)[0];
    assert.equal(event.kind,'fall');assert.equal(s.left,time-1-(i?0:3*R.HZ));
    assert.equal(s.x,s.home);assert.equal(s.bag,2);assert.equal(s.chain,0);
  }
  assert.equal(s.miss,1);
});
test('同枝的花蜜只领一次，每第三滴补时两秒',()=>{
  const s=pickup(1,1);s.pollen=2;
  const b=R.route(s).branches.find(x=>x.gold);
  const left=s.left;
  for(let i=0;i<2;i++){
    Object.assign(s,{x:b.x,y:b.y+.1,vy:-200,vx:0});
    R.step(s);
  }
  assert.equal(s.left,left+240-2);assert.equal(s.pollen,3);assert.equal(s.score,25);
});
test('限时速递两条策略均可获胜，轻信追连送、重件抢时间，保留最好成绩',()=>{
  const p=R.profile(),a=R.create(0,8),b=R.create(0,8);
  for(const s of [a,b]){
    const events=play(s,s===a?1:2);assert.ok(events.includes('win'));
    assert.equal(s.stamps,6);assert.equal(s.phase,'won');assert.ok(s.chain>1);
    R.record(p,s);
  }
  assert.ok(a.score>b.score&&b.left>a.left);
  assert.equal(p.best,a.score);assert.equal(p.run,null);
});
test('15 条正式邮路分别只选轻信和只选重件，逐秒验证续存，输入模拟全通关',()=>{
  const p=R.profile();
  const events=new Set();
  for(let level=1;level<=R.COUNT;level++){
    for(const order of [1,2]){
      const s=R.create(level,level*173+8);
      play(s,order).forEach(e=>events.add(e));
      assert.equal(s.phase,'won','第 '+level+' 路，重量 '+order);
      assert.ok(s.stamps>=R.mission(level).goal);
      R.record(p,s);
      assert.ok(p.medals[level-1]>=R.stars(s));assert.equal(p.run,null);
    }
  }
  assert.ok(p.medals.every(Boolean));
  for(const id of ['cap','fall','gold','pick','post','fly'])assert.ok(events.has(id));
});
test('中途续投完全复现，短局不覆盖长邮，损坏及拒绝读写可降级',()=>{
  const s=pickup(1,2),p=R.profile();
  for(let i=0;i<70;i++)R.step(s,1,i===0);
  R.record(p,s);R.record(p,R.create(0,72));
  let raw;
  assert.ok(R.save((k,v)=>{assert.match(k,/^canopy\./);raw=v},p));
  const loaded=R.read(()=>raw);assert.equal(loaded.error,false);
  const next=loaded.p.run;assert.deepEqual(next,s);
  for(let i=0;i<170;i++){
    assert.deepEqual(R.step(s,-1,i===90),R.step(next,-1,i===90));
  }
  assert.deepEqual(next,s);
  for(const extra of [{level:16},{x:NaN},{left:0},{base:100},{flap:-1},{phase:'won'}]){
    assert.equal(R.restore({...s,...extra}),null);
  }
  const bad=R.read(()=>'{');assert.ok(bad.error);assert.deepEqual(bad.p,R.profile());
  const denied=()=>{throw Error('拒绝')};
  assert.equal(R.save(denied,p),false);assert.ok(R.read(denied).error);
  assert.equal(R.profile({medals:[0,3],run:R.create(2)}).run,null);
  assert.deepEqual(R.profile({medals:[0,3]}).medals.slice(0,2),[0,0]);
});
