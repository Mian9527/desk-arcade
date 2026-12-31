// 起手至命中为一拍，沿用 live/motion 第 14 项的离手时刻。
const release=.28/.6
const ramp=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)}
export function springPose(q){
  const open=ramp(q/.36)*(1-ramp((q-.49)/.5))
  const push=ramp((q-.33)/.15)*(1-ramp((q-.48)/.31))
  return {open,push,tilt:.13*Math.sin(q*Math.PI*4)*Math.sin(q*Math.PI)}
}

// 从原画上取左右半掌，手腕跟着袖口转，露出的空隙由内襟补齐。
export function springPaint(c,image){
  const fruit=new Path2D('M115 0H233V46L187 55Q164 79 122 61Z')
  const hands=new Path2D('M161 176Q151 173 148 194L105 224L119 267Q144 262 161 240Q173 257 199 260L211 221L174 194Q171 173 161 176Z')
  const head=new Path2D('M42 0 H278 V125 Q257 185 163 180 Q72 186 42 129Z')
  return (dir,{open,push,tilt,nod=0})=>{
    c.resetTransform();c.clearRect(0,0,317,430)
    const print=()=>c.drawImage(image,0,0,317,430)
    print()
    c.save()
    if(nod){
      c.save();c.globalCompositeOperation='destination-out';c.fill(head);c.restore()
      c.translate(160,169);c.rotate(nod);c.translate(-160,-169)
      c.save();c.clip(head);print();c.restore()
    }
    c.save();c.globalCompositeOperation='destination-out';c.fill(fruit);c.restore()
    c.save();c.translate(161,61);c.rotate(tilt);c.translate(-161,-61);c.clip(fruit);print();c.restore()
    c.restore()
    c.save();c.clip(hands)
    c.fillStyle='#d37709';c.fillRect(100,174,115,94)
    c.fillStyle='#703319';c.beginPath();c.moveTo(132,174);c.lineTo(182,174);c.lineTo(160,223);c.fill()
    c.restore()
    for(const side of [-1,1]){
      const x=161+side*38
      c.save();c.translate(x+dir*push*6,251-push*5);c.rotate(side*.42*open);c.translate(-x,-251)
      c.clip(hands);c.beginPath();c.rect(side<0?100:161,170,side<0?61:60,102);c.clip();print();c.restore()
    }
  }
}

export function springWater(c,a,b,z,q,r,miss,flight){
  if(!a||!b||q<=0||r>=1||q>=1&&miss)return
  const t=Math.max(0,(q-release)/(1-release)),arc=Math.sin(Math.PI*t)
  const x=flight?.x??(a.x+(b.x-a.x)*t)
  const y=flight?.y??(a.y+(b.y-a.y)*t-z*.24*arc)
  c.save();c.translate(x,y);c.scale(z,z)
  const oval=(x,y,w,h,color,angle=0)=>{
    c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fillStyle=color;c.fill()
  }
  if(q<1){
    const s=ramp(q/.43)
    if(!s){c.restore();return}
    c.scale(s,s)
    const g=c.createRadialGradient(-.03,-.04,.008,0,0,.098)
    g.addColorStop(0,'#ecffff');g.addColorStop(.52,'#62f6ff');g.addColorStop(.87,'#078fdf');g.addColorStop(1,'#bfffff')
    oval(0,0,.098,.098,g)
    oval(-.036,-.048,.032,.015,'white',-.55)
    oval(.044,.052,.018,.008,'#c7ffff',-.55)
    if(t>0)for(let i=1;i<=3;i++){
      const d=(.08+.07*i)*arc/Math.max(z,Math.hypot(b.x-a.x,b.y-a.y))
      oval((a.x-b.x)*d,(a.y-b.y)*d+.022*Math.sin(i*7+t*12),.026/i,.026/i,'#b4ffff')
    }
  }else{
    c.globalAlpha*=1-ramp((r-.3)/.7)
    oval(0,0,.11+.16*r,.098*(1-r),'#68ebff99')
    for(let i=0;i<15;i++){
      const angle=i*2.4,d=(.08+.38*Math.sqrt(r))*(.65+.12*(i%4))
      const u=Math.cos(angle)*d,v=Math.sin(angle)*d+.28*r*r
      oval(u,v,.045,.018,'#3ccaff',angle)
      oval(u,v-.008,.031,.008,'#d7ffff',angle)
    }
    c.lineCap='round';c.strokeStyle='#fffefa';c.lineWidth=.015
    for(let i=-1;i<=1;i++){
      const u=i*.086,v=-.08-r*.35
      c.beginPath();c.moveTo(u,v);c.bezierCurveTo(u+.07,v-.07,u-.07,v-.1,u,v-.19);c.stroke()
    }
  }
  c.restore()
}
