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

// 同一颗蛋命中多人。碎壳和蛋液在原目标炸开，小鸡另由实际出生记录驱动。
export function bombScene(c,q,foot,spot,z,dir,hatch){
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
  }else{
    const r=q-1,u=Math.sqrt(r)
    c.translate(spot.x,spot.y);c.scale(z,z)
    c.save();c.globalAlpha*=1-ease((r-.18)/.74)
    oval(0,0,.08+1.19*u,.05+.66*u,0,'#ffb40439','#fff485',.06*(1-r))
    for(let i=0;i<22;i++){
      const a=tau*i/22+.21,d=(.24+u*(.69+.12*(i%5)))
      c.save();c.translate(Math.cos(a)*d,Math.sin(a)*d*.67+.68*r*r-.34*Math.sin(Math.PI*r))
      c.rotate(a+r*(i%2?5:-5))
      if(i%3){
        oval(0,0,.12,.054,0,'#ffae00','#ffec63',.02)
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
    }
  }
  c.restore()
}
