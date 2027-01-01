import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {sample} from '../showcase.mjs'
import {heroes,leaders,cues} from '../roster.mjs'
import {duets} from '../duets.mjs'
import {bosses,twists} from '../rivals.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import * as T from '../../../release/public/office/three.js'
import {arenaView} from '../showcase3d/arena/scene.mjs'
import {createMotion,dunkRim} from '../showcase3d/arena/motion.mjs'
import {createDunk} from '../showcase3d/arena/dunk.mjs'

const plan=(leader=0)=>step(start('hud',23,'studio'),'pick',leader)

// 在 Canvas 2D 边界采集最终文字。画面和播放进度都来自真实的逐拍记录。
function screen(arena={models:new Map()}){
  const labels=[],boxes=[],floating=[],sizes=[]
  const context=new Proxy({
    clearRect(){labels.length=boxes.length=floating.length=sizes.length=0},
    setTransform(x){this.zoom=x},
    fillRect(x,y,w,h){boxes.push({x,y,w,h,color:this.fillStyle,zoom:this.zoom})},
    fillText(value,x,y){
      labels.push(String(value))
      sizes.push(Number(this.font.match(/(\d+)px/)[1])*this.zoom)
      if(y>60&&/^([+−]\d+|挡)$/.test(value))floating.push({value,x,y,zoom:this.zoom})
    }
  },{get:(obj,key)=>obj[key]??(()=>{})})
  const canvas={getContext:()=>context}
  const hud=createLiveHUD({canvas,arena})
  function draw(ctx,options={}){
    hud.update(ctx,{width:1120,height:670,...options})
    return labels.slice().join(' ')
  }
  return {draw,hud,labels,canvas,boxes,floating,sizes}
}

test('镜像九人和后援破壳按出场时间计数，切回布阵会清屏',()=>{
  const s=step(step(plan(1),'band',2),'setBoss',8)
  const open=createLiveScore(s,step(s,'fight'))
  const {draw,hud,labels}=screen()
  assert.match(draw(open.at(0)),/我方 8.*敌方 9/)
  assert.doesNotMatch(draw(open.at(0)),/\+\d/)
  assert.match(draw(open.at(open.duration)),/我方 8 \+3.*敌方 9 \+3/)
  assert.equal(draw(createLiveScore(null,s).at(0)),'')
  draw(open.at(0))
  hud.dispose()
  assert.deepEqual(labels,[])
})

function trial(...args){
  const {before,after}=sample(...args)
  const score=createLiveScore(before,after)
  const action=score.beats[0].actions.find(a=>a.rise!=null)
  return {score,action}
}

test('暴扣还没起跳就亮招式、阵营和对手，暂停和极简模式保留，收势后撤下',()=>{
  const {draw}=screen(),{score,action}=trial(0)
  const start=draw(score.at(action.start))
  assert.match(start,/只因引力.*蓄力爆扣/)
  assert.match(start,/我方绝招.*篮球练习生.*→.*熊猫教头/)
  assert.equal(draw(score.at(action.rise,true),{paused:true}),start)
  assert.doesNotMatch(draw(score.at(action.finish)),/蓄力爆扣/)
  assert.equal(draw(score.at(action.start)),start)
})

test('42 个绝招、15 种救场和 38 组合拍逐一提示，治疗、召唤、复活不会误指向敌人',()=>{
  const {draw}=screen()
  function announce(...args){
    const {score,action}=trial(...args)
    return draw(score.at(action.rise,true))
  }
  assert.match(announce(1),/鸡皇.*召唤.*小鸡/)
  // 卡皮巴拉轻伤演示溢出转盾，先治疗体力比例更低的金话筒。
  assert.match(announce(7),/藤歌儿.*金话筒等/)
  assert.match(announce(7,'cue'),/藤歌儿.*复活.*金话筒/)
  assert.match(announce(22),/时光道长.*复活.*金话筒/)
  assert.match(announce(0,'duet',0),/篮球练习生.*大鹅中锋.*→.*鸽子导演/)
  for(const hero of heroes){
    const text=announce(hero.id)
    assert.ok(text.includes(hero.skill)&&text.includes(hero.name)&&text.includes('我方绝招'),text)
  }
  for(const id of leaders){
    const text=announce(id,'cue')
    assert.ok(text.includes(cues[id][0])&&text.includes(heroes[id].name)&&text.includes('我方救场'),text)
  }
  for(const {id,a,b,name} of duets){
    const text=announce(a,'duet',id)
    assert.ok(text.includes(name)&&text.includes(heroes[a].name)&&text.includes(heroes[b].name)&&text.includes('我方合拍'),text)
  }
})

test('立体棋盘按记录中的目标编号标锁，打断后清除标记',()=>{
  let s=step(step(plan(),'setBoss',12),'fight')
  for(let i=0;i<3;i++)s=step(s,'tick')
  const uid=s.fight.scoreCall.targets[0]
  assert.ok(uid)
  const actor={visible:true,position:new T.Vector3(),scale:{y:1},userData:{height:1}}
  const {draw}=screen({models:new Map([[uid,actor]]),project:v=>({x:490,y:600-v.y*180,visible:true})})
  function render(state){return draw(createLiveScore(null,state).at(0),{state})}
  assert.match(render(s),/锁/)
  assert.doesNotMatch(render(step(s,'cue')),/锁/)
})

test('读谱亮锁和收锁都跟随当前画面，回拖或跳拍不会抢先显示拍末结果',()=>{
  function frames(band){
    const lead=step(start('score-lock',1,'studio'),'pick',8)
    const states=[step(step(step(lead,'band',band),'setBoss',12),'fight')]
    while(states.length<7&&states.at(-1).phase==='battle')states.push(step(states.at(-1),'tick'))
    return states
  }
  function check(prev,state,status,ids){
    const score=createLiveScore(prev,state)
    const event=score.events.find(e=>e.scoreCall===status)
    assert.ok(event,status)
    const models=new Map(ids.map((uid,i)=>[uid,{visible:true,position:new T.Vector3(i,0,0),scale:{y:1},userData:{height:1}}]))
    const {draw,labels}=screen({models,point:()=>new T.Vector3(4,0,0),
      project:v=>({x:220+v.x*170,y:600-v.y*180,visible:true})})
    const count=ctx=>{
      draw(ctx,{state})
      return labels.filter(text=>text==='锁').length
    }
    const before=status==='warning'?0:ids.length,after=ids.length-before
    assert.equal(count(score.at(event.time-.001)),before,status+' · 触发前')
    assert.equal(count(score.at(event.time)),after,status+' · 触发时')
    assert.equal(count(score.at(score.duration)),after,status+' · 拍末')
    assert.equal(count(score.at(0,true)),before,status+' · 回拖')
    assert.equal(count(createLiveScore(null,state).at(0)),after,status+' · 直接跳拍')
  }
  const range=frames(1),ids=[15,16]
  assert.deepEqual(range[3].fight.scoreCall.targets,ids)
  check(range[4],range[5],'cancelled',ids)
  check(range[2],range[3],'warning',ids)
  check(range[3],step(range[3],'cue'),'countered',ids)
  const chorus=frames(4)
  check(chorus[5],chorus[6],'resolved',[9])
})

test('篮球风暴和两年半降临同拍时保留绝招主标题，八人招随触发并列提示',()=>{
  let prev=start('1798522928267-604549729',4039655719,'studio')
  for(const [a,v] of [['pick',0],['eight','球场'],['switchMove',[18,26]],['setBoss',12],
    ['move',[18,11]],['fight'],['tick'],['tick']])prev=step(prev,a,v)
  const state=step(prev,'tick'),score=createLiveScore(prev,state)
  const eight=score.events.find(e=>e.type==='eight')
  const cast=score.beats[0].actions.find(a=>a.type==='cast')
  const {draw}=screen()
  assert.equal(eight.time,cast.start)
  for(const quiet of [false,true]){
    assert.doesNotMatch(draw(score.at(eight.time-.001,quiet)),/篮球风暴|两年半降临/)
    for(const time of [cast.start,cast.rise,cast.impact,cast.finish-.001]){
      const text=draw(score.at(time,quiet))
      assert.match(text,/两年半降临.*我方绝招.*篮球练习生/)
      assert.match(text,/我方八人.*篮球风暴/)
    }
    assert.doesNotMatch(draw(score.at(cast.finish,quiet)),/两年半降临/)
    assert.match(draw(score.at(cast.finish,quiet)),/篮球风暴.*我方八人羁绊/)
    assert.match(draw(createLiveScore(null,state).at(0,quiet)),/篮球风暴.*我方八人羁绊/)
    assert.doesNotMatch(draw(score.at(0,quiet)),/篮球风暴|两年半降临/)
  }
})

test('13 位首领使用真名，11 项赛制不把占位者当施法者',()=>{
  const {draw}=screen()
  for(const boss of bosses){
    const id=boss.id%twists.length
    let s=step(step(step(plan(),'setBoss',boss.id),'format',id),'fight')
    let move=false,rule=false
    for(let i=0;i<5;i++){
      const next=step(s,'tick'),score=createLiveScore(s,next)
      for(const a of score.beats[0].actions){
        if(a.rise==null)continue
        const text=draw(score.at(a.rise))
        if(a.type==='twist'){
          assert.ok(text.includes(twists[id][0]+' 临时赛制 · 全场生效'),text)
          rule=true
        }else if(a.type==='cast'&&a.id===boss.face){
          assert.ok(text.includes('敌方首领')&&text.includes(boss.name)&&text.includes(boss.skill),text)
          move=true
        }
      }
      s=next
    }
    assert.ok(move&&rule)
  }
})

function court(score,width=920,height=590){
  const arena=arenaView(T,score)
  arena.resize(width,height)
  arena.scene=new T.Scene()
  const dunk=createDunk(T,arena,arena.scene)
  arena.models=new Map()
  for(const {uid,id,side} of score.match.frames[0].after.units){
    const m=new T.Group()
    m.userData={id,side,baseYaw:side?-.2:.2,height:id===10?.716:1.11,
      radius:id===10?.245:.38,ball:[-.268,.318,-.026]}
    arena.models.set(uid,m)
  }
  const motion=createMotion(T,arena),screen2d=screen(arena)
  return time=>{
    const ctx=score.at(time)
    motion.update(ctx)
    dunk(ctx,ctx.casts.find(a=>a.dunk))
    arena.scene.updateMatrixWorld()
    arena.frame(arena.models,ctx)
    const text=screen2d.draw(ctx,{width,height})
    return {ctx,arena,text,boxes:screen2d.boxes.slice(),floating:screen2d.floating.slice()}
  }
}

test('真实投影下首领有标识，眩晕落点前不挂标，血条和能量条随进度可逆',()=>{
  const open=step(step(plan(),'setBoss',0),'fight')
  const start=court(createLiveScore(null,open))(0)
  assert.match(start.text,/王/)
  const {score,action}=trial(4),at=court(score)
  const ready=at(0)
  assert.ok(ready.boxes.length>=14)
  assert.doesNotMatch(at(action.impact-.01).text,/晕/)
  const hit=at(action.impact+.01)
  assert.match(hit.text,/晕/)
  assert.notDeepEqual(hit.boxes,ready.boxes)
  assert.deepEqual(at(0).boxes,ready.boxes)
})

test('鸽子导演和迟到闹钟合拍只盖一次延期章，能量按命中日志扣除，倒放清章',()=>{
  const {score,action:a}=trial(13,'duet',15),draw=court(score)
  const ready=draw(a.impact-.01),hit=draw(a.impact+.035)
  assert.doesNotMatch(ready.text,/延期/)
  assert.equal(hit.text.match(/延期/g)?.length,1)
  const targets=a.fx.filter(e=>e.type==='clock')
  assert.equal(targets.length,4)
  for(const {target} of targets){
    const u=ready.ctx.units.get(target),v=hit.ctx.units.get(target)
    assert.equal(v.mp,Math.max(0,u.mp-30))
    assert.equal(v.hp,u.hp)
  }
  assert.equal(draw(a.impact-.01).text,ready.text)
  assert.doesNotMatch(draw(a.finish).text,/延期/)
})

test('再睡五分逐人冰封，抵挡不入睡，回拖清除睡意',()=>{
  const {before,after}=sample(33)
  const count=(score,t)=> (court(score)(t).text.match(/Zzz/g)??[]).length
  const score=createLiveScore(before,after)
  const a=score.beats[0].actions.find(a=>a.moveId===33)
  const [first,last]=a.fx.flatMap((e,i)=>e.type==='stun'?[a.at[i]]:[])
  assert.equal(count(score,first+.04),1)
  assert.equal(count(score,last+.04),2)
  assert.equal(count(score,first-.01),0)
  const target=a.fx.find(e=>e.type==='stun').target
  before.fight.units.find(u=>u.uid===target).stunGuard=true
  const guarded=step(before,'tick')
  assert.equal(guarded.fight.fx.filter(e=>e.type==='clock').length,2)
  assert.equal(count(createLiveScore(before,guarded),last+.04),1)
})

test('鸽子导演的两座钟分别按实战落点停表，倒放清除印字',()=>{
  const {score,action}=trial(13),draw=court(score)
  const hits=action.fx.flatMap((e,i)=>e.type==='clock'?[action.at[i]]:[])
  assert.equal(hits.length,2)
  const stamps=t=>(draw(t).text.match(/明天一定/g)||[]).length
  const before=stamps(hits[0]-.01)
  assert.equal(stamps(hits[0]+.025),before+1)
  assert.equal(stamps(hits[1]+.025),before+2)
  assert.equal(stamps(hits[0]-.01),before)
  assert.equal(stamps(action.finish),0)
})

test('同一拍的有盾和无盾在头顶能够区分',()=>{
  const {after}=sample(9)
  const before=structuredClone(after)
  before.fight.units.find(u=>u.id===9).shield=0
  const draw=s=>court(createLiveScore(null,s))(0).boxes
  assert.notDeepEqual(draw(before),draw(after))
})

test('临近的体力条不能压到篮圈、起跳者或被击中者的脸',()=>{
  const {score,action:a}=trial(0),at=court(score)
  for(let time=a.rise;time<a.finish;time+=.02){
    const {ctx,arena,boxes}=at(time)
    const blockers=[{...arena.project(dunkRim(arena,a)),rx:30,ry:24}]
    for(const [uid,m] of arena.models){
      if(!ctx.units.get(uid)?.hp||!m.visible)continue
      const v=m.position.clone()
      v.y+=.7*m.userData.height*m.scale.y
      v.z-=.17*.7*m.userData.height*m.scale.y
      blockers.push({...arena.project(v),rx:18,ry:12})
    }
    for(const b of boxes.filter(r=>r.y>60))for(const p of blockers){
      assert.ok(Math.abs(b.x+b.w/2-p.x)>p.rx+b.w/2||Math.abs(b.y+b.h/2-p.y)>p.ry+b.h/2,
        '体力条遮挡 '+time.toFixed(3))
    }
  }
})

function footprint(arena,id){
  const mesh=arena.scene.getObjectByName(id)
  if(!mesh.visible)return null
  const p=arena.project(mesh.getWorldPosition(new T.Vector3()))
  const coords=mesh.geometry.attributes.position,v=new T.Vector3()
  let radius=0,rx=0,ry=0
  for(let i=0;i<coords.count;i++){
    const q=arena.project(v.fromBufferAttribute(coords,i).applyMatrix4(mesh.matrixWorld))
    radius=Math.max(radius,Math.hypot(q.x-p.x,q.y-p.y))
    rx=Math.max(rx,Math.abs(q.x-p.x))
    ry=Math.max(ry,Math.abs(q.y-p.y))
  }
  return {x:p.x,y:p.y,radius,rx,ry}
}

test('第三拍暴扣和独立试招中，血条、状态角标和浮字让出飞行篮球和受力的篮筐',()=>{
  const team=step(start('dunk-hud',10,'studio'),'pick',0)
  const before=step(step(step(team,'fight'),'tick'),'tick')
  const live=createLiveScore(before,step(before,'tick'))
  const action=live.beats[0].actions.find(a=>a.dunk&&!a.side)
  assert.equal(action.to,20)
  assert.equal(live.at(action.peak).units.get(-5).pos,12)
  const sizes=[[1236,832],[1870,986],[1650,1109],[2494,1316]]
  for(const [w,h] of [...sizes,[680,435]]){
    const {score,action:a}=w===680?trial(0):{score:live,action}
    const at=court(score,w,h)
    let hits=0
    for(let t=a.start;t<a.finish;t+=1/60){
      const {arena,boxes,floating}=at(t)
      hits+=floating.length
      const p=footprint(arena,'dunk-ball'),rim=footprint(arena,'dunk-rim')
      const visible=boxes.filter(b=>b.y>60)
      assert.ok(visible.length>=8,'仍有其他队员的血条')
      for(const f of floating)visible.push({x:f.x-25,y:f.y-11,w:50,h:22,zoom:f.zoom})
      for(const b of visible){
        const dx=q=>Math.max(0,Math.abs(q.x-(b.x+b.w/2)*b.zoom)-b.w/2*b.zoom)
        const dy=q=>Math.max(0,Math.abs(q.y-(b.y+b.h/2)*b.zoom)-b.h/2*b.zoom)
        if(p)assert.ok(Math.hypot(dx(p),dy(p))>p.radius+1,w+'×'+h+' 遮挡篮球 '+t.toFixed(3))
        if(rim.radius>1)assert.ok(dx(rim)>rim.rx+1||dy(rim)>rim.ry+1,w+'×'+h+' 遮挡篮筐 '+t.toFixed(3))
      }
    }
    assert.ok(hits>0,'仍有命中数字')
  }
})

test('近端暴扣的篮筐放大并下压时，命中数字留在筐外',()=>{
  let s=step(step(step(start('dunk-near',689,'studio'),'pick',0),'setBoss',1),'fight')
  for(let i=0;i<13;i++)s=step(s,'tick')
  const score=createLiveScore(s,step(s,'tick'))
  const dunk=score.beats[0].actions.find(a=>a.dunk&&!a.side)
  assert.equal(dunk.to,44)
  const at=court(score,2494,1316)
  const {arena,floating}=at(dunk.impact+.04)
  const rim=footprint(arena,'dunk-rim')
  assert.ok(floating.length)
  for(const {value,x,y,zoom} of floating){
    const pad=Math.min(25,6*value.length+4)
    assert.ok(Math.abs(x*zoom-rim.x)>rim.rx+pad*zoom||Math.abs(y*zoom-rim.y)>rim.ry+11*zoom)
  }
})

test('命中才显示伤害或治疗，三连只累加已中段，群攻同时至多两处浮字',()=>{
  const numbers=({floating})=>floating.map(p=>p.value)
  const {score,action:a}=trial(37),at=court(score)
  assert.deepEqual(numbers(at(a.impact-.001)),[])
  assert.deepEqual(numbers(at(a.impact)),['−77'])
  const hits=a.fx.flatMap((e,i)=>e.type==='slash'?[a.at[i]]:[])
  assert.equal(hits.length,3)
  assert.deepEqual(numbers(at(hits[1]-.001)),['−77'])
  assert.deepEqual(numbers(at(hits[1])),['−154'])
  assert.deepEqual(numbers(at(hits[2])),['−231'])
  assert.deepEqual(numbers(at(score.duration)),[])
  const medic=trial(7)
  assert.ok(numbers(court(medic.score)(medic.action.impact)).includes('+90'))
  const multi=trial(3),during=court(multi.score)
  assert.equal(numbers(during(.74)).length,2)
  for(let t=.6;t<multi.score.duration;t+=.02)assert.ok(numbers(during(t)).length<=2)
})

test('试招小窗的出招说明不低于 12 像素，大画布不超过 370 万像素',()=>{
  const {score,action}=trial(0)
  const {canvas,draw,sizes}=screen()
  draw(score.at(action.rise),{width:680,height:435})
  assert.ok(Math.min(...sizes)>=12)
  draw(score.at(action.rise),{width:3840,height:2160})
  assert.ok(canvas.width*canvas.height<=3700000)
})

test('3D 实战按穿戴顺序从装备图集绘制散件和成装',t=>{
  const s=plan(),u=s.squad[0]
  u.gear=[0,11]
  const actor={visible:true,position:new T.Vector3(),scale:{y:1},userData:{height:1}}
  const {canvas,draw}=screen({models:new Map([[u.uid,actor]]),project:v=>({x:490,y:600-v.y*180,visible:true})})
  const images=[]
  const previous=globalThis.Image
  t.after(()=>{if(previous)globalThis.Image=previous;else delete globalThis.Image})
  globalThis.Image=class{complete=true;naturalWidth=1664}
  canvas.getContext().drawImage=(img,x,y,w,h)=>images.push([img.src,x,y,w,h])
  draw(createLiveScore(s,step(s,'fight')).at(0))
  assert.deepEqual(images,[['art/book-gear-0.webp',0,0,416,416],['art/book-gear-0.webp',1248,832,416,416]])
})

test('温泉蛋三份治疗和同拍后援各自显示，回拖至入口前不残留',()=>{
  const {score,action}=trial(14,'duet',16),at=court(score,1024,576)
  const values=t=>at(t).floating.map(p=>p.value).sort()
  assert.deepEqual(values(action.impact),['+18','+86','+89'])
  assert.deepEqual(values(action.impact+.1),['+18','+41','+86','+89'])
  assert.deepEqual(values(action.impact-.01),[])
})
