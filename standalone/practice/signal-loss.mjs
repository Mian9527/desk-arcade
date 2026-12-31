export const signalHit=.67
const clamp=x=>Math.max(0,Math.min(1,x))
const bars=['#fffbe5','#ffde32','#32edeb','#32d360','#ec48da','#f43b51','#3852e9']

export function signalScene(c,t,screen,pins,z,targets,flat=false){
  if(!z||t<=0||t>=1)return
  c.save()
  c.lineCap='round'
  const stroke=(color,width,x,y,u,v)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  if(t<.52){
    c.save()
    c.globalAlpha*=clamp(t*10)*clamp((.52-t)*12)
    for(const p of pins){
      const side=Math.sign(p.x-screen.x)
      c.shadowColor='#42eaff';c.shadowBlur=z*.065
      const d=z*(.042+.016*Math.sin(64*t))
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+t*4
        stroke('#afffff',z*.016,p.x,p.y,p.x+d*Math.cos(a),p.y+d*Math.sin(a))
      }
      const x=p.x+side*d
      stroke('#fff',z*.018,p.x,p.y,x,p.y-z*.072)
      stroke('#62faff',z*.016,x,p.y-z*.072,x-side*d*.62,p.y-z*.085)
    }
    c.restore()
  }
  if(pins.length&&t>.12&&t<.74){
    c.save()
    c.translate(screen.x,screen.y)
    c.globalAlpha*=clamp((t-.12)*12)*clamp((.74-t)*9)
    c.fillStyle='#040515';c.fillRect(-.14*z,-.095*z,.28*z,.19*z)
    if(t<.4){
      for(let i=0;i<7;i++){
        c.fillStyle=bars[i];c.fillRect((i-3.5)*.04*z,-.095*z,.041*z,.156*z)
      }
      c.fillStyle='#fff';c.fillRect(-.106*z,.061*z,.068*z,.034*z)
    }else if(t<.46){
      const d=.13*z*clamp((.46-t)/.06)
      stroke('#fff',.016*z,-d,0,d,0)
    }
    c.restore()
  }
  if(t>.48&&t<.78){
    const reach=Math.max(z,...targets.map(p=>Math.hypot(p.x-screen.x,p.y-screen.y)))
    const r=(t-.48)/(signalHit-.48)*reach
    c.save()
    c.globalAlpha*=clamp((.78-t)*9)
    for(const [offset,color,width] of [[0,'#49faff',.035],[.045,'#fff',.017],[.1,'#ff4aa9',.012]]){
      if(r<=offset*z)continue
      c.beginPath();c.arc(screen.x,screen.y,r-offset*z,0,Math.PI*2)
      c.strokeStyle=color;c.lineWidth=width*z;c.stroke()
    }
    c.restore()
  }
  if(t>=signalHit){
    c.globalAlpha*=clamp((1-t)*10)
    for(const p of targets){
      const h=p.z
      if(flat){
        let seed=13+Math.floor(52*t)
        for(let i=0;i<19;i++)for(let j=0;j<13;j++){
          seed=seed*16807%2147483647
          c.fillStyle=seed%2?'#f7f7f7cf':'#141414db'
          c.fillRect(p.x+(j-6.5)*h*.039,p.y+(i-9.5)*h*.039,h*.04,h*.04)
        }
      }
      const y=p.y-h*(flat?.66:1.01)
      c.fillStyle='#0c102b';c.fillRect(p.x-.4*h,y-.14*h,.8*h,.28*h)
      c.fillStyle='#6cffff';c.fillRect(p.x-.4*h,y-.14*h,.8*h,.023*h)
      c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle'
      c.font='900 '+Math.max(10,.2*h)+'px system-ui,"Microsoft YaHei",sans-serif'
      c.fillText('无信号',p.x,y+.012*h,.74*h)
    }
  }
  c.restore()
}
