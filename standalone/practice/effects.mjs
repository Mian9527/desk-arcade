import {roastHits} from './soul-grill.mjs'
import {nightHits} from './night-market.mjs'
import {grillHits} from './grill-duet.mjs'
import {chickenRain} from './chicken-rain.mjs'
import {barrageHits} from './barrage.mjs'
import {rhymeHits} from './sing-shot.mjs'
import {rhythmHits} from './lobster-deck.mjs'
import {gateHits} from './gate-ball.mjs'
import {uppercut} from './red-uppercut.mjs'
import {fistPair} from './fist-pair.mjs'
import {trapHits} from './pear-trap.mjs'
import {kettleHits,boundaryEvents} from './kettle-burst.mjs'
import {blastBeats} from './stunt-blast.mjs'
import {boutHits} from './grass-boxing.mjs'
import {rulingEggs} from './first-chicken.mjs'
import {distance} from './fight.mjs'
import { attackPaths } from './flat.mjs'
import {weighHits} from './weigh-stage.mjs'
import {priceHits} from './price-stage.mjs'
import {bandRoster} from './band-stage.mjs'
import { whipHits } from './whip-shot.mjs'
import {guardReturns} from './guard-shot.mjs'
import {snapSequence} from './snap-shot.mjs'
import {stormHits} from './storm-pass.mjs'
import { actor } from './rivals.mjs'
import { heroes } from './roster.mjs'
import { duets } from './duets.mjs'

const nameOf=u=>u?(u.summon?(u.chick?(u.id===17?'机甲鸡':'小鸡'):'分身·'+actor(u).name):actor(u).name):'舞台'
const signed=n=>n<0?'−'+Math.abs(n):'+'+n

function targetText(t){
  return [
    t.damage&&'−'+t.damage, t.heal&&'+'+t.heal, t.shield&&'盾 +'+t.shield,
    t.energy&&'能量 '+signed(t.energy), t.stun&&'眩晕', t.out&&'退场', t.revive&&'复活',
    t.note
  ].filter(Boolean).join(' · ')||'生效'
}

function summarize(targets){
  const sum=k=>targets.reduce((total,v)=>total+Number(v[k]||0),0)
  const parts=[]
  if(sum('damage'))parts.push(sum('damage')+' 伤害')
  if(sum('out'))parts.push('退场 '+sum('out')+' 人')
  if(sum('summon'))parts.push('召唤 '+sum('summon'))
  if(sum('revive'))parts.push('复活 '+sum('revive')+' 人')
  if(sum('stun'))parts.push('眩晕 '+sum('stun')+' 人')
  if(sum('heal'))parts.push('回复 '+sum('heal'))
  if(sum('shield'))parts.push('护盾 +'+sum('shield'))
  if(sum('energy'))parts.push('能量 '+signed(sum('energy')))
  if(!parts.length)parts.push(targets[0]?.text||'发动')
  const count=targets.filter(v=>v.damage).length
  if(count>1&&parts.length===1)parts.unshift(count+' 人')
  return parts.slice(0,2).join(' · ')
}

// 战报与画布共用同一次读招。先按招式切分，再以人物编号汇总，不能按格子合并击退和分身。
function focusAction(f,units,head,events){
  const targets=new Map()
  for(const e of events){
    if(e.text==='传球')continue
    const uid=e.text==='断电'?e.source:e.target
    const u=units.get(uid)
    if(!u)continue
    if(!targets.has(uid))targets.set(uid,{
      uid,pos:u.pos,name:nameOf(u),side:u.side,face:actor(u).id,at:e.to,
      damage:0,heal:0,shield:0,energy:0,out:false,stun:false,revive:false,summon:false
    })
    const t=targets.get(uid)
    if(['heal','shield','energy'].includes(e.type))t[e.type]+=e.n
    else if(['out','stun','revive'].includes(e.type)){
      t[e.type]=true
      if(e.type==='revive')t.heal+=e.n
    }else t.damage+=e.n
    if(e.type==='egg'&&u.summon&&e.text&&e.text!=='挡')t.summon=true
    if(e.text)t.note=e.text
  }
  const list=[...targets.values()]
  for(const t of list)t.text=targetText(t)
  const source=units.get(head.source),mate=head.type==='duet'?units.get(head.target):null
  const captain=head.type==='cue'?heroes[f.turns.find(t=>t[1]==='cue')?.[2]]:null
  const who=head.type==='challenge'?'规则挑战':head.type==='twist'?'临时赛制':captain?.name||nameOf(source)+(mate?' ＋ '+nameOf(mate):'')
  let summary=summarize(list)
  if(head.type==='scoreCall'&&f.scoreCall){
    if(head.scoreCall==='warning')summary='锁定 '+f.scoreCall.targets.length+' 人'
    if(head.scoreCall==='cancelled'||head.scoreCall==='countered')summary='第 '+f.scoreCall.due+' 拍不再追击'
  }
  return {beat:f.beat,type:head.type,side:head.side,source:head.source,from:head.from,
    actor:who,face:captain?.id??(source?actor(source).id:0),mate:mate?actor(mate).id:null,
    origin:source?.pos??head.from,partner:mate?.pos,partnerUid:mate?.uid,boss:source?.boss,captain:source?.captain,
    summoned:source?.summon,...(head.bath?{bath:head.bath}:{}),
    ...(head.lunch?{lunch:head.lunch}:{}),
    ...(head.type==='skill'&&head.moveId===35?{farmCell:head.to}:{}),
    ...(head.eggGuests?{eggGuests:head.eggGuests}:{}),moveId:head.moveId,title:head.text,summary,targets:list,events}
}

const tier={eight:7,cue:6,duet:5,twist:4,skill:3,scoreCall:2,challenge:2,hit:1}
const basic={hit:'普攻',crit:'暴击',reflect:'反伤',miss:'闪避',egg:'增援',heal:'治疗',shield:'护盾',grill:'灼烧',stun:'眩晕',revive:'复活'}
function priority(m){
  const total=m.targets.reduce((n,t)=>n+t.damage+t.heal+t.shield+t.energy,0)
  return tier[m.type]*10000+(m.boss!=null?1700:m.captain?1400:m.summoned?-850:0)
    +(m.targets.some(t=>t.out||t.revive)?1100:0)+Math.min(900,total)
}

// 同一拍的多招有完整边界。普攻和持续效果则按来源合并，让召唤群不挤掉队长或首领。
export function beatReport(f){
  if(!f?.fx.length)return []
  const units=new Map(f.units.map(u=>[u.uid,u]))
  const list=[],rest=new Map()
  // 羁绊、读谱中断和挑战规则都可能嵌在其他招式内。按事件边界拆开，避免同一命中重复记账。
  function report(head,start,end){
    const events=[]
    // 直播只传入已播放的事件，动作头上的 span 仍是整招长度。
    for(let j=start;j<end&&j<f.fx.length;j++){
      const e=f.fx[j]
      if(e.type==='eight'||e.type==='scoreCall'||e.type==='challenge'){
        report(e,j+1,j+1+e.span)
        j+=e.span
      }else events.push(e)
    }
    list.push(focusAction(f,units,head,events))
  }
  for(let i=0;i<f.fx.length;i++){
    const e=f.fx[i]
    if(tier[e.type]>1){
      let span=e.span
      if(span==null){
        span=0
        while(f.fx[i+1+span]&&!tier[f.fx[i+1+span].type])span++
      }
      report(e,i+1,i+1+span)
      i+=span
    }else{
      if(!rest.has(e.source))rest.set(e.source,[])
      rest.get(e.source).push(e)
    }
  }
  for(const events of rest.values()){
    const first=events[0]
    list.push(focusAction(f,units,{...first,type:'hit',text:basic[first.type]||'追击'},events))
  }
  return list.sort((a,b)=>priority(b)-priority(a))
}

export function focusBeat(f){
  return beatReport(f)[0]??null
}

// 图案按技能归属分配，救场由替补代放时仍保留原队长的标志。
const moves=[
  'ball','chick','equalizer','whip','voice','echo','melon','meadow','dragon',
  'shield','egg','burst','shield','clock','heal','equalizer','slash','egg',
  'ball','meadow','shield','echo','revive','slash','ball','fist','ball',
  'burst','battery','equalizer','shield','heal','clock','clock','whip','egg',
  'corn','cat','battery','grill','steam','fist'
]
const bosses=['clock','ball','chick','equalizer','slash','clock','whip','burst','ball','egg','shield','revive']
const pairs=[
  'ball','chick','equalizer','whip','screen','echo','melon','fist','shield',
  'hatchBall','ball','ball','scan','echo','egg','clock','heal','grill',
  'slash','shield','ball','revive','burst','clock','egg','corn','cat',
  'battery','grill','steam','fist','corn','battery','steam','foam','retake','taiBolt','taiSpring'
]
function signature(m){
  if(m.type==='cue'&&m.face===4)return 'band'
  if(m.type==='eight')return ({篮球风暴:'ball',连续演出:'equalizer',机甲继承:'egg',再孵化:'egg',断带狂暴:'whip'})[m.title]||'burst'
  if(m.type==='duet')return pairs[duets.find(d=>d.name===m.title)?.id]||'burst'
  if(m.type==='hit')return 'hit'
  if(m.type==='twist'||m.type==='challenge')return 'clock'
  if(m.boss!=null&&m.type!=='cue')return bosses[m.boss]||'burst'
  return moves[m.moveId??m.face]||'burst'
}

function impact(t){
  if(t.damage)return '−'+t.damage
  if(t.revive)return '复活'
  if(t.summon)return t.note||'增援'
  if(t.heal)return '+'+t.heal
  if(t.shield)return '盾+'+t.shield
  if(t.energy)return '能'+signed(t.energy)
  return t.stun?'眩晕':t.note
}

import {boostHits} from './goose-boost.mjs'
import {flatPecks} from './goose-peck.mjs'
import {savedTake} from './keep-take.mjs'
import {peonyTeam} from './peony-stage.mjs'
import {danceRoles} from './cat-dance.mjs'
import {electricHits} from './electric-duet.mjs'
import {pearCast,cheerTeam} from './pear-burst.mjs'
import {gridEvents} from './grid-scene.mjs'
export function effectPlan(f,detail='focus',ms=690,reduced=false,guardMembers){
  const main=focusBeat(f)
  const still=reduced||detail==='quiet'||ms<300
  const full=detail==='full'&&!still
  if(!main)return {main:null,labels:[],trails:[],marks:[],still,full}
  const motif=signature(main)
  if(!still&&main.type==='duet'&&main.face===37&&main.mate===38)
    main.electric=electricHits(main.events,main.source,main.partnerUid)
  if(!still&&main.type==='cue'&&main.face===39)main.chili=main.events.filter(e=>e.type==='grill')
  if(!still&&f.turns?.some(turn=>turn[1]==='burn')){
    main.burns=[]
    for(const e of f.fx){
      if(e.type!=='grill')break
      main.burns.push(e)
    }
  }
  if(!still&&main.type==='cue'&&main.face===38)main.grid=gridEvents(main.events,main.source,f.units)
  if(!still&&main.type==='cue'&&main.face===37){
    const roles=danceRoles(main.events)
    const team=f.units.filter(u=>u.hp&&u.side===main.side).map(({uid,id,pos,star})=>
      ({uid,id,pos,star,lead:uid===main.source,cat:id===37,birth:roles.find(r=>r.copy===uid)?.at??0}))
    main.catDance={roles,team}
  }
  if(!still&&main.type==='skill'&&main.moveId===39)main.roast=roastHits(main.events,main.source)
  if(!still&&main.type==='duet'&&main.face===13&&main.mate===33)main.postpone=true
  if(!still&&main.type==='duet'&&main.face===22&&main.mate===26)
    main.timeDuet=main.events.find(e=>e.type==='energy'&&e.source===main.source)
  if(!still&&main.type==='duet'&&main.face===19&&main.mate===32){
    main.keepTake=savedTake(main.events,main.source,main.partnerUid)
    main.filmCells=main.keepTake[0]?.type==='revive'?[main.keepTake[0].to]:
      f.units.filter(u=>u.side===main.side&&u.hp>0).map(u=>u.pos)
  }
  if(!still&&main.type==='skill'&&main.moveId===19)main.peonies=peonyTeam(f,main,main.events).map(u=>u.pos)
  if(!still&&main.type==='duet'&&main.face===34&&main.mate===35){
    main.rain=chickenRain(main.events,main.source,main.partnerUid)
    for(const b of main.rain.births)b.pos=f.units.find(u=>u.uid===b.event.target)?.pos??b.event.to
  }
  if(!still&&main.type==='skill'&&main.moveId===34)main.barrage=barrageHits(main.events,main.source)
  if(!still&&main.type==='cue'&&main.face===40){
    main.boundary=boundaryEvents(main.events,main.source)
    main.boundary.pot=f.units.find(u=>u.uid===main.source)?.id===40
  }
  if(!still&&main.type==='cue'&&main.face===41){
    main.pearCheer=cheerTeam(main.events,main.source)
    main.pearCaptain=f.units.find(u=>u.uid===main.source)?.id===41
  }
  if(!still&&main.type==='skill'&&main.moveId===25)main.upper=uppercut(main.events,main.source,f.units)
  if(!still&&main.type==='skill'&&main.moveId===41)
    main.pear=pearCast(main.events,f.units.find(u=>u.uid===main.source))
  if(!still&&main.type==='skill'&&main.moveId===40)main.kettle=kettleHits(main.events,main.source)
  if(!still&&main.type==='skill'&&main.moveId===27){
    main.airHits=main.events.filter(e=>e.source===main.source&&(e.type==='ball'||e.type==='burst'))
      .map(event=>({event,damage:event.n,crash:event.type==='burst',end:event.type==='burst'?.72:.65}))
  }
  if(!still&&main.type==='cue'&&main.face===8){
    main.blast=blastBeats(main.events,main.source)
    main.director=f.units.find(u=>u.uid===main.source)?.id===8
  }
  if(!still&&main.type==='duet'&&main.face===7&&main.mate===25){
    main.boxing=boutHits(main.events,main.source,main.partnerUid)
  }
  if(!still&&main.type==='duet'&&main.face===41&&main.mate===25)
    main.fistPair=fistPair(main.events,main.source,main.partnerUid,f.units)
  if(!still&&main.type==='duet'&&main.face===40&&main.mate===41)main.trap=trapHits(main.events,main.source,main.partnerUid,f)
  if(!still&&main.type==='duet'&&main.face===40&&main.mate===11)main.boost=boostHits(main.events,main.source,main.partnerUid,f)
  if(!still&&main.type==='duet'&&main.face===20&&main.mate===27)main.gateBall=gateHits(main.events,main.partnerUid)
  if(!still&&main.type==='duet'&&main.face===9&&main.mate===10)main.ruling=rulingEggs(main.events)
  if(!still&&motif==='scan')main.weigh=weighHits(main.events,main.source)
  if(!still&&motif==='screen')main.price=priceHits(main.events,main.source)
  if(!still&&motif==='band')main.band=bandRoster(f.units,main.side,main.events)
  if(!still&&main.type==='skill'&&main.face===11&&main.moveId===11&&main.boss==null)main.pecks=flatPecks(main.events,main.source)
  if(!still&&main.type==='skill'&&main.face===12&&main.moveId===12&&main.boss==null)main.ward=true
  if(!still&&main.type==='skill'&&main.face===9&&main.moveId===9&&main.boss==null){
    main.verdict=f.units.filter(u=>u.hp>0&&u.side!==main.side&&distance(main.origin,u.pos)<=2).map(u=>u.pos)
  }
  // 范围伤害的第一条记录可能是邻格，声浪中心取施法记录的原目标。
  if(!still&&main.type==='skill'&&main.moveId===20)main.passMax=f.units.find(u=>u.uid===main.source)?.max
  if(main.type==='skill'&&main.moveId===10)main.bombCell=f.fx.find(e=>e.type==='skill'&&e.source===main.source&&e.moveId===10)?.to
  if(motif==='voice')main.voiceCell=f.fx.find(e=>e.type==='skill'&&e.source===main.source&&e.moveId===4)?.to
  const targets=[...main.targets].sort((a,b)=>Number(!!b.damage)-Number(!!a.damage))
  const cells=new Set()
  const marks=[]
  for(const t of targets){
    if(cells.has(t.pos)||marks.length>=(full?10:still?3:6))continue
    cells.add(t.pos)
    marks.push({...t,label:impact(t)})
  }
  const limit=full?6:still||motif==='hit'||ms<500?1:3
  const labels=marks.filter(t=>t.label).slice(0,limit)
  const trails=still||motif==='hit'?[]:marks.slice(0,full?3:1)
  const paths=attackPaths(f)
  const attacks=still?paths.filter(p=>motif==='hit'&&p.source===main.source&&!p.bounce).slice(-1):paths
  if(!still&&main.type==='duet'&&main.face===37&&main.mate===23){
    const copies=new Set(main.events.filter(e=>e.type==='egg').map(e=>e.target))
    const follow=attacks.filter(p=>copies.has(p.source))
    const scale=.21/Math.max(1,...follow.map(p=>p.finish))
    for(const path of follow)for(const key of ['start','end','finish'])path[key]=.78+scale*path[key]
  }
  const night=!still&&main.type==='duet'&&main.face===39&&main.mate===15
    ?nightHits(main.events,main.source,main.partnerUid):null
  const grill=!still&&main.type==='duet'&&main.face===15&&main.mate===29
    ?grillHits(main.events,main.source):null
  const rhyme=!still&&main.type==='skill'&&main.moveId===21?rhymeHits(main.events,main.source):null
  const deck=!still&&main.type==='skill'&&main.moveId===15&&main.face===15&&main.boss==null
    ?rhythmHits(main.events,main.source):null
  const whip=!still&&main.type==='skill'&&main.moveId===3&&main.face===3&&main.boss==null
    ?whipHits(main.events,main.source):null
  let guard=null
  if(!still&&main.type==='cue'&&main.face===3){
    const team=f.units.filter(u=>u.hp&&u.side===main.side)
    const shields=new Set(main.events.filter(e=>e.type==='shield').map(e=>e.target))
    guard={horse:team.some(u=>u.uid===main.source&&u.id===3),
      team:team.map(u=>({pos:u.pos,shield:shields.has(u.uid)}))}
  }
  if(!still&&guardMembers?.length){
    const returns=guardReturns(f,guardMembers)
    for(const p of attacks)if(returns.has(p.event))p.guardReturn=true
  }
  let snap=null
  if(!still&&main.type==='duet'&&main.face===3&&main.mate===5){
    snap=snapSequence(main.events,main.partnerUid,main.source)
  }
  const storm=!still&&main.type==='duet'&&main.face===12&&main.mate===3?stormHits(main.events,main.source):null
  const overload=still?null:f.fx.find(e=>e.overload)
  if(overload&&main.moveId===30){
    const path=attacks.find(p=>p.source===overload.target&&p.to===overload.from)
    if(path)Object.assign(path,{start:.45,end:.68,finish:.79})
  }
  return {main,motif,still,full,labels,trails,marks,attacks,rhyme,deck,grill,night,whip,guard,snap,storm,overload}
}
