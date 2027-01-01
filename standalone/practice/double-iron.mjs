// 以原有普攻的命中点为界。所有姿势可从单帧重建，不依赖上次播放的进度。
const tau=Math.PI*2
function ease(t){
  t=Math.min(1,Math.max(0,t))
  return t*t*(3-2*t)
}
export function ironPose(q,r){
  const curl=ease(q/.29)*(1-ease((q-.34)/.14))
  const throwOut=ease((q-.33)/.15)*(1-ease(r/.48))
  const flex=ease((r-.54)/.16)*(1-ease((r-.83)/.17))
  const catchDip=Math.sin(Math.PI*ease((r-.49)/.16))
  const travel=r>0?1-ease((r-.045)/.49):ease((q-.46)/.54)
  return {curl,throwOut,flex,catchDip,travel,returning:r>0,
    lean:.225*throwOut-.055*curl,
    lift:.15*curl+.043*throwOut+.222*flex-.044*catchDip}
}

export function ironFlight(p,hand,chest,z,side,dir,miss){
  const t=p.travel
  if(!t)return {...hand,free:false,angle:0,scale:1}
  const lane=side===dir?-1:1
  const bend=4*t*(1-t)
  return {
    x:hand.x+(chest.x+side*.15*z-hand.x)*t+side*.13*z*bend,
    y:hand.y+(chest.y-hand.y)*t+lane*z*((miss?.59*t:0)+bend*(p.returning?.32:.415)),
    angle:side*(tau*1.5*t+.49*t),
    scale:1-.29*t+.085*bend,free:true
  }
}

// 370×435 的教头原画。将两端铁片与握拳分别裁出，补齐原本藏在掌心内的短柄。
const cache=new WeakMap()
export function ironArt(image){
  if(!image?.naturalWidth)return
  if(cache.has(image))return cache.get(image)
  const arm=new Path2D('M0 151H68L102 185L95 198Q113 197 111 223L125 241Q150 244 150 273Q142 305 102 311L86 326H0Z')
  const plates=new Path2D('M0 151H68L101 191L94 201Q63 189 48 236L31 242L0 222Z M69 264Q78 234 117 236Q153 243 149 275Q136 307 97 308Q66 294 69 264Z')
  const fist=new Path2D('M48 229Q48 212 71 201Q89 195 99 209Q109 218 109 235Q84 234 71 263Q50 259 48 229Z')
  function layer(){
    const canvas=document.createElement('canvas')
    canvas.width=370;canvas.height=435
    return canvas.getContext('2d')
  }
  const body=layer(),arms=[]
  body.drawImage(image,0,0,370,435)
  for(const side of [-1,1]){
    const grip=layer(),bell=layer()
    for(const c of [body,grip,bell]){
      c.save()
      if(side===1){c.translate(370,0);c.scale(-1,1)}
      if(c===body){
        c.globalCompositeOperation='destination-out';c.fill(arm)
        c.globalCompositeOperation='destination-over'
        c.fillStyle='#113178';c.strokeStyle='#20152c';c.lineWidth=5
        c.beginPath();c.roundRect(104,224,67,78,21);c.fill();c.stroke()
      }else{
        if(c===bell){
          for(const [w,color] of [[27,'#1b1225'],[20,'#81788e'],[8,'#fff6eb']]){
            c.strokeStyle=color;c.lineWidth=w
            c.beginPath();c.moveTo(57,198);c.lineTo(108,274);c.stroke()
          }
        }
        c.clip(c===bell?plates:fist)
        if(side===1){c.translate(370,0);c.scale(-1,1)}
        c.drawImage(image,0,0,370,435)
      }
      c.restore()
    }
    arms.push({side,fist:grip.canvas,bell:bell.canvas})
  }
  const chest=layer()
  chest.clip(new Path2D('M128 202 Q185 241 242 202 L235 263 Q185 296 135 263 Z'))
  chest.drawImage(image,0,0,370,435)
  const art={body:body.canvas,chest:chest.canvas,arms}
  cache.set(image,art)
  return art
}

function aura(c,at,z,p){
  const heat=p.curl+.7*p.flex
  if(heat<=0)return
  const center=at(0,.48)
  c.save();c.translate(center.x,center.y);c.scale(z,z);c.globalAlpha*=heat
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    for(let i=0;i<5;i++){
      c.fillStyle=i%2?'#ffbc31d9':'#ff361bcc'
      const x=.26+i*.046,y=.26-i*.045
      c.beginPath();c.moveTo(x,y)
      c.quadraticCurveTo(x+.15,y-.17,x+.063,y-.3-.15*heat-.07*Math.sin(3*i+heat*4))
      c.lineTo(x+.03,y-.16);c.fill()
    }
    c.restore()
  }
  c.restore()
  const vein=at(.114,.85)
  c.save();c.translate(vein.x,vein.y);c.scale(z*heat,z*heat)
  for(let i=0;i<4;i++){
    c.rotate(tau/4)
    c.beginPath();c.moveTo(.011,.054);c.quadraticCurveTo(.006,.009,.052,.013)
    c.lineWidth=.024;c.strokeStyle='#700f17';c.stroke()
    c.lineWidth=.012;c.strokeStyle='#ffedaf';c.stroke()
  }
  c.restore()
}

function bentArm(c,shoulder,hand,z,side,p){
  const elbow={x:shoulder.x+side*z*(.093+.118*p.flex+.037*p.curl),y:shoulder.y+z*(.116-.145*p.flex-.054*p.curl)}
  for(const [w,color] of [[.132,'#210f20'],[.105,'#af1720'],[.07,'#f43a21']]){
    c.lineWidth=w*z;c.strokeStyle=color
    c.beginPath();c.moveTo(shoulder.x,shoulder.y);c.lineTo(elbow.x,elbow.y);c.lineTo(hand.x,hand.y);c.stroke()
  }
  c.save()
  c.translate((elbow.x+shoulder.x)*.5,(elbow.y+shoulder.y)*.5)
  c.rotate(side*.32);c.scale(z,z)
  c.fillStyle='#da211d';c.strokeStyle='#54101c';c.lineWidth=.01
  c.beginPath();c.ellipse(0,0,.085+.035*p.flex,.071+.017*p.flex,0,0,tau);c.fill();c.stroke()
  c.fillStyle='#ff5121';c.beginPath();c.ellipse(0,-.027,.065,.038,-.12,0,tau);c.fill()
  c.fillStyle='#ffad56';c.beginPath();c.ellipse(-.012,-.046,.032,.009,-.24,0,tau);c.fill()
  c.restore()
}

function bang(c,chest,r,z,dir){
  if(r>=.49)return
  c.save();c.translate(chest.x,chest.y);c.scale(z,z)
  c.globalAlpha*=1-ease((r-.19)/.3)
  const d=.265+.34*Math.sqrt(r)
  for(const [k,color] of [[1,'#ff4715'],[.88,'#ffec8e']]){
    c.lineWidth=.024*k;c.strokeStyle=color
    c.beginPath();c.arc(0,0,d*k,0,tau);c.stroke()
  }
  c.save()
  for(let i=0;i<12;i++){
    c.rotate(tau/12);c.fillStyle=i%2?'#ff581a':'#ffe27e'
    c.beginPath();c.moveTo(d,-.023);c.lineTo(d+(i%2?.16:.093),0);c.lineTo(d,.023);c.fill()
  }
  c.restore()
  c.translate(dir*.31,-.31-.19*r);c.rotate(-.19)
  c.scale(.001,.001)
  c.textAlign='center';c.textBaseline='middle';c.font='900 235px "Microsoft YaHei",sans-serif'
  c.lineWidth=58;c.strokeStyle='#311126';c.strokeText('砰！',0,0)
  c.lineWidth=29;c.strokeStyle='#fe4212';c.strokeText('砰！',0,0)
  c.fillStyle='#ffe887';c.fillText('砰！',0,0);c.restore()
}

export function throwIron(c,art,at,chest,q,r,z,miss,dir){
  if(!art||!chest||!z)return
  const p=ironPose(q,r)
  c.save();c.lineCap='round';c.lineJoin='round'
  aura(c,at,z,p)
  const pump=p.curl+p.flex
  if(pump>0){
    const center=at(0,.456)
    c.save();c.translate(center.x,center.y);c.rotate(dir*p.lean)
    c.scale(z*(1+.23*pump)/435,z*(1+.18*pump)/435)
    c.drawImage(art.chest,-185,-237);c.restore()
  }
  const airborne=[]
  for(const {side,bell,fist} of art.arms){
    const hand=at(side*(.236+.086*p.curl+.128*p.flex)+dir*.059*p.throwOut,.468+p.lift)
    // 弯举与亮臂时双肘外展，消除机位俯视带来的左右手高度差。
    const mid=at(0,.468+p.lift)
    hand.y+=(mid.y-hand.y)*(p.curl*.79+p.flex)
    const flight=ironFlight(p,hand,chest,z,side,dir,miss)
    const wrist=side*(.43*p.curl+.94*p.flex-.25*p.throwOut)
    const draw=(sheet,pos,angle,scale)=>{
      c.save();c.translate(pos.x,pos.y);c.rotate(angle);c.scale(z*scale/435,z*scale/435)
      c.drawImage(sheet,-185-side*105,-231,370,435);c.restore()
    }
    const shoulder=at(side*.152,.516)
    shoulder.y+=(at(0,.516).y-shoulder.y)*p.flex
    bentArm(c,shoulder,hand,z,side,p)
    if(!flight.free)draw(bell,hand,wrist,1)
    else airborne.push(()=>{
      c.save();c.translate(flight.x,flight.y);c.rotate(flight.angle+wrist)
      c.strokeStyle=p.returning?'#ffda64':'#ff7421';c.lineWidth=.018*z
      for(const start of [0,Math.PI]){
        c.beginPath();c.arc(0,0,.207*z*flight.scale,start,start+1.87);c.stroke()
      }
      c.restore()
      draw(bell,flight,wrist+flight.angle,flight.scale)
    })
    draw(fist,hand,wrist,1)
  }
  for(const draw of airborne)draw()
  if(q>=1&&!miss)bang(c,chest,r,z,dir)
  c.restore()
}
