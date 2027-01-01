import {shellKit} from './egg-bomb.mjs'
import {whistle,refereeBadge} from './red-card.mjs'

const clamp=t=>Math.min(1,Math.max(0,t))
const phase=(t,a,b)=>clamp((t-a)/(b-a))
const ease=t=>t*t*(3-2*t)
const pulse=(t,a,b)=>Math.sin(Math.PI*phase(t,a,b))
const tau=2*Math.PI
export const hatchBeat=.65,landing=.89
export const rulingCues=[[.29,'refereeWhistle'],[.505,'stampEgg'],[hatchBeat,'crackShell'],[landing,'steelFeet']]

// 第一只机甲和双倍孵化赠送的普通小鸡，以实战事件为准。
export function rulingEggs(events){
  return events.filter(e=>e.type==='egg'&&!e.n)
}
export function rulingTime(a,time){
  return time<a.impact?hatchBeat*phase(time,a.start,a.impact):
    hatchBeat+(1-hatchBeat)*phase(time,a.impact,a.finish)
}
export function rulingPose(t,ref){
  const hop=pulse(t,.035,.275)
  return ref?{lean:.14*pulse(t,.11,.29)-.19*pulse(t,.29,.64),lift:0}:
    {lean:.18*pulse(t,0,.12)-.24*pulse(t,.12,.31)-.14*pulse(t,.73,1),lift:.27*hop}
}
export function mechPose(t){
  const up=phase(t,hatchBeat,landing),open=ease(phase(t,hatchBeat,.758))
  return {lift:4*up*(1-up)*.34,size:.13+.87*open,
    spread:open*(1-ease(phase(t,.837,.963))),press:pulse(t,landing,.99)}
}
function line(c,x,y,u,v,w,col){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=col;c.stroke()
}
function ring(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill()
}
function polygon(c,points,col){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.closePath();c.fillStyle=col;c.fill()
}
function stamp(c,t,tier){
  const drop=phase(t,.365,.505),bounce=phase(t,.505,.61)
  if(!drop||bounce===1)return
  c.save();c.globalAlpha*=clamp(drop*4)*(1-ease(bounce))
  c.translate(0,-.715-.65*(1-drop*drop)-.18*Math.sin(bounce*Math.PI))
  c.rotate(-.14*(1-drop)+.079*bounce)
  ring(c,0,-.23,.119,'#4a1427');ring(c,0,-.23,.098,'#ffbb23')
  ring(c,-.027,-.266,.038,'#fff5b3')
  line(c,0,-.18,0,-.09,.14,'#8e341c')
  line(c,0,-.18,0,-.09,.087,'#ffb522')
  refereeBadge(c,tier,0,-.255,.245)
  c.scale(.01,.01)
  c.fillStyle='#55172a';c.fillRect(-49,-13,98,35)
  c.fillStyle='#ffbe31';c.fillRect(-47,-14,94,32)
  c.fillStyle='#a3191e';c.fillRect(-44,-11,88,26)
  c.fillStyle='#fff3ac';c.textAlign='center';c.textBaseline='middle'
  c.font='1000 24px "Microsoft YaHei",sans-serif'
  c.fillText('先有鸡',0,3)
  c.restore()
}
function shell(c,t){
  const crack=phase(t,.505,hatchBeat)
  const shock=pulse(t,.505,.589)
  c.save()
  c.translate(.012*crack*Math.sin(155*t),-.285)
  c.scale(1+.13*shock,1-.21*shock)
  c.beginPath();c.moveTo(0,-.315)
  for(const s of [1,-1]){
    if(s===1)c.bezierCurveTo(.2,-.315,.42,.313,0,.313)
    else c.bezierCurveTo(-.42,.313,-.2,-.315,0,-.315)
  }
  c.fillStyle='#fffcf0';c.fill();c.strokeStyle='#512739';c.lineWidth=.029;c.stroke()
  c.save();c.clip()
  c.beginPath();c.arc(-.11,-.105,.35,.12,2.15);c.lineWidth=.107;c.strokeStyle='#e4c9c9';c.stroke()
  for(const x of [-.02,.085])line(c,x,.37,x+.195,-.17,.046,'#367cc7')
  if(crack){
    c.beginPath();c.moveTo(-.026,-.33)
    const row=[[-.075,-.19],[.035,-.097],[-.069,-.009],[.057,.104],[-.008,.201],[.062,.34]]
    for(let i=0;i<row.length&&i<crack*row.length;i++)c.lineTo(...row[i])
    for(const [col,w] of [['#153a75',.06],['#0fcfff',.041],['#e4ffff',.017]]){
      c.strokeStyle=col;c.lineWidth=w;c.stroke()
    }
  }
  c.restore()
  c.restore()
}
function machinery(c,t){
  const q=phase(t,.55,.76),fan=ease(phase(t,.55,.68))
  if(!q||q>=1)return
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.globalAlpha*=clamp(q*5)*(1-ease(phase(t,.67,.76)))
    c.translate(.13,-.29);c.rotate(-1.16*fan)
    line(c,0,0,.23,0,.095,'#272033');line(c,0,0,.23,0,.046,'#bac8df')
    c.translate(.23,0);c.rotate(1.6*fan)
    polygon(c,[[0,-.08],[.25,-.119],[.321,-.063],[.14,.055],[0,.076]],'#262642')
    polygon(c,[[0,-.053],[.216,-.092],[.286,-.064],[.135,.028],[0,.05]],'#edfaff')
    line(c,.08,0,.233,-.058,.028,'#18c8ff')
    ring(c,0,0,.07,'#332a43');ring(c,0,0,.05,'#ffd251');ring(c,0,0,.026,'#2874a8')
    c.restore()
  }
}
function shellBurst(c,t){
  const u=phase(t,hatchBeat,.974)
  if(!u||u===1)return
  c.save();c.globalAlpha*=1-ease(phase(u,.46,1))
  for(let i=0;i<12;i++){
    const s=i%2?1:-1
    c.save()
    c.translate(s*(.09+(.34+(i%5)*.093)*Math.sqrt(u)),-.26-(.17+i%3*.167)*Math.sin(u*Math.PI)+.24*u)
    c.rotate(i*2.4+s*u*5)
    polygon(c,[[-.095,0],[-.048,-.074],[.022,-.015],[.072,-.05],[.088,.033],[-.039,.074]],i%4?'#fff3dd':'#59c9ff')
    c.strokeStyle='#663e4d';c.lineWidth=.009;c.stroke()
    c.restore()
  }
  c.restore()
}
function exhaust(c,t,pods,shellTier){
  const {lift,spread}=mechPose(t)
  if(t<hatchBeat||t>=landing)return
  for(const s of [-1,1]){
    const p=pods?.[s<0?0:1]
    c.save()
    c.translate(p?.x??s*(.29+.12*spread),p?.y??(-lift-.17))
    c.rotate(-s*.28*spread)
    const length=(.16+.25*spread+.04*Math.sin(159*t))*clamp((landing-t)/.04)
    for(const [k,col] of [[1,shellTier===2?'#ff6810':'#168dff'],[.74,shellTier===2?'#ffda42':'#48faff'],[.43,'#ffffd6']]){
      polygon(c,[[-.072*k,0],[0,k*length],[.072*k,0]],col)
    }
    c.restore()
  }
}

export function rulingScene(c,t,z,ref,wing,foot,dir,pods,tier=1,shellTier=1){
  if(t<=0||t>=1||!z||!ref||!wing)return
  c.save();c.lineCap='round';c.lineJoin='round'
  whistle(c,ref.beak,ref.chest,clamp(t*1.24),z,dir,tier)
  if(foot){
    c.save();c.translate(foot.x,foot.y);c.scale(z,z)
    if(t>.115&&t<hatchBeat){
      const q=phase(t,.115,.36),k=.24+.76*ease(q)
      c.save()
      c.translate((wing.x-foot.x)/z*(1-q),(wing.y-foot.y)/z*(1-q)-.81*4*q*(1-q))
      c.rotate(-dir*.63*Math.sin(q*tau))
      c.scale(k,k);shell(c,t);shellKit(c,shellTier,0,-.26,.32*(1-ease(phase(t,.51,hatchBeat))),t);c.restore()
      stamp(c,t,tier)
    }
    machinery(c,t)
    shellBurst(c,t)
    exhaust(c,t,pods,shellTier)
    if(t>=landing){
      const u=phase(t,landing,1)
      c.globalAlpha*=1-u
      c.beginPath();c.ellipse(0,0,.34+.43*u,.09+.14*u,0,0,tau)
      c.strokeStyle=tier===3?'#ffce32':'#73f6ff';c.lineWidth=.047*(1-u);c.stroke()
      for(const s of [-1,1])for(let i=0;i<5;i++){
        const x=s*(.23+.09*i+.22*u),y=-.18*Math.sin(i+u*2)*u
        line(c,x,y,x+s*.11,y-.07,.018,'#ffda55')
      }
    }
    c.restore()
  }else{
    // 无空位时只宣判，不制造没有写进战斗记录的召唤物。
    c.save();c.translate(ref.beak.x,ref.beak.y-.58*z);c.scale(.81*z,.81*z)
    stamp(c,t,tier);c.restore()
  }
  c.restore()
}
