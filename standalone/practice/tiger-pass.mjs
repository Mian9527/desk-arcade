const tau=2*Math.PI
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
const red='#a42c21',ink='#441d27',gold='#ffbf36',light='#fff5a3'

// 命中前后独立采样。只由实际给自己的护盾增量决定城墙厚度。
export function passTime(a,t){
  return t<a.impact?clamp((t-a.start)/(a.impact-a.start)):1+clamp((t-a.impact)/(a.finish-a.impact))
}
export function passPose(t,events,uid,max){
  const clash=smooth((t-.1)/.23)*(1-smooth((t-.4)/.24))
  const crouch=smooth(t/.23)*(1-smooth((t-.42)/.2))
  const stomp=Math.sin(Math.PI*clamp((t-1)/.24))
  const jump=clamp((t-.54)/.46)
  const lift=jump===1?0:1.13*jump*(1-jump)
  const rise=smooth((t-.34)/.4)*(1-smooth((t-1.09)/.39))
  const shut=smooth((t-.8)/.2)
  const gain=events.reduce((sum,e)=>sum+(e.type==='shield'&&e.source===uid&&e.target===uid?e.n:0),0)
  const layers=gain/Math.max(1,Math.round(max*.12))
  const wall=layers?smooth((t-1.05)/.4)*(1-smooth((t-1.78)/.22)):0
  return {clash,lift,rise,shut,wall,layers,press:.12*crouch+.105*stomp,
    span:.206-.133*clash+.055*lift,y:.44+.11*clash-.21*lift,drive:.3*clash}
}

function rect(c,x,y,w,h,color){
  c.fillStyle=color;c.fillRect(x,y,w,h)
}
function roof(c,x,y,w){
  c.save();c.translate(x,y);c.scale(w,w)
  c.lineJoin='round'
  c.beginPath();c.moveTo(-.5,-.09);c.quadraticCurveTo(-.33,-.01,-.23,-.23)
  c.lineTo(.23,-.23);c.quadraticCurveTo(.33,-.01,.5,-.09)
  c.quadraticCurveTo(.44,.055,0,.02);c.quadraticCurveTo(-.44,.055,-.5,-.09)
  c.fillStyle='#42243a';c.fill();c.strokeStyle=gold;c.lineWidth=.027;c.stroke()
  for(let j=-4;j<=4;j++){
    c.beginPath();c.moveTo(j*.05,-.21);c.lineTo(j*.077,-.018)
    c.strokeStyle='#cc6a22';c.lineWidth=.014;c.stroke()
  }
  rect(c,-.265,-.248,.53,.035,light);c.restore()
}
// 同一份城楼与两扇门的纹样用于立体球场和二维回退。
function tower(c){
  for(const s of [-1,1]){
    c.save();c.translate(256,0);c.scale(s,1)
    rect(c,126,208,115,268,ink)
    for(let j=0;j<9;j++)for(let i=0;i<2;i++)
      rect(c,132+i*53,216+j*28,49,24,j%2?'#914124':'#be5923')
    rect(c,141,123,89,97,red)
    for(let j=0;j<3;j++){
      rect(c,148+26*j,148,18,48,gold);rect(c,152+26*j,151,10,40,ink)
    }
    rect(c,135,205,104,10,light);roof(c,186,131,136)
    rect(c,112,150,32,325,ink);rect(c,117,153,22,315,gold)
    rect(c,121,166,12,289,red)
    for(const y of [161,206,426,455])rect(c,106,y,43,11,light)
    c.restore()
  }
  rect(c,113,85,286,84,ink);rect(c,122,91,268,66,red)
  for(let i=0;i<9;i++)rect(c,130+i*30,95,9,55,gold)
  roof(c,256,109,376)
  rect(c,174,113,164,57,ink);rect(c,179,117,154,48,gold)
  rect(c,182,120,148,42,'#731b21')
  c.fillStyle=light;c.font='bold 37px "Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.fillText('虎牢关',256,142)
}
export function panel(c){
  rect(c,0,0,128,320,ink);rect(c,4,4,120,312,red)
  for(let j=0;j<5;j++)rect(c,8+23*j,9,5,302,'#7a1c24')
  for(const y of [6,67,225,302])rect(c,3,y,122,9,gold)
  rect(c,116,0,9,320,gold)
  for(let i=0;i<4;i++)for(let j=0;j<7;j++){
    c.beginPath();c.arc(17+27*i,32+j*42,5,0,tau);c.fillStyle=light;c.fill()
  }
  c.beginPath();c.arc(83,127,19,0,tau);c.strokeStyle=gold;c.lineWidth=9;c.stroke()
}

export function mountPass(T,arena,assets){
  function own(v){assets.add(v);return v}
  function sheet(w,h,draw){
    if(typeof document==='undefined')return null
    const el=document.createElement('canvas')
    el.width=w;el.height=h;draw(el.getContext('2d'))
    const map=own(new T.CanvasTexture(el))
    map.colorSpace=T.SRGBColorSpace
    return map
  }
  const root=new T.Group(),castle=new T.Group(),wall=new T.Group()
  root.name='tiger-pass';wall.name='pass-wall'
  root.add(castle,wall);arena.scene.add(root)
  const material=(map,color)=>own(new T.MeshBasicMaterial({map,color,transparent:true,
    alphaTest:.06,depthWrite:false,toneMapped:false,side:T.DoubleSide}))
  const gateMat=material(sheet(512,512,tower),0xffffff)
  const leafMat=material(sheet(128,320,panel),0xffffff)
  const face=new T.Mesh(own(new T.PlaneGeometry(2.44,2.44)),gateMat)
  face.position.y=1.22;castle.add(face)
  castle.position.z=-.32;castle.rotation.x=-.32
  const leaf=own(new T.PlaneGeometry(.56,1.43))
  const hinges=[-1,1].map(s=>{
    const pivot=new T.Group(),door=new T.Mesh(leaf,leafMat)
    pivot.name=s<0?'pass-left':'pass-right'
    pivot.position.set(s*.56,.906,-.024)
    door.position.x=-s*.28;door.scale.x=-s
    pivot.add(door);castle.add(pivot);return pivot
  })
  const amber=material(null,0xffb51c),rim=material(null,0xffef77),joints=material(null,0xb95e12)
  const stone=own(new T.BoxGeometry(.278,.21,.079))
  const seam=own(new T.BoxGeometry(.28,.015,.083))
  const tooth=own(new T.BoxGeometry(.155,.073,.086))
  for(let i=0;i<14;i++){
    const a=i*tau/14,block=new T.Mesh(stone,amber),cap=new T.Mesh(tooth,rim)
    block.position.set(.666*Math.sin(a),.11,.666*Math.cos(a));block.rotation.y=a
    cap.position.y=.141
    block.add(cap,new T.Mesh(seam,joints));wall.add(block)
  }
  const band=new T.Mesh(own(new T.TorusGeometry(.68,.017,5,42)),rim)
  band.rotation.x=Math.PI/2;band.position.y=.208;wall.add(band)
  return {root,draw(pos,p){
    root.visible=!!p&&(p.rise>0||p.wall>0)
    if(!root.visible)return
    root.position.copy(pos)
    castle.visible=p.rise>0
    castle.scale.y=Math.max(.001,p.rise)
    gateMat.opacity=leafMat.opacity=p.rise
    hinges[0].rotation.y=1.46*(1-p.shut)
    hinges[1].rotation.y=-hinges[0].rotation.y
    wall.visible=p.wall>0
    wall.scale.y=Math.max(.001,p.wall*(.67+.21*Math.min(5,p.layers)))
    amber.opacity=.86*p.wall;rim.opacity=joints.opacity=p.wall
  }}
}

export const passSounds=[[.31,'palmClap'],[.48,'roar'],[1,'stuntCrash']]
export const flatImpact=.63/.94
export function flatPass(c,t,main,points,z){
  const base=points[main.origin],foot={x:base.x,y:base.y+.5*z}
  const q=passTime({start:0,impact:flatImpact,finish:1},t)
  const p=passPose(q,main.events,main.source,main.passMax)
  c.save()
  c.translate(foot.x,foot.y);c.scale(z,z)
  if(p.rise>0){
    c.save()
    c.globalAlpha*=p.rise
    c.translate(0,-.1);c.scale(2.2/512,1.9*p.rise/512)
    c.translate(-256,-512)
    for(const s of [-1,1]){
      c.save();c.translate(256+s*117,164);c.scale(-s*(.06+.86*p.shut),.94)
      panel(c);c.restore()
    }
    tower(c);c.restore()
  }
  if(base.passPaint&&t<1){
    base.passPaint(1,p)
    c.drawImage(base.passSheet,-.47,-1+p.press-p.lift,.94,1-p.press)
  }
  if(p.wall){
    c.globalAlpha*=p.wall
    const h=p.wall*(.12+.036*Math.min(5,p.layers))
    for(let j=-4;j<=4;j++){
      const x=.64*Math.sin(j*.36),y=.235*Math.cos(j*.36)
      const w=.22*Math.cos(j*.36)
      rect(c,x-w/2,y-h,w,h,'#ef9311cc')
      rect(c,x-w/2,y-h,w,.023,light)
      rect(c,x-w*.27,y-h-.052,w*.54,.055,gold)
    }
  }
  c.restore()
  const heads=main.events.filter(e=>e.type==='stun'&&e.source===main.source&&points[e.to])
    .map(e=>({x:points[e.to].x,y:points[e.to].y-.62*z}))
  passGlow(c,foot,z,q,p,heads)
}

export function passGlow(c,foot,z,t,p,stunned){
  c.save();c.translate(foot.x,foot.y);c.scale(z,z)
  function ring(k,y,r,ratio){
    if(k<=0||k>=1)return
    c.save();c.globalAlpha*=1-k*k
    c.beginPath();c.ellipse(0,y,r,r*ratio,0,0,tau)
    c.lineWidth=.055*(1-k)+.009;c.strokeStyle=gold;c.stroke()
    c.lineWidth=.013;c.strokeStyle=light;c.stroke();c.restore()
  }
  if(p.clash>.65){
    c.save();c.translate(.055,-.54)
    c.globalAlpha*=clamp((p.clash-.65)/.35)
    for(let i=0;i<10;i++){
      const a=i*tau/10
      c.beginPath();c.moveTo(.042*Math.cos(a),.042*Math.sin(a))
      c.lineTo(.14*Math.cos(a),.14*Math.sin(a))
      c.strokeStyle=i%2?gold:light;c.lineWidth=.019;c.stroke()
    }
    c.restore()
  }
  if(t>.44&&t<.91){
    const roar=(t-.44)/.47
    c.save();c.translate(0,-.68);c.globalAlpha*=Math.sin(Math.PI*roar)
    for(const side of [0,Math.PI])for(let j=0;j<2;j++){
      c.beginPath();c.arc(0,0,.31+.28*roar+.095*j,side-.42,side+.42)
      c.lineWidth=.026-j*.01;c.strokeStyle=j?light:gold;c.stroke()
    }
    c.restore()
  }
  ring((t-.31)/.32,-.5,.12+Math.max(0,t-.31)*2.1,.67)
  const shock=clamp((t-1)/.61)
  ring(shock,0,.08+2.44*Math.sqrt(shock),.51)
  ring(shock-.09,0,.065+1.68*Math.sqrt(shock),.49)
  if(t>=1&&t<1.62){
    c.save();c.globalAlpha*=1-shock
    for(let i=0;i<16;i++){
      const a=i*tau/16,d=.22+shock*(i%2?.74:1)
      c.beginPath();c.moveTo(d*Math.cos(a),.54*d*Math.sin(a))
      c.lineTo(1.32*d*Math.cos(a),.66*d*Math.sin(a)-.16)
      c.lineWidth=.028;c.strokeStyle=i%2?gold:light;c.stroke()
    }
    c.restore()
  }
  if(t>=1&&t<2)for(const head of stunned){
    c.save();c.translate((head.x-foot.x)/z,(head.y-foot.y)/z)
    c.globalAlpha*=1-smooth((t-1.78)/.22)
    for(let j=0;j<3;j++){
      const a=j*tau/3+(t-1)*tau
      c.save();c.translate(.217*Math.cos(a),.056*Math.sin(a))
      c.rotate(-a*.5);c.beginPath()
      for(let i=0;i<10;i++){
        const d=i%2?.036:.089
        c.lineTo(d*Math.sin(i*tau/10),-d*Math.cos(i*tau/10))
      }
      c.closePath();c.lineWidth=.014;c.strokeStyle=ink;c.stroke();c.fillStyle=light;c.fill()
      c.restore()
    }
    c.restore()
  }
  c.restore()
}
