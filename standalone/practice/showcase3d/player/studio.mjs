// 大灯箱会同时出现在球面、鞋底与发丝的高光中。
function softBoxes(T,renderer){
  const room=new T.Scene()
  room.background=new T.Color(0x413960)
  const panel=new T.PlaneGeometry(1,1)
  const materials=[]
  for(const [x,y,z,w,h,tint,power] of [
    [-3.5,4.8,3.6,4.6,4.2,0xffefcd,3.3],[3.7,1.5,2.5,1.9,4.8,0xd1dfff,2.1],
    [1,6,-1.6,5.1,2.5,0xe5e6ff,2.7],[1.8,2.9,-4,4.6,3.2,0xd8b8ff,2.8],
    [-1,-4,1,4.9,3,0xffe7db,.8]
  ]){
    const mat=new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(power)})
    materials.push(mat)
    const box=new T.Mesh(panel,mat)
    box.scale.set(w,h,1)
    box.position.set(x,y,z)
    box.lookAt(0,0,0)
    room.add(box)
  }
  const pmrem=new T.PMREMGenerator(renderer)
  const map=pmrem.fromScene(room,.038,.05,40)
  pmrem.dispose()
  panel.dispose()
  for(const m of materials)m.dispose()
  return map.texture
}

// 从模型鞋底向上烘焙高度遮蔽，再进行横纵两次柔化。两代造型各用自己的实际轮廓。
export function soleShadow(T,renderer,figure){
  const scan=new T.Scene()
  const near=new T.OrthographicCamera(-1.6,1.6,1.6,-1.6,.01,.91)
  near.position.set(0,-.07,0)
  near.up.set(0,0,1)
  near.lookAt(0,0,0)
  const height=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying float altitude;
      void main(){
        vec4 p = modelMatrix * vec4(position,1.);
        altitude = p.y;
        gl_Position = projectionMatrix * viewMatrix * p;
      }
    `,
    fragmentShader:`
      varying float altitude;
      void main(){gl_FragColor=vec4(vec3(exp(-7.3 * max(altitude,0.))),1.);}
    `
  })
  scan.overrideMaterial=height
  scan.add(figure)
  const width=512
  const a=new T.WebGLRenderTarget(width,width)
  const b=new T.WebGLRenderTarget(width,width,{depthBuffer:false})
  const original=renderer.getRenderTarget()
  renderer.setRenderTarget(a)
  renderer.render(scan,near)
  scan.remove(figure)
  scan.overrideMaterial=null
  const shader=new T.ShaderMaterial({
    uniforms:{source:{value:a.texture},stepUV:{value:new T.Vector2(1/width,0)}},
    vertexShader:`
      varying vec2 p;
      void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 p;
      uniform sampler2D source;
      uniform vec2 stepUV;
      void main(){
        float amount=0.;
        float sum=0.;
        for(int i=-15;i<=15;i++){
          float d = float(i);
          float weight=exp(-.025*d*d);
          amount+=texture2D(source,p+d*stepUV).r*weight;
          sum+=weight;
        }
        gl_FragColor=vec4(vec3(amount/sum),1.);
      }
    `
  })
  const cover=new T.PlaneGeometry(2,2)
  scan.add(new T.Mesh(cover,shader))
  renderer.setRenderTarget(b)
  renderer.render(scan,near)
  shader.uniforms.source.value=b.texture
  shader.uniforms.stepUV.value.set(0,1/width)
  renderer.setRenderTarget(a)
  renderer.render(scan,near)
  renderer.setRenderTarget(original)
  cover.dispose()
  height.dispose()
  shader.dispose()
  b.dispose()
  return a.texture
}

export function photoStudio(T,renderer,scene){
  scene.environment=softBoxes(T,renderer)
  scene.add(new T.HemisphereLight(0xfffafa,0xb499dd,1.3))
  const key=new T.DirectionalLight(0xfff1de,1.65)
  key.position.set(-3.7,6.7,4.6)
  key.castShadow=true
  key.target.position.y=1.34
  key.shadow.mapSize.set(1536,1536)
  key.shadow.bias=-.0002
  key.shadow.normalBias=.008
  Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:.1,far:18})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.radius=23
  key.shadow.blurSamples=16
  scene.add(key,key.target)
  const rim=new T.DirectionalLight(0xcfdfff,1.54)
  rim.position.set(3.1,4.35,-3.9)
  scene.add(rim)
  const fill=new T.DirectionalLight(0xe2d5ff,.46)
  fill.position.set(1.2,1.7,3.3)
  scene.add(fill)

  const platform=new T.Group()
  scene.add(platform)
  function disk(r1,r2,high,y,color,metalness=.08){
    const mesh=new T.Mesh(new T.CylinderGeometry(r1,r2,high,144),
      new T.MeshStandardMaterial({color,metalness,roughness:.55}))
    mesh.position.y=y
    platform.add(mesh)
    return mesh
  }
  disk(1.49,1.514,.034,-.017,0xa194c1)
  disk(1.514,1.514,.047,-.0575,0x8278aa)
  disk(1.514,1.514,.018,-.09,0xffc05f,.34)
  disk(1.514,1.484,.104,-.151,0x392953,.22)
  disk(1.43,1.42,.025,-.212,0x211933)
  const shade=new T.Mesh(new T.PlaneGeometry(3.2,3.2),
    new T.MeshBasicMaterial({transparent:true,color:0x170e29,opacity:.7,depthWrite:false,side:T.DoubleSide}))
  shade.position.y=.002
  shade.rotation.x=Math.PI*.5
  scene.add(shade)

  const penumbra=new T.Mesh(new T.PlaneGeometry(6.4,6.4),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{strength:{value:1}},
    vertexShader:`
      varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 p;
      uniform float strength;
      void main(){
        float d = length(p-.5);
        float shade = .65*(1.-smoothstep(.185,.36,d))+.22*(1.-smoothstep(.17,.49,d));
        gl_FragColor=vec4(.065,.043,.13,shade*strength);
      }
    `
  }))
  penumbra.rotation.x=-Math.PI*.5
  penumbra.position.y=-.227
  platform.add(penumbra)
  const ambient=penumbra.clone()
  ambient.scale.set(.46,.325,1)
  ambient.position.set(.06,.001,-.088)
  ambient.material=penumbra.material.clone()
  ambient.material.uniforms.strength.value=.21
  ambient.renderOrder=-1
  platform.add(ambient)
  return {shade:shade.material,platform}
}
