'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/guangma/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');

test('广东麻将 · 抓马按牌序从起点轮数，风牌与三元牌连续计位',()=>{
  assert.deepEqual([0,1,8,9,26].map(t=>E.horseSeat(t,3)),[3,0,3,3,3]);
  assert.deepEqual([27,28,29,30,31,32,33].map(t=>E.horseSeat(t,1)),[1,2,3,0,1,2,3]);
});

test('广东麻将 · 平胡、碰碰胡、七对开关与十三幺',()=>{
  assert.ok(E.shapes([0,1,2,3,4,5,9,10,11,19,20,21,16,16],[]).includes('平胡'));
  assert.ok(E.shapes([0,0,0,4,4,4,11,11,11,23,23,23,27,27],[]).includes('碰碰胡'));
  const pairs=[0,0,3,3,6,6,9,9,18,18,25,25,31,31];
  assert.deepEqual(E.shapes(pairs,[],false),[]);
  assert.deepEqual(E.shapes(pairs,[],true),['七对']);
  assert.deepEqual(E.shapes([0,8,9,17,18,26,27,28,29,30,31,32,33,27],[]),['十三幺']);
});

test('广东麻将 · 不能强行结束本局、提前查看马牌或载入虚构动作',()=>{
  const g=E.start(3,1,602);
  assert.throws(()=>E.next(g));
  assert.equal(E.view(g).wall,undefined);
  assert.notDeepEqual(E.view(g).horses,g.horses);
  assert.throws(()=>E.restore('[1,3,1,[{"seed":602,"steps":["bad"]}]]'));
  assert.throws(()=>E.restore('[1,3,1,[]]'));
});

E.tables.forEach(({name,horses},mode)=>test('广东麻将 · '+name+' 马牌留底、整局与换庄',()=>{
  const start=E.start(mode,8,102);
  const pack=[...start.horses,...start.wall,...start.players.flatMap(p=>p.hand)];
  assert.deepEqual(E.count(pack),Array(34).fill(4));
  assert.equal(start.horses.length,horses);
  const g=playHand(start,{save:E.save,load:E.restore,
    score:s=>s.result?.delta,step:s=>E.act(s,E.choose(E.view(s)))});
  const delta=g.result.delta;
  assert.deepEqual(g.scores,delta);
  E.next(g,202);
  const next=E.restore(E.save(g));
  assert.equal(next.dealer,1);
  assert.deepEqual(next.scores,delta);
  assert.deepEqual(next.horses,g.horses);
  assert.equal(next.records.length,2);
}));
