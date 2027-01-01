const tau=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}

export function sleepyPose(t){
  const nod=ease((t-.25)/.085)-ease((t-.335)/.17)
  return {lean:.16*Math.sin(6*Math.PI*t)*(1-ease((t-.18)/.17)),nod}
}

// 仅记录画面归属。跨拍读取实际剩余眩晕，不把渲染数据写入战斗存档。
const sleeping=new WeakMap()
function frozen(f){
  const ids=new Set()
  f.fx?.forEach((e,i)=>{
    if(e.type!=='skill'||e.moveId!==33)return
    for(const v of f.fx.slice(i+1,i+1+e.span))
      if(v.type==='stun'&&v.source===e.source)ids.add(v.target)
  })
  return ids
}
export function sleepCarry(before,after){
  if(!before||before===after)return []
  const prior=sleeping.get(before)??frozen(before)
  const next=frozen(after),carry=[]
  for(const id of prior){
    const u=after.units.find(v=>v.uid===id)
    if(!u?.hp||next.has(id)||!before.units.some(v=>v.uid===id&&v.stun))continue
    carry.push({id,pos:u.pos,wake:!u.stun})
    if(u.stun)next.add(id)
  }
  if(next.size)sleeping.set(after,next)
  return carry
}

export function sleepHits(events,uid,at){
  const hits=[]
  events.forEach((e,i)=>{
    if(e.type!=='clock'||e.source!==uid)return
    const j=events.findIndex(v=>v.source===uid&&v.type==='stun'&&v.target===e.target)
    const time=at?at(i):(.63+.105*hits.length)/.94
    hits.push({event:e,time,freeze:j<0?Infinity:at?at(j):time})
  })
  return hits
}

function line(c,color,w,x,y,u,v){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function dial(c,r,t){
  c.beginPath();c.arc(0,0,r,0,tau)
  c.fillStyle='#128cd85c';c.fill()
  c.lineWidth=.025;c.strokeStyle='#8ffaff';c.stroke()
  for(let i=0;i<12;i++){
    const a=tau*i/12,x=r*Math.cos(a),y=r*Math.sin(a)
    line(c,'#efffff',i%3?.011:.022,.79*x,.79*y,x,y)
  }
  const a=-Math.PI/2-t*Math.PI/6
  line(c,'#fff',.027,0,0,r*.81*Math.cos(a),r*.81*Math.sin(a))
  line(c,'#eaffff',.027,0,0,.38*r,.29*r)
}

export function iceShell(c,p,z,age,breakup){
  if(!p||age<0||breakup>=1)return
  const rise=ease(age/.095),split=clamp(breakup)
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  c.globalAlpha*=1-split
  c.save();c.scale(1,.34);dial(c,.38+.09*rise,1);c.restore()
  for(let i=-2;i<=2;i++){
    const x=i*.122+split*i*.15,y=split*(.55*split-.45+.1*(i%2))
    const h=(.36+.14*Math.abs(i))*rise*(1-.62*split),w=.114*(1-.48*split)
    c.beginPath();c.moveTo(x-w,y);c.lineTo(x-w*.8,y-h*.72)
    c.lineTo(x+i*.029,y-h);c.lineTo(x+w,y-h*.62);c.lineTo(x+w*.76,y)
    c.closePath();c.fillStyle=i%2?'#3edbff92':'#a5efffc4';c.fill()
    c.lineWidth=.012;c.strokeStyle='#dbffff';c.stroke()
    line(c,'#ffffffbb',.013,x+i*.029,y-h,x+.04,y-h*.17)
  }
  if(!split){
    c.font='italic 900 '+Math.max(12,Math.round(z*.17))+'px sans-serif'
    c.scale(1/z,1/z)
    c.strokeStyle='#07366d';c.lineWidth=3;c.fillStyle='#caffff'
    const y=-z*(.88+.045*Math.sin(16*age))
    c.strokeText('Zzz',-z*.36,y);c.fillText('Zzz',-z*.36,y)
  }
  c.restore()
}

export function snoozeScene(c,t,z,face,hits,preview){
  if(!face||!z)return
  c.save();c.lineCap=c.lineJoin='round'
  c.save();c.translate(face.x,face.y);c.scale(z,z)
  c.globalAlpha*=ease((t-.17)/.16)*(1-ease((t-.51)/.17))
  dial(c,.2+.057*ease(t/.33),ease((t-.31)/.19))
  c.restore()
  for(const {point,time,freeze,size=z} of hits){
    if(!point)continue
    const dx=point.x-face.x,dy=point.y-.4*size-face.y
    const q=(t-.48)/(time-.48)
    if(q>0&&q<1.42){
      for(let i=0;i<12;i++){
        const u=q-i*.034
        if(u<0||u>1)continue
        const x=face.x+dx*u,y=face.y+dy*u-z*.31*Math.sin(Math.PI*u)
        c.beginPath();c.arc(x,y,z*(.077-i*.005),0,tau)
        c.fillStyle=i===0?'#eaffff':i%2?'#86ffffb8':'#13beff99';c.fill()
      }
    }
    if(t>=time&&t<time+.105){
      const k=(t-time)/.105
      c.save();c.translate(point.x,point.y-.4*size);c.scale(size,size)
      for(let i=0;i<8;i++){
        const a=i*tau/8,x=Math.cos(a),y=Math.sin(a)
        line(c,'#bfffff',.033*(1-k),x*k*.43,y*k*.43,x*(.2+k*.26),y*(.2+k*.26))
      }
      c.restore()
    }
    iceShell(c,point,size,t-freeze,preview?(t-.89)/.11:0)
  }
  c.restore()
}
