// 只消费演出坐标和时间，不写入战斗或录像状态。
const tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
function polygon(c,points,fill,stroke,width){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  c.fillStyle=fill;c.fill()
  c.strokeStyle=stroke;c.lineWidth=width;c.stroke()
}
export function ballMark(c,star,r){
  c.save()
  c.scale(r,r)
  c.lineJoin='round'
  if(star===2){
    polygon(c,[[-.12,-.86],[.6,-.86],[.06,-.15],[.53,-.15],[-.55,.84],[-.15,.13],[-.59,.13]],'#fff','#340e22',.08)
  }else{
    c.rotate(-.38)
    c.beginPath();c.ellipse(0,0,.96,.46,0,0,tau)
    c.fillStyle='#261428';c.fill();c.strokeStyle='#ffbf26';c.lineWidth=.08;c.stroke()
    c.rotate(.38)
    polygon(c,Array.from({length:10},(_,i)=>{
      const k=i%2?.24:.52
      return [k*Math.sin(i*tau/10),-k*Math.cos(i*tau/10)]
    }),'#ffc320','#fff8bd',.055)
  }
  c.restore()
}

// 两端都以人物高度为单位。羽片随腾空展开，落地前收起。
export function crest(c,star,p,z,q,dir=0){
  if(!p||!(star>1)||q<=0||q>=1||!z)return
  c.save()
  c.translate(p.x,p.y)
  const open=Math.sin(q*Math.PI)
  c.scale(z,z)
  c.globalAlpha*=Math.min(1,open*3)
  c.lineJoin='round'
  for(const d of dir?[-dir]:[-1,1]){
    c.save();c.scale(d,1)
    c.rotate(.22-.48*open)
    if(star===3){
      for(let i=0;i<5;i++){
        const x=.53+(.59-.086*i)*open,y=-.48+.163*i
        c.beginPath();c.moveTo(.26,.08)
        c.quadraticCurveTo(.57,y+.16,x,y)
        c.quadraticCurveTo(x-.09,y+.25,.35,.16+.032*i)
        const g=c.createLinearGradient(.32,0,x,0)
        g.addColorStop(0,'#ef6608');g.addColorStop(.55,'#ffc51b');g.addColorStop(1,'#fffce6')
        c.fillStyle=g;c.fill();c.lineWidth=.018;c.strokeStyle='#fff59d';c.stroke()
      }
    }else{
      for(let i=0;i<3;i++){
        const y=i*.2-.23
        c.beginPath();c.moveTo(.3,.04)
        c.lineTo(.57,y);c.lineTo(.52,y+.105)
        c.lineTo(.69+.29*open,y-.11+.055*Math.cos(33*q+i))
        c.lineWidth=.064;c.strokeStyle='#ed1935';c.stroke()
        c.lineWidth=.022;c.strokeStyle='#fff5b5';c.stroke()
      }
    }
    c.restore()
  }
  c.restore()
}

// 短拖尾由当前球心和投射方向计算，暂停、倒放或跳帧都无需历史帧。
export function streak(c,star,p,angle,z,t){
  if(!(star>1)||!p||!z)return
  c.save();c.translate(p.x,p.y);c.rotate(angle);c.scale(z,z)
  c.lineJoin='round'
  for(let i=-1;i<2;i++){
    const k=.055*Math.sin(t*33+i)
    const end=-.74+Math.abs(i)*.19+k
    c.beginPath();c.moveTo(-.09,.085*i)
    if(star===2){
      c.lineTo(-.36,.14*i+k);c.lineTo(-.29,.06*i+k);c.lineTo(end,.15*i)
    }else{
      c.quadraticCurveTo(-.32,.13*i+k,end,.12*i-k)
    }
    c.strokeStyle=star===2?'#ff203eaa':'#ff8500ad';c.lineWidth=.075;c.stroke()
    c.strokeStyle=star===2?'#fff1ed':'#fff384';c.lineWidth=.026;c.stroke()
  }
  c.restore()
}

export function rookieAccent(c,ctx,arena,scale,at,a){
  const m=arena.models.get(a.uid),star=m?.userData.printTier
  if(!(star>1)||m.userData.id!==0)return
  const t=ctx.time-a.start,q=clamp(t/(a.finish-a.start))
  const z=Math.abs(at(a.uid,1).y-at(a.uid,0).y)
  if(a.shoulder)return
  if(!(a.dunk||a.alley||a.song||a.counter||a.hatchShot||a.type==='attack'))return
  let mesh
  const shot=a.type==='attack'&&!a.dunk&&m.userData.spriteBall
  if(shot){
    if(ctx.reduced)return
    crest(c,star,at(a.uid,.56),z*.8,t/(a.impact-a.start))
    mesh=shot
  }else if(a.dunk){
    arena.scene.traverseVisible(o=>{if(o.name==='dunk-ball'&&o.userData.owner===a.uid)mesh=o})
  }else{
    mesh=m.getObjectByName('attack-shot')||m.getObjectByName('return-ball')||m.getObjectByName('held-ball')
  }
  if(!mesh?.visible||q<=0||q>=1)return
  const v=arena.project(mesh.getWorldPosition(m.position.clone()))
  const p={x:v.x/scale,y:v.y/scale}
  const home=at(a.uid,.56)
  if(a.dunk||a.alley||a.counter){
    const begin=a.counter?a.peak-.18:a.rise
    // 球心周围留出空隙，空接抬手时不把球纹盖住。
    c.save()
    c.beginPath()
    c.rect(home.x-2*z,home.y-2*z,4*z,4*z)
    c.moveTo(p.x+.205*z,p.y);c.arc(p.x,p.y,.205*z,0,tau)
    c.clip('evenodd')
    crest(c,star,home,z,(ctx.time-begin)/(a.impact+.16-begin))
    c.restore()
  }
  if(shot&&ctx.time>=a.impact&&ctx.time<a.impact+.16&&!a.fx?.some(e=>e.type==='miss'||e.text==='挡')){
    const hit=arena.project(arena.point(a.to).clone().setY(.8))
    crest(c,star,{x:hit.x/scale,y:hit.y/scale},z*.54,(ctx.time-a.impact)/.16)
  }
  const returning=shot?ctx.time>=a.impact:mesh.name==='return-ball'
  const angle=Math.atan2(p.y-home.y,p.x-home.x)+(returning?Math.PI:0)
  if(a.dunk?ctx.time>=a.rise:Math.hypot(p.x-home.x,p.y-home.y)>.55*z)
    streak(c,star,p,a.dunk&&ctx.time>a.peak?Math.PI/2:angle,z,t)
}
