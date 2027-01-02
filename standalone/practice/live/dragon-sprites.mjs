import {printPaint} from '../showcase3d/arena/pieces.mjs'
import {activeCasts,castOf} from '../showcase3d/arena/motion.mjs'
import {guardClock} from '../national-team.mjs'
import {snapAt} from '../stunt-blast.mjs'
import {foamTime} from '../glossy-hair.mjs'
import {takeTime,takePose} from '../retake.mjs'

// 图集、裁切范围、鞋底对齐后的显示高度
export const dragonPoses={
  ready:['ready',70,14,658,993,1000],
  rise:['ready',796,10,661,997,1010],
  load:['load',14,30,733,983,934],
  coil:['load',782,7,738,1006,961],
  jab:['jab',26,7,675,994,980],
  strike:['jab',747,4,781,998,990],
  low:['low',19,91,730,918,890],
  uppercut:['low',803,6,693,1003,1040],
  lift:['lift',54,11,675,998,1000],
  snap:['lift',806,11,676,997,1000],
  rub:['rub',85,4,631,1013,1000],
  lather:['rub',809,4,627,1013,1000],
  offer:['offer',33,8,705,1009,1000],
  cross:['offer',807,8,694,1009,1000],
  meet:['meet',31,13,734,990,991],
  proud:['meet',828,13,665,990,1000]
}
const pages=[...new Set(Object.values(dragonPoses).map(p=>p[0]))]
const straight=[[0,'ready'],[.13,'load'],[.39,'coil'],[.68,'jab'],[.87,'strike'],[1.29,'jab'],[1.54,'load'],[1.78,'ready']]
export const dragonClips={
  idle:[[0,'ready'],[.28,'rise'],[.68,'ready']],
  straight,
  blast:[[0,'ready'],[.095,'lift'],[snapAt,'snap'],[.46,'proud'],[.59,'cross'],[.95,'ready']],
  shield:[[0,'ready'],[.09,'coil'],[.205,'meet'],[.425,'ready'],[.51,'cross'],[.84,'proud'],[.96,'ready']],
  foam:[[0,'rub'],[.048,'lather'],[.098,'rub'],[.146,'lather'],[.205,'offer'],[.37,'meet'],[.5,'ready'],[.69,'proud'],[.91,'ready']],
  upper:[[0,'low'],[.702,'uppercut'],[.84,'meet'],[.92,'ready']]
}
function pick(clip,t){
  return dragonClips[clip].findLast(([start])=>start<=t)?.[1]??'ready'
}
export function dragonFrame(a,time,reduced=false){
  if(reduced)return 'ready'
  if(!a||time<a.start||time>=a.finish)return pick('idle',time%1.16)
  const elapsed=time-a.start
  if(a.type==='attack'||a.dragon){
    return pick('straight',time<a.impact?elapsed/(a.impact-a.start):1+(time-a.impact)/(a.finish-a.impact))
  }
  if(a.blast)return pick('blast',elapsed/(a.finish-a.start))
  if(a.nationalTeam)return pick('shield',guardClock(a,time))
  if(a.stunt==='foam')return pick('foam',foamTime(a,time))
  if(a.takes?.length){
    const q=takeTime(a,time),pose=takePose(q,a.takes.length>1)
    if(pose.second)return pick('upper',q)
    // 首拳按打板时钟倒带；只有一次命中时直接收拳。
    return pick('straight',pose.back?1-pose.back:Math.max(0,Math.min(1,(q-.105)/.315)))
  }
  return 'ready'
}

const size=1152,lean=-.17,seat=.046
// 黑色练功服沿用明暗层次，二星偏红，三星偏翡翠。
function uniform(im,tier){
  const sheet=document.createElement('canvas')
  sheet.width=im.width;sheet.height=im.height
  const c=sheet.getContext('2d')
  c.drawImage(im,0,0)
  const pixels=c.getImageData(0,0,im.width,im.height),d=pixels.data
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2]
    const v=Math.max(g,b,r)
    if(!d[i+3]||v>118||v<21||v-Math.min(r,g,b)>38)continue
    d[i]=tier===2?v*2.15:v*.38
    d[i+1]=tier===2?v*.6:v*1.98
    d[i+2]=tier===2?v*.55:v*1.56
  }
  c.putImageData(pixels,0,0)
  return sheet
}

export function dragonSprites(T,arena){
  const actors=new Map(),variants=new Map()
  let pending,images
  async function load(key){
    const path='art/dragon-hd-'+key+'.png',im=new Image()
    im.src=typeof localArt==='undefined'?new URL(path,document.baseURI).href:localArt[path]
    await im.decode()
    return [key,im]
  }
  async function ready(){
    if(typeof Image==='undefined'||typeof document==='undefined')return false
    pending??=Promise.all(pages.map(load)).then(Object.fromEntries)
    try{images=await pending;return true}
    catch(error){pending=null;console.warn('橙龙动画加载失败',error);return false}
  }
  function prepare(model){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const material=printPaint(T,canvas),span=model.userData.height*1.12
    const mesh=new T.Mesh(new T.PlaneGeometry(span,span),material)
    mesh.name='dragon-sprite'
    mesh.position.set(0,seat+span*.5,.045)
    mesh.rotation.x=lean
    for(const name of ['uv-print','acrylic-cut'])model.getObjectByName(name).visible=false
    material.defines.STUNT_PUNCH=1
    material.uniforms.stunt={value:new T.Vector2()}
    mesh.onBeforeRender=()=>{
      material.uniforms.stunt.value.set(0,model.userData.bounce??0)
      material.uniformsNeedUpdate=true
    }
    model.add(mesh)
    actors.set(model,{pen:canvas.getContext('2d'),mesh,span,last:''})
  }
  function draw(model,f,key,dir){
    const [page,x,y,w,h,height]=dragonPoses[key]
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
      const key=dragonFrame(a,ctx.time,ctx.reduced)
      let dir=model.userData.side?-1:1
      if(a?.type==='attack'||a?.dragon||a?.nationalTeam||a?.stunt==='foam')dir=Math.sign(a.to%8-a.from%8)||dir
      if(f.last!==key+dir)draw(model,f,key,dir)
    }
  }
  function release(model){
    const f=actors.get(model)
    if(!f)return
    f.mesh.material.map.dispose();f.mesh.material.dispose();f.mesh.geometry.dispose()
    f.mesh.removeFromParent()
    actors.delete(model)
  }
  return {ready,prepare,update,release,dispose(){
    for(const model of actors.keys())release(model)
    variants.clear()
  }}
}
