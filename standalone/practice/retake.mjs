import {dragonWake,dragonKnuckle} from './dragon-fist.mjs'
const clamp=x=>Math.max(0,Math.min(1,x))
const step=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const ink='#231428',white='#fffbe0',gold='#ffbb16',cyan='#5bfcff'
export const cuts=[.12,.625],contacts=[.42,.745]

export function takes(events,uid){
  const list=[]
  for(const [i,e] of events.entries()){
    if(e.source!==uid||e.type!=='burst')continue
    list.push({i,event:e,stun:list.length===1&&events.some(v=>v.type==='stun'&&v.source===uid&&v.target===e.target)})
  }
  return list
}
// 两个接触点分别锚定伤害日志。只有一拳时，直接收势。
export function takeTime(a,t){
  const [first,next]=a.takes
  const hit=a.at[first?.i]??a.impact
  if(t<hit)return contacts[0]*clamp((t-a.start)/(hit-a.start))
  if(!next)return .42+.58*clamp((t-hit)/(a.finish-hit))
  const last=a.at[next.i]
  if(t<last)return .42+.325*clamp((t-hit)/(last-hit))
  return .745+.255*clamp((t-last)/(a.finish-last))
}
export function takePose(q,twice){
  const second=twice&&q>=.587
  const back=twice?step(q,.468,.586):step(q,.49,.815)
  const drive=second?step(q,.645,.745)*(1-step(q,.789,.909)):step(q,.302,.42)*(1-back)
  const load=second?step(q,.587,.657)*(1-step(q,.654,.742)):step(q,.135,.302)*(1-step(q,.31,.417))
  const clap=cuts.slice(0,twice?2:1).reduce((n,t)=>n+step(q,t-.054,t)*(1-step(q,t+.035,t+.142)),0)
  return {second,drive,load,clap,back}
}
// 场记原画的上板以左侧铆钉为轴。保留喇叭、眼睛和下板原位。
export function hinge(image,angle){
  const sheet=document.createElement('canvas')
  sheet.width=330;sheet.height=432
  const c=sheet.getContext('2d')
  const blade=()=>{
    c.beginPath();c.moveTo(58,59);c.lineTo(270,0);c.lineTo(277,46)
    c.lineTo(130,76);c.lineTo(84,76);c.closePath()
  }
  c.drawImage(image,0,0,330,432)
  c.save();blade();c.clip();c.clearRect(0,0,330,432);c.restore()
  c.save();c.translate(77,78);c.rotate(angle);c.translate(-77,-78)
  blade();c.clip();c.drawImage(image,0,0,330,432);c.restore()
  c.drawImage(image,56,67,29,32,56,67,29,32)
  return sheet
}
function line(c,x,y,dx,dy,color,w){
  c.beginPath();c.moveTo(x,y);c.lineTo(dx,dy);c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
function slate(c,q,p,z,twice,flat){
  const cut=twice&&q>=.457&&q<.611,pass=q>=(twice?.889:.776)
  const words=pass?'过！':cut?'卡！再来一条！':twice&&q>=.611?'第 2 条':'第 1 条'
  const {clap}=takePose(q,twice)
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  if(flat){
    c.save();c.translate(-.235,0);c.rotate(-.31*(1-clap))
    line(c,0,0,.47,0,ink,.068)
    for(let j=0;j<4;j++)line(c,.055+.117*j,-.015,.083+.117*j,.015,white,.023)
    c.restore()
    line(c,-.235,.048,.235,.048,ink,.042)
  }
  c.translate(0,-.235-.031*clap);c.rotate(cut?-.075:pass?-.14:0)
  const w=pass?.436:cut?1.16:.72,h=pass?.266:.22
  const color=cut?'#ff6440':pass?'#3fe9a6':gold
  c.fillStyle=ink;c.fillRect(-w/2,-h/2,w,h)
  c.lineWidth=.015;c.strokeStyle=color;c.strokeRect(-w/2,-h/2,w,h)
  for(let j=0;j<4;j++){
    c.fillStyle=color
    c.fillRect(-w/2+.017+j*(w-.069)/3,-h/2-.04,.035,.028)
  }
  c.fillStyle=pass?'#7fffbd':white;c.textAlign='center';c.textBaseline='middle'
  c.font='900 '+(pass?.187:.137)+'px sans-serif'
  c.fillText(words,0,.009)
  c.restore()
}
function fist(c,art,from,p,z,q,twice,star,animated){
  const {drive,load,second,back}=takePose(q,twice)
  if(!drive&&!load)return
  const dir=p.x<from.x?-1:1
  const x=(p.x-from.x)/z-dir*.103,y=(p.y-from.y)/z
  const dx=x*drive-dir*.074*load,dy=y*drive+(second?.221:.061)*load+(second?.142*Math.sin(Math.PI*drive):0)
  c.save();c.translate(from.x,from.y);c.scale(z,z)
  c.globalAlpha*=clamp((drive+load)*5)
  const rewind=twice&&!second&&back>0
  if(!animated)for(const [color,w] of [[ink,.168],['#da570e',.14],['#ffb523',.098]]){
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(dx*.68,dy*.48+(second?.178:.025)*drive,dx,dy)
    c.lineWidth=w;c.strokeStyle=color;c.stroke()
  }
  if(!animated&&drive>.14){
    c.save()
    c.translate(dx*.22,dy*.22+(second?.061:.009)*drive)
    c.rotate(Math.atan2(dy+(second?.21:.025)*drive,dx))
    for(const [x,col,w] of [[-.018,ink,.044],[.007,gold,.039],[.018,white,.009]]){
      line(c,x,-.069,x,.069,col,w)
    }
    c.restore()
  }
  if(rewind){
    for(let j=0;j<3;j++)line(c,dx+.09*dir,.107+j*.026,x+.056*dir,.107+j*.026,cyan,.01)
    for(let j=0;j<2;j++){
      const u=dir*(.134+.101*j)
      c.fillStyle=cyan;c.beginPath();c.moveTo(u,-.19);c.lineTo(u+.081*dir,-.237);c.lineTo(u+.081*dir,-.143);c.fill()
    }
  }
  if(second&&drive>.1){
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(dx-dir*.17,dy+.293+.045*j);c.quadraticCurveTo(dx+dir*(.14+.035*j),dy+.18,dx+dir*.038,dy)
      c.strokeStyle=j===1?white:gold;c.lineWidth=.016;c.stroke()
    }
  }
  c.translate(dx,dy);c.scale(dir,1);c.rotate(second?-1.15*drive:-.15)
  dragonWake(c,star,0,0,(second?.56:.38)*drive,0,q)
  if(animated){c.restore();return}
  const r=.091+.039*drive+(second?.032*drive:0)
  c.beginPath();c.ellipse(-r*.67,0,.04,r*.84,0,0,Math.PI*2);c.fillStyle=gold;c.fill();c.strokeStyle=ink;c.lineWidth=.014;c.stroke()
  c.beginPath();c.ellipse(0,0,r,r*.87,0,0,Math.PI*2)
  c.fillStyle=white;c.fill();c.stroke();c.clip()
  if(star>1&&art?.naturalWidth)dragonKnuckle(c,art,star,-r,-r*.89,2*r,1.78*r)
  else if(art?.naturalWidth)c.drawImage(art,46,234,71,66,-r,-r*.89,2*r,1.78*r)
  else for(let j=-1;j<2;j++)line(c,0,j*.032,r,j*.032,ink,.007)
  c.restore()
}
function flash(c,p,z,u){
  if(u<0||u>=1)return
  c.save();c.translate(p.x,p.y);c.scale(z,z);c.globalAlpha*=1-u
  for(let j=0;j<11;j++){
    c.rotate(Math.PI*2/11)
    const r=.048+.16*u
    line(c,r,0,r+(j%2?.075:.14)*(1-u),0,j%2?white:gold,.022)
  }
  c.restore()
}
export function retakeScene(c,q,z,hand,board,hits,art,duang,flat=false,star=1,animated=false){
  if(!hand||!board||!hits.length||!z||q<=0||q>=1)return
  const twice=hits.length>1
  c.save();c.lineJoin='round';c.lineCap='round'
  c.globalAlpha*=step(q,0,.042)*(1-step(q,.947,1))
  slate(c,q,board,z,twice,flat)
  const {second}=takePose(q,twice)
  const p=hits[second?1:0].p
  fist(c,art,hand,p,z,q,twice,star,animated)
  for(const [j,h] of hits.entries()){
    const u=(q-contacts[j])/(j?.204:.104)
    flash(c,h.p,z,u)
    if(h.stun&&h.head&&u>=0&&u<1.22){
      c.save();c.translate(h.head.x,h.head.y);c.scale(z,z)
      for(let k=0;k<3;k++){
        const a=u*5+k*2*Math.PI/3
        c.save();c.translate(.208*Math.cos(a),.038*Math.sin(a))
        c.rotate(a);c.beginPath()
        for(let j=0;j<10;j++){
          const r=j%2?.025:.057
          c.lineTo(r*Math.cos(j*Math.PI/5),r*Math.sin(j*Math.PI/5))
        }
        c.closePath();c.lineWidth=.012;c.strokeStyle=ink;c.stroke();c.fillStyle=gold;c.fill();c.restore()
      }
      c.restore()
    }
    if(j&&u>=0&&u<1&&h.event.n>0)duang(c,{x:h.p.x+(hand.x<h.p.x?-1:1)*.87*z,y:h.p.y-.84*z},u,.185*z,true)
  }
  c.restore()
}
