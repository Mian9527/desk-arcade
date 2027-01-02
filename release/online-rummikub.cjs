'use strict';
const {randomInt,randomUUID}=require('node:crypto');
const R=require('./public/rummikub/engine.js');
// The shared turnGuess protocol pauses on disconnect and never substitutes a bot.
module.exports={
 guide:true,max:4,kind:'turnGuess',seats:(_,n)=>n,options:{},scripts:['/arcade-new.js','/puzzle-sound.js','engine.js','journal.js','desk.js','online.js'],
 help:'2 至 4 人轮流组牌。首次至少 30 点，开门后可重排。先出完手牌获胜。',
 create(opts,n){
  const fresh=Array(n).fill(null);
  let state=R.create(randomInt(2**32),{players:n},randomUUID());
  return {
   archiveAnswer:()=>R.copy(state),
   frame(){
    const s=state,end=s.result,markers=fresh.slice();
    return {
     turn:end?-1:s.turn,round:s.round,scores:end?.scores??Array(n).fill(0),
     winner:end?.winners.length===1?end.winners[0]:undefined,
     status:'第 '+s.round+' 轮 · 余 '+s.pool.length+' 张 · '+s.hands.map((h,i)=>(i+1)+' 号 '+h.length+' 张'+(s.opened[i]?' ✓':'')).join('　'),
     finish:end?(end.reason==='blocked'?'全桌过牌，':'')+end.winners.map(i=>(i+1)+' 号').join('、')+'获胜。'+end.scores.map((v,i)=>(i+1)+' 号 '+Number(v.toFixed(2))+' 分').join('，'):'',
     view:seat=>({freshTile:markers[seat],tiles:s.hands[seat].slice(),remaining:s.pool.length,groups:R.copy(s.groups),opened:s.opened.slice()}),
     answer(data,seat){
      if(s!==state||seat!==s.turn)throw Error('回合已变更');
      if(!data||Object.keys(data).some(k=>k!=='type'&&(k!=='groups'||data.type!=='play')))throw Error('动作格式无效');
      state=R.apply(s,data);
      fresh[seat]=data.type==='draw'?s.pool[0]??null:null;
     }
    };
   }
  };
 }
};
