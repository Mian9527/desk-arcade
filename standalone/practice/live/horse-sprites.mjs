import {printPaint} from '../showcase3d/arena/pieces.mjs'
import {activeCasts,castOf} from '../showcase3d/arena/motion.mjs'
import {whipTimes} from '../whip-shot.mjs'
import {snapClock} from '../snap-shot.mjs'

// 图集名、裁切矩形、显示高度、左右腕点。以鞋底对齐，图集均为空手，不烘焙紫电和篮球。
export const horsePoses={
  ready:['ready',76,25,661,973,1000,198,506,586,650],
  rise:['ready',858,7,587,991,1023,954,458,1360,566],
  guard:['guard',50,18,666,986,954,323,525,483,525],
  coil:['guard',790,15,710,989,975,1040,643,1296,630],
  jab:['jab',44,5,681,997,977,218,528,550,611],
  punch:['jab',782,5,718,996,957,931,541,1437,448],
  spread:['spread',46,3,732,1012,1000,96,522,733,522],
  turn:['spread',854,3,621,1012,976,1168,461,1184,666],
  cross:['cross',70,12,643,999,960,474,470,326,474],
  reverse:['cross',821,12,650,999,976,1120,666,1210,461],
  high:['high',67,6,636,996,1020,154,253,547,621],
  sweep:['high',728,19,794,983,953,781,483,1302,669],
  split:['split',11,13,763,992,995,80,282,685,608],
  lift:['split',815,14,692,991,1034,886,150,1418,150],
  slam:['slam',42,61,698,937,881,342,941,438,941],
  gather:['slam',817,17,673,981,943,1098,640,1219,640],
  catch:['catch',65,4,650,1007,967,240,512,541,512],
  push:['catch',851,4,603,1013,1014,989,438,1350,525],
  low:['low',65,66,701,938,906,358,813,464,813],
  rest:['low',883,8,552,996,1030,1040,602,1309,602]
}
const pages=[...new Set(Object.values(horsePoses).map(p=>p[0]))]
// 每项为姿势开始时间。绝招和复读共用一套鞭法，复读按歌瓶的实际喊声换算时间。
const circle=[[0,'ready'],[.04,'spread'],[.092,'turn'],[.142,'cross'],[.19,'reverse']]
export const horseClips={
  idle:[[0,'ready'],[.18,'rise'],[.36,'ready'],[.54,'guard'],[.72,'ready'],[.9,'rise']],
  attack:[[0,'ready'],[.08,'guard'],[.2,'coil'],[.27,'jab'],[.406,'guard'],[.48,'punch'],[.7,'coil'],[.86,'ready']],
  whip:[...circle,[.25,'high'],[.331,'coil'],[.384,'punch'],[.468,'cross'],[.511,'sweep'],
    [.58,'reverse'],[.618,'split'],[.717,'lift'],[.797,'slam'],[.894,'gather'],[.96,'ready']],
  guard:[[0,'ready'],[.065,'guard'],[.155,'spread'],[.225,'reverse'],[.32,'cross'],[.397,'turn'],
    [.48,'catch'],[.58,'push'],[.806,'gather'],[.928,'ready']],
  counter:[[0,'ready'],[.17,'guard'],[.31,'catch'],[.5,'gather'],[.652,'turn'],[.818,'low'],
    [.975,'reverse'],[1.103,'catch'],[1.223,'push'],[1.59,'guard'],[1.96,'ready']],
  storm:[...circle.slice(0,4),[.19,'catch'],[.231,'push'],[.448,'gather'],[.59,'rest'],[1.1,'ready']]
}
function pick(clip,t){
  return horseClips[clip].findLast(([start])=>start<=t)?.[1]??'ready'
}

export function horseFrame(a,time,reduced=false){
  if(reduced)return 'ready'
  if(!a||time<a.start||time>=a.finish)return pick('idle',time%1.08)
  const elapsed=time-a.start,progress=elapsed/(a.finish-a.start)
  if(a.type==='attack'){
    const t=time<=a.impact?.6*elapsed/(a.impact-a.start):.6+.4*(time-a.impact)/(a.finish-a.impact)
    return pick('attack',t)
  }
  if(a.whip||a.snap){
    const t=a.snap?snapClock(elapsed,a.snap):progress
    const n=(a.whip??a.snap.whips).length
    // 被反伤中断后只收招，不能追加未命中的挥鞭。
    if(!n)return 'ready'
    if(n<5&&t>whipTimes[n-1]){
      const rest=t-whipTimes[n-1]
      return rest<.025?pick('whip',whipTimes[n-1]):rest<.145?'guard':'ready'
    }
    return pick('whip',t)
  }
  if(a.guard)return pick('guard',progress)
  if(a.counter)return pick('counter',elapsed*2)
  if(a.storm)return pick('storm',elapsed)
  return 'ready'
}

const size=1152,lean=-.17,seat=.046
// 只给青绿衣料、头带和鞋面换色，保留马鬃和拳带的原色及明暗。
function uniform(im,tier){
  const sheet=document.createElement('canvas')
  sheet.width=im.width;sheet.height=im.height
  const c=sheet.getContext('2d')
  c.drawImage(im,0,0)
  const pixels=c.getImageData(0,0,im.width,im.height),d=pixels.data
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2]
    if(!d[i+3]||g<r+12||b<r+10)continue
    const v=Math.max(g,b)
    d[i]=tier===2?r:v*.77
    d[i+1]=tier===2?v*.71:r*.85
    d[i+2]=v*1.28
  }
  c.putImageData(pixels,0,0)
  return sheet
}

export function horseSprites(T,arena){
  const actors=new Map(),variants=new Map()
  let pending,images
  async function load(key){
    const path='art/horse-hd-'+key+'.png',im=new Image()
    im.src=typeof localArt==='undefined'?new URL(path,document.baseURI).href:localArt[path]
    await im.decode()
    return [key,im]
  }
  async function ready(){
    if(typeof Image==='undefined'||typeof document==='undefined')return false
    pending??=Promise.all(pages.map(load)).then(Object.fromEntries)
    try{images=await pending;return true}
    catch(error){pending=null;console.warn('马抱锅动画加载失败',error);return false}
  }
  function prepare(model){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const material=printPaint(T,canvas),span=model.userData.height*1.12
    const mesh=new T.Mesh(new T.PlaneGeometry(span,span),material)
    mesh.name='horse-sprite'
    mesh.position.set(0,seat+span*.5,.045)
    mesh.rotation.x=lean
    for(const name of ['uv-print','acrylic-cut'])model.getObjectByName(name).visible=false
    model.userData.horseWrists=[new T.Vector3(),new T.Vector3()]
    model.add(mesh)
    actors.set(model,{pen:canvas.getContext('2d'),mesh,span,last:''})
  }
  function draw(model,f,key,dir){
    const [page,x,y,w,h,height,lx,ly,rx,ry]=horsePoses[key]
    const tier=model.userData.printTier
    let im=images[page]
    if(tier>1){
      const variant=page+tier
      if(!variants.has(variant))variants.set(variant,uniform(im,tier))
      im=variants.get(variant)
    }
    const c=f.pen,scale=height/h
    const left=(size-w*scale)/2,top=size-18-height
    c.clearRect(0,0,size,size)
    c.save()
    if(dir<0){c.translate(size,0);c.scale(-1,1)}
    c.drawImage(im,x,y,w,h,left,top,w*scale,height)
    c.restore()
    const wrists=model.userData.horseWrists
    for(let i=0;i<2;i++){
      const dx=(left+((i?rx:lx)-x)*scale)/size-.5
      const dy=(.5-(top+((i?ry:ly)-y)*scale)/size)*f.span
      wrists[i].set(dir*dx*f.span,seat+.5*f.span+dy*Math.cos(lean),.063+dy*Math.sin(lean))
    }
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
      const key=horseFrame(a,ctx.time,ctx.reduced)
      let dir=model.userData.side?-1:1
      if(a?.counter)dir=Math.sign(arena.point(a.from).x-arena.point(a.to).x)||dir
      if(a?.type==='attack')dir=Math.sign(a.to%8-a.from%8)||dir
      if(f.last!==key+dir)draw(model,f,key,dir)
    }
  }
  function release(model){
    const f=actors.get(model)
    if(!f)return
    f.mesh.material.map.dispose();f.mesh.material.dispose();f.mesh.geometry.dispose()
    f.mesh.removeFromParent()
    delete model.userData.horseWrists
    actors.delete(model)
  }
  return {ready,prepare,update,release,dispose(){
    for(const model of actors.keys())release(model)
    variants.clear()
  }}
}
