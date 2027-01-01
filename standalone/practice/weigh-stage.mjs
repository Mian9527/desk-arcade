import {broadcast} from './phone-shot.mjs'
import {whole,split,weighPose} from './melon-shot.mjs'
import {voiceTime as weighTime} from './voice-stage.mjs'
export {weighTime}

// 实战用各自的接触帧。平面版用同一顺序驱动飞瓜、击退、掉血和撞碎。
const flat={start:0,impact:.655,finish:1}
export const flatWeighTime=t=>weighTime(flat,t)
export const slapAt=.795
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const pulse=x=>Math.sin(Math.PI*clamp(x))
const ink='#251932',green='#67ff92',red='#ff354b',white='#fff9db'

export function weighHits(events,uid,clock){
  const hits=[]
  for(const [i,event] of events.entries()){
    const crash=event.type==='burst'&&event.source===uid
    if(event.type!=='melon'&&!crash)continue
    hits.push({event,crash,damage:event.n,at:clock?.(i)})
  }
  if(!clock)for(const [i,h] of hits.entries()){
    h.end=flat.impact+.122*i/Math.max(1,hits.length-1)
    h.at=flatWeighTime(h.end)
  }
  return hits
}

export function scanner(t){
  const lift=ease((t-.10)/.165)*(1-ease((t-1.28)/.48))
  const scan=ease((t-.222)/.273)
  const surprise=pulse((t-.46)/.224)
  return {lift,scan,surprise,lean:.14*lift-.29*surprise}
}

function label(c,text,x,y,size,col){
  c.save();c.translate(x,y);c.scale(size/100,size/100)
  c.font='900 100px "Microsoft YaHei",sans-serif'
  c.strokeStyle=ink;c.lineWidth=11;c.strokeText(text,0,0)
  c.fillStyle=col;c.fillText(text,0,0)
  c.restore()
}
function line(c,col,w,...pts){
  c.beginPath();c.strokeStyle=col;c.lineWidth=w
  for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  c.stroke()
}

function scale(c,t,press){
  const y=-.29+.028*press
  c.fillStyle=ink;c.fillRect(.22,-.253,.62,.192)
  c.fillStyle='#a5bfcc';c.fillRect(.24,-.237,.58,.157)
  c.fillStyle='#092638';c.fillRect(.255,-.218,.39,.122)
  for(let i=0;i<6;i++){
    c.fillStyle=i===5?red:i===4?'#fff389':'#46556b'
    c.fillRect(.663+i%3*.045,-.208+Math.floor(i/3)*.054,.035,.043)
  }
  const weight=t<.18?'0.00':t<.52?(3+12*ease((t-.18)/.34)).toFixed(2):t<1.27?'少秤！':'0.00'
  label(c,weight,.455,-.158,.094,weight==='少秤！'?'#ff6166':green)
  line(c,ink,.068,.22,y,.84,y)
  line(c,'#dae9f2',.04,.22,y,.84,y)
}

function magnet(c,t,dir){
  if(t<.4||t>1.44)return
  const fly=ease((t-.46)/.212)
  c.save()
  c.globalAlpha*=ease((t-.40)/.06)*(1-ease((t-1.1)/.34))
  c.translate(.54-.53*fly,-.028-.225*fly-.074*pulse(fly))
  c.rotate(-.62*dir*fly)
  c.strokeStyle=red;c.lineWidth=.014;c.strokeRect(-.129,-.102,.258,.204)
  for(const [col,w] of [[ink,.067],[red,.045]])line(c,col,w,-.068,-.04,-.068,.049,.068,.049,.068,-.04)
  for(const side of [-1,1])line(c,white,.045,.068*side,-.058,.068*side,-.03)
  c.restore()
}

function fragments(c,p,z,u,melonStar){
  if(!p||u<0||u>=1)return
  c.save();c.translate(p.x,p.y);c.scale(z/430,z/430)
  split(c,u,melonStar)
  c.globalAlpha*=1-ease((u-.52)/.45)
  for(let i=0;i<9;i++){
    const angle=2.4*i,d=(75+128*u)*(1+i%3*.25)
    c.save();c.translate(d*Math.cos(angle),d*Math.sin(angle)+154*u*u-117*u)
    c.rotate(angle+u*6);c.beginPath();c.ellipse(0,0,5,11,0,0,2*Math.PI)
    c.fillStyle=ink;c.fill();c.restore()
  }
  c.restore()
}

export function weighScene(c,t,z,foot,hand,hits,dir,star=1,melonStar=1){
  if(!foot||!hand||!(z>0)||t<=0||t>=2)return
  const {x,y,press}=weighPose(t),{scan}=scanner(t)
  const from={x:foot.x+dir*x*z/424,y:foot.y+y*z/424}
  const opacity=ease(t/.1)*(1-ease((t-1.53)/.39))
  c.save();c.lineCap='round';c.lineJoin='round';c.textAlign='center';c.textBaseline='middle'
  c.save();c.globalAlpha*=opacity
  c.translate(foot.x,foot.y);c.scale(z,z)
  c.save();c.scale(dir,1)
  // 秤体镜像时数字仍然从左往右读。
  if(dir<0){c.translate(1.06,0);c.scale(-1,1)}
  scale(c,t,press)
  c.restore()
  if(t<slapAt)whole(c,dir*x/424,y/424,.165,-.18+.48*ease(t/.24),melonStar)
  if(t>.19&&t<.54){
    c.save();c.scale(dir,1)
    c.globalAlpha*=ease((t-.19)/.05)*(1-ease((t-.486)/.054))
    const edge=-.722+.727*scan
    const hx=(hand.x-foot.x)*dir/z,hy=(hand.y-foot.y)/z
    c.fillStyle='#55ff982e';c.beginPath();c.moveTo(hx,hy);c.lineTo(.16,edge);c.lineTo(.90,edge);c.fill()
    for(let i=0;i<8;i++){
      const a=.18+i*.1
      line(c,'#83ffab94',.007,a,-.72,a,edge)
      if(i*.1<.727*scan)line(c,'#83ffab94',.007,.16,-.72+i*.1,.9,-.72+i*.1)
    }
    line(c,star===2?'#42eaff':star===3?'#ffcc37':green,.022,.16,edge,.90,edge)
    broadcast(c,star,.53,edge,.35,t)
    c.restore()
  }
  c.save();c.scale(dir,1);magnet(c,t,dir);c.restore()
  c.restore()
  if(t>.49&&t<.795){
    const k=ease((t-.49)/.064)*(1-ease((t-.695)/.1))
    label(c,'这秤有问题！',hand.x,Math.max(.14*z,hand.y-.56*z),z*.177*k,'#ffdf55')
  }
  if(t>=slapAt){
    const balls=hits.filter(h=>!h.crash&&h.p)
    for(const [i,h] of balls.entries()){
      const crash=hits.find(v=>v.crash&&v.event.target===h.event.target)
      if(crash&&t>=crash.at)continue
      const q=clamp((t-slapAt)/(h.at-slapAt)),fade=1-ease((t-h.at)/.16)
      if(!fade)continue
      const arc=pulse(q),fan=i-(balls.length-1)/2
      c.save();c.globalAlpha*=fade
      line(c,'#ffdb5a',.027*z,from.x,from.y,from.x+dir*.13*z*arc,from.y-.19*z*arc)
      broadcast(c,star,from.x+(h.p.x-from.x)*q+dir*fan*.14*z*arc,from.y+(h.p.y-from.y)*q-z*(.49+fan*.23)*arc,.25*z*arc,t)
      whole(c,from.x+(h.p.x-from.x)*q+dir*fan*.14*z*arc,
        from.y+(h.p.y-from.y)*q-z*(.49+fan*.23)*arc,z*(.165+.022*arc),dir*q*6.4,melonStar)
      c.restore()
    }
    for(const h of hits)if(h.crash)fragments(c,h.p,z,(t-h.at)/.59,melonStar)
  }
  c.restore()
}
