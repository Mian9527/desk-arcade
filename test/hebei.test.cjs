'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/hebei/engine.js');
const rng=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
test('河北 · 石家庄必须缺门，带风字按选项发牌',()=>{
 assert.ok(!E.shape({id:'shi'},[0,1,2,3,4,5,9,10,11,18,19,20,21,21]));
 assert.ok(E.shape({id:'shi'},[0,1,2,3,4,5,9,10,11,12,13,14,16,16]));
 for(const opt of [true,false])assert.equal(E.start('shi',opt).records[0].deck.length,opt?136:108);
});
test('河北 · 唐山混补上沿、下沿和缺将，不递归负牌数',()=>{
 const r={id:'tang',wild:33,opt:true};
 for(const partial of [[7,8,33],[0,1,33],[10,12,33]]){
  const h=[...partial,2,3,4,15,16,17,18,19,20,30,30];
  assert.equal(E.shape(r,h).j,1);
  assert.equal(E.shape(r,h,[],[33]),null);
 }
 assert.ok(E.shape(r,[0,1,2,3,4,5,7,7,7,9,10,11,30,33]));
 assert.equal(E.shape(r,[7,8,33,3,4,5,9,10,11,30,30],[{kind:'碰',tiles:[18,18,18]}]),null);
 assert.deepEqual([8,17,26,30,33].map(E.successor),[0,9,18,27,31]);
});
test('河北 · 保定够八与七对特例',()=>{
 const h=[0,0,1,1,2,2,9,9,10,10,11,11,27,27];
 assert.equal(E.shape({id:'bao'},h),null);
 assert.ok(E.shape({id:'bao',opt:true},h));
 assert.ok(E.shape({id:'bao'},[0,1,2,3,4,5,6,7,8,9,9,9,31,31]));
});
test('河北 · 回放拒绝改牌、非法出牌和缺少牌墙',()=>{
 const g=E.start('tang',false,8,rng(4));
 const snapshot=()=>JSON.parse(E.save(g));
 for(const edit of [r=>r.deck[0]=35,r=>r.moves.push('胡.45'),r=>delete r.deck]){
  const p=snapshot();edit(p.records[0]);assert.equal(E.restore(JSON.stringify(p)),null);
 }
 assert.throws(()=>E.move(g,'胡.45'));
 assert.deepEqual(E.restore(E.save(g)),g);
});
for(const id of ['shi','tang','bao'])test('河北 · '+id+' 八局守恒、合法应手和存档重建',()=>{
 const rand=rng(125),g=E.start(id,true,8,rand);
 for(let i=0;i<8;i++){
  if(i)E.next(g,rand);
  const s=g.round;
  while(!s.result){
   assert.ok(g.records[i].moves.length<300);
   const v=E.view(s),m=E.recommend(v,E.choices(s));
   assert.ok(!('wall'in v)&&!('players'in v));
   E.move(g,m.key);
   const cards=s.players.flatMap(p=>[...p.h,...p.river,...E.tiles(p.ms)]).concat(s.wall);
   if(s.marker>=0)cards.push(s.marker);
   assert.deepEqual(E.tally(cards),Array(34).fill(4));
   if(g.records[i].moves.length===7)assert.deepEqual(E.restore(E.save(g)),g);
  }
  assert.equal(g.scores.reduce((a,b)=>a+b),0);
 }
 assert.throws(()=>E.next(g,rand));assert.deepEqual(E.restore(E.save(g)),g);
});
