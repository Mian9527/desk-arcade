'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/beima/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');

test('北京麻将 · 三门序数牌、风牌与三元牌分别循环翻混',()=>{
  assert.deepEqual([8,17,26,30,33].map(t=>E.wildOf(t)),[0,9,18,27,31]);
  const pairs=[0,0,2,2,4,4,6,6,11,11,22,22,30,30];
  assert.equal(E.shape(pairs,0,-1),null);
  assert.equal(E.shape(pairs,0,33).seven,true);
});

test('北京麻将 · 捉五魁只奖励实五万单听，混牌和兼听均不算',()=>{
  const hand=[3,5,4,9,10,11,12,13,14,22,22,22,27,27];
  const caught=(h,wild=32)=>E.award({hand:h,drawn:4,wild,mode:2,melds:[]},true)?.some(([name])=>name==='捉五魁');
  assert.equal(caught(hand),true);
  assert.equal(caught(hand,4),false);
  assert.equal(caught([2,3,...hand.slice(2)]),false);
});

test('北京麻将 · 建议视角不暴露底牌和对手暗牌，拒绝非法记录',()=>{
  const s=E.start(2,8,110),v=E.view(s,0);
  assert.equal(v.wall,undefined);
  assert.equal(v.players[1].length,13);
  assert.equal(v.players[1].hand,undefined);
  for(const input of ['bad','[1,2,8,110,["next"]]','[1,2,8,110,["胡"]]'])assert.equal(E.restore(input),null);
});

E.tables.forEach(({name},mode)=>test('北京麻将 · '+name+' 从开局到结算，续入下一局保留累计分',()=>{
  const s=playHand(E.start(mode,8,110),{
    save:E.save,load:E.restore,score:g=>g.result?.delta,
    step:g=>E.step(g,g.phase==='claim'?E.respond(g):E.advise(E.view(g,g.turn)))
  });
  const points=s.result.delta;
  assert.deepEqual(s.scores,points);
  E.step(s,'next');
  const restored=E.restore(E.save(s));
  assert.equal(restored.round,2);
  assert.deepEqual(restored.scores,points);
  assert.deepEqual(restored.players,s.players);
}));
