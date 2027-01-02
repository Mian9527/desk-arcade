import {printPaint} from '../showcase3d/arena/pieces.mjs'
import {activeCasts,castOf} from '../showcase3d/arena/motion.mjs'
import {melonClock,biteAt,taps} from '../melon-shot.mjs'
import {ripeTime,heldMelon} from '../ripe-shot.mjs'
import {weighTime,slapAt} from '../weigh-stage.mjs'

// 原图、裁切范围、鞋底对齐后的目标高度
export const melonPoses={
  ready:['ready',59,40,636,958,990],
  rise:['ready',827,6,634,993,1023],
  inhale:['inhale',36,13,680,998,980],
  puff:['inhale',801,6,692,1004,1005],
  spit:['spit',21,31,762,975,975],
  blink:['spit',810,10,690,996,980],
  wind:['wind',66,8,611,1011,1000],
  knock:['wind',814,8,614,1011,1000],
  hold:['hold',46,6,642,1012,1000],
  lift:['hold',796,73,674,943,950],
  overhead:['overhead',51,5,629,1010,1114],
  send:['overhead',722,87,790,929,1030],
  release:['release',19,8,733,1003,1000],
  push:['release',776,7,735,1003,1000],
  lower:['lower',16,38,747,964,935],
  roll:['lower',784,76,713,920,922],
  bite:['bite',36,5,673,1011,1000],
  eat:['bite',789,5,687,1012,1000],
  raise:['raise',41,6,659,1004,1000],
  slap:['raise',742,139,769,870,883]
}
const offset={spit:33,send:74,release:36,push:52,lower:92,roll:120,raise:35,slap:41}
const pages=[...new Set(Object.values(melonPoses).map(p=>p[0]))]
const knocks=[[0,'hold'],[.08,'wind'],[taps[0],'knock'],[.29,'wind'],[taps[1],'knock'],[.49,'hold']]
export const melonClips={
  idle:[[0,'ready'],[.22,'rise'],[.53,'ready'],[.86,'blink'],[.96,'ready']],
  attack:[[0,'inhale'],[.44,'puff'],[1,'spit'],[2,'blink'],[2.57,'ready']],
  split:[...knocks,[.6,'lift'],[.74,'overhead'],[.89,'send'],[1,'release'],[1.72,'push'],[2.39,'ready']],
  tap:knocks,
  share:[[0,'hold'],[.18,'lower'],[.39,'roll'],[.61,'push'],[.74,'bite'],[biteAt,'eat']],
  weigh:[[0,'push'],[.5,'raise'],[slapAt,'slap'],[1.12,'push'],[1.72,'ready']]
}
function pick(clip,t){
  return melonClips[clip].findLast(([start])=>start<=t)?.[1]??'ready'
}
export function melonFrame(a,time,reduced=false){
  if(reduced)return 'ready'
  if(!a||time<a.start||time>=a.finish)return pick('idle',time%1.2)
  if(a.type==='attack'){
    const t=time<a.release?(time-a.start)/(a.release-a.start):
      time<a.impact?1+(time-a.release)/(a.impact-a.release):2+(time-a.impact)/(a.finish-a.impact)
    return pick('attack',t)
  }
  switch(a.market){
    case 'split':return pick('split',melonClock(time,a))
    case 'tap':return pick('tap',heldMelon(ripeTime(time,a)))
    case 'share':return pick('share',(time-a.start)/(a.finish-a.start))
    case 'weigh':return pick('weigh',weighTime(a,time))
    default:return 'ready'
  }
}

const size=1152,lean=-.17,seat=.046
// 深蓝制服换为红色或金色，保持瓜皮和瓜瓤原色。
function uniform(im,tier){
  const sheet=document.createElement('canvas')
  sheet.width=im.width;sheet.height=im.height
  const c=sheet.getContext('2d')
  c.drawImage(im,0,0)
  const pixels=c.getImageData(0,0,im.width,im.height),d=pixels.data
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2]
    if(!d[i+3]||b<g+9||b<r+10)continue
    d[i]=b*1.66
    d[i+1]=tier===2?g*.65:b*1.24
    d[i+2]=r*.86
  }
  c.putImageData(pixels,0,0)
  return sheet
}

export function melonSprites(T,arena){
  const actors=new Map(),variants=new Map()
  let pending,images
  async function load(key){
    const path='art/melon-hd-'+key+'.png',im=new Image()
    im.src=typeof localArt==='undefined'?new URL(path,document.baseURI).href:localArt[path]
    await im.decode()
    return [key,im]
  }
  async function ready(){
    if(typeof Image==='undefined'||typeof document==='undefined')return false
    pending??=Promise.all(pages.map(load)).then(Object.fromEntries)
    try{images=await pending;return true}
    catch(error){pending=null;console.warn('瓜保熟动画加载失败',error);return false}
  }
  function prepare(model){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const material=printPaint(T,canvas),span=model.userData.height*1.12
    const mesh=new T.Mesh(new T.PlaneGeometry(span,span),material)
    mesh.name='melon-sprite'
    mesh.position.set(0,seat+span*.5,.045)
    mesh.rotation.x=lean
    for(const name of ['uv-print','acrylic-cut'])model.getObjectByName(name).visible=false
    model.userData.melonMouth=new T.Vector3()
    model.userData.melonLaunch=new T.Vector3()
    model.add(mesh)
    actors.set(model,{pen:canvas.getContext('2d'),mesh,span,last:''})
  }
  function draw(model,f,key,dir){
    const [page,x,y,w,h,height]=melonPoses[key]
    const tier=model.userData.printTier
    let im=images[page]
    if(tier>1){
      const variant=page+tier
      if(!variants.has(variant))variants.set(variant,uniform(im,tier))
      im=variants.get(variant)
    }
    const c=f.pen,scale=height/h
    const left=(size-w*scale)/2+(offset[key]??0),top=size-18-height
    c.clearRect(0,0,size,size)
    c.save()
    if(dir<0){c.translate(size,0);c.scale(-1,1)}
    c.drawImage(im,x,y,w,h,left,top,w*scale,height)
    c.restore()
    // 离手后仍用出手帧，避免弹道跟着收手帧跳动。
    function anchor(out,pose,px,py){
      const [,x,y,w,h,height]=melonPoses[pose],k=height/h*f.span/size
      const dy=(height+18-size*.5)*f.span/size-(py-y)*k
      out.set(dir*((px-x-w/2)*k+(offset[pose]??0)*f.span/size),seat+.5*f.span+dy*Math.cos(lean),.063+dy*Math.sin(lean))
    }
    anchor(model.userData.melonMouth,'spit',524,438)
    anchor(model.userData.melonLaunch,'send',1378,241)
    f.mesh.material.map.needsUpdate=true
    f.last=key+dir
  }
  function update(ctx){
    if(!actors.size)return
    const casts=activeCasts(ctx),actions=ctx.frame.after.demoAttack?ctx.sheet.actions:ctx.actions
    for(const [uid,model] of arena.models){
      const f=actors.get(model)
      if(!f||!model.visible)continue
      const a=castOf(casts,uid)??actions.find(a=>a.type==='attack'&&a.uid===uid&&ctx.time>=a.start&&ctx.time<a.finish)
      const key=melonFrame(a,ctx.time,ctx.reduced)
      let dir=model.userData.side?-1:1
      if(a?.market==='tap')dir=Math.sign(arena.point(a.to).x-arena.point(a.from).x)||dir
      if(a?.type==='attack')dir=Math.sign(a.to%8-a.from%8)||dir
      if(f.last!==key+dir)draw(model,f,key,dir)
    }
  }
  function release(model){
    const f=actors.get(model)
    if(!f)return
    f.mesh.material.map.dispose();f.mesh.material.dispose();f.mesh.geometry.dispose()
    f.mesh.removeFromParent()
    delete model.userData.melonLaunch
    delete model.userData.melonMouth
    actors.delete(model)
  }
  return {ready,prepare,update,release,dispose(){
    for(const model of actors.keys())release(model)
    variants.clear()
  }}
}
