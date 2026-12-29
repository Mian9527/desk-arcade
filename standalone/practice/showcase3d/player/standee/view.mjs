import * as T from '../../three.js'
import {createAcrylic} from '../acrylic.mjs'
import {createCourt} from '../court.mjs'
import {studio,warmCourtAfterPaint} from './room.mjs'
import {poses,setupLens,boardSlots} from './lens.mjs'
import {clock} from './playback.mjs'
import {createCast} from './cast.mjs'

const $=s=>document.querySelector(s)
const canvas=$('#stage'),art=$('#art'),notice=$('#notice')
const main=$('main'),footer=$('footer'),timeline=$('#timeline')
const hold=$('#hold'),button=$('#try'),phase=$('#phase'),slider=$('#timeline input')
const full=$('#full')
const buttons=document.querySelectorAll('[data-angle]')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=T.MathUtils.clamp
const shortAngle=d=>((d+180)%360+360)%360-180

async function start(){
  await art.decode()
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.92
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(20,1,.15,90)
  const token=createAcrylic(T,art)
  const slots=boardSlots(T)
  const prepare=studio(T,renderer,scene,token)
  const court=createCourt(T,-1)
  court.visible=false
  scene.add(court,token)

  let [yaw,pitch]=poses.hero
  let width=0,height=0,zoom=1,frame=0,anim=null,top=0,bottom=0
  let angle='hero',cast,playback,explicitMotion=false
  function preference(){
    main.classList.toggle('reduced',reduce.matches)
    full.hidden=!reduce.matches
    explicitMotion=false
    step()
  }
  const step=()=>{if(!frame)frame=requestAnimationFrame(render)}
  function margins(){
    const compact=width<490||width<height
    top=compact?Math.max(68,$('h1').getBoundingClientRect().bottom+7):Math.min(82,height*.056)
    if(!timeline.hidden)top=Math.max(top,timeline.getBoundingClientRect().bottom+6)
    bottom=Math.max(height*.1,height-footer.getBoundingClientRect().top+Math.max(11,height*.025))
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(width!==w||height!==h){
      width=w
      height=h
      renderer.setPixelRatio(Math.min(2,Math.sqrt(6_000_000/(w*h)),Math.max(devicePixelRatio,1.2)))
      renderer.setSize(w,h,false)
    }
    margins()
    step()
  }
  function mark(name){
    angle=name
    for(const b of buttons)b.setAttribute('aria-pressed',String(name===b.dataset.angle))
  }
  function render(now){
    frame=0
    if(!width||!height)return
    if(anim){
      const t=clamp((now-anim.start)/anim.length,0,1)
      const s=t*t*(3-2*t)
      yaw=anim.x+anim.dx*s
      pitch=anim.y+anim.dy*s
      if(t===1)anim=null
      else step()
    }
    const shot=Boolean(playback?.active)
    if(shot){
      const t=playback.tick(now)
      const text=t===1?'落位':cast.update(t,reduce.matches&&!explicitMotion)
      if(t===1)cast.reset()
      if(phase.textContent!==text)phase.textContent=text
      slider.value=String(Math.round(t*1000))
      hold.classList.toggle('resume',!playback.playing)
      hold.setAttribute('aria-label',playback.playing?'暂停':t===1?'重播':'继续')
      if(playback.playing)step()
      if(t===1&&button.disabled){
        button.disabled=false
        button.querySelector('span').textContent='再放一次'
        main.classList.remove('casting')
      }
    }
    setupLens(T,camera,{width,height,yaw,pitch,zoom,top,bottom,board:court.visible,shot})
    prepare(camera,court.visible)
    renderer.render(scene,camera)
    if(!notice.hidden){
      notice.hidden=true
      warmCourtAfterPaint(renderer,scene,camera,court)
    }
    canvas.dataset.pose=anim?'turning':angle
  }
  function spin(x,y){
    const dx=shortAngle(x-yaw),dy=clamp(y,court.visible?24:2,63)-pitch
    if(reduce.matches){yaw+=dx;pitch+=dy;anim=null}
    else anim={x:yaw,y:pitch,dx,dy,start:performance.now(),length:215+1.65*Math.hypot(dx,dy)}
    step()
  }
  function choose(name){
    const board=name==='board'
    if(playback?.active){
      playback.stop()
      cast.reset()
      timeline.hidden=true
      main.classList.remove('casting','replay')
      button.disabled=false
      button.querySelector('span').textContent='再放一次'
    }
    mark(name)
    zoom=1
    if(court.visible!==board){
      court.visible=board
      main.classList.toggle('court',board)
      if(board)token.position.copy(slots.from)
      else token.position.set(0,0,0)
      yaw=poses[name][0]
      pitch=poses[name][1]
      anim=null
      step()
    }else spin(...poses[name])
    margins()
  }
  function run(fullMotion){
    if(playback?.playing||button.disabled)return
    explicitMotion=fullMotion
    button.disabled=true
    try{
      if(!cast){
        cast=createCast(T,{scene,token,...slots})
        playback=clock(cast.duration)
      }
      cast.reset()
      court.visible=true
      token.position.copy(slots.from)
      anim=null
      yaw=poses.cast[0]
      pitch=poses.cast[1]
      zoom=1
      mark('board')
      timeline.hidden=false
      main.classList.add('casting','court','replay')
      margins()
      playback.start(performance.now())
      step()
    }catch(error){
      console.error(error)
      button.disabled=false
      notice.hidden=false
      notice.textContent='未能加载技能，请刷新重试'
    }
  }
  function toggle(){
    if(!playback?.active)return
    if(playback.playing)playback.pause(performance.now())
    else playback.resume(performance.now())
    button.disabled=true
    main.classList.add('casting')
    step()
  }
  function seek(){
    if(!playback?.active)return
    playback.seek(Number(slider.value)/1000)
    button.disabled=true
    main.classList.add('casting')
    step()
  }
  function turn(degrees){
    mark('free')
    spin((anim?anim.x+anim.dx:yaw)+degrees,pitch)
  }
  for(const b of buttons)b.addEventListener('click',()=>choose(b.dataset.angle))
  for(const b of document.querySelectorAll('[data-turn]'))b.addEventListener('click',()=>turn(Number(b.dataset.turn)))
  button.addEventListener('click',()=>run(false))
  full.addEventListener('click',()=>run(true))
  reduce.addEventListener('change',preference)
  preference()
  hold.addEventListener('click',toggle)
  slider.addEventListener('pointerdown',()=>{if(playback?.playing)toggle()})
  slider.addEventListener('input',seek)
  button.disabled=false
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&playback?.playing)toggle()
  })
  const fingers=new Map()
  let drag=null
  function distance(){
    const [a,b]=fingers.values()
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
  }
  function begin(){
    if(fingers.size===2)drag={space:distance(),zoom}
    else if(fingers.size===1)drag={...fingers.values().next().value,yaw,pitch}
    else drag=null
  }
  function scale(z){
    zoom=clamp(z,.68,court.visible?2.4:1.85)
    step()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(fingers.size===2||e.button!==0)return
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    canvas.setPointerCapture(e.pointerId)
    anim=null
    begin()
  })
  canvas.addEventListener('pointermove',e=>{
    const finger=fingers.get(e.pointerId)
    if(!finger)return
    finger.x=e.clientX
    finger.y=e.clientY
    if(fingers.size===2){scale(drag.zoom*distance()/drag.space);return}
    const dx=drag.x-finger.x,dy=finger.y-drag.y
    if(Math.abs(dx)+Math.abs(dy)<2)return
    if(playback?.playing)toggle()
    yaw=drag.yaw+dx*180/Math.min(width*.82,height*.66)
    pitch=clamp(drag.pitch+dy*90/height,court.visible?24:2,65)
    if(angle!=='free')mark('free')
    step()
  })
  canvas.addEventListener('lostpointercapture',e=>{if(fingers.delete(e.pointerId))begin()})
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return
    e.preventDefault()
    scale(zoom*Math.exp(-.0012*clamp(e.deltaY*(e.deltaMode?16:1),-300,300)))
  },{passive:false})
  canvas.addEventListener('dblclick',()=>choose('hero'))
  canvas.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')turn(e.key==='ArrowLeft'?-15:15)
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')spin(yaw,pitch+(e.key==='ArrowUp'?8:-8))
    else if(e.key==='+'||e.key==='=')scale(zoom*1.2)
    else if(e.key==='-')scale(zoom/1.2)
    else if(e.key==='Home'||e.key==='Escape')choose('hero')
    else if(e.key===' '&&playback?.active)toggle()
    else return
    e.preventDefault()
  })
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  observer.observe(footer)
  observer.observe(timeline)
  resize()
}

start().catch(error=>{
  console.error(error)
  notice.textContent='立牌未加载，请确认浏览器已开启硬件加速后刷新'
})
