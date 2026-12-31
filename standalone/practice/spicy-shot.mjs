import {flame} from './grill-duet.mjs'

// q 从起手到命中，后半段为辣焰飞行。手腕先扬起再向外甩，避免烤串扫过脸。
export function spicyPose(q,r,dir){
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
  const wind=ease(q/.29),snap=ease((q-.29)/.21),back=ease((q-.52+r)/.76)
  const reach=snap-back
  return {turn:dir*(.275*reach-.38*(wind-snap))-.19*reach,reach,lift:.046*(wind-back)}
}

export function spicyFire(c,tip,base,target,q,r,z,miss,shot){
  c.save()
  c.lineCap='round'
  if(q<.55){
    const u=Math.min(1,q*2)
    for(let i=0;i<6;i++){
      const h=u-i*.076
      if(h<=0)continue
      const a=h*21-q*14
      const x=base.x+(tip.x-base.x)*h+z*.057*Math.sin(a)
      const y=base.y+(tip.y-base.y)*h
      const k=z*(1-i*.13)*Math.min(1,10*h,(.55-q)*16)
      flame(c,x,y,.081*k,k*(.106+.037*Math.cos(a)))
    }
  }
  if(q>=.5&&q<1){
    const t=2*q-1,dx=target.x-tip.x,dy=target.y-tip.y
    const p=shot??{x:tip.x+t*dx,y:tip.y+t*dy-z*.18*Math.sin(Math.PI*t)}
    c.translate(p.x,p.y)
    c.rotate(Math.atan2(dy,dx))
    const k=z*(.68+.32*Math.sin(Math.PI*t))
    c.scale(k,k)
    for(const sign of [-1,1]){
      c.beginPath()
      c.moveTo(-.46,sign*.094*Math.sin(12*t))
      c.bezierCurveTo(-.29,sign*.25*Math.cos(12*t),-.18,-sign*.21*Math.sin(12*t),0,0)
      c.lineWidth=.032
      c.strokeStyle=sign>0?'#ff4017':'#ffbc18'
      c.stroke()
    }
    c.rotate(t*Math.PI*3)
    for(let i=0;i<3;i++){
      c.rotate(Math.PI*2/3)
      flame(c,.052,.015,.132,.166)
    }
    c.beginPath();c.arc(0,0,.069,0,Math.PI*2)
    c.fillStyle='#fff6a6';c.fill()
  }else if(q===1&&!miss&&r<.86){
    const t=r/.86
    c.translate(target.x,target.y)
    c.scale(z,z)
    c.globalAlpha*=1-t*t
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9,d=.048+(.25+.12*Math.sin(i*7)**2)*Math.sqrt(t)
      c.save()
      c.translate(d*Math.cos(a),d*Math.sin(a)+.12*t*t)
      c.rotate(a)
      if(i%3){
        c.strokeStyle=i%2?'#ff7614':'#ffed78'
        c.lineWidth=.014
        c.beginPath();c.moveTo(0,0);c.lineTo(.088*(1-t),0);c.stroke()
      }else{
        c.rotate(i+7*t)
        c.fillStyle='#dc2513';c.strokeStyle='#ff9434';c.lineWidth=.009
        c.beginPath();c.moveTo(-.049,-.017);c.quadraticCurveTo(.02,-.037,.049,.026)
        c.quadraticCurveTo(.005,.003,-.049,.015);c.closePath();c.fill();c.stroke()
      }
      c.restore()
    }
  }
  c.restore()
}
