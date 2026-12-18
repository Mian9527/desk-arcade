'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Match,simulate,locate,cells,botAim,flightRange}=require('../release/game.cjs');
const {tournament}=require('./duel.cjs');
const rng=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const hold={x:0,y:0};
const map={tiles:cells.map(c=>c.id),danger:[],posts:[],items:[]};
const pilot=(x,y,face=0,extra={})=>({x,y,face,hp:2,kos:0,loot:0,heavy:false,shield:false,...extra});
function setup(pilots,extra={},round=5,habits=[]){
  const players=pilots.map((p,i)=>({...p,i}));
  return {players,map:{...map,...extra},round,solo:true,habits};
}
const choose=(g,seed)=>botAim({...g,rng:rng(seed*91237+37)},g.players[0]);
function play(g,seed){
  const aim=choose(g,seed);
  return simulate(g.players,g.players.map((p,i)=>i?hold:aim),g.map,g.round);
}
test('a pilot on a collapsing tile can leave around a bumper or a hole, even with a shield',()=>{
  for(const shield of [false,true])for(const hole of [false,true]){
    const x=hole?220:330;
    const arena=setup([pilot(x,0,1,{shield}),pilot(-330,0)],{
      tiles:map.tiles.filter(i=>!hole||i!==locate(110,0).id),
      danger:[locate(x,0).id],posts:hole?[]:[{x:220,y:0,r:21}]
    });
    const frozen=JSON.stringify(arena);
    for(let j=0;j<12;j++){
      const p=play(arena,j).bodies[0];
      assert.ok(!p.down);assert.notEqual(locate(p.x,p.y)?.id,arena.map.danger[0]);
      assert.ok(arena.map.tiles.includes(locate(p.x,p.y)?.id));
    }
    assert.equal(JSON.stringify(arena),frozen);
  }
});
test('finishes an exposed rival, can take cover, and can set off a contested pulse',()=>{
  const attack=setup([pilot(110,0,1),pilot(330,0)]);
  const cover=setup([pilot(-220,0,3,{hp:1}),pilot(330,0)],{items:[{id:17,x:-110,y:0,kind:'shield'}]});
  const shock=setup([pilot(-110,0,3),pilot(110,0),pilot(55,-95)],{items:[{id:18,x:0,y:0,kind:'pulse'}]});
  for(let j=0;j<10;j++){
    const a=play(attack,j);
    assert.equal(a.bodies[0].kos,1);
    assert.equal(a.bodies[0].hp,2);
    assert.ok(play(cover,j).bodies[0].shield);
    assert.ok(play(shock,j).events.some(e=>e.i===0&&e.k==='pulse'));
  }
});
test('different public histories affect counters, but drafts and other locked vectors are never consulted',()=>{
  const pilots=[pilot(0,0,2),pilot(142,0),pilot(15,-141)];
  const a=setup(pilots),b=setup(pilots,{},5,[null,...[1,2].map(()=>({rush:1,guard:0,seen:4,power:.84}))]);
  const defensive=ctx=>Array.from({length:16},(_,i)=>choose(ctx,i)).filter(v=>!v.x&&!v.y).length;
  assert.ok(defensive(b)>defensive(a));
  const expected=choose(a,1);
  Object.defineProperties(a,{aims:{get(){throw Error('read hidden aim');}},pulls:{get(){throw Error('read draft');}}});
  a.rng=rng(91237+37);
  assert.deepEqual(botAim(a,a.players[0]),expected);
  const g=new Match([{name:'测试',face:1}],true,rng(44));
  const before=structuredClone(g.aims);
  g.pull(0,{x:.4,y:-.3},Date.now());
  assert.deepEqual(g.aims,before);assert.ok(g.habits.every(p=>!p));
  assert.equal(g.view(0).habits,undefined);
  g.act(0,'brace');assert.ok(g.habits.every(p=>!p));
  g.advance();assert.equal(g.habits[0].guard,1);
  assert.equal(new Match([{name:'测试',face:1}],true,rng(44)).habits[0],null);
});
test('protects a final-round advantage and attacks when an identical position is behind',()=>{
  const a=setup([pilot(0,0,2,{kos:2}),pilot(130,0)],{},10);
  const b=setup([pilot(0,0,2),pilot(130,0,0,{kos:2})],{},10);
  for(let i=0;i<8;i++){
    assert.deepEqual(choose(a,i),hold);
    assert.ok(choose(b,i).x>.5);
  }
});
test('a landing near an edge cannot switch to a missing tile after quantisation',()=>{
  const g=new Match([{face:0,name:'测试'}],true,rng(5));
  const pos={x:164.98522628062346,y:-158.7627944162881};
  assert.equal(locate(pos.x,pos.y).id,7);assert.equal(locate(165,-158.8).id,8);
  Object.assign(g.players[0],pos);
  g.map={...map,tiles:map.tiles.filter(id=>id!==8)};
  g.aims=g.players.map(()=>hold);
  for(const p of g.players.slice(1))p.hp=0;
  g.advance();
  assert.equal(locate(g.future[0].x,g.future[0].y).id,7);
  assert.equal(g.future[0].hp,2);
});
test('fast forecast preserves free travel and omits replay allocation work',()=>{
  const players=[{...pilot(-180,0),i:0}],aims=[{x:1,y:0}];
  const live=simulate(players,aims,map,1);
  const quick=simulate(players,aims,map,1,{floor:new Set(map.tiles),danger:new Set()});
  assert.ok(Math.abs(quick.bodies[0].x-(flightRange-180))<1e-6);
  assert.ok(Math.abs(live.bodies[0].x-quick.bodies[0].x)<1e-6);
  assert.equal(quick.frames.length,0);assert.equal(live.frames.length,66);
});
test('two new pilots outperform two legacy pilots with swapped seats',()=>{
  const {old,smart}=tournament(24,3500);
  assert.ok(smart.first>old.first);
  assert.ok(smart.ko>old.ko);
  assert.ok(smart.unforced/smart.decisions<old.unforced/old.decisions);
});
