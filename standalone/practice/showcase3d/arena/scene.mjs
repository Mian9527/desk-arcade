import {loadPrints,deploy} from './pieces.mjs'
import {populateVenue} from './venue.mjs'

// 投影使用页面逻辑像素，与比分、体力条和大招提醒一致。
export function arenaView(T,score){
  const camera=new T.PerspectiveCamera(18,16/9,.2,70)
  const v=new T.Vector3()
  const point=p=>new T.Vector3(p%8-3.5,0,Math.floor(p/8)-2.5)
  camera.position.set(0,15.47,14.2)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  let width=0,height=0,last=0
  function slope(y,z){
    v.set(0,y,z).applyMatrix4(camera.matrixWorldInverse)
    return -v.y/v.z
  }
  // 日常镜头一次容纳第二排普通腾空，避免每次普技都来回推拉。
  const rest=slope(2.17,-1.75),near=-slope(-.25,3.28)
  const sideline=5.13/-v.set(0,1.5,.8).applyMatrix4(camera.matrixWorldInverse).z
  // 后排升空、复读跳斩和扣篮可能越过转播栏。在出手前缓慢拉远，
  // 一招结束再回到正常构图。只依赖当前时间，不对上一帧做插值。
  const cues=[]
  function setScore(next){
    cues.length=0
    const live=next?.match?.live
    for(const beat of next?.beats??[])for(const a of beat.actions){
      if(a.rise==null||a.type==='twist')continue
      const cells=[a.from]
      if(a.dunk||a.type==='duet')cells.push(a.to)
      for(const e of a.fx)if(e.type==='slash')cells.push(e.from)
      const back=Math.floor(Math.min(...cells)/8)-2.5
      const altitude=a.dunk?2.15:(a.jump??(a.moveId===37))?1.27:1.03
      const top=slope(altitude+1.14,back-.25)
      if(top<=rest)continue
      // 实战一拍内收放完毕。无需猜测下一次输入，也不会在两拍交界处突然变焦。
      cues.push(live?{begin:Math.max(0,a.rise-.94),hold:a.rise+.19,
        leave:a.returnAt,end:Math.min(next.duration,a.returnAt+1.23),top}:
        {begin:a.rise-.94,hold:a.rise+.19,leave:a.returnAt+.1,end:a.returnAt+1.23,top})
    }
  }
  setScore(score)
  function frame(models,ctx){
    let top=rest
    if(ctx&&!ctx.reduced)for(const cue of cues){
      if(ctx.time<cue.begin||ctx.time>cue.end)continue
      const ramp=Math.min(1,(ctx.time-cue.begin)/(cue.hold-cue.begin),
        (cue.end-ctx.time)/(cue.end-cue.leave))
      top=Math.max(top,rest+(cue.top-rest)*ramp*ramp*(3-2*ramp))
    }
    if(models)for(const token of models.values()){
      if(!token.visible||token.position.y<.04)continue
      const {y,z}=token.position,k=token.scale.y
      top=Math.max(top,slope(y+k*token.userData.height,z-.24*k))
    }
    if(top===last)return
    last=top
    // 上方留 12.55% 给转播，下方留 8.05% 给救场；窄景改以篮架和底角边灯为界。
    const focal=Math.min(.794*height/(top+near),.489*width/sideline)
    camera.fov=2*Math.atan(height/(2*focal))*180/Math.PI
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[9]=.045+(top-near)*focal/height
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  function resize(w,h){
    width=w
    height=h
    camera.aspect=w/h
    last=0
    frame()
  }
  function project(position){
    v.copy(position).project(camera)
    return {x:width*(1+v.x)/2,y:height*(1-v.y)/2,visible:Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<=1}
  }
  return {camera,point,project,resize,frame,setScore}
}

export function contactShadows(T,models,capacity=models.size){
  // 接触面随椭圆底座转动。主灯在左前，短投影保持在世界坐标右后方。
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec4 shadow;
      varying vec2 density;
      void main(){
        vec2 offset=(mat3(instanceMatrix)*position).xz;
        float halfWidth=max(length(instanceMatrix[0].xyz)*.5,.00001);
        shadow=vec4(2.*uv-1.,offset/halfWidth);
        density=instanceColor.rg;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 shadow;
      varying vec2 density;
      void main(){
        float d=length(shadow.xy);
        float contact=density.x*(1.-smoothstep(.461,.618,d));
        vec2 softOffset=(shadow.zw-vec2(.166,-.204))*vec2(1.,1.16);
        float soft=density.y*(1.-smoothstep(.245,.704,length(softOffset)));
        soft*=1.-smoothstep(.875,1.,d);
        gl_FragColor=vec4(.024,.035,.086,contact+(1.-contact)*soft);
      }`
  })
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,capacity)
  mesh.frustumCulled=false
  mesh.renderOrder=-18
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const m=new T.Matrix4(),tint=new T.Color(),size=new T.Vector3()
  mesh.setColorAt(0,tint)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  function update(){
    let i=0
    for(const model of models.values()){
      if(!model.visible)continue
      const {x,y,z}=model.position
      const lift=Math.max(0,y)
      const diameter=model.userData.radius*3.9*(1+.16*lift)*model.scale.x
      m.makeRotationY(model.rotation.y).scale(size.set(diameter,1,diameter*.73)).setPosition(x,.004,z)
      mesh.setMatrixAt(i,m)
      mesh.setColorAt(i,tint.setRGB(.83/(1+lift*15),.49/(1+lift*1.85),0))
      i++
    }
    mesh.count=i
    mesh.instanceMatrix.needsUpdate=true
    mesh.instanceColor.needsUpdate=true
  }
  return {mesh,update}
}

// 只登记本层创建的资源。特效层在初始化后挂入，不会被重复释放。
function resources(scene){
  const owned=new Set()
  scene.traverse(node=>{
    if(!node.isMesh)return
    if(node.isInstancedMesh)owned.add(node)
    owned.add(node.geometry)
    owned.add(node.material)
    if(node.material.map)owned.add(node.material.map)
  })
  return owned
}

export async function createArena(T,{canvas,match,score,baseURL,prints,venue}){
  const art=prints??await loadPrints(match,baseURL)
  const models=deploy(T,match,art)
  const view=arenaView(T,score),{camera,point,project}=view
  const scene=new T.Scene()
  scene.background=new T.Color(0x11112a)
  const key=new T.DirectionalLight(0xfff6de,1.35)
  key.position.set(-4,8,5)
  const rim=new T.DirectionalLight(0x9dc9ff,1.1)
  rim.position.set(3,4,-5)
  scene.add(key,rim,new T.HemisphereLight(0xf5f7ff,0x8472e3,1.5))
  const shade=contactShadows(T,models)
  scene.add(venue??populateVenue(T,match.spots),shade.mesh,...models.values())
  const owned=resources(scene)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.outputColorSpace=T.SRGBColorSpace
  let width=0,height=0
  function resize(w=canvas.clientWidth,h=canvas.clientHeight){
    if(!w||!h||w===width&&h===height)return
    width=w
    height=h
    const ratio=Math.min(globalThis.devicePixelRatio||1,2,Math.sqrt(3700000/(w*h)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(w,h,false)
    view.resize(w,h)
  }
  function render(ctx){
    view.frame(models,ctx)
    shade.update()
    renderer.render(scene,camera)
  }
  function dispose(){
    for(const resource of owned)resource.dispose()
    owned.clear()
    renderer.dispose()
  }
  resize()
  // 备战时将所有参赛者和援军的印刷图各上传一次。
  try{
    const programs=renderer.compileAsync?.(scene,camera)
    for(const item of owned)if(item.isTexture)renderer.initTexture?.(item)
    await programs
  }catch(error){
    dispose()
    throw error
  }
  return {scene,camera,renderer,models,point,project,resize,render,dispose}
}
