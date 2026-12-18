'use strict';
const {create,auto,act}=require('../release/gdy-game.cjs');
const assert=require('node:assert/strict');
function run(n,seed){
  const size=n>=5?108:54;
  const deck=Array.from({length:size},(_,i)=>i);
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const flags=seed%16;
  for(let i=size-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [deck[i],deck[j]]=[deck[j],deck[i]];
  }
  const rules={all:!!(flags&1),forced:!!(flags&2),short:!!(flags&4),wildTwo:!!(flags&8)};
  const g=create(Array.from({length:n},(_,i)=>({name:String(i),face:i})),rules,Math.floor(n*random()),deck);
  while(g.phase==='play'){
    assert.ok(g.log.length<size*n);
    act(g,g.turn,auto(g));
  }
  const spent=g.log.flatMap(e=>e.move?.cards||[]);
  const cards=[...g.deck,...g.players.flatMap(p=>p.hand),...spent].sort((a,b)=>a-b);
  assert.equal(cards.length,size);
  assert.ok(cards.every((id,i)=>i===id));
  assert.equal(g.players.reduce((t,p)=>t+p.delta,0),0);
  assert.ok(g.winner<0||g.players[g.winner].hand.length===0);
  return {moves:g.log.length,rounds:g.trick,won:g.winner===g.dealer,draw:g.winner===-1,bombs:g.bombs};
}
if(require.main===module){
  const count=Number(process.argv[2])||200;
  for(let n=2;n<=6;n++){
    const games=Array.from({length:count},(_,i)=>run(n,17012+i));
    const avg=k=>(games.reduce((s,g)=>s+g[k],0)/count).toFixed(2);
    console.log(n+'人',count+'局','平均操作',avg('moves'),'平均圈数',avg('rounds'),'平均炸弹',avg('bombs'),'平局',games.filter(g=>g.draw).length,'最长',Math.max(...games.map(g=>g.moves)));
  }
}
module.exports={run};
