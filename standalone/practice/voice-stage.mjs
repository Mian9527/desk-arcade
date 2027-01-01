// 喊话按命中前后两段采样。三声共用一次实战结算，不从绘制帧触发伤害。
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const pulse=x=>Math.sin(Math.PI*clamp(x))
const tau=2*Math.PI

export function voiceTime(a,time){
  return time<a.impact?clamp((time-a.start)/(a.impact-a.start)):
    1+clamp((time-a.impact)/(a.finish-a.impact))
}
const flatCast={start:0,impact:.67,finish:1}
export const flatVoiceTime=t=>voiceTime(flatCast,t)
export function voiceHits(main){
  const waves=main.events.filter(e=>e.type==='wind'&&e.source===main.source)
  return waves.map((event,i)=>({event,end:flatCast.impact+.11*i/Math.max(1,waves.length-1),damage:event.n}))
}
export function voicePose(t){
  const are=pulse((t-.105)/.285),u=pulse((t-.405)/.225)
  const ok=smooth((t-.675)/.136)*(1-smooth((t-.96)/.39))
  const breath=pulse((t-.55)/.22),nod=pulse((t-1.41)/.43)
  const lift=smooth(t/.21)*(1-smooth((t-1.32)/.56))
  return {lift,nod,lean:.165*are-.112*u+.105*breath-.245*ok,
    open:.55*are+.74*u+ok,wrist:.16*are-.12*u+.21*ok}
}

function word(c,text,x,y,size,tilt,alpha){
  c.save()
  c.translate(x,y);c.rotate(tilt);c.scale(size,size)
  c.globalAlpha*=alpha
  c.font='1000 100px Arial Black, Arial, sans-serif'
  c.lineJoin='round';c.textAlign='center';c.textBaseline='middle'
  c.scale(.01,.01)
  c.strokeStyle='#351427';c.lineWidth=19
  c.strokeText(text,0,10)
  c.fillStyle='#b73108';c.fillText(text,0,10)
  c.strokeStyle='#ff6500';c.lineWidth=10;c.strokeText(text,0,0)
  c.fillStyle=text==='OK!'?'#fff38d':'#fff9e6';c.fillText(text,0,0)
  c.restore()
}

export function dizzy(c,p,z,age){
  if(!p||age<0||age>=1)return
  c.save()
  c.translate(p.x,p.y)
  c.scale(z,z)
  c.globalAlpha*=1-smooth((age-.62)/.38)
  c.strokeStyle='#fff1a0';c.lineWidth=.012
  c.beginPath();c.ellipse(0,0,.229,.053,0,0,tau);c.stroke()
  for(let i=0;i<3;i++){
    const a=(i/3+age*.71)*tau
    c.save()
    c.translate(.229*Math.cos(a),.053*Math.sin(a))
    c.rotate(a)
    c.beginPath()
    for(let j=0;j<10;j++){
      const r=j%2?.026:.065
      c.lineTo(r*Math.cos(j*tau/10),r*Math.sin(j*tau/10))
    }
    c.closePath();c.strokeStyle='#91360c';c.stroke()
    c.fillStyle='#ffea46';c.fill();c.restore()
  }
  c.restore()
}

// 前两声停在拱形路径上方，第三声追上后一起落在原目标格。
import {broadcast} from './phone-shot.mjs'
export function voiceScene(c,t,z,mouth,hit,stars,side,showMouth,star=1){
  if(!mouth||!hit||!(z>0)||t<=0||t>=2)return
  const dir=Math.sign(hit.x-mouth.x)||side
  const {open}=voicePose(t)
  c.save()
  c.lineCap='round'
  if(showMouth&&open>.02){
    c.fillStyle='#391833'
    c.beginPath();c.ellipse(mouth.x,mouth.y,z*.055,z*(.008+.043*open),0,0,tau);c.fill()
    c.fillStyle='#fc7772'
    c.beginPath();c.ellipse(mouth.x,mouth.y+z*.027*open,z*.031,z*.013*open,0,0,tau);c.fill()
  }
  if(t<1.28){
    const merge=smooth((t-.82)/.18),fade=1-smooth((t-1)/.28)
    const x=mouth.x,y=mouth.y,dx=hit.x-x,dy=hit.y-y
    const high=Math.max(.24*z,Math.min(y,hit.y)-.65*z)
    for(const [i,text] of ['ARE','U','OK!'].entries()){
      const q=clamp((t-[.12,.405,.685][i])/[.24,.217,.315][i])
      if(!q)continue
      const rise=smooth(q*1.6),pop=1+.23*pulse(q*1.8)
      const fly=i===2?q:rise*[.28,.66][i]
      const px=x+dx*(fly+(1-fly)*merge)+dir*z*(i===0?-.145:.156)*rise*(1-merge)
      const py=y+((high-y-(i===1?.14:0)*z)*rise)*(1-merge)+dy*merge
      const alpha=fade*(i<2?1-.78*merge:1)
      if(i&&t<1){
        c.save()
        const opacity=c.globalAlpha
        c.translate(px,py);c.rotate(Math.atan2(hit.y-py,hit.x-px))
        for(let j=0;j<(i===1?2:4);j++){
          c.globalAlpha=opacity*alpha*rise*(.91-.14*j)
          c.strokeStyle=j%2?'#fff399':'#ff710b';c.lineWidth=z*(i===1?.017:.036)
          c.beginPath();c.arc(0,0,z*(.16+.092*j+.08*q),-1.04,1.04);c.stroke()
        }
        c.restore()
      }
      const size=z*[.195,.255,.36][i]*rise*pop*(i===2?1+.23*pulse((t-1)/.28):1-.74*merge)
      if(star>1){
        c.save();c.globalAlpha*=alpha*(i===2?smooth((q-.7)/.25):1-smooth((t-.67)/.09))
        broadcast(c,star,px,py,size*(i===1?.82:1.22),t)
        c.restore()
      }
      word(c,text,px,py,size,-.12*dir*(1-merge),alpha)
    }
  }
  if(t>=1){
    const u=clamp((t-1)/.68)
    c.save()
    c.translate(hit.x,hit.y);c.scale(z,z)
    c.globalAlpha*=1-u
    broadcast(c,star,0,0,.53+u*.46,t)
    for(let j=0;j<18;j++){
      c.rotate(tau/18)
      c.strokeStyle=j%2?'#fff0a5':'#ff800c';c.lineWidth=j%2?.022:.044
      c.beginPath();c.moveTo(.36+.44*u,0);c.lineTo(.48+u*(j%2?.69:.94),0);c.stroke()
    }
    c.restore()
    for(const star of stars)dizzy(c,star.p,z,(t-star.at)/(2-star.at))
  }
  c.restore()
}
