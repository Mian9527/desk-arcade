// 西瓜以脚下为原点。0→1 敲瓜、举瓜，1→2 抛出，2→3 裂瓜、收手。
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const mix=(a,b,u)=>a+(b-a)*u
const tau=Math.PI*2,ink='#201426',gold='#ffe569'
export const taps=[.2,.43]
export function melonClock(t,a){
  const {start,release,impact,finish}=a
  return t<release?clamp((t-start)/(release-start)):
    t<impact?1+clamp((t-release)/(impact-release)):2+clamp((t-impact)/(finish-impact))
}
export function melonPose(q){
  const tap=Math.max(...taps.map(t=>ease(1-Math.abs(q-t)/.095)))
  const raise=ease((q-.49)/.36),cast=ease((q-.84)/.16)
  const back=ease((q-1)/.78),nod=Math.sin(Math.PI*ease((q-2.12)/.64))
  const x=138+54*Math.sin(Math.PI*raise)-184*ease((raise-.54)/.46)+152*cast+6*tap
  const y=-202-338*raise+24*cast+7*tap
  return {x,y,tap,raise,cast,back,nod,lean:.105*raise-.27*cast+.165*back}
}
function oval(c,x,y,w,h,color,line=0){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau)
  c.fillStyle=color;c.fill()
  if(line){c.lineWidth=line;c.strokeStyle=ink;c.stroke()}
}
// 瓜上的扎巾和叶冠随果实转动，撞击时按原命中时刻散开。
function crest(c,star){
  if(star<2)return
  c.save();c.lineJoin='round'
  const shape=(points,fill)=>{
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath();c.strokeStyle=ink;c.lineWidth=6;c.stroke();c.fillStyle=fill;c.fill()
  }
  if(star===2){
    shape([[-69,-48],[0,-60],[70,-48],[83,-17],[0,-26],[-79,-17]],'#f03232')
    shape([[-71,-38],[-116,-64],[-105,-34],[-127,-13],[-78,-20]],'#ff514c')
    for(const x of [-26,0,26])shape([[x,-54],[x+10,-43],[x,-31],[x-10,-43]],'#fffbcb')
  }else{
    shape([[-58,-56],[-78,-104],[-36,-80],[-29,-113],[0,-87],[29,-113],[36,-80],[78,-104],[58,-56],[0,-44]],'#ffc227')
    shape([[0,-128],[25,-83],[0,-49],[-25,-83]],'#ff4a32')
    oval(c,0,-81,7,12,ink)
    c.beginPath();c.arc(0,0,79,.18,Math.PI-.18)
    c.strokeStyle=gold;c.lineWidth=8;c.stroke()
  }
  c.restore()
}
export function melonBurst(c,star,x,y,r,u){
  if(!(star>1&&u>=0&&u<1))return
  c.save();c.translate(x,y);c.scale(r,r);c.globalAlpha*=1-u
  const count=star===3?8:5
  for(let i=0;i<count;i++){
    c.rotate(tau/count)
    c.save();c.translate(.58+u*.81,0);c.rotate(.45+u*2)
    if(star===3){
      c.beginPath();c.moveTo(-.23,0);c.quadraticCurveTo(0,-.27,.28,0);c.quadraticCurveTo(0,.23,-.23,0)
      c.fillStyle=i%2?'#ffe44e':'#83ec37';c.fill()
      c.strokeStyle='#6c490e';c.lineWidth=.032;c.stroke()
      c.fillStyle='#bb3b15';c.fillRect(-.12,-.017,.26,.034)
    }else{
      c.fillStyle='#ff304a';c.fillRect(-.17,-.07,.34,.14)
      c.fillStyle='#fffbd7';c.fillRect(-.054,-.055,.108,.11)
    }
    c.restore()
  }
  c.restore()
}

export function whole(c,x,y,r,angle,star=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r/80,r/80)
  oval(c,0,0,83,77,'#98d538',6)
  c.save();c.clip()
  for(let i=-2;i<=2;i++){
    c.beginPath()
    for(let j=0;j<=20;j++){
      const t=j/20,u=i*(9+25*Math.sin(t*Math.PI)**.56)+Math.sin(j*2.4+i)*3.1
      if(!j)c.moveTo(u,-80)
      else c.lineTo(u,t*160-80)
    }
    c.lineWidth=12;c.strokeStyle='#146638';c.stroke()
  }
  c.beginPath();c.arc(-18,-20,89,.04,1.93)
  c.lineWidth=29;c.strokeStyle='#14383b55';c.stroke()
  oval(c,-32,-44,17,8,'#f2ffacbb')
  oval(c,-52,-32,5,4,'#ffffffaa')
  c.restore()
  c.beginPath();c.moveTo(0,-75);c.quadraticCurveTo(-8,-101,19,-90)
  c.lineWidth=9;c.strokeStyle=ink;c.stroke();c.lineWidth=4;c.strokeStyle='#76bf2e';c.stroke()
  crest(c,star)
  c.restore()
}
function arm(c,k,x,y,star){
  const sx=k*76,sy=-194
  c.beginPath();c.moveTo(sx,sy)
  c.quadraticCurveTo(k*167,(sy+y)*.5+55,x,y)
  const colors=star===2?['#991531','#ec3341']:star===3?['#ffbf22','#006e51']:['#283362','#465583']
  for(const [width,col] of [[61,ink],[49,colors[0]],[29,colors[1]]]){
    c.lineWidth=width;c.strokeStyle=col;c.stroke()
  }
}
function glove(c,x,y,k){
  c.save();c.translate(x,y);c.scale(k,1)
  oval(c,0,0,28,27,'#93ce2c',5)
  oval(c,-10,-7,19,11,'#b8e736',4)
  for(const j of [3,12]){
    c.beginPath();c.moveTo(-23,j);c.quadraticCurveTo(-12,j-4,-5,j+2)
    c.lineWidth=3;c.strokeStyle='#32541e';c.stroke()
  }
  c.restore()
}
export function melonActor(c,img,q,dir,clear=true,star=1){
  if(clear)c.clearRect(0,0,800,720)
  c.save();c.translate(400,680);c.scale(dir,1);c.lineCap='round';c.lineJoin='round'
  const {x,y,raise,tap,back,nod,lean}=melonPose(q)
  const art=()=>c.drawImage(img,-160,-424,320,424)
  if(q>=2.15||q<.045){
    c.save();c.beginPath();c.rect(-160,-234,320,240);c.clip();art();c.restore()
    c.beginPath();c.rect(-160,-425,320,195);c.clip()
    c.translate(0,-232);c.rotate(.06*nod);c.scale(1,1-.12*nod);c.translate(0,232)
    art();c.restore();return
  }
  c.save();c.beginPath();c.rect(-160,star===3?-132:-113,320,138);c.clip();art();c.restore()
  c.save();c.rotate(lean*.35)
  // 保留原画鞋、背带裤与头部，瓜瓣挡住的右脸用对应的左脸补齐。
  c.beginPath();c.rect(-66,star>1?-247:-234,132,144);c.clip();art()
  c.restore()
  // 敲瓜的手从左脸外侧绕到瓜底，接稳后再双手送出。
  const reach=ease((q-.43)/.14),grip=ease((raise-.72)/.28)
  const lx=mix(mix(x-135+48*tap,-152,reach),x-78,grip)
  const ly=mix(y-8,y+34,reach)
  const left=[mix(lx,-121,ease(back*2.4)),mix(ly,-149,ease((back-.32)/.68))]
  const right=[mix(x+47+25*raise,124,back),mix(y+66-32*raise,-187,back)]
  arm(c,1,...right,star)
  if(reach>.98)arm(c,-1,...left,star)
  melonHead(c,art,lean,Math.sin(Math.PI*ease((q-.38)/.23)),star)
  if(reach<=.98)arm(c,-1,...left,star)
  if(q<1)whole(c,x,y,80,-.16+.18*tap+.43*raise,star)
  glove(c,...left,-1);glove(c,...right,1)
  if(tap>.2){
    c.globalAlpha=tap;c.strokeStyle=gold;c.lineWidth=7
    for(let i=0;i<3;i++){
      c.beginPath();c.moveTo(lx+i*11-14,ly-38)
      c.lineTo(lx+i*25-34,ly-62-12*(i%2));c.stroke()
    }
  }
  c.restore()
}

function melonHead(c,art,lean,squint,star){
  if(star>1){
    c.save();c.rotate(lean);c.translate(0,-242);c.scale(1,1-.085*squint);c.translate(0,242)
    c.save();c.beginPath();c.rect(-160,-424,320,130);c.rect(-100,-295,131,45);c.rect(-54,-251,85,11);c.clip();art();c.restore()
    c.scale(-1,1);c.beginPath();c.rect(-100,-295,70,44);c.rect(-54,-252,24,11);c.clip();art();c.restore()
    return
  }
  c.save();c.rotate(lean)
  c.translate(0,-230);c.scale(1,1-.085*squint);c.translate(0,230)
  c.beginPath();c.rect(-160,-425,320,131);c.rect(-119,-296,200,59);c.rect(-67,-245,133,20);c.clip();art()
  c.restore()
  c.save();c.rotate(lean);c.translate(0,-230);c.scale(-1,1-.085*squint);c.translate(0,230)
  c.beginPath();c.rect(-118,-295,87,64);c.clip();art();c.restore()
}

// 这秤有问题。右手托瓜落盘，抽手后从瓜的左侧拍下秤盘。
export function weighPose(q){
  const load=ease((q-.04)/.205),lift=ease((q-.56)/.12)
  const slap=ease((q-.683)/.111),returning=ease((q-.92)/.54)
  const press=Math.sin(Math.PI*clamp((q-.755)/.12))
  const x=mix(135,226,load),y=-206-44*Math.sin(Math.PI*load)+12*load+12*press
  return {x,y,press,load,lift,slap,returning}
}

export function weighActor(c,img,q,dir,clear=true,star=1){
  if(clear)c.clearRect(0,0,800,720)
  c.save();c.translate(400,680);c.scale(dir,1)
  const art=()=>c.drawImage(img,-160,-424,320,424)
  if(q<.02||q>=1.9){art();c.restore();return}
  const {x,y,load,lift,slap,press,returning}=weighPose(q)
  c.lineJoin='round';c.lineCap='round'
  c.save();c.beginPath();c.rect(-160,star===3?-132:-113,320,138);c.rect(-66,star>1?-247:-234,132,144);c.clip();art();c.restore()
  const lean=.07*load-.19*lift+.32*slap-.20*returning
  const handX=mix(mix(x-68,121,ease((q-.24)/.12)),119,returning)
  const handY=mix(y+31,-167,ease((q-.24)/.12))-128*lift+149*slap+12*press-25*returning
  arm(c,-1,-118,-170,star)
  melonHead(c,art,lean,.7*lift*(1-returning),star)
  arm(c,1,handX,handY,star)
  glove(c,-118,-170,-1)
  glove(c,handX,handY,1)
  c.restore()
}

export function melonRig(T,model,image,assets){
  if(!image?.naturalWidth)return
  const print=model.getObjectByName('uv-print'),rim=model.getObjectByName('acrylic-cut')
  let layer,ctx,map
  return (q,dir,rolls,weigh=false)=>{
    const active=weigh?q>=.02&&q<1.9:rolls?q>=.014&&q<.991:q!=null&&q>=.045&&q<2.85
    if(active&&!layer){
      const canvas=document.createElement('canvas')
      canvas.width=800;canvas.height=720;ctx=canvas.getContext('2d')
      map=new T.CanvasTexture(canvas)
      map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter
      const k=model.userData.height/424
      const geo=new T.PlaneGeometry(800*k,720*k)
      const mat=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.08,toneMapped:false,side:T.DoubleSide})
      layer=new T.Mesh(geo,mat);layer.name='melon-actor'
      layer.position.set(0,320*k,-.16*320*k);layer.rotation.x=-Math.atan(.16)
      model.add(layer)
      for(const resource of [geo,mat,map])assets.add(resource)
    }
    if(!layer)return
    print.visible=rim.visible=!active
    layer.visible=active
    if(active){
      const star=model.userData.printTier
      if(weigh)weighActor(ctx,image,q,dir,true,star)
      else if(rolls)shareActor(ctx,image,q,dir,rolls,true,star)
      else melonActor(ctx,image,q,dir,true,star)
      map.needsUpdate=true
    }
  }
}

export function split(c,u,star=1){
  c.save();c.globalAlpha*=1-ease((u-.58)/.32)
  melonBurst(c,star,0,0,167,u)
  for(let i=0;i<13;i++){
    const angle=i*2.4,d=(64+19*(i%5))*Math.sqrt(u)
    c.save();c.rotate(angle)
    oval(c,d,0,14-7*u,7-4*u,i%3?'#ff3853':'#ff9a79')
    c.restore()
  }
  for(const k of [-1,1]){
    c.save();c.translate(k*(17+133*u),156*u*u-99*u)
    c.rotate(k*(.27+2.4*u))
    c.beginPath();c.arc(0,0,84,-Math.PI/2,Math.PI/2,k<0);c.closePath()
    c.fillStyle='#248a42';c.fill();c.lineWidth=5;c.strokeStyle=ink;c.stroke()
    c.clip()
    oval(c,0,0,74,74,'#e7f39f')
    oval(c,0,0,65,65,'#ff3548')
    for(const [x,y] of [[23,-37],[40,-12],[19,11],[31,31]])oval(c,k*x,y,5,8,ink)
    c.restore()
  }
  c.restore()
}

// 手中瓜、空中瓜和瓜籽起点用同一个世界坐标，镜头缩放不改变接触点。
export function melonFlight(out,actor,target,u,side){
  const p=melonPose(1),k=actor.userData.height/424
  const y=-p.y*k/Math.hypot(1,.16)
  actor.localToWorld(actor.userData.melonLaunch?out.copy(actor.userData.melonLaunch):out.set((side?-1:1)*p.x*k,y,-.16*y))
  out.lerp(target,u)
  out.y+=.37*u+4*u*(1-u)*.67
  return out
}
export function melonScene(c,q,foot,to,z,dir,flight,star=1){
  if(!foot||q<=0||q>=3)return
  c.save();c.translate(foot.x,foot.y);c.scale(z/424,z/424)
  c.lineJoin='round';c.lineCap='round'
  if(q<.54||q>=2){
    c.save()
    c.font='1000 64px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle'
    c.strokeStyle=ink;c.lineWidth=12;c.fillStyle=q<1?'#fffde0':gold
    const word=q<1?'你这瓜保熟吗？':'保熟！'
    c.globalAlpha*=q<1?ease(q/.07)*(1-ease((q-.48)/.06)):1-ease((q-2.66)/.3)
    c.strokeText(word,0,-530);c.fillText(word,0,-530);c.restore()
  }
  if(to&&q>=1){
    const dx=(to.x-foot.x)*424/z,dy=(to.y-foot.y)*424/z
    if(q<2){
      const u=q-1,p=melonPose(1)
      const x=mix(dir*p.x,dx,u),y=mix(p.y,dy,u)-4*u*(1-u)*166
      whole(c,flight?(flight.x-foot.x)*424/z:x,flight?(flight.y-foot.y)*424/z:y,
        80+18*Math.sin(Math.PI*u),dir*(.27+tau*u),star)
    }else{
      c.translate(dx,dy);split(c,q-2,star)
    }
  }
  c.restore()
}


// 救场只读取这一拍的目标、击倒与治疗记录，不自行推算伤害。
export function shareRolls(events,a){
  const rolls=[]
  const travel=a?(a.impact-a.release)/(a.finish-a.start):.14
  for(const [i,e] of events.entries()){
    if(e.type==='melon'){
      const hit=a?(a.at[i]-a.start)/(a.finish-a.start):.64+.064*rolls.length
      rolls.push({event:e,to:e.to,target:e.target,hit,launch:hit-travel,allies:[]})
      continue
    }
    const roll=rolls.at(-1)
    if(!roll)continue
    if(e.type==='out'&&e.target===roll.target)roll.down=true
    if(e.type==='heal'&&e.n>0)roll.allies.push(e)
  }
  return rolls
}
export function shareImpacts(events){
  return shareRolls(events).flatMap(r=>[r.event,...r.allies].map(event=>({event,end:r.hit,damage:event.n})))
}
export const biteAt=.907
function wedge(c,x,y,r,angle,bitten=false,star=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r/80,r/80)
  for(const [radius,col] of [[83,ink],[78,star===3?'#ffc531':star===2?'#e43043':'#228f47'],[68,'#ecffa0'],[60,'#ff3047']]){
    c.beginPath();c.arc(0,0,radius,0,Math.PI)
    if(bitten)c.arc(0,0,28,Math.PI,0,true)
    c.closePath();c.fillStyle=col;c.fill()
  }
  for(const [a,b] of [[-43,15],[43,15],[-22,35],[22,35],[0,44]])oval(c,a,b,4,7,ink)
  c.restore()
}
function servingPose(q,rolls){
  const lower=ease((q-.19)/.2)
  const tap=ease(1-Math.abs(q-.135)/.055)
  const push=Math.max(0,...rolls.map(r=>ease(1-Math.abs(q-r.launch)/.036)))
  const rise=ease((q-.68)/.11),bite=ease((q-.79)/.105)*(1-ease((q-biteAt)/.066))
  const x=130+42*lower,y=-215+170*lower+8*tap
  return {x,y,tap,lower,push,rise,bite}
}

export function shareActor(c,img,q,dir,rolls,clear=true,star=1){
  if(clear)c.clearRect(0,0,800,720)
  c.save();c.translate(400,680);c.scale(dir,1);c.lineCap='round';c.lineJoin='round'
  const {x,y,tap,lower,push,rise,bite}=servingPose(q,rolls)
  const art=()=>c.drawImage(img,-160,-424,320,424)
  const bend=lower*(1-rise),lean=.133*bend+.055*push-.045*bite
  c.save();c.beginPath();c.rect(-160,star===3?-132:-113,320,138);c.clip();art();c.restore()
  c.save();c.rotate(lean*.35);c.beginPath();c.rect(-66,star>1?-247:-234,132,144);c.clip();art();c.restore()
  const left=[mix(6+51*tap,-198,lower)+90*rise,mix(-209,-162,lower)-87*bend]
  const right=[mix(171-78*lower+45*push,121-112*bite,rise),mix(-153,-88,lower)-97*rise-40*bite]
  arm(c,1,...right,star)
  if(lower>.89)arm(c,-1,...left,star)
  melonHead(c,art,lean,1.1*tap+.68*bite,star)
  if(lower<=.89)arm(c,-1,...left,star)
  if(q<.39)whole(c,x,y,74-18*lower,-.23+lower*2.2,star)
  if(rise>0)wedge(c,right[0]-6,right[1]-57,79*rise,-.31*(1-bite),q>=biteAt,star)
  glove(c,...left,-1);glove(c,...right,1)
  if(q>=biteAt){
    const v=(q-biteAt)/.08
    c.globalAlpha=clamp(1-v)
    for(let i=-1;i<=1;i++)oval(c,13+i*(18+v*54),-266-26*v+60*v*v+i*7,6,9,'#ff5252',2)
  }
  c.restore()
}
function peel(c,x,y,u,z){
  c.save();c.translate(x,y);c.scale(z,z);c.globalAlpha*=1-ease((u-.36)/.64)
  for(let i=0;i<5;i++){
    const k=i-2
    c.save();c.translate(k*(.046+.112*u),.35*u*u-(.48-.044*Math.abs(k))*Math.sin(u*Math.PI))
    c.rotate(k*(.64+2.6*u));c.beginPath();c.arc(0,-.082,.088,.85,2.3)
    for(const [w,col] of [[.052,ink],[.041,'#248b39'],[.019,'#d6fa8a']]){
      c.lineWidth=w;c.strokeStyle=col;c.stroke()
    }
    c.restore()
  }
  c.restore()
}
export function shareScene(c,q,foot,z,dir,rolls,point,actor=true,star=1){
  if(!foot||!z||q<=0||q>=1)return
  c.save()
  c.lineCap='round';c.lineJoin='round';c.textAlign='center';c.textBaseline='middle'
  const say=(text,x,y,color)=>{
    const size=Math.max(12,.173*z)
    c.font='1000 '+size+'px "Microsoft YaHei",sans-serif'
    c.lineWidth=size*.19;c.strokeStyle=ink;c.fillStyle=color
    c.strokeText(text,x,y);c.fillText(text,x,y)
  }
  const ready=rolls.some(r=>r.down&&q>=r.hit)
  say(q>=biteAt?'真甜！':ready&&q>.74?'开吃！':'生瓜蛋子！',foot.x,foot.y-z*1.24,q>=biteAt?gold:'#bdff76')
  const lane=foot.x+dir*.406*z,base=foot.y-.106*z
  for(const [i,r] of rolls.entries()){
    const target=point(r.to,.13)
    if(!target)continue
    const age=q-r.hit
    if(age<0){
      const appear=i?.21+.06*i:actor?.39:.07
      if(q<appear)continue
      const span=i?ease((q-appear)/.09):1
      const queue=i?i*(1-ease((q-rolls[0].launch)/Math.max(.001,r.launch-rolls[0].launch))):0
      const u=clamp((q-r.launch)/(r.hit-r.launch))
      const x=mix(lane-dir*z*(queue*.29+(1-span)*.35),target.x,u)
      const y=mix(base+z*.22*Math.min(queue,1),target.y,u)
      oval(c,x,y+.112*z,z*.15*span,z*.04*span,'#11193488')
      whole(c,x,y,.132*z*span,dir*(span*2+u*9),star)
      continue
    }
    melonBurst(c,star,target.x,target.y,z*.26,age/.15)
    if(age<.15)peel(c,target.x,target.y,age/.15,z)
    if(!r.down||age>=.19)continue
    const u=age/.19,home={x:foot.x-dir*z*(.52+i*.18),y:foot.y-.28*z}
    c.save();c.translate(home.x,home.y);c.scale(z/510,z/510);split(c,u,star);c.restore()
    for(const e of r.allies){
      const to=point(e.to,.36)
      if(!to)continue
      const v=ease((u-.08)/.87)
      wedge(c,mix(home.x,to.x,v),mix(home.y,to.y,v)-z*.13*Math.sin(Math.PI*v),.141*z*(1-ease((u-.83)/.17)),dir*(v-.5)*1.4,false,star)
    }
  }
  c.restore()
}

