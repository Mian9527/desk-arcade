'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const J=require('../release/public/junqi/engine.js'),AI=require('../release/public/junqi/brain.js'),M=require('../release/public/junqi/match.js');
const piece=(side,rank,down=false)=>({side,rank,down,moved:false,wins:0});
function empty(mode='dark',table){
 const s=J.create({mode,table,seed:43});if(s.setup)J.ready(s);
 s.board.fill(null);s.seats=s.active.map((_,i)=>i);return s;
}
test('四桌布子、整理与部署限制',()=>{
 for(const mode of Object.keys(J.modes)){
  const s=J.create({mode,seed:2}),{nodes}=J.map(s);
  assert.equal(nodes.length,mode==='four'?129:60);
  for(let i=0;i<s.active.length;i++)assert.deepEqual(J.ranks.map((_,r)=>s.board.filter(p=>p?.side===i&&p.rank===r).length),J.counts);
  for(const n of nodes)if(n.camp)assert.equal(s.board[n.id],null);
  if(s.setup){
   const flag=s.board.findIndex(p=>p?.rank===0);
   assert(nodes[flag].hq);assert(!J.canSwap(s,flag,0));
   assert.throws(()=>J.deploy(s,Array(25).fill(2)));
   J.deploy(s,J.layout(s));J.ready(s);assert(!J.canSwap(s,0,1));
  }
 }
});
test('铁路阻挡、桥梁、转轨、行营及锁营',()=>{
 const s=empty(),[a,b]=J.map(s).fields;
 s.board[20]=piece(0,8);
 assert(J.targets(s,20).includes(b[4][4]));
 assert(!J.targets(s,20).includes(3));
 s.board[20].rank=1;assert(J.targets(s,20).includes(3));
 s.board[20].rank=10;assert(!J.targets(s,20).includes(3));s.table='flight';assert(J.targets(s,20).includes(3));
 s.board[20].rank=7;s.board[10]=piece(0,2);assert(!J.targets(s,20).includes(0));
 s.board[0]=piece(0,4);assert(J.targets(s,0).includes(a[1][1]));s.board[6]=piece(1,2);assert(!J.targets(s,0).includes(6));
 s.board[26]=piece(0,3);assert.equal(J.targets(s,26).length,0);s.table='loose';assert(J.targets(s,26).length);
});
test('四角弧线可通行，对家不互击，双明可见，失旗退场后继续',()=>{
 const s=empty('four','double'),[a,b,c,d]=J.map(s).fields;
 s.board[a[4][0]]=piece(0,8);assert(J.targets(s,20).includes(b[4][4]));
 s.board[c[0][4]]=piece(2,7);assert(!J.targets(s,20).includes(c[0][4]));
 assert.equal(J.view(s).board[c[0][4]].rank,7);
 s.table='classic';assert.equal(J.view(s).board[c[0][4]].rank,-1);
 s.board[b[0][4]]=piece(1,0);s.board[b[5][0]]=piece(1,2);s.board[d[0][0]]=piece(3,6);
 assert(J.play(s,[20,b[0][4]]));assert(!s.active[1]);assert.equal(s.board[b[5][0]],null);assert.equal(s.turn,2);assert.equal(s.result,null);
});
test('碰撞、灭雷、亮旗、夺旗奖励与困毙',()=>{
 assert.equal(J.fight(1,11),1);assert.equal(J.fight(9,11),-1);assert.equal(J.fight(1,11,'blast'),0);
 assert.equal(J.fight(10,11),0);assert.equal(J.fight(8,8),0);assert.equal(J.fight(8,7),1);
 for(const table of ['classic','blast']){
  const s=empty('dark',table);s.board[0]=piece(0,10);s.board[1]=piece(1,9);
  s.board[2]=piece(1,0);s.board[3]=piece(0,6);s.board[30]=piece(1,2);
  assert(J.play(s,[0,1]));assert.equal(J.view(s,0).board[2].rank,0);
  assert(J.play(s,[30,31]));assert(J.play(s,[3,2]));assert.deepEqual(s.result.score,[table==='classic'?3:4,0]);
 }
 const s=empty();s.board[0]=piece(0,4);s.board[26]=piece(1,0);
 assert(J.play(s,[0,1]));assert.match(s.result.reason,/无棋/);
});
test('翻棋按本人连续同色、工兵定色与全翻限制',()=>{
 const s=empty('flip');s.seats=[-1,-1];
 [1,0,1,0].forEach((side,i)=>s.board[i]=piece(side,3,true));
 assert(!J.play(s,[0,1]));for(let i=0;i<3;i++)assert(J.play(s,[-1,i]));
 assert.deepEqual(s.seats,[1,0]);assert(!J.targets(s,2).includes(3));
 const t=empty('flip','engineer');t.seats=[-1,-1];t.board[0]=piece(1,1,true);t.board[1]=piece(0,0,true);
 assert(J.play(t,[-1,0]));assert.deepEqual(t.seats,[1,0]);
 t.board[1].down=false;t.board[2]=piece(1,2,true);assert(!J.targets(t,0).includes(1));
 t.mines[0]=0;assert(J.targets(t,0).includes(1));t.table='all';assert(!J.targets(t,0).includes(1));
 t.board[2].down=false;assert(J.targets(t,0).includes(1));
});
test('暗子互换后电脑视图与建议完全一致',()=>{
 for(const mode of ['dark','four','flip']){
  const s=J.create({mode,seed:3});if(s.setup)J.ready(s);
  const before=J.view(s);assert(!('seed' in before));assert(!('formation' in before));
  const i=mode==='flip'?0:30,j=mode==='flip'?30:31;
  [s.board[i],s.board[j]]=[s.board[j],s.board[i]];
  assert.deepEqual(J.view(s),before);
  assert.deepEqual(AI.choose(before,J.random(3)),AI.choose(J.view(s),J.random(3)));
 }
});
test('随机合法走到终局，电脑逐桌走完，校验回放',()=>{
 for(const mode of Object.keys(J.modes))for(const fast of [true,false]){
  const rng=J.random(78),s=J.create({mode,fast,seed:37});if(s.setup)J.ready(s);
  while(!s.result){
   const v=J.view(s),a=J.actions(v);assert(a.length&&s.ply<J.limit(s));
   assert(J.play(s,fast?a[Math.floor(rng()*a.length)]:AI.choose(v,rng)));
  }
  assert(!J.play(s,[0,1]));assert.deepEqual(J.restore(J.encode(s)),s);
 }
});
test('联赛轮换、拒写、损坏存档与新桌重置',()=>{
 const m=M.start({mode:'open',seed:7,fast:true},5),store={setItem(k,v){this.v=v},getItem(){return this.v}};
 for(let i=0;i<5;i++){
  const s=m.games.at(-1);assert.equal(s.start,i%2);J.ready(s);
  while(!s.result)assert(J.play(s,J.actions(s)[0]));
  assert.equal(M.next(m,20+i),i<4);
 }
 assert(M.score(m).some(Boolean));assert(M.save(m,store));assert.deepEqual(M.load(store),m);
 assert.equal(M.save(m,{}),false);store.v='{';assert.equal(M.load(store),false);
 const fresh=M.start({});assert.deepEqual(M.score(fresh),[0,0]);assert.equal(fresh.games[0].ply,0);
 assert(M.save(fresh,store));assert.deepEqual(M.load(store),fresh);
});
test('短局存军判分与连续无交战和局',()=>{
 const s=empty();s.board[0]=piece(0,4);s.board[30]=piece(1,5);s.quiet=69;
 assert(J.play(s,[0,1]));assert.equal(s.result.winner,-1);
 const a=empty();a.fast=true;a.ply=47;a.board[0]=piece(0,2);a.board[26]=piece(0,0);a.board[30]=piece(1,4);
 assert(J.play(a,[0,1]));assert.deepEqual(a.result.strength,[11,1]);assert.equal(a.result.winner,0);
});
