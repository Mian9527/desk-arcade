import {letterPose} from '../weapons.mjs'
import {weapon,weapons,armId,fists,punchReach,pinch,wingFlight,sleeveDance} from '../weapons.mjs'
import {createWeaponModels} from './models.mjs'
import {sampleMotion} from './motion.mjs'
import {gesture} from '../attack-art.mjs'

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
    if(w.shot==='pip'){
      for(let i=0;i<2;i++)add(bar,'attack-streak')
    }
    if(w.shape==='bottle'){
      for(let i=0;i<2;i++)add(halo,'attack-ear')
      for(let i=0;i<5;i++)add(halo,'attack-bubble')
      add(halo,'attack-shot')
    }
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
    }else if(w.melee){
      if(w.shape==='duang')for(let i=0;i<3;i++)add(bar,'attack-streak')
      if(w.id<20&&!['eggshell','bamboo','claw','comb','drill'].includes(w.shape))add(halo,'attack-arc')
    }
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
      if(projectile&&w.shot==='roar')mesh.material=lightning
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
  const facing=new T.Quaternion()
  function foldLetter(mesh,progress){
    for(const [i,leaf] of mesh.children.entries()){
      const open=ease((progress-.08-i*.23)/.54)
      leaf.visible=open>0
      leaf.rotation.x=(i?1:-1)*(1-open)*Math.PI*.5
    }
  }
  const claws=new WeakMap(),clawAssets=new Set()
  let jaws
  function mountClaws(model,images){
    if(!jaws){
      const plane=new T.PlaneGeometry(1,1),shell=new T.SphereGeometry(1,24,16)
      // 甲节两端是暗色接缝，背侧保留和原画一致的红白高光。
      const vertex=shell.attributes.position,tones=[]
      for(let j=0;j<vertex.count;j++){
        const y=vertex.getY(j),z=vertex.getZ(j)
        const tint=Math.abs(z)>.77||y<-.76?0x370f24:y<-.2?0x9c102a:
          y>.53&&y<.73?0xffc584:y>.28?0xff5137:0xe8202e
        tones.push(...new T.Color(tint).toArray())
      }
      shell.setAttribute('color',new T.Float32BufferAttribute(tones,3))
      const coral=new T.MeshBasicMaterial({vertexColors:true})
      clawAssets.add(plane);clawAssets.add(shell);clawAssets.add(coral)
      jaws=[0,1].map(i=>{
        const hand=new T.Group()
        for(let j=0;j<2;j++){
          const layer=images?.[i][j]
          const map=layer?new T.CanvasTexture(layer):null
          if(map){map.colorSpace=T.SRGBColorSpace;clawAssets.add(map)}
          const paint=new T.MeshBasicMaterial({map,alphaTest:.32,side:T.DoubleSide})
          clawAssets.add(paint)
          const jaw=new T.Mesh(plane,paint)
          jaw.name='claw-jaw'
          jaw.position.z=.002*j
          hand.add(jaw)
        }
        return {hand,link:new T.Mesh(shell,coral)}
      })
    }
    claws.set(model,jaws.map(({hand,link},i)=>{
      const palm=hand.clone(),links=Array.from({length:4},()=>link.clone())
      const root=new T.Vector3(i?.19:-.19,.569,-.056).multiplyScalar(model.userData.height)
      model.add(...links,palm)
      return {root,palm,links}
    }))
    moveClaws(model,0)
  }
  function moveClaws(model,t,side=1,miss=false){
    const h=model.userData.height
    for(const [i,{root,palm,links}] of claws.get(model).entries()){
      const {reach,open,snap}=pinch(i,t),s=i?-1:1
      palm.position.copy(root)
      palm.rotation.set(-.17,0,0)
      if(reach){
        const contact=end.clone()
        contact.x-=side*h*(miss?.55:.23)
        contact.y+=h*(miss?.47:i?.085:.205)
        contact.lerp(arena.camera.position,.036)
        palm.position.lerp(model.worldToLocal(contact),reach)
        palm.position.y+=.08*h*Math.sin(reach*Math.PI)
        palm.position.z+=.14*h*Math.sin(reach*Math.PI)
        model.getWorldQuaternion(facing).invert().multiply(arena.camera.quaternion)
        palm.quaternion.slerp(facing,reach)
        palm.rotateZ((s===side?.81:2.33)*side*ease(reach*1.45))
      }
      palm.scale.setScalar(h*.414*(1+.39*reach+.08*snap))
      palm.children[0].rotation.z=-s*(.28*open-.062*snap)
      palm.children[1].rotation.z=s*(.56*open-.095*snap)
      const wrist=palm.position.clone().lerp(root,.065)
      wrist.z-=.103*h*reach
      const joint=u=>{
        const v=root.clone().lerp(wrist,u)
        v.y-=.125*h*reach*Math.sin(Math.PI*u)
        return v
      }
      for(const [j,link] of links.entries()){
        link.visible=reach>.055
        if(!link.visible)continue
        const a=joint(j/4),b=joint((j+1)/4)
        link.position.lerpVectors(a,b,.5)
        link.scale.set(.055*h,.056*h,a.distanceTo(b)*.61+.008*h)
        link.lookAt(model.localToWorld(b))
      }
    }
  }
  let wig,pods,silk
  const dancers=new WeakMap()
  function dress(model,images){
    if(!silk)silk=[0,1].map(i=>{
      const map=images?.[i]?new T.CanvasTexture(images[i]):null
      if(map){map.colorSpace=T.SRGBColorSpace;clawAssets.add(map)}
      const material=new T.MeshBasicMaterial({map,alphaTest:.35,side:T.DoubleSide})
      const plane=new T.PlaneGeometry(279/444,434/444).translate(.5/444,-12/444,0)
      clawAssets.add(material);clawAssets.add(plane)
      const mesh=new T.Mesh(plane,material)
      mesh.name='dance-sleeve-'+i
      return mesh
    })
    const h=model.userData.height
    const pair=silk.map(s=>{
      const mesh=s.clone()
      mesh.position.set(-.5/444,.54,-.064).multiplyScalar(h)
      mesh.scale.setScalar(h);mesh.rotation.x=-.17
      model.add(mesh)
      return mesh
    })
    dancers.set(model,pair)
  }
  const wings=new WeakMap()
  function dock(model,images){
    if(!pods)pods=[0,1].map(i=>{
      const map=images?.[i]?new T.CanvasTexture(images[i]):null
      if(map){map.colorSpace=T.SRGBColorSpace;clawAssets.add(map)}
      const material=new T.MeshBasicMaterial({map,alphaTest:.3,side:T.DoubleSide})
      const plane=new T.PlaneGeometry(96/436,160/436).translate(0,-56/436,0)
      clawAssets.add(material);clawAssets.add(plane)
      const mesh=new T.Mesh(plane,material)
      mesh.name='wing-pod-'+i
      return mesh
    })
    const pair=pods.map(mesh=>mesh.clone())
    model.add(...pair)
    wings.set(model,pair)
    deploy(model,0,0)
  }
  function deploy(model,q,rest){
    const {lift,recoil}=wingFlight(q,rest),h=model.userData.height
    for(const [i,pod] of wings.get(model).entries()){
      const s=i?1:-1
      pod.position.set(s*(.323+.135*Math.sin(Math.PI*lift)),.535+lift*(i?.31:.48),-.066+.22*lift).multiplyScalar(h)
      pod.rotation.set(-.17,0,0)
      pod.scale.setScalar(h)
      if(!lift)continue
      const origin=model.localToWorld(pod.position.clone())
      const aim=end.clone().sub(origin).applyQuaternion(facing.copy(arena.camera.quaternion).invert())
      const angle=Math.atan2(aim.y,aim.x)-Math.PI/2-s*.27
      model.getWorldQuaternion(facing).invert().multiply(arena.camera.quaternion)
      pod.quaternion.slerp(facing,lift)
      pod.rotateZ(Math.atan2(Math.sin(angle),Math.cos(angle))*lift)
      if(recoil)pod.position.copy(model.worldToLocal(origin.addScaledVector(end.clone().sub(origin).normalize(),-.065*h*recoil)))
    }
  }
  function prepare(unit,model,image){
    const w=weapon(unit)
    binFor(w,false)
    model.userData.strike=w
    if(w.id>=20)model.userData.gesture=gesture
    if(w.shape==='pan'){
      const print=model.getObjectByName('uv-print'),mat=print.material
      const empty=image?.emptyBox?new T.CanvasTexture(image.emptyBox):mat.map
      if(image?.emptyBox){
        empty.premultiplyAlpha=true;empty.anisotropy=4;empty.needsUpdate=true
        clawAssets.add(empty)
      }
      model.userData.meal={visible:true}
      model.userData.egg=image?.egg
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=model.userData.meal.visible?mat.map:empty
        mat.uniformsNeedUpdate=true
      }
    }
    if(unit.id===17)dock(model,image?.pods)
    if(unit.id===19)dress(model,image?.sleeves)
    if(w.shape==='claw')mountClaws(model,image?.jaws)
    if(w.shape==='comb'){
      if(!wig){
        const map=image?.wig?new T.CanvasTexture(image.wig):null
        if(map){map.colorSpace=T.SRGBColorSpace;clawAssets.add(map)}
        const hair=new T.MeshBasicMaterial({map,alphaTest:.28,side:T.DoubleSide})
        const plane=new T.PlaneGeometry(.508,.259)
        clawAssets.add(hair);clawAssets.add(plane)
        wig=new T.Mesh(plane,hair)
      }
      const mesh=wig.clone()
      model.add(mesh)
      held.set(model,{mesh,w})
      return
    }
    if(w.shape==='basketball'||w.shape==='hoop'||w.shape==='scepter'||w.shape==='phone'||w.shot==='mail'){
      const mesh=assets.get(w,true)
      if(w.shot==='mail')for(const sign of [1,-1]){
        const leaf=assets.get(w,true,sign)
        leaf.position.y=sign*.222
        mesh.add(leaf)
      }
      mesh.scale.setScalar(w.shape==='basketball'?.43:w.shape==='hoop'?.39*model.userData.height:w.shape==='phone'?.34:.255)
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
    else if(held.has(model))hand.copy(held.get(model).mesh.position)
    else if(w.origin)hand.set(w.origin[0]*h,w.origin[1]*h,(w.shot==='pip'||w.shot==='roar'?0:.06)-.16*w.origin[1]*h)
    else hand.set(side*x*h,y*h,w.id===armId.tuningFork?.047:.102)
    hand.applyMatrix4(model.matrixWorld)
    // 沿视线移到立牌前方，嘴型和瓜籽在画面中仍共用起点。
    if(w.shot==='pip'||w.shot==='roar')hand.lerp(arena.camera.position,.011)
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
      if(w.shot==='mail'||w.shape==='comb'){
        const y=target.userData.height*(w.shape==='comb'?.87:.745)
        target.localToWorld(end.set(0,y,-.16*y))
        end.lerp(arena.camera.position,.018)
      }else end.y+=target.userData.height*.43
    }else{
      end.copy(arena.point(a.to))
      end.y=.43
    }
    if(w.shot!=='mail'&&w.shape!=='comb')end.z+=.10
    const side=Math.sign(a.to%8-a.from%8)||(unit.side?-1:1)
    const h=model.userData.height
    grip(model,w,side)
    const dx=end.x-hand.x,dz=end.z-hand.z
    const distance=Math.hypot(dx,dz)||.001
    const first=a.fx[0]
    const flag=first?.type==='miss'?'dodge':first?.text==='挡'?'block':first?.type==='crit'?'crit':'hit'
    const size=Math.min(1.15,h)*model.scale.x
    const frame=sampleMotion(w,p,distance,flag,side,size)
    if(w.shape==='pan'){
      model.userData.meal.visible=!p||p>=.868
      return
    }
    if(w.origin){
      if(ctx.reduced||!p)return
      const ball=w.shape==='basketball'
      if(held.has(model)){
        const {mesh}=held.get(model)
        mesh.visible=p<=.6||p>=.93
        if(w.shape==='comb'){
          mesh.visible=true
          if(p>.16&&p<.97){
            const q=ease((p-.16)/.44),back=ease((p-.68)/.29),travel=q-back
            const lift=Math.sin(Math.PI*travel)
            mesh.name='attack-wig'
            mesh.position.lerpVectors(hand,end,travel)
            mesh.position.y+=h*(back?.31:.18)*lift+(flag==='dodge'?.48*travel:0)
            mesh.position.z+=.12*lift
            model.worldToLocal(mesh.position)
            model.getWorldQuaternion(facing).invert().multiply(arena.camera.quaternion)
            mesh.quaternion.slerp(facing,travel)
            mesh.rotateZ(-side*(q+back)*2*Math.PI)
            mesh.scale.setScalar(h*(1+.13*lift))
            active.push(mesh)
          }
        }else if(w.shot==='mail'&&p<.23){
          mesh.rotation.z+=letterPose(p/.6).wrist
        }else if(w.shot==='mail'&&(frame.shot||p>.6&&p<.872&&flag!=='dodge')){
          const q=frame.shot?.progress??1,arc=Math.sin(Math.PI*q)
          const {drop,stamp}=letterPose(1,Math.max(0,(p-.6)/.4))
          const height=target?.userData.height??h
          mesh.visible=true
          mesh.name='attack-shot'
          mesh.position.lerpVectors(hand,end,q)
          mesh.position.x+=side*.08*height*drop
          mesh.position.y+=.17*arc+height*(flag==='dodge'?.54*q:-.65*drop)
          mesh.position.z+=(frame.shot?.z??0)+.12*height*drop
          model.worldToLocal(mesh.position)
          mesh.rotation.z-=.18
          model.getWorldQuaternion(facing).invert().multiply(arena.camera.quaternion)
          mesh.quaternion.slerp(facing,ease(q*2))
          mesh.rotateZ(side*(.24*arc-.11*q-.42*drop))
          const size=.27*h+(.424*height-.27*h)*ease(q)
          mesh.scale.setScalar(size*(1+.18*stamp)*(1-ease((drop-.66)/.34)))
          foldLetter(mesh,q)
          active.push(mesh)
        }else if(frame.shot){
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
      if(w.shape==='bottle'){
        for(let i=0;i<7;i++){
          const dot=parts[9+i],ear=i<2,u=(p*2.7+i*.21)%1
          dot.visible=p<.6
          const y=ear?.67:.57+.26*u
          dot.position.set((ear?(i?1:-1)*.226:.08*Math.sin(i*11+u*3))*h,y*h,.046-.16*y*h).applyMatrix4(model.matrixWorld)
          const radius=size*(ear?.066+.022*Math.sin(24*p)**2:.012+.012*(1-u))
          dot.scale.set(radius,ear?radius*1.48:radius,radius)
        }
        const ring=parts[16],q=Math.max(0,Math.min(1,(p-.2)/.4))
        ring.visible=p>.2&&p<.6
        ring.position.set(0,.57*h,-.16*.57*h).applyMatrix4(model.matrixWorld)
        end.y+=(target?.userData.height??1)*.26
        end.z-=.2
        ring.position.lerp(end,q)
        ring.scale.setScalar(size*(.027+.05*q))
      }
      const glow=parts[0]
      if(w.shape==='duang'){
        model.userData.swing=ease((p-.29)/.30)*ease((.86-p)/.26)
        model.userData.bounce=Math.sin(40*(p-.6))*ease((p-.5)/.1)*ease((1-p)/.4)
      }
      if(w.shot==='roar'){
        model.userData.hornLight=ease(p/.19)*ease((.82-p)/.37)
        model.userData.vibrato=Math.sin(65*p)*ease((p-.14)/.13)*ease((.78-p)/.2)
      }
      if(w.shot==='pip'){
        for(let i=0;i<2;i++){
          const streak=parts[9+i],q=frame.shot?.progress??0
          streak.visible=q>.06&&q<1
          if(!streak.visible)continue
          const span=Math.min(.38,distance*q*.68)
          streak.position.lerpVectors(hand,end,q-span*.5/distance)
          streak.position.y+=frame.shot.y+(i?.043:-.038)*size
          streak.rotation.set(0,-Math.atan2(dz,dx),Math.atan2(end.y-hand.y,distance),'YXZ')
          streak.scale.set(span*(i?.64:1),.012*size,.009*size)
        }
      }
      if(w.shape==='claw')moveClaws(model,p<=.6?p/.6:1+(p-.6)*1.25,side,flag==='dodge')
      if(w.shape==='drill')deploy(model,Math.min(1,p/.6),Math.max(0,r))
      if(w.shape==='silk'){
        const {angle}=sleeveDance(p/.6)
        dancers.get(model).forEach((m,i)=>m.rotation.z=(i?1:-1)*angle)
      }
      glow.visible=!ball&&!['bamboo','claw','comb','sword','silk'].includes(w.shape)&&r<0&&!frame.shot&&(w.id<20||!w.melee||p<.28)
      glow.position.copy(hand)
      glow.scale.setScalar(size*(w.shape==='drill'?.04+.025*ease(p/.22):w.shot==='pip'?.035:ball?.165:.06+.045*ease(p/.22)))
      if(w.shape==='eggshell'){
        glow.position.lerp(arena.camera.position,.008)
        glow.scale.set(.148,.039,.06).multiplyScalar(size)
        glow.rotation.z=model.rotation.z
        // 从目标近侧的接触点迸出，回弹时火花留在原地。
        if(target?.visible&&r>=0){
          const from=arena.point(a.from),to=arena.point(a.to)
          const normal=directionVector.subVectors(from,to).normalize()
          end.copy(target.position).addScaledVector(normal,target.userData.radius*.77)
          end.y+=h*.79
          end.lerp(arena.camera.position,.025)
        }
      }
      for(let i=0;i<8;i++){
        const part=parts[i+1]
        part.visible=r>=0&&flag!=='dodge'&&w.shape!=='silk'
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
      }else if(w.melee&&w.id<20&&!['eggshell','bamboo','claw','comb','drill'].includes(w.shape)){
        const arc=parts.at(-1),q=ease((p-.31)/.29)
        arc.visible=p>.31&&p<.6
        arc.position.lerpVectors(hand,end,q)
        arc.position.y+=Math.sin(q*Math.PI)*(w.shape==='glove'?-.14:w.shape==='beak'?0:.1)
        if(flag==='dodge')arc.position.z+=.34*q
        arc.scale.set(.09,.17,.09).multiplyScalar(size*(.6+q))
        arc.rotation.z=side*(1-q)
        if(w.shape==='duang'){
          const move=directionVector.subVectors(end,hand)
          if(flag==='dodge')move.z+=.34
          const length=move.length()
          const along=Math.atan2(move.y,Math.hypot(move.x,move.z))
          for(let i=0;i<3;i++){
            const streak=parts[9+i]
            streak.visible=p>.31&&p<.64
            const span=(i===1?.74:.48)*q*ease((.64-p)/.1)
            streak.position.copy(hand).addScaledVector(move,q-span*.5)
            streak.position.y+=(i-1)*.047*size
            streak.position.z+=.09
            streak.rotation.set(0,-Math.atan2(move.z,move.x),along,'YXZ')
            streak.scale.set(length*span,(i===1?.025:.011)*size,.01)
          }
        }
      }
    }
    function place(part,shot){
      if(!part||part.scale<=0)return
      const mesh=acquire(w,shot)
      if(shot&&w.id>=20)model.userData.flight=mesh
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
      if(shot&&(w.shot==='roar'||w.id>=9&&w.shot!=='orbit')){
        // 敌我两侧和纵向攻击都保持谱面朝向镜头。
        mesh.scale.setScalar(k)
        mesh.quaternion.copy(arena.camera.quaternion)
        mesh.rotateZ(w.shot==='roar'||w.shot==='pinkNote'?.12*Math.sin(part.progress*Math.PI*2):Math.atan2(end.y-hand.y,Math.abs(dx)+.36)*side+side*rz)
        if(w.id>=9&&side<0&&!['pinkNote','staffNote','roman'].includes(w.shot))mesh.scale.x*=-1
        if(w.shot==='roman')mesh.quaternion.copy(arena.camera.quaternion)
      }
    }
    if(!w.origin)place(frame.hand,false)
    if(!ctx.reduced&&!['bottle','sword','silk'].includes(w.shape)&&!held.has(model))place(frame.shot,true)
  }

  function update(ctx){
    for(const mesh of active)mesh.visible=false
    active.length=0
    moving.clear()
    for(const [uid,model] of arena.models){
      model.userData.flight=null
      if(model.userData.meal)model.userData.meal.visible=true
      if(claws.has(model))moveClaws(model,0)
      if(wings.has(model))deploy(model,0,0)
      if(dancers.has(model))for(const mesh of dancers.get(model))mesh.rotation.z=0
      if(model.userData.id===8){
        const a=ctx.focus
        let swing=0
        if(!ctx.reduced&&a?.stunt==='retake'&&a.uid===uid){
          for(const [i,e] of a.fx.entries())if(e.type==='burst'&&e.source===uid){
            swing=Math.max(swing,1-ease(Math.abs(ctx.time-a.at[i])/.13))
          }
        }
        model.userData.swing=swing
        model.userData.bounce=0
      }
      if(model.userData.id===7){
        model.userData.hornLight=0
        model.userData.vibrato=0
      }
      const item=held.get(model)
      if(!item)continue
      const {mesh,w}=item
      if(w.shape==='hoop')model.userData.flight=mesh
      const ball=w.shape==='basketball'
      mesh.visible=!ball||ctx.reduced||!ctx.focus?.dunk||ctx.focus.uid!==uid
      mesh.name=ball?'held-ball':w.shot==='mail'?'held-letter':w.shape==='phone'?'held-phone':w.shape==='hoop'?'held-streetball':'held-egg'
      if(ball){
        mesh.position.fromArray(model.userData.ball)
        mesh.rotation.set(-.32,.24,.55)
      }else{
        const h=model.userData.height
        mesh.position.set(w.origin[0]*h,w.origin[1]*h,-.16*w.origin[1]*h+.022)
        mesh.rotation.set(-.17,0,0)
        if(w.shape==='comb'){
          mesh.name='held-wig'
          mesh.scale.setScalar(h)
        }
        if(w.shot==='mail'){
          mesh.rotation.z=.29
          mesh.scale.setScalar(.27*h)
          foldLetter(mesh,0)
        }
        if(w.shape==='hoop'){
          // 从斜俯视镜头看，球心向前离开印刷面时需要同步抬高。
          mesh.position.z+=.058
          mesh.position.y+=.103*h
        }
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
    for(const asset of clawAssets)asset.dispose()
    clawAssets.clear()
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
