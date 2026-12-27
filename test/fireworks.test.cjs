'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../release/public/fireworks/rules.js');
test('首幕高空束提前半秒，同开与轨道顺序无关',()=>{
  const s=F.open(0);
  assert.equal(F.grade(0,s).score,50);
  s[1].at-=5;
  assert.equal(F.bloom(s[1]),20);
  assert.ok(F.grade(0,s.reverse()).win);
  assert.equal(F.open(0)[1].at,15);
});
test('十二幕均需改动且可由发射时间反推通关',()=>{
  assert.equal(F.levels.length,12);
  F.levels.forEach((_,i)=>{
    const first=F.open(i);
    assert.ok(F.valid(first)&&!F.grade(i,first).win);
    const s=F.targets(i).map(({time,x,h,c,f})=>({at:time-[5,10,15][h],x,h,c,f}));
    assert.ok(F.valid(s)&&F.grade(i,s).win);
    for(const [key,n] of Object.entries({x:5,h:3,c:4,f:4,at:81})){
      const copy=structuredClone(s);
      copy[0][key]=(copy[0][key]+1)%n;
      assert.equal(F.grade(i,copy).win,false);
    }
    assert.ok(!F.grade(i,[...s,s[0]]).win);
    s[0]=s[1];
    assert.ok(!F.grade(i,s).win);
  });
});
test('创作存档只接收完整合法轨道，读取和重开互不污染',()=>{
  const original=F.open(-1);
  const saved=F.restore(original);
  saved[0].x=4;
  assert.deepEqual(F.open(-1),original);
  assert.equal(F.restore(saved)[0].x,4);
  for(const bad of [null,[],[null],Array(13).fill(original[0]),...['x','h','c','f','at'].flatMap(k=>[-1,0.5,81,'1'].map(v=>[{...original[0],[k]:v}]))]){
    assert.equal(F.valid(bad),false);
    assert.deepEqual(F.restore(bad),original);
  }
});
