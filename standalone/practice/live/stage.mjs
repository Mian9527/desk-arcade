import {upperPose,upperTime} from '../red-uppercut.mjs'
import {clearEgg} from '../royal.mjs'
import {horsePrint} from '../counter-pass.mjs'
import {arenaView,contactShadows} from '../showcase3d/arena/scene.mjs'
import {populateVenue,redrawSpots} from '../showcase3d/arena/venue.mjs'
import {createPlateFactory} from '../showcase3d/arena/pieces.mjs'
import {createMotion} from '../showcase3d/arena/motion.mjs'
import {createEffects} from '../showcase3d/arena/effects.mjs'
import {createArms} from './arms.mjs'
import {printTier,printKey,jersey,letterCut,pincers,wigCut,shortFur,wingPods,mechFists,sleeves} from './prints.mjs'
import {riceCut,chopCut} from '../attack-art.mjs'
import {cutArms} from '../jump-shot.mjs'
import {createSpriteFighter} from './sprite-fighter.mjs'
import {emperorSprites} from './emperor-sprites.mjs'
import {vocalSprites} from './vocal-sprites.mjs'
import {horseSprites} from './horse-sprites.mjs'
import {melonSprites} from './melon-sprites.mjs'
import {ramSprites} from './ram-sprites.mjs'
import {dragonSprites} from './dragon-sprites.mjs'

// 拖动前可直接抓住头部。松开时只看球场平面，否则前排的头会挡住后排的落点。
export function projectCells(arena,units){
  const lineup=new Map()
  for(const unit of units)if(unit.hp>0)lineup.set(unit.pos,unit)
  return Array.from({length:48},(_,pos)=>{
    const center=arena.point(pos)
    const {x,y}=arena.project(center)
    const at=(dx,h,dz)=>{
      const point=center.clone().set(center.x+dx,h,center.z+dz)
      const p=arena.project(point)
      return [p.x,p.y]
    }
    const points=[at(-.5,0,-.5),at(.5,0,-.5),at(.5,0,.5),at(-.5,0,.5)]
    const {uid,id,side}=lineup.get(pos)??{}
    const h=arena.models.get(uid)?.userData.height
    const head=h?at(0,h,-.17*h):null
    const face=h?at(0,.68*h,-.116*h):null
    return {pos,x,y,points,head,face,uid,id,side}
  })
}

export function hitCell(cells,x,y,withFaces=false){
  if(!Number.isFinite(x)||!Number.isFinite(y))return null
  if(withFaces)for(const {pos,points,head,face} of cells){
    if(!face)continue
    const rx=(points[1][0]-points[0][0])*.29,ry=(face[1]-head[1])*.97
    if(((x-face[0])/rx)**2+((y-face[1])/ry)**2<=1)return pos
  }
  for(const {pos,points:[a,b,c,d]} of cells){
    if(y<a[1]||y>d[1])continue
    const k=(y-a[1])/(d[1]-a[1])
    if(x>=a[0]+k*(d[0]-a[0])&&x<=b[0]+k*(c[0]-b[0]))return pos
  }
  return null
}

// 落点贴在地面上，倾斜和缩放由同一台相机处理，不覆盖角色。
function marker(T,name,tint){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{tint:{value:new T.Color(tint)}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform vec3 tint;
      void main(){
        vec2 q=abs(p)-.404;
        float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.055;
        float aa=max(fwidth(d),.003);
        float edge=1.-smoothstep(.010,.019+aa,abs(d));
        float inside=1.-smoothstep(-aa,aa,d);
        float corner=smoothstep(.26,.34,min(abs(p.x),abs(p.y)));
        gl_FragColor=vec4(mix(tint,vec3(1.),.6*corner),max(.23*inside,edge));
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material)
  mesh.name=name
  mesh.renderOrder=-10
  mesh.visible=false
  return mesh
}

function remember(root,owned,renderer){
  root.traverse(m=>{
    if(!m.isMesh)return
    if(m.isInstancedMesh)owned.add(m)
    owned.add(m.geometry)
    owned.add(m.material)
    const texture=m.material.map
    if(texture&&!owned.has(texture)){
      owned.add(texture)
      renderer.initTexture?.(texture)
    }
  })
}

async function yieldFrame(){
  if(globalThis.scheduler?.yield)return scheduler.yield()
  await new Promise(resolve=>setTimeout(resolve,0))
}

// 在生成刀模之前沿原稿指尖、裤腿和鞋面剔除篮球。印刷面与透明外壳只取一次相同的剪影。
function playerPrint(image,id,star){
  if(image.data)return image
  const c=document.createElement('canvas')
  c.width=image.naturalWidth
  c.height=image.naturalHeight
  const ctx=c.getContext('2d')
  ctx.drawImage(image,0,0)
  ctx.globalCompositeOperation='destination-out'
  if(id===31){
    const egg=new Path2D(riceCut),sticks=new Path2D(chopCut)
    const layer=document.createElement('canvas')
    layer.width=140;layer.height=76
    const pen=layer.getContext('2d')
    pen.translate(-81,-28);pen.clip(egg);pen.drawImage(image,0,0)
    const full=document.createElement('canvas')
    full.width=c.width;full.height=c.height
    full.getContext('2d').drawImage(image,0,0)
    full.egg=layer
    full.emptyBox=c
    ctx.fill(sticks)
    full.noSticks=document.createElement('canvas')
    full.noSticks.width=c.width;full.noSticks.height=c.height
    full.noSticks.getContext('2d').drawImage(c,0,0)
    ctx.fill(egg)
    ctx.globalCompositeOperation='destination-over'
    ctx.fillStyle='#ffeed3'
    ctx.beginPath();ctx.ellipse(150,79,59,22,0,0,Math.PI*2);ctx.fill()
    return full
  }
  if(id===19){
    ctx.globalCompositeOperation='source-atop'
    ctx.fillStyle='#60091db0'
    c.sleeves=sleeves.map(cut=>{
      const layer=document.createElement('canvas')
      layer.width=279;layer.height=434
      const path=new Path2D(cut),pen=layer.getContext('2d')
      pen.clip(path);pen.drawImage(image,0,0)
      ctx.fill(path)
      return layer
    })
    return c
  }
  if(id===17){
    c.fusionSource=image
    ctx.save()
    ctx.globalCompositeOperation='source-atop'
    ctx.fillStyle='#242942'
    c.mechFists=mechFists.map(({x,y,cut})=>{
      const layer=document.createElement('canvas')
      layer.width=80;layer.height=96
      const pen=layer.getContext('2d'),path=new Path2D(cut)
      pen.translate(40-x,48-y)
      pen.clip(path);pen.drawImage(image,0,0)
      ctx.fill(path)
      return layer
    })
    ctx.restore()
    c.pods=wingPods.map(({x,y,cut})=>{
      const layer=document.createElement('canvas')
      layer.width=96;layer.height=160
      const pen=layer.getContext('2d')
      pen.translate(48-x,24-y)
      const path=new Path2D(cut)
      pen.clip(path)
      pen.drawImage(image,0,0)
      ctx.fill(path)
      return layer
    })
    return c
  }
  if(id===16){
    const layer=document.createElement('canvas')
    layer.width=220;layer.height=112
    const hair=layer.getContext('2d'),cut=new Path2D(wigCut)
    hair.translate(-47,-13)
    hair.clip(cut)
    hair.drawImage(image,0,0)
    c.wig=layer
    ctx.fill(cut)
    ctx.globalCompositeOperation='destination-over'
    for(const [color,d] of [...shortFur].reverse()){
      ctx.fillStyle=color
      ctx.fill(new Path2D(d))
    }
    return c
  }
  if(id===15){
    c.jaws=pincers.map(({x,y,edges})=>edges.map(edge=>{
      const layer=document.createElement('canvas')
      layer.width=layer.height=180
      const pen=layer.getContext('2d')
      pen.translate(90-x,90-y)
      const path=new Path2D(edge)
      pen.clip(path)
      pen.drawImage(image,0,0,325,420)
      ctx.fill(path)
      return layer
    }))
    return c
  }
  if(id===13){
    ctx.scale(c.width/334,c.height/425)
    ctx.fill(new Path2D(letterCut))
    return c
  }
  if(id===24){
    ctx.globalCompositeOperation='source-over'
    ctx.scale(c.width/320,c.height/440)
    ctx.fillStyle='#cb440f'
    ctx.fill(new Path2D(jersey))
    ctx.fillStyle='#ff812d'
    ctx.fill(new Path2D('M138 195H186L169 274H145L162 216H138Z'))
    return c
  }
  if(id===4){
    if(star>1)return c
    // 遥控器上沿贴着帽檐。沿拇指和指尖抠掉旧道具，手机离手后不留外壳。
    ctx.scale(c.width/317,c.height/425)
    ctx.fill(new Path2D('M38 180 L42 150 Q66 158 96 160 L87 189 L81 194 L76 214 L71 232 L65 232 L68 217 L73 203 L69 196 L72 191 Q66 177 42 185 Z'))
    return c
  }
  if(id===3){
    if(star===1)horsePrint(ctx,c)
    return c
  }
  if(id===1){
    if(star===1)clearEgg(ctx,c)
    return c
  }
  cutArms(c,star)
  return c
}

// 一个游戏页面始终只有一个 WebGL 上下文。布阵、战斗和回看共享场地，
// 仅按实际局面的 uid 增删模型，形象相同的立绘、刀模和底座会再次使用。
export function createStage(T,{canvas,load,venue=populateVenue(T,[])}){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.outputColorSpace=T.SRGBColorSpace
  const view=arenaView(T),scene=new T.Scene(),models=new Map()
  const {camera,point,project}=view
  const selection=marker(T,'selection',0xffda52),hover=marker(T,'hover',0x77ffea)
  const shadow=contactShadows(T,models,96) // 允许退场中的板与刚占同格的援军短暂同屏。
  const key=new T.DirectionalLight(0xfff6de,1.35)
  key.position.set(-4,8,5)
  const rim=new T.DirectionalLight(0x9dc9ff,1.1)
  rim.position.set(3,4,-5)
  scene.background=new T.Color(0x11112a)
  scene.add(key,rim,new T.HemisphereLight(0xf5f7ff,0x8472e3,1.5),
    venue,shadow.mesh,selection,hover)
  const owned=new Set(),images=new Map()
  remember(scene,owned,renderer)
  const make=createPlateFactory(T)
  const arena={scene,camera,renderer,models,point,project,resize,frameInterval,prepare,warm,draw,actorAt,cancel,dispose}
  const motion=createMotion(T,arena),effects=createEffects(T,arena),arms=createArms(T,arena)
  const sprites=createSpriteFighter(T,arena)
  const emperors=emperorSprites(T,arena)
  const vocalists=vocalSprites(T,arena)
  const masters=horseSprites(T,arena)
  const vendors=melonSprites(T,arena)
  const rams=ramSprites(T,arena)
  const dragons=dragonSprites(T,arena)
  arena.weapons=arms.active
  let width=0,height=0,dpr=0,spots='',generation=0,ready=false,disposed=false
  let cells=null,focal=0,tilt=0,units=[],displayed=null,stopLoading=null
  let closeup=false,sampling=1.5,slow=0

  function resize(w,h){
    if(!w||!h)return
    // 1 倍屏先细绘再缩小，保住立牌线稿与细长武器。放大后总像素仍封顶。
    const ratio=Math.min(Math.max(globalThis.devicePixelRatio||1,sampling),2,Math.sqrt(3700000/(w*h)))
    if(w===width&&h===height&&dpr===ratio)return
    dpr=ratio
    if(renderer.setDrawingBufferSize)renderer.setDrawingBufferSize(w,h,dpr)
    else{
      renderer.setPixelRatio(dpr)
      renderer.setSize(w,h,false)
    }
    if(w===width&&h===height)return
    width=w
    height=h
    view.resize(w,h)
    cells=null
  }
  // 只看实际播放的帧间隔。持续低于约 28 帧再撤掉额外采样，本场不反复分配画布。
  function frameInterval(ms){
    if(ms<=0||sampling===1||dpr<=Math.max(1,globalThis.devicePixelRatio||1))return
    slow=ms>36?slow+1:Math.max(0,slow-2)
    if(slow<16)return
    sampling=1
    resize(width,height)
  }
  function fetchPrint(id,source,star=1){
    const key=printKey(id,star)
    if(!images.has(key)){
      const entry={ready:false}
      entry.request=Promise.resolve(source??load(id,star)).then(image=>{
        entry.ready=true
        return [0,1,3,4,13,15,16,17,19,24,31].includes(id)?playerPrint(image,id,star):image
      },error=>{
        if(images.get(key)===entry)images.delete(key)
        throw error
      })
      images.set(key,entry)
    }
    return images.get(key).request
  }
  function warm(ids){
    return Promise.all([...new Set(ids)].map(id=>fetchPrint(id)))
  }
  function cancel(){
    generation++
    stopLoading?.()
    stopLoading=null
    // 只保留已解码图。手动离开后再试，不等待上一次没有返回的请求。
    for(const [id,entry] of images)if(!entry.ready)images.delete(id)
  }
  async function prepare(score,progress=()=>{},preloaded){
    stopLoading?.()
    const stopped=new Promise(resolve=>{stopLoading=resolve})
    const ticket=++generation
    const active=()=>!disposed&&ticket===generation
    const roster=score.match.frames.at(-1).after.units
    const next=new Map()
    const ids=new Map(roster.map(u=>[printKey(u.id,printTier(u)),u]))
    const waiting=new Set([...ids.keys()].filter(id=>!images.get(id)?.ready))
    if(waiting.size)progress('download')
    await Promise.all([...ids].map(async ([id,u])=>{
      const source=preloaded?.get(id)
      preloaded?.delete(id)
      await Promise.race([fetchPrint(u.id,source,printTier(u)),stopped])
      if(active()&&waiting.delete(id))progress(waiting.size?'download':undefined)
    }))
    if(!active())return false
    const animate=roster.some(u=>u.id===0&&u.boss==null&&!u.chick)&&await Promise.race([sprites.ready(),stopped])
    const animateEmperor=roster.some(u=>u.id===1&&u.boss==null&&!u.chick)&&await Promise.race([emperors.ready(),stopped])
    const animateVocal=roster.some(u=>u.id===2&&u.boss==null&&!u.chick)&&await Promise.race([vocalists.ready(),stopped])
    const animateHorse=roster.some(u=>u.id===3&&u.boss==null&&!u.chick)&&await Promise.race([masters.ready(),stopped])
    const animateMelon=roster.some(u=>u.id===6&&u.boss==null&&!u.chick)&&await Promise.race([vendors.ready(),stopped])
    const animateRam=roster.some(u=>u.id===7&&u.boss==null&&!u.chick)&&await Promise.race([rams.ready(),stopped])
    const animateDragon=roster.some(u=>u.id===8&&u.boss==null&&!u.chick)&&await Promise.race([dragons.ready(),stopped])
    if(!active())return false
    stopLoading=null
    let start=performance.now()
    for(const u of roster){
      let model=models.get(u.uid)
      if(!model||model.userData.id!==u.id||model.userData.side!==u.side||model.userData.printTier!==printTier(u)){
        const image=await fetchPrint(u.id,null,printTier(u))
        if(!active())return false
        model=make(u,image,printKey(u.id,printTier(u)))
        model.userData.rewindPrint=image
        model.userData.printTier=printTier(u)
        remember(model,owned,renderer)
        model.userData.animatedTrainee=animate&&u.id===0&&u.boss==null&&!u.chick
        model.userData.animatedEmperor=animateEmperor&&u.id===1&&u.boss==null&&!u.chick
        model.userData.animatedVocal=animateVocal&&u.id===2&&u.boss==null&&!u.chick
        model.userData.animatedHorse=animateHorse&&u.id===3&&u.boss==null&&!u.chick
        model.userData.animatedMelon=animateMelon&&u.id===6&&u.boss==null&&!u.chick
        model.userData.animatedRam=animateRam&&u.id===7&&u.boss==null&&!u.chick
        model.userData.animatedDragon=animateDragon&&u.id===8&&u.boss==null&&!u.chick
        arms.prepare(u,model,image)
        if(model.userData.animatedTrainee)sprites.prepare(model)
        if(model.userData.animatedEmperor)emperors.prepare(model)
        if(model.userData.animatedVocal)vocalists.prepare(model)
        if(model.userData.animatedHorse)masters.prepare(model)
        if(model.userData.animatedMelon)vendors.prepare(model)
        if(model.userData.animatedRam)rams.prepare(model)
        if(model.userData.animatedDragon)dragons.prepare(model)
        // 镜像队员共用材质，逐个写入当前立牌的返场高度，保留各自的原画回调。
        const layers=['uv-print','acrylic-cut']
        if(model.userData.animatedTrainee)layers.push('sprite-fighter')
        if(model.userData.animatedEmperor)layers.push('emperor-sprite')
        if(model.userData.animatedVocal)layers.push('vocal-sprite')
        if(model.userData.animatedHorse)layers.push('horse-sprite')
        if(model.userData.animatedMelon)layers.push('melon-sprite')
        if(model.userData.animatedRam)layers.push('ram-sprite')
        if(model.userData.animatedDragon)layers.push('dragon-sprite')
        for(const name of layers){
          const art=model.getObjectByName(name),paint=art.onBeforeRender
          art.onBeforeRender=function(...args){
            paint.apply(this,args)
            const stop=this.material.uniforms.timeStop
            if(stop&&stop.value!==(model.userData.timeStop||0)){
              stop.value=model.userData.timeStop||0
              this.material.uniformsNeedUpdate=true
            }
            const loss=this.material.uniforms.signalLoss
            if(loss&&loss.value!==(model.userData.signalLoss||0)){
              loss.value=model.userData.signalLoss||0
              this.material.uniformsNeedUpdate=true
            }
            const noise=this.material.uniforms.tvNoise
            if(noise&&noise.value!==(model.userData.tvNoise||0)){
              noise.value=model.userData.tvNoise||0
              this.material.uniformsNeedUpdate=true
            }
            const sand=this.material.uniforms.sand.value
            const {sandReveal=1,sandLift=0}=model.userData
            if(sand.x!==sandReveal||sand.y!==sandLift){
              sand.set(sandReveal,sandLift)
              this.material.uniformsNeedUpdate=true
            }
          }
        }
        progress()
        if(performance.now()-start>16){
          await yieldFrame()
          if(!active())return false
          start=performance.now()
        }
      }
      next.set(u.uid,model)
    }
    for(const [id,m] of models)if(next.get(id)!==m){
      sprites.release(m)
      emperors.release(m)
      vocalists.release(m)
      masters.release(m)
      vendors.release(m)
      rams.release(m)
      dragons.release(m)
      m.removeFromParent()
    }
    models.clear()
    for(const [id,m] of next){
      if(!m.parent)scene.add(m)
      models.set(id,m)
    }
    units=roster
    cells=null
    view.setScore(score)
    const hot=score.match.spots??[]
    if(hot.join(',')!==spots){
      if(venue.getObjectByName('court-floor'))redrawSpots(venue,hot)
      spots=hot.join(',')
    }
    if(!ready){
      // 当前 Three 版的 compileAsync 会在定时器里继续访问已销毁的材质。
      // 只提交公开的 compile，交还一轮主线程后再检查是否仍需要首帧。
      renderer.compile?.(scene,camera)
      progress()
      await yieldFrame()
      if(!active())return false
      ready=true
    }
    return true
  }
  function highlight(mesh,pos){
    mesh.visible=Number.isInteger(pos)&&pos>=0&&pos<48
    if(!mesh.visible)return
    mesh.position.copy(point(pos))
    mesh.position.y=.012
  }
  function compose(ctx,deckPreview,melonPreview,verdictPreview,dragonPreview,teamPreview,boostPreview){
    if(ctx.frame.upperPreview){
      const length=Math.min(width/4.25,height/3.76),m=camera.projectionMatrix
      m.elements[0]=2*length*20.6/width
      m.elements[5]=2*length*20.6/height
      m.elements[8]=0
      m.elements[9]=.53
      camera.projectionMatrixInverse.copy(m).invert()
      closeup=true
      return
    }
    if(ctx.frame.fistPreview){
      const m=camera.projectionMatrix,length=Math.min(width/5.2,height/4.55)
      m.elements[0]=2*length*20.6/width
      m.elements[5]=2*length*20.6/height
      m.elements[8]=-length/width
      m.elements[9]=.24
      camera.projectionMatrixInverse.copy(m).invert()
      closeup=true
      return
    }
    if(ctx.frame.cheerPreview){
      const m=camera.projectionMatrix,length=Math.min(width/4.5,height/3.58)
      m.elements[0]=2*length*20.6/width
      m.elements[5]=2*length*20.6/height
      m.elements[8]=-3*length/width
      m.elements[9]=.35
      camera.projectionMatrixInverse.copy(m).invert()
      closeup=true
      return
    }
    if(ctx.frame.overloadPreview&&ctx.frame.after.units.length===2)teamPreview=true
    if(melonPreview&&ctx.frame.actions.some(a=>a.type==='cast'&&a.moveId===35)){
      // 给头顶母舰和后排空投留出空间。
      const m=camera.projectionMatrix,length=Math.min(width/7.1,height/5.45)*20.6
      m.elements[0]=2*length/width
      m.elements[5]=2*length/height
      m.elements[8]=0
      m.elements[9]=.58
      camera.projectionMatrixInverse.copy(m).invert()
      closeup=true
      return
    }
    if(dragonPreview||boostPreview){
      const kettle=boostPreview&&ctx.frame.actions.some(a=>a.kettle)
      const length=(kettle?Math.min(width/6.45,height/4.45):boostPreview?Math.min(width/7.85,height/5.05):Math.min(width/6.35,height/4.2))*20.6
      const m=camera.projectionMatrix
      m.elements[0]=2*length/width
      m.elements[5]=2*length/height
      m.elements[8]=(kettle?3:boostPreview?1:2)*length/(width*20.6)
      m.elements[9]=.18
      camera.projectionMatrixInverse.copy(m).invert()
      closeup=true
      return
    }
    if(deckPreview||melonPreview||verdictPreview){
      // 试招保留两侧队友和瓜籽落点，给举瓜留出上沿。
      const length=(deckPreview?Math.min(width/5.4,height/4.1):Math.min(width/6.75,height/4.8))*20.6
      const m=camera.projectionMatrix
      m.elements[0]=2*length/width
      m.elements[5]=2*length/height
      m.elements[8]=0
      m.elements[9]=.18
      camera.projectionMatrixInverse.copy(m).invert()
      closeup=true
      return
    }
    if(teamPreview||ctx.frame.after.demoAttack){
      // 试招同排对练。按双方实际格距取景，血条、命中文字和点选共享这份投影。
      const [left,right]=ctx.frame.after.units
      const retake=teamPreview&&left.id===8&&right.id===32
      const span=retake?4.42:Math.abs(left.pos%8-right.pos%8)+(teamPreview?2.25:3)
      const length=Math.min(width/span,height/(teamPreview?2.4:3))*20.6
      const m=camera.projectionMatrix
      m.elements[0]=2*length/width
      m.elements[5]=2*length/height
      m.elements[8]=(retake?-1:left.pos%8+right.pos%8-7)*(teamPreview?length/(20.6*width):1/span)
      m.elements[9]=ctx.frame.overloadPreview?.14:teamPreview?.08+1.53*length/(20.6*height):.12
      camera.projectionMatrixInverse.copy(m).invert()
      closeup=true
      return
    }
    if(closeup){
      view.resize(width,height)
      closeup=false
    }
    view.frame(models,ctx)
  }
  function draw(ctx,{selected,hover:over,deckPreview,melonPreview,verdictPreview,dragonPreview,teamPreview,boostPreview}){
    // 结拍时以落盘快照为准，清掉最后一击尚未衰减完的位移、投射物和退场残影。
    if(ctx.time>=ctx.duration&&ctx.events.length)ctx={...ctx,events:[]}
    const plan=ctx.phase==='plan'
    highlight(selection,plan?selected:null)
    highlight(hover,plan&&over!==selected?over:null)
    motion.update(ctx)
    scene.updateMatrixWorld()
    vocalists.update(ctx)
    masters.update(ctx)
    vendors.update(ctx)
    rams.update(ctx)
    dragons.update(ctx)
    arms.update(ctx)
    sprites.update(ctx)
    emperors.update(ctx)
    // 样板战自带一套通用飞球。只替换其出手，保留受击、援护与大招。
    effects.update(ctx.actions.some(a=>a.type==='attack')?
      {...ctx,actions:ctx.actions.filter(a=>a.type!=='attack')}:ctx)
    compose(ctx,deckPreview,melonPreview,verdictPreview,dragonPreview,teamPreview,boostPreview)
    const upper=!ctx.reduced&&ctx.casts?.find(a=>a.upper)
    if(upper){
      const {shake}=upperPose(upperTime(upper,ctx.time),upper.upper)
      const m=camera.projectionMatrix
      m.elements[9]+=.026*shake
      camera.projectionMatrixInverse.copy(m).invert()
      if(shake)closeup=true
    }
    shadow.update()
    renderer.render(scene,camera)
    displayed=ctx.units
    // 镜头未改变时保留整组坐标，外部无需每帧重排 48 个 DOM 按钮。
    const matrix=camera.projectionMatrix.elements
    if(!cells||focal!==matrix[0]||tilt!==matrix[9]){
      focal=matrix[0]
      tilt=matrix[9]
      cells=projectCells(arena,units)
    }
    return cells
  }
  // 只在指针命中测试时计算面部位置。移动和起跳期间不靠拍末格子猜目标，
  // 也不为这些动作每帧重排 48 个键盘按钮。
  function actorAt(x,y){
    let pos=null,closest=1
    const probe=new T.Vector3()
    for(const [uid,model] of models){
      const unit=displayed?.get(uid)
      if(!unit?.hp||!model.visible)continue
      const {height:h,radius:r}=model.userData
      probe.set(0,.68*h,-.116*h).applyMatrix4(model.matrixWorld)
      const face=project(probe)
      probe.x+=.82*r*model.scale.x
      probe.y+=.36*h*model.scale.y
      const edge=project(probe)
      const d=((x-face.x)/(edge.x-face.x))**2+((y-face.y)/(edge.y-face.y))**2
      if(d<closest){closest=d;pos=unit.pos}
    }
    return pos
  }
  function dispose(){
    if(disposed)return
    disposed=true
    cancel()
    motion.dispose()
    effects.dispose()
    arms.dispose()
    sprites.dispose()
    emperors.dispose()
    vocalists.dispose()
    masters.dispose()
    vendors.dispose()
    rams.dispose()
    dragons.dispose()
    for(const resource of owned)resource.dispose()
    owned.clear()
    images.clear()
    models.clear()
    displayed=null
    scene.clear()
    renderer.dispose()
    renderer.forceContextLoss?.()
  }
  return arena
}
