// 唱跳篮球。时间相对合拍起点，任意跳帧都从实战记录重建球路。
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>{const u=clamp(x);return u*u*(3-2*u)}
const colors=['#55f9ff','#ff65e6','#ffed66','#88ff8d']
const tau=2*Math.PI
// 双倍押韵只认本次出手的音符，退场、反伤与吸血不占拍。
export function rhymeHits(events,uid){
  const hits=[]
  for(const [i,event] of events.entries()){
    if(event.type!=='wave'||event.source!==uid)continue
    const prev=hits.at(-1)
    const blue=prev?.event.target===event.target&&!prev.blue
    hits.push({event,i,blue,damage:event.n})
  }
  let beat=0
  for(const h of hits){
    if(h!==hits[0])beat+=h.blue?1:1.5
    h.end=beat
  }
  const spacing=Math.min(.135,.46/Math.max(1,beat))
  for(const h of hits)h.end=.34+h.end*spacing
  return hits
}

export function rhymePose(t,hits){
  const lift=smooth(t/.15)*(1-smooth((t-(hits.at(-1)?.end??.34))/.18))
  let sway=0,punch=0
  for(const h of hits){
    const u=(t-h.end+.24)/.24
    if(u<=0||u>=1)continue
    const beat=Math.sin(Math.PI*u)**2
    sway+=(h.blue?-1:1)*beat
    punch+=beat
  }
  return {lift,sway,lean:.14*punch-.12*Math.sin(Math.PI*clamp(t/.23))}
}

export function rhymeScene(c,t,mic,z,hits){
  if(!mic||!z)return
  c.save()
  c.translate(mic.x,mic.y);c.scale(z,z)
  c.lineCap=c.lineJoin='round'
  function heart(x,y,r,color,fill){
    c.beginPath()
    c.moveTo(x,y+r)
    c.bezierCurveTo(x-1.85*r,y-.35*r,x-.68*r,y-1.54*r,x,y-.58*r)
    c.bezierCurveTo(x+.68*r,y-1.54*r,x+1.85*r,y-.35*r,x,y+r)
    if(fill){c.fillStyle=color;c.fill()}
    c.strokeStyle=fill?'#fff9ff':color;c.lineWidth=fill?.014:.032;c.stroke()
  }
  for(const h of hits){
    const age=t-h.end
    if(age<-.18||age>.2||!h.point)continue
    const x=(h.point.x-mic.x)/z,y=(h.point.y-mic.y)/z
    const color=h.blue?'#30dfff':'#ff409b',other=h.blue?'#ff69bb':'#69faff'
    c.save()
    if(age<0){
      const q=clamp(1+age/.18),arc=h.blue?.18:-.42
      const lift=u=>u*y+arc*4*u*(1-u)
      for(let i=4;i>=1;i--){
        const a=Math.max(0,q-.058*i),b=Math.max(0,q-.058*(i-1))
        c.beginPath();c.moveTo(x*a,lift(a));c.lineTo(x*b,lift(b))
        c.strokeStyle=color+'aa';c.lineWidth=.019*(5-i);c.stroke()
      }
      c.translate(q*x,lift(q));c.rotate(.16*Math.sin(tau*q))
      const k=.45+.55*smooth(q/.23)
      c.scale(k,k)
      c.beginPath();c.moveTo(.073,.01);c.lineTo(.073,-.25);c.lineTo(.214,-.165)
      c.strokeStyle='#fff';c.lineWidth=.068;c.stroke()
      c.strokeStyle=color;c.lineWidth=.043;c.stroke()
      heart(0,.045,.128,color,true)
    }else{
      const u=clamp(age/.19),r=Math.sqrt(u)
      c.globalAlpha*=1-smooth((u-.47)/.53)
      if(h===hits.at(-1)){
        heart(x,y,.14+.51*r,color,false)
        heart(x,y,.09+.39*r,other,false)
      }
      for(let i=0;i<6;i++){
        const a=i*tau/6+.44*r,span=.08+(.32+.09*(i%2))*r
        note(c,x+span*Math.cos(a),y+span*Math.sin(a),.122-.045*u,
          [color,other,'#ffed66'][i%3],.7*Math.sin(a+u))
      }
    }
    c.restore()
  }
  c.restore()
}

export const songShot=t=>clamp((t-1.19)/.8)

// 二星像耳机上的跳格电平，三星沿琴键燕尾展开双翼。
const neon=['#26ffe0','#cfff36','#00caff','#edfff5']
const rose=['#ff45ab','#ffdc60','#ff8841','#fff6dc']
const palette=star=>star===3?rose:star===2?neon:colors
const micCut='M105 199 Q112 181 128 179 L132 158 C138 132 177 141 168 169 L158 190 Q167 198 152 207 L146 221 L136 225 L127 250 L108 246 L118 224 Q95 227 105 199Z'
function wings(c,star,x,y,size,t,direction=0){
  if(star<2||size<=0)return
  const ink=palette(star)
  c.save();c.translate(x,y);c.scale(size,size)
  for(const side of [-1,1]){
    if(direction&&side!==direction)continue
    c.save();c.scale(side,1)
    if(star===3)c.rotate(-.32-.12*Math.sin(t*12))
    for(let i=0;i<6;i++){
      const a=.32+.115*i,h=.12+.31*Math.sin(t*19-i*.72)**2
      if(star===2){
        for(let j=0;j<h/.088;j++){
          c.fillStyle=ink[j>3?1:j>1?0:2]
          c.fillRect(a,-j*.088,.09,.063)
        }
      }else{
        const b=.51-i*.051+h*.37
        c.fillStyle=ink[0];c.fillRect(a,-b-.09,.106,b+.13)
        c.fillStyle=i===5?ink[1]:ink[3];c.fillRect(a,-b,.104,b)
        if(i!==2&&i!==5){c.fillStyle='#2e133e';c.fillRect(a+.076,-b,.075,b*.56)}
      }
    }
    c.restore()
  }
  c.restore()
}

export function relay(t,n){
  if(t<.55||t>=1.19||!n)return null
  const p=(t-.55)/.64*(n+1),i=Math.min(n,Math.floor(p)),u=p-i
  return {i,u,arc:4*u*(1-u)*.37}
}
export function shotArc(t){
  const u=clamp((t-1.47)/.36)
  return {u,arc:4*u*(1-u)*.56,fade:1-smooth((t-1.83)/.065)+smooth((t-2.04)/.12)}
}

// 原话筒和握麦的手一起绕肘抬起。共享角色材质只在本模型绘制时切换。
export function microphone(T,model,image,assets){
  if(!image?.naturalWidth)return
  const star=model.userData.printTier??1,colors=palette(star)
  const print=model.getObjectByName('uv-print'),mat=print.material
  const canvas=document.createElement('canvas')
  canvas.width=320;canvas.height=416
  const c=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=mat.map.colorSpace;map.premultiplyAlpha=true
  map.generateMipmaps=false;map.minFilter=T.LinearFilter;assets.add(map)
  const hand=new Path2D(star>1?micCut:'M69 216 Q76 192 104 189 L119 150 Q137 140 161 161 L142 203 L128 213 Q129 240 111 247 L104 270 L84 266 L91 246 Q70 242 69 216Z')
  const copy=()=>c.drawImage(image,0,0,320,416)
  const rim=model.getObjectByName('acrylic-cut')
  const stagePaint=concertPaint(c,image,star)
  let active=false
  print.onBeforeRender=()=>{
    mat.uniforms.ink.value=active?map:mat.map
    mat.uniformsNeedUpdate=true
  }
  let invitation
  return (t,solo=false,encore=false,triple=false)=>{
    const offering=t!=null&&(encore&&t>0&&t<1.26||triple&&t>.69&&t<1.17)
    if(offering&&!invitation){
      const sheet=document.createElement('canvas')
      sheet.width=640;sheet.height=544
      const draw=encorePaint(sheet.getContext('2d'),image,star)
      const ink=new T.CanvasTexture(sheet)
      ink.colorSpace=T.SRGBColorSpace;ink.generateMipmaps=false;ink.minFilter=T.LinearFilter
      const h=model.userData.height
      const geo=new T.PlaneGeometry(h*640/416,h*544/416)
      const mat=new T.MeshBasicMaterial({map:ink,transparent:true,alphaTest:.1,toneMapped:false,side:T.DoubleSide})
      const layer=new T.Mesh(geo,mat)
      layer.name='encore-mic';layer.position.set(0,.667*h,-.108*h);layer.rotation.x=-.17
      model.add(layer)
      for(const asset of [ink,geo,mat])assets.add(asset)
      invitation={draw,ink,layer}
    }
    if(invitation)invitation.layer.visible=!!offering
    print.visible=!offering
    if(offering){
      active=false
      if(rim)rim.visible=false
      invitation.draw(t,triple)
      invitation.ink.needsUpdate=true
      return
    }
    active=t!=null&&t>0&&t<1.92
    if(rim)rim.visible=!(solo&&active)
    if(solo&&active){
      stagePaint(t)
      map.needsUpdate=true
      return
    }
    if(!active)return
    const lift=smooth(t/.155)*(1-smooth((t-1.63)/.29))
    c.clearRect(0,0,320,416);copy()
    c.fillStyle='#28143e';c.fill(hand)
    c.save()
    const px=star>1?100:68,py=star>1?211:228
    c.translate(px,py-6*lift);c.rotate(-.26*lift)
    c.translate(-px,-py);c.clip(hand);copy();c.restore()
    for(let i=0;i<10;i++){
      const rows=1+Math.round(5*Math.sin(t*17+i*1.2)**2)
      for(let j=0;j<rows;j++){
        c.fillStyle=j<2?colors[0]:j<4?colors[1]:colors[2]
        c.fillRect(star>1?116+i*9+(i>4?14:0):95+i*11+(i>4?8:0),124-6*j,9,5)
      }
    }
    map.needsUpdate=true
  }
}

export function note(c,x,y,size,color,angle){
  c.save();c.translate(x,y);c.scale(size,size);c.rotate(angle)
  c.fillStyle=color;c.strokeStyle='#281045';c.lineWidth=.17;c.lineJoin='round'
  c.beginPath();c.moveTo(.08,.15);c.lineTo(.08,-.91);c.lineTo(.76,-.69)
  c.lineTo(.7,-.34);c.lineTo(.31,-.49);c.lineTo(.31,.24)
  c.bezierCurveTo(.24,.78,-.67,.73,-.54,.29)
  c.quadraticCurveTo(-.43,0,.08,.15);c.stroke();c.fill();c.restore()
}

export function concert(c,t,z,mic,ball,route,head,dir,star=1){
  const colors=palette(star)
  if(!z||!mic||!head||!ball)return
  c.save()
  c.lineCap='round'
  if(t<1.55){
    const k=1-smooth((t-1.25)/.30)
    c.save();c.globalAlpha*=k
    wings(c,star,mic.x,mic.y,z*.52,t)
    for(let i=0;i<3;i++){
      const u=(t*2.3+i/3)%1
      const side=i===1?-1:1
      note(c,mic.x+side*z*(.14+.35*u),mic.y-z*(.06+.53*u),z*.14*Math.sin(Math.PI*u),colors[i],side*.24)
    }
    c.restore()
  }
  for(const [i,p] of route.entries()){
    const age=(t-.55-.64*i/route.length)/.245
    if(!p||age<0||age>=1)continue
    c.save();c.globalAlpha*=1-age
    wings(c,star,p.x,p.y+.18*z,z*(.43+.3*age),t)
    c.strokeStyle=colors[i%4];c.lineWidth=z*.031
    c.beginPath();c.ellipse(p.x,p.y+z*(.22-.47*age),z*(.28+.21*age),z*.117,0,0,tau);c.stroke()
    for(const s of [-1,1])note(c,p.x+s*z*(.23+.19*age),p.y-z*.43*age,z*.112,colors[(i+(s>0?1:2))%4],s*.31)
    c.restore()
  }
  if(t>=1.47&&t<2.04){
    const u=clamp((t-1.47)/.36),fade=1-smooth((t-1.83)/.21)
    const origin=route[0],dx=head.x-origin.x+dir*.19*z
    const dy=head.y-origin.y+z*1.18
    c.save();c.globalAlpha*=fade
    wings(c,star,ball.x,ball.y,.49*z,t)
    for(let j=1;j<=6;j++){
      const v=u-j*.062
      if(v<0)break
      const x=ball.x-dx*(u-v),y=ball.y-dy*(u-v)+z*2.24*(u*(1-u)-v*(1-v))
      note(c,x,y+z*.066*Math.sin(j*1.5),z*(.149-.011*j),colors[j%4],dir*.18)
    }
    c.restore()
    if(t>=1.83){
      const r=(t-1.83)/.21
      c.globalAlpha*=fade
      for(let j=0;j<8;j++){
        const a=tau*j/8
        note(c,head.x+Math.cos(a)*z*(.13+.55*r),head.y+Math.sin(a)*z*(.13+.44*r),z*.144,colors[j%4],a*.25)
      }
    }
  }
  c.restore()
}

// 命中后先让对手后仰，再开口跟读。
export const replyDelay=.26

// 配音按真实命中帧分段。前半段升降调，1 是唯一的爆音命中，1.5 时恢复。
export function pitchTime(time,rise,impact,finish){
  return time<impact?clamp((time-rise)/(impact-rise)):1+.5*clamp((time-impact)/(finish-impact))
}
export const pitchCues=[[.43,'pitchUp'],[.71,'pitchDown'],[1,'pitchPop']]
export function pitchPose(t){
  const beat=(a,b)=>Math.sin(Math.PI*clamp((t-a)/(b-a)))**2
  const high=beat(.43,.71),low=beat(.71,1),hit=beat(1,1.39)
  return {lean:.16*beat(0,.31)-.135*beat(.28,1.21)-.085*beat(1.15,1.5),
    stretch:.115*high-.145*low,tilt:.075*(high-low)+.24*hit}
}

export function bottlePose(q,r){
  const inhale=smooth(q/.2)*(1-smooth((q-.2)/.14))
  const shout=smooth((q-.18)/.18)*(1-smooth((q-.46)/.54))
  const nod=Math.sin(Math.PI*clamp((r-.19)/.81))**2
  return {lean:.155*inhale-.21*shout-.082*nod,lift:0,reach:0,nod}
}

// 高音破场。普攻归一到命中前 q、命中后 rest，回拖时不保留上一帧位置。
export function vocalPose(q,rest){
  const breath=smooth(q/.205)*(1-smooth((q-.205)/.155))
  const push=smooth((q-.20)/.18)*(1-smooth((q-.51+rest)/1.12))
  return {lean:.215*breath-.238*push,lift:.047*breath+.019*push,reach:-.047*breath+.105*push}
}

export function highNote(c,mic,end,q,rest,z,miss,core,star=1){
  const colors=palette(star)
  if(!mic||!end||!(z>0))return
  const travel=clamp((q-.35)/.65)
  const dx=end.x-mic.x,dy=end.y-mic.y
  const angle=Math.atan2(dy,dx),length=Math.hypot(dx,dy)
  c.save();c.lineCap='round';c.lineJoin='round'
  if(q<.63){
    c.save();c.translate(mic.x,mic.y)
    const radius=z*.078*smooth(q/.28)*(1-smooth((q-.38)/.25))
    c.beginPath();c.arc(0,0,radius,0,tau)
    c.shadowColor='#32eaff';c.shadowBlur=radius
    c.fillStyle='#78fcff50';c.fill()
    c.strokeStyle='#edffff';c.lineWidth=z*.019;c.stroke()
    c.restore()
  }
  if(travel>0&&rest<.23){
    c.save();c.translate(mic.x,mic.y);c.rotate(angle)
    const lead=core?Math.hypot(core.x-mic.x,core.y-mic.y):length*travel
    const spread=Math.min(z*.33,length*.24)*smooth(travel/.48)
    const grow=smooth(travel/.24),fade=1-smooth(rest/.23)
    c.globalAlpha*=fade
    for(let i=2;i>=0;i--){
      const x=lead-spread*i*(1-rest*3)
      const r=z*(.24+.23*travel)*grow*(1-.19*i)
      const tint=star>1?colors[i]:['#4befff','#8864ff','#fa63ff'][i]
      c.save();c.translate(x,0)
      if(!i){c.save();c.rotate(-Math.PI/2);wings(c,star,0,0,r*1.46,q);c.restore()}
      if(i<2){
        c.beginPath();c.moveTo(0,-r);c.lineTo(-spread,-.78*r);c.lineTo(-spread,.78*r);c.lineTo(0,r)
        c.fillStyle=tint+'30';c.fill()
      }
      c.beginPath();c.ellipse(0,0,.36*r,r,0,0,tau)
      c.strokeStyle='#311059';c.lineWidth=.065*z*grow;c.stroke()
      c.shadowColor=tint;c.shadowBlur=z*.069;c.strokeStyle=tint;c.lineWidth=z*.047*grow;c.stroke()
      c.shadowBlur=0;c.strokeStyle='#f6ffff';c.lineWidth=z*.013*grow;c.stroke()
      c.restore()
    }
    for(let i=0;i<3;i++){
      const sign=i%2?1:-1
      c.save();c.translate(lead-(i+.49)*spread,sign*z*grow*(.255+.12*Math.sin(8*travel+i)))
      c.rotate(-angle)
      note(c,0,0,z*.161*grow,[colors[1],colors[0],'#ba91ff'][i],sign*.29)
      c.restore()
    }
    c.restore()
  }
  if(q>=1&&!miss){
    c.save();c.translate(end.x,end.y);c.scale(z,z)
    c.globalAlpha*=1-smooth((rest-.44)/.56)
    const radius=.205+.335*(1-(1-rest)**3)
    for(let j=0;j<36;j++){
      c.rotate(tau/36)
      const h=(.044+.148*Math.sin(j*2.8+rest*9)**2)*(1-rest)
      c.beginPath();c.moveTo(radius,0);c.lineTo(radius+h,0)
      c.lineWidth=.035;c.strokeStyle=['#40faff','#9c68ff','#ff67ea','#ebffff'][j%4];c.stroke()
    }
    c.restore()
  }
  c.restore()
}

// 全麦开大。实战、试招和回放共用同一条以秒计的动作时间线。
export function concertPose(t){
  const lift=smooth(t/.24)*(1-smooth((t-.99)/.28))
  const inhale=smooth(t/.345)*(1-smooth((t-.345)/.15))
  const belt=smooth((t-.345)/.15)*(1-smooth((t-.81)/.39))
  return {lean:.29*inhale-.269*belt,lift:.17*lift,grip:smooth((t-.035)/.25)*(1-smooth((t-.96)/.29))}
}

export function concertPaint(c,image,star=1){
  const colors=palette(star)
  const palm=new Path2D(star>1?'M234 219 Q234 191 263 205 L307 199 L309 254 L275 266 L244 254 Z':'M219 219 L232 204 L250 217 L302 208 L310 276 L262 294 L236 278 L226 259 Z')
  const glove=new Path2D(star>1?'M105 199 Q120 171 146 185 Q168 193 149 210 L140 223 Q128 214 116 222 Q100 225 105 199Z':'M79 218 Q84 187 110 192 Q143 196 131 228 L119 246 Q104 233 94 241 Q78 241 79 218Z')
  const copy=()=>c.drawImage(image,0,0,320,416)
  return t=>{
    const {grip}=concertPose(t)
    c.clearRect(0,0,320,416);copy()
    if(grip>0){
      c.save();c.globalCompositeOperation='destination-out';c.fill(palm);c.restore()
      const x=star>1?263-108*grip:252-119*grip,y=star>1?231-15*grip:247-20*grip
      c.save();c.lineCap='round'
      for(const [width,color] of [[52,'#1f1034'],[43,star>1?colors[0]:'#713088'],[29,'#371441'],[17,star>1?colors[1]:'#b647d2']]){
        c.beginPath();c.moveTo(222,240);c.quadraticCurveTo(217,283,x,y)
        c.lineWidth=width;c.strokeStyle=color;c.stroke()
      }
      for(let i=0;i<3;i++){
        c.beginPath();c.moveTo(219-i*7,230+i*6);c.lineTo(231-i*6,249+i*7)
        c.lineWidth=5;c.strokeStyle=i===1?'#55eaff':'#ff92ff';c.stroke()
      }
      c.restore()
      if(grip<.65){
        c.save();c.translate(x,y);c.rotate(-grip*2.65);c.translate(star>1?-263:-252,star>1?-231:-247);c.clip(palm);copy();c.restore()
      }else{
        c.save();c.translate(x,y);c.scale(-1,1);c.rotate(.38);c.translate(star>1?-130:-105,star>1?-202:-217);c.clip(glove);copy();c.restore()
      }
    }
    c.save();c.globalAlpha=grip;c.fillStyle='#100b22'
    c.fillRect(star>1?112:93,88,114,39)
    for(let i=0;i<12;i++){
      const rows=Math.round(1+grip*(2+smooth((t-.18)/.28)*4+Math.sin(43*t+i*1.45)))
      for(let j=0;j<rows;j++){
        c.fillStyle=star>1?colors[Math.min(2,j>>1)]:j<3?'#46ffb8':j<5?'#ffe957':'#ff254d'
        c.fillRect((star>1?112:94)+i*9.4,124-j*5,7.4,4)
      }
    }
    c.restore()
  }
}

function speaker(c,x,y,side,u,beat){
  c.save();c.translate(x,y);c.scale(side*u,u);c.rotate(.08)
  c.fillStyle='#100c30';c.fillRect(-.26,-1.16,.52,1.16)
  c.lineWidth=.027;c.strokeStyle=side<0?'#45faff':'#ff65dd';c.strokeRect(-.25,-1.15,.5,1.15)
  for(const [cy,r] of [[-.86,.141],[-.37,.211]]){
    for(const [k,col] of [[1,'#7159ed'],[.87,'#291456'],[.71,'#5338ae'],[.53,'#180b38'],[.32,'#74efff']]){
      c.beginPath();c.arc(0,cy,r*k*(1+.10*beat),0,tau);c.fillStyle=col;c.fill()
    }
    if(beat>.1){
      c.beginPath();c.arc(0,cy,r*(1+.57*beat),-.95,.95)
      c.lineWidth=.026;c.strokeStyle='#8afaff';c.stroke()
    }
  }
  c.restore()
}

function silence(c,p,u){
  if(u<0||u>=1)return
  c.save();c.translate(p.x,p.y-.68-.37*u);c.globalAlpha*=1-smooth((u-.61)/.39)
  const k=.75+.27*Math.sin(Math.PI*u)
  c.scale(k,k);c.rotate(-.14)
  c.beginPath();c.arc(0,0,.22,0,tau);c.fillStyle='#210f44';c.fill()
  c.lineWidth=.025;c.strokeStyle='#f67bff';c.stroke()
  c.fillStyle='#fff'
  c.beginPath()
  for(const [x,y] of [[-.152,-.05],[-.09,-.05],[0,-.126],[0,.126],[-.09,.05],[-.152,.05]])c.lineTo(x,y)
  c.fill()
  c.beginPath();c.arc(-.04,0,.14,-.72,.72);c.strokeStyle='#fff';c.stroke()
  c.beginPath();c.moveTo(-.145,.15);c.lineTo(.145,-.15);c.lineWidth=.051;c.strokeStyle='#ff335d';c.stroke()
  for(let i=0;i<8;i++){
    c.rotate(tau/8);c.fillStyle=colors[i%3]
    c.fillRect(.24+.35*u,.02,.105*(1-u),.045)
  }
  c.restore()
}

export function mainStage(c,t,z,foot,mic,hits,dim=true,star=1){
  const colors=palette(star)
  if(!(z>0)||t>=1.27)return
  const intensity=smooth(t/.2)*(1-smooth((t-.993)/.277))
  const relative=p=>({x:(p.x-foot.x)/z,y:(p.y-foot.y)/z})
  const beat=Math.sin(35*t)**2
  c.save();c.translate(foot.x,foot.y);c.scale(z,z)
  c.lineJoin=c.lineCap='round'
  if(dim){
    c.fillStyle='rgba(10,4,37,'+.44*intensity+')'
    c.beginPath();c.rect(-60,-60,120,120);c.ellipse(0,-.47,.57,.76,0,0,tau);c.fill('evenodd')
  }
  c.save();c.globalAlpha*=intensity
  for(const side of [-1,1]){
    const x=side*(1.7+.95*Math.sin(t*6))
    c.beginPath();c.moveTo(x,-4);c.lineTo(x+.21,-4);c.lineTo(.55,.07);c.lineTo(-.55,.07)
    c.fillStyle=star>1?colors[side<0?0:1]+'42':side<0?'#40d4ff35':'#ef5aff38';c.fill()
    wings(c,star,side*.862,-.31,.67+.11*beat,t,side)
    speaker(c,side*.862,-.012,side,smooth((t-.15)/.25)*(1-smooth((t-.95)/.26)),beat)
  }
  for(let i=4;i>=0;i--){
    c.beginPath();c.ellipse(0,.018+i*.033,.724,.185,0,0,tau)
    if(i===0){c.fillStyle='#37146777';c.fill()}
    c.lineWidth=.034;c.strokeStyle=['#69faff','#642bf2','#281053','#f971ff','#211343'][i];c.stroke()
  }
  const start=relative(mic)
  if(t<.695){
    const r=.025+.046*smooth(t/.46)
    c.beginPath();c.arc(start.x,start.y,r,0,tau)
    c.strokeStyle='#fff';c.lineWidth=.025;c.shadowColor='#42ffff';c.shadowBlur=9;c.stroke();c.shadowBlur=0
  }
  c.restore()
  const row=hits.map(h=>({...relative(h),at:h.at,drain:h.drain}))
  if(row.length&&t>=.495){
    const last=row.at(-1),dir=last.x<start.x?-1:1
    const route=[{...start,at:.495},...row,{x:last.x+dir*.83,y:last.y,at:last.at+.14}]
    const index=route.findIndex(p=>p.at>t)
    if(index>0){
      const a=route[index-1],b=route[index],u=clamp((t-a.at)/(b.at-a.at))
      const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u
      c.save();c.translate(x,y);c.scale(dir,1)
      c.globalAlpha*=1-smooth((t-last.at)/.14)
      const growth=smooth((t-.495)/.13)
      wings(c,star,0,0,.69*growth,t,1)
      for(let j=0;j<20;j++){
        const d=j/19,h=(.62+.31*Math.sin(j*1.29+t*40)**2)*(1-.77*d)*growth
        c.globalAlpha=(1-.7*d)*(1-smooth((t-last.at)/.14))
        c.fillStyle=colors[Math.floor(j/2)%4]
        const left=-d*1.06*growth
        for(let k=0;k<h*10;k++)for(const s of [-1,1])c.fillRect(left,s*(.035+k*.073),.042,.056)
      }
      c.globalAlpha=1-smooth((t-last.at)/.14)
      c.beginPath();c.ellipse(0,0,.23*growth,.79*growth,0,0,tau)
      c.strokeStyle='#ac60ff';c.lineWidth=.092;c.stroke()
      c.strokeStyle='#a3ffff';c.lineWidth=.033;c.stroke()
      for(let i=0;i<5;i++){
        c.save();c.translate(-growth*(.2+i*.17),growth*((i%2?1:-1)*.46+.13*Math.sin(i+24*t)))
        c.scale(dir,1);note(c,0,0,.185*growth,colors[i%4],Math.sin(15*t+i)*.36);c.restore()
      }
      c.restore()
    }
    for(const p of row)if(p.drain)silence(c,p,(t-p.at)/.33)
  }
  c.restore()
}

// 全麦返场。只移动原稿中握麦的手，麦头与麦柄沿同一条弧线转向看台。
export function encorePaint(c,image,star=1){
  const colors=palette(star)
  const hand=new Path2D(star>1?micCut:'M70 218 Q74 193 103 188 L111 169 Q121 138 150 155 Q167 165 142 203 L137 210 Q140 232 113 246 L105 269 L83 266 L89 246 Q68 242 70 218Z')
  const copy=()=>c.drawImage(image,0,0,320,416)
  return (t,triple=false)=>{
    const u=triple?smooth((t-.69)/.17)*(1-smooth((t-.99)/.18)):
      smooth((t-.035)/.275)*(1-smooth((t-.64)/.29))
    c.resetTransform();c.clearRect(0,0,640,c.canvas.height);c.translate(160,c.canvas.height-416);copy()
    if(u>0){
      // 沿面罩中线镜像衣领、胸口和肩甲，覆盖抬起前的握麦位置。
      c.save();c.clip(hand)
      c.fillStyle='#25152e';c.fillRect(64,144,105,132)
      c.translate(star>1?335:299,0);c.scale(-1,1);copy()
      // 正中只能取面罩内侧的暗纹，避免镜像留下半个麦头。
      if(star>1){c.fillStyle='#140d19';c.fillRect(163,146,54,28)}
      else c.drawImage(image,164,153,13,35,136,153,28,35)
      c.restore()
      const ox=star>1?130:105,oy=star>1?202:218
      const x=ox-(triple?108:139)*u,y=oy-(triple?185:121)*u+26*Math.sin(Math.PI*u)
      c.lineCap='round'
      for(const [w,col] of [[66,'#190c2c'],[55,star>1?colors[1]:'#8c41c7'],[47,'#301451'],[29,star>1?colors[0]:'#561c86']]){
        c.beginPath();c.moveTo(star>1?93:69,star>1?208:219);c.quadraticCurveTo(35-30*u,245-68*u,x,y)
        c.strokeStyle=col;c.lineWidth=w;c.stroke()
      }
      c.save();c.translate(x,y)
      c.rotate((triple?-1.99:-2.47)*u)
      if(u>.4){
        c.globalAlpha=smooth((u-.4)/.35)
        for(const d of [72,87]){
          c.beginPath();c.moveTo(-d+9,-22);c.lineTo(-d-6,21)
          c.strokeStyle='#140e32';c.lineWidth=14;c.stroke()
          c.strokeStyle=d===72?'#ff76ec':'#78e7ff';c.lineWidth=7;c.stroke()
        }
        c.globalAlpha=1
      }
      for(const [w,col] of [[44,'#160b2b'],[34,'#872ac8'],[12,'#6deaff']]){
        c.beginPath();c.moveTo(-34,-12);c.lineTo(-37,13);c.strokeStyle=col;c.lineWidth=w;c.stroke()
      }
      c.restore()
      c.save();c.translate(x,y);c.rotate((triple?-.78:-1.37)*u)
      c.translate(-ox,-oy);c.clip(hand);copy();c.restore()
    }
    const pulse=smooth((t-.11)/.19)*(1-smooth((t-.8)/.28))
    c.globalAlpha=pulse
    for(let j=0;j<10;j++){
      const rows=2+Math.round(4*Math.sin(t*29+j*1.36)**2)
      for(let k=0;k<rows;k++){
        c.fillStyle=colors[(k+Math.floor(t*9))%4];c.fillRect(star>1?116+j*9+(j>4?14:0):95+j*11+(j>4?8:0),124-k*6,9,5)
      }
    }
    c.globalAlpha=1
  }
}

function vinyl(c,z,t,p,dir){
  const u=clamp((t-.79)/.48),fade=smooth(u/.18)*(1-smooth((u-.73)/.27))
  if(!fade)return
  c.save();c.translate(p.x,p.y);c.scale(z,z);c.globalAlpha*=fade
  for(let i=0;i<3;i++){
    const k=(u*2.2+i*.26)%1
    c.beginPath();c.moveTo(-dir*.21,-.17-i*.106)
    c.lineTo(-dir*(.47+.53*k),-.17-i*.106+.034*k)
    c.strokeStyle=colors[i];c.lineWidth=.056*(1-k);c.stroke()
  }
  c.scale(1,.34);c.rotate(t*18*dir)
  c.beginPath();c.arc(0,0,.535,0,tau);c.fillStyle='#171126';c.fill()
  for(const r of [.26,.346,.43,.51]){
    c.beginPath();c.arc(0,0,r,0,tau)
    c.strokeStyle=r===.51?'#71ffff':'#72489c';c.lineWidth=r===.51?.05:.018;c.stroke()
  }
  for(let i=0;i<3;i++){
    c.rotate(tau/3);c.beginPath();c.arc(0,0,.392,-.25,.22)
    c.strokeStyle=colors[i];c.lineWidth=.18;c.stroke()
  }
  c.beginPath();c.arc(0,0,.19,0,tau);c.fillStyle='#fa59cc';c.fill()
  c.beginPath();c.arc(0,0,.059,0,tau);c.fillStyle='#fff';c.fill()
  c.restore()
}

export function encoreScene(c,t,z,width,stand,head,team,dir,star=1){
  const colors=palette(star)
  if(!head||!(z>0)||t>=1.27)return
  const cheer=smooth((t-.09)/.19)*(1-smooth((t-.8)/.36))
  c.save();c.lineJoin=c.lineCap='round'
  c.save();c.globalAlpha*=cheer
  const count=Math.max(18,Math.min(68,Math.round(width/(z*.195))))
  for(let row=0;row<2;row++)for(let i=0;i<count;i++){
    const x=(i+.28+row*.5)*width/count
    const y=stand+z*(row*.135+.044*Math.cos(i*9))
    const a=.62*Math.sin(t*16+i*.27+row*.7)
    const len=z*(.139+.116*Math.sin(i*71+row)**2)
    c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.sin(a)*len,y-Math.cos(a)*len)
    c.lineWidth=.069*z;c.strokeStyle='#160e3b';c.stroke()
    c.lineWidth=.043*z;c.strokeStyle=colors[(i*3+row)%4];c.stroke()
    c.lineWidth=.013*z;c.strokeStyle='#fff';c.stroke()
  }
  c.restore()
  const shout=smooth((t-.175)/.105)*(1-smooth((t-.465)/.16))
  if(shout){
    c.save();c.translate(head.x+.36*z,head.y-.54*z);c.rotate(-.112);c.scale(z*shout/100,z*shout/100)
    c.beginPath()
    for(const [x,y] of [[-85,-27],[94,-27],[83,23],[-35,23],[-55,40],[-51,23],[-94,23]])c.lineTo(x,y)
    c.closePath();c.fillStyle='#ffff68';c.fill();c.strokeStyle='#211039';c.lineWidth=6;c.stroke()
    c.fillStyle='#28113d';c.font='1000 34px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle'
    c.fillText('一起来！',4,-1);c.restore()
  }
  for(const [i,member] of team.entries()){
    const {center,feet}=member
    for(let j=0;j<3;j++){
      const u=clamp((t-.325-j*.049)/(.465-j*.049))
      if(u===0||u===1)continue
      const x0=width*(.08+.84*(((i+1)*.618+j*.319)%1))
      const bend=z*(j-1)*.62
      const point=k=>[x0+(center.x-x0)*k+bend*Math.sin(k*Math.PI),
        stand+(center.y-stand)*k*k+.23*z*Math.sin(k*Math.PI)]
      c.save();c.globalAlpha*=smooth(u/.12)
      const color=colors[(i+j)%4]
      c.beginPath()
      for(let l=6;l>=0;l--)c.lineTo(...point(Math.max(0,u-.023*l)))
      c.strokeStyle=color+'99';c.lineWidth=.037*z;c.stroke()
      const [x,y]=point(u)
      note(c,x,y,.205*z,color,.37*Math.sin(t*21+i+j))
      c.restore()
    }
    if(t>=.79&&t<1.02){
      const age=(t-.79)/.23
      c.save();c.globalAlpha*=1-age
      c.beginPath();c.arc(center.x,center.y,(.12+age*.52)*z,0,tau)
      c.strokeStyle=colors[i%4];c.lineWidth=z*.052;c.stroke();c.restore()
    }
    const pulse=smooth((t-.67)/.15)*(1-smooth((t-.94)/.24))
    wings(c,star,feet.x,feet.y,z*.69*pulse,t)
    vinyl(c,z,t,feet,dir)
  }
  c.restore()
}

// 一键三连只读真实命中记录。有人提前退场时，下一轮不为其补画命中。
export function tripleBeats(events,lead){
  let round=0
  const hits=events.map(e=>{
    if(e.type!=='wave')return null
    if(e.source!==lead)round=1
    else if(round===1)round=2
    return {round,to:e.to}
  })
  for(let i=0;i<3;i++){
    const line=hits.filter(h=>h?.round===i)
    line.forEach((h,j)=>h.at=[.31,.62,.962][i]+(i===2?.015:.123)*j/Math.max(1,line.length-1))
  }
  return hits
}

function iconStar(c,r){
  c.beginPath()
  for(let i=0;i<10;i++){
    const a=tau*i/10-Math.PI/2,d=i%2?r*.53:r
    c.lineTo(d*Math.cos(a),d*Math.sin(a))
  }
  c.closePath()
}

function tripleIcon(c,i,x,y,r,roll=0){
  c.save();c.translate(x,y);c.scale(r,r)
  c.strokeStyle='#230f3c';c.lineWidth=.126
  if(i===0){
    c.rotate(-.14)
    c.beginPath()
    c.moveTo(-.42,-.22);c.quadraticCurveTo(.01,-.57,.01,-.96)
    c.bezierCurveTo(.44,-1.18,.55,-.62,.39,-.32)
    c.lineTo(.79,-.32);c.quadraticCurveTo(1.03,-.29,.94,0)
    c.lineTo(.74,.68);c.quadraticCurveTo(.68,.91,.38,.87)
    c.lineTo(-.42,.8);c.closePath();c.fillStyle='#38baff';c.fill();c.stroke()
    c.fillStyle='#2855ff';c.fillRect(-.93,-.24,.48,1.12);c.strokeRect(-.93,-.24,.48,1.12)
    c.fillStyle='#fff';c.beginPath();c.arc(-.69,.61,.088,0,tau);c.fill()
    c.beginPath();c.moveTo(-.19,-.16);c.lineTo(.13,-.45);c.lineTo(.16,-.76)
    c.lineWidth=.096;c.strokeStyle='#c7ffff';c.stroke()
  }else if(i===1){
    c.scale(.26+.74*Math.abs(Math.cos(roll)),1)
    for(const [dx,dy,radius,col] of [[.10,.063,.93,'#c3700a'],[0,0,.91,'#ffca21'],[0,0,.675,'#fb9413']]){
      c.beginPath();c.arc(dx,dy,radius,0,tau);c.fillStyle=col;c.fill();c.stroke()
      c.strokeStyle=dy?'#28103a':'#fff68c';c.lineWidth=.088
    }
    c.rotate(roll)
    c.beginPath();c.moveTo(-.35,-.34);c.lineTo(0,-.51);c.lineTo(.35,-.34)
    c.lineTo(.35,.32);c.lineTo(0,.49);c.lineTo(-.35,.32);c.closePath()
    c.fillStyle='#ffec59';c.fill();c.stroke()
    c.fillStyle='#d87500';c.fillRect(-.14,-.14,.28,.28)
  }else{
    c.rotate(roll);iconStar(c,1.03);c.fillStyle='#ff48a7';c.fill();c.stroke()
    iconStar(c,.77);c.strokeStyle='#ffcbea';c.lineWidth=.085;c.stroke()
    iconStar(c,.39);c.fillStyle='#fff4ab';c.fill()
  }
  c.restore()
}

export function tripleScene(c,t,z,width,mic,finger,hits,dir,star=1){
  const colors=palette(star)
  if(!(z>0)||t>=1.27)return
  c.save();c.lineJoin=c.lineCap='round';c.scale(z,z)
  const start={x:mic.x/z,y:mic.y/z},hand={x:finger.x/z,y:finger.y/z}
  const row=hits.map(p=>({...p,x:p.x/z,y:p.y/z}))
  const end=1-smooth((t-1.185)/.085)
  c.globalAlpha*=end
  function spark(x,y,r,color){
    c.save();c.translate(x,y);c.scale(r,r)
    c.beginPath()
    for(let j=0;j<8;j++){
      const a=tau*j/8,d=j%2?.25:1
      c.lineTo(d*Math.cos(a),d*Math.sin(a))
    }
    c.closePath();c.fillStyle=color;c.fill();c.restore()
  }
  function chat(text,x,y,tint){
    c.save();c.translate(x,y);c.scale(.01,.01)
    c.font='1000 29px "Microsoft YaHei",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.strokeStyle='#230d39';c.lineWidth=8;c.strokeText(text,0,0)
    c.fillStyle=tint;c.fillText(text,0,0);c.restore()
  }
  const mid=(start.x+hand.x)/2
  const top=Math.max(1.24,Math.min(start.y,hand.y)-1.13)
  if(t<.27){
    const u=clamp((t-.025)/.245)
    for(let j=0;j<7;j++){
      const a=tau*j/7
      spark(hand.x+.59*u*Math.cos(a),hand.y+.59*u*Math.sin(a),.088*Math.sin(Math.PI*u),colors[j%4])
    }
    spark(hand.x,hand.y,.32*Math.sin(Math.PI*u),'#fffc79')
  }
  if(t>.065){
    const done=t>.995
    const lines=done?['三连了！','三连了！','三连了！']:['开播啦！','来了来了','求三连！']
    const span=width/z
    for(let i=0;i<3;i++){
      const x=span*(.36+i*.286)-t*1.48
      chat(lines[i],x,top-.55+.25*(i%2),colors[i])
    }
  }
  for(let i=0;i<3;i++){
    const group=row.filter(h=>h.round===i)
    if(!group.length)continue
    const first=group[0],last=group.at(-1)
    const age=t-last.at
    if(i<2&&t>first.at-.135&&age<.086){
      const from=i?hand:start
      const route=[{...from,at:first.at-.135},...group,{x:last.x+.52*dir,y:last.y,at:last.at+.086}]
      const next=route.findIndex(p=>p.at>t),a=route[next-1],b=route[next]
      if(a&&b){
        const u=clamp((t-a.at)/(b.at-a.at)),k=smooth((t-first.at+.135)/.085)*(1-smooth(age/.086))
        const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u-(next===1?.38:.085)*Math.sin(Math.PI*u)
        for(let j=-1;j<=1;j++){
          c.beginPath();c.moveTo(x,y+j*.14);c.lineTo(x-dir*(j?.74:1.2)*k,y+j*.14)
          c.strokeStyle=i?'#ffe449af':'#5cecffc9';c.lineWidth=.058*k;c.stroke()
        }
        wings(c,star,x,y,.65*k,t)
        tripleIcon(c,i,x,y,.49*k,i?(t-.485)*32:0)
      }
    }
    if(i===2&&t>.755&&age<.075){
      const u=clamp((t-.755)/.207),fall=u*u
      const center=(first.x+last.x)/2
      spark(start.x-.41,start.y-.53,.137*Math.sin(Math.PI*u),'#fff594')
      tripleIcon(c,2,center,first.y-2.06*(1-fall),.77*smooth(u*3)*(1-smooth(age/.075)),1.25*(1-u))
    }
    for(const h of group){
      const u=(t-h.at)/(i===2?.276:.16)
      if(u<0||u>=1)continue
      c.save();c.globalAlpha*=1-u*u
      wings(c,star,h.x,h.y,(i===2?1.12:.66)*(.6+u),t)
      if(i===2){
        c.beginPath();c.moveTo(h.x,h.y);c.lineTo(h.x,h.y-1.25*(1-u))
        c.lineWidth=.1*(1-u);c.strokeStyle='#ff83e3';c.stroke()
      }
      for(let j=0;j<(i===2?12:6);j++){
        const a=j*tau/(i===2?12:6)+.29
        const d=.19+(i===2?1.14:.49)*u
        spark(h.x+Math.cos(a)*d,h.y+Math.sin(a)*d,(i===2?.143:.095)*(1-.59*u),j%2?'#fff4a2':['#55faff','#ffc124','#ff68e7'][i])
      }
      c.restore()
    }
  }
  if(t>.975){
    const u=smooth((t-.975)/.085)
    for(let i=0;i<3;i++)if(row.some(h=>h.round===i)){
      const x=mid+(i-1)*.63
      c.beginPath();c.arc(x,top+.23,.323*u,0,tau);c.fillStyle='#271645';c.fill()
      c.strokeStyle=colors[i];c.lineWidth=.033;c.stroke()
      wings(c,star,x,top+.23,.45*u,t)
      tripleIcon(c,i,x,top+.23,.237*u)
    }
  }
  c.restore()
}
