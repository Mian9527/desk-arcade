// 仅走玩家可见操作，供整局回归和离线强度抽样用。
import {heroes, home, bench, standing} from '../roster.mjs'
import {step, start, roomFor} from '../rules.mjs'
const empty = (s,pos)=>!s.squad.some(u=>u.pos===pos)
export function* pilot(s,{talent='normal',limit=100,perkSlot}={}) {
  const act=(a,i)=>{s=step(s,a,i);return {action:a,input:i,state:s}}
  const strong=talent==='strong'
  while(s.phase!=='end'&&s.month<=limit){
    if(talent==='route'&&s.mode!=='studio'){
      if(s.phase==='route'){
        yield act('route',s.month<=3?[1,s.squad[0].uid]:s.month===4?1:0)
      }else if(s.phase==='plan'){
        if(s.month===3&&!s.crafts){
          yield act('craft',[s.bag.indexOf(0),s.bag.indexOf(1)])
          yield act('equip',[s.bag.length-1,s.squad[0].pos])
        }
        yield act('fight')
      }else if(s.phase==='battle')yield act('tick')
      else if(s.phase==='perk')yield act('perk',perkSlot??0)
      else if(s.phase==='result')yield act('next')
      else throw Error(s.phase)
      continue
    }
    if(s.phase==='route') {
      const guest=s.routes[1]===6&&roomFor(s,s.guest)
      const items=s.routes[1]===4||s.routes[1]===5&&s.gold>=12
      yield act('route',s.routes[2]===11?2:guest||items?1:0)
    }else if(s.phase==='location')yield act('spot',1)
    else if(s.phase==='perk')yield act('perk',perkSlot??(strong&&s.month%2?1:0))
    else if(s.phase==='event')yield act('story',0)
    else if(s.phase==='plan'){
      if(s.mode==='studio'){
        if(s.wins+s.losses===0){
          yield act('band',2)
          yield act('setBoss',8)
          yield act('format',4)
          yield act('recast',[s.squad[1].pos,29])
          yield act('craft',[0,1])
          yield act('equip',[8,s.squad[0].pos])
        }else{
          const u=s.squad[1]
          yield act('move',[u.pos,40])
        }
        yield act('fight')
        continue
      }
      const spend=strong?(s.month>8?12:5):7
      if(talent!=='novice'){
        for(let n=0;n<2&&s.gold>=spend&&s.cap<8;n++)yield act('train')
      }
      for(let j=0;j<(strong?7:1);j++){
        const group=heroes[s.leader].tags
        const match=id=>heroes[id].tags.filter(k=>group.includes(k)).length
        const own=id=>s.squad.filter(u=>u.id===id)
        const weight=id=>(own(id).length?10:0)+match(id)*2+heroes[id].cost+(id===s.leader?4:0)
        const order=[0,1,2,3,4].filter(i=>s.shop[i]!=null).sort((a,b)=>weight(s.shop[b])-weight(s.shop[a]))
        for(const i of order){
          const id=s.shop[i]
          const wanted=own(id).length&&!own(id).find(u=>u.star===3)
          if(heroes[id].cost>s.gold||!roomFor(s,id)||!wanted&&s.squad.length>=s.cap)continue
          yield act('buy',i)
          const list=s.squad.filter(u=>bench(u.pos)).sort((a,b)=>b.star-a.star)
          for(const u of list){
            if(standing(s).length>=s.cap)break
            const row=heroes[u.id].range===1?[3,2,1,0]:[1,0,2,3]
            const p=row.flatMap(c=>[2,3,1,4,0,5].map(r=>r*8+c)).find(pos=>empty(s,pos))
            yield act('move',[u.pos,p])
          }
        }
        if(!strong||s.gold<=spend||j===6)break
        yield act('reroll')
      }
      if(talent!=='novice'){
        while(s.bag.filter(i=>i<10).length>=2){
          const ids=s.bag.map((id,i)=>id<10?i:-1).filter(i=>i>=0)
          yield act('craft',ids.slice(0,2))
        }
        while(s.bag.some(i=>i>=10)&&standing(s).some(u=>u.gear.length<2)){
          const u=standing(s).find(x=>x.gear.length<2)
          yield act('equip',[s.bag.findIndex(i=>i>=10),u.pos])
        }
      }
      yield act('fight')
    }else if(s.phase==='battle'){
      if(s.fight.beat>=4&&s.fight.cues&&talent!=='novice')yield act('cue')
      // 画面每拍只接受一次救场。「再来亿遍」的第二次要等下一拍才可按。
      if(s.phase==='battle')yield act('tick')
    }else if(s.phase==='result')yield act(s.mode==='studio'&&s.wins+s.losses===1?'again':'next')
    else throw Error(s.phase)
  }
}
export function run(mode,seed,difficulty,captain,talent,limit) {
  let s=step(start('demo',seed,mode,difficulty),'pick',captain)
  const path=[]
  for(const {state} of pilot(s,{talent,limit})){
    if(state.phase==='result'||state.phase==='end')path.push([state.fight.won,state.fight.beat,state.hp,state.month])
    s=state
  }
  return {s,path}
}
