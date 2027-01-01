import test from 'node:test'
import assert from 'node:assert/strict'
import {sample} from '../showcase.mjs'
import {step} from '../rules.mjs'

const KETTLE_ID=40
const PEAR_ID=41
const PAIR_ID=33
const DUET_TITLE='进退两难'
const ATK_GAP=20

function alive(unit){
  return !!unit&&unit.hp>0
}

function unitByRole(fight,id,side){
  const unit=fight.units.find(u=>u.id===id&&u.side===side)
  if(!unit)throw Error('试招缺少角色 '+id)
  return unit
}

function foesOf(units){
  return units.filter(u=>u.side&&alive(u))
}

function highestAttack(units){
  const foes=foesOf(units)
  if(!foes.length)throw Error('进退两难缺少存活对手')
  return foes.reduce((best,unit)=>unit.atk>best.atk?unit:best)
}

function duetTake(id){
  if(id!==KETTLE_ID&&id!==PEAR_ID)throw Error('进退两难入口只能是退退壶或奥梨给')
  const take=sample(id,'duet',PAIR_ID)
  if(!take?.before?.fight?.units||!take?.after?.fight?.units)throw Error('进退两难试招缺少战斗局面')
  return take
}

function isolatedBefore(){
  return structuredClone(duetTake(KETTLE_ID).before)
}

function eventsOf(events,type,source,target){
  return events.filter(event=>event.type===type&&event.source===source&&(target==null||event.target===target))
}

function raiseAttack(before,target){
  if(!target?.side)throw Error('只能抬高对方单位的攻击力')
  const peak=Math.max(...foesOf(before.fight.units).map(unit=>unit.atk))
  target.atk=peak+ATK_GAP
}

function place(units,spots){
  if(units.length!==spots.length)throw Error('站位数量与单位数量不一致')
  const used=new Set()
  units.forEach((unit,index)=>{
    const pos=spots[index]
    if(!Number.isInteger(pos)||pos<0||pos>47)throw Error('站位超出球场范围')
    if(used.has(pos))throw Error('隔离试招站位重叠')
    used.add(pos)
    unit.pos=pos
  })
}

function assertChase(before,after,kettle,pear,target){
  const fx=after.fight.fx
  const maxAtk=Math.max(...foesOf(before.fight.units).map(unit=>unit.atk))
  assert.equal(target.atk,maxAtk)
  const steam=eventsOf(fx,'steam',kettle.uid)[0]
  const chase=eventsOf(fx,'burst',pear.uid,target.uid)[0]
  const stun=eventsOf(fx,'stun',pear.uid,target.uid)[0]
  if(!steam)throw Error('进退两难缺少退退壶蒸汽')
  if(!chase)throw Error('进退两难缺少奥梨给追击')
  if(!stun)throw Error('进退两难缺少奥梨给眩晕')
  assert.equal(steam.target,target.uid)
  assert.ok(steam.n>0)
  assert.equal(chase.target,steam.target)
  assert.ok(chase.n>0)
  assert.equal(stun.target,steam.target)
  const ended=after.fight.units.find(unit=>unit.uid===target.uid)
  assert.ok(ended)
  assert.ok(ended.stun>=1)
  assert.ok(fx.indexOf(steam)<fx.indexOf(chase))
  assert.ok(fx.indexOf(chase)<fx.indexOf(stun))
  return {steam,chase,stun}
}

test('进退两难两个入口战报相同，蒸汽命中攻击最高敌人，奥梨给追击同一目标并眩晕，重放一致',()=>{
  const kettleTake=duetTake(KETTLE_ID)
  const pearTake=duetTake(PEAR_ID)
  assert.equal(kettleTake.title,DUET_TITLE)
  assert.equal(pearTake.title,DUET_TITLE)
  assert.equal(kettleTake.pairId,PAIR_ID)
  assert.equal(pearTake.pairId,PAIR_ID)
  assert.deepEqual(pearTake.after.fight.fx,kettleTake.after.fight.fx)
  assert.deepEqual(step(kettleTake.before,'tick'),kettleTake.after)
  assert.deepEqual(step(pearTake.before,'tick'),pearTake.after)
  const kettle=unitByRole(kettleTake.before.fight,KETTLE_ID,0)
  const pear=unitByRole(kettleTake.before.fight,PEAR_ID,0)
  const target=highestAttack(kettleTake.before.fight.units)
  assertChase(kettleTake.before,kettleTake.after,kettle,pear,target)
  assert.equal(kettleTake.after.fight.fx[0].text,DUET_TITLE)
})

test('进退两难改隔离站位可撞墙或撞人，退退壶碰撞与奥梨给追击分开结算',()=>{
  for(const mode of ['wall','person']){
    const before=isolatedBefore()
    const kettle=unitByRole(before.fight,KETTLE_ID,0)
    const pear=unitByRole(before.fight,PEAR_ID,0)
    const ally=before.fight.units.find(unit=>!unit.side&&unit.uid!==kettle.uid&&unit.uid!==pear.uid)
    const target=highestAttack(before.fight.units)
    const others=foesOf(before.fight.units).filter(unit=>unit.uid!==target.uid)
    if(!ally)throw Error('进退两难隔离试招缺少旁观队友')
    if(others.length<3)throw Error('进退两难隔离试招缺少对照对手')
    raiseAttack(before,target)
    if(mode==='wall'){
      // 目标贴对方底线，蒸汽命中后无路可退，碰撞由退退壶结算。
      place([kettle,pear,ally,target,...others],[19,11,3,23,0,8,32])
    }else{
      // 目标身后一格站着另一名对手，击退立刻撞人。
      place([kettle,pear,ally,target,others[0],others[1],others[2]],[19,27,3,20,21,0,8])
    }
    const after=step(before,'tick')
    const {steam,chase,stun}=assertChase(before,after,kettle,pear,target)
    const crash=eventsOf(after.fight.fx,'burst',kettle.uid,target.uid)
    const crashStun=eventsOf(after.fight.fx,'stun',kettle.uid,target.uid)
    assert.equal(crash.length,1)
    assert.ok(crash[0].n>0)
    assert.notEqual(crash[0],chase)
    assert.equal(crashStun.length,1)
    assert.notEqual(crashStun[0],stun)
    assert.ok(after.fight.fx.indexOf(steam)<after.fight.fx.indexOf(crash[0]))
    assert.ok(after.fight.fx.indexOf(crash[0])<after.fight.fx.indexOf(chase))
    assert.equal(after.fight.units.find(unit=>unit.uid===target.uid).pos,target.pos)
    assert.deepEqual(step(before,'tick').fight.fx,after.fight.fx)
  }
})

test('进退两难隔离站位留出退路时没有退退壶碰撞，奥梨给仍追击同一目标',()=>{
  const before=isolatedBefore()
  const kettle=unitByRole(before.fight,KETTLE_ID,0)
  const pear=unitByRole(before.fight,PEAR_ID,0)
  const ally=before.fight.units.find(unit=>!unit.side&&unit.uid!==kettle.uid&&unit.uid!==pear.uid)
  const target=highestAttack(before.fight.units)
  const others=foesOf(before.fight.units).filter(unit=>unit.uid!==target.uid)
  if(!ally)throw Error('进退两难隔离试招缺少旁观队友')
  raiseAttack(before,target)
  place([kettle,pear,ally,target,...others],[19,11,3,20,0,8,32])
  const after=step(before,'tick')
  const {chase}=assertChase(before,after,kettle,pear,target)
  assert.equal(eventsOf(after.fight.fx,'burst',kettle.uid,target.uid).length,0)
  assert.equal(eventsOf(after.fight.fx,'stun',kettle.uid,target.uid).length,0)
  assert.equal(chase.source,pear.uid)
  assert.notEqual(after.fight.units.find(unit=>unit.uid===target.uid).pos,target.pos)
  assert.deepEqual(step(before,'tick').fight.fx,after.fight.fx)
})

import {createLiveScore} from '../live/score.mjs'
import {effectPlan} from '../effects.mjs'
import {drawBeat} from '../bursts.mjs'
import {createMotion} from '../showcase3d/arena/motion.mjs'
import * as T from '../../../release/public/office/three.js'

test('进退两难绕后和侧击都按战报落点，退场不追击，免控无星，重绘回原位',()=>{
  for(const mode of ['open','wall','person','immune','out','shield']){
    const before=isolatedBefore(),enemy=highestAttack(before.fight.units)
    if(mode==='wall')enemy.pos=22
    if(mode==='person')foesOf(before.fight.units).find(u=>u!==enemy).pos=21
    if(mode==='immune')enemy.mods.immune=1
    if(mode==='out')enemy.hp=1
    if(mode==='shield')enemy.shield=1000
    const after=step(before,'tick'),score=createLiveScore(before,after)
    const a=score.beats[0].actions.find(a=>a.trap),d=a.trap
    const plan=effectPlan(after.fight,'full')
    assert.deepEqual(d.hits.map(h=>h.event),plan.main.trap.hits.map(h=>h.event))
    assert.equal(d.blocked,mode==='wall'||mode==='person')
    assert.equal(!!d.punch,mode!=='out')
    if(d.crash)assert.ok(a.at[d.steam.i]<a.at[d.crash.i]&&a.at[d.crash.i]<a.at[d.punch.i])
    const points=Array.from({length:48},(_,i)=>({x:i%8*100,y:Math.floor(i/8)*85,w:90,h:90}))
    const words=[]
    const c=new Proxy({globalAlpha:1,fillText:v=>words.push(v)},{get:(o,k)=>o[k]??(()=>{})})
    for(const t of [.32,.71,1])drawBeat(c,plan,points,t)
    assert.equal(words.filter(w=>w==='退').length,1)
    assert.equal(words.filter(w=>w==='进').length,mode==='out'?0:1)
    if(!d.punch)continue
    assert.equal(!!d.punch.stun,mode!=='immune')
    if(mode==='shield')assert.ok(d.hits.every(h=>!h.damage))
    const models=new Map(),point=p=>new T.Vector3(p%8,0,Math.floor(p/8))
    for(const {id,uid,side} of before.fight.units){
      const model=new T.Group()
      model.userData={id,side,baseYaw:0,radius:.38,height:1}
      models.set(uid,model)
    }
    const motion=createMotion(T,{models,point})
    const draw=t=>{motion.update(score.at(t));return models.get(a.target).position.clone()}
    const punch=draw(a.at[d.punch.i])
    assert.equal(punch.x>point(d.end).x,!d.blocked)
    assert.ok(draw(a.finish).distanceTo(point(a.to))<1e-6)
    assert.ok(punch.distanceTo(draw(a.at[d.punch.i]))<1e-6)
  }
})
