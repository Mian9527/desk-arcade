import {weapon,weapons,armId,fists,punchReach} from '../weapons.mjs'
import {createWeaponModels} from './models.mjs'
import {sampleMotion} from './motion.mjs'

const ease=t=>t>=1?1:t<=0?0:t*t*(3-2*t)
const grips={
  11:[.205,.36],
  19:[.09,.435],31:[.173,.405],
  [armId.tuningFork]:[.207,.354]
}
const common=[.205,.422]

// 武器随立牌的实际持握点走，不能只看拍末格子。碰撞、走位和击退时也对准当前胸口。
export function createArms(T,arena){
  const assets=createWeaponModels(T)
  const pool=new Map(),active=[],moving=new Set()
  const halo=new T.RingGeometry(.72,1,32)
  const lightning=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const corona=new T.RingGeometry(.86,1,24)
  const edge=corona.attributes.position
  for(let i=0;i<edge.count;i++){
    const k=i%25%2===0?1.1:.8
    edge.setXYZ(i,k*edge.getX(i),k*edge.getY(i),0)
  }
  const shard=new T.OctahedronGeometry(1)
  const bar=new T.BoxGeometry(1,1,1)
  const colors=new Map()
  function accents(w){
    if(!colors.has(w.color))colors.set(w.color,new T.MeshBasicMaterial({
      color:w.color,transparent:true,opacity:.84,depthWrite:false,side:T.DoubleSide
    }))
    const group=new T.Group(),paint=colors.get(w.color)
    function add(geo,name){
      const part=new T.Mesh(geo,paint)
      part.name=name
      group.add(part)
    }
    add(w.shape==='thunderFists'?corona:halo,'attack-glow')
    for(let i=0;i<8;i++)add(shard,w.id===1?'attack-shell':'attack-spark')
    if(w.shape==='mic'){
      for(let i=0;i<5;i++)add(bar,'attack-meter')
      for(let i=0;i<3;i++){
        const note=assets.get(weapons[armId.bottle],true)
        note.name='attack-note'
        group.add(note)
      }
    }
    if(w.shape==='thunderFists'){
      add(corona,'attack-glow')
      for(const _ of fists){
        const arc=assets.get(w)
        arc.material=lightning
        arc.name='attack-arc'
        group.add(arc)
      }
    }else if(w.melee)add(halo,'attack-arc')
    return group
  }
  const hand=new T.Vector3(),end=new T.Vector3(),direction=new T.Quaternion()
  const yaw=new T.Vector3(0,1,0),directionVector=new T.Vector3()
  function binFor(w,projectile){
    const id=w.id*2+Number(projectile)
    if(!pool.has(id))pool.set(id,{items:[],used:0})
    const bin=pool.get(id)
    if(bin.used===bin.items.length){
      const accent=w.origin&&!projectile
      const mesh=accent?accents(w):assets.get(w,projectile)
      mesh.name=accent?'print-effects':projectile?'attack-shot':'attack-hand'
      if(projectile&&w.shape==='mic'){
        mesh.material=colors.get(w.color)
      }
      mesh.visible=false
      bin.items.push(mesh)
      arena.scene.add(mesh)
    }
    return bin
  }
  // 每个立牌持有独立的投射物，出手、飞行和回位使用同一个模型。
  const held=new WeakMap()
  function prepare(unit,model){
    const w=weapon(unit)
    binFor(w,false)
    if(w.shape==='basketball'||w.shape==='scepter'||w.shape==='phone'){
      const mesh=assets.get(w,true)
      mesh.scale.setScalar(w.shape==='basketball'?.43:w.shape==='phone'?.34:.255)
      model.add(mesh)
      held.set(model,{mesh,w})
    }else if(w.shot)binFor(w,true)
  }
  function acquire(w,projectile){
    const bin=binFor(w,projectile)
    const mesh=bin.items[bin.used++]
    if(mesh.isGroup)active.push(...mesh.children)
    else active.push(mesh)
    mesh.visible=true
    return mesh
  }

  function grip(model,w,side){
    const [x,y]=grips[w.id]??common
    const h=model.userData.height
    if(w.shape==='basketball')hand.fromArray(model.userData.ball)
    else if(w.shape==='scepter'||w.shape==='phone')hand.copy(held.get(model).mesh.position)
    else if(w.origin)hand.set(w.origin[0]*h,w.origin[1]*h,.06-.16*w.origin[1]*h)
    else hand.set(side*x*h,y*h,w.id===armId.tuningFork?.047:.102)
    hand.applyMatrix4(model.matrixWorld)
  }
  function idle(unit,model){
    const w=weapon(unit)
    if(w.origin)return
    const side=unit.side?-1:1
    const mesh=acquire(w,false)
    grip(model,w,side)
    mesh.position.copy(hand)
    mesh.rotation.set(-.28,0,.36*side)
    const k=.48*.58*Math.min(1.15,model.userData.height)*model.scale.x
    mesh.scale.set(side*k,k,k)
  }

  function pose(a,ctx,preview){
    const model=arena.models.get(a.uid),unit=ctx.units.get(a.uid)
    if(!model?.visible||!unit?.hp)return
    const w=weapon(unit)
    const {time}=ctx
    // 逐段归一化，避免高密度出招时毫秒取整让投射物早于扣血消失。
    const t=time<=a.impact?.6*(time-a.start)/(a.impact-a.start):
      .6+.4*(time-a.impact)/(a.finish-a.impact)
    const p=ctx.reduced||t<0||t>=1?0:t
    const small=w.origin?0:.58
    const appear=preview&&!w.origin?1:ctx.reduced?.84:
      small+(1-small)*ease(p/.09)*ease((1-p)/.12)
    if(!appear)return
    const target=arena.models.get(a.target)
    if(target?.visible){
      end.copy(target.position)
      end.y+=target.userData.height*.43
    }else{
      end.copy(arena.point(a.to))
      end.y=.43
    }
    end.z+=.10
    const side=Math.sign(a.to%8-a.from%8)||(unit.side?-1:1)
    const h=model.userData.height
    grip(model,w,side)
    const dx=end.x-hand.x,dz=end.z-hand.z
    const distance=Math.hypot(dx,dz)||.001
    const first=a.fx[0]
    const flag=first?.type==='miss'?'dodge':first?.text==='挡'?'block':first?.type==='crit'?'crit':'hit'
    const size=Math.min(1.15,h)*model.scale.x
    const frame=sampleMotion(w,p,distance,flag,side,size)
    if(w.origin){
      if(ctx.reduced||!p)return
      const ball=w.shape==='basketball'
      if(held.has(model)){
        const {mesh}=held.get(model)
        mesh.visible=p<=.6||p>=.93
        if(frame.shot){
          const q=frame.shot.progress
          mesh.name='attack-shot'
          mesh.position.lerpVectors(hand,end,q)
          mesh.position.y+=frame.shot.y
          mesh.position.z+=frame.shot.z+(ball?.18:.11)*Math.sin(Math.PI*q)
          model.worldToLocal(mesh.position)
          mesh.rotation.z+=side*(ball?frame.shot.rz:Math.PI*2*q)
          active.push(mesh)
        }
      }
      const parts=acquire(w,false).children
      const r=(p-.6)/.4
      const glow=parts[0]
      glow.visible=!ball&&r<0&&!frame.shot
      glow.position.copy(hand)
      glow.scale.setScalar(size*(ball?.165:.06+.045*ease(p/.22)))
      for(let i=0;i<8;i++){
        const part=parts[i+1]
        part.visible=r>=0&&flag!=='dodge'
        if(!part.visible)continue
        const theta=i*Math.PI/4+.25, radius=size*(.07+.32*r)
        part.position.copy(end)
        part.position.x+=radius*Math.cos(theta)
        part.position.y+=radius*Math.sin(theta)+size*(.16*r-.34*r*r)
        part.position.z+=.08
        part.rotation.set(theta,r*5,theta+r*4)
        part.scale.set(.035,.073,.026).multiplyScalar(size*(1-r))
      }
      if(w.shape==='mic'){
        for(let i=0;i<5;i++){
          const meter=parts[9+i]
          meter.visible=p<.55
          meter.position.set((i-2)*.035*h,.734*h,-.16*.734*h+.07).applyMatrix4(model.matrixWorld)
          meter.scale.set(.021,.02+.052*Math.sin(27*p+i)**2,.01).multiplyScalar(size)
        }
        for(let i=0;i<3;i++){
          const note=parts[14+i]
          note.visible=r>=0&&flag!=='dodge'
          note.position.copy(end)
          note.position.x+=(i-1)*(.095+.26*r)*size
          note.position.y+=(.08+(.55-.16*Math.abs(i-1))*r)*size
          note.position.z+=.12
          note.rotation.z=(i-1)*(.28+r)
          note.scale.setScalar(.24*size*(1-r*r))
        }
      }
      if(w.shape==='thunderFists'){
        for(const [i,[x,y]] of fists.entries()){
          const charge=parts[i?9:0],arc=parts[10+i],reach=punchReach(i,p)
          charge.visible=p<.68
          charge.position.set(x*h,y*h,.044-.16*y*h).applyMatrix4(model.matrixWorld)
          charge.rotation.z=(i?-1:1)*p*5
          charge.scale.setScalar(size*(.088+.012*Math.sin(53*p+3*i)+.024*reach)*ease((.68-p)/.13))
          arc.visible=p<.704
          arc.position.copy(charge.position)
          const delta=directionVector.subVectors(end,arc.position)
          delta.y+=i?.074:.19
          if(flag==='dodge')delta.z+=.34
          const length=delta.length()
          const along=Math.atan2(delta.y,Math.hypot(delta.x,delta.z))
          const yaw=-Math.atan2(delta.z*side,delta.x*side)
          arc.rotation.set(0,yaw,side*along+(i?1:-1)*(.86+.23*Math.sin(44*p))*(1-reach),'YXZ')
          const width=size*(.34+.29*reach)*ease((.704-p)/.1)
          arc.scale.set(side*(.115*size*(1-reach)+length*reach),i?-width:width,width)
        }
      }else if(w.melee){
        const arc=parts.at(-1),q=ease((p-.31)/.29)
        arc.visible=p>.31&&p<.6
        arc.position.lerpVectors(hand,end,q)
        arc.position.y+=Math.sin(q*Math.PI)*(w.shape==='glove'?-.14:w.shape==='beak'?0:.1)
        if(flag==='dodge')arc.position.z+=.34*q
        arc.scale.set(.09,.17,.09).multiplyScalar(size*(.6+q))
        arc.rotation.z=side*(1-q)
      }
    }
    function place(part,shot){
      if(!part||part.scale<=0)return
      const mesh=acquire(w,shot)
      const {x,y,z,rx,ry,rz,scale}=part
      // 竖向出手从侧面持握，发力时再转向目标，避免蓄力时长柄穿过立牌。
      const turn=p/(w.melee?.4:.18)
      const follow=shot?1:ease(turn)*ease((1-p)/.34)
      const angle=-Math.atan2(dz*side,dx*side)*follow
      direction.setFromAxisAngle(yaw,angle)
      mesh.position.set(side*x,y,z).applyQuaternion(direction).add(hand)
      if(shot){
        mesh.position.y+=(end.y-hand.y)*part.progress
      }
      const k=.48*size*scale*appear
      mesh.position.y=Math.max(shot?.32*k+.055:.14,mesh.position.y)
      mesh.scale.set(side*k*(part.stretch??1),k,k)
      mesh.rotation.set(rx,side*ry,side*rz)
      mesh.quaternion.premultiply(direction)
    }
    if(!w.origin)place(frame.hand,false)
    if(!ctx.reduced&&!held.has(model))place(frame.shot,true)
  }

  function update(ctx){
    for(const mesh of active)mesh.visible=false
    active.length=0
    moving.clear()
    for(const [uid,model] of arena.models){
      const item=held.get(model)
      if(!item)continue
      const {mesh,w}=item
      const ball=w.shape==='basketball'
      mesh.visible=!ball||ctx.reduced||!ctx.focus?.dunk||ctx.focus.uid!==uid
      mesh.name=ball?'held-ball':w.shape==='phone'?'held-phone':'held-egg'
      if(ball){
        mesh.position.fromArray(model.userData.ball)
        mesh.rotation.set(-.32,.24,.55)
      }else{
        const h=model.userData.height
        mesh.position.set(w.origin[0]*h,w.origin[1]*h,-.16*w.origin[1]*h+.022)
        mesh.rotation.set(-.17,0,0)
        if(w.shape==='phone'){
          const a=ctx.focus
          const lift=!ctx.reduced&&a?.phone&&a.uid===uid?
            ease((ctx.time-a.start)/(a.peak-a.start))*ease((a.finish-ctx.time)/(a.finish-a.returnAt)):0
          mesh.position.y+=lift*.24*h
          mesh.position.z+=.038
          mesh.rotation.z=-.22+lift*(.21+.09*Math.sin(48*ctx.time))
        }
      }
    }
    for(const bin of pool.values())bin.used=0
    const preview=!!ctx.frame.after.demoAttack
    for(const a of preview?ctx.sheet.actions:ctx.actions){
      if(a.type==='attack'){
        moving.add(a.uid)
        pose(a,ctx,preview)
      }
    }
    if(!preview&&!ctx.focus&&ctx.phase==='battle'){
      for(const [uid,model] of arena.models){
        const u=ctx.units.get(uid)
        if(model.visible&&u?.hp&&!moving.has(uid))idle(u,model)
      }
    }
  }
  function dispose(){
    for(const bin of pool.values())for(const mesh of bin.items)mesh.removeFromParent()
    active.length=0
    pool.clear()
    halo.dispose()
    corona.dispose()
    lightning.dispose()
    shard.dispose()
    bar.dispose()
    for(const material of colors.values())material.dispose()
    assets.dispose()
  }
  return {prepare,update,dispose,active}
}
