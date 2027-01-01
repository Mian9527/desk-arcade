// 鸡皇的绝招、救场与合拍。实战时钟以秒计，试招仅降低播放速度。
import {seal,sealBurst,royalColor,staffTip} from './regalia.mjs'
const tau=Math.PI*2
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const mix=(a,b,t)=>a+(b-a)*t
// 只给对战日志中实际出生的援军安排落地时刻。
export function reinforcements(events){
  let n=0
  return events.map(e=>{
    if(e.type!=='egg')return null
    n++
    return n===1?.59:Math.min(.95,.69+.08*n)
  })
}

// 正前方的援军斜向进场，让出鸡皇举杖的空间。
export function approach(from,to){
  return to===from+8?(to%8>3?-.68:.68):0
}

export function descent(age,angle=0){
  const u=clamp(1+age/.29)
  return {size:ease(u*2.4),lift:(angle?.60:.87)*(1-u*u),drift:angle*(1-u*u),shown:u>0}
}

export function command(t){
  const raise=ease(t/.245)*(1-ease((t-.736)/.212))
  const tap=ease((t-.788)/.172)*(1-ease((t-1.012)/.242))
  return {raise,tap,dy:90*tap-100*raise,dx:19*raise+14*tap}
}

// 取原稿的金杖、手套和披风。杖顶的蛋由独立球体或飞行层接手。
export function emperorPaint(c,image,star=1){
  const arm=new Path2D(star===2?
    'M440 232H522V421H451L448 385Q409 408 410 359L437 327L445 324L437 305Z':star===3?
    'M461 235H529V410L469 403L466 388Q430 399 427 362L442 334L464 324L455 301Z':'M449 207 H538 L547 370 L501 415 L465 416 L460 383 Q425 381 421 342 L444 316 L449 308 L444 263 L467 247Z')
  const cloth=new Path2D(star===2?'M198 412L287 429L202 527L141 555L106 490Z':
    star===3?'M193 377L85 408L59 522L147 587L207 552L213 478L235 440Z':'M161 313 Q118 341 42 494 L26 574 L144 587 L156 539 L189 447 L154 457 L159 380Z')
  const copy=()=>c.drawImage(image,0,0,627,627)
  return t=>{
    const {raise,tap,dx,dy}=command(t)
    const billow=ease(t/.22)*(1-ease((t-.98)/.26))
    c.resetTransform();c.clearRect(0,0,800,800);c.translate(104,72)
    c.save();c.translate(155,335);c.rotate(billow*(.245+.079*Math.sin(19*t)))
    c.translate(-155,-335);c.clip(cloth);copy();c.restore()
    copy()
    c.globalCompositeOperation='destination-out';c.fill(arm)
    c.globalCompositeOperation='source-over'
    c.lineCap='round'
    const x=(star===2?466:star===3?486:487)+dx,y=319+dy
    for(const [width,color] of [[66,'#240e25'],[56,star===2?'#101858':star===3?'#381526':'#860c31'],[35,star===2?'#1746aa':star===3?'#bd5009':'#c40832'],[14,star===2?'#9ccfff':star===3?'#ffe251':'#ee2439']]){
      c.beginPath();c.moveTo(star===2?410:437,350);c.quadraticCurveTo(447+34*raise,385+dy*.43,x,y)
      c.lineWidth=width;c.strokeStyle=color;c.stroke()
    }
    if(tap>0){
      for(const [width,color] of [[23,'#532006'],[17,'#f59000'],[8,'#fff393']]){
        c.strokeStyle=color;c.lineWidth=width
        c.beginPath();c.moveTo(x,390+dy);c.lineTo(x,390+dy+177*tap);c.stroke()
      }
    }
    c.save();c.translate(dx,dy);c.clip(arm);copy();c.restore()
  }
}

export function chickPaint(c,image,tier=1){
  const pilot=tier>1
  const wings=pilot?[
    new Path2D('M208 314 L175 244 L103 233 L94 342 L160 368 L186 336Z'),
    new Path2D('M420 314 L453 244 L525 233 L534 342 L468 368 L442 336Z')
  ]:[new Path2D('M188 271 L113 218 L58 239 L83 354 L162 387 L200 357 L223 317Z'),
    new Path2D('M431 271 L512 218 L563 241 L530 383 L438 375 L397 322Z')]
  const copy=()=>pilot?c.drawImage(image,106,60,414,548):c.drawImage(image,0,0,627,627)
  return (age,raise)=>{
    c.resetTransform();c.clearRect(0,0,800,800)
    c.scale(c.canvas.width/800,c.canvas.width/800)
    c.translate(87,28)
    copy();c.globalCompositeOperation='destination-out'
    for(const wing of wings)c.fill(wing)
    c.globalCompositeOperation='source-over'
    const flap=raise??.57*Math.sin(3*tau*age/.31)*Math.sin(Math.PI*clamp(age/.31))
    wings.forEach((wing,i)=>{
      const x=pilot?(i?438:190):(i?424:193),y=pilot?310:325
      c.save();c.translate(x,y);c.rotate((i?1:-1)*flap);c.translate(-x,-y)
      c.clip(wing);copy();c.restore()
    })
  }
}

export function royalPlate(T,model,image,assets,chick,bombActor=false){
  if(!image||image.data)return
  const print=model.getObjectByName('uv-print'),rim=model.getObjectByName('acrylic-cut')
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=bombActor?200:800
  const paint=(chick?chickPaint:emperorPaint)(canvas.getContext('2d'),image,model.userData.printTier)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter
  const h=model.userData.height,w=h*800/(chick?550:675)
  const geo=new T.PlaneGeometry(w,w)
  const mat=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.1,toneMapped:false,side:T.DoubleSide})
  const layer=new T.Mesh(geo,mat)
  layer.name=chick?'royal-wings':'royal-cape'
  layer.position.set(0,.514*h,-.082*h);layer.rotation.x=-.17
  layer.visible=false;model.add(layer)
  for(const item of [geo,mat,map])assets.add(item)
  return (t,raise)=>{
    layer.visible=raise!=null||t!=null&&t>=0&&t<(chick?.31:1.255)
    print.visible=rim.visible=!layer.visible
    if(layer.visible){paint(t,raise);map.needsUpdate=true}
  }
}

function outline(c,width=.026){
  c.strokeStyle='#742e0a';c.lineWidth=width;c.stroke()
  c.strokeStyle='#fff4a1';c.lineWidth=width*.42;c.stroke()
}
function flash(c,x,y,r){
  c.beginPath()
  for(let i=0;i<8;i++){
    const a=i*tau/8,d=i%2?r*.27:r
    c.lineTo(x+d*Math.cos(a),y+d*Math.sin(a))
  }
  c.closePath();c.fillStyle='#ffffbc';c.fill()
}
function goldenEgg(c,x,y,r,angle,star=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r)
  const paint=c.createLinearGradient?.(-1,-1,.8,1)
  if(paint)for(const [k,v] of star===2?[[0,'#fff'],[.27,'#75ffff'],[.61,'#1671ef'],[1,'#14147e']]:star===3?[[0,'#fff7a4'],[.44,'#ffaf16'],[.82,'#da1911'],[1,'#920a0b']]:[[0,'#fffce2'],[.24,'#ffed76'],[.49,'#ffbd11'],[.78,'#e06406'],[1,'#ffe441']])paint.addColorStop(k,v)
  c.beginPath();c.moveTo(0,-1.26)
  c.bezierCurveTo(-.93,-1.26,-1.7,1.14,0,1.14)
  c.bezierCurveTo(1.7,1.14,.93,-1.26,0,-1.26)
  c.fillStyle=paint||'#ffbe15';c.fill();outline(c,.118)
  c.fillStyle='#fffcd6';c.beginPath();c.ellipse(-.35,-.61,.14,.32,.59,0,tau);c.fill()
  seal(c,star,0,.06,.66,angle)
  flash(c,.45,.28,.19);c.restore()
}
function wave(c,x,y,u){
  if(u<0||u>=1)return
  c.save();c.globalAlpha*=1-u
  c.beginPath();c.ellipse(x,y,.19+.62*u,.062+.18*u,0,0,tau)
  c.lineWidth=.055*(1-u);c.strokeStyle='#ffb20f';c.stroke()
  c.lineWidth=.021*(1-u);c.strokeStyle='#fffde0';c.stroke()
  for(let j=0;j<9;j++){
    const a=tau*j/9
    flash(c,x+(.18+.59*u)*Math.cos(a),y+(.08+.26*u)*Math.sin(a)-.09,.053)
  }
  c.restore()
}
function hatch(c,x,y,u){
  if(u<0||u>=1)return
  c.save();c.globalAlpha*=1-ease((u-.53)/.47)
  for(const s of [-1,1]){
    c.save();c.translate(x+s*(.031+.43*u),y-.19-.38*Math.sin(Math.PI*u)+.13*u)
    c.scale(s,1);c.rotate(2.63*u)
    c.beginPath();c.moveTo(0,-.267)
    c.bezierCurveTo(.202,-.267,.37,.226,0,.226)
    c.lineTo(.061,.119);c.lineTo(-.018,.032);c.lineTo(.049,-.078);c.closePath()
    c.fillStyle='#ffad0b';c.fill();outline(c);c.restore()
  }
  c.restore()
}
function shield(c,p,u,star){
  if(u<0||u>=1)return
  c.save();c.translate(p.x,p.y)
  const r=.393*ease(u/.235)*(1+.11*Math.sin(Math.PI*u))
  c.globalAlpha*=1-ease((u-.73)/.27)
  c.beginPath()
  for(let j=0;j<6;j++){
    const a=j*tau/6-Math.PI/2
    c.lineTo(r*Math.cos(a),r*Math.sin(a))
  }
  c.closePath();c.fillStyle=star>1?royalColor(star)+'36':'#ffda3d26';c.fill()
  c.strokeStyle=star>1?royalColor(star):'#e78104';c.lineWidth=.055;c.stroke()
  c.strokeStyle='#ffea51';c.lineWidth=.037;c.stroke()
  c.strokeStyle='#ffffdb';c.lineWidth=.015;c.stroke()
  for(let j=0;j<6;j++){
    const a=j*tau/6-Math.PI/2
    flash(c,r*Math.cos(a),r*Math.sin(a),.041+.02*Math.sin(16*u+j))
    if(j===3)seal(c,star,0,r,.15,u)
  }
  c.restore()
}

export function royalScene(c,t,z,top,tip,ground,drops,guards,ceiling=50,star=1){
  if(!top||!tip||!ground||!(z>0))return
  const relative=p=>({x:(p.x-top.x)/z,y:(p.y-top.y)/z})
  c.save();c.translate(top.x,top.y);c.scale(z,z)
  c.lineJoin=c.lineCap='round'
  const a=relative(tip),floor=relative(ground)
  const glow=ease(t/.18)*(1-ease((t-.505)/.16))
  c.save()
  if(star>1)c.translate(-.68,.16-.044*Math.sin(t*9))
  else c.translate(-.08,-.25-.044*Math.sin(t*9))
  c.scale(glow,glow)
  if(star>1)seal(c,star,0,0,.255,t)
  else crownIcon(c)
  c.restore()
  if(t<.27)flash(c,a.x,a.y,.11*glow)
  const sky={x:.35,y:Math.max(-.93,(ceiling-top.y)/z)}
  if(drops.length&&t>=.27&&t<.465){
    const u=clamp((t-.27)/.195)
    const x=mix(a.x,sky.x,u),y=mix(a.y,sky.y,1-(1-u)**2)
    for(let i=1;i<=4;i++)flash(c,x,y+i*.072,.054-i*.009)
    goldenEgg(c,x,y,.063+.147*u,-.15*u,star)
  }
  for(const [i,p] of drops.entries()){
    const b=relative(p)
    if(t>=.465&&t<.73){
      const u=clamp((t-.465)/.265),spread=i-(drops.length-1)/2
      const x=mix(sky.x,b.x,ease(u/.78))+.34*(b.x<sky.x?-1:1)*Math.sin(Math.PI*u)
      const y=mix(sky.y,b.y-.207,u*u)-.21*Math.sin(Math.PI*u)
      c.save();c.globalAlpha*=u
      for(const s of [-1,0,1]){
        c.beginPath();c.moveTo(x+.096*s,y);c.lineTo(x+.096*s,y-.52+.16*Math.abs(s))
        c.strokeStyle=s?(star>1?royalColor(star):'#ffb51e'):'#fffcb8';c.lineWidth=s?.037:.066;c.stroke()
      }
      c.restore()
      goldenEgg(c,x,y,.21+.032*Math.sin(Math.PI*u),spread*.32*(1-u),star)
    }
    sealBurst(c,star,b,1,(t-.73)/.28)
    wave(c,b.x,b.y,(t-.73)/.224)
    hatch(c,b.x,b.y,(t-.73)/.246)
  }
  wave(c,floor.x,floor.y,(t-.96)/.26)
  for(const p of guards)shield(c,relative(p),(t-.96)/.31,star)
  c.restore()
}

export function clearEgg(ctx,c){
    // 沿 627 像素原稿的金色杖托上沿留口，杖杆与手指仍属印刷面。
    ctx.scale(c.width/627,c.height/627)
    ctx.fill(new Path2D('M450 134 H533 V210 L516 216 Q489 208 460 216 L450 206 Z'))
}

// 窄屏棋盘使用相同的杖托、翼片和落点，只替换这一拍的角色图片。
export function flatRoyal(c,t,origin,events,points,z,rescue=false){
  const eggs=rescue?[]:events.filter(e=>e.type==='egg').map(e=>points[e.to]).filter(Boolean)
  const guards=events.filter(e=>e.type==='shield').map(e=>points[e.to]).filter(Boolean)
  const {dx,dy}=command(t)
  const [ox,oy]=staffTip(origin.royalStar)
  const tip={x:origin.x+z*(ox+dx/675),y:origin.y-z*(oy-.5-dy/675)}
  if(origin.royal){
    c.drawImage(origin.royal,origin.x-.593*z,origin.y-.606*z,z*1.186,z*1.186)
    if(t<.27||!eggs.length||t>1.13){
      c.save();c.translate(tip.x,tip.y);c.scale(z,z)
      goldenEgg(c,0,0,.061*(t>1.13&&eggs.length?ease((t-1.13)/.14):1),0,origin.royalStar);c.restore()
    }
  }
  if(rescue){
    const foot=p=>({x:p.x,y:p.y+z*.36})
    const drops=[]
    reinforcements(events).forEach((at,i)=>{
      if(at==null)return
      const angle=approach(events[i].from,events[i].to)
      const floor=foot(points[events[i].to]),age=t-at,{lift,size,drift}=descent(age,angle)
      drops.push({floor,angle,feet:{x:floor.x+z*drift,y:floor.y-z*(lift+.36*(1-size))},age,width:size*.83,heavy:!drops.length})
    })
    const team=points.filter(p=>p.boost).map(p=>({feet:foot(p),width:.83,dir:events[0]?.side?-1:1}))
    rescueScene(c,t,z,{x:origin.x,y:origin.y-.5*z},drops,team,origin.royalStar)
    return
  }
  for(const p of eggs)if(p.royal){
    const u=clamp((t-.73)/.31)
    const size=z*.933*ease(u*1.75)
    c.drawImage(p.royal,p.x-size/2,p.y-size/2-z*.39*Math.sin(Math.PI*u),size,size)
  }
  royalScene(c,t,z,{x:origin.x,y:origin.y-z*.5},tip,{x:origin.x+z*.31,y:origin.y+z*.47},
    eggs.map(p=>({x:p.x,y:p.y+z*.34})),guards,z*.31,origin.royalStar)
}

function crownIcon(c){
  c.shadowColor='#ffb400';c.shadowBlur=9
  c.beginPath()
  for(const [x,y] of [[-.23,-.084],[-.1,-.018],[0,-.173],[.1,-.018],[.23,-.084],[.166,.096],[-.166,.096]])c.lineTo(x,y)
  c.closePath();c.fillStyle='#ffc317';c.fill();outline(c,.032)
  c.shadowBlur=0;c.fillStyle='#eb3443';c.beginPath();c.arc(0,0,.04,0,tau);c.fill()
  flash(c,-.23,-.084,.054);flash(c,.23,-.084,.054);flash(c,0,-.173,.057)
}

// 用角色高度作单位。门锁定在落点上方，喷口跟随角色移动。
export function rescueScene(c,t,z,top,drops,team,star=1){
  if(!(z>0))return
  c.save()
  c.lineCap=c.lineJoin='round'
  function place(p,s=1){
    c.save();c.translate(p.x,p.y);c.scale(z*s,z*s)
  }
  function line(color,w,...path){
    c.beginPath()
    for(const [x,y] of path)c.lineTo(x,y)
    c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  function thrust(x,y,length,w){
    for(const [color,k] of [[star===3?'#f22c0b':'#1663fd',1],[star===3?'#ffce0a':'#29ecff',.71],['#fff',.39]]){
      c.beginPath();c.moveTo(x-w*k,y);c.lineTo(x,y+length*k);c.lineTo(x+w*k,y)
      c.fillStyle=color;c.fill()
    }
  }
  const alert=ease((t-.16)/.11)
  place(top,ease(t/.12)*(1-ease((t-.38)/.16)))
  c.translate(0,-.26)
  c.save();c.scale(1-alert,1-alert);crownIcon(c);c.restore()
  if(alert){
    c.scale(alert,alert)
    c.beginPath();c.moveTo(0,-.21);c.lineTo(.235,.16);c.lineTo(-.235,.16);c.closePath()
    c.fillStyle='#ff2449';c.fill();c.strokeStyle='#510e2c';c.lineWidth=.06;c.stroke()
    c.strokeStyle='#fff3a2';c.lineWidth=.024;c.stroke()
    line('#fff',.05,[0,-.075],[0,.011]);flash(c,0,.086,.04)
    for(const d of [-1,1])line('#ffdb54',.038,[d*.26,-.04],[d*(.34+.045*Math.sin(52*t)),-.08])
  }
  c.restore()
  for(const {floor,feet,age,heavy,width,angle} of drops){
    sealBurst(c,star,floor,z*(heavy?1:.72),age/.29)
    const gate=ease((t-.19)/.145)*(1-ease((age+.25)/.105))
    if(gate>0){
      place({x:floor.x+angle*z,y:Math.max(.14*z,floor.y-(angle?.86:1.13)*z)},gate)
      seal(c,star,0,-.23,.19,t)
      c.scale(1,.32);c.rotate(t*5)
      c.beginPath();c.arc(0,0,.38,0,tau);c.fillStyle='#0c173add';c.fill()
      c.lineWidth=.11;c.strokeStyle='#152140';c.stroke()
      c.lineWidth=.048;c.strokeStyle=star>1?royalColor(star):'#67f7ff';c.stroke()
      for(let j=0;j<8;j++){
        c.rotate(tau/8);c.fillStyle=j%2?'#bfdbff':star>1?royalColor(star):'#ffb932';c.fillRect(.38,-.08,.088,.16)
      }
      c.restore()
    }
    if(age<0&&age>-.29&&feet){
      place(feet,width)
      for(const d of [-1,1]){
        const x=d*(heavy?.23:.32),y=heavy?-.045:-.22
        if(!heavy){
          c.fillStyle='#142046';c.fillRect(x-.088,y-.24,.176,.25)
          c.fillStyle='#96b2e4';c.fillRect(x-.052,y-.215,.104,.145)
          line('#46efff',.038,[x-.055,y-.03],[x+.055,y-.03])
        }
        thrust(x,y,.39+.08*Math.sin(88*t+d),.084)
      }
      c.restore()
    }
    if(age>=0&&age<.29){
      place(floor,heavy?1:.54)
      const u=age/.29
      c.globalAlpha*=1-u*u
      c.scale(1,.43)
      if(heavy)for(let j=0;j<7;j++){
        c.rotate(tau/7)
        const r=.42+.54*ease(u*4)
        const path=[[.19,0],[r*.59,.055],[r*.73,-.029],[r,.07]]
        line('#13142d',.052,...path);line('#a9f7ff',.016,...path)
      }
      c.beginPath();c.arc(0,0,.23+.66*u,0,tau)
      c.strokeStyle='#baffff';c.lineWidth=.081*(1-u);c.stroke()
      c.restore()
    }
  }
  if(t>.955)for(const {feet,dir,width} of team){
    place(feet,width)
    seal(c,star,-dir*.49,-.47,.23,t)
    const boost=ease((t-.955)/.075)*(1-ease((t-1.15)/.12))
    c.scale(dir*boost,boost);c.translate(-.23,-.25);c.rotate(1.37)
    thrust(0,0,.58+.07*Math.cos(t*83),.105)
    thrust(.15,.025,.37,.063)
    c.restore()
  }
  c.restore()
}

// 鸡场执法。印章只跟随成功眩晕的目标，墨镜跟随已出生小鸡的脸部。
import {refereeBadge} from './red-card.mjs'
export function penaltyScene(c,t,z,ref,victim,tip,drops,dir,star=1,refStar=1){
  if(!(z>0))return
  c.save();c.lineCap=c.lineJoin='round'
  const place=(p,s=1)=>{c.save();c.translate(p.x,p.y);c.scale(z*s,z*s)}
  const stroke=(color,w)=>{c.lineWidth=w;c.strokeStyle=color;c.stroke()}
  if(t<.29){
    place(ref.mouth)
    c.scale(dir,1)
    for(let i=0;i<3;i++){
      const u=(t-.045*i)/.16
      if(u<=0||u>=1)continue
      c.globalAlpha=1-u
      c.beginPath();c.arc(0,0,.09+.47*u,-.51,.51);stroke(refStar===2?'#47edff':refStar===3?'#ffc42c':'#fff594',.049)
    }
    c.restore()
  }
  if(t>.12&&t<.53){
    const up=ease((t-.12)/.125)*(1-ease((t-.37)/.16))
    place(ref.hand,up)
    c.rotate(.14*dir)
    c.fillStyle='#ff163e';c.fillRect(-.15,-.44,.3,.44)
    c.strokeStyle='#31122e';c.lineWidth=.051;c.strokeRect(-.15,-.44,.3,.44)
    c.strokeStyle='#ffb66d';c.lineWidth=.016;c.strokeRect(-.13,-.42,.26,.40)
    refereeBadge(c,refStar,0,-.22,.18)
    flash(c,.14,-.42,.095)
    c.restore()
  }
  if(victim){
    const u=ease((t-.07)/.14)*(1-ease((t-.86)/.21))
    place(victim)
    c.globalAlpha*=u
    c.fillStyle='rgba(255,246,163,.19)'
    c.beginPath();c.moveTo(-.14,-2.5);c.lineTo(.14,-2.5);c.lineTo(.66,.67);c.lineTo(-.66,.67);c.fill()
    c.beginPath();c.ellipse(0,.67,.66,.19,0,0,tau);stroke('#fff595',.034)
    c.restore()
    if(t>.29&&t<.81){
      const hit=ease((t-.29)/.155)
      place(victim)
      c.globalAlpha*=ease((t-.29)/.08)*(1-ease((t-.66)/.15))
      c.translate(0,-.35-.77*(1-hit));c.rotate(-.16)
      const size=1+.55*(1-hit)-.13*Math.sin(Math.PI*clamp((t-.445)/.103))
      c.scale(size,size)
      c.fillStyle='#fff0c9';c.fillRect(-.54,-.25,1.08,.5)
      c.strokeStyle='#58142a';c.lineWidth=.102;c.strokeRect(-.54,-.25,1.08,.5)
      c.strokeStyle='#ff2534';c.lineWidth=.065;c.strokeRect(-.54,-.25,1.08,.5)
      for(const side of [-1,1])refereeBadge(c,refStar,side*.59,0,.18)
      c.fillStyle='#e9172c';c.font='1000 42px "Microsoft YaHei",sans-serif'
      c.textAlign='center';c.textBaseline='middle'
      c.scale(.01,.01);c.fillText('罚站',0,2);c.restore()
    }
    if(t>.75){
      place(victim,ease((t-.75)/.09)*(1-ease((t-1.13)/.14)))
      c.translate(.09,-.64+.037*Math.sin(34*t));c.rotate(.21)
      c.scale(.01,.01);c.font='1000 52px sans-serif';c.textAlign='center'
      c.lineWidth=9;c.strokeStyle='#301631';c.strokeText('?',0,0);c.fillStyle='#ffe23c';c.fillText('?',0,0)
      c.restore()
    }
  }
  if(t>.49&&t<.79&&drops.length){
    place(tip);seal(c,star,0,0,.34,t);flash(c,0,0,.23*Math.sin(Math.PI*(t-.49)/.30));c.restore()
  }
  for(const {floor,eyes,width} of drops){
    place(floor)
    if(t>=.55&&t<.85){
      const u=(t-.55)/.30
      const y=-.22-Math.min(1.84,floor.y/z-.47)*(1-u*u)
      c.globalAlpha*=ease(u*4)
      c.beginPath();c.moveTo(0,y);c.lineTo(0,y-.54);stroke(star>1?royalColor(star):'#ffc231',.08)
      goldenEgg(c,0,y,.238,.25*Math.sin(Math.PI*u),star)
    }
    sealBurst(c,star,{x:0,y:0},1,(t-.85)/.28)
    wave(c,0,0,(t-.85)/.21);hatch(c,0,0,(t-.85)/.20)
    c.restore()
    if(eyes&&t>.91){
      place(eyes,width*ease((t-.91)/.064)*(1-ease((t-1.2)/.07)))
      c.beginPath();c.moveTo(-.32,-.048);c.lineTo(.32,-.048);stroke('#171127',.05)
      for(const d of [-1,1]){
        c.save();c.scale(d,1)
        c.beginPath();c.moveTo(.023,-.058);c.lineTo(.258,-.058)
        c.quadraticCurveTo(.25,.106,.121,.092);c.quadraticCurveTo(.04,.09,.023,-.058)
        c.fillStyle='#121126';c.fill();stroke('#171127',.018)
        c.beginPath();c.moveTo(.13,-.033);c.lineTo(.087,.019);stroke('#82edff',.024)
        c.restore()
      }
      c.restore()
    }
  }
  c.restore()
}

export function flatPenalty(c,t,main,points,z){
  const origin=points[main.origin],ref=points[main.partner],dir=main.side?-1:1
  const offset=(p,x,y)=>({x:p.x+z*x,y:p.y+z*y})
  const stun=main.events.find(e=>e.type==='stun')
  const u=Math.max(0,(t-.375)*1.42)
  const {dx,dy}=command(u)
  const [ox,oy]=staffTip(origin.royalStar)
  const tip=offset(origin,ox+dx/675,.5-oy+dy/675)
  if(origin.royal){
    c.drawImage(origin.royal,origin.x-.593*z,origin.y-.606*z,z*1.186,z*1.186)
    c.save();c.translate(tip.x,tip.y);c.scale(z,z);goldenEgg(c,0,0,.061,0,origin.royalStar);c.restore()
  }
  const drops=main.events.filter(e=>e.type==='egg').map(e=>{
    const p=points[e.to],g=p.guard||p,age=clamp((t-.85)/.18)
    const width=1.15*ease(age*1.65),h=.19*Math.sin(Math.PI*age)
    if(g.royal)c.drawImage(g.royal,g.x-z*width/2,g.y-z*(width/2+h),z*width,z*width)
    return {floor:offset(p,0,.36),eyes:offset(g,0,-h-.16*width),width:width*.75}
  })
  penaltyScene(c,t,z,{mouth:offset(ref,0,.03),hand:offset(ref,.36*dir,-.22)},
    stun&&offset(points[stun.to],0,-.12),tip,drops,dir,origin.royalStar,ref.refStar)
}

// 鸡不可失。玉米沿抛物线飞到实际孵化格，碎屑再汇入每个受益者。
export function flake(c,x,y,r,spin){
  c.save();c.translate(x,y);c.scale(r,r);c.rotate(spin)
  c.beginPath();c.moveTo(-.87,.07)
  c.bezierCurveTo(-1.33,-.28,-.91,-.92,-.48,-.72)
  c.bezierCurveTo(-.4,-1.26,.42,-1.14,.43,-.7)
  c.bezierCurveTo(1.05,-.91,1.29,-.07,.83,.14)
  c.bezierCurveTo(1.15,.65,.43,1.08,.12,.74)
  c.bezierCurveTo(-.21,1.23,-1.03,.86,-.77,.45)
  c.quadraticCurveTo(-1.21,.28,-.87,.07)
  c.fillStyle='#ffe498';c.fill();outline(c,.093)
  for(const [a,b] of [[-.48,-.32],[.03,-.55],[.59,-.24],[-.42,.41],[.36,.37]]){
    c.beginPath();c.arc(a,b,.34,0,tau);c.fillStyle='#fffbe0';c.fill()
  }
  c.beginPath();c.moveTo(-.26,-.12);c.lineTo(.03,.14);c.lineTo(.29,-.21)
  c.lineWidth=.16;c.strokeStyle='#d87712';c.stroke()
  c.restore()
}
export function kernel(c,x,y,r,angle){
  c.save();c.translate(x,y);c.scale(r,r);c.rotate(angle)
  c.beginPath();c.moveTo(-.38,.79)
  c.bezierCurveTo(-.48,.5,-1.28,-.43,-.68,-.81)
  c.quadraticCurveTo(0,-1.12,.68,-.81)
  c.bezierCurveTo(1.28,-.43,.48,.5,.38,.79)
  c.quadraticCurveTo(0,1.02,-.38,.79)
  c.fillStyle='#ffad08';c.fill();outline(c,.17)
  c.beginPath();c.ellipse(-.15,-.51,.49,.24,-.28,0,tau);c.fillStyle='#fff894';c.fill()
  c.restore()
}
export function popcornScene(c,t,z,source,tip,drops,guards,star=1){
  if(!(z>0))return
  c.save();c.lineJoin=c.lineCap='round';c.scale(z,z)
  const light=ease((t-.28)/.095)*(1-ease((t-.52)/.12))
  for(const [i,p] of drops.entries()){
    const d=i%2?1:-1,u=ease((t-.12-.032*(i%2))/.28)
    const x=mix(source.x,p.x,u)/z+d*.245*Math.sin(u*Math.PI)
    const y=mix(source.y,p.y-.39*z,u)/z-.67*Math.sin(u*Math.PI)
    if(t>.12&&t<.58){
      if(light){
        c.save();c.globalAlpha*=light
        const tx=tip.x/z,ty=tip.y/z
        c.beginPath();c.moveTo(tx,ty)
        c.bezierCurveTo(tx,ty-.68,x,Math.min(ty-.43,y-.34),x,y)
        c.lineWidth=.084;c.strokeStyle=star>1?royalColor(star):'#ff9708';c.stroke()
        c.lineWidth=.036;c.strokeStyle='#fff8ac';c.stroke()
        flash(c,tip.x/z,tip.y/z,.155);c.restore()
      }
      const grow=ease((t-.39)/.18)
      kernel(c,x,y,(.142+.187*grow)*ease((t-.12)/.065),d*(1-u)*4+.14*grow*Math.sin(107*t))
    }
    const pop=(t-.58)/.235
    if(pop>=0&&pop<1){
      c.save();c.globalAlpha*=1-ease((pop-.36)/.64)
      sealBurst(c,star,{x:p.x/z,y:p.y/z},1,pop)
      wave(c,p.x/z,p.y/z,pop)
      flake(c,x,y-.14*Math.sin(Math.PI*pop),.32+.235*Math.sin(Math.PI*pop),d*pop*.59)
      c.restore()
    }
  }
  for(const [i,g] of guards.entries()){
    const p=drops.length?drops[i%drops.length]:tip
    const x=g.center.x/z,y=g.center.y/z
    if(t>=.58&&t<.958){
      for(let j=0;j<6;j++){
        const a=tau*j/6,u=clamp((t-.58-j*.007)/.34),v=ease(u)
        const arc=Math.sin(u*Math.PI)
        flake(c,mix(p.x/z,x,v)+Math.cos(a)*(.28*v+.71*arc),
          mix(p.y/z-.42,y,v)+Math.sin(a)*(.26*v+.44*arc)-.28*arc,
          .101*ease(u*6)*(1-ease((u-.79)/.21)),j+u*5)
      }
    }
    if(t<.92)continue
    const fade=1-ease((t-1.17)/.10)
    c.save();c.translate(x,y);c.scale(g.width,g.width);c.globalAlpha*=fade
    const lock=ease((t-.92)/.09)
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.translate(.28*(1-lock),0);c.globalAlpha*=lock
      c.beginPath();c.moveTo(0,.15);c.lineTo(.25,.028);c.lineTo(.35,.082)
      c.lineTo(.25,.27);c.lineTo(0,.365);c.closePath();c.fillStyle='#ffb600';c.fill();outline(c,.035)
      c.beginPath();c.moveTo(.025,.22);c.lineTo(.24,.126);c.strokeStyle='#fffac0';c.lineWidth=.039;c.stroke()
      c.restore()
    }
    flash(c,0,.207,.099*lock)
    seal(c,star,0,.205,.2*lock,t)
    if(g.charge){
      const spark=ease((t-.968)/.073)
      for(const side of [-1,1])flash(c,side*.113,-.213,.091*spark)
      c.translate(0,-.77);c.scale(spark,spark)
      c.beginPath()
      for(const [a,b] of [[.02,-.244],[-.16,.027],[-.025,.027],[-.088,.225],[.183,-.061],[.064,-.061],[.159,-.244]])c.lineTo(a,b)
      c.closePath();c.fillStyle='#ffdc00';c.fill();outline(c,.048)
    }
    c.restore()
  }
  c.restore()
}

export function flatPopcorn(c,t,main,points,z){
  const origin=points[main.partner],corn=points[main.origin]
  const {dx,dy}=command(t)
  const [ox,oy]=staffTip(origin.royalStar)
  const tip={x:origin.x+z*(ox+dx/675),y:origin.y-z*(oy-.5-dy/675)}
  if(origin.royal){
    c.drawImage(origin.royal,origin.x-.593*z,origin.y-.606*z,z*1.186,z*1.186)
    c.save();c.translate(tip.x,tip.y);c.scale(z,z);goldenEgg(c,0,0,.061,0,origin.royalStar);c.restore()
  }
  const drops=[],guards=[],charged=new Set(main.events.filter(e=>e.type==='energy').map(e=>e.target))
  const age=clamp((t-.58)/.31)
  for(const e of main.events){
    const p=points[e.to],g=p.guard||p
    const u=ease(age),x=mix(p.x,g.x,u),y=mix(p.y,g.y,u)-.21*z*Math.sin(Math.PI*u)
    if(e.type==='egg'){
      drops.push({x:p.x,y:p.y+.35*z})
      const w=z*1.15*ease(age*2.1)
      if(g.royal)c.drawImage(g.royal,x-w/2,y-w/2,w,w)
    }
    if(e.type==='shield')guards.push({center:g,width:.86,charge:charged.has(e.target)})
  }
  popcornScene(c,t,z,{x:corn.x,y:corn.y-.27*z},tip,drops,guards,origin.royalStar)
}
