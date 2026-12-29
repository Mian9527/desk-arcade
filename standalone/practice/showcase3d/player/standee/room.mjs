// 首图提交后的下一帧只上传棋盘画布、编译材质。切换视角无需等待。
export function warmCourtAfterPaint(renderer,scene,camera,court,schedule=requestAnimationFrame){
  schedule(()=>{
    if(court.visible)return
    const ready=renderer.compileAsync(court,camera,scene)
    court.traverse(node=>{
      const map=node.material?.map
      if(map)renderer.initTexture(map)
    })
    return ready
  })
}

// 在透明板上保留长条反射，画稿本身不参与二次曝光。
function lights(T,renderer){
  const room=new T.Scene()
  room.background=new T.Color(0x303455)
  const panel=new T.PlaneGeometry()
  for(const [x,y,z,w,h,tint,power] of [
    [-4.6,1.8,1.5,1.3,7,0xa4eaff,4.5],[3.6,2.8,2.4,1.9,5,0xffd59a,3.5],
    [-1,5,-1.4,6.2,2.1,0xd0e7ff,4.4],[3.1,2.1,-3.5,1.2,6.1,0xccb3ff,3.5],
    [0,-4,1.2,5.7,1.5,0xffefe3,1.25]
  ]){
    const material=new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(power)})
    const box=new T.Mesh(panel,material)
    box.position.set(x,y,z)
    box.scale.set(w,h,1)
    box.lookAt(0,0,0)
    room.add(box)
  }
  const pmrem=new T.PMREMGenerator(renderer)
  const map=pmrem.fromScene(room,.034,.05,40)
  pmrem.dispose()
  panel.dispose()
  for(const p of room.children)p.material.dispose()
  return map.texture
}

function contact(T){
  const m=new T.Mesh(new T.PlaneGeometry(5.5,4.3),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{strength:{value:1}},
    vertexShader:`
      varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 v;
      uniform float strength;
      void main(){
        vec2 coord=2.*(v-.5);
        float d=length(coord);
        float f=length(coord+vec2(.012,-.054));
        float dark=.44*(1.-smoothstep(.37,.44,d))+.55*(1.-smoothstep(.25,.63,f))+.26*(1.-smoothstep(.22,.98,f));
        float blue=.73*exp(-pow(abs(d-.47)*13.,2.))*max(0.,-.2-coord.x);
        gl_FragColor=vec4(.039+blue,.045+2.1*blue,.111+2.9*blue,min(.84,dark)*strength);
      }
    `
  }))
  m.rotation.x=-Math.PI*.5
  m.renderOrder=-300
  return m
}

// 通过同一台相机渲染实际立牌的镜像，只保留掠过底座下方的虚焦反光。
function reflection(T,scene,token){
  const rt=new T.WebGLRenderTarget(2,2)
  const reflected=new T.Scene()
  reflected.environment=scene.environment
  for(const child of scene.children)if(child.isLight)reflected.add(child.clone())
  const mirror=new T.Group()
  mirror.scale.y=-1
  mirror.add(token.clone(true))
  reflected.add(mirror)
  const uniforms={source:{value:rt.texture},level:{value:.2},stepSize:{value:new T.Vector2()}}
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}
    `,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D source;
      uniform float level;
      uniform vec2 stepSize;
      void main(){
        float d=level-v.y;
        float f=(1.-smoothstep(.002,.137,d))*smoothstep(-.022,.008,d);
        if(f<.01) discard;
        vec4 c=vec4(0.);
        for(int i=-4;i<=4;i++){
          vec2 offset=vec2(sin(float(i)*2.481),float(i))*stepSize*(1.+max(d,0.)*64.);
          c+=texture2D(source,v+offset)/9.;
        }
        gl_FragColor=vec4(c.rgb/max(.001,c.a),c.a*.22*f);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }))
  plane.frustumCulled=false
  plane.renderOrder=-400
  scene.add(plane)
  const origin=new T.Vector3()
  return function draw(renderer,camera,visible){
    plane.visible=visible
    if(!visible)return
    const w=Math.floor(renderer.domElement.width*.45),h=Math.floor(renderer.domElement.height*.45)
    if(rt.width!==w||rt.height!==h)rt.setSize(w,h)
    uniforms.level.value=.5+.5*origin.set(0,0,0).project(camera).y
    uniforms.stepSize.value.set(.8/w,.55/h)
    renderer.setRenderTarget(rt)
    renderer.render(reflected,camera)
    renderer.setRenderTarget(null)
  }
}

export function studio(T,renderer,scene,token){
  scene.environment=lights(T,renderer)
  scene.add(new T.HemisphereLight(0xfffafa,0x908ee9,1.14))
  for(const [x,y,z,color,power] of [
    [-4,6,5,0xfff3de,1.7],[3,2,-5,0xe9e2ff,1.65],[-5,1,-2,0xa1edff,.74]
  ]){
    const light=new T.DirectionalLight(color,power)
    light.position.set(x,y,z)
    scene.add(light)
  }
  const shade=contact(T)
  scene.add(shade)
  const reflect=reflection(T,scene,token)
  return function prepare(camera,board){
    const y=Math.max(0,token.position.y)
    const extent=1+y*.23
    shade.position.set(token.position.x,.002,token.position.z)
    shade.scale.setScalar(extent)
    shade.material.uniforms.strength.value=(board?.7:1)/(1+y*.9)
    reflect(renderer,camera,!board)
  }
}
