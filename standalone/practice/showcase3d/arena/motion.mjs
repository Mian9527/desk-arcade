import {letterPose} from '../../weapons.mjs'
const ramp=(t,start,end)=>Math.max(0,Math.min(1,(t-start)/(end-start)))
const smooth=p=>p*p*(3-2*p)
const pulse=p=>Math.sin(Math.PI*p)
const mix=(a,b,p)=>a+(b-a)*p
const circle=2*Math.PI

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
    if(model.userData.strike?.shot==='mail'){
      const {lean}=letterPose(ramp(t,a.start,a.impact))
      model.rotation.z+=lean*dx/distance
      model.rotation.x-=lean*dz/distance
      model.rotation.y+=1.45*lean*dx/distance
      return
    }
    if(model.userData.strike?.shape==='eggshell'){
      // 头壳随身体到达接触点。以命中帧分段，倒放和连击都从当前时间直接求姿态。
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const load=smooth(ramp(q,0,.42))*(1-smooth(ramp(q,.42,.84)))
      const rush=smooth(ramp(q,.44,1))*(1-smooth(ramp(r,0,.64)))
      const spring=pulse(ramp(r,.38,1))
      const lean=.28*load+.79*rush-.15*spring
      const reach=-.102*load+Math.max(0,distance-.72)*rush-.068*spring
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
      model.position.y+=.044*load+.16*rush+.091*spring
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.scale.y*=1-.14*load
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
      const [reach,lift,lean,turn]=model.userData.gesture(w.shape,q,rest)
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
      model.position.y+=lift
      model.rotation.z-=lean*dx/distance
      model.rotation.x+=lean*dz/distance
      model.rotation.y+=turn*(dx<0?-1:1)
    }else if(w?.shape==='silk'){
      const q=ramp(t,a.start,a.impact),dir=dx<0?-1:1
      model.rotation.y+=dir*(circle*smooth(ramp(q,.12,.54))-.32*pulse(ramp(q,0,.18)))
      model.position.y+=.084*pulse(ramp(q,.12,.62))
    }else if(w?.shape==='sword'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      model.position.y+=.095*smooth(ramp(q,0,.3))*(1-smooth(r))
      model.rotation.z-=.08*pulse(ramp(q,.8,1))*dx/distance
    }else if(w?.shape==='drill'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const recoil=smooth(ramp(q,.76,1))*(1-smooth(ramp(r,0,.42)))
      model.position.y+=.113*smooth(ramp(q,0,.52))*(1-smooth(ramp(r,.22,1)))
      model.position.x-=.15*recoil*dx/distance
      model.position.z-=.15*recoil*dz/distance
      model.rotation.z+=.12*recoil*dx/distance
    }else if(w?.shape==='comb'){
      const q=ramp(t,a.start,a.impact),r=ramp(t,a.impact,a.finish)
      const toss=pulse(ramp(q,.14,.6))-.66*pulse(ramp(q,0,.2))
      model.rotation.z-=.23*toss*dx/distance
      model.rotation.x+=.23*toss*dz/distance
      model.position.y+=.048*toss+.043*pulse(ramp(r,.7,1))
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
      const turn=['rake','halberd','barbell','scissors','sickle'].includes(w.shape)
      const reach=w.melee?.146*push-.073*wind:.083*wind-.048*push
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
      model.position.y+=low?.105*wind:.04*push
      model.rotation.y+=(turn?.49:.12)*(push-wind)*dx/distance
      model.rotation.z-=(w.melee?.19:.085)*(push-wind)*dx/distance
      model.rotation.x+=reach*dz/distance
    }else if(model.userData.id===8){
      const load=pulse(ramp(t,a.start,a.release)),strike=pulse(ramp(t,a.release,a.finish))
      const reach=.235*strike-.105*load
      model.rotation.z-=reach*dx/distance
      model.rotation.y+=.24*(strike-load)
      model.position.x+=reach*dx/distance
      model.position.z+=reach*dz/distance
    }else if(model.userData.id===7){
      const breath=pulse(ramp(t,a.start,a.release)),call=pulse(ramp(t,a.release,a.finish))
      model.rotation.z+=(.115*breath-.145*call)*dx/distance
      model.rotation.x-=(.115*breath-.145*call)*dz/distance
      model.position.y+=.061*breath+.022*call
      model.position.x+=.093*dx/distance*call
      model.position.z+=.093*dz/distance*call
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
    }else if(model.userData.id===0||model.userData.id===2){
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
      model.scale.setScalar(.09+.91*smooth(u)+.09*pulse(u))
      model.position.y+=.21*pulse(u)
    }
    if(e.damage)hit=e
    if(e.pushedTo!=null&&e.pushedTo!==e.to){
      first??=e
      last=e
    }
  }
  if(last&&time<last.time+.16){
    const u=ramp(time,first.time,last.time+.16)
    model.position.lerpVectors(cells[first.to],cells[last.pushedTo],smooth(u))
    model.position.y=.13*pulse(u)
  }
  if(hit){
    const sway=pulse(ramp(time,hit.time,hit.time+.145))
    model.rotation.z+=.09*sway*(model.userData.side?-1:1)
    model.position.y+=.031*sway
  }
}

// 两个相邻格被占时，对角线途中只有 0.707 格净距。板件以相同幅度侧让，
// 每次从这一瞬的刚体坐标计算，不让避让累加到下一帧。
function giveWay(visible){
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
      const shift=(radius-d)*.5/d
      p.x+=dx*shift
      p.z+=dz*shift
      q.x-=dx*shift
      q.z-=dz*shift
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
  const visible=[]
  function update(ctx){
    const {focus,time,reduced,units,events}=ctx
    visible.length=0
    for(const [uid,model] of models){
      const unit=units.get(uid)
      model.visible=!!unit&&unit.hp>0
      if(model.userData.liftedBase){
        model.userData.liftedBase.position.set(0,0,0)
        model.userData.liftedBase.quaternion.identity()
        model.userData.liftedBase=null
      }
      model.scale.setScalar(1)
      model.rotation.set(0,model.userData.baseYaw,0)
      model.position.copy(cells[unit?.pos??0])
      if(reduced)continue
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
      if(focus?.uid===uid&&focus.dunk){
        if(!rims.has(focus))rims.set(focus,dunkRim(arena,focus))
        dunk(model,focus,time,cells[focus.from],rims.get(focus))
      }else if(focus&&focus.type!=='twist'&&(focus.uid===uid||(focus.type==='duet'&&focus.target===uid))){
        launch(model,focus,time,cells)
      }else{
        for(const a of ctx.actions)if(a.uid===uid)stride(model,a,time,cells)
        react(model,uid,events,time,cells)
        const slide=focus?.slides?.find(v=>v.uid===uid)
        if(slide&&time>=focus.peak&&time<focus.impact){
          const p=ramp(time,focus.peak,focus.impact)
          model.position.lerpVectors(cells[slide.from],cells[slide.to],smooth(p))
          model.position.y=(slide.air?1.43:.105)*pulse(p)
        }
      }
      visible.push(model)
    }
    giveWay(visible)
    if(!reduced)for(const a of ctx.actions)if(a.type==='attack'&&a.id===13){
      const actor=models.get(a.uid),target=models.get(a.target)
      if(actor?.visible)groundBase(actor,cells[a.from])
      if(target?.visible&&time>=a.impact&&a.fx[0].n>0&&focus?.uid!==a.target){
        groundBase(target,new THREE.Vector3(target.position.x,0,target.position.z))
      }
    }
  }
  return {update,dispose(){cells.length=visible.length=0}}
}
