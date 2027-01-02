import test from 'node:test'
import assert from 'node:assert/strict'
import {comboFrame,shotFrame,dunkFrame,poses,clips} from '../live/sprite-fighter.mjs'
import {readFileSync} from 'node:fs'

test('练习生高清原稿覆盖全部帧，持球、落地、举手复用同一姿势',()=>{
  const assets=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url)))
  assert.equal(Object.keys(clips).length,8)
  const used=new Set(Object.values(clips).flat())
  assert.deepEqual(used,new Set(Object.keys(poses)))
  assert.equal(clips.attack[0],clips.idle[0])
  assert.equal(clips.attack[7],clips.idle[0])
  assert.equal(clips.skill[7],clips.shoulder[7])
  assert.equal(clips.counter[4],clips.skill[2])
  assert.equal(clips.alley[1],clips.skill[2])
  assert.equal(poses[clips.attack[5]].length,7)
  const headers=new Map()
  for(const [name,frames] of Object.entries(clips)){
    assert.equal(frames.length,name==='idle'?6:8)
    for(const ref of frames){
      const [key,x,y,w,h,axis]=poses[ref]
      const file='art/trainee-hd-'+key+'.png'
      assert.ok(assets.includes(file))
      if(!headers.has(file)){
        const png=readFileSync(new URL('../'+file,import.meta.url))
        headers.set(file,[png.readUInt32BE(16),png.readUInt32BE(20)])
      }
      const [width,height]=headers.get(file)
      const pair=name==='idle'||name==='attack'
      assert.ok(width>=(pair?1536:1024)&&height>=(pair?1024:1536),ref)
      assert.ok(h>=(pair?800:530)&&x>=0&&y>=0&&x+w<=width&&y+h<=height&&axis>x&&axis<x+w,ref)
    }
  }
})
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {rookieAccent} from '../rookie.mjs'

test('逐帧普攻使用当前球心，二星闪电和三星金色拖尾在回弹时反向',()=>{
  const action={uid:7,type:'attack',start:0,impact:1,finish:2}
  for(const star of [1,2,3]){
    const ball={visible:true,getWorldPosition:()=>({x:200,y:0})}
    const model={userData:{id:0,printTier:star,spriteBall:ball},position:{clone:()=>({})}}
    const arena={models:new Map([[7,model]]),project:p=>p}
    const colors=[],angles=[]
    const c=new Proxy({
      stroke(){colors.push(this.strokeStyle)},rotate(a){angles.push(a)},
      createLinearGradient:()=>({addColorStop(){}})
    },{get:(obj,key)=>obj[key]??(()=>{})})
    for(const time of [.8,1.2]){
      rookieAccent(c,{time},arena,1,(_,h)=>({x:0,y:(h-.56)*100}),action)
      if(star===1)assert.equal(colors.length,0)
      else{
        assert.equal(colors.at(-1),star===2?'#fff1ed':'#fff384')
        assert.equal(angles.at(-1),time<1?0:Math.PI)
      }
    }
  }
})

/**
 * 取出篮球练习生救场或合拍的首个战报动作。
 * @param {'cue'|'duet'} kind 试招类型，范围为 cue 或 duet。
 * @param {number|null} pairId 合拍编号；救场时为 null，合拍时为 0、9、10 或 11。
 * @returns {object} 分镜首拍的第一个动作，含 start 与 finish。
 * @throws 试招参数非法或分镜缺少动作时，由 sample 或后续断言抛出。
 */
function comboAction(kind,pairId){
  const {before,after}=sample(0,kind,pairId)
  return createLiveScore(before,after).beats[0].actions[0]
}

/**
 * 按时间扫描合拍帧编号，正放或倒放均可。
 * @param {object} action 含 start、finish 的合拍动作。
 * @param {boolean} reverse 为 true 时从结束前一刻倒扫到开始。
 * @returns {number[]} 按出现顺序去重后的帧序号。
 * @throws 动作缺少有效时间轴时，comboFrame 可能得到空结果并导致断言失败。
 */
function comboOrder(action,reverse=false){
  const span=action.finish-action.start
  const steps=Math.max(400,Math.ceil(span*400))
  const seen=[]
  // 正反向使用相同的采样点，结束时刻属于下一个动作。
  for(let i=0;i<steps;i++){
    const tick=reverse?steps-1-i:i
    const at=action.start+span*tick/steps
    const frame=comboFrame(action,at)
    assert.ok(frame,'合拍进行中必须给出帧')
    if(!seen.length||seen.at(-1)!==frame.index)seen.push(frame.index)
  }
  return seen
}

/**
 * 按时间扫描普攻帧，并记下飞行进度。
 * @param {object} shot 含 start、release、impact、finish 的普攻时间轴。
 * @returns {{indices:number[],travels:number[]}} 去重帧序号，以及飞行阶段的 travel。
 * @throws 时间轴非法时 shotFrame 可能返回越界帧，随后断言失败。
 */
function shotScan(shot){
  const steps=800
  const indices=[],travels=[]
  // 均匀采样未必落在命中瞬间，显式加入该时刻。
  const times=Array.from({length:steps},(_,i)=>shot.start+(shot.finish-shot.start)*i/steps)
  times.push(shot.impact)
  for(const time of times.sort((a,b)=>a-b)){
    const frame=shotFrame(shot,time)
    if(!indices.length||indices.at(-1)!==frame.index)indices.push(frame.index)
    if(frame.travel!=null)travels.push(frame.travel)
  }
  return {indices,travels}
}

const combos=[
  ['救场只因铁山靠','cue',null,'shoulder'],
  ['合拍鹅来运转','duet',0,'alley'],
  ['合拍球里怎么有鸡','duet',9,'hatch'],
  ['合拍唱跳篮球','duet',10,'song'],
  ['合拍接化发球','duet',11,'counter']
]

for(const [title,kind,pairId,name] of combos){
  test(title+'按八帧正放、倒放，并随非零起点平移',()=>{
    const action=comboAction(kind,pairId)
    assert.equal(comboFrame(action,action.start).name,name)
    assert.equal(comboFrame(action,action.start).index,0)
    assert.deepEqual(comboOrder(action),[0,1,2,3,4,5,6,7])
    assert.deepEqual(comboOrder(action,true),[7,6,5,4,3,2,1,0])
    assert.equal(comboFrame(action,action.start-0.01),null)
    assert.equal(comboFrame(action,action.finish),null)
    assert.equal(comboFrame(null,action.start),null)

    const shift=2.75
    const moved={...action,start:action.start+shift,finish:action.finish+shift}
    assert.ok(moved.start!==0)
    assert.equal(comboFrame(moved,moved.start).name,name)
    assert.deepEqual(comboOrder(moved),[0,1,2,3,4,5,6,7])
    assert.equal(comboFrame(moved,moved.start-0.01),null)
    assert.equal(comboFrame(moved,moved.finish),null)
    for(let i=0;i<=40;i++){
      const time=action.start+(action.finish-action.start)*i/41
      assert.deepEqual(comboFrame(moved,time+shift),comboFrame(action,time))
    }
  })
}

test('普攻跳投走完八帧，出手持球，命中后回球并收势',()=>{
  const shot={start:0.4,release:1.1,impact:1.7,finish:2.5}
  const {indices,travels}=shotScan(shot)
  assert.deepEqual(indices,[0,1,2,3,4,5,6,7])
  assert.equal(shotFrame(shot,shot.start).index,0)
  assert.equal(shotFrame(shot,shot.release-1e-6).index,3)
  assert.deepEqual(shotFrame(shot,shot.release),{index:4})
  assert.equal(shotFrame(shot,shot.impact).index,5)
  assert.equal(shotFrame(shot,shot.impact).travel,1)
  const afterHit=shotFrame(shot,shot.impact+0.05)
  assert.equal(afterHit.index,5)
  assert.ok(afterHit.travel<1&&afterHit.travel>0)
  assert.ok(travels.length>2)
  const hit=travels.indexOf(1)
  assert.ok(hit>0&&hit<travels.length-1)
  assert.ok(travels.every(v=>v>=0&&v<=1))
  for(let i=1;i<travels.length;i++){
    assert.ok(i<=hit?travels[i]>=travels[i-1]:travels[i]<=travels[i-1])
  }
  assert.equal(shotFrame(shot,shot.finish-1e-6).index,7)
  assert.equal(shotFrame(shot,shot.finish-1e-6).travel,undefined)
})

test('绝招扣篮走完八帧，起跳、出手、入筐和落地按战报时刻切换',()=>{
  const dunk={start:0.2,rise:0.7,peak:1.2,release:1.5,impact:1.9,returnAt:2.3,finish:3.1}
  const seen=[]
  for(let i=0;i<=900;i++){
    const time=dunk.start+(dunk.finish-dunk.start)*i/900
    const index=dunkFrame(dunk,Math.min(time,dunk.finish-1e-9))
    if(!seen.length||seen.at(-1)!==index)seen.push(index)
  }
  assert.deepEqual(seen,[0,1,2,3,4,5,6,7])
  assert.equal(dunkFrame(dunk,dunk.start),0)
  assert.equal(dunkFrame(dunk,dunk.rise),2)
  assert.equal(dunkFrame(dunk,dunk.peak),3)
  assert.equal(dunkFrame(dunk,dunk.release-1e-6),3)
  assert.equal(dunkFrame(dunk,dunk.release),4)
  assert.equal(dunkFrame(dunk,dunk.impact),4)
  assert.equal(dunkFrame(dunk,dunk.returnAt-1e-6),5)
  assert.equal(dunkFrame(dunk,dunk.returnAt),6)
  assert.equal(dunkFrame(dunk,dunk.finish-1e-6),7)
})
