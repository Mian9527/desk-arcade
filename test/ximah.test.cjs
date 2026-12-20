'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/ximah/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');

test('西安 · 带字牌只用在长安桌，留底桌留十张，推倒胡不下炮',()=>{
  const expected=[108,136,108,108];
  E.profiles.forEach((_,i)=>{
    const s=E.start(i,1,{},12);
    assert.equal(s.deck.length+53,expected[i]);
    assert.equal(E.left(s),s.deck.length-(i===3?10:0));
    assert.equal(s.phase,i===2?'play':'pao');
  });
});
test('西安 · 二五八将限制、七对选项和龙七对',()=>{
  const hand=[0,1,2,3,4,5,9,10,11,19,20,21];
  const r=E.rules(0,{eyes:true});
  assert.ok(!E.win([...hand,6,6],[],r));
  assert.ok(E.win([...hand,7,7],[],r));
  const dragon=[0,0,0,0,2,2,4,4,9,9,12,12,20,20];
  assert.ok(!E.win(dragon,[],r));
  assert.match(E.win(dragon,[],E.rules(2)).type,/龙七对/);
});
for(const [i,row]of E.profiles.entries())test('西安 · '+row.name+' 逐手恢复、结账与下一局',()=>{
  const g=playHand(E.start(i,8,{},117),{save:E.pack,load:E.unpack,score:s=>s.result&&s.delta,
    step(s){const actions=E.legal(s);E.step(s,actions.length?E.choose(E.view(s,0),actions):'auto')}
  });
  assert.deepEqual(g.total,g.delta);
  const sum=[0,0,0,0];
  for(const e of g.ledger){sum[e.from]-=e.value;sum[e.to]+=e.value}
  assert.deepEqual(sum,g.delta);
  const bad=JSON.parse(E.pack(g));bad.at(-1).push('illegal');
  assert.equal(E.unpack(JSON.stringify(bad)),null);
  E.step(g,'next');assert.equal(g.round,2);assert.deepEqual(g.total,sum);
});
