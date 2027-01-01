import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'

/** 球场列数，与玩法文档中的 8 列棋盘一致。取值范围为文档约定的正整数。 */
const BOARD_COLS=8
/** 灵魂烧烤每多串到一名对手时回复的能量。取值范围为规则约定的正数。 */
const ENERGY_PER_EXTRA=20
/** 灵魂烧烤自身回能上限。取值范围为规则约定的正数。 */
const ENERGY_CAP=100

/**
 * 读取棋格所在列。
 * @param {number} pos 棋格编号，范围为 0 至 47 的整数。
 * @returns {number} 列号，范围为 0 至 7。
 * @throws {RangeError} 棋格编号不是该范围内的整数时抛出。
 */
function columnOf(pos){
  if(!Number.isInteger(pos)||pos<0||pos>=BOARD_COLS*6)throw RangeError('棋格编号无效')
  return pos%BOARD_COLS
}

/**
 * 取出当前时刻各单位的体力快照，供回看对照。
 * @param {{at:Function}} score createLiveScore 返回的分镜。
 * @param {number} time 回看时刻，单位为秒，范围为 0 至 duration。
 * @returns {Array<[number,number]>} 按单位编号排列的 [uid, hp]。
 * @throws {TypeError} score 缺少 at 接口时抛出。
 */
function hpShot(score,time){
  return [...score.at(time).units.values()].map(u=>[u.uid,u.hp]).sort((a,b)=>a[0]-b[0])
}

/**
 * 收集灵魂烧烤试招的公开分镜、烧烤事件和开场对手。
 * @returns {{before:object,after:object,score:object,log:object[],grills:object[],foes:object[],caster:number}} 试招局面与分镜。
 * @throws {Error} 试招缺少烧烤记录或施法者时抛出。
 */
function grillTake(){
  const {before,after}=sample(39,'skill')
  const log=structuredClone(after.fight.fx)
  const score=createLiveScore(before,after)
  const grills=score.events.filter(e=>e.type==='grill')
  const skill=score.events.find(e=>e.type==='skill')
  if(!skill||!grills.length)throw Error('灵魂烧烤试招缺少施法或烧烤记录')
  const foes=[...score.at(0).units.values()].filter(u=>u.side&&u.hp>0)
  return {before,after,score,log,grills,foes,caster:skill.source}
}

test('灵魂烧烤试招至少两人同列，逐人仅一次烧烤并按额外人数回能',()=>{
  const {score,grills,foes,caster}=grillTake()
  const hits=new Map()
  for(const e of grills)hits.set(e.target,(hits.get(e.target)??0)+1)
  assert.ok([...hits.values()].every(n=>n===1),'每位对手只应被烧烤一次')
  const cooked=foes.filter(u=>hits.has(u.uid))
  assert.ok(cooked.length>=2,'试招应至少串到同列两人')
  const cols=new Set(cooked.map(u=>columnOf(u.pos)))
  assert.equal(cols.size,1)
  const line=foes.filter(u=>columnOf(u.pos)===[...cols][0])
  assert.deepEqual(new Set(line.map(u=>u.uid)),new Set(hits.keys()))
  const extra=cooked.length-1
  const gain=Math.min(ENERGY_CAP,extra*ENERGY_PER_EXTRA)
  const startMp=score.at(0).units.get(caster).mp
  const endMp=score.at(score.duration).units.get(caster).mp
  const energy=score.events.filter(e=>e.type==='energy'&&e.target===caster)
  assert.equal(energy.reduce((n,e)=>n+e.n,0),gain)
  assert.equal(endMp,Math.min(ENERGY_CAP,gain))
  assert.ok(startMp>=endMp)
})

test('灵魂烧烤回看、终局血量与日志保持一致',()=>{
  const {after,score,log,grills}=grillTake()
  const marks=[0,...score.events.map(e=>e.time),score.duration]
  const shots=marks.map(t=>hpShot(score,t))
  for(const e of grills){
    const prev=[...marks].reverse().find(t=>t<e.time)??0
    const before=score.at(prev).units.get(e.target).hp
    const afterHp=score.at(e.time).units.get(e.target).hp
    assert.equal(before-afterHp,e.n)
  }
  for(let i=marks.length-1;i>=0;i--)assert.deepEqual(hpShot(score,marks[i]),shots[i])
  assert.deepEqual(hpShot(score,0),shots[0])
  const ended=score.at(score.duration).units
  for(const u of after.fight.units)assert.equal(ended.get(u.uid).hp,u.hp)
  assert.deepEqual([...ended.values()].map(u=>[u.uid,u.hp]).sort((a,b)=>a[0]-b[0]),
    after.fight.units.map(u=>[u.uid,u.hp]).sort((a,b)=>a[0]-b[0]))
  assert.deepEqual(after.fight.fx,log)
  assert.deepEqual(score.events.filter(e=>e.type==='grill').map(e=>[e.target,e.n]),
    log.filter(e=>e.type==='grill').map(e=>[e.target,e.n]))
})
