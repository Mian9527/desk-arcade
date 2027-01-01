'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../release/public/ascent/rules.js');
test('起步四点支撑，拒绝越界路线',()=>{
  assert.deepEqual(R.start(0).pins,[6,7,0,1]);
  assert.throws(()=>R.start(-1));
});
test('可达范围、占点和换手',()=>{
  const s=R.start(0);
  for(const args of [[-1,8],[4,8],[0,7],[0,10],[0,1],[0,999],[2,8]])assert.equal(R.move(s,...args),null);
  assert.deepEqual(R.move(s,0,8).pins,[8,7,0,1]);
  assert.equal(R.shift(s,-2),null);
});
test('疲劳滑落，绳保两次，第三次失败，重开清零',()=>{
  let s=R.start(0);
  for(let n=1;n<=3;n++){
    s=R.move({...s,energy:1},0,8);
    assert.equal(s.falls,n);
    assert.deepEqual(s.pins,s.anchor);
  }
  assert.equal(s.status,'lost');
  assert.equal(R.rest(s),null);
  assert.equal(R.start(0).falls,0);
});
// Search uphill sequences using only public actions and feasible weight shifts.
function solve(level){
  const seen=new Map();
  function visit(s,path){
    if(s.status==='won')return path;
    const key=s.pins+':'+s.lean;
    if((seen.get(key)??-1)>=s.energy)return;
    seen.set(key,s.energy);
    const candidates=[];
    for(const lean of [s.lean,0,-1,1]){
      const t=R.shift(s,lean);
      if(!t)continue;
      for(let l=0;l<4;l++)for(let step of [2,4]){
        const id=t.pins[l]+step,p=R.preview(t,l,id);
        if(p&&!p.slip)candidates.push({lean,l,id,cost:p.cost+(lean!==s.lean?4:0),next:R.move(t,l,id)});
      }
    }
    for(const a of candidates.sort((a,b)=>a.cost-b.cost)){
      const result=visit(a.next,[...path,[a.lean,a.l,a.id]]);
      if(result)return result;
    }
    const center=R.shift(s,0);
    if(center&&R.rest(center))return visit(R.rest(center),[...path,[]]);
  }
  return visit(R.start(level),[]);
}
for(const [level,r] of R.routes.entries())test(r.name+' 无滑落登顶',()=>{
  const path=solve(level);
  assert.ok(path);
  let s=R.start(level);
  for(const [lean,l,id] of path){
    s=lean==null?R.rest(R.shift(s,0)):R.move(R.shift(s,lean),l,id);
    assert.ok(R.pose(s).valid);
    assert.equal(s.falls,0);
  }
  assert.equal(s.status,'won');
  assert.equal(R.move(s,0,6),null);
  if(process.env.ASCENT_TRACE)console.log(level,JSON.stringify(path));
});
test('偏向正在抬起的脚会失衡，恢复上次保护点',()=>{
  const t=R.move(R.start(0),0,5);
  assert.equal(R.preview(t,2,2).slip,false);
  const saved=R.rest(t);
  assert.equal(saved.energy,100);
  assert.equal(saved.steps,2);
  const risky=R.shift(saved,-1);
  assert.equal(R.rest(risky),null);
  assert.ok(R.preview(risky,2,2).offset>36);
  const back=R.move(risky,2,2);
  assert.equal(back.falls,1);
  assert.deepEqual(back.pins,t.pins);
  assert.equal(back.lean,0);
});
test('首关教学八步且只抓一个顶点不结算',()=>{
  let s=R.start(0);
  for(const l of [2,3,0,1,2,3,0,1]){
    assert.equal(s.status,'climb');
    s=R.move(s,l,s.pins[l]+2);
  }
  assert.equal(s.energy,20);
  assert.equal(s.status,'won');
});
