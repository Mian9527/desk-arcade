import {melonFlight} from '../../melon-shot.mjs'
import {basketball} from './dunk.mjs'
import {activeCasts} from './motion.mjs'
import {strokes,clamp,ramp,pulse,tau,band} from './strokes.mjs'

const flight=new Set(['egg','ball','slash','steam','bolt','grill','burst'])
const special=new Set(['melon','wave','wind','clock'])
const support=new Set(['heal','revive','stun','shield','energy','cheer'])
const fan=[0,-.81,.96,3.4,-2.21,2.04]

// 球、蛋、拳套与串烧都使用场景内的实体。挂点随真实出手者移动。
function ammunition(T,root){
  const ball=basketball(T),white=new T.MeshPhongMaterial({color:0xfff4d0,shininess:60})
  const egg=new T.Mesh(new T.SphereGeometry(1,18,12),white)
  const balls=[ball,ball.clone(),ball.clone()],eggs=[egg,egg.clone(),egg.clone()]
  for(const item of balls)item.name='assist-ball'
  for(const item of eggs)item.name='egg-flight'
  const pellets=new T.InstancedMesh(new T.SphereGeometry(1,14,9),
    new T.MeshPhongMaterial({shininess:50}),128)
  pellets.frustumCulled=false
  pellets.name='impact-props'
  pellets.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const temp=new T.Object3D(),color=new T.Color()
  pellets.setColorAt(0,color)
  pellets.instanceColor.setUsage(T.DynamicDrawUsage)
  root.add(...balls,...eggs,pellets)
  let usedBalls=0,usedEggs=0
  function clear(){
    pellets.count=usedBalls=usedEggs=0
    for(const m of balls)m.visible=false
    for(const m of eggs)m.visible=false
  }
  function launch(isBall,p,u,s){
    const pool=isBall?balls:eggs,index=isBall?usedBalls++:usedEggs++
    // 并发施法时按同屏峰值扩容，复用原有几何与材质。
    if(index===pool.length){
      pool.push(pool[0].clone())
      root.add(pool[index])
    }
    const obj=pool[index]
    obj.visible=true
    obj.position.copy(p)
    obj.scale.set(s,s*(isBall?1:1.33),s)
    obj.rotation.set(-.28,.18,-.35+u*tau)
  }
  function orb(p,r,tint,x=0,y=0,z=0){
    if(pellets.count>=pellets.instanceMatrix.count)return
    temp.position.set(p.x+x,p.y+y,p.z+z)
    temp.scale.setScalar(r)
    temp.updateMatrix()
    pellets.setMatrixAt(pellets.count,temp.matrix)
    pellets.setColorAt(pellets.count++,color.setHex(tint))
  }
  function finish(){
    pellets.visible=pellets.count>0
    if(!pellets.visible)return
    pellets.instanceMatrix.needsUpdate=true
    pellets.instanceColor.needsUpdate=true
  }
  clear()
  return {clear,launch,orb,finish}
}

function zigzag(brush,from,to,k,alpha,type,seed){
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
  const length=Math.hypot(dx,dz)||1
  const steam=type==='steam',power=type==='bolt'
  const tint=steam?0x9ef9fc:power?0x71ceff:0xffb743
  const size=steam?.041:power?.024:.032
  const steps=steam?21:10
  for(let layer=0;layer<2;layer++){
    const color=layer?0xfff4c8:tint
    for(let i=0;i<=steps;i++){
      const u=i/steps,v=k*u
      const bend=steam?.14*Math.sin(tau*2*(v-k)):power?.16*Math.sin(i*3.83+seed):0
      const deflect=bend*pulse(u)
      const x=from.x+v*dx-dz/length*deflect
      const y=from.y+v*dy+pulse(v)*(steam?.29:.094)
      const z=from.z+v*dz+dx/length*deflect
      const w=size*(layer?.39:1)*(.55+.55*pulse(u))
      // 沿屏幕投影的法线加宽，竖向的闪电也不会收缩成一条像素。
      const h=.68*dy-.73*dz
      const m=w/(Math.hypot(dx,h)||1)
      brush.step(i===0,x,y,z,-h*m,dx*m*.68,-dx*m*.73,color,alpha*(layer?.96:.73))
    }
  }
}

function claws(brush,to,v,sign){
  for(let i=-1;i<=1;i++){
    for(let j=0;j<=12;j++){
      const u=j/12
      const x=to.x+sign*((u-.5)*.58+.09*pulse(u)+i*.095)
      const y=to.y+.35-.56*u
      const w=pulse(u)*.027
      brush.step(j===0,x,y,to.z+.20,w,w*.6,0,i?0xfc68da:0xffedef,v)
    }
  }
}

// 图案与轨迹共用一批顶点。局部纵轴朝屏幕上方，窄缝和表针不会在斜俯视下消失。
function line(brush,p,x,y,x2,y2,w,c,a){
  const k=w/Math.hypot(y2-y,x2-x)
  const u=(y-y2)*k,v=(x2-x)*k
  brush.step(true,p.x+x,p.y+y*.68,p.z-y*.73,u,v*.68,-v*.73,c,a)
  brush.step(false,p.x+x2,p.y+y2*.68,p.z-y2*.73,u,v*.68,-v*.73,c,a)
}

function sweep(brush,p,r,w,start,angle,c,a){
  const n=Math.ceil(Math.abs(angle)*4)
  for(let i=0;i<=n;i++){
    const v=start+i*angle/n
    const x=Math.cos(v),y=Math.sin(v)
    brush.step(i===0,p.x+r*x,p.y+r*y*.68,p.z-r*y*.73,w*x,w*y*.68,-w*y*.73,c,a)
  }
}

function symbol(brush,p,kind,u,direction){
  if(kind==='whole'){
    sweep(brush,p,.121,.12,0,tau,0xa8df35,1)
    sweep(brush,p,.235,.017,0,tau,0x076542,1)
    for(let i=-1;i<=1;i++){
      const x=.12*i,dy=.194-.03*Math.abs(i)
      line(brush,p,x,-dy,x+.025,0,.023,0x188039,1)
      line(brush,p,x+.025,0,x,dy,.023,0x188039,1)
    }
    line(brush,p,.035,.207,.09,.285,.018,0x169941,1)
    return
  }
  if(kind==='wave'){
    for(let j=0;j<3;j++){
      const r=.12+j*.09
      sweep(brush,p,r,.020-j*.002,direction-.93,1.86,j===1?0xfff4fa:0xff65cd,1-j*.12)
    }
  }else if(kind==='wind'){
    for(let j=0;j<2;j++){
      for(let i=0;i<=20;i++){
        const s=i/20,v=tau*(u*.64+s*.84+j*.5)
        const r=.24-.11*s
        brush.step(i===0,p.x+r*Math.cos(v),p.y+.18-.36*s,p.z+r*Math.sin(v),
          0,.048*pulse(s),0,j?0xbaffef:0x54ecae,.94)
      }
    }
  }else if(kind==='clock'){
    sweep(brush,p,.092,.092,0,tau,0x301651,.96)
    sweep(brush,p,.177,.022,0,tau,0xec98ff,1)
    line(brush,p,0,0,0,.11,.017,0xfff3a3,1)
    line(brush,p,0,0,.13*Math.cos(tau*u),.13*Math.sin(tau*u),.014,0xffffff,1)
  }else{
    const start=-2.78+(u-.5)*1.28
    sweep(brush,p,.10,.10,start,2.42,0xff2850,1)
    sweep(brush,p,.211,.014,start,2.42,0xffface,1)
    sweep(brush,p,.244,.023,start,2.42,0x32df73,1)
    for(let j=0;j<3;j++){
      const t=start+.51+.70*j,x=Math.cos(t),y=Math.sin(t)
      line(brush,p,.097*x,.097*y,.148*x,.148*y,.014,0x310d32,1)
    }
  }
}

function badge(brush,p,kind,u){
  const alpha=1-u*u
  const c=kind==='revive'?0xffd55d:0x78ffaf
  if(kind==='heal'||kind==='revive'){
    line(brush,p,-.112,0,.112,0,.036,c,alpha)
    line(brush,p,0,-.112,0,.112,.036,c,alpha)
    if(kind==='revive'){
      sweep(brush,p,.167,.012,0,tau,0xffffcd,alpha)
      for(let s=-1;s<=1;s+=2)line(brush,p,s*.12,.12,0,.22,.02,c,alpha)
    }
  }else if(kind==='shield'){
    line(brush,p,-.117,.105,.117,.105,.019,0x98faff,alpha)
    for(let s=-1;s<=1;s+=2){
      line(brush,p,s*.110,.116,s*.104,-.043,.019,0x74edff,alpha)
      line(brush,p,s*.110,-.025,0,-.128,.019,0x74edff,alpha)
    }
    line(brush,p,0,.074,0,-.07,.019,0xe8ffff,alpha)
  }else if(kind==='stun'){
    for(let j=0;j<5;j++){
      const v=j*tau/5+u*1.8
      line(brush,p,0,0,Math.cos(v)*.144,Math.sin(v)*.144,.026,0xffdf58,alpha)
    }
    sweep(brush,p,.18,.014,4*u,4,0xd89eff,alpha)
  }else if(kind==='energy'){
    line(brush,p,.02,.14,-.063,0,.035,0xffd03c,alpha)
    line(brush,p,-.085,0,.084,0,.027,0xfff297,alpha)
    line(brush,p,.057,0,-.035,-.13,.028,0xffd03c,alpha)
  }else{
    for(let s=-1;s<=1;s+=2){
      line(brush,p,s*.103,.025,0,.11,.025,0xff774d,alpha)
      line(brush,p,s*.103,-.097,0,-.012,.025,0xffe365,alpha)
    }
  }
}

export function throws(T,arena,root,cells){
  const brush=strokes(T,root,'fight-traces',4096,7)
  const props=ammunition(T,root)
  const from=new T.Vector3(),to=new T.Vector3(),tip=new T.Vector3(),tail=new T.Vector3()
  const touched=new Set()
  function startAt(uid,hand=false){
    const actor=arena.models.get(uid)
    if(hand&&actor.userData.id===0)actor.localToWorld(from.fromArray(actor.userData.ball))
    else{
      from.copy(actor.position)
      from.y+=actor.userData.height*.48
    }
    from.z+=.089
  }
  function arc(u,h,p){
    p.lerpVectors(from,to,u)
    p.y+=4*h*u*(1-u)
  }
  function trail(p,h,r,tint){
    arc(p,h,tip)
    arc(Math.max(0,p-.35),h,tail)
    brush.ray(tail,tip.x-tail.x,tip.y-tail.y,tip.z-tail.z,r,tint,.92)
  }
  // 两道渐细的球迹沿抛物线收束，长传也只保留球后约一格。
  function flightTrail(p,egg){
    const lift=egg?.71:.47,dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
    const span=Math.min(p,.33,1.12/(Math.hypot(dx,dy,dz)||1))
    for(let core=0;core<2;core++)for(let i=0;i<=10;i++){
      const u=i*.1,v=p-span*(1-u)
      arc(v,lift,tip)
      const sy=.68*(dy+4*lift*(1-2*v))-.73*dz
      const w=(core?.017:.06)*u/(Math.hypot(dx,sy)||1)
      brush.step(i===0,tip.x,tip.y,tip.z,-sy*w,.68*dx*w,-.73*dx*w,
        core?0xfff4ba:egg?0xffce65:0xff831f,u*(core?.98:.76))
    }
  }
  function basic(a,t){
    const u=ramp(t,a.release,a.impact)
    if(!u||u>=1)return
    startAt(a.uid,true)
    to.copy(cells[a.to])
    to.y=.38
    to.z+=.1
    const ranged=a.mode==='ranged'
    trail(u,ranged?.33:.066,ranged?.035:.052,band(a.side))
    if(!ranged)return
    if(a.id===0)props.launch(true,tip,u,.068)
    else props.orb(tip,.051,band(a.side))
  }
  function broadcast(a,ctx){
    const t=ctx.time,u=ramp(t,a.release,a.impact),fade=1-ramp(t,a.returnAt,a.finish)
    const orange=0xff8129
    const actor=arena.models.get(a.uid)
    if(actor?.visible){
      const h=actor.userData.height
      actor.localToWorld(from.set(0,.635*h,-.08*h))
    }else startAt(a.uid)
    to.copy(cells[a.fx[0].to])
    to.y=.57
    to.z+=.18
    for(let i=0;i<3;i++){
      const q=clamp(u*1.6-i*.3)
      tip.lerpVectors(from,to,q)
      sweep(brush,tip,.1+.12*q,.022,(a.side?Math.PI:0)-1.22,2.44,i===1?0xffdc53:orange,fade*(1-q))
    }
    if(u===1)brush.ring(cells[a.fx[0].to],.085,.16+1.36*ramp(t,a.impact,a.finish),.055,orange,fade)
  }
  function ability(a,t,live){
    const direction=a.side?-1:1
    touched.clear()
    let fruit=null,split=0,seeds=0
    for(let i=0;i<a.fx.length;i++){
      const e=a.fx[i],kind=e.type
      if(live&&a.type==='cast'&&a.moveId===32&&e.source===a.uid&&(kind==='clock'||kind==='energy'))continue
      if(a.popReturn&&e.source===a.uid&&['seed','heal','shield'].includes(kind))continue
      if(a.harvest&&e.source===a.uid&&['egg','seed','heal'].includes(kind))continue
      if(live&&a.type==='cast'&&a.moveId===36&&e.source===a.uid&&(kind==='egg'||kind==='heal'))continue
      if(live&&a.type==='cast'&&a.moveId===26&&kind==='ball'&&e.source===a.uid)continue
      if(a.rain&&kind==='egg'&&(e.source===a.uid||e.source===a.target))continue
      if(a.barrage&&kind==='bolt'&&e.source===a.uid)continue
      if(live&&a.grid&&(kind==='bolt'||kind==='energy'))continue
      if(live&&a.type==='cast'&&a.moveId===38&&e.source===a.uid&&(kind==='bolt'||kind==='energy'))continue
      if(live&&a.type==='cast'&&a.moveId===28&&kind==='bolt'&&e.source===a.uid)continue
      if(live&&a.type==='cast'&&(a.moveId===13||a.moveId===33)&&e.source===a.uid&&kind==='clock')continue
      if(live&&a.postpone&&kind==='clock')continue
      if(live&&a.fx[0].moveId===17&&e.source===a.uid&&(kind==='egg'||kind==='shield'))continue
      if(a.shadows?.some(p=>p.born===i||p.strike===i))continue
      if(a.electric&&(kind==='bolt'||kind==='energy'))continue
      if(a.boundary&&kind==='steam')continue
      if(a.catDance&&(kind==='egg'||kind==='shield'))continue
      if(a.upper&&kind==='burst'&&e.source===a.uid)continue
      if(a.eggBomb&&kind==='egg'&&e.source===a.uid)continue
      if(live&&a.type==='cast'&&a.moveId===35&&kind==='egg'&&e.source===a.uid)continue
      if(live&&a.type==='cast'&&a.moveId===27&&kind==='ball'&&e.source===a.uid)continue
      if(a.swordVolley&&kind==='ball'&&e.source===a.uid)continue
      if(live&&a.type==='cast'&&a.id===24&&a.moveId===24&&kind==='ball'&&e.source===a.uid)continue
      if(a.streetPass&&kind==='ball'&&(e.source===a.target||e.source===a.uid))continue
      if((a.gateBall||a.boxing)&&kind==='burst'&&e.source===a.target)continue
      if(a.pearCheer&&e.source===a.uid&&(kind==='heal'||kind==='cheer'))continue
      if(a.pear&&e.source===a.uid&&(kind==='burst'||kind==='shield'))continue
      if(a.fistPair&&(kind==='burst'||kind==='heal')&&(e.source===a.uid||e.source===a.target))continue
      if(a.trap&&(kind==='steam'||kind==='burst'))continue
      if((a.boost||a.kettle)&&e.source===a.uid&&(kind==='steam'||kind==='burst'))continue
      if((a.dragon||a.blast||a.pecks||a.takes?.length)&&kind==='burst'&&e.source===a.uid)continue
      if(a.sharedCharge&&(kind==='bolt'||kind==='shield'||kind==='energy'))continue
      if(a.whip&&kind==='bolt'&&e.source===a.uid)continue
      if(a.taiji==='taiSpring'&&(kind==='heal'||kind==='shield'))continue
      if(a.keepTake?.includes(e))continue
      if((a.peonies||a.pecks)&&kind==='heal'&&e.source===a.uid)continue
      if(a.moveId===30&&a.id===30&&kind==='shield'&&e.source===a.uid)continue
      if((a.ward||a.mechFusion)&&kind==='shield'&&e.source===a.uid)continue
      if(a.storm&&kind==='bolt'&&e.source===a.uid)continue
      if(a.snap&&kind==='bolt'&&(e.source===a.snap.horse||e.source===a.snap.singer))continue
      if(live&&a.type==='cast'&&a.moveId===39&&e.source===a.uid&&(kind==='grill'||kind==='energy'))continue
      if((a.night||a.chili)&&kind==='grill')continue
      if(live&&a.type==='cast'&&a.moveId===29&&kind==='wave'&&e.source===a.uid)continue
      if((a.rhyme||a.deck||a.grill)&&kind==='wave')continue
      if((a.concert||a.triple)&&kind==='wave'){
        const u=ramp(t,a.release,a.at[i])
        brush.ring(cells[e.to],.06,.48-.16*u,.032,0xf481ff,Math.sin(Math.PI*u))
        continue
      }
      if(a.popcorn&&(kind==='egg'||kind==='shield'||kind==='energy')){
        const u=ramp(t,a.release,a.at[i])
        brush.ring(cells[e.to],.06,.43-.14*u,.032,0xffc632,Math.sin(Math.PI*u))
        continue
      }
      if(a.penalty&&(kind==='egg'||kind==='stun')){
        const u=ramp(t,a.release,a.at[i])
        brush.ring(cells[e.to],.06,.52-.18*u,.034,kind==='egg'?0xffce32:0xff2741,Math.sin(Math.PI*u))
        continue
      }
      if(a.reinforce&&kind==='egg'){
        const u=ramp(t,a.release,a.at[i])
        brush.ring(cells[e.to],.06,.43-.13*u,.032,0x52deff,Math.sin(Math.PI*u))
        continue
      }
      if(a.royal&&(kind==='egg'||kind==='shield')){
        // 金蛋落地前用地面光圈标出空位，破壳时收拢到落点。
        if(kind==='egg'&&t<a.impact){
          const u=ramp(t,a.release,a.impact)
          brush.ring(cells[e.to],.06,.445-.23*u,.024+.024*u,0xffca27,Math.sin(Math.PI*u))
        }
        continue
      }
      if((a.counter||a.song)&&kind==='ball')continue
      if(a.ruling&&kind==='egg'){
        const u=ramp(t,a.release,a.at[i])
        const glow=Math.sin(Math.PI*u)
        brush.ring(cells[e.to],.045,.43-.22*u,.03+.026*u,e.target===a.ruling[0]?.target?0x54e4ff:0xffce54,glow)
        continue
      }
      if(a.hatchShot&&(kind==='ball'||kind==='egg'))continue
      if((a.shoulder||a.alley)&&kind==='ball')continue
      if(a.phone&&(kind==='wind'||kind==='burst'))continue
      if(live&&(a.market==='share'||a.market==='weigh')&&kind==='melon')continue
      if(live&&kind==='melon'){
        fruit=cells[e.to];split=a.at[i]
        if(a.market==='split'){
          const u=ramp(t,a.release,split),actor=arena.models.get(a.uid)
          if(actor&&u>0&&u<1)for(let j=0;j<2;j++)for(let k=0;k<=8;k++){
            const s=k/8,v=Math.max(0,u-(1-s)*.31)
            melonFlight(tip,actor,fruit,v,a.side)
            const w=(j?.01:.036)*s
            brush.step(k===0,tip.x,tip.y,tip.z,0,w,-w,j?0xffffad:0x83df36,s*.83)
          }
          continue
        }
      }
      if(live&&kind==='seed'){
        // 「你这瓜保熟吗」先砸瓜再向邻格甩籽；「丰收」则是由队长直接投喂。
        const start=fruit?split:a.release
        if(t<start||t>=a.at[i]||seeds>=4)continue
        if(fruit){from.copy(fruit);from.y=.37}
        else startAt(e.source)
        to.copy(cells[e.to])
        to.y=.29
        trail(ramp(t,start,a.at[i]),fruit?.19:.36,.032,fruit?0xecff78:0xffbd34)
        props.orb(tip,.061,fruit?0x38113d:0xffde33)
        seeds++
        continue
      }
      if((a.dash||a.filmCuts||a.cat)&&kind==='slash'&&e.source===a.uid)continue
      if(a.parting&&kind==='slash'&&(i===a.parting.first||i===a.parting.second))continue
      if(!flight.has(kind)&&!(live&&special.has(kind)))continue
      if(kind==='burst'&&a.moveId===40||kind==='egg'&&a.moveId===37)continue
      if(touched.has(e.to))continue
      if(live&&touched.size>=4)continue
      touched.add(e.to)
      const hit=a.at[i],age=t-hit
      if(age>.19)continue
      // 同一格的复读沿用第一道光迹，不让反复命中变成刺眼闪烁。
      const u=ramp(t,a.release,hit)
      const egg=kind==='egg',ball=kind==='ball'
      startAt(e.source,ball)
      to.copy(cells[e.to])
      to.y=egg?.095:.44
      to.z+=.13
      if(special.has(kind)){
        if(u>=1)continue
        const color=kind==='clock'?0xce78ff:kind==='wave'?0xf78ee4:0x77fba1
        trail(u,kind==='melon'?.36:.16,.039,color)
        symbol(brush,tip,kind==='melon'?'whole':kind,u,Math.atan2(.68*(to.y-from.y)-.73*(to.z-from.z),to.x-from.x))
      }else if(egg||ball){
        if(u>=1)continue
        flightTrail(u,egg)
        props.launch(ball,tip,u,ball?.123:.11)
      }else if(kind==='slash'){
        trail(u,.13,.088,0xef78fa)
        claws(brush,to,ramp(u,.35,1)*(1-ramp(age,0,.165)),direction)
      }else if(kind==='burst'){
        if(u>=1)continue
        trail(u,.21,.09,0xffb13a)
        props.orb(tip,.15,0xf43822)
        props.orb(tip,.078,0xff5625,-direction*.08,-.055,.089)
        props.orb(tip,.106,0xffbd3e,-direction*.122,.035,0)
      }else{
        const alpha=1-ramp(age,0,.165)
        zigzag(brush,from,to,u,alpha,kind,e.to)
        if(kind==='grill'&&u<1){
          for(let j=0;j<4;j++){
            arc(Math.max(0,u-j*.039),.07,tip)
            props.orb(tip,.062,j%2?0xed5923:0xffc020)
          }
        }
      }
    }
  }
  // 以受击者胸前为原点。用来球在屏幕里的方向展开，竖直来球也有宽度。
  function burst(e,age){
    const big=e.action.type!=='attack',end=big?.24:.14
    if(age<0||age>=end||e.type==='reflect'||e.action.dunk)return
    const p=cells[e.to],u=age/end
    if(e.type==='egg'||e.type==='shield'){
      brush.ring(p,.063,.22+.23*u,.038*(1-u),e.type==='egg'?0xffe663:0x63edff,1-u)
      return
    }
    const target=arena.models.get(e.target)
    const h=target?.visible?target.userData.height:1
    tip.copy(target?.visible?target.position:p)
    tip.y+=.43*h
    tip.z+=.115
    const origin=cells[e.from]??cells[e.action.from]
    const angle=origin&&origin!==p?Math.atan2((origin.z-p.z)*.73,p.x-origin.x):e.action.side?Math.PI:0
    const dx=Math.cos(angle),dy=Math.sin(angle)
    const fade=(1-u)*(1+.53*u)
    const k=Math.min(1.12,h)
    if(e.type==='miss'){
      // 贴着身侧擦过的两缕风，空心且没有命中火花。
      const side=dx>=0?1:-1
      for(let i=0;i<2;i++){
        const d=k*(.63*u-.27-.08*i),s=k*(.12+.066*i)*side
        const x=dx*d+dy*s,y=dy*d-dx*s
        tail.set(tip.x+x,tip.y+y*.68,tip.z-y*.73)
        const length=k*(.34-.125*i)
        brush.ray(tail,dx*length,dy*length*.68,-dy*length*.73,.019,i?0x61eddb:0xd1fffa,fade)
      }
      return
    }
    if(e.text==='挡'){
      const r=k*(.215+.06*u)
      sweep(brush,tip,r,.028,angle+2.17,1.94,0x9569ff,fade)
      sweep(brush,tip,r+.03,.013,angle+2.34,1.60,0xf4eeff,fade)
      return
    }
    if(!e.damage||!e.n)return
    const crit=e.type==='crit'
    const tint=crit?0xff6831:big?0xffb12a:band(e.action.side)
    const reach=k*(big?1.15:1)
    // 撞击点短亮，外沿碎光沿着冲量前进。收紧朝上的碎光，保留眼睛。
    if(crit){
      const a=angle+(dx>=0?.48:-.48),s=k*(.27-.07*u)
      const x=s*Math.cos(a),y=s*Math.sin(a)*.65
      line(brush,tip,-x,-y,x,y,.036,tint,fade)
      line(brush,tip,-x,-y,x,y,.014,0xffffcf,fade)
      line(brush,tip,-y*.71,x*.59,y*.71,-x*.59,.024,0xffe570,fade)
    }
    const count=big||crit?6:4
    for(let i=0;i<count;i++){
      const an=angle+fan[i],up=Math.sin(an)
      const x=Math.cos(an),y=up*(up>0?.57:.86)
      const force=reach*(i===0?1:i<3?.76:.54)
      const dist=force*(.051+.25*u),size=force*(.245-.11*u)
      tail.set(tip.x+x*dist,tip.y+.68*y*dist,tip.z-.73*y*dist)
      brush.ray(tail,x*size,y*size*.68,-y*size*.73,(i?.026:.041)*(1-.56*u),i%2?tint:0xfff4ba,fade)
    }
  }
  return function update(ctx){
    props.clear()
    brush.begin()
    const live=ctx.match.live
    if(!ctx.reduced&&(!live||ctx.time<ctx.duration)){
      for(const a of ctx.actions)if(a.type==='attack')basic(a,ctx.time)
      for(const a of activeCasts(ctx)){
        if(a.phone==='voice'&&ctx.time>=a.release){
          const light=ramp(ctx.time,a.release,a.impact)*(1-ramp(ctx.time,a.returnAt,a.finish))
          const beat=Math.sin(Math.PI*ramp(ctx.time,a.rise,a.impact))
          brush.ring(cells[a.from],.032,.49+.055*beat,.16,0xff7800,.31*light)
          brush.ring(cells[a.from],.038,.51+.055*beat,.018,0xffcc54,light)
        }
        if(a.dunk||ctx.time<a.release||live&&a.type==='twist')continue
        if(a.phone==='voice')broadcast(a,ctx)
        ability(a,ctx.time,live)
      }
      touched.clear()
      for(let i=ctx.events.length-1;i>=0;i--){
        const e=ctx.events[i]
        if(live&&e.action?.fx[0]?.moveId===17&&e.source===e.action.uid&&(e.type==='egg'||e.type==='shield'))continue
        if(live&&e.type==='stun'&&e.action?.type==='cast'&&e.action.moveId===33&&e.source===e.action.uid)continue
        if(e.type==='stun'&&e.action?.type==='cast'&&e.action.moveId===26&&e.source===e.action.uid)continue
        if(e.type==='stun'&&e.action?.dragon?.stun&&e.target===e.action.dragon.target)continue
        if((e.action?.gateBall||e.action?.tigerPass||e.action?.boost)&&e.type==='stun')continue
        if(e.action?.cat&&e.type==='egg')continue
        if(e.action?.electric&&!ctx.reduced&&(e.type==='bolt'||e.type==='energy'))continue
        if(live&&e.action?.type==='cast'&&e.action.moveId===35&&e.type==='egg'&&e.source===e.action.uid)continue
        if(e.action?.fistPair&&!ctx.reduced&&(e.type==='burst'||e.type==='heal')&&(e.source===e.action.uid||e.source===e.action.target))continue
        if(e.action?.trap&&!ctx.reduced&&e.type==='stun')continue
        if(e.action?.boundary&&!ctx.reduced&&(e.type==='steam'||e.type==='stun'))continue
        if(live&&!ctx.reduced&&e.action?.grid&&(e.type==='bolt'||e.type==='energy'))continue
        if(e.action?.catDance&&!ctx.reduced&&(e.type==='egg'||e.type==='shield'))continue
        if(e.action?.ruling?.[0]?.target===e.target&&e.type==='egg')continue
        if(e.action?.popReturn&&['seed','heal','shield'].includes(e.type))continue
        if(e.action?.harvest&&['egg','seed','heal'].includes(e.type))continue
        if(e.action?.popcorn&&['egg','shield','energy'].includes(e.type))continue
        if(e.action?.keepTake&&(e.type==='revive'||e.type==='heal'))continue
        if(live&&!ctx.reduced&&e.action?.type==='cast'&&e.action.moveId===38&&e.source===e.action.uid&&e.type==='energy')continue
        if(live&&!ctx.reduced&&e.action?.moveId===32&&e.source===e.action.uid&&e.type==='energy')continue
        if(!ctx.reduced&&e.action?.timeDuet&&e.type==='energy')continue
        if(!ctx.reduced&&e.action?.pearCheer&&e.source===e.action.uid&&['cheer','heal'].includes(e.type))continue
        if(!ctx.reduced&&e.action?.upper?.hit===e)continue
        if(!ctx.reduced&&e.action?.pear&&e.source===e.action.uid&&['shield','burst'].includes(e.type))continue
        if(!ctx.reduced&&e.action?.moveId===30&&e.action.id===30&&e.type==='shield')continue
        if(!ctx.reduced&&e.action?.moveId===22&&e.source===e.action.uid&&['revive','heal','shield'].includes(e.type))continue
        if((e.action?.peonies||e.action?.pecks||e.action?.taiji==='taiSpring')&&e.type==='heal')continue
        if(!ctx.reduced&&e.action?.sharedCharge&&['bolt','shield','energy'].includes(e.type))continue
        if((e.action?.tigerPass||e.action?.mechFusion||e.action?.royal||e.action?.ward||e.action?.taiji==='taiSpring')&&e.type==='shield')continue
        if(live&&!ctx.reduced&&e.action?.type==='cast'&&e.action.moveId===39&&e.source===e.action.uid&&(e.type==='grill'||e.type==='energy'))continue
        if((e.action?.night||e.action?.chili||live&&e.action?.type==='grill')&&e.type==='grill')continue
        if(touched.has(e.target))continue
        if(live&&touched.size>=5)break
        if(live&&support.has(e.type)&&!e.action.dunk){
          const u=(ctx.time-e.time)/.285
          if(u>=1||e.type==='energy'&&!e.n)continue
          const model=arena.models.get(e.target)
          if(!model?.visible)continue
          tip.copy(model.position)
          tip.x+=model.userData.side?.32:-.32
          tip.y+=.24+u*.29
          tip.z+=.16
          badge(brush,tip,e.type,u)
          touched.add(e.target)
          continue
        }
        if(!e.damage&&e.type!=='egg'&&e.type!=='shield'&&e.type!=='miss')continue
        touched.add(e.target)
        if(e.action?.trap&&(e.type==='steam'||e.type==='burst'))continue
        if(e.action?.kettle&&e.source===e.action.uid&&['stun','steam','burst'].includes(e.type))continue
        if(e.action?.boost&&(e.type==='steam'||e.type==='burst'))continue
        if(!(e.action?.blast||e.action?.pecks)||e.type!=='burst')burst(e,ctx.time-e.time)
      }
    }
    brush.end()
    props.finish()
  }
}
