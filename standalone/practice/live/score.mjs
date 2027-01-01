import {nightHits} from '../night-market.mjs'
import {takes} from '../retake.mjs'
import {chickenRain} from '../chicken-rain.mjs'
import {grillHits} from '../grill-duet.mjs'
import {boostHits} from '../goose-boost.mjs'
import {peckHits} from '../goose-peck.mjs'
import {filmCuts} from '../film-cut.mjs'
import {electricHits} from '../electric-duet.mjs'
import {catCuts} from '../cat-triple.mjs'
import {dashHit} from '../shiba-dash.mjs'
import {shadowPair} from '../shadow-pair.mjs'
import {partingHits} from '../parting.mjs'
import {gateHits} from '../gate-ball.mjs'
import {pearCast,cheerTeam} from '../pear-burst.mjs'
import {uppercut} from '../red-uppercut.mjs'
import {fistPair} from '../fist-pair.mjs'
import {trapHits} from '../pear-trap.mjs'
import {kettleHits,boundaryEvents} from '../kettle-burst.mjs'
import {sleepCarry} from '../snooze.mjs'
import {blastBeats} from '../stunt-blast.mjs'
import {boutHits} from '../grass-boxing.mjs'
import {dragonHits} from '../dragon-fist.mjs'
import {rulingEggs} from '../first-chicken.mjs'
import {reinforcements} from '../royal.mjs'
import {guardRoster,guardReturns} from '../guard-shot.mjs'
import {standing} from '../roster.mjs'
import {opponents} from '../rivals.mjs'
import {stats,distance} from '../fight.mjs'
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
    // 龙虾的每次复读都重新选敌，可能命中前一轮最后一拍才孵出的队员。
    if(type==='cast'&&fx[start]?.moveId===15&&team.get(uid).id===15){
      let first=start
      for(let j=start+1;j<=i;j++)if(j===i||fx[j].type==='skill'&&fx[j].source===uid){
        append(type,fx.slice(first,j))
        if(first!==start)actions.at(-1).echoDeck=true
        first=j
      }
    }else append(type,fx.slice(start,i))
    support()
  }
  return actions
}

import {savedTake} from '../keep-take.mjs'
import {peonyTeam} from '../peony-stage.mjs'

// 一拍内可能先击退、再走位、又跳斩。倒读下一次记载的真实格子即可确定
// 击退停在哪里，不重走寻路，不用拍末位置代替中间的起手位置。
import {gridEvents} from '../grid-scene.mjs'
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
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===0))a.shoulder=true
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===39))a.chili=true
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===38))
      a.grid=gridEvents(a.fx,a.uid,after.units)
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===37))a.catDance=true
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===2))a.encore=true
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===8)){
      a.blast=blastBeats(a.fx,a.uid)
    }
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===7)){
      a.heaven=true
      a.returning=a.fx.find(e=>e.type==='revive'&&e.source===a.uid)
    }
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===3))a.guard=true
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===36))a.harvest=true
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===1))a.reinforce=reinforcements(a.fx)
    if(a.type==='cast'&&a.fx[0].moveId===25)a.upper=uppercut(a.fx,a.uid,after.units)
    if(a.type==='cast'&&a.fx[0].moveId===19)a.peonies=peonyTeam(after,a.fx[0],a.fx).map(u=>u.uid)
    if(a.type==='cast'&&a.fx[0].moveId===4)a.phone='voice'
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===4))a.phone='band'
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
      if(first===34&&second===35)a.rain=chickenRain(a.fx,a.uid,a.target)
      if(first===13&&second===33)a.postpone=true
      if(first===41&&second===25)a.fistPair=fistPair(a.fx,a.uid,a.target,before.units)
      if(first===40&&second===41)a.trap=trapHits(a.fx,a.uid,a.target,after)
      if(first===40&&second===11)a.boost=boostHits(a.fx,a.uid,a.target,after)
      if(first===38&&second===30)a.sharedCharge=true
      if(first===17&&second===30)a.mechFusion=true
      if(first===14&&second===31)a.eggSpa=true
      if(first===22&&second===26)a.timeDuet=a.fx.find(e=>e.type==='energy'&&e.source===a.uid)
      if(first===19&&second===32)a.keepTake=savedTake(a.fx,a.uid,a.target)
      if(first===7&&second===25)a.boxing=boutHits(a.fx,a.uid,a.target)
      if(first===18&&second===24)a.streetPass=true
      if(first===37&&second===23)a.shadows=shadowPair(a.fx,a.uid,a.target)
      if(first===37&&second===38)a.electric=electricHits(a.fx,a.uid,a.target)
      if(first===16&&second===23)a.parting=partingHits(a.fx,a.uid,a.target)
      if(first===39&&second===15)a.night=nightHits(a.fx,a.uid,a.target)
      if(first===15&&second===29)a.grill=grillHits(a.fx,a.uid)
      if(first===2&&second===21)a.triple=true
      if(first===36&&second===39)a.popReturn=true
      if(first===36&&second===1)a.popcorn=true
      if(first===20&&second===27)a.gateBall=gateHits(a.fx,a.target)
      if(first===9&&second===10)a.ruling=rulingEggs(a.fx)
      if(first===1&&second===9)a.penalty=true
      if(first===0&&second===3){
        const hit=a.fx.find(e=>e.type==='ball'&&e.source===a.uid)
        if(hit)a.counter={goal:hit.to,victim:hit.target}
      }
      if(first===0&&second===2){
        const hit=a.fx.find(e=>e.type==='ball'&&e.source===a.uid)
        if(hit){
          const passes=a.fx.filter(e=>e.type==='energy'&&e.source===a.uid&&e.target!==a.uid)
          a.song={passes,goal:hit.to,victim:hit.target}
        }
      }
      if(first===0&&second===1){
        const hits=[]
        for(const [i,e] of a.fx.entries()){
          if(e.type==='ball'&&e.source===a.uid)hits.push({i,cell:e.to,id:e.target,chicks:[]})
          if(e.type==='egg'&&e.source===a.target&&hits.length)hits.at(-1).chicks.push(e.target)
        }
        if(hits.length)a.hatchShot=hits
      }
      if(first===0&&second===11){
        const hit=a.fx.find(e=>e.type==='ball'&&e.target!==a.uid)
        if(hit)a.alley={victim:hit.target,cell:hit.to}
      }
      if(first===8&&second===12)a.nationalTeam=true
      if(first===8&&second===16)a.stunt='foam'
      if(first===8&&second===32){a.stunt='retake';a.takes=takes(a.fx,a.uid)}
      if(first===12&&second===3)a.taiji='taiBolt'
      if(first===12&&second===14)a.taiji='taiSpring'
      if(first===5||second===5){
        a.dub=({3:'snap',9:'whistle',6:'knock',7:'stereo'})[first===5?second:first]
        a.speaker=first===5?a.uid:a.target
      }
    }
    if(a.type==='cast'&&a.fx[0].moveId===8)a.dragon=dragonHits(a.fx,a.uid)
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===40))
      a.boundary=boundaryEvents(a.fx,a.uid)
    if(a.type==='cue'&&after.turns.some(([uid,kind,id])=>uid===a.uid&&kind==='cue'&&id===41))
      a.pearCheer=cheerTeam(a.fx,a.uid,before.units)
    if(a.type==='cast'&&a.fx[0].moveId===41){
      a.pear=pearCast(a.fx,before.units.find(u=>u.uid===a.uid)??after.units.find(u=>u.uid===a.uid))
    }
    if(a.type==='cast'&&a.fx[0].moveId===40)a.kettle=kettleHits(a.fx,a.uid)
    if(a.type==='cast'&&a.fx[0].moveId===11&&after.units.some(u=>u.uid===a.uid&&u.id===11&&u.boss==null))
      a.pecks=peckHits(a.fx,a.uid)
    if(a.type==='cast'&&a.fx[0].moveId===20)a.tigerPass=true
    if(a.type==='cast'&&a.fx[0].moveId===10)a.eggBomb=true
    if(a.type==='cast'&&a.fx[0].moveId===18)a.swordVolley=true
    if(a.type==='cast'&&a.fx[0].moveId===6)a.market='split'
    if(a.type==='cue'&&after.turns.some(([,kind,id])=>kind==='cue'&&id===6))a.market='share'
    if(a.phone==='scan')a.market='weigh'
    if(a.dub==='knock')a.market='tap'
    a.jump=a.type==='cast'&&a.fx.some(e=>e.type==='slash'&&e.source===a.uid)
    if(a.jump&&a.fx[0].moveId===23)a.filmCuts=filmCuts(a.fx,a.uid)
    if(a.jump&&a.fx[0].moveId===37)a.cat=catCuts(a.fx,a.uid)
    if(a.jump&&a.fx[0].moveId===16&&a.fx.filter(e=>e.type==='slash'&&e.source===a.uid).length===1)
      a.dash=dashHit(a.fx,a.uid)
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
    if(a.type==='cast'&&a.fx[0].moveId===9){
      const ref=after.units.find(u=>u.uid===a.uid)
      if(ref?.id===9&&ref.boss==null)a.verdict=after.units
        .filter(u=>u.side!==ref.side&&pos.has(u.uid)&&distance(a.from,pos.get(u.uid))<=2)
        .map(u=>u.uid)
    }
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
  if(play){
    frame.sleeping=sleepCarry(before,after)
    frame.sleepPreview=current.id==='showcase'
    locateMoves(frame,current.rival.twist)
    frame.upperPreview=current.id==='showcase'&&frame.actions.some(a=>a.upper)
    frame.fistPreview=current.id==='showcase'&&frame.actions.some(a=>a.fistPair)
    frame.cheerPreview=current.id==='showcase'&&frame.actions.some(a=>a.pearCheer)
    frame.overloadPreview=current.id==='showcase'&&frame.actions.some(a=>a.type==='cast'&&a.fx[0]?.moveId===30)
    const returns=guardReturns(after,current.guardMembers??guardRoster(before,current.leader))
    for(const a of frame.actions)if(a.type==='attack'&&returns.has(a.fx[0]))a.guardReturn=true
  }
  const match={live:true,phase:current.phase,rival:current.rival.name,leader:current.leader,
    initial:before,spots:current.rival.spots,frames:[frame]}
  if(typeof after.won==='boolean')match.result={won:after.won,beat:after.beat}
  return {...createScore(match),match}
}
