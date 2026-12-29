// 只读取玩家眼前的商店、队员和行程。每一步都可经 board.ego.mjs 按钮映射重演。
import {heroes,bench,standing,bonds,cues} from '../roster.mjs'
import {step,roomFor} from '../rules.mjs'
import {gearLimit,shopPrice,rollPrice,trainPrice} from '../challenge.mjs'

function recruit(s) {
  const team=standing(s)
  const tag=cues[s.leader][2]
  const count=bonds(team)
  const choices=[]
  for(const [slot,id] of s.shop.entries()){
    if(id==null||shopPrice(s,id)>s.gold||!roomFor(s,id))continue
    const own=s.squad.filter(u=>u.id===id)
    if(own.some(u=>u.star===3)||(!own.length&&team.length===s.cap))continue
    const hero=heroes[id]
    const score=hero.cost+hero.tags.filter(t=>count[t]%2).length*2
      +Number(hero.tags.includes(tag))*4+Number(id===s.leader)*6
      +Number(own.length>0)*3+Number(own.filter(u=>u.star===1).length===2)*12
    choices.push({slot,score})
  }
  return choices.sort((a,b)=>b.score-a.score)[0]?.slot
}

function deploy(s) {
  const team=standing(s)
  if(team.length>=s.cap)return
  const u=s.squad.find(u=>bench(u.pos)&&!team.some(v=>v.id===u.id))
  if(!u)return
  // 保持两两相邻，优先站中场、避开左底线和三人同行。
  const cols=heroes[u.id].range===1?[3,2,1]:[1,2,3]
  for(const row of [2,3,1,4,0,5]){
    const peers=team.filter(v=>Math.floor(v.pos/8)===row)
    if(peers.length>=2)continue
    const col=cols.find(c=>!peers.some(v=>v.pos%8===c))
    return [u.pos,8*row+col]
  }
}

export function* challengePilot(s) {
  const act=(action,input=0)=>{
    s=step(s,action,input)
    return {action,input,state:s}
  }
  while(s.phase!=='end'){
    if(s.phase==='route'){
      const [free,gift,scene]=s.routes
      const heal=free===3&&s.hp<=85
      const guest=gift===6&&roomFor(s,s.guest)
      const boost=scene===7||scene===9
      yield act('route',heal?0:boost||scene===11?2:guest?1:0)
    }else if(s.phase==='location')yield act('spot',1)
    else if(s.phase==='perk'){
      const choice=s.offer.findIndex(key=>key==='star'+s.leader||key==='shield'||key==='free'||key==='tight'||key.startsWith('all'))
      yield act('perk',choice<0?0:choice)
    }else if(s.phase==='plan'){
      while(s.cap<8&&s.gold>=trainPrice(s)+3)yield act('train')
      const reserve=s.month<7?5:s.month<24?20:0
      for(let round=0;round<9;round++){
        let move,slot
        while((move=deploy(s)))yield act('move',move)
        while((slot=recruit(s))!=null){
          yield act('buy',slot)
          while((move=deploy(s)))yield act('move',move)
        }
        if(round===8||s.gold<rollPrice(s)+reserve+3)break
        yield act('reroll')
      }
      while(s.bag.filter(id=>id<10).length>=2){
        const indices=s.bag.flatMap((id,i)=>id<10?[i]:[])
        yield act('craft',indices.slice(0,2))
      }
      while(s.bag.some(id=>id>=10)){
        const next=standing(s).find(u=>u.gear.length<gearLimit(s))
        if(!next)break
        yield act('equip',[s.bag.findIndex(id=>id>=10),next.pos])
      }
      yield act('fight')
    }else if(s.phase==='battle'){
      if(s.fight.beat>=3&&s.fight.cues)yield act('cue')
      if(s.phase==='battle')yield act('tick')
    }else if(s.phase==='result')yield act('next')
    else throw Error(s.phase)
  }
}
