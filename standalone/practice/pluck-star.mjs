const tau=Math.PI*2
function ease(x){
  const t=Math.max(0,Math.min(1,x))
  return t*t*(3-2*t)
}

// 以原画左拳为基准，另一侧只镜像手套和袖口的局部坐标。
const release=.6
function arm(q){
  const lift=ease((q-.04)/.26),pull=ease((q-.3)/.16),cast=ease((q-.48)/.12)
  const hold=1-ease((q-.65)/.34)
  return {x:100+(-26*lift+34*pull-73*cast)*hold,
    y:273+(-111*lift+77*pull-35*cast)*hold,
    turn:(1.62*lift-.46*pull+1.32*cast)*hold}
}

export function pluckPrint(c,image,q,dir){
  c.save()
  c.clearRect(0,0,c.canvas.width,c.canvas.height)
  c.scale(c.canvas.width/394,c.canvas.height/432)
  c.drawImage(image,0,0,394,432)
  if(dir>0){c.translate(394,0);c.scale(-1,1)}
  if(q>.04&&q<.99){
    const {x,y,turn}=arm(q)
    const glove=new Path2D('M71 263 Q75 242 91 245 Q111 240 128 264 Q136 286 110 300 Q82 308 70 280 Z')
    c.fillStyle='#301339';c.fill(glove)
    c.lineCap='round'
    c.beginPath();c.moveTo(93,269);c.quadraticCurveTo(67,259,x,y)
    for(const [width,color] of [[52,'#160922'],[43,'#903cb2'],[36,'#561770'],[25,'#370f52']]){
      c.lineWidth=width;c.strokeStyle=color;c.stroke()
    }
    c.save()
    c.translate(x,y);c.rotate(Math.atan2(y-259,x-67))
    c.beginPath();c.moveTo(-21,-19);c.quadraticCurveTo(-14,0,-21,19)
    c.lineWidth=8;c.strokeStyle='#a7530c';c.stroke()
    c.lineWidth=4;c.strokeStyle='#ffdb63';c.stroke()
    c.restore()
    c.translate(x,y);c.rotate(-turn);c.translate(-100,-273)
    c.clip(glove)
    if(dir>0){c.translate(394,0);c.scale(-1,1)}
    c.drawImage(image,0,0,394,432)
  }
  c.restore()
}

function glow(c,x,y,r,colors){
  if(r<=0)return
  const g=c.createRadialGradient(x,y,0,x,y,r)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}

function ring(c,x,y,rx,ry,angle,color,width,start=0,length=tau){
  c.beginPath();c.ellipse(x,y,rx,ry,angle,start,start+length)
  c.lineWidth=width;c.strokeStyle=color;c.stroke()
}

function spark(c,x,y,w,h,color){
  c.beginPath()
  for(let i=0;i<8;i++){
    const a=i*tau/8,k=i%2?.15:1
    c.lineTo(x+w*k*Math.cos(a),y+h*k*Math.sin(a))
  }
  c.closePath();c.fillStyle=color;c.fill()
}

// 星盘内沿留空，金色刻度在兜帽外旋转。所有星尘由帧进度推算。
function dial(c,at,z,q,dir){
  const show=ease(q/.18)*(1-ease((q-.48)/.25))
  if(!show)return
  const {x,y}=at(0,.55),r=z*(.29+.18*show),spin=dir*(q+q*q*5)
  c.save();c.globalAlpha*=show
  glow(c,x,y,r*1.33,['#260d5600','#260d5600','#33126936','#240b6799','#9645ff44','#4028eb00'])
  ring(c,x,y,r,r,0,'#7c3cff99',z*.036)
  ring(c,x,y,r,r,0,'#ffdc89',z*.008)
  ring(c,x,y,r*1.11,r*1.11,0,'#c38affaa',z*.006)
  for(let i=0;i<48;i++){
    const a=spin+i*tau/48,u=Math.cos(a),v=Math.sin(a)
    const long=i%4===0
    c.beginPath();c.moveTo(x+u*r*1.02,y+v*r*1.02)
    c.lineTo(x+u*r*(long?1.16:1.06),y+v*r*(long?1.16:1.06))
    c.strokeStyle=long?'#fff3ad':'#dfbaff';c.lineWidth=z*(long?.012:.006);c.stroke()
    if(i%8===0)spark(c,x+u*r*1.11,y+v*r*1.11,z*.052,z*.073,'#fff5af')
  }
  for(let i=0;i<3;i++){
    const a=-spin+i*tau/3
    ring(c,x,y,r*.92,r*.92,0,'#94ecff',z*.01,a,1.36)
    const px=x+r*.92*Math.cos(a),py=y+r*.92*Math.sin(a)
    glow(c,px,py,z*.105,['#fff','#75ffffaf','#5c38ff00'])
    spark(c,px,py,z*.055,z*.077,'#fff')
  }
  c.restore()
}

// 把两条轨道拆成前后半环，中间夹住深色星核。
function nucleus(c,x,y,r,phase){
  if(r<=0)return
  c.save();c.translate(x,y)
  const angle=-.46+.24*Math.sin(phase)
  glow(c,0,0,r*2.55,['#fff','#65cfffdd','#803aff78','#812bff00'])
  for(const front of [false,true]){
    const a=front?0:Math.PI
    ring(c,0,0,r*1.62,r*.4,angle,'#ffb641',r*.12,a,Math.PI)
    ring(c,0,0,r*1.62,r*.4,angle,'#fff4b6',r*.048,a,Math.PI)
    ring(c,0,0,r*1.32,r*.42,-angle*1.7,'#7cfbff',r*.064,a,Math.PI)
    if(front)break
    glow(c,0,0,r*1.1,['#fff','#89faff','#4236b8','#170947','#172572','#60deff00'])
    ring(c,0,0,r*.94,r*.94,0,'#e3ffff',r*.056)
  }
  c.rotate(phase*.36)
  spark(c,0,0,r*1.23,r*1.38,'#81fdff')
  spark(c,0,0,r*.97,r*1.16,'#fff')
  c.rotate(Math.PI/4);spark(c,0,0,r*.68,r*.68,'#fff8b8')
  c.restore()
}

function fracture(c,end,z,rest){
  const {x,y}=end,d=1-(1-rest)**3
  const r=z*(.17+.48*d),a=-.43
  c.save();c.globalAlpha*=1-ease((rest-.27)/.73)
  c.translate(x,y);c.rotate(a)
  c.save();c.scale(1,.41)
  glow(c,0,0,r*1.44,['#eaffff','#7326fa','#100638','#21105a','#8f49ffaf','#701fff00'])
  c.restore()
  for(let i=0;i<36;i++){
    const t=i*2.4+rest*.37,k=r*Math.sqrt((i+.5)/36)
    const s=z*(i%4?.009:.022)
    spark(c,k*Math.cos(t),k*.41*Math.sin(t),s,1.5*s,i%3?'#a3efff':'#ffd989')
  }
  ring(c,0,0,r,r*.39,0,'#80faff',z*.013)
  ring(c,0,0,r*1.14,r*.44,0,'#e6baff',z*.006)
  for(let i=0;i<14;i++){
    const t=i*tau/14+.13,u=Math.cos(t),v=Math.sin(t)
    const length=z*(.32+d*(i%3?.46:.72))*(1-.43*Math.abs(Math.sin(t+a)))
    const w=z*(i%2?.038:.02)*(1-rest)
    c.beginPath();c.moveTo(u*r*.51,v*r*.42)
    c.lineTo(u*length*.77-v*w,v*length*.77+u*w)
    c.lineTo(u*length,v*length)
    c.lineTo(u*length*.68+v*w,v*length*.68-u*w)
    c.closePath();c.fillStyle=['#fcaaff','#ffe9a1','#8aefff'][i%3];c.fill()
    if(i%2===0){
      c.beginPath();c.moveTo(u*r*.45,v*r*.45)
      for(const [k,bend] of [[.62,.08],[.78,-.05],[.86,.04],[1.19,0]]){
        c.lineTo((u*k-v*bend)*length,(v*k+u*bend)*length)
      }
      c.lineWidth=z*.009;c.strokeStyle='#f0dcff';c.stroke()
    }
  }
  c.rotate(-a)
  const flash=z*(.41+.43*d)*(1-rest)**2
  glow(c,0,0,flash,['#fff','#67e2ffba','#3c27fc00'])
  spark(c,0,0,flash*1.85,flash*.76,'#8afaff')
  spark(c,0,0,flash*1.65,flash*.69,'#fff')
  c.restore()
}

// 星辰沿原画金环的上半圈转到手心，摘下后跟腕走，直到离手。
function orbit(at,q,dir){
  const a=2.67-2.85*(q/.3)**1.35
  return at(dir*.29*Math.cos(a),.747+.178*Math.sin(a))
}
function grip(at,q,dir){
  const hand=arm(q),cast=ease((q-.48)/.12)
  return at(dir*(197-hand.x+38*cast)/432,1-(hand.y-39+4*cast)/432)
}

// 沿抛物线的法向铺开螺旋光带，纵向对手也能看到两股星流交错。
function wake(c,x,y,u,v,z,dir){
  const dx=x(1)-x(0)
  const at=(f,offset)=>{
    const t=v+(u-v)*f,dy=y(1)-y(0)-1.06*z*(1-2*t)
    const k=offset*z/Math.max(.01,Math.hypot(dx,dy))
    return [x(t)-dy*k,y(t)+dx*k]
  }
  for(const [width,color] of [[.21,'#2412a67a'],[.14,'#952fff9c'],[.066,'#9beeffcc'],[.019,'#fff']]){
    c.beginPath();c.moveTo(x(v),y(v))
    c.quadraticCurveTo(x((u+v)/2),y((u+v)/2)-.265*z*(u-v)**2,x(u),y(u))
    c.lineWidth=z*width;c.strokeStyle=color;c.stroke()
  }
  for(const side of [-1,1]){
    const band=f=>side*dir*.15*Math.sin(Math.PI*f)*Math.sin(10*f-6*u)
    c.beginPath()
    for(let i=0;i<=24;i++)c.lineTo(...at(i/24,band(i/24)))
    for(let i=24;i>=0;i--)c.lineTo(...at(i/24,band(i/24)+side*.052*Math.sin(Math.PI*i/24)))
    c.fillStyle=side>0?'#ffb339':'#39ceff';c.fill()
    c.lineWidth=z*.009;c.strokeStyle=side>0?'#fff0b9':'#a4ffff';c.stroke()
  }
  for(let i=0;i<23;i++){
    const f=(i*.618+2-u*1.4)%1
    const [px,py]=at(f,.24*Math.sin(i*13+u*4)*(1-f))
    const size=z*(i%4?.013:.038)*Math.sin(Math.PI*f)
    spark(c,px,py,size,size*1.46,i%2?'#ffedb8':'#ecffff')
  }
}

// q=1 是战斗日志里的命中帧。弧尾与星辰取自同一条抛物线。
export function pluckStar(c,at,end,q,rest,z,miss,dir){
  if(!end||rest>=1)return
  c.save()
  c.lineCap='round'
  dial(c,at,z,q,dir)
  if(q<release){
    const pos=t=>t<.3?orbit(at,t,dir):grip(at,t,dir)
    const p=pos(q)
    for(let i=10;i>0;i--){
      const a=pos(Math.max(0,q-i*.012)),b=pos(Math.max(0,q-(i-1)*.012))
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)
      c.lineWidth=z*(11-i)*.003
      c.strokeStyle=i>6?'#ffbe5666':i>3?'#fff5a8':'#a3faff';c.stroke()
    }
    const r=z*ease(q/.07)*(.046+.038*ease(q/.3)+.071*ease((q-.3)/.17))
    nucleus(c,p.x,p.y,r,q*dir*11)
  }else if(q<1){
    const start=grip(at,release,dir)
    const u=(q-release)/(1-release),v=Math.max(0,u-.63)
    const x=t=>start.x+(end.x-start.x)*t
    const y=t=>start.y+(end.y-start.y)*t-1.06*z*t*(1-t)
    if(miss)c.globalAlpha*=1-ease((u-.78)/.22)
    if(u)wake(c,x,y,u,v,z,dir)
    nucleus(c,x(u),y(u),z*(.155+.023*Math.sin(Math.PI*u)),q*dir*11)
  }else if(!miss){
    c.globalAlpha*=1-ease(rest)
    const d=1-(1-rest)**3
    fracture(c,end,z,rest)
    for(let i=0;i<12;i++){
      const a=i*tau/12+.25,r=z*(.09+d*(i%2?.43:.28))
      c.beginPath()
      c.arc(end.x+r*Math.cos(a),end.y+r*Math.sin(a)+rest*rest*z*.19,z*(i%2?.014:.022)*(1-rest),0,tau)
      c.fillStyle=i%2?'#ffe682':'#78eeff';c.fill()
    }
  }
  c.restore()
}
