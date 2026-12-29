import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {buildMatch} from '../showcase3d/match.mjs'
import {createChoreo} from '../showcase3d/choreo.mjs'

const match=buildMatch(23)
const point=p=>new T.Vector3(p%8-3.5,0,Math.floor(p/8)-2.5)
function stage(battle=match){
  const models=new Map(battle.frames.at(-1).after.units.map(u=>[u.uid,new T.Group()]))
  const choreo=createChoreo(T,{models,point})
  const sample=(beat,t,opts={})=>{
    const frame=battle.frames[beat-1]
    const ctx={frame,match:battle,index:beat-1,t,time:beat+t,...opts}
    choreo.update(ctx)
    return ctx
  }
  return {models,sample,choreo}
}

test('开局八对八，前排按真实棋路迈进，暂停和回看按同一时标还原脚下位置',()=>{
  const {models,sample}=stage()
  const player=models.get(11)
  sample(1,0)
  assert.equal([...models.values()].filter(u=>u.visible).length,16)
  assert.ok(player.position.equals(point(10)))
  sample(1,.38)
  const moving=player.position.clone()
  assert.ok(moving.x>point(10).x&&moving.x<point(11).x)
  sample(1,1)
  assert.ok(player.position.equals(point(11)))
  sample(1,.38,{paused:true})
  assert.ok(player.position.equals(moving))
})

test('球里怎么有鸡优先播报，孵出的鸡在出生后才能被后续打退，特效时点与记录对齐',()=>{
  const {sample}=stage()
  const {focus,timeline,actions,frame}=sample(4,.4)
  assert.equal(focus.type,'duet')
  assert.equal(focus.fx[0].text,'球里怎么有鸡')
  assert.ok(focus.start<focus.release&&focus.release<focus.impact)
  assert.deepEqual(actions.flatMap(a=>a.fx),frame.fx)
  for(const a of actions){
    assert.equal(a.at.length,a.fx.length)
    assert.ok(a.at.every(n=>Number.isFinite(n)&&n>=0&&n<1))
  }
  for(const uid of [1001,1002,1003]){
    assert.ok(timeline.births.get(uid)>focus.release)
    assert.ok(timeline.deaths.get(uid)>timeline.births.get(uid))
  }
})

test('破壳、挨打、退场错开，同拍新召唤物也有独立在场期',()=>{
  const {models,sample}=stage()
  const {timeline}=sample(4,0)
  const born=timeline.births.get(1001),out=timeline.deaths.get(1001)
  const chick=models.get(1001)
  assert.equal(chick.visible,false)
  sample(4,(born+out)/2)
  assert.equal(chick.visible,true)
  sample(4,out+.05)
  assert.equal(chick.visible,true)
  sample(4,1)
  assert.equal(chick.visible,false)
})

test('近战出拳前探、远程施法出手和命中硬直都能单独定格，减少动态时能静态看最终站位',()=>{
  const {models,sample}=stage()
  const pose=new Map()
  for(const [id,model] of models)model.userData.pose=p=>pose.set(id,p)
  const {actions}=sample(3,0)
  const jab=actions.find(a=>a.uid===12)
  sample(3,jab.release)
  assert.ok(pose.get(12).attack>.45&&pose.get(12).attack<.65)
  assert.ok(models.get(12).position.x>point(3).x+.04)
  const {focus}=sample(18,0)
  sample(18,focus.release)
  assert.ok(pose.get(9).cast>.61&&pose.get(9).cast<.70)
  assert.equal(pose.get(9).mode,'ranged')
  sample(18,focus.impact+.035)
  assert.ok(pose.get(-6).hit>0)
  sample(1,.38,{reduced:true})
  assert.equal(pose.get(11).walk,0)
  sample(1,1,{reduced:true})
  assert.ok(models.get(11).position.equals(point(11)))
})

test('击退在水汽命中后才移动，突袭飞越前排，双方错身时脚下不穿到同一位置',()=>{
  const {models,sample}=stage()
  const {focus}=sample(3,0)
  sample(3,focus.release)
  assert.ok(models.get(15).position.distanceTo(point(35))<.21)
  for(let beat=1;beat<=match.frames.length;beat++){
    for(let k=0;k<=30;k++){
      sample(beat,k/30)
      const cast=[...models.values()].filter(m=>m.visible)
      for(let i=0;i<cast.length;i++)for(let j=0;j<i;j++){
        const d=cast[i].position.distanceTo(cast[j].position)
        assert.ok(d>.48,beat+' 拍 '+k+' 帧 '+d)
      }
    }
  }
})

test('后排等前排被击退后才补位，倒放也不会提前抢占同格',()=>{
  const {models,sample}=stage(buildMatch(4))
  const {actions}=sample(5,0)
  const hit=actions.find(a=>a.uid===15&&a.type==='cast').impact
  const back=models.get(-8),front=models.get(-7)
  sample(5,1)
  assert.ok(back.position.equals(point(35)))
  assert.ok(front.position.equals(point(36)))
  sample(5,hit-.01,{paused:true})
  assert.ok(front.position.equals(point(35)))
  assert.ok(back.position.equals(point(28)))
})

test('减少动态时后排只在前排腾空后跳格，暂停与倒放沿用同一交接时点',()=>{
  const {models,sample}=stage(buildMatch(0))
  const front=models.get(-1),back=models.get(-2)
  for(const t of [0,.392,1,.392]){
    sample(1,t,{reduced:true,paused:true})
    assert.ok(front.position.equals(point(t===1?21:22)))
    assert.ok(back.position.equals(point(t===1?22:31)))
  }
})

test('破壳后立刻走动的增援从退场者所在格起步，回看不与退场者重叠',()=>{
  const {models,sample}=stage(buildMatch(24))
  const {timeline}=sample(4,0)
  const born=timeline.births.get(1003)
  const chick=models.get(1003),out=models.get(-4)
  sample(4,born-.01)
  assert.equal(chick.visible,false)
  assert.equal(out.visible,true)
  sample(4,born)
  assert.equal(out.visible,false)
  assert.equal(chick.visible,true)
  assert.ok(chick.position.equals(point(4)))
  sample(4,.75)
  assert.ok(chick.position.x>point(4).x&&chick.position.x<point(5).x)
  sample(4,1)
  assert.ok(chick.position.equals(point(5)))
  sample(4,born,{paused:true,reduced:true})
  assert.equal(out.visible,false)
  assert.ok(chick.position.equals(point(4)))
})

test('击退途中的落点与增援错开，连续击退与突袭不穿过其他立牌',()=>{
  for(const [seed,beat] of [[177,4],[219,6],[261,10],[355,5],[360,8],[421,6],[455,5],[469,4],[140,5],[38,8],[68,9],[94,14],[171,4],[247,13],[248,4],[314,5]]){
    const {models,sample}=stage(buildMatch(seed))
    for(const reduced of [false,true])for(let k=0;k<=240;k++){
      sample(beat,k/240,{reduced})
      const used=[]
      for(const [id,m] of models)if(m.visible){
        for(const other of used)assert.ok(m.position.distanceTo(other.position)>.24,
          '种子 '+seed+' 第 '+beat+' 拍 '+k+'/240，减少动态 '+reduced+'，碰撞 '+id)
        used.push(m)
      }
    }
  }
})

test('换种子后同格阵亡和增援依序交接，动作定格后站位与存活均和规则一致',()=>{
  for(const seed of [0,4,7,8,9,17,19,24,36,41,44,64,73]){
    const battle=buildMatch(seed)
    const {models,sample}=stage(battle)
    for(const f of battle.frames){
      for(let k=0;k<=120;k++){
        const t=k/120
        sample(f.beat,t)
        const live=[...models.values()].filter(v=>v.visible)
        for(let i=0;i<live.length;i++)for(let j=0;j<i;j++)
          assert.ok(live[i].position.distanceTo(live[j].position)>.24,'交接 '+seed+' 第'+f.beat+'拍 '+t)
      }
      for(const u of f.after.units){
        const model=models.get(u.uid)
        assert.equal(model.visible,u.hp>0)
        if(model.visible)assert.ok(model.position.equals(point(u.pos)))
      }
    }
  }
})
