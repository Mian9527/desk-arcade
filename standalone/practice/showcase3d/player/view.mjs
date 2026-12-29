import * as T from '../three.js'
import {views,details,fitFigure,arrangeCamera} from './lens.mjs'
import {photoStudio,soleShadow} from './studio.mjs'
import {createCourt} from './court.mjs'

const canvas=document.querySelector('#player')
const status=document.querySelector('#status')
const versions=document.querySelectorAll('[data-version]')
const toolbar=document.querySelector('.views')
const angles=document.querySelectorAll('[data-view]')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=T.MathUtils.clamp
const shortest=d=>((d+180)%360+360)%360-180

function mount(){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.9
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.VSMShadowMap
  renderer.shadowMap.autoUpdate=false
  const camera=new T.PerspectiveCamera(20,1,.18,72)
  const scene=new T.Scene()
  const {shade,platform}=photoStudio(T,renderer,scene)
  const court=createCourt(T)
  court.visible=false
  scene.add(court)
  const cache=new Map()
  let version,active,drag=null,anim=null,frame=0,board=false,zoom=1,loading=false
  let width=0,height=0,clearance=0
  let part=null
  let [yaw,pitch]=views.front
  function render(now){
    frame=0
    if(!width||!height||!active)return
    if(anim){
      const progress=clamp((now-anim.start)/anim.ms,0,1)
      const gain=progress*progress*(3-2*progress)
      yaw=anim.yaw+anim.dx*gain
      pitch=anim.pitch+anim.dy*gain
      if(progress>=1)anim=null
      else redraw()
    }
    arrangeCamera(T,camera,{width,height,yaw,pitch,board,part,zoom,clearance})
    renderer.render(scene,camera)
    status.hidden=true
    canvas.dataset.showing=version
    canvas.dataset.view=anim?'turning':anglesLabel()
  }
  function redraw(){
    if(!frame)frame=requestAnimationFrame(render)
  }
  function resize(){
    width=canvas.clientWidth
    height=canvas.clientHeight
    if(!width||!height)return
    clearance=height-toolbar.getBoundingClientRect().top+10
    renderer.setPixelRatio(Math.min(2,Math.sqrt(6_000_000/(width*height)),Math.max(devicePixelRatio,1.15)))
    renderer.setSize(width,height,false)
    redraw()
  }
  async function build(key){
    const {createPlayer}=await (key==='new'?import('./model.mjs'):import('./previous.mjs'))
    const model=await createPlayer(T)
    model.traverse(o=>{
      if(!o.isMesh)return
      o.castShadow=!o.material.transparent||o.material.opacity>.8
      o.receiveShadow=true
    })
    const group=fitFigure(T,model)
    return {group,shadow:soleShadow(T,renderer,group)}
  }
  async function show(key){
    if(version===key||loading)return
    loading=true
    try{
      if(!cache.has(key))cache.set(key,await build(key))
      if(active)scene.remove(active.group)
      active=cache.get(key)
      scene.add(active.group)
      shade.alphaMap=active.shadow
      shade.needsUpdate=true
      renderer.shadowMap.needsUpdate=true
      version=key
      for(const b of versions)b.setAttribute('aria-pressed',String(b.dataset.version===key))
      redraw()
    }catch(error){
      console.error(error)
      status.hidden=false
      status.textContent='模型未加载，请刷新页面'
    }finally{
      loading=false
    }
  }
  function anglesLabel(){
    for(const b of angles)if(b.getAttribute('aria-pressed')==='true')return b.dataset.view
    return 'free'
  }
  function mark(view){
    for(const b of angles)b.setAttribute('aria-pressed',String(b.dataset.view===view))
  }
  function spin(x,y,view=null){
    const dx=shortest(x-yaw),dy=clamp(y,board?28:part?-34:3,65)-pitch
    if(reduce.matches){yaw+=dx;pitch+=dy;anim=null}
    else anim={yaw,pitch,dx,dy,start:performance.now(),ms:Math.min(530,215+Math.hypot(dx,dy)*1.9)}
    mark(view||part)
    redraw()
  }
  function turn(step){
    spin((anim?anim.yaw+anim.dx:yaw)+step,pitch)
  }
  function choose(view){
    zoom=1
    const next=Object.hasOwn(details,view)?view:null
    const stageChanged=board!==(view==='board')
    const target=details[view]||views[view]
    if(stageChanged||part!==next){
      part=next
      board=view==='board'
      const studio=document.querySelector('#studio')
      if(stageChanged){
        platform.visible=!board
        court.visible=board
        studio.classList.toggle('board',board)
        renderer.shadowMap.needsUpdate=true
      }
      studio.classList.toggle('closeup',Boolean(part))
      yaw=target[0]
      pitch=target[1]
      anim=null
      mark(view)
      redraw()
    }else spin(...target,view)
  }
  for(const b of angles)b.addEventListener('click',()=>choose(b.dataset.view))
  for(const b of versions)b.addEventListener('click',()=>show(b.dataset.version))
  for(const b of document.querySelectorAll('[data-turn]'))b.addEventListener('click',()=>turn(Number(b.dataset.turn)))
  const pointers=new Map()
  function spacing(){
    const [a,b]=pointers.values()
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
  }
  function beginGesture(){
    if(pointers.size===2)drag={distance:spacing(),zoom}
    else if(pointers.size===1){
      const [point]=pointers.values()
      drag={...point,yaw,pitch}
    }else drag=null
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size===2)return
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    beginGesture()
    canvas.setPointerCapture(e.pointerId)
    anim=null
  })
  canvas.addEventListener('pointermove',e=>{
    const pointer=pointers.get(e.pointerId)
    if(!pointer)return
    pointer.x=e.clientX
    pointer.y=e.clientY
    if(pointers.size===2){
      scale(spacing()/drag.distance,drag.zoom)
      return
    }
    const dx=drag.x-e.clientX,dy=e.clientY-drag.y
    if(Math.abs(dx)+Math.abs(dy)<2)return
    yaw=drag.yaw+dx*180/Math.min(width*.82,height*.66)
    pitch=clamp(drag.pitch+dy*90/height,board?28:part?-34:3,65)
    if(!part&&anglesLabel()!=='free')mark(null)
    redraw()
  })
  canvas.addEventListener('lostpointercapture',e=>{
    if(pointers.delete(e.pointerId))beginGesture()
  })
  function scale(factor,initial=zoom){
    zoom=clamp(initial*factor,part?.34:board?.65:.75,part?2.6:board?2.3:1.055)
    redraw()
  }
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return
    e.preventDefault()
    const distance=clamp(e.deltaY*(e.deltaMode?16:1),-300,300)
    scale(Math.exp(-distance*.0012))
  },{passive:false})
  canvas.addEventListener('dblclick',()=>choose(part||(board?'board':'front')))
  canvas.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')turn(e.key==='ArrowLeft'?-15:15)
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')spin(yaw,pitch+(e.key==='ArrowUp'?8:-8))
    else if(e.key==='Home')choose('front')
    else if(e.key==='+'||e.key==='=')scale(1.2)
    else if(e.key==='-')scale(1/1.2)
    else return
    e.preventDefault()
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    status.hidden=false
    status.textContent='正在恢复灯光'
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    for(const row of cache.values())row.shadow=soleShadow(T,renderer,row.group)
    scene.add(active.group)
    shade.alphaMap=active.shadow
    shade.needsUpdate=true
    renderer.shadowMap.needsUpdate=true
    redraw()
  })
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  observer.observe(toolbar)
  resize()
  show(new URLSearchParams(location.search).get('edition')==='old'?'old':'new')
}

try{mount()}catch(error){
  console.error(error)
  status.textContent='需要支持 WebGL 的浏览器，请开启硬件加速后刷新'
}
