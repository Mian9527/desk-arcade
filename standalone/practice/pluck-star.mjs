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

function flare(c,x,y,r,points,angle){
  c.save();c.translate(x,y);c.rotate(angle)
  c.shadowColor='#239aff';c.shadowBlur=r*.42
  for(const [scale,color] of [[1,'#2865cf'],[.87,'#56dfff'],[.65,'#fff']]){
    c.beginPath()
    for(let i=0;i<points*2;i++){
      const a=Math.PI*i/points,d=r*scale*(i%2?(points===5?.49:.2):1)
      c.lineTo(d*Math.cos(a),d*Math.sin(a))
    }
    c.closePath();c.fillStyle=color;c.fill()
  }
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

// q=1 是战斗日志里的命中帧。弧尾与星辰取自同一条抛物线。
export function pluckStar(c,at,end,q,rest,z,miss,dir){
  if(!end||rest>=1)return
  c.save()
  c.lineCap='round'
  if(q<release){
    const pos=t=>t<.3?orbit(at,t,dir):grip(at,t,dir)
    const p=pos(q)
    for(let i=10;i>0;i--){
      const a=pos(Math.max(0,q-i*.012)),b=pos(Math.max(0,q-(i-1)*.012))
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)
      c.lineWidth=z*(11-i)*.003
      c.strokeStyle=i>6?'#ffbe5666':i>3?'#fff5a8':'#a3faff';c.stroke()
    }
    const r=z*ease(q/.07)*(.067+.045*ease(q/.3)+.048*ease((q-.3)/.17))
    flare(c,p.x,p.y,r,5,-Math.PI/2+dir*(1-ease(q/.3))*tau)
  }else if(q<1){
    const start=grip(at,release,dir)
    const u=(q-release)/(1-release),v=Math.max(0,u-.48)
    const x=t=>start.x+(end.x-start.x)*t
    const y=t=>start.y+(end.y-start.y)*t-1.06*z*t*(1-t)
    if(u){
      c.beginPath();c.moveTo(x(v),y(v))
      c.quadraticCurveTo(x((u+v)/2),y((u+v)/2)-.265*z*(u-v)**2,x(u),y(u))
      for(const [width,color] of [[.091,'#4848ff66'],[.043,'#54eaffbb'],[.014,'#fff']]){
        c.lineWidth=z*width;c.strokeStyle=color;c.stroke()
      }
      for(const side of [-1,1]){
        c.beginPath()
        for(let j=0;j<=14;j++){
          const f=j/14,t=v+(u-v)*f
          c.lineTo(x(t),y(t)+side*z*.084*Math.sin(Math.PI*f)*Math.sin(8*t+f))
        }
        c.strokeStyle=side>0?'#ffe682':'#b3ffff';c.lineWidth=z*.012;c.stroke()
      }
    }
    if(miss)c.globalAlpha*=1-ease((u-.78)/.22)
    flare(c,x(u),y(u),z*(.16-.024*Math.sin(Math.PI*u)),5,-Math.PI/2+dir*u*tau)
  }else if(!miss){
    c.globalAlpha*=1-ease(rest)
    const d=1-(1-rest)**3
    flare(c,end.x,end.y,z*(.24+.39*d)*(1-rest),4,0)
    for(let i=0;i<12;i++){
      const a=i*tau/12+.25,r=z*(.09+d*(i%2?.43:.28))
      c.beginPath()
      c.arc(end.x+r*Math.cos(a),end.y+r*Math.sin(a)+rest*rest*z*.19,z*(i%2?.014:.022)*(1-rest),0,tau)
      c.fillStyle=i%2?'#ffe682':'#78eeff';c.fill()
    }
  }
  c.restore()
}
