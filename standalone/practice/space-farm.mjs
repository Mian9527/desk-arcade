import {saucer} from './mothership.mjs'
import {newborn} from './egg-bomb.mjs'

const tau=Math.PI*2
const clamp=t=>Math.min(1,Math.max(0,t))
const ease=t=>{const u=clamp(t);return u*u*(3-2*u)}
const mix=(a,b,t)=>a+(b-a)*t

export function farmPose(t){
  const open=ease(t/.26)*(1-ease((t-.81)/.18))
  return {open,lift:.17*ease(t/.25)*(1-ease((t-.82)/.18)),nod:0}
}

// 战报中的蛋既可能是伤害也可能是孵化。被盾挡下的蛋仍落到目标格。
export function farmEvents(events,uid,center){
  const list=[]
  for(const [i,event] of events.entries()){
    if(event.type!=='egg'||event.source!==uid)continue
    const p=event.to
    const near=Math.abs((p>>3)-(center>>3))<=1&&Math.abs(p%8-center%8)<=1
    list.push({event,i,kind:newborn(event)?'chick':near?'gold':'white'})
  }
  return list
}

export function farmScene(c,t,z,head,hits,width){
  if(!head||!z||t<=0||t>=1)return
  const targets=hits.filter(h=>h.kind!=='chick'&&h.point)
  if(!targets.length)return
  const {open}=farmPose(t),w=Math.min(3.16*z,width*.45)
  const cx=targets.reduce((sum,h)=>sum+h.point.x,0)/targets.length
  const top=Math.min(...targets.map(h=>h.point.y))
  const x=mix(head.x,Math.max(w*.54,Math.min(width-w*.54,cx)),open)
  const y=mix(head.y,Math.max(.32*w,top-1.29*z),open)-.06*z*Math.sin(Math.PI*open)
  const gate=ease((t-.23)/.11)*(1-ease((t-.68)/.14))
  const hull=ease((open-.52)/.48)
  c.save()
  c.lineCap=c.lineJoin='round'
  function oval(x,y,a,b,color,line=0,angle=0){
    c.beginPath();c.ellipse(x,y,a,b,angle,0,tau)
    if(line){c.strokeStyle=color;c.lineWidth=line;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function beam(x1,y1,x2,y2,r,color){
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2-r,y2);c.lineTo(x2+r,y2)
    c.closePath();c.fillStyle=color;c.fill()
  }
  for(const [i,h] of targets.entries()){
    const {x:tx,y:ty}=h.point,gold=h.kind==='gold'
    const color=gold?'#ffca3c':'#e0ebff',age=t-h.end
    const start=x+w*((i%5)-2)*.108
    const scan=ease((t-.24-.085*i/targets.length)/.09)*(1-ease((age+.17)/.13))
    if(scan>0){
      c.save();c.globalAlpha*=scan
      beam(start,y+.09*w,tx,ty+.33*z,.21*z,'#bf50ff5c')
      beam(start,y+.09*w,tx,ty+.33*z,.042*z,'#e8adffad')
      c.translate(tx,ty+.33*z);c.scale(z,z*.55)
      oval(0,0,.31,.31,color,.024)
      oval(0,0,.21,.21,'#ff408e',.019)
      for(let j=0;j<4;j++){
        c.rotate(tau/4);c.beginPath();c.moveTo(.17,0);c.lineTo(.39,0)
        c.strokeStyle='#fff6ed';c.lineWidth=.025;c.stroke()
      }
      c.restore()
    }
    if(age>=-.235&&age<0){
      const u=clamp(1+age/.235),v=u*u
      const sy=y+w*.085
      c.save();c.translate(mix(start,tx,v),mix(sy,ty,v))
      c.rotate(-Math.atan2(tx-start,ty-sy))
      const r=z*(gold?.208:.138)*ease(u/.23)
      c.scale(r,r)
      for(const [k,col] of [[1.27,'#872effb0'],[.95,'#239bff'],[.58,'#98ffff']])
        beam(0,-1-3.5*u*k,0,.2,k,col)
      oval(0,0,1,1.26,'#261441')
      oval(0,0,.88,1.13,gold?'#f3980d':'#b0c4ed')
      oval(-.12,-.13,.73,.92,gold?'#ffda46':'#fff9eb')
      oval(-.4,-.54,.17,.31,'white',0,.48)
      c.restore()
    }
    if(age>=0&&age<.18){
      const u=age/.18,r=Math.sqrt(u)
      c.save();c.translate(tx,ty);c.scale(z,z);c.globalAlpha*=1-u
      oval(0,0,.24+r*.47,.11+r*.24,'#ffb612',.09*(1-u))
      oval(0,0,.17+r*.43,.08+r*.21,'#fff3a1',.031)
      oval(0,0,.31*(1-u),.27*(1-u),'#ffed7a')
      for(let j=0;j<9;j++){
        const a=j*tau/9+i
        c.save();c.translate(.48*r*Math.cos(a),.42*r*Math.sin(a)+.27*u*u)
        c.rotate(a+u*6);c.beginPath();c.moveTo(-.069,0);c.lineTo(.01,-.089)
        c.lineTo(.056,-.027);c.lineTo(.019,.047);c.closePath()
        c.fillStyle=j%2?color:'#fff9eb';c.fill();c.restore()
      }
      c.restore()
    }
  }
  if(hull<1){
    c.save();c.globalAlpha*=1-hull
    oval(x,y,z*(.33+open*.51),z*(.067+.13*open),'#ef9812',z*.044,-.317)
    oval(x,y,z*(.33+open*.51),z*(.067+.13*open),'#fff5b4',z*.014,-.317)
    c.restore()
  }
  if(hull>0){
    c.save();c.globalAlpha*=hull
    saucer(c,x,y,w*(.53+.47*hull),gate,t*31)
    c.restore()
  }
  for(const h of hits)if(h.kind==='chick'&&h.point&&t>=h.end){
    const u=clamp((t-h.end)/(1-h.end))
    if(u<.95)saucer(c,h.point.x,h.point.y,z*.56*(1-ease((u-.62)/.33)),0,t*43,true)
  }
  c.restore()
}
