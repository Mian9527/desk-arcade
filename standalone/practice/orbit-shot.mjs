const tau=Math.PI*2
const ease=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}

// q 到实际命中，rest 到收招。出手后手臂先回收，再落地。
export function orbitPose(q,rest){
  const push=ease((q-.35)/.19)*(1-ease((q-.61)/.39))
  const charge=ease(q/.39)
  return {push,charge,lift:.16*charge*(1-ease(rest/.94)),
    arms:charge*(1-ease((q-.72)/.28)),travel:Math.max(0,(q-.54)/.46),
    phase:2*q+14*q*q}
}

// 普攻独立于「再练两年半」的托球姿势。q=1 对应日志中的命中时刻。
export function starPose(q,rest){
  const charge=ease(q/.4),push=ease((q-.37)/.17)*(1-ease((q-.62)/.26))
  const open=ease(q/.26)*(1-ease((q-.31)/.18))
  const fold=ease((q-.74)/.25)*(1-ease((rest-.56)/.44))
  const arms=ease(q/.29)*(1-ease((rest-.57)/.43))
  const travel=Math.max(0,(q-.54)/.46)
  return {open,fold,arms,charge,push,travel,
    lift:.25*charge*(1-ease((rest-.28)/.72)),
    phase:2*q+14*q*q,halo:tau*(q*q+.5*rest*(2-rest)),
    radius:charge*(.105+.061*ease((q-.47)/.18))}
}

function crown(c,angle,alpha){
  c.save()
  c.translate(156,99)
  c.globalAlpha*=alpha
  // 环带内沿避开银发，金色刻线与宝石环绕头部转动。
  c.beginPath();c.arc(0,0,94,0,tau);c.arc(0,0,69,0,tau,true);c.clip()
  c.rotate(angle)
  c.shadowColor='#ffae21';c.shadowBlur=8
  for(const r of [73,85]){
    c.beginPath();c.arc(0,0,r,0,tau)
    c.strokeStyle=r===73?'#fff9b6':gold;c.lineWidth=3;c.stroke()
  }
  for(let i=0;i<24;i++){
    c.rotate(tau/24)
    c.beginPath();c.moveTo(75,-4);c.lineTo(i%3?84:97,0);c.lineTo(75,4)
    c.fillStyle=i%3?gold:'#fff';c.fill()
  }
  c.restore()
}

// 原图 306×442。沿两侧袖口切出手套，以肘为轴抬臂。
export function orbitBody(c,image,{arms,push,open=0,fold=0,halo},dir){
  c.save()
  c.clearRect(0,0,320,440)
  c.scale(320/306,440/442)
  c.drawImage(image,0,0,306,442)
  if(halo!=null)crown(c,halo,arms)
  for(const side of [-1,1]){
    c.save()
    if(side>0){c.translate(312,0);c.scale(-1,1)}
    const glove=new Path2D('M30 265 Q25 235 64 231 L83 251 Q121 234 126 264 Q129 293 92 295 L56 282 Z')
    c.fillStyle='#23182d'
    c.fill(glove)
    if(fold){
      // 前臂从两肘交叠到对侧，袖管衔接原图袖口。
      c.save()
      c.globalAlpha*=fold
      c.lineCap='round'
      c.beginPath();c.moveTo(42,242);c.lineTo(136,229+side*21)
      c.strokeStyle='#100d1b';c.lineWidth=48;c.stroke()
      c.strokeStyle='#37273e';c.lineWidth=37;c.stroke()
      c.restore()
    }
    c.translate(42-24*push*side*dir+101*fold,240-37*fold+side*22*fold)
    c.rotate(-.91*arms-.14*push-.94*open+.90*fold)
    c.translate(-42,-240)
    c.clip(glove)
    if(side>0){c.translate(312,0);c.scale(-1,1)}
    c.drawImage(image,0,0,306,442)
    c.restore()
  }
  c.restore()
}

const blue='#72edff',gold='#ffce56'
export function orbitLight(c,x,y,q,rest,miss,shot){
  const {open,charge,travel,phase,push,radius}=starPose(q,rest)
  const dir=x<0?-1:1
  const dx=shot?.x??(x*travel+dir*.1*push*(1-travel))
  const dy=shot?.y??((miss?y-.75:y)*travel)
  const line=(color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  function star(u,v,r,color){
    c.beginPath()
    for(let i=0;i<8;i++){
      const a=i*tau/8,d=i%2?r*.17:r
      c.lineTo(u+d*Math.cos(a),v+d*Math.sin(a))
    }
    c.closePath();c.fillStyle=color;c.fill()
  }
  function light(u,v,r,color){
    const gl=c.createRadialGradient(u,v,0,u,v,r)
    gl.addColorStop(0,'#ffffffeb');gl.addColorStop(.34,color+'aa');gl.addColorStop(1,color+'00')
    c.fillStyle=gl;c.fillRect(u-r,v-r,2*r,2*r)
  }
  if(rest>0){
    if(miss)return
    // 在碰撞点短停，余波在同一次收势里展开，不阻塞对局时钟。
    const t=Math.max(0,(rest-.13)/.87),r=Math.sqrt(t)
    c.translate(x,y)
    light(0,0,.36+.28*r,'#128aff')
    for(const side of [-1,1]){
      c.beginPath();c.arc(0,0,.12+(side>0?.61:.48)*r,0,tau)
      line(side>0?blue:gold,.037*(1-r)+.006)
    }
    for(let i=0;i<16;i++){
      const a=i*tau/16+.34*r,d=.09+r*(i%2?.89:.63)
      star(d*Math.cos(a),d*Math.sin(a),(.052+.027*(i%2))*(1-t),i%2?gold:'#fff')
    }
    const flash=(.24+.57*ease(t/.16))*(1-ease(t/.72))
    star(0,0,flash,gold);star(0,0,.82*flash,'#fff')
    return
  }
  if(!charge)return
  if(open){
    for(const side of [-1,1]){
      const u=side*.267*open,v=-.062*open
      light(u,v,.12*open,'#22acff')
      for(let i=0;i<5;i++){
        const f=(i/5+q*3)%1
        star(u*(1-f),v*(1-f)+.055*Math.sin(i*12+phase),.022*open,i%2?blue:gold)
      }
    }
  }
  c.save()
  c.rotate(Math.atan2(miss?y-.75:y,x))
  const range=Math.hypot(x,miss?y-.75:y)
  for(let i=0;i<3;i++){
    const t=ease((q-.53-.085*i)/.098)
    if(!t)continue
    const r=t*(.234+.067*i)
    c.save();c.globalAlpha*=1-ease((q-.81)/.19)
    c.translate(Math.min(.42+.36*i,range*(.27+.19*i)),0)
    c.beginPath();c.ellipse(0,0,r*.32,r,0,0,tau);line(gold,.021)
    for(let j=0;j<12;j++){
      const a=j*tau/12+phase*.36
      star(.32*r*Math.cos(a),r*Math.sin(a),j%3?.013:.031,'#fff7be')
    }
    c.restore()
  }
  c.restore()
  if(travel>0){
    c.save();c.rotate(Math.atan2(dy,dx))
    const len=Math.hypot(dx,dy),tail=Math.min(1.55,len)
    c.translate(len,0)
    // 外焰从球沿向后收尖，内焰的亮部留在球后。
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(-.06,sign*.13)
      c.quadraticCurveTo(-tail*.22,sign*.26,-tail*.56,sign*.17)
      c.lineTo(-tail*.39,sign*.105)
      c.lineTo(-tail*.94,sign*.045)
      c.lineTo(-tail*.58,sign*.014)
      c.lineTo(-tail,0);c.lineTo(-.13,0)
      c.closePath();c.fillStyle='#1168f3ce';c.fill()
      line('#43deff',.011)
    }
    for(let i=0;i<7;i++){
      const h=.12*Math.sin(i*4+phase*.42),l=tail*(.5+.5*Math.abs(Math.cos(i*3.7+phase*.27)))
      c.beginPath();c.moveTo(-.105,-.14+i*.033)
      c.quadraticCurveTo(-l*.42,h,-l,h*.58)
      c.quadraticCurveTo(-l*.21,h*.65,-.105,-.045+i*.034)
      c.fillStyle=['#1266f1bb','#30caffcd','#a4faffce'][i%3];c.fill()
    }
    for(const side of [-1,1]){
      c.beginPath()
      for(let i=0;i<=40;i++){
        const t=i/40
        c.lineTo(-(1-t)*tail,side*.20*Math.sin(11*t-phase*.65)*Math.sqrt(t))
      }
      line(side>0?'#ffbb23':'#fff3a4',.018)
    }
    c.restore()
  }
  c.translate(dx,dy);c.scale(radius/.101,radius/.101)
  if(!shot){
    c.save();c.rotate(-dir*phase)
    c.beginPath();c.arc(0,0,.101,0,tau);c.fillStyle='#168def';c.fill()
    c.beginPath()
    for(const i of [-1,1]){
      c.moveTo(-.079,i*.063);c.quadraticCurveTo(0,i*.018,.079,i*.063)
    }
    c.moveTo(-.1,0);c.lineTo(.1,0);c.moveTo(0,-.1);c.lineTo(0,.1)
    line('#0b326d',.009);c.restore()
  }
  c.beginPath();c.arc(0,0,.104,0,tau);line(gold,.009)
  c.rotate(-.48)
  c.beginPath();c.ellipse(0,0,.151,.038,0,0,Math.PI);line('#fff4b2',.009)
  star(.151*Math.cos(phase),.038*Math.sin(phase),.029,'#fff')
}
