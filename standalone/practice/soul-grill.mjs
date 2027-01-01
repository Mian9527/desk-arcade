import {flame} from './grill-duet.mjs'

const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
export function roastPose(t,side){
  const raise=ease(t/.28),swing=ease((t-.31)/.15),reset=ease((t-.54)/.39)
  const reach=swing-reset,up=raise-swing
  return {reach,lift:.087*up-.024*reach,turn:-.16*up-.99*reach,
    lean:(side?-1:1)*(.14*up-.24*reach),nod:.15*reach-.08*up}
}

// 只使用本次施法的伤害和自充能记录。三维沿用逐人的扣血帧。
export function roastHits(events,source,at){
  const hits=[]
  let energy=0
  for(const [i,event] of events.entries()){
    if(event.source!==source)continue
    if(event.type==='grill')hits.push({event,damage:event.n,end:at?.(i)})
    if(event.type==='energy'&&event.target===source&&event.n>0)energy+=event.n
  }
  if(!at)hits.forEach((h,i)=>h.end=.64+.12*i/Math.max(1,hits.length-1))
  return {hits,energy}
}

export function roastScene(c,t,z,tip,chest,hits,energy){
  if(t<=0||t>=1||!tip||!chest)return
  c.save()
  c.lineCap='round'
  const hot=ease(t/.22)*(1-ease((t-.35)/.13))
  if(hot>0){
    for(let i=-1;i<=1;i++){
      const k=hot*z*(1-.48*Math.abs(i))
      flame(c,tip.x+i*z*.069,tip.y,.14*k,(.49+.08*Math.cos(49*t+i))*k)
    }
  }
  if(!hits.length||t<.39){c.restore();return}
  const line=hits.slice().sort((a,b)=>b.p.y-a.p.y)
  const low=line[0].p,high=line.at(-1).p
  const first=Math.min(...hits.map(h=>h.end)),last=Math.max(...hits.map(h=>h.end))
  const fade=1-ease((t-last-.051)/.126)
  const u=ease((t-.455)/Math.max(.1,first-.455))
  c.save()
  c.globalAlpha*=fade
  // 签身从立牌背后穿过，给每张脸留出空间。
  c.beginPath()
  c.rect(low.x-5*z,high.y-2*z,10*z,low.y-high.y+4*z)
  for(const {p} of line)c.rect(p.x-.18*z,p.y-.57*z,.36*z,.31*z)
  c.clip('evenodd')
  c.translate(low.x,low.y)
  c.scale(z,z)
  const dx=(high.x-low.x)/z,dy=(high.y-low.y)/z
  c.rotate(Math.atan2(dx,-dy||.001))
  const length=(Math.hypot(dx,dy)+.63)*u
  const ring=ease((t-.39)/.104)
  c.strokeStyle='#ff9123';c.lineWidth=.027
  c.beginPath();c.ellipse(0,.29,.41*ring,.096*ring,0,0,Math.PI*2);c.stroke()
  if(length>.01){
    c.translate(0,.29)
    for(const [width,color] of [[.17,'#ed310638'],[.092,'#c5230b'],[.056,'#ff8a19'],[.021,'#fff4ae']]){
      c.fillStyle=color
      c.beginPath();c.moveTo(-width/2,0);c.lineTo(-width/2,-.89*length)
      c.lineTo(0,-length);c.lineTo(width/2,-.89*length);c.lineTo(width/2,0);c.fill()
    }
    for(let i=0;i<11;i++){
      const f=i/11
      flame(c,.045*Math.sin(i*3+t*53),-f*length,.073,.11+.08*Math.sin(t*49+i)**2)
    }
  }
  c.restore()
  for(const [i,{p,end}] of line.entries()){
    const age=t-end
    if(age<-.035||fade<=0)continue
    c.save()
    c.translate(p.x,p.y);c.scale(z,z)
    c.globalAlpha*=fade*ease((age+.035)/.047)
    for(let j=-2;j<=2;j++){
      const x=.116*j
      flame(c,x,.18-.064*Math.abs(j),.134,.18+.18*Math.sin(43*t+i+j)**2)
    }
    for(let j=0;j<17;j++){
      const fall=clamp((age+.02)/.18)
      const x=.45*Math.sin(j*19+i)*(.64+.42*fall),y=-.38+.18*Math.sin(j*3)+fall*.57
      c.save();c.translate(x,y);c.rotate(j*7+fall*5)
      c.fillStyle=j%3?'#ffe39b':'#ed3b0d'
      c.strokeStyle=j%3?'#9b4e16':'#782205'
      c.lineWidth=.009
      c.beginPath()
      c.ellipse(0,0,j%3?.026:.038,j%3?.012:.022,0,0,Math.PI*2)
      c.fill();c.stroke()
      c.restore()
    }
    c.restore()
  }
  if(energy>0&&t>=last){
    const q=clamp((t-last)/(1-last))
    for(const [i,{p}] of hits.slice(1).entries()){
      for(let j=0;j<8;j++){
        const f=ease((q-.027*j)/.8)
        if(f<=0||f>=1)continue
        const x=p.x+(chest.x-p.x)*f,y=p.y+(chest.y-p.y)*f-(.4+i*.13)*z*Math.sin(Math.PI*f)
        c.fillStyle=j?'#ffbc2b':'#fff6ad'
        c.beginPath();c.arc(x,y,z*(.061-.005*j),0,Math.PI*2);c.fill()
      }
    }
  }
  c.restore()
}
