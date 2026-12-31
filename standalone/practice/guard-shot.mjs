import {orbit,strand,thunderSeal} from './whip-shot.mjs'
import {taiji} from './flat.mjs'

const tau=Math.PI*2
const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>{const v=clamp(t);return v*v*(3-2*v)}
const mix=(x,y,t)=>x+(y-x)*t
export const guardContact=.78/1.19
export const guardEnd=.81

// 单机由队长和本场剩余救场次数还原。联机只在展示层沿用同一轮已见的救场记录。
export function guardRoster(f,leader,previous=[]){
  if(!f)return []
  const sides=new Set()
  if(leader===3&&f.cues<1+Number(!!f.perks?.includes('encore')))sides.add(0)
  for(const [uid,kind,id] of f.turns??[])if(kind==='cue'&&id===3){
    const caster=f.units.find(u=>u.uid===uid)
    if(caster)sides.add(caster.side)
  }
  if(!sides.size)return previous
  return f.units.filter(u=>previous.includes(u.uid)||sides.has(u.side)&&u.mods?.thorns>=60)
    .map(u=>u.uid)
}

export function guardReturns(f,members){
  const pairs=new Map()
  if(!members?.length)return pairs
  let attack=null
  for(let i=0;i<f.fx.length;i++){
    const e=f.fx[i]
    if(e.span!=null){i+=e.span;attack=null;continue}
    if(e.type==='heal')continue
    if(attack&&e.type==='reflect'&&e.source===attack.target&&e.target===attack.source)pairs.set(attack,e)
    attack=(e.type==='hit'||e.type==='crit')&&members.includes(e.target)?e:null
  }
  return pairs
}

export function guardPose(t,side){
  const guard=ease(t/.185)*ease((1-t)/.205)
  const turn=tau*ease((t-.17)/.39)
  const push=ease((t-.52)/.135)*ease((.90-t)/.164)
  const hands=[[-153/674,339/674],[140/674,274/674]].map(([x,y],i)=>{
    const s=i?1:-1
    const cx=s*.219*Math.cos(turn)+side*.036,cy=.475+s*.158*Math.sin(turn)
    return {x:mix(x,mix(cx,side*.245+s*.126,push),guard),
      y:mix(y,mix(cy,.506+s*.073,push),guard),reach:.28*guard+.48*push}
  })
  return {hands,lean:side*(.163*push-.06*guard),sink:.079*guard-.06*push}
}

const disk=(c,p,r,a)=>taiji(c,p.x,p.y,r,a,'#d7aaff','#491082')
const local=(p,z)=>({x:p.x/z,y:p.y/z})

// 护盾只随加盾记录亮起。护盾到达上限时仍可获得反伤，但不虚构新增盾值。
export function guardScene(c,t,z,hands,team,star=1){
  if(!(z>0)||t<=0||t>=1||hands.some(p=>!p))return
  const [l,r]=hands.map(p=>local(p,z))
  const center={x:(l.x+r.x)/2,y:(l.y+r.y)/2}
  const phase=t*54,cast=ease((t-.51)/(guardContact-.51))
  c.save();c.scale(z,z);c.lineCap=c.lineJoin='round'
  const alpha=c.globalAlpha
  if(t<.76){
    c.globalAlpha=alpha*ease(t/.1)*ease((.76-t)/.12)
    for(const hand of [l,r])orbit(c,hand,.091,.074,phase,.027,star)
    if(t<.31){
      const gather=ease(t/.31)
      for(let i=0;i<6;i++){
        const a=i*tau/6+gather*1.45,d=.86-.68*gather
        const tip={x:center.x+d*Math.cos(a),y:center.y+d*.7*Math.sin(a)}
        strand(c,tip,i%2?l:r,.125,phase+i,.021*(1-gather),1,star)
      }
    }
    const radius=.17*ease((t-.11)/.17)+.08*cast
    if(radius>0){
      orbit(c,center,radius*1.23,radius*1.23,phase,.022,star)
      thunderSeal(c,star,center,radius*1.38,t)
      disk(c,center,radius,tau*ease((t-.135)/.48))
    }
  }
  if(t>.51){
    const rest=clamp((t-guardContact)/(1-guardContact))
    const wave=cast*.72+rest*.61
    c.globalAlpha=alpha*(1-rest)*.67
    orbit(c,center,wave,wave*.54,phase,.035,star)
    for(const {point,shield,size} of team){
      if(!point)continue
      const p=local(point,z)
      const span=(size||z)/z
      if(rest<.32){
        c.globalAlpha=alpha*ease(cast*3)*ease(1-rest/.32)
        strand(c,center,p,.13,phase,.034,cast,star)
      }
      if(t<guardContact)continue
      const grow=.8+.2*ease(rest/.18)+.11*Math.sin(Math.PI*ease(rest/.26))
      c.globalAlpha=alpha*ease((1-rest)/.42)
      if(shield){
        const radius=span*.47*grow
        c.beginPath();c.ellipse(p.x,p.y,radius,radius*1.12,0,0,tau)
        c.fillStyle=star===2?'#34d7ff31':star===3?'#ffbd3931':'#a458ff31';c.fill()
        orbit(c,p,radius,radius*1.12,phase,.026,star)
      }
      thunderSeal(c,star,{x:p.x,y:p.y+.18*span},.205*grow*span,t)
      disk(c,{x:p.x,y:p.y+.18*span},.145*grow*span,rest*2.2)
    }
  }
  c.restore()
}

export function returnArc(c,age,z,source,target,star=1){
  if(!source||!target||!(z>0)||age<0||age>=1)return
  const a=local(source,z),b=local(target,z)
  c.save();c.scale(z,z);c.lineJoin=c.lineCap='round'
  c.globalAlpha*=ease((1-age)/.44)
  disk(c,a,.17+.071*Math.sin(Math.PI*age),age*tau)
  strand(c,a,b,.105,age*27,.052,ease(age/.47),star)
  if(age>.44)orbit(c,b,.11+.23*(age-.44),.14,age*38,.025,star)
  c.restore()
}
