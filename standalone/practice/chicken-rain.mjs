import {fringeEgg,bibChick} from './chicken-screen.mjs'

const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const pulse=x=>Math.sin(Math.PI*clamp(x))
const tau=2*Math.PI
const gold='#ffdc64',cream='#fff8e1',violet='#9534fd'

// 空投和出生都是 egg，只有前者消耗敌方体力。按来源保留格挡、双倍孵化和空位限制。
export function chickenRain(events,lead,mate){
  const hits=[],births=[]
  for(const [i,event] of events.entries()){
    if(event.type!=='egg')continue
    if(event.source===lead)hits.push({i,event,damage:event.n})
    if(event.source===mate&&event.text==='破壳')births.push({i,event,hit:hits.at(-1)})
  }
  hits.forEach((h,i)=>h.end=.57+.112*i/Math.max(1,hits.length-1))
  for(const b of births)b.end=b.hit?.end??.68
  return {hits,births}
}

export function shoulder(t){
  const push=ease((t-.239)/.082)*(1-ease((t-.33)/.117))
  return {lean:.09*pulse(t/.25)-.31*push,turn:.79*pulse((t-.19)/.237),push}
}

// 从弹幕大王原画裁出双拳，拳套随上臂绕肩抬起。
export function cheerPrint(image){
  const canvas=document.createElement('canvas')
  canvas.width=320;canvas.height=440
  const c=canvas.getContext('2d'),base=document.createElement('canvas')
  base.width=320;base.height=440
  const b=base.getContext('2d')
  b.drawImage(image,0,0,320,440)
  const arms=[]
  for(const side of [-1,1]){
    const path=new Path2D('M21 231 Q47 211 83 231 L111 252 L96 292 Q80 320 16 298Z')
    const arm=document.createElement('canvas')
    arm.width=126;arm.height=106
    const a=arm.getContext('2d')
    a.translate(0,-211);a.clip(path)
    if(side>0){a.translate(320,0);a.scale(-1,1)}
    a.drawImage(image,0,0,320,440)
    arms.push({arm,side})
    b.save()
    if(side>0){b.translate(320,0);b.scale(-1,1)}
    b.clip(path);b.clearRect(0,0,320,440)
    b.beginPath();b.moveTo(111,221);b.quadraticCurveTo(79,231,80,272)
    b.lineTo(65,299);b.lineTo(119,285);b.lineTo(119,221);b.closePath()
    b.fillStyle='#40145a';b.fill();b.lineWidth=6;b.strokeStyle='#170c26';b.stroke()
    b.beginPath();b.moveTo(85,280);b.lineTo(111,273)
    b.strokeStyle='#fdbd4d';b.lineWidth=4;b.stroke()
    b.restore()
  }
  return {canvas,paint(t){
    const lift=ease(t/.118)*(1-ease((t-.53)/.25))
    c.clearRect(0,0,320,440);c.drawImage(base,0,0)
    for(const {arm,side} of arms){
      c.save();if(side>0){c.translate(320,0);c.scale(-1,1)}
      if(lift>.01){
        c.lineCap='round'
        c.beginPath();c.moveTo(94,246);c.lineTo(69,244-53*lift)
        c.strokeStyle='#200c30';c.lineWidth=43;c.stroke()
        c.strokeStyle='#722587';c.lineWidth=34;c.stroke()
      }
      c.translate(82,241-58*lift);c.rotate(lift*(1.29+.07*Math.sin(t*36)))
      c.drawImage(arm,-82,-30);c.restore()
    }
  }}
}

function banner(c,x,y,text,h,color,alpha=1){
  if(alpha<=0||!h)return
  c.save();c.globalAlpha*=alpha;c.translate(x,y);c.scale(h/20,h/20)
  c.textAlign='center';c.textBaseline='middle'
  c.font='1000 20px "Microsoft YaHei",sans-serif'
  c.lineJoin='round';c.lineWidth=5;c.strokeStyle='#321150';c.strokeText(text,0,0)
  c.fillStyle=color;c.fillText(text,0,0);c.restore()
}

function gate(c,x,y,z,t){
  const power=ease((t-.285)/.112)*(1-ease((t-.597)/.165))
  if(!power)return
  c.save();c.translate(x,y);c.scale(power*z,power*z*.27)
  c.beginPath();c.arc(0,0,1,0,tau);c.fillStyle='#261359';c.fill()
  for(let i=0;i<4;i++){
    const angle=t*13+i*1.5
    c.beginPath();c.arc(0,0,.72+i*.098,angle,angle+5.65)
    c.lineWidth=.075;c.strokeStyle=[violet,cream,violet,gold][i];c.stroke()
  }
  for(let i=1;i<=30;i++){
    const a=i*2.4-t*5,d=.15+.56*(i%11)/11
    c.fillStyle=i%3?cream:gold
    c.fillRect(d*Math.cos(a),d*Math.sin(a),.022,.064)
  }
  c.restore()
}

function dribble(c,t,b,z,dir){
  if(t>=.33)return
  const u=clamp(t/.235),k=shoulder(t).push
  c.save()
  c.translate(b.x+dir*z*(.36+.11*k),b.y+z*(.41*(1-Math.abs(Math.cos(u*tau)))-.068-.26*k))
  const r=.135*z*(1-k)
  c.rotate(11*t);c.scale(r,r)
  c.lineWidth=.12;c.strokeStyle='#451933';c.fillStyle='#ff8e22'
  c.beginPath();c.arc(0,0,1,0,tau);c.fill();c.stroke()
  c.beginPath();c.moveTo(-1,0);c.lineTo(1,0);c.moveTo(0,-1);c.lineTo(0,1)
  for(const d of [-1,1]){c.moveTo(.72*d,-.7);c.quadraticCurveTo(.17*d,0,.72*d,.7)}
  c.stroke();c.restore()
}

export function rainScene(c,rain,t,z,a,b,point,width,height,dir){
  if(t<=0||t>=1||!a||!b||!z)return
  const spots=rain.hits.map(h=>point(h.event))
  const center=spots.filter(Boolean).reduce((p,v)=>p+v.x,0)/Math.max(1,spots.filter(Boolean).length)
  const x=Math.min(width-z,Math.max(z,center))
  const y=Math.max(height*.21,Math.min(a.y,b.y,...spots.filter(Boolean).map(p=>p.y))-z*.98)
  c.save()
  dribble(c,t,b,z,dir)
  const comments=['你干嘛～','哎哟','小黑子','露出鸡脚了','真爱粉集合']
  comments.forEach((text,i)=>{
    const u=(t-.025*i)/.25
    if(u<=0||u>=1)return
    const py=Math.max(height*.17,a.y-z*(1.11+.29*(i%3)))
    banner(c,a.x+dir*(width*.78*u-z*.26),py,text,Math.min(z*.184,width*.038),i%2?gold:cream,pulse(u)**.45)
  })
  gate(c,x,y,Math.min(width*.24,z*1.18),t)
  if(t>.29&&t<.54){
    const u=(t-.29)/.25
    banner(c,width*(.5+dir*1.6*(u-.5)),y+.32*z,'鸡你太美',Math.min(width*.114,z*.52),gold,pulse(u)**.5)
  }
  for(const [i,h] of rain.hits.entries()){
    const p=spots[i]
    if(!p)continue
    const u=1+(t-h.end)/.157
    if(u>0&&u<1){
      const sx=x+z*.38*((i%3)-1),sy=y+.04*z
      const dx=p.x-sx,dy=p.y-sy
      const px=sx+u*dx,py=sy+u*u*dy
      for(let j=0;j<3;j++){
        const f=Math.max(0,u-.45+j*.1)
        c.beginPath();c.moveTo(sx+dx*f,sy+dy*f*f)
        c.quadraticCurveTo(sx+dx*(f+u)/2,sy+dy*f*u,px,py)
        c.strokeStyle=['#aa51ff99',gold,cream][j];c.lineWidth=z*[.136,.076,.028][j];c.stroke()
      }
      fringeEgg(c,px,py,z*(.175+.18*u),Math.sin(i*3+u*7)*.28)
    }
    const age=(t-h.end)/.119
    if(age>=0&&age<1){
      for(let k=0;k<13;k++){
        const angle=k*2.4,d=z*(.09+.4*Math.sqrt(age))*(.74+k%3*.12)
        c.save();c.translate(p.x+d*Math.cos(angle),p.y+d*Math.sin(angle)+z*.23*age*age)
        c.rotate(angle+age*6);c.scale(z*(1-age),z*(1-age))
        c.fillStyle=k%3?cream:gold;c.beginPath();c.moveTo(0,-.06);c.lineTo(.044,.02);c.lineTo(-.035,.055);c.fill();c.restore()
      }
    }
  }
  for(const birth of rain.births){
    const age=t-birth.end,p=point(birth.event,true)
    if(age<0||!p||t>=.96)continue
    const hop=pulse(age/.21)
    bibChick(c,p.x,p.y-z*.34*hop,z*.64*ease(age/.045),hop)
    banner(c,p.x,p.y-z*(.47+.34*hop),'只因',z*.174,gold,ease(age/.06))
  }
  if(t>.765)banner(c,width/2,Math.max(.17*height,y),'练习时长两年半',Math.min(width*.064,z*.25),gold,pulse((t-.765)/.235)**.48)
  c.restore()
}
