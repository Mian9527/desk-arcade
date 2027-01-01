import {note} from './sing-shot.mjs'
import {grass,ramAccent} from './ram-shot.mjs'

const blue='#52eaff',green='#a6fa63',navy='#151231',tau=2*Math.PI
const clamp=x=>Math.min(1,Math.max(0,x))
const pulse=x=>Math.sin(Math.PI*clamp(x))**2
export const chorusAt=.65
// 同一个时钟驱动开口、声纹和左右声道。最后两人同时出声，合唱在回能帧汇合。
export const channels=[
  [.095,.255,'leftVoice'],[.26,.401,'rightVoice'],
  [.402,.49,'leftVoice'],[.49,.56,'rightVoice'],[.56,chorusAt,'bothVoices']
]
export function stereoTime(a,time){
  return time<a.impact?chorusAt*clamp((time-a.start)/(a.impact-a.start)):
    chorusAt+(1-chorusAt)*clamp((time-a.impact)/(a.finish-a.impact))
}
function amplitude(t,start,end){
  const u=(t-start)/(end-start)
  return clamp(u*4)*clamp((1-u)*3)
}
export function stereoPose(t,role){
  let open=0
  for(const [start,end,who] of channels){
    if(who===role||who==='bothVoices')open=Math.max(open,amplitude(t,start,end))
  }
  const u=clamp((t-chorusAt)/(1-chorusAt)),sway=Math.sin(u*tau)*pulse(u)*.18
  const lift=role==='rightVoice'?pulse(t/.26)*.105:role==='leftVoice'?pulse(t/.095)*.08:0
  return {lean:lift-open*(role==='leftVoice'?.18:.205)+sway,open}
}
function stroke(c,w,col){
  c.lineWidth=w;c.strokeStyle=col;c.stroke()
}
function label(c,p,z,role,t,dx){
  const left=role==='leftVoice',active=stereoPose(t,role).open
  c.save();c.translate(p.x+dx,Math.max(.12*z,p.y-.15*z));c.rotate(left?-.07:.07)
  c.globalAlpha*=clamp((.69-t)*14)
  const size=z*(.134+.065*active),word=left?(active?'L 啊':'L'):(active?'R 哈':'R')
  c.font='1000 '+size+'px "Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.strokeStyle=navy;c.lineWidth=.21*size
  c.strokeText(word,0,0);c.fillStyle=left?blue:green;c.fillText(word,0,0)
  c.restore()
}
function beam(c,a,b,u,z,left){
  c.save();c.globalAlpha*=clamp(u*7)*clamp((1-u)*5)
  const color=left?blue:green
  for(let i=0;i<32;i++){
    const k=i/31,f=clamp(1-Math.abs(k-u*1.4+.2)*2.7)
    if(!f)continue
    const x=a.x+(b.x-a.x)*k,y=a.y+(b.y-a.y)*k+(left?-.135:.09)*z*Math.sin(k*Math.PI)
    const h=z*(.012+.085*Math.sin(i*.9-u*12)**2)*f
    c.beginPath();c.moveTo(x,y-h);c.lineTo(x,y+h);stroke(c,z*.019,i%4===0?'#fff':color)
    if(!left&&i%6===0){
      c.beginPath();c.ellipse(x,y-z*.112,z*.052*f,z*.02*f,-.7-u*3,0,tau)
      c.fillStyle=green;c.fill()
    }
  }
  c.restore()
}
function headphones(c,p,z,t){
  const rise=clamp((t-.55)/.1),pop=pulse((t-.615)/.14)
  c.save();c.translate(p.x,p.y)
  const s=z*(.55+.45*rise+.2*pop)
  c.scale(s,s);c.globalAlpha*=rise*clamp((.87-t)/.115)
  c.shadowColor=blue;c.shadowBlur=.045*z
  for(const [w,col] of [[.092,navy],[.063,'#a59aff'],[.019,'#fff']]){
    c.beginPath();c.arc(0,.04,.31,Math.PI,2*Math.PI);stroke(c,w,col)
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(.296,.051);c.rotate(.16)
    c.shadowColor=c.fillStyle=side<0?blue:green
    c.beginPath();c.ellipse(0,0,.092,.148,0,0,tau);c.fill();stroke(c,.022,navy)
    for(let i=-1;i<=1;i++){
      const h=.036+.046*Math.sin(41*t+i)**2
      c.beginPath();c.moveTo(.035*i,-h);c.lineTo(.035*i,h);stroke(c,.019,navy)
    }
    c.restore()
  }
  note(c,-.022,.04,.177,'#fff49d',.15)
  c.restore()
}
import {bottleEcho} from './bottle-stage.mjs'
export function stereoScene(c,t,left,right,team,star=1,ramStar=1){
  if(!left||!right||t<=0||t>=1)return
  const z=(left.z+right.z)*.5,gap=Math.abs(left.top.x-right.top.x)
  const split=Math.max(0,.36*z-gap*.5),dir=left.top.x>right.top.x?-1:1
  const center={x:(left.top.x+right.top.x)/2,y:Math.max(.38*z,Math.min(left.top.y,right.top.y)-(star>1?.385:.115)*z)}
  c.save();c.lineCap='round';c.lineJoin='round'
  c.globalAlpha*=clamp(t*22)*clamp((1-t)*13)
  const reply=stereoPose(t,'rightVoice').open
  ramAccent(c,ramStar,right.foot.x,right.foot.y-.1*z,z*.53*reply,t)
  const loud=stereoPose(t,'leftVoice').open
  if(t<.55)bottleEcho(c,star,left.top.x,left.top.y-.38*z,z*.27*loud,t)
  for(const ear of left.ears){
    c.save();c.shadowColor=c.fillStyle=blue;c.shadowBlur=z*.06
    c.beginPath();c.ellipse(ear.x,ear.y,left.z*.04,left.z*(.053+.028*loud),0,0,tau);c.fill();c.restore()
  }
  for(let i=0;i<17;i++){
    const h=(.052+.11*Math.sin(t*22-i*.56)**2)*right.z*clamp((.8-t)*7)
    grass(c,right.foot.x+(i-8)*right.z*.054,right.foot.y,h,-.52+.46*Math.cos(t*19+i),i)
  }
  if(t<.69){
    label(c,left.top,left.z,'leftVoice',t,-dir*split)
    label(c,right.top,right.z,'rightVoice',t,dir*split)
    for(const [start,end,who] of channels){
      if(t<start||t>=end)continue
      const u=(t-start)/(end-start),both=who==='bothVoices'
      if(both||who==='leftVoice')beam(c,left.mic,both?center:right.mic,u,z,true)
      if(both||who==='rightVoice')beam(c,right.mic,both?center:left.mic,u,z,false)
    }
  }
  if(t>=chorusAt){
    const u=(t-chorusAt)/(1-chorusAt)
    const reach=Math.max(z,...team.map(p=>Math.hypot(p.top.x-center.x,p.top.y-center.y)))
    for(const [i,color] of [blue,green].entries()){
      const k=clamp((u-.09*i)/.65)
      if(!k||k===1)continue
      c.save();c.globalAlpha*=1-k
      c.beginPath();c.arc(center.x,center.y,z*.22+k*reach,0,tau);stroke(c,z*.037,color)
      c.restore()
    }
    for(const p of team){
      const pop=clamp((u-.075)*4)
      if(!pop)continue
      const h=p.z*pop*(.14+.03*pulse((u-.08)/.43))
      const y=Math.max(h,p.top.y-.16*p.z)
      note(c,p.top.x-.064*p.z,y,h,blue,-.18)
      note(c,p.top.x+.045*p.z,y-.029*p.z,h,green,.2)
    }
  }
  if(t>.55&&t<.87){
    bottleEcho(c,star,center.x,center.y,z*.56,t)
    headphones(c,center,z,t)
    ramAccent(c,ramStar,center.x,center.y+.23*z,z*.59*pulse((t-.55)/.32),t)
  }
  c.restore()
}
