'use strict'
const {randomInt}=require('node:crypto')
require('./public/rail/engine.js')
require('./public/rail/journal.js')
const R=globalThis.Rail,L=globalThis.RailLog
module.exports={
 min:2,max:4,kind:'rail',seats:()=>4,scripts:['engine.js','journal.js','game.js'],onlineOnly:true,requirePresent:true,
 help:'2～4 人各用自己的设备竞股修路，空席由电脑补齐。封标前不能看到其他人的报价。八轮结束按个人资产排名。断线暂停，30 秒内可回座。邀请链接仅含房号。教学独立，不提供同屏对局。',
 create(_,count,humans){
  if(count!==4||humans<2||humans>4)throw Error('需要2至4名联机玩家')
  const log=L.start(randomInt(1,999999999),humans,'联机')
  const current=()=>L.read(log).state
  return {
   archiveAnswer:()=>structuredClone(log),
   frame(){
    const s=current(),end=s.phase==='final'
    return {turn:end?-2:s.player,round:end?8:s.t+1,scores:end?s.end:s.scores,
     finish:end?'铁路经营结束，最高资产 '+Math.max(...s.end).toFixed(1)+' 元':'',winner:end?log.result.winners[0]:undefined,
     status:end?'八轮结算':'第 '+(s.t+1)+' 轮 · '+({bid:'密封报价',trade:'股份转卖',build:'线路建设',report:'运输结算'}[s.phase]),
     view(me){
      const z=structuredClone(s)
      if(me!==s.player){delete z.options;delete z.suggest;delete z.cs;delete z.buy;delete z.sell;delete z.prices}
      return {rail:z,railPeople:humans}
     },
     answer(data,seat){
      if(end||seat!==s.player||data?.key!==s.key)throw Error('行动阶段已变化')
      L.act(log,data.action)
     },
     auto(){if(!end)L.act(log,s.suggest)}
    }
   }
  }
 }
}
