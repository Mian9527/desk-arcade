import {gooseFlash} from './alley.mjs'
import {gooseBody} from './goose-peck.mjs'

// 只读合拍自己的事件段。击退可能被挡住、直接击倒目标或因反击而中断。
export function boostHits(events,uid,partner,f){
  const first=events.findIndex(e=>e.source===uid&&e.type==='steam')
  if(first<0)return null
  const target=events[first].target
  const crash=events.findIndex((e,i)=>i>first&&e.source===uid&&e.type==='burst'&&e.target===target)
  const stun=events.some(e=>e.source===uid&&e.type==='stun'&&e.target===target)
  const side=events[first].side
  const interrupted=events.some(e=>(e.target===uid||e.target===partner)&&(e.type==='out'||e.type==='revive'))
  const front=interrupted?[]:f.units.filter(u=>u.hp&&u.side===side&&u.haste>=f.beat+2&&
    (side?7-u.pos%8:u.pos%8)>=2).map(({uid,pos})=>({uid,pos}))
  const hits=[first,crash].filter(i=>i>=0).map(i=>({
    event:events[i],damage:events[i].n,crash:i===crash,end:i===first?.58:.735
  }))
  return {first,crash,target,front,hits,stun}
}

const progress=(x,a,b)=>Math.min(1,Math.max(0,(x-a)/(b-a)))
const ease=(x,a,b)=>{const u=progress(x,a,b);return u*u*(3-2*u)}
const mix=(a,b,t)=>a+(b-a)*t
const tau=Math.PI*2

// 只改变演出取样，不改变实战出手时间。第二段仅在记录有碰撞时对齐。
export function boostTime(a,time){
  const hit=a.at[a.boost.first],crash=a.at[a.boost.crash]??Math.min(hit+.16,a.finish)
  if(time<=hit)return .58*progress(time,a.start,hit)
  if(time<=crash)return mix(.58,.735,progress(time,hit,crash))
  return mix(.735,1,progress(time,crash,a.finish))
}

export function boostPose(t){
  const glare=ease(t,.01,.14)*(1-ease(t,.19,.32))
  const jet=ease(t,.18,.32)*(1-ease(t,.56,.72))
  const spread=ease(t,.18,.4)*(1-ease(t,.76,.99))
  const drive=ease(t,.34,.58)*(1-ease(t,.62,.945))
  const lift=Math.sin(Math.PI*progress(t,.34,.58))+.6*Math.sin(Math.PI*progress(t,.63,.94))
  return {glare,jet,spread,drive,lift}
}

function steam(c,a,b,t,amount,z){
  if(!amount)return
  c.save()
  c.globalAlpha*=amount
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1
  c.translate(a.x,a.y)
  c.rotate(Math.atan2(dy,dx))
  c.scale(z,z)
  const span=d/z*ease(t,.18,.33)
  for(const [width,color] of [[.14,'#63daff80'],[.073,'#e4fdff'],[.031,'white']]){
    c.beginPath();c.moveTo(0,0);c.lineTo(span,0)
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  for(let j=0;j<17;j++){
    const u=(t*4+j*.381)%1,r=.015+u*u*.085
    const y=Math.sin(j*5+u*5)*(.025+.13*u)
    c.beginPath();c.ellipse(u*span,y,r*1.32,r,0,0,tau)
    c.fillStyle=j%3?'#f3ffffcc':'#9fdef5ca';c.fill()
  }
  c.restore()
}

function collision(c,point,z,age,stun,shift){
  if(age<0||age>.265)return
  const u=age/.265
  c.save()
  c.translate(point.x,point.y);c.scale(z,z)
  c.globalAlpha*=1-ease(u,.5,1)
  c.save()
  c.translate(shift.x,shift.y)
  c.scale(.69,.69)
  for(let i=0;i<12;i++){
    c.save()
    c.rotate(tau*i/12)
    c.translate(.08+.54*Math.sqrt(u)*(i%2?.7:1),0)
    if(i%2){
      c.rotate(u*3+i)
      c.fillStyle='white';c.lineWidth=.012;c.strokeStyle='#6597ae'
      c.beginPath();c.moveTo(-.115,0);c.quadraticCurveTo(.02,-.105,.11,-.012)
      c.quadraticCurveTo(.04,.066,-.115,0);c.fill();c.stroke()
      c.beginPath();c.moveTo(-.13,.014);c.lineTo(.04,-.012);c.stroke()
    }else{
      c.fillStyle='#efffffcc';c.beginPath()
      c.arc(0,0,.062+.058*u,0,tau);c.arc(.083,.043,.067,0,tau);c.fill()
    }
    c.restore()
  }
  c.restore()
  if(stun)for(let i=0;i<3;i++){
    const a=i*tau/3+u*5
    c.save();c.translate(.25*Math.cos(a),-.50+.055*Math.sin(a));c.rotate(a)
    c.beginPath()
    for(let j=0;j<10;j++){
      const r=j%2?.033:.08
      c.lineTo(r*Math.cos(j*tau/10),r*Math.sin(j*tau/10))
    }
    c.closePath();c.lineWidth=.011;c.strokeStyle='#80420e';c.fillStyle='#ffe953';c.stroke();c.fill();c.restore()
  }
  c.restore()
}

function tailwind(c,p,z,t){
  if(t<=.74)return
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  c.globalAlpha*=ease(t,.74,.8)*(1-ease(t,.925,1))
  for(let i=0;i<3;i++){
    const q=((t-.74)*5+i/3)%1
    c.strokeStyle=i===1?'#ecfff5':'#3ef9d2';c.lineWidth=.024
    c.beginPath();c.ellipse(0,-.04-.18*q,.37-.07*q,.08,.03,q*tau+i*2,q*tau+i*2+4);c.stroke()
    const x=i===1?.33:-.32,y=-.1-.24*q
    c.beginPath();c.moveTo(x-.05,y+.055);c.lineTo(x,y);c.lineTo(x+.05,y+.055);c.stroke()
  }
  c.restore()
}

// 两种棋盘都传入投影后的脚底和命中格，旋转壶身的同时绕同一点旋转壶嘴。
export function boostScene(c,art,pot,goose,hit,wall,front,z,t,data,side,tier=1){
  if(!art?.pot?.naturalWidth||!art.goose?.naturalWidth||!z)return
  const {glare,jet,spread,drive,lift}=boostPose(t)
  const dir=Math.sign(goose.x-pot.x)||side,forward=Math.sign(hit.x-goose.x)||side
  const pitch=dir*(.14*glare-.12*jet+.022*jet*Math.sin(113*t))
  const px=pot.x+dir*z*(.055*glare-.066*jet),py=pot.y
  const spout={x:px+z*(dir*.286*Math.cos(pitch)+.75*Math.sin(pitch)),
    y:py+z*(dir*.286*Math.sin(pitch)-.75*Math.cos(pitch))}
  const dx=hit.x-goose.x,dy=hit.y-goose.y,len=Math.hypot(dx,dy)||1
  const reach=Math.max(0,len-(Math.abs(dy)>Math.abs(dx)?.74:.55)*z)*drive
  const gx=goose.x+dx/len*reach-dir*z*(.058*glare+.052*jet*(1-drive))
  const gy=goose.y+dy/len*reach-z*(.14*lift+.045*drive)
  c.save()
  c.lineJoin=c.lineCap='round'
  c.save();c.translate(px,py);c.rotate(pitch);c.scale(-dir,1)
  c.drawImage(art.pot,-.5*z,-z,z,z);c.restore()
  steam(c,spout,{x:gx-dir*.21*z,y:gy-.47*z},t,jet,z)
  c.save()
  c.translate(gx,gy)
  c.scale(1,1-.042*spread*(1-drive))
  c.rotate(-.13*dir*glare+forward*(.14*drive-.09*lift))
  c.scale(z/432,z/432)
  gooseBody(c,art.goose,spread,.53*drive,tier)
  c.save()
  c.translate(3,-228-9*drive)
  c.rotate(-dir*.34*glare-forward*.19*drive)
  if(tier>1)c.drawImage(art.goose,0,0,art.goose.naturalWidth,art.goose.naturalHeight*166/432,-179,-204,352,166)
  else c.drawImage(art.goose,0,0,352,206,-179,-204,352,206)
  c.restore();c.restore()
  if(drive>0)gooseFlash(c,tier,gx-forward*.21*z,gy-.43*z,.61*z*drive,forward,t)
  if(glare>.05){
    // 视线短暂交锋，蒸汽出现前收掉亮点。
    c.save()
    const x=(px+gx)/2,y=(py+gy)/2-.70*z
    c.translate(x,y);c.scale(z*glare,z*glare)
    c.fillStyle='#ffe069';c.strokeStyle='#9e4a16';c.lineWidth=.01
    c.beginPath()
    for(let i=0;i<8;i++){
      const r=i%2?.021:.084
      c.lineTo(r*Math.cos(i*tau/8),r*Math.sin(i*tau/8))
    }
    c.closePath();c.stroke();c.fill();c.restore()
  }
  if(t>=.58&&t<.71){
    const u=(t-.58)/.13
    gooseFlash(c,tier,hit.x-forward*.14*z,hit.y-.49*z,z*.52*Math.sin(Math.PI*u),forward,t)
    c.save();c.translate(hit.x-forward*.17*z,hit.y-.51*z);c.scale(z,z)
    c.globalAlpha*=1-u
    c.scale(.64,.64)
    for(let i=0;i<9;i++){
      c.rotate(tau/9);c.fillStyle=i%2?'#fff8c9':'#ffad27'
      c.beginPath();c.moveTo(.055+.16*u,0);c.lineTo(.17+.15*u,-.035)
      c.lineTo(.31+.17*u,0);c.lineTo(.17+.15*u,.035);c.fill()
    }
    c.restore()
  }
  if(wall){
    const dx=hit.x-pot.x,dy=hit.y-pot.y,d=Math.hypot(dx,dy)||1
    collision(c,{x:wall.x,y:wall.y-.5*z},z,t-.735,data.stun,{x:.49*dx/d,y:.35*dy/d})
  }
  for(const p of front)if(p)tailwind(c,p,z,t)
  c.restore()
}
