const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{const v=clamp(x);return v*v*(3-2*v)}
const tau=Math.PI*2

export function hookPose(q,r){
  const sway=q<.38?Math.sin(q*tau/.38):0
  const guard=ease(q/.11)*(1-ease((r-.64)/.36))
  const dip=ease((q-.33)/.22)*(1-ease((q-.61)/.12))
  const drive=ease((q-.58)/.16)*(1-ease((q-.78)/.22)*.32)*(1-ease(r/.56))
  const step=ease((q-.56)/.17)*(1-ease((r-.04)/.82))
  return {sway,guard,dip,drive,reach:.046*sway-.095*dip+.16*step,
    lean:.083*sway-.16*dip+.195*step,turn:.31*drive-.32*dip,
    lift:.032*Math.abs(sway)+.043*Math.sin(Math.PI*step)}
}

// 实拳活动半径由肩宽决定。离手后的拳影独自走完余下距离。
export function beatHook(c,art,shoulders,face,q,r,z,miss,dir){
  if(!z||!face||r>=1)return
  const {sway,guard,dip,drive}=hookPose(q,r)
  const [a,b]=shoulders
  const hand={x:a.x+z*(.012+dir*(.34*drive-.077*dip)),
    y:a.y-z*(.036+.069*guard-.119*dip+.014*drive)}
  const block={x:b.x+z*(.033-.077*drive*dir),y:b.y-z*(.04+.068*guard-.016*sway-.117*drive)}
  c.save();c.lineCap=c.lineJoin='round'
  function glove(i,p,size,angle){
    if(!art)return
    c.save();c.translate(p.x,p.y);c.rotate(angle)
    const h=z*size
    c.drawImage(art.gloves[i],-(i?244:117)*h/443,-202*h/443,331*h/443,h)
    c.restore()
  }
  function arm(i,start,end,power){
    if(!art)return
    const ex=(start.x+end.x)/2+(i?1:-1)*z*.106*(1-power)
    const ey=(start.y+end.y)/2+z*.19*(1-power)
    for(const [color,w] of [['#300c24',.127],['#ac1028',.106],['#e63234',.06]]){
      c.beginPath();c.moveTo(start.x,start.y);c.quadraticCurveTo(ex,ey,end.x,end.y)
      c.strokeStyle=color;c.lineWidth=z*w;c.stroke()
    }
    const angle=Math.atan2(end.y-ey,end.x-ex)
    c.save();c.translate(end.x,end.y);c.rotate(angle)
    c.fillStyle='#531226';c.fillRect(-.126*z,-.063*z,.06*z,.126*z)
    c.fillStyle='#ffcb48';c.fillRect(-.116*z,-.06*z,.022*z,.12*z)
    c.restore()
    if(!i&&dip){
      c.shadowColor='#ff132f';c.shadowBlur=z*.099*dip
    }
    glove(i,end,1+.045*guard+.09*power,i?.08*guard:dir*(.83*power-.23*dip))
    c.shadowBlur=0
  }
  arm(1,b,block,0)
  arm(0,a,hand,drive)
  if(q>.72&&r<.21&&art){
    const u=clamp((q-.72)/.28),fade=1-ease(r/.21)
    const x=hand.x+(face.x-hand.x-dir*z*(miss?.06:.045))*u
    const y=hand.y+(face.y-hand.y-z*(miss?.39:0))*u
    c.save();c.globalAlpha*=fade*ease(u/.2)
    const k=(1.02+.94*u+.24*(1-fade))
    c.translate(x,y);c.rotate(Math.atan2(y-hand.y,(x-hand.x)*dir))
    c.scale(dir*z,z)
    for(let j=-2;j<=2;j++){
      const d=j*.055,len=(.25+.18*(1-Math.abs(j)/2))*u
      c.beginPath();c.moveTo(-.05,d-.026);c.lineTo(-len,d*1.25);c.lineTo(-.05,d+.026)
      c.fillStyle=j%2?'#ffdf67':'#fd2841';c.fill()
    }
    c.beginPath();c.arc(0,0,.107*k,0,tau)
    c.strokeStyle='#ff3721';c.lineWidth=.038;c.stroke()
    c.strokeStyle='#fff099';c.lineWidth=.015;c.stroke()
    c.restore()
    c.save();c.globalAlpha*=fade*ease(u/.2)
    c.shadowColor='#ff3426';c.shadowBlur=.082*z
    glove(0,{x,y},k,dir*1.03);c.restore()
  }
  if(!miss&&q>=1&&r<.88){
    c.translate(face.x,face.y);c.scale(z,z)
    c.globalAlpha*=1-ease((r-.52)/.36)
    const v=Math.sqrt(r),size=.135+.172*ease(r/.17)
    c.save();c.rotate(-.14)
    c.beginPath()
    for(let j=0;j<24;j++){
      const a=j*tau/24,d=size*(j%2?.64:1+.15*Math.sin(j*2))
      c.lineTo(Math.cos(a)*d*1.23,Math.sin(a)*d)
    }
    c.closePath();c.fillStyle='#ffe649';c.fill();c.strokeStyle='#59152c';c.lineWidth=.025;c.stroke()
    c.scale(size,size);c.font='1000 1.02px "Microsoft YaHei",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.strokeStyle='#4f0d1e';c.lineWidth=.14;c.strokeText('砰！',.17,.03)
    c.fillStyle='#ff4729';c.fillText('砰！',.17,.03);c.restore()
    for(let i=0;i<5;i++){
      const angle=(i+.2)*tau/5,d=.265+.36*v
      c.save();c.translate(Math.cos(angle)*d,Math.sin(angle)*d-.07*v)
      c.rotate(.37*Math.cos(angle)+.52*r)
      for(const [col,w] of [['#fff4a9',.041],['#fb123a',.023]]){
        c.strokeStyle=col;c.lineWidth=w
        c.beginPath();c.ellipse(0,0,.029,.018,-.5,0,tau);c.stroke()
        c.beginPath();c.moveTo(.024,0);c.lineTo(.024,-.097);c.quadraticCurveTo(.082,-.09,.065,-.048);c.stroke()
      }
      c.restore()
    }
  }
  c.restore()
}
