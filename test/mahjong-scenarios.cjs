'use strict';
const assert=require('node:assert/strict');

// Resume from the game's own save after the first few actions, then let the
// table's normal recommendation logic finish a hand. Wall time is irrelevant.
function playHand(state,{save,load,step,score,max=360}){
  const replay=()=>{
    const raw=save(state);
    const copy=load(raw);
    assert.ok(copy,'本局应能续玩');
    assert.deepEqual(save(copy),raw,'恢复不能改变发牌或行牌记录');
    return copy;
  };
  let turns=0;
  while(!score(state)){
    if(turns===3)state=replay();
    assert.ok(turns<max,'一局应当正常结束');
    step(state);
    turns++;
  }
  const delta=score(state);
  assert.ok(turns>0);
  assert.ok(Array.isArray(delta)&&delta.length>=2&&delta.every(Number.isFinite));
  assert.equal(delta.reduce((sum,x)=>sum+x,0),0,'各家收付相抵');
  assert.deepEqual(score(replay()),delta,'重载后的结算应完全一致');
  return state;
}
function rng(seed){
  let value=seed>>>0;
  return ()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296);
}
module.exports={playHand,rng};
