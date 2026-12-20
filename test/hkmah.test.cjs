'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/hkmah/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');

test('港式麻将 · 无花、正花与一台花互斥，净牌桌不计花',()=>{
  const {old,clean}=E.presets;
  assert.deepEqual(E.flowerFan([],0,old),[['无花',1]]);
  assert.deepEqual(E.flowerFan([34,35,36,37],1,old),[['一台花',2]]);
  assert.deepEqual(E.flowerFan([34,38],0,old).map(x=>x[1]),[1,1]);
  assert.deepEqual(E.flowerFan([34,38],1,old),[]);
  assert.deepEqual(E.flowerFan([],0,clean),[]);
});

test('港式麻将 · 出铳双付，自摸三家付或包家独付',()=>{
  assert.deepEqual(E.settle(1,0,8),[-16,16,0,0]);
  assert.deepEqual(E.settle(1,1,8),[-8,24,-8,-8]);
  assert.deepEqual(E.settle(1,1,8,{payer:3}),[0,24,0,-24]);
});

test('港式麻将 · 十三幺必须有完整幺九和全部字牌',()=>{
  const hand=[0,8,9,17,18,26,27,28,29,30,31,32,33,33];
  assert.equal(E.shapes(hand,[])[0].special,'十三幺');
  assert.deepEqual(E.shapes([1,...hand.slice(1)],[]),[]);
});

test('港式麻将 · 非法座位、局数、分数和越权行牌记录不能续局',()=>{
  for(const opts of [{humans:5},{length:4},{scores:[1,1,-1,-1]}])assert.throws(()=>E.deal(opts));
  const record=JSON.parse(E.encode(E.deal({seed:103})));
  record.history.push(['bad','bad','bad','bad']);
  assert.throws(()=>E.decode(JSON.stringify(record)));
  assert.throws(()=>E.decode('{}'));
});

for(const rule of ['old','clean'])test('港式麻将 · '+rule+' 两人同屏整局，恢复选择与下一庄',()=>{
  const s=playHand(E.deal({rule,length:8,humans:2,seed:103}),{
    save:E.encode,load:E.decode,score:g=>g.result?.delta,
    step:g=>E.advance(g,[0,1].map(i=>E.choose(E.view(g,i))))
  });
  assert.deepEqual(s.scores,s.result.delta);
  const next=E.decode(E.encode(E.next(s,203)));
  assert.equal(next.index,1);
  assert.equal(next.dealer,1);
  assert.equal(next.humans,2);
  assert.deepEqual(next.scores,s.scores);
  assert.deepEqual(next.rule,s.rule);
});
