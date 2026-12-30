import {arenaView,contactShadows} from '../showcase3d/arena/scene.mjs'
import {populateVenue,redrawSpots} from '../showcase3d/arena/venue.mjs'
import {createPlateFactory} from '../showcase3d/arena/pieces.mjs'
import {createMotion} from '../showcase3d/arena/motion.mjs'
import {createEffects} from '../showcase3d/arena/effects.mjs'
import {createArms} from './arms.mjs'
import {jersey,letterCut,pincers,wigCut,shortFur,wingPods,sleeves} from './prints.mjs'
import {riceCut,chopCut} from '../attack-art.mjs'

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
function playerPrint(image,id){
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
    ctx.fill(sticks);ctx.fill(egg)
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
    // 遥控器上沿贴着帽檐。沿拇指和指尖抠掉旧道具，手机离手后不留外壳。
    ctx.scale(c.width/317,c.height/425)
    ctx.fill(new Path2D('M38 180 L42 150 Q66 158 96 160 L87 189 L81 194 L76 214 L71 232 L65 232 L68 217 L73 203 L69 196 L72 191 Q66 177 42 185 Z'))
    return c
  }
  if(id===3){
    // 沿马抱锅右拳的轮廓裁去锅身和露在拳外的两截柄。
    ctx.scale(c.width/627,c.height/627)
    ctx.fill(new Path2D(`M377 268 L404 243 L441 224 L488 181 H620 V454 H480
      L474 385 Q475 368 443 359 L419 354 L417 348 L389 336 Z
      M404 444 L415 411 Q432 408 437 427 L431 458 Z`))
    ctx.globalCompositeOperation='destination-over'
    ctx.fillStyle='#3b1d28'
    ctx.strokeStyle='#160e19'
    ctx.lineWidth=4
    const hoof=new Path2D('M414 398 Q400 431 441 428 L454 404 Z')
    ctx.fill(hoof)
    ctx.stroke(hoof)
    return c
  }
  if(id===1){
    // 沿 627 像素原稿的金色杖托上沿留口，杖杆与手指仍属印刷面。
    ctx.scale(c.width/627,c.height/627)
    ctx.fill(new Path2D('M450 134 H533 V210 L516 216 Q489 208 460 216 L450 206 Z'))
    return c
  }
  ctx.scale(c.width/1500,c.height/1500)
  ctx.translate(0,810)
  ctx.fill(new Path2D(`M60 207 L142 184 Q158 222 183 195
    Q211 225 231 194 Q238 148 254 146 L259 179
    C266 216 318 200 316 172 L315 113 L349 110
    C355 190 432 183 412 125 L405 95
    Q438 92 457 118 Q475 146 501 135 L484 168
    L455 201 L458 249 Q394 305 492 337 L508 360 L498 385
    Q465 388 470 425 L424 460 L345 492 L60 491 Z`))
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
  function fetchPrint(id,source){
    if(!images.has(id)){
      const entry={ready:false}
      entry.request=Promise.resolve(source??load(id)).then(image=>{
        entry.ready=true
        return [0,1,3,4,13,15,16,17,19,24,31].includes(id)?playerPrint(image,id):image
      },error=>{
        if(images.get(id)===entry)images.delete(id)
        throw error
      })
      images.set(id,entry)
    }
    return images.get(id).request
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
    const ids=new Set(roster.map(u=>u.id))
    const waiting=new Set([...ids].filter(id=>!images.get(id)?.ready))
    if(waiting.size)progress('download')
    await Promise.all([...ids].map(async id=>{
      const source=preloaded?.get(id)
      preloaded?.delete(id)
      await Promise.race([fetchPrint(id,source),stopped])
      if(active()&&waiting.delete(id))progress(waiting.size?'download':undefined)
    }))
    if(!active())return false
    stopLoading=null
    let start=performance.now()
    for(const u of roster){
      let model=models.get(u.uid)
      if(!model||model.userData.id!==u.id||model.userData.side!==u.side){
        const image=await fetchPrint(u.id)
        if(!active())return false
        model=make(u,image)
        remember(model,owned,renderer)
        arms.prepare(u,model,image)
        progress()
        if(performance.now()-start>16){
          await yieldFrame()
          if(!active())return false
          start=performance.now()
        }
      }
      next.set(u.uid,model)
    }
    for(const [id,m] of models)if(next.get(id)!==m)m.removeFromParent()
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
  function compose(ctx){
    if(ctx.frame.after.demoAttack){
      // 试招同排对练。按双方实际格距取景，血条、命中文字和点选共享这份投影。
      const [left,right]=ctx.frame.after.units
      const span=Math.abs(left.pos%8-right.pos%8)+3
      const length=Math.min(width/span,height/3)*20.6
      const m=camera.projectionMatrix
      m.elements[0]=2*length/width
      m.elements[5]=2*length/height
      m.elements[8]=(left.pos%8+right.pos%8-7)/span
      m.elements[9]=.12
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
  function draw(ctx,{selected,hover:over}){
    // 结拍时以落盘快照为准，清掉最后一击尚未衰减完的位移、投射物和退场残影。
    if(ctx.time>=ctx.duration&&ctx.events.length)ctx={...ctx,events:[]}
    const plan=ctx.phase==='plan'
    highlight(selection,plan?selected:null)
    highlight(hover,plan&&over!==selected?over:null)
    motion.update(ctx)
    scene.updateMatrixWorld()
    arms.update(ctx)
    // 样板战自带一套通用飞球。只替换其出手，保留受击、援护与大招。
    effects.update(ctx.actions.some(a=>a.type==='attack')?
      {...ctx,actions:ctx.actions.filter(a=>a.type!=='attack')}:ctx)
    compose(ctx)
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
