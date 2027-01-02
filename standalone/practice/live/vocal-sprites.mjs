import {printPaint} from '../showcase3d/arena/pieces.mjs'
import {activeCasts,castOf} from '../showcase3d/arena/motion.mjs'

// 图集、裁切框、目标高度、麦头中心、面罩中心和头部倾角（度）。
export const vocalPoses={
  ready:['ready',74,36,647,956,1025,346,410,394,269,0],
  rise:['ready',842,17,642,975,1040,1114,390,1155,243,0],
  nod:['nod',73,38,624,950,981,358,499,406,374,0],
  breath:['nod',821,18,667,970,1037,1091,358,1142,243,0],
  belt:['belt',37,26,746,971,984,275,432,323,310,-17],
  recover:['belt',836,11,625,983,1013,1078,384,1168,272,0],
  close:['close',51,30,654,959,1015,317,426,365,294,0],
  grip:['close',810,12,656,980,1052,1117,358,1155,173,0],
  drive:['drive',47,84,693,916,974,368,499,400,390,0],
  sustain:['drive',838,16,594,986,1057,1104,310,1146,189,0],
  draw:['draw',68,23,633,970,1005,330,445,394,278,0],
  reach:['draw',758,17,750,974,1008,822,294,1168,262,14],
  offer:['offer',2,75,799,883,957,61,432,467,301,-18],
  raise:['offer',787,67,721,891,980,851,128,1216,282,14],
  like:['like',61,16,659,973,1028,346,384,397,262,0],
  coin:['like',804,16,663,973,1028,1091,394,1139,262,0],
  count:['count',45,6,673,995,1050,307,390,352,262,0],
  beat:['count',786,43,713,958,976,1069,454,1136,320,7],
  step:['step',64,10,596,984,1024,288,378,374,259,-9],
  pass:['step',764,13,751,987,1040,1021,390,1091,269,-8]
}
export const vocalClips={
  idle:['ready','rise','ready','nod','ready','rise'],
  attack:['ready','nod','breath','belt','belt','recover','draw','ready'],
  concert:['ready','close','grip','drive','sustain','drive','close','ready'],
  encore:['ready','draw','reach','offer','raise','reach','draw','ready'],
  triple:['ready','count','like','recover','coin','reach','raise','ready'],
  song:['ready','count','beat','step','pass','step','belt','ready']
}
const pages=[...new Set(Object.values(vocalPoses).map(p=>p[0]))]
// 绝招爆发、递麦、三连击和传球各自沿用战报节点。普攻按实际命中时间归一化。
const marks={
  concert:[.045,.205,.39,.495,.81,.985,1.175],
  encore:[.035,.15,.305,.505,.655,.805,.94],
  triple:[.06,.18,.38,.485,.69,.84,1.15],
  song:[.04,.15,.28,.49,.775,1.33,1.87],
  attack:[.095,.21,.35,.6,.71,.84,.94]
}
export function vocalFrame(a,time,reduced=false){
  const idle=['idle',reduced?0:Math.floor(time/.18)%6]
  if(reduced||!a||time<a.start||time>=a.finish)return idle
  const name=a.type==='attack'?'attack':a.concert?'concert':a.encore?'encore':a.triple?'triple':a.song?'song':null
  if(!name)return idle
  let t=time-a.start
  if(name==='attack')t=time<=a.impact?.6*t/(a.impact-a.start):.6+.4*(time-a.impact)/(a.finish-a.impact)
  let i=0
  while(i<7&&t>=marks[name][i])i++
  return [name,i]
}

const size=1152,lean=-.17,seat=.046
// 各星级共享同一个姿势。只映射紫色布料，保留银发、面罩、鞋底和话筒的明暗。
function costume(im,star){
  const sheet=document.createElement('canvas')
  sheet.width=im.width;sheet.height=im.height
  const c=sheet.getContext('2d')
  c.drawImage(im,0,0)
  const pixels=c.getImageData(0,0,im.width,im.height),d=pixels.data
  for(let i=0;i<d.length;i+=4){
    const r=d[i],g=d[i+1],b=d[i+2]
    if(!d[i+3]||b<g+20||b<r+7||r<g+8)continue
    if(star===2){
      d[i]=g;d[i+1]=b*.96;d[i+2]=b
    }else{
      d[i]=b;d[i+1]=g;d[i+2]=r*.94
    }
  }
  c.putImageData(pixels,0,0)
  return sheet
}

// 耳罩与金边耳翼使用每帧头部坐标，不重复生成不同星级的整套动作。
function earGear(c,x,y,angle,star){
  if(star<2)return
  c.save()
  c.translate(x,y);c.rotate(angle*Math.PI/180)
  for(const direction of [-1,1]){
    c.save();c.scale(direction,1);c.translate(218,22)
    c.lineJoin='round';c.lineWidth=8;c.strokeStyle='#190f23'
    if(star===2){
      for(const [r,color] of [[61,'#1a192e'],[48,'#00efea'],[31,'#193945'],[17,'#ceff21']]){
        c.beginPath();c.ellipse(0,0,r*.73,r*1.23,-.12,0,Math.PI*2)
        c.fillStyle=color;c.fill();c.stroke()
      }
    }else{
      for(let j=0;j<3;j++){
        c.beginPath();c.moveTo(-35,0);c.lineTo(62-j*9,-59)
        c.lineTo(40-j*9,-5);c.lineTo(-31,26);c.closePath()
        c.fillStyle='#ffbd43';c.fill();c.stroke()
        c.beginPath();c.moveTo(-22,4);c.lineTo(38-j*9,-33);c.lineTo(26-j*9,-10);c.lineTo(-21,15)
        c.fillStyle='#fb1687';c.fill()
        c.translate(-4,28)
      }
    }
    c.restore()
  }
  c.restore()
}

export function vocalSprites(T,arena){
  const actors=new Map(),variants=new Map()
  let pending,images
  async function load(key){
    const path='art/vocal-hd-'+key+'.png',im=new Image()
    im.src=typeof localArt==='undefined'?new URL(path,document.baseURI).href:localArt[path]
    await im.decode()
    return [key,im]
  }
  async function ready(){
    if(typeof Image==='undefined'||typeof document==='undefined')return false
    pending??=Promise.all(pages.map(load)).then(Object.fromEntries)
    try{images=await pending;return true}
    catch(error){pending=null;console.warn('赛博主唱动画加载失败',error);return false}
  }
  function prepare(model){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const material=printPaint(T,canvas),span=model.userData.height*1.12
    const mesh=new T.Mesh(new T.PlaneGeometry(span,span),material)
    mesh.name='vocal-sprite'
    mesh.position.set(0,seat+span*.5,.045)
    mesh.rotation.x=lean
    for(const name of ['uv-print','acrylic-cut'])model.getObjectByName(name).visible=false
    model.userData.vocalMic=new T.Vector3()
    model.add(mesh)
    actors.set(model,{pen:canvas.getContext('2d'),mesh,span,last:''})
  }
  function draw(model,f,key){
    const [page,x,y,w,h,height,mx,my,hx,hy,angle]=vocalPoses[key]
    let im=images[page]
    const star=model.userData.printTier
    if(star>1){
      const variant=page+star
      if(!variants.has(variant))variants.set(variant,costume(im,star))
      im=variants.get(variant)
    }
    const c=f.pen,scale=height/h
    const left=(size-w*scale)/2,top=size-18-height
    c.clearRect(0,0,size,size)
    c.save()
    c.translate(left-x*scale,top-y*scale)
    c.scale(scale,scale)
    if(page==='offer'){
      // 两个伸麦姿势的麦头和手掌在横向上略有交叠。
      c.beginPath()
      if(key==='offer')c.rect(0,0,780,395),c.rect(0,395,820,629)
      else c.rect(780,0,756,395),c.rect(820,395,716,629)
      c.clip()
    }
    c.drawImage(im,x,y,w,h,x,y,w,h)
    earGear(c,hx,hy,angle,star)
    c.restore()
    const dy=(.5-(top+(my-y)*scale)/size)*f.span
    model.userData.vocalMic.set(((left+(mx-x)*scale)/size-.5)*f.span,seat+f.span*.5+dy*Math.cos(lean),.045+dy*Math.sin(lean))
    f.mesh.material.map.needsUpdate=true
    f.last=key
  }
  function update(ctx){
    if(!actors.size)return
    const casts=activeCasts(ctx),actions=ctx.frame.after.demoAttack?ctx.sheet.actions:ctx.actions
    for(const [uid,model] of arena.models){
      const f=actors.get(model)
      if(!f||!model.visible)continue
      const a=castOf(casts,uid)??actions.find(a=>a.type==='attack'&&a.uid===uid&&ctx.time>=a.start&&ctx.time<a.finish)
      const [name,i]=vocalFrame(a,ctx.time,ctx.reduced)
      const key=vocalClips[name][i]
      if(f.last!==key)draw(model,f,key)
    }
  }
  function release(model){
    const f=actors.get(model)
    if(!f)return
    f.mesh.material.map.dispose();f.mesh.material.dispose();f.mesh.geometry.dispose()
    f.mesh.removeFromParent()
    delete model.userData.vocalMic
    actors.delete(model)
  }
  return {ready,prepare,update,release,dispose(){
    for(const model of actors.keys())release(model)
    variants.clear()
  }}
}
