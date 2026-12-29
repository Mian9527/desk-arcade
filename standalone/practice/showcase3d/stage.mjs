import * as T from './three.js'
import {createCamera} from './camera.mjs'
import {stadium} from './stadium.mjs'

export function createStage(canvas,spots,redraw){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene()
  scene.fog=new T.Fog(0x16112e,17.5,27)
  scene.background=new T.Color(0x17112f)
  const lens=createCamera(canvas,redraw)
  const camera=lens.camera
  scene.add(new T.HemisphereLight(0xfff9fb,0xa287ef,2.05))
  const key=new T.DirectionalLight(0xffedcf,2.35)
  key.position.set(-4,8,5)
  key.castShadow=true
  key.shadow.mapSize.set(1536,1536)
  Object.assign(key.shadow.camera,{left:-6,right:6,top:5.7,bottom:-5.7,near:.6,far:23})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.014
  key.shadow.bias=-.0003
  key.shadow.radius=2
  scene.add(key)
  const rim=new T.DirectionalLight(0x9aefff,1.13)
  rim.position.set(3,5,-4)
  scene.add(rim)
  const arena=stadium(scene,spots)

  const contact=new T.InstancedMesh(
    new T.PlaneGeometry(1,1).rotateX(-Math.PI*.5),
    new T.MeshBasicMaterial({map:arena.blur,color:0x1b1036,transparent:true,opacity:.71,depthWrite:false}),48)
  contact.frustumCulled=false
  contact.instanceMatrix.setUsage(T.DynamicDrawUsage)
  contact.renderOrder=-1
  scene.add(contact)
  const matrix=new T.Matrix4()
  const vec=new T.Vector3()
  const screenUp=new T.Vector3()
  let width,height
  function resize(){
    width=canvas.clientWidth
    height=canvas.clientHeight
    if(!width||!height)return
    const density=Math.min(window.devicePixelRatio||1,2,Math.sqrt(3_700_000/(width*height)))
    renderer.setPixelRatio(density)
    renderer.setSize(width,height,false)
    lens.frame(width,height)
    redraw()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function project(v){
    vec.copy(v).project(camera)
    return {x:(1+vec.x)*width*.5,y:(1-vec.y)*height*.5,visible:vec.z>=-1&&vec.z<=1}
  }
  function draw(ctx,models){
    let count=0
    const left=[0,0]
    for(const [uid,model] of models){
      if(!model.visible)continue
      const {x,y,z}=model.position
      const scale=model.userData.radius*model.scale.x/(1+Math.max(0,y))
      matrix.makeScale(scale,1,scale*.93).setPosition(x,.009,z)
      contact.setMatrixAt(count++,matrix)
      const unit=ctx.frame.after.units.find(u=>u.uid===uid)
      const death=ctx.timeline?.deaths.get(uid)
      if(unit&&!unit.summon&&(death==null||ctx.t<death))left[unit.side]++
    }
    contact.count=count
    contact.instanceMatrix.needsUpdate=true
    arena.update(ctx.frame.beat,...left)
    renderer.render(scene,camera)
  }
  function head(model){
    if(!model?.visible)return {x:0,y:0,visible:false}
    const {neck,offset}=model.userData
    screenUp.setFromMatrixColumn(camera.matrixWorld,1)
    vec.setFromMatrixPosition(neck.matrixWorld)
    vec.addScaledVector(screenUp,offset*model.scale.x)
    return project(vec)
  }
  return {scene,camera,draw,head,project,lens,renderer,resize}
}
