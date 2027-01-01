import {ironPose} from './double-iron.mjs'
import {starPose,orbitLight} from './orbit-shot.mjs'
import {hookPose} from './beat-hook.mjs'
import {flake} from './royal.mjs'
import {note} from './sing-shot.mjs'
import {refereeLean} from './red-card.mjs'

// q 从起手走到命中，rest 从命中走到收招。位移以角色高度为单位。
const tau=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
const beat=(t,a,b)=>Math.sin(Math.PI*clamp((t-a)/(b-a)))

export function drillPose(q,r){
  const slam=ease((q-.27)/.13)
  return {lift:ease(q/.26)*(1-slam),press:slam*(1-ease((q-.68+r)/.52)),
    grip:ease(q/.24)*(1-ease((q-.81+r)/.65)),
    shake:Math.sin(95*(q-.4))*slam*(1-ease((q-.4)/.32))}
}

// u42 原画 332 × 427。镐和握把上的手一起移动，另一只手从袖口伸出。
export function drillPaint(c,image){
  const tool=new Path2D('M0 158 L74 158 Q122 165 131 211 L126 250 L103 310 L81 319 L55 380 L44 401 L0 402Z')
  const fist=new Path2D('M255 268 Q255 237 288 237 L323 249 L332 316 L260 308Z')
  const frame=new Path2D('M0 0H332V427H0Z')
  frame.addPath(tool);frame.addPath(fist)
  return (_, {lift,press,grip,shake})=>{
    c.clearRect(0,0,332,427)
    c.save();c.clip(frame,'evenodd');c.drawImage(image,0,0,332,427);c.restore()
    const dx=10*grip+2*shake,dy=-43*lift+22*press+4*shake
    c.save()
    c.lineCap='round'
    const arm=(x,y,u,v,width)=>{
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
      c.lineWidth=width+8;c.strokeStyle='#251725';c.stroke()
      c.lineWidth=width;c.strokeStyle='#f99815';c.stroke()
      c.lineWidth=width*.42;c.strokeStyle='#ffd147';c.stroke()
    }
    if(grip)arm(105,211,83+dx,219+dy,56)
    c.save();c.translate(dx,dy);c.clip(tool);c.drawImage(image,0,0,332,427);c.restore()
    const x=288-162*grip+dx,y=267-13*grip+dy
    if(grip)arm(268,232,x,y,37)
    c.translate(x-288,y-267);c.clip(fist);c.drawImage(image,0,0,332,427)
    c.restore()
  }
}
export const penaltyBeat=.4
export const slateBeat=.4
export const slateClap=q=>ease((q-.28)/.12)*(1-ease((q-.48)/.28))
export function lidLift(q){
  return q<=0||q>=.4?0:Math.round(5*Math.sin(q*5*Math.PI)**2)
}

// 627 像素原画，保留金边，盖下露出深色壶口。
export function kettleFrame(image,i){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=627
  const c=canvas.getContext('2d')
  c.drawImage(image,0,0,627,627)
  if(!i)return canvas
  const lid=new Path2D('M207 147 Q310 176 410 148 L410 125 L350 89 L350 41 H268 V90 L207 126Z')
  c.save();c.clip(lid);c.clearRect(0,0,627,627)
  c.fillStyle='#34231d';c.beginPath();c.ellipse(309,149,92,18,0,0,tau);c.fill()
  c.restore()
  c.translate(0,-i*3);c.clip(lid);c.drawImage(image,0,0,627,627)
  return canvas
}

// 所有偏移相对头盔金环中心，纵坐标向下。命中后金环沿原路回收。
export function cometPose(q,dir,rest=0){
  const open=ease(q/.29)*(1-ease((rest-.13)/.73)),fuse=ease((q-.38)/.18)
  const lift=.155*ease(q/.36)*(1-ease((rest-.18)/.75))
  const phase=dir*tau*(q*2.1+q*q*3.6)
  const x=dir*.31*open,y=-.275*open,rx=.339+.19*open,ry=.071+.083*open
  const planets=[]
  if(fuse<1)for(let i=0;i<3;i++){
    const a=phase+i*tau/3,u=rx*Math.cos(a),v=ry*Math.sin(a)
    planets.push({x:x+(.95*u+.312*v)*(1-fuse),y:y+(-.312*u+.95*v)*(1-fuse),
      radius:[.083,.063,.046][i]*ease(q/.16)*(1-.8*fuse)})
  }
  const travel=clamp((q-.61)/.39)**1.45
  return {open,lift,phase,x,y,rx,ry,planets,travel,arc:.115*Math.sin(Math.PI*travel),
    radius:.151*ease((q-.52)/.08),nod:beat(q,.53,.77)}
}

// 只重绘金环遮住的头盔上半部，保留抱臂、披风和原画下半张脸。
export function cometPrint(c,image,f){
  c.save()
  c.setTransform(c.canvas.width/320,0,0,c.canvas.height/424,0,0)
  c.clearRect(0,0,320,424)
  c.drawImage(image,0,185,320,239,0,185,320,239)
  c.translate(0,11*f.nod)
  c.save()
  c.beginPath();c.ellipse(163,111,103,102,0,0,tau);c.clip()
  c.drawImage(image,0,0,320,192,0,0,320,192)
  c.save()
  c.beginPath();c.moveTo(50,74);c.lineTo(275,3);c.lineTo(275,69);c.lineTo(50,141);c.closePath();c.clip()
  const glass=c.createRadialGradient(143,63,8,160,110,104)
  for(const [u,color] of [[0,'#617cfe'],[.76,'#172e93'],[.92,'#111963'],[.98,'#cadbff'],[1,'#130d3b']])glass.addColorStop(u,color)
  c.fillStyle=glass;c.fillRect(0,0,320,180)
  const face=c.createRadialGradient(146,89,5,163,120,70)
  face.addColorStop(0,'#fff5ec');face.addColorStop(.7,'#d9cde1');face.addColorStop(1,'#9884b1')
  c.beginPath();c.ellipse(163,132,69,66,0,0,tau);c.fillStyle=face;c.fill()
  c.lineWidth=4;c.strokeStyle='#22173c';c.stroke()
  c.restore()
  c.globalAlpha=f.open
  c.shadowColor='#a600ff';c.shadowBlur=19
  for(const side of [-1,1]){
    c.save();c.translate(163+side*32,142);c.rotate(-side*.57)
    c.beginPath();c.ellipse(0,0,24,7,0,0,tau);c.fillStyle='#ac36ff';c.fill()
    c.beginPath();c.ellipse(0,0,19,3.6,0,0,tau);c.fillStyle='#fff1ff';c.fill()
    c.restore()
  }
  c.restore();c.restore()
}
// 先到目标上方再下落，收网后向上回弹。闪避直接越过头顶。
export function rimPose(q,rest,miss){
  const out=clamp((q-.38)/.62),back=clamp((rest-(miss?0:.28))/(miss?1:.72))
  const travel=ease(out/.86)*(1-ease(back))
  const pinch=miss?0:beat(rest,0,.32)
  const arc=.55*Math.sin(Math.PI*out)+.51*Math.sin(Math.PI*back)
  const shake=miss?0:Math.sin(rest*52)*(1-ease(rest/.32))
  return {travel,arc,spin:tau*(out-back),tilt:.24*(1-travel)+.09*shake,
    radius:(.24+.22*travel-.064*pinch)*ease((q-.29)/.11)*ease((1-rest)/.12),
    drop:.18+.065*Math.sin(Math.PI*(out+back))+.105*pinch}
}
export function peck(q,r){
  const load=ease(q/.44)*(1-ease((q-.44)/.36))
  const thrust=ease((q-.52)/.48)*(1-ease(r/.54))
  const tremor=beat(r,.36,.69)-.5*beat(r,.69,.96)
  return {load,thrust,flap:.29*load+.12*thrust,
    lean:-.16*load+.47*thrust-.076*tremor,
    lift:.18*thrust+.022*tremor}
}

export function bootTuck(q){
  return ease((q-.2)/.21)*(1-ease((q-.51)/.16))
}

// u52 原画为 412 × 439。沿裙甲与拳套内缘分出两腿，以髋部为轴收腿。
export function bootPaint(c,image){
  const body=new Path2D()
  body.rect(0,0,412,439)
  const legs=[-1,1].map(side=>{
    const outline=new Path2D(),x=u=>206+side*u
    outline.moveTo(x(101),289)
    for(const [u,v] of [[82,274],[35,263],[29,311],[0,349],[0,439],[206,439],
      [206,336],[132,336],[113,316],[108,304]])outline.lineTo(x(u),v)
    outline.closePath()
    body.addPath(outline)
    return {side,outline,hip:x(55)}
  })
  return (_,tuck)=>{
    c.clearRect(0,0,412,439)
    for(const {side,outline,hip} of legs){
      c.save()
      c.translate(hip,278-15*tuck)
      c.rotate(side*.31*tuck)
      c.translate(-hip,-278)
      c.clip(outline)
      c.drawImage(image,0,0,412,439)
      c.restore()
    }
    c.save()
    c.clip(body,'evenodd')
    c.drawImage(image,0,0,412,439)
    c.restore()
  }
}

export function gesture(shape,q,rest){
  const wind=beat(q,0,.5),swing=beat(q,.24,.87),hit=ease((q-.48)/.52)*(1-ease(rest/.78))
  const snap=beat(q,.31,.68),shake=Math.sin(q*34)*wind
  // 前移、升高、前倾、转肩
  switch(shape){
    case 'melon':{
      const draw=ease(q/.19)*(1-ease((q-.255)/.083))
      const spit=ease((q-.255)/.085)*(1-ease((q-.4)/.46))
      return [0,0,.156*spit-.108*draw,0]
    }
    case 'card':{
      const lean=refereeLean(q,rest)
      return [.5*Math.sin(lean),.5*(Math.cos(lean)-1),lean,0]
    }
    case 'halberd':{
      const {load,drive}=gatePose(q,rest)
      return [.19*drive-.105*load,.018*drive,.29*drive-.115*load,.12*load]
    }
    case 'bow':{
      const inhale=ease(q/.28)*(1-ease((q-.3)/.21))
      const sing=ease((q-.31)/.22)*(1-ease((q-.58)/.42))
      return [0,0,-.19*inhale+.19*sing-.046*beat(rest,0,.68),.09*inhale]
    }
    case 'talisman':{
      const load=beat(q,0,.4),flick=beat(q,.29,.64)
      return [.055*flick-.033*load,0,.135*flick-.105*load,.13*load-.09*flick]
    }
    case 'scissors':{
      const drive=ease((q-.29)/.42)*(1-ease(rest/.86))
      const cut=beat(q,.34,.77)-beat(q,.69,1)
      return [.21*drive-.055*wind,-.04*wind,.13*drive+.055*wind,.34*cut-.21*wind]
    }
    case 'hoop':{
      const low=beat(q,0,.61),pass=beat(q,.54,.91),catching=beat(rest,.76,1)
      return [.074*pass-.033*catching,-.042*low,.102*pass-.046*catching,.11*Math.sin(12*q)*low]
    }
    case 'glove':{
      const {reach,lift,lean,turn}=hookPose(q,rest)
      return [reach,lift,lean,turn]
    }
    case 'orbit':{
      const {lift,push}=starPose(q,rest)
      return [.082*push,lift,.12*push,0]
    }
    case 'pump':{
      // 喷口三次变向，最后一段才冲向目标。回程先腾空，再落地泄压。
      const left=ease(q/.22)-ease((q-.22)/.26)
      const right=ease((q-.22)/.26)-ease((q-.48)/.21)
      const wobble=ease((q-.48)/.21)-ease((q-.69)/.31)
      const dash=ease((q-.69)/.31)*(1-ease(rest/.47))
      const bounce=beat(rest,0,.57),settle=beat(rest,.29,.67)
      const squeeze=ease((rest-.5)/.16)*(1-ease((rest-.71)/.21))
      return [-.16*left+.108*right-.088*wobble+.109*dash-.085*settle,
        .082*left+.226*right+.235*wobble+.125*dash+.24*bounce,
        -.34*left+.285*right-.26*wobble+.565*dash-.28*settle,
        .18*(right-left)+.13*settle,squeeze]
    }
    case 'antenna':{
      const t=clamp(q/.38),wobble=Math.sin(2*tau*t)*Math.sqrt(Math.sin(Math.PI*t))
      return [0,0,.105*wobble,.09*wobble]
    }
    case 'gramophone':{
      const load=ease(q/.21)*(1-ease((q-.21)/.18))
      const sing=ease((q-.21)/.19)*(1-ease((q-.49)/.51))
      return [0,0,-.18*load+.205*sing-.035*beat(rest,0,.63),.09*load]
    }
    case 'buckle':{
      const {load,reach,recoil}=bucklePose(q,rest)
      return [0,0,.14*reach-.12*load-.24*recoil,.17*(reach-load)-.1*recoil,.105*load]
    }
    case 'pan':{
      const {load,throwing}=bentoMotion(q)
      return [.068*throwing-.025*load,-.025*load+.035*throwing,-.16*load+.21*throwing,.04*throwing]
    }
    case 'slate':return [0,0,-.17*beat(q,0,.37)+.21*beat(q,.32,.76),0]
    case 'clock':return [0,.048*wind,.085*shake+.14*beat(q,.42,.84),.048*shake]
    case 'keyboard':{
      const draw=beat(q,0,.58),punch=ease((q-.46)/.32)*(1-ease(rest/.69))
      return [.16*punch-.06*draw,.035*swing,.23*punch-.12*draw,.37*(draw-punch)]
    }
    case 'rocket':{
      const f=cometPose(q,1,rest)
      return [0,f.lift,-.09*beat(q,0,.56)+.18*f.nod,0]
    }
    case 'scoop':return [0,-.096*beat(q,0,.33)+.128*beat(q,.33,.73),.036*wind,0]
    case 'sickle':{
      const crouch=ease(q/.29)*(1-ease((q-.29)/.23))
      const rush=ease((q-.32)/.62)*(1-ease((rest-.05)/.82))
      const hook=ease((q-.73)/.27)*(1-ease(rest/.56))
      return [-.105*crouch+.43*rush,.28*beat(q,.32,1)+.16*beat(rest,.04,.88),
        .15*crouch+.26*rush+.18*hook,.43*rush-.92*hook,crouch]
    }
    case 'battery':{
      const thrust=ease((q-.32)/.23)*(1-ease(rest/.78))
      const load=ease(q/.31)*(1-ease((q-.32)/.2))
      return [.09*thrust-.05*load,0,.21*thrust-.15*load,.36*load-.3*thrust]
    }
    case 'skewer':return [.08*snap,.05*wind,.17*snap-.18*wind,.4*snap]
    case 'teapot':{
      const tilt=.235*ease((q-.32)/.27)*(1-ease(rest/.37))
      return [0,0,tilt-.115*beat(q,0,.49)-.088*beat(rest,.14,.77),0]
    }
    case 'pear':{
      const jump=clamp((q-.27)/.73),back=clamp((rest-.22)/.70)
      const land=ease((q-.74)/.26)*(1-ease(rest/.51))
      const travel=ease(jump)*(1-ease(back))
      const lift=.58*4*jump*(1-jump)+.26*4*back*(1-back)
      const crouch=.17*beat(q,0,.34)+.105*land+.058*beat(rest,.84,1)
      return [travel,lift,.24*land-.095*beat(q,.26,.8),0,crouch]
    }
    case 'whistle':{
      const inhale=ease(q/.27)*(1-ease((q-.27)/.16))
      const blow=ease((q-.29)/.17)*(1-ease((q-.59)/.41))
      const lean=.23*blow-.14*inhale-.075*beat(rest,0,.83)
      return [.5*Math.sin(lean),.5*(Math.cos(lean)-1),lean,0]
    }
    case 'net':{
      const nod=ease((q-.24)/.16)*(1-ease((q-.42)/.48))
      return [0,0,.28*nod-.17*beat(q,0,.36),.13*beat(q,0,.42)]
    }
    case 'shield':{
      const dip=beat(q,0,.36)**2,flick=beat(q,.28,.57)**2
      const wobble=.125*Math.sin(2*tau*rest)*(1-rest)**1.4
      return [0,0,.10*dip-.07*beat(q,.19,.35)+.22*flick+wobble,.12*flick]
    }
    case 'mixer':{
      const nod=beat(q,0,.22),push=beat(q,.22,.58)
      return [.045*push,-.026*nod-.045*push,.09*nod+.18*push,.04*push]
    }
    case 'film':{
      const inhale=ease(q/.29)*(1-ease((q-.29)/.18))
      const shout=ease((q-.31)/.23)*(1-.3*ease((q-.54)/.46))*(1-ease(rest/.84))
      const lean=.21*shout-.16*inhale
      return [.5*Math.sin(lean),.5*(Math.cos(lean)-1),lean,0]
    }
    case 'bell':{
      const draw=ease(q/.32)*(1-ease((q-.32)/.13))
      return [0,0,-.12*draw+.105*beat(q,.35,.56)-.033*beat(q,.5,.79),0]
    }
    case 'key':return [.12*snap,.075*wind-.056*snap,.23*snap,.15*shake]
    case 'weight':{
      const load=beat(q,0,.21),air=clamp((q-.21)/.46)
      const land=beat(q,.67,.96),lift=air<.6?1-(1-air/.6)**2:1-((air-.6)/.4)**2
      return [0,.83*lift,.18*load-.06*bootTuck(q)+.14*land,0,1.3*load+1.2*land]
    }
    case 'mirror':return [0,0,.039*beat(q,.47,.83)-.025*beat(q,.28,.55),0]
    case 'bulldozer':{
      const {lift,press}=drillPose(q,rest)
      return [0,0,.105*press-.064*lift,0]
    }
    case 'barbell':{
      const p=ironPose(q,rest)
      return [0,0,p.lean,.12*p.throwOut]
    }
    case 'stamp':return [.08*snap,.04*swing,.18*wind-.21*snap,.34*wind]
    case 'tuningFork':return [.04*snap,0,.105*snap,.07*wind,.21*beat(q,0,.53)]
    case 'beak':{
      const p=peck(q,rest)
      return [.55*p.thrust-.09*p.load,p.lift,p.lean,0,p.load]
    }
    case 'piston':return [.24*hit-.06*wind,.09*swing,.14*hit,.18*wind]
    case 'feather':{
      const load=beat(q,0,.34),air=ease((q-.19)/.42)*(1-ease((rest+.09)/.77))
      const flap=beat(q,.31,.92)
      return [.055*air,.245*air,.15*load-.09*air+.24*flap,0,load+.37*beat(rest,.58,.94)]
    }
  }
}

// 400×424 原稿。拳头与护腕一起移动，金色拳影沿两条弧线在同一帧相交。
export function gatePose(q,r){
  const load=ease(q/.32)*(1-ease((q-.37)/.22))
  const drive=ease((q-.38)/.32)*(1-ease((r-.08)/.92))
  const span=.206+.032*load-.047*drive
  return {load,drive,span,y:.44-.044*load+.081*drive}
}

export function gatePaint(c,image){
  const cuts=[new Path2D('M70 247 Q72 221 109 220 Q127 193 149 212 L162 229 L166 255 Q156 277 122 281 Q73 298 70 247Z'),
    new Path2D('M281 255 L288 228 L305 210 Q327 199 338 222 Q369 224 368 253 Q359 293 323 280 Q290 274 281 255Z')]
  return (side,pose)=>{
    c.clearRect(0,0,400,424)
    c.drawImage(image,0,0,400,424)
    for(const [i,cut] of cuts.entries()){
      const x=i?312:136
      c.fillStyle='#511e23';c.fill(cut)
      if(pose.clash>0){
        const elbow=i?340:102
        c.save();c.lineCap='round'
        for(const [color,width] of [['#2c1421',62],['#ed9e26',53],['#782922',43]]){
          c.beginPath();c.moveTo(elbow,248)
          c.lineTo(x+(i?1:-1)*424*(pose.span-.206),241-424*(pose.y-.44))
          c.strokeStyle=color;c.lineWidth=width;c.stroke()
        }
        c.restore()
      }
      c.save()
      c.translate(x+(i?1:-1)*424*(pose.span-.206),241-424*(pose.y-.44))
      const k=1+.23*pose.drive
      c.scale(k,k)
      c.translate(-x,-241)
      c.clip(cut)
      c.drawImage(image,0,0,400,424)
      c.restore()
    }
  }
}

export function gateLight(c,hands,chest,q,r,z,miss){
  if(!chest||!hands.every(Boolean)||!z)return
  const t=ease((q-.45)/.55),spread=Math.sin(Math.PI*t)
  const dir=chest.x<(hands[0].x+hands[1].x)/2?-1:1
  c.save()
  c.lineJoin=c.lineCap='round'
  for(const [i,hand] of hands.entries()){
    const sign=(i?-1:1)*dir
    c.save()
    c.translate(hand.x,hand.y)
    c.scale(z,z)
    const charge=ease(q/.33)*(1-ease((q-.46)/.21))
    if(charge>0){
      c.globalAlpha*=charge
      c.fillStyle='#ffbd3344';c.strokeStyle='#ffed8d';c.lineWidth=.012
      c.beginPath();c.arc(0,0,.105,0,tau);c.fill();c.stroke()
      for(let j=0;j<4;j++){
        const a=j*tau/4+sign*q*4
        c.beginPath();c.moveTo(.118*Math.cos(a),.118*Math.sin(a))
        c.lineTo(.16*Math.cos(a),.16*Math.sin(a));c.stroke()
      }
    }
    c.restore()
    if(t<=0||r>.16)continue
    const dx=chest.x-hand.x,dy=chest.y-hand.y
    const point=u=>[hand.x+dx*u,hand.y+dy*u+sign*z*(.205*Math.sin(Math.PI*u)+(miss?.34*u:0))]
    const [x,y]=point(t)
    c.save()
    c.globalAlpha*=ease(t/.19)*(1-ease(r/.16))*(miss?1-ease((t-.69)/.31):1)
    for(const [color,w] of [['#e4781699',.097],['#ffda49',.052],['#fffbd0',.019]]){
      c.strokeStyle=color;c.lineWidth=z*w;c.beginPath()
      for(let j=0;j<=8;j++)c.lineTo(...point(Math.max(0,t-(8-j)*.056)))
      c.stroke()
    }
    c.translate(x,y);c.scale(z*dir,z*sign);c.rotate(-.22*spread)
    c.fillStyle='#ffaf18';c.strokeStyle='#a14d0a';c.lineWidth=.015
    c.beginPath();c.moveTo(-.113,-.067);c.lineTo(.038,-.105)
    c.quadraticCurveTo(.11,-.099,.103,-.035);c.lineTo(.09,.066)
    c.quadraticCurveTo(.055,.126,-.11,.06);c.closePath();c.fill();c.stroke()
    c.fillStyle='#ffe868';c.lineWidth=.009
    for(let j=0;j<4;j++){
      const v=j*.047-.071
      c.beginPath();c.ellipse(.057,v,.057-j*.004,.028,0,0,tau);c.fill();c.stroke()
    }
    c.beginPath();c.ellipse(-.009,-.046,.061,.032,-.83,0,tau);c.fill();c.stroke()
    c.strokeStyle='#fffad4';c.lineWidth=.019
    c.beginPath();c.moveTo(-.083,-.057);c.lineTo(-.083,.051);c.stroke()
    c.restore()
  }
  if(!miss&&q>=1&&r<.89){
    c.translate(chest.x,chest.y);c.scale(z,z)
    const d=.09+.27*Math.sqrt(r)
    c.globalAlpha*=1-ease(r/.89)
    c.strokeStyle='#ffbc25';c.lineWidth=.044*(1-r)
    c.beginPath();c.arc(0,0,d,0,tau);c.stroke()
    c.strokeStyle='#fff9ba';c.lineWidth=.014
    c.beginPath();c.ellipse(0,0,d*1.23,d*.61,-.23,0,tau);c.stroke()
    for(let j=0;j<12;j++){
      const a=tau*j/12,s=d+(j%2?.052:.134)*(1-r)
      c.beginPath();c.moveTo(d*Math.cos(a),d*Math.sin(a));c.lineTo(s*Math.cos(a),s*Math.sin(a));c.stroke()
    }
  }
  c.restore()
}

const white='#fff8db',gold='#ffd65a',ink='#261b35'
export function accent(c,w,origin,target,q,rest,size,miss,shot){
  if(!origin||!target||!size||rest>=.96)return
  const k=w.shape,col=w.color,dir=target.x<origin.x?-1:1
  const x=(target.x-origin.x)/size,y=(target.y-origin.y)/size
  const s=shot?(shot.x-origin.x)/size:0,h=shot?(shot.y-origin.y)/size:0
  const wind=beat(q,0,.52),rise=ease((q-.33)/.65),r=Math.sqrt(rest)
  c.save()
  c.transform(size,0,0,size,origin.x,origin.y)
  c.globalAlpha*=clamp((.96-rest)*2.1)
  c.lineJoin=c.lineCap='round'
  function line(color,width,...p){
    c.beginPath();c.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function oval(a,b,rx,ry,color,width=0,angle=0){
    c.beginPath();c.ellipse(a,b,rx,ry,angle,0,tau)
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function arc(a,b,rad,start,span,color,width){
    c.beginPath();c.arc(a,b,rad,start,start+span)
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function spark(a,b,d,color=gold){
    line(color,.012,a-d,b,a+d,b);line(white,.016,a,b-d,a,b+d)
  }
  function ticks(a,b,d,phase){
    for(let i=0;i<12;i++){
      const u=i*tau/12+phase,dx=d*Math.cos(u),dy=d*Math.sin(u)
      line(i%3?col:white,i%3?.012:.023,a+dx*.74,b+dy*.74,a+dx,b+dy)
    }
  }
  function heart(a,b,d){
    c.beginPath();c.moveTo(a,b+d)
    c.bezierCurveTo(a-1.94*d,b-.34*d,a-.67*d,b-1.45*d,a,b-.54*d)
    c.bezierCurveTo(a+.67*d,b-1.45*d,a+1.94*d,b-.34*d,a,b+d)
    c.fillStyle='#ff4495';c.fill();c.strokeStyle=white;c.lineWidth=.009;c.stroke()
  }
  const burst=!miss&&rest>0
  if(w.melee){
    const t=ease((q-.38)/.62),a=x*t,b=y*t
    const charge=(wind+.22*rise)*(1-r)
    if(miss)c.globalAlpha*=1-t
    switch(k){
      case 'scissors':{
        const flash=beat(q,.02,.54)
        if(flash>0){
          oval(0,0,.106*flash,.106*flash,'#ad5aff88')
          spark(0,0,.134*flash,col)
        }
        // 星刃留在原画手中。两笔错开，第二笔结束才到结算点。
        for(const f of [1,-1]){
          const d=ease((q-(f>0?.36:.68))/.32)
          const tail=ease(rest/.54)
          if(d<=tail)continue
          const u=x+dir*(d-.5)*.69,v=y+f*(d-.5)*.51
          const a=x+dir*(tail-.5)*.69,b=y+f*(tail-.5)*.51
          line('#6418bb99',.086,a,b,u,v)
          line('#b46bff',.049,a,b,u,v)
          line('#fff3ff',.017,a,b,u,v)
          if(d<1)spark(u,v,.052,col)
        }
        if(!burst)break
        spark(x,y,.18*(1-ease(rest/.44)),white)
        // 四段胶片从交点向外翻开，齿孔随胶片一起淡出。
        for(const sx of [-1,1])for(const sy of [-1,1]){
          c.save()
          c.translate(x+sx*(.075+.35*r),y+sy*(.04+.22*r)+.14*rest*rest)
          c.rotate(sx*sy*(.62+rest*1.3))
          c.scale(1-.48*rest,1-.65*rest)
          c.fillStyle='#53228c'
          c.fillRect(-.105,-.052,.21,.104)
          c.fillStyle=col
          for(const side of [-1,1])c.fillRect(side*.048-.043,-.03,.086,.06)
          c.fillStyle=white
          for(const side of [-1,1])for(let i=-2;i<=2;i++)c.fillRect(i*.039-.011,side*.041-.006,.022,.012)
          c.restore()
        }
        break
      }
      case 'glove':case 'pear':case 'buckle':case 'piston':
        {
          const hook=k==='glove',smash=k==='pear',jet=k==='buckle'
          const bend=hook?.36:smash?-.43:0
          if(hook)for(let i=0;i<3;i++)arc(0,0,.09+charge*.075,q*7+i*2,.98,col,.018)
          else if(smash)for(const f of [-1,1])arc(0,0,.12+charge*.064,f*1.57+q*3,2.2,'#ff5e39',.027)
          else if(jet)for(const f of [-1,1])line(col,.025,-.25*dir*charge,f*.1,-.1*dir,f*.052,0,f*.07)
          else for(let i=0;i<3;i++)oval(-dir*i*.043,0,.05,.07+charge*.037,col,.014)
          if(!t)break
          const tail=Math.max(0,t-(jet?.72:.42)*(1-r))
          for(const f of [-1,0,1]){
            const offset=f*.062
            c.beginPath();c.moveTo(x*tail,y*tail+bend*Math.sin(tail*Math.PI)+offset)
            for(let i=1;i<=14;i++){
              const u=tail+(t-tail)*i/14
              c.lineTo(x*u,y*u+bend*Math.sin(u*Math.PI)+offset)
            }
            c.strokeStyle=f?col:white;c.lineWidth=f?.027:.044;c.stroke()
          }
          const v=b+bend*Math.sin(t*Math.PI)
          if(jet||k==='piston'){
            for(let i=1;i<=4;i++)oval(a-(a*.13*i),v*(1-.13*i),.032,.105-i*.008,jet?'#57eaff':gold,.017,Math.atan2(y,x))
            if(jet)for(const f of [-1,1])line(white,.022,a-.21*dir,v+f*.08,a,v)
          }
          if(smash&&burst)for(let i=0;i<3;i++)oval(x,y+.11+i*.066,.14+r*.32,.05,col,.016)
          if(hook)arc(a,v,.125,Math.PI*(dir<0?.6:-.4),2.2,'#ff9359',.039)
          spark(a,v,.1+r*.08,col)
        }
        break
      case 'pump':{
        // 喷流从篮圈顶端出发，转向时先断气，避免扫过球脸。
        for(const [from,to,side] of [[0,.24,1],[.24,.5,-1],[.5,.71,1],[.71,1,-1]]){
          if(q<=from||q>=to)continue
          const u=(q-from)/(to-from),jet=Math.sin(Math.PI*u)
          const dx=dir*side*(.19+.19*jet),dy=-.115-.085*jet
          for(const [color,width] of [['#68dcff99',.058],['#fff',.027]]){
            c.strokeStyle=color;c.lineWidth=width*jet
            c.beginPath();c.moveTo(0,0)
            c.bezierCurveTo(dx*.28,dy*1.22,dx*.69,dy*.51,dx,dy)
            c.stroke()
          }
          for(let i=0;i<3;i++){
            const k=.84+.39*u+.13*i
            oval(dx*k,dy*(k+.21*Math.cos(i*3+u)),.029*jet,.019*jet,'#ffffffde')
          }
        }
        if(burst&&rest<.56){
          const d=.063+.22*r
          oval(x-dir*.34,y,d*.59,d,'#fff',.031*(1-rest/.56))
        }
        break
      }
      case 'keyboard':{
        // 三行依次亮起，同帧抵达。只移动气泡，反向出拳也保持文字正读。
        const fly=ease((q-.48)/.52),fade=ease((rest-.045)/.25)
        const labels=['666','哈哈哈','前方高能']
        if(wind>0){
          oval(0,.1,.107*wind,.107*wind,'#ac52ff77')
          spark(dir*.065,.14,.062*wind,col)
        }
        for(let i=0;i<3&&fade<1;i++){
          const pop=ease((q-.045-i*.115)/.155)
          if(!pop)continue
          const bx=x*fly+dir*(.105+.045*(i%2))*(1-fly)
          const by=y*fly+(i-1)*(.143+.038*fly)
          const w=[35,48,61][i],scale=pop*(.008+.002*fly)*(1+.12*beat(rest,0,.22))
          c.save()
          c.globalAlpha*=1-fade
          c.translate(bx,by)
          if(fly>0&&fly<1)line('#ce9aff',.024,0,0,-dir*(.15+.31*Math.sin(Math.PI*fly)),0)
          c.scale(scale,scale)
          c.beginPath()
          c.roundRect(-w/2,-8,w,16,7)
          c.shadowColor='#aa55ff';c.shadowBlur=7
          c.fillStyle=i===1?'#8824ba':'#4c179c';c.fill()
          c.shadowBlur=0
          c.strokeStyle='#efd5ff';c.lineWidth=1.15;c.stroke()
          c.textAlign='center';c.textBaseline='middle'
          c.font='900 12px "Microsoft YaHei", sans-serif'
          c.fillStyle=white;c.fillText(labels[i],0,.6)
          c.restore()
        }
        if(burst&&rest<.68){
          const u=rest/.68
          for(let i=0;i<24;i++){
            const angle=i*2.4,d=.31+.31*Math.sqrt(u)*(.57+i%4*.18)
            const side=(.033+i%3*.012)*(1-u)
            c.fillStyle=['#b471ff','#7924df','#f9dfff'][i%3]
            c.fillRect(x+d*Math.cos(angle),y+d*Math.sin(angle)+.13*u*u,side,side)
          }
        }
        break
      }
      case 'sickle':{
        const light=ease(q/.29)*(1-ease((q-.68)/.32))
        if(light>0){
          oval(0,0,.125*light,.112*light,'#ad51ff88')
          oval(0,.018,.046*light,.032*light,'#ffeaff')
          for(const i of [-1,0,1])oval(.05*i,-.054+.02*i*i,.018*light,.024*light,col)
        }
        if(miss||q<1)break
        const cut=.58+.42*ease(rest/.19)
        c.globalAlpha*=1-ease((rest-.22)/.54)
        for(const i of [-1,0,1]){
          const u=x+dir*(.17+.036*i),v=y+.095*i-.19
          c.beginPath();c.moveTo(u,v)
          c.quadraticCurveTo(u+dir*.13*cut,v+.28*cut,u-dir*.41*cut*cut,v+.39*cut)
          c.strokeStyle='#7210bd';c.lineWidth=.064;c.stroke()
          c.strokeStyle=col;c.lineWidth=.042;c.stroke()
          c.strokeStyle='#fff2ff';c.lineWidth=.016;c.stroke()
        }
        break
      }
      case 'teapot':{
        const front=ease((q-.44)/.56),tail=ease(rest/.31)
        const arch=dir>0?.51:.18
        if(front>tail){
          for(let i=0;i<=20;i++){
            const u=i/20,p=tail+(front-tail)*u
            const phase=15*p-17*q-9*rest
            const d=(.03+.068*p)*Math.min(1,front*5)*(1-tail)
            const px=x*p-.075*Math.sin(Math.PI*p)
            const py=y*p-arch*4*p*(1-p)+d*.32*Math.sin(phase)*Math.sin(Math.PI*p)
            oval(px,py,d*1.24,d,'#54e7d996')
            oval(px,py-d*.19,d*1.11,d*.83,'#f5ffffed')
            if(i%3===1)arc(px,py,d*.76,phase,3.8,'#8ee9e5',.009)
          }
        }
        if(burst&&rest<.72){
          c.globalAlpha*=1-ease(rest/.72)
          for(let i=0;i<9;i++){
            const angle=tau*i/9+.46*r,dist=.37*r
            const u=x+dist*Math.cos(angle),v=y+dist*Math.sin(angle)-rest*.19
            oval(u,v,.098,.078,'#faffffe0',0,angle)
            arc(u,v,.089,angle-.98,1.96,col,.012)
          }
        }
        break
      }
      case 'film':{
        const red='#ff263d',flash=beat(q,.32,.83)
        if(q<1){
          oval(0,0,.07*wind+.11*flash,.09*wind+.13*flash,'#ff243966')
          const angle=Math.atan2(y,x)
          for(let i=0;i<3;i++){
            const u=t-i*.16
            if(u<=0)continue
            const d=.09+.13*u
            c.save()
            c.globalAlpha*=ease(u/.1)*(1-ease((t-.87)/.13))
            c.translate(x*u,y*u);c.rotate(angle)
            arc(-d,0,d,-1.16,2.32,red,.052)
            arc(-d,0,d,-1.16,2.32,white,.013)
            c.restore()
          }
          if(flash>0){
            c.save()
            c.translate(.2*dir,-.21);c.rotate(-.14)
            c.font='900 '+(.18*flash)+'px sans-serif'
            c.textAlign='center';c.lineWidth=.028;c.strokeStyle=ink;c.fillStyle=white
            c.strokeText('咔！',0,0);c.fillText('咔！',0,0)
            c.restore()
          }
        }
        if(miss||q<.68)break
        const close=ease((q-.68)/.32),split=clamp((rest-.16)/.78)
        c.globalAlpha*=ease((q-.68)/.11)
        // 两条齿孔胶片在命中时拼合，短暂停留后按格散开。回拖时复用同一轨迹。
        for(const f of [-1,1])for(let i=-2;i<=2;i++){
          const drift=split*(.16+.07*Math.cos(i*4+f))
          c.save()
          c.translate(x+i*(.125+.13*split),y+f*(.057+.34*(1-close)+drift)+.22*split*split)
          c.rotate(split*(i+f*2.7))
          c.scale(1-.56*split,1-.56*split)
          c.fillStyle='#16131f';c.fillRect(-.063,-.057,.126,.114)
          c.fillStyle=i%2?'#eceaf2':'#acaabb';c.fillRect(-.052,-.032,.104,.064)
          c.fillStyle='#fff'
          for(const j of [-1,0,1])for(const edge of [-1,1])c.fillRect(j*.04-.01,edge*.045-.006,.02,.012)
          c.restore()
        }
        if(q===1&&rest<.3){
          const d=.41*(1-ease(rest/.3))
          line(red,.04,x-d,y,x+d,y);line(white,.014,x-d,y,x+d,y)
          spark(x,y,d*.34,white)
        }
        break
      }
      case 'weight':{
        if(q<.67)break
        const front=clamp((q-.67)/.33),age=clamp(.62*front+rest*2)
        const fire='#ff8118',sun='#ffcf35',hot='#fff9c1'
        function shard(px,py,d,angle){
          c.save()
          c.translate(px,py)
          c.rotate(angle)
          c.fillStyle='#42243a'
          c.beginPath();c.moveTo(-d,0);c.lineTo(-.3*d,-d);c.lineTo(d,-.48*d)
          c.lineTo(.57*d,d);c.closePath();c.fill()
          line(sun,.011,-d,0,-.3*d,-d,d,-.48*d)
          c.restore()
        }
        const crack=(...points)=>{
          line('#391c32',.065,...points)
          line(fire,.033,...points)
          line(hot,.013,...points)
        }
        // 每条裂纹只延长前端，回拖时保持相同分叉和碎石轨迹。
        const path=[0,0]
        for(let i=1;i<=9;i++){
          const u=Math.min(i/9,front),j=i%2?1:-1,f=clamp(9*u-i+1)
          const bend=.059*j*(Math.sin(Math.PI*i/9)*f-Math.sin(Math.PI*(i-1)/9)*(1-f))
          const px=x*u,py=y*u+bend
          path.push(px,py)
          if(u<i/9)break
          if(i%2===0)crack(px,py,px+.06*dir,py-.09,px+.14*dir,py-.11)
        }
        crack(...path)
        if(age<1){
          c.save()
          const spread=Math.sqrt(age),radius=.26+.71*spread
          c.globalAlpha*=1-age*age
          oval(0,0,radius,.32*radius,'#ff941427')
          oval(0,0,radius,.32*radius,fire,.09*(1-age))
          oval(0,0,radius,.32*radius,hot,.032*(1-age))
          oval(0,0,.8*radius,.25*radius,sun,.019)
          for(let i=0;i<12;i++){
            const a=i*tau/12+.14,dx=Math.cos(a),dy=.32*Math.sin(a)
            line(sun,.014,dx*radius,dy*radius,dx*(radius+.15),dy*(radius+.15))
            if(i%2===0)crack(dx*.18,dy*.18,dx*radius*.56,dy*radius*.56+.038,dx*radius*.83,dy*radius*.83)
          }
          for(let i=0;i<18;i++){
            const f=i%2?1:-1,d=.023+.012*(i%4)
            const px=f*(.18+(.48+i*.038)*age),py=-age*(1-age)*(.43+i%6*.29)+.08*Math.cos(i)
            shard(px,py,d,i+age*6)
          }
          c.restore()
        }
        if(q===1&&!miss){
          c.save()
          c.globalAlpha*=1-ease((rest-.25)/.48)
          const height=.43+.29*ease(rest/.14)+.16*rest
          oval(x,y,.33+.34*r,.09+.13*r,fire,.063*(1-r))
          oval(x,y,.33+.34*r,.09+.13*r,hot,.022*(1-r))
          // 光柱底部最亮，升到肩部时散开，保留面部轮廓。
          for(let i=0;i<18;i++){
            const u=i/18,v=(i+1)/18
            c.save()
            c.globalAlpha*=(1-u)**1.7
            for(const [width,tint] of [[.36,'#ff8f1166'],[.28,'#ffc11aaf'],[.19,'#ffe976'],[.085,'#ffffdf']]){
              const d=width*(1-.21*u)
              c.fillStyle=tint
              c.fillRect(x-d,y-height*v,2*d,height/18+.003)
            }
            c.restore()
          }
          for(const side of [-1,1]){
            for(let i=0;i<4;i++){
              const dx=(.14+.056*i)*side,h=height*(.58+.12*i)
              line(i%2?hot:sun,.013,x+dx,y,x+dx*1.09,y-h)
            }
          }
          for(let i=0;i<3;i++){
            const u=(i*.28+rest*.95)%1
            c.save()
            c.globalAlpha*=1-u
            oval(x,y-height*u,.31+.045*u,.07,hot,.021,-.12)
            c.restore()
          }
          for(let i=0;i<12;i++){
            const dx=(i%2?1:-1)*(.21+.08*(i%4)+.19*r)
            spark(x+dx,y-(.09+.12*(i%5)+.23*r),.032*(1-r),sun)
          }
          c.restore()
        }
        break
      }
      case 'barbell':
        for(const f of [-1,1]){
          const u=f*.25-.23
          arc(u,0,.13,q*5,Math.PI,col,.023)
          if(t){
            c.beginPath();c.moveTo(u,0)
            c.quadraticCurveTo(a*.48,b*.5+f*.33,a,b)
            c.strokeStyle=col;c.lineWidth=.048;c.stroke()
            c.strokeStyle=white;c.lineWidth=.016;c.stroke()
          }
        }
        break
      case 'beak':
        if(miss||q<1||rest>=.74)break
        for(const i of [-1,0,1]){
          const angle=i*1.18-.37,d=.072+.29*r
          const u=x-dir*d*Math.cos(angle),v=y+d*Math.sin(angle)-.08*r
          const radius=(i?.068:.092)*(1-ease(rest/.74))
          c.beginPath()
          for(let j=0;j<10;j++){
            const theta=j*Math.PI/5+angle+r,rad=radius*(j%2?.47:1)
            c.lineTo(u+rad*Math.cos(theta),v+rad*Math.sin(theta))
          }
          c.closePath();c.fillStyle='#ffc126';c.fill()
          c.strokeStyle='#fff7ae';c.lineWidth=.011;c.stroke()
        }
        break
      case 'feather':{
        // 羽尖朝向轨迹切线，羽轴与两侧羽片一起转动。
        function plume(px,py,angle,length){
          if(length<=0)return
          c.save();c.translate(px,py);c.rotate(angle);c.scale(length,length)
          c.beginPath();c.moveTo(0,0)
          c.quadraticCurveTo(-.43,-.32,-.76,-.14)
          c.lineTo(-.61,-.09);c.lineTo(-.94,-.06)
          c.quadraticCurveTo(-.77,.33,0,0)
          c.fillStyle=white;c.fill();c.lineWidth=.054;c.strokeStyle='#ed9625';c.stroke()
          line('#ffbf2a',.048,-1.11,.07,-.63,0,-.11,-.016)
          c.restore()
        }
        const open=q<.66?beat(q,.03,.66):0,fan=ease((q-.26)/.24)
        for(const side of [-1,1]){
          for(let i=0;i<3;i++){
            const angle=(side<0?Math.PI:0)+side*(-1.12+1.64*fan+i*.34)
            const len=(.28-i*.038)*open
            plume(side*.245+len*Math.cos(angle),len*Math.sin(angle),angle,len)
            if(q<=.4||rest>0)continue
            const u=clamp((q-.4-i*.035)/(.6-i*.035))
            const sx=side*.255,dy=y-(miss?.86:0)
            // 远侧羽排从蛋壳下沿绕出，向左攻击时也避开眼睛。
            const bend=-side*dir*(.38+i*.103),phase=u*Math.PI*1.45
            const px=sx+(x-sx)*u,py=dy*u+bend*Math.sin(phase)*(1-u)
            const tilt=Math.atan2(dy+bend*(4.55*Math.cos(phase)*(1-u)-Math.sin(phase)),x-sx)
            const size=(.245-i*.031)*ease(u/.14)
            line('#ffdc6577',.034,px,py,px-size*1.48*Math.cos(tilt),py-size*1.48*Math.sin(tilt))
            plume(px,py,tilt,size)
          }
        }
        if(burst){
          const spread=1-(1-rest)**5
          if(rest<.42)spark(x,y,.29*(1-rest/.42))
          for(let i=0;i<9;i++){
            const angle=tau*i/9+.21,d=spread*(i%2?.78:.59)
            plume(x+d*Math.cos(angle),y+d*Math.sin(angle)+.31*rest**2,
              angle+dir*(i%2?3:-3)*rest,(i%2?.246:.182)*(1-ease((rest-.3)/.55)))
          }
        }
        break
      }
    }
    c.restore()
    return
  }


  // 远程特效跟随投射物的实际屏幕位置，命中火花只在落点出现。
  const d=wind*.11+.04
  switch(k){
    case 'bow':
      if(shot&&!rest){
        const span=Math.hypot(s,h)||1
        for(let i=1;i<=3;i++){
          const t=.108*i/span
          if(t<1)heart(s*(1-t),h*(1-t)+.038*Math.sin(q*17+i),.069-.012*i)
        }
      }
      if(burst)for(let i=0;i<8;i++){
        const a=i*tau/8+.34*r,rad=.064+.35*r
        heart(x+rad*Math.cos(a),y+rad*Math.sin(a),(.088-.037*r)*(i%2?.78:1))
      }
      break
    case 'talisman':{
      if(!shot&&q<.42){
        const pull=ease(q/.4)
        for(let i=0;i<16;i++){
          const a=i*2.4+pull*4,rad=(.09+.008*i)*(1-pull)+.019
          oval(rad*Math.cos(a),rad*Math.sin(a),.016*pull,.012*pull,i%3?gold:white)
        }
        spark(0,0,.099*pull)
      }
      if(shot&&q<1){
        const length=Math.min(.36,Math.hypot(s,h))
        for(let i=0;i<21;i++){
          const u=i/21,a=i*2.4+q*15,rad=.014*(1-u)+.005
          oval(s-dir*length*u+.028*Math.cos(a),h+.048*Math.sin(a)+length*u*(.78-q)*2,
            rad,rad,i%3?gold:white)
        }
      }
      if(miss||q<1)break
      const scatter=ease((rest-.66)/.29),radius=.13+.182*ease(rest/.14)
      const angle=-tau*(.25+clamp((rest-.06)/.6))
      if(scatter<1){
        c.save()
        c.globalAlpha*=1-scatter
        oval(x,y,radius,radius,'rgba(69,34,7,.42)')
        oval(x,y,radius,radius,gold,.015)
        oval(x,y,radius*.94,radius*.94,white,.005)
        ticks(x,y,radius*.91,0)
        const tx=x+radius*.81*Math.cos(angle),ty=y+radius*.81*Math.sin(angle)
        line('#a25a12',.052,x,y,tx,ty)
        line(white,.029,x,y,tx,ty)
        oval(x,y,.035,.035,gold)
        oval(tx,ty,.021,.021,white)
        c.restore()
      }
      if(scatter>0)for(let i=0;i<24;i++){
        const a=i*tau/24-scatter*.22,rad=radius*(.9+scatter*(.45+i%5*.16))
        const px=x+rad*Math.cos(a),py=y+rad*Math.sin(a)
        if(i%4===0)spark(px,py,.038*(1-scatter))
        else oval(px,py,.029,.011,i%2?gold:white,0,a)
      }
      break
    }
    case 'hoop':
      if(shot&&q>.655&&!rest){
        c.save();c.translate(s,h);c.rotate(Math.atan2(y,x))
        for(const f of [-1,1])line(white,.015,-.44,f*.077,-.16,f*.129,0,f*.119)
        c.restore()
      }
      if(burst){
        arc(x,y,.115+r*.29,0,tau,'#ff761a',.043*(1-rest))
        for(const f of [-1,1])arc(x,y,.12+r*.29,rest*5+1.58*f,1.85,white,.012)
      }
      break
    case 'orbit':orbitLight(c,x,y,q,rest,miss,shot&&{x:s,y:h});break
    case 'rocket':{
      const f=cometPose(q,dir,rest),t=f.travel
      const px=shot?s:f.x*(1-t)+x*t,py=shot?h:f.y*(1-t)+y*t-f.arc
      // 金环与三颗行星分开绘制，坍缩后只保留一颗陨石。
      c.save();c.translate(f.x,f.y);c.rotate(-.317)
      oval(0,0,f.rx,f.ry,'#482047',.041)
      oval(0,0,f.rx,f.ry,'#ffac20',.029)
      oval(0,0,f.rx,f.ry,'#fff7b2',.008)
      for(let i=0;i<3;i++){
        const a=f.phase+i*tau/3
        spark(f.rx*Math.cos(a),f.ry*Math.sin(a),.018+.024*f.open)
      }
      c.restore()
      if(!rest){
        for(const [i,b] of f.planets.entries()){
          const color=['#44f2ff','#e386ff','#ffb34d'][i],d=b.radius
          if(!d)continue
          oval(b.x,b.y,d*1.4,d*1.4,color+'55')
          oval(b.x,b.y,d,d,'#231452')
          oval(b.x-d*.1,b.y-d*.1,d*.86,d*.86,color)
          oval(b.x-d*.32,b.y-d*.33,d*.33,d*.25,white)
          if(i===0)oval(b.x,b.y,d*1.45,d*.38,white,.009,-.4)
        }
        if(!f.radius)break
        c.save();c.translate(px,py);c.rotate(Math.atan2(y-f.y,x-f.x))
        const d=f.radius,len=Math.min(1.24,Math.hypot(px-f.x,py-f.y))
        if(t>0){
          for(const [w,color] of [[.18,'#7532ff99'],[.113,'#429cff'],[.061,'#e6ffff']]){
            c.beginPath();c.moveTo(0,-w);c.quadraticCurveTo(-len*.53,-w*.58,-len,0)
            c.quadraticCurveTo(-len*.53,w*.58,0,w);c.closePath();c.fillStyle=color;c.fill()
          }
          for(const side of [-1,1]){
            c.beginPath()
            for(let j=0;j<=28;j++){
              const a=j/28,v=side*Math.sin(a*11-22*q)*.163*(1-a*.78)
              if(j)c.lineTo(-len*a,v);else c.moveTo(0,v)
            }
            c.lineWidth=.028;c.strokeStyle=side===1?'#ff91ff':'#92fbff';c.stroke()
          }
        }
        c.scale(d,d)
        for(let i=0;i<7;i++){
          const u=(i-3)*.33,flare=1.4+.42*Math.sin(39*q+5*i)+t*1.3
          c.beginPath();c.moveTo(.44,u-.33)
          c.quadraticCurveTo(-.43,u-.5,-flare,u*1.32+.24*Math.sin(i+q*43))
          c.quadraticCurveTo(-.85,u+.13,.56,u+.26)
          c.fillStyle=i%2?'#83faffca':'#ae48ffdb';c.fill()
        }
        oval(0,0,1.18,1.18,'#7cfbffbd')
        c.rotate(f.phase*.21)
        c.beginPath();c.moveTo(-.98,-.28)
        for(const [u,v] of [[-.55,-.91],[.17,-1.05],[.94,-.52],[1,.22],[.38,.91],[-.2,1],[-.93,.51]])c.lineTo(u,v)
        c.closePath();c.fillStyle='#261944';c.fill()
        c.strokeStyle='#ecafff';c.lineWidth=.08;c.stroke()
        oval(-.36,-.34,.39,.27,'#6555a4',0,-.76)
        oval(.45,.39,.27,.14,'#503784',0,-.58)
        line('#cc6aff',.16,-.77,.6,-.39,.18,.1,.04,-.04,-.36,.31,-.88)
        line(white,.064,-.77,.6,-.39,.18,.1,.04,-.04,-.36,.31,-.88)
        line(col,.084,.1,.04,.5,-.13,.75,.1,1,.07)
        line('#fe98ff',.077,-.39,.18,-.17,.43,-.24,.88)
        c.restore()
      }else if(burst){
        c.save();c.translate(x,y);c.globalAlpha*=1-ease(rest/.86)
        const radius=.14+.66*r
        oval(0,0,radius,radius*.26,'#7134ff99',.095,-.2)
        oval(0,0,radius,radius*.26,'#7effff',.024,-.2)
        oval(0,0,radius*.86,radius*.205,'#fc99ff',.016,-.2)
        for(let i=0;i<14;i++){
          const a=tau*i/14+.25,d=(.36+.09*(i%4))*r
          c.save();c.translate(Math.cos(a)*d,Math.sin(a)*d+.09*r*r);c.rotate(a+rest*7)
          c.scale(1-rest,1-rest)
          c.beginPath();c.moveTo(-.05,0);c.lineTo(.01,-.06);c.lineTo(.058,.02);c.lineTo(0,.04);c.closePath()
          c.fillStyle=i%2?'#6130a7':'#321d74';c.fill();c.strokeStyle=col;c.lineWidth=.009;c.stroke()
          c.restore()
        }
        spark(0,0,.35*(1-r),white)
        c.restore()
      }
      break
    }
    case 'mirror':
      for(const f of [-1,1]){
        const u=q*8+f*1.57,rad=.17+.06*wind
        if(q<.63){
          oval(0,0,rad,.068,col,.012,u*.42)
          spark(rad*Math.cos(u),.09*Math.sin(u),.041,white)
        }
        if(shot)spark(s+.16*Math.cos(u),h+.16*Math.sin(u),.055)
        if(burst)oval(x,y,.17+r*.29,.076,col,.019,f*(r+1))
      }
      break
    case 'antenna':{
      const colors=['#ff315a','#ffe951','#53ffe6','#418aff',white]
      if(q<.38){
        let seed=37+Math.floor(q*54)
        c.globalAlpha*=.85*ease(q/.09)
        for(let j=0;j<10;j++)for(let i=0;i<15;i++){
          seed=(seed*16807)%2147483647
          c.fillStyle=seed%2?'#131426':white
          c.fillRect((i-7.5)*.017,(j-5)*.017,.0175,.0175)
        }
      }else if(shot&&q<1){
        for(let i=0;i<9;i++){
          const dy=(i-4)*.027
          line(colors[i%5],.017,s,h+dy,s-dir*(.17+.16*Math.sin(i*7+q*32)**2),h+dy)
        }
      }else if(q===1&&!miss){
        for(let i=0;i<12;i++){
          const dx=Math.sin(i*7+rest*17)*(.13+.22*r)
          c.fillStyle=colors[i%5]
          c.fillRect(x+dx-.086,y+(i-6)*.055,.172,.012)
        }
      }
      break
    }
    case 'gramophone':
      if(q<.46){
        const glow=ease(q/.23)*(1-ease((q-.32)/.14))
        oval(0,-.082,.223*glow,.251*glow,'#ffdc4840')
        for(const side of [-1,1])spark(side*.172,-.152,.054*glow)
      }
      if(shot&&q<1){
        for(let i=0;i<2;i++)arc(s,h,.173,q*17+i*Math.PI,.92,i?white:col,.014)
      }
      if(burst){
        const radius=.13+.46*r
        arc(x,y,radius*.84,0,tau,'#ffe47b99',.034*(1-rest))
        for(let i=0;i<8;i++){
          const a=tau*i/8+.45*r
          note(c,x+radius*Math.cos(a),y+radius*Math.sin(a),(.137-.057*rest),i%2?col:'#ffe977',.32*Math.sin(a*3))
        }
      }
      break
    case 'slate':{
      const u=clamp((q-slateBeat)/(1-slateBeat))
      if(q<slateBeat)spark(.16*dir,0,.054*beat(q,0,slateBeat))
      if(q>=slateBeat&&u<.26)spark(.16*dir,0,.09*(1-u/.26))
      // 三维飞行用场内模型，平面沿相同的弧线旋转一周。
      if(shot===undefined&&q>=slateBeat&&q<1){
        c.save()
        c.translate(x*u,y*u-.14*Math.sin(Math.PI*u)-.095*(1-u)**4)
        const scale=.12+.88*ease(u/.19)
        c.scale(scale,scale)
        c.rotate(dir*(tau*u-.17))
        c.fillStyle='#161321';c.fillRect(-.225,-.092,.45,.184)
        c.fillStyle=gold
        for(const side of [-1,1]){
          c.fillRect(side*.079,-.05,.007,.1)
          for(let j=-3;j<=3;j++)c.fillRect(j*.062-.017,side*.067-.011,.034,.022)
        }
        c.restore()
      }
      if(!miss&&q===1){
        const fade=1-ease(rest/.75)
        spark(x,y,.22*fade)
        for(let i=0;i<8;i++){
          const a=i*tau/8+.24,d=.09+.42*r
          c.save();c.translate(x+d*Math.cos(a),y+d*Math.sin(a)+.18*rest*rest)
          c.rotate(a+5*r);c.scale(fade,fade)
          c.fillStyle='#161321';c.fillRect(-.051,-.034,.102,.068)
          c.fillStyle=gold;c.fillRect(-.034,-.025,.04,.018)
          c.restore()
          if(i%2)spark(x+d*Math.sin(a),y+d*Math.cos(a),.072*fade)
        }
      }
      break
    }
    case 'clock':{
      // 原画右针朝下约 24°。蓄力结束与 3D 的 .33 / .6 离盘点同步。
      const u=clamp(q/.55),aim=Math.atan2(y,x)
      const angle=.42+(tau*2+aim-.42)*u*u
      const back=ease((rest-.12)/.63)
      const needle=(a,b,v,d)=>{
        const dx=Math.cos(v)*d,dy=Math.sin(v)*d
        line('#06487e',.04,a,b,a+dx,b+dy)
        line('#29daff',.029,a,b,a+dx,b+dy)
        line(white,.011,a,b,a+dx,b+dy)
        oval(a,b,.032,.032,gold)
        oval(a,b,.015,.015,white)
      }
      if(u<1){
        c.globalAlpha*=ease(u/.18)
        for(const f of [-1,1]){
          const a=f*.176,b=-.17
          for(let i=0;i<2;i++){
            const radius=.118+i*.045+.018*Math.sin(18*u)
            arc(a,b,radius,f<0?2.91:-1.04,1.26,col,.014)
          }
        }
        arc(0,0,.182,angle-u*1.96,1.96*u,'#1acfff99',.047)
        arc(0,0,.182,angle-u*1.42,1.42*u,white,.011)
        needle(0,0,angle,.174+.046*u)
      }else if(q<1&&shot){
        const tail=Math.min(.42,Math.hypot(s,h)*.72)
        const a=s-tail*Math.cos(aim),b=h-tail*Math.sin(aim)
        line('#31d9ff69',.066,a,b,s,h)
        line('#dfffffdb',.016,a,b,s,h)
      }
      if(!miss&&q===1){
        ticks(x,y,.19+r*.47,0)
        arc(x,y,.1+.4*r,0,tau,'#71ecffae',.034*(1-rest))
        if(rest<.34)spark(x,y,.19*(1-rest/.34),col)
      }
      if(back>0){
        const skip=miss?0:1-back
        needle(x*skip,y*skip-.22*Math.sin(Math.PI*skip),.42+skip*(aim+tau-.42),.176)
      }
      break
    }
    case 'bell':{
      // 钟声在 45% 处响起。两个视角共用屏幕坐标，保证 XII 正读。
      const flight=clamp((q-.45)/.55)
      if(q<.68){
        c.save()
        c.globalAlpha*=ease(q/.12)*(1-ease((q-.45)/.23))
        oval(0,0,.139,.139,gold,.012)
        for(const [angle,length,width] of [[-1.12,.076,.019],[1.12,.119,.012]]){
          const a=angle*(1-ease(q/.4))
          const dx=length*Math.sin(a),dy=-length*Math.cos(a)
          line('#653509',width+.009,0,0,dx,dy)
          line(gold,width,0,0,dx,dy)
        }
        oval(0,0,.021,.021,white)
        if(flight>0)oval(0,0,.14+flight*.55,.14+flight*.55,white,.009)
        c.restore()
      }
      if(q>.35&&q<1){
        const u=flight*(1.28-.28*flight)
        const pos=t=>[x*t,y*t-.14*(1-t)-.13*Math.sin(Math.PI*t)-(miss?.53*t:0)]
        c.save()
        if(miss)c.globalAlpha*=1-ease((flight-.8)/.2)
        for(let i=8;i>0&&u>0;i--){
          const a=Math.max(0,u-i*.032),b=Math.max(0,u-(i-1)*.032)
          line('#ffba2780',.014*(9-i),...pos(a),...pos(b))
          line(white,.003*(9-i),...pos(a),...pos(b))
        }
        c.translate(...pos(u))
        const scale=.48*ease((q-.35)/.1)+.52*ease(flight/.27)
        c.scale(scale,scale)
        c.lineCap='butt'
        for(const [color,width] of [['#562809',.052],[gold,.034],[white,.009]]){
          line(color,width,-.163,-.093,-.054,.093)
          line(color,width,-.163,.093,-.054,-.093)
          for(const dx of [.035,.135])line(color,width,dx,-.093,dx,.093)
          for(const dx of [-.163,-.054,.035,.135])for(const dy of [-.093,.093])
            line(color,width*.69,dx-.037,dy,dx+.037,dy)
        }
        c.restore()
      }
      if(!miss&&q===1){
        const radius=.11+.34*r
        oval(x,y,radius*.78,radius*.78,'#ffde7955',.018*(1-rest))
        ticks(x,y,radius,0)
      }
      break
    }
    case 'scoop':{
      if(q<1){
        const glow=shot?1:ease(q/.36)
        for(let i=3;i>0;i--)oval(s,h,i*.067*glow,i*.067*glow,'#ffcc2638')
        if(!shot)spark(0,0,.12*glow)
        else{
          const u=clamp((q-23/60)/(1-23/60))
          for(let i=1;i<=6;i++){
            const v=Math.max(0,u-.035*i)
            const tx=s-x*(u-v),ty=h-y*(u-v)+1.84*(u*(1-u)-v*(1-v))
            oval(tx,ty,.043-i*.005,.043-i*.005,i%2?white:gold)
          }
        }
      }else if(!miss){
        const spread=1-(1-rest)**4
        ticks(x,y,.13+.37*spread,.19)
        for(let i=0;i<9;i++){
          const a=i*tau/9+.17,dist=(.23+.089*(i%3))*spread
          flake(c,x+dist*Math.cos(a),y+dist*Math.sin(a)-.14*spread+.42*rest*rest,
            (.056+.014*(i%3))*(1-.45*rest),a+rest*(i%2?4:-5))
        }
        if(rest<.35)spark(x,y,.19*(1-rest/.35))
      }
      break
    }
    case 'battery':{
      // 电流由腕部向拳峰收拢。用拍内时间驱动折点，回拖时保持同一形状。
      const charge=ease(q/.39)*(1-ease(rest/.21))
      if(charge>0){
        oval(0,0,.137*charge,.12*charge,'#25ccff55')
        for(let i=0;i<6*charge;i++){
          const a=i*tau/6+q*8,u=Math.cos(a),v=Math.sin(a)
          const radius=.16+.025*Math.sin(q*47+i)
          const path=[u*radius,v*radius-.08*(1-charge),.092*u-.033*v,.092*v+.033*u,.066*u,.066*v,0,0]
          line('#008aff',.026*charge,...path)
          line(col,.012*charge,...path)
        }
        spark(0,0,.084*charge,col)
      }
      const travel=ease((q-.39)/.61)
      if(travel>0&&rest<.21){
        const dx=shot&&q<1?s:x*travel,dy=shot&&q<1?h:(y-(miss?.58:0))*travel
        const len=Math.hypot(dx,dy)||1
        const width=ease(travel*6)*(1-ease(rest/.21))
        const path=[0,0]
        for(let i=1;i<9;i++){
          const u=i/9,offset=(i%2?1:-1)*Math.min(.1,len*.083)*(.74+.3*Math.sin(i*7+q*36+rest*23))
          path.push(dx*u-dy/len*offset,dy*u+dx/len*offset)
        }
        path.push(dx,dy)
        line('#147aff77',.105*width,...path)
        line('#037aff',.061*width,...path)
        line(col,.044*width,...path)
        line(white,.019*width,...path)
      }
      if(q>=1&&!miss&&rest<.74){
        const fade=1-ease(rest/.74)
        spark(x,y,.2*fade,col)
        for(let i=0;i<13;i++){
          const a=i*2.4,u=Math.cos(a),v=Math.sin(a),d=(.16+.36*r)*(.67+i%4*.12)
          const tail=d-.13*fade
          line(i%2?col:white,.016*fade,x+u*tail,y+v*tail,x+u*d-.04*v,y+v*d+.04*u,x+u*(d+.05),y+v*(d+.05))
        }
      }
      break
    }
    case 'skewer':
      for(let i=0;i<12;i++){
        const a=i*2.4+q*18,p=i/12
        oval(s-p*.28*dir,h+.09*Math.sin(a)-p*.11,.048*(1-p)+.013,.022,i%2?'#ff531a':gold,0,a)
        if(burst)oval(x+.35*r*Math.cos(a),y+.29*r*Math.sin(a)-.14*r,.047,.02,i%2?gold:'#ff3911',0,a)
      }
      break
    case 'whistle':{
      const u=clamp((q-penaltyBeat)/(1-penaltyBeat)),angle=Math.atan2(y,x)
      const lift=.11*Math.sin(Math.PI*u)
      for(let i=0;i<3;i++){
        const wave=(u-i*.105)/.74
        if(wave<=0||wave>=1)continue
        const radius=.07+.4*wave,width=.026*Math.sin(Math.PI*wave)
        arc(0,0,radius,angle-.86,1.72,'#65232499',width*1.8)
        arc(0,0,radius,angle-.86,1.72,'#ffffff',width)
      }
      if(u>0&&u<1){
        const a=shot?s:x*u,b=shot?h:y*u-lift
        for(const i of [-1,0,1]){
          const dx=Math.cos(angle),dy=Math.sin(angle),len=Math.min(.34,Math.hypot(a,b))
          line(i?col:white,.016,a-.1*dx-i*.052*dy,b-.1*dy+i*.052*dx,
            a-len*dx-i*.064*dy,b-len*dy+i*.064*dx)
        }
        if(shot===undefined){
          c.save();c.translate(a,b);c.rotate(-dir*(tau*u+.12*(1-u)))
          const k=.52+.88*ease(u)
          c.scale(k,k)
          c.fillStyle='#eb162e';c.fillRect(-.09,-.135,.18,.27)
          line(white,.02,-.045,-.045,.045,.045);line(white,.02,-.045,.045,.045,-.045)
          c.restore()
        }
      }
      if(q===1&&!miss){
        const radius=.125+.107*ease(rest/.2)-.042*ease((rest-.2)/.36)
        ticks(x,y,.24+.23*r,.12)
        for(const [color,width] of [[ink,.088],[white,.071],['#f21c36',.047]])
          for(const f of [-1,1])line(color,width,x-radius,y+radius*f,x+radius,y-radius*f)
      }
      break
    }
    case 'net': // 白网随篮圈模型运动，回弹时目标身上不留第二只篮圈。
      break
    case 'shield':{
      if(q<.48){
        c.save()
        c.rotate(dir*gesture(k,q,rest)[2])
        c.globalAlpha*=ease(q/.21)*(1-ease((q-.39)/.09))
        c.shadowColor='#ffa600';c.shadowBlur=size*.04
        for(const path of [[-.09,.074,-.037,.024,-.018,-.004,.047,-.018,.013,-.065],
          [.047,-.018,.082,.014,.076,.048],[-.037,.024,-.072,.004]]){
          line('#ffaf0b',.029,...path);line('#ffffdb',.013,...path)
        }
        c.restore()
      }
      if(shot&&q<1)arc(s,h,.142,q*12,2.3,gold,.013)
      if(burst)for(let i=0;i<9;i++){
        const angle=i*tau/9+.19,d=(.34+.15*(i%2))*r
        c.save()
        c.translate(x+d*Math.cos(angle),y+d*Math.sin(angle)+.38*rest*rest)
        c.rotate(angle+rest*(i%2?7:-5))
        const length=(1-rest)*(.048+.016*(i%3))
        c.scale(length,length)
        c.beginPath();c.moveTo(-1,-.55);c.lineTo(.1,-.12);c.lineTo(.8,-.65)
        c.quadraticCurveTo(.48,1.3,-1,-.55)
        c.fillStyle=white;c.fill();c.strokeStyle='#bd8650';c.lineWidth=.12;c.stroke()
        c.restore()
      }
      break
    }
    case 'mixer':{
      const push=ease((q-.17)/.21)*(1-ease(rest/.78))
      const leds=['#44ff99','#fff263','#ff3954']
      const lamp=leds[Math.floor(push*2.99)]
      c.save()
      c.globalAlpha*=ease(q/.1)
      line('#19122a',.028,0,.047,0,-.04)
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const level=.028-i*.028
        line(i<=push*2.1?leds[i]:'#372942',.018,side*.034,level,side*.052,level)
      }
      const knob=.044-.081*push
      line('#211329',.032,-.021,knob,.021,knob)
      line(lamp,.021,-.021,knob,.021,knob)
      line(white,.006,-.018,knob,.018,knob)
      if(push>.94)oval(0,knob,.09,.036,'#ff334455')
      c.restore()
      const wave=mixerWave(q)
      if(wave.u>0&&q<1){
        const px=shot?s:x*wave.u,py=shot?h:y*wave.u+wave.drop
        oval(px,py,.22,.038,'#ff57cf66')
        if(!shot)for(let i=-2;i<=2;i++){
          const bx=px+i*.072,by=py-wave.height*[.29,.71,1,.51,.32][i+2]
          line(['#42fcff','#98ff44',gold,col,'#42fcff'][i+2],.052,bx,py,bx,by)
          line(white,.009,bx-.02,by,bx+.02,by)
        }
      }
      if(!miss&&q===1){
        const radius=.055+.39*r
        oval(x,y,radius,radius,'#7efaff',.026*(1-rest))
        for(let i=0;i<12;i++){
          const a=i*tau/12+rest*.35
          arc(x,y,radius*1.17,a,.41,[col,gold,'#5effff'][i%3],.041*(1-rest))
        }
        if(rest<.46)oval(x,y,radius*.72,radius*.72,white,.016)
      }
      break
    }
    case 'key':{
      const bite=8/15
      if(q<bite){
        const gap=.036*ease(q/.36)*(1-ease((q-.41)/.12))
        oval(0,.019,.135,gap,'#230d36')
        for(let i=-3;i<=3;i++){
          const light=ease((q-.048*(i+3))/.11)*(1-ease((q-.46)/.08))
          if(!light)continue
          c.save()
          c.globalAlpha*=light
          const u=i*.042,v=.013-gap-.0015*i*i
          line('#8125ea',.035,u,v-.038,u,v)
          line('#f6dfff',.016,u,v-.032,u,v)
          c.restore()
        }
      }
      if(shot&&q<1){
        c.save()
        c.translate(s,h);c.rotate(Math.atan2(h,s))
        const edge=.14, length=Math.min(.45,Math.max(0,Math.hypot(s,h)-edge))
        c.translate(-edge,0)
        c.globalAlpha*=clamp(length/.1)
        for(const side of [-1,1]){
          const j=side*.062,a=.027*Math.sin(72*q)
          const path=[-length,j+a,-length*.64,j-a,-length*.71,j+a,-length*.36,j-a,0,j]
          line('#8837eb',.032,...path);line('#fbeaff',.011,...path)
        }
        c.restore()
      }
      if(burst){
        c.save()
        c.translate(x,y)
        const press=ease(rest/.19)
        if(rest<.25){
          c.save()
          c.globalAlpha*=1-ease((rest-.14)/.11)
          c.translate(0,.055*press);c.scale(1+.12*press,1-.56*press)
          line('#45147f',.206,-.044,.016,.044,.016)
          line('#efe6ff',.17,-.044,-.01,.044,-.01)
          c.restore()
        }
        for(let i=0;i<9;i++){
          c.rotate(tau/9)
          const d=.12+.29*r
          line(col,.021,d,0,d+.055,.026,d+.038,-.008,d+.097,.006)
          spark(d+.108,0,.022*(1-rest),col)
        }
        c.scale(.42+.74*press,.42+.74*press)
        for(const [color,width] of [['#51118f',.084],[col,.061],[white,.032]]){
          line(color,width,.127,-.116,.127,.026,-.128,.026)
          line(color,width,-.047,-.05,-.128,.026,-.047,.102)
        }
        c.restore()
      }
      break
    }
    case 'bulldozer':{
      if(q<.4)break
      const f=clamp((q-.4)/.6),spread=ease(f*3)
      c.save()
      c.globalAlpha*=1-ease((f-.47)/.53)
      for(let i=0;i<7;i++){
        const a=tau*i/7,u=.34*spread*Math.cos(a),v=.105*spread*Math.sin(a)
        line(ink,.018,0,0,u*.44,v*.6,u*.58-.026,v*.51,u,v)
        line(gold,.007,0,0,u*.44,v*.6)
        oval(u,v-.13*Math.sin(f*Math.PI),.042,.026,'#e7bb89bb')
      }
      c.restore()
      if(q<1){
        const px=x*f,py=y*f-1.34*f*(1-f)
        line('#ffb433aa',.036,px-.2*dir,py+.11-.2*f,px,py)
        c.save();c.translate(px,py);c.rotate(dir*(tau*f+.23))
        c.fillStyle=ink;c.fillRect(-.135,-.081,.27,.162)
        c.fillStyle='#962f22';c.fillRect(-.124,-.068,.248,.136)
        c.fillStyle='#fa5127';c.fillRect(-.124,-.068,.248,.103)
        line('#ffbf72',.012,-.115,-.061,.115,-.061)
        for(const u of [-.074,0,.074])oval(u,-.014,.018,.026,'#72241e')
        c.restore()
      }else if(!miss){
        ticks(x,y,.14+.24*r,.3)
        for(let i=0;i<11;i++){
          const a=i*tau/11,d=(.26+.09*(i%3))*r
          const u=x+d*Math.cos(a),v=y+d*Math.sin(a)+.42*rest*rest
          oval(u,v,.035,.022,'#edbc88aa')
          line(i%2?'#c23920':'#ff6836',.035,u,v,u+.048*Math.cos(a+8*r),v+.048*Math.sin(a+8*r))
        }
      }
      break
    }
    case 'stamp':
      if(!rest)for(let i=-1;i<=1;i++)arc(0,0,d,q*12+i*2,1.24,col,.018)
      if(shot)for(let i=1;i<=3;i++)line(white,.011,s-dir*.19,h+i*.051,s-dir*.32,h+i*.043)
      if(burst){
        const u=.2+r*.09
        oval(x,y,u,u,col,.031)
        for(const f of [-1,1])line(col,.044,x-u*.56,y-f*u*.56,x+u*.56,y+f*u*.56)
      }
      break
    case 'tuningFork':{
      // 沿书页到胸口的方向铺谱，纵向出手也保留五线间距。
      const len=Math.hypot(x,y)||1,nx=-y/len,ny=x/len
      const span=ease((q-.2)/.51),light=beat(q,0,.54)
      if(light){
        c.save()
        c.globalAlpha*=light
        c.shadowColor=col;c.shadowBlur=.06*size
        for(const side of [-1,1])
          line(gold,.017,0,.04,.085*side,.003,.17*side,.012,.17*side,-.078,.08*side,-.09,0,-.055,0,.04)
        spark(0,-.055,.068,white)
        c.restore()
      }
      if(span&&rest<.36){
        c.save()
        c.globalAlpha*=1-ease(rest/.36)
        const segment=(a,b,color,width)=>{
          for(let i=-2;i<=2;i++){
            const u=i*.035*nx,v=i*.035*ny
            line(color,width,x*a+u,y*a+v,x*b+u,y*b+v)
          }
        }
        segment(0,span,'#76ffdf99',.009)
        // 起跳、半程落点和终点依次亮起，按时间重建，支持回拖。
        for(const t of [0,.5,1]){
          const glow=clamp(1-Math.abs(q-(.52+.48*t)+rest)*8)
          if(!glow)continue
          segment(Math.max(0,t-.14*glow),Math.min(span,t+.14*glow),white,.013)
          spark(x*t,y*t,.075*glow)
        }
        c.restore()
      }
      if(burst){
        arc(x,y,.08+.4*r,0,tau,col,.036*(1-rest))
        for(let i=0;i<5;i++){
          const a=i*tau/5-.3+r*.46,b=x+.45*r*Math.cos(a),d=y+.45*r*Math.sin(a)+.12*rest
          const color=i%2?gold:col
          oval(b,d,.038,.026,color,0,-.34)
          line(color,.015,b+.03,d,b+.03,d-.091,b+.076,d-.06)
        }
      }
      break
    }
  }
  c.restore()
}


// 柱底离开调音台后贴近地面，最后一拍抬到命中点。
export function mixerWave(q){
  const u=clamp((q-.38)/.62)
  const drop=(.26+.12*u)*ease(u/.21)*(1-ease((u-.81)/.19))
  return {u,drop,height:.22+.16*Math.sin(3*Math.PI*u)**2}
}

// 煎蛋和筷子从 324 × 418 的同一张印刷面拆出，两套棋盘共用落点。
// u30 原稿 373 × 418。仅出拳时换底图，合体和静止时仍用完整原画。
// 两拳从原画沿袖口分层。手臂随肩膀走，目标距离只影响整个人的跳跃。
const pearLayers=new WeakMap()
export function pearArt(image){
  if(!image?.naturalWidth)return
  if(pearLayers.has(image))return pearLayers.get(image)
  const cuts=[
    new Path2D('M75 219 H199 L227 254 Q261 255 270 285 Q307 301 295 353 Q283 387 232 391 L222 410 H75Z'),
    new Path2D('M395 330 Q402 299 426 293 L445 259 H556 V448 H408 L398 403 Q415 369 395 330Z')
  ]
  function layer(cut){
    const canvas=document.createElement('canvas')
    canvas.width=image.naturalWidth
    canvas.height=image.naturalHeight
    const c=canvas.getContext('2d')
    c.drawImage(image,0,0)
    c.globalCompositeOperation=cut?'destination-in':'destination-out'
    if(cut)c.fill(cut)
    else{
      for(const path of cuts)c.fill(path)
      // 补齐原先藏在拳套下面的梨颊和背心，只填透明部分。
      c.globalCompositeOperation='destination-over'
      c.strokeStyle='#301420'
      c.lineWidth=6
      const cheek=new Path2D('M208 222 Q179 339 337 337 Q455 339 452 243 Z')
      const tint=c.createLinearGradient(0,224,0,341)
      tint.addColorStop(0,'#ffe53b')
      tint.addColorStop(.6,'#f8c525')
      tint.addColorStop(1,'#c47c09')
      c.fillStyle=tint;c.fill(cheek);c.stroke(cheek)
      const vest=new Path2D('M257 306 Q222 318 232 401 L390 409 Q418 360 393 305Z')
      c.fillStyle='#234a38';c.fill(vest);c.stroke(vest)
    }
    return canvas
  }
  const art={body:layer(),fists:cuts.map(layer)}
  pearLayers.set(image,art)
  return art
}

export function pearPunch(c,art,at,ground,q,r,z,miss,side){
  if(!art||!ground||r>=1)return
  const guard=ease(q/.24),rise=ease((q-.26)/.37),slam=ease((q-.72)/.28)
  const back=ease((r-.22)/.51),active=guard*(1-ease((r-.62)/.38))
  const high=rise*(1-slam),drive=slam*(1-back)
  c.save()
  c.lineCap='round'
  if(!miss&&q>=1)for(let i=0;i<3;i++){
    const t=(r-i*.095)/.77
    if(t<0||t>=1)continue
    const radius=z*(.17+.68*(1-(1-t)**2))
    c.beginPath()
    c.ellipse(ground.x,ground.y,radius,radius*.31,0,0,tau)
    c.strokeStyle=i===1?'#c1fff2':'#32ffcf'
    c.lineWidth=z*.033*(1-t);c.stroke()
  }
  for(const s of [-side,side]){
    const fx=s>0?470:179,fy=s>0?336:309
    const home=at(fx/627-.5,1-fy/627),shoulder=at(s*.139,.465)
    const u=s*(.119+.079*high)+side*drive*.211
    const v=.43+.559*high-.092*drive
    const hand=at(u,v)
    const x=home.x+(hand.x-home.x)*active,y=home.y+(hand.y-home.y)*active
    const elbow=at(s*(.197+.074*high)+side*.112*drive,.375+.327*high)
    const limb=(a,b,width,color)=>{
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)
      c.strokeStyle=color;c.lineWidth=z*width;c.stroke()
    }
    if(active>.01){
      limb(shoulder,elbow,.143,'#301420')
      limb(elbow,{x,y},.124,'#301420')
      limb(shoulder,elbow,.119,'#d27914')
      limb(shoulder,elbow,.084,'#fdc82d')
      limb(elbow,{x,y},.102,'#ffcb29')
      limb(elbow,{x,y},.046,'#ffe550')
    }
    c.save()
    c.translate(x,y)
    c.rotate(-s*.36*high+(side*1.91-s*.55)*drive)
    const scale=(1+.32*high+.18*drive)*(s<0?1-.166*active:1)
    c.scale(scale,scale)
    c.drawImage(art.fists[s>0?1:0],-fx*z/627,-fy*z/627,z,z)
    c.restore()
  }
  c.restore()
}

export function buckleArt(image){
  if(!image?.naturalWidth)return
  const layer=()=>{
    const sheet=document.createElement('canvas')
    sheet.width=373;sheet.height=418
    return sheet.getContext('2d')
  }
  const body=layer()
  body.drawImage(image,0,0)
  const fists=[
    'M15 218 Q18 182 55 175 Q87 169 108 192 Q129 203 124 243 L114 262 Q95 279 57 272 Q17 266 15 218Z',
    'M260 217 Q269 176 313 172 Q352 169 363 207 Q361 250 324 267 Q293 278 268 252Z'
  ].map((d,i)=>{
    const cut=new Path2D(d),hand=layer()
    hand.clip(cut);hand.drawImage(image,0,0)
    body.save()
    body.globalCompositeOperation='destination-out'
    body.lineWidth=8;body.stroke(cut);body.fill(cut)
    body.globalCompositeOperation='source-over'
    body.clip(cut)
    body.fillStyle='#291c40'
    body.beginPath();body.ellipse(i?290:87,210,34,38,0,0,tau);body.fill()
    body.strokeStyle='#9368ac';body.lineWidth=6
    body.beginPath();body.arc(i?290:86,211,24,0,tau);body.stroke();body.restore()
    return hand.canvas
  })
  return {body:body.canvas,fists}
}

export function bucklePose(q,r){
  const grab=ease(q/.23)*(1-ease((q-.51)/.23))
  const load=ease((q-.21)/.28)*(1-ease((q-.55)/.17))
  const reach=ease((q-.55)/.45)*(1-ease((r-.21)/.55))
  const recoil=r>=1?0:beat(r,.65,1)
  return {grab,load,reach,recoil}
}

export function bucklePunch(c,art,at,target,q,r,z,miss){
  if(!art||!target||!z)return
  const {grab,load,reach,recoil}=bucklePose(q,r)
  const root=at(0,.49),dir=target.x<root.x?-1:1
  const power=Math.min(1,load+reach+recoil*.5)
  const hands=[-1,1].map((s,i)=>{
    const x=i?310:70,y=i?220:224
    const home=at((x-186.5)/418,1-y/418)
    const grip=at(s*(.146+.249*load),.51-.128*load)
    const hand={x:home.x+(grip.x-home.x)*grab-dir*z*.048*recoil,
      y:home.y+(grip.y-home.y)*grab-z*.065*recoil}
    if(i)hand.y+=z*.135*ease(reach/.28)
    if(!i){
      hand.x+=(target.x-hand.x)*reach
      hand.y+=(target.y-hand.y-(miss?.64*z:0))*reach
    }
    return {x,y,hand,s}
  })
  const tip=hands[0].hand
  c.save();c.lineCap='round';c.lineJoin='round'
  const stroke=(color,width)=>{
    c.strokeStyle=color;c.lineWidth=width*z;c.stroke()
  }
  // 背带从肩扣绕过拳背，蓄力时左右拉开，松手后两条带同时牵住右拳。
  for(const [i,{hand,s}] of hands.entries()){
    const shoulder=at(.148*s,.594),waist=at(.088*s,.43)
    const pull=at(s*(.146+.249*load),.51-.128*load)
    const fly=ease((q-.54)/.13)*(1-ease((r-.62)/.22))
    const grip=grab+fly*(1-grab)
    const x=pull.x+(tip.x-pull.x)*fly
    const y=pull.y+(tip.y-pull.y)*fly+z*s*.093*reach
    if(i||reach<.025){
      const a=at(s*.232,.556)
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(hand.x,hand.y)
      stroke('#241337',.108);stroke('#9760bc',.072)
    }
    c.save();c.globalAlpha*=grip
    c.beginPath();c.moveTo(shoulder.x,shoulder.y)
    c.quadraticCurveTo((x+shoulder.x)/2,(y+shoulder.y)/2+s*z*.085*reach,x,y)
    c.lineTo(waist.x,waist.y)
    stroke('#110c2d',.058-.024*reach);stroke('#407dfa',.04-.019*reach);stroke('#b1fbff',.015-.006*reach)
    c.restore()
    const eye=at(s*.062,.704)
    c.save();c.globalAlpha*=power
    c.shadowColor='#ff1528';c.shadowBlur=.066*z
    c.beginPath();c.moveTo(eye.x-s*.027*z,eye.y+.007*z);c.lineTo(eye.x+s*.038*z,eye.y-.017*z)
    stroke('#ff0021',.041);stroke('#fff1cd',.013)
    c.restore()
  }
  const fist=i=>{
    const {hand,x,y,s}=hands[i]
    const k=z*(1+(i?0:1.14*reach))/418
    c.save();c.translate(hand.x,hand.y)
    c.rotate(-s*.46*grab-(i?0:dir*.51*reach))
    c.drawImage(art.fists[i],-x*k,-y*k,373*k,418*k)
    c.restore()
  }
  fist(1)
  const burn=ease((q-.53)/.21)*(1-ease(r/.26))
  if(burn>0){
    c.save();c.translate(tip.x,tip.y)
    c.rotate(Math.atan2(tip.y-root.y,tip.x-root.x))
    c.scale(z*burn,z*burn)
    for(const [k,col] of [[1,'#1641ec'],[.81,'#159fff'],[.62,'#47faff'],[.48,'#efffff']]){
      c.save();c.scale(k,k);c.fillStyle=col
      c.beginPath();c.moveTo(0,-.22);c.lineTo(-.64,-.18);c.lineTo(-.46,-.103)
      c.lineTo(-.91-.07*Math.sin(q*59),0);c.lineTo(-.46,.094)
      c.lineTo(-.72,.183);c.lineTo(0,.22);c.closePath();c.fill();c.restore()
    }
    c.restore()
  }
  if(!miss&&q>=1&&r<.65){
    c.save();c.translate(target.x,target.y)
    c.globalAlpha*=1-r/.65
    const radius=.29+.57*r
    for(let i=0;i<16;i++){
      c.rotate(tau/16)
      c.beginPath();c.moveTo(radius*z,0);c.lineTo((radius+(i%2?.078:.21))*z,0)
      stroke(i%2?'#42cfff':'#eaffff',.017)
    }
    c.beginPath();c.arc(0,0,z*radius,0,tau);stroke('#008eff',.058);stroke('#afffff',.021)
    c.restore()
  }
  fist(0)
  c.restore()
}

export const riceCut='M88 75 Q85 53 120 43 Q154 17 190 40 Q235 53 194 79 L163 98 L140 100Z'
export const chopCut='M207 61 L235 5 L253 10 L270 19 L246 70 L232 64 L223 71Z'
function bentoMotion(q){
  return {load:ease(q/.34)*(1-ease((q-.34)/.17)),throwing:beat(q,.34,.76)}
}
export function bento(c,from,to,q,rest,z,miss,art){
  if(!from||!to||!z||rest>=.67)return
  const side=from.x<=to.x?1:-1,grip=ease(q/.18),lift=ease((q-.17)/.22)
  const {load,throwing}=bentoMotion(q)
  const back=ease((q-.55)/.39),t=ease((q-.51)/.49)
  const px=from.x+z*side*(.19*throwing-.065*lift*load)
  const py=from.y-z*lift*(.16+.045*throwing)
  const slide=miss?0:ease((rest-.23)/.44)
  const x=px+(to.x-px)*t+z*side*(.032*slide+(miss?.45*rest:0))
  const y=py+(to.y-py)*t+z*(.29*slide-.23*Math.sin(Math.PI*t)-(miss?.46*t:0))
  c.save()
  c.lineCap='round'
  if(rest<.67){
    const dx=from.x+.18*z+(px-from.x-.18*z)*grip*(1-back),dy=from.y+.014*z+(py-from.y)*(1-back)
    for(const f of [-1,1]){
      const a=dx+f*z*(.032-.012*grip*(1-back)),b=dx+z*(.056-.13*throwing*side+.03*f)
      for(const [col,width] of [[ink,.032],['#ffa928',.021],[white,.006]]){
        c.strokeStyle=col;c.lineWidth=z*width
        c.beginPath();c.moveTo(a,dy);c.lineTo(b,dy-.137*z);c.stroke()
      }
    }
  }
  if(rest<.67){
    c.translate(x,y);c.rotate(side*(tau*t+.15*lift+.32*slide));c.scale(z,z)
    c.globalAlpha*=1-ease((rest-.38)/.29)
    const squash=miss?0:beat(rest,0,.24)
    const wobble=miss?0:.13*Math.sin(rest*42)*(1-ease(rest/.4))
    c.scale(1+.22*t+.29*squash,1+.4*t-.13*squash)
    if(art){
      c.drawImage(art,-.168,-.091,.336,.182)
      // 蛋黄中心在裁片 (72, 27)，只重绘内圈，保留焦边。
      if(wobble&&art.width===140){
        c.save()
        c.translate(.005,-.026)
        c.beginPath();c.ellipse(0,0,.06,.037,0,0,tau);c.clip()
        c.scale(1+wobble,1-wobble)
        c.drawImage(art,-.173,-.065,.336,.182)
        c.restore()
      }
    }
    else{
      c.beginPath();c.ellipse(0,0,.15,.084,-.14,0,tau)
      c.fillStyle=white;c.fill();c.strokeStyle='#813213';c.lineWidth=.012;c.stroke()
      c.beginPath();c.ellipse(0,-.016,.065*(1+wobble),.046*(1-wobble),0,0,tau);c.fillStyle='#ffad15';c.fill()
    }
  }
  if(rest>0&&!miss){
    for(let i=0;i<7;i++){
      const a=i*tau/7,r=.13+.16*Math.sqrt(rest)
      c.beginPath();c.ellipse(Math.cos(a)*r,Math.sin(a)*r+rest*.105,.027,.013,a,0,tau)
      c.fillStyle=i%2?white:gold;c.fill()
    }
  }
  c.restore()
}

