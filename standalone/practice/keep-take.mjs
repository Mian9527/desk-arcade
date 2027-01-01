import {bloomAt,petal} from './peony-stage.mjs'
import {hinge} from './retake.mjs'

const tau=2*Math.PI,gold='#ffca42',cream='#fff4bc',ink='#442139'
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{const v=clamp(x);return v*v*(3-2*v)}
export const boardAt=.4*bloomAt
export const ngHit=.57,ngSnap=.31
export function ngTime(a,time){
  return time<a.impact?ngHit*clamp((time-a.start)/(a.impact-a.start)):
    ngHit+(1-ngHit)*clamp((time-a.impact)/(a.finish-a.impact))
}
export function ngPose(t){
  const clap=ease((t-ngSnap+.072)/.072)*(1-ease((t-ngSnap-.075)/.14))
  const lift=ease(t/.13)*(1-ease((t-.19)/.12))+.78*ease((t-ngHit)/.083)*(1-ease((t-.79)/.19))
  return {clap,lean:.205*lift-.16*clap}
}
export function ngEvents(events,uid){
  const own=e=>e.source===uid
  return {hit:events.find(e=>own(e)&&e.type==='clock'),gift:events.find(e=>own(e)&&e.type==='energy'&&e.n>0)}
}
export function ngScene(c,t,z,horn,victim,ally){
  if(t<=0||t>=1||!horn)return
  c.save()
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  const word=(text,size,color)=>{
    c.font='1000 '+Math.max(12,size)+'px "Arial Black","Microsoft YaHei",sans-serif'
    c.lineWidth=Math.max(3,.14*size);c.strokeStyle=ink;c.strokeText(text,0,0)
    c.fillStyle=color;c.fillText(text,0,0)
  }
  const call=(from,to,text)=>{
    if(t<=from||t>=to)return
    const u=(t-from)/(to-from),s=ease(u/.22)*(1-ease((u-.77)/.23))
    c.save();c.translate(horn.x,horn.y);c.scale(z,z)
    c.strokeStyle=gold;c.lineWidth=.028;c.lineCap='round'
    for(let i=-1;i<=1;i++){
      c.beginPath();c.moveTo(-.03,.075*i);c.lineTo(-.09-.11*s,.16*i);c.stroke()
    }
    c.restore()
    c.save();c.translate(horn.x+.15*z,horn.y-.86*z)
    c.rotate(-.095);c.scale(s,s);word(text,.27*z,cream);c.restore()
  }
  call(.025,ngSnap,'卡！')
  if(victim&&t>=ngSnap&&t<.805){
    const fall=clamp((t-ngSnap)/(ngHit-ngSnap)),r=clamp((t-ngHit)/.235)
    const size=z*(.67+.33*ease(fall/.35)+.16*Math.sin(Math.PI*r*2))
    c.save();c.globalAlpha*=ease(fall/.21)*(1-ease((r-.43)/.57))
    c.translate(victim.x,victim.y-z*(.94*(1-fall**3)+.13*Math.sin(Math.PI*r)))
    c.rotate(-.14+.32*(1-fall))
    if(r>0)for(let i=0;i<12;i++){
      c.save();c.rotate(tau*i/12);c.fillStyle=i%2?cream:gold
      c.fillRect((.31+.35*r)*z,-.017*z,.18*z*(1-r),.034*z);c.restore()
    }
    c.scale(1,1-.21*Math.sin(Math.PI*clamp(r*4)))
    for(const [color,w,h,y] of [[ink,1.02,.56,.035],[gold,.98,.5,0],[ink,.89,.41,0]]){
      c.fillStyle=color;c.fillRect(-w*size/2,(y-h/2)*size,w*size,h*size)
    }
    word('NG',.42*size,gold)
    c.restore()
  }
  if(ally&&victim&&t>=ngHit+.055){
    const u=clamp((t-ngHit-.055)/.28),tail=ease((u-.48)/.52),head=ease(u/.8)
    if(head>tail)film(c,v=>{
      const q=tail+(head-tail)*v
      return {x:victim.x+(ally.x-victim.x)*q,y:victim.y+(ally.y-victim.y)*q-z*(.31*(1-q)+.54*Math.sin(Math.PI*q))}
    },.14*z,7*(1-u))
    const r=clamp((t-.78)/.22)
    if(r>0){
      c.save();c.translate(ally.x,ally.y);c.scale(z,z);c.globalAlpha*=1-r
      for(let i=0;i<8;i++){
        c.rotate(tau/8);c.fillStyle=i%2?cream:gold;c.fillRect(.16+.26*r,-.025,.16,.05)
      }
      c.restore()
    }
  }
  call(ngHit,.975,'重拍一条！')
  c.restore()
}
export function savedTake(events,lead,slate){
  const guest=events.find(e=>e.type==='revive'&&e.source===slate)
  return guest?[guest]:events.filter(e=>e.type==='heal'&&e.source===lead&&e.n>0)
}
export function keepPose(t){
  const raise=ease(t/.11)*(1-ease((t-boardAt)/.15))
  const clap=ease((t-boardAt+.062)/.062)*(1-ease((t-boardAt-.05)/.123))
  const send=ease((t-.245)/.17)*(1-ease((t-.56)/.25))
  return {raise,clap,send,angle:send*1.16}
}

export function flatSlate(face,url,clapAt){
  const image=new Image(),frames=[]
  image.src=url
  const saved=face.style.cssText
  let active=null
  return t=>{
    if(t>=1){
      active?.remove()
      active=null
      face.style.cssText=saved
      return
    }
    if(!image.naturalWidth)return
    const {raise,clap}=clapAt?{clap:clapAt(t)}:keepPose(t)
    if(!clapAt)face.style.rotate=(.16*raise-.1*clap)+'rad'
    const i=Math.round(4*clap)
    const next=frames[i]??=hinge(image,.259*i/4)
    if(next===active)return
    active?.remove()
    active=next
    face.style.background='none'
    next.style.cssText='display:block;width:100%;height:100%;object-fit:contain'
    face.append(next)
  }
}

// 在曲线上直接画两排齿孔，倒带相位只读当前时间。
function film(c,path,width,phase){
  const steps=32
  c.beginPath()
  for(let i=0;i<=steps;i++){
    const {x,y}=path(i/steps)
    if(!i)c.moveTo(x,y)
    else c.lineTo(x,y)
  }
  c.lineCap='round'
  for(const [color,size] of [[ink,1.12],[gold,1],['#62311e',.53]]){
    c.lineWidth=size*width;c.strokeStyle=color;c.stroke()
  }
  c.fillStyle=ink
  for(let i=0;i<16;i++){
    const u=(i+phase%1)/16,p=path(u),next=path(u+.001)
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(next.y-p.y,next.x-p.x))
    for(const s of [-1,1])c.fillRect(-width*.11,(s*.377-.076)*width,.22*width,.152*width)
    if(i%2===0){c.fillStyle=cream;c.fillRect(0,-width*.27,width*.048,width*.54);c.fillStyle=ink}
    c.restore()
  }
}

function shout(c,slate,z,t){
  const visible=ease(t/.05)*(1-ease((t-.24)/.11))
  if(!visible)return
  c.save();c.translate(slate.x,slate.y-z*.59);c.scale(visible,visible)
  c.rotate(-.065)
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  c.font='900 '+Math.max(14,z*.26)+'px "Microsoft YaHei",sans-serif'
  c.strokeStyle=ink;c.lineWidth=Math.max(3,z*.08)
  c.strokeText('这条保了！',0,0);c.fillStyle=cream;c.fillText('这条保了！',0,0)
  c.restore()
}

export function keepScene(c,t,z,slate,cuff,spots,revive){
  if(t<=0||t>=1||!slate||!cuff)return
  c.save()
  shout(c,slate,z,t)
  const snap=clamp((t-boardAt)/.13)
  if(snap>0&&snap<1){
    c.save();c.globalAlpha*=1-snap;c.lineWidth=.038*z;c.strokeStyle=gold
    for(const sign of [-1,1])for(let i=0;i<3;i++){
      const x=slate.x+sign*z*(.29+.09*snap),y=slate.y+.035*z
      c.beginPath();c.moveTo(x,y);c.lineTo(x+sign*z*.19,y+(i-1)*z*.18);c.stroke()
    }
    c.restore()
  }
  if(t>.32)for(const [index,p] of spots.entries()){
    const u=ease((t-.32)/.21),wind=ease((t-.47)/.20),end=clamp((t-bloomAt)/.31)
    const height=revive?.38:.15,arc=z*(.42+.09*(index%3))
    if(t<.68){
      c.save()
      c.globalAlpha*=1-ease((t-.51)/.16)
      film(c,f=>{
        const v=u*f
        if(!revive){
          // 先绕过目标外侧，再从脚边收拢，避免穿过立牌的脸。
          const side=p.x<cuff.x?-1:1
          const edge=p.x+side*z*.58
          const bend=clamp(v/.64)
          const x=cuff.x+(edge-cuff.x)*ease(bend)+(p.x-edge)*ease((v-.64)/.36)
          const y=cuff.y+(p.y-.075*z-cuff.y)*ease(v)+z*.26*Math.sin(Math.PI*v)
          return {x,y}
        }
        return {x:cuff.x+(p.x-cuff.x)*v,y:cuff.y+(p.y-height*z-cuff.y)*v-arc*Math.sin(v*Math.PI)}
      },z*(revive?.185:.12),t*25)
      c.restore()
    }
    if(revive&&t>.48&&t<.77){
      c.save()
      c.globalAlpha*=ease((t-.48)/.055)*(1-ease(end/.31))
      film(c,v=>{
        const a=tau*(1.58*v-2.1*wind),r=z*(.52-.17*wind)
        return {x:p.x+r*Math.cos(a),y:p.y+z*(.13*Math.sin(a)-.10-v*.65)}
      },z*.16,t*38)
      c.restore()
    }
    if(t<bloomAt)continue
    c.save()
    c.globalAlpha*=1-ease((end-.54)/.46)
    const spread=Math.sqrt(end)
    c.beginPath();c.ellipse(p.x,p.y,z*(.24+.31*spread),z*(.12+.14*spread),0,0,tau)
    c.strokeStyle=cream;c.lineWidth=z*.039;c.stroke()
    for(let i=0;i<(revive?23:11);i++){
      const a=i*2.4+index+.64*end,r=z*(.09+spread*(.45+i%4*.079))
      petal(c,p.x+r*Math.cos(a),p.y+r*Math.sin(a)-z*(.34+.39*Math.sin(end*Math.PI)),
        z*(.09+.032*(i%3)),a+7*end,[gold,'#ff4266','#ff96aa'][i%3])
    }
    c.restore()
  }
  c.restore()
}
