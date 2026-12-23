'use strict';
const S=require('./public/spy/engine.js');
module.exports={
  max:4,kind:'spy',seats:(_,n)=>n,scripts:['engine.js','game.js'],
  help:'2～4 名特工秘密编排三步，夺取文件并返回自己的撤离点。',
  create(_,n){
    const s=S.start(n);
    return {frame:()=>({
      turn:-1,round:s.round,status:'第 '+s.round+' / 12 轮',
      scores:s.pos.map((_,i)=>Number(i===s.winner)),
      details:s.pos.map((_,i)=>i+1+' 号特工'+(s.owner===i?' · 持密':'')+(s.orders[i]?' · 已锁定':'')),
      finish:s.finish,winner:s.winner,
      view(i){
        // The shared archive persists each seat projection and publishes only sealed films.
        const mission=S.view(s,i);
        mission.match=s.record.id;
        mission.rules=s.record.rules;
        if(this.finish){
          if(!s.record.end)S.conclude(s,this.finish,this.winner);
          mission.record=S.publicRecord(s.record);
        }
        return {mission};
      },answer:(data,i)=>S.submit(s,i,data)
    })};
  }
};
