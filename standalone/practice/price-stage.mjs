import {broadcast} from './phone-shot.mjs'
import {voiceTime as priceTime} from './voice-stage.mjs'
export {priceTime}
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const pulse=x=>Math.sin(Math.PI*clamp(x))
const tau=Math.PI*2
const flat={start:0,impact:.655,finish:1}
export const flatPriceTime=t=>priceTime(flat,t)

export function pricePose(t){
  const no=x=>Math.sin(tau*clamp(x))*pulse(x)
  const shake=no((t-.26)/.145)+no((t-.45)/.145)
  const point=ease((t-.59)/.093)*(1-ease((t-1.02)/.31))
  const lift=ease(t/.135)*(1-ease((t-1.39)/.48))
  const recoil=pulse((t-.72)/.38)
  return {shake,point,lift,recoil,nod:pulse((t-1.35)/.48)}
}

// 一条 wind 是一次声浪，只有日志中的 burst 才表示实际碰撞。
export function priceHits(events,uid,clock){
  const hits=[]
  for(const [i,event] of events.entries()){
    if(event.source!==uid||!['wind','burst'].includes(event.type))continue
    hits.push({event,damage:event.n,crash:event.type==='burst',at:clock?.(i)})
  }
  if(!clock)for(const [i,h] of hits.entries()){
    h.end=flat.impact+.12*i/Math.max(1,hits.length-1)
    h.at=flatPriceTime(h.end)
  }
  return hits
}

const ink='#2d1429',gold='#ffb822',cream='#fffaca',orange='#ff6900'
function stroke(c,color,w,x,y,a,b){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
}
function title(c,s,x,y,size,color,depth=false){
  c.save()
  c.translate(x,y);c.scale(size/100,size/100)
  c.font='900 100px Arial,"Microsoft YaHei",sans-serif'
  if(depth){
    c.lineWidth=16;c.strokeStyle=ink;c.strokeText(s,0,10)
    c.lineWidth=10;c.strokeStyle='#c35000';c.strokeText(s,0,8)
  }
  c.lineWidth=depth?6:11;c.strokeStyle=ink;c.strokeText(s,0,2)
  c.fillStyle=color;c.fillText(s,0,0)
  c.restore()
}
function television(c,t,z,tv){
  if(t<.095)return
  const expand=ease((t-.14)/.1)*(1-ease((t-.83)/.24))
  c.save()
  c.translate(tv.x,tv.y-.115*expand*z)
  c.scale(z*(.32+.96*expand),z*(.225+.38*expand))
  c.globalAlpha*=1-ease((t-1.66)/.29)
  const snow=t<.165||t>1.16
  c.fillStyle=ink;c.fillRect(-.52,-.54,1.04,1.08)
  c.fillStyle=snow?'#647487':t>=.565&&t<.652?'#100d18':orange
  c.fillRect(-.49,-.47,.98,.94)
  if(snow){
    const tick=Math.floor(t*65)
    for(let i=0;i<52;i++){
      c.fillStyle=i%2?'#d8eee8':'#25323d'
      c.fillRect(-.48+((i*73+tick*23)%97)/117,-.46+((i*13+tick)%27)/30,.128,.033)
    }
  }else if(t<.565||t>=.652){
    c.fillStyle='#ff9c31'
    for(let i=0;i<7;i++)c.fillRect(-.48,i*.126-.44,.96,.013)
    c.scale(1,(.32+.96*expand)/(.225+.38*expand))
    if(t<.565){
      const second=t>=.36
      title(c,second?'2999？':'3999？',.025,0,.245,'white')
      const cross=clamp((t-(second?.465:.277))/.057)
      if(cross){
        for(const s of [-1,1]){
          stroke(c,'white',.067,-.27,s*.166,-.27+.54*cross,s*(.166-.332*cross))
          stroke(c,'#ea1639',.041,-.27,s*.166,-.27+.54*cross,s*(.166-.332*cross))
        }
      }
    }else if(t<.85){
      title(c,'只要',0,-.129,.116,cream)
      title(c,'1999！',.038,.072,.236,cream)
    }
  }
  c.restore()
  if(t>1.15)for(const side of [-1,1]){
    const p=clamp((t-1.15)/.85)
    c.save();c.translate(tv.x+side*.165*z,tv.y-.1*z);c.scale(z,z)
    c.globalAlpha*=pulse(p)*.88
    c.beginPath();c.moveTo(0,0)
    c.bezierCurveTo(-side*.18,-.21*p,side*.22,-.36*p,side*.06,-.65*p)
    c.lineWidth=.038;c.strokeStyle='#fffefa';c.stroke()
    c.restore()
  }
}

function coins(c,p,z,age){
  if(age<0||age>=1)return
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  c.globalAlpha*=1-ease((age-.48)/.52)
  for(let i=0;i<10;i++){
    const a=tau*i/10+.15,r=.14+(.62+.09*(i%3))*age
    const x=r*Math.cos(a),y=r*Math.sin(a)-.75*age+1.08*age*age
    c.save();c.translate(x,y);c.rotate(a+age*7)
    if(i%2){
      c.fillStyle=cream;c.fillRect(-.012,-.084,.024,.168)
      c.fillRect(-.055,-.012,.11,.024)
    }else{
      c.scale(.24+.76*Math.abs(Math.cos(i+age*12)),1)
      c.beginPath();c.arc(0,0,.078,0,tau)
      c.fillStyle=gold;c.fill();c.strokeStyle='#b15207';c.lineWidth=.014;c.stroke()
      stroke(c,cream,.019,0,-.04,0,.04)
    }
    c.restore()
  }
  c.restore()
}

function wave(c,t,z,tv,hit,primary,collision,star){
  const q=clamp((t-.745)/(hit.at-.745)),age=t-hit.at
  if(q<=0||age>.22)return
  const dx=hit.p.x-tv.x,dy=hit.p.y-tv.y
  // 接触后数字随受击者移至碰撞格，撞墙或撞人时再碎开。
  const travel=collision?.p&&collision.at>hit.at?ease(age/(collision.at-hit.at)):0
  const x=tv.x+dx*q+(travel?(collision.p.x-hit.p.x)*travel:0)
  const y=tv.y+dy*q-.21*z*pulse(q)+(travel?(collision.p.y-hit.p.y)*travel-.13*z*pulse(travel):0)
  c.save();c.translate(x,y);c.scale(z,z)
  c.globalAlpha*=1-ease(age/.22)
  if(primary)broadcast(c,star,0,0,.67,t)
  c.save();c.rotate(Math.atan2(dy,dx))
  for(let i=0;i<3;i++){
    const r=.18+i*.105+.21*q
    c.beginPath();c.arc(-.25,0,r,-1.18,1.18)
    c.lineWidth=.056-i*.011;c.strokeStyle=i===1?cream:orange;c.stroke()
  }
  c.restore()
  if(primary)for(let i=0;i<4;i++){
    c.save()
    const grow=ease(q*3.8)
    c.translate((i-1.5)*(.115+.135*grow),-.09*pulse(q*1.6-i*.14))
    c.rotate(.24*Math.sin(q*8+i)*pulse(q))
    const size=.21+.23*grow
    const digit='1999'[i]
    title(c,digit,0,0,size,gold,true)
    stroke(c,cream,.016,-.062,-.31*size,.015,-.31*size)
    c.restore()
  }
  c.restore()
}

export function priceScene(c,t,z,hand,tv,finger,hits,star=1){
  if(!hand||!tv||!(z>0)||t<=0||t>=2)return
  const {point}=pricePose(t)
  c.save();c.textAlign='center';c.textBaseline='middle';c.lineCap='round';c.lineJoin='round'
  if(t>.045&&t<.72){
    const q=ease((t-.045)/.11)
    c.save();c.globalAlpha*=1-ease((t-.57)/.15)
    for(const s of [-1,1])stroke(c,'#ffb43d',z*.015,hand.x,hand.y,
      hand.x+(tv.x-hand.x)*q,hand.y+(tv.y-hand.y+s*.076*z)*q)
    broadcast(c,star,hand.x,hand.y,z*.23*q,t)
    const u=q*((t*6)%1)
    stroke(c,cream,.044*z,hand.x+(tv.x-hand.x)*u,hand.y+(tv.y-hand.y)*u,
      hand.x+(tv.x-hand.x)*u,hand.y+(tv.y-hand.y)*u+.03*z)
    c.restore()
  }
  if(finger&&point>.01){
    c.save();c.translate(finger.x,finger.y);c.scale(z,z)
    for(const [color,w] of [[ink,.068],['#ffe2c5',.043]])
      stroke(c,color,w,0,0,.023*point,-.154*point)
    c.restore()
  }
  television(c,t,z,tv)
  let primary=true
  for(const h of hits)if(!h.crash&&h.p){
    const collision=hits.find(v=>v.crash&&v.event.target===h.event.target)
    if(!collision||t<collision.at)wave(c,t,z,tv,h,primary,collision,star)
    primary=false
  }
  for(const h of hits)if(h.crash&&h.p)coins(c,h.p,z,(t-h.at)/.58)
  c.restore()
}
