import {thunderSeal} from './whip-shot.mjs'
import {punchReach} from './weapons.mjs'
// 马抱锅的接、化、发。所有位置按角色身高归一化，倒放也共用同一条曲线。
const tau=Math.PI*2
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const mix=(a,b,u)=>a+(b-a)*u

// 800px 画纸与立牌共用同一个腕点。以鞋底为轴压肩、转腰，底座不动。
export function fistFrame(p,side){
  const guard=ease(p/.13)*ease((.9-p)/.2)
  const left=punchReach(0,p),right=punchReach(1,p)
  const lean=side*(.105*left+.15*right-.055*guard)
  const sink=.065*guard*(1-left-right)
  const hands=[[136,333],[429,398]].map(([ox,oy],i)=>{
    const reach=i?right:left
    const x=(ox-289)/674+(i?-1:1)*.09*guard*(1-reach)+side*reach*(i?.218:.177)
    const y=(672-oy)/674+.051*guard+reach*(i?.114:.026)-sink*.47
    return {x,y,reach}
  })
  return {lean,sink,hands}
}

export function counterFrame(t,side){
  const turn=ease((t-.56)/.59)*tau
  const receive=ease((t-.20)/.23)*(1-ease((t-1.32)/.23))
  const absorb=ease((t-.43)/.135)*(1-ease((t-.56)/.22))
  const thrust=ease((t-1.12)/.16)
  const x=side*(.085-.128*absorb+.177*Math.sin(turn)+.136*thrust)
  const y=.575-.092*absorb-.146*(1-Math.cos(turn))+.035*thrust
  return {turn,receive,absorb,thrust,x,y}
}

export function counterFlight(t){
  const pass=clamp((t-.23)/.20),send=clamp((t-1.28)/.25),hit=clamp((t-1.76)/.16)
  const fade=1-ease((t-1.92)/.06)+ease((t-2.115)/.115)
  return {pass,send,hit,fade}
}

// 拳套从已去锅的原画取样。两段袖子走肩、肘、腕三个点，绷带和蹄尖始终跟着球。
export function counterHands(T,model,image,assets,painter=horsePaint){
  if(!image||image.data)return
  const print=model.getObjectByName('uv-print'),rim=model.getObjectByName('acrylic-cut')
  const h=model.userData.height
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=800
  const c=canvas.getContext('2d')
  const paint=painter(c,image,model.userData.printTier)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
  const geo=new T.PlaneGeometry(h*800/674,h*800/674)
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.1,side:T.DoubleSide,toneMapped:false})
  const sheet=new T.Mesh(geo,mat)
  sheet.name='counter-hands';sheet.position.set(0,.52*h,-.082*h);sheet.rotation.x=-.17
  sheet.visible=false;model.add(sheet)
  for(const item of [geo,mat,texture])assets.add(item)
  return (t,side,frame)=>{
    sheet.visible=!!frame||t!=null&&t>.2&&t<1.55
    print.visible=rim.visible=!sheet.visible
    if(!sheet.visible)return
    paint(t,side,frame)
    texture.needsUpdate=true
  }
}

function current(c,x,y,r,t,ratio,tilt,star){
  c.save();c.translate(x,y);c.rotate(tilt)
  c.beginPath()
  for(let j=0;j<=32;j++){
    const a=j*tau/32,k=r*(1+.081*Math.sin(11*a+39*t)+.044*Math.sin(5*a-49*t))
    c.lineTo(k*Math.cos(a),k*ratio*Math.sin(a))
  }
  c.closePath();c.lineJoin='round'
  const rim=star===2?'#1352bb':star===3?'#561180':'#4d137b'
  const center=star===2?'#1eeaff':star===3?'#ffb525':'#b34dff'
  for(const [width,color] of [[.052,rim],[.035,center],[.013,'#fff3ff']]){
    c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  c.restore()
}

export function fistLight(c,p,z,hands,eye,hit,star=1){
  if(!z||!eye||hands.some(v=>!v))return
  c.save();c.scale(z,z)
  const alpha=c.globalAlpha
  for(const [i,hand] of hands.entries()){
    const reach=punchReach(i,p),x=hand.x/z,y=hand.y/z
    const spark=ease(p/.13)*(ease((.71-p)/.12)+.65*Math.max(0,1-Math.abs(p-.76)/.044,1-Math.abs(p-.86)/.034))
    c.globalAlpha=alpha*spark
    const glow=c.createRadialGradient(x,y,.025,x,y,.173)
    glow.addColorStop(0,'#c596ff45');glow.addColorStop(.55,'#6200bbbc');glow.addColorStop(1,'#3d006000')
    c.fillStyle=glow;c.fillRect(x-.18,y-.18,.36,.36)
    thunderSeal(c,star,{x,y},.134+.041*reach,p)
    current(c,x,y,.088+.027*reach,p+i,.81,p*9,star)
    if(reach>0){
      c.globalAlpha*=reach*.5
      current(c,x+(x-eye.x/z)*.18,y+(y-eye.y/z)*.18,.084,p,.65,p*9,star)
    }
  }
  if(hit&&p>=.6){
    const r=(p-.6)/.4,burst=ease((.46-r)/.46)
    c.translate(eye.x/z,eye.y/z);c.rotate(-.25)
    c.globalAlpha=alpha*ease((1-r)/.38)
    c.scale(1,.79)
    const mark=c.createRadialGradient(0,0,0,0,0,.117)
    for(const [k,color] of [[0,'#31003833'],[.48,'#350047ed'],[.72,'#7518abb0'],[1,'#5a008800']])mark.addColorStop(k,color)
    c.fillStyle=mark;c.fillRect(-.12,-.12,.24,.24)
    if(burst){
      c.globalAlpha*=burst
      thunderSeal(c,star,{x:0,y:0},.18+.25*(1-burst),p)
      current(c,0,0,.09+.21*(1-burst),p,1,0,star)
      for(let i=0;i<9;i++){
        c.rotate(tau/9);c.beginPath();c.moveTo(.1,0);c.lineTo(.18,.021);c.lineTo(.16,-.017);c.lineTo(.24+.057*Math.sin(i*7),0)
        c.strokeStyle='#dfacff';c.lineWidth=.014;c.stroke()
      }
    }
  }
  c.restore()
}

export function counterLight(c,t,z,hero,horse,ball,face,star=1){
  if(!z||!hero||!horse||!ball||!face)return
  c.save();c.scale(z,z)
  const alpha=c.globalAlpha
  c.globalAlpha=alpha*ease((t-.41)/.12)*(1-ease((t-2.04)/.19))
  c.globalAlpha*=.68
  for(const [i,p] of [hero,horse].entries()){
    current(c,p.x/z,p.y/z+.36,.39,t+i,.28,(i?1:-1)*.11,star)
  }
  if(t>=.43&&t<1.99){
    c.globalAlpha=alpha*ease((t-.43)/.09)*(1-ease((t-1.92)/.07))
    const x=ball.x/z,y=ball.y/z
    thunderSeal(c,star,{x,y},.246,t)
    current(c,x,y,.158,t,.99,0,star)
    for(let j=0;j<3;j++){
      const a=t*9+j*tau/3
      c.save();c.translate(x,y);c.rotate(a)
      c.beginPath();c.moveTo(.15,0);c.lineTo(.236,-.043);c.lineTo(.22,.016);c.lineTo(.31,-.024)
      c.strokeStyle=star===3?'#ed960a':star===2?'#0875db':'#7b22cf';c.lineWidth=.044;c.stroke()
      c.strokeStyle='#f3d6ff';c.lineWidth=.017;c.stroke();c.restore()
    }
  }
  if(t>=1.92){
    const u=clamp((t-1.92)/.25)
    c.globalAlpha=alpha*(1-u)
    thunderSeal(c,star,{x:face.x/z,y:face.y/z},.24+.41*u,t)
    current(c,face.x/z,face.y/z,.2+.46*u,t,1,0,star)
  }
  c.restore()
}

export function horsePrint(ctx,c){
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
}

export function horsePaint(c,image,star=1){
  const copy=()=>c.drawImage(image,0,0,627,627)
  const advanced=star>1,royal=star===3
  const sections=advanced?[
    new Path2D(royal?'M115 243 L173 245 L194 265 L196 302 L226 334 L220 386 H98Z':'M136 242 H211 L223 297 L259 331 L230 391 H131Z'),
    new Path2D(royal?'M389 347 L424 339 L504 324 V419 L450 427 L395 411 L379 395Z':'M406 344 L513 330 V428 L427 423 L395 396Z')
  ]:[
    new Path2D('M183 297 Q205 300 221 321 L209 401 L181 416 L91 436 L63 315 L145 267Z'),
    new Path2D('M373 319 L404 326 L500 347 L499 448 L402 447 L354 404 Q354 366 373 319Z')
  ]
  const gloves=advanced?[
    new Path2D(royal?'M119 290 Q138 241 176 253 Q196 262 193 304 L215 328 Q222 378 163 381 Q105 371 119 290Z':'M144 290 Q165 242 204 253 Q225 269 217 310 L239 335 Q238 371 193 381 Q147 379 144 290Z'),
    new Path2D(royal?'M383 384 Q389 342 425 351 Q471 329 484 374 Q492 421 449 421 Q378 415 383 384Z':'M399 384 Q402 343 441 351 Q477 330 497 361 Q506 410 462 419 Q400 421 399 384Z')
  ]:[
    new Path2D('M91 333 Q109 298 142 285 Q181 280 183 325 L166 349 Q149 380 114 379 Q82 368 91 333Z'),
    new Path2D('M377 394 Q384 359 424 363 Q468 344 475 382 Q475 430 423 437 Q382 434 377 394Z')
  ]
  return (t,side,frame)=>{
    const {turn,receive,x,y,thrust}=counterFrame(t,side)
    c.resetTransform();c.clearRect(0,0,800,800);c.translate(111,79)
    c.save()
    if(frame)c.transform(1,0,-frame.lean,1-frame.sink,620*frame.lean,620*frame.sink)
    copy()
    c.globalCompositeOperation='destination-out'
    for(const path of sections)c.fill(path)
    c.restore()
    c.globalCompositeOperation='source-over'
    c.lineCap=c.lineJoin='round'
    for(const [i,path] of gloves.entries()){
      const s=i?1:-1,ox=advanced?(i?(royal?438:451):(royal?165:191)):(i?429:136),oy=advanced?(i?382:316):(i?398:333)
      const angle=.29*Math.sin(turn+.46)
      const hand=frame?.hands[i]
      c.globalCompositeOperation=hand?.behind?'destination-over':'source-over'
      const wx=hand?289+674*hand.x:mix(ox,289+674*(x+s*.157*Math.cos(angle)),receive)
      const wy=hand?672-674*hand.y:mix(oy,672-674*(y+s*.157*Math.sin(angle))+46,receive)
      const sx=(advanced?(i?383:248):(i?365:203))+280*(frame?.lean||0),sy=(i?345:333)+280*(frame?.sink||0)
      const push=hand?.reach??thrust
      const ex=(sx+wx)*.5+s*(hand?.behind?116:36-21*push),ey=(sy+wy)*.5+47-(hand?40:25)*push
      const sleeve=advanced?[[86,'#190c27'],[76,royal?'#ffb128':'#0c3882'],[59,royal?'#481059':'#0967cf'],[22,royal?'#a346cb':'#59daff']]:[[86,'#180e1d'],[76,'#005658'],[54,'#038488'],[28,'#12a8a3']]
      // 背手时从衣服后方叠画，先铺高光再补外沿，避免深色描边挡住整条袖子。
      if(hand?.behind)sleeve.reverse()
      for(const [width,color] of sleeve){
        c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo(ex,ey,wx,wy)
        c.strokeStyle=color;c.lineWidth=width;c.stroke()
      }
      const size=hand?1+.32*push:1+.11*receive
      c.save();c.translate(wx,wy);c.rotate(hand?side*.3*push:angle*receive);c.scale(size,size)
      c.translate(-ox,-oy);c.clip(path);copy();c.restore()
    }
    c.globalCompositeOperation='source-over'
  }
}
