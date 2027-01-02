import {whipTimes,whipPose,whipScene,whipHeight} from './whip-shot.mjs'
import {dubWord,dubWave} from './flat.mjs'

export const snapDuration=1.30
export const flatSnapEnd=.81
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const k=clamp(x);return k*k*(3-2*k)}

// 只为记录中的出招分配轨迹，保留击倒、打断和换目标时的顺序。
export function snapSequence(events,singer,horse,times){
  const hits=[],voices=[],whips=[]
  events.forEach((event,i)=>{
    if(event.type!=='bolt'||event.source!==horse&&event.source!==singer)return
    const voice=event.source===singer,list=voice?voices:whips
    const hit={event,voice,index:list.length,at:times?.[i]}
    list.push(hit);hits.push(hit)
  })
  if(!times){
    const gap=Math.min(.115,.615/Math.max(1,hits.length-1))
    hits.forEach((hit,i)=>{hit.at=Math.round((.48+i*gap)*1000)/1000})
  }
  return {hits,voices,whips,singer,horse}
}

// 逐段映射到原五连鞭的腕点时间，歌瓶先开口，右手下劈在最后一次命中时落地。
export function snapClock(t,{whips}){
  let prev=0,pose=0
  for(const {at,index} of whips){
    const next=whipTimes[index]
    if(t===at)return next
    if(t<at)return pose+(next-pose)*clamp((t-prev)/(at-prev))
    prev=at;pose=next
  }
  return pose+(1-pose)*clamp((t-prev)/(whips.length===5?snapDuration-prev:.17))
}

export function snapPose(t,{voices}){
  const inhale=.23*ease(t/.25)*ease((.433-t)/.15)
  let lean=inhale
  for(const {at,index} of voices){
    const age=t-at
    lean-=[.19,.235,.37,.27,.405][index]*ease((age+.108)/.081)*ease((.043-age)/.07)
  }
  if(voices.length===5)lean+=.34*ease((t-1.055)/.09)*ease((snapDuration-t)/.13)
  return lean
}

// 文字沿声波飞到该次攻击的落点，保留话筒至目标的方向，字形不翻转。
import {bottleEcho} from './bottle-stage.mjs'
function shout(c,age,i,z,mic,end,bottleStar){
  const lead=i===4?.098:.078,tail=i===4?.12:.055
  if(!end||!mic||age < -lead||age>=tail)return
  const q=clamp(1+age/lead),r=clamp(age/tail)
  const color=['#67edff','#ff9cd8','#6afaff','#ff94db','#ffdf65'][i]
  const size=Math.max(i===4?16:12,z*[.28,.31,.355,.325,.482][i])
  const angle=Math.atan2(end.y-mic.y,end.x-mic.x)
  c.save();c.globalAlpha*=ease(q*4)*(1-r*r)
  const p=dubWave(c,mic,end,q,size*1.13,color)
  bottleEcho(c,bottleStar,p.x,p.y,size*.84,age+i)
  const count=i===2?4:i===4?5:2
  c.save();c.translate(p.x,p.y);c.rotate(angle);c.lineCap='round'
  for(let j=0;j<count;j++){
    const radius=size*(.54+j*.185+r*.72)
    c.beginPath();c.arc(-size*.31*j,0,radius,-.87,.87)
    c.lineWidth=size*.14;c.strokeStyle='#17234d';c.stroke()
    c.lineWidth=size*.076;c.strokeStyle=color;c.stroke()
  }
  if(age>=0){
    c.beginPath()
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,k=(j%2?.77:1.1)+r*.54
      c.moveTo(Math.cos(a)*size*k,Math.sin(a)*size*k)
      c.lineTo(Math.cos(a)*size*(k+.34),Math.sin(a)*size*(k+.34))
    }
    c.lineWidth=.07*size;c.strokeStyle=color;c.stroke()
  }
  c.restore()
  const pop=1+.31*Math.sin(Math.PI*Math.min(1,r*1.8))
  dubWord(c,{x:p.x+size*.16,y:p.y-size*(.19+.66*r)},'啪！',size*pop,i===4?'#fff398':color,i%2?.11:-.12)
  c.restore()
}

export function snapScene(c,t,snap,dir,z,handAt,mic,aim,star=1,bottleStar=1){
  if(!(z>0)||t<=0||t>=snapDuration)return
  const clock=snapClock(t,snap),frame=whipPose(clock,dir,snap.whips.length)
  const hands=frame.hands.map(({x,y},i)=>handAt(x,y,i))
  const hits=snap.whips.map(({event,index})=>({
    event,at:whipTimes[index],point:aim(event,whipHeight[index])
  }))
  whipScene(c,clock,z,hands,hits,star)
  if(mic&&t<.38){
    c.save();c.translate(mic.x,mic.y);c.scale(dir*z,z)
    c.globalAlpha*=Math.sin(Math.PI*t/.38);c.lineWidth=.021;c.strokeStyle='#9efaff'
    for(let j=-1;j<=1;j++){
      const d=.09+.25*(1-t/.38)
      c.beginPath();c.moveTo(d,j*.14);c.quadraticCurveTo(d*.6,j*.056,.04,j*.029);c.stroke()
    }
    c.restore()
  }
  for(const {at,index,event} of snap.voices){
    if(Math.abs(t-at)<.121)shout(c,t-at,index,z,mic,aim(event,.61),bottleStar)
  }
}
