// 背带过载的时间来自战斗记录，重绘或回拖不维护独立计时器。
const tau=2*Math.PI
const clamp=t=>Math.min(1,Math.max(0,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const pulse=t=>Math.sin(Math.PI*clamp(t))
const cyan='#72fcff',violet='#a587ff'
function stroke(c,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function ray(c,x,y,u,v,color,w){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);stroke(c,color,w)
}

export function challenge(c,art,at,z,t,dir){
  if(!art||t<0||t>=1)return
  const slam=pulse(t/.22)**3+pulse((t-.22)/.22)**3
  const raised=smooth((t-.4)/.1)*(1-smooth((t-.73)/.18))
  const beckon=raised*(.5-.5*Math.cos((t-.49)*tau*7))
  c.save();c.lineCap='round'
  for(const [i,s] of [-1,1].entries()){
    const sign=s===dir?raised:0
    const hand=at(s*(.286-.183*slam+.18*sign-.126*beckon*sign),
      .466+.08*slam+sign*(.145+.115*beckon))
    const shoulder=at(s*.238,.569)
    ray(c,shoulder.x,shoulder.y,hand.x,hand.y,'#221231',.128*z)
    ray(c,shoulder.x,shoulder.y,hand.x,hand.y,'#ad66c9',.082*z)
    c.save();c.translate(hand.x,hand.y);c.rotate(s*(.5*slam+sign*(1.05-.91*beckon)))
    const k=z*(1+.16*slam+.13*sign)/418
    c.drawImage(art.fists[i],-(i?310:70)*k,-(i?220:224)*k,373*k,418*k)
    c.restore()
    const eye=at(s*.06,.709)
    c.save();c.globalAlpha*=smooth(t/.11)*(1-smooth((t-.71)/.24))
    c.shadowColor='#ff143f';c.shadowBlur=.053*z
    ray(c,eye.x-s*.035*z,eye.y+.013*z,eye.x+s*.04*z,eye.y-.014*z,'#ff1040',.04*z)
    ray(c,eye.x-s*.035*z,eye.y+.013*z,eye.x+s*.04*z,eye.y-.014*z,'#fff4ca',.012*z)
    c.restore()
  }
  const chest=at(0,.5)
  for(const start of [.107,.327]){
    const q=(t-start)/.15
    if(q<0||q>=1)continue
    c.save();c.translate(chest.x,chest.y);c.globalAlpha*=1-q
    c.beginPath();c.arc(0,0,z*(.1+.38*q),0,tau);stroke(c,cyan,z*.035)
    for(let i=0;i<8;i++){
      c.rotate(tau/8);ray(c,.08*z,0,(.18+.19*q)*z,0,'#fff8c2',z*.018)
    }
    c.restore()
  }
  c.restore()
}

// 两根背带从胸前扣环展开。远半圈淡出，近半圈保留织带包边和金属扣。
export function sphere(c,p,z,spin,form,solid){
  if(!p||form<=0)return
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  c.globalAlpha*=form
  const radius=.14+.48*form
  if(solid){
    const g=c.createRadialGradient(0,0,.08,0,0,radius)
    g.addColorStop(0,'#4439ff08');g.addColorStop(.74,'#338dff28')
    g.addColorStop(.95,'#7250ffc0');g.addColorStop(1,'#4bfaff9a')
    c.beginPath();c.arc(0,0,radius,0,tau);c.fillStyle=g;c.fill()
    stroke(c,cyan,.019)
    c.beginPath();c.arc(0,0,radius-.044,3.55,4.46);stroke(c,'#f0ffff',.021)
  }
  for(const s of [-1,1]){
    c.save();c.rotate(s*(.48+.24*Math.sin(spin)))
    const a=spin*s+(s<0?Math.PI:0),h=.21+.08*Math.cos(spin)
    for(let i=0;i<2;i++){
      c.save();c.globalAlpha*=i?.21:solid?.64:1
      c.beginPath();c.ellipse(0,0,radius,h*form,0,i*Math.PI,(i+1)*Math.PI)
      stroke(c,'#231443',.066);stroke(c,s>0?cyan:violet,.049);stroke(c,'#3249b9',.025)
      c.restore()
    }
    c.translate(radius*Math.cos(a),h*form*Math.sin(a))
    c.rotate(Math.atan2(h*form*Math.cos(a),-radius*Math.sin(a)))
    c.fillStyle='#20224a';c.fillRect(-.062,-.05,.124,.10)
    c.strokeStyle='#fff3b0';c.lineWidth=.015;c.strokeRect(-.049,-.038,.098,.076)
    ray(c,0,-.036,0,.036,'#fff3b0',.012)
    c.restore()
  }
  c.restore()
}

// 只有破盾触发的反击会携带 overload。装备反伤不会生成拳头。
export function counterPunch(c,art,from,to,z,t){
  if(!from||!to||t<0||t>=1)return
  const gather=smooth(t/.28),fly=smooth((t-.24)/.39)
  const dx=(to.x-from.x)/z,dy=(to.y-from.y)/z
  const x=dx*fly,y=dy*fly-.28*Math.sin(fly*Math.PI)
  c.save();c.translate(from.x,from.y);c.scale(z,z)
  c.globalAlpha*=1-smooth((t-.72)/.28)
  for(let i=0;i<20;i++){
    const a=tau*i/20,r=(.59+.29*pulse(t/.26))*(1-gather)
    c.save();c.translate(Math.cos(a)*r+x,Math.sin(a)*r+y);c.rotate(a+gather*4)
    c.globalAlpha*=1-gather
    c.fillStyle=i%2?cyan:violet
    c.beginPath();c.moveTo(-.08,-.097);c.lineTo(.19,0);c.lineTo(-.032,.102);c.closePath()
    c.fill();stroke(c,'#ffffff',.012);c.restore()
  }
  if(gather>.12){
    c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx))
    const k=gather*(1+.25*fly)
    c.scale(k,k)
    for(let i=-2;i<=2;i++)ray(c,-(.77-.12*Math.abs(i))*fly,i*.095,0,i*.065,i%2?violet:cyan,.041)
    if(art){
      c.shadowColor='#0dfaff';c.shadowBlur=18
      c.filter='hue-rotate(-57deg) saturate(220%) brightness(150%)'
      c.rotate(-.6)
      c.drawImage(art.fists[0],-70/172,-224/172,373/172,418/172)
      c.filter='none'
    }
    c.restore()
  }
  if(t>=.63){
    c.translate(dx,dy)
    const r=.33+1.14*(t-.63)
    c.beginPath();c.arc(0,0,r,0,tau);stroke(c,violet,.079);stroke(c,cyan,.027)
    for(let i=0;i<12;i++){
      c.rotate(tau/12);ray(c,r,0,r+.14+(i%2)*.13,0,'#edffff',.023)
    }
  }
  c.restore()
}
