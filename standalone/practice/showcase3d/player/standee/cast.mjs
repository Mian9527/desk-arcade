import {poses} from './lens.mjs'

const tau=2*Math.PI
const lift=.10,apex=.45,release=.54,impact=.76,height=2.82
const progress=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
const smooth=p=>p*p*(3-2*p)

// 沟槽跟球一起转，高光跟镜头走。在棋盘的缩小视角中保留橙色球皮和亮边。
function shot(T,radius){
  const ball=new T.Mesh(new T.SphereGeometry(radius,48,32),new T.ShaderMaterial({
    vertexShader:`
      varying vec3 panel, eye;
      void main(){
        panel=normal;
        eye=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 panel, eye;
      void main(){
        vec2 p=abs(normalize(panel).xy);
        float d=min(min(p.x,p.y),abs(p.x-.43-.45*p.y*p.y));
        vec3 n=normalize(eye);
        float light=dot(n,normalize(vec3(-.43,.78,.51)));
        vec3 ink=vec3(.92,.27,.025);
        vec3 skin=mix(vec3(1.,.43,.025),vec3(1.,.88,.29),smoothstep(-.85,1.,light));
        vec3 gold=mix(ink,skin,smoothstep(.025,.064,d));
        gold+=vec3(.5,.5,.43)*pow(max(0.,light),20.);
        gold=mix(vec3(1.,.98,.68),gold,smoothstep(.12,.51,n.z));
        gl_FragColor=vec4(gold,1.);
      }
    `
  }))
  ball.name='basketball'
  return ball
}

// 把整条弹道烘在一片带状网格上，只调时间即可重建某一刻的余光。
function ribbon(T,flight,radius){
  const geometry=new T.PlaneGeometry(1,1,80,1)
  const {position,uv}=geometry.attributes
  const point=new T.Vector3()
  for(let i=0;i<position.count;i++){
    flight(point,uv.getX(i))
    position.setXYZ(i,point.x,point.y+(uv.getY(i)-.5)*4*radius,point.z)
  }
  const trail=new T.Mesh(geometry,new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    uniforms:{travel:{value:0}},
    vertexShader:`
      varying vec2 band;
      void main(){
        band=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float travel;
      varying vec2 band;
      void main(){
        float age=(travel-band.x)/.48;
        if(age<0.||age>1.)discard;
        float w=1.-age;
        float d=abs(2.*band.y-1.);
        float core=1.-smoothstep(.065*w,.29*w+.001,d);
        float fire=1.-smoothstep(.32*w,.46*w+.001,d);
        float line=1.-smoothstep(.013,.056,abs(d-(.5+.18*age)));
        float glow=1.-smoothstep(.25,1.,d);
        vec3 c=mix(vec3(1.,.4,.05),vec3(1.,.78,.18),fire);
        c=mix(c,vec3(1.,1.,.86),core+.27*line);
        gl_FragColor=vec4(c,min(1.,.6*fire+.68*core+.45*glow+.8*line)*w);
      }
    `
  }))
  trail.name='shot-trail'
  return trail
}

// 将光度写入覆盖率，两次发光共用这张贴图，四角不覆盖透明影棚。
function lightMap(T){
  const n=192,data=new Uint8Array(n*n*4)
  const fade=(v,a,b)=>1-smooth(progress(v,a,b))
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)*2/n-1,y=(Math.floor(i/n)+.5)*2/n-1
    const d=Math.hypot(x,y)
    if(d>.987)continue
    const haze=Math.exp(-4.9*d*d)*fade(d,.65,1)
    const ray=Math.exp(-Math.abs(y)*43-Math.abs(x)*2.8)*fade(d,.8,1)
    const glint=.85*fade(Math.abs(d-.435),.004,.046)+ray
    const strength=haze+glint
    if(strength<.002)continue
    data[4*i]=255
    data[4*i+1]=Math.round(255*(.58*haze+.94*glint)/strength)
    data[4*i+2]=Math.round(255*(.13*haze+.58*glint)/strength)
    data[4*i+3]=Math.round(255*Math.min(1,strength))
  }
  const map=new T.DataTexture(data,n,n)
  map.minFilter=map.magFilter=T.LinearFilter
  map.colorSpace=T.SRGBColorSpace
  map.needsUpdate=true
  return map
}

function glow(T,fx,name,radius,map){
  const mesh=new T.Sprite(new T.SpriteMaterial({
    map,transparent:true,toneMapped:false,depthWrite:false,blending:T.AdditiveBlending
  }))
  mesh.name=name
  mesh.renderOrder=30
  mesh.scale.setScalar(radius*2)
  fx.add(mesh)
  return (point,strength)=>{
    mesh.visible=strength>.001
    mesh.position.copy(point)
    mesh.material.opacity=strength
  }
}

function ring(T,scene,name,center,color,inner,span=1){
  const m=new T.Mesh(new T.RingGeometry(inner,1,80,1,0,tau*span),
    new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,toneMapped:false}))
  m.name=name
  m.rotation.x=-tau/4
  scene.add(m)
  return function draw(size,opacity,y=.04,yaw=0){
    m.visible=opacity>.001
    m.material.opacity=opacity
    m.position.copy(center)
    m.position.y+=y
    m.scale.setScalar(size)
    m.rotation.z=yaw
  }
}

export function createCast(T,{scene,token,from,to,unit}){
  const front=T.MathUtils.degToRad(poses.cast[0])
  const radius=.14*unit
  const ball=shot(T,radius)
  const origin=token.userData.ball.clone().applyAxisAngle(new T.Vector3(0,1,0),front).add(from)
  origin.y+=height
  const target=to.clone()
  target.y+=radius
  // 抛物线向板面前方偏出一小段，刚离手时不穿过实体板。
  const arc=new T.Vector3(Math.sin(front)*.65,.61,Math.cos(front)*.65).multiplyScalar(unit)
  function flight(v,p){
    return v.lerpVectors(origin,target,p).addScaledVector(arc,4*p*(1-p))
  }
  const fx=new T.Group()
  scene.add(fx)
  const trail=ribbon(T,flight,radius)
  fx.add(ball,trail)
  const map=lightMap(T)
  const imprint=glow(T,fx,'print-light',radius*3.05,map)
  const aura=glow(T,fx,'shot-light',radius*2.68,map)
  const launch=ring(T,fx,'launch-ring',from,0x8bfff8,.95)
  const whirl=ring(T,fx,'spin-ring',from,0x72faff,.951,.63)
  const glint=ring(T,fx,'spin-glint',from,0xffec91,.906,.31)
  const hit=ring(T,fx,'impact-ring',to,0xfff2a4,.923)
  const echo=ring(T,fx,'impact-echo',to,0xffcc49,.875)
  const flash=ring(T,fx,'impact-core',to,0xffffce,0)
  function reset(){
    fx.visible=false
    token.position.copy(from)
    token.rotation.set(0,0,0)
    token.scale.setScalar(1)
  }
  reset()
  function update(t,reduced=false){
    reset()
    if(t<=0)return '蓄力'
    if(t>=1)return '落位'
    fx.visible=true
    for(const part of fx.children)part.visible=false
    if(reduced){
      launch(unit*.48,t<release?.95:.35)
      hit(unit*.43,t<release?0:t<impact?.6:1)
      echo(unit*.34,t<impact?0:.9)
      return t<release?'蓄力':t<impact?'出手':'命中'
    }
    // 先拧紧，腾空后加速两圈，再逐渐刹住。位置只由时间决定，倒拖也能落在同一帧。
    const p=progress(t,lift,apex)
    const spin=smooth(p)+1.5*p*p*(1-p)*(1-p)
    const wind=-.27*smooth(progress(t,0,lift))
    token.rotation.y=wind*(1-spin)+(2*tau+front)*spin
    token.position.y+=height*p*(2-p)
    const charge=smooth(progress(t,0,lift))
    const light=charge*(1-smooth(progress(t,.94,1)))
    launch(unit*(.55-.115*charge+.055*p),light*(1-.53*p))
    const streak=smooth(progress(p,.03,.22))*(1-smooth(progress(t,.39,.49)))
    const y=Math.max(.05,token.position.y-from.y-.23)
    whirl(unit*.55,streak*.93,y,token.rotation.y)
    glint(unit*.48,streak,y+.14,token.rotation.y+4.2)
    const wave=progress(t,impact,.915)
    const size=unit*(.1+.55*wave*(2-wave))
    const energy=t<impact?0:1-smooth(wave)
    hit(size,energy)
    echo(size*.74,.85*energy,.045)
    flash(size*.69,energy*(1-smooth(progress(wave,0,.43))),.05)
    imprint(origin,smooth(progress(t,apex,release))*(1-smooth(progress(t,release,.69))))
    if(t<release)return t<lift?'蓄力':t<apex?'旋转升空':'锁定'
    const travel=(t-release)/(impact-release)
    trail.visible=travel<1.48
    trail.material.uniforms.travel.value=travel
    if(t<impact){
      ball.visible=true
      flight(ball.position,travel)
      aura(ball.position,1)
      ball.rotation.set(.28,front,-.4-tau*travel)
      return '出手'
    }
    const fall=progress(t,impact,.94)
    const rebound=progress(t,.94,1)
    token.position.y=from.y+height*(1-fall*fall)+.28*rebound*(1-rebound)
    token.rotation.y=front*(1-smooth(fall))
    return t<.85?'命中':'回落'
  }
  return {duration:3,update,reset}
}
