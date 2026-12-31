const turn=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}

export function capPose(t){
  const bow=ease(t/.32)-ease((t-.32)/.13)
  const lift=ease((t-.32)/.13)-ease((t-.47)/.29)
  return {pitch:.24*bow-.16*lift,lean:.09*bow-.105*lift}
}

// 只取本次施法者实际产生的命中。镜像、免疫、击倒及中断均由战斗记录决定。
export function directorHits(events,uid,at){
  const hits=[]
  events.forEach((e,i)=>{
    if(e.source!==uid||e.type!=='clock')return
    hits.push({event:e,time:at?at(i):(.63+.105*hits.length)/.94})
  })
  return hits
}

function line(c,x,y,u,v,color,width){
  c.beginPath()
  c.moveTo(x,y)
  c.lineTo(u,v)
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke()
}

function dial(c,x,y,r,angle,flash){
  c.save()
  c.translate(x,y)
  c.scale(r,r)
  const circle=(radius,fill)=>{
    c.beginPath()
    c.arc(0,0,radius,0,turn)
    c.fillStyle=fill
    c.fill()
  }
  circle(1.06,'#401b21')
  circle(1,'#ffae17')
  circle(.91,'#fff6bd')
  circle(.83,'#30204d')
  for(let i=0;i<12;i++){
    const a=i*turn/12,u=Math.cos(a),v=Math.sin(a)
    const inner=i%3?.68:.56
    line(c,u*inner,v*inner,u*.75,v*.75,'#ffe680',i%3?.044:.09)
    if(flash)line(c,u*1.16,v*1.16,u*(1.16+flash*.44),v*(1.16+flash*.44),'#ffdd56',.066)
  }
  line(c,0,0,.46*Math.cos(angle/12-.53),.46*Math.sin(angle/12-.53),'#ffb23c',.13)
  line(c,0,.1,.66*Math.sin(angle),-.66*Math.cos(angle),'#fff8db',.1)
  circle(.12,'#ff653f')
  c.restore()
}

export function directorScene(c,t,z,cap,hits){
  if(t<=0||t>=1||!z)return
  c.save()
  c.lineCap='round'
  c.lineJoin='round'
  const glow=ease(t/.24)*(1-ease((t-.52)/.22))
  const alpha=c.globalAlpha
  const fade=1-ease((t-.925)/.075)
  for(const {point:p,time} of hits){
    if(!p||t<.41)continue
    const q=clamp((t-.41)/(time-.41)),age=t-time
    const r=.244*z
    const y=Math.max(r*1.2,p.y)
    const x=p.x
    const flash=Math.sin(Math.PI*clamp(age/.15))
    if(age<.075){
      c.save()
      c.globalAlpha=alpha*(1-ease(age/.075))
      const tail=ease(age/.075),tip=clamp(q*1.85)
      const u=cap.x+(x-cap.x)*tail,v=cap.y+(y-cap.y)*tail
      const a=cap.x+(x-cap.x)*tip,b=cap.y+(y-cap.y)*tip
      line(c,u,v,a,b,'#ffae164d',z*.094)
      line(c,u,v,a,b,'#ffb819',z*.047)
      line(c,u,v,a,b,'#fffbd2',z*.019)
      c.restore()
    }
    if(q<=.46)continue
    c.save()
    c.globalAlpha=alpha*fade
    const spin=clamp((q-.46)/.54)
    dial(c,x,y,r*ease(spin*3)*(1+.16*flash),turn*(1-spin),flash)
    if(age>=0){
      c.translate(x,y+.105*z)
      c.rotate(-.1)
      const size=Math.round(Math.max(13,z*.16)*(1+.24*(1-ease(age/.055))))
      c.font='1000 '+size+'px "Microsoft YaHei",sans-serif'
      c.textAlign='center'
      c.textBaseline='middle'
      c.lineWidth=size*.32
      c.strokeStyle='#59112b'
      c.strokeText('明天一定',0,0)
      c.lineWidth=size*.19
      c.strokeStyle='#fff5c7'
      c.strokeText('明天一定',0,0)
      c.fillStyle='#e82228'
      c.fillText('明天一定',0,0)
    }
    c.restore()
  }
  if(glow){
    c.globalAlpha=alpha*glow
    c.shadowColor='#ffb400'
    c.shadowBlur=z*.11
    dial(c,cap.x,cap.y,z*(.077+.034*glow),turn*4*ease(t/.48),glow)
  }
  c.restore()
}
