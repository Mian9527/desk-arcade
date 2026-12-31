import {note} from './sing-shot.mjs'

const tau=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const pulse=(t,a,b)=>Math.sin(Math.PI*clamp((t-a)/(b-a)))
export const orderImpact=.67
// 1 为实际命中，2 为收势结束。全程只读时间，便于复盘回拖。
export function orderTime(t,start,impact,finish){
  return t<impact?clamp((t-start)/(impact-start)):1+clamp((t-impact)/(finish-impact))
}
export function orderPose(q,side){
  const ask=ease(q/.13)*(1-ease((q-.42)/.21))
  const load=ease((q-.37)/.21)*(1-ease((q-.57)/.15))
  const belt=ease((q-.56)/.16)*(1-ease((q-.91)/.73))
  return {lean:(side?-1:1)*(-.065*ask+.22*load-.23*belt+.047*pulse(q,1.47,1.98)),
    nod:.15*pulse(q,.26,.46)-.094*load+.08*belt,
    turn:-.36*load+.39*belt-.07*pulse(q,1.25,1.9),
    palm:ask*(.26+.102*Math.sin(q*34))}
}

function coin(c,x,y,r,spin){
  c.save();c.translate(x,y);c.rotate(.24*Math.sin(spin))
  const w=r*(.24+.76*Math.abs(Math.cos(spin)))
  for(const [dy,color] of [[.17,'#8d390a'],[0,'#ffbc19']]){
    c.beginPath();c.ellipse(0,dy*r,w,r,0,0,tau)
    c.fillStyle=color;c.fill()
    c.strokeStyle=dy?'#572209':'#fff497';c.lineWidth=r*.16;c.stroke()
  }
  c.scale(w,r);c.rotate(Math.PI/4)
  c.fillStyle='#fffcd1';c.fillRect(-.4,-.4,.8,.8)
  c.restore()
}

export function orderScene(c,q,z,mic,palm,target){
  if(!mic||!palm||!(z>0)||q<=0||q>=2)return
  c.save();c.translate(mic.x,mic.y);c.scale(z,z)
  c.lineCap=c.lineJoin='round'
  const alpha=c.globalAlpha
  const px=(palm.x-mic.x)/z,py=(palm.y-mic.y)/z
  if(q<.59)for(let i=0;i<3;i++){
    const t=clamp((q-.055-.078*i)/.189)
    if(!t)continue
    c.globalAlpha=alpha*ease(t*5)*(1-ease((q-.46)/.13))
    coin(c,px+.085*(i-1),py-.072-.057*i-.77*(1-t*t),.077,(1-t)*7)
  }
  const load=pulse(q,.36,.77)
  if(load>0){
    c.globalAlpha=alpha*load
    for(let i=0;i<8;i++){
      const a=i*tau/8+q,d=.33-.12*load
      c.beginPath();c.moveTo(d*Math.cos(a),d*Math.sin(a))
      c.lineTo((d+.094)*Math.cos(a),(d+.094)*Math.sin(a))
      c.strokeStyle=i%2?'#ffbc19':'#fff7ac';c.lineWidth=.029;c.stroke()
    }
  }
  if(!target||q<.63){c.restore();return}
  const x=(target.x-mic.x)/z,y=(target.y-mic.y)/z
  const d=Math.hypot(x,y),travel=clamp((q-.63)/.37),age=q-1
  c.save();c.rotate(Math.atan2(y,x))
  // 波峰到达目标时才炸开。后续波纹在原路径内消散。
  for(let i=0;i<5;i++){
    const u=travel-i*.123+Math.max(0,age)*.74
    if(u<=0||u>1)continue
    const h=.1+.39*u
    c.globalAlpha=alpha*ease(u*9)*(1-ease(age/.37))
    for(const [color,width] of [['#ff820084',.106],['#ffcf28',.058],['#fffaca',.022]]){
      c.beginPath();c.ellipse(u*d-h*.35,0,h*.38,h,0,0,tau)
      c.strokeStyle=color;c.lineWidth=width;c.stroke()
    }
    if(i===0||i===3)continue
    const v=h*(i%2?.64:-.72)
    if(i===2)coin(c,u*d,v,.089,q*24)
    else note(c,u*d,v,.15,'#fff16a',.22)
  }
  c.restore()
  if(age>=0){
    const r=Math.sqrt(age)
    c.globalAlpha=alpha*(1-ease(age/.76))
    c.beginPath();c.arc(x,y,.12+.54*r,0,tau)
    c.strokeStyle='#fff3a0';c.lineWidth=.06*(1-age);c.stroke()
    c.globalAlpha=alpha*(1-ease((age-.36)/.62))
    for(let i=0;i<12;i++){
      const a=i*tau/12+.37*r,span=.1+(.6+.16*(i%3))*r
      const dx=x+span*Math.cos(a),dy=y+span*Math.sin(a)+age*(age-.43)*.49
      if(i%2)note(c,dx,dy,.134,'#ffed61',.54*Math.sin(a))
      else coin(c,dx,dy,.087,age*11+i)
    }
  }
  c.restore()
}
