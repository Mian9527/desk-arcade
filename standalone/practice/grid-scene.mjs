const ramp=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)))
const smooth=x=>x*x*(3-2*x)
const tau=Math.PI*2

// 救场的断电事件由对手指向队长，回能事件方向相反。记录里的 n 已扣除溢出。
export function gridEvents(fx,uid,units){
  const out=[],incoming=[]
  for(const e of fx){
    if(e.type==='bolt'&&e.target===uid&&e.text==='断电')out.push({uid:e.source,pos:e.from})
    if(e.type==='energy'&&e.source===uid&&e.n>0)
      incoming.push({uid:e.target,pos:e.to,mp:units.find(u=>u.uid===e.target)?.mp??e.n})
  }
  return {out,incoming,owner:units.find(u=>u.uid===uid)?.id===38}
}
export function gridTime(a,t){
  return t<a.impact ? .57*ramp(t,a.start,a.impact) : .57+.43*ramp(t,a.impact,a.finish)
}
export const gridSpread=t=>smooth(ramp(t,.02,.25))*(1-smooth(ramp(t,.78,.99)))

// 按 627 像素原稿拆出两只手臂，绕肩关节展开。电瓶、躯干和鞋底留在原位。
export function gridPrint(image){
  const layer=()=>{
    const sheet=document.createElement('canvas')
    sheet.width=sheet.height=627
    return sheet.getContext('2d')
  }
  const body=layer(),frame=layer()
  body.drawImage(image,0,0)
  const arms=[
    [222,307,.67,'M121 367 Q134 331 170 313 Q199 271 252 302 L277 343 Q318 401 271 436 L216 469 Q162 482 130 438 Q104 410 121 367Z'],
    [420,343,-.72,'M404 346 Q430 330 451 339 Q473 294 520 324 Q560 361 529 397 Q490 428 434 417 Q397 413 394 390Z']
  ].map(([x,y,angle,d])=>{
    const arm=layer(),cut=new Path2D(d)
    arm.clip(cut);arm.drawImage(image,0,0)
    body.save();body.globalCompositeOperation='destination-out'
    body.fill(cut);body.lineWidth=3;body.stroke(cut);body.restore()
    return {x,y,angle,sheet:arm.canvas}
  })
  return {canvas:frame.canvas,paint(t){
    const spread=gridSpread(t)
    frame.clearRect(0,0,627,627)
    if(!spread){frame.drawImage(image,0,0);return}
    frame.drawImage(body.canvas,0,0)
    for(const {x,y,angle,sheet} of arms){
      frame.save();frame.translate(x,y)
      frame.fillStyle='#201733';frame.strokeStyle='#ffbf38';frame.lineWidth=8
      frame.beginPath();frame.ellipse(0,34,x<300?67:37,x<300?73:34,0,0,tau)
      frame.fill();frame.stroke()
      frame.rotate(angle*spread);frame.drawImage(sheet,-x,-y);frame.restore()
    }
  }}
}

export function gridScene(c,t,z,hub,foot,grid,locate){
  if(t<=0||t>=1||!hub||!foot||!z)return
  const gold='#ffca32',green='#47ffab',blue='#46dfff'
  c.save()
  c.globalAlpha*=ramp(t,0,.11)*(1-ramp(t,.94,1))
  c.lineJoin=c.lineCap='round'
  function line(points,col,w){
    c.beginPath();c.moveTo(...points[0])
    for(const p of points.slice(1))c.lineTo(...p)
    c.strokeStyle=col;c.lineWidth=w*z;c.stroke()
  }
  function glow(x,y,r,col){
    for(const [size,color] of [[1,col+'38'],[.64,col+'97'],[.27,'#fff']]){
      c.fillStyle=color;c.beginPath();c.arc(x,y,r*z*size,0,tau);c.fill()
    }
  }
  function stream(a,b,u,col,index){
    if(u<=0||u>=1)return
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1
    const tip=ramp(u,0,.78),tail=ramp(u,.34,1)
    const path=[]
    for(let j=0;j<=14;j++){
      const q=tail+(tip-tail)*j/14
      const d=z*Math.sin(q*Math.PI)*((index%2?1:-1)*.24+.061*Math.sin(q*38+index+t*20))
      path.push([a.x+dx*q-d*dy/length,a.y+dy*q+d*dx/length])
    }
    line(path,col+'55',.089);line(path,col,.044);line(path,'#fff',.012)
    glow(...path.at(-1),.116,col)
  }
  const wave=ramp(t,.56,.91)
  if(wave>0&&wave<1){
    c.save();c.globalAlpha*=1-wave
    for(const k of [.78,1]){
      const r=z*(.12+2.55*smooth(wave))*k
      c.beginPath();c.ellipse(foot.x,foot.y,r,r*.45,0,0,tau)
      c.lineWidth=.045*z;c.strokeStyle=green;c.stroke()
    }
    c.restore()
  }
  grid.out.forEach((unit,i)=>{
    const p=locate(unit)
    if(!p)return
    const power=ramp(t,.1,.19)*(1-ramp(t,.48,.58))
    if(power>0){
      c.save();c.translate(p.x,p.y);c.scale(power,power)
      c.fillStyle='#28172e';c.strokeStyle='#ff7775';c.lineWidth=.025*z
      c.beginPath();c.arc(0,0,.169*z,0,tau);c.fill();c.stroke()
      line([[.032*z,-.116*z],[-.052*z,0],[.04*z,0],[-.026*z,.112*z]],gold,.041)
      line([[-.12*z,-.13*z],[.12*z,.13*z]],'#ff6464',.043)
      c.restore()
    }
    stream(p,hub,ramp(t,.21,.57),gold,i)
  })
  const charge=gridSpread(t)*(.16+.14*ramp(t,.3,.57))*(1-ramp(t,.58,.78))
  glow(hub.x,hub.y,charge,t<.39?blue:gold)
  grid.incoming.forEach((unit,i)=>{
    const p=locate(unit)
    if(!p)return
    const start=.57+.13*i/Math.max(1,grid.incoming.length-1)
    stream(hub,p,ramp(t,start,start+.2),green,i)
    const pop=smooth(ramp(t,start+.15,start+.21))
    if(!pop)return
    c.save();c.translate(p.x,p.y);c.scale(z*pop,z*pop)
    c.fillStyle='#06352e';c.fillRect(-.225,-.119,.45,.238)
    c.strokeStyle=green;c.lineWidth=.024;c.strokeRect(-.225,-.119,.45,.238)
    c.fillStyle=green;c.fillRect(.225,-.05,.047,.1)
    for(let j=0;j<3;j++)c.fillRect(-.193+j*.134,-.084,.118*ramp(unit.mp,j*100/3,(j+1)*100/3),.168)
    c.fillStyle='white';c.beginPath();c.moveTo(.067,-.185);c.lineTo(-.09,.017)
    c.lineTo(-.01,.017);c.lineTo(-.052,.185);c.lineTo(.091,-.022);c.lineTo(.017,-.022);c.fill()
    c.restore()
  })
  c.restore()
}
