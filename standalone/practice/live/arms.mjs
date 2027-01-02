import {chiliPose} from '../chili-rain.mjs'
import {roastPose} from '../soul-grill.mjs'
import {spicyPose} from '../spicy-shot.mjs'
import {nightArm,nightPose} from '../night-market.mjs'
import {hinge,takeTime,takePose} from '../retake.mjs'
import {pluckPrint} from '../pluck-star.mjs'
import {descentPrint,descentTime} from '../descent.mjs'
import {trapPose} from '../pear-trap.mjs'
import {kettlePose} from '../kettle-burst.mjs'
import {orbitBody,starPose} from '../orbit-shot.mjs'
import {rimPose,peck} from '../attack-art.mjs'
import {cometPose,cometPrint} from '../attack-art.mjs'
import {farmPose} from '../space-farm.mjs'
import {duetTime,duetPose} from '../time-duet.mjs'
import {streetBody,streetPose,chestPass,buzzerPose,buzzerTime,buzzerHit} from '../street-pass.mjs'
import {conductor,grillPose,recordSwing} from '../grill-duet.mjs'
import {orderPose,orderTime} from '../song-order.mjs'
import {salvoTime,salvoPose} from '../mech-salvo.mjs'
import {deckPose} from '../lobster-deck.mjs'
import {stereoPose,stereoTime} from '../stereo-shot.mjs'
import {boutPose,boutArt} from '../grass-boxing.mjs'
import {heldMelon,ripeTime} from '../ripe-shot.mjs'
import {dragonPose} from '../dragon-fist.mjs'
import {melonRig,melonClock,shareRolls} from '../melon-shot.mjs'
import {ramPose,meadowTime,meadowPose,heavenTime,heavenPose} from '../ram-shot.mjs'
import {staffTip,royalGem} from '../regalia.mjs'
import {bombTime,bombPose} from '../egg-bomb.mjs'
import {command,royalPlate} from '../royal.mjs'
import {counterFrame,counterFlight,counterHands,fistFrame} from '../counter-pass.mjs'
import {whipPose} from '../whip-shot.mjs'
import {snapClock} from '../snap-shot.mjs'
import {palmPose} from '../flat.mjs'
import {wardTime,wardPose} from '../panda-ward.mjs'
import {masterPose,teacherPose,teacherPaint} from '../storm-pass.mjs'
import {guardPose} from '../guard-shot.mjs'
import {weighTime,scanner} from '../weigh-stage.mjs'
import {pricePose,priceTime} from '../price-stage.mjs'
import {bandPose,bandTime} from '../band-stage.mjs'
import {voicePose,voiceTime} from '../voice-stage.mjs'
import {phonePose} from '../phone-shot.mjs'
import {letterPose} from '../weapons.mjs'
import {postponePose,postponeTime} from '../postpone.mjs'
import {wigPose} from '../weapons.mjs'
import {dashFrame} from '../shiba-dash.mjs'
import {partingFrame,splitPrint} from '../parting.mjs'
import {rhymePose,microphone,relay,shotArc,songShot} from '../sing-shot.mjs'
import {shotPhase,flight} from '../hatch-shot.mjs'
import {gooseWings,passBall,elbowPose} from '../alley.mjs'
import {cheerPrint} from '../chicken-rain.mjs'
import {rulingTime,mechPose} from '../first-chicken.mjs'
import {stuntPose,weapon,weapons,armId,fists,punchReach,pinch,rocketRam,mechCombo,sleeveDance} from '../weapons.mjs'
import {keepPose,ngPose,ngTime} from '../keep-take.mjs'
import {courtDance,danceTime} from '../peony-stage.mjs'
import {createWeaponModels} from './models.mjs'
import {cookPose,serving} from '../egg-spa.mjs'
import {bathTime} from '../spring-bath.mjs'
import {spaPose,spaTime} from '../panda-spa.mjs'
import {drillPaint,drillPose} from '../attack-art.mjs'
import {springPaint,springPose} from '../spring-water.mjs'
import {sampleMotion} from './motion.mjs'
import {eggOrigin} from './emperor-sprites.mjs'
import {gatePose as pinchPose} from '../gate-ball.mjs'
import {passPose,passTime,mountPass} from '../tiger-pass.mjs'
import {pearArt} from '../attack-art.mjs'
import {ironArt} from '../double-iron.mjs'
import {producerPrint} from '../reject-shot.mjs'
import {mixerWave} from '../attack-art.mjs'
import {bootPaint,bootTuck,lidLift,kettleFrame,gesture,gatePose,gatePaint,buckleArt,slateClap} from '../attack-art.mjs'
import {basketball} from '../showcase3d/arena/dunk.mjs'
import {makeShooter,takeoff,release,rebound,returnProgress} from '../jump-shot.mjs'
import {activeCasts,castOf} from '../showcase3d/arena/motion.mjs'

const ease=t=>t>=1?1:t<=0?0:t*t*(3-2*t)
const grips={
  11:[.205,.36],
  19:[.09,.435],31:[.173,.405],
  [armId.tuningFork]:[.207,.354]
}
const common=[.205,.422]

// 武器随立牌的实际持握点走，不能只看拍末格子。碰撞、走位和击退时也对准当前胸口。
import {gridPrint,gridTime} from '../grid-scene.mjs'
export function createArms(T,arena){
  const springs=new WeakMap(),passes=[],streetPrints=new WeakMap()
  const teachers=new WeakMap(),pandaSheets=new WeakMap()
  const assets=createWeaponModels(T)
  const pool=new Map(),active=[],moving=new Set()
  const elbowArc=new T.RingGeometry(.78,1,28,1,-1.32,2.64)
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
    if(w.shape==='halberd')add(halo,'attack-glow')
    if(w.shape==='thunderFists'){
      add(corona,'attack-glow')
      for(const _ of fists){
        const arc=assets.get(w)
        arc.material=lightning
        arc.name='attack-arc'
        group.add(arc)
      }
    }else if(w.melee){
      if(w.id<20&&!['card','eggshell','bamboo','claw','comb','drill'].includes(w.shape))add(w.shape==='rake'?elbowArc:halo,'attack-arc')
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
  const held=new WeakMap(),geese=new WeakMap(),singers=new WeakMap(),melons=new WeakMap(),horses=new WeakMap(),royals=new WeakMap()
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
  function moveClaws(model,t,side=1,miss=false,deck=null){
    const h=model.userData.height
    for(const [i,{root,palm,links}] of claws.get(model).entries()){
      const {reach,open,snap}=pinch(i,t),s=i?-1:1
      palm.position.copy(root)
      palm.rotation.set(-.17,0,0)
      if(deck){
        const hand=deck.hands[i]
        palm.position.x+=h*hand.x
        palm.position.y+=h*hand.y
        palm.position.z+=h*.045*Math.abs(hand.turn)
        palm.rotateZ(hand.turn)
      }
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
  function dock(model,images,gloves){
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
    const arms=[0,1].map(i=>{
      const map=gloves?.[i]?new T.CanvasTexture(gloves[i]):null
      if(map){map.colorSpace=T.SRGBColorSpace;clawAssets.add(map)}
      const make=(geometry,params)=>{
        const material=new T.MeshBasicMaterial(params)
        clawAssets.add(geometry);clawAssets.add(material)
        const mesh=new T.Mesh(geometry,material)
        model.add(mesh)
        return mesh
      }
      const fist=make(new T.PlaneGeometry(80/436,96/436),{map,alphaTest:.3,side:T.DoubleSide})
      fist.name='mech-fist-'+i
      const rod=make(new T.BoxGeometry(1,1,1),{color:0x343951})
      const rail=make(new T.BoxGeometry(1,1,1),{color:0x69ebff})
      const cuffs=[0,1,2].map(i=>make(new T.BoxGeometry(1,1,1),{color:[0xb0bada,0x76849c,0xe3edff][i]}))
      return {fist,rod,rail,cuffs}
    })
    model.userData.mechArms=arms
    combo(model,0,0)
  }
  function combo(model,q,rest,miss=false){
    const {load,reach,heavy,flutter}=mechCombo(q,rest),h=model.userData.height
    const goal=model.worldToLocal(end.clone()).multiplyScalar(1/h)
    for(const [i,pod] of wings.get(model).entries()){
      const s=i?1:-1,k=reach[i],{fist,rod,rail,cuffs}=model.userData.mechArms[i]
      pod.position.set(s*.323,.535,-.066).multiplyScalar(h)
      pod.rotation.set(-.17,0,s*.12*flutter)
      pod.scale.setScalar(h)
      const elbow=new T.Vector3(s*.2,.49,-.035)
      const aim=goal.clone()
      aim.y+=miss?.63:(i?0:.055)
      const tip=new T.Vector3(s*(.2+.032*load),.39+.035*load,-.024+.083*load)
      tip.lerp(aim,k*(.88+.12*heavy))
      fist.position.copy(tip).multiplyScalar(h)
      fist.scale.setScalar(h*(1+.25*k+.24*heavy*k))
      const axis=tip.clone().sub(elbow),len=axis.length()
      model.getWorldQuaternion(facing).invert().multiply(arena.camera.quaternion)
      const view=axis.clone().applyQuaternion(facing.clone().invert())
      fist.rotation.set(-.17,0,0)
      fist.quaternion.slerp(facing,k)
      fist.rotateZ(k*Math.atan2(view.x,-view.y))
      const front=new T.Vector3(0,0,1).applyQuaternion(facing)
      fist.position.addScaledVector(front,.055*k*h)
      const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize())
      const link=(mesh,u,v,width,offset)=>{
        mesh.visible=k>.015
        if(!mesh.visible)return
        mesh.scale.set(h*width,h*len*(v-u),h*width)
        mesh.position.lerpVectors(elbow,tip,(u+v)/2).addScaledVector(front,offset).multiplyScalar(h)
        mesh.quaternion.copy(rotation)
      }
      link(rod,0,1,.045,0)
      link(rail,.03,.96,.012,.034)
      cuffs.forEach((part,j)=>link(part,.02+j*.26,.22+j*.22,.062-j*.006,.004))
    }
  }
  function prepare(unit,model,image){
    const w=weapon(unit)
    binFor(w,false)
    model.userData.strike=w
    if(unit.id===36||unit.id===39)model.userData.popPrint=image
    if(unit.id===34&&image?.naturalWidth){
      const print=model.getObjectByName('uv-print'),mat=print.material
      let art,texture,active=false
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=active?texture:mat.map
        mat.uniformsNeedUpdate=true
      }
      model.userData.cheer=t=>{
        if(!active&&!t)return
        active=t>0&&t<.78
        model.getObjectByName('acrylic-cut').visible=!active
        if(!active)return
        if(!art){
          art=cheerPrint(image)
          texture=new T.CanvasTexture(art.canvas)
          texture.premultiplyAlpha=true
          clawAssets.add(texture)
        }
        art.paint(t)
        texture.needsUpdate=true
      }
    }
    if(w.shape==='battery'&&image?.naturalWidth){
      const print=model.getObjectByName('uv-print'),mat=print.material
      let art,texture,active=false
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=active?texture:mat.map
        mat.uniformsNeedUpdate=true
      }
      model.userData.gridPose=t=>{
        active=t>0&&t<1
        model.getObjectByName('acrylic-cut').visible=!active
        if(!active)return
        if(!art){
          art=gridPrint(image)
          texture=new T.CanvasTexture(art.canvas)
          texture.premultiplyAlpha=true
          clawAssets.add(texture)
        }
        art.paint(t)
        texture.needsUpdate=true
      }
    }
    if((unit.id===24||unit.id===26||w.shape==='mirror'||w.shot==='comet')&&image&&!image.data){
      const print=model.getObjectByName('uv-print'),mat=print.material
      let texture,active=false
      if(unit.id===26||w.shape==='mirror'||w.shot==='comet'){
        const paint=print.onBeforeRender
        print.onBeforeRender=function(...args){
          paint.apply(this,args)
          mat.uniforms.ink.value=active?texture:mat.map
          mat.uniformsNeedUpdate=true
        }
      }
      streetPrints.set(model,(t,dir)=>{
        if(!active&&t==null)return
        active=t!=null
        if(w.shot==='comet')model.getObjectByName('acrylic-cut').visible=!active
        if(!active)return
        if(!texture){
          const sheet=document.createElement('canvas')
          sheet.width=w.shape==='mirror'?394:320;sheet.height=w.shape==='mirror'?432:440
          texture=new T.CanvasTexture(sheet)
          texture.premultiplyAlpha=true;texture.anisotropy=4
          clawAssets.add(texture)
          if(unit.id===24)print.onBeforeRender=()=>{
            mat.uniforms.ink.value=active?texture:mat.map
            mat.uniformsNeedUpdate=true
          }
        }
        if(w.shot==='comet')cometPrint(texture.image.getContext('2d'),image,t)
        else if(w.shape==='mirror')pluckPrint(texture.image.getContext('2d'),image,t,dir)
        else if(unit.id===26&&t.descent)descentPrint(texture.image.getContext('2d'),image,dir,t.descent)
        else if(unit.id===26)orbitBody(texture.image.getContext('2d'),image,t,dir)
        else streetBody(texture.image.getContext('2d'),image,typeof t==='number'?streetPose(t,dir):t)
        texture.needsUpdate=true
      })
    }
    if(unit.id===23&&image?.naturalWidth){
      const {empty,blade}=splitPrint(image,false)
      const print=model.getObjectByName('uv-print'),mat=print.material
      const unarmed=new T.CanvasTexture(empty)
      unarmed.premultiplyAlpha=true;unarmed.anisotropy=4
      clawAssets.add(unarmed)
      model.userData.blade=blade
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=model.userData.thrown?unarmed:mat.map
        mat.uniformsNeedUpdate=true
      }
    }
    if(w.shape==='skewer'&&image&&!image.data)model.userData.tossSkewer=nightArm(T,model,image,clawAssets)
    if(w.shape==='teapot'&&image?.naturalWidth){
      const print=model.getObjectByName('uv-print'),mat=print.material,frames=[mat.map]
      model.userData.lid=0
      print.onBeforeRender=()=>{
        const i=model.userData.lid
        if(!frames[i]){
          const frame=frames[i]=new T.CanvasTexture(kettleFrame(image,i))
          frame.premultiplyAlpha=true;frame.anisotropy=4
          clawAssets.add(frame)
        }
        mat.uniforms.ink.value=frames[i]
        mat.uniformsNeedUpdate=true
      }
    }
    if(unit.id===32&&image?.naturalWidth){
      const print=model.getObjectByName('uv-print'),mat=print.material
      const frames=[mat.map]
      model.userData.slate=0
      print.onBeforeRender=()=>{
        const i=model.userData.slate
        if(!frames[i]){
          const page=frames[i]=new T.CanvasTexture(hinge(image,i*.259/4))
          page.premultiplyAlpha=true;page.anisotropy=4
          clawAssets.add(page)
        }
        mat.uniforms.ink.value=frames[i]
        mat.uniformsNeedUpdate=true
      }
    }
    if(w.shape==='gramophone'&&image&&!image.data)model.userData.conduct=conductor(T,model,image,clawAssets)
    if(['ladle','halberd','bulldozer','weight'].includes(w.shape)&&image&&!image.data){
      const drill=w.shape==='bulldozer'
      const gate=w.shape==='halberd'
      const sheet=document.createElement('canvas')
      const boots=w.shape==='weight'
      sheet.width=boots?412:drill?332:gate?400:317;sheet.height=boots?439:drill?427:gate?424:430
      const paint=(boots?bootPaint:drill?drillPaint:gate?gatePaint:springPaint)(sheet.getContext('2d'),image)
      const texture=new T.CanvasTexture(sheet)
      texture.premultiplyAlpha=true;texture.anisotropy=4
      clawAssets.add(texture)
      const print=model.getObjectByName('uv-print'),mat=print.material
      let active=false
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=active?texture:mat.map
        mat.uniformsNeedUpdate=true
      }
      const cut=boots&&model.getObjectByName('acrylic-cut')
      springs.set(model,(q,side,spa=false,r=0,stance)=>{
        active=q!=null
        if(cut)cut.visible=!active
        if(active){
          paint(side,stance??(gate?gatePose(q,r):spa?spaPose(q):springPose(q)))
          texture.needsUpdate=true
        }
      })
    }
    if(w.shape==='duang')model.userData.dragonArt=image
    if(w.id>=20||w.shot==='pip')model.userData.gesture=gesture
    if(w.shape==='pan'){
      const print=model.getObjectByName('uv-print'),mat=print.material
      const empty=image?.emptyBox?new T.CanvasTexture(image.emptyBox):mat.map
      if(image?.emptyBox){
        empty.premultiplyAlpha=true;empty.anisotropy=4;empty.needsUpdate=true
        clawAssets.add(empty)
      }
      const lunch=image?.noSticks?new T.CanvasTexture(image.noSticks):mat.map
      if(image?.noSticks){
        lunch.premultiplyAlpha=true;lunch.anisotropy=4;lunch.needsUpdate=true
        clawAssets.add(lunch)
      }
      model.userData.meal={visible:true}
      model.userData.egg=image?.egg
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=model.userData.meal.lunch?lunch:model.userData.meal.visible?mat.map:empty
        mat.uniformsNeedUpdate=true
      }
    }
    if((unit.id===1&&!model.userData.animatedEmperor)||unit.id===10)royals.set(model,royalPlate(T,model,image,clawAssets,unit.id===10,unit.id===10&&!unit.chick))
    if(unit.id===3&&!model.userData.animatedHorse)horses.set(model,counterHands(T,model,image,clawAssets))
    if(unit.id===12)teachers.set(model,()=>counterHands(T,model,image,clawAssets,teacherPaint))
    if(unit.id===6&&!model.userData.animatedMelon)melons.set(model,melonRig(T,model,image,clawAssets))
    if(w.shape==='stamp'&&image?.naturalWidth){
      const print=model.getObjectByName('uv-print'),mat=print.material
      const art=producerPrint(image),texture=new T.CanvasTexture(art.canvas)
      texture.premultiplyAlpha=true
      texture.anisotropy=4
      clawAssets.add(texture)
      model.userData.rejectPose=q=>{
        art.paint(q)
        texture.needsUpdate=true
        model.userData.rejecting=true
      }
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=model.userData.rejecting?texture:mat.map
        mat.uniformsNeedUpdate=true
      }
    }
    if(w.shape==='barbell'&&image?.naturalWidth){
      const print=model.getObjectByName('uv-print'),mat=print.material
      const art=model.userData.ironArt=ironArt(image)
      const texture=new T.CanvasTexture(art.body)
      texture.premultiplyAlpha=true
      texture.anisotropy=4
      clawAssets.add(texture)
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=model.userData.ironSide?texture:mat.map
        mat.uniformsNeedUpdate=true
      }
    }
    if(w.shape==='pear'&&image?.naturalWidth){
      const print=model.getObjectByName('uv-print'),mat=print.material
      let art,texture
      model.userData.pearPose=side=>{
        if(!texture){
          art=pearArt(image)
          texture=new T.CanvasTexture(art.body)
          texture.premultiplyAlpha=true
          texture.anisotropy=4
          clawAssets.add(texture)
        }
        model.userData.pearHand={art,side,texture}
      }
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=model.userData.pearHand?.texture??mat.map
        mat.uniformsNeedUpdate=true
      }
    }
    if((unit.id===25||w.shape==='buckle')&&image?.naturalWidth){
      const print=model.getObjectByName('uv-print'),mat=print.material
      const mech=w.shape==='buckle'
      const art=mech?buckleArt(image):boutArt(image)
      model.userData[mech?'buckleArt':'boxingArt']=art
      const texture=new T.CanvasTexture(art.body)
      texture.premultiplyAlpha=true
      texture.anisotropy=4
      clawAssets.add(texture)
      // 印刷稿材质由镜像共用，只在本立牌出拳时切换到不带手套的底图。
      print.onBeforeRender=()=>{
        mat.uniforms.ink.value=(mech?model.userData.extending:model.userData.boxing)?texture:mat.map
        mat.uniformsNeedUpdate=true
      }
    }
    if(unit.id===2&&!model.userData.animatedVocal)singers.set(model,microphone(T,model,image,clawAssets))
    if(unit.id===11)geese.set(model,gooseWings(T,model,image,clawAssets))
    if(unit.id===17)dock(model,image?.pods,image?.mechFists)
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
      const tier=model.userData.printTier
      const custom=(w.shape==='basketball'||w.shape==='scepter')&&tier>1
      const mesh=!custom?assets.get(w,true):w.shape==='scepter'?royalGem(T,tier):basketball(T,.329,tier)
      if(custom){
        clawAssets.add(mesh.geometry)
        clawAssets.add(mesh.material)
      }
      if(w.shot==='mail')for(const sign of [1,-1]){
        const leaf=assets.get(w,true,sign)
        leaf.position.y=sign*.222
        mesh.add(leaf)
      }
      mesh.scale.setScalar(w.shape==='basketball'?.43:w.shape==='hoop'?.39*model.userData.height:w.shape==='phone'?.34:.255)
      model.add(mesh)
      held.set(model,{mesh,w,shoot:w.shape==='basketball'?makeShooter(T,model,clawAssets):null})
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

  function grip(model,w,side,progress=0){
    const [x,y]=grips[w.id]??common
    const h=model.userData.height
    if(model.userData.animatedEmperor){
      // 蓄力光圈跟随前四帧的蛋心，离杖后固定用出手帧作为弹道起点。
      hand.fromArray(eggOrigin(progress,h))
    }else if(model.userData.vocalMic)hand.copy(model.userData.vocalMic)
    else if(model.userData.melonMouth)hand.copy(model.userData.melonMouth)
    else if(model.userData.ramMouth)hand.copy(model.userData.ramMouth)
    else if(w.shape==='basketball')hand.fromArray(model.userData.ball)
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
    if(w.shape==='beak'&&!ctx.reduced&&time>a.start&&time<a.finish){
      const q=Math.min(1,(time-a.start)/(a.impact-a.start))
      const r=Math.max(0,(time-a.impact)/(a.finish-a.impact))
      const {flap}=peck(q,r)
      if(flap>0)royals.get(model)?.(0,flap)
    }
    if(w.shape==='slate'&&!ctx.reduced&&time>=a.start&&time<a.impact)
      model.userData.slate=Math.round(4*slateClap((time-a.start)/(a.impact-a.start)))
    // 逐段归一化，避免高密度出招时毫秒取整让投射物早于扣血消失。
    const t=time<=a.impact?.6*(time-a.start)/(a.impact-a.start):
      .6+.4*(time-a.impact)/(a.finish-a.impact)
    const p=ctx.reduced||t<0||t>=1?0:t
    if(w.shape==='weight'){
      const tuck=bootTuck(p/.6)
      if(tuck>0)springs.get(model)?.(0,0,false,0,tuck)
      return
    }
    if(w.shape==='bulldozer'){
      if(p>0)springs.get(model)?.(0,0,false,0,drillPose(Math.min(1,p/.6),Math.max(0,(p-.6)/.4)))
      return
    }
    if(w.shape==='mirror'){
      if(p>0&&p<.6)streetPrints.get(model)?.(p/.6,Math.sign(a.to%8-a.from%8)||(unit.side?-1:1))
      return
    }
    if(w.shape==='stamp'&&model.userData.rejectPose){
      if(p>0&&p<.6)model.userData.rejectPose(p/.6)
      return
    }
    if(w.shape==='teapot')model.userData.lid=lidLift(p/.6)
    const small=w.origin?0:.58
    const appear=preview&&!w.origin?1:ctx.reduced?.84:
      small+(1-small)*ease(p/.09)*ease((1-p)/.12)
    if(!appear)return
    const target=arena.models.get(a.target)
    if(target?.visible){
      end.copy(target.position)
      if(w.shape==='drill'||w.shape==='buckle'){
        const y=target.userData.height*(w.shape==='buckle'?.745:.53)
        target.localToWorld(end.set(0,y,-.16*y))
        end.lerp(arena.camera.position,.022)
      }else if(w.shape==='ladle'){
        const y=target.userData.height*(a.fx[0]?.type==='miss'?1.28:.74)
        target.localToWorld(end.set(0,y,-.16*y))
      }else if(w.shot==='staffNote'){
        const y=target.userData.height*(a.fx[0]?.type==='miss'?1.25:.56)
        target.localToWorld(end.set(0,y,-.16*y))
        end.lerp(arena.camera.position,.018)
      }else if(w.shot==='film'||w.shot==='penalty'){
        const y=target.userData.height*(a.fx[0]?.type==='miss'?1.27:.72)
        target.localToWorld(end.set(0,y,-.16*y))
        end.lerp(arena.camera.position,.018)
      }else if(w.shot==='pip'){
        const y=target.userData.height*(a.fx[0]?.type==='miss'?1.24:.48)
        target.localToWorld(end.set(0,y,-.16*y))
        end.lerp(arena.camera.position,.018)
      }else if(w.shape==='mic'||w.shape==='bow'){
        const y=target.userData.height*.717
        target.localToWorld(end.set(0,y,-.16*y))
        if(a.fx[0]?.type==='miss')end.y+=target.userData.height*.56
      }else if(w.shot==='roar'){
        const y=target.userData.height*.49
        target.localToWorld(end.set(0,y,-.16*y))
        end.lerp(arena.camera.position,.017)
      }else if(w.shot==='mail'||w.shape==='comb'){
        const y=target.userData.height*(w.shape==='comb'?.979:.745)
        target.localToWorld(end.set(0,y,-.16*y))
        end.lerp(arena.camera.position,.018)
      }else end.y+=target.userData.height*.43
    }else{
      end.copy(arena.point(a.to))
      end.y=.43
    }
    if(w.shot!=='pip'&&w.shot!=='roar'&&w.shot!=='mail'&&w.shot!=='penalty'&&w.shape!=='comb'&&w.shape!=='mic'&&w.shape!=='bow'&&w.shape!=='drill')end.z+=.10
    const side=Math.sign(a.to%8-a.from%8)||(unit.side?-1:1)
    const h=model.userData.height
    if(w.shape==='rake'&&p>0){
      geese.get(model)?.(null,elbowPose(Math.min(1,p/.6),Math.max(0,(p-.6)/.4),side))
      if(target?.visible){
        const y=target.userData.height*.53
        target.localToWorld(end.set(-side*.265,y,-.16*y))
        end.lerp(arena.camera.position,.035)
      }
    }
    grip(model,w,side,p)
    if(w.shape==='ladle'&&p>0&&p<.6&&!ctx.reduced)springs.get(model)?.(p/.6,side)
    if(w.shape==='skewer'&&p>0){
      model.userData.tossSkewer?.(null,spicyPose(Math.min(1,p/.6),Math.max(0,(p-.6)/.4),side))
      if(model.userData.nightTip)hand.copy(model.userData.nightTip())
      if(target?.visible){
        const y=target.userData.height*(a.fx[0]?.type==='miss'?1.25:.74)
        target.localToWorld(end.set(0,y,-.16*y))
        end.lerp(arena.camera.position,.018)
      }
    }
    const dx=end.x-hand.x,dz=end.z-hand.z
    const distance=Math.hypot(dx,dz)||.001
    const first=a.fx[0]
    const flag=first?.type==='miss'?'dodge':first?.text==='挡'?'block':first?.type==='crit'?'crit':'hit'
    const size=Math.min(1.15,h)*model.scale.x
    const frame=sampleMotion(w,p,distance,flag,side,size)
    if(w.shape==='phone'&&p>0){
      const {mesh}=held.get(model)
      const q=Math.min(1,p/.6),r=Math.max(0,(p-.6)/.4)
      const f=phonePose(q,r)
      if(target?.visible){
        const h2=target.userData.height
        target.localToWorld(end.set(-side*.11*h2,(flag==='dodge'?1.29:.67)*h2,-.065*h2))
        end.lerp(arena.camera.position,.013)
      }else if(flag==='dodge')end.y+=.9
      mesh.position.lerpVectors(hand,end,f.travel)
      mesh.position.y+=h*f.arc
      mesh.position.z+=.12*Math.sin(Math.PI*f.travel)+.035*f.load
      model.worldToLocal(mesh.position)
      mesh.rotation.z-=side*f.roll
      mesh.rotateY(f.flip)
      if(f.travel>0){
        mesh.name='attack-shot'
        active.push(mesh)
      }
    }
    if(w.shape==='basketball'&&p>0){
      const {mesh,shoot}=held.get(model)
      const q=Math.min(1,p/.6),rest=Math.max(0,(p-.6)/.4)
      const center=shoot(q,side,rest)
      mesh.visible=true
      if(q<release)mesh.position.fromArray(center).multiplyScalar(h)
      else{
        const from=new T.Vector3(side*takeoff[0],takeoff[1],takeoff[2]).multiplyScalar(h)
        if(target?.visible){
          const height=target.userData.height
          target.localToWorld(end.set(-side*.075*height,.98*height,-.09*height))
        }else end.y=.93
        if(flag==='dodge')end.z+=.48
        const hit=model.worldToLocal(end.clone())
        const u=(q-release)/(1-release)
        mesh.name=rest?'return-ball':'attack-shot'
        mesh.position.lerpVectors(from,hit,u)
        mesh.position.y+=4*u*(1-u)*Math.min(.77,.28+.135*distance)
        mesh.position.z+=.18*Math.sin(Math.PI*u)
        if(rest){
          const palm=new T.Vector3(...center).multiplyScalar(h)
          const v=returnProgress(rest)
          mesh.position.lerpVectors(hit,palm,v)
          mesh.position.y=rebound(hit.y,palm.y,v)
          mesh.position.z+=.09*Math.sin(Math.PI*v)
        }
        mesh.rotation.z+=side*2*Math.PI*(u-returnProgress(rest))
        active.push(mesh)
      }
    }
    if(w.shape==='pan'){
      model.userData.meal.visible=!p||p>=.868
      return
    }
    if(w.origin){
      if(w.shape==='feather')return // 双侧羽光由 HUD 绘制。
      if(ctx.reduced||!p)return
      if(w.shape==='barbell'&&model.userData.ironArt){
        model.userData.ironSide=side
        return
      }
      const ball=w.shape==='basketball'
      if(held.has(model)&&!ball&&w.shape!=='phone'){
        const {mesh}=held.get(model)
        // 鸡皇帧内已画杖头，离杖后的金蛋仍由独立网格绘制。
        mesh.visible=model.userData.animatedEmperor?!!frame.shot:p<=.6||p>=.93
        if(w.shape==='hoop'){
          const f=chestPass(Math.min(1,p/.6),Math.max(0,(p-.6)/.4),side)
          streetPrints.get(model)?.(f,side)
          mesh.visible=true
          mesh.position.x=f.bx*h
          mesh.position.y+=(f.by-w.origin[1])*h
          model.localToWorld(hand.copy(mesh.position))
          if(target?.visible){
            const y=target.userData.height*(flag==='dodge'?1.25:.46)
            target.localToWorld(end.set(0,y,-.16*y))
            end.lerp(arena.camera.position,.023)
          }else if(flag==='dodge')end.y+=.84
          if(f.travel>0){
            mesh.name='attack-shot'
            mesh.position.lerpVectors(hand,end,f.travel)
            mesh.position.y+=h*f.arc
            model.worldToLocal(mesh.position)
            active.push(mesh)
          }
          mesh.rotation.z-=f.spin
        }else if(w.shape==='comb'){
          mesh.visible=true
          const {travel,turn,arc,press}=wigPose(Math.min(1,p/.6),Math.max(0,(p-.6)/.4),flag==='dodge')
          if(travel>0){
            const lift=Math.sin(Math.PI*travel)
            mesh.name='attack-wig'
            mesh.position.lerpVectors(hand,end,travel)
            mesh.position.y+=h*arc
            mesh.position.z+=.12*lift
            model.worldToLocal(mesh.position)
            model.getWorldQuaternion(facing).invert().multiply(arena.camera.quaternion)
            mesh.quaternion.slerp(facing,travel)
            mesh.rotateZ(-side*turn*2*Math.PI)
            mesh.scale.set(h*(1+.13*lift+.1*press),h*(1+.13*lift-.17*press),h)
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
          mesh.position.z+=frame.shot.z+.11*Math.sin(Math.PI*q)
          model.worldToLocal(mesh.position)
          mesh.rotation.z+=side*Math.PI*2*q
          active.push(mesh)
        }
      }
      if(w.shape==='skewer'){
        if(p<.6)place(frame.shot,true)
        return
      }
      const parts=acquire(w,false).children
      const r=(p-.6)/.4
      if(w.shot==='rim'){
        const miss=flag==='dodge',f=rimPose(Math.min(1,p/.6),Math.max(0,r),miss)
        for(const part of parts)part.visible=false
        const glow=parts[0]
        glow.visible=p<.23
        glow.position.copy(hand)
        glow.scale.setScalar(.075*size*ease(p/.12))
        if(!f.radius)return
        const mesh=acquire(w,true),height=target?.userData.height||1
        if(target?.visible){
          const y=height*(miss?1.45:.52)
          target.localToWorld(end.set(0,y,-.16*y))
        }else if(miss)end.y+=1
        mesh.position.lerpVectors(hand,end,f.travel)
        mesh.position.y+=f.arc*size
        const scale=size+(height-size)*f.travel
        mesh.rotation.set(0,side*f.spin,f.tilt,'ZXY')
        mesh.scale.set(f.radius/.30,f.drop/.22,f.radius/.30).multiplyScalar(scale)
        return
      }
      if(w.shape==='bottle'){
        const wave=parts[11],travel=(p-.2)/.4
        wave.visible=travel>0&&travel<1
        if(wave.visible){
          if(target?.visible){
            const y=(flag==='dodge'?1.23:.61)*target.userData.height
            target.localToWorld(end.set(0,y,-.16*y))
          }
          wave.position.lerpVectors(hand,end,travel)
          wave.quaternion.copy(arena.camera.quaternion)
          wave.scale.setScalar(h*(.026+.024*Math.sin(Math.PI*travel)))
        }
        for(let i=0;i<2;i++){
          const ear=parts[9+i],lit=ease((p-.012-i*.058)/.065)*ease((1-p)/.21)
          ear.visible=lit>0
          ear.position.set((i?1:-1)*.222*h,.67*h,.046-.16*.67*h).applyMatrix4(model.matrixWorld)
          ear.rotation.copy(model.rotation)
          const radius=h*lit*(.044+.014*Math.sin(19*p)**2)
          ear.scale.set(radius,radius*1.55,radius)
        }
      }
      const glow=parts[0]
      if(w.shape==='duang'){
        const pose=stuntPose(Math.min(1,p/.6),Math.max(0,(p-.6)/.4),first?.n>0)
        model.userData.swing=0
        model.userData.bounce=pose.mane
      }
      if(w.shot==='roar'){
        const {light,hum,open,spread}=ramPose(Math.min(1,p/.6),Math.max(0,r))
        Object.assign(model.userData,{hornLight:light,vibrato:hum,open,spread})
        if(r>0&&r<.24&&flag!=='dodge'){
          const note=acquire(w,true)
          note.position.copy(end)
          note.quaternion.copy(arena.camera.quaternion)
          const k=.648*size*(flag==='crit'?1.17:1)*(1-ease((r-.09)/.15))
          const squash=ease(r/.105)
          note.scale.set(k*(1-.78*squash),k*(1+.22*squash),k)
        }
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
      if(w.shape==='piston'){
        const {guard,spread}=rocketRam(Math.min(1,p/.6),Math.max(0,r))
        for(const [i,pod] of wings.get(model).entries()){
          const s=i?1:-1,{fist}=model.userData.mechArms[i]
          pod.rotation.z=-side*spread*(s===side?1.53:.82)
          pod.position.x-=h*guard*(s===side?.47:.012)*side
          pod.position.y+=h*guard*(s===side?.119:-.036)
          pod.position.z-=h*guard*.14
          fist.position.x+=h*guard*side*(s===side?.046:.012)
          fist.position.y+=h*guard*(s===side?.136:.114)
          fist.position.z+=h*guard*.049
          fist.rotation.z=side*guard*1.22
          fist.scale.setScalar(h*(1+.41*guard))
        }
      }
      if(w.shape==='drill')combo(model,Math.min(1,p/.6),Math.max(0,r),flag==='dodge')
      if(w.shape==='silk'){
        const {angle}=sleeveDance(p/.6)
        dancers.get(model).forEach((m,i)=>m.rotation.z=(i?1:-1)*angle)
      }
      glow.visible=w.shape!=='piston'&&w.shot!=='pip'&&!ball&&!['bamboo','claw','comb','sword','silk','bell'].includes(w.shape)&&r<0&&!frame.shot&&(w.id<20||!w.melee||p<.28)
      glow.position.copy(hand)
      if(w.shape==='rake'){
        const y=h*(.4+.06*ease(p/.25)+.05*ease((p-.27)/.33))
        model.localToWorld(glow.position.set(side*h*.31,y,-.16*y))
        glow.position.lerp(arena.camera.position,.026)
      }
      glow.scale.setScalar(size*(w.shape==='drill'?.04+.025*ease(p/.22):ball?.165:.06+.045*ease(p/.22)))
      if(w.shot==='comet'){
        for(const part of parts)part.visible=false
        const f=cometPose(Math.min(1,p/.6),side,Math.max(0,r))
        streetPrints.get(model)?.(f,side)
        const y=h*(w.origin[1]-f.y)
        model.localToWorld(hand.set(h*f.x,y,-.16*y))
        glow.visible=p<.365
        glow.position.copy(hand)
        glow.scale.setScalar(size*(.03+.046*f.open))
        if(r>0||!f.radius)return
        const mesh=acquire(w,true)
        model.userData.flight=mesh
        if(target?.visible){
          const ty=target.userData.height*(flag==='dodge'?1.25:.56)
          target.localToWorld(end.set(0,ty,-.16*ty))
        }
        mesh.position.lerpVectors(hand,end,f.travel)
        mesh.position.y+=h*f.arc
        mesh.position.lerp(arena.camera.position,.034)
        mesh.scale.setScalar(size*f.radius/.22)
        mesh.quaternion.copy(arena.camera.quaternion)
        mesh.rotateZ(-f.phase-side*f.travel*6)
        return
      }
      if(w.shape==='orbit'){
        const f=starPose(Math.min(1,p/.6),Math.max(0,r))
        streetPrints.get(model)?.(f,side)
        for(const part of parts)part.visible=false
        glow.visible=p<.27
        glow.scale.setScalar(.065*size*f.charge)
        if(r<=0){
          const mesh=acquire(w,true)
          model.userData.flight=mesh
          const y=h*.56
          model.localToWorld(hand.set(side*f.push*.1*h,y,-.16*y))
          if(target?.visible){
            const ty=target.userData.height*(flag==='dodge'?1.3:.54)
            target.localToWorld(end.set(0,ty,-.16*ty))
          }
          mesh.position.lerpVectors(hand,end,f.travel).lerp(arena.camera.position,.032)
          mesh.scale.setScalar(size*f.radius/.248)
          mesh.quaternion.copy(arena.camera.quaternion)
          mesh.rotateZ(-side*f.phase)
        }
        return
      }
      if(w.shape==='hoop'){
        glow.scale.setScalar(.053*size)
        glow.visible=p<.39
      }
      if(w.shape==='pump'){
        if(target?.visible&&r>=0){
          const normal=directionVector.subVectors(arena.point(a.from),arena.point(a.to)).normalize()
          end.copy(target.position).addScaledVector(normal,target.userData.radius*.9)
          end.y+=target.userData.height*.79
          end.lerp(arena.camera.position,.035)
        }
        glow.scale.setScalar(.048*size*ease(p/.045)*(1-ease((p-.09)/.13)))
      }
      if(w.shot==='shell')glow.scale.setScalar(.045*size*ease(p/.16))
      if(w.shape==='rake')glow.scale.multiplyScalar(.58)
      if(w.shape==='duang')glow.scale.setScalar(.067*size*ease(p/.18)*(1-ease((p-.31)/.11)))
      if(w.shape==='card')glow.scale.setScalar(.052*size*ease(p/.2)*(1-ease((p-.34)/.14)))
      if(w.shape==='ladle')glow.scale.setScalar(.049*size*ease(p/.21))
      if(w.shape==='bow'){
        const q=Math.min(1,p/.6),rest=Math.max(0,r)
        const lift=ease(q/.32)*(1-ease((q-.55)/.45))
        model.userData.micLift=lift
        model.userData.braid=lift+.36*Math.sin(3*Math.PI*rest)*(1-rest)
        glow.scale.setScalar(.048*size*ease(p/.19))
      }
      if(w.shape==='ram')glow.scale.setScalar(.038*size*ease(p/.19))
      if(w.shape==='mic')glow.scale.setScalar(.066*size*ease(p/.18))
      if(w.shot==='vinyl'&&!ctx.reduced){
        if(p>0&&p<.6)model.userData.conduct?.(null,recordSwing(p/.6))
        glow.scale.setScalar(.049*size*ease(p/.15))
      }
      if(w.shape==='pear'&&p>0&&!ctx.reduced){
        model.userData.pearPose?.(side)
        glow.visible=false
      }
      if(w.shape==='buckle'){
        model.userData.extending=p>0&&!ctx.reduced
        model.localToWorld(glow.position.set(.13*h,.56*h,-.08*h))
        glow.scale.setScalar(.04*size*ease(p/.19))
      }
      if(w.shape==='glove'){
        model.userData.boxing=p>0&&!ctx.reduced
        model.localToWorld(glow.position.set(-.08*h,.615*h,-.06*h))
        glow.scale.setScalar(.045*size*ease(p/.09))
        if(target?.visible){
          const y=target.userData.height*.66
          target.localToWorld(end.set(0,y,-.16*y))
          end.lerp(arena.camera.position,.028)
        }
      }
      if(w.shape==='halberd'){
        const q=Math.min(1,p/.6),rest=Math.max(0,r)
        const {span,y}=gatePose(q,rest)
        springs.get(model)?.(q,side,false,rest)
        for(const [i,ring] of [glow,parts[9]].entries()){
          ring.visible=p>0&&p<.39&&!ctx.reduced
          model.localToWorld(ring.position.set((.055+(i?span:-span))*h,y*h,-.16*y*h))
          ring.position.lerp(arena.camera.position,.025)
          ring.quaternion.copy(arena.camera.quaternion)
          ring.scale.setScalar(size*.081*ease(q/.3)*(1-ease((q-.44)/.21)))
        }
        if(target?.visible){
          const y=target.userData.height*.55
          target.localToWorld(end.set(0,y,-.16*y))
          end.lerp(arena.camera.position,.036)
        }
      }
      if(w.shape==='eggshell'){
        glow.position.lerp(arena.camera.position,.036)
        glow.scale.set(.178,.055,.07).multiplyScalar(size*ease(p/.24))
        glow.rotation.z=model.rotation.z
        // 从目标近侧的接触点迸出，回弹时火花留在原地。
        if(target?.visible&&r>=0){
          const from=arena.point(a.from),to=arena.point(a.to)
          const normal=directionVector.subVectors(from,to).normalize()
          end.copy(target.position).addScaledVector(normal,target.userData.radius*.77)
          end.y+=h*1.08
          end.lerp(arena.camera.position,.048)
        }
      }
      for(let i=0;i<8;i++){
        const part=parts[i+1]
        if(w.shape==='eggshell'&&r<0){
          const rise=ease(p/.22)*(1-ease((p-.33)/.24))
          part.visible=i<5&&rise>0
          if(part.visible){
            const angle=(i-2)*.52+model.rotation.z
            part.position.copy(glow.position)
            part.position.x-=size*.245*Math.sin(angle)
            part.position.y+=size*.19*Math.cos(angle)
            part.rotation.set(0,0,angle)
            part.scale.set(.019,i%2?.081:.049,.018).multiplyScalar(size*rise)
          }
          continue
        }
        if(w.shape==='beak'){
          part.visible=i<3&&r>=0&&r<.26&&flag!=='dodge'&&!!a.fx[0].n&&!a.fx[0].blocked
          if(part.visible){
            const angle=(i-1)*1.14
            model.localToWorld(part.position.set(0,.59*h,-.09*h))
            part.position.lerp(arena.camera.position,.032)
            part.position.x+=side*size*(.06+r*.38)*Math.cos(angle)
            part.position.y+=size*(.06+r*.38)*Math.sin(angle)
            part.rotation.set(0,0,side*angle-Math.PI/2)
            part.scale.set(.012,.043,.012).multiplyScalar(size*(1-r/.26))
          }
          continue
        }
        part.visible=w.shot!=='roar'&&w.shot!=='pip'&&r>=0&&flag!=='dodge'&&!['duang','card','silk','bottle','ladle','bell'].includes(w.shape)
        if(!part.visible)continue
        const theta=i*Math.PI/4+.25, radius=size*(.07+.32*r)
        part.position.copy(end)
        part.position.x+=radius*Math.cos(theta)
        part.position.y+=radius*Math.sin(theta)+size*(.16*r-.34*r*r)
        part.position.z+=.08
        if(w.shape==='rake'||w.shape==='pump'){
          part.rotation.set(0,0,theta-Math.PI/2)
          part.scale.set(.016,i%2?.044:.073,.015).multiplyScalar(size*(1-r))
          continue
        }
        if(w.shape==='eggshell'){
          part.rotation.set(0,0,theta-Math.PI/2)
          part.scale.set(.032,i%2?.092:.157,.03).multiplyScalar(size*(1-r))
          continue
        }
        part.rotation.set(theta,r*5,theta+r*4)
        part.scale.set(.035,.073,.026).multiplyScalar(size*(1-r))
      }
      if(w.shape==='mic'){
        for(let i=0;i<5;i++){
          const meter=parts[9+i]
          meter.visible=!model.userData.animatedVocal&&p<.55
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
      if(w.shape==='bamboo'&&!ctx.reduced){
        if(!pandaSheets.has(model))pandaSheets.set(model,teachers.get(model)?.())
        pandaSheets.get(model)?.(0,side,palmPose(Math.min(1,p/.6),Math.max(0,r),side))
      }
      if(w.shape==='thunderFists'){
        const stance=fistFrame(p,side)
        horses.get(model)?.(0,side,stance)
        if(target?.visible){
          const height=target.userData.height
          target.localToWorld(end.set(-side*.093*height,(flag==='dodge'?1.19:.72)*height,-.11*height))
        }
        for(const [i,{x,y}] of stance.hands.entries()){
          const charge=parts[i?9:0],arc=parts[10+i],reach=punchReach(i,p)
          charge.visible=p<.68
          const wrist=model.userData.horseWrists?.[i]
          if(wrist)charge.position.copy(wrist)
          else charge.position.set(x*h,y*h,.044-.16*y*h)
          charge.position.applyMatrix4(model.matrixWorld)
          charge.rotation.z=(i?-1:1)*p*5
          charge.scale.setScalar(size*(.088+.012*Math.sin(53*p+3*i)+.024*reach)*ease((.68-p)/.13))
          arc.visible=p<.704
          arc.position.copy(charge.position)
          const delta=directionVector.subVectors(end,arc.position)
          if(!i)delta.y+=.055
          const length=delta.length()
          const along=Math.atan2(delta.y,Math.hypot(delta.x,delta.z))
          const yaw=-Math.atan2(delta.z*side,delta.x*side)
          arc.rotation.set(0,yaw,side*along+(i?1:-1)*(.86+.23*Math.sin(44*p))*(1-reach),'YXZ')
          const width=size*(.23+(i?.54:.23)*reach)*ease((.704-p)/.1)
          arc.scale.set(side*(.115*size*(1-reach)+length*reach),i?-width:width,width)
        }
      }else if(w.melee&&w.id<20&&!['card','eggshell','bamboo','claw','comb','drill'].includes(w.shape)){
        const arc=parts.at(-1),q=w.shape==='duang'?stuntPose(p/.6,0,false).reach:ease((p-.31)/.29)
        arc.visible=p>(w.shape==='duang'?.354:.31)&&p<.6
        arc.position.lerpVectors(hand,end,q)
        if(w.shape!=='duang')arc.position.y+=Math.sin(q*Math.PI)*(w.shape==='glove'?-.14:w.shape==='beak'?0:.1)
        if(flag==='dodge')arc.position.z+=.34*q
        arc.scale.set(.09,.17,.09).multiplyScalar(size*(.6+q))
        if(w.shape==='duang'){
          arc.position.copy(hand)
          arc.scale.set(.04,.078,.034).multiplyScalar(size)
        }
        arc.rotation.z=side*(1-q)
        if(w.shape==='rake'){
          arc.visible=flag!=='dodge'&&p>.46&&r<.55
          arc.position.lerpVectors(hand,end,q)
          arc.quaternion.copy(arena.camera.quaternion)
          arc.scale.set(side*.097,.148,1).multiplyScalar(size*(.58+.42*q+.84*Math.max(0,r))*ease((.55-r)/.33))
        }
      }
    }
    function place(part,shot){
      if(!part||part.scale<=0)return
      const mesh=acquire(w,shot)
      if(shot&&(w.id>=20||w.shape==='mic'||w.shape==='ram'||w.shape==='ladle'))model.userData.flight=mesh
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
      if(shot&&w.shot==='pip'){
        mesh.quaternion.copy(arena.camera.quaternion)
        mesh.rotateZ(Math.atan2(end.y-hand.y,Math.abs(dx)+.01)*side)
      }
      if(shot&&w.shape==='mic'){
        mesh.quaternion.copy(arena.camera.quaternion)
        mesh.scale.setScalar(k*1.06)
      }
      if(shot&&(w.shot==='roar'||w.id>=9&&w.shot!=='orbit')){
        // 敌我两侧和纵向攻击都保持谱面朝向镜头。
        mesh.scale.setScalar(k)
        mesh.quaternion.copy(arena.camera.quaternion)
        mesh.rotateZ(w.shot==='roar'||w.shot==='pinkNote'?.12*Math.sin(part.progress*Math.PI*2):Math.atan2(end.y-hand.y,Math.abs(dx)+.36)*side+side*rz)
        if(w.id>=9&&side<0&&!['pinkNote','staffNote','roman'].includes(w.shot))mesh.scale.x*=-1
        if(w.shot==='key'){
          mesh.scale.setScalar(k*(.58+.52*ease(part.progress*4)))
          mesh.quaternion.copy(arena.camera.quaternion)
          mesh.rotateX(.24*Math.sin(Math.PI*part.progress))
        }
        if(w.shape==='battery')mesh.scale.multiplyScalar(.24)
        if(w.shot==='roman')mesh.quaternion.copy(arena.camera.quaternion)
        if(w.shot==='pulse'){
          const {u,drop,height}=mixerWave(p/.6)
          mesh.visible=u>0&&u<1
          mesh.position.lerpVectors(hand,end,u)
          mesh.position.y-=drop*h
          mesh.quaternion.copy(arena.camera.quaternion)
          mesh.scale.set(.59*h,height*h/.625,.44*h)
        }
        if(w.shot==='film'){
          const u=part.progress
          mesh.visible=u<1
          mesh.position.lerpVectors(hand,end,u)
          mesh.position.y+=h*(.14*Math.sin(Math.PI*u)+.095*(1-u)**4)
          mesh.quaternion.copy(arena.camera.quaternion)
          mesh.rotateZ(side*(.17-2*Math.PI*u))
          mesh.scale.setScalar(.55*size*(.12+.88*ease(u/.19)))
        }
      }
    }
    if(!w.origin)place(frame.hand,false)
    if(!ctx.reduced&&!['bottle','sword','silk','bell'].includes(w.shape)&&!held.has(model))place(frame.shot,true)
  }

  function update(ctx){
    const casts=activeCasts(ctx)
    let used=0
    if(!ctx.reduced)for(const a of casts)if(a.tigerPass&&arena.models.get(a.uid)?.visible){
      if(!passes[used])passes.push(mountPass(T,arena,clawAssets))
      const pass=passes[used++]
      pass.draw(arena.point(a.from),passPose(passTime(a,ctx.time),a.fx,a.uid,ctx.units.get(a.uid).max))
    }
    for(let i=used;i<passes.length;i++)passes[i].root.visible=false
    for(const mesh of active)mesh.visible=false
    active.length=0
    moving.clear()
    for(const [uid,model] of arena.models){
      const a=castOf(casts,uid)
      if(model.userData.popPrint){
        const hide=!!(a?.popReturn&&!ctx.reduced&&ctx.time>a.start&&ctx.time<a.finish&&
          [a.uid,a.target].every(id=>arena.models.get(id)?.visible&&arena.models.get(id).userData.popPrint?.naturalWidth))
        model.userData.popHidden=hide
        model.getObjectByName('uv-print').visible=model.getObjectByName('acrylic-cut').visible=!hide
      }
      model.userData.cheer?.(a?.rain&&!ctx.reduced?(ctx.time-a.start)/(a.finish-a.start):0)
      model.userData.gridPose?.(a?.grid&&!ctx.reduced?gridTime(a,ctx.time):0)
      if(model.userData.ironArt)model.userData.ironSide=0
      if(model.userData.id===41)model.userData.pearHand=null
      if((a?.pear||a?.pearCheer||a?.fistPair)&&uid===a.uid&&!ctx.reduced)
        model.userData.pearPose?.(Math.sign(a.to%8-a.from%8)||(a.side?-1:1))
      if(model.userData.rejectPose)model.userData.rejecting=false
      if(model.userData.lid!=null)model.userData.lid=a?.kettle&&!ctx.reduced?
        kettlePose(a.kettle,(ctx.time-a.start)/(a.finish-a.start)).lid:0
      if(a?.trap&&!ctx.reduced){
        if(uid===a.target)model.userData.pearPose?.(-a.trap.dir)
        if(uid===a.uid)model.userData.lid=trapPose(a.trap,(ctx.time-a.start)/(a.finish-a.start)).lid
      }
      if(model.userData.id===30)model.userData.extending=!!(!ctx.reduced&&a?.moveId===30&&a.type==='cast'&&ctx.time<a.impact)
      if(model.userData.id===23)model.userData.thrown=!!(a?.parting&&!ctx.reduced&&partingFrame(a,ctx.time).blade>0)
      if(model.userData.id===32)model.userData.slate=!ctx.reduced&&a?.moveId===32?
        Math.round(4*ngPose(ngTime(a,ctx.time)).clap):!ctx.reduced&&a?.keepTake?
        Math.round(4*keepPose(danceTime(a,ctx.time)).clap):!ctx.reduced&&a?.takes?.length?
        Math.round(4*takePose(takeTime(a,ctx.time),a.takes.length>1).clap):0
      if(model.userData.id===25)model.userData.boxing=!!(!ctx.reduced&&((a?.boxing?.length||a?.fistPair)&&a.target===uid||a?.upper&&a.uid===uid)&&ctx.time>=a.start&&ctx.time<a.finish)
      const lob=a?.alley&&!ctx.reduced?ctx.time-a.start:null
      let royal=null
      if(!ctx.reduced&&a&&model.userData.id===1){
        if(a.royal||a.reinforce||a.popcorn&&uid===a.target)royal=ctx.time-a.start
        if(a.penalty&&uid===a.uid)royal=Math.max(0,(ctx.time-a.start-.375)*1.42)
      }
      if(royals.has(model)){
        const birth=!ctx.reduced&&model.userData.id===10&&ctx.events.find(e=>e.target===uid&&e.type==='egg'&&e.action?.royal)
        const raise=!ctx.reduced&&a?.eggBomb&&ctx.time<a.impact&&model.userData.id===10?bombPose(bombTime(a,ctx.time)).flap:null
        royals.get(model)?.(birth?ctx.time-birth.time:royal,raise)
      }
      if(model.userData.id===17||model.userData.id===30){
        const combined=!!(a?.mechFusion&&!ctx.reduced&&ctx.time>a.start&&ctx.time<a.finish&&
          arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible)
        model.userData.combined=combined
        model.getObjectByName('uv-print').visible=model.getObjectByName('acrylic-cut').visible=!combined
        for(const wing of wings.get(model)??[])wing.visible=!combined
        for(const arm of model.userData.mechArms??[])arm.fist.visible=!combined
      }
      const boosted=!ctx.reduced&&a?.boost&&ctx.time<a.finish&&
        arena.models.get(a.uid)?.visible&&arena.models.get(a.target)?.visible&&
        arena.models.get(a.uid)?.userData.rewindPrint?.naturalWidth&&arena.models.get(a.target)?.userData.rewindPrint?.naturalWidth
      if(model.userData.id===40&&model.userData.rewindPrint?.naturalWidth){
        model.getObjectByName('uv-print').visible=model.getObjectByName('acrylic-cut').visible=!boosted
      }
      geese.get(model)?.(lob,null,boosted||!ctx.reduced&&!!a?.pecks&&ctx.time<a.finish)
      const counter=a?.counter&&!ctx.reduced?(ctx.time-a.start)*2:null
      const side=counter!=null?Math.sign(arena.point(a.from).x-arena.point(a.to).x)||(a.side?-1:1):1
      const cooking=a?.eggSpa&&!ctx.reduced?bathTime(a,ctx.time):null
      const spa=a?.taiji==='taiSpring'&&!ctx.reduced
      if((a?.storm||a?.ward||spa)&&!ctx.reduced){
        const dir=a.side?-1:1,t=ctx.time-a.start
        if(uid===a.uid){
          if(!pandaSheets.has(model))pandaSheets.set(model,teachers.get(model)?.())
          pandaSheets.get(model)?.(0,dir,spa?wardPose(spaTime(a,ctx.time),dir):a.ward?wardPose(wardTime(a,ctx.time),dir):teacherPose(t,dir))
        }else horses.get(model)?.(0,dir,masterPose(t,dir))
      }else if(a?.snap&&!ctx.reduced&&a.snap.horse===uid){
        const dir=a.side?-1:1
        horses.get(model)?.(0,dir,whipPose(snapClock(ctx.time-a.start,a.snap),dir,a.snap.whips.length))
      }else if((a?.whip||a?.guard)&&!ctx.reduced&&a.uid===uid){
        const dir=a.side?-1:1
        const t=(ctx.time-a.start)/(a.finish-a.start)
        horses.get(model)?.(0,dir,a.guard?guardPose(t,dir):whipPose(t,dir,a.whip.length))
      }else horses.get(model)?.(counter,side)
      if(!(a?.storm||a?.ward||spa)||ctx.reduced)pandaSheets.get(model)?.(null,1)
      const seller=melons.get(model)
      if(seller){
        const dir=a?.side?-1:1
        if(a?.market==='weigh'&&!ctx.reduced)seller(weighTime(a,ctx.time),dir,null,true)
        else if(a?.market==='tap'&&!ctx.reduced){
          const toward=Math.sign(arena.point(a.to).x-arena.point(a.from).x)||dir
          seller(heldMelon(ripeTime(ctx.time,a)),toward)
        }else if(a?.market==='share'&&!ctx.reduced)seller((ctx.time-a.start)/(a.finish-a.start),dir,shareRolls(a.fx,a))
        else seller(a?.market==='split'&&!ctx.reduced?melonClock(ctx.time,a):null,dir)
      }
      singers.get(model)?.((a?.song||a?.concert||a?.encore||a?.triple)&&!ctx.reduced?ctx.time-a.start:null,a?.concert,a?.encore,a?.triple)
      if(a?.gateBall&&!ctx.reduced&&uid===a.uid)
        springs.get(model)?.(0,side,false,0,pinchPose((ctx.time-a.start)/(a.impact-a.start)))
      else if(a?.tigerPass&&!ctx.reduced&&model.userData.id===20)
        springs.get(model)?.(0,side,false,0,passPose(passTime(a,ctx.time),a.fx,uid,ctx.units.get(uid).max))
      else if(cooking!=null&&a.uid===uid)springs.get(model)?.(0,a.side?-1:1,false,0,cookPose(cooking))
      else if(spa&&a.target===uid)springs.get(model)?.(spaTime(a,ctx.time),a.side?-1:1,true)
      else springs.get(model)?.(null)
      model.userData.flight=null
      if(model.userData.strike?.shape==='mirror')streetPrints.get(model)?.(null)
      if(model.userData.strike?.shot==='comet'){
        const farm=!ctx.reduced&&a?.type==='cast'&&a.moveId===35&&a.uid===uid
        streetPrints.get(model)?.(farm?farmPose((ctx.time-a.start)/(a.finish-a.start)):null)
      }
      if(model.userData.id===26){
        const phase=a?.type==='cast'&&a.moveId===26&&a.uid===uid&&!ctx.reduced?descentTime(a,ctx.time):0
        const pose=phase>.07&&phase<1?{descent:phase}:a?.timeDuet&&!ctx.reduced?duetPose(duetTime(a,ctx.time)):null
        streetPrints.get(model)?.(pose,pose?.descent?(a.side?-1:1):pose?Math.sign(a.from%8-a.to%8)||(a.side?1:-1):1)
      }
      if(model.userData.id===21){
        const pose=a?.rhyme&&!ctx.reduced&&uid===a.uid?rhymePose((ctx.time-a.start)/(a.finish-a.start),a.rhyme):null
        model.userData.micLift=pose?.lift??0
        model.userData.braid=pose?.sway??0
        model.userData.braidSwing=pose?.sway??0
      }
      if(model.userData.meal)model.userData.meal.visible=!(cooking!=null&&uid===a.target&&serving(cooking))
      if(model.userData.meal)model.userData.meal.lunch=!ctx.reduced&&a?.type==='cast'&&a.moveId===31&&uid===a.uid&&serving(bathTime(a,ctx.time))
      const night=a?.night&&!ctx.reduced?(ctx.time-a.start)/(a.finish-a.start):null
      const roasting=a?.type==='cast'&&a.moveId===39&&a.uid===uid&&!ctx.reduced
      const skewerPose=roasting?roastPose:a?.chili&&a.uid===uid&&!ctx.reduced?chiliPose:null
      model.userData.tossSkewer?.(night,skewerPose?.((ctx.time-a.start)/(a.finish-a.start),a.side))
      const grill=a?.grill&&!ctx.reduced?(ctx.time-a.start)/(a.finish-a.start):null
      if(a?.moveId===29&&uid===a.uid&&!ctx.reduced&&model.userData.conduct){
        const pose=orderPose(orderTime(ctx.time,a.start,a.impact,a.finish),a.side)
        model.userData.conduct(null,pose.turn,pose.palm)
      }else model.userData.conduct?.(grill)
      if(claws.has(model))moveClaws(model,0,1,false,night!=null?nightPose(night,false):grill!=null?grillPose(grill,true):
        a?.deck&&!ctx.reduced?deckPose((ctx.time-a.start)/(a.finish-a.start)):null)
      if(wings.has(model)){
        combo(model,0,0)
        const birth=!ctx.reduced&&casts.find(c=>c.ruling?.[0]?.target===uid)
        if(!ctx.reduced&&a?.fx[0]?.moveId===17){
          const {grip,angle,recoil}=salvoPose(salvoTime(a,ctx.time))
          wings.get(model).forEach((pod,i)=>{
            const side=i?1:-1
            pod.rotation.z=side*angle
            const {fist}=model.userData.mechArms[i]
            fist.position.y+=(.052*grip-.022*recoil)*model.userData.height
            fist.rotation.z=-side*.42*grip
          })
        }else if(birth){
          const {spread}=mechPose(rulingTime(birth,ctx.time))
          wings.get(model).forEach((pod,i)=>{pod.rotation.z=(i?1:-1)*.96*spread})
        }
      }
      if(dancers.has(model)){
        const angle=a?.keepTake&&!ctx.reduced?keepPose(danceTime(a,ctx.time)).angle:a?.peonies&&!ctx.reduced?courtDance(danceTime(a,ctx.time)).angle:0
        dancers.get(model).forEach((m,i)=>m.rotation.z=(i?1:-1)*angle)
      }
      if(model.userData.id===8){
        const swing=!ctx.reduced&&a?.takes?.length?takePose(takeTime(a,ctx.time),a.takes.length>1).drive:0
        const pose=!ctx.reduced&&a?.dragon&&a.uid===uid?dragonPose(a,ctx.time):null
        model.userData.swing=pose?.punch??swing
        model.userData.bounce=pose?-.32*pose.load+Math.sin(pose.r*13)*Math.exp(-4*pose.r):0
      }
      if(model.userData.id===7){
        model.userData.open=model.userData.spread=0
        model.userData.hornLight=0
        model.userData.vibrato=0
        model.userData.heaven=0
        model.userData.meadow=0
        if(!ctx.reduced&&a?.dub==='stereo'){
          const t=stereoTime(a,ctx.time),{open}=stereoPose(t,'rightVoice')
          Object.assign(model.userData,{open,spread:open,hornLight:open,vibrato:open*Math.sin(83*t)})
        }
        if(!ctx.reduced&&a?.boxing){
          const t=ctx.time-a.start,{shout,win}=boutPose(t,a.boxing)
          Object.assign(model.userData,{open:shout,spread:shout,hornLight:shout,
            vibrato:shout*Math.sin(69*t),meadow:win})
        }
        if(!ctx.reduced&&(a?.heaven||a?.type==='cast'&&a.moveId===7)){
          const {open,spread,hornLight,vibrato}=a.heaven?
            heavenPose(heavenTime(a,ctx.time)):meadowPose(meadowTime(a,ctx.time))
          Object.assign(model.userData,{open,spread,hornLight,vibrato,meadow:spread,heaven:a.heaven?spread:0})
        }
      }
      const item=held.get(model)
      if(!item)continue
      const {mesh,w}=item
      if(model.userData.animatedTrainee){
        // 救场与合拍沿用原有传球轨迹，手臂随练习生整帧绘制。
        if(ctx.reduced||!(a?.shoulder||a?.alley||a?.hatchShot||a?.song||a?.counter)){
          mesh.visible=false
          continue
        }
      }
      if(w.shape==='hoop'){
        model.userData.flight=mesh
        mesh.scale.setScalar(.39*model.userData.height)
        if(!ctx.reduced&&a?.type==='cast'&&a.moveId===24&&a.id===24){
          const h=model.userData.height,dir=Math.sign(a.to%8-a.from%8)||(a.side?-1:1)
          const t=buzzerTime(a,ctx.time),pose=buzzerPose(t,dir)
          streetPrints.get(model)?.(pose,dir)
          mesh.name='held-streetball'
          mesh.visible=pose.size>0
          mesh.scale.multiplyScalar(pose.size)
          mesh.rotation.set(-.17,0,-pose.spin)
          mesh.position.set(pose.bx*h,(pose.by+.103)*h,.08-.16*pose.by*h)
          if(pose.u>0&&t<=buzzerHit){
            model.localToWorld(hand.copy(mesh.position))
            const victim=arena.models.get(a.target)
            if(victim?.visible){
              const y=victim.userData.height*.59
              victim.localToWorld(end.set(0,y,-.16*y))
              end.lerp(arena.camera.position,.022)
            }else{
              end.copy(arena.point(a.to))
              end.y+=.59*h
            }
            mesh.position.lerpVectors(hand,end,pose.u)
            mesh.position.y+=pose.arc*h
            model.worldToLocal(mesh.position)
          }
          continue
        }
        const serving=a?.streetPass&&!ctx.reduced&&arena.models.get(a.uid)?.visible
        streetPrints.get(model)?.(serving?(ctx.time-a.start)/(a.finish-a.start):null,a?.side?-1:1)
        if(serving){mesh.visible=false;continue}
      }
      const ball=w.shape==='basketball'
      mesh.visible=!ball||ctx.reduced||!a?.dunk
      mesh.name=ball?'held-ball':w.shot==='mail'?'held-letter':w.shape==='phone'?'held-phone':w.shape==='hoop'?'held-streetball':'held-egg'
      if(ball){
        mesh.scale.setScalar(.43)
        if(counter!=null){
          const {goal,victim}=a.counter,home=arena.point(a.from),h=model.userData.height
          const dir=Math.sign(arena.point(goal).x-home.x)||(a.side?-1:1)
          const center=item.shoot(0,dir,0,home,null,null,null,counter)
          const {pass,send,hit,fade}=counterFlight(counter)
          mesh.position.fromArray(center).multiplyScalar(h)
          if(counter>.23&&counter<1.53){
            const partner=arena.models.get(a.target),v=partner.userData.height
            const {x,y}=counterFrame(counter,side)
            const grip=partner.localToWorld(new T.Vector3(x*v,y*v,.025))
            model.worldToLocal(grip)
            if(counter<1.28){
              mesh.position.lerp(grip,pass)
              mesh.position.y+=.65*pass*(1-pass)
            }else{
              mesh.position.lerpVectors(grip,new T.Vector3(dir*.193,1.251,.12).multiplyScalar(h),send)
              mesh.position.y+=1.76*send*(1-send)
            }
          }else if(counter>=1.76&&counter<2.115){
            const end=arena.point(goal).clone()
            end.y=arena.models.get(victim).userData.height*.81
            mesh.position.set(dir*.516,.535,.098).multiplyScalar(h).lerp(model.worldToLocal(end),hit)
          }
          mesh.visible=fade>0
          mesh.scale.setScalar(.43*fade)
          mesh.rotation.set(-.32,.24,.55+side*Math.PI*6*ease(counter/1.92))
          continue
        }
        if(a?.song&&!ctx.reduced){
          const {passes,goal,victim}=a.song,t=ctx.time-a.start
          const home=arena.point(a.from),h=model.userData.height
          const dir=Math.sign(arena.point(goal).x-home.x)||(a.side?-1:1)
          const center=item.shoot(songShot(t),dir,0,home,null,null,t)
          mesh.position.fromArray(center).multiplyScalar(h)
          const pass=relay(t,passes.length),shot=shotArc(t)
          if(pass){
            const grip=i=>{
              const peer=arena.models.get(passes[i]?.target)
              if(!peer)return new T.Vector3().fromArray(model.userData.ball)
              const v=peer.userData.height
              return model.worldToLocal(peer.localToWorld(new T.Vector3(.24*dir*v,.552*v,.144)))
            }
            mesh.position.lerpVectors(grip(pass.i-1),grip(pass.i),pass.u)
            mesh.position.y+=pass.arc
          }else if(t>=1.47&&t<2.04){
            const {u,arc}=shot
            const start=new T.Vector3(dir*takeoff[0],takeoff[1],takeoff[2]).multiplyScalar(h)
            const end=arena.point(goal).clone()
            end.y=arena.models.get(victim).userData.height+.065
            end.z-=.1
            mesh.position.lerpVectors(start,model.worldToLocal(end),u)
            mesh.position.y+=arc
          }
          const {fade}=shot
          mesh.visible=fade>0
          mesh.scale.setScalar(.43*fade)
          mesh.rotation.set(-.32,.24,.55+dir*Math.min(t,1.9)*4*Math.PI/1.9)
          continue
        }
        if(a?.hatchShot&&!ctx.reduced){
          const t=ctx.time-a.start,h=model.userData.height
          const hits=a.hatchShot,dir=Math.sign(arena.point(hits[0].cell).x-model.position.x)||(a.side?-1:1)
          const center=item.shoot(shotPhase(t),dir)
          mesh.position.fromArray(center).multiplyScalar(h)
          const {index,u,arc,fade}=flight(t,hits.length)
          if(index>=0){
            const head=hit=>{
              const v=arena.point(hit.cell).clone()
              v.y=arena.models.get(hit.id).userData.height+ .07
              v.z-=.11
              return model.worldToLocal(v)
            }
            const from=index?head(hits[index-1]):new T.Vector3(dir*takeoff[0],takeoff[1],takeoff[2]).multiplyScalar(h)
            mesh.position.lerpVectors(from,head(hits[index]),u)
            mesh.position.y+=arc
          }
          mesh.visible=fade>0
          mesh.scale.setScalar(.43*fade)
          mesh.rotation.set(-.32,.24,.55+dir*Math.max(0,t-.39)*13)
          continue
        }
        const charge=a?.shoulder&&!ctx.reduced?(ctx.time-a.start)/(a.finish-a.start):null
        const home=(a?.dunk&&model.userData.slamPose)||charge!=null||lob!=null?arena.point(a.from):null
        const dir=lob!=null?Math.sign(arena.point(a.alley.cell).x-home.x)||(a.side?-1:1):1
        const center=item.shoot(0,dir,0,home,charge,lob)
        if(lob!=null)passBall(T,mesh,model,arena.models.get(a.target),center,lob)
        else if(charge!=null)mesh.position.fromArray(center).multiplyScalar(model.userData.height)
        else mesh.position.fromArray(model.userData.ball)
        mesh.rotation.set(-.32,.24,.55+(charge??0)*Math.PI*4+(lob==null?0:dir*Math.PI*2*ease(lob/.535)))
      }else{
        const h=model.userData.height
        mesh.position.set(w.origin[0]*h,w.origin[1]*h,-.16*w.origin[1]*h+.022)
        mesh.rotation.set(-.17,0,0)
        if(w.shape==='scepter'){
          const {dx,dy}=command(royal??0)
          const [x,y]=staffTip(model.userData.printTier,dx!==0||dy!==0)
          mesh.position.set((x+dx/675)*h,(y-dy/675)*h,-.16*(y-dy/675)*h+.022)
          const fade=royal==null||!a.royal||!a.fx.some(e=>e.type==='egg')||royal<.27?1:ease((royal-1.13)/.14)
          mesh.visible=!model.userData.animatedEmperor&&fade>0
          mesh.scale.setScalar(.255*fade)
        }
        if(w.shape==='comb'){
          mesh.name='held-wig'
          mesh.scale.setScalar(h)
          if(a?.parting&&!ctx.reduced)mesh.visible=partingFrame(a,ctx.time).hair===0
          if(a?.dash&&!ctx.reduced){
            const {stretch,toss}=dashFrame(a,ctx.time)
            const dir=Math.sign(a.dash.hit.to%8-a.dash.hit.from%8)||(a.side?-1:1)
            mesh.position.x-=dir*h*.085*stretch
            mesh.position.y+=h*(.05*stretch+.23*toss)
            mesh.rotation.z+=dir*(.31*stretch-.19*toss)
          }
        }
        if(w.shot==='mail'){
          mesh.rotation.z=.29
          mesh.scale.setScalar(.27*h)
          foldLetter(mesh,0)
          if(a?.postpone&&!ctx.reduced&&arena.models.get(a.target)?.visible){
            const clock=arena.models.get(a.target),size=clock.userData.height
            const {lift,reach,bump}=postponePose(postponeTime(a,ctx.time))
            const y=.685*size
            clock.localToWorld(end.set(0,y,-.16*y))
            end.lerp(arena.camera.position,.02)
            mesh.position.lerp(model.worldToLocal(end),reach)
            mesh.position.y+=h*(.16*Math.sin(Math.PI*reach)+.072*lift)
            mesh.rotation.z+=.27*lift
            model.getWorldQuaternion(facing).invert().multiply(arena.camera.quaternion)
            mesh.quaternion.slerp(facing,reach)
            mesh.rotateZ(-.08*reach)
            mesh.scale.setScalar((.27*h*(1-reach)+.77*size*reach)*(1+.12*bump))
          }
        }
        if(w.shape==='hoop'){
          // 从斜俯视镜头看，球心向前离开印刷面时需要同步抬高。
          mesh.position.z+=.058
          mesh.position.y+=.103*h
        }
        if(w.shape==='phone'&&a?.phone==='scan'&&!ctx.reduced){
          const {lift,scan,surprise}=scanner(weighTime(a,ctx.time))
          mesh.position.x+=.045*h*lift
          mesh.position.y+=h*((.11-.132*scan)*lift+.057*surprise)
          mesh.position.z+=.038+.098*lift
          mesh.rotation.z=-.22+(.34-.58*scan)*lift
          mesh.rotateY(.72*lift)
        }else if(w.shape==='phone'&&a?.phone==='screen'&&!ctx.reduced){
          const {lift,point}=pricePose(priceTime(a,ctx.time))
          mesh.position.x-=.047*h*lift
          mesh.position.y+=.077*h*lift
          mesh.position.z+=.038+.038*lift
          mesh.rotation.z=-.22+.29*lift+.14*point
          mesh.rotateY(.56*lift)
        }else if(w.shape==='phone'&&a?.phone==='band'&&!ctx.reduced){
          const {look,lift,launch}=bandPose(bandTime(a,ctx.time))
          mesh.position.x+=h*(.045*look-.082*lift)
          mesh.position.y+=h*(.106*lift+.026*launch-.016*look)
          mesh.position.z+=.038+.026*lift
          mesh.rotation.z=-.22+.48*lift-.16*look+.10*launch
          mesh.rotateY(-.58*look)
        }else if(w.shape==='phone'&&a?.phone==='voice'&&!ctx.reduced){
          const {lift,wrist}=voicePose(voiceTime(a,ctx.time))
          // 上举时下沿仍在虎口内，向外侧让出面部。
          mesh.position.x-=.056*h*lift
          mesh.position.y+=.097*h*lift
          mesh.position.z+=.038+.025*lift
          mesh.rotation.z=-.22+.37*lift+wrist
        }else if(w.shape==='phone'){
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
      if(a.type==='attack'&&!arena.models.get(a.uid)?.userData.animatedTrainee){
        moving.add(a.uid)
        pose(a,ctx,preview)
      }
    }
    if(!preview&&!casts.length&&ctx.phase==='battle'){
      for(const [uid,model] of arena.models){
        const u=ctx.units.get(uid)
        if(model.visible&&u?.hp&&!model.userData.animatedTrainee&&!moving.has(uid))idle(u,model)
      }
    }
  }
  function dispose(){
    for(const bin of pool.values())for(const mesh of bin.items)mesh.removeFromParent()
    active.length=0
    pool.clear()
    for(const pass of passes)pass.root.removeFromParent()
    for(const asset of clawAssets)asset.dispose()
    clawAssets.clear()
    elbowArc.dispose()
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
