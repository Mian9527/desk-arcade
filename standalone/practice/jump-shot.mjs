import {counterLight,counterFrame,counterFlight} from './counter-pass.mjs'
import {concert,songShot,relay,shotArc} from './sing-shot.mjs'
// 单位为立牌高度，球心、肩肘和掌心都从同一出手时钟求出，允许逐帧倒放。
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
export const release=.35
export const takeoff=[.155,1.528,.084]
export const catchTime=.67
// 先在身前接住，随即屈肘缓冲。球和手都从这个接触点回到原画位置。
function pocket(rest,dir,low){
  if(rest>=1)return low.slice()
  const carry=ease((rest-catchTime)/(1-catchTime))
  const center=mix([.047*dir,.539,.058],low,carry)
  center[1]-=.046*Math.sin(Math.PI*carry)
  return center
}
// 腕点跟随球，肩点跟随球衣。两段臂长固定，借助向镜头方向的弯曲表现透视缩短。
function fitArm(arm){
  const {shoulder:a,hand:b,elbow:guide}=arm
  const span=Math.hypot(b[0]-a[0],b[1]-a[1])
  b[2]=a[2]+.085+(.255+.186*ease((guide[1]-.34)/.19))*(1-ease((span-.08)/.48))
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  const d=Math.hypot(x,y,z)
  const mid=mix(a,b,.5)
  const outward=arm.s*Math.max(.048,arm.s*(guide[0]-mid[0]))
  const down=Math.min(-.026,guide[1]-mid[1])
  const normal=[outward,down,-(outward*x+down*y)/z]
  const bend=Math.sqrt(Math.max(0,.286**2-d*d/4))
  const k=bend/(Math.hypot(...normal)||1)
  arm.elbow=mid.map((v,i)=>v+normal[i]*k)
  return arm
}
// 两腕从球两侧向下包拢，主手承重、辅助手稳球。收球和接球共用一个接触面。
function cradle(center,s,dir,amount){
  const main=s===dir
  const tilt=(main?2.36:1.86)*amount
  const radius=main?.204:.185
  return [center[0]+.004*(1-amount)+s*radius*Math.sin(tilt),
    center[1]+(.249*(1-amount)+radius*amount)*Math.cos(tilt),.02]
}
import {ballMark,streak,crest} from './rookie.mjs'

export function shooter(q,dir,low,rest=0){
  const receive=ease((rest-.24)/.39)
  const carry=ease((rest-catchTime)/(1-catchTime))
  const center=pocket(rest,dir,low)
  const gather=ease((q-.01)/.145)
  const lift=ease((q-.117)/.216)
  const dip=Math.sin(Math.PI*Math.min(q/.216,1))**2
  const air=Math.sin(Math.PI*clamp01((q-.15)/.40))**2
  const land=Math.sin(Math.PI*clamp01((q-.536)/.138))**2
  const recover=ease((q-.485)/.35)
  const jump=.207*air
  const height=1-.106*dip+.018*air-.062*land
  const lean=dir*.265*ease((q-.145)/.205)*(1-ease((q-.37)/.222))
  const shift=-dir*(.086*air+.024*dip)
  const set=ease((q-.112)/.166)
  const push=clamp01((q-.266)/(release-.266))
  const drive=push*push
  const load=mix(low,[dir*.047,.54,.064],gather)
  const ball=mix(load,[dir*.01,1.183,.114],set)
  ball[1]-=.062*dip
  const exit=mix(ball,[dir*takeoff[0],takeoff[1],takeoff[2]],drive)
  const wrist=ease((q-.331)/.073)
  const hands=[-1,1].map(s=>{
    const behind=s!==dir
    const start=s<0?[low[0]+.004,low[1]+.249,.02]:[.223,.456,.025]
    const shrug=lift*(1-recover)
    const sx=(s<0?-.235:.132)*(1-.17*shrug),sy=(s<0?.643:.572)*height+.062*shrug
    const shoulder=[shift+sx*Math.cos(lean)-sy*Math.sin(lean),
      jump+sy*Math.cos(lean)+sx*Math.sin(lean),-.045]
    // 收球时双肘靠近肋部，举球时投篮腕落在球底、辅助手留在侧面。
    if(!behind&&dir<0)shoulder[1]-=.079*shrug
    const pocketHand=s<0?cradle(exit,s,dir,gather):mix(start,cradle(exit,s,dir,1),gather)
    const held=behind?[exit[0]-dir*.175,exit[1]-.052,.05]:
      [exit[0]+dir*(.014-.056*drive),exit[1]-.22+.037*drive,.05]
    const setHand=mix(pocketHand,held,set)
    const bent=s<0?[-.291,.575,.001]:[.215,.539,.001]
    const tuck=mix(bent,[s*.263,.258,.01],gather)
    const high=behind?[shift+s*.31,jump+.74,.055]:[exit[0]+dir*.036,jump+.558,.055]
    const elbowPose=mix(tuck,high,set)
    // 靠近最高点时已伸肘，随挥保持上臂方向，压腕不再带动肘部追球。
    const stretch=behind?ease((q-.284)/.088):ease((q-.302)/.048)
    const finish=behind?[shoulder[0]+dir*.158,shoulder[1]+.459,.035]:
      [shoulder[0]+dir*.264,shoulder[1]+.495,.04]
    const lower=behind?ease((q-.366)/.33):ease((q-.546)/.31)
    const hand=mix(mix(setHand,finish,stretch),start,lower)
    // 辅助手靠近胸口收回，随挥手在高位多停一拍。
    hand[0]+=s*(behind?.161:.074)*Math.sin(Math.PI*lower)
    if(behind)hand[1]-=.036*Math.sin(Math.PI*lower)
    const elbow=mix(elbowPose,bent,lower)
    if(behind)elbow[1]-=.044*Math.sin(Math.PI*lower)
    if(!behind)elbow[0]-=dir*.068*set*(1-stretch)
    const hold=s*(behind?1.86:2.36)*gather
    const angle=behind?(hold+(s*2.67-hold)*set)*(1-lower):
      s*((2.36*gather+.82*set+2.53*wrist)*(1-lower)+2*Math.PI*lower)
    const open=s<0?1:ease(q/.07)*(1-ease((lower-.76)/.24))
    if(!receive)return {s,shoulder,elbow,hand,angle,open}
    const left=s<0
    const reachHand=cradle(center,s,dir,left?1-carry:1)
    const close=ease((rest-.78)/.18)
    const amount=receive*(1-(left?carry:close))
    const receivingElbow=[s*.275,.284,.02]
    return {s,shoulder,elbow:mix(bent,receivingElbow,amount),
      hand:mix(start,reachHand,left?receive:amount),angle:s*(behind?1.86:2.36)*amount,
      open:left?1:ease((receive-.13)/.38)*(1-ease((close-.55)/.32))}
  }).map(fitArm)
  return {hands,jump,height,shift,lean,ball:rest?center:exit}
}

// 原画两侧手臂由关节接替，衣服、脸和鞋保留原画。
export function cutArms(c,star=1){
  c.rookieStar=star
  if(star===2||star===3){
    // 每套造型沿衣袖、裤腿和鞋尖切开，手套另取自同一张原画。
    readGloves(c,star)
    const pen=c.getContext('2d')
    pen.save()
    pen.globalCompositeOperation='destination-out'
    pen.scale(c.width/470,c.height/564)
    pen.fill(new Path2D(star===2?
      'M0 250H125Q167 243 162 302L144 302L159 344L157 361L166 367Q150 378 159 393Q130 426 151 439L144 450L132 456L130 478L108 492H0Z M347 287L331 331L354 352L358 388H460V275Z':
      'M0 252L108 249L151 263L143 293L116 315L150 335L157 352L142 372L153 392L128 385L126 431H0Z M293 265L296 294L306 309L342 330L394 333V267Z'))
    pen.restore()
    return
  }
  readGloves(c)
  const pen=c.getContext('2d')
  pen.save()
  pen.globalCompositeOperation='destination-out'
  pen.scale(c.width/470,c.height/564)
  pen.fill(new Path2D('M0 222H120 Q154 249 131 296 L163 321 L157 355 L125 385 L0 399Z M352 280 Q350 313 326 326 L372 386 H461 V270Z'))
  pen.restore()
  pen.save()
  pen.globalCompositeOperation='destination-out'
  pen.scale(c.width/1500,c.height/1500)
  pen.translate(0,810)
  pen.fill(new Path2D(`M60 207 L142 184 Q158 222 183 195
    Q211 225 231 194 Q238 148 254 146 L259 179
    C266 216 318 200 316 172 L315 113 L349 110
    C355 190 432 183 412 125 L405 95
    Q438 92 457 118 Q475 146 501 135 L484 168
    L455 201 L458 249 Q394 305 492 337 L508 360 L498 385
    Q465 388 470 425 L424 460 L345 492 L60 491 Z`))
  pen.restore()
}

// 原画手套和护腕只裁一次，在二维和三维中共用。
const gloves=new WeakMap()
function readGloves(body,star){
  const cuts=star===3?[
    [42,279,105,64,'M64 297Q94 266 119 296Q156 323 141 324L117 312Q121 335 109 327L98 308Q96 346 80 335L78 315Q68 348 57 334Q37 344 47 319Z'],
    [314,274,68,58,'M316 301Q322 270 356 276L381 283L375 310L357 330L335 326Z']
  ]:[
    [42,278,119,109,'M76 305Q77 276 104 280Q129 282 128 311Q167 343 155 355Q151 365 132 345Q133 368 119 368Q111 369 106 347Q104 382 89 380Q80 380 79 356Q75 384 62 384L55 380Q39 387 44 365Q49 342 76 305Z'],
    [353,309,78,75,'M354 348Q355 324 372 310L391 315Q422 311 429 331L429 352L408 381L385 382L363 362Z']
  ]
  gloves.set(body,cuts.map(([x,y,w,h,path])=>{
    const c=document.createElement('canvas')
    c.width=w*2;c.height=h*2
    const pen=c.getContext('2d')
    pen.scale(2,2);pen.translate(-x,-y)
    pen.clip(new Path2D(path))
    pen.drawImage(body,0,0,470,564)
    return c
  }))
}
// 肩头、袖边、前臂分别依附关节。沿肘腕方向渐收，内肘保留折线。
function drawArm(c,x,y,ex,ey,hx,hy,star,side){
  const upper=Math.hypot(ex-x,ey-y),fore=Math.hypot(hx-ex,hy-ey)
  const ink='#221126'
  function line(path,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.stroke(path)
  }
  function shade(r,colors){
    const g=c.createLinearGradient(0,-r,0,r)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  function fill(path,paint){
    c.fillStyle=paint;c.fill(path);line(path,ink,.009)
  }
  c.save()
  c.lineJoin=c.lineCap='round'
  c.translate(x,y);c.rotate(Math.atan2(ey-y,ex-x))
  const sleeve=new Path2D()
  sleeve.moveTo(0,-.069)
  sleeve.quadraticCurveTo(upper*.57,-.076,upper,-.047)
  sleeve.bezierCurveTo(upper+.064,-.045,upper+.058,.061,upper,.052)
  sleeve.quadraticCurveTo(.4*upper,.067,0,.068)
  sleeve.bezierCurveTo(-.089,.069,-.082,-.07,0,-.069)
  fill(sleeve,shade(.071,star===2?['#ff6550','#d11224','#940c25','#48091e']:star===3?['#fff6ca','#ffe2a9','#ffba3a','#5a2917']:['#533254','#26152d','#422440','#1a0e23','#33182d']))
  c.clip(sleeve)
  const band=new Path2D()
  band.moveTo(upper*.58,-.08);band.quadraticCurveTo(upper*.58-.047,0,upper*.58,.082)
  line(band,ink,.036);line(band,star===2?'#fff':star===3?'#301630':'#df7522',.022);line(band,star===2?'#e5e4f1':'#ffda78',.01)
  const seam=new Path2D()
  seam.moveTo(-.038,-.048);seam.quadraticCurveTo(0,-.07,.073,-.05)
  line(seam,'#b27c89',.005)
  c.restore()
  c.save()
  c.lineJoin=c.lineCap='round'
  c.translate(ex,ey);c.rotate(Math.atan2(hy-ey,hx-ex))
  const arm=new Path2D()
  arm.moveTo(-.031,-.04)
  arm.bezierCurveTo(.02,-.076,fore*.58,-.046,fore,-.035)
  arm.lineTo(fore,.037)
  arm.bezierCurveTo(fore*.58,.039,.016,.066,-.024,.046)
  arm.quadraticCurveTo(-.069,.011,-.031,-.04)
  fill(arm,shade(.056,star===2&&side<0?['#140e20','#524b61','#292131','#110b1b']:['#d37955','#ffd7a4','#ffebc6','#ffd8a1','#b8634c']))
  c.clip(arm)
  const shine=new Path2D()
  shine.moveTo(-.012,-.031);shine.quadraticCurveTo(.014,-.047,fore*.58,-.026)
  line(shine,'#fff4d9',.007)
  c.restore()
}

function paintArms(c,body,pose,gloveLayer){
  const art=gloves.get(body)
  for(const {s,shoulder:[x,y],elbow:[ex,ey],hand:[hx,hy],angle,open} of pose.hands){
    if(gloveLayer){
      if(!art)continue
      c.save()
      c.translate(hx,-hy)
      // 手背转向球面时在侧掌位置换姿，避免同时叠画两只手。
      if(open<.45){
        c.rotate(.5*open)
        c.drawImage(art[1],-.034,-.062,.155,.149)
      }else{
        c.rotate(angle)
        if(s>0)c.scale(-1,1)
        c.scale(.74+.26*open,.72+.28*open)
        c.drawImage(art[0],-.099,-.046,.202,.185)
      }
      c.restore()
      continue
    }
    drawArm(c,x,-y,ex,-ey,hx,-hy,body.rookieStar,s)
  }
}

// 扣篮独立取样。升空时双手把球送向篮筐一侧，扣下后先抽手再落地。
function slam(a,t,low,dir){
  const raise=ease((t-a.start)/(a.rise-a.start))
  const extend=ease((t-a.rise)/(a.peak-a.rise))
  const press=ease((t-a.release)/(a.impact-a.release))
  const withdraw=ease((t-a.impact)/(a.returnAt-a.impact))
  const reset=ease((t-a.returnAt)/(a.finish-a.returnAt))
  const pose=shooter(.14*raise*(1-reset),dir,low)
  if(!extend||reset===1)return pose
  const reach=extend*(1-reset)
  pose.shift*=1-reach
  pose.height+=(1-pose.height)*reach
  const ball=mix(pose.ball,[dir*.748,.763-.264*press,.024],extend)
  for(const arm of pose.hands){
    const w=arm.s===dir
    const socket=arm.s<0?[-.235,.643,-.045]:[.132,.572,-.045]
    const elbow=arm.elbow
    arm.shoulder=mix(arm.shoulder,socket,reach)
    const wrist=w?[dir*(.568+.05*press-.124*withdraw),ball[1]+.147+.127*withdraw,.03]:
      [-dir*.347,.451,.04]
    arm.hand=mix(arm.hand,wrist,reach)
    arm.angle+=((w?-dir*.86:dir*.56)-arm.angle)*reach
    arm.open+=(1-arm.open)*reach
    arm.elbow=mix(arm.elbow,w?[dir*.39,.75,.02]:[-dir*.34,.39,.02],reach)
    fitArm(arm)
    arm.elbow=mix(elbow,arm.elbow,reach)
  }
  return {...pose,ball}
}

function shoulderPose(q,low){
  const pose=shooter(0,1,low)
  const beat=(a,b)=>Math.sin(Math.PI*clamp01((q-a)/(b-a)))**2
  const swing=beat(.155,.333)-beat(.333,.511)
  const lean=ease((q-.49)/.145)*(1-ease((q-.68)/.229))
  const tuck=ease((q-.12)/.162)*(1-ease((q-.735)/.185))
  const bounce=beat(0,.228)+.76*beat(.228,.451)+.48*beat(.451,.63)+.92*beat(.63,.875)
  pose.ball=[low[0]-.075*tuck,low[1]-(low[1]-.135)*bounce,low[2]+.064*tuck]
  for(const arm of pose.hands){
    const s=arm.s,front=s>0
    arm.shoulder[1]+=s*.083*swing+(front?.073:-.026)*lean
    arm.shoulder[0]+=front?.104*lean:0
    if(!front)arm.hand[1]-=.082*(beat(0,.15)+beat(.817,.98))
    arm.hand=mix(arm.hand,front?[.01,.396,.03]:[-.215,.402,.03],tuck)
    const bent=arm.elbow
    arm.elbow=[s*(.246+.06*lean),.361,.025]
    arm.angle=front?0:-1.06*tuck
    fitArm(arm)
    arm.elbow=mix(bent,arm.elbow,tuck)
  }
  pose.glow=(.35+.65*Math.max(lean,Math.abs(swing)))*tuck
  return pose
}

// 空接时双手在头顶等球，扣球与短促二次下压共用一个握点。
function catchLob(t,dir,low){
  const pose=shooter(0,dir,low)
  const reach=ease((t-.186)/.343),strike=ease((t-.607)/.173)
  const recover=ease((t-.916)/.274)
  const recoil=Math.sin(Math.PI*clamp01((t-.78)/.115))
  const raise=reach*(1-recover)
  const ball=mix([dir*.193,1.251,.12],[dir*.516,.535+.117*recoil,.098],strike)
  pose.ball=mix(ball,low,recover)
  pose.shift=dir*.092*strike*raise
  pose.lean=-dir*.127*strike*raise
  // 接球后的缓冲、合拢握球，以及下压途中的过渡量。
  const cushion=Math.sin(Math.PI*clamp01((t-.535)/.13))**2
  const close=ease((t-.45)/.085)
  const swing=Math.sin(Math.PI*clamp01((t-.607)/.173))**2
  const turn=2*Math.PI,tilt=.18,seg=.286
  /** @param {number} a 任意弧度 @returns {number} 折回 [-π,π] 的弧度，不抛异常 */
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
  /** @param {number} a 起点 @param {number} b 终点 @param {number} k 进度 0~1 @returns {number} 插值结果，不抛异常 */
  const lerp=(a,b,k)=>a+(b-a)*k
  /** 三次贝塞尔曲线。@param {number[]} a 起点 @param {number[]} c 控制点 @param {number[]} d 控制点 @param {number[]} b 终点 @param {number} k 进度 0~1 @returns {number[]} 曲线上的点，不抛异常 */
  const curve=(a,c,d,b,k)=>a.map((v,i)=>(1-k)**3*v+3*k*(1-k)**2*c[i]+3*k*k*(1-k)*d[i]+k**3*b[i])
  for(const arm of pose.hands){
    const {s,hand:rest,shoulder:root}=arm,near=s===dir,left=s<0
    const hit=strike*raise,up=raise*(1-strike)
    root[0]+=pose.shift-pose.lean*.55+s*(left?.01:near?.02:.04)*up
    root[1]+=.059*raise+(left?.015:near?.04:.06)*up
    if(!raise)continue
    // 扣球时近侧肩略收、远侧肩略沉，给屈肘留出空间。
    root[0]+=dir*(near?(left?-.06:-.02):(left?.05:0))*hit
    root[1]+=near?(left?-.03:.02)*hit+.03*recoil:-(left?.05:.02)*hit
    // 握点：两侧包球并随球下沉缓冲；近侧手经球面翻到球顶，远侧手压在球后。
    const hold=-.3-.22*cushion,reachOut=.175+.04*(1-close)-.012*cushion
        let grip,aim
    if(near){
      const k=ease((t-.64)/.14),over=1.55+.1*recoil
      const from=[reachOut*Math.cos(hold),reachOut*Math.sin(hold)],to=[.16*Math.cos(over),.16*Math.sin(over)]
      grip=[-.06,-.08].map((v,i)=>(1-k)**2*from[i]+2*k*(1-k)*v+k*k*to[i])
      aim=lerp(Math.PI/2+tilt-hold+.6,turn+Math.PI/2+tilt-over,ease((t-.66)/.12))
    }else{
      const k=ease((t-.61)/.17),at=lerp(hold,-.12,k)-.8*swing-.1*recoil,r=lerp(reachOut,.172,k)-.02*swing
      grip=[r*Math.cos(at),r*Math.sin(at)]
      aim=Math.PI/2+tilt-at+lerp(.6,0,k)
    }
    const off=[s*grip[0],grip[1]-.04]
    let hand=[ball[0]+off[0],ball[1]+off[1],.04]
    // 起跳沿脸外侧上举，收手时左手随球回位，右手贴胸前低位收回。
    if(reach<1){
      const lane=left?-.32:.28
      hand=curve(rest,[lane+s*.1,.62,.04],[lane+s*.03,1.18,.04],hand,reach)
    }else if(recover>0){
      if(left){
        const o=mix(off,[.004,.249],recover)
        hand=[pose.ball[0]+o[0],pose.ball[1]+o[1]-.03*Math.sin(Math.PI*recover),.04]
      }else{
        const under=Math.min(hand[1],rest[1])-.08
        hand=curve(hand,[lerp(hand[0],rest[0],.3),under,.04],[rest[0]+.1,under+.02,.04],rest,recover)
      }
    }
    const span=Math.hypot(hand[0]-root[0],hand[1]-root[1]),len=Math.min(span,.55)||1e-6
    if(span>.55)for(const i of [0,1])hand[i]=root[i]+(hand[i]-root[i])*.55/span
    arm.hand=hand
    const mid=mix(root,hand,.5),drop=near?0:ease((t-.62)/.1)
    const guide=[mid[0]+s*(lerp(.3,.05,drop)+.12*cushion),mid[1]-lerp(.1,.4,drop),0]
    arm.elbow=mix(left?[-.291,.575,.001]:[.215,.539,.001],guide,ease(raise/.5))
    fitArm(arm)
    // 在 fitArm 结果上调整肘的朝向（x 朝身体外侧），纵深补足后两段臂长不变。
    const ux=s*(hand[0]-root[0])/len,uy=(hand[1]-root[1])/len
    /** @param {number} side 垂直肩腕连线的偏移，正值朝外 @param {number} along 沿连线的偏移 @returns {number[]} 可达范围内肘相对中点的偏移，不抛异常 */
    const bend=(side,along)=>{
      const q=Math.max(-.12,Math.min(.12,along)),room=Math.sqrt(Math.max(0,.284**2-(len/2+Math.abs(q))**2))
      const p=Math.max(-room,Math.min(room,side))
      return [uy*p+ux*q,-ux*p+uy*q]
    }
    const base=[s*(arm.elbow[0]-mid[0]),arm.elbow[1]-mid[1]]
    const flip=ease((t-.66)/.12),home=ease(recover/.6)
    let elbow=near?mix(base,bend(lerp(.16,left?-.105:-.12,flip),.07*flip),ease((reach-.5)/.5)):
      mix(base,bend(.3,0),ease((reach-.4)/.5)*(1-drop))
    if(near&&recover>0){
      // 收手时肘从外侧绕回原位。
      const a=Math.atan2(elbow[1],elbow[0]),b=-1.6+wrap(Math.atan2(base[1],base[0])+1.6)
      const r=lerp(Math.hypot(...elbow),Math.hypot(...base),home),w=lerp(a,b,home)
      elbow=[r*Math.cos(w),r*Math.sin(w)]
    }
    elbow=bend(elbow[0]*uy-elbow[1]*ux,elbow[0]*ux+elbow[1]*uy)
    const ex=mid[0]+s*elbow[0],ey=mid[1]+elbow[1]
    /** @param {number[]} q 肩或腕 @returns {number} 保持臂长所需的纵深，范围 0~.286，不抛异常 */
    const depth=q=>Math.sqrt(Math.max(0,seg*seg-(ex-q[0])**2-(ey-q[1])**2))
    arm.elbow=[ex,ey,root[2]+depth(root)]
    hand[2]=arm.elbow[2]+depth(hand)
    // 掌心顺前臂转向球心，折腕幅度受限。角度 0 朝下，约 1.75 朝内，约 3.3 朝上。
    let ref=lerp(lerp(1.8,near?3.1:2.6,ease(reach/.6)),near?lerp(3.2,6.2,flip):aim+.3,ease((reach-.5)/.5))
    if(recover>0)ref=near?lerp(6.2,turn+1.7,home):lerp(aim+.3,left?2:2.6,home)
    const fore=ref+wrap(s*(-Math.PI/2-Math.atan2(hand[1]-ey,hand[0]-ex))+tilt-ref)
    const goal=near?lerp(aim,turn,home):aim
    let palm=fore+ease((reach-.55)/.45)*(near?1:1-ease(recover/.4))*.8*Math.tanh((goal-fore)/.8)
    if(recover>0)palm=near?lerp(palm,goal,ease(recover/.8)):lerp(palm,0,left?ease((recover-.4)/.58):ease((recover-.15)/.5))
    else palm*=ease(reach/.3)
    arm.angle=s*palm
    arm.open+=(1-arm.open)*(recover>0?1-ease((recover-.05)/.35):ease(raise/.3))
    arm.open-=.08*cushion
  }
  return pose
}

function counterPose(t,dir,low){
  if(t<1.12){
    const gather=ease((t-.025)/.178)*(1-ease((t-.31)/.22))
    const pose=shooter(.145*gather,dir,low)
    const push=ease((t-.16)/.085)*(1-ease((t-.29)/.236))
    pose.ball[0]-=dir*.237*push
    for(const arm of pose.hands){
      arm.hand[0]-=dir*.237*push
      if(push)fitArm(arm)
    }
    return pose
  }
  // 空中接球后双手下压，出手后只跟随一次，不做二次反弹。
  const phase=t<1.53?.186+.349*clamp01((t-1.12)/.41):
    t<1.76?.535+.245*(t-1.53)/.23:.916+.274*clamp01((t-1.76)/.47)
  return catchLob(phase,dir,low)
}

export function makeShooter(T,model,assets){
  const h=model.userData.height
  const low=model.userData.ball.map(v=>v/h)
  const plate=[model.getObjectByName('uv-print'),model.getObjectByName('acrylic-cut')]
  const body=plate[0].material.map.image
  let last
  const layers=[]
  if(!model.userData.animatedTrainee&&gloves.has(body))for(const gloveLayer of [false,true]){
    const canvas=document.createElement('canvas')
    canvas.width=576;canvas.height=768
    const c=canvas.getContext('2d')
    const texture=new T.CanvasTexture(canvas)
    texture.colorSpace=T.SRGBColorSpace
    texture.generateMipmaps=false
    texture.minFilter=T.LinearFilter
    const plane=new T.PlaneGeometry(1.2*h,1.6*h)
    const ink=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false})
    const layer=new T.Mesh(plane,ink)
    layer.name=gloveLayer?'shooting-gloves':'shooting-arms'
    layers.push({c,texture,ink,layer,gloveLayer})
    layer.position.set(0,.71*h,.033)
    layer.renderOrder=gloveLayer?4:3
    model.add(layer)
    for(const asset of [texture,plane,ink])assets.add(asset)
  }
  const base=model.getObjectByName('court-base')
  const stand=new T.Matrix4().makeRotationY(model.userData.baseYaw)
  model.userData.restGrip=model.userData.ball
  model.userData.slam=(a,t,dir)=>{
    const pose=slam(a,t,low,dir)
    model.userData.slamPose=pose
    return pose.ball.map(v=>v*h)
  }
  return (q,dir,rest=0,home=null,charge=null,lob=null,song=null,counter=null)=>{
    const pose=counter!=null?counterPose(counter,dir,low):song!=null?dancePose(song,dir,low,q):lob!=null?catchLob(lob,dir,low):charge!=null?shoulderPose(charge,low):home?model.userData.slamPose:shooter(q,dir,low,rest)
    if(base&&home){
      base.matrixAutoUpdate=false
      base.matrix.copy(base.parent.matrixWorld).invert().multiply(stand.setPosition(home))
      base.matrixWorldNeedsUpdate=true
    }else if(base&&!base.matrixAutoUpdate){
      base.matrixAutoUpdate=true
      base.updateMatrix()
    }
    plate.forEach(m=>{
      m.position.set(h*pose.shift,h*pose.jump,0)
      m.rotation.order='ZXY'
      m.rotation.z=pose.lean
      m.scale.y=pose.height
    })
    const key=home?pose:(q+rest)*dir
    if(last!==key){
      last=key
      for(const {c,texture,ink,layer,gloveLayer} of layers){
        ink.depthTest=!gloveLayer||(!home||song!=null)&&q>.385&&rest<.65
        // 扣篮时指尖伸出立牌，扩展绘制范围，保持手套实际大小不变。
        layer.scale.x=home?1.5:1
        c.resetTransform()
        c.clearRect(0,0,c.canvas.width,c.canvas.height)
        c.setTransform(480/layer.scale.x,0,0,480,288,724.8)
        if(pose.glow&&!gloveLayer){
          c.save()
          c.globalAlpha=pose.glow
          c.lineCap='round'
          for(const s of [-1,1]){
            c.beginPath();c.moveTo(-.025+s*.118,-.71)
            c.lineTo(-.025+s*.08,-.448)
            for(const [width,col] of [[.066,'#ff990055'],[.032,'#ffad16'],[.013,'#fffac2']]){
              c.strokeStyle=col;c.lineWidth=width;c.stroke()
            }
          }
          c.restore()
        }
        paintArms(c,body,pose,gloveLayer)
        texture.needsUpdate=true
      }
    }
    return pose.ball
  }
}

export function jump2D(c,body,a,b,q,rest,z,dir,miss,lob){
  const low=[-.252,.29,0],pose=shooter(q,dir,low,rest)
  c.save()
  c.translate(a.x,a.y+z*.5)
  c.scale(z,z)
  c.save()
  c.translate(pose.shift,-pose.jump)
  c.rotate(-pose.lean)
  c.drawImage(body,-.515,-1.06*pose.height,1,1.2*pose.height)
  c.restore()
  const cover=q<.385||rest>=.65
  paintArms(c,body,pose,false)
  if(!cover)paintArms(c,body,pose,true)
  const u=clamp01((q-release)/(1-release)),v=returnProgress(rest)
  const tx=(b.x-a.x)/z-dir*.075,ty=(a.y-b.y)/z+(miss?1.25:.98)
  let [x,y]=pose.ball
  if(rest){
    x+=(tx-x)*(1-v)
    y=rebound(ty,y,v)
  }else if(q>=release){
    x+=u*(tx-x);y+=u*(ty-y)+4*u*(1-u)*Math.min(.64,.26+.115*Math.abs(tx))

  }
  if(lob){
    const {index,u,fade,arc}=lob.path
    if(index>=0){
      const target=lob.heads[index],from=lob.heads[index-1]
      const sx=from?(from.x-a.x)/z:dir*takeoff[0],sy=from?(a.y-from.y)/z+.5:takeoff[1]
      x=sx+u*((target.x-a.x)/z-sx)
      y=sy+u*((a.y-target.y)/z+.5-sy)+arc
    }
    lob.ball={x:a.x+x*z,y:a.y+(.5-y)*z}
    c.save();c.globalAlpha*=fade
    drawBasket(c,x,y,-dir*q*Math.PI*2,body.rookieStar)
    c.restore()
  }else drawBasket(c,x,y,-dir*Math.PI*2*(u-v),body.rookieStar)
  if(cover)paintArms(c,body,pose,true)
  c.restore()
}
const clamp01=x=>Math.min(1,Math.max(0,x))
export const returnProgress=rest=>1-(1-clamp01(rest/catchTime))**1.18
export function rebound(y,grip,v){
  return y*(1-v)+grip*v+2.18*v*(1-v)
}

export function drawBasket(c,x,y,angle,star){
  c.save()
  if(star>1&&Math.hypot(x,y-.5)>.6)streak(c,star,{x,y:-y},Math.atan2(.5-y,x),1,angle)
  c.translate(x,-y);c.rotate(angle)
  c.fillStyle='#ff8729';c.strokeStyle='#2d1631';c.lineWidth=.014
  c.beginPath();c.arc(0,0,.142,0,Math.PI*2);c.fill();c.stroke()
  c.beginPath();c.moveTo(0,-.14);c.lineTo(0,.14);c.moveTo(-.14,0);c.lineTo(.14,0)
  for(const s of [-1,1]){c.moveTo(s*.09,-.108);c.quadraticCurveTo(s*.022,0,s*.09,.108)}
  c.stroke()
  if(star>1)ballMark(c,star,.142)
  c.restore()
}

export function alley2D(c,a,g,b,t,z,side){
  const dir=Math.sign(b.x-a.x)||(side?-1:1)
  const low=[-.252,.29,0],pose=catchLob(t,dir,low)
  const back=ease((t-.95)/.24),drive=ease((t-.223)/.397)*(1-back)
  const leap=clamp01((t-.198)/.37)
  const lift=(1.58*leap*(2-leap)-1.05*ease((t-.62)/.16)+.22*Math.sin(Math.PI*clamp01((t-.78)/.115))+2.45*back)*(1-back)
  const x=a.x+(b.x-dir*z*.52-a.x)*drive,y=a.y+(b.y-a.y)*drive+(.5-lift)*z
  c.save()
  c.globalAlpha=1
  crest(c,a.body.rookieStar,{x,y:y-.51*z},z,(t-.2)/.75)
  c.translate(x,y);c.scale(z,z)
  c.save();c.translate(pose.shift,0);c.rotate(-pose.lean)
  c.drawImage(a.body,-.515,-1.06*pose.height,1,1.2*pose.height)
  c.restore()
  paintArms(c,a.body,pose,false)
  let center=pose.ball
  if(t<.535){
    const goose=[(g.x-x)/z,(y-g.y)/z-.11+.41*ease((t-.155)/.137)]
    const u=clamp01((t-.283)/.252)
    center=t<.143?mix(low,goose,t/.143):mix(goose,center,u)
    center[1]+=2.56*u*(1-u)
  }
  drawBasket(c,...center.slice(0,2),dir*Math.PI*2*clamp01(t/.535),a.body.rookieStar)
  paintArms(c,a.body,pose,true)
  c.restore()
}

export function concert2D(c,a,mic,peers,target,t,z,side){
  const dir=Math.sign(target.x-a.x)||(side?-1:1)
  const low=[-.252,.29,0],pose=dancePose(t,dir,low,songShot(t))
  const step=ease((t-1.19)/.28)*(1-ease((t-1.83)/.33))
  const pivot=Math.sin(Math.PI*clamp01((t-.275)/.275))
  const x=a.x-dir*.32*z*step,y=a.y+z*(.5-.1*pivot)
  const route=[a,...peers]
  const head={x:target.x,y:target.y-.55*z}
  c.save()
  c.globalAlpha=1
  c.translate(x,y);c.scale(z,z)
  c.save()
  c.scale(1-.28*pivot,1)
  c.translate(pose.shift,-pose.jump);c.rotate(-pose.lean)
  c.drawImage(a.body,-.515,-1.06*pose.height,1,1.2*pose.height)
  c.restore()
  paintArms(c,a.body,pose,false)
  let [bx,by]=pose.ball
  const pass=relay(t,peers.length),shot=shotArc(t)
  if(pass){
    const grip=p=>p?[(p.x-x)/z+.24*dir,(y-p.y)/z+.052]:low
    ;[bx,by]=mix(grip(peers[pass.i-1]),grip(peers[pass.i]),pass.u)
    by+=pass.arc
  }else if(t>=1.47&&t<2.04){
    bx=dir*takeoff[0]*(1-shot.u)+(head.x-x)/z*shot.u
    by=takeoff[1]*(1-shot.u)+(y-head.y)/z*shot.u+shot.arc
  }
  c.save();c.globalAlpha=shot.fade
  drawBasket(c,bx,by,dir*t*12,a.body.rookieStar)
  c.restore()
  paintArms(c,a.body,pose,true)
  c.restore()
  concert(c,t,z,{x:mic.x-.06*z,y:mic.y-.13*z},{x:x+bx*z,y:y-by*z},route,head,dir,mic.singerStar)
}

// 交叉运球的两次触地、左右掌交接与转髋共用同一时钟。
function dancePose(t,dir,low,q){
  const pose=shooter(q,dir,low)
  if(t>=2.04)pose.ball=low
  if(t>=1.19)return pose
  const x=clamp01((t-.055)/.45)*2
  const right=.5-.5*Math.cos(Math.PI*x)
  const bounce=Math.abs(Math.sin(Math.PI*x))
  const send=ease((t-.51)/.123)*(1-ease((t-1.08)/.11))
  pose.height-=.08*bounce
  pose.shift=.083*right
  pose.lean=-.094*Math.sin(Math.PI*x)
  pose.ball=mix(low,[.309,.36,.093],right)
  pose.ball[1]+=(.14-pose.ball[1])*bounce
  pose.ball[2]+=.11*bounce
  for(const arm of pose.hands){
    const s=arm.s,press=s>0?right:1-right
    const amount=ease((t-.055)/.078)*(1-ease((t-.465)/.085))
    arm.shoulder[0]+=pose.shift-pose.lean*.52
    arm.shoulder[1]-=.063*bounce
    const palm=[s*(.24+.072*press),.48+press*.083-.111*bounce,.04]
    arm.hand=mix(arm.hand,palm,amount)
    arm.hand=mix(arm.hand,[dir*.22+s*.175,.52+s*.024,.03],send)
    arm.angle+=s*(amount*.26+send*1.19)
    arm.open+=(1-arm.open)*Math.max(amount*press,send)
    const guide=arm.elbow
    arm.elbow=[s*.31,.32,.018]
    fitArm(arm)
    arm.elbow=mix(guide,arm.elbow,Math.max(amount,send))
  }
  return pose
}

export function counter2D(c,a,b,target,t,z,side){
  const dir=Math.sign(target.x-a.x)||(side?-1:1),toward=Math.sign(a.x-b.x)||dir
  const pose=counterPose(t,dir,[-.252,.29,0])
  const up=clamp01((t-1.21)/.325),drop=ease((t-1.605)/.205)
  const jump=up*(2-up)*(1-ease((t-1.94)/.29))
  const x=a.x+dir*jump*(.122+.119*drop)*z,y=a.y-jump*(1.102-.39*drop)*z
  const {x:hx,y:hy,absorb,thrust}=counterFrame(t,toward)
  const {pass,send,hit,fade}=counterFlight(t)
  c.save();c.globalAlpha=1
  if(b.paint){
    b.paint(t,toward)
    c.save();c.translate(b.x,b.y);c.rotate(toward*(-.19*absorb+.16*thrust*(1-ease((t-1.28)/.26))))
    c.drawImage(b.paper,-.593*z,-.61*z,1.186*z,1.186*z);c.restore()
  }
  crest(c,a.body.rookieStar,{x,y},z,(t-1.21)/.87)
  c.save();c.translate(x,y+.5*z);c.scale(z,z)
  c.rotate(-dir*jump*(.21-.43*drop))
  c.save();c.translate(pose.shift,-pose.jump);c.rotate(-pose.lean)
  c.drawImage(a.body,-.515,-1.06*pose.height,1,1.2*pose.height);c.restore()
  paintArms(c,a.body,pose,false);paintArms(c,a.body,pose,true)
  c.restore()
  const head={x:target.x,y:target.y-.31*z}
  let bx=x+pose.ball[0]*z,by=y+(.5-pose.ball[1])*z
  if(t>.23&&t<1.53){
    const u=pass*(1-send)
    bx+=(b.x+hx*z-bx)*u
    by+=(b.y+(.5-hy)*z-by)*u-(.65*pass*(1-pass)+1.76*send*(1-send))*z
  }else if(t>=1.76&&t<2.115){
    bx=(x+dir*.516*z)*(1-hit)+head.x*hit
    by=(y-.035*z)*(1-hit)+head.y*hit
  }
  c.save();c.translate(bx,by);c.scale(z,z);c.globalAlpha=fade
  if(t>.23&&t<1.53||t>=1.76&&t<2.115)
    streak(c,a.body.rookieStar,{x:0,y:0},Math.atan2(by-y,bx-x),1,t)
  drawBasket(c,0,0,t*10,a.body.rookieStar);c.restore()
  counterLight(c,t,z,{x,y},b,{x:bx,y:by},head,b.horseStar)
  c.restore()
}
