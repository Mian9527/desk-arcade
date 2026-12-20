'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/fuma/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');

test('福建 · 金牌能补高张之前的空位，不能跨门拼顺',()=>{
  const high=E.split([7,8,33,13,13],33);
  assert.ok(high);assert.deepEqual(E.sorted(high.flat()),[7,8,13,13,33]);
  assert.equal(E.split([8,9,33,13,13],33),null);
  assert.ok(E.readySwim([0,1,2,9,10,11,18,19,20,26,26,26,33],33));
});
for(const [id,r] of Object.entries(E.rules))test(r.city+' · '+r.title+' 花池、开金、续局与多局回放',()=>{
  const s=E.start(id,8,113);
  const all=[s.gold,...s.wall,...s.players.flatMap(p=>p.hand.concat(p.flowers))];
  assert.equal(all.length,4*r.limit+r.flowers);
  assert.deepEqual(E.sorted(all),E.sorted(E.deck(id,113)));
  assert.equal(s.players[0].hand.length,r.size+1);
  assert.ok(s.gold<r.limit);
  const g=playHand(s,{
    save:E.encode,load:raw=>E.restore(raw).s,score:x=>x.result?.delta,
    step(x){const v=E.view(x),i=E.advice(v).index;assert.ok(v.moves[i]);E.step(x,i)}
  });
  const next=E.next(g),raw=E.encode(next,[[g.seed,g.history]]);
  assert.deepEqual(E.restore(raw).s.scores,g.scores);
  const bad=JSON.parse(raw);bad.rounds[1][0]++;
  assert.throws(()=>E.restore(JSON.stringify(bad)));
});
