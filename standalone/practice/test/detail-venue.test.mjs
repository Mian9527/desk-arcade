import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {createVenue,populateVenue,redrawSpots} from '../showcase3d/arena/venue.mjs'
import {createStage} from '../live/stage.mjs'
import {contactShadows} from '../showcase3d/arena/scene.mjs'

function canvas(t,methods={}){
  const gradient=()=>({addColorStop(){}})
  const brush=new Proxy({
    createLinearGradient:gradient,createRadialGradient:gradient,...methods
  },{get:(c,key)=>c[key]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>brush})}
  t.after(()=>{delete globalThis.document})
}

test('两侧篮圈和木地板受场馆灯光照射，棋子脚下保留整张 8×6 棋格贴图',()=>{
  const floor=new T.Texture()
  const arena=createVenue(T,floor,new T.Texture())
  const court=arena.getObjectByName('court-floor')
  const rims=arena.getObjectsByProperty('name','goal')
  assert.equal(rims.length,2)
  for(const {material} of [court,...rims]){
    assert.ok(material.specular?.getHex()>0||material.isMeshStandardMaterial)
    assert.equal(material.transparent,false)
  }
  assert.equal(court.material.map,floor)
  assert.deepEqual(new T.Box3().setFromObject(court).getSize(new T.Vector3()).toArray().map(Math.round),[8,0,6])
})

test('篮网从篮圈下缘向下收紧，末端网绳相接，篮心可穿过且不伸进场内',()=>{
  const arena=createVenue(T,new T.Texture(),new T.Texture())
  arena.updateMatrixWorld()
  for(const rim of arena.getObjectsByProperty('name','goal')){
    const center=rim.getWorldPosition(new T.Vector3())
    const down=new T.Raycaster(center,new T.Vector3(0,-1,0),0,.45)
    assert.equal(down.intersectObject(arena).length,0)
    const opening=depth=>{
      const p=center.clone()
      p.y-=depth
      const hits=[]
      for(let i=0;i<36;i++){
        const a=i*Math.PI/18
        const ray=new T.Raycaster(p,new T.Vector3(Math.cos(a),0,Math.sin(a)),0,.24)
        const hit=ray.intersectObject(arena)[0]
        if(hit)hits.push(hit.distance)
      }
      assert.ok(hits.length>=6)
      return hits.reduce((sum,r)=>sum+r,0)/hits.length
    }
    assert.ok(opening(.06)>opening(.33)+.05)
  }
})

test('复盘同一组热区时不再上传纹理，换月时只重绘进出热区的棋格',t=>{
  const updated=new Set()
  canvas(t,{
    roundRect(x,y,w,h){
      if(w>.9&&w<=1&&h>.9&&h<=1)updated.add(Math.floor(y)*8+Math.floor(x))
    }
  })
  const arena=populateVenue(T,[0,47])
  assert.equal(updated.size,48)
  const floor=arena.getObjectByName('court-floor')
  const map=floor.material.map
  const version=map.version
  updated.clear()
  redrawSpots(arena,[47,0])
  assert.equal(map.version,version)
  assert.equal(updated.size,0)
  redrawSpots(arena,[47,4])
  assert.deepEqual([...updated],[0,4])
  assert.equal(floor.material.map,map)
  assert.equal(map.version,version+1)
})

test('各格木板接缝错开，热区移走时原地恢复同一组木纹',()=>{
  const seams=new Map()
  const brush=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    fillRect(x,y,w,h){
      if(w<=.05||w>.25||h>.025)return
      const i=Math.floor(y)*8+Math.floor(x)
      if(!seams.has(i))seams.set(i,[])
      seams.get(i).push((y%1).toFixed(3))
    }
  },{get:(c,key)=>c[key]??(()=>{})})
  const map=new T.CanvasTexture({width:1600,height:1200,getContext:()=>brush})
  const arena=createVenue(T,map,new T.Texture())
  redrawSpots(arena,[])
  assert.equal(new Set([...seams.values()].map(list=>list.join())).size,48)
  const corner=[...seams.get(47)]
  redrawSpots(arena,[47])
  seams.clear()
  redrawSpots(arena,[])
  assert.deepEqual(seams.get(47),corner)
})

test('远端挡板有实际高度，低于后排棋子，全场标线、灯与看台合批限定在 12 次绘制内',()=>{
  const arena=createVenue(T,new T.Texture(),new T.Texture())
  arena.updateMatrixWorld()
  const back=new T.Raycaster(new T.Vector3(1,-.13,-3.4),new T.Vector3(0,0,-1),0,.9)
  const high=new T.Raycaster(new T.Vector3(1,.1,-3.4),new T.Vector3(0,0,-1),0,.9)
  assert.ok(back.intersectObject(arena).length)
  assert.equal(high.intersectObject(arena).length,0)
  let draws=0,triangles=0
  arena.traverse(node=>{
    if(!node.isMesh)return
    draws+=Array.isArray(node.material)?node.geometry.groups.length:1
    const vertices=node.geometry.index?.count??node.geometry.attributes.position.count
    triangles+=vertices*(node.count??1)/3
  })
  assert.ok(draws<=12)
  assert.ok(triangles<=10000)
})

test('球场与看台共用两张贴图，换月不增贴图，离场后实例和纹理均只释放一次',t=>{
  canvas(t)
  const venue=populateVenue(T,[])
  const stage=createStage({...T,WebGLRenderer:class{dispose(){}}},{venue,canvas:{}})
  const owned=new Map()
  const maps=new Set()
  venue.traverse(node=>{
    if(!node.isMesh)return
    if(node.isInstancedMesh)owned.set(node,0)
    owned.set(node.geometry,0)
    owned.set(node.material,0)
    if(node.material.map)maps.add(node.material.map)
  })
  for(const map of maps)owned.set(map,0)
  for(const obj of owned.keys())obj.addEventListener('dispose',()=>owned.set(obj,owned.get(obj)+1))
  for(let month=0;month<30;month++)redrawSpots(venue,[month,month+16])
  venue.traverse(node=>{if(node.material?.map)maps.add(node.material.map)})
  stage.dispose()
  stage.dispose()
  assert.ok([...owned.values()].every(n=>n===1))
  assert.equal(maps.size,2)
  assert.ok([...maps].reduce((pixels,{image})=>pixels+image.width*image.height,0)<=4200000)
})

test('远端左右看台有长短和角度错开的应援棒，远处比前排收光，不把灯点铺成亮墙',t=>{
  const teams=[[],[]]
  let x0,y0,x,y
  canvas(t,{
    beginPath(){x=y=x0=y0=undefined},
    moveTo(u,v){x0=u;y0=v},
    lineTo(u,v){x=u;y=v},
    stroke(){
      if(x==null||x0==null)return
      if(y0> -4.05||y0< -6.8||x0<0||x0>5.33)return
      const dx=x-x0,dy=y0-y,len=Math.hypot(dx,dy)
      if(dy<.09||len>.28||this.lineWidth>.04||!/^#[0-9a-f]{6}$/i.test(this.strokeStyle))return
      const [r,,b]=this.strokeStyle.slice(1).match(/../g).map(hex=>parseInt(hex,16))
      if(Math.max(r,b)<155||Math.abs(r-b)<50)return
      teams[r>b?1:0].push({dx,len,y:y0,alpha:this.globalAlpha})
    }
  })
  populateVenue(T,[])
  for(const sticks of teams){
    assert.ok(sticks.length>=12&&sticks.length<70)
    assert.ok(sticks.some(s=>s.dx>.04)&&sticks.some(s=>s.dx<-.04))
    assert.ok(sticks.some(s=>s.len<.16)&&sticks.some(s=>s.len>.2))
    const nearest=sticks.filter(s=>s.y> -4.9)
    const distant=sticks.filter(s=>s.y< -5.75)
    assert.ok(nearest.length&&distant.length)
    assert.ok(Math.max(...distant.map(s=>s.alpha))<Math.max(...nearest.map(s=>s.alpha))*.7)
  }
})

test('暗接触随两队椭圆底座转动，离地时先于柔影淡出，落地复位并共用一次绘制',()=>{
  const a=new T.Group(),b=new T.Group()
  a.userData.radius=.38
  b.userData.radius=.245
  a.rotation.y=.2
  b.rotation.y=-.2
  const {mesh,update}=contactShadows(T,new Map([[0,a],[1,b]]))
  const left=new T.Matrix4(),right=new T.Matrix4()
  update()
  mesh.getMatrixAt(0,left)
  mesh.getMatrixAt(1,right)
  assert.ok(mesh.isInstancedMesh&&mesh.count===2&&!mesh.material.map)
  assert.ok(left.elements[2]<0&&right.elements[2]>0)
  assert.ok(left.elements[0]>right.elements[0])
  const contact=mesh.instanceColor.getX(0),soft=mesh.instanceColor.getY(0)
  a.position.y=.22
  update()
  assert.ok(mesh.instanceColor.getX(0)<contact*.35)
  assert.ok(mesh.instanceColor.getY(0)>soft*.5&&mesh.instanceColor.getY(0)<soft)
  a.position.y=0
  update()
  assert.equal(mesh.instanceColor.getX(0),contact)
  assert.equal(mesh.instanceColor.getY(0),soft)
})
