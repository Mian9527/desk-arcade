// 只使用本拍时间与当前骨架求值。暂停、倒带和倍速都不额外启动动画或定时器。
const TAU=2*Math.PI
const clamp=n=>Math.max(0,Math.min(1,n))
const ramp=(t,a,b)=>b<=a?Number(t>=b):clamp((t-a)/(b-a))

// 按球面坐标画接缝，滚动时黑色弧线也跟着转。
function leather(T){
  const w=256,h=128,data=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const lng=TAU*(i+.5)/w,lat=Math.PI*((j+.5)/h-.5)
    const x=Math.cos(lng)*Math.cos(lat),y=Math.sin(lat),z=Math.sin(lng)*Math.cos(lat)
    const seam=Math.min(Math.abs(x),Math.abs(y),Math.abs(Math.abs(z)-.53-.29*x*x))
    const n=(j*w+i)*4
    const f=clamp((seam-.032)*48)
    data[n]=41+210*f
    data[n+1]=21+91*f
    data[n+2]=25
    data[n+3]=255
  }
  const map=new T.DataTexture(data,w,h)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

export function createVfx(T,{scene,models,point}){
  const cells=Array.from({length:48},(_,p)=>point(p))
  const layers=[]
  const shape=new T.Object3D(),color=new T.Color()
  function batch(name,geometry,material,max){
    const mesh=new T.InstancedMesh(geometry,material,max)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.name=name
    mesh.count=0
    mesh.visible=false
    scene.add(mesh)
    layers.push(mesh)
    return (tint=0xffffff)=>{
      if(mesh.count>=max)return
      shape.updateMatrix()
      mesh.setMatrixAt(mesh.count,shape.matrix)
      mesh.setColorAt(mesh.count++,color.setHex(tint))
    }
  }
  const ball=batch('basketball',new T.SphereGeometry(1,24,18),
    new T.MeshStandardMaterial({map:leather(T),roughness:.61}),12)
  const origin=new T.Vector3(),goal=new T.Vector3()
  function aim(uid,pos,hand,out){
    const actor=models.get(uid)
    if(actor?.visible){
      if(hand&&actor.userData.muzzle)return actor.userData.muzzle.getWorldPosition(out)
      out.copy(actor.position)
    }else out.copy(cells[pos])
    out.y+=actor?.name==='actor-10'?.33:.55
    return out
  }
  function flight(a,e,t,hit,main){
    if(t<a.release||t>=hit)return
    const p=ramp(t,a.release,hit)
    aim(e.source,e.from,true,origin)
    aim(e.target,e.to,false,goal)
    shape.position.lerpVectors(origin,goal,p)
    shape.position.y+=4*p*(1-p)*(main?1.12:.49)
    shape.scale.setScalar(main?.171:.084)
    shape.rotation.set(p*TAU,.45,p*TAU*1.3)
    ball()
  }
  return {
    update({actions,focus,t,reduced}){
      for(const m of layers)m.count=0
      if(!reduced)for(const a of actions){
        const i=a.fx.findIndex(e=>e.type==='ball')
        if(i!==-1)flight(a,a.fx[i],t,a.at[i],a===focus)
      }
      for(const m of layers){
        m.visible=!!m.count
        if(!m.visible)continue
        m.instanceMatrix.needsUpdate=true
        m.instanceColor.needsUpdate=true
      }
    },
    dispose(){
      for(const m of layers){
        scene.remove(m)
        m.dispose()
        m.geometry.dispose()
        m.material.map?.dispose()
        m.material.dispose()
      }
      layers.length=0
    }
  }
}
