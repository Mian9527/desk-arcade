import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'

/** 影流喵的角色编号。取值范围为图鉴约定的整数 37。 */
const CAT_ID=37
/** 电瓶侠的角色编号。取值范围为图鉴约定的整数 38。 */
const BATTERY_ID=38
/** 「带电蹦迪」合拍编号。取值范围为图鉴约定的整数 32。 */
const DUET_ID=32
/** 能量上限。取值范围为规则约定的正数 100。 */
const ENERGY_CAP=100
/** 带电蹦迪每击给搭档一方最多恢复的能量。取值范围为规则约定的正数 25。 */
const GAIN_CAP=25
/** 本用例给影流喵设置的开场能量。取值范围为 0 至 100 的整数 95。 */
const CAT_START=95
/** 本用例给电瓶侠设置的开场能量。取值范围为 0 至 100 的整数 0。 */
const BATTERY_START=0

/**
 * 读取带电蹦迪试招的开场局面，不使用 sample 预结算结果。
 * @returns {object} 试招开场状态，必须含 fight.units。
 * @throws {Error} 试招缺少战斗局面时抛出。
 */
function takeBefore(){
  const {before}=sample(CAT_ID,'duet',DUET_ID)
  if(!before?.fight?.units)throw Error('带电蹦迪试招缺少战斗局面')
  return before
}

/**
 * 在单位列表中查找指定编号的己方正式队员。
 * @param {Array<{id:number,side:number,summon?:boolean}>} units 战斗单位列表。
 * @param {number} id 角色编号，取值范围为图鉴中的队员编号。
 * @returns {{id:number,side:number,uid:number,mp:number,summon?:boolean}} 对应的己方正式队员。
 * @throws {Error} 列表中没有该队员时抛出。
 */
function allyById(units,id){
  const unit=units.find(u=>u.id===id&&!u.side&&!u.summon)
  if(!unit)throw Error('带电蹦迪试招缺少指定搭档')
  return unit
}

/**
 * 取出本拍带电蹦迪合拍记录及其后续事件。
 * @param {Array<{type:string,text?:string,span?:number}>} fx 本拍战斗记录。
 * @returns {Array<object>} 从合拍起手到该次合拍结束的事件。
 * @throws {Error} 缺少带电蹦迪记录或 span 非法时抛出。
 */
function duetEvents(fx){
  const start=fx.findIndex(e=>e.type==='duet'&&e.text==='带电蹦迪')
  if(start<0)throw Error('本拍没有带电蹦迪记录')
  const span=fx[start].span
  if(!Number.isInteger(span)||span<0)throw Error('带电蹦迪记录缺少事件跨度')
  return fx.slice(start,start+1+span)
}

/**
 * 按合拍记录把每次命中与随后双方回能配对。
 * @param {Array<{type:string,target:number,n:number}>} events 带电蹦迪动作事件。
 * @param {number} catUid 影流喵单位编号。
 * @param {number} batteryUid 电瓶侠单位编号。
 * @returns {Array<{hit:object,cat:object,battery:object}>} 每击对应的命中和双方回能记录。
 * @throws {Error} 某次命中后缺少任一方回能记录时抛出。
 */
function hitGains(events,catUid,batteryUid){
  const hits=[]
  let current=null
  for(const event of events.slice(1)){
    if(event.type==='bolt'){
      current={hit:event,cat:null,battery:null}
      hits.push(current)
      continue
    }
    if(event.type!=='energy'||!current)continue
    if(event.target===catUid)current.cat=event
    if(event.target===batteryUid)current.battery=event
  }
  if(!hits.length)throw Error('带电蹦迪没有命中记录')
  for(const hit of hits){
    if(!hit.cat||!hit.battery)throw Error('带电蹦迪命中后缺少双方回能记录')
  }
  return hits
}

/**
 * 计算当前能量下一次回能的实际增量，各自按上限封顶。
 * @param {number} mp 回能前能量，取值范围为 0 至 100。
 * @returns {number} 本次实际增加的能量，取值范围为 0 至 25。
 */
function cappedGain(mp){
  return Math.min(GAIN_CAP,Math.max(0,ENERGY_CAP-mp))
}

/**
 * 列出己方影流喵分身。
 * @param {Array<{id:number,side:number,summon?:boolean,uid:number}>} units 战斗单位列表。
 * @returns {Array<object>} 己方影流喵召唤分身。
 */
function catCopies(units){
  return units.filter(u=>u.id===CAT_ID&&!u.side&&u.summon)
}

/**
 * 带电蹦迪在影流喵接近满能、电瓶侠空能时，按真实日志核对每击各自封顶，且不新增分身。
 * @returns {void} 无返回值。
 * @throws {AssertionError} 回能增量、封顶独立性或分身数量与规则不符时由断言抛出。
 * @throws {Error} 试招局面或战斗日志缺少必要记录时抛出。
 */
test('带电蹦迪每击回能各自封顶且不新增分身',()=>{
  const before=takeBefore()
  const cat=allyById(before.fight.units,CAT_ID)
  const battery=allyById(before.fight.units,BATTERY_ID)
  cat.mp=CAT_START
  battery.mp=BATTERY_START
  const after=step(before,'tick')
  const hits=hitGains(duetEvents(after.fight.fx),cat.uid,battery.uid)
  let catMp=CAT_START,batteryMp=BATTERY_START
  for(const [index,hit] of hits.entries()){
    const catGain=cappedGain(catMp),batteryGain=cappedGain(batteryMp)
    assert.equal(hit.cat.n,catGain)
    assert.equal(hit.battery.n,batteryGain)
    assert.equal(hit.cat.source,cat.uid)
    assert.equal(hit.battery.source,cat.uid)
    assert.notEqual(hit.cat.n,hit.battery.n)
    catMp+=hit.cat.n
    batteryMp+=hit.battery.n
    assert.ok(catMp<=ENERGY_CAP)
    assert.ok(batteryMp<=ENERGY_CAP)
    if(index===0){
      assert.equal(hit.cat.n,ENERGY_CAP-CAT_START)
      assert.equal(hit.battery.n,GAIN_CAP)
      assert.equal(catMp,ENERGY_CAP)
    }else{
      assert.equal(hit.cat.n,0)
      assert.equal(hit.battery.n,GAIN_CAP)
    }
  }
  assert.equal(catCopies(before.fight.units).length,0)
  assert.equal(catCopies(after.fight.units).length,0)
  assert.equal(after.fight.units.length,before.fight.units.length)
  assert.ok(!after.fight.fx.some(e=>e.type==='egg'))
  assert.ok(!after.fight.fx.some(e=>e.type==='skill'&&e.source===cat.uid))
})
