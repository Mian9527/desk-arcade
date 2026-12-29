export const tau=Math.PI*2
export const band=side=>side?0xff6343:0x39e8ff
export const clamp=x=>Math.max(0,Math.min(1,x))
export const ramp=(x,lo,hi)=>clamp((x-lo)/(hi-lo))
export const pulse=u=>Math.sin(Math.PI*clamp(u))

// 同一深度层的弧线、轨迹与粒子合成一次提交。回看只改现有缓冲区中的有效段。
export function strokes(T,root,name,capacity,order){
  const geometry=new T.BufferGeometry(),colors=new Map()
  const buf=(n,size)=>new T.BufferAttribute(n,size).setUsage(T.DynamicDrawUsage)
  const positions=buf(new Float32Array(capacity*6),3)
  const ink=buf(new Float32Array(capacity*8),4)
  const index=buf(new Uint16Array(capacity*6),1)
  geometry.setAttribute('position',positions)
  geometry.setAttribute('color',ink)
  geometry.setIndex(index)
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
    toneMapped:false,forceSinglePass:true
  }))
  mesh.name=name
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=order
  root.add(mesh)
  let n=0,count=0
  function begin(){n=count=0}
  function step(first,x,y,z,dx,dy,dz,tint,alpha){
    if(n>=positions.count)return
    if(!colors.has(tint))colors.set(tint,new T.Color(tint))
    const c=colors.get(tint)
    positions.setXYZ(n,x-dx,y-dy,z-dz)
    positions.setXYZ(n+1,x+dx,y+dy,z+dz)
    ink.setXYZW(n,c.r,c.g,c.b,alpha)
    ink.setXYZW(n+1,c.r,c.g,c.b,alpha)
    if(!first){
      index.array[count++]=n-2
      index.array[count++]=n-1
      index.array[count++]=n
      index.array[count++]=n
      index.array[count++]=n-1
      index.array[count++]=n+1
    }
    n+=2
  }
  function ring(p,y,size,width,color,alpha,phase=0,arc=tau){
    if(alpha<=.001||size<=0)return
    const pieces=Math.ceil(arc*8)
    for(let i=0;i<=pieces;i++){
      const a=phase+i*arc/pieces
      const x=Math.cos(a),z=Math.sin(a)
      step(i===0,p.x+size*x,y,p.z+size*z,width*x,0,width*z,color,alpha)
    }
  }
  // 火花是朝镜头展开的纺锤形细片，不在强光处堆叠方形贴图。
  function ray(p,x,y,z,width,tint,alpha){
    const sy=.68*y-.73*z
    const w=width/(Math.hypot(sy,x)||1)
    step(true,p.x,p.y,p.z,0,0,0,tint,0)
    step(false,p.x+x*.38,p.y+y*.38,p.z+z*.38,-sy*w,.68*x*w,-.73*x*w,tint,alpha)
    step(false,p.x+x,p.y+y,p.z+z,0,0,0,tint,alpha*.42)
  }
  function upload(buffer,length){
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0,length)
    buffer.needsUpdate=true
  }
  function end(){
    geometry.setDrawRange(0,count)
    mesh.visible=count>0
    if(!count)return
    upload(positions,n*3)
    upload(ink,n*4)
    upload(index,count)
  }
  return {begin,step,ring,ray,end}
}

// 深度测试保留球的深色球缝，径向亮度同步控制透明度。
export function halo(T,root){
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{power:{value:0}},
    vertexShader:`
      varying vec2 q;
      void main(){
        q=uv*2.-1.;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      uniform float power;
      varying vec2 q;
      void main(){
        float r=length(q);
        if(r>=1.)discard;
        float shine=exp(-abs(q.y)*43.-abs(q.x)*2.);
        float ring=1.-smoothstep(.005,.052,abs(r-.50));
        float strength=(exp(-4.5*r*r)+.48*ring+.75*shine)*(1.-smoothstep(.64,1.,r));
        gl_FragColor=vec4(1.,.65+.27*ring,.14+.32*ring,min(1.,strength*power));
      }`
  }))
  mesh.name='ball-aura'
  mesh.renderOrder=8
  mesh.visible=false
  root.add(mesh)
  return (position,power)=>{
    mesh.position.copy(position)
    mesh.scale.setScalar(.88)
    mesh.material.uniforms.power.value=power
    mesh.visible=power>.001
  }
}
