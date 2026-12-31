import {taiji} from './flat.mjs'

const tau=Math.PI*2
const ease=t=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k)}
const ice='#e9ffff',deep='#073656',aqua='#4ef2ed'
export const spaHit=.66
export function spaTime(a,time){
  const hit=a.at[a.fx.findIndex(e=>e.type==='heal'||e.type==='shield')]??a.impact
  return time<hit?spaHit*(time-a.start)/(hit-a.start):
    spaHit+(1-spaHit)*(time-hit)/(a.finish-hit)
}
export function spaPose(t){
  const nod=ease((t-.7)/.08)*ease((1-t)/.09)
  return {open:0,push:0,tilt:.16*Math.sin(5*Math.PI*t)*ease(t/.1)*ease((1-t)/.16),
    nod:.084*nod*Math.sin(tau*(t-.7)/.3)}
}

// 水鱼按日志中的受益人归并，回血和护盾可能只有一项实际生效。
export function spaTargets(events,panda,capy,locate){
  const group=new Map()
  for(const e of events){
    if(!(e.n>0)||!(e.type==='heal'&&e.source===capy||e.type==='shield'&&e.source===panda))continue
    if(!group.has(e.target)){
      const p=locate(e)
      if(!p)continue
      group.set(e.target,{...p,heal:0,shield:0})
    }
    group.get(e.target)[e.type]+=e.n
  }
  return [...group.values()]
}

function pool(c,p,t,z,k){
  if(k<=0)return
  c.save();c.translate(p.x,p.y);c.scale(z*k,z*k)
  for(let i=0;i<3;i++){
    const r=.45-i*.077+.017*Math.sin(t*34+i)
    c.beginPath();c.ellipse(0,0,r,r*.32,0,0,tau)
    c.fillStyle=['#0a698cbf','#2bd7dca6','#93fff994'][i];c.fill()
    c.lineWidth=i?.015:.026;c.strokeStyle=i?ice:aqua;c.stroke()
  }
  for(const s of [-1,1]){
    const x=.32*s,y=-.06-.044*Math.sin(t*21+s)
    c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+.13,y-.11,x-.12,y-.19,x,y-.33)
    c.strokeStyle='#fff6dfca';c.lineWidth=.035;c.stroke()
  }
  c.restore()
}
// 以鱼头为前进方向。躯干沿脊线逐段弯曲，尾柄与两片尾鳍依次滞后。
function koi(c,x,y,a,z,i,t){
  c.save();c.translate(x,y);c.rotate(a);c.scale(z,z)
  const phase=39*t+i*Math.PI,turn=1-ease((t-.38)/.17)
  const flex=.081*Math.sin(phase)-.097*turn
  const tail=flex+.113*Math.sin(phase-1.16)-.076*turn
  const edge=i?'#156587':'#86fff2',shadow=i?'#548ba6':'#030e26'
  const gold=i?'#cc7829':'#ffdb83',light=i?'#ffffff':'#35759b'
  const tint=(a,b,d)=>{
    const g=c.createLinearGradient(0,-.124,0,.124)
    if(!g)return b
    g.addColorStop(0,a);g.addColorStop(.32,b);g.addColorStop(.74,d);g.addColorStop(1,a)
    return g
  }
  const fill=(color,line=edge,w=.012)=>{
    c.closePath();c.fillStyle=color;c.fill()
    c.strokeStyle=line;c.lineWidth=w;c.stroke()
  }
  const stroke=(color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  const dot=(u,v,r,color)=>{c.beginPath();c.arc(u,v,r,0,tau);c.fillStyle=color;c.fill()}
  const silk=tint(i?'#7bdedc':'#1b7a93',i?'#f7ffff':'#3bbfbf',i?'#b7f7ff':'#0e395a')
  const flap=.027*Math.sin(phase+.65)
  for(const s of [-1,1]){
    const tip=tail+s*(.151+flap)
    c.beginPath();c.moveTo(-.185,flex+s*.024)
    c.bezierCurveTo(-.262,flex+s*.054,-.277,tip,-.46,tip+s*.018)
    c.bezierCurveTo(-.385,tip-s*.048,-.367,tail+s*.007,-.285,tail*.36+flex*.64)
    c.quadraticCurveTo(-.239,flex,-.18,flex-s*.027)
    fill(silk,edge,.012)
    for(const k of [.45,.79]){
      c.beginPath();c.moveTo(-.226,flex)
      c.bezierCurveTo(-.299,flex,-.327,tail+s*.115*k,-.41,tip)
      stroke(k>.5?ice:gold,.008)
    }
    c.beginPath();c.moveTo(.106,s*.066)
    c.bezierCurveTo(.076,s*.187,-.02,s*(.167+flap),-.094,s*(.21+flap))
    c.quadraticCurveTo(-.072,s*.122,.002,s*.076)
    fill(silk)
    c.beginPath();c.moveTo(.063,s*.084);c.quadraticCurveTo(.023,s*.138,-.052,s*(.17+flap))
    stroke(gold,.011)
  }
  c.beginPath();c.moveTo(.245,0)
  c.bezierCurveTo(.235,-.088,.122,-.147,-.008,-.11)
  c.bezierCurveTo(-.116,-.086,-.153,flex-.019,-.237,flex-.024)
  c.quadraticCurveTo(-.258,flex,-.237,flex+.027)
  c.bezierCurveTo(-.135,flex+.012,-.087,.119,.039,.119)
  c.bezierCurveTo(.17,.119,.242,.068,.245,0)
  fill(tint(shadow,light,i?'#d5f5ff':'#091933'),edge,.018)
  c.save();c.clip()
  for(let row=0;row<4;row++)for(let k=-1;k<=1;k++){
    const u=.041-row*.051-.02*Math.abs(k),v=.064*k+flex*row*row/17
    c.beginPath();c.moveTo(u,v-.031);c.quadraticCurveTo(u-.056,v,u,v+.031)
    stroke(i?'#6ac2cc':'#5485a6',.0075)
  }
  c.beginPath();c.moveTo(.106,-.105);c.quadraticCurveTo(.021,0,.106,.105)
  stroke(gold,.014)
  c.beginPath();c.moveTo(.058,-.034);c.quadraticCurveTo(-.06,-.055,-.173,flex)
  stroke(i?'#ffffff':'#80e3ef',.014)
  c.restore()
  for(const s of [-1,1]){
    dot(.166,s*.071,.023,gold);dot(.168,s*.071,.014,'#07152a')
    c.beginPath();c.moveTo(.224,s*.028);c.quadraticCurveTo(.267,s*.066,.221,s*.116)
    stroke(gold,.009)
  }
  dot(.119,0,.042,i?'#0c2140':'#fff9de')
  dot(.128,-.012,.012,i?'#96ecff':'#fff')
  c.restore()
}
export function spaScene(c,t,z,panda,capy,targets,dir){
  if(!panda||!capy||!(z>0)||t<=0||t>=1)return
  c.save();c.lineCap=c.lineJoin='round'
  c.globalAlpha*=ease((1-t)/.085)
  pool(c,capy,t,z,ease(t/.16)*ease((.53-t)/.18))
  const wind=ease((t-.1)/.29),go=ease((t-.4)/(spaHit-.4))
  const x=capy.x+(panda.x-capy.x)*wind+dir*z*.30*wind
  const y=capy.y+(panda.y-capy.y)*wind-z*.096*wind
  if(t>.1&&t<spaHit){
    for(const [i,p] of targets.entries()){
      const sign=i?-1:1,angle=dir*tau*(.84*wind+.14*go)+i*Math.PI
      const dx=p.x-x,dy=p.y-y,arc=Math.sin(Math.PI*go)
      const px=x+dx*go+z*(.304*Math.cos(angle)*(1-go)+sign*.114*arc)
      const py=y+dy*go+z*(.188*Math.sin(angle)*(1-go)-.175*arc)
      const turn=angle+dir*Math.PI/2,aim=Math.atan2(dy+.51*z,dx-sign*.39*z)
      const a=turn+Math.atan2(Math.sin(aim-turn),Math.cos(aim-turn))*ease(go*2)
      for(let j=1;j<=4;j++){
        const d=(.46+j*.059)*z
        c.beginPath();c.arc(px-d*Math.cos(a),py-d*Math.sin(a),z*(.041-.007*j),0,tau)
        c.fillStyle=aqua;c.fill()
      }
      koi(c,px,py,a,(1.02+.20*go)*z*ease((t-.1)/.09)*ease((spaHit-t)/.065),i,t)
    }
  }
  if(t>=spaHit)for(const p of targets){
    const r=p.z||z,u=ease((t-spaHit)/.118)
    pool(c,p,t,r,u)
    if(!p.shield)continue
    const v=ease((t-spaHit)/.176)
    c.save();c.translate(p.x,p.y-r*.349*v);c.scale(r*v,r*v)
    c.beginPath();c.arc(0,0,.35,0,tau);c.fillStyle='#56eaff38';c.fill()
    c.strokeStyle=aqua;c.lineWidth=.034;c.stroke()
    c.beginPath();c.arc(0,0,.298,3.63,4.49);c.strokeStyle=ice;c.lineWidth=.03;c.stroke()
    taiji(c,0,.075,.145,tau*v,ice,deep)
    c.restore()
  }
  c.restore()
}
