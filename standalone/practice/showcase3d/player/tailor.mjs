const TAU=Math.PI*2
const clamp=(n,start,end)=>Math.max(start,Math.min(n,end))
export const spow=(v,p)=>Math.sign(v)*Math.abs(v)**p

// Interpolate each curve section on its own interval so tight seams keep their shape.
export function interpolate(rows,t){
  const u=clamp(t,0,1)*(rows.length-1)
  const k=Math.min(rows.length-2,Math.floor(u))
  const a=rows[Math.max(0,k-1)],b=rows[k],c=rows[k+1],d=rows[Math.min(rows.length-1,k+2)]
  const x=u-k, mix=x*x*(3-2*x)
  const slope=(l,r)=>l*r<=0?0:2*l*r/(l+r)
  return b.map((v,i)=>{
    const delta=c[i]-v
    return v+mix*delta+x*(1-x)*((1-x)*slope(v-a[i],delta)-x*slope(delta,d[i]-c[i]))
  })
}

// Reuse materials across details, then batch by material inside each rigid part.
export function tailor(T){
  const shared=new Map()
  function material(color,roughness=.59,metalness=0){
    const key=[color,roughness,metalness].join()
    if(!shared.has(key))shared.set(key,new T.MeshStandardMaterial({color,roughness,metalness,vertexColors:true}))
    return shared.get(key)
  }
  function group(parent,name,x=0,y=0,z=0){
    const g=new T.Group()
    g.name=name
    g.position.set(x,y,z)
    if(parent)parent.add(g)
    return g
  }
  function mesh(parent,geometry,mat,x=0,y=0,z=0,angles=[]){
    if(!geometry.hasAttribute('color')){
      const tint=new Float32Array(3*geometry.getAttribute('position').count)
      geometry.setAttribute('color',new T.BufferAttribute(tint.fill(1),3))
    }
    const part=new T.Mesh(geometry,mat?.isMaterial?mat:material(mat))
    part.castShadow=true
    part.receiveShadow=true
    part.position.set(x,y,z)
    part.rotation.set(angles[0]||0,angles[1]||0,angles[2]||0)
    parent.add(part)
    return part
  }
  function oval(parent,mat,x,y,z,rx,ry=rx,rz=rx,angles=[],detail=20){
    const geom=new T.SphereGeometry(1,detail,Math.max(8,Math.round(detail*.68)))
    geom.scale(rx,ry,rz)
    return mesh(parent,geom,mat,x,y,z,angles)
  }
  function block(parent,mat,x,y,z,width,height,depth,rad,angles=[]){
    const r=Math.min(rad,width*.49,height*.49,depth*.49)
    const g=new T.BoxGeometry(2,2,2,7,7,7)
    const p=g.attributes.position,n=g.attributes.normal
    const v=new T.Vector3()
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
      v.set(a-Math.sign(a)/7,b-Math.sign(b)/7,c-Math.sign(c)/7)
      if(Math.abs(a)<.15)v.x=0
      if(Math.abs(b)<.15)v.y=0
      if(Math.abs(c)<.15)v.z=0
      v.normalize()
      n.setXYZ(i,v.x,v.y,v.z)
      p.setXYZ(i,(width/2-r)*Math.sign(a)+v.x*r,(height/2-r)*Math.sign(b)+v.y*r,(depth/2-r)*Math.sign(c)+v.z*r)
    }
    return mesh(parent,g,mat,x,y,z,angles)
  }
  function skin(parent,mat,n,m,at,closed=false,caps=false){
    const p=[],c=[],uv=[],idx=[]
    const stride=closed?n:n+1
    for(let j=0;j<=m;j++){
      for(let i=0;i<stride;i++){
        const [x,y,z,shade=1]=at(i/n,j/m)
        p.push(x,y,z)
        c.push(shade,shade,shade)
        uv.push(i/n,j/m)
        if(j===m||i===n)continue
        const a=j*stride+i,b=j*stride+(i+1)%stride
        idx.push(a,b,a+stride,b,b+stride,a+stride)
      }
    }
    if(caps&&closed)for(let i=1;i<n-1;i++){
      const k=stride*m
      idx.push(0,i+1,i,k,k+i,k+i+1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return mesh(parent,g,mat)
  }
  // Each section is height, two radii, XZ centre, roundness and occlusion.
  function loft(parent,mat,rows,{sides=48,steps=3,warp}={}){
    const profile=rows.map(([y,w,d,x=0,z=0,p=1,k=1])=>[y,w,d,x,z,p,k])
    return skin(parent,mat,sides,steps*(rows.length-1),(u,v)=>{
      const [y,w,d,x,z,p,k]=interpolate(profile,v)
      const a=u*TAU
      const point=[x+w*spow(Math.sin(a),p),y,z+d*spow(Math.cos(a),p),k]
      return warp?warp(point,a,v):point
    },true,true)
  }
  function curve(points,closed=false){
    return new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed,'centripetal')
  }
  function cord(parent,mat,r,points,{n=points.length*3,sides=8,closed=false}={}){
    return mesh(parent,new T.TubeGeometry(curve(points,closed),n,r,sides,closed),mat)
  }
  // Variable-radius sweep with transported frames. End sections may be thin for rounded tips.
  function sweep(parent,mat,rows,{steps=4,sides=24,axis=[0,0,1]}={}){
    const count=steps*(rows.length-1)
    const spine=curve(rows)
    const sizes=rows.map(([,,,r,d=r,k=1])=>[r,d,k])
    const frame=[]
    let right=new T.Vector3(...axis)
    for(let i=0;i<=count;i++){
      const t=i/count,center=spine.getPoint(t),direction=spine.getTangent(t)
      if(Math.abs(right.dot(direction))>.995)right=Math.abs(direction.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0)
      const up=new T.Vector3().crossVectors(direction,right).normalize()
      right=new T.Vector3().crossVectors(up,direction).normalize()
      const [r,w,k]=interpolate(sizes,t)
      frame.push({center,right,up,r,w,k})
    }
    return skin(parent,mat,sides,count,(u,v)=>{
      const {center,right,up,r,w,k}=frame[Math.round(v*count)]
      const vec=center.clone().addScaledVector(right,Math.cos(u*TAU)*r).addScaledVector(up,Math.sin(u*TAU)*w)
      return [vec.x,vec.y,vec.z,k]
    },true,true)
  }
  function stitch(parent,mat,points,r=.0022,pitch=.021){
    const path=curve(points),n=Math.max(1,Math.round(path.getLength()/pitch))
    for(let i=0;i<n;i++){
      const a=path.getPointAt((i+.10)/n),b=path.getPointAt((i+.73)/n)
      cord(parent,mat,r,[a.toArray(),b.toArray()],{n:1,sides:5})
    }
  }
  function batch(g){
    const groups=new Map()
    g.updateWorldMatrix(true,true)
    const inverse=g.matrixWorld.clone().invert(),local=new T.Matrix4(),normal=new T.Matrix3(),v=new T.Vector3()
    g.traverse(node=>{
      if(!node.isMesh)return
      const mat=node.material
      if(!groups.has(mat))groups.set(mat,{points:[],normals:[],colors:[],indices:[],sources:[]})
      const set=groups.get(mat),base=set.points.length/3
      local.multiplyMatrices(inverse,node.matrixWorld)
      normal.getNormalMatrix(local)
      const geom=node.geometry
      const {position:p,normal:n,color:c}=geom.attributes
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(local)
        set.points.push(v.x,v.y,v.z)
        v.fromBufferAttribute(n,i).applyNormalMatrix(normal)
        set.normals.push(v.x,v.y,v.z)
        set.colors.push(c.getX(i),c.getY(i),c.getZ(i))
      }
      if(geom.index)for(const i of geom.index.array)set.indices.push(base+i)
      else for(let i=0;i<p.count;i++)set.indices.push(base+i)
      set.sources.push(node)
    })
    for(const [mat,set] of groups){
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(set.points,3))
      geom.setAttribute('normal',new T.Float32BufferAttribute(set.normals,3))
      geom.setAttribute('color',new T.Float32BufferAttribute(set.colors,3))
      geom.setIndex(set.indices)
      mesh(g,geom,mat)
      for(const node of set.sources){
        node.removeFromParent()
        node.geometry.dispose()
      }
    }
    return g
  }
  return {T,material,group,mesh,oval,block,skin,loft,curve,cord,sweep,stitch,batch}
}
