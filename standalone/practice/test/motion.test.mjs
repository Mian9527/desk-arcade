import test from 'node:test'
import assert from 'node:assert/strict'
import {sampleMotion} from '../live/motion.mjs'
import {ironPose,ironFlight} from '../double-iron.mjs'

test('借力横抡双手弯举，两只哑铃分道同拍命中，弹回双手后亮臂收势',()=>{
  const hands=[{x:78,y:40},{x:124,y:40}],chest={x:0,y:45}
  const pair=(q,r=0,miss=false)=>hands.map((hand,i)=>ironFlight(ironPose(q,r),hand,chest,100,i?1:-1,-1,miss))
  assert.ok(ironPose(.32,0).curl>.95)
  for(const [q,r] of [[0,0],[.46,0],[1,.55],[1,.8],[1,1]]){
    pair(q,r).forEach(({x,y,free},i)=>assert.deepEqual({x,y,free},{...hands[i],free:false}))
  }
  const [high,low]=pair(.75)
  assert.ok(high.free&&low.free&&high.y<15&&low.y>65)
  assert.ok(pair(1).every(p=>p.free&&Math.abs(p.x-chest.x)<19&&p.y===45))
  assert.ok(pair(1,0,true).every(p=>Math.abs(p.y-chest.y)>40))
  assert.ok(pair(1,.28).every(p=>p.free))
  assert.ok(ironPose(1,.75).flex>.95)
  assert.deepEqual(pair(.75),[high,low])
})
import {weapons,punchReach} from '../weapons.mjs'

test('篮球从原画球心直接离手，命中拍到达目标，收招时回到手里',()=>{
  const frame=t=>sampleMotion({id:0,melee:false},t,2,'hit')
  assert.equal(frame(.2).shot,null)
  assert.equal(frame(.21).shot.x,0)
  assert.equal(frame(.21).shot.y,0)
  assert.equal(frame(.21).hand.scale,0)
  assert.equal(frame(.35).hand.scale,0)
  assert.ok(frame(.35).shot.x>0 && frame(.35).shot.x<2)
  assert.equal(frame(.6).shot.x,2)
  assert.equal(frame(.6).shot.y,0)
  assert.equal(frame(.7).shot,null)
  assert.equal(frame(1).hand.scale,1)
})

test('砝码蓄势下劈，握点留在身前，命中帧敲到目标并在格挡时弹回',()=>{
  const frame=(t,f)=>sampleMotion({id:49,melee:true},t,.64,f).hand
  assert.ok(frame(.28).rz>.8)
  assert.ok(frame(.28).x<0)
  const strike=frame(.6)
  assert.ok(strike.x<.2 && strike.x+.48*strike.scale>=.63)
  assert.ok(frame(.7,'block').rz>frame(.7,'hit').rz)
  assert.deepEqual(frame(0),frame(1))
})

test('近战从蓄力到收势有不同的动作，钻头不靠甩动，勾拳走低线，大鹅横扫',()=>{
  const frame=(id,t,f='hit')=>sampleMotion({id,melee:true},t,.7,f).hand
  assert.ok(Math.abs(frame(17,.5).rx)>Math.PI)
  assert.ok(frame(25,.3).y<-.07)
  assert.ok(Math.abs(frame(11,.31).ry)>.65)
  const swings=new Set()
  for(const {id} of weapons.filter(w=>w.melee)){
    const a=frame(id,.3),b=frame(id,.6),c=frame(id,.7)
    assert.ok(Math.abs(a.x)<.2&&Math.abs(b.x)<=.2&&Math.abs(c.x)<.25)
    assert.ok(b.x+.48*b.scale>.65)
    assert.ok(frame(id,.6,'dodge').z>.12)
    assert.ok(frame(id,.6,'crit').scale>b.scale)
    assert.deepEqual(frame(id,0),frame(id,1))
    swings.add([a.rx,a.ry,a.rz,c.y,c.x].map(v=>v.toFixed(2)).join(' '))
  }
  assert.equal(swings.size,24)
})

test('所有远程武器从手边发射，沿各自轨迹在命中点结束，闪避偏出，回放任意寻帧一致',()=>{
  const paths=new Set()
  for(const {id} of weapons.filter(w=>!w.melee)){
    const frame=(t,f='hit',side=1)=>sampleMotion({id,melee:false},t,2.6,f,side)
    assert.equal(frame(0).shot,null)
    const mid=frame(.42)
    assert.ok(mid.shot.x>0&&mid.shot.x<2.6)
    const {x,y,z}=frame(.6).shot
    assert.equal(x,2.6)
    assert.equal(y,0)
    assert.equal(z,0)
    assert.ok(frame(.6,'dodge').shot.z>.18)
    assert.ok(frame(.6,'crit').shot.scale>frame(.6).shot.scale)
    assert.equal(frame(.61).shot,null)
    assert.deepEqual(frame(.42),mid)
    assert.deepEqual(frame(0),frame(1))
    paths.add([mid.shot.x,mid.shot.y,mid.shot.z].map(x=>x.toFixed(2)).join(' '))
  }
  assert.equal(paths.size,34)
  assert.equal(sampleMotion({id:0},0,2,'hit',-1).hand.x,0)
  const chef=t=>sampleMotion({id:31},t,3).hand
  assert.ok(chef(.11).rz<0 && chef(.28).rz>0)
  const wave=t=>sampleMotion({id:2},t,3).shot
  assert.ok(wave(.5).scale>wave(.32).scale)
})

test('读谱人指挥两次再发射，单颗音符沿两段跳线抵达命中点',()=>{
  const frame=t=>sampleMotion(weapons[54],t,2.4)
  assert.ok(frame(.08).hand.rz>frame(.16).hand.rz+.4)
  assert.ok(frame(.24).hand.rz>frame(.32).hand.rz+.4)
  assert.equal(frame(.31).shot,null)
  const {hand,shot}=frame(.32)
  assert.deepEqual([shot.x,shot.y],[0,0])
  const trough=frame(.46).shot.y
  assert.ok(frame(.39).shot.y>trough+.1&&frame(.53).shot.y>trough+.1)
  assert.equal(frame(.6).shot.x,2.4)
  assert.equal(frame(.61).shot,null)
})

test('大小立牌用各自器械的实际尖端接敌和发射，斜线够及目标',()=>{
  for(const size of [.72,1,1.15]){
    const hand=sampleMotion({id:12,melee:true},.6,1.23,'hit',1,size).hand
    assert.ok(Math.abs(hand.x+.48*size*hand.scale*hand.stretch-1.23)<.01)
    const {hand:h,shot}=sampleMotion({id:1},.26,2,'hit',1,size)
    assert.ok(Math.abs(Math.hypot(shot.x-h.x,shot.y-h.y)-.39*size)<1e-5)
  }
})

test('双拳交替出电，竖牌短暂停顿，拳套过线抬高，橙龙收拳前冲，钻头先旋再钻，合钳交错',()=>{
  const at=(id,t)=>sampleMotion({id,melee:true},t,.7).hand
  assert.deepEqual([0,1].map(i=>punchReach(i,.333)),[1,0])
  assert.deepEqual([0,1].map(i=>punchReach(i,.6)),[0,1])
  assert.deepEqual([0,1].map(i=>punchReach(i,.8)),[0,0])
  assert.deepEqual(at(9,.24),at(9,.38))
  assert.ok(at(25,.68).y>.1)
  assert.ok(at(8,.25).x<0&&at(8,.5).x>at(8,.25).x+.13)
  assert.ok(at(17,.25).rx>Math.PI && at(17,.25).x<0)
  assert.ok(at(15,.46).ry*at(15,.53).ry<0)
})

test('出手高度从器械开始，命中帧才完成敌我高度差补偿',()=>{
  for(const [id,start] of [[0,.21],[1,.26],[31,.26],[42,.24]]){
    const flight=t=>sampleMotion({id},t,.55).shot.progress
    assert.equal(flight(start),0)
    assert.ok(flight(.4)>0 && flight(.4)<1)
    assert.equal(flight(.6),1)
  }
})
