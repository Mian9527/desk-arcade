// 起手至第一次命中为 0–1，余下的命中和收翼在 1–2。只读本次施法记录。
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const tau=Math.PI*2
export function salvoTime(a,t){
  return t<a.impact?clamp((t-a.start)/(a.impact-a.start)):1+clamp((t-a.impact)/(a.finish-a.impact))
}
export function salvoPose(q){
  const grip=ease(q/.22)*(1-ease((q-1.43)/.53))
  const spread=ease((q-.19)/.28)*(1-ease((q-1.28)/.64))
  const recoil=Math.sin(Math.PI*clamp((q-.5)/.24))
  return {grip,angle:2.16*spread-.12*recoil,recoil}
}
export function salvoTargets(events,uid,point,time){
  const hits=[]
  let n=0
  for(const [i,e] of events.entries()){
    if(e.type==='skill')n=0
    if(e.type!=='egg'||e.source!==uid||(!e.n&&e.text!=='挡'))continue
    const pos=point(e),at=time?time(i):1+n*.16
    if(pos!=null)hits.push({pos,at,index:n,blocked:!e.n})
    n++
  }
  return hits
}

function poly(c,color,...xy){
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  c.closePath();c.fill()
}
function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
function shield(c,q,z,core){
  const {grip}=salvoPose(q)
  c.save();c.translate(core.x,core.y);c.scale(z,z)
  c.globalAlpha*=grip
  dot(c,0,0,.125,'#23cdff66');dot(c,0,0,.064,'#49faff');dot(c,0,0,.036,'white')
  const open=ease((q-.07)/.24)
  c.globalAlpha*=open
  c.scale(open,open)
  for(const r of [.62,.58]){
    c.beginPath()
    for(let i=0;i<6;i++)c.lineTo(r*Math.cos(i*tau/6),r*Math.sin(i*tau/6))
    c.closePath()
    if(r>.6){c.fillStyle='#078ffc1c';c.fill()}
    c.strokeStyle=r>.6?'#048effb0':'#82faff'
    c.lineWidth=r>.6?.039:.012
    c.stroke()
  }
  for(let i=0;i<6;i++){
    c.rotate(tau/6)
    dot(c,.62,0,.026,'#dcffff')
    poly(c,'#32e8ffae',.58,0,.49,-.155,.555,-.045,.6,0,.555,.045,.49,.155)
  }
  c.restore()
}

// 先由翼内弹出，悬停时转向，再依次点火。过首击后按实际段长换算飞行进度。
export function missilePose(q,z,core,{index:i,at,pos},dir,mounts){
  const s=i===0?-dir:dir
  const mount=mounts?.[s>0?1:0]??{x:core.x+s*.44*z,y:core.y-.12*z}
  const delay=Math.max(0,at-1.38)*.5
  const eject=.32+i*.027+delay,fire=.575+i*.047+delay
  const lift=ease((q-eject)/.16)
  const x0=core.x+s*[.42,.55,1.38][i]*z
  const y0=Math.max(.48*z,core.y-[.99,.55,1.45][i]*z)
  const top=Math.max(.36*z,Math.min(pos.y,y0)-[.96,.37,.92][i]*z)
  const turn=Math.atan2((pos.x-x0)*.46,y0-top)
  const clock=t=>t<=1?t:1+.5*(t-1)
  const u=clamp((clock(q)-fire)/(clock(at)-fire))
  const path=t=>{
    const v=1-t
    // 前半程抬头拉开高度，最后一段近乎垂直扎向实际命中点。
    const dx=pos.x-x0
    return {x:x0+dx*(1-v*v*v-1.62*v*v*t),y:y0*v**3+3*top*v*t+pos.y*t**3}
  }
  const p=path(u),d=path(u+.001)
  const angle=u?Math.atan2(d.x-p.x,p.y-d.y):turn*ease((q-eject-.09)/.14)
  return {x:mount.x+(p.x-mount.x)*lift,y:mount.y+(p.y-mount.y)*lift,
    angle,scale:ease((q-eject+.055)/.095),thrust:ease((q-fire)/.055),u,path}
}

function trail(c,z,{u,path,thrust},opacity=1){
  if(!thrust)return
  c.save()
  const alpha=c.globalAlpha*opacity
  c.lineCap='round'
  let prev=path(u)
  for(let i=1;i<=14;i++){
    const t=u-i*.033
    if(t<0)break
    const p=path(t),fade=1-i/15
    c.globalAlpha=alpha*fade*.39*thrust
    dot(c,p.x,p.y-z*(1-fade)*.09,z*(.032+.066*(1-fade)),'#d0ebff')
    c.globalAlpha=alpha*fade*.84*thrust
    c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(p.x,p.y)
    c.lineWidth=z*.071*fade;c.strokeStyle='#168dff';c.stroke()
    c.lineWidth=z*.029*fade;c.strokeStyle='#a3ffff';c.stroke()
    prev=p
  }
  c.restore()
}

// 局部坐标按弹体宽度绘制。蛋壳露出白色弧面，装甲和喷口随弹头一同转向。
function rocket(c,z,{x,y,scale,angle,thrust,u}){
  if(!scale)return
  c.save();c.translate(x,y);c.rotate(angle)
  const size=z*2.034*scale/100
  c.scale(size,size)
  c.lineJoin='round'
  const dark='#161b35',gold='#ffc245',scarlet='#ff373d'
  if(thrust){
    const length=(21+4*Math.sin(54*u)+9*u)*thrust
    poly(c,'#188fff66',-7,8,0,13+length*1.25,7,8)
    poly(c,'#137dff',-5,9,0,12+length,5,9)
    poly(c,'#4cffff',-3.8,9,0,12+length*.78,3.8,9)
    poly(c,'white',-2.3,9,0,11+length*.59,2.3,9)
  }
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    poly(c,dark,4,-3,9,1,12,11,6,9,3,5)
    poly(c,'#a41435',5,-2,8,1,11,10,6,7)
    poly(c,scarlet,6,-1,8,1,10,7,6,4)
    poly(c,gold,7,4,10,7,10.5,9,7,6)
    c.restore()
  }
  poly(c,dark,-5,6,5,6,4,11,-4,11)
  poly(c,'#7e8da8',-4,7,4,7,3,9,-3,9)
  poly(c,'#67ffff',-3.4,9,3.4,9,3,11,-3,11)
  c.beginPath();c.moveTo(0,-13)
  c.bezierCurveTo(6,-13,11,4,4,7)
  c.lineTo(-4,7);c.bezierCurveTo(-11,4,-6,-13,0,-13)
  c.fillStyle='#fff9e8';c.fill();c.lineWidth=1.35;c.strokeStyle=dark;c.stroke()
  poly(c,'#bac6d8',2,-12,5,-8,7,0,4,5,1,4,4,-4)
  poly(c,'#ad1537',-7,-3,0,0,7,-3,6,5,3,7,-3,7,-6,5)
  poly(c,scarlet,-7,-3,0,0,0,6,-6,4)
  poly(c,gold,-7,-4,0,-1,7,-4,7,-2,0,2,-7,-2)
  poly(c,dark,-6,4,0,6,6,4,5,7,-5,7)
  dot(c,0,-1,3.35,dark);dot(c,0,-1,2.55,gold)
  dot(c,0,-1,1.84,'#0074c7');dot(c,-.38,-1.38,1.14,'#acffff')
  for(const s of [-1,1]){
    c.save();c.scale(s,1)
    poly(c,'#8c1933',4,-8,6,-6,7,-3,4,-2,5,-4)
    poly(c,'#ffba32',4,-8,5,-7,6,-4,5,-4)
    poly(c,'#f9e8b0',3,2,6,0,5.8,1.2,3,3.2)
    c.restore()
  }
  poly(c,'#fff',-4,-6,-2,-10,0,-11,-2,-6)
  c.restore()
}

function crack(c,p,z,u,blocked){
  if(u>=1)return
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  c.globalAlpha*=1-ease((u-.55)/.45)
  const r=.1+.49*(1-(1-u)**3)
  c.strokeStyle=blocked?'#83faff':'#ffe89b';c.lineWidth=.038*(1-u)
  c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
  if(!blocked){
    for(let i=0;i<12;i++){
      const a=tau*i/12+.17,d=r*(i%2?.86:1.26)
      c.save();c.rotate(a)
      poly(c,i%2?'#ff8516':'#ffe654',d*.44,-.025,d,0,d*.5,.025)
      c.restore()
    }
    const bloom=.5+.5*ease(u/.21)
    for(let i=0;i<7;i++){
      const a=tau*i/7,x=Math.cos(a)*r*.46,y=Math.sin(a)*r*.46-.12*u
      const rad=(.145+.045*Math.sin(4*i))*bloom*(1-u*u)
      dot(c,x,y,rad,'#e3440d')
      dot(c,x*.89,y*.85,rad*.83,'#ff9920')
    }
    dot(c,0,0,.26*bloom*(1-u),'#ffdb38')
    dot(c,-.02,-.02,.21*(1-u),'#fff6b4')
    if(u<.18)dot(c,0,0,.34*(1-u/.18),'#fff')
  }
  for(const s of [-1,1]){
    c.save();c.translate(s*r*.86,-.24*Math.sin(Math.PI*u)+.23*u*u);c.rotate(s*(.21+u*3))
    c.scale(s,1)
    c.beginPath();c.moveTo(0,-.115);c.bezierCurveTo(.16,-.08,.14,.12,0,.111)
    c.lineTo(.032,.05);c.lineTo(-.009,.01);c.lineTo(.028,-.037);c.closePath()
    c.fillStyle='#fffdf1';c.fill();c.strokeStyle='#ba7847';c.lineWidth=.009;c.stroke()
    poly(c,'#fff5cb',.1,-.06,.16,-.12,.175,-.065,.14,-.04)
    c.restore()
  }
  c.restore()
}

export function salvoScene(c,q,z,core,hits,dir,hasShield,mounts){
  if(q<=0||q>=2||!z)return
  if(hasShield)shield(c,q,z,core)
  else dot(c,core.x,core.y,z*.063*salvoPose(q).grip,'#54faff')
  const flying=[]
  for(const hit of hits){
    if(q>=hit.at){
      const age=q-hit.at
      if(age<.24)trail(c,z,missilePose(hit.at,z,core,hit,dir,mounts),1-ease(age/.24))
      crack(c,hit.pos,z,age/.61,hit.blocked)
    }else{
      const pose=missilePose(q,z,core,hit,dir,mounts)
      trail(c,z,pose)
      flying.push(pose)
    }
  }
  for(const pose of flying)rocket(c,z,pose)
}
