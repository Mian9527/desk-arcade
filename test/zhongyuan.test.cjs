'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/zhongyuan/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');

const pairHand=[0,0,2,2,4,4,9,9,14,14,21,21,33,33];
const basic=[0,1,2,10,11,12,18,19,20,27,27,27,31,31];
test('郑州混牌不跨门，七对和四混优先判别',()=>{
  assert.deepEqual([8,17,26,33].map(E.successor),[0,9,18,27]);
  const r={city:'z',wild:28};
  assert.equal(E.shape(r,pairHand,[]),'七对');
  assert.equal(E.shape(r,[28,28,28,28,...basic.slice(4)],[]),'四混');
  assert.equal(E.shape(r,[28,...basic.slice(1)],[]),'平胡');
  assert.equal(E.start({city:'z',seed:1}).reserve.length,13);
  assert.equal(E.start({city:'z',option:true,seed:1}).wild,-1);
});
test('洛阳硬次限制普通自摸，三张次牌可直接胡',()=>{
  const r={city:'l',option:true,wild:-1,mark:27};
  assert.equal(E.shape(r,basic,[]),'皮次');
  r.mark=31;
  assert.equal(E.shape(r,basic,[]),'');
  assert.equal(E.shape(r,basic,[],'ci'),'平胡');
});
test('信阳门清限胡和开封七对开关互相独立',()=>{
  for(const [city,hand,answer] of [['x',basic,['平胡','']],['k',pairHand,['','七对']]]){
    assert.deepEqual([false,true].map(option=>E.shape({city,wild:-1,option},hand,[])),answer);
  }
  const tags=E.mouths([0,1,2,3,4,5,6,7,8,1,1,1,4,4],[]).map(x=>x[0]);
  for(const k of ['清一色','一条龙','门清','十张'])assert.ok(tags.includes(k));
});
test('开封自摸各家扣十分，牌墙顺序和对手手牌不会传给推演',()=>{
  const s=E.start({city:'k',seed:9});
  const v=E.view(s);
  s.wall.reverse();s.players[1].hand.reverse();
  assert.deepEqual(E.view(s),v);
  s.players[0].hand=basic.slice();E.act(s,'hu');
  assert.deepEqual(s.end.delta,[30,-10,-10,-10]);
});
for(const city of ['z','l','x','k'])test('中原麻将 '+city+' 联赛断点和逐笔结算',()=>{
  const s=playHand(E.start({city,length:8,seed:122}),{
    save:E.save,load:E.load,score:g=>g.end?.delta,
    step(g){const a=E.advice(E.view(g)).action;assert.ok(E.legal(g).includes(a));E.act(g,a)}
  });
  assert.equal(E.legal(s).length,0);
  const next=E.next(s,0,123);
  assert.equal(next.round,2);assert.deepEqual(next.base,s.end.total);
  const raw=JSON.parse(E.save(s));raw.history.push('d99');
  assert.equal(E.load(JSON.stringify(raw)),null);
});
