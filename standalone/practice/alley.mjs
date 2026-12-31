// 「鹅来运转」使用练习生自己的球。轨迹和手势按同一拍的时间抽样，倒放不依赖前一帧。
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>{const p=clamp(x);return p*p*(3-2*p)}
const between=(t,a,b)=>smooth((t-a)/(b-a))
const lerp=(a,b,p)=>a+(b-a)*p
const tau=Math.PI*2

// 每帧按命中时刻取样，普攻和合拍复用裁好的两翼。
export function elbowPose(q,r,dir){
  const load=between(q,0,.4)*(1-between(q,.42,.82))
  const tuck=between(q,.02,.48)*(1-between(r,.15,.92))
  const drive=between(q,.45,1)*(1-between(r,.06,.8))
  return {dir,load,tuck,drive,lean:.17*drive-.09*load}
}

export function wingPaths(){
  return [
    new Path2D('M119 195 Q89 216 74 214 L8 239 L15 315 L65 337 Q105 342 120 304 L111 275 L96 269 Q146 251 119 195Z'),
    new Path2D('M241 198 Q276 219 293 213 L349 236 L348 327 L284 336 Q244 333 239 307 L249 275 L265 268 Q224 254 241 198Z')
  ]
}

export function elbowPainter(c,image){
  // 原画护腕和拳头连在一起，转动前臂时保留腕带和完整指节。
  const fist=new Path2D('M262 271 Q281 247 312 263 Q336 287 309 315 L298 321 Q277 338 262 324 Q251 323 248 311 Q230 297 248 280Z')
  const cut=new Path2D('M119 194 Q132 240 112 254 L94 269 Q131 295 112 311 L96 325 L66 332 L46 317 H8 V188Z M242 194 Q228 243 247 254 L266 269 Q230 291 245 307 L265 326 L294 331 L317 314 H352 V189Z')
  return ({dir,tuck,drive})=>{
    c.setTransform(1,0,0,1,124,84)
    c.clearRect(-124,-84,600,600)
    c.drawImage(image,0,0,352,432)
    if(tuck<.015)return
    c.globalCompositeOperation='destination-out'
    c.fill(cut)
    c.globalCompositeOperation='source-over'
    c.lineJoin=c.lineCap='round'
    for(const s of [-1,1]){
      const lead=s===dir
      c.save()
      if(s<0){c.translate(360,0);c.scale(-1,1)}
      // 补齐原画拳头遮住的膝盖、短裤和袖口。
      c.globalCompositeOperation='destination-over'
      for(const [fill,d] of [
        ['#b50f24','M238 250 Q275 261 293 304 Q269 299 244 328 L225 305Z'],
        ['#fff1e1','M238 335 Q269 298 303 308 L305 321 Q270 316 242 350Z'],
        ['#fce7d8','M242 339 Q267 304 292 320 L295 347 L253 356Z']
      ]){
        const patch=new Path2D(d)
        c.lineWidth=4;c.strokeStyle='#200e19';c.stroke(patch);c.fillStyle=fill;c.fill(patch)
      }
      c.globalCompositeOperation='source-over'
      const push=lead?drive:0
      const x=301+47*push-9*tuck,y=270-23*tuck-13*push
      const angle=.63*tuck+.33*push
      const wristX=x-21*push,wristY=y-24*push
      c.beginPath();c.moveTo(246,223)
      c.quadraticCurveTo(274,220+16*(1-push),x,y)
      c.lineTo(wristX,wristY)
      for(const [width,color] of [[52,'#1c0e17'],[45,'#eccbbb'],[37,'#fff4e9']]){
        c.strokeStyle=color;c.lineWidth=width;c.stroke()
      }
      c.translate(wristX,wristY)
      c.rotate(angle)
      c.translate(-302,-273)
      c.clip(fist)
      c.drawImage(image,0,0,352,432)
      c.restore()
    }
  }
}

// 把原画两翼从肩部裁下，保留红色护腕和拳头。
export function gooseWings(T,model,image,assets){
  if(!image||image.data||!image.naturalWidth)return ()=>{}
  const original=model.getObjectByName('uv-print'),rim=model.getObjectByName('acrylic-cut')
  const canvas=document.createElement('canvas')
  canvas.width=600;canvas.height=600
  const c=canvas.getContext('2d')
  const paths=wingPaths(),elbow=elbowPainter(c,image)
  const copy=()=>c.drawImage(image,0,0,352,432)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter
  const geo=new T.PlaneGeometry(1.32*model.userData.height,1.32*model.userData.height)
  const mat=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.1,toneMapped:false,side:T.DoubleSide})
  const sheet=new T.Mesh(geo,mat)
  sheet.name='goose-pass'
  sheet.position.set(0,.52*model.userData.height,-.08)
  sheet.rotation.x=-.17
  sheet.visible=false
  model.add(sheet)
  for(const item of [geo,mat,map])assets.add(item)
  return (t,pose,pecking=false)=>{
    sheet.visible=!!pose||t>0&&t<.54
    original.visible=rim.visible=!sheet.visible&&!pecking
    if(!sheet.visible)return
    // 横顶时肘尖朝向前景，避免被对方立牌的印刷层盖住。
    sheet.position.z=-.08+(pose?.drive||0)*.215
    sheet.position.y=(.52+.15*(pose?.drive||0))*model.userData.height
    if(pose){
      elbow(pose)
      map.needsUpdate=true
      return
    }
    const fold=between(t,0,.145)*(1-between(t,.31,.54))
    const up=between(t,.155,.292)*(1-between(t,.30,.54))
    c.setTransform(1,0,0,1,124,84)
    c.clearRect(-124,-84,600,600)
    copy()
    c.globalCompositeOperation='destination-out'
    for(const path of paths)c.fill(path)
    c.globalCompositeOperation='source-over'
    for(const [i,path] of paths.entries()){
      const s=i?1:-1,x=i?247:114
      c.save()
      const sweep=Math.sin(Math.PI*up)
      c.translate(x-s*(18*sweep+9*up),224+26*up)
      c.scale(1-.54*sweep,1)
      c.rotate(s*(.37*fold-3.12*up))
      c.translate(-x,-224)
      c.clip(path);copy()
      c.restore()
    }
    map.needsUpdate=true
  }
}

export function passBall(T,mesh,model,goose,center,t){
  const h=model.userData.height
  const ball=mesh.position.fromArray(center).multiplyScalar(h)
  if(t>=.535||!goose)return
  const up=between(t,.155,.292)
  const from=goose.localToWorld(new T.Vector3(0,goose.userData.height*(.425+.355*up),.155))
  if(t<.143){
    const u=clamp(t/.143)
    ball.fromArray(model.userData.ball)
    model.localToWorld(ball)
    ball.lerp(from,u)
    ball.y+=.22*4*u*(1-u)
  }else if(t<.283){
    ball.copy(from)
  }else{
    const u=clamp((t-.283)/.252)
    model.localToWorld(ball)
    ball.lerpVectors(from,ball,u)
    ball.y+=.64*4*u*(1-u)
    ball.x+=Math.sign(center[0])*.79*4*u*(1-u)
  }
  model.worldToLocal(ball)
}

// 星星绕额头旋转，两次撞击都由真实命中时刻触发。
export function alleyStars(c,p,z,t,stun){
  if(!p||t<0||t>.41)return
  c.save()
  c.translate(p.x,p.y)
  c.scale(z,z)
  c.globalAlpha*=1-between(t,.315,.41)
  c.lineJoin='round'
  for(const age of [t,t-.115]){
    if(age<0||age>.14)continue
    const u=age/.14
    c.save()
    c.globalAlpha*=.65*(1-u)
    c.scale(.68,.68)
    c.strokeStyle='#fff589';c.lineWidth=.052
    c.beginPath();c.arc(0,.16,.15+.41*u,0,tau);c.stroke()
    for(let k=0;k<9;k++){
      c.rotate(tau/9)
      c.fillStyle=k%2?'#ff8e22':'#fff599'
      c.beginPath();c.moveTo(.25,0);c.lineTo(.48,-.058);c.lineTo(.75+.22*u,0);c.lineTo(.48,.058);c.fill()
    }
    c.restore()
  }
  if(!stun||t<.115){c.restore();return}
  c.strokeStyle='#fff8bc';c.lineWidth=.019
  c.beginPath();c.ellipse(0,-.04,.405,.112,-.16,0,tau);c.stroke()
  for(let k=0;k<3;k++){
    const a=t*13+k*tau/3
    c.save()
    c.translate(Math.cos(a)*.405,-.04+.112*Math.sin(a)-.065*Math.cos(a))
    c.rotate(a*.65)
    c.beginPath()
    for(let j=0;j<10;j++){
      const r=j%2?.055:.132
      c.lineTo(r*Math.cos(j*tau/10),r*Math.sin(j*tau/10))
    }
    c.closePath();c.strokeStyle='#70290d';c.lineWidth=.028;c.stroke()
    c.fillStyle='#ffe333';c.fill();c.restore()
  }
  c.restore()
}
