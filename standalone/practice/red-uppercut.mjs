const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const v=clamp(x);return v*v*(3-2*v)}
const tau=2*Math.PI
export const contact=.48
export function uppercut(events,uid,units){
  const count=units.find(u=>u.uid===uid)?.casts||1
  return {power:1-1/Math.max(1,count),hit:events.find(e=>e.source===uid&&e.type==='burst'&&e.n>0)}
}
export function upperTime(a,time){
  return time<a.impact?contact*clamp((time-a.start)/(a.impact-a.start)):
    contact+(1-contact)*clamp((time-a.impact)/(a.finish-a.impact))
}
export function upperPose(t,{power,hit}){
  const sway=t<.24?Math.sin(t*tau/.24):0
  const dip=ease((t-.21)/.12)*(1-ease((t-.408)/.072))
  const dash=ease((t-.32)/.13)*(1-ease((t-.74)/.24))
  const punch=(.66*ease((t-.407)/.073)+.34*ease((t-.53)/.082))*(1-ease((t-.66)/.19))
  const leap=clamp((t-.53)/.25)
  const lift=.03*Math.abs(sway)+.21*4*leap*(1-leap)
  const lean=.086*sway-.18*dip+.14*dash-.16*ease((t-.53)/.09)*(1-ease((t-.67)/.1))
  const flight=hit?clamp((t-.53)/.32):0
  const air=4*flight*(1-flight)
  const shake=hit&&t>=contact&&t<.56?Math.sin((t-contact)*240)*(1-(t-contact)/.08):0
  return {sway,dip,dash,punch,lift,lean,air,shake,
    height:air*(.94+.42*power),spin:tau*ease(flight),smash:hit?Math.sin(Math.PI*clamp((t-.85)/.1)):0}
}

// 坐标以拳手身高为单位，面向对手为正。拳焰从后腰卷到头顶。
export function upperScene(c,t,move,art,at,z,dir,goal){
  if(!z||t>=1)return
  const {punch,dip,sway,air,height}=upperPose(t,move)
  const {power,hit}=move
  const a=at(-.11+.19*punch,.51+.05*punch),b=at(.17,.51),foot=at(0,0)
  const flick=t>.84?Math.sin((t-.84)/.16*tau):0
  const hand=at(-.12-.085*flick-.06*dip+.45*punch+.23*Math.sin(Math.PI*punch),.579-.07*Math.abs(flick)-.29*dip+.205*punch*punch)
  // 转肩时拳峰抵住下巴，短暂停顿后继续向上送拳。
  const catchChin=ease((t-.418)/.062)*(1-ease((t-.53)/.064))
  hand.x+=dir*z*.105*catchChin
  hand.y+=z*.132*catchChin
  const guard=at(.21-.09*punch,.63+.04*sway-.23*punch)
  c.save();c.lineJoin=c.lineCap='round'
  function local(p){c.save();c.translate(p.x,p.y);c.scale(z*dir,z)}
  function wave(p,v){
    if(v<=0||v>=1)return
    local(p);c.globalAlpha*=1-v
    for(const [color,w] of [['#ed2836',.056],['#ffedab',.023]]){
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.ellipse(0,0,.21+.69*v,.05+.13*v,0,0,tau);c.stroke()
      for(let j=0;j<9;j++){
        const x=(j-4)*.2
        c.beginPath();c.moveTo(x*v,0);c.lineTo(x*(v+.14),-(.11+.14*(j%2))*v);c.stroke()
      }
    }
    c.restore()
  }
  wave(foot,(t-.32)/.17)
  if(hit)wave(goal,(t-.85)/.15)
  if(dip){
    local(hand);c.globalAlpha*=dip
    for(let j=0;j<12;j++){
      c.rotate(tau/12);const d=.13+.31*(1-(t*8+j*.37)%1)
      c.strokeStyle=j%2?'#ff2145':'#ffdb67';c.lineWidth=.018
      c.beginPath();c.moveTo(d,0);c.lineTo(d+.064,0);c.stroke()
    }
    c.restore()
  }
  if(t>.41&&t<.74){
    local(hand);c.globalAlpha*=ease((t-.41)/.06)*(1-ease((t-.6)/.14))
    const k=(.62+.56*punch)*(1+.34*power)
    c.scale(k,k)
    for(const col of ['#a30933','#ff2435','#ff9534','#fff8ba']){
      c.beginPath();c.moveTo(-.89,.49)
      c.bezierCurveTo(-.42,.59,.13,.27,.08,-.32)
      c.lineTo(.17,-.16);c.lineTo(.23,-.41)
      c.bezierCurveTo(.4,.08,.12,.48,-.31,.56)
      c.lineTo(-.2,.47);c.quadraticCurveTo(-.56,.63,-.89,.49)
      c.fillStyle=col;c.fill();c.scale(.84,.92)
    }
    c.restore()
  }
  function arm(i,start,end){
    if(!art)return
    const x=(start.x+end.x)/2-dir*z*(i?-.09:.105)
    const y=(start.y+end.y)/2+.18*z
    for(const [col,w] of [['#420b29',.125],['#be1631',.098],['#ff5743',.045]]){
      c.beginPath();c.moveTo(start.x,start.y);c.quadraticCurveTo(x,y,end.x,end.y)
      c.strokeStyle=col;c.lineWidth=z*w;c.stroke()
    }
    c.save();c.translate(end.x,end.y);c.rotate(i?.07:-.31*dir*punch)
    const h=z*(i?1:1+.33*punch+.13*dip+.18*catchChin)
    if(!i){c.shadowColor='#ff152a';c.shadowBlur=z*.14*(dip+punch)}
    c.drawImage(art.gloves[i],-(i?244:117)*h/443,-202*h/443,331*h/443,h)
    c.restore()
  }
  arm(1,b,guard);arm(0,a,hand)
  if(hit&&t>=contact&&t<.61){
    local(hand);const u=(t-contact)/.13;c.globalAlpha*=1-u
    for(let i=0;i<13;i++){
      c.rotate(tau/13);c.beginPath();c.moveTo(.1,-.024);c.lineTo(.22+.27*u+.1*(i%2),0);c.lineTo(.1,.024)
      c.fillStyle=i%2?'#fff5a0':'#ff3b32';c.fill()
    }
    c.restore()
  }
  if(air>0){
    local(goal);c.globalAlpha*=Math.min(1,air*3)
    for(let i=0;i<6;i++){
      c.save();c.translate((i%2?1:-1)*(.28+.28*air+.06*Math.sin(i*5+t*30)),-.28-height*(.33+.13*i))
      c.rotate(.48*Math.cos(i+t*15))
      for(const [color,w] of [['#fff3bd',.042],['#f8163a',.023]]){
        c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.ellipse(0,0,.037,.022,-.48,0,tau);c.stroke()
        c.beginPath();c.moveTo(.03,0);c.lineTo(.03,-.13);c.quadraticCurveTo(.11,-.12,.09,-.06);c.stroke()
      }
      c.restore()
    }
    c.restore()
  }
  c.restore()
}
