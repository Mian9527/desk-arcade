const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
const tau=Math.PI*2
export const newborn=e=>e.type==='egg'&&e.text==='破壳'&&!e.n

// q=1 是爆炸帧。三维沿用战斗时钟，二维沿用本拍进度。
export function bombTime(a,t){
  return t<a.impact?clamp((t-a.start)/(a.impact-a.start)):
    1+clamp((t-a.impact)/(a.finish-a.impact))
}

export function bombPose(q){
  const load=ease(q/.27)*(1-ease((q-.27)/.25))
  const toss=ease((q-.26)/.25)*(1-ease((q-.51)/.31))
  return {load,toss,flap:2.55*load-.74*toss}
}

// 护目镜和双推进器按蛋壳仔本人星级绘制，合拍金印仍由裁判控制。
function panel(c,points,color){
  c.beginPath()
  for(let i=0;i<points.length;i+=2)i?c.lineTo(points[i],points[i+1]):c.moveTo(points[i],points[i+1])
  c.closePath();c.fillStyle=color;c.fill()
}
export function shellKit(c,tier,x,y,size,phase){
  if(!(tier>1&&size>0))return
  c.save();c.translate(x,y);c.scale(size,size)
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    if(tier===2){
      panel(c,[.5,-.01,1.36,-.37,1.09,.03,1.19,.16,.47,.35],'#ff6c14')
      panel(c,[.51,.13,1.14,-.15,.84,.15],'#ffec7d')
      for(const [radius,col] of [[.41,'#6c260a'],[.35,'#ffb038'],[.265,'#134f9a'],[.19,'#45dfff']]){
        c.beginPath();c.arc(.36,0,radius,0,tau);c.fillStyle=col;c.fill()
      }
      c.beginPath();c.arc(.31,-.09,.081,0,tau);c.fillStyle='white';c.fill()
    }else{
      panel(c,[.35,0,1.24,-.84,1,.23,.44,.38],'#153a90')
      panel(c,[.5,.02,1.12,-.63,.94,-.04],'#87ffff')
      c.fillStyle='#133574';c.fillRect(.76,-.14,.39,.61)
      c.fillStyle='#92eaff';c.fillRect(.79,.06,.33,.14)
      const d=.94+.17*Math.sin(phase*39)
      panel(c,[.72,.39,1,d,1.17,.39],'#00baff')
      panel(c,[.84,.39,1,d*.82,1.08,.39],'white')
    }
    c.restore()
  }
  if(tier===3)for(const [radius,col] of [[.58,'#102058'],[.48,'#0bdafc'],[.36,'#1579be'],[.25,'#efffff']]){
    c.beginPath();c.arc(0,0,radius,0,tau);c.fillStyle=col;c.fill()
  }
  c.restore()
}

export function shellRush(c,tier,head,target,q,r,z,miss){
  if(!(tier>1&&head&&target&&z)||q<=.13||r>=.62)return
  const dir=target.x<head.x?-1:1
  const k=ease((q-.13)/.36)*(1-ease(r/.44))
  const ink=tier===2?'#ff7515':'#00baff',light=tier===2?'#fff183':'#b7ffff'
  // 尾焰从身后喷出，避开头顶血条和护目镜。
  c.save();c.translate(head.x-dir*z*.21,head.y+z*.37);c.scale(z*dir*.85,z*.76)
  for(const side of [-1,1]){
    c.save();c.scale(1,side)
    const len=(.3+.44*q)*k
    if(tier===2){
      panel(c,[-.13,.17,-.23-len,.05,-.19-len*.7,.2,-.25-len,.3,-.14,.29],ink)
      panel(c,[-.19,.19,-.21-len*.68,.14,-.19,.26],light)
    }else for(let i=0;i<3;i++){
      const x=-.18-i*.24*k
      panel(c,[x,.16,x-.17*k,.07,x-.14*k,.28,x+.035,.36],i===1?light:ink)
    }
    c.restore()
  }
  c.restore()
  if(miss||r<=0)return
  c.save();c.translate(target.x,target.y);c.scale(z,z);c.globalAlpha*=1-ease(r/.62)
  for(let i=0;i<8;i++){
    c.rotate(tau/8)
    const d=.18+.48*r
    panel(c,[d,0,d+.13,-.06,d+(i%2?.24:.39),0,d+.13,.06],i%2?light:ink)
  }
  c.restore()
}

// 同一颗蛋命中多人。碎壳和蛋液在原目标炸开，小鸡另由实际出生记录驱动。
export function bombScene(c,q,foot,spot,z,dir,hatch,tier=1){
  if(!spot||q<=0||q>=2)return
  c.save()
  c.lineJoin='round'
  const fill=(color,edge,w)=>{
    c.fillStyle=color;c.fill()
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
  }
  const oval=(x,y,a,b,r,color,edge,w)=>{
    c.beginPath();c.ellipse(x,y,a,b,r,0,tau);fill(color,edge,w)
  }
  if(q<1){
    const u=clamp((q-.51)/.49),lift=ease((q-.28)/.23)
    const x=foot.x+dir*z*(.035+.52*ease((q-.26)/.18)),y=foot.y-z*(.34+.75*lift)
    c.translate(x+(spot.x-x)*u,y+(spot.y-y)*u-3.5*z*u*(1-u))
    const size=z*ease(q/.29)*(.22+.07*lift)
    c.scale(size,size);c.rotate(dir*(.29*lift+u*5.95))
    c.beginPath();c.moveTo(0,-1.21)
    c.bezierCurveTo(.79,-1.21,1.5,1.04,0,1.04)
    c.bezierCurveTo(-1.5,1.04,-.79,-1.21,0,-1.21)
    fill('#fff9db','#633219',.102)
    c.beginPath();c.moveTo(-.72,.16);c.quadraticCurveTo(-.1,1,.73,.03)
    c.bezierCurveTo(.77,1.19,-.76,1.35,-.72,.16);fill('#ffc344')
    oval(-.32,-.55,.14,.28,.46,'#fff')
    oval(.39,-.03,.114,.14,.3,'#ffaf30')
    oval(.13,.18,.065,.08,0,'#ed8920')
    shellKit(c,tier,0,.04,1.04,q)
  }else{
    const r=q-1,u=Math.sqrt(r)
    c.translate(spot.x,spot.y);c.scale(z,z)
    c.save();c.globalAlpha*=1-ease((r-.18)/.74)
    oval(0,0,.08+1.19*u,.05+.66*u,0,tier===3?'#008bff44':'#ffb40439',tier===3?'#42ffff':tier===2?'#ff7c14':'#fff485',.06*(1-r))
    for(let i=0;i<22;i++){
      const a=tau*i/22+.21,d=(.24+u*(.69+.12*(i%5)))
      c.save();c.translate(Math.cos(a)*d,Math.sin(a)*d*.67+.68*r*r-.34*Math.sin(Math.PI*r))
      c.rotate(a+r*(i%2?5:-5))
      if(i%3){
        oval(0,0,.12,.054,0,tier===3?'#00adff':tier===2?'#ff6812':'#ffae00',tier===3?'#aaffff':'#ffec63',.02)
        oval(-.03,-.018,.043,.013,0,'#fffac1')
      }else{
        c.beginPath();c.moveTo(-.12,-.08);c.lineTo(.02,-.03);c.lineTo(.11,-.09)
        c.quadraticCurveTo(.09,.04,-.035,.13);c.closePath();fill('#fffbe6','#9f521e',.018)
      }
      c.restore()
    }
    c.restore()
    if(hatch!=null){
      const wobble=clamp(r/hatch),pop=clamp((r-hatch)/.28)
      c.globalAlpha*=1-pop
      c.rotate(.27*Math.sin(2*tau*wobble))
      c.translate(0,.12*pop)
      c.beginPath();c.moveTo(-.31,-.08);c.lineTo(-.14,.02);c.lineTo(-.04,-.106)
      c.lineTo(.09,.018);c.lineTo(.27,-.1);c.quadraticCurveTo(.23,.35,-.04,.29)
      c.quadraticCurveTo(-.29,.27,-.31,-.08);fill('#fff7ce','#ab5e19',.026)
      shellKit(c,tier,0,.09,.25,q)
    }
  }
  c.restore()
}
