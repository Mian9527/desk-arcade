import {printPaint} from '../showcase3d/arena/pieces.mjs'
import {activeCasts,castOf} from '../showcase3d/arena/motion.mjs'
import {meadowTime,heavenTime} from '../ram-shot.mjs'
import {stereoTime,stereoPose,chorusAt} from '../stereo-shot.mjs'
import {boutPose} from '../grass-boxing.mjs'

// 原图、裁切范围、显示高度，嘴部锚点取原图坐标。
export const ramPoses={
  ready:['ready',27,8,713,990,1000,384,300],
  rise:['ready',795,7,718,990,1010,1152,252],
  draw:['draw',25,8,716,987,1000,388,296],
  inhale:['draw',775,8,745,987,1020,1152,232],
  call:['call',22,16,690,991,985,356,348],
  roar:['call',713,6,808,1000,1020,1176,312],
  sing:['sing',26,20,719,956,1000,384,312],
  spread:['sing',745,21,788,955,1000,1152,312],
  lift:['lift',22,28,732,972,1010,424,280],
  high:['lift',768,9,767,991,1030,1152,264],
  count:['count',28,12,714,991,1000,396,320],
  beat:['count',783,11,724,992,1010,1156,324],
  listen:['listen',17,4,761,995,995,432,288],
  bow:['listen',800,25,718,974,980,1160,384]
}
const pages=[...new Set(Object.values(ramPoses).map(p=>p[0]))]
const breath=[[0,'ready'],[.055,'draw'],[.15,'inhale']]
export const ramClips={
  idle:[[0,'ready'],[.28,'rise'],[.68,'ready']],
  attack:[[0,'draw'],[.42,'inhale'],[.88,'call'],[1,'roar'],[2,'call'],[2.21,'bow'],[2.7,'ready']],
  meadow:[...breath,[.31,'sing'],[.43,'spread'],[.75,'sing'],[.89,'bow'],[.97,'ready']],
  heaven:[...breath,[.22,'lift'],[.35,'high'],[.68,'lift'],[.8,'sing'],[.91,'bow'],[.98,'ready']],
  stereo:[[0,'listen'],[.18,'draw'],[.24,'inhale'],[.4,'listen'],[.46,'draw'],[chorusAt,'spread'],[.81,'sing'],[.93,'ready']],
  boxing:[[0,'ready'],[.09,'count'],[1,'spread'],[1.13,'ready']]
}
function pick(clip,t){
  return ramClips[clip].findLast(([start])=>start<=t)?.[1]??'ready'
}
export function ramFrame(a,time,reduced=false){
  if(reduced)return 'ready'
  if(!a||time<a.start||time>=a.finish)return pick('idle',time%1.16)
  const elapsed=time-a.start
  if(a.type==='attack'){
    const t=time<a.release?elapsed/(a.release-a.start):
      time<a.impact?1+(time-a.release)/(a.impact-a.release):2+(time-a.impact)/(a.finish-a.impact)
    return pick('attack',t)
  }
  if(a.heaven)return pick('heaven',heavenTime(a,time))
  if(a.type==='cast'&&a.moveId===7)return pick('meadow',meadowTime(a,time))
  if(a.boxing)return boutPose(elapsed,a.boxing).shout>.18?'beat':pick('boxing',elapsed)
  if(a.dub==='stereo'){
    const t=stereoTime(a,time)
    if(t<chorusAt&&stereoPose(t,'rightVoice').open>.03)return t<.56?'call':'sing'
    return pick('stereo',t)
  }
  return 'ready'
}

const size=1152,lean=-.17,seat=.046
// 仅替换青色衣料，保留羊角、金色刺绣与毛发。
function uniform(im,tier){
  const sheet=document.createElement('canvas')
  sheet.width=im.width;sheet.height=im.height
  const c=sheet.getContext('2d')
  c.drawImage(im,0,0)
  const pixels=c.getImageData(0,0,im.width,im.height),d=pixels.data
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2]
    if(!d[i+3]||g<r+14||b<r+14)continue
    const v=Math.max(g,b)
    d[i]=tier===2?v*1.35:v*1.12
    d[i+1]=tier===2?r*.85:v*1.21
    d[i+2]=tier===2?v*.38:v*1.35
  }
  c.putImageData(pixels,0,0)
  return sheet
}

export function ramSprites(T,arena){
  const actors=new Map(),variants=new Map()
  let pending,images
  async function load(key){
    const path='art/ram-hd-'+key+'.png',im=new Image()
    im.src=typeof localArt==='undefined'?new URL(path,document.baseURI).href:localArt[path]
    await im.decode()
    return [key,im]
  }
  async function ready(){
    if(typeof Image==='undefined'||typeof document==='undefined')return false
    pending??=Promise.all(pages.map(load)).then(Object.fromEntries)
    try{images=await pending;return true}
    catch(error){pending=null;console.warn('藤歌儿动画加载失败',error);return false}
  }
  function prepare(model){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const material=printPaint(T,canvas),span=model.userData.height*1.12
    const mesh=new T.Mesh(new T.PlaneGeometry(span,span),material)
    mesh.name='ram-sprite'
    mesh.position.set(0,seat+span*.5,.045)
    mesh.rotation.x=lean
    for(const name of ['uv-print','acrylic-cut'])model.getObjectByName(name).visible=false
    model.userData.ramMouth=new T.Vector3()
    // 沿用金角扫光与胡须颤动。嘴型和手臂已由帧图表现。
    material.defines.RAM_VOICE=1
    material.uniforms.heaven={value:0}
    material.uniforms.meadow={value:0}
    material.uniforms.voice={value:new T.Vector4()}
    mesh.onBeforeRender=()=>{
      material.uniforms.voice.value.set(model.userData.hornLight??0,model.userData.vibrato??0,0,0)
      material.uniformsNeedUpdate=true
    }
    model.add(mesh)
    actors.set(model,{pen:canvas.getContext('2d'),mesh,span,last:''})
  }
  function draw(model,f,key,dir){
    const [page,x,y,w,h,height,mx,my]=ramPoses[key]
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
    const dx=(mx-x-w/2)*scale*f.span/size,dy=(.5-(top+(my-y)*scale)/size)*f.span
    model.userData.ramMouth.set(dir*dx,seat+.5*f.span+dy*Math.cos(lean),.063+dy*Math.sin(lean))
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
      const key=ramFrame(a,ctx.time,ctx.reduced)
      let dir=model.userData.side?-1:1
      if(a?.type==='attack')dir=Math.sign(a.to%8-a.from%8)||dir
      if(f.last!==key+dir)draw(model,f,key,dir)
    }
  }
  function release(model){
    const f=actors.get(model)
    if(!f)return
    f.mesh.material.map.dispose();f.mesh.material.dispose();f.mesh.geometry.dispose()
    f.mesh.removeFromParent()
    delete model.userData.ramMouth
    actors.delete(model)
  }
  return {ready,prepare,update,release,dispose(){
    for(const model of actors.keys())release(model)
    variants.clear()
  }}
}
