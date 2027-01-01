import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {heroes} from '../roster.mjs'
import {bosses} from '../rivals.mjs'
import {printPath,loadPrint} from '../live/prints.mjs'
import {createPlateFactory} from '../showcase3d/arena/pieces.mjs'
import {arenaView,contactShadows} from '../showcase3d/arena/scene.mjs'
import {createVenue,redrawSpots} from '../showcase3d/arena/venue.mjs'
import {projectCells,hitCell,createStage} from '../live/stage.mjs'
import {start,step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createPlayer} from '../live/play.mjs'

test('原九张立牌沿用原稿，普通队员、队长和所有首领各有独立的印刷面，离线可重定位',async()=>{
  const ids=[...heroes.map(h=>h.id),...bosses.map(b=>b.face)]
  assert.equal(new Set(ids.map(printPath)).size,55)
  assert.equal(printPath(0),'showcase3d/player/standee-print.png')
  for(const id of [1,3,10,37,38,39,40,41])
    assert.equal(printPath(id),'showcase3d/arena/prints/u'+id+'.png')
  assert.equal(printPath(2),'art/u2.webp')
  assert.equal(printPath(4),'art/u4.webp')
  assert.equal(printPath(53),'art/u53.webp')
  assert.throws(()=>printPath(-1),RangeError)
  assert.equal(printPath(54),'art/u54.svg')
  assert.throws(()=>printPath(55),RangeError)
  assert.throws(()=>printPath('1'),RangeError)
  class Asset{
    decode(){this.decoded=true;return Promise.resolve()}
  }
  const image=await loadPrint(2,{'art/u2.webp':'blob:test-print'},Asset)
  assert.equal(image.src,'blob:test-print')
  assert.equal(image.decoded,true)
  assert.ok((await loadPrint(53,{},Asset)).src.endsWith('/practice/art/u53.webp'))
})

const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}

function practice(){
  return step(step(start('view',23,'studio'),'pick',0),'setBoss',1)
}

test('练习生同一席位升星、镜像同场与倒带使用各自的印刷面',async t=>{
  const loads=[]
  const stage=createStage({...T,WebGLRenderer:Display},{canvas:{},venue:new T.Group(),
    load:async(id,star)=>{if(id===0)loads.push(star);return ink}})
  t.after(()=>stage.dispose())
  const score=createLiveScore(null,practice()),units=score.match.frames[0].after.units
  const actor=units.find(u=>u.id===0&&!u.side)
  const mirror=units.find(u=>u.side)
  Object.assign(mirror,{id:0,star:3})
  const maps=[]
  for(const star of [1,2,3,1]){
    actor.star=star
    await stage.prepare(score)
    const m=stage.models.get(actor.uid)
    assert.equal(m.userData.printTier,star)
    const texture=uid=>stage.models.get(uid).getObjectByName('uv-print').material.map
    assert.equal(texture(actor.uid)===texture(mirror.uid),star===3)
    maps.push(texture(actor.uid))
  }
  assert.equal(maps[0],maps[3])
  assert.equal(new Set(maps).size,3)
  assert.deepEqual(loads.sort(),[1,2,3])
  assert.equal(printPath(0,2),'art/rookie-2.webp')
  assert.equal(printPath(0,3),'art/rookie-3.webp')
  assert.equal(printPath(2,2),'art/voice-2.webp')
  assert.equal(printPath(2,3),'art/voice-3.webp')
  assert.equal(printPath(3,2),'art/horse-2.webp')
  assert.equal(printPath(3,3),'art/horse-3.webp')
  assert.equal(printPath(4,1),'art/u4.webp')
  assert.equal(printPath(4,2),'art/lei-2.webp')
  assert.equal(printPath(4,3),'art/lei-3.webp')
  assert.equal(printPath(5,3),'art/bottle-3.webp')
  assert.equal(printPath(6,3),'art/melon-3.webp')
  assert.equal(printPath(12,3),printPath(12))
  assert.equal(printPath(1,3),'art/emperor-3.webp')
  assert.equal(printPath(1,2),'art/emperor-2.webp')
  mirror.id=1
  actor.star=3
  for(const star of [3,2,1,3]){
    mirror.star=star
    await stage.prepare(score)
    const king=stage.models.get(mirror.uid)
    assert.equal(king.userData.printTier,star)
    assert.notEqual(king.getObjectByName('uv-print').material.map,maps[star-1])
    if(star>1){
      stage.draw(score.at(0),{})
      assert.equal(king.getObjectByName('held-egg').material.uniforms.blue.value,star===2)
    }
  }
})

class Display{
  setSize(w,h){this.size=[w,h]}
  setPixelRatio(ratio){this.ratio=ratio}
  render(scene,camera){this.scene=scene;this.camera=camera}
  dispose(){this.disposed=true}
}

test('球场着色器准备中关闭，已释放的图形资源不会再被定时器访问',async()=>{
  const started=Promise.withResolvers(),driver=Promise.withResolvers()
  let late=0
  class SlowRenderer extends Display{
    compile(){started.resolve()}
    // Three r160 的异步预热不会随 dispose 结束，驱动响应可能晚于离场。
    async compileAsync(){
      this.compile()
      await driver.promise
      if(this.disposed)late++
    }
  }
  const stage=createStage({...T,WebGLRenderer:SlowRenderer},{canvas:{},load:async()=>ink,venue:new T.Group()})
  const preparation=stage.prepare(createLiveScore(null,practice()))
  await started.promise
  stage.dispose()
  driver.resolve()
  assert.equal(await preparation,false)
  assert.equal(late,0)
  assert.equal(stage.renderer.disposed,true)
})

test('关闭试招后立刻重开，未返回的图稿不阻塞新场，晚到的错误也不能清掉新图稿',async()=>{
  const pending=Promise.withResolvers(),score=createLiveScore(null,practice())
  let calls=0
  const stage=createStage({...T,WebGLRenderer:Display},{canvas:{},venue:new T.Group(),load:async id=>{
    if(id===0&&++calls===1)return pending.promise
    return ink
  }})
  let status
  const old=stage.prepare(score).then(value=>{status=value})
  await new Promise(resolve=>setImmediate(resolve))
  stage.cancel()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(status,false)
  const retry=stage.prepare(score)
  assert.equal(calls,2)
  assert.equal(await retry,true)
  pending.reject(Error('旧请求已关闭'))
  await old
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(await stage.prepare(score),true)
  assert.equal(calls,2)
  stage.dispose()
})

// 只替代浏览器绘制边界和单调时钟，使用真实规则、分镜、Three.js 模型与投影。
function runtime(){
  let now=0,id=0
  const frames=new Map(),document=new EventTarget()
  document.hidden=false
  document.createElement=()=>Object.assign(new EventTarget(),{style:{},setAttribute(){},remove(){}})
  const media=Object.assign(new EventTarget(),{matches:true})
  const env={document,performance:{now:()=>now},matchMedia:()=>media,
    requestAnimationFrame(cb){frames.set(++id,cb);return id},
    cancelAnimationFrame(handle){frames.delete(handle)},
    ResizeObserver:class{observe(){}disconnect(){}}
  }
  function host(){
    return {clientWidth:1200,clientHeight:810,replaceChildren(...nodes){this.children=nodes},
      getBoundingClientRect:()=>({left:50,top:24,width:1200,height:810})}
  }
  function time(ms){
    now+=ms
    const copy=[...frames.values()]
    frames.clear()
    for(const cb of copy)cb(now)
  }
  function hidden(value){
    document.hidden=value
    document.dispatchEvent(new Event('visibilitychange'))
  }
  return {env,host,time,hidden,frames}
}

test('实战点选依据屏幕上的立牌，途中尚未落格、升空暴扣也能打开本人资料',async()=>{
  const {env,time,host}=runtime()
  let stage
  const player=createPlayer(canvas=>stage=createStage({...T,WebGLRenderer:Display},{
    canvas,load:async()=>ink,venue:new T.Group()
  }),()=>({update(){},dispose(){}}),{},env)
  const container=host()
  function hit(id){
    const model=stage.models.get(id)
    const p=stage.project(model.localToWorld(new T.Vector3(0,.68,-.116).multiplyScalar(model.userData.height)))
    return player.pointAt(p.x+50,p.y+24,true)
  }
  const before=step(practice(),'fight'),after=step(before,'tick')
  await player.show(container,before,after,{detail:'focus'})
  assert.equal(hit(-1),22)
  time(300)
  assert.equal(hit(-1),22)
  time(95)
  assert.equal(hit(-1),13)
  const next=step(after,'tick')
  await player.show(container,next,step(next,'tick'),{detail:'focus'})
  time(659)
  assert.equal(hit(1),18)
  player.dispose()
})

test('倍速、暂停、后台隐藏、重绘 DOM 都不跳拍，主动聚焦时保留暴扣，极简和静止定位不重复报招',async()=>{
  const {env,time,hidden,host,frames}=runtime()
  const events=[],projections=[],renders=[],stages=[]
  const player=createPlayer(canvas=>{
    const stage=createStage({...T,WebGLRenderer:Display},{canvas,load:async()=>ink,venue:new T.Group()})
    stages.push(stage)
    return stage
  },()=>({update(ctx){renders.push(ctx)},dispose(){}}),{
    onProject(cells,host){projections.push([cells,host])},
    onFrame(ctx,previous){events.push([ctx.time,previous])}
  },env)
  const plan=practice(),a=host(),b=host()
  await player.show(a,null,plan)
  assert.equal(frames.size,0)
  assert.equal(events.length,0)
  const target=projections.at(-1)[0][18]
  assert.equal(player.pointAt(50+target.x,24+target.y),18)
  assert.equal(player.pointAt(50+target.face[0],24+target.face[1],true),18)
  player.update({selected:18})
  player.update({hover:2})
  assert.equal(frames.size,1)
  time(10)
  assert.equal(projections.length,1)
  assert.equal(frames.size,0)
  let prior=step(step(plan,'fight'),'tick')
  prior=step(prior,'tick')
  const next=step(prior,'tick')
  const clip=createLiveScore(prior,next)
  const dunk=clip.beats[0].actions.find(a=>a.dunk)
  const initial=await player.show(a,prior,next,{speed:1,detail:'focus'})
  assert.equal(initial.duration,clip.duration*1000)
  assert.deepEqual(events,[[0,-1]])
  time(dunk.peak*1000)
  assert.ok(stages[0].models.get(dunk.uid).position.y>2)
  const stop=player.update({paused:true})
  time(3000)
  const again=await player.show(b,prior,next,{paused:true})
  assert.equal(again.remaining,stop.remaining)
  assert.equal(projections.at(-1)[1],b)
  assert.equal(stages.length,1)
  assert.equal(a.children[0],b.children[0])
  assert.equal(events.length,2)
  player.update({paused:false,speed:2})
  time(80)
  assert.ok(Math.abs(renders.at(-1).time-dunk.peak-.16)<.0001)
  hidden(true)
  time(60000)
  assert.equal(frames.size,0)
  hidden(false)
  time(50)
  assert.ok(Math.abs(renders.at(-1).time-dunk.peak-.26)<.0001)
  assert.equal(events.length,4)
  player.update({detail:'quiet'})
  time(0)
  assert.equal(renders.at(-1).reduced,true)
  assert.equal(events.length,4)
  await player.show(b,null,prior,{instant:true})
  time(1000)
  assert.equal(events.length,4)
  assert.equal(frames.size,0)
  player.hide()
  assert.equal(player.pointAt(50+target.x,24+target.y),null)
  await player.show(a,null,plan)
  assert.equal(stages.length,1)
  player.dispose()
  assert.equal(frames.size,0)
  assert.ok(stages[0].renderer.disposed)
})

test('双方暴扣同时在空中，各自握球、对筐、落地，回拖复原两条弹道',async t=>{
  const prior=step(step(step(practice(),'fight'),'tick'),'tick')
  const score=createLiveScore(prior,step(prior,'tick'))
  const [first,second]=score.beats[0].actions.filter(a=>a.dunk)
  assert.notEqual(first.side,second.side)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1920,1080)
  await arena.prepare(score)
  function positions(time,reduced=false){
    const ctx=score.at(time,reduced)
    arena.draw(ctx,{})
    const balls=[],rims=[]
    arena.scene.traverseVisible(m=>{
      if(m.name==='dunk-ball')balls.push(m.getWorldPosition(new T.Vector3()))
      if(m.name==='dunk-rim')rims.push(m.getWorldPosition(new T.Vector3()))
    })
    return {balls,rims}
  }
  const time=(second.rise+first.impact)/2
  const mid=positions(time)
  assert.equal(mid.balls.length,2)
  assert.equal(mid.rims.length,2)
  assert.ok(mid.balls[0].distanceTo(mid.balls[1])>.2)
  for(const a of [first,second]){
    const actor=arena.models.get(a.uid)
    assert.ok(actor.visible&&actor.position.y>1)
    const base=actor.getObjectByName('court-base')
    assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<.001)
    const hand=actor.localToWorld(new T.Vector3(...actor.userData.ball))
    assert.ok(mid.balls.some(ball=>ball.distanceTo(hand)<.001))
  }
  for(const a of [first,second]){
    const {balls,rims}=positions(a.impact)
    const cell=arena.point(a.to)
    const rim=rims.find(r=>Math.hypot(r.x-cell.x,r.z-cell.z)<.2)
    assert.ok(rim&&balls.some(ball=>ball.distanceTo(rim)<.001))
    const actor=arena.models.get(a.uid),base=actor.getObjectByName('court-base')
    assert.ok(base.getWorldPosition(new T.Vector3()).distanceTo(arena.point(a.from))<.001)
    assert.ok(Math.abs(actor.position.x-rim.x)>actor.userData.radius+.34)
    assert.ok(actor.userData.slamPose.hands.some(({hand})=>Math.hypot(
      hand[0]-actor.userData.slamPose.ball[0],hand[1]-actor.userData.slamPose.ball[1])<.21))
  }
  assert.deepEqual(positions(time,true),{balls:[],rims:[]})
  assert.deepEqual(positions(score.duration),{balls:[],rims:[]})
  for(const a of [first,second]){
    const actor=arena.models.get(a.uid)
    assert.equal(actor.userData.ball,actor.userData.restGrip)
    assert.ok(actor.getObjectByName('court-base').matrixAutoUpdate)
  }
  assert.deepEqual(positions(time),mid)
})

test('边线暴扣先平滑拉开镜头，开拍、结拍与静态站位镜头一致',async()=>{
  const plan=step(practice(),'move',[18,3])
  const prior=step(step(step(plan,'fight'),'tick'),'tick')
  const score=createLiveScore(prior,step(prior,'tick'))
  assert.equal(score.beats[0].actions.find(a=>a.dunk).from,3)
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  arena.resize(1920,1080)
  const rest=arena.camera.fov
  await arena.prepare(score)
  let previous=rest,maxDelta=0
  for(let i=0;i<=Math.ceil(score.duration*60);i++){
    arena.draw(score.at(i/60),{})
    const fov=arena.camera.fov
    maxDelta=Math.max(maxDelta,Math.abs(previous-fov))
    previous=fov
    for(const m of arena.models.values())if(m.visible){
      const top=m.position.clone().add(new T.Vector3(0,m.userData.height*m.scale.y,-.17))
      assert.ok(arena.project(top).y>108)
    }
  }
  assert.equal(arena.camera.fov,rest)
  assert.ok(maxDelta<.25,'最大单帧变焦 '+maxDelta)
  arena.dispose()
})

test('慢速载入途中离开、连续切换首领或载入失败，再次打开时只显示最后一次选中的阵容',async()=>{
  const {host,env,frames}=runtime()
  const first=practice(),second=step(first,'setBoss',3)
  const old=Promise.withResolvers()
  let arena,retry=true
  const load=async id=>{
    if(id===46)return old.promise
    if(id===48&&retry){retry=false;throw Error('图稿未完成')}
    return ink
  }
  const results=[],errors=[]
  const player=createPlayer(canvas=>{
    arena=createStage({...T,WebGLRenderer:Display},{canvas,load,venue:new T.Group()})
    return arena
  },()=>({update(ctx){results.push(ctx.units.get(-99).id)},dispose(){}}),{onError:e=>errors.push(e.message)},env)
  const a=player.show(host(),null,first)
  player.hide()
  old.resolve(ink)
  await a
  assert.equal(arena.models.size,0)
  const failed=await player.show(host(),null,second)
  assert.equal(failed.duration,0)
  assert.deepEqual(errors,['图稿未完成'])
  const previous=player.show(host(),null,first)
  const latest=player.show(host(),null,second)
  await Promise.all([latest,previous])
  assert.deepEqual(results,[48])
  assert.equal(arena.models.get(-99).userData.id,48)
  assert.equal(frames.size,0)
  player.dispose()
})

test('玩家移位、首领、开场和逐拍暴扣复用同一场地，回看换阵也不重复请求或销毁共用资源',async()=>{
  const plan=practice()
  const moved=step(plan,'move',[18,17])
  const requests=new Set()
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},venue:new T.Group(),
    load:async id=>{assert.ok(!requests.has(id));requests.add(id);return ink}})
  const renderer=arena.renderer
  arena.resize(1200,810)
  const place=async state=>{
    const score=createLiveScore(null,state)
    await arena.prepare(score)
    return arena.draw(score.at(0),{selected:17,hover:34})
  }
  const cells=await place(plan)
  assert.equal(cells[18].uid,1)
  assert.equal(cells.find(c=>c.uid===-99).id,46)
  const captain=arena.models.get(1)
  const print=captain.getObjectByName('uv-print').material.map
  let removed=0
  print.addEventListener('dispose',()=>removed++)
  assert.equal((await place(moved))[17].uid,1)
  assert.equal(arena.models.get(1),captain)
  assert.equal(captain.position.x,-2.5)
  assert.equal(arena.scene.getObjectByName('selection').position.x,-2.5)
  assert.equal(arena.scene.getObjectByName('hover').position.z,1.5)
  let state=plan,dunked=false
  while(!dunked&&['plan','battle'].includes(state.phase)){
    const next=step(state,state.phase==='plan'?'fight':'tick')
    const score=createLiveScore(state,next)
    await arena.prepare(score)
    for(const action of score.beats[0].actions){
      if(!action.dunk||action.side!==0)continue
      const ball=arena.scene.getObjectByName('dunk-ball')
      arena.draw(score.at(action.peak),{})
      assert.ok(ball.visible&&captain.position.y>2)
      arena.draw(score.at(action.impact),{})
      const rim=arena.scene.getObjectByName('dunk-rim').getWorldPosition(new T.Vector3())
      assert.ok(ball.getWorldPosition(new T.Vector3()).distanceTo(rim)<.001)
      arena.draw(score.at(action.peak,true),{})
      assert.equal(captain.position.y,0)
      arena.draw(score.at(action.finish),{})
      assert.equal(captain.position.y,0)
      dunked=true
    }
    arena.draw(score.at(score.duration),{})
    assert.equal(arena.scene.getObjectByName('selection').visible,false)
    for(const u of next.fight.units){
      const model=arena.models.get(u.uid)
      assert.equal(model.visible,u.hp>0)
      if(u.hp>0)assert.ok(model.position.distanceTo(arena.point(u.pos))<.001)
    }
    state=next
  }
  assert.ok(dunked)
  arena.resize(1600,1080)
  const rewind=await place(plan)
  assert.ok(rewind[18].x>cells[18].x)
  assert.equal(arena.renderer,renderer)
  assert.deepEqual(renderer.size,[1600,1080])
  assert.equal(removed,0)
  arena.dispose()
  assert.equal(removed,1)
  assert.equal(renderer.disposed,true)
})

test('换月和回看只重绘现有球场上的橙色加成格，阵营和篮架保持不动',()=>{
  const spots=[]
  const brush=new Proxy({
    createLinearGradient(x,y){
      return {addColorStop(i,color){if(color==='#f4ac54')spots.push(y*8+x)}}
    }
  },{get:(c,key)=>c[key]??(()=>{})})
  const texture=new T.CanvasTexture({width:1600,height:1200,getContext:()=>brush})
  const venue=createVenue(T,texture,new T.Texture())
  const rim=venue.getObjectByName('goal')
  const before=texture.version
  redrawSpots(venue,[1,26])
  assert.deepEqual(spots,[1,26])
  spots.length=0
  redrawSpots(venue,[3,40])
  assert.deepEqual(spots,[3,40])
  assert.equal(venue.getObjectByName('goal'),rim)
  assert.equal(texture.version,before+2)
})

test('空阵进入球场后随时补位、召唤、复活，阴影与画面可见单位同步',()=>{
  const models=new Map()
  const shadows=contactShadows(T,models,48)
  for(let i=0;i<32;i++){
    const m=new T.Group()
    m.userData.radius=.38
    m.position.x=i%8
    models.set(i,m)
  }
  shadows.update()
  const matrix=new T.Matrix4()
  shadows.mesh.getMatrixAt(31,matrix)
  assert.equal(shadows.mesh.count,32)
  assert.equal(matrix.elements[12],7)
  models.get(31).visible=false
  shadows.update()
  assert.equal(shadows.mesh.count,31)
})

test('斜俯视桌面下 48 个地块中心及四个内角可精确拖放，直接抓脸与判定落地分开',()=>{
  const view=arenaView(T)
  const unit={id:0,uid:13,pos:9,side:0,hp:350}
  const models=new Map([[unit.uid,createPlateFactory(T)(unit,ink)]])
  const units=[unit,{...unit,uid:14,pos:1,hp:0}]
  for(const [width,height] of [[1200,810],[1600,1080],[1920,1080],[2560,1440]]){
    view.resize(width,height)
    const cells=projectCells({...view,models},units)
    assert.equal(cells.length,48)
    for(const {pos,x,y,points} of cells){
      assert.equal(hitCell(cells,x,y),pos)
      assert.ok(points[1][0]-points[0][0]>80)
      assert.ok(points[3][1]-points[0][1]>60)
      for(const [a,b] of points){
        assert.ok(a>0&&a<width&&b>0&&b<height)
        assert.equal(hitCell(cells,a*.98+x*.02,b*.98+y*.02),pos)
      }
    }
    const face=cells[9].face
    assert.equal(cells[1].face,null)
    assert.ok(cells[9].head[1]<face[1]&&face[1]<cells[9].y)
    assert.equal(hitCell(cells,...face),1)
    assert.equal(hitCell(cells,...face,true),9)
    assert.equal(hitCell(cells,0,0,true),null)
    assert.equal(hitCell(cells,width,height),null)
    assert.equal(hitCell(cells,NaN,20),null)
  }
})

test('队伍替换、分身或镜像再次登场，共用原剪影和印刷面，底座阵营和动作互相独立',()=>{
  const make=createPlateFactory(T)
  const a=make({id:0,side:0},ink)
  const b=make({id:0,side:1},ink)
  b.position.x=-2
  assert.equal(a.position.x,0)
  for(const name of ['uv-print','acrylic-cut','court-base'])
    assert.equal(a.getObjectByName(name).geometry,b.getObjectByName(name).geometry)
  assert.equal(a.getObjectByName('uv-print').material.map,b.getObjectByName('uv-print').material.map)
  assert.notEqual(a.getObjectByName('court-base').material,b.getObjectByName('court-base').material)
  const boss=make({id:53,side:1},ink)
  assert.notEqual(b.getObjectByName('uv-print').material.map,boss.getObjectByName('uv-print').material.map)
})
