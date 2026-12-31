const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>{const v=clamp(x);return v*v*(3-2*v)}
const tau=Math.PI*2

export function hookPose(q,r){
  const sway=q<.4?Math.sin(q*tau/.4):0
  const guard=ease(q/.14)*(1-ease((r-.52)/.48))
  const dip=ease((q-.36)/.23)*(1-ease((q-.62)/.24))
  const drive=ease((q-.61)/.34)*(1-ease((r-.08)/.78))
  return {sway,guard,dip,drive,reach:.026*sway-.06*dip+.115*drive,
    lean:.087*sway-.13*dip+.18*drive,turn:.34*drive-.21*dip,lift:.047*drive}
}

// 两只手套沿用合拍的原画图层。右拳从画面左侧绕到下巴前，左拳留在脸侧。
export function beatHook(c,art,shoulders,chin,q,r,z,miss,dir){
  if(!z||!chin||r>=1)return
  const {sway,guard,dip,drive}=hookPose(q,r)
  const a=shoulders[0],b=shoulders[1]
  const x=a.x+z*(.024*guard-dir*.042*dip)
  const y=a.y-z*(.04+.067*guard-.194*dip)
  const tx=a.x+dir*z*.405,ty=a.y-z*.155
  const wrist={x:x+(tx-x)*drive,y:y+(ty-y)*drive+.154*z*Math.sin(Math.PI*drive)}
  c.save();c.lineCap=c.lineJoin='round'
  if(q>.76&&r<.29){
    c.save();c.globalAlpha*=1-ease(r/.29)
    const u=ease((q-.76)/.24)
    const startX=wrist.x,startY=wrist.y+.045*z
    const endX=chin.x-dir*z*(miss?.35:0),endY=chin.y-z*(miss?.33:0)
    for(const [offset,color,width] of [[0,'#98102b',.079],[0,'#ff3042',.059],[0,'#ffef9b',.024],[.056,'#ff4753',.013]]){
      c.beginPath()
      for(let j=0;j<=20;j++){
        const t=u*(.05+.95*j/20)
        const px=startX+(endX-startX)*(1-(1-t)**2)
        const py=startY+z*(offset+.14*Math.sin(t*Math.PI))+(endY-startY)*t*t
        c.lineTo(px,py)
      }
      c.lineWidth=z*width;c.strokeStyle=color;c.stroke()
    }
    c.restore()
  }
  function fist(i,anchor,end,angle,k){
    if(!art)return
    const elbowX=anchor.x+(i?1:-1)*z*(.072-.05*k)+(end.x-anchor.x)*.95
    const elbowY=anchor.y+z*(.119+.056*dip+.048*k)
    for(const [color,w] of [['#2b0d24',.14],['#a3142f',.119],['#e52b33',.071]]){
      c.beginPath();c.moveTo(anchor.x,anchor.y);c.quadraticCurveTo(elbowX,elbowY,end.x,end.y)
      c.strokeStyle=color;c.lineWidth=z*w;c.stroke()
    }
    c.save();c.translate(end.x,end.y);c.rotate(angle)
    const h=z*(1+.08*guard+.32*k)
    c.drawImage(art.gloves[i],-(i?244:117)*h/443,-202*h/443,331*h/443,h)
    c.restore()
  }
  fist(1,b,{x:b.x+z*(.033-.014*guard-.085*drive*dir),y:b.y-z*(.04+.073*guard-.012*sway-.108*drive)},.09*guard,0)
  fist(0,a,wrist,dir*(.31*drive-.29*dip),drive)
  if(!miss&&q>=1&&r<.92){
    c.translate(chin.x,chin.y);c.scale(z,z)
    c.globalAlpha*=1-ease((r-.5)/.42)
    const v=Math.sqrt(r)
    for(const [col,width] of [['#ed1c40',.041],['#fff5aa',.015]]){
      c.beginPath();c.arc(0,0,.092+.24*v,0,tau)
      c.lineWidth=width;c.strokeStyle=col;c.stroke()
    }
    for(let i=0;i<5;i++){
      const angle=(i+.2)*tau/5,d=.164+.29*v
      c.save();c.translate(Math.cos(angle)*d,Math.sin(angle)*d-.14*v)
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
