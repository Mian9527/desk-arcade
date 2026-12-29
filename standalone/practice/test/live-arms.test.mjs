import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {sample} from '../showcase.mjs'
import {attackPreview} from '../attack-preview.mjs'
import {weapons} from '../weapons.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createStage} from '../live/stage.mjs'
import {createScore} from '../showcase3d/arena/score.mjs'
import {createLiveHUD} from '../live/hud.mjs'

const ink={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
class Display{
  setSize(){}
  setPixelRatio(){}
  render(){}
  dispose(){}
}
function duel(side=0,demoAttack=true,id=0,type='hit',n=20){
  const unit=(uid,id,side,pos)=>({uid,id,side,pos,hp:100,max:100,mods:{},mp:0,range:3,damage:0,taken:0})
  const a=unit(1,id,side,side?29:26),b=unit(2,11,1-side,side?26:29)
  const before={units:[a,b],demoAttack}
  const after={units:[a,{...b,hp:100-n}],demoAttack}
  const fx=[{type,source:1,target:2,from:a.pos,to:b.pos,n,text:n?'':type==='miss'?'闪':'挡'}]
  const actions=[{type:'attack',uid:1,target:2,from:a.pos,to:b.pos,fx}]
  const match={live:true,frames:[{before,after,beat:1,actions}]}
  return {...createScore(match),match}
}

test('普攻命中前不报结果，命中时区分暴击、闪避、格挡',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const text=[]
  const c=new Proxy({fillText(s){text.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  for(const [type,n,label] of [['crit',36,'暴−36'],['miss',0,'闪'],['hit',0,'挡']]){
    const score=duel(0,true,0,type,n)
    await arena.prepare(score)
    const {impact}=score.beats[0].actions[0]
    const visible=time=>{
      text.length=0
      const ctx=score.at(time)
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      return text.includes(label)
    }
    assert.equal(visible(impact-.001),false)
    assert.equal(visible(impact),true,label)
  }
})

test('普攻试招贴近两边立牌，返回实战立即恢复共享镜头与棋盘坐标',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  async function project(demo){
    const score=duel(0,demo)
    await arena.prepare(score)
    const cells=arena.draw(score.at(0),{})
    return [cells[26].x,cells[29].x,cells[29].y]
  }
  const regular=await project(false)
  const [left,right,bottom]=await project(true)
  assert.ok(right-left>560&&left>220&&right<980)
  assert.ok(bottom>460&&bottom<650)
  assert.deepEqual(await project(false),regular)
})

test('普攻试招 双方篮球都由持球侧飞出，命中扣血，回拖到同一时刻还原同一投射物',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const side of [0,1]){
    const score=duel(side)
    await arena.prepare(score)
    const {impact}=score.beats[0].actions[0]
    function observe(time){
      const ctx=score.at(time)
      arena.draw(ctx,{})
      const objects=[]
      arena.scene.traverseVisible(o=>{
        if(o.name==='attack-shot')objects.push(o.getWorldPosition(new T.Vector3()))
      })
      return {objects,hp:ctx.units.get(2).hp}
    }
    const flight=observe(impact-.045)
    assert.equal(flight.objects.length,1)
    assert.equal(flight.hp,100)
    const arrival=observe(impact-.001).objects[0]
    assert.ok(arrival.distanceTo(arena.models.get(2).position)<.9)
    assert.ok((arrival.x-flight.objects[0].x)*(side?-1:1)>0)
    assert.equal(observe(impact).hp,80)
    assert.equal(observe(score.duration).objects.length,0)
    assert.deepEqual(observe(impact-.045),flight)
  }
})

test('58 件普攻按原画出手点取舍手持模型，投射与命中可逐帧回看',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const w of weapons){
    const {before,after}=attackPreview(w.id)
    const score=createLiveScore(before,after)
    await arena.prepare(score)
    const a=score.beats[0].actions.find(a=>a.type==='attack')
    const draw=q=>{
      arena.draw(score.at(a.start+(a.impact-a.start)*q),{})
      return arena.weapons.filter(v=>v.visible).map(v=>v.name)
    }
    const start=draw(.2)
    assert.equal(start.includes('attack-hand'),!w.origin,w.name)
    if(!w.origin)continue
    if(w.id===0){
      assert.ok(arena.models.get(a.uid).getObjectByName('held-ball').visible)
      assert.ok(!start.includes('attack-glow'))
    }else assert.ok(start.includes('attack-glow'),w.name)
    const flight=draw(.82)
    assert.ok(!flight.includes('attack-hand'),w.name)
    assert.ok(flight.includes(w.melee?'attack-arc':'attack-shot'),w.name)
    if(w.id===2){
      assert.equal(start.filter(n=>n==='attack-meter').length,5)
      assert.equal(draw(1.05).filter(n=>n==='attack-note').length,3)
    }
    assert.deepEqual(draw(.2),start,w.name)
  }
})

test('从掌心到飞行共用一只等径篮球，镜像独立，回拖复位',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=duel()
  for(const s of [score.match.frames[0].before,score.match.frames[0].after])s.units[1].id=0
  await arena.prepare(score)
  const {start,impact}=score.beats[0].actions[0]
  const draw=t=>arena.draw(score.at(start+t*(impact-start)),{})
  draw(.3499)
  const player=arena.models.get(1),other=arena.models.get(2)
  const ball=player.getObjectByName('held-ball'),mirror=other.getObjectByName('held-ball')
  const origin=ball.getWorldPosition(new T.Vector3()),size=ball.scale.clone()
  assert.notEqual(ball,mirror)
  assert.equal(ball.geometry,mirror.geometry)
  for(const t of [.3501,.4,.6,.95,.36]){
    draw(t)
    assert.equal(player.getObjectByName('attack-shot'),ball)
    assert.equal(other.getObjectByName('held-ball'),mirror)
    assert.ok(ball.visible&&mirror.visible)
    assert.ok(size.equals(ball.scale)&&size.x===size.y&&size.x===size.z)
    if(t===.3501)assert.ok(ball.getWorldPosition(new T.Vector3()).distanceTo(origin)<.005)
  }
  arena.draw(score.at(score.duration),{})
  assert.equal(player.getObjectByName('held-ball'),ball)
  assert.deepEqual(ball.position.toArray(),player.userData.ball)
})

test('马抱锅两拳同时蓄紫电，两道电弧先后伸出，只有一次伤害',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(3)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  assert.equal(a.fx.filter(e=>e.type==='hit'||e.type==='crit').length,1)
  function frame(p){
    const ctx=score.at(a.start+(a.impact-a.start)*p/.6)
    arena.draw(ctx,{})
    const meshes=arena.weapons.filter(m=>m.visible)
    assert.ok(!meshes.some(m=>m.name==='attack-hand'))
    const [left,right]=meshes.filter(m=>m.name==='attack-arc')
    assert.ok(left.position.x<right.position.x)
    return [left.scale.x,right.scale.x,ctx.units.get(a.target).hp]
  }
  const load=frame(.11),left=frame(.333),right=frame(.599)
  assert.ok(left[0]>load[0]*3&&right[1]>load[1]*2)
  assert.equal(left[1],load[1])
  assert.equal(right[0],load[0])
  assert.equal(load[2],right[2])
  assert.ok(frame(.601)[2]<load[2])
  assert.deepEqual(frame(.333),left)
})

test('雷菌只扔手中这一台手机，四招举机，回拖复原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const [kind,pair,motif] of [['attack'],['skill',null,'voice'],['cue',null,'band'],['duet',4,'screen'],['duet',12,'scan']]){
    const {before,after}=sample(4,kind,pair)
    const score=createLiveScore(before,after),a=score.beats[0].actions[0]
    await arena.prepare(score)
    arena.draw(score.at(0),{})
    const player=arena.models.get(a.uid),phone=player.getObjectByName('held-phone')
    const start=phone.position.clone(),size=phone.scale.clone()
    assert.equal(a.phone,motif)
    arena.draw(score.at(motif?a.release:a.impact*.74),{})
    assert.equal(player.getObjectByName(motif?'held-phone':'attack-shot'),phone)
    assert.deepEqual(phone.scale,size)
    assert.ok(phone.position.distanceTo(start)>.1)
    arena.draw(score.at(0),{})
    assert.deepEqual(phone.position,start)
    assert.equal(player.getObjectByName('held-phone'),phone)
  }
})

test('鸡皇只用原画权杖，亮杖、发蛋、碎壳可回拖，闪避不碎壳',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  for(const type of ['hit','miss']){
    const score=duel(0,true,1,type,type==='hit'?20:0)
    await arena.prepare(score)
    const {start,impact,finish}=score.beats[0].actions[0]
    function visible(time,reduced=false){
      arena.draw(score.at(time,reduced),{})
      const names=[]
      arena.scene.traverseVisible(o=>{if(o.name.startsWith('attack-'))names.push(o.name)})
      assert.ok(!names.includes('attack-hand'))
      return names
    }
    const glow=start+.36*(impact-start)
    assert.ok(visible(glow).includes('attack-glow'))
    const model=arena.models.get(1)
    const egg=model.getObjectByName('held-egg')
    const origin=egg.position.clone(),size=egg.scale.clone()
    assert.ok(egg.visible)
    assert.ok(visible(start+.7*(impact-start)).includes('attack-shot'))
    assert.equal(model.getObjectByName('attack-shot'),egg)
    assert.ok(!model.getObjectByName('held-egg'))
    assert.deepEqual(egg.scale,size)
    assert.ok(egg.position.distanceTo(origin)>.1)
    assert.equal(visible(impact+.25*(finish-impact)).includes('attack-shell'),type==='hit')
    assert.equal(egg.visible,false)
    visible(finish)
    assert.equal(egg.visible,true)
    assert.deepEqual(egg.position,origin)
    assert.deepEqual(visible(glow,true),[])
    assert.deepEqual(visible(glow),['attack-glow'])
  }
})

test('读谱人从谱本侧握住音叉，音符朝对手飞出，极简与倒放正确',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(54)
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const {start,impact,uid}=score.beats[0].actions.find(a=>a.type==='attack')
  function poses(p,reduced=false){
    const ctx=score.at(start+p*(impact-start),reduced)
    arena.draw(ctx,{})
    const objects={}
    arena.scene.traverseVisible(o=>{
      if(o.name.startsWith('attack-'))objects[o.name]=o.getWorldPosition(new T.Vector3())
    })
    return objects
  }
  const model=arena.models.get(uid)
  const handle=model.worldToLocal(poses(0)['attack-hand']).divideScalar(model.userData.height)
  assert.ok(handle.x<-.17&&handle.y>.28&&handle.y<.38)
  const note=poses(.7)['attack-shot']
  assert.ok(note.x>poses(.85)['attack-shot'].x)
  assert.ok(!poses(.7,true)['attack-shot'])
  assert.deepEqual(poses(.7)['attack-shot'],note)
})

test('实战收手后仍能辨认长柄器具，极简模式没有飞行物，不给印刷球叠加第二个球',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const score=duel(0,false,0)
  await arena.prepare(score)
  function observe(time,reduced){
    arena.draw(score.at(time,reduced),{})
    const objects=[]
    arena.scene.traverseVisible(o=>{
      if(o.name.startsWith('attack-'))objects.push(o.name)
    })
    return objects
  }
  assert.deepEqual(observe(score.duration,false),['attack-hand'])
  assert.ok(!observe(.19,true).includes('attack-shot'))
})
