'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../release/public/lander/rules.js');
function fly(s,n,tilt=0,burn=false){
  for(let i=0;i<n&&!s.result;i++) R.step(s,tilt,burn);
  return s;
}
test('首关持续推进可稳降，松开则硬着陆',()=>{
  const s=R.start(0);
  assert.equal(s.result,null);
  assert.equal(fly(s,600,0,true).result,'着陆成功');
  assert.ok(s.score>0 && s.fuel>0);
  assert.equal(fly(R.start(0),600).result,'落速过大');
});
test('非法输入、耗尽、重开和终局冻结',()=>{
  assert.throws(()=>R.start(12));
  const s=R.start(2);
  for(const args of [[2,true],[0,1],[NaN,false]])R.step(s,...args);
  assert.deepEqual(s,R.start(2));
  s.fuel=1;
  fly(s,20,1,true);
  assert.ok(s.angle>0&&s.fuel===0&&s.v>R.start(2).v);
  fly(s,1200);
  const copy={...s};
  R.step(s,0,true);
  assert.deepEqual(s,copy);
  assert.equal(R.start(2).result,null);
});
test('平台两脚与三项速度姿态分别判定，等于阈值可落',()=>{
  const s=R.start(0);
  for(const [patch,result] of [[{x:s.pad-1},'偏离平台'],[{vx:-2},'横速过大'],[{v:4},'落速过大'],[{angle:19},'倾角过大'],[{vx:s.hLimit,v:s.vLimit,angle:s.aLimit},'着陆成功']]){
    assert.equal(R.judge({...s,v:1,...patch}),result);
  }
});
test('预测断推和实际结果吻合，记录仅保留个人最高分',()=>{
  const s=R.start(7),p=R.predict(s);
  assert.equal(s.tick,0);
  fly(s,1200);
  assert.equal(s.x,p.x);
  assert.deepEqual(R.record(null,s),{});
  const win=fly(R.start(0),600,0,true);
  const best=R.record({},win);
  assert.equal(best[0],win.score);
  assert.deepEqual(R.record(best,{...win,score:1}),best);
});
test('十二关逐帧重演，滑行、反向斜推、直推后着陆',()=>{
 const plans=[[0,0,300],[186,0,116],[214,0,130],[220,48,90],[258,105,50],[252,66,89],[290,120,53],[302,135,47],[278,129,55],[296,99,89],[326,141,53],[344,114,82]];
 assert.equal(plans.length,R.missions.length);
 plans.forEach(([delay,side,straight],i)=>{
   const s=R.start(i);
   fly(s,delay);
   fly(s,side,-Math.sign(s.vx),true);
   fly(s,straight,0,true);
   fly(s,900);
   assert.equal(s.result,'着陆成功',s.name+' '+s.result);
 });
});
