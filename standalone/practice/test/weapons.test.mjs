import test from 'node:test'
import assert from 'node:assert/strict'
import { heroes } from '../roster.mjs'
import { actor, bosses } from '../rivals.mjs'
import { weapon, weapons } from '../weapons.mjs'

test('球员和队长使用同一套专属武器，近远程遵循原始定位', () => {
  const catalog = heroes.map(({id,range}) => {
    const item = weapon({id})
    assert.equal(item.id,id)
    assert.equal(item.melee, range === 1)
    assert.equal(Boolean(item.shot), range > 1)
    assert.equal(weapon({id,captain:true,side:1}),item)
    return item
  })
  assert.equal(new Set(catalog.map(item=>item.shape)).size,42)
  assert.equal(catalog[0].shot,'basketball')
  assert.equal(catalog[2].shot,'wave')
  assert.equal(catalog[31].shot,'friedEgg')
  assert.equal(weapons[47].shot,'roman')
  assert.equal(catalog[11].shape,'rake')
})

test('读谱人用金边乐谱远射，三种召唤物依旧用自己的近战武器',()=>{
  const reader=weapon({id:54,boss:12})
  assert.equal(reader.name,'金边乐谱')
  assert.equal(reader.shot,'staffNote')
  const chicks=[{id:10},{id:17,child:true},{id:10,child:true}].map(u=>weapon({...u,summon:true,chick:true}))
  assert.deepEqual(chicks.map(w=>[w.id,w.shape]),[[55,'beak'],[56,'piston'],[57,'feather']])
  assert.ok(chicks.every(w=>w.melee))
})

test('每件普攻都从原画发力，不额外挂手持武器',()=>{
  for(const w of weapons){
    assert.ok(w.origin?.length===2&&w.origin.every(Number.isFinite),w.name)
    if(w.shape==='sword')assert.deepEqual(w.origin,[.431,.114],'剑柄从脚下剑鞘右端抽出')
    else assert.ok(Math.abs(w.origin[0])<.4&&w.origin[1]>0&&w.origin[1]<1,w.name)
  }
})

test('首领按机制编号取武器，破壳、分裂和机甲继承不误用母体，镜像和影分身沿用原武器',()=>{
  for(const {id,face} of bosses){
    const unit = {id:face,boss:id}
    const item = weapon(unit)
    assert.equal(item.id,42+id)
    assert.equal(item.melee,actor(unit).range===1)
  }
  assert.equal(weapon({id:10,summon:true,chick:true}).shape,'beak')
  assert.equal(weapon({id:10,summon:true,chick:true,child:true}).shape,'feather')
  assert.equal(weapon({id:17,summon:true,chick:true,child:true}).shape,'piston')
  assert.equal(weapon({id:37,summon:true,chick:false}),weapon({id:37}))
  assert.equal(weapon({id:0,uid:-2,side:1}),weapon({id:0}))
  assert.equal(weapon(null),undefined)
  for(const prop of ['name','action','shape']){
    assert.equal(new Set(weapons.map(item=>item[prop])).size,58)
  }
})
