// 同一条时间线驱动两种试招画面。只用实战记录中的目标和新生小鸡。
const clamp=v=>Math.min(1,Math.max(0,v))
import {seal,sealBurst,royalColor} from './regalia.mjs'
const tau=Math.PI*2
export const contact=i=>.71+.245*i
export const shotPhase=t=>clamp((t-.17)/.8)
export function flight(t,n){
  const last=contact(n-1)
  const index=t<.45?-1:Math.min(n-1,Math.max(0,Math.ceil((t-.71)/.245)))
  const start=index>0?contact(index-1):.45
  const u=index<0?0:clamp((t-start)/(contact(index)-start))
  const fade=t<=last?1:t<last+.24?clamp(1-(t-last)/.045):clamp((t-last-.24)/.14)
  return {index:t>last+.20?-1:index,u,arc:4*u*(1-u)*(index?.74:.42),fade}
}

function spark(c,x,y,r){
  c.beginPath()
  for(let j=0;j<8;j++){
    const a=j*tau/8,d=j%2?r*.25:r
    c.lineTo(x+d*Math.cos(a),y+d*Math.sin(a))
  }
  c.closePath();c.fill()
}

export function gild(c,egg,ball,targets,t,z,star=1){
  if(!egg||!ball||!z)return
  const n=targets.length,last=contact(n-1)
  c.save()
  c.lineJoin=c.lineCap='round'
  c.fillStyle='#fffba8'
  if(t<.38){
    seal(c,star,egg.x,egg.y,z*.23*Math.sin(Math.PI*t/.38),t)
    c.save()
    c.translate(egg.x,egg.y);c.scale(z,z)
    c.globalAlpha*=Math.sin(Math.PI*t/.38)
    c.shadowColor='#ff9500';c.shadowBlur=8
    c.rotate(t*6);spark(c,0,0,.245);c.restore()
    c.save()
    c.globalAlpha*=Math.sin(Math.PI*t/.38)
    c.beginPath();c.moveTo(egg.x,egg.y)
    c.quadraticCurveTo((egg.x+ball.x)/2+.47*z,(egg.y+ball.y)/2-.30*z,ball.x,ball.y)
    c.strokeStyle='#ff9814';c.lineWidth=z*.073;c.stroke()
    c.strokeStyle='#fff8aa';c.lineWidth=z*.032;c.stroke()
    c.restore()
    for(let i=0;i<12;i++){
      const u=(t-.008*i)/.256
      if(u<0||u>1)continue
      const x=egg.x+(ball.x-egg.x)*u,y=egg.y+(ball.y-egg.y)*u
      spark(c,x+z*.3*Math.sin(Math.PI*u),y-z*.19*Math.sin(Math.PI*u),z*(.063-i*.004))
    }
  }
  if(t>.22&&t<=last){
    c.save()
    c.translate(ball.x,ball.y);c.scale(z,z)
    c.globalAlpha*=clamp((t-.22)/.052)
    c.strokeStyle=star>1?royalColor(star):'#ffdf51';c.lineWidth=.024
    c.shadowColor='#ffa207';c.shadowBlur=7
    c.beginPath();c.arc(0,0,.149,0,tau);c.stroke()
    c.rotate(t*10)
    if(star>1)for(const d of [-1,1])seal(c,star,.215*d,0,.067,t)
    for(let j=0;j<4;j++){
      c.rotate(tau/4);spark(c,.18,0,j%2?.024:.046)
    }
    c.strokeStyle='#fff9c8';c.lineWidth=.021
    for(let i=0;i<n&&t>=contact(i);i++){
      c.rotate(2.1);c.beginPath();c.moveTo(-.135,-.042)
      c.lineTo(-.035,.017);c.lineTo(-.003,-.061);c.lineTo(.108,.085);c.stroke()
    }
    c.restore()
  }
  targets.forEach((p,i)=>{
    const u=(t-contact(i))/.27
    if(!p||u<0||u>1)return
    sealBurst(c,star,p,z,u)
    c.save();c.translate(p.x,p.y);c.scale(z,z)
    c.globalAlpha*=1-u*u
    const final=i===n-1
    for(let k=0;k<10;k++){
      const a=k*tau/10
      spark(c,Math.cos(a)*(.13+.43*u),Math.sin(a)*(.16+.38*u)-.13*u,.056*(1-u))
    }
    if(final)for(const s of [-1,1]){
      c.save();c.translate(s*(.02+.41*u),-.06-.37*Math.sin(u*Math.PI)+.22*u)
      c.scale(s,1);c.rotate(u*4)
      c.fillStyle='#ff8622';c.strokeStyle='#4c1b22';c.lineWidth=.018
      c.beginPath();c.arc(0,0,.157,-Math.PI/2,Math.PI/2)
      c.lineTo(.034,.082);c.lineTo(-.032,.028);c.lineTo(.034,-.055);c.closePath()
      c.fill();c.stroke()
      c.beginPath();c.moveTo(.11,-.11);c.quadraticCurveTo(.017,0,.11,.11);c.stroke()
      c.strokeStyle='#fff3a3';c.beginPath();c.moveTo(.016,.118);c.lineTo(.05,.08);c.lineTo(-.014,.027);c.lineTo(.05,-.055);c.stroke()
      c.restore()
    }
    c.restore()
  })
  c.restore()
}
