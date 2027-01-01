import {shadowPrint} from './shadow-pair.mjs'

const tau=Math.PI*2
const ramp=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)))
const ease=x=>x*x*(3-2*x)
const wave=(t,a,b)=>t<=a||t>=b?0:Math.sin(Math.PI*(t-a)/(b-a))

// 分身事件的来源是本体，护盾事件的目标才是本体。不要按结算后的攻击力重新选人。
export function danceRoles(events,timeAt){
  const roles=[]
  let eggs=0
  for(const [i,e] of events.entries()){
    const copy=e.type==='egg'&&e.text==='分身'
    if(!copy&&e.type!=='shield')continue
    // 平面沿用救场首个命中点，护盾与上一条召唤记录同拍生效。
    if(copy)eggs++
    const at=timeAt?timeAt(i):(.78+.115*Math.max(0,eggs-1))/1.19
    roles.push({uid:copy?e.source:e.target,home:copy?e.from:e.to,copy:copy?e.target:null,to:e.to,at})
  }
  return roles
}

export function followPose(t,lead,dir){
  const q=lead?t:ramp(t,.065,1)
  const sway=wave(q,.015,.26)-wave(q,.26,.5)+wave(q,.5,.735)-wave(q,.735,1)
  const beat=Math.abs(sway),power=lead?1:.74
  return {dx:dir*.112*sway*power,lift:power*(.093*beat+.13*wave(q,.745,.97)),
    lean:dir*.26*sway*power,turn:dir*.29*sway,beat}
}

function paw(c,x,y,roll){
  c.save();c.translate(x,y);c.rotate(roll)
  c.fillStyle='#9d48f4';c.strokeStyle='#f4dfff';c.lineWidth=.012
  c.beginPath();c.ellipse(0,.006,.072,.05,0,0,tau);c.fill();c.stroke()
  c.fillStyle='#fbeaff'
  for(const i of [-1,0,1]){
    c.beginPath();c.ellipse(i*.053,-.074+.021*i*i,.021,.029,i*.36,0,tau);c.fill()
  }
  c.restore()
}

export function danceScene(c,t,team,roles,dir){
  if(t<=0||t>=1)return
  const fade=ease(ramp(t,0,.105))*(1-ease(ramp(t,.9,1)))
  for(const {foot,z,lead,cat,center} of team){
    const p=followPose(t,lead,dir)
    c.save()
    // 光圈画在投影层，前排的立牌应遮住后排脚下的光。
    for(const front of team){
      if(front.foot.y<=foot.y||Math.abs(front.center.x-foot.x)>z||
        Math.abs(front.center.y-foot.y)>.77*front.z)continue
      c.beginPath()
      c.rect(foot.x-z,foot.y-z,2*z,2*z)
      c.moveTo(front.center.x+.35*front.z,front.center.y)
      c.ellipse(front.center.x,front.center.y,.35*front.z,.49*front.z,0,0,tau)
      c.clip('evenodd')
    }
    c.translate(foot.x,foot.y);c.scale(z,z)
    c.globalAlpha*=fade
    c.lineWidth=.027;c.strokeStyle='#a34cff'
    const radius=.4+.08*p.beat
    c.beginPath();c.ellipse(0,0,radius,.124,0,0,tau);c.stroke()
    c.lineWidth=.013;c.strokeStyle='#ffe2ff'
    for(const sign of [-1,1]){
      const a=t*tau*1.6+sign*Math.PI/2
      c.beginPath();c.ellipse(0,0,radius,.124,0,a,a+1.9);c.stroke()
    }
    c.restore()
    if(!cat||!lead)continue
    c.save();c.translate(center.x,center.y);c.scale(z,z)
    c.globalAlpha*=fade
    const cross=wave(t,.07,.49)+wave(t,.5,.93)
    c.lineCap='round'
    for(const s of [-1,1]){
      const x=s*(.29-.45*cross),y=.09-.115*cross+s*.053*cross
      c.beginPath();c.moveTo(s*.25,.11);c.quadraticCurveTo(s*.16,.22,x,y)
      c.strokeStyle='#7734dba8';c.lineWidth=.058;c.stroke()
      c.strokeStyle='#eebcff';c.lineWidth=.013;c.stroke()
      paw(c,x,y,s*(.27-.75*cross))
    }
    c.restore()
  }
  for(const role of roles){
    const actor=team.find(u=>u.uid===role.uid)
    if(!actor)continue
    const {foot,z,image,center}=actor
    const end=role.spawn??foot
    const u=ease(ramp(t,role.at-.34,role.at))
    if(t<role.at&&u>0){
      const sheet=shadowPrint(image),pose=followPose(t,false,dir)
      const flank=role.copy&&Math.abs(end.x-foot.x)<.45*z?-.54:-.26
      const x=foot.x+(end.x-foot.x)*u+dir*z*flank*Math.sin(Math.PI*u)
      const y=foot.y+(end.y-foot.y)*u-z*pose.lift
      c.save();c.translate(x,y);c.rotate(pose.lean)
      c.globalAlpha*=Math.min(1,u*3)*(role.copy?1:1-u*u)
      c.shadowColor='#b774ff';c.shadowBlur=.06*z
      if(sheet){
        const h=z*(.39+.61*u),w=h*image.width/image.height
        c.drawImage(sheet,-w/2,-h,w,h)
      }
      c.restore()
    }
    if(role.copy||t<role.at)continue
    const grow=ease(ramp(t,role.at,role.at+.09))
    c.save();c.translate(center.x,center.y);c.scale(z,z)
    c.globalAlpha*=fade
    c.beginPath();c.ellipse(0,0,.43+.08*grow,.56+.05*grow,0,0,tau)
    c.fillStyle='#973aff42';c.fill()
    c.strokeStyle='#8737eb';c.lineWidth=.064;c.stroke()
    c.strokeStyle='#e5bcff';c.lineWidth=.024;c.stroke()
    c.beginPath();c.ellipse(0,0,.46,.55,0,3.6,4.4);c.strokeStyle='#fff';c.stroke()
    c.restore()
  }
}
