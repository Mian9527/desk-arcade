const ramp=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)))
const smooth=t=>t*t*(3-2*t)
const pulse=(x,a,b)=>Math.sin(Math.PI*ramp(x,a,b))

// 以实际跳斩为准。起手时锁定的近敌不一定是最后选中的残血目标。
export function dashHit(events,uid){
  const i=events.findIndex(e=>e.type==='slash'&&e.source===uid)
  if(i<0)return null
  const hit=events[i]
  const refund=events.some(e=>e.type==='out'&&e.target===hit.target&&e.source===uid&&
    e.mana?.some(([id,mp])=>id===uid&&mp>0))
  return {i,hit,refund}
}

export function dashPose(q,r,refund){
  const load=pulse(q,0,.59),travel=smooth(ramp(q,.51,1))
  const drive=smooth(ramp(q,.53,.96))*(1-smooth(ramp(r,0,.53)))
  const stretch=pulse(q,.42,.99)
  const toss=refund?pulse(r,.14,.94):0
  return {travel,drive,load,stretch,toss,lean:.58*drive-.19*load-.14*toss,
    flash:pulse(q,.19,.51),cut:ramp(q,.82,1)+r*2,returning:refund?ramp(r,.1,.95):0}
}

export function dashFrame(a,time){
  const {i,refund}=a.dash,at=a.at[i]
  return dashPose(ramp(time,a.start,at),ramp(time,at,a.finish),refund)
}

export function flatDash(main,points,t){
  if(main.type!=='skill'||main.moveId!==16)return
  const dash=dashHit(main.events,main.source)
  if(!dash)return
  const {hit,refund}=dash,start=points[main.from],end=points[main.origin],target=points[hit.to]
  const z=end.printSize||Math.min(end.w,end.h)
  const p=dashPose(ramp(t,0,.67),ramp(t,.67,1),refund)
  const dir=Math.sign(target.x-end.x)||(main.side?-1:1)
  const x=(start.x-end.x)*(1-p.travel)+dir*.22*z*p.drive
  const y=(start.y-end.y)*(1-p.travel)-.36*z*p.stretch
  return {p,dir,x,y,z,target,center:{x:end.x+x,y:end.y+y}}
}

// 同一组局部坐标供平面棋盘与三维投影使用。
export function dashLight(c,p,eyes,hair,target,chest,z,dir){
  c.save()
  c.lineCap='round'
  const line=(x,y,u,v,w,color)=>{
    c.strokeStyle=color;c.lineWidth=w*z
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  if(p.flash>0){
    const d=z*p.flash
    c.shadowColor='#8adaff';c.shadowBlur=d*.08
    line(eyes.x-.28*d,eyes.y,eyes.x+.28*d,eyes.y,.024,'white')
    line(eyes.x+.09*d,eyes.y-.09*d,eyes.x+.04*d,eyes.y+.09*d,.022,'white')
    c.shadowBlur=0
  }
  if(p.stretch>0)for(const i of [-1,0,1]){
    const y=hair.y+i*z*.074
    line(hair.x-dir*z*.15,y,hair.x-dir*z*(.15+(.8-.26*Math.abs(i))*p.stretch),y+.06*z,.017,'#c6ebff')
  }
  if(p.cut>0&&p.cut<2){
    const t=p.cut/2
    c.save()
    c.globalAlpha*=Math.sin(Math.PI*t)
    c.translate(target.x,target.y);c.scale(dir*z,z)
    c.rotate(-.78+.98*t)
    c.beginPath();c.moveTo(-.55,.35)
    c.quadraticCurveTo(-.16,-.39,.48,-.45)
    c.quadraticCurveTo(-.18,-.24,-.55,.35)
    c.shadowColor='#81dfff';c.shadowBlur=z*.07
    c.fillStyle='#f6fcff';c.fill()
    c.strokeStyle='#b6e3ff';c.lineWidth=.012;c.stroke()
    c.restore()
  }
  if(p.returning>0&&p.returning<1){
    c.shadowColor='#ffad1a';c.shadowBlur=z*.07
    for(let i=0;i<7;i++){
      const t=ramp(p.returning,i*.04,.74+i*.04),s=Math.sin(Math.PI*t)
      if(!s)continue
      const x=target.x+(chest.x-target.x)*t+dir*s*z*.08*Math.cos(i*3)
      const y=target.y+(chest.y-target.y)*t+s*z*(i-3)*.126
      line(x,y,x+dir*.091*z*s,y-.025*z*s,.034*s,'#ffe569')
    }
  }
  c.restore()
}
