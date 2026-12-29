import * as T from './three.js'
import {floorPaint,glowTexture,ticker} from './surfaces.mjs'

const pi=Math.PI
const up=new T.Vector3(0,1,0)
const basic=color=>new T.MeshBasicMaterial({color})
const lit=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.57,...extra})

function slab(w,h,d,r,bevel=.035){
  const shape=new T.Shape()
  const l=-w/2,t=-d/2,b=d/2,k=w/2
  shape.moveTo(l+r,t)
  shape.lineTo(k-r,t);shape.quadraticCurveTo(k,t,k,t+r)
  shape.lineTo(k,b-r);shape.quadraticCurveTo(k,b,k-r,b)
  shape.lineTo(l+r,b);shape.quadraticCurveTo(l,b,l,b-r)
  shape.lineTo(l,t+r);shape.quadraticCurveTo(l,t,l+r,t)
  const geo=new T.ExtrudeGeometry(shape,{depth:h,curveSegments:4,steps:1,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel})
  geo.translate(0,0,-h*.5)
  return geo.rotateX(-pi/2)
}

// 相同形状的看台、灯条和支架只上传一次网格和材质。
function scenery(group){
  const proto={
    box:new T.BoxGeometry(1,1,1),
    tube:new T.CylinderGeometry(1,1,1,8),
    dot:new T.SphereGeometry(1,9,6),
    tile:slab(.935,.125,.935,.04,.015)
  }
  const flat=new T.MeshBasicMaterial(),coat=lit(0xffffff)
  const sets=new Map()
  const matrix=new T.Matrix4(),q=new T.Quaternion()
  function add(type,c,p,s,rot,emissive){
    const key=type+(emissive?'L':'')
    if(!sets.has(key))sets.set(key,[])
    matrix.compose(p,rot,s)
    sets.get(key).push([matrix.clone(),new T.Color(c)])
  }
  function box(x,y,z,w,h,d,color,light=false,rx=0,ry=0,rz=0){
    q.setFromEuler(new T.Euler(rx,ry,rz))
    add('box',color,new T.Vector3(x,y,z),new T.Vector3(w,h,d),q,light)
  }
  function line(a,b,r,color,light=false){
    const p=new T.Vector3(...a),v=new T.Vector3(...b).sub(p)
    const middle=p.clone().addScaledVector(v,.5)
    const scale=new T.Vector3(r,v.length(),r)
    q.setFromUnitVectors(up,v.normalize())
    add('tube',color,middle,scale,q,light)
  }
  function sphere(x,y,z,r,color,light=false){
    add('dot',color,new T.Vector3(x,y,z),new T.Vector3(r,r,r),q.identity(),light)
  }
  function tile(x,z,color){
    add('tile',color,new T.Vector3(x,-.085,z),new T.Vector3(1,1,1),q.identity(),false)
  }
  function build(){
    for(const [key,instances] of sets){
      const mesh=new T.InstancedMesh(proto[key.replace(/L$/,'')],key.endsWith('L')?flat:coat,instances.length)
      instances.forEach(([m,c],i)=>{
        mesh.setMatrixAt(i,m)
        mesh.setColorAt(i,c)
      })
      mesh.receiveShadow=key==='tile'
      group.add(mesh)
    }
  }
  return {box,line,sphere,tile,build}
}

export function stadium(scene,spots){
  const hall=new T.Group()
  scene.add(hall)
  const set=scenery(hall),{box,line,sphere,tile}=set
  const cyan=0x4ce3fd,rose=0xff537d,gold=0xffc55e,ink=0x15142f,steel=0x485078
  function solid(geo,mat,x,y,z){
    const object=new T.Mesh(geo,mat)
    object.position.set(x,y,z)
    hall.add(object)
    return object
  }
  const blur=glowTexture()
  const planes=new T.PlaneGeometry(1,1)
  function haze(x,y,z,w,d,color,opacity=.6){
    const tint=new T.MeshBasicMaterial({map:blur,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending})
    const plane=solid(planes,tint,x,y,z)
    plane.scale.set(w,d,1)
    plane.rotation.x=-pi/2
  }
  function pillow(x,y,z,w,h,d,r,color){
    return solid(slab(w,h,d,r),lit(color),x,y,z)
  }

  // 悬浮球场的三层包边，正面分区灯带。
  pillow(0,-.54,0,8.91,.32,6.92,.4,0x1d2244)
  pillow(0,-.349,0,9,.05,6.99,.39,0x525681)
  pillow(0,-.235,0,9.08,.13,7,.38,0x292844)
  pillow(0,-.145,0,8.21,.04,6.21,.15,0x161731)
  for(let p=0;p<48;p++){
    const x=p%8-3.5,z=Math.floor(p/8)-2.5
    tile(x,z,spots.includes(p)?0xff9747:x<0?0x28698a:0x843151)
  }
  const paint=floorPaint(spots)
  const floor=solid(new T.PlaneGeometry(8,6),lit(0xffffff,{map:paint,alphaTest:.45,roughness:.66}),0,0,0)
  floor.rotation.x=-pi/2
  floor.receiveShadow=true
  for(const p of spots)haze(p%8-3.5,.013,Math.floor(p/8)-2.5,1.7,1.7,0xff9621,.42)

  for(const s of [-1,1]){
    const color=s<0?cyan:rose
    for(const e of [-1,1]){
      box(s*2.03,-.089,e*3.13,4,.042,.065,color,true)
      box(s*2.03,-.092,e*3.35,3.94,.037,.032,0x7b7e9a)
      box(s*2.08,-.386,e*3.47,3.94,.09,.03,color,true)
      for(let i=0;i<19;i++)box(s*(.26+.206*i),-.544,e*3.47,.127,.059,.02,i%5===0?0xe9f5fe:steel,i%5===0)
      for(let i=0;i<6;i++)box(s*(3.1+i*.14),-.083,e*3.237,.078,.035,.124,gold,true,0,e*s*.34)
    }
    box(s*4.115,-.081,0,.052,.04,6.17,color,true)
    for(let m=0;m<3;m++)box(s*4.34,-.087,(m-1)*2,.042,.028,1.84,0x9896bb)

    // 篮架立柱、背板、篮筐和交叉球网。
    pillow(s*4.66,-.26,0,.73,.28,1.22,.11,ink)
    box(s*4.79,.53,0,.19,1.2,.21,steel)
    box(s*4.77,.24,0,.254,.68,.36,color)
    line([s*4.8,.4,0],[s*4.46,1.32,0],.078,steel)
    line([s*4.8,1.01,0],[s*4.48,1.02,0],.06,ink)
    const pane=lit(0xb4f6ff,{transparent:true,opacity:.31,depthWrite:false})
    solid(new T.BoxGeometry(.055,.9,1.43),pane,s*4.45,1.38,0)
    for(const n of [-1,1]){
      box(s*4.45,1.38,n*.708,.062,.94,.055,0xeaffff)
      box(s*4.45,1.38+n*.438,0,.068,.064,1.47,color,true)
      box(s*4.41,1.34,n*.339,.019,.395,.025,0xffffff,true)
      box(s*4.41,1.34+n*.185,0,.019,.025,.694,0xffffff,true)
    }
    const ring=solid(new T.TorusGeometry(.26,.036,8,32),lit(0xff7121),s*4.126,1.145,0)
    ring.rotation.x=pi/2
    box(s*4.393,1.144,0,.16,.057,.125,0xff7019)
    for(let i=0;i<10;i++){
      const a=i/5*pi
      const knot=(angle,r,y)=>[s*4.126+Math.cos(angle)*r,y,Math.sin(angle)*r]
      for(const turn of [-1,1])line(knot(a,.252,1.143),knot(a+turn*.66,.165,.769),.0082,0xfff6d6)
    }
  }

  const sign=ticker()
  const panel=solid(new T.PlaneGeometry(4.23,.85),new T.MeshBasicMaterial({map:sign.texture}),0,1.03,-4.13)
  panel.rotation.x=-.43
  box(0,.97,-4.263,4.48,1.08,.21,ink,false,-.43)
  for(const p of [-1,1]){
    box(p*1.66,.05,-4.38,.126,1.32,.13,steel)
    box(p*1.04,1.483,-4.34,2.01,.049,.055,p<0?cyan:rose,true,-.43)
    box(p*2.18,1.031,-4.13,.051,.97,.051,gold,true,-.43)
  }

  // 看台上分层的灯牌和观众远景。每个座位的色值由固定序列生成，回看不会变化。
  let seed=41719
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const fans=[0x4f4e90,0x343968,0x302950,0x704364,0x4e385c,0x3f4c85]
  const ground=solid(new T.PlaneGeometry(80,80),lit(0x17142d),0,-.87,0)
  ground.rotation.x=-pi/2
  for(const side of [-1,1]){
    const color=side<0?cyan:rose
    haze(side*4.08,-.858,0,6.8,13,color,.34)
    haze(side*2.47,-.854,3.95,5,2.8,color,.32)
    box(side*5.68,-.8,0,.035,.02,10,color,true)
    for(const end of [-1,1])box(side*2.4,-.8,end*4.2,6.1,.035,.035,0x796f9c)
    for(let j=0;j<6;j++){
      const y=-.67+j*.35,x=side*(6.53+j*.72)
      box(x,y,0,.78,.57,11.8,ink)
      box(x-side*.38,y+.04,0,.021,.028,11.7,j%3?steel:color,j%3===0)
      for(let i=0;i<26;i++){
        if(random()<.13)continue
        const z=(i-12.5)*.43+random()*.06
        const c=fans[Math.floor(random()*fans.length)]
        const height=.57+random()*.13
        box(x,y+.39,z,.235,.32,.27,c)
        sphere(x,y+height,z,.168,c)
        if(random()<.44){
          const start=[x,y+.52,z+.04]
          line(start,[x-side*.135,y+.8+random()*.17,z+.14],.023,random()<.78?color:gold,true)
        }
      }
    }
    for(let j=0;j<3;j++){
      const y=-.32+j*.34,z=-5.82-j*.71
      box(side*3.03,y,z,6.1,.59,.78,ink)
      for(let i=0;i<14;i++){
        const x=side*(i+.55)*.427
        sphere(x,y+.56,z,.16,fans[Math.floor(fans.length*random())])
        if(random()<.4)line([x,y+.52,z],[x+.07,y+.78,z+.16],.023,color,true)
      }
    }

    // 转播灯架
    for(const end of [-1,1]){
      const x=side*5.45,z=end*3.98
      const height=end<0?2.19:.22
      for(const k of [-1,1]){
        line([x+k*.113,-.79,z],[x+k*.113,height,z],.042,steel)
        for(let j=0;j<(end<0?7:2);j++){
          const y=-.7+j*.37
          line([x+k*.113,y,z],[x-k*.113,y+.37,z],.017,steel)
        }
      }
      box(x,height,z,1.18,.47,.26,ink,false,-.55,-side*.23)
      for(let i=0;i<5;i++)for(const n of [-1,1]){
        const dx=(i-2)*.209
        sphere(x+dx-side*.047,height+.099+n*.077,z+.129+dx*side*.21-n*.066,.077,i%2===0?0xfff2cd:color,true)
      }
      const light=new T.Sprite(new T.SpriteMaterial({map:blur,color,opacity:.36,depthWrite:false,blending:T.AdditiveBlending}))
      light.position.set(x,height+.155,z+.18)
      light.scale.set(2.2,1.19,1)
      hall.add(light)
    }
  }
  set.build()
  return {blur,update:sign.update}
}
