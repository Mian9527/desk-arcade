// 实机与离线共用同一套玩家操作。开战后不按救场，方便复现换招前后的差异。
import {step} from '../rules.mjs'
import {fanPreview} from '../growth.mjs'
import {routeOptions} from '../journey.mjs'
import {pilot} from './pilot.mjs'

export function* opening(s){
  const [lead,mate]=s.squad
  for(const [action,input] of [['fuse',[lead.pos,mate.pos]],['switchMove',null]]){
    const value=input??[lead.pos,s.squad[0].learned[0]]
    s=step(s,action,value)
    yield {state:s,action,input:value}
  }
}

export function* play(s){
  function act(action,input){
    s=step(s,action,input)
    return {state:s,action,input}
  }
  let fan=false
  for(let n=0;n<150&&s.phase!=='end';n++){
    if(s.mode==='studio'){
      if(!fan&&!fanPreview(s).error){
        yield act('convert')
        fan=true
      }
      yield act('fight')
    }else{
      if(s.phase==='result')yield act('next')
      if(s.phase==='route'&&s.month<=3){
        // 队长已有融合招式。用 UID 给另一位队员理发、拜师，避免同名时误选。
        const slot=s.routes.findIndex(k=>k===12||k===13)
        if(slot>=0){
          const target=routeOptions(s,s.routes[slot]).find(o=>
            !o.disabled&&!s.squad.find(u=>u.uid===o.value).learned?.length)
          if(target)yield act('route',[slot,target.value])
        }
      }
      for(const turn of pilot(s,{limit:150})){
        if(turn.action==='fight'){
          if(!fan&&!fanPreview(s).error){
            yield act('convert')
            fan=true
          }
          yield act('fight')
          break
        }
        s=turn.state
        yield turn
        if(s.phase==='end')break
      }
    }
    while(s.phase==='battle')yield act('tick')
    if(s.mode==='studio')yield act('next')
  }
  if(s.phase!=='end')throw Error('未能结束整局')
}
