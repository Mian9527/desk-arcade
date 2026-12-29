// Dimensions are in display units. The ink, the cut and the two mortises
// share a single coordinate system. +Y is up and the front looks down +Z.
const sole=.241, inkHeight=2.88, lip=.069, bevel=.009, thickness=.094
const sockets=[-.445,.775],seat=.155

function sample(image){
  if(image.data)return image
  // Read a small copy for tooling only. The press always uses the full artwork.
  const width=image.naturalWidth,height=image.naturalHeight
  const ratio=Math.min(1,480/Math.max(width,height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(width*ratio)
  canvas.height=Math.round(height*ratio)
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  return ctx.getImageData(0,0,canvas.width,canvas.height)
}

function stencil(image){
  const {width,height,data}=sample(image)
  // Expand whole ink runs by a round cutter. Padding lives outside the
  // source rectangle so artwork right up to a PNG edge is still protected.
  const runs=[]
  let left=width,right=0,top=height,bottom=0
  for(let y=0;y<height;y++){
    for(let x=0;x<width;){
      const first=x
      while(x<width&&data[4*(y*width+x)+3]>44)x++
      if(x-first>=2){
        runs.push([y,first,x])
        left=Math.min(left,first)
        right=Math.max(right,x)
        top=Math.min(top,y)
        bottom=y+1
      }
      x++
    }
  }
  if(!runs.length)throw Error('立牌印刷稿没有可用的透明轮廓')
  const pitch=inkHeight/(bottom-top)
  const radius=Math.max(1,Math.round(lip/pitch)),pad=radius+3
  const stride=width+pad*2,mask=new Uint8Array(stride*(height+pad*2+Math.ceil(sole/pitch)))
  for(let dy=-radius;dy<=radius;dy++){
    const reach=Math.round(Math.sqrt(radius*radius-dy*dy))
    for(const [y,a,b] of runs){
      const start=(y+dy+pad)*stride+pad
      mask.fill(1,start+a-reach,start+b+reach)
    }
  }
  const originX=(left+right)*.5+pad,originY=bottom+pad
  // Cut the tenons as part of the figure. The visible root of each tab
  // is hidden under a shoe, the lower end seats in the upper crystal disc.
  for(const x of sockets){
    const start=Math.round(originX+(x-.168)/pitch),end=Math.round(originX+(x+.168)/pitch)
    for(let y=originY-2;y<originY+Math.round((sole-.044)/pitch);y++){
      mask.fill(1,y*stride+start,y*stride+end)
    }
  }
  return {mask,stride,pitch,originX,originY,pad,width,height}
}

function cutLine(T,{mask,stride,pitch,originX,originY}){
  // Follow exposed cell edges. Inner loops stay clear acrylic, without
  // loose chips in small arm and hair gaps.
  const links=new Map()
  for(let i=0;i<mask.length;i++){
    if(!mask[i])continue
    if(!mask[i-stride])links.set(i,i+1)
    if(!mask[i+1])links.set(i+1,i+1+stride)
    if(!mask[i+stride])links.set(i+1+stride,i+stride)
    if(!mask[i-1])links.set(i+stride,i)
  }
  let outside=[]
  while(links.size){
    const first=links.keys().next().value
    let p=first
    const loop=[]
    while(links.has(p)){
      loop.push(new T.Vector2((p%stride-originX)*pitch,sole+(originY-Math.floor(p/stride))*pitch))
      const next=links.get(p)
      links.delete(p)
      p=next
    }
    if(p===first&&loop.length>outside.length)outside=loop
  }
  if(outside.length<3)throw Error('立牌切边未闭合')
  // Smooth in physical units, then reduce the number of segments before
  // bevelling. This avoids stair steps from the alpha raster.
  const span=Math.max(2,Math.ceil(.072/pitch)),n=outside.length
  const ring=[]
  for(let i=0;i<n;i+=Math.max(1,Math.round(.014/pitch))){
    const point=new T.Vector2()
    let weight=0
    for(let d=-span;d<=span;d++){
      const kernel=Math.exp(-4*d*d/(span*span))
      point.addScaledVector(outside[(i+d+n)%n],kernel)
      weight+=kernel
    }
    ring.push(point.multiplyScalar(1/weight))
  }
  return ring
}

function mount(T,root,name,geometry,material,order=0){
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name
  mesh.renderOrder=order
  root.add(mesh)
  return mesh
}

function disc(T,root,name,rx,rz,low,high,b,material,order,slotted=false){
  const contour=new T.Shape()
  contour.absellipse(0,0,rx-b,rz-b,0,Math.PI*2,false)
  if(slotted)for(const x of sockets){
    const hole=new T.Path()
    hole.moveTo(x-.21,-.067)
    hole.lineTo(x-.21,.067)
    hole.lineTo(x+.21,.067)
    hole.lineTo(x+.21,-.067)
    hole.closePath()
    contour.holes.push(hole)
  }
  const geometry=new T.ExtrudeGeometry(contour,{
    depth:high-low-2*b,bevelThickness:b,bevelSize:b,bevelSegments:4,curveSegments:80
  })
  geometry.rotateX(-Math.PI/2)
  geometry.translate(0,low+b,0)
  // The cutter's polished outside follows an ellipse. Give both triangles
  // meeting at a seam the same tangent, leaving the two mortises crisp.
  const {position,normal}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),y=position.getY(i)
    if((x/rx)**2+(z/rz)**2<.91)continue
    const dx=x/(rx*rx),dz=z/(rz*rz)
    const ny=T.MathUtils.clamp((y-T.MathUtils.clamp(y,low+b,high-b))/b,-1,1)
    const scale=Math.sqrt(1-ny*ny)/Math.hypot(dx,dz)
    normal.setXYZ(i,dx*scale,ny,dz*scale)
  }
  return mount(T,root,name,geometry,material,order)
}

function print(T,root,image,shape,{originX,originY,pad,width,height,pitch}){
  const map=image.data?new T.DataTexture(image.data,image.width,image.height):new T.Texture(image)
  map.flipY=true
  map.anisotropy=4
  map.colorSpace=T.SRGBColorSpace
  map.needsUpdate=true
  const sheet=new T.ShapeGeometry(shape)
  const {position,uv}=sheet.attributes
  for(let i=0;i<position.count;i++){
    const u=(position.getX(i)/pitch+originX-pad)/width
    const v=1-((sole-position.getY(i))/pitch+originY-pad)/height
    uv.setXY(i,u,v)
  }
  // The opaque backing and the two colour passes occupy one plane inside
  // the clear sandwich. The ink writes depth only where its alpha survives.
  const material=new T.MeshBasicMaterial({
    map,side:T.DoubleSide,toneMapped:false,alphaTest:.36,alphaToCoverage:true
  })
  mount(T,root,'uv-print',sheet,material)
  return map
}

// A local pair of long softboxes, evaluated in view space, keeps the
// reflection attached to the camera even on a transparent background.
// No scene-colour lookup or refraction pass over the printed artwork.
function crystal(T,die,map,base=false){
  const {pitch,width,height,originX,originY,pad}=die
  const vertexShader=`
    varying vec3 local, towardEye, face;
    void main(){
      local=position;
      vec4 mv=modelViewMatrix*vec4(position,1.0);
      towardEye=isOrthographic?vec3(0.,0.,1.):-mv.xyz;
      face=normalMatrix*normal;
      gl_Position=projectionMatrix*mv;
    }`
  const common=`
    varying vec3 local, towardEye, face;
    uniform sampler2D ink;
    uniform vec4 registration;
    float strip(float x,float width){
      float u=x/width;
      return exp(-u*u);
    }
    void main(){
      vec3 eye=normalize(towardEye);
      vec3 n=normalize(face);
      n*=sign(dot(n,eye));
      vec3 r=reflect(-eye,n);
      float grazing=pow(1.-clamp(dot(n,eye),0.,1.),3.);
      vec3 ice=vec3(.17,.72,1.);
      vec3 warm=vec3(1.,.49,.14);
      vec3 violet=vec3(.3,.24,.88);
      vec3 pearl=vec3(.93,.99,1.);
      float light=dot(r,vec3(.82,.55,.13));
      float flare=strip(light-.62,.14)+.75*strip(light+.55,.06);
      vec3 colour;
      float alpha;
  `
  const edge=`
      float section=${base?'(local.y-.0945)/.0605':'local.z/.047'};
      float polish=smoothstep(.75,.97,abs(section));
      float line=strip(section-.49-.12*light,.095)+.85*strip(section+.61,.075);
      float glint=clamp(.8*polish+.74*flare+.59*line,0.,1.);
      vec3 tint=mix(violet,ice,.5+.5*r.x);
      tint=mix(tint,warm,smoothstep(.28,.79,r.y-.36*r.x));
      float dark=.24+.47*strip(section+.15,.52);
      colour=mix(tint*(1.-dark),pearl,glint);
      alpha=clamp(.4+.33*glint+.29*polish+.22*grazing,.32,.99);
      if(!gl_FrontFacing)alpha*=.68;
  `
  const cover=base?`
      float streak=strip(local.x+.25*local.z-.75*r.x,.31);
      colour=mix(mix(violet,ice,.66+.28*local.x),pearl,streak*.32);
      alpha=.12+.12*grazing+.08*streak;
    `:`
      vec2 st=local.xy*registration.xy+registration.zw;
      float printed=smoothstep(.18,.42,texture2D(ink,st).a);
      float d=local.x-.47*(local.y-1.6)+n.x*4.5+.48;
      float shine=.7*strip(d,.24)+.25*strip(d+.33,.052)+.17*strip(d-.45,.5);
      float gold=strip(local.y-.31*local.x-2.64-.58*r.x,.43);
      colour=mix(mix(ice,warm,gold*.82),pearl,.28+.62*shine);
      alpha=mix(.064+.16*grazing+.06*flare+.035*gold,.002+.037*grazing,printed);
      alpha+=shine*mix(.185,.085,printed);
    `
  return [cover,edge].map(effect=>new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{
      ink:{value:map},
      registration:{value:new T.Vector4(1/(pitch*width),1/(pitch*height),
        (originX-pad)/width,1-(originY-pad+sole/pitch)/height)}
    },
    vertexShader,
    fragmentShader:common+effect+`
      gl_FragColor=vec4(colour,alpha);
      #include <colorspace_fragment>
    }`
  }))
}

// All court lines share one inlaid mesh, without relying on platform
// line-width support or a second bitmap. +Z is the audience side.
function court(T,root){
  const positions=[],colours=[],indices=[]
  const copper=0xff901f,chrome=0xf3f4ff,blue=0x78e6ff,purple=0x9584ff
  const turn=Math.PI*2
  function ribbon(colour,steps,curve){
    const rgb=new T.Color(colour)
    for(let i=0;i<=steps;i++){
      const index=positions.length/3
      for(const side of [-1,1]){
        const [x,z,y=.138]=curve(i/steps,side)
        positions.push(x,y,z)
        colours.push(rgb.r,rgb.g,rgb.b)
      }
      if(i)indices.push(index-2,index-1,index,index,index-1,index+1)
    }
  }
  function arc(colour,rx,rz,width,from=0,to=1,z=0){
    ribbon(colour,Math.ceil(176*(to-from)),(t,side)=>{
      const a=turn*(from+(to-from)*t),d=side*width*.5
      return [Math.cos(a)*(rx+d),z+Math.sin(a)*(rz+d)]
    })
  }
  // Two-tone perimeter, broken up by the clock ticks on each flank.
  arc(chrome,1.096,.804,.007)
  for(const start of [0,.5]){
    arc(purple,1.052,.76,.021,start+.055,start+.185)
    arc(blue,1.052,.76,.012,start+.19,start+.311)
    arc(copper,1.052,.76,.032,start+.316,start+.438)
    for(let i=-3;i<=3;i++){
      const angle=turn*(start+i*.012)
      ribbon(i?blue:chrome,1,(t,s)=>{
        const a=angle+s*.0025*Math.PI,r=.03+t*(i?.046:.082)
        return [(1.105-r)*Math.cos(a),(.818-r)*Math.sin(a)]
      })
    }
    // Thin foil transfers bonded just inside the polished wall.
    ribbon(copper,64,(t,s)=>{
      const a=turn*(start+.055+t*.187)
      return [1.155*Math.cos(a),.865*Math.sin(a),.075+s*.008]
    })
  }
  // Paint, free-throw circle and half-court arc on the far side.
  arc(blue,.77,.55,.01,.5,1)
  arc(chrome,.195,.195,.012,0,1,-.278)
  for(const side of [-1,1]){
    ribbon(chrome,1,(t,s)=>[(.195+s*.006)*side,-.278-.32*t])
    ribbon(purple,1,(t,s)=>[(.227+.32*t)*side,.402+s*.006])
    ribbon(blue,1,(t,s)=>[(.227+.23*t)*side,.448+s*.006])
  }
  // Basketball mark in the clear gap between the toe caps.
  const r=.169,z=.42
  arc(copper,r,r,.023,0,1,z)
  ribbon(copper,1,(t,s)=>[s*.007,z+r*(2*t-1)])
  ribbon(copper,1,(t,s)=>[r*(2*t-1),z+s*.007])
  for(const side of [-1,1]){
    ribbon(copper,32,(t,s)=>{
      const f=2*t-1
      return [side*(.071+.055*f*f)+s*.006,z+.114*f]
    })
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  geometry.setIndex(indices)
  const foil=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
  mount(T,root,'court-inlay',geometry,foil)
}

export function createAcrylic(T,image){
  const root=new T.Group()
  root.name='acrylic-player'
  root.userData.ball=new T.Vector3(-.795,.936,thickness/2)
  const die=stencil(image)
  const edge=cutLine(T,die)
  const shape=new T.Shape(edge)
  const map=print(T,root,image,shape,die)
  const geometry=new T.ExtrudeGeometry(shape,{
    depth:thickness-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3
  })
  geometry.translate(0,0,-thickness/2+bevel)
  mount(T,root,'acrylic-cut',geometry,crystal(T,die,map),3)
  disc(T,root,'crystal-base',1.16,.87,.034,seat,.012,crystal(T,die,map,true),1,true)
  const plinth=new T.MeshStandardMaterial({color:0x10122e,metalness:.42,roughness:.33})
  disc(T,root,'crystal-foot',1.125,.83,0,.031,.007,plinth,0)
  court(T,root)
  return root
}
