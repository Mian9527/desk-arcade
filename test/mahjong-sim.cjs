'use strict';
const assert=require('node:assert/strict');
const Game=require('../release/mahjong-game.cjs');
const R=require('../release/public/mahjong/rules.js');
let seed=Number(process.argv[3]||1218)>>>0;
const rand=n=>Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296*n);
const users=Array.from({length:4},(_,i)=>({name:'牌手'+i,face:i}));
function check(g){
  const ids=g.wall.slice();
  let total=0;
  for(const [i,p] of g.players.entries()){
    const full=((g.phase==='play'||g.phase==='exchange'||g.phase==='lack'||g.offer?.rob)&&i===g.turn);
    assert.equal(p.hand.length+3*p.melds.length,full?14:13);
    ids.push(...p.hand,...p.river,...p.won,...p.melds.flatMap(m=>m.ids));
    total+=p.delta;
    assert.equal(p.total,p.delta);
    for(const m of p.melds){
      assert.ok(m.t<27&&R.suit(m.t)!==p.lack);
      assert.equal(m.ids.length,m.kind==='peng'?3:4);
      assert.ok(m.ids.every(id=>R.face(id)===m.t));
    }
  }
  assert.equal(total,0);
  assert.equal(ids.length,g.red?112:108);
  assert.equal(new Set(ids).size,ids.length);
}
for(const mode of ['battle','flow'])for(const red of [false,true]){
  const n=Number(process.argv[2]||100),stats={mode,red,n,hu:0,maxHu:0,multi:0,kongs:0,rob:0,steps:0};
  for(let k=0;k<n;k++){
    const start=seed;
    try{
      const pack=Array.from({length:red?112:108},(_,i)=>i);
      for(let i=pack.length-1;i>0;i--){const j=rand(i+1);[pack[i],pack[j]]=[pack[j],pack[i]]}
      const g=Game.create(users,{mode,red},rand(4),pack,rand(3)+1);
      for(let i=0;;i++){
        check(g);
        if(g.phase==='end')break;
        assert.ok(i<420);
        const choices=Game.pending(g);
        assert.ok(choices.length>0);
        const seat=choices[rand(choices.length)],p=g.players[seat];
        assert.ok(mode==='flow'||!p.hu);
        let cmd=Game.auto(g,seat);
        if(k%4===0){
          if(g.phase==='react'&&rand(3)===0)cmd={op:'pass'};
          if(g.phase==='play'&&rand(3)===0){
            const moves=R.legal(p.hand,p.lack,p.hu,p.drawn);
            cmd={op:'discard',id:moves[rand(moves.length)]};
          }
        }
        if(cmd.op==='discard'&&R.missing(p.hand,p.lack))assert.equal(R.suit(R.face(cmd.id)),p.lack);
        const before=g.log.length;
        Game.act(g,seat,cmd);
        if(g.log.slice(before).filter(x=>x.hu).length>1)stats.multi++;
        stats.steps++;
      }
      const wins=g.log.filter(x=>x.hu).length;
      stats.hu+=wins;
      stats.maxHu=Math.max(stats.maxHu,...g.players.map(p=>p.hu));
      stats.kongs+=g.log.filter(x=>x.kong).length;
      stats.rob+=g.log.filter(x=>x.kind==='抢杠胡').length;
      if(mode==='battle')assert.ok(wins<=3);
      if(mode==='flow')assert.equal(g.wall.length,0);
      for(const i of [0,1,2,3])assert.equal(g.players[i].delta,g.log.reduce((s,e)=>s+e.delta[i],0));
    }catch(err){console.error({mode,red,k,start});throw err}
  }
  console.log(JSON.stringify(stats));
}
