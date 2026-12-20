'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/dongma/rules.js');
const {playHand}=require('./mahjong-scenarios.cjs');

test('东北 · 沈阳夹张桌不能用边张代替，碰开门和闭门不同',()=>{
  const m=[{k:'pong',a:[9,9,9]}],h=[0,2,3,4,5,18,19,20,27,27];
  assert.ok(E.shape(E.rules.gap,h,m,1).gap);
  const edge=[0,1,...h.slice(2)];
  assert.equal(E.shape(E.rules.gap,edge,m,2),null);
  assert.ok(E.shape(E.rules.red,edge,m,2).edge);
  assert.equal(E.shape(E.rules.red,h.concat(m[0].a),[],1),null);
  assert.ok(E.shape(E.rules.pine,h.concat(m[0].a),[],1));
});
test('东北 · 旋风与喜杠不作为普通开门，幺蛋和九蛋分列',()=>{
  assert.equal(E.open([{k:'wind'},{k:'joy'},{k:'dark'}]),false);
  assert.equal(E.open([{k:'pong'}]),true);
  assert.deepEqual(E.specials.ones,[0,9,18]);assert.deepEqual(E.specials.nines,[8,17,26]);
});
for(const [id,r] of Object.entries(E.rules))test(r.city+' · '+r.title+' 留宝、行动重放与下局继分',()=>{
  const s=E.deal(id,8,112);
  assert.equal(s.treasure.length,r.bao);
  assert.equal(s.wall.length+s.treasure.length+53,4*r.n);
  const g=playHand(s,{save:E.pack,load:E.restore,step:E.advance,score:x=>x.result?.delta});
  assert.deepEqual(E.next(g,138).score,g.result.total);
  const bad=JSON.parse(E.pack(g));bad[1]+='!';
  assert.equal(E.restore(JSON.stringify(bad)),null);
});
