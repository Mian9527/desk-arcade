import {popEvents,popScene} from '../popcorn-return.mjs'
import {harvestEvents,harvestScene} from '../harvest.mjs'
import {feedEvents,feedScene} from '../feed-shot.mjs'
import {sharedCharge} from '../shared-charge.mjs'
import {fusionScene,fusionTime} from '../mech-fusion.mjs'
import {airTime,airWave} from '../air-burst.mjs'
import {chiliScene,chiliRing} from '../chili-rain.mjs'
import {roastHits,roastScene} from '../soul-grill.mjs'
import {spicyFire} from '../spicy-shot.mjs'
import {nightScene} from '../night-market.mjs'
import {takeTime,retakeScene} from '../retake.mjs'
import {foamTime,foamScene} from '../glossy-hair.mjs'
import {grillScene} from '../grill-duet.mjs'
import {orderTime,orderScene,orderPose} from '../song-order.mjs'
import {salvoTime,salvoScene,salvoTargets} from '../mech-salvo.mjs'
import {guardClock,nationalTeam} from '../national-team.mjs'
import {deckScene} from '../lobster-deck.mjs'
import {filmFrame,filmScene} from '../film-cut.mjs'
import {catFrame,catScene} from '../cat-triple.mjs'
import {danceRoles,danceScene} from '../cat-dance.mjs'
import {electricScene} from '../electric-duet.mjs'
import {dashFrame,dashLight} from '../shiba-dash.mjs'
import {shadowPose,shadowScene} from '../shadow-pair.mjs'
import {partingFrame,partingScene} from '../parting.mjs'
import {stereoTime,stereoScene} from '../stereo-shot.mjs'
import {fistScene} from '../fist-pair.mjs'
import {pearScene,pearTime,cheerScene} from '../pear-burst.mjs'
import {trapScene} from '../pear-trap.mjs'
import {kettleScene,boundaryScene} from '../kettle-burst.mjs'
import {blastScene} from '../stunt-blast.mjs'
import {boxingScene} from '../grass-boxing.mjs'
import {rainScene} from '../chicken-rain.mjs'
import {barrageScene} from '../barrage.mjs'
import {sleepHits,snoozeScene,iceShell} from '../snooze.mjs'
import {directorHits,directorScene} from '../director-clock.mjs'
import {postponeTime,postponeScene} from '../postpone.mjs'
import {ripeScene,ripeTime} from '../ripe-shot.mjs'
import {loopTime,whistleLoop} from '../whistle-loop.mjs'
import {snapScene} from '../snap-shot.mjs'
import {masterPose,teacherPose,stormScene} from '../storm-pass.mjs'
import {dragonPose,dragonScene} from '../dragon-fist.mjs'
import {tapeScene,tapeTime} from '../rewind-shot.mjs'
import {ramWave,meadowScene,meadowTime,meadowTargets,heavenScene,heavenTime} from '../ram-shot.mjs'
import {sandScene,sandTargets,sandTime,sandLift} from '../time-sand.mjs'
import {duetScene,duetTime} from '../time-duet.mjs'
import {melonClock,melonScene,melonFlight,shareRolls,shareScene} from '../melon-shot.mjs'
import {rulingScene,rulingTime} from '../first-chicken.mjs'
import {redCard,verdictTime,verdictScene} from '../red-card.mjs'
import {royalScene,rescueScene,approach,penaltyScene,popcornScene} from '../royal.mjs'
import {counterLight,fistFrame,fistLight} from '../counter-pass.mjs'
import {whipPose,whipScene,whipHeight} from '../whip-shot.mjs'
import {guardPose,guardScene,returnArc} from '../guard-shot.mjs'
import {weighScene,weighHits,weighTime} from '../weigh-stage.mjs'
import {priceScene,priceTime,priceHits} from '../price-stage.mjs'
import {bandScene,bandRoster,bandTime,bandWrist} from '../band-stage.mjs'
import {voiceScene,voiceTime} from '../voice-stage.mjs'
import {phoneLight} from '../phone-shot.mjs'
import {rhymeScene,pitchTime,concert,highNote,mainStage,encoreScene,tripleScene,tripleBeats} from '../sing-shot.mjs'
import {gild} from '../hatch-shot.mjs'
import {boostScene,boostTime} from '../goose-boost.mjs'
import {peckScene} from '../goose-peck.mjs'
import {alleyStars,gooseLob,gooseFlash} from '../alley.mjs'
import {royalTrail,sealBurst,staffTip} from '../regalia.mjs'
import {rookieAccent} from '../rookie.mjs'
import {ironScene} from '../iron-shoulder.mjs'
import {iconFrame} from '../icon-atlas.mjs'
import {actor} from '../rivals.mjs'
import {heroes} from '../roster.mjs'
import {dunkRim} from '../showcase3d/arena/motion.mjs'
import {drawEight,pitchScene,taijiScene,swordVolley,ball as streetBall} from '../bursts.mjs'
import {streetScene,streetPose,streetHits,buzzerLight,buzzerTime,buzzerHit} from '../street-pass.mjs'
import {spaTime,spaScene,spaTargets} from '../panda-spa.mjs'
import {eggScene,eggTargets} from '../egg-spa.mjs'
import {lunchScene,lunchGuests} from '../lunch.mjs'
import {bathScene,bathTime,bathResult} from '../spring-bath.mjs'
import {springWater} from '../spring-water.mjs'
import {followVoice,puff,pipBounce,strike,stuntPunch,duang,ramFlare,mechBurst,flyingSword,peonyDance} from '../flat.mjs'
import {upperScene,upperTime} from '../red-uppercut.mjs'
import {beatHook} from '../beat-hook.mjs'
import {pluckStar} from '../pluck-star.mjs'
import {gateScene} from '../gate-ball.mjs'
import {passTime,passPose,passGlow} from '../tiger-pass.mjs'
import {pearPunch} from '../attack-art.mjs'
import {throwIron} from '../double-iron.mjs'
import {rejectShot} from '../reject-shot.mjs'
import {accent,bento,gatePose,gateLight,bucklePunch} from '../attack-art.mjs'
import {weapons,weapon,armId,sleeveDance} from '../weapons.mjs'

const ink='#100e2a',gold='#ffdd67',white='#fff9ee'
const sides=['#56eeff','#ff896b']
const font='"Microsoft YaHei","PingFang SC",sans-serif'

function type(c,value,x,y,size,color,limit=1000){
  c.font='900 '+size+'px '+font
  c.fillStyle=color
  c.fillText(String(value),x,y,limit)
}

function ribbon(c,left,top,right,bottom,inset,color){
  c.fillStyle=color
  c.beginPath()
  c.moveTo(left,top)
  c.lineTo(right,top)
  c.lineTo(right-inset,bottom)
  c.lineTo(left+inset,bottom)
  c.closePath()
  c.fill()
}

// 面板只在转播层创建时配色，所有队伍、试招和复盘复用。
function palette(c){
  function gloss(top,bottom,hi,lo){
    const shade=c.createLinearGradient(0,top,0,bottom)
    if(!shade)return lo
    shade.addColorStop(0,hi)
    shade.addColorStop(1,lo)
    return shade
  }
  return {
    panel:gloss(6,56,'#26304e','#0c1026'),
    team:[gloss(10,46,'#a2ffff','#25def6'),gloss(10,46,'#ffc2a1','#ff775b')],
    title:gloss(-12,10,'#fffbdb','#ffd24e')
  }
}

// 数字区分主力和临时增援。只看当前帧，召唤与淘汰均在落点更新。
function teams(c,ctx,width,paint){
  const extra=[0,0]
  for(const u of ctx.units.values())if(u.summon&&u.hp>0)extra[u.side]++
  for(const side of [0,1]){
    const dir=side?-1:1,color=sides[side]
    c.save()
    c.translate(side?width:0,0)
    c.save()
    c.scale(dir,1)
    const length=extra[side]?145:109
    ribbon(c,8,13,length+1,51,9,'#05051c9e')
    ribbon(c,8,10,length,48,9,color)
    ribbon(c,11,11,length-2,46,8,paint.panel)
    ribbon(c,61,10,107,47,8,paint.team[side])
    ribbon(c,12,11,106,12,0,'#ffffff90')
    ribbon(c,14,15,17,25,0,color)
    ribbon(c,16,27,19,35,0,color)
    c.restore()
    type(c,side?'敌方':'我方',dir*41,29,16,white)
    type(c,ctx.alive[side],dir*84,29,25,ink,31)
    if(extra[side])type(c,'+'+extra[side],dir*119,29,15,gold,29)
    c.restore()
  }
}

function name(u){
  if(u.chick)return u.id===17?'机甲鸡':'小鸡'
  return (u.summon?'分身·':'')+actor(u).name
}

// 合拍的 target 是搭档，绝招的初始目标也可能只是用于寻路。
// 只宣告本次发招的首个落点，不能把击杀或回复数提前公布。
function destination(a,units){
  const events=a.fx.slice(1,a.fx[0].span+1).filter(e=>
    e.type!=='reflect'&&e.type!=='out'&&e.text!=='传球')
  const uid=e=>e.text==='断电'?e.source:e.target
  const victim=events.find(e=>units.get(uid(e))?.side===1-a.side)
  if(victim)return name(units.get(uid(victim)))
  const up=events.find(e=>e.type==='revive')
  if(up)return '复活'+name(units.get(up.target))
  const egg=events.find(e=>e.type==='egg'&&e.side===a.side)
  if(egg)return '召唤'+(egg.text==='破壳'?'小鸡':egg.text)
  const group=new Set(events.map(e=>e.target))
  if(group.size>1){
    const first=events.find(e=>e.target!==a.uid)
    return name(units.get(first.target))+'等'
  }
  const ally=events[0]?.target
  return ally===a.uid?'自身':units.has(ally)?name(units.get(ally)):''
}

function caption({focus:a,units,match}){
  const title=a.fx[0].text+(a.dunk?' · 蓄力爆扣':'')
  if(a.type==='twist')return {title,line:'临时赛制 · 全场生效',color:'#dcb5ff'}
  const u=units.get(a.uid)
  const kind=a.type==='duet'?'合拍':a.type==='cue'?'救场':u.boss!=null?'首领':'绝招'
  const source=a.type==='cue'?heroes[match.leader].name:
    name(u)+(a.type==='duet'?' × '+name(units.get(a.target)):'')
  const target=a.fistPair?[...new Set(a.fistPair.flatMap(h=>h.event?[h.event.target]:[]))]
    .filter(id=>units.has(id)).map(id=>name(units.get(id))).join('、'):
    a.pearCheer?'己方全队':a.boundary||a.grid?'对方全队':destination(a,units)
  const line=(a.side?'敌方':'我方')+kind+' · '+source+(target?' → '+target:'')
  return {title,line,color:sides[a.side]}
}

const casting=ctx=>ctx.casts??(ctx.focus?[ctx.focus]:[])

// 同拍的提醒共用原有顶栏。保留主镜头和首领、赛制，其他招式按开招顺序并列。
function simultaneous(c,ctx,width,paint,eight){
  const order=a=>a===ctx.focus?0:a.type==='twist'||ctx.units.get(a.uid)?.boss!=null?1:2
  const all=casting(ctx).toSorted((a,b)=>order(a)-order(b))
  const limit=Math.min(4,Math.max(2,Math.floor((width-302)/170)))
  const visible=all.slice(0,limit)
  const extra=all.length-visible.length
  const span=Math.min(306,(width-302)/visible.length)
  for(const [i,a] of visible.entries()){
    const {title,line,color}=caption({...ctx,focus:a})
    const x=width/2+(i-(visible.length-1)/2)*span
    const left=x-span/2+2,right=x+span/2-2
    ribbon(c,left,5,right,58,7,color)
    ribbon(c,left+2,7,right-2,56,7,paint.panel)
    const badge=i===0&&eight?(eight.side?'敌方':'我方')+'八人 · '+eight.text:
      i===visible.length-1&&extra?'+'+extra+' 招':''
    const pad=badge?(i===0?Math.min(100,span*.43):39):0
    type(c,title,x-pad/2,21,19,white,span-19-pad)
    if(badge)type(c,badge,right-8-pad/2,21,13,gold,pad)
    type(c,span<210?line.split(' → ')[0]:line,x,43,13,color,span-23)
    const progress=ctx.reduced?1:Math.min(1,(ctx.time-a.start)/(a.impact-a.start))
    c.fillStyle=gold
    c.fillRect(left+7,55,(span-18)*progress,3)
  }
}

function callout(c,ctx,width,paint){
  const a=ctx.focus
  // 非连续回看只有拍末快照。连续播放时按命中顺序点亮，绝招中触发也不提前泄露。
  const eight=ctx.frame.still?ctx.frame.after.fx.findLast(e=>e.type==='eight'):
    ctx.sheet.events.findLast(e=>e.type==='eight'&&e.time<=ctx.time)
  const show=eight&&!a
  const together=eight&&a&&a.start<=eight.time
  if(!show&&!a)return
  if(casting(ctx).length>1)return simultaneous(c,ctx,width,paint,eight)
  const {title,line,color}=show?{title:eight.text,line:(eight.side?'敌方':'我方')+'八人羁绊',color:sides[eight.side]}:caption(ctx)
  c.save()
  c.translate(width/2,0)
  ribbon(c,-182,9,182,62,18,'#04041cbc')
  ribbon(c,-181,5,181,58,18,color)
  ribbon(c,-178,6.5,178,56,17,paint.panel)
  ribbon(c,-174,7,174,20,4,'#ffffff09')
  for(const dir of [-1,1]){
    c.save()
    c.transform(dir,0,-.34*dir,1,0,0)
    ribbon(c,186,5,191,58,0,color)
    ribbon(c,194,5,197,31,0,color+'92')
    c.restore()
  }
  c.save()
  c.translate(0,21)
  c.transform(1,0,-.10,1,0,0)
  type(c,title,together?-58:0,0,23,paint.title,together?190:310)
  c.restore()
  if(together){
    ribbon(c,44,11,161,32,4,paint.team[eight.side])
    type(c,(eight.side?'敌方':'我方')+'八人 · '+eight.text,102,22,13,ink,104)
  }
  type(c,line,0,44,13,color,308)
  if(show){
    const t=ctx.reduced||ctx.frame.still?1:Math.min(1,(ctx.time-eight.time)/.58)
    for(const dir of [-1,1])drawEight(c,title,dir*122,31,15,t)
  }else{
    const progress=ctx.reduced?1:Math.min(1,(ctx.time-a.start)/(a.impact-a.start))
    c.fillStyle=gold
    c.fillRect(-162,55,324*progress,3)
    if(progress>0&&progress<1){
      c.fillStyle=white
      c.fillRect(-163+324*progress,54,3,5)
    }
  }
  c.restore()
}

function badge(c,tag,x,y){
  c.fillStyle=tag==='锁'?'#ff9276':tag==='王'?gold:'#e5c0ff'
  c.beginPath()
  c.roundRect(x-8,y-8,16,16,tag==='锁'?8:4)
  c.fill()
  c.lineWidth=1.2
  c.strokeStyle=ink
  c.stroke()
  type(c,tag,x,y,12,ink)
}

// 侧挂的小表用一个朝向本人的箭头，状态放另一端，避免与旁边单位混淆。
function bar(c,{u,active,tag},x,y,w,dir){
  const left=Math.round(x-w/2),top=y-(u.shield>0?7:5)
  const color=sides[u.side],charged=u.mp>=100
  const full=Math.max(1,Math.round(w*Math.min(1,u.hp/u.max)))
  c.fillStyle='#0b0e24'
  c.beginPath()
  c.roundRect(left-2,top,w+4,y+7-top,2.5)
  c.fill()
  if(active){
    c.lineWidth=1.35
    c.strokeStyle=gold
    c.stroke()
  }
  c.fillStyle='#32374d'
  c.fillRect(left,y-3,w,5)
  c.fillStyle=color
  c.fillRect(left,y-3,full,5)
  c.fillStyle='#ffffff6b'
  c.fillRect(left,y-3,full,1)
  c.fillStyle='#0b102959'
  const tick=w>30?w/4:w/2
  for(let i=tick;i<full;i+=tick)c.fillRect(left+Math.round(i),y-3,1,5)
  c.fillStyle=charged?gold:white
  c.fillRect(left,y+3,Math.round(w*Math.min(1,u.mp/100)),charged?3:2)
  if(u.shield>0){
    c.fillStyle='#c396ff'
    c.fillRect(left,y-6,Math.max(3,Math.round(w*Math.min(1,u.shield/u.max))),2)
  }
  if(dir||active){
    const base=dir?(dir>0?left-1:left+w+1):x
    c.fillStyle=active?gold:color
    c.beginPath()
    c.moveTo(base+(dir?0:-3),y+(dir?-3:5))
    c.lineTo(base+(dir?0:3),y+(dir?3:5))
    c.lineTo(base-dir*5,y+(dir?0:8))
    c.fill()
  }
  if(tag){
    const side=dir||(u.side?1:-1)
    badge(c,tag,left+(side>0?w+9:-9),y)
  }
}

// 球会盘升、下落和缩小，篮圈也会被压弯。直接投影本帧模型，不另算轨迹。
import {challenge,sphere,counterPunch} from '../overload.mjs'
function horsePoint(arena,scale,id,index,fallback){
  const model=arena.models.get(id),wrist=model?.userData?.horseWrists?.[index]
  if(!wrist)return fallback
  const p=arena.project(model.localToWorld(wrist.clone()))
  return {x:p.x/scale,y:p.y/scale}
}
function micPoint(arena,scale,id,fallback){
  const model=arena.models.get(id),mic=model?.userData?.vocalMic??model?.userData?.ramMouth
  if(!mic)return fallback
  const p=arena.project(model.localToWorld(mic.clone()))
  return {x:p.x/scale,y:p.y/scale}
}
export function dubbing(c,ctx,arena,scale,width,height){
  if(ctx.reduced||ctx.time>=ctx.duration||!arena.models.size)return
  const at=(id,y,x=0)=>{
    const m=arena.models.get(id)
    if(!m)return
    const v=m.position.clone(),h=m.userData.height
    if(m.localToWorld)m.localToWorld(v.set(x*h,y*h,-.16*y*h))
    else v.y+=h*y
    const p=arena.project(v)
    return {x:p.x/scale,y:p.y/scale}
  }
  for(const [uid,model] of arena.models){
    const data=model.userData
    if(data.id!==30||!model.visible||data.combined)continue
    const cast=casting(ctx).find(a=>a.type==='cast'&&a.uid===uid&&a.moveId===30)
    const unit=ctx.units.get(uid)
    const active=unit?.shield>0&&(unit.overload||ctx.sheet.actions.some(a=>a.uid===uid&&a.moveId===30&&ctx.time>=a.impact))
    const counter=ctx.sheet.events.find(e=>e.overload&&e.source===uid&&ctx.time>=(e.action.at[e.i-1]??e.time)&&ctx.time<e.time+.18)
    if(!cast&&!active&&!counter)continue
    const z=Math.abs(at(uid,1).y-at(uid,0).y),p=at(uid,.49)
    if(cast){
      const q=(ctx.time-cast.start)/(cast.impact-cast.start)
      if(data.extending)challenge(c,data.buckleArt,(x,y)=>at(uid,y,x),z,q,cast.side?-1:1)
      if(q<1&&q>.69)sphere(c,p,z,12*q,Math.min(1,(q-.69)/.31),false)
    }
    if(active)sphere(c,p,z,ctx.time*9,1,true)
    if(counter){
      const start=counter.action.at[counter.i-1]??counter.time
      const age=ctx.time-start
      const t=counter.time===start?age/.18:ctx.time<counter.time?
        .63*age/(counter.time-start):.63+.37*(ctx.time-counter.time)/.18
      counterPunch(c,data.buckleArt,p,at(counter.target,.58),z,t)
    }
  }
  for(const e of ctx.events){
    if(e.type!=='grill'||e.action?.type!=='grill'||!arena.models.get(e.target)?.visible)continue
    const foot=at(e.target,0),z=Math.abs(at(e.target,1).y-foot.y)
    chiliRing(c,foot,z,(ctx.time-e.time)/Math.min(.46,ctx.duration-e.time),true)
  }
  for(const {id,wake} of ctx.frame.sleeping??[]){
    if(!arena.models.get(id)?.visible||!ctx.units.get(id)?.hp)continue
    const p=at(id,0),z=Math.abs(at(id,1).y-p.y)
    const clear=ctx.sheet.actions.find(a=>a.fx[0]?.bath?.uid===id||a.fx[0]?.eggGuests?.some(u=>u.uid===id))
    const end=clear?.impact??ctx.duration*.8
    iceShell(c,p,z,1+ctx.time,wake?(ctx.time-end)/.16:0)
  }
  for(const a of casting(ctx)){
    if(a.type==='cast'&&a.moveId===33&&arena.models.get(a.uid)?.visible){
      const d=a.finish-a.start,z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const hits=sleepHits(a.fx,a.uid,i=>(a.at[i]-a.start)/d)
      for(const h of hits){
        const id=h.event.target
        if(!arena.models.get(id)?.visible)continue
        h.point=at(id,0)
        h.size=Math.abs(at(id,1).y-h.point.y)
        if(!ctx.units.get(id)?.hp||ctx.sheet.actions.some(b=>b.impact>=a.start+h.freeze*d&&b.impact<=ctx.time&&
          (b.fx[0]?.bath?.uid===id||b.fx[0]?.eggGuests?.some(u=>u.uid===id))))h.freeze=Infinity
      }
      snoozeScene(c,(ctx.time-a.start)/d,z,at(a.uid,.68,.012),hits,ctx.frame.sleepPreview)
    }
    if(a.upper&&arena.models.get(a.uid)?.visible){
      const goal=a.upper.hit?.to??a.to,point=arena.project(arena.point(goal))
      const dir=Math.sign(goal%8-a.from%8)||(a.side?-1:1)
      upperScene(c,upperTime(a,ctx.time),a.upper,arena.models.get(a.uid).userData.boxingArt,
        (u,v)=>at(a.uid,v,u*dir),Math.abs(at(a.uid,1).y-at(a.uid,0).y),dir,{x:point.x/scale,y:point.y/scale})
    }
    if(a.fistPair){
      const actors=a.fistPair.map(({uid,event},k)=>{
        const m=arena.models.get(uid)
        if(!m?.visible)return
        const side=Math.sign((event?.to??a.from)%8-(k?a.to:a.from)%8)||(a.side?-1:1)
        const target=event&&at(event.target,k?.69:.52)
        return {art:k?m.userData.boxingArt:m.userData.pearHand?.art,side,target,
          at:(u,v)=>at(uid,v,u),z:Math.abs(at(uid,0).y-at(uid,1).y)}
      })
      fistScene(c,(ctx.time-a.start)/(a.finish-a.start),a.fistPair,actors)
    }
    if(a.pearCheer&&arena.models.get(a.uid)?.visible){
      const hand=arena.models.get(a.uid).userData.pearHand
      const team=a.pearCheer.filter(v=>arena.models.get(v.uid)?.visible).map(v=>{
        const foot=at(v.uid,0)
        return {...v,...foot,h:Math.abs(foot.y-at(v.uid,1).y)}
      })
      cheerScene(c,hand?.art,(u,v)=>at(a.uid,v,u),team,Math.abs(at(a.uid,0).y-at(a.uid,1).y),pearTime(a,ctx.time))
    }
    if(a.pear&&arena.models.get(a.uid)?.visible){
      const hand=arena.models.get(a.uid).userData.pearHand
      const z=Math.abs(at(a.uid,0).y-at(a.uid,1).y)
      const p=arena.project(arena.point(a.to))
      const target=at(a.target,.51)??{x:p.x/scale,y:p.y/scale-.51*z}
      if(hand)pearScene(c,hand.art,(u,v)=>at(a.uid,v,u),target,z,hand.side,pearTime(a,ctx.time),a.pear)
    }
    if(a.boundary&&arena.models.get(a.uid)?.visible){
      const foot=at(a.uid,0),z=Math.abs(foot.y-at(a.uid,1).y)
      boundaryScene(c,a.boundary,(ctx.time-a.start)/(a.finish-a.start),z,foot,
        a.id===40?at(a.uid,.809,-.288):at(a.uid,.68),pos=>{
          const v=arena.project(arena.point(pos))
          return {x:v.x/scale,y:v.y/scale}
        },e=>at(e.target,1.18),a.side)
    }
    if(a.trap&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
      const z=Math.abs(at(a.target,0).y-at(a.target,1).y)
      const cell=pos=>{
        const p=arena.project(arena.point(pos))
        return {x:p.x/scale,y:p.y/scale-.53*z}
      }
      trapScene(c,a.trap,(ctx.time-a.start)/(a.finish-a.start),z,at(a.uid,.809,-.288),at(a.uid,.93),
        (x,y)=>at(a.target,y,x),arena.models.get(a.target).userData.pearHand?.art,cell(a.trap.start),cell(a.trap.end))
    }
    if(a.kettle&&arena.models.get(a.uid)?.visible){
      const foot=at(a.uid,0),z=Math.abs(foot.y-at(a.uid,1).y)
      kettleScene(c,a.kettle,(ctx.time-a.start)/(a.finish-a.start),z,
        a.id===40?at(a.uid,.809,-.288):at(a.uid,.68),at(a.uid,.76),e=>{
          const p=arena.project(arena.point(e.to))
          return {x:p.x/scale,y:p.y/scale-z*.56}
        })
    }
    if(a.grid&&arena.models.get(a.uid)?.visible){
      const foot=at(a.uid,0),z=Math.abs(foot.y-at(a.uid,1).y)
      gridScene(c,gridTime(a,ctx.time),z,at(a.uid,.68,a.grid.owner?-.29:0),foot,a.grid,
        u=>arena.models.get(u.uid)?.visible?at(u.uid,.37):null)
    }
    if(a.popReturn&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
      const span=a.finish-a.start,feet=at(a.uid,0),mate=at(a.target,0)
      const events=popEvents(a.fx,a.uid,a.at.map(v=>(v-a.start)/span))
      const art=id=>arena.models.get(id).userData.popPrint
      popScene(c,(ctx.time-a.start)/span,Math.abs(feet.y-at(a.uid,1).y),feet,mate,events,e=>{
        if(arena.models.get(e.target)?.visible)return at(e.target,0)
        const p=arena.project(arena.point(e.to))
        return {x:p.x/scale,y:p.y/scale}
      },art(a.uid),art(a.target))
    }
    if(a.harvest&&arena.models.get(a.uid)?.visible){
      const span=a.finish-a.start,top=at(a.uid,1),z=Math.abs(at(a.uid,0).y-top.y)
      const events=harvestEvents(a.fx,a.uid,a.at.map(time=>(time-a.start)/span))
      harvestScene(c,(ctx.time-a.start)/span,z,top,events,e=>{
        if(e.type==='seed'&&arena.models.get(e.target)?.visible){
          const base=at(e.target,0)
          return {...base,h:Math.abs(base.y-at(e.target,1).y)}
        }
        const p=arena.project(arena.point(e.to))
        return {x:p.x/scale,y:p.y/scale}
      })
    }
    if(a.type==='cast'&&a.moveId===36&&arena.models.get(a.uid)?.visible){
      const span=a.finish-a.start,top=at(a.uid,.975)
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const events=feedEvents(a.fx,a.uid,a.at.map(v=>(v-a.start)/span))
      feedScene(c,(ctx.time-a.start)/span,z,top,events,e=>{
        if(e.type==='heal'&&arena.models.get(e.target)?.visible)return at(e.target,.52)
        const p=arena.project(arena.point(e.to))
        return {x:p.x/scale,y:p.y/scale-.32*z}
      })
    }
    if(a.rain&&arena.models.has(a.uid)&&arena.models.has(a.target)){
      const z=Math.abs(at(a.uid,0).y-at(a.uid,1).y)
      rainScene(c,a.rain,(ctx.time-a.start)/(a.finish-a.start),z,at(a.uid,.5),at(a.target,.5),(e,born)=>{
        if(born&&!ctx.units.get(e.target)?.hp)return null
        if(born||arena.models.get(e.target)?.visible&&ctx.units.get(e.target)?.hp)return at(e.target,.5)
        const p=arena.project(arena.point(e.to))
        return {x:p.x/scale,y:p.y/scale-.5*z}
      },width,height,a.side?-1:1)
    }
    if(a.barrage&&arena.models.get(a.uid)?.visible){
      const base=at(a.uid,0),z=Math.abs(at(a.uid,1).y-base.y)
      const hits=a.barrage.map(h=>{
        const v=arena.project(arena.point(h.event.to))
        const point=ctx.time<a.at[h.i]&&arena.models.get(h.event.target)?.visible?
          at(h.event.target,.56):{x:v.x/scale,y:v.y/scale-.56*z}
        return {...h,point,end:(a.at[h.i]-a.start)/(a.finish-a.start)}
      })
      barrageScene(c,(ctx.time-a.start)/(a.finish-a.start),z,{x:base.x,y:base.y-.5*z},hits)
    }
    if(a.type==='cast'&&a.moveId===27&&arena.models.get(a.uid)?.visible){
      const foot=at(a.uid,0)
      airWave(c,airTime(a,ctx.time),foot,Math.abs(at(a.uid,1).y-foot.y))
    }
    if(a.chili&&arena.models.get(a.uid)?.visible){
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const tip=arena.models.get(a.uid).userData.nightTip?.()
      const p=tip&&arena.project(tip)
      const feet=a.fx.filter(e=>e.type==='grill'&&e.source===a.uid).map(e=>at(e.target,0)).filter(Boolean)
      chiliScene(c,(ctx.time-a.start)/(a.finish-a.start),z,p?{x:p.x/scale,y:p.y/scale}:at(a.uid,.92,-.22),feet)
    }
    if(a.type==='cast'&&a.moveId===39&&arena.models.get(a.uid)?.visible){
      const duration=a.finish-a.start
      const {hits,energy}=roastHits(a.fx,a.uid,i=>(a.at[i]-a.start)/duration)
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      for(const h of hits){
        const v=arena.project(arena.point(h.event.to))
        h.p={x:v.x/scale,y:v.y/scale-.35*z}
      }
      const tip=arena.models.get(a.uid).userData.nightTip?.()
      const p=tip&&arena.project(tip)
      roastScene(c,(ctx.time-a.start)/duration,z,p?{x:p.x/scale,y:p.y/scale}:at(a.uid,.89,-.23),
        at(a.uid,.49),hits,energy)
    }
    if(a.type==='cast'&&a.moveId===29&&arena.models.get(a.uid)?.visible){
      const i=a.fx.findIndex(e=>e.type==='wave'&&e.source===a.uid)
      const hit=a.fx[i],q=orderTime(ctx.time,a.start,a.at[i]??a.impact,a.finish)
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      let target
      if(hit){
        const p=arena.project(arena.point(hit.to))
        target=arena.models.get(hit.target)?.visible?at(hit.target,.53):{x:p.x/scale,y:p.y/scale-.53*z}
      }
      const lift=a.id===29?orderPose(q,a.side).palm*.09:0
      orderScene(c,q,z,at(a.uid,.65,-.019),at(a.uid,.511+lift,.236),target)
    }
    if(a.postpone&&arena.models.get(a.target)?.visible){
      const z=Math.abs(at(a.target,1).y-at(a.target,0).y)
      const targets=a.fx.filter(e=>e.type==='clock'&&e.source===a.target&&arena.models.get(e.target)?.visible)
      postponeScene(c,postponeTime(a,ctx.time),z,at(a.target,.685),targets.map(e=>at(e.target,.51)))
    }
    if(a.eggSpa){
      const point=(id,y,x=0)=>{
        if(!arena.models.get(id)?.visible)return
        return {...at(id,y,x),z:Math.abs(at(id,0).y-at(id,1).y)}
      }
      const guests=eggTargets(a.fx[0],a.fx).map(v=>({...v,point:point(v.uid,.65)}))
      eggScene(c,bathTime(a,ctx.time),point(a.uid,.49),point(a.target,.866,-.027),guests,
        arena.models.get(a.target)?.userData.egg)
    }
    if(a.type==='cast'&&a.moveId===13&&arena.models.get(a.uid)?.visible){
      const duration=a.finish-a.start
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const hits=directorHits(a.fx,a.uid,i=>(a.at[i]-a.start)/duration)
      for(const hit of hits){
        const {target,to}=hit.event
        if(arena.models.get(target)?.visible){
          const head=at(target,1)
          hit.point={x:head.x,y:head.y-.63*z}
        }else{
          const p=arena.project(arena.point(to))
          hit.point={x:p.x/scale,y:p.y/scale-1.63*z}
        }
      }
      directorScene(c,(ctx.time-a.start)/duration,z,at(a.uid,.91,.014),hits)
    }
    if(a.type==='cast'&&a.fx[0]?.moveId===14&&arena.models.get(a.uid)?.visible){
      const {guest,shield}=bathResult(a.fx[0],a.fx)
      const foot=guest&&arena.models.get(guest.uid)?.visible?at(guest.uid,0):null
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const h=foot&&Math.abs(at(guest.uid,1).y-foot.y)
      bathScene(c,bathTime(a,ctx.time),at(a.uid,.91),at(a.uid,.5),z,foot,h,guest?.stunned,shield)
    }
    if((a.night||a.grill)&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const hits=(a.night??a.grill).map(h=>{
        const p=arena.project(arena.point(h.event.to))
        return {...h,p:{x:p.x/scale,y:p.y/scale},end:(a.at[h.i]-a.start)/(a.finish-a.start)}
      })
      const t=(ctx.time-a.start)/(a.finish-a.start)
      if(a.night){
        const art=arena.models.get(a.uid).userData,tip=art.nightTip?.()
        const p=tip&&arena.project(tip)
        nightScene(c,t,z,p?{x:p.x/scale,y:p.y/scale}:at(a.uid,.89,-.23),at(a.target,.46),hits,art.nightStick)
      }
      else grillScene(c,t,z,at(a.uid,.47),at(a.target,.69),hits)
    }
    if(a.electric&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
      const cell=pos=>{
        const v=arena.project(arena.point(pos))
        return {x:v.x/scale,y:v.y/scale}
      }
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const actors=[
        {foot:cell(a.from),center:at(a.uid,.5),hand:at(a.uid,.47,.295),other:at(a.uid,.52,-.13)},
        {foot:cell(a.to),center:at(a.target,.5),hand:at(a.target,.4,-.14),other:at(a.target,.44,.31)}
      ]
      const enemy=e=>{
        if(arena.models.get(e.target)?.visible)return at(e.target,.46)
        const p=cell(e.to)
        return {x:p.x,y:p.y-.46*z}
      }
      electricScene(c,(ctx.time-a.start)/(a.finish-a.start),a.electric,actors,enemy,z,a.side?-1:1,
        arena.models.get(a.uid).userData.rewindPrint)
    }
    if(a.shadows){
      const cell=pos=>{
        const point=arena.project(arena.point(pos))
        return {x:point.x/scale,y:point.y/scale}
      }
      for(const role of a.shadows){
        const m=arena.models.get(role.uid)
        if(!m?.visible)continue
        const {copy,hit,uid}=role,p=shadowPose(role,ctx.time,a)
        const z=Math.abs(at(uid,1).y-at(uid,0).y)
        const enemy=hit&&cell(hit.to)
        if(enemy)enemy.y-=.42*z
        shadowScene(c,role,p,cell(uid===a.uid?a.from:a.to),copy&&cell(copy.to),enemy,
          at(uid,.67,-.23),z,a.side?-1:1,m.userData.rewindPrint)
      }
    }
    if(a.parting){
      const dog=arena.models.get(a.uid),editor=arena.models.get(a.target)
      if(dog&&editor){
        const {hit}=a.parting,foot=at(a.uid,0),top=at(a.uid,1)
        const z=Math.hypot(top.x-foot.x,top.y-foot.y)
        const target=arena.models.get(hit.target),spot=arena.project(arena.point(hit.to))
        const head=target?.visible&&ctx.units.get(hit.target)?.hp?at(hit.target,.95):{x:spot.x/scale,y:spot.y/scale-.94*z}
        const art={wig:dog.userData.rewindPrint?.wig,blade:editor.userData.blade}
        partingScene(c,partingFrame(a,ctx.time),art,at(a.uid,.906),at(a.target,.69,-.24),
          head,z,Math.sign(hit.to%8-a.from%8)||(a.side?-1:1))
      }
    }
    if(a.catDance){
      const duration=a.finish-a.start,t=(ctx.time-a.start)/duration
      const roles=danceRoles(a.fx,i=>(a.at[i]-a.start)/duration)
      const foot=pos=>{
        const v=arena.project(arena.point(pos))
        return {x:v.x/scale,y:v.y/scale}
      }
      for(const r of roles)if(r.copy)r.spawn=foot(r.to)
      const team=[]
      for(const [uid,u] of ctx.units){
        const m=arena.models.get(uid)
        if(!u.hp||u.side!==a.side||!m?.visible)continue
        team.push({uid,lead:uid===a.uid,cat:u.id===37,foot:foot(u.pos),center:at(uid,.47),
          z:Math.abs(at(uid,1).y-at(uid,0).y),image:m.userData.rewindPrint})
      }
      danceScene(c,t,team,roles,a.side?-1:1)
    }
    if(a.cat&&arena.models.get(a.uid)?.visible){
      const {p,hit,start,copy}=catFrame(a,ctx.time)
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const cell=pos=>{
        const v=arena.project(arena.point(pos))
        return {x:v.x/scale,y:v.y/scale-.49*z}
      }
      catScene(c,p,cell(start),at(a.uid,.49),[at(a.uid,.69,-.006),at(a.uid,.69,.182)],
        copy&&cell(copy.to),e=>arena.models.get(e.target)?.visible?at(e.target,.46):cell(e.to),
        z,Math.sign(hit.to%8-hit.from%8)||(a.side?-1:1))
    }
    if(a.filmCuts&&arena.models.get(a.uid)?.visible){
      const p=filmFrame(a,ctx.time),{hit}=p
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const cell=pos=>{
        const spot=arena.project(arena.point(pos))
        return {x:spot.x/scale,y:spot.y/scale-.49*z}
      }
      const target=arena.models.get(hit.target)?.visible?at(hit.target,.38):cell(hit.to)
      filmScene(c,p,cell(p.start),at(a.uid,.67,-.23),at(a.uid,.49),target,z,
        Math.sign(hit.to%8-hit.from%8)||(a.side?-1:1))
    }
    if(a.dash&&arena.models.get(a.uid)?.visible){
      const {hit}=a.dash,foot=at(a.uid,0),top=at(a.uid,1)
      const z=Math.hypot(top.x-foot.x,top.y-foot.y)
      const spot=arena.project(arena.point(hit.to))
      const target={x:spot.x/scale,y:spot.y/scale-.62*z}
      const dir=Math.sign(hit.to%8-hit.from%8)||(a.side?-1:1)
      dashLight(c,dashFrame(a,ctx.time),at(a.uid,.812),at(a.uid,.91),target,at(a.uid,.49),z,dir)
    }
    if(a.deck&&arena.models.get(a.uid)?.visible){
      const foot=at(a.uid,0),z=Math.abs(at(a.uid,1).y-foot.y)
      deckScene(c,(ctx.time-a.start)/(a.finish-a.start),foot,z)
    }
    if(a.stunt==='foam'&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
      const id=a.target,head=at(id,.911),foot=at(id,0),top=at(id,1)
      const z=Math.hypot(top.x-foot.x,top.y-foot.y)
      foamScene(c,foamTime(a,ctx.time),z,{animated:arena.models.get(a.uid).userData.animatedDragon,body:at(a.uid,.5),hand:at(a.uid,.449,.084),
        left:at(a.uid,.374,-.192),right:at(a.uid,.559,.24)},
        {body:at(id,.5),head,angle:Math.atan2(top.x-foot.x,foot.y-top.y)},duang,ctx.units.get(a.uid)?.id===8?ctx.units.get(a.uid).star:1)
    }
    if(a.takes?.length&&arena.models.get(a.uid)?.visible&&arena.models.has(a.target)){
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const hits=a.takes.map(({event,stun},j)=>{
        const spot=arena.project(arena.point(event.to))
        const p={x:spot.x/scale,y:spot.y/scale-(j?.623:.514)*z}
        const head=stun&&arena.models.get(event.target)?.visible?at(event.target,1.194):null
        return {event,stun,p,head}
      })
      retakeScene(c,takeTime(a,ctx.time),z,at(a.uid,.56,.24),at(a.target,.988),hits,arena.models.get(a.uid).userData.dragonArt,duang,false,ctx.units.get(a.uid)?.id===8?ctx.units.get(a.uid).star:1,arena.models.get(a.uid).userData.animatedDragon)
    }
    if(a.nationalTeam&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
      const team=[a.uid,a.target].map((id,i)=>{
        const foot=at(id,0),top=at(id,1)
        return {animated:arena.models.get(id).userData.animatedDragon,body:at(id,.446),hand:i?at(id,.554,-.218):at(id,.569,.24),z:Math.hypot(top.x-foot.x,top.y-foot.y)}
      })
      nationalTeam(c,guardClock(a,ctx.time),(team[0].z+team[1].z)/2,...team,ctx.units.get(a.uid)?.id===8?ctx.units.get(a.uid).star:1)
    }
    if(a.blast&&arena.models.get(a.uid)?.visible){
      const foot=at(a.uid,0),z=Math.abs(at(a.uid,1).y-foot.y)
      const q=(ctx.time-a.start)/(a.finish-a.start)
      const beats=a.blast.map(h=>{
        const cell=arena.project(arena.point(h.event.to))
        const p={x:cell.x/scale,y:cell.y/scale}
        const head=h.stun&&arena.models.get(h.event.target)?.visible?at(h.event.target,1.16):null
        return {...h,p,head,end:(a.at[h.i]-a.start)/(a.finish-a.start)}
      })
      const faces=q<.42?[]:[...arena.models].filter(([,m])=>m.visible).map(([id])=>at(id,.745))
      blastScene(c,{q,foot,z,beats,actor:a.id===8&&!arena.models.get(a.uid).userData.animatedDragon,width,faces,star:ctx.units.get(a.uid)?.id===8?ctx.units.get(a.uid).star:1})
    }
    if(a.boxing?.length&&arena.models.has(a.uid)&&arena.models.has(a.target)){
      const boxer=arena.models.get(a.target),foot=at(a.target,0)
      const z=Math.abs(at(a.target,1).y-foot.y)/boxer.scale.y
      const base=arena.project(arena.point(a.to))
      const box={foot,floor:{x:base.x/scale,y:base.y/scale},art:boxer.userData.boxingArt,shoulders:[-1,1].map(s=>at(a.target,.506,.028+s*.107))}
      const hits=a.boxing.map(h=>{
        const p=arena.project(arena.point(h.event.to))
        const x=p.x/scale,y=p.y/scale,side=Math.sign(x-foot.x)||(a.side?-1:1)
        return {...h,p:{x:x-side*.17*z,y:y-z*(h.index===2?.71:.56),floor:y},to:h.heal&&at(h.heal.target,.26)}
      })
      boxingScene(c,ctx.time-a.start,z,micPoint(arena,scale,a.uid,at(a.uid,.76)),box,hits,Math.sign(hits[0].p.x-foot.x)||(a.side?-1:1),ctx.units.get(a.uid)?.id===7?ctx.units.get(a.uid).star:1)
    }
    if(a.triple&&arena.models.has(a.uid)&&arena.models.has(a.target)){
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y),hits=[]
      tripleBeats(a.fx,a.uid).forEach((h,i)=>{
        if(!h)return
        const p=arena.project(arena.point(h.to))
        hits.push({round:h.round,at:a.at[i]-a.start,x:p.x/scale,y:p.y/scale-.55*z})
      })
      tripleScene(c,ctx.time-a.start,z,width,micPoint(arena,scale,a.uid,at(a.uid,.58,-.055)),at(a.target,.71,.303),hits,a.side?-1:1,ctx.units.get(a.uid)?.star)
    }
    if(a.phone==='screen'&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
      const actor=arena.models.get(a.uid),phone=actor.getObjectByName('held-phone')
      const p=phone?.visible?arena.project(phone.getWorldPosition(actor.position.clone())):null
      const hand=p?{x:p.x/scale,y:p.y/scale}:at(a.uid,.66,-.26)
      const tv=at(a.target,.675,-.035),z=Math.abs(at(a.target,1).y-at(a.target,0).y)
      const hits=priceHits(a.fx,a.uid,i=>priceTime(a,a.at[i]))
      for(const h of hits){
        const pos=arena.project(arena.point(h.event.to))
        h.p={x:pos.x/scale,y:pos.y/scale-.51*z}
      }
      priceScene(c,priceTime(a,ctx.time),z,hand,tv,at(a.uid,.387,.205),hits,ctx.units.get(a.uid)?.star)
    }
    if(a.phone==='band'&&arena.models.get(a.uid)?.visible){
      const actor=arena.models.get(a.uid),phone=actor.getObjectByName('held-phone')
      const p=phone?.visible?arena.project(phone.getWorldPosition(actor.position.clone())):null
      const hand=p?{x:p.x/scale,y:p.y/scale}:at(a.uid,.64,-.21)
      const top=at(a.uid,1),z=Math.abs(top.y-at(a.uid,0).y)
      const units=[...ctx.units.values()].filter(u=>arena.models.get(u.uid)?.visible)
      const {team,rivals}=bandRoster(units,a.side,a.fx)
      const receivers=team.map(u=>{
        const [x,y]=bandWrist(u.id)
        return {wrist:at(u.uid,y,x),feet:at(u.uid,.055)}
      })
      const waiting=rivals.map(({unit,stun})=>({head:at(unit.uid,1.14),stun}))
      bandScene(c,bandTime(a,ctx.time),z,width,hand,top,receivers,waiting,a.side?-1:1,ctx.units.get(a.uid)?.star)
    }
    if(a.timeDuet&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
      const t=duetTime(a,ctx.time),e=a.timeDuet
      const z=Math.abs(at(a.uid,0).y-at(a.uid,1).y)
      const dir=Math.sign(a.from%8-a.to%8)||(a.side?1:-1)
      const p=arena.project(arena.point(e.to))
      const foot={x:p.x/scale,y:p.y/scale}
      duetScene(c,t,z,at(a.uid,.71+.076*sandLift(t),-.207),at(a.target,.54),
        at(e.target,.45)??{x:foot.x,y:foot.y-.45*z},foot,dir)
    }
    if(a.type==='cast'&&a.moveId===22&&arena.models.get(a.uid)?.visible){
      const t=sandTime(a,ctx.time),z=Math.abs(at(a.uid,0).y-at(a.uid,1).y)
      const hand=ctx.units.get(a.uid)?.id===22?at(a.uid,.71+.076*sandLift(t),-.207):at(a.uid,.58)
      const targets=sandTargets(a.fx,a.uid)
      for(const v of targets){
        const p=arena.project(arena.point(v.pos))
        v.foot={x:p.x/scale,y:p.y/scale}
        if(arena.models.get(v.uid)?.visible)v.height=Math.abs(at(v.uid,0).y-at(v.uid,1).y)
      }
      sandScene(c,t,z,hand,targets)
    }
    if(a.heaven&&arena.models.has(a.uid)){
      const foot=at(a.uid,0),z=Math.abs(foot.y-at(a.uid,1).y)
      const team=a.fx.filter(e=>e.type==='heal'&&e.source===a.uid&&e.target!==a.uid&&arena.models.get(e.target)?.visible)
        .map(e=>at(e.target,0))
      const e=a.returning
      let guest=null
      if(e&&arena.models.has(e.target)){
        const p=arena.project(arena.point(e.to)),head=at(e.target,1),feet=at(e.target,0)
        guest={floor:{x:p.x/scale,y:p.y/scale},head,foot:feet,z:Math.abs(feet.y-head.y)}
      }
      heavenScene(c,heavenTime(a,ctx.time),z,foot,team,guest,ctx.units.get(a.uid)?.id===7?ctx.units.get(a.uid).star:1)
    }
    if(a.encore&&arena.models.has(a.uid)){
      const top=at(a.uid,1),z=Math.abs(top.y-at(a.uid,0).y)
      const team=[]
      for(const e of a.fx)if(e.type==='energy'&&arena.models.get(e.target)?.visible){
        team.push({center:at(e.target,.54),feet:at(e.target,0)})
      }
      const p=arena.project(arena.point(3))
      encoreScene(c,ctx.time-a.start,z,width,p.y/scale-.59*z,top,team,a.side?-1:1,ctx.units.get(a.uid)?.star)
    }
    skillAccent(c,ctx,arena,scale,at,a,width)
    rookieAccent(c,ctx,arena,scale,at,a)
  }
  basicAccent(c,ctx,arena,scale,at)
  for(const a of ctx.actions)if(a.guardReturn&&ctx.time>=a.impact&&ctx.time<a.finish){
    const foot=at(a.target,0),top=at(a.target,1)
    if(foot&&top)returnArc(c,(ctx.time-a.impact)/(a.finish-a.impact),Math.abs(top.y-foot.y),
      at(a.target,.52),at(a.uid,.55),ctx.units.get(a.target)?.id===3?ctx.units.get(a.target).star:1)
  }
}

import {wardScene,wardTime,wardTargets} from '../panda-ward.mjs'
import {bombTime,bombScene,newborn,shellRush} from '../egg-bomb.mjs'
import {keepScene,ngEvents,ngScene,ngTime} from '../keep-take.mjs'
import {peonyScene,danceTime} from '../peony-stage.mjs'
import {signalScene,signalHit} from '../signal-loss.mjs'
import {descentScene,descentTime,descentEvents} from '../descent.mjs'
import {gridTime,gridScene} from '../grid-scene.mjs'
import {powerTime,powerScene} from '../borrow-power.mjs'
import {farmEvents,farmScene} from '../space-farm.mjs'
function skillAccent(c,ctx,arena,scale,at,a,width){
  if(a?.type==='cast'&&a.moveId===35&&arena.models.get(a.uid)?.visible){
    const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y),duration=a.finish-a.start
    const hits=farmEvents(a.fx,a.uid,a.fx[0].to)
    for(const h of hits){
      const p=arena.project(arena.point(h.event.to))
      h.point=h.kind==='chick'?at(h.event.target,0):{x:p.x/scale,y:p.y/scale-.48*z}
      h.end=(a.at[h.i]-a.start)/duration
    }
    farmScene(c,(ctx.time-a.start)/duration,z,at(a.uid,.796),hits,width)
    return
  }
  if(a?.type==='cast'&&a.moveId===31&&arena.models.get(a.uid)?.visible){
    const {guest,chicks,healed}=lunchGuests(a.fx[0],a.fx)
    const point=(uid,y,x=0)=>{
      if(!arena.models.get(uid)?.visible)return
      return {...at(uid,y,x),z:Math.abs(at(uid,1).y-at(uid,0).y)}
    }
    lunchScene(c,bathTime(a,ctx.time),point(a.uid,.866,-.027),guest&&point(guest.uid,.64),
      chicks.map(v=>point(v.uid,.65)).filter(Boolean),healed)
    return
  }
  if(a?.type==='cast'&&a.moveId===32&&arena.models.get(a.uid)?.visible){
    const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const {hit,gift}=ngEvents(a.fx,a.uid)
    const point=(e,h)=>{
      if(!e)return
      if(arena.models.get(e.target)?.visible)return at(e.target,h)
      const p=arena.project(arena.point(e.to))
      return {x:p.x/scale,y:p.y/scale-h*z}
    }
    ngScene(c,ngTime(a,ctx.time),z,at(a.uid,.595,-.34),point(hit,.53),point(gift,.42))
    return
  }
  if(a?.type==='cast'&&a.moveId===38&&arena.models.get(a.uid)?.visible){
    const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const point=e=>{
      if(arena.models.get(e.target)?.visible)return at(e.target,e.type==='energy'?.32:.53)
      const p=arena.project(arena.point(e.to))
      return {x:p.x/scale,y:p.y/scale-.53*z}
    }
    powerScene(c,powerTime(a,ctx.time),z,at(a.uid,.68,-.29),at(a.uid,.4,-.14),a.fx,a.uid,point)
    return
  }
  if(a?.type==='cast'&&a.moveId===26&&arena.models.has(a.uid)){
    const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const track=descentEvents(a.fx,a.uid,i=>descentTime(a,a.at[i]))
    const point=(e,head)=>{
      if(arena.models.get(e.target)?.visible)return at(e.target,head?1.49:.54)
      if(head)return null
      const p=arena.project(arena.point(e.to))
      return {x:p.x/scale,y:p.y/scale-.54*z}
    }
    descentScene(c,descentTime(a,ctx.time),z,at(a.uid,.51),a.side?-1:1,track,point,a.id===26)
    return
  }
  if(a?.type==='cast'&&a.moveId===28&&arena.models.has(a.uid)){
    const t=ctx.time<a.impact?signalHit*(ctx.time-a.start)/(a.impact-a.start):
      signalHit+(1-signalHit)*(ctx.time-a.impact)/(a.finish-a.impact)
    const height=id=>Math.abs(at(id,1).y-at(id,0).y)
    const targets=a.fx.filter(e=>e.type==='bolt'&&e.source===a.uid&&arena.models.has(e.target))
      .map(e=>({...at(e.target,.5),z:height(e.target)}))
    const pins=a.id===28?[-.074,.074].map(x=>at(a.uid,.951,x)):[]
    signalScene(c,t,at(a.uid,.67,-.03),pins,height(a.uid),targets)
    return
  }
  if(a?.type==='cast'&&a.moveId===24&&a.id===24&&arena.models.get(a.uid)?.visible){
    const m=arena.models.get(a.uid),t=buzzerTime(a,ctx.time)
    const top=at(a.uid,1),z=Math.abs(top.y-at(a.uid,0).y)
    const event=a.fx.find(e=>e.type==='ball'&&e.source===a.uid)
    const landing=arena.project(arena.point(event?.to??a.to))
    const target=arena.models.get(a.target)?.visible?at(a.target,.59):{x:landing.x/scale,y:landing.y/scale-.59*z}
    const v=m.userData.flight?.getWorldPosition(m.position.clone()),p=v&&arena.project(v)
    const dir=Math.sign(a.to%8-a.from%8)||(a.side?-1:1)
    const u=(t-.48)/(buzzerHit-.48),hand=at(a.uid,.697,dir*.187)
    const angle=Math.atan2(target.y-hand.y-3.4*z*(1-2*u),target.x-hand.x)
    buzzerLight(c,t,z,top,target,p&&{x:p.x/scale,y:p.y/scale},angle,event?.n>0)
    return
  }
  if(a?.streetPass&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
    const phase=time=>(time-a.start)/(a.finish-a.start)
    const t=phase(ctx.time),release=phase(a.release)
    const z=Math.abs(at(a.target,1).y-at(a.target,0).y)
    const pose=streetPose(t,a.side?-1:1)
    const hand=at(a.target,pose.y+.047,pose.x)
    const hits=streetHits(a.fx,a.target,a.uid,i=>phase(a.at[i])).map(hit=>{
      const p=arena.project(arena.point(hit.event.to))
      return {...hit,x:p.x/scale,y:p.y/scale-.48*z}
    })
    streetScene(c,t,z,at(a.uid,.69,.026),hand,release,hits,streetBall)
    return
  }
  if(a?.keepTake&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
    const foot=at(a.uid,0),z=Math.abs(at(a.uid,1).y-foot.y)
    const revive=a.keepTake[0]?.type==='revive'
    const spots=[]
    if(revive){
      const p=arena.project(arena.point(a.keepTake[0].to))
      spots.push({x:p.x/scale,y:p.y/scale})
    }else for(const [id,u] of ctx.units){
      if(u.side===a.side&&u.hp>0&&arena.models.get(id)?.visible)spots.push(at(id,0))
    }
    const dir=spots[0]?.x<foot.x?-1:1
    keepScene(c,danceTime(a,ctx.time),z,at(a.target,.94),at(a.uid,.65,.15*dir),spots,revive)
    return
  }
  if(a?.peonies&&arena.models.get(a.uid)?.visible){
    const foot=at(a.uid,0),z=Math.abs(at(a.uid,1).y-foot.y)
    const team=a.peonies.filter(id=>arena.models.get(id)?.visible).map(id=>id===a.uid?foot:at(id,0))
    peonyScene(c,danceTime(a,ctx.time),foot,at(a.uid,.91),team,z)
    return
  }
  if(a?.sharedCharge&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
    const span=a.finish-a.start
    const spot=id=>(x,y)=>at(id,y,x)
    sharedCharge(c,(ctx.time-a.start)/span,Math.abs(at(a.target,0).y-at(a.target,1).y),
      spot(a.target),spot(a.uid),a.fx,a.at.map(t=>(t-a.start)/span),
      e=>arena.models.get(e.target)?.visible?at(e.target,.5):null)
    return
  }
  if(a?.mechFusion&&arena.models.get(a.uid)?.userData.combined){
    const bird=arena.models.get(a.uid).userData.rewindPrint
    const art={chicken:bird.fusionSource??bird,mech:arena.models.get(a.target).userData.rewindPrint}
    const foot=id=>at(id,0),size=id=>Math.abs(foot(id).y-at(id,1).y)
    const targets=a.fx.filter(e=>e.type==='shield'&&e.source===a.uid&&e.n>0&&arena.models.get(e.target)?.visible)
      .map(e=>({...foot(e.target),z:size(e.target),pair:e.target===a.uid||e.target===a.target}))
    fusionScene(c,art,foot(a.uid),foot(a.target),size(a.uid),fusionTime(a,ctx.time),targets)
    return
  }
  if(a?.boost&&ctx.time<a.finish){
    const pot=arena.models.get(a.uid),goose=arena.models.get(a.target)
    if(!pot?.visible||!goose?.visible)return
    const art={pot:pot.userData.rewindPrint,goose:goose.userData.rewindPrint}
    const foot=at(a.target,0),z=Math.abs(at(a.target,1).y-foot.y)
    const cell=i=>{
      if(i<0)return null
      const p=arena.project(arena.point(a.fx[i].to))
      return {x:p.x/scale,y:p.y/scale}
    }
    const front=a.boost.front.map(u=>arena.models.get(u.uid)?.visible&&at(u.uid,0))
    boostScene(c,art,at(a.uid,0),foot,cell(a.boost.first),cell(a.boost.crash),front,z,boostTime(a,ctx.time),a.boost,a.side?-1:1,goose.userData.printTier)
    return
  }
  if(a?.pecks&&ctx.time<a.finish&&arena.models.get(a.uid)?.visible){
    const foot=at(a.uid,0),z=Math.abs(at(a.uid,1).y-foot.y)
    const hits=a.pecks.map(h=>{
      const p=arena.project(arena.point(h.event.to))
      return {...h,end:a.at[h.i]-a.start,point:{x:p.x/scale,y:p.y/scale-.57*z}}
    })
    peckScene(c,arena.models.get(a.uid).userData.rewindPrint,foot,z,hits,ctx.time-a.start,a.finish-a.start,a.side?-1:1,arena.models.get(a.uid).userData.printTier)
    return
  }
  if(a?.rhyme&&arena.models.get(a.uid)?.visible){
    const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const phase=time=>(time-a.start)/(a.finish-a.start)
    const hits=a.rhyme.map(h=>{
      const p=arena.project(arena.point(h.event.to))
      return {...h,end:phase(a.at[h.i]),point:{x:p.x/scale,y:p.y/scale-.59*z}}
    })
    rhymeScene(c,phase(ctx.time),at(a.uid,.675,-.14),z,hits)
    return
  }
  if(a?.swordVolley&&arena.models.get(a.uid)?.visible){
    const hand=at(a.uid,.69,.026),z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const phase=time=>(time-a.start)/(a.finish-a.start)
    const hits=[]
    for(const [i,e] of a.fx.entries())if(e.type==='ball'&&e.source===a.uid){
      const cell=arena.project(arena.point(e.to))
      hits.push({x:cell.x/scale,y:cell.y/scale-.48*z,at:phase(a.at[i])})
    }
    swordVolley(c,hand,z,hits,phase(ctx.time),phase(a.release),Math.sign(hits[0]?.x-hand.x)||(a.side?-1:1))
    return
  }
  if(a?.ward&&arena.models.get(a.uid)?.visible){
    const foot=at(a.uid,0),z=Math.abs(at(a.uid,1).y-foot.y)
    const targets=wardTargets(a.fx,a.uid,e=>{
      if(!arena.models.get(e.target)?.visible)return
      const p=at(e.target,0)
      return {...p,z:Math.abs(at(e.target,1).y-p.y)}
    })
    wardScene(c,wardTime(a,ctx.time),foot,z,targets,a.side?-1:1)
    return
  }
  if(a?.fx[0]?.moveId===17&&arena.models.get(a.uid)?.visible){
    const model=arena.models.get(a.uid),z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const mounts=[0,1].map(i=>{
      const wing=model.getObjectByName?.('wing-pod-'+i)
      if(!wing)return
      const p=arena.project(wing.localToWorld(model.position.clone().set(0,-.18,0)))
      return {x:p.x/scale,y:p.y/scale}
    })
    const hits=salvoTargets(a.fx,a.uid,e=>{
      if(arena.models.get(e.target)?.visible)return at(e.target,.54)
      const p=arena.project(arena.point(e.to))
      return {x:p.x/scale,y:p.y/scale-.54*z}
    },i=>salvoTime(a,a.at[i]))
    salvoScene(c,salvoTime(a,ctx.time),z,at(a.uid,.55),hits,a.side?-1:1,
      a.fx.some(e=>e.type==='shield'&&e.target===a.uid),mounts)
    return
  }
  if(a?.gateBall&&arena.models.get(a.target)?.visible){
    const foot=arena.project(arena.point(a.to)),z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const stars=a.fx.flatMap((e,i)=>e.type==='stun'&&e.source===a.target&&ctx.time>=a.at[i]&&
      arena.models.get(e.target)?.visible?[at(e.target,1.22)]:[])
    gateScene(c,(ctx.time-a.start)/(a.impact-a.start),{x:foot.x/scale,y:foot.y/scale},z,stars)
    return
  }
  if(a?.tigerPass&&arena.models.get(a.uid)?.visible){
    const t=passTime(a,ctx.time),foot=at(a.uid,0),z=Math.abs(foot.y-at(a.uid,1).y)
    const heads=a.fx.flatMap((e,i)=>e.type==='stun'&&e.source===a.uid&&ctx.time>=a.at[i]&&
      arena.models.get(e.target)?.visible?[at(e.target,1.33)]:[])
    passGlow(c,foot,z,t,passPose(t,a.fx,a.uid,ctx.units.get(a.uid).max),heads)
    return
  }
  if(a?.eggBomb&&arena.models.get(a.uid)?.visible){
    const foot=at(a.uid,0),z=Math.abs(at(a.uid,1).y-foot.y)
    const p=arena.project(arena.point(a.fx[0].to)),i=a.fx.findIndex(e=>e.source===a.uid&&newborn(e))
    const hatch=i<0?null:Math.max(.33,bombTime(a,a.at[i])-1)
    bombScene(c,bombTime(a,ctx.time),foot,{x:p.x/scale,y:p.y/scale-.42*z},z,a.side?-1:1,hatch,arena.models.get(a.uid).userData.printTier)
    return
  }
  if(a?.dragon&&arena.models.get(a.uid)?.visible){
    const {first,crash,target,stun}=a.dragon
    const {q,r}=dragonPose(a,ctx.time)
    const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    // 固定在日志记录的受击格，击退时龙头不会跟着受击者滑走。
    const spot=i=>{
      const p=arena.project(arena.point(a.fx[i].to))
      return {x:p.x/scale,y:p.y/scale-z*.51}
    }
    const age=crash<0?-1:(ctx.time-a.at[crash])/(a.finish-a.at[crash])
    const dir=Math.sign(a.to%8-a.from%8)||(a.side?-1:1)
    const wall=crash>=0?spot(crash):null
    if(wall){
      const from=arena.project(arena.point(a.from)),to=arena.project(arena.point(a.to))
      const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy)||1
      wall.x+=dx/d*.49*z
      wall.y+=dy/d*.49*z
    }
    const hd=arena.models.get(a.uid).userData.animatedDragon
    const fist=hd?at(a.uid,.51,dir*.29):at(a.uid,.396,a.id===8?-.198:dir*.19),contact=spot(first)
    if(a.id===8&&!hd){
      const palm={x:fist.x+(contact.x-fist.x)*.34,y:fist.y+(contact.y-fist.y)*.34}
      stuntPunch(c,arena.models.get(a.uid).userData.dragonArt,fist,palm,q,r,z,false,false,ctx.units.get(a.uid)?.id===8?ctx.units.get(a.uid).star:1)
    }
    dragonScene(c,{chest:at(a.uid,.458,.025),fist,
      target:contact,crash:wall,stars:stun&&arena.models.get(target)?.visible?at(target,1.15):null,z,q,r,age,star:ctx.units.get(a.uid)?.id===8?ctx.units.get(a.uid).star:1})
  }
  if(a?.verdict&&arena.models.get(a.uid)?.visible){
    const foot=at(a.uid,0),top=at(a.uid,1)
    const heads=a.verdict.filter(id=>arena.models.get(id)?.visible).map(id=>at(id,.98,.37))
    verdictScene(c,verdictTime(a,ctx.time),Math.hypot(top.x-foot.x,top.y-foot.y),
      foot,at(a.uid,.683),at(a.uid,.398,.012),heads,a.side?-1:1,ctx.units.get(a.uid)?.star)
  }
  if(a?.moveId===7&&a.type==='cast'&&arena.models.get(a.uid)?.visible){
    const foot=at(a.uid,0),top=at(a.uid,1)
    const row=meadowTargets(a.fx,a.uid,e=>arena.models.get(e.target)?.visible&&at(e.target,0))
    meadowScene(c,foot,row,meadowTime(a,ctx.time),Math.abs(top.y-foot.y),ctx.units.get(a.uid)?.id===7?ctx.units.get(a.uid).star:1)
  }
  if(a?.phone==='voice'&&arena.models.get(a.uid)?.visible){
    const feet=at(a.uid,0),top=at(a.uid,1)
    const z=Math.hypot(top.x-feet.x,top.y-feet.y)
    const p=arena.project(arena.point(a.fx[0].to))
    const hit={x:p.x/scale,y:p.y/scale-.56*z}
    const stars=[]
    a.fx.forEach((e,i)=>{
      if(e.type==='stun'&&arena.models.get(e.target)?.visible)
        stars.push({p:at(e.target,1.13),at:voiceTime(a,a.at[i])})
    })
    voiceScene(c,voiceTime(a,ctx.time),z,at(a.uid,.635,.002),hit,stars,a.side?-1:1,a.id===4,a.id===4?ctx.units.get(a.uid)?.star:1)
  }
  if(a?.guard&&arena.models.get(a.uid)?.visible){
    const t=(ctx.time-a.start)/(a.finish-a.start)
    const height=id=>Math.abs(at(id,1).y-at(id,0).y)
    const hero=ctx.units.get(a.uid)
    const hands=hero?.id===3?guardPose(t,a.side?-1:1).hands.map(({x,y},i)=>horsePoint(arena,scale,a.uid,i,at(a.uid,y,x))):
      [at(a.uid,.52,-.18),at(a.uid,.52,.18)]
    const shields=new Set(a.fx.filter(e=>e.type==='shield').map(e=>e.target))
    const team=[]
    for(const [id,u] of ctx.units)if(u.side===hero?.side&&u.hp&&arena.models.get(id)?.visible)
      team.push({point:at(id,.49),size:height(id),shield:shields.has(id)})
    guardScene(c,t,height(a.uid),hands,team,hero?.id===3?hero.star:1)
  }
  if(a?.whip&&arena.models.get(a.uid)?.visible){
    const t=(ctx.time-a.start)/(a.finish-a.start)
    const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const frame=whipPose(t,a.side?-1:1,a.whip.length)
    const hands=frame.hands.map(({x,y},i)=>horsePoint(arena,scale,a.uid,i,at(a.uid,y,x)))
    const hits=a.whip.map((hit,i)=>{
      const {target,to}=hit.event
      const visible=arena.models.get(target)?.visible
      const pos=visible?null:arena.project(arena.point(to))
      const point=visible?at(target,whipHeight[i]):{x:pos.x/scale,y:pos.y/scale-.47*z}
      return {...hit,point,head:visible&&at(target,1.06)}
    })
    whipScene(c,t,z,hands,hits,ctx.units.get(a.uid)?.star)
  }
  if(a?.concert){
    const m=arena.models.get(a.uid)
    if(!m)return
    const center=arena.project(arena.point(a.from)),foot={x:center.x/scale,y:center.y/scale}
    const z=Math.hypot(at(a.uid,1).x-at(a.uid,0).x,at(a.uid,1).y-at(a.uid,0).y)
    const hits=[]
    a.fx.forEach((e,i)=>{
      if(e.type!=='wave')return
      const p=arena.project(arena.point(e.to))
      hits.push({x:p.x/scale,y:p.y/scale-.56*z,at:a.at[i]-a.start,drain:!!e.mana})
    })
    mainStage(c,ctx.time-a.start,z,foot,micPoint(arena,scale,a.uid,at(a.uid,.575,-.036)),hits,casting(ctx).length===1,ctx.units.get(a.uid)?.star)
  }
  if(a?.ruling&&arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible){
    const t=rulingTime(a,ctx.time),dir=a.side?-1:1
    const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const egg=a.ruling[0],model=egg&&arena.models.get(egg.target)
    const p=egg&&arena.project(arena.point(egg.to))
    const foot=p&&{x:p.x/scale,y:p.y/scale}
    const pods=model?.visible&&[0,1].map(i=>{
      const pod=model.getObjectByName?.('wing-pod-'+i)
      if(!pod)return null
      const v=arena.project(pod.localToWorld(pod.position.clone().set(0,-.245,0)))
      return {x:(v.x/scale-foot.x)/z,y:(v.y/scale-foot.y)/z}
    })
    rulingScene(c,t,z,{beak:at(a.uid,.683),chest:at(a.uid,.398,.012)},
      at(a.target,.58,.36*dir),foot,dir,pods,ctx.units.get(a.uid)?.star,arena.models.get(a.target).userData.printTier)
  }
  if(a?.popcorn){
    const z=Math.abs(at(a.target,1).y-at(a.target,0).y)
    const drops=[],guards=[],charged=new Set(a.fx.filter(e=>e.type==='energy').map(e=>e.target))
    for(const e of a.fx){
      if(e.type==='egg'){
        const p=arena.project(arena.point(e.to))
        drops.push({x:p.x/scale,y:p.y/scale})
      }
      if(e.type==='shield'&&arena.models.get(e.target)?.visible){
        const center=at(e.target,.5),width=Math.abs(at(e.target,1).y-at(e.target,0).y)/z
        guards.push({center,width,charge:charged.has(e.target)})
      }
    }
    const mesh=arena.models.get(a.target)?.getObjectByName('held-egg')
    const tip=mesh&&arena.project(mesh.getWorldPosition(mesh.position.clone()))
    popcornScene(c,ctx.time-a.start,z,at(a.uid,.83),tip?{x:tip.x/scale,y:tip.y/scale}:at(a.target,.91),drops,guards,ctx.units.get(a.target)?.star)
  }
  if(a?.penalty){
    const dir=a.side?-1:1,z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
    const ref={mouth:at(a.target,.46),hand:at(a.target,.72,.38*dir)}
    const stun=a.fx.find(e=>e.type==='stun')
    const drops=a.fx.filter(e=>e.type==='egg').map(e=>{
      const p=arena.project(arena.point(e.to)),eyes=at(e.target,.735)
      const width=eyes?Math.abs(at(e.target,1).y-at(e.target,0).y)/z:0
      return {floor:{x:p.x/scale,y:p.y/scale},eyes,width}
    })
    const star=ctx.units.get(a.uid)?.star
    const egg=arena.models.get(a.uid)?.getObjectByName('held-egg')
    const p=star>1&&egg&&arena.project(egg.getWorldPosition(egg.position.clone()))
    penaltyScene(c,ctx.time-a.start,z,ref,stun&&at(stun.target,.65),p?{x:p.x/scale,y:p.y/scale}:at(a.uid,.91,.30*dir),drops,dir,star,ctx.units.get(a.target)?.star)
  }
  if(a?.reinforce){
    const top=at(a.uid,1),z=Math.abs(top.y-at(a.uid,0).y)
    const jet=uid=>{
      const feet=at(uid,0)
      return {feet,width:feet?Math.abs(feet.y-at(uid,1).y)/z:0}
    }
    const drops=[]
    a.reinforce.forEach((offset,i)=>{
      if(offset==null)return
      const e=a.fx[i],p=arena.project(arena.point(e.to))
      drops.push({angle:approach(e.from,e.to),floor:{x:p.x/scale,y:p.y/scale},age:ctx.time-a.at[i],heavy:!drops.length,...jet(e.target)})
    })
    const team=[]
    for(const u of ctx.units.values())if(u.chick&&u.side===a.side&&u.hp&&arena.models.has(u.uid)){
      team.push({...jet(u.uid),dir:u.side?-1:1})
    }
    rescueScene(c,ctx.time-a.start,z,top,drops,team,arena.models.get(a.uid)?.userData.printTier)
  }
  if(a?.royal){
    const mesh=arena.models.get(a.uid)?.getObjectByName('held-egg')
    if(mesh){
      const project=v=>{
        const p=arena.project(v)
        return {x:p.x/scale,y:p.y/scale}
      }
      const top=at(a.uid,1),z=Math.abs(top.y-at(a.uid,0).y)
      const drops=a.fx.filter(e=>e.type==='egg').map(e=>project(arena.point(e.to)))
      const guards=a.fx.filter(e=>e.type==='shield').map(e=>at(e.target,.5)).filter(Boolean)
      royalScene(c,ctx.time-a.start,z,top,project(mesh.getWorldPosition(mesh.position.clone())),at(a.uid,0,.31),drops,guards,50,ctx.units.get(a.uid)?.star)
    }
  }
  if(a?.counter){
    const mesh=arena.models.get(a.uid)?.getObjectByName('held-ball')
    if(mesh){
      const p=arena.project(mesh.getWorldPosition(mesh.position.clone()))
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      counterLight(c,(ctx.time-a.start)*2,z,at(a.uid,.49),at(a.target,.49),{x:p.x/scale,y:p.y/scale},at(a.counter.victim,.81),ctx.units.get(a.target)?.star)
    }
  }
  if(a?.song){
    const ball=arena.models.get(a.uid)?.getObjectByName('held-ball')
    if(ball){
      const p=arena.project(ball.getWorldPosition(ball.position.clone()))
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      const route=[a.uid,...a.song.passes.map(e=>e.target)].map(id=>at(id,.46))
      const head=at(a.song.victim,1)
      const dir=Math.sign(head.x-route[0].x)||(a.side?-1:1)
      concert(c,ctx.time-a.start,z,micPoint(arena,scale,a.target,at(a.target,.64,-.084)),{x:p.x/scale,y:p.y/scale},route,head,dir,ctx.units.get(a.target)?.star)
    }
  }
  if(a?.hatchShot){
    const project=mesh=>{
      const v=arena.project(mesh.getWorldPosition(mesh.position.clone()))
      return {x:v.x/scale,y:v.y/scale}
    }
    const ball=arena.models.get(a.uid)?.getObjectByName('held-ball')
    const egg=arena.models.get(a.target)?.getObjectByName('held-egg')
    if(ball&&egg){
      const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
      gild(c,project(egg),project(ball),a.hatchShot.map(h=>at(h.id,1)),ctx.time-a.start,z,ctx.units.get(a.target)?.star)
    }
  }
  if(a?.alley){
    const foot=at(a.target,0),top=at(a.target,1)
    if(foot&&top&&!ctx.reduced)gooseLob(c,ctx.units.get(a.target)?.star,foot,Math.abs(top.y-foot.y),ctx.time-a.start)
    const id=a.alley.victim,base=at(id,0),head=at(id,1)
    if(base&&head)alleyStars(c,head,Math.abs(head.y-base.y),ctx.time-a.impact,a.fx.some(e=>e.type==='stun'))
  }
  if(a?.shoulder){
    const top=at(a.uid,1),base=at(a.uid,0)
    const targets=a.fx.filter(e=>e.type==='ball').map(e=>at(e.target,.43)).filter(Boolean)
    if(top&&base)ironScene(c,at(a.uid,.52),targets,(ctx.time-a.start)/(a.finish-a.start),Math.abs(top.y-base.y),a.side,ctx.units.get(a.uid)?.star)
  }
  if(a?.taiji==='taiSpring'){
    const feet=id=>{
      if(!arena.models.get(id)?.visible)return
      const p=at(id,0)
      return {...p,z:Math.abs(p.y-at(id,1).y)}
    }
    const panda=feet(a.uid),capy=feet(a.target)
    if(panda&&capy)spaScene(c,spaTime(a,ctx.time),panda.z,panda,capy,
      spaTargets(a.fx,a.uid,a.target,e=>feet(e.target)),a.side?-1:1)
  }else if(a?.storm){
    const t=ctx.time-a.start,dir=a.side?-1:1
    const foot=at(a.uid,0),top=at(a.uid,1)
    if(foot&&top){
      const z=Math.abs(foot.y-top.y)
      const wrists=(id,pose)=>pose.hands.map(({x,y},i)=>horsePoint(arena,scale,id,i,at(id,y,x)))
      const targets=a.storm.map(hit=>{
        const {target,to}=hit.event
        if(arena.models.get(target)?.visible)return {...hit,point:at(target,.56),head:at(target,1.07)}
        const p=arena.project(arena.point(to))
        return {...hit,point:{x:p.x/scale,y:p.y/scale-.48*z}}
      })
      stormScene(c,t,z,wrists(a.uid,teacherPose(t,dir)),wrists(a.target,masterPose(t,dir)),targets,ctx.units.get(a.target)?.star)
    }
  }else if(a?.taiji){
    const kind=a.taiji==='taiBolt'?'bolt':'shield'
    const targets=a.fx.filter(e=>e.type===kind).map(e=>at(e.target,kind==='shield'?.18:.43)).filter(Boolean)
    const foot=at(a.uid,0),top=at(a.uid,1)
    if(foot&&top)taijiScene(c,a.taiji,at(a.uid,.55,-.23),at(a.target,.54),targets,
      (ctx.time-a.start)/(a.finish-a.start),Math.max(13,Math.abs(foot.y-top.y)*.235))
  }
  if(a?.market==='split'){
    const foot=at(a.uid,0),top=at(a.uid,1),hit=a.fx.find(e=>e.type==='melon')
    if(!foot||!top||!hit)return
    const q=melonClock(ctx.time,a),cell=arena.point(hit.to),v=cell.clone()
    const screen=u=>{
      const p=arena.project(melonFlight(v,arena.models.get(a.uid),cell,u,a.side))
      return {x:p.x/scale,y:p.y/scale}
    }
    melonScene(c,q,foot,screen(1),Math.abs(foot.y-top.y),a.side?-1:1,q>=1&&q<2?screen(q-1):null,ctx.units.get(a.uid)?.id===6?ctx.units.get(a.uid).star:1)
  }else if(a?.market==='share'){
    const foot=at(a.uid,0),top=at(a.uid,1)
    if(!foot||!top)return
    const point=(pos,h)=>{
      const v=arena.point(pos).clone()
      v.y+=h
      const p=arena.project(v)
      return {x:p.x/scale,y:p.y/scale}
    }
    shareScene(c,(ctx.time-a.start)/(a.finish-a.start),foot,Math.abs(foot.y-top.y),
      a.side?-1:1,shareRolls(a.fx,a),point,arena.models.get(a.uid).userData.id===6,ctx.units.get(a.uid)?.id===6?ctx.units.get(a.uid).star:1)
  }else if(a?.market==='weigh'){
    const actor=arena.models.get(a.uid),seller=arena.models.get(a.target)
    if(!actor?.visible||!seller?.visible)return
    const phone=actor.getObjectByName('held-phone')
    const p=phone?.visible?arena.project(phone.getWorldPosition(actor.position.clone())):null
    const hand=p?{x:p.x/scale,y:p.y/scale}:at(a.uid,.62,-.19)
    const dir=a.side?-1:1,foot=at(a.target,0),top=at(a.target,1)
    const z=Math.hypot(top.x-foot.x,top.y-foot.y)
    const hits=weighHits(a.fx,a.uid,i=>weighTime(a,a.at[i]))
    for(const h of hits){
      const v=arena.point(h.event.to).clone()
      v.y+=.51
      const spot=arena.project(v)
      h.p={x:spot.x/scale,y:spot.y/scale}
    }
    weighScene(c,weighTime(a,ctx.time),z,foot,hand,hits,dir,ctx.units.get(a.uid)?.star,ctx.units.get(a.target)?.star)
  }
  if(a?.market==='tap'){
    const actor=id=>{
      if(!arena.models.has(id))return null
      const foot=at(id,0),head=at(id,1)
      return {z:Math.hypot(foot.x-head.x,foot.y-head.y),at:(y,x)=>at(id,y,x)}
    }
    const hit=a.fx.find(e=>e.type==='melon'),seller=a.uid===a.speaker?a.target:a.uid
    const dir=Math.sign(arena.point(a.to).x-arena.point(a.from).x)||(a.side?-1:1)
    const listeners=a.fx.filter(e=>e.type==='energy'&&[seller,a.speaker].includes(e.target)).map(e=>actor(e.target)).filter(Boolean)
    ripeScene(c,ripeTime(ctx.time,a),actor(seller),actor(a.speaker),hit&&actor(hit.target),
      a.fx.some(e=>e.type==='stun'&&e.target===hit?.target),listeners,dir,ctx.units.get(a.speaker)?.star,ctx.units.get(seller)?.star)
  }else if(a?.dub==='whistle'){
    const actor=id=>{
      if(!arena.models.get(id)?.visible)return null
      const top=at(id,1),foot=at(id,0),z=Math.hypot(top.x-foot.x,top.y-foot.y)
      return {top,z,chest:at(id,.398,.012),beak:at(id,.683),ears:[at(id,.67,-.22),at(id,.67,.22)]}
    }
    const receivers=type=>a.fx.filter(e=>e.type===type).map(e=>actor(e.target)).filter(Boolean)
    whistleLoop(c,loopTime(a,ctx.time),actor(a.speaker),actor(a.speaker===a.uid?a.target:a.uid),
      receivers('stun'),receivers('shield'),a.side?-1:1,ctx.units.get(a.speaker)?.star,ctx.units.get(a.speaker===a.uid?a.target:a.uid)?.star)
  }else if(a?.dub==='rewind'){
    const team=[]
    for(const e of a.fx){
      if(e.type!=='energy'||e.source!==a.uid)continue
      const id=e.target,model=arena.models.get(id)
      if(!model?.visible)continue
      const foot=at(id,0),head=at(id,1),z=Math.hypot(foot.x-head.x,foot.y-head.y)
      const ears=ctx.units.get(id)?.id===5?[at(id,.67,-.22),at(id,.67,.22)]:null
      team.push({foot,head,z,ears,lead:id===a.uid,image:model.userData.rewindPrint})
    }
    tapeScene(c,tapeTime(ctx.time,a),team,a.side?-1:1,ctx.units.get(a.uid)?.star)
  }else if(a?.dub==='pitch'){
    const target=type=>a.fx.find(e=>e.type===type&&e.source===a.uid)?.target
    const ally=target('energy'),enemy=target('wave')
    const top=at(a.uid,1),head=at(enemy,.69)
    if(!top)return
    const z=Math.abs(top.y-at(a.uid,0).y),h=head?Math.abs(at(enemy,1).y-at(enemy,0).y):0
    const [x,y]=a.id===5?weapons[armId.bottle].origin:[0,.55]
    pitchScene(c,pitchTime(ctx.time,a.rise,a.impact,a.finish),at(a.uid,y,x),top,at(ally,.51),head,z,h,a.id===5?ctx.units.get(a.uid)?.star:1)
  }else if(a?.snap){
    const {horse,singer}=a.snap
    const base=at(horse,0),top=at(horse,1)
    if(!base||!top)return
    const z=Math.abs(top.y-base.y),[x,y]=weapons[armId.bottle].origin
    snapScene(c,ctx.time-a.start,a.snap,a.side?-1:1,z,(x,y,i)=>horsePoint(arena,scale,horse,i,at(horse,y,x)),at(singer,y,x),
      (e,h)=>{
        if(arena.models.get(e.target)?.visible)return at(e.target,h)
        const p=arena.project(arena.point(e.to))
        return {x:p.x/scale,y:p.y/scale-z*h}
      },ctx.units.get(horse)?.star,ctx.units.get(singer)?.star)
  }else if(a?.dub==='stereo'){
    const actor=id=>{
      if(!arena.models.get(id)?.visible)return null
      const top=at(id,1),foot=at(id,0),z=Math.hypot(top.x-foot.x,top.y-foot.y)
      const [x,y]=weapons[id===a.speaker?armId.bottle:armId.ram].origin
      return {top,foot,z,mic:micPoint(arena,scale,id,at(id,y,x)),ears:[at(id,.67,-.22),at(id,.67,.22)]}
    }
    const team=a.fx.filter(e=>e.type==='energy').map(e=>actor(e.target)).filter(Boolean)
    stereoScene(c,stereoTime(a,ctx.time),actor(a.speaker),actor(a.speaker===a.uid?a.target:a.uid),team,ctx.units.get(a.speaker)?.star,ctx.units.get(a.speaker===a.uid?a.target:a.uid)?.star)
  }
}

function basicAccent(c,ctx,arena,scale,at){
  for(const move of ctx.actions){
    if(move.type==='attack'&&ctx.time>move.start&&ctx.time<move.finish){
      rookieAccent(c,ctx,arena,scale,at,move)
      const w=weapon(ctx.units.get(move.uid))
      if(w?.shape==='scepter'&&ctx.units.get(move.uid)?.star>1){
        const star=ctx.units.get(move.uid).star
        const model=arena.models.get(move.uid),egg=model?.getObjectByName('attack-shot')
        const [x,y]=staffTip(star,false)
        const z=Math.abs(at(move.uid,1).y-at(move.uid,0).y)
        if(egg?.visible){
          const p=arena.project(egg.getWorldPosition(egg.position.clone()))
          royalTrail(c,star,at(move.uid,y,x),{x:p.x/scale,y:p.y/scale},z,ctx.time-move.start)
        }
        if(move.fx[0]?.type!=='miss')sealBurst(c,star,at(move.target,.62),z,(ctx.time-move.impact)/(move.finish-move.impact))
      }
      if(w?.shape==='thunderFists'){
        const side=Math.sign(move.to%8-move.from%8)||(ctx.units.get(move.uid).side?-1:1)
        const p=ctx.time<move.impact?.6*(ctx.time-move.start)/(move.impact-move.start):
          .6+.4*(ctx.time-move.impact)/(move.finish-move.impact)
        const base=at(move.uid,0),top=at(move.uid,1)
        const hands=fistFrame(p,side).hands.map(({x,y},i)=>horsePoint(arena,scale,move.uid,i,at(move.uid,y,x)))
        if(base&&top)fistLight(c,p,Math.abs(top.y-base.y),hands,at(move.target,.72,-side*.093),move.fx[0]?.n>0&&!move.fx[0].blocked,ctx.units.get(move.uid)?.star)
      }
      if(w?.shape==='phone'&&!ctx.reduced){
        const model=arena.models.get(move.uid)
        const phone=model?.getObjectByName('attack-shot')??model?.getObjectByName('held-phone')
        if(phone?.visible){
          const p=arena.project(phone.getWorldPosition(model.position.clone()))
          const q=Math.min(1,(ctx.time-move.start)/(move.impact-move.start))
          const r=Math.max(0,(ctx.time-move.impact)/(move.finish-move.impact))
          const miss=move.fx[0]?.type==='miss',side=Math.sign(move.to%8-move.from%8)||(move.side?-1:1)
          phoneLight(c,at(move.uid,w.origin[1],w.origin[0]),at(move.target,miss?1.29:.67,-side*.11),
            {x:p.x/scale,y:p.y/scale},q,r,Math.abs(at(move.uid,1).y-at(move.uid,0).y),miss,ctx.units.get(move.uid)?.star)
        }
      }
      if(w?.shape==='ram'){
        const base=at(move.uid,0),top=at(move.uid,1)
        const note=arena.models.get(move.uid)?.userData.flight
        const point=note?.visible?arena.project(note.position):null
        const q=Math.min(1,(ctx.time-move.start)/(move.impact-move.start))
        const r=Math.max(0,(ctx.time-move.impact)/(move.finish-move.impact))
        if(base&&top)ramWave(c,micPoint(arena,scale,move.uid,at(move.uid,w.origin[1],w.origin[0])),at(move.target,.49),q,r,
          Math.abs(top.y-base.y),move.fx[0]?.type==='miss',point&&{x:point.x/scale,y:point.y/scale},ctx.units.get(move.uid)?.star)
      }
      if(w?.shape==='ladle'&&!ctx.reduced){
        const base=at(move.uid,0),top=at(move.uid,1)
        const q=Math.min(1,(ctx.time-move.start)/(move.impact-move.start))
        const r=Math.max(0,(ctx.time-move.impact)/(move.finish-move.impact))
        const miss=move.fx[0].type==='miss',ball=arena.models.get(move.uid)?.userData.flight
        const point=q<1&&ball?.visible?arena.project(ball.position):null
        if(base&&top)springWater(c,at(move.uid,w.origin[1]),at(move.target,miss?1.28:.74),
          Math.abs(top.y-base.y),q,r,miss,point&&{x:point.x/scale,y:point.y/scale})
      }
      if(w?.shape==='mic'){
        const [x,y]=w.origin,base=at(move.uid,0),top=at(move.uid,1)
        const miss=move.fx[0].type==='miss'
        const q=Math.min(1,(ctx.time-move.start)/(move.impact-move.start))
        const rest=Math.max(0,(ctx.time-move.impact)/(move.finish-move.impact))
        const core=arena.models.get(move.uid)?.userData.flight
        const p=core?.visible?arena.project(core.position):null
        if(base&&top)highNote(c,micPoint(arena,scale,move.uid,at(move.uid,y,x)),at(move.target,miss?1.277:.717),q,rest,
          Math.abs(top.y-base.y),miss,p&&{x:p.x/scale,y:p.y/scale},ctx.units.get(move.uid)?.star)
      }
      if(w?.id>=20||w?.shape==='silk'||w?.shape==='sword'||w?.melee&&w.id>=9){
        const [x,y]=w.origin,base=at(move.uid,0),top=at(move.uid,1)
        const q=Math.min(1,(ctx.time-move.start)/(move.impact-move.start))
        const rest=Math.max(0,(ctx.time-move.impact)/(move.finish-move.impact))
        if(base&&top&&w.shape==='rake'&&!ctx.reduced&&q>.76&&rest<.55&&move.fx[0].n>0){
          const p=at(move.target,.47),z=Math.abs(top.y-base.y)
          if(p){
            const dir=Math.sign(p.x-base.x)||(move.side?-1:1)
            gooseFlash(c,ctx.units.get(move.uid)?.star,p.x-dir*.19*z,p.y,z*.43*Math.min(1,(q-.76)/.24)*(1-rest/.55),dir,rest)
          }
        }
        if(base&&top&&w.shape==='eggshell'&&!ctx.reduced)
          shellRush(c,arena.models.get(move.uid)?.userData.printTier,at(move.uid,.78),at(move.target,.43),q,rest,Math.abs(base.y-top.y),move.fx[0].type==='miss'||move.fx[0].text==='挡')
        if(base&&top&&w.shape==='mirror'){
          const dir=Math.sign(move.to%8-move.from%8)||(move.side?-1:1)
          const miss=move.fx[0].type==='miss'
          pluckStar(c,(u,v)=>at(move.uid,v,u),at(move.target,miss?1.26:.55),
            q,rest,Math.abs(top.y-base.y),miss,dir)
        }else if(base&&top&&w.shape==='card'){
          redCard(c,at(move.uid,y,x),at(move.target,.39),q,rest,Math.abs(base.y-top.y),
            move.fx[0].type==='miss'||move.fx[0].text==='挡',ctx.units.get(move.uid)?.star)
        }else if(base&&top&&w.shape==='stamp'){
          if(!ctx.reduced)rejectShot(c,at(move.uid,.742),at(move.target,.755),q,rest,
            Math.abs(top.y-base.y),move.fx[0].type==='miss')
        }else if(base&&top&&w.shape==='bulldozer'){
          const miss=move.fx[0].type==='miss'
          accent(c,w,at(move.uid,.03,-.29),at(move.target,miss?1.26:.79),q,rest,Math.abs(top.y-base.y),miss)
        }else if(base&&top&&w.shape==='barbell'){
          const {ironArt,ironSide}=arena.models.get(move.uid).userData
          if(ironSide)throwIron(c,ironArt,(u,v)=>at(move.uid,v,u),at(move.target,.54),
            q,rest,Math.abs(top.y-base.y),move.fx[0].type==='miss',ironSide)
        }else if(base&&top&&w.shape==='pear'){
          const hand=arena.models.get(move.uid).userData.pearHand
          if(hand)pearPunch(c,hand.art,(u,v)=>at(move.uid,v,u),at(move.target,0),
            q,rest,Math.abs(top.y-base.y),!move.fx[0].n,hand.side)
        }else if(base&&top&&w.shape==='buckle'){
          const m=arena.models.get(move.uid).userData
          if(m.extending)bucklePunch(c,m.buckleArt,(u,v)=>at(move.uid,v,u),at(move.target,.745),
            q,rest,Math.abs(top.y-base.y),move.fx[0].type==='miss')
        }else if(base&&top&&w.shape==='glove'){
          const art=arena.models.get(move.uid).userData.boxingArt
          const dir=Math.sign(move.to%8-move.from%8)||(move.side?-1:1)
          const shoulders=[-.11,.177].map(x=>at(move.uid,.505,x))
          beatHook(c,art,shoulders,at(move.target,.735),q,rest,Math.abs(top.y-base.y),move.fx[0].type==='miss'||!move.fx[0].n,dir)
        }else if(base&&top&&w.shape==='halberd'){
          const {span,y}=gatePose(q,rest)
          const hands=[-1,1].map(sign=>at(move.uid,y,.055+sign*span))
          gateLight(c,hands,at(move.target,.55),q,rest,Math.abs(top.y-base.y),move.fx[0].type==='miss')
        }else if(base&&top&&w.shape==='piston'){
          const model=arena.models.get(move.uid)
          const dir=Math.sign(move.to%8-move.from%8)||(ctx.units.get(move.uid).side?-1:1)
          const nozzles=[0,1].map(i=>{
            const pod=model.getObjectByName('wing-pod-'+i)
            const v=pod.localToWorld(model.position.clone().set((i?1:-1)*.069,-.274,0))
            const point=arena.project(v)
            return {x:point.x/scale,y:point.y/scale}
          })
          ramFlare(c,nozzles,at(move.target,.49,-dir*.21),dir,q,rest,Math.abs(base.y-top.y),move.fx[0].type==='miss')
        }else if(base&&top&&w.id>=20){
          const model=arena.models.get(move.uid),shot=model.userData.flight
          const v=shot?.visible&&shot.name==='attack-shot'?arena.project(shot.getWorldPosition(model.position.clone())):null
          const start=at(move.uid,y,x),z=Math.abs(top.y-base.y),miss=move.fx[0].type==='miss'
          if(w.shape==='beak'){
            const side=Math.sign(move.to%8-move.from%8)
            accent(c,w,start,at(move.target,.53,-.28*side),q,rest,z,miss||move.fx[0].blocked||!move.fx[0].n)
          }else if(w.shot==='staffNote'){
            if(!ctx.reduced)accent(c,w,start,at(move.target,miss?1.25:.56),q,rest,z,miss||move.fx[0].blocked)
          }else if(w.shot==='comet'){
            accent(c,w,start,at(move.target,miss?1.25:.56),q,rest,z,miss,v?{x:v.x/scale,y:v.y/scale}:null)
          }else if(w.shape==='skewer'){
            const point=(vector,fallback)=>{
              const p=vector&&arena.project(vector)
              return p?{x:p.x/scale,y:p.y/scale}:fallback
            }
            const tip=point(model.userData.nightTip?.(),at(move.uid,.88,x))
            const bottom=point(model.userData.skewerBase?.(),at(move.uid,.59,x))
            spicyFire(c,tip,bottom,at(move.target,miss?1.25:.74),q,rest,z,miss,v&&{x:v.x/scale,y:v.y/scale})
          }else if(w.shape==='pan'){
            if(rest<.67)bento(c,at(move.uid,.866,x),at(move.target,.78),q,rest,z,miss,model.userData.egg)
          }else{
            const height=({teapot:miss?1.17:.72,orbit:.54,hoop:.46,bow:.717,weight:.1,beak:.69,whistle:miss?1.27:.72,slate:.72,keyboard:.74,glove:.72,pump:.65})[w.shape]??.43
            accent(c,w,start,at(move.target,height),q,rest,z,miss||(w.shape==='whistle'&&move.fx[0].text==='挡'),v?{x:v.x/scale,y:v.y/scale}:null)
          }
        }else if(base&&top&&w.shape==='bamboo'){
          strike(c,w,at(move.uid,.48),at(move.target,.49),q,rest,Math.abs(base.y-top.y),
            move.fx[0].type==='miss'||move.fx[0].text==='挡')
        }else if(base&&top&&w.shape==='silk'){
          const face=at(move.target,.78),dir=face?.x<base.x?-1:1
          // 原画袖花相对袖轴约 (±55, -37)。离袖后保留展开位置，收袖不牵动飞花。
          const sleeve=arena.models.get(move.uid).getObjectByName?.(dir<0?'dance-sleeve-0':'dance-sleeve-1')
          const pin=sleeve?.position.clone().set(dir*55/444,-37/444,0)
          if(pin&&q>.56)pin.applyAxisAngle(pin.clone().set(0,0,1),dir*sleeveDance(.56).angle-sleeve.rotation.z)
          const point=pin&&arena.project(sleeve.localToWorld(pin))
          const cuff=point?{x:point.x/scale,y:point.y/scale}:at(move.uid,.625,.13*dir)
          peonyDance(c,at(move.uid,.895),cuff,face,q,rest,Math.abs(base.y-top.y),move.fx[0].type==='miss')
        }else if(base&&top&&w.shape==='sword'){
          flyingSword(c,at(move.uid,y,x),at(move.uid,y),at(move.target,.53),q,rest,
            Math.abs(base.y-top.y),move.fx[0].type==='miss',at(move.uid,.69,.026))
        }else if(base&&top&&w.shape==='drill'){
          mechBurst(c,at(move.uid,.55),at(move.target,.53),q,rest,Math.abs(base.y-top.y),move.fx[0].type==='miss')
        }else if(base&&top)strike(c,w,at(move.uid,y,x),at(move.target,.43),q,rest,Math.abs(base.y-top.y),
          move.fx[0].type==='miss'||move.fx[0].text==='挡')
      }
    }
    if(move.type==='attack'&&move.id===8&&ctx.time>=move.start&&ctx.time<move.finish){
      const demo=ctx.frame.after.demoAttack,hit=move.fx[0].n>0
      const q=Math.min(1,(ctx.time-move.start)/(move.impact-move.start))
      const r=Math.max(0,(ctx.time-move.impact)/(move.finish-move.impact))
      const hd=arena.models.get(move.uid)?.userData.animatedDragon
      const base=at(move.uid,0),top=at(move.uid,1),fist=hd?at(move.uid,.51,.21*(Math.sign(move.to%8-move.from%8)||1)):at(move.uid,.396,-.198)
      const target=at(move.target,.48)
      if(base&&top&&target&&fist){
        const z=Math.abs(top.y-base.y),dir=target.x<fist.x?-1:1
        target.x-=dir*z*(move.fx[0].type==='miss'?.42:.16)
        stuntPunch(c,arena.models.get(move.uid).userData.dragonArt,fist,target,q,r,z,hit,false,ctx.units.get(move.uid)?.star,hd)
      }
      if(hit&&q===1)duang(c,at(move.target,demo?1.27:1.4),r,demo?46:25,true)
    }
    if(move.type==='attack'&&move.id===6&&ctx.time>=move.start&&ctx.time<move.finish){
      const [x,y]=weapons[armId.melon].origin
      const model=arena.models.get(move.uid),pin=model?.userData.melonMouth
      const pos=pin&&arena.project(model.localToWorld(pin.clone()))
      const mouth=pos?{x:pos.x/scale,y:pos.y/scale}:at(move.uid,y,x),top=at(move.uid,1),base=at(move.uid,0)
      if(pin&&ctx.time<move.release)continue
      if(!mouth||!base||!top)continue
      const size=Math.abs(base.y-top.y),end=at(move.target,.48)
      const side=Math.sign(end?.x-mouth.x)||(move.side?-1:1)
      if(ctx.time<move.impact)puff(c,mouth,(ctx.time-move.start)/(move.impact-move.start),size,side,ctx.units.get(move.uid)?.star)
      else if(ctx.time>move.impact&&move.fx[0].type!=='miss')
        pipBounce(c,end,(ctx.time-move.impact)/(move.finish-move.impact),size,side,ctx.units.get(move.uid)?.star)
    }
    if(move.type!=='attack'||move.id!==5||ctx.time<move.start||ctx.time>=move.finish)continue
    const [x,y]=weapons[armId.bottle].origin
    const start=at(move.uid,y,x),end=at(move.target,.61)
    if(!start||!end)continue
    const q=Math.min(1,(ctx.time-move.start)/(move.impact-move.start))
    const rest=Math.max(0,(ctx.time-move.impact)/(move.finish-move.impact))
    const miss=move.fx[0].type==='miss'||move.fx[0].text==='挡'
    const z=Math.abs(at(move.uid,1).y-at(move.uid,0).y)
    if(move.fx[0].type==='miss')end.y-=z*.62
    followVoice(c,start,end,q,rest,z,miss||!move.fx[0].n,at(move.target,1),ctx.units.get(move.uid)?.star)
  }
}

function projectDisc(arena,mesh,scale,height){
  if(!mesh?.visible)return null
  const world=mesh.getWorldPosition(mesh.position.clone())
  const p=arena.project(world)
  const {radius,tube=0}=mesh.geometry.parameters
  const r=(radius+tube)*mesh.getWorldScale(mesh.scale.clone()).x
  const eye=world.applyMatrix4(arena.camera.matrixWorldInverse)
  const depth=-eye.z,focal=height*arena.camera.projectionMatrix.elements[5]/2
  // 由球的近缘估算外接圆，计入离轴投影和发光描边。
  const extent=focal*r*eye.length()/(depth*(depth-r))+4
  return {x:p.x/scale,y:p.y/scale,extent}
}

// 读谱可以嵌在另一人的绝招中间。逐拍回放从拍前状态读到当前时刻，
// 直接跳转只看那一拍已保存的结果，拖回去也不会沿用上次画出的标记。
function lockedTargets({frame,sheet,time}){
  const before=frame.before.scoreCall,after=frame.after.scoreCall
  if(!before&&!after)return
  if(frame.still)return after?.status==='warning'?after.targets:undefined
  const last=sheet.events.findLast(e=>e.scoreCall&&e.time<=time)
  if(last)return last.scoreCall==='warning'?after?.targets:undefined
  return before?.status==='warning'?before.targets:undefined
}

// 用本帧三维坐标投到同一张等比例画布，保留脸、球和篮筐，再分配体力条与数字。
const gearSheets=new Map()
function wornGear(c,{gear,x,y,span,side},reserve){
  const size=16,width=gear.length*18-2
  const edge=span+width/2+3
  for(const [px,py] of [[x,y-19],[x+side*edge,y],[x-side*edge,y]]){
    if(!reserve(px,py,width/2+1,9))continue
    c.save()
    gear.forEach((id,i)=>{
      const {src,x:col,y:row}=iconFrame('gear',id)
      let sheet=gearSheets.get(src)
      if(!sheet){
        sheet=new Image()
        sheet.src=src
        gearSheets.set(src,sheet)
      }
      if(!sheet.complete||!sheet.naturalWidth)return
      const unit=sheet.naturalWidth/4,left=px-width/2+i*18,top=py-size/2
      c.beginPath()
      c.roundRect(left,top,size,size,3)
      c.fillStyle=id>=10?gold:'#eadbff'
      c.fill()
      c.strokeStyle=ink
      c.lineWidth=1.5
      c.stroke()
      c.drawImage(sheet,col*unit,row*unit,unit,unit,left,top,size,size)
    })
    c.restore()
    break
  }
}

function vitals(c,ctx,arena,scale,width,height,header){
  const casts=casting(ctx),blocked=[],bars=[],racks=[],discs=[]
  const targets=lockedTargets(ctx)
  const reserve=(x,y,rx,ry)=>{
    if(y-ry<header||y+ry>height||x-rx<0||x+rx>width)return false
    if(discs.some(disc=>Math.hypot(Math.max(0,Math.abs(x-disc.x)-rx),Math.max(0,Math.abs(y-disc.y)-ry))<disc.extent))return false
    if(blocked.some(v=>Math.abs(x-v.x)<rx+v.rx&&Math.abs(y-v.y)<ry+v.ry))return false
    blocked.push({x,y,rx,ry})
    return true
  }
  if(!ctx.reduced)for(const a of casts)if(a.alley||a.hatchShot||a.song||a.counter){
    const ball=arena.models.get(a.uid)?.getObjectByName('held-ball')
    if(ball?.visible){
      if(!ball.geometry.boundingSphere)ball.geometry.computeBoundingSphere()
      const center=ball.getWorldPosition(ball.position.clone())
      const p=arena.project(center)
      center.x+=ball.geometry.boundingSphere.radius*ball.getWorldScale(ball.scale.clone()).x
      discs.push({x:p.x/scale,y:p.y/scale,extent:Math.abs(arena.project(center).x-p.x)/scale+4})
    }
  }
  if(!ctx.reduced&&arena.models.size&&casts.some(a=>a.dunk)){
    for(const a of casts)if(a.dunk){
      const rim=arena.project(dunkRim(arena,a))
      blocked.push({x:rim.x/scale,y:rim.y/scale,rx:37,ry:32})
    }
    const group=arena.scene?.getObjectByName('arena-effects')??arena.scene
    group?.traverseVisible(mesh=>{
      if(mesh.name==='dunk-ball')discs.push(projectDisc(arena,mesh,scale,height))
      if(mesh.name==='dunk-rim'){
        const hoop=projectDisc(arena,mesh,scale,height)
        blocked.push({x:hoop.x,y:hoop.y,rx:hoop.extent,ry:hoop.extent})
      }
    })
  }
  for(const mesh of arena.weapons??[]){
    // 只给实体留空间。火花、壳片和音符余波短暂穿过时，仪表不应跳位。
    if(!mesh.visible||mesh.name!=='attack-shot'&&mesh.name!=='attack-hand')continue
    if(mesh.name==='attack-hand'&&Math.abs(mesh.scale.y)<.34)continue
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
    const sphere=mesh.geometry.boundingSphere
    const center=mesh.localToWorld(sphere.center.clone())
    const p=arena.project(center)
    center.x+=sphere.radius*Math.max(Math.abs(mesh.scale.x),mesh.scale.y)
    const r=Math.abs(arena.project(center).x-p.x)/scale
    blocked.push({x:p.x/scale,y:p.y/scale,rx:r,ry:r})
  }
  for(const [uid,m] of arena.models){
    const u=ctx.units.get(uid)
    if(!u?.hp||!m.visible||m.userData.combined||m.userData.popHidden)continue
    const air=u.id===27&&m.userData.airLayers?.length&&casts.find(a=>a.uid===uid&&a.type==='cast'&&a.moveId===27)
    const h=m.userData.height*m.scale.y*(air&&!ctx.reduced?Math.max(.42,m.userData.airLayers[0].scale.y-.12*m.userData.pressure):1)
    const v=m.position.clone()
    v.y+=.70*h
    v.z-=.17*.70*h
    const face=arena.project(v)
    const closeup=ctx.frame?.after.demoAttack
    const pad=closeup?Math.abs(arena.project(v.clone().setX(v.x+.28*h)).x-face.x)/scale:0
    blocked.push({x:face.x/scale,y:face.y/scale,rx:pad||(u.id===10?15:21),ry:pad*.75||(u.id===10?10:14)})
    v.y+=.30*h
    v.z-=.17*.30*h
    const top=arena.project(v)
    if(!top.visible)continue
    const shooting=casts.some(a=>a.uid===uid&&(a.swordVolley||a.eggBomb||a.market==='split'||a.market==='share')||a.returning?.target===uid)||
      casts.some(a=>(a.hatchShot||(a.song||a.counter)&&ctx.time>=a.peak)&&a.uid===uid&&ctx.time<a.impact)||closeup&&u.id===0&&ctx.sheet.actions.some(a=>a.type==='attack'&&a.uid===uid)
    const dash=!ctx.reduced&&casts.find(a=>a.uid===uid&&a.dash?.refund)
    const cook=!ctx.reduced&&casts.find(a=>a.eggSpa&&a.target===uid)
    const lift=cook ? .37*Math.sin(Math.PI*Math.min(1,bathTime(cook,ctx.time)/.33)):
      dash?.dash?dashFrame(dash,ctx.time).toss*.32:0
    const x=top.x/scale,y=Math.round(top.y/scale-9-(shooting?.76:lift)*Math.abs(top.y-face.y)/scale*3)
    // 后排持物在头顶和下一排的血条之间。密排时把前排的小表移往同队外侧。
    v.y-=.62*h
    v.z+=.17*.62*h
    const hands=arena.project(v)
    blocked.push({x:hands.x/scale,y:hands.y/scale,rx:u.summon?10:16,ry:u.summon?5:8})
    const w=u.summon?26:42
    const active=casts.some(a=>a.type!=='twist'&&(a.uid===uid||a.type==='duet'&&a.target===uid))
    const stun=u.stun||ctx.time<ctx.duration&&ctx.events.some(e=>e.type==='stun'&&e.target===uid&&
      !ctx.sheet.actions.some(a=>(a.fx?.[0]?.bath?.uid===uid||a.fx?.[0]?.eggGuests?.some(v=>v.uid===uid&&v.stunned))&&
        a.impact>=e.time&&a.impact<=ctx.time))
    const locked=targets?.includes(uid)
    const tag=locked?'锁':stun?'晕':u.boss!=null?'王':''
    bars.push({x,y,w,u,active,tag,priority:locked?4:active?3:tag?2:u.summon?0:1})
  }
  for(const m of bars.sort((a,b)=>b.priority-a.priority)){
    const {x,y,w,u,tag}=m
    const side=u.side?1:-1
    const place=(px,py,length,dir=0)=>{
      const span=length/2+(dir?6:3)
      const extra=tag?(dir?6:8):0
      if(!reserve(px+(dir||side)*extra,py,span+extra,tag?9:8))return false
      bar(c,m,px,py,length,dir)
      if(u.gear?.length)racks.push({gear:u.gear,x:px,y:py,span,side:dir||side})
      return true
    }
    if(place(x,y,w)||place(x,y+5,w))continue
    const length=u.summon?18:24
    const edge=u.summon?31:40
    // 沿前额找到空隙。只用当前投影决定位置，暂停、拖动与顺播结果一致。
    const aside=dir=>{
      const px=x+edge*dir
      return place(px,y+19,length,dir)||place(px,y+28,length,dir)||place(px,y+9,length,dir)
    }
    if(aside(side)||aside(-side)||!tag)continue
    // 极密阵型宁可只留角标，也不把锁移到邻格，更不能为展示体力丢失点名。
    for(const [dx,dy] of [[0,0],[25,6],[-25,6],[32,23],[-32,23]]){
      if(!reserve(x+dx*side,y+dy,9,9))continue
      badge(c,tag,x+dx*side,y+dy)
      break
    }
  }
  // 血条、锁定和眩晕优先占位。
  if(typeof Image!=='undefined')for(const rack of racks)wornGear(c,rack,reserve)
  return reserve
}

function feedback(c,ctx,arena,scale,reserve){
  if(ctx.reduced||ctx.time===ctx.duration||!ctx.events.length||!arena.models.size)return
  const hits=new Map()
  for(const e of ctx.events){
    const heal=e.type==='heal'||e.type==='revive'
    if(!heal&&!e.damage&&e.type!=='miss'||e.type==='reflect'&&!e.overload)continue
    if(e.action?.boost&&e.action.boost.crash>=0&&e.time<e.action.at[e.action.boost.crash]&&ctx.time>=e.action.at[e.action.boost.crash])continue
    if(e.action?.trap&&!heal&&e.action.trap.hits.some(h=>e.action.at[h.i]>e.time&&e.action.at[h.i]<=ctx.time))continue
    if(e.action?.kettle?.some(h=>e.action.at[h.i]>e.time&&e.action.at[h.i]<=ctx.time))continue
    if(e.action?.pecks){
      // 只保留当前这次啄击的数字，第二次回血也不会与上一次相加。
      if(e.action.pecks.some(h=>e.action.at[h.i]>e.time&&e.action.at[h.i]<=ctx.time))continue
    }
    // 后援羁绊在同拍单独回血，不应冲掉温泉蛋的治疗数字。
    const key=e.action?.eggSpa&&heal?e:e.target
    const hit=hits.get(key)
    if(hit?.action===e.action&&heal===hit.heal&&!e.action?.rhyme&&!e.action?.deck&&!e.action?.grill&&!e.action?.night){
      hit.total+=e.n
      if(e.action?.dragon||e.action?.blast){hit.pos=e.to;hit.at=e.time}
      continue
    }
    const big=e.action.rise!=null||e.type==='crit'
    hits.set(key,{action:e.action,at:e.time,pos:e.to,total:e.n,big,heal,type:e.type})
  }
  const weight=h=>(h.big?500:0)+h.total
  let shown=0
  for(const h of [...hits.values()].sort((a,b)=>weight(b)-weight(a))){
    if(shown>=2&&!(h.heal&&(h.action.eggSpa||h.action.peonies||h.action.keepTake)))continue
    const progress=(ctx.time-h.at)/(h.big?.46:.31)
    if(progress>=1)continue
    const value=h.total?(h.heal?'+':h.type==='crit'?'暴−':'−')+h.total:h.type==='miss'?'闪':'挡'
    const size=h.big?19:15,dir=h.action.side?-1:1
    const p=arena.point(h.pos)
    p.y=.9
    const spot=arena.project(p)
    const color=h.heal?'#90ffad':h.type==='miss'?'#73ffe9':!h.total?'#e5c0ff':h.big?gold:white
    const offset=h.action.pearCheer?(ctx.frame.cheerPreview?125:66):h.action.pecks?(h.heal?-66:68):ctx.frame?.after.demoAttack?104:48
    for(const [dx,dy] of [[offset,0],[-offset,0],[0,-60],[offset,-29],[-offset,-29],[offset,30],[-offset,30],[0,43]]){
      const x=spot.x/scale+dir*dx,y=spot.y/scale+dy-12*progress
      if(!reserve(x,y,Math.min(29,size*.32*value.length+4),size*.68))continue
      c.save()
      c.globalAlpha=Math.min(1,(1-progress)*3.2)
      c.font='900 '+size+'px "Arial Black",'+font
      c.lineJoin='round'
      c.lineWidth=4
      c.strokeStyle=ink
      c.strokeText(value,x,y,50)
      c.fillStyle=color
      c.fillText(value,x,y,50)
      c.restore()
      if(!h.action.eggSpa)shown++
      break
    }
  }
}

export function createLiveHUD({canvas,arena}){
  const c=canvas.getContext('2d')
  const paint=palette(c)
  function clear(){
    c.setTransform(1,0,0,1,0,0)
    c.clearRect(0,0,canvas.width,canvas.height)
  }
  function update(ctx,{width,height}){
    if(!width||!height||ctx.phase==='plan')return clear()
    // 窗口较小时加一档抗锯齿。直接读本帧球场分辨率，沿用同一次慢帧退档。
    const pixels=width*height
    const fine=pixels<=1600000&&arena.renderer?.domElement?.width>=width*1.25
    const ratio=Math.min(Math.max(globalThis.devicePixelRatio||1,fine?1.25:1),2,Math.sqrt(3700000/pixels))
    const w=Math.floor(width*ratio),h=Math.floor(height*ratio)
    if(w!==canvas.width||h!==canvas.height){
      canvas.width=w
      canvas.height=h
    }
    clear()
    const scale=Math.min(width/920,height/590,1.65)
    const banner=Math.max(scale,Math.min(width/720,height/465,.94))
    c.setTransform(w/width*scale,0,0,h/height*scale,0,0)
    c.textAlign='center'
    c.textBaseline='middle'
    const reserve=vitals(c,ctx,arena,scale,width/scale,height/scale,64*banner/scale)
    dubbing(c,ctx,arena,scale,width/scale,height/scale)
    feedback(c,ctx,arena,scale,reserve)
    c.setTransform(w/width*banner,0,0,h/height*banner,0,0)
    teams(c,ctx,width/banner,paint)
    callout(c,ctx,width/banner,paint)
  }
  return {update,dispose:clear}
}
