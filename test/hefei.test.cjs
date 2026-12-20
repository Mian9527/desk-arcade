'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/hefei/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');

const eight=[1,2,3,4,5,6,7,7,10,11,12,19,20,21];
test('合肥与芜湖、蚌埠使用不同实体牌组',()=>{
  for(const [k,size]of Object.entries({hf:84,que:84,bb:136,wh:112})){
    const deck=E.deck(k);
    assert.equal(deck.length,size);
    assert.ok(E.counts(deck).every(n=>n===0||n===4));
  }
  assert.ok(E.deck('hf').every(t=>t%9!==0&&t%9!==8));
  assert.equal(E.label('wh',27),'风');
});
test('合肥八支可带三门，必缺桌需少一门，听口和成牌一致',()=>{
  assert.ok(E.shapes('hf',eight).length);
  assert.equal(E.shapes('que',eight).length,0);
  assert.ok(E.waits('hf',eight.slice(0,-1)).includes(21));
  const two=eight.slice(0,11).concat([13,14,15]);
  assert.ok(E.shapes('que',two).length);
  assert.ok(!E.shapes('hf',[0,...eight.slice(1)]).length);
});
test('蚌埠不受八支限制，合肥保留七对拆分',()=>{
  const small=[1,2,3,4,5,6,10,11,12,19,20,21,15,15];
  assert.ok(E.shapes('bb',small).length);
  assert.equal(E.shapes('hf',small).length,0);
  assert.ok(E.shapes('hf',[1,2,3,4,5,6,7].flatMap(n=>[n,n])).some(x=>x.seven));
});
for(const id of Object.keys(E.rules))test('徽州桌 '+id+' 由公开视图打完一局，八局续分',()=>{
  const s=playHand(E.start(id,8,119),{
    save:E.save,load:E.restore,score:g=>g.result?.delta,
    step(g){
      const a=E.advise(E.view(g)).a;
      assert.ok(E.actions(g).includes(a));E.step(g,a);
    }
  });
  assert.deepEqual(E.actions(s),[]);
  assert.equal(E.restore(E.save(s).slice(2)),null);
  E.step(s,'下一局');
  assert.equal(s.history.length,1);assert.deepEqual(s.scores,s.history[0].delta);
  assert.equal(s.result,null);assert.ok(E.actions(s).length);
});
