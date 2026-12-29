// 按刚体分批烘焙顶点色，眼睛、纽扣和花纹等细件不会各占一次绘制。
export function sculptor(T){
  const sphere=[new T.SphereGeometry(1,9,6),new T.SphereGeometry(1,14,10),new T.SphereGeometry(1,22,15)]
  const block=new T.BoxGeometry()
  const round=new T.BoxGeometry(1,1,1,3,3,3)
  const position=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),turn=new T.Euler()
  const world=new T.Matrix4(),normalMatrix=new T.Matrix3(),v=new T.Vector3(),rgb=new T.Color()
  const shapes=new Map()
  const glaze=new T.MeshStandardMaterial({vertexColors:true,roughness:.44,metalness:.055})
  const paint=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  let positions,normals,colors,indices

  function bake(g,color,x,y,z,w=1,h=1,d=1,angles=[]){
    const base=positions.length/3
    const [ax=0,ay=0,az=0]=angles
    q.setFromEuler(turn.set(ax,ay,az))
    world.compose(position.set(x,y,z),q,scale.set(w,h,d))
    normalMatrix.getNormalMatrix(world)
    const {position:p,normal:n}=g.attributes
    rgb.set(color)
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(world)
      positions.push(v.x,v.y,v.z)
      v.fromBufferAttribute(n,i).applyNormalMatrix(normalMatrix)
      normals.push(v.x,v.y,v.z)
      colors.push(rgb.r,rgb.g,rgb.b)
    }
    for(const index of g.index.array)indices.push(index+base)
  }
  function oval(color,x,y,z,w,h=w,d=w,angles){
    const r=Math.max(w,h,d)
    bake(sphere[r<.07?0:r<.255?1:2],color,x,y,z,w,h,d,angles)
  }
  function box(color,x,y,z,w,h,d,r=0,angles){
    if(!r)return bake(block,color,x,y,z,w,h,d,angles)
    const g=round.clone()
    const {position:p,normal:n}=g.attributes
    r=Math.min(r,w/2,h/2,d/2)
    const corners=[w/2-r,h/2-r,d/2-r]
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
      v.set(Math.trunc(2*a),Math.trunc(2*b),Math.trunc(2*c)).normalize()
      n.setXYZ(i,v.x,v.y,v.z)
      p.setXYZ(i,Math.sign(a)*corners[0]+v.x*r,Math.sign(b)*corners[1]+v.y*r,Math.sign(c)*corners[2]+v.z*r)
    }
    bake(g,color,x,y,z,1,1,1,angles)
  }
  function drum(color,x,y,z,top,base,h,angles,segments=16){
    bake(new T.CylinderGeometry(top,base,h,segments),color,x,y,z,1,1,1,angles)
  }
  function hoop(color,x,y,z,r,thickness,angles=[],arc=Math.PI*2){
    bake(new T.TorusGeometry(r,thickness,6,r>.25?34:20,arc),color,x,y,z,1,1,1,angles)
  }
  function cord(color,r,points,n=9){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const g=new T.TubeGeometry(path,n,1,6,false)
    const {position:p,normal:a}=g.attributes
    for(let i=0;i<=n;i++){
      const center=path.getPointAt(i/n)
      const stop=Array.isArray(r)?(r.length-1)*i/n:0
      const j=Math.floor(stop)
      const radius=Array.isArray(r)?r[j]+((r[j+1]??r[j])-r[j])*(stop-j):r
      for(let k=i*7;k<(i+1)*7;k++){
        v.fromBufferAttribute(a,k).multiplyScalar(radius).add(center)
        p.setXYZ(k,v.x,v.y,v.z)
      }
    }
    bake(g,color,0,0,0)
  }
  const tools={oval,box,drum,hoop,cord}
  function mesh(name,key,draw,lit=true){
    if(!shapes.has(key)){
      positions=[];normals=[];colors=[];indices=[]
      draw(tools)
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      g.setIndex(indices)
      g.computeBoundingSphere()
      shapes.set(key,g)
      positions=normals=colors=indices=null
    }
    const m=new T.Mesh(shapes.get(key),lit?glaze:paint)
    m.name=name
    m.castShadow=lit
    return m
  }
  function dispose(){
    for(const g of [...shapes.values(),...sphere,block,round])g.dispose()
    shapes.clear()
    glaze.dispose()
    paint.dispose()
  }
  return {mesh,dispose}
}
