import {melonPose,taps,whole,melonBurst} from './melon-shot.mjs'

const clamp=v=>Math.min(1,Math.max(0,v))
const ease=v=>{const u=clamp(v);return u*u*(3-2*u)}
const pulse=v=>Math.sin(Math.PI*clamp(v))**2
const tau=Math.PI*2,green='#8aff79',gold='#ffdf58',ink='#241931'
export const ripeImpact=.65
export const ripeCues=[...taps.map(q=>[q*.78,'melonTap']),[.565,'ripeCall'],[.69,'ripeStamp'],[1,'ripeHit']]
export function ripeTime(t,a){
  const start=a?.start??0,impact=a?.impact??ripeImpact,end=a?.finish??1
  return t<impact?clamp((t-start)/(impact-start)):1+.5*clamp((t-impact)/(end-impact))
}
// 复用两次敲击，停在双手托瓜的姿态。最后只点头，不进入抛瓜段。
export const heldMelon=t=>Math.min(.525,t/.78)
export function ripeLean(t,singer){
  return singer?.24*ease(t/.24)*(1-ease((t-.46)/.11))-.13*pulse((t-.54)/.39):
    -.09*pulse((t-1.14)/.35)
}
function word(c,p,s,h,col,angle){
  c.save();c.translate(p.x,Math.max(p.y,h*.65));c.rotate(angle)
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  c.font='1000 '+h+'px "Microsoft YaHei",sans-serif'
  c.strokeStyle=ink;c.lineWidth=h*.17;c.strokeText(s,0,0)
  c.fillStyle=col;c.fillText(s,0,0);c.restore()
}
function seal(c,p,h,t){
  const s=h*(.91+.6*(1-ease((t-.58)/.11))+.13*pulse((t-.69)/.11))
  c.save();c.translate(p.x,Math.max(p.y,h*.22));c.rotate(-.23);c.scale(s,s)
  c.globalAlpha*=ease((t-.58)/.08)*(1-ease((t-.96)/.21))
  c.fillStyle='#fff5d9';c.fillRect(-.234,-.133,.468,.266)
  c.strokeStyle=c.fillStyle='#d22a2d'
  for(const d of [0,.018]){
    c.lineWidth=d?.007:.014;c.strokeRect(-.222+d,-.121+d,.444-2*d,.242-2*d)
  }
  c.textAlign='center';c.textBaseline='middle'
  c.scale(.001,.001);c.font='1000 165px "Microsoft YaHei",sans-serif'
  c.fillText('保熟',0,6)
  c.restore()
}
function seed(c,x,y,r,angle,star=false){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r)
  c.beginPath()
  if(star){
    for(let i=0;i<10;i++){
      const k=i%2?.5:1
      c.lineTo(Math.cos(i*Math.PI/5)*k,Math.sin(i*Math.PI/5)*k)
    }
  }else{
    c.moveTo(0,-1.2);c.bezierCurveTo(-1.35,.16,-.39,1,0,1)
    c.bezierCurveTo(.39,1,1.35,.16,0,-1.2)
  }
  c.closePath();c.fillStyle=star?gold:'#281731';c.fill()
  c.strokeStyle=star?ink:gold;c.lineWidth=.16;c.stroke()
  c.restore()
}
function wave(c,a,b,u,z,melonStar){
  const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u-z*.33*Math.sin(u*Math.PI)
  const r=z*(.082+.164*u)
  c.save();c.translate(x,y)
  c.shadowColor=green;c.shadowBlur=.04*z
  c.globalAlpha*=.69
  whole(c,0,0,r,-.35+.58*u,melonStar)
  c.globalAlpha*=1.35
  c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
  for(let i=0;i<3;i++){
    c.beginPath();c.arc(0,0,r*(1.08+.29*i),-1.12,1.12)
    c.lineWidth=.021*z;c.strokeStyle=i===1?'#fff':green;c.stroke()
  }
  c.restore()
}
import {bottleEcho} from './bottle-stage.mjs'
export function ripeScene(c,t,seller,singer,victim,stun,receivers,dir,star=1,melonStar=1){
  if(!seller||!singer||t<=0||t>=1.5)return
  const z=singer.z,{x,y}=melonPose(heldMelon(t))
  const fruit=seller.at(-y/424,dir*x/424),ear=singer.at(.67,-dir*.22)
  const top=singer.at(star>1?1.42:1.15),origin=singer.at(.509,-.127)
  c.save();c.lineCap='round';c.globalAlpha*=clamp((1.5-t)*11)
  for(const [q] of ripeCues.slice(0,2)){
    const u=(t-q)/.212
    if(u<0||u>1)continue
    melonBurst(c,melonStar,fruit.x,fruit.y,.28*z,u)
    word(c,seller.at(melonStar>1?1.4:1.13),'咚！',z*(.145+.052*pulse(u)),gold,-.14)
    for(let j=0;j<=19;j++){
      const k=j/19,h=z*(.013+.052*Math.sin(k*13-u*9)**2)
      const xx=fruit.x+(ear.x-fruit.x)*k,yy=fruit.y+(ear.y-fruit.y)*k-.067*z*Math.sin(k*Math.PI)
      c.save();c.globalAlpha*=clamp(1-4*Math.abs(k-u*1.45+.17))
      c.strokeStyle=j%2?green:'#efffc3';c.lineWidth=.016*z
      c.beginPath();c.moveTo(xx,yy-h);c.lineTo(xx,yy+h);c.stroke();c.restore()
    }
  }
  if(t>.15&&t<.69){
    c.save();c.shadowBlur=z*.056;c.shadowColor=c.fillStyle=green
    c.globalAlpha*=.48+.52*Math.sin(22*t)**2
    c.beginPath();c.ellipse(ear.x,ear.y,z*.039,z*.081,0,0,tau);c.fill();c.restore()
  }
  if(t>=.565&&t<1.17){
    bottleEcho(c,star,top.x,top.y,z*.425,t)
    word(c,top,'熟了！',z*(.19+.07*pulse((t-.565)/.26)),gold,.07)
    seal(c,seller.at(1.17),seller.z,t)
  }
  if(victim){
    const end=victim.at(.98)
    if(t>=.69&&t<1){
      const q=(t-.69)/.31
      wave(c,origin,end,q,z,melonStar)
      bottleEcho(c,star,origin.x+(end.x-origin.x)*q,origin.y+(end.y-origin.y)*q,z*.23,t)
    }
    if(t>=1){
      const u=(t-1)*2
      for(let i=0;i<10;i++){
        const a=i*tau/10+u*3.9,r=z*(.084+.26*ease(u*3))
        seed(c,end.x+r*Math.cos(a),end.y-z*.096+r*Math.sin(a)*.47,z*(stun&&i%2?.075:.044),a,stun&&i%2)
      }
      for(const [i,p] of receivers.entries()){
        const k=clamp((u-.155)/.72),to=p.at(.41)
        const x=end.x+(to.x-end.x)*k,y=end.y+(to.y-end.y)*k-z*(i?.43:.18)*Math.sin(k*Math.PI)
        c.save();c.shadowColor=gold;c.shadowBlur=.063*z
        if(k>0&&k<1)seed(c,x,y,z*.076,k*8)
        if(k>.83){
          c.beginPath();c.arc(to.x,to.y,z*(.076+(k-.83)*.85),0,tau)
          c.strokeStyle=green;c.lineWidth=z*.024;c.stroke()
        }
        c.restore()
      }
    }
  }
  c.restore()
}
