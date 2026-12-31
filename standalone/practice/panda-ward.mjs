import {taiji} from './flat.mjs'

const tau=Math.PI*2
const ease=t=>{const k=Math.min(1,Math.max(0,t));return k*k*(3-2*k)}
const jade='#55fbd3',ice='#e1fffa',ink='#103d48'
export const wardHit=.64

export function wardTime(a,time){
  const i=a.fx.findIndex(e=>e.type==='shield'&&e.source===a.uid)
  const hit=a.at[i]??a.impact
  return time<hit?wardHit*(time-a.start)/(hit-a.start):
    wardHit+(1-wardHit)*(time-hit)/(a.finish-hit)
}

export function wardPose(t,dir){
  const hold=ease(t/.16)*ease((1-t)/.16)
  const turn=tau*ease(t/.44),push=ease((t-.36)/.16)*ease((.94-t)/.21)
  const lower=ease((t-.71)/.18)
  const hands=[[-98/420,247/420],[105/420,192/420]].map(([x,y],i)=>{
    const s=i?1:-1
    const a=.168*s*Math.cos(turn),b=.424+.086*s*Math.sin(turn)
    return {x:x+(a-x)*hold+(.36*s-a)*push,
      y:y+(b-y-.072*lower)*hold+(.538-b)*push,
      reach:.82*push,open:push}
  })
  return {hands,sink:.094*hold-.065*push,lean:dir*(.036*push-.017*hold)}
}

// 只读当次实际新增的盾。满盾、后排和其他来源的增益都不补画。
export function wardTargets(events,source,locate){
  const targets=[]
  for(const e of events){
    if(e.type!=='shield'||e.source!==source||!(e.n>0))continue
    const p=locate(e)
    if(p)targets.push({...p,self:e.target===source})
  }
  return targets
}

function seal(c,p,t,z){
  const rise=ease((t-wardHit)/.11),r=z*(p.self?.31:.238)*(.56+.44*rise)
  c.save()
  c.translate(p.x,p.y-z*(.15+.17*rise))
  c.scale(r,r)
  c.beginPath()
  c.moveTo(0,-.94)
  c.quadraticCurveTo(.59,-.62,1,-.65)
  c.bezierCurveTo(1,.35,.78,.71,0,1.08)
  c.bezierCurveTo(-.78,.71,-1,.35,-1,-.65)
  c.quadraticCurveTo(-.59,-.62,0,-.94)
  c.fillStyle='rgba(16,151,141,.32)';c.fill()
  for(const [color,width] of [[ink,.17],[jade,.12],[ice,.042]]){
    c.strokeStyle=color;c.lineWidth=width*(p.self?1.26:1);c.stroke()
  }
  if(p.self){c.beginPath();c.arc(0,0,.635,0,tau);c.strokeStyle=jade;c.lineWidth=.043;c.stroke()}
  taiji(c,0,0,.47,rise*Math.PI,jade,ink)
  c.restore()
}

export function wardScene(c,t,foot,z,targets,dir){
  if(!foot||!(z>0)||t<=0||t>=1)return
  c.save()
  const alpha=c.globalAlpha
  c.lineCap=c.lineJoin='round'
  const radius=z*.81*ease(t/.35)
  if(t<.94){
    c.save();c.translate(foot.x,foot.y);c.scale(radius,radius*.32)
    c.globalAlpha=alpha*.72*ease(t/.14)*ease((.94-t)/.26)
    taiji(c,0,0,.79,dir*tau*t,jade,ink)
    c.rotate(-dir*tau*t*.44)
    for(let i=0;i<8;i++){
      c.rotate(tau/8)
      c.beginPath();c.arc(0,0,1,.048,.73)
      c.strokeStyle=ink;c.lineWidth=.139;c.stroke()
      c.strokeStyle=jade;c.lineWidth=.087;c.stroke()
      c.strokeStyle=ice;c.lineWidth=.024;c.stroke()
    }
    c.restore()
  }
  const flow=ease((t-.4)/(wardHit-.4))
  if(t>.4&&t<.78)for(const p of targets){
    if(p.self)continue
    const dx=p.x-foot.x,dy=p.y-foot.y,l=Math.hypot(dx,dy)||1
    c.globalAlpha=alpha*ease((.78-t)/.14)
    for(const s of [-1,1]){
      c.beginPath()
      for(let i=0;i<=18;i++){
        const u=flow*i/18,arc=z*(.19+s*.086)*Math.sin(u*Math.PI)
        const x=foot.x+u*dx-dy/l*arc,y=foot.y+u*dy+dx/l*arc-z*.15*u**5
        if(i)c.lineTo(x,y)
        else c.moveTo(x,y)
      }
      for(const [color,w] of [[ink,.073],[jade,.052],[ice,.02]]){
        c.strokeStyle=color;c.lineWidth=w*z;c.stroke()
      }
    }
  }
  if(t>=wardHit){
    c.globalAlpha=alpha*ease((1-t)/.094)
    for(const p of targets)seal(c,p,t,p.z||z)
  }
  c.restore()
}

