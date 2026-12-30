import test from 'node:test'
import assert from 'node:assert/strict'
import {heroes,leaders,cues,traits,traitText,eightText,standing,bonds} from '../roster.mjs'
import {gear,labels} from '../gear.mjs'
import {duets} from '../duets.mjs'
import {bosses,lineup} from '../rivals.mjs'
import {start,step} from '../rules.mjs'
import {album,choose,traitHint} from '../ui.mjs'
import {rivalList,scouting,synergyInfo} from '../table.mjs'

const ui={rows:[],earned:new Set(),mode:'tour',level:0}
// 仅检查效果正文。招式名里的梗、费用、实战飘字和回放拍数仍可带数字。
function check(name,text){
  assert.ok(text?.trim(),name+' 缺少招式说明')
  assert.doesNotMatch(text,/[0-9０-９%％]|[一二两三四五六七八九十百千万半]\s*[倍成拍秒格次段点层名只道拳球条位粒枚列人个]|翻倍|半血|一半/,name+' 的效果说明含数值：'+text)
}

test('队员绝招和双人合拍在图鉴中展示无数值的效果说明',()=>{
  for(const h of heroes){
    check(h.skill,h.desc)
    assert.ok(album({...ui,tab:0,entry:h.id}).includes('<p>'+h.desc+'</p>'),h.skill)
  }
  for(const d of duets){
    check(d.name,d.text)
    assert.ok(album({...ui,tab:5,entry:d.id}).includes('<p>'+d.text+'</p>'),d.name)
  }
})

test('选人页保留所有队长的救场效果，不写具体参数',()=>{
  for(const leader of leaders){
    const [name,text]=cues[leader]
    check(name,text)
    assert.ok(choose({...ui,leader}).includes(text),name)
  }
})

test('羁绊图鉴、布阵提示和详情保留触发人数，效果不列数值',()=>{
  const state=step(start('traits',25,'studio'),'pick',0)
  const counts=bonds(standing(state),state)
  for(const [entry,tag] of traits.entries()){
    const tiers=eightText[tag]?'2 / 4 / 6 / 8 人':'2 / 4 / 6 人'
    const text=traitText[tag]
    check(tag,text.replace(/[2468二四六八]\s*人/g,''))
    const html=album({...ui,tab:1,entry})
    assert.ok(html.includes('<div class="bookMeta">'+tiers+'</div>')&&html.includes(text),tag)
    for(const detail of [traitHint(tag,counts[tag]),synergyInfo(state,tag)]){
      assert.ok(detail.includes(tiers)&&detail.includes(text)&&detail.includes(counts[tag]+' 人'),tag)
    }
  }
  assert.match(traitText.鸡群,/[4四]\s*人.*分裂.*[6六]\s*人.*机甲鸡/)
})

test('装备图鉴仍按实际属性展示散件和成品的数值',()=>{
  for(const g of gear){
    const html=album({...ui,tab:3,entry:g.id})
    assert.ok(html.includes('<p>'+g.text+'</p>'),g.name)
    for(const [key,value] of Object.entries(g.mods)){
      if(labels[key].includes('@'))assert.ok(g.text.includes(labels[key].replace('@',value)),g.name+' '+key)
    }
  }
})

test('羁绊图鉴保留人数门槛，八人绝招本身不写具体参数',()=>{
  for(const [tag,text] of Object.entries(eightText)){
    check(tag,text)
    const html=album({...ui,tab:1,entry:traits.indexOf(tag)})
    assert.ok(html.includes('8 人')&&html.includes(text),tag)
  }
})

test('排练的首领选择列表展示招式效果，不写具体参数',()=>{
  const html=rivalList({rival:{boss:0}})
  for(const b of bosses){
    check(b.skill,b.desc)
    assert.ok(html.includes(b.desc),b.name)
  }
})

test('侦察普通对手、读谱人和双首领均按原阵容展示最新说明，不回写旧录像',()=>{
  const plan=step(start('skill-copy',25,'tour',0,19),'pick',0)
  const at=month=>{
    const state={...plan,month}
    return {...state,rival:lineup(state)}
  }
  const studio=step(start('skill-copy',25,'studio'),'pick',0)
  const reader=step(step(studio,'band',4),'setBoss',12)
  for(const state of [at(15),reader,at(30)]){
    const old={...state,rival:{...state.rival,tip:'旧版说明：第 3 拍造成 150% 伤害'}}
    const saved=structuredClone(old)
    const html=scouting(old)
    assert.ok(state.rival.tip&&html.includes(state.rival.tip))
    assert.equal(html,scouting(state))
    assert.deepEqual(old,saved)
  }
})
