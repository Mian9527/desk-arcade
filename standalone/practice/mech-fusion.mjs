// 以两人的原始站位和本拍命中时刻重建每一帧，不在战斗状态中创建第三个单位。
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>{const v=clamp(x);return v*v*(3-2*v)}
const ramp=(q,a,b)=>smooth((q-a)/(b-a))
const mix=(a,b,t)=>a+(b-a)*t
const tau=2*Math.PI
export function fusionTime(a,time){
  return time<=a.impact?clamp((time-a.start)/(a.impact-a.start)):
    1+clamp((time-a.impact)/(a.finish-a.impact))
}
export const flatFusionTime=t=>fusionTime({start:0,impact:.65,finish:1},t)
export function fusionPose(q){
  const fly=ramp(q,.03,.3)*(1-ramp(q,1.75,2))
  const join=ramp(q,.23,.49)*(1-ramp(q,1.47,1.83))
  const clap=ramp(q,.05,.19)*(1-ramp(q,.21,.34))
  const swing=ramp(q,.51,.77)*(1-ramp(q,.81,1))
  const slam=clamp((q-.8)/.2)**2*(1-ramp(q,1.13,1.46))
  const lift=ramp(q,.24,.62)*(1-clamp((q-.8)/.2)**2)+.4*ramp(q,1.23,1.54)*(1-ramp(q,1.54,1.87))
  return {fly,join,clap,swing,slam,lift}
}

function path(c,xy){
  c.beginPath()
  for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  c.closePath()
}
function plate(c,image,mask){
  c.save();path(c,mask);c.clip();c.drawImage(image,0,0);c.restore()
}
function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
function line(c,x,y,u,v,w,color){
  c.lineWidth=w;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function light(c,x,y,r){
  dot(c,x,y,r*1.9,'#00ceff36')
  dot(c,x,y,r,'#43eeff')
  dot(c,x,y,r*.57,'#f4ffff')
}

// 只裁取原图的左翼和左拳，按各自肩轴、腕轴安装。两侧不包含文字。
const wing=[5,345,7,162,72,100,114,96,132,140,102,139,78,172,99,166,90,196,75,225,73,273,49,346]
const bird=[192,0,265,10,265,107,279,143,306,179,312,268,289,303,329,356,332,418,52,418,51,355,95,305,71,267,76,181,107,140,119,105,118,10]
const chest=[141,163,164,162,191,172,219,162,244,164,248,193,226,205,217,226,192,235,165,225,152,204,136,196]
const body=[0,0,373,0,373,159,313,169,267,181,258,218,276,251,354,374,355,417,22,417,25,374,109,253,129,217,123,183,69,169,0,166]
const fist=[4,185,66,169,103,181,124,207,119,242,106,261,84,274,26,280,4,252]

function feathers(c,image,x,y,size,open,fan){
  for(const s of [-1,1]){
    c.save();c.translate(x+s*size*.19,y);c.scale(-s*size/426,size/426)
    // 三片羽甲共用肩轴，合体时分层打开。
    for(let i=fan>0?2:0;i>=0;i--){
      const ratio=1-i*.095
      c.save();c.rotate(open*1.18+(.35-i*.38)*fan);c.scale(ratio,ratio)
      c.translate(-111,-142)
      plate(c,image,wing)
      c.restore()
    }
    c.restore()
  }
}
function armor(c,art,x,feet,h,pose){
  const {join,clap,swing,slam}=pose
  c.save();c.translate(x,feet);c.scale(h/405,h/405);c.translate(-190,-405)
  c.lineCap='round'
  // 伸缩臂先落在肩甲下方，前端由拳甲盖住。
  const dx=120-65*clap+58*swing+35*slam
  const dy=224-126*swing+122*slam
  for(const s of [-1,1]){
    const x=190+s*dx,shoulder=190+s*112,elbow=190+s*(140+51*slam+54*swing)
    const bend=192+54*slam-32*swing
    for(const [ax,ay,bx,by] of [[shoulder,151,elbow,bend],[elbow,bend,x,dy]]){
      line(c,ax,ay,bx,by,56,'#201331')
      line(c,ax,ay,bx,by,39,'#71368e')
      line(c,ax,ay,bx,by,19,'#c677d9')
      line(c,ax,ay,bx,by,6,'#ffdf8f')
    }
    dot(c,elbow,bend,32,'#271439');dot(c,elbow,bend,24,'#c73c58')
    dot(c,elbow,bend,17,'#ffcd45');dot(c,elbow,bend,11,'#421f62')
    light(c,elbow,bend,6)
  }
  plate(c,art.mech,body)
  if(join>0){
    c.save();c.translate(191,205);c.scale(1.17*join,1.17*join);c.translate(-192,-194)
    plate(c,art.chicken,chest)
    light(c,192,194,10+6*swing)
    c.restore()
    for(const s of [-1,1]){
      c.save();c.translate(190+s*106,115);c.scale(-s*join,join)
      path(c,[-44,16,7,-16,42,-9,26,7,1,2,-31,31]);c.fillStyle='#b1123c';c.fill()
      line(c,-40,16,7,-14,5,'#ffce52')
      line(c,7,-14,38,-9,5,'#ffce52')
      c.restore()
    }
  }
  for(const s of [-1,1]){
    c.save();c.translate(190+s*dx,dy);c.scale(-s,1)
    c.rotate(.25*clap+.75*swing-1.03*slam)
    c.scale(1+.18*join,1+.18*join)
    c.translate(-66,-224);plate(c,art.mech,fist)
    c.restore()
  }
  if(clap>.86)light(c,190,223,22*(clap-.86)/.14)
  c.restore()
}

function hex(c,p,z,strength,fade){
  c.save();c.translate(p.x,p.y-.49*z);c.scale(z,z)
  c.globalAlpha*=fade
  for(let i=0;i<(strength?2:1);i++){
    const r=.54+i*.075
    c.beginPath()
    for(let j=0;j<6;j++)c.lineTo(r*Math.cos(j*tau/6),r*Math.sin(j*tau/6))
    c.closePath()
    c.fillStyle='#008fff22';c.fill()
    c.lineWidth=i?.017:.038;c.strokeStyle=i?'#ffdc70':'#30dfff';c.stroke()
    c.lineWidth=.009;c.strokeStyle='white';c.stroke()
  }
  c.restore()
}
function shock(c,x,y,z,r,reach){
  const fade=1-ramp(r,.4,.78)
  if(!fade)return
  c.save();c.translate(x,y);c.scale(1,.47);c.globalAlpha*=fade
  const radius=z*.4+reach*ramp(r,0,.56)
  for(let j=0;j<2;j++){
    const d=radius*(1-.12*j)
    c.beginPath()
    for(let i=0;i<6;i++)c.lineTo(d*Math.cos(i*tau/6),d*Math.sin(i*tau/6))
    c.closePath()
    c.strokeStyle=j?'#c1ffff':'#1aabff';c.lineWidth=z*(j?.021:.068)*fade;c.stroke()
    if(!j){c.fillStyle='#1aaaff22';c.fill()}
  }
  c.restore()
  if(r<.44)for(const s of [-1,1]){
    c.save();c.translate(x+s*z*.69,y);c.globalAlpha*=1-r/.44
    for(let j=-3;j<=3;j++)line(c,0,0,j*z*.12,-z*(.18+.34*Math.cos(j*2)**2)*(.4+r*2),.022*z,j%2?'#fff3b2':'#3df7ff')
    light(c,0,0,.105*z);c.restore()
  }
}

export function fusionScene(c,art,a,b,z,q,targets){
  if(!art?.chicken||!art.mech||!a||!b||!z||q<=0||q>=2)return
  const pose=fusionPose(q),{join,lift,fly,swing}=pose
  const x=(a.x+b.x)/2,y=Math.max(a.y,b.y)
  const size=Math.min(z*1.85,Math.max(z,(y-.55*z)/1.38))
  const h=mix(z,size,join),cx=mix(b.x,x,join),cy=mix(b.y,y,join)-lift*z*.47
  const bx=mix(a.x,x,join),by=mix(a.y-fly*z*.54,cy-h*.1,join)
  const flash=Math.max(0,1-Math.abs(join-.72)/.28)
  c.save()
  if(q>=1){
    const reach=Math.max(1.45*z,...targets.map(p=>Math.hypot(p.x-x,2*(p.y-y))))+z*.28
    shock(c,x,y,z,q-1,reach)
  }
  const lock=ramp(join,.35,.8)
  feathers(c,art.chicken,mix(bx,cx,lock),mix(by-z*.64,cy-h*.66,lock),
    mix(z,h*(1.28+.08*swing),lock),mix(fly,.86+.18*swing,lock),lock)
  if(join<.79){
    const k=z/426*(1-.72*ramp(join,.48,.79))
    c.save();c.translate(bx,by-z*.5);c.scale(k,k);c.translate(-192,-213)
    plate(c,art.chicken,bird);c.restore()
  }
  armor(c,art,cx,cy,h,pose)
  if(flash>0)light(c,cx,cy-h*.52,z*.38*flash)
  if(q>=1){
    const fade=ramp(q,.99,1.13)*(1-ramp(q,1.77,2))
    const combined=targets.some(p=>p.pair)
    if(combined&&join>.35)hex(c,{x:cx,y:cy},h,true,fade*ramp(join,.35,.7))
    for(const p of targets)hex(c,p,p.z||z,p.pair,fade*(p.pair?1-ramp(join,.35,.7):1))
  }
  c.restore()
}
