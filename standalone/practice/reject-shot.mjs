const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}

// 原画 300 × 424。头和压在最前面的袖子分别绕领结和肘部转动。
export function producerPrint(image){
  if(!image?.naturalWidth)return
  const canvas=document.createElement('canvas')
  canvas.width=300
  canvas.height=424
  const c=canvas.getContext('2d')
  const head=new Path2D('M0 0H300V190H201Q155 218 95 190H0Z')
  const sleeve=new Path2D('M71 252L155 231L184 224Q205 224 217 244L190 257L197 276L91 289Q66 286 71 252Z')
  const body=new Path2D('M0 0H300V424H0Z')
  body.addPath(head)
  body.addPath(sleeve)
  function part(path,x,y,r){
    c.save()
    c.translate(x,y);c.rotate(r);c.translate(-x,-y)
    c.clip(path)
    c.drawImage(image,0,0,300,424)
    c.restore()
  }
  return {canvas,paint(q,r){
    c.clearRect(0,0,300,424)
    c.fillStyle='#48104f'
    c.fillRect(78,242,117,41)
    c.fillRect(104,185,82,22)
    c.fillStyle='#fff0da'
    c.fillRect(140,239,23,44)
    c.save();c.clip(body,'evenodd');c.drawImage(image,0,0,300,424);c.restore()
    const shake=Math.sin(4*Math.PI*Math.min(1,q/.48))*ease(q/.08)*(1-ease((q-.34)/.14))
    part(head,149,194,.092*shake-.052*Math.sin(Math.PI*q))
    part(sleeve,87,266,.16*ease(q/.21)-.16*ease((q-.21)/.17)-.52*ease((q-.22)/.19)*(1-ease((q-.46)/.54)))
  }}
}

export function rejectShot(c,from,to,q,r,z,miss){
  if(!from||!to||r>=1)return
  const dir=Math.sign(to.x-from.x)||-1
  const u=ease((q-.32)/.68),arc=Math.sin(Math.PI*u)
  c.save()
  c.lineCap='round'
  if(q<.78){
    c.save()
    c.translate(from.x,from.y);c.scale(z,z)
    c.globalAlpha*=ease(q/.12)*(1-ease((q-.4)/.38))
    for(let i=0;i<3;i++){
      const a=dir*q*15+i*2.094
      c.beginPath();c.arc(0,0,.247,a,a+1.39)
      c.strokeStyle='#361539';c.lineWidth=.044;c.stroke()
      c.setLineDash([.023,.026]);c.strokeStyle='#ffda80';c.lineWidth=.019;c.stroke()
      c.setLineDash([])
    }
    c.restore()
  }
  if(q<=.29||miss&&r>.36){c.restore();return}
  const fold=miss?0:ease((r-.28)/.35),fall=miss?0:Math.max(0,(r-.51)/.49)**2
  const x=from.x+(to.x-from.x)*u+dir*z*(.09*fall+(miss?r*.85:0))
  const y=from.y+(to.y-from.y)*u+z*(.66*fall-.175*arc-(miss?.46*u:0))
  c.translate(x,y)
  c.rotate(dir*(.44*arc-.12*u+fall*3))
  const size=z*ease((q-.29)/.26)*(1+.15*Math.sin(Math.PI*Math.min(1,r/.2)))
  c.scale(size,size)
  c.globalAlpha*=1-ease(miss?r/.36:(r-.83)/.17)
  const w=.164-.097*fold,h=.207-.137*fold
  c.beginPath()
  const corners=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]]
  for(const [i,[a,b]] of corners.entries()){
    const k=1-fold*[.34,0,.22,.05,.39,0,.29,.08][i]
    c.lineTo(a*w*k,b*h*k)
  }
  c.closePath()
  c.fillStyle='#fff7df';c.fill();c.strokeStyle='#482540';c.lineWidth=.012;c.stroke()
  c.save();c.clip()
  c.scale(w,h)
  c.fillStyle='#533450';c.fillRect(-.77,-.83,.85,.12)
  c.fillStyle='#ad9e96'
  for(let i=0;i<6;i++)c.fillRect(-.76,-.52+i*.235,i%3===2?.87:1.49,.056)
  if(q>=1&&!miss){
    c.strokeStyle='#ef2135';c.lineWidth=.24
    c.beginPath();c.moveTo(-.75,-.61);c.lineTo(.69,.72)
    c.moveTo(.77,-.68);c.lineTo(-.69,.69);c.stroke()
  }
  c.globalAlpha*=fold
  c.fillStyle='#af9b9e'
  c.beginPath();c.moveTo(-1,0);c.lineTo(.42,-.73);c.lineTo(-.29,.12);c.lineTo(.62,.8);c.fill()
  c.restore();c.restore()
}
