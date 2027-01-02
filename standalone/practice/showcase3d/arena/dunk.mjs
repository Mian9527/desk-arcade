import {dunkRim} from './motion.mjs'
import {halo} from './strokes.mjs'

const tau=Math.PI*2
const ramp=(s,a,b)=>Math.max(0,Math.min(1,(s-a)/(b-a)))
const ease=x=>x*x*(3-2*x)
const dunkRadius=.184

// 用球面本身的法向量画接缝，缩小到合拍的小球仍保留交叉黑纹。
export function basketball(T,radius=1,tier=1){
  return new T.Mesh(new T.SphereGeometry(radius,36,24),new T.ShaderMaterial({
    uniforms:{tier:{value:tier}},
    vertexShader:`
      varying vec3 local,eye;
      void main(){
        local=normal;
        eye=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float tier;
      varying vec3 local,eye;
      void main(){
        vec3 n=normalize(eye),q=normalize(local);
        vec2 p=abs(q.xy);
        float groove=min(min(p.x,p.y),abs(p.x-.48-.60*p.y*p.y));
        float aa=clamp(fwidth(groove)*.54,.006,.076);
        float light=dot(normalize(vec3(-.53,.78,.56)),n);
        vec3 skin=mix(vec3(.63,.13,.057),vec3(1.,.60,.092),smoothstep(-.72,.76,light));
        // 随球旋转的压纹和凹槽亮边。纹理小于两像素时淡出，避免远距离闪烁。
        float detail=1.-smoothstep(.033,.09,length(fwidth(q)));
        vec3 dots=sin(q*53.);
        skin+=detail*.082*dots.x*dots.y*dots.z;
        float lip=1.-smoothstep(.008,.021+aa,abs(groove-.067));
        skin+=vec3(.17,.095,.034)*lip;
        float hot=pow(max(0.,dot(n,normalize(vec3(-.28,.45,.85)))),30.);
        skin+=vec3(.49,.33,.21)*hot;
        vec3 liner=vec3(.145,.054,.072)+.09*max(0.,light);
        vec3 color=mix(liner,skin,smoothstep(.044-aa,.044+aa,groove));
        color+=vec3(.47,.38,.19)*(1.-smoothstep(.03,.4,n.z))*smoothstep(-.67,.16,light);
        if(tier>1.5){
          // 徽章保持朝向镜头，球缝与镶边随运球转动。
          vec2 uv=n.xy;
          if(tier<2.5){
            float x=uv.x-.54*uv.y;
            float d=max(abs(x+.105*sign(uv.y))-.19+.10*abs(uv.y),abs(uv.y)-.75);
            color=mix(color,vec3(.17,.04,.07),1.-smoothstep(.025,.08,d));
            color=mix(color,vec3(1.,.99,.93),1.-smoothstep(-.025,.025,d));
          }else{
            float stripe=abs(uv.y-.28*uv.x+.06*q.x);
            vec3 gold=vec3(1.,.77,.18)+.15*light;
            color=mix(color,gold,1.-smoothstep(.49,.56,stripe));
            color=mix(color,vec3(.14,.073,.15)+.065*light,1.-smoothstep(.39,.435,stripe));
            float a=atan(uv.x,uv.y);
            float r=mod(a+.62832,1.25664)-.62832;
            float d=length(uv)*cos(abs(r)-1.25664);
            color=mix(color,gold,1.-smoothstep(.15,.19,d));
          }
        }
        gl_FragColor=vec4(color,1.);
      }`
  }))
}

// 两股绳索从相邻的挂点相向编织，篮圈受力时整张网随之伸缩。
function weave(T){
  const strands=12,rows=4
  const net=new T.InstancedMesh(
    new T.CylinderGeometry(.0072,.0075,1,7,1,true),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        varying vec4 cordTint;
        void main(){
          vec4 p=instanceMatrix*vec4(position,1.);
          vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*vec3(normal.x,0.,normal.z));
          float light=smoothstep(-.4,.65,dot(n,vec3(-.52,.66,.54)));
          vec3 tint=mix(vec3(.50,.71,.85),vec3(1.,.99,.91),light);
          cordTint=vec4(tint,.96-.35*smoothstep(.105,.32,-p.y));
          gl_Position=projectionMatrix*modelViewMatrix*p;
        }`,
      fragmentShader:`
        varying vec4 cordTint;
        void main(){ gl_FragColor=cordTint; }`
    }),strands*2*rows)
  net.name='dunk-net'
  net.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const axis=new T.Vector3()
  const up=new T.Vector3(0,1,0),link=new T.Object3D()
  const radius=[.301,.257,.208,.177,.158]
  const clearance=dunkRadius+.03
  const knots=radius.map((_,row)=>Array.from({length:strands},(_,i)=>{
    const angle=(i+row*.5)*tau/strands
    return {x:Math.cos(angle),z:Math.sin(angle),point:new T.Vector3()}
  }))
  // 篮框倾斜时，球心在网内向前偏移。按各层切到的球面撑开网眼，
  // 留出绳粗和弦距。只在球穿网的几帧更新同一批网绳。
  let previous=-1
  function fit(since,drop,tilt,depth){
    const age=since<.13?since:0
    if(previous===age)return
    previous=age
    const y=drop*Math.cos(tilt)+depth*Math.sin(tilt)
    const zBall=depth*Math.cos(tilt)-drop*Math.sin(tilt)
    for(let j=0;j<=rows;j++){
      let r=radius[j],z=-j*.018
      if(j&&age){
        const d=Math.abs(y+j*.077*net.scale.y)
        const follow=ease(ramp(-y,0,.13))*(1-ease(ramp(d,.075,.24)))
        z+=(zBall-z)*follow
        if(d<clearance)r=Math.max(r,Math.sqrt(clearance*clearance-d*d)+Math.abs(zBall-z))
      }
      for(const knot of knots[j])knot.point.set(r*knot.x,-j*.077,r*knot.z+z)
    }
    let n=0
    for(let j=0;j<rows;j++)for(let i=0;i<strands;i++){
      const start=knots[j][i].point
      for(let k=0;k<2;k++){
        const end=knots[j+1][(i+k+strands-1)%strands].point
        link.position.lerpVectors(start,end,.5)
        axis.subVectors(end,start)
        const strand=1-j*.111
        link.scale.set(strand,axis.length()+.004,strand)
        link.quaternion.setFromUnitVectors(up,axis.normalize())
        link.updateMatrix()
        net.setMatrixAt(n++,link.matrix)
      }
    }
    net.instanceMatrix.needsUpdate=true
  }
  fit(0,0,0,0)
  return {net,fit}
}

function backboard(T){
  const geometry=new T.PlaneGeometry(.89,.51)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 q;
      void main(){
        q=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 q;
      void main(){
        vec2 p=q*vec2(.89,.51);
        vec2 d=abs(p)-vec2(.389,.199);
        float frame=length(max(d,0.))+min(max(d.x,d.y),0.)-.049;
        float aa=max(.004,.52*fwidth(frame));
        float ink=1.-smoothstep(.011-aa,.011+aa,abs(frame+.012));
        vec2 goal=abs(p+vec2(0.,.031))-vec2(.173,.120);
        float marker=1.-smoothstep(.01-aa,.01+aa,abs(max(goal.x,goal.y)));
        float paper=max(ink,marker);
        float glint=1.-smoothstep(.007,.093,abs(p.x-.53*p.y+.267));
        vec3 glass=vec3(.12,.36,.63)+vec3(.5,.41,.29)*glint;
        float opacity=(.23+.28*glint+.69*paper)*(1.-smoothstep(-aa,aa,frame));
        gl_FragColor=vec4(mix(glass,vec3(.9,.96,1.),paper),min(.97,opacity));
      }`
  })
  const glass=new T.Mesh(geometry,material)
  glass.position.set(0,.146,-.382)
  return glass
}

export function createDunk(T,arena,root){
  const rig=new T.Group(),hoop=new T.Group(),clamp=new T.Group()
  const rim=new T.Mesh(new T.TorusGeometry(.307,.032,16,64),
    new T.MeshStandardMaterial({color:0xff5b13,emissive:0x461102,roughness:.29,metalness:.24}))
  rim.name='dunk-rim'
  rim.rotation.x=-Math.PI/2
  const brace=new T.Mesh(new T.BoxGeometry(.19,.061,.108),rim.material)
  brace.position.z=-.337
  const hinge=brace.geometry.parameters.depth/2-brace.position.z
  const {net,fit}=weave(T)
  const ball=basketball(T)
  const glow=halo(T,rig)
  ball.name='dunk-ball'
  clamp.add(net,rim,brace)
  hoop.add(clamp,backboard(T))
  rig.add(hoop,ball)
  root.add(rig)
  rig.visible=false
  const rims=new WeakMap()
  return function update(ctx,a=ctx.focus){
    const t=ctx.time
    rig.visible=!!a?.dunk&&!ctx.reduced
    if(!rig.visible)return
    if(!rims.has(a))rims.set(a,dunkRim(arena,a))
    const center=rims.get(a)
    hoop.position.copy(center)
    const appear=ease(ramp(t,a.start+.10,a.rise+.08))
    const close=ease(ramp(t,a.returnAt+.02,a.finish-.066))
    hoop.scale.setScalar(appear*(1-close))
    hoop.visible=hoop.scale.x>.0001
    const since=Math.max(t-a.impact,0)
    // 弯曲中心在篮板的铰点。压筐时前沿下沉，后端始终贴住篮板。
    const tilt=.345*Math.sin(since*24)*Math.exp(-since*9)
    clamp.rotation.x=tilt
    clamp.position.set(0,-hinge*Math.sin(tilt),hinge*(Math.cos(tilt)-1))
    net.scale.y=1+.35*Math.sin(tau*ramp(since,0,.32))*Math.exp(-since*5)
    const model=arena.models.get(a.uid)
    ball.material.uniforms.tier.value=model.userData.printTier??1
    ball.userData.owner=a.uid
    const fall=ramp(since,0,.195)
    if(t<=a.impact){
      model.localToWorld(ball.position.fromArray(model.userData.ball))
    }else{
      ball.position.copy(center)
      ball.position.y-=1.375*fall*(.80+.20*fall)
      // 完全脱网后让球走到目标立牌前面。
      if(model.userData.slamPose)ball.position.z+=.17*ease(ramp(since,.087,.143))
    }
    fit(since,ball.position.y-center.y-clamp.position.y,tilt,-clamp.position.z)
    ball.visible=fall<1
    const gripScale=model.userData.animatedTrainee?.76+.24*ease(ramp(t,a.release,a.impact)):1
    const radius=gripScale*(dunkRadius-.022*(1-ease(ramp(t,a.peak-.16,a.release))))
    ball.scale.setScalar(radius*(1-ease(ramp(fall,.68,1))))
    ball.rotation.set(-.36+.55*fall,.23,-.25+tau*(ramp(t,a.rise,a.peak)-fall*.46))
    glow(ball.position,gripScale*gripScale*(.39+.38*ease(ramp(t,a.start,a.rise)))*(1-fall))
    return clamp
  }
}
