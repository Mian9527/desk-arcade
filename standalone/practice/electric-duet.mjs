import {shadowPrint} from './shadow-pair.mjs'

const tau=Math.PI*2
const ramp=(t,a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)))
const ease=x=>x*x*(3-2*x)
const wave=(x,a,b)=>x<=a||x>=b?0:Math.sin(Math.PI*(x-a)/(b-a))
const mix=(a,b,q)=>a+(b-a)*q

// 每条回能记录归属前一次放电，能量已满时不画回流。
export function electricHits(events,cat,battery){
  const hits=[]
  for(const [i,e] of events.entries()){
    if(e.type==='bolt'&&e.source===battery)
      hits.push({i,hit:e,at:[.46,.61,.79][hits.length],gains:[]})
    if(e.type==='energy'&&e.source===cat&&e.n>0&&(e.target===cat||e.target===battery))
      hits.at(-1)?.gains.push({index:e.target===cat?0:1,n:e.n})
  }
  return hits
}

export function electricPose(t,cat,side){
  const meet=ease(ramp(t,.025,.16))*(1-ease(ramp(t,.17,.31)))
  const dance=wave(t,.19,.31)-wave(t,.31,.41)
  const swing=wave(t,.38,.535)-wave(t,.535,.685)
  const jump=wave(t,.64,.785),land=wave(t,.785,.872)
  const finish=ease(ramp(t,.8,.872))*(1-ease(ramp(t,.951,1)))
  const inward=(cat?1:-1)*side
  const lean=inward*(.25*meet-.21*finish)+side*(.19*dance+.33*swing+.13*land)
  return {meet,finish,lean,turn:inward*(.32*meet-.81*finish)+side*.27*swing,
    dx:inward*(.145*meet+.185*finish)+side*(.095*dance+.12*swing),
    lift:.08*Math.abs(dance)+.075*Math.abs(swing)+.42*jump+.035*finish,
    scale:1-.12*land-.055*wave(t,.6,.65)}
}

export function electricSpot(home,other,t,cat,side,z){
  const pose=electricPose(t,cat,side)
  const join=Math.max(pose.meet,pose.finish)
  const x=mix(home.x,(home.x+other.x)/2+(cat?-1:1)*side*.48*z,join)+pose.dx*z
  const y=mix(home.y,(home.y+other.y)/2,join)-pose.lift*z
  return {...pose,x,y}
}

export function electricScene(c,t,hits,actors,enemy,z,dir,image){
  if(t<=0||t>=1||!z)return
  const [cat,bat]=actors,cyan='#45f7ff',pink='#cb68ff'
  const mid={x:(cat.foot.x+bat.foot.x)/2,y:(cat.foot.y+bat.foot.y)/2}
  const light=wave(t,.09,.245),dance=wave(t,.17,.805)
  c.save();c.lineCap='round';c.lineJoin='round'
  function stroke(color,width){
    c.lineWidth=width*z;c.strokeStyle=color;c.stroke()
  }
  function spark(p,r,color){
    if(r<=0)return
    c.save();c.translate(p.x,p.y);c.rotate(t*5)
    for(let i=0;i<8;i++){
      c.rotate(tau/8)
      c.beginPath();c.moveTo(.17*r*z,0);c.lineTo((i%2?.63:1)*r*z,0)
      stroke(i%2?color:'#fff',.025)
    }
    c.restore()
  }
  function wire(a,b,color,opacity,progress=1){
    if(opacity<=0)return
    c.save();c.globalAlpha*=opacity;c.beginPath();c.moveTo(a.x,a.y)
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1
    for(let k=1;k<=12;k++){
      const q=k/12*progress
      const jitter=(k%2?1:-1)*Math.sin(q*Math.PI)*(.07+.045*Math.sin(k*37+t*96))*Math.min(z,d)
      c.lineTo(a.x+q*dx-jitter*dy/d,a.y+q*dy+jitter*dx/d)
    }
    c.shadowColor=color;c.shadowBlur=.095*z;stroke(color,.064)
    c.shadowBlur=0;stroke('#fff',.021);c.restore()
  }
  const floor=ease(ramp(t,.13,.28))*(1-ease(ramp(t,.87,1)))
  if(floor){
    c.save();c.globalAlpha*=floor;c.translate(mid.x,mid.y)
    const width=Math.hypot(cat.foot.x-bat.foot.x,cat.foot.y-bat.foot.y)/2+.58*z
    // 舞池始终在地面展开，纵向相邻时不把光圈竖过队员脸部。
    const compact=Math.abs(bat.foot.y-cat.foot.y)>z*.48
    if(compact)c.translate(0,Math.abs(bat.foot.y-cat.foot.y)/2)
    c.beginPath();c.ellipse(0,0,width,.26*z,0,0,tau)
    c.fillStyle='#6432f34d';c.fill();stroke('#812bf0',.053)
    for(let i=0;i<16;i++){
      const a=i*tau/16+t*2
      c.beginPath();c.ellipse(0,0,width,.26*z,0,a,a+.28)
      stroke(i%2?pink:cyan,.026)
    }
    c.restore()
  }
  if(light){
    wire(cat.hand,bat.hand,cyan,light)
    spark({x:(cat.hand.x+bat.hand.x)/2,y:(cat.hand.y+bat.hand.y)/2},.39*light,pink)
  }
  if(dance){
    const sheet=shadowPrint(image)
    if(sheet)for(let i=2;i>=1;i--){
      const q=electricPose(t-i*.026,true,dir)
      c.save();c.globalAlpha*=dance*(.78-i*.18)
      c.translate(cat.center.x-dir*z*(.36*i+.08),cat.center.y+z*(.04*i-q.lift*.16))
      c.rotate(q.lean)
      const w=z*image.width/image.height
      c.drawImage(sheet,-w/2,-z/2,w,z);c.restore()
    }
    wire(bat.hand,bat.other,cyan,.8*dance)
    spark(cat.hand,.115*dance,pink)
  }
  const pose=wave(t,.863,.99)
  if(pose){
    spark(cat.other,.19*pose,pink)
    spark(bat.hand,.19*pose,cyan)
  }
  for(const [i,h] of hits.entries()){
    const age=t-h.at
    if(age<-.077||age>.146)continue
    const end=enemy(h.hit),start=i?enemy(hits[i-1].hit):bat.hand
    const beam=ease(ramp(age,-.077,0))
    wire(start,end,i===1?pink:cyan,1-ease(ramp(age,.017,.096)),beam)
    if(age<0)continue
    const flash=1-ease(ramp(age,.03,.143))
    spark(end,(i===2?.72:.39)*flash,cyan)
    if(i===2){
      c.save();c.globalAlpha*=flash;c.translate(end.x,end.y)
      c.scale(z,z);c.rotate(-dir*.19)
      c.shadowColor=cyan;c.shadowBlur=.095*z;c.fillStyle='#a44dff'
      c.lineWidth=.031;c.strokeStyle='#fff'
      c.beginPath();c.ellipse(0,.115,.255,.19,0,0,tau);c.fill();c.stroke()
      c.lineWidth=.021
      for(const k of [-1.5,-.5,.5,1.5]){
        c.beginPath();c.ellipse(k*.192,-.27+.094*k*k,.079,.117,k*.27,0,tau)
        c.fill();c.stroke()
      }
      c.restore()
    }
    for(const {index,n} of h.gains){
      const actor=actors[index],color=index?cyan:pink
      const u=ease(ramp(age,0,.076))
      c.save();c.globalAlpha*=1-ease(ramp(age,.082,.14))
      c.beginPath()
      for(let j=0;j<=10;j++){
        const k=mix(Math.max(0,u-.47),u,j/10)
        const x=mix(end.x,actor.foot.x,k),y=mix(end.y+.29*z,actor.foot.y,k)+.39*z*Math.sin(k*Math.PI)
        if(!j)c.moveTo(x,y);else c.lineTo(x,y)
      }
      stroke(color,.057);stroke('#fff',.016)
      if(age>.035){
        const x=actor.center.x,y=actor.center.y-z*(.84+age)
        c.font='900 '+Math.max(11,Math.round(.215*z))+'px sans-serif';c.textAlign='center'
        c.strokeStyle='#201537';c.lineWidth=.059*z;c.strokeText('+'+n,x,y)
        c.fillStyle=index?cyan:'#f0caff';c.fillText('+'+n,x,y)
      }
      c.restore()
    }
  }
  c.restore()
}
