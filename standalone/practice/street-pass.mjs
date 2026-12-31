const clamp=x=>Math.min(1,Math.max(0,x))
const ramp=(x,a,b)=>clamp((x-a)/(b-a))
const ease=x=>x*x*(3-2*x)
const pulse=(x,a,b)=>Math.sin(Math.PI*ramp(x,a,b))
const mix=(a,b,t)=>a+(b-a)*t

// 以合拍的起止时间归一化。发射和每次折返以实际记录为准，提前中断时不补目标。
export function streetHits(events,shooter,master,clock){
  const hits=[]
  for(const [i,e] of events.entries())if(e.type==='ball'&&e.source===(hits.length?master:shooter))
    hits.push({event:e,at:clock?.(i)})
  if(!clock)hits.forEach((hit,i)=>hit.at=.655+.122*i/Math.max(1,hits.length-1))
  return hits
}

export function streetPose(t,dir){
  const load=pulse(t,.04,.34),jump=pulse(t,.31,.68)
  const lift=ease(ramp(t,.22,.5))*(1-ease(ramp(t,.55,.79)))
  const catchBall=pulse(t,.84,.99)
  return {jump:.32*jump,load,lift,catchBall,
    x:dir*(.127*lift+.025*catchBall),y:.468+.084*lift-.032*load+.035*catchBall,
    spread:.145+.039*pulse(t,.52,.93)}
}

// 胸传按普攻的命中帧分段，球触地时反向，回接时双肘向内缓冲。
export function chestPass(q,r,dir){
  const first=q<.27
  const phase=first?ramp(q,0,.27):ramp(q,.27,.53)
  const down=(1-Math.abs(phase*2-1))**2
  const cross=dir*(first?-1:1)*Math.sin(Math.PI*phase)
  const push=pulse(q,.54,.84),receive=pulse(r,.6,.96)
  const travel=r>0?1-ramp(r,.035,.79):ramp(q,.655,1)
  const x=dir*(.085*push+.041*receive)
  const y=.483+.022*push-.02*pulse(r,.79,1)
  const spread=.135+.034*travel-.031*(push+receive)
  const hands=[-1,1].map(side=>{
    const tap=Math.max(0,side*cross)
    return {x:x+side*(spread+.065*tap),y:y-.138*tap-.038*Math.abs(cross),turn:1.03*tap}
  })
  return {x,y,lift:push+receive,spread,hands,bx:x+.213*cross,by:y-.366*down,
    travel,arc:(r>0?.19:.025)*Math.sin(Math.PI*travel),
    spin:dir*(cross*2.6+travel*4*Math.PI)}
}

// 压哨三分。实战按日志分段，试招和窄屏共享同一套姿势。
export const buzzerHit=.72
export function buzzerTime(a,time){
  return time<a.release?.48*ramp(time,a.start,a.release):
    time<a.impact?.48+.24*ramp(time,a.release,a.impact):buzzerHit+.28*ramp(time,a.impact,a.finish)
}
export function buzzerPose(t,dir){
  const step=ease(ramp(t,.19,.34))*(1-ease(ramp(t,.72,.95)))
  const load=pulse(t,.13,.36)+.44*pulse(t,.77,.94)
  const jump=.31*pulse(t,.32,.82)
  const lift=ease(ramp(t,.28,.48))*(1-ease(ramp(t,.73,.93)))
  const flick=ease(ramp(t,.46,.52))*(1-ease(ramp(t,.71,.84)))
  const cross=pulse(t,0,.27),side=dir*Math.sin(2*Math.PI*ramp(t,0,.27))
  const bounce=(1-Math.abs(2*ramp(t,0,.27)-1))**2
  const x=dir*.187*lift,y=.483+.119*lift-.055*load
  const hands=[-1,1].map(s=>{
    const reach=Math.max(0,s*side)
    return {x:x+s*(.135+.08*reach-.079*lift),y:y-.104*cross-.03*reach+.048*lift-.049*flick,
      turn:cross*.98-.6*lift+.99*flick}
  })
  const u=ramp(t,.48,buzzerHit)
  return {x,y,hands,lift,load,jump,shift:-dir*.164*step,lean:dir*(.083*step-.12*load),
    bx:x+.19*side,by:y-.077*cross-.258*bounce+.095*lift,
    spin:dir*(side*dir*2+u*Math.PI*4),u,arc:4*u*(1-u)*.85,
    size:t<=buzzerHit?1:ease(ramp(t,.9,1))}
}

// 火焰沿当前抛物线的切向拖尾，倒放不保留粒子。
export function buzzerLight(c,t,z,head,target,ball,angle,hit){
  if(!z||t>=1)return
  c.save()
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  if(t<.55){
    const digit=Math.max(0,3-Math.floor(t/.16))
    const k=(1+.13*pulse(t%.16,0,.09))*Math.max(1,40/z)
    c.save()
    c.translate(head.x,Math.max(17,head.y-.5*z));c.scale(z*k,z*k)
    c.fillStyle='#370d1d';c.strokeStyle='#ff543d';c.lineWidth=.016
    c.beginPath();c.rect(-.147,-.164,.294,.328);c.fill();c.stroke()
    c.scale(.01,.01);c.font='900 28px monospace'
    c.fillStyle=digit?'#ff4636':'#fff3bd'
    c.fillText(String(digit),0,1)
    c.restore()
  }
  if(ball&&t>.48&&t<buzzerHit){
    c.save();c.translate(ball.x,ball.y);c.rotate(angle)
    c.scale(z*ease(ramp(t,.48,.54)),z)
    for(let i=0;i<9;i++){
      const wave=Math.sin(i*7.8+t*98),s=(i-4)*.022
      c.fillStyle=i%2?'#ff5a0aee':'#ec2824bd'
      c.beginPath();c.moveTo(-.045,s-.043)
      c.quadraticCurveTo(-.33,s+.05*wave,-.46-.29*wave-.2*(1-Math.abs(i-4)/4),s*1.32)
      c.quadraticCurveTo(-.25,s+.086,-.045,s+.044);c.fill()
    }
    c.fillStyle='#ffcb35';c.beginPath();c.moveTo(-.065,-.086)
    c.lineTo(-.59,.015);c.lineTo(-.082,.094);c.fill()
    c.restore()
  }
  if(hit&&t>=buzzerHit){
    const v=ramp(t,buzzerHit,.99)
    c.save();c.translate(target.x,target.y);c.globalAlpha*=1-ease(ramp(v,.56,1))
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7,r=z*(.12+.38*Math.sqrt(v)),d=r+z*(i%2?.11:.18)*(1-v)
      c.strokeStyle=i%2?'#ff8320':'#ffdf54';c.lineWidth=.028*z*(1-v)
      c.beginPath();c.moveTo(r*Math.cos(a),r*Math.sin(a));c.lineTo(d*Math.cos(a),d*Math.sin(a));c.stroke()
    }
    c.translate(0,-z*(.93+.24*v))
    const f=Math.max(17,z*(.27+.08*pulse(v,0,.44)))
    c.font='1000 '+f+'px sans-serif';c.lineWidth=f*.18;c.strokeStyle='#702400'
    c.fillStyle='#ffdf48';c.strokeText('3分！',0,0);c.fillText('3分！',0,0)
    c.restore()
  }
  c.restore()
}

// 保留原画头部、下肢和球衣。按肩、肘、腕分段绘制，球离手后露出空掌。
export function streetBody(c,image,pose){
  const {x,y,spread,lift}=pose
  c.save()
  c.clearRect(0,0,320,440)
  c.drawImage(image,0,0,320,440)
  c.clearRect(0,172,320,101)
  c.fillStyle='#ed5010';c.strokeStyle='#24162a';c.lineWidth=4
  const shirt=new Path2D('M88 165 Q163 192 232 165 L226 251 L242 282 Q160 300 78 282 L94 251Z')
  c.fill(shirt);c.stroke(shirt)
  c.fillStyle='#b32d0c'
  c.fill(new Path2D('M83 279L101 204L122 244L107 230L132 270L104 255L123 281Z M233 282L221 199L198 240L215 229L186 270L214 255L201 283Z'))
  c.fillStyle='#ff9430';c.fill(new Path2D('M138 195H186L169 267H146L162 216H138Z'))
  c.lineCap='round';c.lineJoin='round'
  for(const side of [-1,1]){
    const sx=160+side*68,sy=177
    const palm=pose.hands?.[side<0?0:1]
    const wx=palm?160+440*palm.x:160+440*x+side*Math.min(440*spread,111-side*x*440)
    const wy=440*(1-(palm?.y??y))
    const ex=160+side*(109-12*lift)+x*95,ey=245-9*lift
    for(const [color,w] of [['#261829',52],['#e97539',45],['#ffbf84',34]]){
      c.strokeStyle=color;c.lineWidth=w
      c.beginPath();c.moveTo(sx,sy);c.lineTo(ex,ey);c.lineTo(wx,wy);c.stroke()
    }
    c.strokeStyle='#ffe1ad';c.lineWidth=7
    c.beginPath();c.moveTo(sx+side*9,sy);c.lineTo(ex+side*8,ey-13);c.stroke()
    c.save();c.translate(mix(ex,wx,.65),mix(ey,wy,.65))
    c.rotate(Math.atan2(wy-ey,wx-ex))
    c.fillStyle='#fff4d8';c.strokeStyle='#231626';c.lineWidth=3
    c.fillRect(-14,-24,23,48);c.strokeRect(-14,-24,23,48)
    c.fillStyle='#f33717';c.fillRect(-9,-23,6,46)
    c.restore()
    // 复用原画握球的手指与掌纹，手腕跟随屈肘，指尖始终朝向球心。
    c.save();c.translate(wx,wy);c.scale(-side,1)
    c.rotate(palm?.turn??(-.21*lift));c.translate(-101,-235)
    c.clip(new Path2D('M78 222 Q86 208 105 202 Q126 190 129 203 L117 216 Q138 211 127 226 L116 235 Q137 227 128 245 L115 252 Q137 250 125 264 Q97 276 80 252 Z'))
    c.drawImage(image,0,0,320,440)
    c.restore()
  }
  c.restore()
}

// 同一时刻只有一个球心。拖影取过去的轨迹，跨命中点时保留折角。
export function streetScene(c,t,z,finger,hand,release,hits,paintBall){
  if(!finger||!hand||!hits.length||t>=1||!z)return
  const last=hits.at(-1),home=.946
  const route=[{...hand,at:release},...hits,{...hand,at:home}]
  function point(q){
    if(q<=release||q>=home)return hand
    const i=route.findIndex(p=>p.at>=q)
    const a=route[i-1],b=route[i],u=ramp(q,a.at,b.at)
    const arc=i===1?.61:i===hits.length+1?.52:.15
    return {x:mix(a.x,b.x,u),y:mix(a.y,b.y,u)-4*u*(1-u)*arc*z}
  }
  c.save();c.lineCap='round';c.lineJoin='round'
  function trail(points,w,color){
    c.beginPath();c.moveTo(points[0].x,points[0].y)
    for(const p of points.slice(1))c.lineTo(p.x,p.y)
    c.lineWidth=w*z;c.strokeStyle=color;c.stroke()
  }
  function flare(p,r,n){
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n+.42
      const pos=k=>({x:p.x+Math.cos(a)*k*r*z,y:p.y+Math.sin(a)*k*r*z})
      trail([pos(.21),pos(1)],.041,'#0ad6ff')
      trail([pos(.14),pos(.91)],.016,'#f5ffff')
    }
  }
  const current=point(t)
  if(t<release){
    const u=ease(ramp(t,.045,.33))
    const arc=v=>({x:mix(finger.x,hand.x,v),y:mix(finger.y,hand.y,v)-.37*z*Math.sin(Math.PI*v)})
    const line=Array.from({length:17},(_,i)=>arc(Math.max(0,u-(16-i)*.044)))
    c.save();c.globalAlpha*=pulse(t,.01,release)
    trail(line,.074,'#20eaff99');trail(line,.022,'#ebffff');flare(arc(u),.135,6)
    c.restore()
  }
  if(t>release&&t<home){
    const line=Array.from({length:22},(_,i)=>point(t-.003*i)).reverse()
    c.save();c.globalAlpha*=ease(ramp(t,release,release+.028))*(1-ease(ramp(t,.88,home)))
    trail(line,.108,'#16d5ff66');trail(line,.046,'#0dd8ff');trail(line,.016,'#f1ffff')
    const tip=line.at(-1),tail=line[13]
    c.save();c.translate(tip.x,tip.y);c.rotate(Math.atan2(tip.y-tail.y,tip.x-tail.x))
    for(const s of [-1,1]){
      const wing=[{x:-.59*z,y:s*.179*z},{x:-.15*z,y:s*.086*z},{x:0,y:0}]
      trail(wing,.04,'#1adfff');trail(wing,.014,'white')
    }
    c.restore()
    c.restore()
  }
  if(t>.04&&t<home)flare(finger,.079+.036*pulse(t,.35,.82),4)
  for(const h of hits){
    const age=ramp(t,h.at,h.at+(h===last?.117:.065))
    if(t<h.at||age===1)continue
    c.save();c.globalAlpha*=1-age
    flare(h,(h===last?.68:.35)*(.69+.31*age),h===last?12:6)
    c.restore()
  }
  c.translate(current.x,current.y)
  const power=ease(ramp(t,.22,.34))*(1-ease(ramp(t,.85,home)))
  const radius=z*(.108+.008*power)
  if(power){
    c.save();c.globalAlpha*=power
    c.beginPath();c.arc(0,0,radius*1.1,0,Math.PI*2)
    c.strokeStyle='#64faff';c.lineWidth=.03*z;c.stroke()
    c.restore()
  }
  c.scale(radius,radius)
  paintBall(c,'ball',ramp(t,.22,home)*5.5)
  c.restore()
}
