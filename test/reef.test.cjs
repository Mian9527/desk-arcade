'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const R=require('../release/public/reef/rules.js');
test('礁盘独立开局，非法海域拒绝',()=>{
  a.throws(()=>R.create(-1));
  const s=R.create(0);
  a.equal(s.cells.length,20);
  a.equal(s.turn,0);
  s.cells[0]='X';
  a.notEqual(R.create(0).cells[0],'X');
});
test('预演可撤回，顺流播种，未批准不扣款',()=>{
  const s=R.create(0), next=R.step(s,{piece:'C',to:7});
  a.equal(next.cells[7],'C');
  a.equal(next.cells[12],'c');
  a.equal(next.budget,3);
  a.deepEqual(s,R.create(0));
  a.deepEqual(R.step(s,{piece:'C',to:7}),next);
});
test('不能越界、覆盖、借款或跨行播种',()=>{
  const s=R.create(0);
  for(const to of [-1,20,1.1,6,'5']) a.ok(R.error(s,{piece:'C',to}));
  a.throws(()=>R.step(s,{piece:'x',to:2}));
  a.ok(R.error({...s,budget:0},{piece:'S',to:5}));
  s.cells[4]='C';
  a.equal(R.step(s).cells[5],'.');
});
const routes=['C5 - - -','C18 G12 - - -','C1 S7 G18 - -','C13 G15 - G19 - -','C12 S18 - S2 G9 -','G11 G0 C17 S4 - - -','C2 G18 G7 S4 - - -','S10 G12 G3 S9 C14 - - -'];
routes.forEach((route,id)=>test(R.levels[id].name+' 可通、观望失败、终局锁定、记录校验',()=>{
  let s=R.create(id), idle=R.create(id);
  for(const code of route.split(' ')){
    a.equal(s.done,false);
    s=R.step(s,code==='-'?null:{piece:code[0],to:Number(code.slice(1))});
    idle=R.step(idle);
  }
  a.ok(s.done && s.won);
  a.ok(idle.done && !idle.won);
  a.throws(()=>R.step(s));
  const n=R.count(s.cells);
  a.equal(s.score,n.coral*100+n.young*20+s.budget*10+300);
  a.equal(R.record(id,JSON.parse(JSON.stringify(s.history))),s.score);
  for(const bad of [null,[],idle.history,[{piece:'C',to:29}],s.history.concat(null)])a.equal(R.record(id,bad),0);
  a.equal(R.create(id).turn,0);
}));
test('清洁虾阻止藻扩散，热浪导致白化，海草遮阴',()=>{
  const s=R.create(2);
  a.equal(R.step(s).cells[8],'A');
  a.equal(R.step(s,{piece:'S',to:8}).cells[7],'.');
  const h=R.create(0); h.turn=2; h.cells[12]='C';
  a.equal(R.step(h).cells[12],'w');
  a.equal(R.step(h,{piece:'G',to:7}).cells[12],'C');
});
test('竞争、白化恢复与退潮的演化顺序',()=>{
  const s=R.create(0);
  for(const i of [7,11,12,13]) s.cells[i]='C';
  a.equal(R.step(s).cells[12],'w');
  a.equal(R.step(s,{piece:'S',to:17}).cells[12],'C');
  const w=R.create(1); w.turn=1;
  w.cells[0]='w'; w.cells[1]='w';
  const after=R.step(w);
  a.equal(after.cells[0],'.');
  a.equal(after.cells[1],'c');
});
test('进入深沟与藻区的限制，投放后同时扩散',()=>{
  const s=R.create(2);
  a.ok(R.error(s,{piece:'S',to:4}));
  a.ok(R.error(s,{piece:'C',to:7}));
  const next=R.step(s,{piece:'S',to:7});
  a.equal(next.cells[7],'S');
  a.equal(next.cells[8],'.');
  a.equal(next.cells[1],'A');
});
