const ramp=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
const smooth=t=>t*t*(3-2*t)
const pulse=(t,a,b)=>t<=a||t>=b?0:Math.sin(Math.PI*ramp(t,a,b))

// 分身可当拍走位。出生格、斩击和搭档都取本次事件，不取拍末站位。
export function shadowPair(events,cat,editor){
  return [cat,editor].map((uid,j)=>{
    const born=events.findIndex(e=>e.type==='egg'&&e.source===uid&&e.text==='分身')
    const strike=events.findIndex(e=>e.type==='slash'&&e.source===uid)
    return {uid,flank:j?1:-1,born,strike,copy:events[born],hit:events[strike]}
  })
}

export function shadowPose(role,time,action){
  const {start=0,finish=1,at}=action||{}
  const t=ramp(time,start,finish),cat=role.flank<0
  const when=(i,fallback)=>at&&i>=0?ramp(at[i],start,finish):fallback
  const birth=when(role.born,cat?.655:.737),contact=when(role.strike,cat?.69:.778)
  const q=ramp(t,cat?.34:.32,contact),r=ramp(t,contact,1)
  const rush=role.hit?smooth(q)*(1-smooth(ramp(r,.19,.94))):0
  const lift=(cat?.14:.88)*(pulse(q,0,1)+.65*pulse(r,.19,.94))
  const carve=cat?0:pulse(t,.04,.38)
  const arc=cat&&role.hit?.54*Math.sin(Math.PI*rush):0
  return {t,birth,contact,rush,lift,arc,carve,lean:.24*carve-role.flank*.21*rush,
    turn:carve*.48-role.flank*.39*rush,split:smooth(ramp(t,.34,birth-.04)),
    rise:smooth(ramp(t,.49,birth)),cut:role.hit?ramp(t,contact-.062,contact)+r*1.8:0}
}

const silhouettes=new WeakMap()
export function shadowPrint(image){
  if(!image||image.data||!image.width||typeof document==='undefined')return
  if(silhouettes.has(image))return silhouettes.get(image)
  const sheet=document.createElement('canvas')
  sheet.width=160;sheet.height=212
  const g=sheet.getContext('2d')
  g.drawImage(image,0,0,160,212)
  g.globalCompositeOperation='source-in'
  const fill=g.createLinearGradient(0,0,0,212)
  fill.addColorStop(0,'#10092b');fill.addColorStop(.72,'#522593');fill.addColorStop(1,'#d1adff')
  g.fillStyle=fill;g.fillRect(0,0,160,212)
  silhouettes.set(image,sheet)
  return sheet
}

export function shadowScene(c,role,p,home,spawn,enemy,hand,z,dir,image){
  const cat=role.flank<0,color=cat?'#55efec':'#c28aff'
  c.save()
  c.lineCap='round'
  const line=(x,y,u,v,w,tint)=>{
    c.strokeStyle=tint;c.lineWidth=w*z
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  if(spawn&&p.t>.1&&p.t<p.birth){
    const x=home.x+(spawn.x-home.x)*p.split,y=home.y+(spawn.y-home.y)*p.split
    const h=z*(.09+.87*p.rise),sheet=shadowPrint(image)
    c.save()
    c.globalAlpha*=ramp(p.t,.1,.24)
    c.shadowColor=color;c.shadowBlur=.045*z
    c.fillStyle='#291648'
    c.beginPath();c.ellipse(x,y,.33*z,.087*z,0,0,Math.PI*2);c.fill()
    if(sheet)c.drawImage(sheet,x-.37*z,y-h,.74*z,h)
    line(x-.29*z,y,x+.29*z,y,.029,color)
    c.restore()
  }
  if(p.carve>0&&hand){
    const d=p.carve*z*.14
    line(hand.x-d,hand.y,hand.x+d,hand.y,.026,'white')
    line(hand.x,hand.y-d,hand.x,hand.y+d,.026,color)
    c.beginPath();c.moveTo(hand.x,hand.y)
    c.quadraticCurveTo(hand.x+dir*.55*z,home.y,home.x-dir*.39*z,home.y)
    c.lineWidth=.043*z*p.carve;c.strokeStyle=color;c.stroke()
  }
  if(enemy&&p.cut>0&&p.cut<2){
    const u=Math.min(p.cut,1),tail=Math.max(0,p.cut-1)
    c.globalAlpha*=1-tail
    for(const offset of cat?[-.085,0,.085]:[0]){
      const x=enemy.x+dir*role.flank*.47*z,y=enemy.y+z*(offset-.31)
      const dx=-dir*role.flank*.94*z,dy=.62*z
      for(const [w,tint] of [[cat?.05:.09,color],[cat?.018:.032,'#fffaff']])
        line(x+dx*tail,y+dy*tail,x+dx*u,y+dy*u,w,tint)
    }
  }
  c.restore()
}

export function bindShadows(main,units,stand,points,src){
  const roles=shadowPair(main.events,main.source,main.partnerUid)
  const dir=main.side?-1:1
  const actors=roles.map((role,i)=>{
    const pos=i?main.partner:main.origin,body=stand(pos)?.querySelector('.face')
    const finalPos=role.copy&&(units.find(u=>u.uid===role.copy.target)?.pos??role.copy.to)
    const end=points[finalPos],clone=role.copy&&stand(finalPos)
    const image=new Image()
    image.src=src(i?23:37)
    return {role,body,clone,end,image,home:points[pos]}
  })
  points[main.origin].shadows=actors
  return t=>{
    for(const {role,body,clone,home,end} of actors){
      const p=shadowPose(role,t)
      if(clone){
        clone.style.visibility=t<p.birth?'hidden':''
        const from=points[role.copy.to],k=1-smooth(ramp(t,p.birth,.96))
        if(from!==end)clone.style.translate=k?(from.x-end.x)*k+'px '+(from.y-end.y)*k+'px':''
      }
      if(!body)continue
      body.style.rotate=t>=1?'':dir*p.lean+'rad'
      if(!role.hit)continue
      const enemy=points[role.hit.to],z=home.printSize||home.h
      const x=(enemy.x-home.x+role.flank*dir*.73*z)*p.rush
      const y=(enemy.y-home.y)*p.rush+(p.arc-p.lift)*z*.57
      body.style.translate=t>=1?'':x+'px '+y+'px'
    }
  }
}
