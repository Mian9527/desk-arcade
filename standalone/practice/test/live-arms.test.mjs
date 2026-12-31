import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'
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

test('暴扣镜头内金话筒的普攻唱片继续飞行，回拖能复现弹道',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before}=sample(0)
  before.fight.units.find(u=>!u.side&&u.id===29).tempo=100
  const score=createLiveScore(before,step(before,'tick'))
  const [cast,shot]=score.beats[0].actions
  assert.ok(cast.dunk)
  assert.equal(shot.type,'attack')
  assert.equal(shot.id,29)
  await arena.prepare(score)
  function flight(q){
    const ctx=score.at(shot.start+q*(shot.impact-shot.start))
    assert.equal(ctx.focus,cast)
    arena.draw(ctx,{})
    const discs=arena.weapons.filter(o=>o.visible&&o.name==='attack-shot')
    assert.equal(discs.length,1)
    return discs[0].position.clone()
  }
  const early=flight(.64),late=flight(.88)
  assert.ok(early.distanceTo(late)>.1)
  assert.deepEqual(flight(.64),early)
})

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
    }else assert.equal(start.includes('attack-glow'),!['bamboo','claw','comb','sword','silk','pan'].includes(w.shape),w.name)
    const wig=w.shape==='comb'?arena.models.get(a.uid).getObjectByName('held-wig'):null
    const street=w.shape==='hoop'?arena.models.get(a.uid).getObjectByName('held-streetball'):null
    const scale=street?.scale.clone()
    const flight=draw(.82)
    if(w.shape==='hoop'){
      assert.equal(street.name,'attack-shot')
      assert.ok(street.visible)
      assert.deepEqual(street.scale,scale)
      assert.equal(flight.filter(name=>name==='attack-shot').length,1)
      draw(1.08)
      assert.ok(!street.visible)
      draw(.2)
      assert.ok(street.visible&&street.name==='held-streetball')
    }
    assert.ok(!flight.includes('attack-hand'),w.name)
    if(w.shape==='eggshell'){
      const model=arena.models.get(a.uid)
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      draw(.42)
      const back=model.position.x
      assert.ok(model.scale.y<.9)
      const hit=draw(1)
      assert.ok(hit.includes('attack-spark'))
      assert.ok(model.position.x>back+.25&&model.rotation.z<-.6)
      draw(1+.79*(a.finish-a.impact)/(a.impact-a.start))
      assert.ok(model.rotation.z>0)
    }else if(w.shape==='comb'){
      assert.equal(wig.name,'attack-wig')
      assert.equal(flight.filter(n=>n==='attack-wig').length,1)
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      draw(1)
      const pos=arena.models.get(a.target).worldToLocal(wig.getWorldPosition(new T.Vector3()))
      assert.ok(pos.y>arena.models.get(a.target).userData.height*.62)
      draw(1+.98*(a.finish-a.impact)/(a.impact-a.start))
      assert.equal(wig.name,'held-wig')
      assert.ok(wig.visible)
    }else if(w.shape==='silk'){
      const model=arena.models.get(a.uid),sleeves=[0,1].map(i=>model.getObjectByName('dance-sleeve-'+i))
      assert.ok(!flight.includes('attack-shot'))
      draw(.56)
      assert.ok(sleeves[0].rotation.z<-1&&sleeves[1].rotation.z>1)
      draw(1)
      assert.ok(sleeves.every(m=>m.rotation.z===0))
    }else if(w.shape==='sword'){
      assert.ok(!flight.includes('attack-shot'))
      assert.ok(draw(1).includes('attack-spark'))
    }else if(w.shape==='drill'){
      const model=arena.models.get(a.uid),h=model.userData.height
      const pods=[0,1].map(i=>model.getObjectByName('wing-pod-'+i))
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      assert.ok(pods.every(p=>p.visible&&p.position.y>.8*h))
      assert.ok(draw(1).includes('attack-spark'))
      draw(1+.99*(a.finish-a.impact)/(a.impact-a.start))
      assert.ok(pods.every(p=>Math.abs(p.position.y/h-.535)<.001))
    }else if(w.shape==='bamboo'||w.shape==='claw'){
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      assert.ok(draw(1).includes('attack-spark'))
    }else if(w.shape==='pan'){
      const meal=arena.models.get(a.uid).userData.meal
      assert.ok(!meal.visible&&!flight.includes('attack-shot'))
      draw(1+.85*(a.finish-a.impact)/(a.impact-a.start))
      assert.ok(meal.visible)
    }else if(w.id>=20&&w.melee){
      assert.ok(!flight.includes('attack-arc')&&!flight.includes('attack-shot'))
      assert.ok(draw(1).includes('attack-spark'))
    }else assert.ok(flight.includes(w.melee?'attack-arc':'attack-shot'),w.name)
    if(w.id===2){
      assert.equal(start.filter(n=>n==='attack-meter').length,5)
      assert.equal(draw(1.05).filter(n=>n==='attack-note').length,3)
    }
    assert.deepEqual(draw(.2),start,w.name)
  }
})

test('鸽子导演把手里的信逐折展开，贴脸停留后复位，倒放不产生副本',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(13),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  const draw=(q,r=0)=>arena.draw(score.at(a.start+(a.impact-a.start)*q+(a.finish-a.impact)*r),{})
  draw(.1)
  const source=arena.models.get(a.uid),target=arena.models.get(a.target)
  const letter=source.getObjectByName('held-letter')
  assert.ok(letter.visible&&letter.children.every(f=>!f.visible))
  const startAngle=letter.rotation.z
  draw(.23)
  assert.ok(letter.rotation.z>startAngle+.15)
  const base=source.getObjectByName('court-base')
  assert.ok(new T.Vector3(0,1,0).applyQuaternion(base.getWorldQuaternion(new T.Quaternion())).y>.99999)
  draw(.52)
  assert.equal(letter.name,'attack-shot')
  assert.deepEqual(letter.children.map(f=>f.visible),[true,false])
  draw(.78)
  assert.ok(letter.children.every(f=>f.visible))
  assert.deepEqual(arena.weapons.filter(m=>m.name==='attack-shot'),[letter])
  draw(1,.32)
  const local=target.worldToLocal(letter.getWorldPosition(new T.Vector3()))
  assert.ok(letter.visible&&local.y>target.userData.height*.6)
  assert.ok(letter.children.every(f=>Math.abs(f.rotation.x)<.001))
  draw(1,.55)
  const sliding=target.worldToLocal(letter.getWorldPosition(new T.Vector3()))
  assert.ok(letter.visible&&sliding.y<local.y-.18*target.userData.height)
  draw(1,.71)
  assert.ok(!letter.visible)
  draw(.1)
  assert.equal(source.getObjectByName('held-letter'),letter)
  assert.ok(letter.visible&&letter.children.every(f=>!f.visible))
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

test('电音龙虾两只原画钳子先后张开、咬合，右钳命中时只结算一次，回拖复位',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=attackPreview(15),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions.find(a=>a.type==='attack')
  assert.equal(a.fx.filter(e=>e.type==='hit'||e.type==='crit').length,1)
  const hands=arena.models.get(a.uid).children.filter(m=>m.children[0]?.name==='claw-jaw')
  assert.equal(hands.length,2)
  function draw(q){
    const ctx=score.at(a.start+(a.impact-a.start)*q)
    arena.draw(ctx,{})
    const pose=hands.map(m=>({x:m.getWorldPosition(new T.Vector3()).x,gap:Math.abs(m.children[0].rotation.z-m.children[1].rotation.z)}))
    return {pose,hp:ctx.units.get(a.target).hp}
  }
  const idle=draw(0),left=draw(.35),first=draw(.49),right=draw(.86),second=draw(1)
  assert.ok(left.pose[0].gap>.7&&first.pose[0].gap<.2)
  assert.ok(right.pose[1].gap>.7&&second.pose[1].gap<.2)
  assert.ok(first.pose[0].x>first.pose[1].x&&second.pose[1].x>idle.pose[1].x)
  assert.equal(first.hp,idle.hp)
  assert.ok(second.hp<first.hp)
  assert.deepEqual(draw(.35),left)
  assert.deepEqual(draw(0),idle)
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

test('橙龙原画出拳，命中才弹出 DUANG，闪避和倒带不留字',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const words=[]
  const c=new Proxy({fillText(s){words.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  for(const type of ['hit','miss']){
    const score=duel(0,true,8,type,type==='miss'?0:30)
    await arena.prepare(score)
    const {impact}=score.beats[0].actions[0]
    const draw=time=>{
      const ctx=score.at(time)
      words.length=0
      arena.draw(ctx,{})
      hud.update(ctx,{width:1200,height:800})
      assert.ok(!arena.weapons.some(o=>o.visible&&o.name==='attack-hand'))
      return words.includes('DUANG!')
    }
    assert.equal(draw(impact-.01),false)
    assert.equal(draw(impact+.055),type==='hit')
    assert.equal(draw(0),false)
    assert.equal(arena.models.get(1).userData.swing,0)
  }
})

test('藤歌儿从嘴边吼出金色音符，光角和胡须震动可回拖，收招复原',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const {before,after}=sample(7,'attack'),score=createLiveScore(before,after)
  await arena.prepare(score)
  const a=score.beats[0].actions[0],singer=arena.models.get(a.uid)
  function frame(q,reduced=false){
    arena.draw(score.at(a.start+q*(a.impact-a.start),reduced),{})
    const active=arena.weapons.filter(o=>o.visible)
    assert.ok(!active.some(o=>o.name==='attack-hand'))
    const {hornLight,vibrato}=singer.userData
    return {hornLight,vibrato,shots:active.filter(o=>o.name==='attack-shot').map(o=>o.position.clone())}
  }
  const idle=frame(0)
  assert.equal(idle.hornLight,0)
  const charge=frame(.32)
  assert.ok(charge.hornLight>.9)
  assert.equal(charge.shots.length,0)
  const start=frame(23/60+.0001)
  assert.equal(start.shots.length,1)
  const h=singer.userData.height
  const mouth=arena.project(singer.localToWorld(new T.Vector3(-.041*h,.706*h,-.16*.706*h)))
  const wave=arena.project(start.shots[0])
  assert.ok(Math.hypot(mouth.x-wave.x,mouth.y-wave.y)<4)
  const flight=frame(.72)
  assert.ok(Math.abs(flight.vibrato)>.1)
  assert.equal(flight.shots.length,1)
  assert.deepEqual(frame(.72,true),idle)
  assert.deepEqual(frame(1.6),idle)
  assert.deepEqual(frame(.72),flight)
})

test('瓜保熟从嘴边只吐一颗瓜籽，合拍从双方入口播放，回看与结算一致',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const words=[]
  const c=new Proxy({fillText(s){words.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  function draw(ctx){
    words.length=0
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return arena.weapons.filter(o=>o.visible&&o.name==='attack-shot')
  }
  const {before,after}=sample(6,'attack')
  const score=createLiveScore(before,after),a=score.beats[0].actions[0]
  await arena.prepare(score)
  assert.equal(weapons[6].shot,'pip')
  assert.equal(draw(score.at(a.release-.004)).length,0)
  const shots=draw(score.at(a.release+.0001))
  assert.equal(shots.length,1)
  assert.ok(words.includes('噗！'))
  const model=arena.models.get(a.uid),h=model.userData.height
  const mouth=arena.project(model.localToWorld(new T.Vector3(-.004*h,.676*h,-.16*.676*h)))
  const shot=arena.project(shots[0].position)
  assert.ok(Math.hypot(shot.x-mouth.x,shot.y-mouth.y)<4)
  assert.equal(draw(score.at(a.impact+.01)).length,0)
  assert.equal(draw(score.at(a.release+.02,true)).length,0)
  for(const [id,kind,pair,market] of [[6,'skill',null,'split'],[6,'cue',null,'share'],
      [6,'duet',6,'tap'],[5,'duet',6,'tap'],[6,'duet',12,'weigh'],[4,'duet',12,'weigh']]){
    const take=sample(id,kind,pair),s=createLiveScore(take.before,take.after)
    await arena.prepare(s)
    const move=s.beats[0].actions[0]
    assert.equal(move.market,market)
    const at=move.impact+.06
    draw(s.at(at))
    const labels=words.slice()
    assert.ok(labels.includes(({split:'保熟！',share:'生瓜蛋子！',tap:'熟了！',weigh:'少秤！'})[market]))
    draw(s.at(s.duration))
    draw(s.at(at))
    assert.deepEqual(words,labels)
  }
})

test('歌瓶七招按实际搭档配音，命中跟读，闪避和倒带不留回声',async t=>{
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},load:async()=>ink,venue:new T.Group()})
  t.after(()=>arena.dispose())
  arena.resize(1200,800)
  const words=[]
  const c=new Proxy({fillText(s){words.push(s)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({arena,canvas:{getContext:()=>c}})
  const read=ctx=>{
    words.length=0
    arena.draw(ctx,{})
    hud.update(ctx,{width:1200,height:800})
    return words.slice()
  }
  for(const [kind,pair,label] of [['skill',null,'我来配！'],['cue',null,'◀◀'],['duet',3,'啪！'],
      ['duet',5,'嘀！'],['duet',6,'咚！'],['duet',13,'L 啊']]){
    const {before,after}=sample(5,kind,pair),score=createLiveScore(before,after)
    await arena.prepare(score)
    const a=score.beats[0].actions[0]
    const time=pair===3?a.impact+.065:a.rise+.18
    assert.ok(read(score.at(time)).includes(label),label)
    assert.ok(!read(score.at(time,true)).includes(label))
  }
  for(const type of ['hit','miss']){
    const score=duel(0,true,5,type,type==='miss'?0:12)
    await arena.prepare(score)
    const {impact}=score.beats[0].actions[0]
    const start=read(score.at(impact*.5))
    assert.ok(start.includes('啊！'))
    assert.equal(arena.weapons.filter(o=>o.visible&&o.name==='attack-ear').length,2)
    assert.equal(read(score.at(impact+.045)).includes('啊！'),type==='hit')
    assert.deepEqual(read(score.at(impact*.5)),start)
  }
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

test('读谱人从原画的谱本发光，音符朝对手飞出，极简与倒放正确',async t=>{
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
  assert.ok(!poses(.2)['attack-hand'])
  const handle=model.worldToLocal(poses(.2)['attack-glow']).divideScalar(model.userData.height)
  assert.ok(Math.abs(handle.x)<.01&&handle.y>.28&&handle.y<.38)
  const note=poses(.7)['attack-shot']
  assert.ok(note.x>poses(.85)['attack-shot'].x)
  assert.ok(!poses(.7,true)['attack-shot'])
  assert.deepEqual(poses(.7)['attack-shot'],note)
})

test('实战收手后没有额外手持物，极简模式没有飞行物，不给印刷球叠加第二个球',async t=>{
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
  assert.deepEqual(observe(score.duration,false),[])
  assert.ok(!observe(.19,true).includes('attack-shot'))
})
