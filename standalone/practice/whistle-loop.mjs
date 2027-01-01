import {whistle,verdictTime,refereeBadge} from './red-card.mjs'

const clamp=x=>Math.min(1,Math.max(0,x))
const tau=Math.PI*2,cyan='#5ef9ff',gold='#ffdf50',purple='#bf8aff',ink='#23153b'
const bump=(t,a,b)=>Math.sin(Math.PI*clamp((t-a)/(b-a)))**2
export const loopTime=verdictTime
export const loopSounds=[[.102,'liveTweet'],[.29,'echoOne'],[.415,'echoTwo'],[.54,'echoThree']]
export function loopPose(t,role){
  if(role==='ref')return .15*bump(t,0,.102)-.17*bump(t,.102,.31)+.185*bump(t,.71,1)
  if(role==='dizzy')return .19*Math.sin(39*(t-.65))*bump(t,.65,1)
  let lean=.16*bump(t,.11,.34)
  for(const [q] of loopSounds.slice(1))lean-=.13*bump(t,q,q+.125)
  return lean
}
function stroke(c,a,b,w,col){
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineWidth=w;c.strokeStyle=col;c.stroke()
}
function text(c,p,value,size,col,tilt=0){
  c.save();c.translate(p.x,Math.max(size*.65,p.y));c.rotate(tilt)
  c.font='1000 '+size+'px "Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.strokeStyle=ink;c.lineWidth=.18*size
  c.strokeText(value,0,0);c.fillStyle=col;c.fillText(value,0,0);c.restore()
}
function packet(c,a,b,u,z,col){
  if(u<0||u>=1)return
  const x=a.x+(b.x-a.x)*u,y=a.y+(b.y-a.y)*u-.14*z*Math.sin(Math.PI*u)
  c.save();c.translate(x,y);c.rotate(Math.atan2(b.y-a.y-.44*z*Math.cos(Math.PI*u),b.x-a.x))
  c.scale(z,z);c.globalAlpha*=clamp((1-u)*7)
  for(let j=0;j<3;j++){
    c.beginPath();c.arc(-.12*j,0,.062+.038*j,-1.07,1.07)
    c.strokeStyle=j===0?'#fff':col;c.lineWidth=.025-.004*j;c.stroke()
  }
  c.restore()
}
function loopIcon(c,p,z,t){
  c.save();c.translate(p.x,p.y);c.scale(z,z);c.rotate((t-.29)*13)
  for(const col of [cyan,purple]){
    c.rotate(Math.PI)
    for(const [w,color] of [[.044,ink],[.024,col]]){
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(0,0,.113,.26,2.83);c.stroke()
      c.beginPath();c.moveTo(-.146,.064);c.lineTo(-.108,.021);c.lineTo(-.06,.055);c.stroke()
    }
  }
  c.restore()
}
function dizzy(c,{top,z},u){
  c.save();c.translate(top.x,Math.max(.105*z,top.y-.115*z));c.scale(z,z)
  c.beginPath();c.ellipse(0,0,.266,.073,-.1,0,tau)
  c.strokeStyle='#ffda6188';c.lineWidth=.014;c.stroke()
  for(let i=0;i<3;i++){
    const a=tau*(i/3+u)
    c.save();c.translate(.266*Math.cos(a),.073*Math.sin(a)-.026*Math.cos(a));c.rotate(2*a)
    c.beginPath()
    for(let k=0;k<10;k++){
      const r=k%2?.039:.084
      c.lineTo(r*Math.sin(k*Math.PI/5),-r*Math.cos(k*Math.PI/5))
    }
    c.closePath();c.fillStyle=i===1?'#fff4ae':gold;c.fill()
    c.strokeStyle='#74320f';c.lineWidth=.011;c.stroke();c.restore()
  }
  c.restore()
}
function shield(c,{chest,z},u){
  if(u<=0)return
  const grow=1-(1-clamp(u*4))**3
  c.save();c.translate(chest.x,chest.y+.03*z);c.scale(z*grow,z*grow)
  c.beginPath()
  for(let j=0;j<6;j++)c.lineTo(.368*Math.sin(tau*j/6),-.306*Math.cos(tau*j/6))
  c.closePath();c.fillStyle='#28d4ff29';c.fill()
  for(const [w,col] of [[.045,'#4e73e2'],[.022,cyan],[.007,'white']]){
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  for(let j=-4;j<=4;j++){
    const h=(.11-.017*Math.abs(j))*(.54+.46*Math.sin(u*11+j)**2)
    stroke(c,{x:j*.042,y:.088-h},{x:j*.042,y:.088+h},.022,j%2?cyan:'#efffff')
  }
  c.restore()
}

// 两种棋盘共用实战事件筛出的目标。声波命中后再折返，免晕者不出现眩晕星。
import {bottleEcho} from './bottle-stage.mjs'
export function whistleLoop(c,t,singer,ref,enemies,guards,dir,star=1,refStar=1){
  if(!singer||!ref||t<=0||t>=1)return
  const z=singer.z,ear=singer.ears[ref.top.x<singer.top.x?0:1]
  const mouth={x:ref.beak.x+dir*.075*ref.z,y:ref.beak.y+.06*ref.z}
  const header={x:singer.top.x,y:Math.max(.165*z,singer.top.y-(star>1?.39:.16)*z)}
  c.save();c.lineJoin='round';c.lineCap='round';c.globalAlpha*=clamp((1-t)*12)
  whistle(c,ref.beak,ref.chest,Math.min(1,t/.3),ref.z,dir,refStar)
  if(t>=.102&&t<.29){
    text(c,{x:ref.top.x,y:ref.top.y-.105*ref.z},'嘀！',.183*ref.z,gold,-.13)
    const progress=clamp((t-.102)/.18)
    packet(c,mouth,ear,(t-.102)/.18,z,refStar===2?cyan:gold)
    refereeBadge(c,refStar,mouth.x+(ear.x-mouth.x)*progress,mouth.y+(ear.y-mouth.y)*progress,z*.19*Math.sin(Math.PI*progress))
  }
  if(t>.125&&t<.29)text(c,header,'● REC',z*.131,'#ff5268')
  if(t>.125&&t<.74){
    for(const [i,p] of singer.ears.entries()){
      c.save();c.shadowColor=c.fillStyle=t<.29?'#ff3559':i?purple:cyan;c.shadowBlur=.058*z
      c.beginPath();c.ellipse(p.x,p.y,z*.041,z*(.064+.019*Math.sin(t*64)**2),0,0,tau);c.fill();c.restore()
    }
  }
  if(t>=.29&&t<.69){
    bottleEcho(c,star,header.x,header.y,z*.235,t)
    loopIcon(c,header,z,t)
    for(let i=1;i<=3;i++){
      const u=(t-loopSounds[i][0])/.11
      if(u<0||u>=1)continue
      const color=[null,cyan,purple,gold][i]
      text(c,{x:header.x+dir*.36*z,y:header.y},'嘀！',z*(.112+.037*i+.03*Math.sin(u*Math.PI)),color,-.12)
      for(const enemy of enemies)packet(c,singer.ears[dir>0?1:0],enemy.chest,u,z*(.68+.25*i),color)
    }
  }
  if(t>=.65){
    const u=(t-.65)/.35
    for(const enemy of enemies)dizzy(c,enemy,u)
    for(const [i,guard] of guards.entries()){
      const from=enemies[i%enemies.length]?.chest??singer.ears[1]
      packet(c,from,guard.chest,u/.33,z,cyan)
      shield(c,guard,(u-.26)/.74)
      if(u>.26)refereeBadge(c,refStar,guard.chest.x,guard.chest.y+.21*z,z*.25*Math.sin(Math.PI*(u-.26)/.74))
      if(u>.26)bottleEcho(c,star,guard.chest.x,guard.chest.y,z*.39*Math.sin(Math.PI*(u-.26)/.74),t)
    }
    if(u>.25)text(c,{x:ref.top.x,y:ref.top.y-.146*ref.z},'？',.22*ref.z,gold,.21)
  }
  c.restore()
}

