// Sculpt a single closed glove, including the rolled cuff. The thumb and knuckles
// share a skin with the palm, so rotating the model can't expose internal shells.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
function blend(a,b,k){
  const h=Math.max(0,k-Math.abs(a-b))
  return Math.min(a,b)-h*h/(4*k)
}

function glove(kit,parent,material,lo,hi,step=.0065){
  const {T}=kit
  const size=lo.map((x,i)=>Math.ceil((hi[i]-x)/step)+1)
  const [nx,ny,nz]=size
  const field=new Float32Array(nx*ny*nz).fill(.05)
  const stride=[1,nx,nx*ny]
  function stamp(a,b,r,k,dist){
    const box=lo.map((base,i)=>{
      const margin=r+k+.02
      return [Math.max(0,Math.floor((Math.min(a[i],b[i])-margin-base)/step)),
        Math.min(size[i]-1,Math.ceil((Math.max(a[i],b[i])+margin-base)/step))]
    })
    for(let z=box[2][0];z<=box[2][1];z++){
      const pz=lo[2]+step*z-a[2]
      for(let y=box[1][0];y<=box[1][1];y++){
        const py=lo[1]+step*y-a[1]
        let i=box[0][0]+nx*(y+z*ny)
        for(let x=box[0][0];x<=box[0][1];x++,i++){
          const d=dist(lo[0]+step*x-a[0],py,pz)
          if(d<field[i]+k)field[i]=blend(d,field[i],k)
        }
      }
    }
  }
  function palm(pos,rx,ry,rz,k=.03){
    const shortest=Math.min(rx,ry,rz)
    stamp(pos,pos,Math.max(rx,ry,rz),k,(x,y,z)=>
      shortest*(Math.sqrt((x/rx)**2+(y/ry)**2+(z/rz)**2)-1))
  }
  function finger(points,k=.007){
    const path=kit.curve(points)
    const n=(points.length-1)*3
    let a=points[0]
    for(let i=1;i<=n;i++){
      const b=path.getPoint(i/n).toArray()
      const j=Math.floor((i-1)/3),f=i/3-j
      b.push(points[j][3]*(1-f)+points[j+1][3]*f)
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
      const w=1/(dx*dx+dy*dy+dz*dz),dr=b[3]-a[3]
      stamp(a,b,Math.max(a[3],b[3]),k,(x,y,z)=>{
        const t=clamp((x*dx+y*dy+z*dz)*w,0,1)
        return Math.sqrt((x-t*dx)**2+(y-t*dy)**2+(z-t*dz)**2)-a[3]-t*dr
      })
      a=b
    }
  }
  function cuff(a,b){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const length=Math.hypot(dx,dy,dz)
    stamp(a,b,.14,.014,(x,y,z)=>{
      const t=(dx*x+dy*y+dz*z)/length
      const radial=Math.sqrt(Math.max(0,x*x+y*y+z*z-t*t))
      const fold=.006*Math.exp(-(((t/length-.72)/.059)**2))
      const u=radial-.136+.015+fold
      const v=Math.abs(t-length*.68)-length*.33+.015
      return Math.sqrt(Math.max(u,0)**2+Math.max(v,0)**2)+Math.min(Math.max(u,v),0)-.015
    })
  }
  // Surface nets. Each cut grid cell contributes one vertex. Adjacent cells
  // reuse it, including the shallow creases between two curled fingers.
  function finish(name,sphere){
    // Round the edges of pressed creases by about one cell before extracting
    // the skin. This removes jagged slivers where curled fingers touch.
    let src=field,dst=new Float32Array(field)
    for(let pass=0;pass<6;pass++){
      for(let i=nx*ny;i<field.length-nx*ny;i++){
        const d=src[i]
        if(Math.abs(d)>.033)continue
        dst[i]=.4*d+.1*(src[i-1]+src[i+1]+src[i-nx]+src[i+nx]+src[i-nx*ny]+src[i+nx*ny])
      }
      const temp=src
      src=dst
      dst=temp
    }
    // Press the fingertips to the real ball envelope before meshing. The
    // sphere radius is conservative even where the black channels are recessed.
    if(sphere){
      const {center:[cx,cy,cz],radius}=sphere
      for(let i=0;i<field.length;i++){
        if(field[i]>.012)continue
        const x=lo[0]+i%nx*step-cx,y=lo[1]+Math.floor(i/nx)%ny*step-cy
        const z=lo[2]+Math.floor(i/(nx*ny))*step-cz
        const clearance=Math.sqrt(x*x+y*y+z*z)-radius
        field[i]=-blend(-field[i],clearance,.014)
      }
    }
    const ids=new Int32Array(field.length).fill(-1),idx=[],positions=[],colors=[]
    const corners=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1]
    const edges=[]
    for(let i=0;i<8;i++)for(const d of [1,2,4])if(!(i&d))edges.push([i,i+d])
    const coord=Array.from({length:8},(_,c)=>[c&1,(c>>1)&1,(c>>2)&1])
    const samples=new Float64Array(8)
    for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
      const i=x+y*nx+z*nx*ny
      const inside=field[i]<0
      let intersect=false
      for(let j=1;j<8;j++)if((field[i+corners[j]]<0)!==inside){intersect=true;break}
      if(!intersect)continue
      let dx=0,dy=0,dz=0,n=0
      for(let j=0;j<8;j++)samples[j]=field[i+corners[j]]
      for(const [a,b] of edges){
        if((samples[a]<0)===(samples[b]<0))continue
        const t=samples[a]/(samples[a]-samples[b])
        dx+=coord[a][0]+(coord[b][0]-coord[a][0])*t
        dy+=coord[a][1]+(coord[b][1]-coord[a][1])*t
        dz+=coord[a][2]+(coord[b][2]-coord[a][2])*t
        n++
      }
      const p=[lo[0]+step*(x+dx/n),lo[1]+step*(y+dy/n),lo[2]+step*(z+dz/n)]
      const a=positions.length/3
      ids[i]=a
      positions.push(...p)
      // Gentle occlusion only inside folds, independent of the studio lights.
      let cavity=0
      for(const d of stride)cavity+=field[i-d*2]+field[i+d*2]-2*field[i]
      const shade=clamp(1+cavity*30,.5,1)
      colors.push(shade,shade,shade)
      for(let d=0;d<3;d++){
        if((field[i+stride[d]]<0)===inside)continue
        const du=stride[(d+1)%3],dv=stride[(d+2)%3]
        const b=ids[i-du],c=ids[i-du-dv],e=ids[i-dv]
        if(b<0||c<0||e<0)throw Error(name+' 超出手套轮廓')
        if(inside)idx.push(a,b,c,a,c,e)
        else idx.push(a,e,c,a,c,b)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(idx)
    // Smooth the varying cell density along diagonal seams in vertex space.
    const average=new Float32Array(positions.length)
    const count=new Uint16Array(positions.length/3)
    function smooth(attribute,passes){
      const arr=attribute.array
      for(let k=0;k<passes;k++){
        average.fill(0)
        count.fill(0)
        for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
          const a=idx[i+j],b=idx[i+(j+1)%3]
          count[a]++
          average[3*a]+=arr[3*b]
          average[3*a+1]+=arr[3*b+1]
          average[3*a+2]+=arr[3*b+2]
        }
        for(let i=0;i<arr.length;i++)arr[i]=arr[i]*.4+average[i]*.6/count[Math.floor(i/3)]
      }
    }
    smooth(g.attributes.position,3)
    smooth(g.attributes.color,5)
    if(sphere){
      const center=new T.Vector3(...sphere.center),point=new T.Vector3(),surface=g.attributes.position
      const clearance=sphere.radius+.00042
      for(let i=0;i<surface.count;i++){
        point.fromBufferAttribute(surface,i).sub(center)
        if(point.lengthSq()>=clearance**2)continue
        point.setLength(clearance).add(center)
        surface.setXYZ(i,point.x,point.y,point.z)
      }
    }
    g.computeVertexNormals()
    smooth(g.attributes.normal,2)
    g.normalizeNormals()
    // Read the narrow band along each surface normal to shade the insides
    // of finger folds. Unlike a painted line, this follows the changing
    // curvature through the webbing all the way around the glove.
    const point=new T.Vector3(),normal=new T.Vector3()
    const probe=.022
    const {position,color}=g.attributes
    for(let i=0;i<position.count;i++){
      normal.fromBufferAttribute(g.attributes.normal,i)
      point.fromBufferAttribute(position,i).addScaledVector(normal,probe)
      const x=(point.x-lo[0])/step,y=(point.y-lo[1])/step,z=(point.z-lo[2])/step
      const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
      if(a<0||a>=nx-1||b<0||b>=ny-1||c<0||c>=nz-1)continue
      const j=a+nx*(b+c*ny)
      let d=0
      for(let k=0;k<8;k++){
        const f=coord[k]
        d+=field[j+corners[k]]*(f[0]?x-a:1-x+a)*(f[1]?y-b:1-y+b)*(f[2]?z-c:1-z+c)
      }
      const shade=color.getX(i)*(1-.54*clamp(.83-d/probe,0,1))
      color.setXYZ(i,shade,shade,shade)
    }
    smooth(color,2)
    const mesh=kit.mesh(parent,g,material)
    mesh.name=name
    return mesh
  }
  return {palm,finger,cuff,finish}
}

export const rightWrist=[[-.796,1.02,.15],[-.704,.989,.277]]
export function rightGlove(kit,parent,material){
  const g=glove(kit,parent,material,[-.991,.688,.026],[-.285,1.276,.714])
  const cs=Math.cos(-.23),sn=Math.sin(-.23)
  const point=([x,y,z,r])=>[-.621+cs*x-sn*y,.965+sn*x+cs*y,.388+z,r]
  g.palm([-.677,.971,.341],.129,.152,.118)
  g.palm(point([.018,.003,.036]),.123,.161,.108)
  // The back of the hand leads into four bent knuckles. The pinky curls
  // earlier, the index stays high, and the thumb comes over from above.
  const lengths=[.107,.124,.112,.087]
  for(let i=0;i<4;i++){
    const y=[.124,.039,-.047,-.128][i],x=lengths[i]
    const h=[.131,.145,.14,.115][i],r=i===3?.041:.046
    g.finger([
      [-.094,y,.003,r],[-.074,y,.073,r+.003],[-.034,y,h-.007,r+.003],
      [.015,y,h,r],[x-.029,y-.002,h-.006,r],
      [x+.005,y-.004,h-.04,r-.001],[x+.004,y-.004,.044,r-.003],
      [x-.021,y-.002,.017,r-.008]
    ].map(point))
  }
  g.finger([
    [-.082,.087,-.012,.063],[-.029,.144,-.017,.068],[.051,.166,.024,.063],
    [.117,.184,.081,.058],[.161,.157,.145,.057],[.155,.101,.198,.055],[.112,.051,.215,.05]
  ].map(point),.013)
  g.cuff(...rightWrist)
  return g.finish('right-glove')
}

export const leftWrist=[[.745,.886,.139],[.864,.912,.28]]
export function holdingGlove(kit,parent,material,center,radius){
  const [bx,by,bz]=center
  const g=glove(kit,parent,material,[.501,.671,-.007],[1.35,1.433,.93])
  g.palm([bx-.023,.955,bz-.018],.201,.105,.176)
  g.palm([bx+.014,.979,bz+.108],.178,.09,.129,.025)
  for(let i=0;i<4;i++){
    const rows=[]
    for(let j=0;j<=6;j++){
      const t=j/6
      const r=[.054,.055,.055,.052][i]-.014*t+.003*Math.cos(3*Math.PI*t)
      const x=(i-1.5)*(.088+.022*t)-.012+.035*t+.018*Math.sin(t*Math.PI)
      const a=.087+t*[.842,.929,.86,.764][i]
      const d=Math.sqrt((radius+r-.006)**2-x*x)
      rows.push([bx+x,by-Math.cos(a)*d,bz+Math.sin(a)*d,r])
    }
    g.finger(rows,.008)
    kit.group(parent,'grip-'+i,...rows.at(-1))
  }
  const thumb=[]
  for(let j=0;j<=6;j++){
    const t=j/6,angle=.301+t*.692,z=-.058+.13*t
    const r=.071-.022*t,d=Math.sqrt((radius+r-.009)**2-z*z)
    thumb.push([bx-Math.sin(angle)*d,by-Math.cos(angle)*d,bz+z,r])
  }
  g.finger(thumb,.012)
  g.cuff(...leftWrist)
  return g.finish('holding-glove',{center,radius})
}
