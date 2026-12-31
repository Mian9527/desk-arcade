const clamp=v=>Math.max(0,Math.min(1,v))
const ease=v=>{const t=clamp(v);return t*t*(3-2*t)}
export const stampAt=.655

// 对齐合拍实际生效帧。回拖只读取本帧进度，不累加翻页次数。
export function postponeTime(a,time){
  return time<a.impact?stampAt*clamp((time-a.start)/(a.impact-a.start)):
    stampAt+(1-stampAt)*clamp((time-a.impact)/(a.finish-a.impact))
}

export function postponePose(t){
  const ring=ease(t/.05)*(1-ease((t-.27)/.06))
  const lift=ease((t-.08)/.14)*(1-ease((t-.22)/.11))
  const slap=ease((t-.214)/.116)*(1-ease((t-.475)/.2))
  const bump=Math.sin(Math.PI*clamp((t-.33)/.11))
  const reach=ease((t-.205)/.125)-ease((t-.77)/.19)
  return {ring,lift,slap,bump,reach,shake:ring*Math.sin(t*158),lean:.13*lift-.19*slap}
}

function stroke(c,x,y,u,v,color,width){
  c.strokeStyle=color;c.lineWidth=width
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}

function calendar(c,x,y,z,t){
  const open=ease((t-.335)/.105)*(1-ease((t-.895)/.105))
  if(!open)return
  c.save()
  c.translate(x,y+.28*z*(1-open))
  c.scale(z*open,z*open)
  c.rotate(-.046+.08*(1-open))
  const box=(x,y,w,h,r,color)=>{
    c.fillStyle=color
    c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  }
  box(-.72,-.51,1.44,1.1,.115,'#201938')
  box(-.68,-.48,1.36,1.02,.08,'#ffa92d')
  box(-.68,-.42,1.36,.9,.07,'#ffedbb')
  box(-.68,-.485,1.36,.23,.062,'#ed394a')
  for(let i=-2;i<=2;i++){
    stroke(c,i*.235,-.555,i*.235,-.385,'#302341',.085)
    stroke(c,i*.235-.008,-.53,i*.235-.008,-.415,'#fff7d6',.035)
  }
  const page=clamp((t-.393)/(stampAt-.393))*4
  const index=Math.floor(page),phase=page-index
  const digits=['28','29','30','31','01']
  const leaf=(n,fold,showDate)=>{
    c.save()
    c.translate(0,-.26)
    const angle=Math.PI*fold
    c.scale(1,Math.cos(angle)*(fold>.5?.38:1))
    if(fold>.5)c.globalAlpha*=1-ease((fold-.55)/.45)
    box(-.66,0,1.32,.71,.05,fold>.5?'#efcf91':'#fff9de')
    if(fold>0)stroke(c,-.61,.69,.61,.69,'#e3a65b',.04)
    if(showDate){
      c.fillStyle='#362b52'
      c.font='900 52px system-ui'
      c.scale(.011,.011)
      c.fillText(digits[n],0,30)
    }
    c.restore()
  }
  leaf(Math.min(4,index+1),0,index<4&&phase>=.46)
  if(index<4)leaf(index,phase,phase<.46)
  if(t>=stampAt){
    const punch=1+.43*(1-ease((t-stampAt)/.055))
    c.translate(.055,.092)
    c.rotate(-.22)
    c.scale(punch,punch)
    box(-.58,-.246,1.16,.492,.064,'#c41832')
    box(-.546,-.212,1.092,.424,.034,'#fff4cf')
    c.fillStyle='#d8192d'
    c.font='1000 38px "Microsoft YaHei",sans-serif'
    c.scale(.011,.011)
    c.fillText('延期',0,1)
  }
  c.restore()
}

export function postponeScene(c,t,z,clock,targets,hand){
  if(!clock||!z||t<=0||t>=1)return
  const {ring,shake,lift,reach,bump}=postponePose(t)
  c.save()
  c.lineCap='round'
  c.textAlign='center'
  c.textBaseline='middle'
  if(ring)for(const sign of [-1,1]){
    const a=sign===1?-.65:Math.PI+.65
    for(let j=0;j<2;j++){
      c.strokeStyle=j?'#ffc72d':'#fff6b0'
      c.lineWidth=.035*z*ring
      c.beginPath()
      c.arc(clock.x+sign*.2*z,clock.y-.15*z,z*(.23+.098*j+.038*shake*sign),a-.53,a+.53)
      c.stroke()
    }
  }
  if(bump)for(let i=0;i<10;i++){
    const a=i*Math.PI/5,u=z*Math.cos(a),v=z*Math.sin(a)
    stroke(c,clock.x+.32*u,clock.y+.32*v,clock.x+(.32+.19*bump)*u,clock.y+(.32+.19*bump)*v,'#ffcf38',.035*z)
  }
  if(hand&&reach>0){
    c.save()
    c.translate(hand.x+(clock.x-hand.x)*reach,hand.y+(clock.y-hand.y)*reach-z*(.19*lift+.16*Math.sin(reach*Math.PI)))
    c.rotate(-.29+.37*reach)
    const w=z*(.2+.33*reach)
    c.fillStyle='#fff1ce';c.fillRect(-w/2,-w/3,w,2*w/3)
    c.lineWidth=w*.04;c.strokeStyle='#27172e';c.strokeRect(-w/2,-w/3,w,2*w/3)
    for(const sign of [-1,1])stroke(c,sign*w/2,-w/3,0,w*.06,'#27172e',w*.04)
    c.fillStyle='#d52b37';c.beginPath();c.arc(0,.06*w,.115*w,0,2*Math.PI);c.fill()
    c.restore()
  }
  if(targets.length){
    const x=targets.reduce((s,p)=>s+p.x,0)/targets.length
    const y=Math.max(1.63*z,Math.min(...targets.map(p=>p.y))-1.31*z)
    calendar(c,x,y,z*1.22,t)
  }
  const fall=clamp((t-stampAt)/.315)
  if(fall>0&&fall<1)for(const p of targets){
    c.save()
    c.globalAlpha*=1-ease((fall-.55)/.45)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4+.28
      c.save()
      c.translate(p.x+z*(.13+.48*fall)*Math.cos(a),p.y+z*((.13+.47*fall)*Math.sin(a)+.68*fall*fall-.28*fall))
      c.rotate(a+4*fall)
      c.fillStyle=i%2?'#16aeff':'#8cfaff'
      c.strokeStyle='#1756c4';c.lineWidth=.012*z
      c.beginPath();c.moveTo(0,-.086*z);c.lineTo(.045*z,0);c.lineTo(0,.068*z);c.lineTo(-.04*z,0);c.closePath()
      c.fill();c.stroke();c.restore()
    }
    c.restore()
  }
  c.restore()
}
