import {harvestPose} from '../../harvest.mjs'
import {farmPose} from '../../space-farm.mjs'
import {feedPose} from '../../feed-shot.mjs'
import {peck} from '../../attack-art.mjs'
import {airPose,airTime} from '../../air-burst.mjs'
import {chiliPose} from '../../chili-rain.mjs'
import {roastPose} from '../../soul-grill.mjs'
import {nightPose} from '../../night-market.mjs'
import {takeTime,takePose} from '../../retake.mjs'
import {foamTime,foamPose} from '../../glossy-hair.mjs'
import {grillPose} from '../../grill-duet.mjs'
import {orderPose,orderTime} from '../../song-order.mjs'
import {guardClock,pairPose} from '../../national-team.mjs'
import {deckPose} from '../../lobster-deck.mjs'
import {peckShake} from '../../goose-peck.mjs'
import {elbowPose} from '../../alley.mjs'
import {stereoPose,stereoTime} from '../../stereo-shot.mjs'
import {directorPose as stuntDirectorPose} from '../../stunt-blast.mjs'
import {boutPose} from '../../grass-boxing.mjs'
import {shoulder as rainShoulder} from '../../chicken-rain.mjs'
import {barrageLean} from '../../barrage.mjs'
import {sleepyPose} from '../../snooze.mjs'
import {capPose} from '../../director-clock.mjs'
import {postponeTime,postponePose} from '../../postpone.mjs'
import {ripeLean,ripeTime} from '../../ripe-shot.mjs'
import {loopTime,loopPose} from '../../whistle-loop.mjs'
import {snapPose} from '../../snap-shot.mjs'
import {dragonPose} from '../../dragon-fist.mjs'
import {tapePose,tapeTime} from '../../rewind-shot.mjs'
import {stuntPose,rocketRam,mechCombo,shellSway,letterPose} from '../../weapons.mjs'
import {rulingPose,rulingTime,mechPose} from '../../first-chicken.mjs'
import {refereeLean,verdictPose,verdictTime} from '../../red-card.mjs'
import {ramPose,meadowPose,meadowTime,heavenPose,heavenTime,returnPose} from '../../ram-shot.mjs'
import {sandTime,sandLift,sandReveal} from '../../time-sand.mjs'
import {duetTime,duetPose} from '../../time-duet.mjs'
import {weighTime,scanner} from '../../weigh-stage.mjs'
import {pricePose,priceTime} from '../../price-stage.mjs'
import {bandPose,bandTime} from '../../band-stage.mjs'
import {voicePose,voiceTime} from '../../voice-stage.mjs'
import {phonePose} from '../../phone-shot.mjs'
import {keepPose,ngTime,ngPose} from '../../keep-take.mjs'
import {courtDance,danceTime} from '../../peony-stage.mjs'
import {wigPose,sleeveDance} from '../../weapons.mjs'
import {filmFrame} from '../../film-cut.mjs'
import {catFrame} from '../../cat-triple.mjs'
import {followPose} from '../../cat-dance.mjs'
import {electricSpot} from '../../electric-duet.mjs'
import {dashFrame} from '../../shiba-dash.mjs'
import {shadowPose} from '../../shadow-pair.mjs'
import {partingFrame} from '../../parting.mjs'
import {rhymePose,pitchTime,pitchPose,bottlePose,vocalPose,concertPose} from '../../sing-shot.mjs'
import {descent,approach} from '../../royal.mjs'

const ramp=(t,start,end)=>Math.max(0,Math.min(1,(t-start)/(end-start)))
const smooth=p=>p*p*(3-2*p)
const pulse=p=>p===1?0:Math.sin(Math.PI*p)
const mix=(a,b,p)=>a+(b-a)*p
const circle=2*Math.PI

// 镜头主角只管取景。立牌、随身武器和投射物都按当前正在出手的整组动作采样。
import {upperPose,upperTime} from '../../red-uppercut.mjs'
import {hookPose} from '../../beat-hook.mjs'
import {gatePose as pinchPose} from '../../gate-ball.mjs'
import {passTime,passPose} from '../../tiger-pass.mjs'
import {descentPose,descentTime} from '../../descent.mjs'
import {streetPose,buzzerPose,buzzerTime} from '../../street-pass.mjs'
import {bombTime,bombPose,newborn} from '../../egg-bomb.mjs'
import {powerPose,powerTime} from '../../borrow-power.mjs'
import {fistPose} from '../../fist-pair.mjs'
import {pearRush,pearTime,cheerPose} from '../../pear-burst.mjs'
import {trapPose} from '../../pear-trap.mjs'
import {kettlePose,boundaryPose} from '../../kettle-burst.mjs'
export function activeCasts(ctx){
  return ctx.casts??(ctx.focus?[ctx.focus]:[])
}

export function castOf(casts,uid){
  for(const a of casts){
    if(a.type==='twist')continue
    if(a.uid===uid||a.type==='duet'&&a.target===uid)return a
  }
}

// 球心穿框的唯一坐标。同时供篮框和飞球使用，目标即使已退场也可回放。
export function dunkRim(arena,action){
  const rim=arena.point(action.to).clone()
  rim.y=1.53
  rim.z+=.10
  return rim
}

// 蓄力时重心下压，蹬地后恢复原比例。只调正面朝向，不绕轴旋转。
function charge(model,a,t){
  const up=ramp(t,a.rise,a.peak)
  const load=smooth(ramp(t,a.start,a.rise))*(1-smooth(ramp(up,0,.32)))
  const dir=model.userData.side?-1:1
  model.scale.set(1+.045*load,1-(a.dunk?.18:.10)*load,1)
  model.rotation.z=.10*dir*load
  model.rotation.y=model.userData.baseYaw*(1-smooth(up)+smooth(ramp(t,a.returnAt,a.finish)))
  return up
}

// 起跳直接冲向首个目标，球心与篮筐对齐后垂直下砸。
function dunk(model,a,t,from,rim){
  const up=charge(model,a,t)
  const dir=Math.sign(rim.x-from.x)||(model.userData.side?-1:1)
  if(model.userData.slam)model.userData.ball=model.userData.slam(a,t,dir)
  const [x,y,z]=model.userData.ball
  const slide=smooth(up)
  const right=rim.x-x,front=rim.z-z
  const hit=rim.y-y
  const p=model.position
  p.x=mix(from.x,right,slide)
  p.z=mix(from.z,front,slide)
  const strike=ramp(t,a.release,a.impact)
  p.y=mix(2.15*up*(2-up),hit,strike*strike)
  if(t>=a.impact){
    const rebound=ramp(t,a.impact,a.returnAt)
    const back=ramp(t,a.returnAt,a.finish)
    const travel=smooth(ramp(back,0,.73))
    p.x=mix(right,from.x,travel)
    p.z=mix(front,from.z,travel)
    p.y=hit-.045*pulse(rebound)+.33*smooth(rebound)
    p.y*=1-smooth(ramp(back,.49,.91))
    p.y+=.044*pulse(ramp(back,.91,1))
  }
}

function launch(model,a,t,cells){
  const up=charge(model,a,t)
  const down=ramp(t,a.returnAt,a.finish)
  const jump=a.jump??(a.moveId===37)
  const height=jump?1.27:1.03
  const p=model.position
  if(jump){
    // 跳斩的真实落点在动作的 slash.from。复读会换位，切勿直接取整拍末坐标。
    let origin=a.from,depart=a.release
    for(const [i,e] of a.fx.entries())if(e.type==='slash'){
      const arrive=a.at[i]
      if(t<arrive){
        p.lerpVectors(cells[origin],cells[e.from],smooth(ramp(t,depart,arrive)))
        break
      }
      origin=e.from
      depart=arrive
      p.copy(cells[origin])
    }
  }
  const freeFall=ramp(down,0,.81)
  p.y=height*up*(2-up)*(1-freeFall*freeFall)+.034*pulse(ramp(down,.81,1))
}

function stride(model,a,t,cells){
  const from=cells[a.from],to=cells[a.to]
  const dx=to.x-from.x,dz=to.z-from.z
  const distance=Math.hypot(dx,dz)
  if(!distance)return
  if(a.type==='advance'){
    const u=ramp(t,a.start,a.impact)
    model.position.lerpVectors(from,to,smooth(u))
    model.position.y=(a.leap?1.45:.065)*pulse(u)
    model.rotation.y+=.18*dx/distance*pulse(u)
  }else if(a.type==='attack'){
    if(model.userData.strike?.shape==='piston')return
    if(['buckle','shield','battery'].includes(model.userData.strike?.shape)){
      const [, ,lean,turn,dip]=model.userData.gesture(model.userData.strike.shape,ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))
      if(model.userData.strike.shape==='buckle')model.scale.y*=1-dip
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.rotation.y+=turn*(dx<0?-1:1)
      return
    }
    if(model.userData.strike?.shape==='pear'){
      const [travel,lift,lean,,dip]=model.userData.gesture('pear',ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))
      const h=model.userData.height
      const gap=a.fx[0]?.n ? .22 : .8
      model.position.lerpVectors(from,to,travel*Math.max(0,1-gap*h/distance))
      model.position.y+=h*lift
      model.scale.y*=1-dip
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      return
    }
    if(model.userData.strike?.shape==='glove'){
      const p=hookPose(ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))
      model.position.x+=p.reach*dx/distance
      model.position.z+=p.reach*dz/distance
      model.position.y+=p.lift
      model.scale.y*=1-.135*p.dip
      model.rotation.z-=p.lean*dx/distance
      model.rotation.x+=p.lean*dz/distance
      model.rotation.y+=p.turn*dx/distance
      return
    }
    if(model.userData.strike?.shape==='halberd'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const [reach,lift,lean,turn]=model.userData.gesture('halberd',q,r)
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
      model.position.y+=lift
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.rotation.y+=turn*dx/distance
      model.scale.y*=1-.72*turn
      return
    }
    if(model.userData.strike?.shape==='basketball'||model.userData.strike?.shape==='thunderFists')return
    if(model.userData.strike?.shape==='ram'){
      const {lean,lift}=ramPose(ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))
      model.rotation.z+=lean*dx/distance
      model.rotation.x-=lean*dz/distance
      model.scale.y*=1+lift
      return
    }
    if(model.userData.strike?.shot==='mail'){
      const {lean}=letterPose(ramp(t,a.start,a.impact))
      model.rotation.z+=lean*dx/distance
      model.rotation.x-=lean*dz/distance
      model.rotation.y+=1.45*lean*dx/distance
      return
    }
    if(model.userData.strike?.shape==='phone'){
      const {lean,load,toss}=phonePose(ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))
      model.rotation.z+=lean*dx/distance
      model.rotation.y+=(.26*load-.19*toss)*dx/distance
      model.rotation.x-=lean*dz/distance
      return
    }
    if(model.userData.strike?.shape==='bottle'){
      const {lean,nod}=bottlePose(ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))
      model.rotation.z+=lean*dx/distance
      model.rotation.x-=lean*dz/distance
      model.scale.y*=1-.044*nod
      return
    }
    if(model.userData.strike?.shape==='feather'){
      const [reach,lift,lean,,load]=model.userData.gesture('feather',ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))
      const h=model.userData.height
      model.position.x+=reach*h*dx/distance
      model.position.z+=reach*h*dz/distance
      model.position.y+=lift*h
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.scale.y*=1-.085*load
      return
    }
    if(model.userData.strike?.shape==='film'){
      const lean=model.userData.gesture('film',ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))[2]
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      return
    }
    if(model.userData.strike?.shot==='pip'||model.userData.strike?.shape==='whistle'){
      const lean=model.userData.gesture(model.userData.strike.shape,ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))[2]
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      return
    }
    if(model.userData.strike?.shape==='card'){
      const lean=refereeLean(ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      return
    }
    if(model.userData.strike?.shape==='mic'){
      const {lean,lift,reach}=vocalPose(ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish))
      model.rotation.z+=lean*dx/distance
      model.rotation.x-=lean*dz/distance
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
      model.position.y+=lift
      return
    }
    if(model.userData.strike?.shape==='bamboo')return // 腰部前倾由原画分层处理，鞋底不动。
    if(model.userData.strike?.shape==='rake'){
      const {load,drive,lean,dir}=elbowPose(ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish),Math.sign(dx)||(a.side?-1:1))
      // 底座留在原格，顶肘的上身位移放在棋子避让之后，避免推动对手。
      model.userData.elbowReach=-.09*load+Math.max(0,distance-.65)*drive
      model.rotation.y+=dir*(.16*drive-.31*load)
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.scale.y*=1-.105*load
      return
    }
    if(model.userData.strike?.shape==='pump'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const [reach,lift,lean,turn,squeeze]=model.userData.gesture('pump',q,r)
      const travel=reach+Math.max(0,distance-1)*smooth(ramp(q,.69,1))*(1-smooth(ramp(r,0,.47)))
      model.position.x+=travel*dx/distance
      model.position.z+=travel*dz/distance
      model.position.y+=lift
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.rotation.y+=turn*(dx<0?-1:1)
      model.userData.pressure=squeeze
      return
    }
    if(model.userData.strike?.shape==='sickle'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const [reach,lift,lean,turn,crouch]=model.userData.gesture('sickle',q,r)
      const travel=reach+Math.max(0,distance-1)*smooth(ramp(q,.32,.94))*(1-smooth(ramp(r,.05,.87)))
      model.position.x+=travel*dx/distance
      model.position.z+=travel*dz/distance
      model.position.y+=lift
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.rotation.y+=turn*(dx<0?-1:1)
      model.scale.y*=1-.13*crouch
      return
    }
    if(model.userData.strike?.shape==='beak'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const {load,thrust,lift,lean}=peck(q,r)
      const reach=Math.max(0,distance-.43)*thrust-.09*load
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
      model.position.y+=lift
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.scale.y*=1-.11*load
      return
    }
    if(model.userData.strike?.shape==='eggshell'){
      // 头壳随身体到达接触点。以命中帧分段，倒放和连击都从当前时间直接求姿态。
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const load=smooth(ramp(q,0,.42))*(1-smooth(ramp(q,.42,.84)))
      const rush=smooth(ramp(q,.44,1))*(1-smooth(ramp(r,0,.47)))
      const spring=pulse(ramp(r,.32,.78))
      const lean=.28*load+.79*rush-shellSway(r)
      const reach=-.102*load+Math.max(0,distance-.72)*rush-.068*spring
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
      model.position.y+=.044*load+.16*rush+.091*spring
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.scale.y*=1-.14*load
      return
    }
    // 摘星时由印刷层的手臂发力，金环和底座保持在同一位置。
    if(model.userData.strike?.shape==='mirror')return
    if(model.userData.strike?.shape==='silk'){
      const q=ramp(t,a.start,a.impact),dir=dx<0?-1:1
      const lean=model.getObjectByName('uv-print')?.rotation.x??-.17
      const spin=dir*(circle*sleeveDance(q).turn-.22*pulse(ramp(q,0,.2)))
      model.rotateX(lean).rotateY(spin).rotateX(-lean)
      return
    }
    const u=ramp(t,a.start,a.finish)
    const press=(a.mode==='melee'?.112:.06)*pulse(ramp(u,.09,.94))-.039*pulse(ramp(u,0,.24))
    model.position.x+=press*dx/distance
    model.position.z+=press*dz/distance
    model.position.y+=.025*pulse(u)
    model.rotation.y+=.16*dx/distance*pulse(u)
    model.rotation.z-=.067*dx/distance*pulse(u)
    // 话筒和篮球在原画上，蓄力及送出由立牌带动，发射后平稳收回。
    const w=model.userData.strike
    if(model.userData.gesture){
      const q=ramp(t,a.start,a.impact),rest=ramp(t,a.impact,a.finish)
      const [reach,lift,lean,turn,crouch]=model.userData.gesture(w.shape,q,rest)
      if(w.shape==='weight')model.scale.y*=1-.13*crouch
      if(w.shape==='tuningFork')model.rotation.x+=crouch
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
      model.position.y+=lift
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.rotation.y+=turn*(dx<0?-1:1)
    }else if(w?.shape==='sword'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const guide=.14*smooth(ramp(q,.77,.92))*(1-smooth(ramp(r,0,.68)))
      model.rotation.z-=guide*dx/distance
      model.rotation.x+=guide*dz/distance
    }else if(w?.shape==='drill'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const {lean,reach}=mechCombo(q,r)
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.rotation.y+=.17*(reach[0]-reach[1])
    }else if(w?.shape==='comb'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const {lean}=wigPose(q,r)
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
    }else if(w?.shape==='claw'){
      const q=ramp(t,a.start,a.impact)+.5*ramp(t,a.impact,a.finish)
      const left=pulse(ramp(q,.16,.8)),right=pulse(ramp(q,.7,1.32))
      model.rotation.y+=.26*(left-right)*dx/distance
      model.rotation.z-=.11*(left+right)*dx/distance
      model.position.x+=.16*(left+right)*dx/distance
      model.position.z+=.16*(left+right)*dz/distance
    }else if(w?.id>=9){
      const q=ramp(t,a.start,a.impact),back=1-smooth(ramp(t,a.impact,a.finish))
      const wind=pulse(ramp(q,0,.5)),push=smooth(ramp(q,.4,1))*back
      const low=['weight','bulldozer','glove'].includes(w.shape)
      const turn=['halberd','barbell','scissors','sickle'].includes(w.shape)
      const reach=w.melee?.146*push-.073*wind:.083*wind-.048*push
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
      model.position.y+=low?.105*wind:.04*push
      model.rotation.y+=(turn?.49:.12)*(push-wind)*dx/distance
      model.rotation.z-=(w.melee?.19:.085)*(push-wind)*dx/distance
      model.rotation.x+=reach*dz/distance
    }else if(model.userData.id===8){
      const {lean,load,reach}=stuntPose(ramp(t,a.start,a.impact),ramp(t,a.impact,a.finish),false)
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.rotation.y+=(.19*reach-.26*load)*dx/distance
    }else if(model.userData.id===6){
      const q=ramp(t,a.start,a.impact)
      const spit=pulse(ramp(q,.22,.68))-.5*pulse(ramp(q,0,.29))
      model.rotation.z-=.12*dx/distance*spit
      model.position.x+=.10*dx/distance*spit
      model.position.z+=.10*dz/distance*spit
    }else if(model.userData.id===5){
      const lean=pulse(ramp(t,a.start,a.impact))
      model.rotation.z-=.12*dx/distance*lean
      model.position.y+=.042*lean
    }else if(model.userData.id===3){
      const v=ramp(t,a.start,a.impact)
      const first=pulse(ramp(v,.13,.7)),second=pulse(ramp(u,.35,.97))
      model.rotation.y+=.175*(second-first)
      model.rotation.z+=.085*(first-second)
      model.position.x+=.055*dx/distance*(first+second)
      model.position.z+=.055*dz/distance*(first+second)
    }else if(model.userData.id===0){
      const v=ramp(t,a.start,a.impact)
      const lean=.105*pulse(ramp(v,0,.31))-.075*pulse(ramp(v,.31,1))
      model.rotation.z+=lean*dx/distance
      model.rotation.x-=lean*dz/distance
    }
  }
}

function react(model,uid,events,time,cells){
  let first,last,hit
  for(const e of events)if(e.target===uid){
    if((e.type==='egg'&&!e.damage)||e.type==='revive'){
      const u=ramp(time,e.time,e.time+.20)
      if(e.action?.shadows&&e.type==='egg')continue
      if(e.action?.cat&&e.type==='egg'){
        model.scale.setScalar(.05+.95*smooth(ramp(time,e.time,Math.min(e.time+.12,e.action.finish))))
        continue
      }
      if(e.action?.heaven&&e.type==='revive')continue
      if(e.action?.moveId===22&&e.type==='revive'&&e.source===e.action.uid){
        model.userData.sandReveal=sandReveal(sandTime(e.action,time))
        continue
      }
      if(e.action?.ruling?.[0]?.target===uid&&e.type==='egg'){
        const {size,lift,press}=mechPose(rulingTime(e.action,time))
        model.scale.set(size*(1+.06*press),size*(1-.15*press),size)
        model.position.y+=lift*model.userData.height
        continue
      }
      if(e.action?.reinforce&&e.type==='egg'){
        const press=pulse(ramp(time,e.time,e.time+.13))
        model.scale.set(1+.042*press,1-.11*press,1)
        continue
      }
      if((e.action?.penalty||e.action?.popcorn)&&e.type==='egg'){
        const age=ramp(time,e.time,e.time+.18)
        model.scale.setScalar(.06+.94*smooth(Math.min(1,age*1.65)))
        model.position.y+=.19*pulse(age)
        continue
      }
      if(e.action?.royal&&e.type==='egg'){
        const age=ramp(time,e.time,e.time+.31)
        model.scale.setScalar(.04+.96*smooth(Math.min(1,age*1.75)))
        model.position.y+=.39*pulse(age)
        model.rotation.z+=.094*Math.sin(4*circle*age)*pulse(age)
        continue
      }
      model.scale.setScalar(.09+.91*smooth(u)+.09*pulse(u))
      model.position.y+=.21*pulse(u)
    }
    if(e.action?.penalty&&e.type==='stun'){
      const press=pulse(ramp(time,e.time,e.time+.16))
      model.scale.y*=1-.18*press
      model.rotation.z+=.085*press
    }
    if(e.damage)hit=e
    if(e.pushedTo!=null&&e.pushedTo!==e.to){
      if(e.action?.kettle)first=e
      else first??=e
      last=e
    }
  }
  const collision=last?.action?.phone==='screen'||last?.action?.phone==='scan'
    ?last.action.fx.findIndex(e=>e.type==='burst'&&e.target===last.target)
    :(last?.action?.gateBall??last?.action?.blast)?.find(h=>h.crash&&h.event.target===last.target)?.i??last?.action?.boost?.crash??last?.action?.dragon?.crash
  const landing=last?.action?.trap?last.time+.22*(last.action.finish-last.action.start):
    collision>=0?last.action.at[collision]:last?.time+(last?.action?.kettle?
    (last.action.finish-last.action.start)*.105:.16)
  if(last&&time<landing){
    const hold=first.action?.dragon?Math.min(.025,(landing-first.time)*.24):0
    const u=ramp(time,first.time+hold,landing)
    model.position.lerpVectors(cells[first.to],cells[last.pushedTo],smooth(u))
    model.position.y=.13*pulse(u)
  }
  if(hit){
    const sway=pulse(ramp(time,hit.time,hit.time+.145))
    if(hit.action?.gateBall?.some(h=>h.crash&&h.i===hit.i)){
      const from=cells[hit.from],to=cells[hit.to]
      model.position.x-=Math.sign(to.x-from.x)*.12*sway
      model.position.z-=Math.sign(to.z-from.z)*.12*sway
      model.rotation.z+=Math.sign(to.x-from.x)*.21*sway
    }else if(hit.action?.type==='attack'&&hit.action.id===26&&hit.n>0){
      const recoil=pulse(ramp(time,hit.time+.019,hit.time+.145))
      model.rotation.x-=.22*recoil
      model.rotation.z-=.37*Math.sign(cells[hit.to].x-cells[hit.from].x)*recoil
    }else if(hit.action?.type==='attack'&&hit.action.id===25&&hit.n>0){
      model.rotation.x-=.23*sway
      model.rotation.z-=.22*Math.sign(cells[hit.to].x-cells[hit.from].x)*sway
    }else if(hit.action?.pecks&&hit.type==='burst'){
      model.rotation.z+=(model.userData.side?-1:1)*peckShake(time-hit.time)
    }else if((hit.action?.grill||hit.action?.deck||hit.action?.concert||hit.action?.triple)&&hit.type==='wave'){
      model.rotation.z+=.235*sway*(model.userData.side?-1:1)
      model.rotation.x-=.14*sway
    }else if(hit.action?.type==='attack'&&hit.action.id===7){
      model.rotation.z+=.18*sway*Math.sin((time-hit.time)*65)*(model.userData.side?-1:1)
    }else if(hit.action?.type==='attack'&&(hit.action.id===2||hit.action.id===3||hit.action.id===5||hit.action.id===10||hit.action.id===11||hit.action.id===20)){
      const from=cells[hit.from],to=cells[hit.to],dx=to.x-from.x,dz=to.z-from.z
      const dist=Math.hypot(dx,dz)||1
      model.rotation.z-=.225*sway*dx/dist
      model.rotation.x+=.21*sway*dz/dist-.105*sway
    }else model.rotation.z+=.09*sway*(model.userData.side?-1:1)
    model.position.y+=.031*sway
  }
}

// 普通立牌各让一半。扣篮临近穿框时由另一方多让，避免球和手被挤离篮圈。
// 每次从这一瞬的刚体坐标计算，不让避让累加到下一帧。
function giveWay(visible,mobility){
  for(let pass=0;pass<4;pass++){
    let changed=false
    for(let i=1;i<visible.length;i++)for(let j=0;j<i;j++){
      const a=visible[i],b=visible[j]
      const p=a.position,q=b.position
      const dx=p.x-q.x,dz=p.z-q.z
      if(Math.abs(dx)>.84||Math.abs(dz)>.84)continue
      if(p.y>=q.y+b.scale.y*b.userData.height||q.y>=p.y+a.scale.y*a.userData.height)continue
      const radius=a.userData.radius*a.scale.x+b.userData.radius*b.scale.x+.01
      const d=Math.hypot(dx,dz)
      if(d>=radius||!d)continue
      const left=mobility.get(a)??1,right=mobility.get(b)??1
      if(!left&&!right)continue
      const shift=(radius-d)/((left+right)*d)
      p.x+=dx*shift*left
      p.z+=dz*shift*left
      q.x-=dx*shift*right
      q.z-=dz*shift*right
      changed=true
    }
    if(!changed)break
  }
}

export function createMotion(THREE,arena){
  const {models}=arena
  const cells=Array.from({length:48},(_,p)=>arena.point(p))
  const rims=new WeakMap()
  const upright=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0)
  // 角色倾斜时，以相反的局部旋转抵消底座倾角。
  function groundBase(model,cell){
    const base=model.getObjectByName('court-base')
    if(!base)return
    base.parent.worldToLocal(base.position.copy(cell))
    base.quaternion.copy(model.quaternion).invert().multiply(upright.setFromAxisAngle(axis,model.userData.baseYaw))
    model.userData.liftedBase=base
  }
  const visible=[],mobility=new Map()
  function update(ctx){
    const {time,reduced,units,events}=ctx
    const casts=activeCasts(ctx)
    visible.length=0
    mobility.clear()
    for(const [uid,model] of models){
      const unit=units.get(uid)
      if(model.userData.id===27){
        model.userData.pressure=0
        for(const art of model.userData.airLayers??[])art.scale.setScalar(1)
      }
      if(model.userData.id===11)model.userData.elbowReach=0
      if(model.userData.gateBase){
        model.userData.gateBase.scale.copy(model.userData.gateScale)
        model.userData.gateBase=null
      }
      if(model.userData.liftedBase){
        model.userData.liftedBase.position.set(0,0,0)
        model.userData.liftedBase.quaternion.identity()
        model.userData.liftedBase=null
      }
      if(model.userData.slamPose){
        model.userData.ball=model.userData.restGrip
        model.userData.slamPose=null
      }
      model.visible=!!unit&&unit.hp>0
      model.userData.sandReveal=1
      model.userData.sandLift=0
      model.userData.tvNoise=0
      model.userData.timeStop=0
      model.userData.signalLoss=0
      model.scale.setScalar(1)
      model.rotation.set(0,model.userData.baseYaw,0)
      model.position.copy(cells[unit?.pos??0])
      if(reduced)continue
      if(!unit){
        // 落地之前只显示立牌，不提前加入碰撞、血条和攻击目标。
        for(const a of casts)if(a.reinforce){
          const i=a.fx.findIndex(e=>e.type==='egg'&&e.target===uid)
          if(i<0)continue
          const e=a.fx[i],drop=descent(time-a.at[i],approach(e.from,e.to))
          model.visible=drop.shown
          model.position.copy(cells[e.to])
          model.position.x+=drop.drift*models.get(a.uid).userData.height
          model.position.y+=drop.lift*model.userData.height+.26*(1-drop.size)*models.get(a.uid).userData.height
          model.scale.setScalar(drop.size)
        }
        continue
      }
      if(!model.visible){
        const out=events.find(e=>e.type==='out'&&e.target===uid)
        if(out&&time<out.time+.165){
          const fall=ramp(time,out.time,out.time+.165)
          model.visible=true
          model.position.copy(cells[out.to])
          model.position.y=.112*pulse(fall)
          model.rotation.z=(unit.side?-1:1)*.64*fall
          model.scale.setScalar(1-smooth(fall))
          visible.push(model)
        }
        continue
      }
      const cast=castOf(casts,uid)
      if(cast?.dunk){
        if(!rims.has(cast))rims.set(cast,dunkRim(arena,cast))
        dunk(model,cast,time,cells[cast.from],rims.get(cast))
        mobility.set(model,smooth(ramp(Math.abs(time-cast.impact),0,.15)))
      }else if(cast?.phone==='scan'){
        if(uid===cast.uid){
          const {lean,scan,lift}=scanner(weighTime(cast,time))
          model.rotation.z=-(cast.side?-1:1)*lean
          model.rotation.x=.15*scan*lift
        }
      }else if(cast?.phone==='screen'){
        const {shake,point,recoil,nod}=pricePose(priceTime(cast,time))
        const dir=cast.side?-1:1
        if(uid===cast.uid){
          model.rotation.y+=.48*shake
          model.rotation.z=dir*(.069*shake-.134*point)
          model.rotation.x=.158*nod
        }else{
          model.rotation.z=dir*.145*recoil
          model.rotation.x=-.12*recoil
        }
      }else if(cast?.phone==='band'){
        const {look,lean,launch}=bandPose(bandTime(cast,time))
        model.rotation.x=.215*look-.112*launch
        model.rotation.z=(cast.side?-1:1)*lean
        model.rotation.y-=.24*look
      }else if(cast?.phone==='voice'){
        const {lean,nod}=voicePose(voiceTime(cast,time))
        const dir=Math.sign(cells[cast.to].x-cells[cast.from].x)||(cast.side?-1:1)
        model.rotation.z=dir*lean
        model.rotation.y-=dir*lean*.68
        model.rotation.x+=.13*nod
      }else if(cast?.electric){
        const cat=uid===cast.uid,home=cells[cat?cast.from:cast.to],other=cells[cat?cast.to:cast.from]
        const p=electricSpot(home,other,ramp(time,cast.start,cast.finish),cat,cast.side?-1:1,1)
        if(p.finish>0)mobility.set(model,0)
        model.position.x=p.x
        model.position.z=mix(home.z,(home.z+other.z)/2,Math.max(p.meet,p.finish))
        model.position.y=p.lift
        model.rotation.z-=p.lean
        model.rotation.y+=p.turn
        model.scale.y*=p.scale
      }else if(cast?.shadows){
        const role=cast.shadows[uid===cast.uid?0:1]
        const {rush,lean,lift,turn,arc}=shadowPose(role,time,cast)
        const side=cast.side?-1:1
        if(role.hit){
          model.position.lerpVectors(cells[role.hit.from],cells[role.hit.to],rush)
          model.position.x+=role.flank*side*.89*rush
          model.position.z+=arc
          model.position.y+=lift
        }
        model.rotation.z-=side*lean
        model.rotation.y+=side*turn
      }else if(cast?.parting){
        const {lean}=partingFrame(cast,time)
        const dir=Math.sign(cast.parting.hit.to%8-cast.from%8)||(cast.side?-1:1)
        model.rotation.z-=dir*lean*(uid===cast.uid?1:.72)
        if(uid===cast.target)model.rotation.y-=dir*.86*lean
      }else if(cast?.stunt==='foam'){
        const {rub,punch,wash,shake,flip}=foamPose(foamTime(cast,time))
        if(uid===cast.uid){
          const dir=Math.sign(cells[cast.to].x-cells[cast.from].x)||1
          model.rotation.z=dir*(.034*rub-.158*punch)
          model.rotation.y+=dir*(.12*rub+.27*punch)
        }else{
          model.rotation.z=.156*shake-.077*flip
          model.rotation.x=.291*wash-.15*flip
          model.rotation.y+=.17*shake
        }
      }else if(cast?.postpone){
        const {lean,shake,bump,lift}=postponePose(postponeTime(cast,time))
        const dir=Math.sign(cells[cast.to].x-cells[cast.from].x)||(unit.side?-1:1)
        model.rotation.z+=uid===cast.uid?dir*lean:.095*shake-dir*.16*bump
        model.rotation.x+=uid===cast.uid?-.14*lift:.18*bump
        mobility.set(model,0)
      }else if(cast?.moveId===32&&uid===cast.uid&&unit.id===32){
        const pose=ngPose(ngTime(cast,time))
        model.rotation.z-=pose.lean
        model.rotation.x+=.18*pose.clap
        mobility.set(model,0)
      }else if(cast?.keepTake){
        const {raise,clap,send}=keepPose(danceTime(cast,time))
        model.rotation.x+=uid===cast.uid?.12*send:.22*clap-.12*raise
        model.rotation.z+=(unit.side?-1:1)*(uid===cast.uid?.09*raise-.16*send:.16*raise-.09*clap)
        mobility.set(model,0)
      }else if(cast?.takes?.length){
        const {clap,drive,load,second}=takePose(takeTime(cast,time),cast.takes.length>1)
        if(uid===cast.uid){
          const target=cells[cast.takes[second?1:0].event.to],start=cells[cast.from]
          const dx=target.x-start.x,dz=target.z-start.z,span=Math.hypot(dx,dz)||1
          const dir=Math.sign(dx)||(unit.side?-1:1)
          const jump=Math.max(0,span-.846)*drive
          model.position.x+=jump*dx/span
          model.position.z+=jump*dz/span
          model.rotation.z=dir*(.12*load-(second?.09:.178)*drive)
          model.rotation.y+=dir*(.22*drive-.19*load)
          model.scale.y*=1-(second?.17:.071)*load+(second?.084:0)*drive
        }else{
          model.rotation.x+=.081*clap
          model.rotation.z=-.054*clap
          model.scale.y*=1-.039*clap
        }
        mobility.set(model,0)
      }else if(cast?.nationalTeam){
        const {wind,meet,turn,lean}=pairPose(guardClock(cast,time))
        const dir=(Math.sign(cells[cast.to].x-cells[cast.from].x)||1)*(uid===cast.uid?1:-1)
        model.rotation.z=dir*lean
        model.rotation.y=model.userData.baseYaw*(1-turn)+dir*(.25*meet-.12*wind-.32*turn)
        model.position.x+=dir*(.052*meet+.105*turn)
        model.scale.y*=1-.064*wind
        mobility.set(model,0)
      }else if(cast?.grid){
        mobility.set(model,0)
      }else if(ctx.match?.live&&cast?.type==='cast'&&cast.moveId===38&&uid===cast.uid){
        const {lean,turn}=powerPose(powerTime(cast,time))
        const dir=Math.sign(cast.to%8-cast.from%8)||(cast.side?-1:1)
        model.rotation.z-=dir*lean
        model.rotation.y+=dir*turn
        mobility.set(model,0)
      }else if((cast?.harvest||cast?.type==='cast'&&cast.moveId===36)&&uid===cast.uid){
        const pose=(cast.harvest?harvestPose:feedPose)((time-cast.start)/(cast.finish-cast.start))
        model.rotation.z+=(unit.side?-1:1)*pose.tilt
        model.position.y+=pose.lift
        mobility.set(model,0)
      }else if(cast?.type==='cast'&&cast.moveId===27&&uid===cast.uid){
        const {fill,sx,sy}=airPose(airTime(cast,time))
        if(unit.id===27){
          model.userData.pressure=-1.85*fill
          for(const art of model.userData.airLayers??[])art.scale.set(sx,sy,1)
        }
        mobility.set(model,0)
      }else if(cast?.blast&&unit.id===8){
        const {lean,fold}=stuntDirectorPose((time-cast.start)/(cast.finish-cast.start))
        model.rotation.z=lean
        model.rotation.y-=.27*fold
        mobility.set(model,0)
      }else if(cast?.dragon&&unit.id===8){
        const {lean,load,punch}=dragonPose(cast,time)
        const dir=Math.sign(cells[cast.to].x-cells[cast.from].x)||(unit.side?-1:1)
        model.scale.y*=1-.092*load
        model.rotation.y+=dir*(.27*punch-.32*load)
        model.rotation.z=dir*lean
        mobility.set(model,0)
      }else if(cast?.dub==='stereo'){
        const dir=Math.sign(cells[cast.to].x-cells[cast.from].x)||(cast.side?-1:1)
        const role=uid===cast.speaker?'leftVoice':'rightVoice'
        model.rotation.z+=dir*stereoPose(stereoTime(cast,time),role).lean
        mobility.set(model,0)
      }else if(cast?.type==='cast'&&cast.moveId===24&&unit.id===24){
        const dir=Math.sign(cells[cast.to].x-cells[cast.from].x)||(unit.side?-1:1)
        const pose=buzzerPose(buzzerTime(cast,time),dir)
        model.position.x+=pose.shift*model.userData.height
        model.position.y+=pose.jump*model.userData.height
        model.scale.y*=1-.115*pose.load
        model.rotation.z=pose.lean
        mobility.set(model,0)
      }else if(cast?.streetPass){
        const t=ramp(time,cast.start,cast.finish),dir=cast.side?-1:1
        if(uid===cast.target){
          const {jump,load,lift,catchBall}=streetPose(t,dir)
          model.position.y+=jump*model.userData.height
          model.scale.y*=1-.104*load-.063*catchBall
          model.rotation.z=dir*(.075*load-.093*lift)
        }else{
          const steer=cast.at.slice(1).reduce((sum,at)=>sum+pulse(ramp(time,at-.028,at+.03)),0)
          model.rotation.z=-dir*(.128*pulse(ramp(t,.02,.46))+.062*steer)
          model.rotation.y+=dir*.19*pulse(ramp(t,.05,.92))
        }
        mobility.set(model,0)
      }else if(cast?.rhyme){
        const dir=Math.sign(cells[cast.to].x-cells[cast.from].x)||(unit.side?-1:1)
        const {lean,sway}=rhymePose((time-cast.start)/(cast.finish-cast.start),cast.rhyme)
        model.rotation.z=-dir*lean-.092*sway
        model.rotation.y+=.21*sway
        mobility.set(model,0)
      }else if(cast?.swordVolley){
        const dir=Math.sign(cells[cast.to].x-cells[cast.from].x)||(unit.side?-1:1)
        const load=pulse(ramp(time,cast.start,cast.release))
        const point=smooth(ramp(time,cast.peak,cast.release))*(1-smooth(ramp(time,cast.impact,cast.finish)))
        model.rotation.z=dir*(.075*load-.155*point)
        model.rotation.y+=dir*(.19*point-.16*load)
        mobility.set(model,0)
      }else if(cast?.pearCheer&&uid===cast.uid&&unit.id===41){
        const {lift,lean}=cheerPose(pearTime(cast,time))
        model.rotation.x-=lean
        model.position.y+=lift*model.userData.height
        mobility.set(model,0)
      }else if(cast?.upper&&uid===cast.uid){
        const p=upperPose(upperTime(cast,time),cast.upper)
        const from=cells[cast.from],goal=cells[cast.upper.hit?.to??cast.to]
        const dir=Math.sign(goal.x-from.x)||(cast.side?-1:1),z=model.userData.height
        model.position.lerpVectors(from,goal,p.dash)
        model.position.x+=dir*z*(.065*p.sway-.54*p.dash)
        model.position.y+=z*p.lift
        model.rotation.z-=p.lean*dir
        model.rotation.y+=dir*(.28*p.punch-.24*p.dip)
        model.scale.y*=1-.2*p.dip
        mobility.set(model,0)
      }else if(cast?.pear&&uid===cast.uid){
        const {drive,lean,dip}=pearRush(pearTime(cast,time))
        const from=cells[cast.from],to=cells[cast.to],gap=from.distanceTo(to)||1
        model.position.lerpVectors(from,to,drive*Math.max(0,1-.32*model.userData.height/gap))
        model.rotation.z-=lean*(to.x-from.x)/gap
        model.rotation.x+=lean*(to.z-from.z)/gap
        model.scale.y*=1-dip
        mobility.set(model,0)
      }else if(cast?.boundary){
        const p=boundaryPose((time-cast.start)/(cast.finish-cast.start))
        model.rotation.z-=(unit.side?-1:1)*p.lean
        model.position.y+=p.lift
        model.scale.y*=1-.1*p.stamp
        mobility.set(model,0)
      }else if(cast?.fistPair){
        const k=uid===cast.uid?0:1,h=cast.fistPair[k]
        const p=fistPose((time-cast.start)/(cast.finish-cast.start),h)
        const from=cells[k?cast.to:cast.from],other=cells[k?cast.from:cast.to]
        const goal=h.event?cells[h.event.to]:from,gap=from.distanceTo(goal)||1
        const dir=Math.sign(goal.x-from.x)||(cast.side?-1:1)
        model.position.lerpVectors(from,goal,p.drive)
        model.position.x-=dir*.52*model.userData.height*p.drive
        model.position.lerp(other,p.tap*.13)
        model.rotation.y+=(k?-1:1)*.17*p.tap
        model.rotation.z-=p.lean*dir
        model.rotation.x+=p.lean*(goal.z-from.z)/gap*(1-p.drive)
        model.scale.y*=1-p.dip
        if(k){
          model.position.y+=model.userData.height*(.075*p.strike-.115*p.load)
          model.rotation.y+=(goal.x<from.x?-1:1)*(.31*p.strike-.23*p.load)
        }
        mobility.set(model,0)
      }else if(cast?.trap){
        const d=cast.trap,p=trapPose(d,(time-cast.start)/(cast.finish-cast.start))
        if(uid===cast.uid)model.rotation.z-=p.tilt
        else{
          const h=model.userData.height
          model.position.lerpVectors(cells[cast.to],cells[d.end],p.drive)
          model.position.x+=d.dir*h*p.drive*(d.blocked?-.45:.69)
          model.position.z+=h*(p.arc*.43+(d.blocked?d.flank*.51*p.drive:0))
          model.position.y+=Math.abs(p.arc)*.13
          model.rotation.z-=p.lean
          model.scale.y*=1-p.dip
        }
        mobility.set(model,0)
      }else if(cast?.kettle){
        const {lean}=kettlePose(cast.kettle,(time-cast.start)/(cast.finish-cast.start))
        model.rotation.z-=(unit.side?-1:1)*lean
        mobility.set(model,0)
      }else if(cast?.pecks||cast?.boost){
        mobility.set(model,0)
      }else if(cast?.gateBall){
        const p=pinchPose((time-cast.start)/(cast.impact-cast.start))
        if(uid===cast.target){
          model.scale.set(p.sx,p.sy,1)
          model.position.y=p.lift
        }else model.rotation.z-=(cast.side?-1:1)*.095*p.drive
        mobility.set(model,0)
      }else if(cast?.tigerPass){
        const p=passPose(passTime(cast,time),cast.fx,uid,unit.max)
        model.position.y=p.lift
        model.scale.y*=1-p.press
        mobility.set(model,0)
      }else if(cast?.type==='cast'&&cast.moveId===35&&cast.uid===uid){
        model.position.y+=model.userData.height*farmPose((time-cast.start)/(cast.finish-cast.start)).lift
        mobility.set(model,0)
      }else if(cast?.eggBomb){
        const {load,toss}=bombPose(bombTime(cast,time))
        model.scale.y-=.13*load
        model.rotation.z+=(cast.side?-1:1)*(.14*load-.17*toss)
        model.position.y+=.09*toss
        mobility.set(model,0)
      }else if(cast?.market==='tap'){
        const dir=Math.sign(cells[cast.to].x-cells[cast.from].x)||(cast.side?-1:1)
        model.rotation.z+=dir*ripeLean(ripeTime(time,cast),uid===cast.speaker)
        mobility.set(model,0)
      }else if(cast?.market==='split'||cast?.market==='share'){
        // 抬手和点头在印刷层完成，底座不随投掷起跳。
        mobility.set(model,0)
      }else if(cast?.boxing?.length){
        const t=time-cast.start
        const {lean,turn,sink,tap,thrust,shout,hit,win}=boutPose(t,cast.boxing)
        if(uid===cast.target){
          const goal=cells[(hit??cast.boxing[0]).event.to],start=cells[cast.to]
          const dx=goal.x-start.x,dz=goal.z-start.z,d=Math.hypot(dx,dz)||1
          const step=Math.max(.105,d-.86)*thrust
          model.position.x+=dx/d*step
          model.position.z+=dz/d*step
          model.position.y+=.04*tap+.038*win
          model.rotation.z+=lean*dx/d+.06*win
          model.rotation.x-=lean*dz/d
          model.rotation.y+=turn*(Math.sign(dx)||1)
          model.scale.y*=1-sink
        }else{
          model.rotation.z+=(unit.side?-1:1)*(.093*tap-.16*shout+.085*win)
          model.rotation.x-=.11*shout
        }
        mobility.set(model,0)
      }else if(cast?.type==='cast'&&cast.moveId===26&&cast.uid===uid){
        const pose=descentPose(descentTime(cast,time))
        model.position.y+=pose.lift*model.userData.height
        model.rotation.z-=(cast.side?-1:1)*pose.lean
      }else if(cast?.timeDuet){
        const t=duetTime(cast,time),pose=duetPose(t)
        if(uid===cast.uid){
          model.userData.sandLift=sandLift(t)
          model.rotation.z=.092*model.userData.sandLift
        }else{
          const dir=Math.sign(cast.from%8-cast.to%8)||(cast.side?1:-1)
          model.position.y+=pose.lift*model.userData.height
          model.rotation.z=-dir*.09*pose.push
        }
        mobility.set(model,0)
      }else if(cast?.moveId===22&&cast.type==='cast'){
        const lift=sandLift(sandTime(cast,time))
        if(unit.id===22)model.userData.sandLift=lift
        model.rotation.z=.092*lift
        model.rotation.x=-.075*lift
        mobility.set(model,0)
      }else if(cast?.heaven){
        const {lean,tilt}=heavenPose(heavenTime(cast,time))
        model.rotation.z=(unit.side?-1:1)*lean
        model.rotation.x=-tilt
        mobility.set(model,0)
      }else if(cast?.peonies&&unit.id===19){
        const {turn,bow}=courtDance(danceTime(cast,time))
        const lean=model.getObjectByName('uv-print')?.rotation.x??-.17
        model.rotateX(lean+bow).rotateY((unit.side?-1:1)*circle*turn).rotateX(-lean)
        mobility.set(model,0)
      }else if(cast?.encore){
        const t=time-cast.start,reach=smooth(ramp(t,.035,.31))*(1-smooth(ramp(t,.64,.93)))
        model.rotation.z=.14*reach
        model.position.y=.045*reach
      }else if(cast?.eggSpa||cast?.storm||cast?.taiji==='taiSpring'){
        mobility.set(model,0)
      }else if(cast?.snap){
        if(uid===cast.speaker)model.rotation.z+=(cast.side?-1:1)*snapPose(time-cast.start,cast.snap)
        mobility.set(model,0)
      }else if(cast?.dub==='whistle'){
        const t=loopTime(cast,time),dir=cast.side?-1:1
        const role=uid===cast.speaker?'singer':'ref'
        model.rotation.z+=dir*loopPose(t,role)
        if(role==='ref')model.rotation.y+=dir*.37*pulse(ramp(t,.7,1))
        mobility.set(model,0)
      }else if(cast?.dub==='rewind'){
        // 全队在避让结束后统一倒带，领队也不执行默认前冲。
        mobility.set(model,0)
      }else if(cast?.dub==='pitch'){
        const {lean}=pitchPose(pitchTime(time,cast.rise,cast.impact,cast.finish))
        model.rotation.z+=(cast.side?-1:1)*lean
      }else if(cast?.ruling){
        const {lean,lift}=rulingPose(rulingTime(cast,time),uid===cast.uid)
        model.rotation.z=(cast.side?-1:1)*lean
        model.position.y=lift*model.userData.height
        mobility.set(model,0)
      }else if(cast?.verdict){
        const {lean}=verdictPose(verdictTime(cast,time))
        model.rotation.z=(cast.side?-1:1)*lean
        mobility.set(model,0)
      }else if(cast?.type==='cast'&&cast.moveId===33){
        const {lean,nod}=sleepyPose(ramp(time,cast.start,cast.finish))
        model.rotation.z=(unit.side?-1:1)*lean
        model.rotation.x+=.41*nod
        mobility.set(model,0)
      }else if(cast?.type==='cast'&&cast.moveId===13){
        const {lean,pitch}=capPose(ramp(time,cast.start,cast.finish))
        model.rotation.z=(unit.side?-1:1)*lean
        model.rotation.x+=pitch
        mobility.set(model,0)
      }else if(cast?.moveId===7&&cast.type==='cast'){
        const {lean,lift}=meadowPose(meadowTime(cast,time))
        model.rotation.z=(unit.side?-1:1)*lean
        model.rotation.x-=lift*1.45
        model.position.y+=lift*model.userData.height*.42
      }else if(cast?.type==='cast'&&cast.moveId===30&&unit.id===30){
        const t=(time-cast.start)/(cast.impact-cast.start)
        model.scale.y*=1-.072*(pulse(ramp(t,.08,.22))+pulse(ramp(t,.3,.44)))
        model.rotation.y+=(unit.side?-1:1)*.22*pulse(ramp(t,.4,.88))
        mobility.set(model,0)
      }else if(cast?.sharedCharge){
        const t=ramp(time,cast.start,cast.finish),side=cast.side?-1:1
        const strain=pulse(ramp(t,.17,.58)),lash=pulse(ramp(t,.54,.79))
        model.rotation.z+=side*(uid===cast.uid?.032*strain*Math.sin(t*119):.11*strain-.165*lash)
        model.rotation.y+=side*.15*lash
        mobility.set(model,0)
      }else if(cast?.mechFusion||cast?.fx[0]?.moveId===17||cast?.whip||cast?.guard||cast?.ward){
        // 转腰、举臂均在原画内完成，底座保持在格心。
        mobility.set(model,0)
      }else if(cast?.triple){
        const t=time-cast.start,lead=uid===cast.uid
        const call=pulse(ramp(t,.02,.22)),like=pulse(ramp(t,.15,.39))
        const toss=pulse(ramp(t,.39,.685)),star=pulse(ramp(t,.685,1.07))
        model.rotation.z=(cast.side?-1:1)*(lead?.14*call-.21*like+.15*star:.15*call-.235*toss)
        model.position.y=lead?.045*like+.15*star:.105*call+.087*toss
      }else if(cast?.rain){
        const q=(time-cast.start)/(cast.finish-cast.start),dir=cast.side?-1:1
        if(uid===cast.target){
          const pose=rainShoulder(q)
          model.rotation.z=dir*pose.lean
          model.rotation.y+=dir*pose.turn
          model.position.x+=dir*.19*pose.push
        }else model.rotation.z=dir*.075*pulse(ramp(q,0,.34))
        mobility.set(model,0)
      }else if(cast?.barrage&&uid===cast.uid){
        model.rotation.z=barrageLean((time-cast.start)/(cast.finish-cast.start),cast.side)
        mobility.set(model,0)
      }else if(cast?.moveId===29&&cast.type==='cast'&&uid===cast.uid){
        const pose=orderPose(orderTime(time,cast.start,cast.impact,cast.finish),cast.side)
        model.rotation.z=pose.lean
        model.rotation.x+=pose.nod
        mobility.set(model,0)
      }else if(cast?.chili&&uid===cast.uid&&unit.id===39){
        const pose=chiliPose((time-cast.start)/(cast.finish-cast.start),cast.side)
        model.rotation.z=pose.lean
        model.rotation.x+=pose.nod
        mobility.set(model,0)
      }else if(ctx.match?.live&&cast?.moveId===39&&cast.type==='cast'&&uid===cast.uid){
        const pose=roastPose((time-cast.start)/(cast.finish-cast.start),cast.side)
        model.rotation.z=pose.lean
        model.rotation.x+=pose.nod
        mobility.set(model,0)
      }else if(cast?.night||cast?.deck||cast?.grill){
        const q=(time-cast.start)/(cast.finish-cast.start)
        const {lean,nod}=cast.night?nightPose(q,uid===cast.uid,cast.side?-1:1):cast.grill?grillPose(q,uid===cast.uid):deckPose(q)
        model.rotation.z=lean
        model.rotation.x+=nod
        mobility.set(model,0)
      }else if(cast?.concert){
        const {lean,lift}=concertPose(time-cast.start)
        model.rotation.z=(cast.side?-1:1)*lean
        model.position.y=lift*model.userData.height
      }else if(cast?.popReturn){
        mobility.set(model,0)
      }else if(cast?.popcorn){
        const t=time-cast.start
        if(uid===cast.uid){
          const wind=ramp(t,0,.38)
          model.rotation.z=.19*Math.sin(6*circle*wind)*pulse(wind)
          model.position.y=.11*pulse(ramp(t,.08,.34))
        }else model.rotation.z=.07*pulse(ramp(t,.08,.56))-.045*pulse(ramp(t,.76,1.09))
      }else if(cast?.penalty){
        const t=time-cast.start
        if(uid===cast.target){
          model.rotation.z=(unit.side?-1:1)*(.13*pulse(ramp(t,0,.19))-.16*pulse(ramp(t,.19,.51)))
          model.position.y=.16*pulse(ramp(t,.14,.48))
        }else model.rotation.z=.08*pulse(ramp(t,.38,.86))
      }else if(cast?.royal||cast?.reinforce){
        const t=time-cast.start
        model.rotation.z=.059*pulse(ramp(t,0,.56))-.038*pulse(ramp(t,.79,1.09))
        model.position.y=.063*pulse(ramp(t,.03,.46))
      }else if(cast?.counter){
        const t=(time-cast.start)*2
        if(uid===cast.uid){
          const dir=Math.sign(cells[cast.counter.goal].x-model.position.x)||(unit.side?-1:1)
          const up=ramp(t,1.21,1.535),drop=smooth(ramp(t,1.605,1.81)),back=smooth(ramp(t,1.94,2.23))
          const jump=up*(2-up)*(1-back)
          model.position.y=jump*(1.102-.39*drop)
          model.position.x+=dir*jump*(.122+.119*drop)
          model.rotation.y+=dir*(.23-.39*drop)*jump
          model.rotation.z=dir*jump*(.21-.43*drop)
          continue
        }
        const side=Math.sign(cells[cast.from].x-model.position.x)||(unit.side?-1:1)
        const absorb=pulse(ramp(t,.43,.76)),push=pulse(ramp(t,1.1,1.46))
        model.rotation.z=side*(.22*absorb-.15*push-.055*Math.sin(2*Math.PI*ramp(t,.6,1.14)))
        model.scale.y-=.12*absorb
      }else if(cast?.song){
        const t=time-cast.start
        if(uid===cast.uid){
          // 转髋护球，原地换脚。后撤与起跳一起走，底座留在原格。
          const dir=Math.sign(cells[cast.song.goal].x-model.position.x)||(unit.side?-1:1)
          const pivot=pulse(ramp(t,.275,.55))
          model.rotation.y+=dir*(.385*pivot-.32*pulse(ramp(t,.08,.275)))
          model.rotation.z=-dir*.21*pivot
          const step=smooth(ramp(time,cast.peak,cast.release))*(1-smooth(ramp(time,cast.impact,cast.finish)))
          model.position.x-=dir*.32*step
          model.position.y=.098*pivot+.09*pulse(ramp(time,cast.peak,cast.release))
          continue
        }
        const groove=pulse(ramp(t,0,.15))+.6*pulse(ramp(t,.15,.36))
        model.rotation.z=.105*groove
        model.position.y=.084*groove
      }else if(cast?.hatchShot){
        if(uid===cast.target){
          const lift=smooth(ramp(time,cast.start,cast.peak))*(1-smooth(ramp(time,cast.release,cast.impact)))
          model.position.y+=.14*lift
          model.rotation.z+=.19*lift
        }
      }else if(cast?.alley){
        const q=time-cast.start
        if(uid===cast.uid){
          const start=cells[cast.from],goal=cells[cast.alley.cell]
          const dir=Math.sign(goal.x-start.x)||(unit.side?-1:1)
          const run=smooth(ramp(q,.223,.62)),back=smooth(ramp(time,cast.returnAt,cast.finish))
          const up=ramp(q,.198,.515),down=smooth(ramp(time,cast.release,cast.impact))
          const drive=run*(1-back)
          model.position.lerpVectors(start,goal,drive)
          model.position.x-=dir*(.635-.026*down)*drive
          model.position.z+=.088*drive
          const hop=.054*Math.sin(Math.PI*2*ramp(q,.102,.25))**2
          const recoil=.22*pulse(ramp(time,cast.impact,cast.impact+.115))
          model.position.y=hop+(1.58*up*(2-up)-.68*down+recoil+3.45*back)*(1-back)
          model.rotation.y*=1-drive
          model.rotation.z=-dir*.12*pulse(ramp(q,.08,.27))
          // 空接只移动空中的角色，底座留在原格，不参与地面推挤。
          continue
        }else{
          model.scale.y-=.135*pulse(ramp(q,.05,.254))
          model.rotation.z=(unit.side?-1:1)*.082*pulse(ramp(q,.21,.46))
        }
      }else if(cast?.shoulder){
        const q=(time-cast.start)/(cast.finish-cast.start)
        const drive=smooth(ramp(q,.505,.644))*(1-smooth(ramp(q,.68,.91)))
        const sway=pulse(ramp(q,.18,.34))-pulse(ramp(q,.34,.5))
        const side=unit.side?-1:1
        model.rotation.y+=side*(.32*drive+.14*sway)
        model.rotation.z=side*(.113*sway-.232*drive)
        model.scale.y-=.095*pulse(ramp(q,.39,.605))
        model.position.x+=side*(.28*drive-.11*pulse(ramp(q,.39,.57)))
      }else if(cast?.cat){
        const {p,start,hit}=catFrame(cast,time)
        const dir=Math.sign(hit.to%8-hit.from%8)||(cast.side?-1:1)
        model.position.lerpVectors(cells[start],cells[hit.from],p.travel)
        model.position.x+=dir*p.reach
        model.position.y=p.lift
        model.rotation.y+=dir*p.turn
        model.rotation.z-=dir*p.lean
        model.scale.y*=1-.14*p.load
      }else if(cast?.filmCuts){
        const {start,hit,travel,turn,lean}=filmFrame(cast,time)
        const dir=Math.sign(hit.to%8-hit.from%8)||(cast.side?-1:1)
        model.position.lerpVectors(cells[start],cells[hit.from],travel)
        model.rotation.y+=dir*turn
        model.rotation.z-=dir*lean
      }else if(cast?.dash){
        const {hit}=cast.dash,land=cells[hit.from],target=cells[hit.to]
        const {travel,lean,load,stretch,drive}=dashFrame(cast,time)
        const dx=target.x-land.x,dz=target.z-land.z,d=Math.hypot(dx,dz)||1
        model.position.lerpVectors(cells[cast.from],land,travel)
        model.position.y=.41*stretch
        model.position.x+=.56*drive*dx/d
        model.position.z+=.94*drive*dz/d
        model.rotation.z-=lean*dx/d
        model.rotation.x+=.21*lean*dz/d
        model.scale.y-=.15*load
      }else if(cast){
        // 全员跟跳在棋子避让之后统一带动队长和队员。
        if(!cast.catDance)launch(model,cast,time,cells)
      }else{
        for(const a of ctx.actions)if(a.uid===uid)stride(model,a,time,cells)
        react(model,uid,events,time,cells)
        const drop=unit.summon&&events.find(e=>e.target===uid&&e.action?.moveId===35&&e.action.type==='cast'&&newborn(e)&&time>=e.time&&time<e.action.finish)
        if(drop&&!ctx.actions.some(a=>a.uid===uid&&a.start<=time)){
          const u=smooth(ramp(time,drop.time,drop.action.finish))
          model.position.copy(cells[drop.to])
          model.position.y+=1.18*(1-u)
          model.scale.setScalar(.77+.23*u)
          groundBase(model,cells[drop.to])
          continue
        }
        const shell=events.find(e=>e.target===uid&&e.action?.eggBomb&&newborn(e)&&time>=e.time&&time<e.action.finish)
        if(shell&&!ctx.actions.some(a=>a.uid===uid&&a.start<=time)){
          const u=ramp(time,shell.time,shell.action.finish)
          model.position.lerpVectors(cells[shell.action.fx[0].to],cells[shell.to],smooth(u))
          model.position.y=.24*(1-u)+.52*pulse(u)
          model.scale.setScalar(.07+.93*smooth(Math.min(1,u*1.55)))
          model.rotation.z=.18*Math.sin(u*2*circle)*pulse(u)
          groundBase(model,cells[shell.to])
          continue
        }
        const birth=events.find(e=>e.target===uid&&e.type==='egg'&&e.action?.hatchShot&&time>=e.time&&time<e.time+.28)
        if(birth){
          const hit=birth.action.hatchShot.find(h=>h.chicks.includes(uid))
          if(hit){
            const u=ramp(time,birth.time,birth.time+.28)
            model.position.lerpVectors(cells[hit.cell],cells[birth.to],smooth(u))
            model.position.y=(models.get(hit.id).userData.height+.06)*(1-u)+.53*pulse(u)
            model.rotation.z=.18*Math.sin(u*5*circle)*pulse(u)
            model.scale.setScalar(.08+.92*smooth(u))
            continue
          }
        }
        for(const a of casts){
          if(!a.slides||time<a.peak||time>=a.impact)continue
          const slide=a.slides.find(v=>v.uid===uid)
          if(!slide)continue
          const p=ramp(time,a.peak,a.impact)
          model.position.lerpVectors(cells[slide.from],cells[slide.to],smooth(p))
          model.position.y=(slide.air?1.43:.105)*pulse(p)
          break
        }
      }
      visible.push(model)
    }
    // 贴身出拳时保持下巴在拳路上，避免模型避让把目标提前推开。
    if(!reduced)for(const a of casts)if(a.upper?.hit){
      const target=models.get(a.upper.hit.target)
      if(target?.visible)mobility.set(target,0)
    }
    giveWay(visible,mobility)
    if(!reduced)for(const a of casts)if(a.type==='cast'&&a.moveId===35&&models.get(a.uid)?.visible)
      groundBase(models.get(a.uid),cells[a.from])
    if(!reduced)for(const a of casts)if(a.boundary){
      const actor=models.get(a.uid)
      if(actor?.visible)groundBase(actor,cells[a.from])
      const q=(time-a.start)/(a.finish-a.start)
      for(const e of a.boundary.stuns){
        const victim=models.get(e.target)
        if(!victim?.visible)continue
        victim.rotation.z+=.09*boundaryPose(q).shock*Math.sin(q*115)
        groundBase(victim,cells[e.to])
      }
    }
    if(!reduced)for(const a of casts)if(a.catDance){
      const q=ramp(time,a.start,a.finish)
      for(const [uid,u] of units){
        const m=models.get(uid)
        if(!m?.visible||!u.hp||u.side!==a.side)continue
        const p=followPose(q,uid===a.uid,a.side?-1:1)
        m.position.copy(cells[u.pos])
        m.position.x+=p.dx
        m.position.y=p.lift
        m.rotation.z=-p.lean
        m.rotation.y+=p.turn
        m.scale.setScalar(1)
        groundBase(m,cells[u.pos])
      }
    }
    if(!reduced)for(const a of casts)if(a.parting||a.shadows||a.electric){
      for(const id of [a.uid,a.target]){
        const m=models.get(id)
        if(m?.visible)groundBase(m,cells[id===a.uid?a.from:a.to])
      }
    }
    if(!reduced)for(const a of casts)if((a.pear||a.pearCheer)&&models.get(a.uid)?.visible)groundBase(models.get(a.uid),cells[a.from])
    if(!reduced)for(const a of casts)if(a.upper){
      const actor=models.get(a.uid),e=a.upper.hit
      if(actor?.visible)groundBase(actor,cells[a.from])
      const m=e&&models.get(e.target)
      if(!m?.visible||time<a.impact||castOf(casts,e.target))continue
      const p=upperPose(upperTime(a,time),a.upper)
      const dir=Math.sign(cells[e.to].x-cells[a.from].x)||(a.side?-1:1)
      const z=m.userData.height,angle=dir*p.spin
      // 绕身体中心翻转，底座留在原格。
      m.rotation.z-=angle
      m.position.x+=z*(dir*.14*p.air-.5*Math.sin(angle))
      m.position.y+=z*(p.height+.5*(1-Math.cos(angle)))
      m.scale.y*=1-.17*p.smash
      groundBase(m,cells[e.to])
    }
    if(!reduced)for(const a of casts)if(a.fistPair){
      for(const [uid,pos] of [[a.uid,a.from],[a.target,a.to]])
        if(models.get(uid)?.visible)groundBase(models.get(uid),cells[pos])
    }
    if(!reduced)for(const a of casts)if(a.trap){
      for(const [uid,pos] of [[a.uid,a.from],[a.target,a.to]]){
        const m=models.get(uid)
        if(m?.visible)groundBase(m,cells[pos])
      }
    }
    if(!reduced)for(const a of casts)if(a.kettle&&models.get(a.uid)?.visible)groundBase(models.get(a.uid),cells[a.from])
    if(!reduced)for(const a of casts)if(a.pecks){
      for(const h of a.pecks){
        const target=models.get(h.event.target)
        if(target?.visible&&time>=a.at[h.i]&&time<a.at[h.i]+.145&&!castOf(casts,h.event.target))
          groundBase(target,new THREE.Vector3(target.position.x,0,target.position.z))
      }
    }
    if(!reduced)for(const a of casts)if(a.cat){
      const m=models.get(a.uid)
      const {p,start,hit}=catFrame(a,time)
      if(m?.visible)groundBase(m,cells[start].clone().lerp(cells[hit.from],p.travel))
    }
    if(!reduced)for(const a of casts)if(a.filmCuts){
      const m=arena.models.get(a.uid)
      const {start,hit,travel}=filmFrame(a,time)
      if(m?.visible)groundBase(m,cells[start].clone().lerp(cells[hit.from],travel))
    }
    if(!reduced)for(const a of casts)if(a.dash){
      const m=models.get(a.uid)
      if(m?.visible)groundBase(m,cells[a.from].clone().lerp(cells[a.dash.hit.from],dashFrame(a,time).travel))
    }
    if(!reduced)for(const a of casts)if(a.peonies&&a.id===19&&models.get(a.uid)?.visible)groundBase(models.get(a.uid),cells[a.from])
    if(!reduced)for(const a of casts)if(a.type==='cast'&&a.moveId===26){
      const caster=models.get(a.uid)
      if(caster?.visible)groundBase(caster,cells[a.from])
      for(const [i,e] of a.fx.entries())if(e.type==='stun'&&e.source===a.uid&&time>=a.at[i]&&time<a.finish){
        const target=models.get(e.target)
        if(target)target.userData.timeStop=1
      }
    }
    if(!reduced)for(const a of casts)if(a.type==='cast'&&a.moveId===38&&models.get(a.uid)?.visible)
      groundBase(models.get(a.uid),cells[a.from])
    if(!reduced)for(const cast of casts)if(cast.moveId===28&&time>=cast.impact&&time<cast.finish){
      for(const e of cast.fx)if(e.type==='bolt'&&e.source===cast.uid){
        const target=models.get(e.target)
        if(target)target.userData.signalLoss=1-ramp(time,cast.impact,cast.finish)
      }
    }
    if(!reduced)for(const a of ctx.actions)if(a.type==='attack'&&a.id===28&&a.fx[0]?.n>0&&time>=a.impact&&time<a.finish){
      const victim=models.get(a.target)
      if(victim)victim.userData.tvNoise=1-ramp(time,a.impact,a.finish)
    }
    if(!reduced)for(const a of ctx.actions)if(a.type==='attack'&&a.id===19){
      const dancer=models.get(a.uid)
      if(dancer?.visible)groundBase(dancer,dancer.position.clone().setY(0))
    }
    if(!reduced)for(const a of ctx.actions)if(a.type==='attack'&&a.id===37&&models.get(a.uid)?.visible){
      groundBase(models.get(a.uid),cells[a.from])
    }
    if(!reduced)for(const a of ctx.actions)if(a.type==='attack'&&a.id===11){
      const actor=models.get(a.uid),reach=actor?.userData.elbowReach
      if(!reach)continue
      const from=cells[a.from],to=cells[a.to],dx=to.x-from.x,dz=to.z-from.z
      const d=Math.hypot(dx,dz)||1
      actor.position.x+=reach*dx/d
      actor.position.z+=reach*dz/d
    }
    if(!reduced)for(const a of casts)if(a.phone==='screen'||a.phone==='scan'){
      if(models.get(a.uid)?.visible)groundBase(models.get(a.uid),cells[a.from])
      if(models.get(a.target)?.visible)groundBase(models.get(a.target),cells[a.to])
    }
    if(!reduced)for(const a of casts)if(a.phone==='band'){
      const {reach}=bandPose(bandTime(a,time))
      for(const [uid,v] of units){
        const m=models.get(uid)
        if(v.side===a.side||!v.hp||!m?.visible||castOf(casts,uid))continue
        const dir=Math.sign(cells[a.from].x-m.position.x)||(v.side?-1:1)
        m.rotation.z-=dir*.18*reach
        m.rotation.y+=dir*.19*reach
        groundBase(m,cells[v.pos])
      }
    }
    if(!reduced)for(const a of ctx.actions)if(a.type==='attack'&&(a.id===2||a.id===4||a.id===6||a.id===7||a.id===8||a.id===9||a.id===10||a.id===11||a.id===13||a.id===20||a.id===21||a.id===27||a.id===25||a.id===26||a.id===28||a.id===29)){
      const singer=models.get(a.uid),target=models.get(a.target)
      if(singer?.visible)groundBase(singer,cells[a.from])
      if(target?.visible&&time>=a.impact&&a.fx[0].n>0&&!castOf(casts,a.target)){
        groundBase(target,new THREE.Vector3(target.position.x,0,target.position.z))
      }
    }
    if(!reduced)for(const a of ctx.actions)if(a.type==='attack'){
      const model=models.get(a.uid)
      // 整机前扑是演出位移，避让完成后再应用，不推走对手或底座。
      if(model?.visible&&model.userData.strike?.shape==='piston'&&time>=a.start&&time<a.finish&&!castOf(casts,a.uid)){
        const from=cells[a.from],to=cells[a.to]
        const {travel,lean,lift,load,kick}=rocketRam(ramp(time,a.start,a.impact),ramp(time,a.impact,a.finish),a.fx[0]?.type==='miss')
        const dx=to.x-from.x,dz=to.z-from.z,len=Math.hypot(dx,dz)||1
        model.position.x+=dx*travel
        model.position.z+=dz*travel
        model.position.y+=model.userData.height*lift
        model.rotation.z-=lean*dx/len
        model.rotation.x+=lean*dz/len
        model.scale.y*=1-.13*load
        groundBase(model,from)
        const target=models.get(a.target)
        if(kick&&a.fx[0]?.n>0&&target?.visible&&!castOf(casts,a.target)){
          target.rotation.z-=.36*kick*dx/len
          target.rotation.x+=.36*kick*dz/len
          groundBase(target,new THREE.Vector3(target.position.x,0,target.position.z))
        }
      }
      if(model?.visible&&['shield','feather','battery'].includes(model.userData.strike?.shape))groundBase(model,cells[a.from])
      if(model?.visible&&model.userData.strike?.shape==='buckle'&&time>=a.start&&time<a.finish){
        groundBase(model,cells[a.from])
        const target=models.get(a.target),r=ramp(time,a.impact,a.finish)
        if(target?.visible&&r>0&&a.fx[0]?.n>0&&!castOf(casts,a.target)){
          const kick=.43*pulse(ramp(r,.14,.95))
          const from=cells[a.from],to=cells[a.to],angle=Math.atan2(to.z-from.z,to.x-from.x)
          target.rotation.z-=kick*Math.cos(angle)
          target.rotation.x+=kick*Math.sin(angle)
          groundBase(target,new THREE.Vector3(target.position.x,0,target.position.z))
        }
      }
      if(model?.userData.strike?.shape==='weight'&&a.fx[0]?.n>0&&time>=a.impact&&time<a.finish){
        const target=models.get(a.target),r=ramp(time,a.impact,a.finish)
        if(target?.visible&&!castOf(casts,a.target)){
          target.rotation.z+=.15*Math.sin(23*r)*(1-r)**2
          groundBase(target,new THREE.Vector3(target.position.x,0,target.position.z))
        }
      }
      if(model?.visible&&['teapot','net','weight','whistle','barbell','rocket'].includes(model.userData.strike?.shape)&&time>=a.start&&time<a.finish)groundBase(model,cells[a.from])
    }
    if(!reduced)for(const a of ctx.actions)if(a.type==='attack'&&a.id===41&&time>=a.start&&time<a.finish){
      const pear=models.get(a.uid),target=models.get(a.target)
      if(pear?.visible)groundBase(pear,cells[a.from])
      if(target?.visible&&time>=a.impact&&a.fx[0].n>0&&!castOf(casts,a.target)){
        target.scale.y*=1-.12*pulse(ramp(time,a.impact,a.impact+.62*(a.finish-a.impact)))
        groundBase(target,new THREE.Vector3(target.position.x,0,target.position.z))
      }
    }
    if(!reduced)for(const a of casts)if(a.gateBall){
      for(const [id,pos] of [[a.uid,a.from],[a.target,a.to]])
        if(models.get(id)?.visible)groundBase(models.get(id),cells[pos])
      const ball=models.get(a.target),base=ball?.userData.liftedBase
      if(base){
        ball.userData.gateBase=base
        ball.userData.gateScale=base.scale.clone()
        base.scale.divide(ball.scale)
      }
    }
    if(!reduced)for(const a of casts)if((a.harvest||a.moveId===36||a.deck||a.blast||a.dragon||a.tigerPass||a.eggBomb||a.rhyme||a.swordVolley||a.market==='split'||a.market==='share'||a.encore||a.phone==='voice'||a.phone==='band')&&models.get(a.uid)?.visible)groundBase(models.get(a.uid),cells[a.from])
    if(!reduced)for(const a of casts)if(a.timeDuet||a.streetPass||a.dub==='whistle'||a.snap||a.storm||a.market==='tap'){
      for(const id of [a.uid,a.target]){
        const model=models.get(id)
        if(model?.visible)groundBase(model,cells[id===a.uid?a.from:a.to])
      }
      if(a.dub!=='whistle')continue
      const t=loopTime(a,time)
      if(t<.65)continue
      for(const e of a.fx)if(e.type==='stun'&&!castOf(casts,e.target)){
        const model=models.get(e.target)
        if(!model?.visible)continue
        model.rotation.z+=(a.side?-1:1)*loopPose(t,'dizzy')
        groundBase(model,new THREE.Vector3(model.position.x,0,model.position.z))
      }
    }
    if(!reduced)for(const a of casts)if(a.dub==='stereo'){
      const t=stereoTime(a,time)
      for(const e of a.fx){
        if(e.type!=='energy')continue
        const m=models.get(e.target),other=castOf(casts,e.target)
        if(!m?.visible||other&&other!==a)continue
        if(!other)m.rotation.z+=stereoPose(t,'team').lean
        groundBase(m,new THREE.Vector3(m.position.x,0,m.position.z))
      }
    }
    if(!reduced)for(const a of casts)if(a.dub==='rewind'){
      const pose=tapePose(tapeTime(time,a),a.side?-1:1)
      for(const e of a.fx){
        if(e.type!=='energy'||e.source!==a.uid)continue
        const model=models.get(e.target),other=castOf(casts,e.target)
        if(!model?.visible||other&&other!==a)continue
        model.rotation.z+=pose.lean
        model.scale.y*=pose.stretch
        groundBase(model,new THREE.Vector3(model.position.x,0,model.position.z))
      }
    }
    if(!reduced)for(const a of casts)if(a.dub==='pitch'){
      const singer=models.get(a.uid),target=models.get(a.target)
      if(singer?.visible)groundBase(singer,cells[a.from])
      if(!target?.visible||castOf(casts,a.target)||!a.fx.some(e=>e.type==='wave'&&e.target===a.target&&e.n>0))continue
      const {tilt,stretch}=pitchPose(pitchTime(time,a.rise,a.impact,a.finish))
      target.scale.y*=1+stretch
      target.rotation.z-=(a.side?-1:1)*tilt
      groundBase(target,new THREE.Vector3(target.position.x,0,target.position.z))
    }
    if(!reduced)for(const a of casts)if(a.ruling){
      for(const id of [a.uid,a.target]){
        const actor=models.get(id)
        if(actor?.visible)groundBase(actor,cells[id===a.uid?a.from:a.to])
      }
    }
    if(!reduced)for(const a of casts)if(a.verdict||a.id===24&&a.moveId===24&&a.type==='cast'||[7,13,22].includes(a.moveId)&&a.type==='cast'){
      const singer=models.get(a.uid)
      if(singer?.visible)groundBase(singer,cells[a.from])
    }
    if(!reduced)for(const a of casts)if(a.postpone||a.night||a.grill||a.triple||a.nationalTeam||a.stunt==='foam'||a.keepTake||a.takes?.length){
      for(const uid of [a.uid,a.target]){
        const m=models.get(uid)
        if(m?.visible)groundBase(m,cells[ctx.units.get(uid).pos])
      }
    }
    if(!reduced)for(const a of casts)if(a.boxing){
      for(const uid of [a.uid,a.target]){
        const m=models.get(uid)
        if(m?.visible)groundBase(m,cells[uid===a.uid?a.from:a.to])
      }
      for(const h of a.boxing){
        const age=time-a.at[h.i],m=models.get(h.event.target)
        if(age<0||age>=.203||!m?.visible||!h.event.n||!units.get(h.event.target)?.hp||castOf(casts,h.event.target))continue
        const recoil=pulse(age/.203),side=Math.sign(cells[h.event.to].x-cells[a.to].x)||(a.side?-1:1)
        if(h.index===2)m.position.y+=.31*recoil
        if(h.index===1)m.rotation.y+=side*.54*recoil
        m.rotation.z-=side*[.18,.34,.23][h.index]*recoil
        groundBase(m,cells[h.event.to])
      }
    }
    if(!reduced)for(const a of casts)if(a.heaven){
      const singer=models.get(a.uid)
      if(singer?.visible)groundBase(singer,cells[a.from])
      const e=a.returning
      if(!e||time<a.impact)continue
      const guest=models.get(e.target)
      if(!guest?.visible)continue
      const {lift,press,tilt}=returnPose(heavenTime(a,time))
      guest.position.y+=lift*guest.userData.height
      guest.rotation.z+=tilt
      guest.scale.y*=1-.18*press
      guest.scale.x*=1+.082*press
      groundBase(guest,cells[e.to])
    }
    if(!reduced)for(const a of casts)if(a.rain){
      groundBase(models.get(a.uid),cells[a.from])
      groundBase(models.get(a.target),cells[a.to])
      for(const b of a.rain.births){
        const child=models.get(b.event.target)
        if(child&&time>=a.at[b.i]&&time<a.start+.96*(a.finish-a.start))child.visible=false
      }
    }
    if(!reduced)for(const a of casts)if(a.night||a.concert||a.deck||a.grill||a.moveId===29||a.barrage){
      groundBase(models.get(a.uid),cells[a.from])
      for(const e of events)if(e.action===a&&e.type===(a.night?'grill':'wave')&&time-e.time<.145){
        const target=models.get(e.target)
        if(target?.visible&&!castOf(casts,e.target))groundBase(target,cells[e.to])
      }
    }
    if(!reduced)for(const a of casts)if(a.shoulder){
      const air=pulse(ramp(time,a.impact,a.finish-.026))
      if(air>0)for(const uid of new Set(a.fx.filter(e=>e.type==='ball').map(e=>e.target))){
        const m=models.get(uid)
        if(!m?.visible)continue
        const base=m.getObjectByName('court-base')
        m.position.y+=.394*air
        if(base){
          base.parent.worldToLocal(base.position.set(m.position.x,0,m.position.z))
          m.userData.liftedBase=base
        }
      }
    }
  }
  return {update,dispose(){cells.length=visible.length=0;mobility.clear()}}
}
