import {start,step} from '../rules.mjs'
import {piece} from '../roster.mjs'

// 两队沿中线对称。两列空场留给前排接近，后排分居两翼。
const formation=[[0,17],[1,24],[3,10],[37,1],[38,0],[39,40],[40,34],[41,33]]
function ready(seed){
  const s=step(start('showcase',seed,'studio'),'pick',0)
  s.squad=formation.map(([id,pos])=>({...piece(s,id,pos,2),captain:id===0}))
  const line=formation.map(([id,pos],i)=>({
    id,uid:-1-i,pos:pos+7-2*(pos%8),star:2,gear:[]
  }))
  s.rival={name:'镜像队',boss:-1,line,spots:[11,35],stage:0,twist:-1}
  return step(s,'fight')
}

// 合拍和后援治疗先于个人行动。施法按规则给出的 span 划分，复读仍是同一次出手。
function actionsOf(before,after){
  const {fx,turns}=after
  const old=new Map(before.units.map(u=>[u.uid,u]))
  const units=new Map(after.units.map(u=>[u.uid,u]))
  const actions=[]
  const startsTurn=e=>['hit','miss','crit','skill'].includes(e.type)
  let i=0
  while(i<fx.length&&!startsTurn(fx[i])){
    const e=fx[i],end=i+1+(e.span||0)
    actions.push({type:e.type,uid:e.source,target:e.target,from:e.from,to:e.to,
      end:units.get(e.source).pos,fx:fx.slice(i,end)})
    i=end
  }
  for(const [uid,type,aim=null,origin,dest] of turns){
    const unit=units.get(uid)
    const start=i
    if(type==='cast'){
      while(fx[i]?.type==='skill'&&fx[i].source===uid)i+=1+fx[i].span
    }else if(type==='attack'){
      i++
      while(i<fx.length&&!startsTurn(fx[i]))i++
    }
    const events=fx.slice(start,i)
    // 突袭会跳到后排，吸电会临时改目标。命中位置以当时的事件为准。
    const impact=events.find(e=>e.type!=='skill'&&e.source===uid&&units.get(e.target).side!==unit.side)
    const target=impact?.target??aim
    const from=origin??events[0]?.from??old.get(uid)?.pos??unit.pos
    const to=dest??impact?.to??events[0]?.to??old.get(target)?.pos??from
    actions.push({type,uid,target,from,to,end:unit.pos,fx:events})
  }
  return actions
}

// 每次 step 都返回独立状态。暂停、跳拍和重看只移动视角，不在这里写玩家存档。
export function buildMatch(seed=23){
  let s=ready(seed)
  const initial=s.fight,frames=[]
  while(s.phase==='battle'){
    const before=s.fight
    s=step(s,'tick')
    const after=s.fight
    const {beat,fx,turns}=after
    frames.push({beat,before,after,fx,turns,actions:actionsOf(before,after)})
  }
  return {seed,initial,frames,spots:s.rival.spots,result:{won:s.fight.won,beat:s.fight.beat}}
}
