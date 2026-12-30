import {standing} from '../roster.mjs'
import {opponents} from '../rivals.mjs'
import {stats} from '../fight.mjs'
import {createScore} from '../showcase3d/arena/score.mjs'

// 备战只取场上摆放的牌。实际开战以落盘的 fight 为准，不能在这里触发突袭和孵化。
function lineup(s,opening){
  const active=new Map(opening?.units.map(u=>[u.uid,u]))
  const units=[standing(s),opponents(s)].flatMap((team,side)=>team.map(u=>
    active.has(u.uid)?{...active.get(u.uid),pos:u.pos}:stats(s,u,side)))
  return {beat:0,units,turns:[],fx:[]}
}

function opening(before,after){
  const positions=new Map(before.units.map(u=>[u.uid,u.pos]))
  const actions=[]
  for(const {uid,pos} of after.units){
    const from=positions.get(uid)
    if(from!=null&&from!==pos)actions.push({type:'advance',leap:true,uid,from,to:pos,end:pos,fx:[]})
  }
  for(const e of after.fx)actions.push({type:e.type,uid:e.source,target:e.target,
    from:e.from,to:e.to,end:e.from,fx:[e]})
  return actions
}

// turns 含无特效的走位，fx 含没有轮次的赛制、合拍、召唤和持续效果。
// 二者都按记录顺序消费。单次出手中的复读可夹着装备孵出的鸡。
function actionsOf({units,turns,fx}){
  const team=new Map(units.map(u=>[u.uid,u]))
  const actions=[]
  let i=0
  const startsTurn=e=>['hit','crit','miss','skill'].includes(e.type)
  function append(type,events){
    const head=events[0],u=team.get(head.source)
    const impact=type==='cast'||type==='cue'?events.find(e=>e.type!=='skill'&&
      e.source===u.uid&&team.get(e.target).side!==u.side):null
    actions.push({type,uid:u.uid,target:impact?.target??head.target,
      from:head.from,to:impact?.to??head.to,end:u.pos,fx:events})
  }
  function support(){
    while(i<fx.length&&!startsTurn(fx[i])){
      const start=i,head=fx[i]
      i+=1+(head.span??0)
      append(head.type,fx.slice(start,i))
    }
  }
  support()
  for(const [uid,type,target,from,to] of turns){
    if(type==='advance'){
      actions.push({type,uid,target,from,to,end:team.get(uid).pos,fx:[]})
      continue
    }
    if(type!=='cast'&&type!=='attack')continue
    const start=i
    if(type==='cast'){
      while(fx[i]?.type==='skill'&&fx[i].source===uid){
        i+=1+fx[i].span
        while(fx[i]?.type==='egg'&&fx[i].source===uid)i++
      }
    }else{
      i++
      while(i<fx.length&&!startsTurn(fx[i]))i++
    }
    append(type,fx.slice(start,i))
    support()
  }
  return actions
}

// 一拍内可能先击退、再走位、又跳斩。倒读下一次记载的真实格子即可确定
// 击退停在哪里，不重走寻路，不用拍末位置代替中间的起手位置。
function locateMoves({before,after,actions},twist){
  const pos=new Map(after.units.map(u=>[u.uid,u.pos]))
  for(let i=actions.length-1;i>=0;i--){
    const a=actions[i]
    if(a.type==='twist'&&twist===6){
      a.slides=before.units.filter(u=>u.hp&&pos.has(u.uid)&&u.pos!==pos.get(u.uid))
        .map(u=>({uid:u.uid,from:u.pos,to:pos.get(u.uid)}))
      continue
    }
    if(a.type==='twist'&&twist===4||a.type==='cue'){
      a.slides=[]
      for(const e of a.fx){
        if(e.type==='wind'&&e.source===e.target){
          a.slides.push({uid:e.target,from:e.from,to:e.to,air:true})
        }else if(e.type==='steam'&&e.text==='退'){
          const start=before.units.find(u=>u.uid===e.target)
          a.slides.push({uid:e.target,from:start.pos,to:e.to})
        }
      }
    }
    // 从出招记录识别招式，兼容借招、替补救场和合拍的双方。
    if(a.type==='cast'&&a.fx[0].moveId===4)a.phone='voice'
    if(a.type==='cue'&&after.turns.some(([,kind,id])=>kind==='cue'&&id===4))a.phone='band'
    if(a.type==='duet'&&after.units.find(u=>u.uid===a.uid)?.id===4){
      const partner=after.units.find(u=>u.uid===a.target)?.id
      if(partner===28)a.phone='screen'
      if(partner===6)a.phone='scan'
    }
    if(a.type==='cast'&&a.fx[0].moveId===5)a.dub='pitch'
    if(a.type==='cue'&&after.turns.some(([,kind,id])=>kind==='cue'&&id===5))a.dub='rewind'
    if(a.type==='duet'){
      const first=after.units.find(u=>u.uid===a.uid)?.id
      const second=after.units.find(u=>u.uid===a.target)?.id
      if(first===8&&second===16)a.stunt='foam'
      if(first===8&&second===32)a.stunt='retake'
      if(first===12&&second===3)a.taiji='taiBolt'
      if(first===12&&second===14)a.taiji='taiSpring'
      if(first===5||second===5){
        a.dub=({3:'snap',9:'whistle',6:'knock',7:'stereo'})[first===5?second:first]
        a.speaker=first===5?a.uid:a.target
      }
    }
    if(a.type==='cast'&&a.fx[0].moveId===6)a.market='split'
    if(a.type==='cue'&&after.turns.some(([,kind,id])=>kind==='cue'&&id===6))a.market='share'
    if(a.phone==='scan')a.market='weigh'
    if(a.dub==='knock')a.market='tap'
    a.jump=a.type==='cast'&&a.fx.some(e=>e.type==='slash'&&e.source===a.uid)
    for(let j=a.fx.length-1;j>=0;j--){
      const e=a.fx[j],to=pos.get(e.target)
      if(e.type==='revive'){
        // 装备原地复活发生在击退之前，援助复活则允许从另一格重新上台。
        if(e.source===e.target&&to!=null&&to!==e.to){
          a.pushed??={}
          a.pushed[j]=to
        }
        pos.delete(e.target)
        continue
      }
      if(to!=null&&to!==e.to&&['burst','ball','melon','steam','wind','slash'].includes(e.type)&&
        (e.n>0||e.text==='挡')){
        a.pushed??={}
        a.pushed[j]=to
      }
      pos.set(e.target,e.to)
    }
    pos.set(a.uid,a.from)
  }
}

export function createLiveScore(previous,current){
  const after=current.fight??lineup(current)
  const consecutive=previous&&previous.id===current.id&&previous.initial===current.initial&&
    previous.seq+1===current.seq&&previous.month===current.month
  const open=consecutive&&previous.phase==='plan'&&current.phase==='battle'&&after.beat===0
  const play=consecutive&&previous.phase==='battle'&&(previous.fight.beat+1===after.beat||
    (previous.fight.beat===after.beat&&previous.fight.cues-1===after.cues))
  const before=open?lineup(previous,after):play?previous.fight:after
  const frame={beat:after.beat,before,after,fx:open||play?after.fx:[],turns:play?after.turns:[],
    actions:open?opening(before,after):play?actionsOf(after):[],still:!open&&!play}
  if(play)locateMoves(frame,current.rival.twist)
  const match={live:true,phase:current.phase,rival:current.rival.name,leader:current.leader,
    initial:before,spots:current.rival.spots,frames:[frame]}
  if(typeof after.won==='boolean')match.result={won:after.won,beat:after.beat}
  return {...createScore(match),match}
}
