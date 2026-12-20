'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/guima/engine.js');
const {playHand,rng}=require('./mahjong-scenarios.cjs');

test('贵州 · 鸡牌随翻牌在本门循环，遵义可开乌骨鸡',()=>{
  assert.deepEqual([8,17,26].map(E.successor),[0,9,18]);
  assert.ok(E.chicken(E.rules(),0));
  assert.equal(E.chicken(E.rules(),16),false);
  assert.ok(E.chicken(E.rules(true),16));
});
test('贵州 · 遵义不可三门，贵阳清七对与龙七对计分不同',()=>{
  const all=[0,1,2,4,5,6,9,10,11,18,19,20,23,23];
  assert.deepEqual(E.shape(all,[],E.rules()),['平胡',1]);
  assert.equal(E.shape(all,[],E.rules(true)),null);
  const h=[0,1,2,3,4,5,6].flatMap(i=>[i,i]);
  assert.deepEqual(E.shape(h,[],E.rules()),['清七对',17]);
  h[0]=h[1]=1;
  assert.deepEqual(E.shape(h,[],E.rules()),['清龙七对',20]);
});
for(const zy of [false,true])test((zy?'遵义':'贵阳')+'捉鸡 · 对局分账、下一局和坏存档',()=>{
  const random=rng(115);
  const s=playHand(E.start(E.rules(zy),8,E.shuffle(random)),{
    save:E.save,load:E.restore,score:g=>g.result?.delta,
    step(g){const m=E.advise(E.view(g));assert.ok(E.legal(g).includes(m));E.play(g,m)}
  });
  const next=E.nextRound(s,E.shuffle(random));
  assert.equal(next.dealer,s.result.next);
  assert.deepEqual(E.totals(next),s.result.delta);
  const bad=JSON.parse(E.save(next));bad.history[0].delta[0]++;
  assert.equal(E.restore(JSON.stringify(bad)),null);
  const deck=JSON.parse(E.save(s));deck.deck[0]=88;
  assert.equal(E.restore(JSON.stringify(deck)),null);
});
