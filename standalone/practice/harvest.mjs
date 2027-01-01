import {kernel,flake} from './royal.mjs'
import {harvestIcons} from './harvest-icons.mjs'

const tau=Math.PI*2
const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>clamp(t)**2*(3-2*clamp(t))
const pulse=t=>Math.sin(Math.PI*clamp(t))

export function harvestPose(t){
  const crouch=pulse(t/.22),leap=pulse((t-.18)/.27)
  return {lift:.16*leap-.086*crouch,tilt:.15*Math.sin(48*t)*crouch-.062*leap}
}

// 3D 使用逐拍记录的接触时刻，平面模式复用救场的落地间距。
export function harvestEvents(events,source,times){
  const eggs=[],heals=[],birds=[]
  events.forEach((event,i)=>{
    if(event.source!==source)return
    if(event.type==='egg')eggs.push({event,end:times?.[i]})
    if(event.type==='seed')birds.push({event,end:times?.[i]})
    if(event.type==='heal')heals.push({event,end:times?.[i],damage:event.n})
  })
  const spacing=Math.min(.115,.145/Math.max(1,eggs.length-1))
  eggs.forEach((drop,i)=>drop.end??=(.78+i*spacing)/1.19)
  for(const e of [...birds,...heals])e.end??=eggs.at(-1)?.end??.78/1.19
  return {eggs,heals,birds}
}

// point 返回脚底坐标，h 为当前小鸡的高度。空投与强化只取实际日志。
export function harvestScene(c,t,z,top,events,point){
  if(!(z>0)||!top||t<=0||t>=1)return
  c.save()
  c.scale(z,z)
  c.lineJoin=c.lineCap='round'
  const x=top.x/z,y=top.y/z
  const rise=clamp((t-.15)/.26)
  if(t<.42){
    c.save()
    c.globalAlpha*=pulse((t-.1)/.32)
    for(let i=0;i<21;i++){
      const d=(i%7-3)*.29
      const v=clamp(rise-.039*(i%3))
      kernel(c,x+d*v,y-(1.1+.38*(i%4))*v,.047+.013*(i%3),5*v+i)
    }
    c.restore()
  }
  if(t>.31&&t<.86){
    c.save()
    c.globalAlpha*=.76*pulse((t-.31)/.55)
    for(let i=0;i<76;i++){
      // 固定每粒的起始时间和速度，回拖时仍沿原轨迹下落。
      const v=clamp((t-.31-.21*((i*37)%79)/79)/(.27+.11*((i*17)%41)/41))
      if(v===0||v===1)continue
      const px=x+((i*23)%77-38)*.103+.28*v,py=v*v*(y+3.3)-.12
      c.strokeStyle='#ffd24f99';c.lineWidth=.024
      c.beginPath();c.moveTo(px,py);c.lineTo(px-.014,py-.06-.13*v);c.stroke()
      kernel(c,px,py,.034+.008*(i%4),i+6*v)
    }
    c.restore()
  }
  for(const {event,end} of events.eggs){
    const p=point(event)
    if(!p)continue
    const px=p.x/z,py=p.y/z
    const v=clamp((t-end+.27)/.27)
    if(v>0&&t<end){
      const h=py-.16-(1-v*v)*Math.min(3.4,py+.42)
      c.save()
      c.translate(px,h)
      for(const d of [-1,0,1]){
        c.fillStyle=d?'#ffb524ac':'#ffef77'
        c.beginPath();c.moveTo(.12*d-.084,0);c.lineTo(.15*d,-.45-(d?0:.37)*v)
        c.lineTo(.12*d+.084,0);c.fill()
      }
      kernel(c,0,0,.275*ease(v*3),.34*Math.sin(7*v))
      c.restore()
    }
    const u=(t-end)/.16
    if(u>=0&&u<1){
      c.save();c.globalAlpha*=1-u
      for(let i=0;i<7;i++){
        const a=tau*i/7,d=.12+.43*Math.sqrt(u)
        flake(c,px+Math.cos(a)*d,py-.14+Math.sin(a)*d*.57-.22*pulse(u),.071,a+u*6)
      }
      c.restore()
    }
  }
  for(const {event,end} of events.birds){
    if(t<end)continue
    const p=point(event)
    if(!p)continue
    const u=clamp((t-end)/(1-end)),h=(p.h||z*.72)/z
    c.save();c.translate(p.x/z,p.y/z)
    c.globalAlpha*=ease(u*6)*(1-ease((u-.78)/.22))
    for(let i=0;i<11;i++){
      const a=i*tau/11,dx=Math.cos(a)*.39
      const dy=.084*Math.sin(a)
      const l=(.2+.18*Math.sin(21*u+i)**2+.14*pulse(u))
      c.fillStyle=i%2?'#ffab12bc':'#ffec69e0'
      c.beginPath();c.moveTo(dx-.075,dy);c.quadraticCurveTo(dx,dy-.08,dx*1.22,dy-l)
      c.quadraticCurveTo(dx+.096,dy-.15,dx+.07,dy);c.fill()
    }
    c.beginPath();c.ellipse(0,0,.44,.1,0,0,tau)
    c.lineWidth=.028;c.strokeStyle='#fff9ac';c.stroke()
    const k=.57+.105*pulse(u*2)
    c.translate(0,-Math.min(p.y/z-.18,h+.16+.13*u))
    c.scale(k,k);harvestIcons(c)
    c.restore()
  }
  c.restore()
}
