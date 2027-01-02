import {activeCasts,castOf} from '../showcase3d/arena/motion.mjs'
import {eggRelease} from './motion.mjs'

import {printPaint} from '../showcase3d/arena/pieces.mjs'

// 原稿坐标依次为图集、左上角、宽高、显示高度。按鞋底对齐，腾空帧单独抬高。
export const kingPoses={
  stand:['stand',52,24,629,971,1000],
  blink:['stand',700,24,732,971,1000],
  breathe:['breathe',51,23,638,879,1018],
  cape:['breathe',753,18,706,884,1030],
  windup:['windup',29,107,729,812,905],
  cock:['windup',764,60,728,859,1000],
  lift:['lift',35,35,671,912,1000],
  recover:['lift',707,114,778,833,910],
  cast:['cast',5,112,686,785,943],
  extend:['cast',671,123,854,776,956],
  squat:['squat',24,86,736,875,900],
  command:['squat',774,16,719,951,1050],
  plant:['plant',21,138,658,761,922],
  spread:['plant',680,117,827,782,990],
  crow:['crow',26,5,730,958,1000],
  march:['crow',784,4,706,958,990],
  shout:['shout',20,65,748,906,940],
  jump:['shout',770,18,747,925,970],
  rally:['rally',7,43,768,884,1000],
  land:['rally',751,93,772,843,871],
  cross:['cross',43,8,678,963,1000],
  whistle:['cross',769,8,677,962,1000],
  rule:['rule',38,12,688,957,1000],
  point:['rule',790,12,704,957,1000],
  salute:['salute',41,9,684,964,1000],
  present:['salute',774,9,689,963,1000],
  cup:['cup',51,31,632,947,992],
  offer:['cup',800,31,651,947,960],
  reach:['reach',62,37,660,938,1000],
  toss:['reach',794,37,666,938,1000],
  snap:['snap',51,29,624,932,1000],
  open:['snap',709,30,796,931,1000],
  spin:['spin',29,34,702,922,1000],
  direct:['spin',802,31,700,925,1000]
}
export const kingClips={
  idle:['stand','breathe','cape','blink','breathe','stand'],
  attack:['stand','windup','cock','lift','cast','extend','recover','stand'],
  skill:['squat','breathe','cock','command','breathe','plant','spread','stand'],
  cue:['crow','march','shout','jump','rally','land','squat','stand'],
  penalty:['stand','cross','whistle','rule','point','salute','present','stand'],
  hatch:['stand','cup','offer','present','reach','toss','snap','stand'],
  corn:['squat','toss','spin','direct','snap','open','breathe','stand']
}
const pages=[...new Set(Object.values(kingPoses).map(p=>p[0]))]
const size=1152,lean=-.17,seat=.046
function placement(key){
  const [page,x,y,w,h,height]=kingPoses[key]
  const scale=Math.min(height/h,(size-16)/w)
  const left=(size-w*scale)/2,top=size-18-h*scale-(key==='jump'?72:0)
  return {page,x,y,w,h,scale,left,top}
}

// 与角色裁切共用几何变换。出手后弹道固定从出手姿势的蛋心计算。
const tips={
  stand:[596,297],
  windup:[689,403],
  cock:[1301,254],
  lift:[648,252],
  cast:[633,367]
}
const masks={
  stand:[[546,344],[595,335],[648,344],[655,228],[551,224]],
  cast:[[575,372],[602,394],[630,423],[707,420],[707,292],[565,292]],
  extend:[[1419,428],[1423,469],[1426,515],[1532,525],[1532,391],[1419,393]],
  recover:[[1365,416],[1393,447],[1420,479],[1493,477],[1493,345],[1364,348]]
}
export function eggOrigin(progress,height){
  const key=kingClips.attack[Math.min(4,Math.floor(4*progress/eggRelease))]
  const {x,y,scale,left,top}=placement(key)
  const [cx,cy]=tips[key],span=height*1.12
  const dy=(.5-(top+(cy-y)*scale)/size)*span
  return [((left+(cx-x)*scale)/size-.5)*span,seat+span*.5+dy*Math.cos(lean),.045+dy*Math.sin(lean)]
}

function paint(c,images,key,empty){
  const {page,x,y,w,h,scale,left,top}=placement(key)
  c.clearRect(0,0,size,size)
  c.save()
  c.translate(left-x*scale,top-y*scale)
  c.scale(scale,scale)
  // 两张图集的相邻披风在横向重叠，沿中间透明带分开。
  if(page==='cast'||page==='rally'){
    const [cx,cy]=page==='cast'?[674,661]:[759,723]
    const side=key===page?-1:1
    c.beginPath()
    c.moveTo(cx+30,cy-80);c.lineTo(cx-25,cy+80)
    c.lineTo(cx-25,1024);c.lineTo(cx+side*1000,1024)
    c.lineTo(cx+side*1000,0);c.lineTo(cx+30,0);c.clip()
  }
  c.drawImage(images[page],x,y,w,h,x,y,w,h)
  if(empty){
    c.globalCompositeOperation='destination-out'
    c.beginPath()
    for(const [px,py] of masks[key])c.lineTo(px,py)
    c.fill()
  }
  c.restore()
}

export function emperorFrame(a,time,reduced=false){
  const idle=['idle',reduced?0:Math.floor(time/.18)%6]
  if(reduced||!a||time<a.start||time>=a.finish)return idle
  const name=a.type==='attack'?'attack':a.penalty?'penalty':a.hatchShot?'hatch':a.popcorn?'corn':a.reinforce?'cue':a.royal?'skill':null
  if(!name)return idle
  if(name==='attack'){
    const p=time<=a.impact?.6*(time-a.start)/(a.impact-a.start):.6+.4*(time-a.impact)/(a.finish-a.impact)
    const index=p<eggRelease?Math.floor(4*p/eggRelease):Math.min(7,4+Math.floor(4*(p-eggRelease)/(1-eggRelease)))
    return [name,index,p>=eggRelease&&p<.93]
  }
  const pivot=name==='hatch'?a.start+.32:name==='penalty'||name==='corn'?a.impact:a.release
  const pose=name==='skill'||name==='cue'?3:4
  const frame=time<pivot?pose*(time-a.start)/(pivot-a.start):pose+(8-pose)*(time-pivot)/(a.finish-pivot)
  return [name,Math.min(7,Math.floor(frame))]
}

export function emperorSprites(T,arena){
  const actors=new Map()
  let pending,images
  async function load(name){
    const path='art/emperor-hd-'+name+'.png',im=new Image()
    im.src=typeof localArt==='undefined'?new URL(path,document.baseURI).href:localArt[path]
    await im.decode()
    return [name,im]
  }
  async function ready(){
    if(typeof Image==='undefined'||typeof document==='undefined')return false
    pending??=Promise.all(pages.map(load)).then(Object.fromEntries)
    try{images=await pending;return true}
    catch(error){pending=null;console.warn('鸡皇动画加载失败',error);return false}
  }
  function prepare(model){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const material=printPaint(T,canvas),texture=material.map
    const h=model.userData.height*1.12
    const mesh=new T.Mesh(new T.PlaneGeometry(h,h),material)
    mesh.name='emperor-sprite'
    mesh.position.set(0,seat+h*.5,.045)
    mesh.rotation.x=lean
    for(const name of ['uv-print','acrylic-cut'])model.getObjectByName(name).visible=false
    model.add(mesh)
    actors.set(model,{pen:canvas.getContext('2d'),texture,mesh,last:''})
  }
  function update(ctx){
    if(!actors.size)return
    const casts=activeCasts(ctx),actions=ctx.frame.after.demoAttack?ctx.sheet.actions:ctx.actions
    for(const [uid,model] of arena.models){
      const f=actors.get(model)
      if(!f||!model.visible)continue
      const a=castOf(casts,uid)??actions.find(a=>a.uid===uid&&a.type==='attack'&&ctx.time>=a.start&&ctx.time<a.finish)
      const [name,index,empty]=emperorFrame(a,ctx.time,ctx.reduced)
      const pose=kingClips[name][index],key=pose+(empty?'-empty':'')
      if(f.last===key)continue
      paint(f.pen,images,pose,empty)
      f.last=key
      f.texture.needsUpdate=true
    }
  }
  function release(model){
    const f=actors.get(model)
    if(!f)return
    f.mesh.geometry.dispose();f.mesh.material.dispose();f.texture.dispose()
    actors.delete(model)
  }
  return {ready,prepare,update,release,dispose(){for(const model of actors.keys())release(model)}}
}
