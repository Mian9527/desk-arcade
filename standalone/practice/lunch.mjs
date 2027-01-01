import {bathHit} from './spring-bath.mjs'

const ease=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t
const brown='#582615'

// 旧录像只显示能从治疗事件确定的目标，不从回合结束时的位置猜受益小鸡。
export function lunchGuests(head,events){
  const heal=events.find(e=>e.source===head.source&&e.type==='heal'&&e.n>0)
  return {guest:head.lunch?.guest??(heal&&{uid:heal.target,pos:heal.to}),
    chicks:head.lunch?.chicks??[],healed:!!heal}
}

function leg(c){
  c.beginPath()
  c.moveTo(.07,-.03);c.lineTo(.2,-.03)
  c.bezierCurveTo(.21,-.12,.32,-.07,.28,0)
  c.bezierCurveTo(.32,.07,.21,.12,.2,.03)
  c.lineTo(.07,.03);c.closePath()
  c.fillStyle='#fff9dd';c.fill();c.strokeStyle=brown;c.lineWidth=.022;c.stroke()
  c.beginPath();c.moveTo(.144,-.047)
  c.bezierCurveTo(.04,-.08,.03,-.195,-.12,-.163)
  c.bezierCurveTo(-.32,-.12,-.27,.2,-.065,.164)
  c.bezierCurveTo(.05,.15,.075,.054,.144,.047);c.closePath()
  const roast=c.createLinearGradient(0,-.16,0,.16)
  roast.addColorStop(0,'#ffda66');roast.addColorStop(.46,'#ff9130');roast.addColorStop(1,'#be3a12')
  c.fillStyle=roast;c.fill();c.stroke()
  c.beginPath();c.arc(-.08,.006,.114,3.65,4.8);c.strokeStyle='#fff0a6';c.lineWidth=.028;c.stroke()
  for(const x of [-.08,-.015,.05]){
    c.beginPath();c.moveTo(x,.062);c.lineTo(x+.029,.017)
    c.strokeStyle='#a73e17';c.lineWidth=.014;c.stroke()
  }
}

export function lunchScene(c,t,box,target,chicks,healed){
  if(!box||t<=0||t>=1)return
  const {x,y,z}=box,dir=target&&target.x<x?-1:1
  const grip=ease(t/.16),lift=ease((t-.13)/.18),toss=ease((t-.29)/.11)
  const release=ease((t-.39)/(bathHit-.39)),back=ease((t-.41)/.34)
  const cx=x+dir*z*(.19*toss-.065*lift),cy=y-z*(.22*lift+.055*toss)
  const r=ease((t-bathHit)/(1-bathHit))
  c.save();c.lineCap='round';c.lineJoin='round'
  if(target&&t<.89){
    c.save()
    const pick=grip*(1-back)
    c.translate(mix(x+.18*z,cx,pick),mix(y,cy,pick))
    c.scale(z,z)
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(sign*(.047-.025*pick),0)
      c.lineTo(.065+.038*sign+(.155-.12*dir*toss)*pick,-.145-.235*pick)
      c.strokeStyle=brown;c.lineWidth=.034;c.stroke()
      c.strokeStyle='#ffbe42';c.lineWidth=.018;c.stroke()
    }
    c.restore()
  }
  if(target&&t<.72){
    const arc=Math.sin(Math.PI*release)
    const size=z*ease((t-.1)/.15)*(1+.24*arc)*(1-ease((t-.62)/.1))
    if(size>0){
      c.save()
      c.translate(mix(cx,target.x,release),mix(cy,target.y,release)-arc*z*.4)
      c.scale(dir*size,size)
      if(t<.44)for(const i of [-1,0,1]){
        const h=-.19-.08*Math.sin(20*t+i)
        c.beginPath();c.moveTo(i*.09,-.13)
        c.bezierCurveTo(i*.09+.08,h,i*.09-.08,h-.035,i*.09,h-.12)
        c.strokeStyle='#fff8dde0';c.lineWidth=.018;c.stroke()
      }
      c.rotate(-.46+.76*arc-.32*release);leg(c);c.restore()
    }
  }
  for(const p of chicks){
    const f=ease((t-.38)/(bathHit-.38))
    if(!f)continue
    c.save()
    if(f<1){
      c.translate(mix(x,p.x,f),mix(y,p.y,f)-z*.14*Math.sin(Math.PI*f))
      c.scale(z,z)
      for(const i of [-1,1]){
        c.beginPath();c.arc(i*.035,0,.049,0,Math.PI*1.65)
        c.strokeStyle='#ffdb72';c.lineWidth=.018;c.stroke()
      }
    }else{
      c.translate(p.x,p.y);c.scale(p.z,p.z)
      c.globalAlpha*=1-ease((r-.7)/.3)
      for(const i of [-1,1]){
        c.save();c.translate(i*.105,0);c.scale(1,Math.sin(Math.PI*r))
        c.fillStyle='#fffca0';c.strokeStyle='#ff9900';c.lineWidth=.012
        c.beginPath();c.moveTo(0,-.1);c.lineTo(.03,-.025);c.lineTo(.077,0);c.lineTo(.03,.025)
        c.lineTo(0,.1);c.lineTo(-.03,.025);c.lineTo(-.077,0);c.lineTo(-.03,-.025);c.closePath()
        c.fill();c.stroke();c.restore()
      }
      c.translate(0,-.72-.25*r)
      c.beginPath();c.moveTo(0,-.19);c.lineTo(.16,0);c.lineTo(.065,0);c.lineTo(.065,.14)
      c.lineTo(-.065,.14);c.lineTo(-.065,0);c.lineTo(-.16,0);c.closePath()
      c.fillStyle='#ffcd21';c.strokeStyle='#873a0b';c.lineWidth=.027;c.fill();c.stroke()
      c.strokeStyle='#fff5a8';c.lineWidth=.012;c.stroke()
    }
    c.restore()
  }
  if(target&&healed&&r>0){
    c.save()
    const k=target.z*(.75+.32*Math.sin(Math.PI*r))
    c.translate(target.x-.33*target.z,target.y-(.14+.42*r)*target.z)
    c.scale(k,k);c.globalAlpha*=1-ease((r-.7)/.3)
    c.beginPath();c.moveTo(0,.15);c.bezierCurveTo(-.34,-.065,-.11,-.23,0,-.095)
    c.bezierCurveTo(.11,-.23,.34,-.065,0,.15)
    c.fillStyle='#37ed8d';c.strokeStyle='#115744';c.lineWidth=.032;c.fill();c.stroke()
    c.strokeStyle='#fff';c.lineWidth=.024;c.beginPath();c.moveTo(-.052,0);c.lineTo(.052,0)
    c.moveTo(0,-.052);c.lineTo(0,.052);c.stroke();c.restore()
  }
  c.restore()
}
