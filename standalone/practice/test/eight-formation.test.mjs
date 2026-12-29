import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {standing,bonds,heroes,leaders} from '../roster.mjs'
import {record,history,version} from '../archive.mjs'

const captains={球场:0,鸡群:1,唱跳:2,背带:40}
test('每位队长都能排练四套八人阵，换回普通阵容恢复原队长、清除临时特招',()=>{
  for(const leader of leaders){
    let s=step(start('test',17,'studio'),'pick',leader)
    assert.throws(()=>step(s,'eight','鬼畜'))
    for(const [tag,captain] of Object.entries(captains)){
      s=step(s,'eight',tag)
      assert.equal(s.leader,captain)
      assert.equal(s.squad.find(u=>u.captain).id,captain)
      assert.equal(new Set(standing(s).map(u=>u.id)).size,8)
      assert.equal(bonds(standing(s),s)[tag],8)
      assert.deepEqual(s.perks,tag==='鸡群'?['team1']:tag==='背带'?['team3']:[])
      assert.throws(()=>step(s,'scout',tag))
    }
    s=step(s,'band',0)
    assert.equal(s.leader,leader)
    assert.deepEqual(s.perks,[])
    assert.equal(s.eight,undefined)
  }
})

test('六位不同原生成员上场可花八金特招一次，替补、重复、同款强化、其他标签无效',()=>{
  const s=step(start('scout',17,'tour'),'pick',1)
  const team=step(step(start('plan',17,'studio'),'pick',1),'eight','鸡群')
  const plan={...s,squad:team.squad,cap:8,gold:8}
  const six=step(plan,'move',[team.squad.find(u=>u.id===35).pos,48])
  const bought=step(six,'scout','鸡群')
  assert.equal(bought.gold,0)
  assert.equal(bought.scouted,'鸡群')
  assert.deepEqual(bought.perks,['team1'])
  assert.equal(bonds(standing(bought),bought).鸡群,7)
  assert.throws(()=>step({...six,gold:7},'scout','鸡群'))
  assert.throws(()=>step({...six,perks:['team1']},'scout','鸡群'))
  assert.throws(()=>step({...six,scouted:'球场'},'scout','鸡群'))
  assert.throws(()=>step(six,'scout','鬼畜'))
  assert.throws(()=>step(step(six,'move',[six.squad.find(u=>u.id===9).pos,49]),'scout','鸡群'))
  assert.throws(()=>step({...six,squad:six.squad.map(u=>u.id===9?{...u,id:1}:u)},'scout','鸡群'))
  assert.throws(()=>step(six,'eight','鸡群'))
})

// 仅走玩家可操作的路径。每个月先找缺的原生队员，留一席给不同名的搭档。
for(const [tag,leader] of Object.entries(captains))test('练习生涯 · '+tag+' 从签约到八人开战再到结算，全程从录像还原',()=>{
  let s=start('tour-'+tag,17,'tour')
  const rows=[record(null,s,'start')],frames=[s]
  function act(action,input=0){
    const before=s
    s=step(before,action,input)
    rows.push(record(before,s,action,input))
    frames.push(s)
  }
  act('pick',leader)
  const native=id=>heroes[id].tags.includes(tag)
  const count=()=>bonds(standing(s))[tag]
  const slots=[19,27,11,35,17,25,9,33,18,26]
  while(s.phase!=='end'){
    if(s.phase==='route')act('route',0)
    else if(s.phase==='perk')act('perk',0)
    else if(s.phase==='result')act('next')
    else if(s.phase==='battle')act(s.fight.beat===4&&s.fight.cues?'cue':'tick')
    else{
      assert.equal(s.phase,'plan')
      if(!s.scouted){
        for(let roll=0;roll<6;roll++){
          for(const [index,id] of s.shop.entries()){
            if(id==null||s.squad.some(u=>u.id===id)||heroes[id].cost>s.gold)continue
            if(!native(id)&&(s.squad.some(u=>!native(u.id))||count()<7))continue
            if(standing(s).length<s.cap)act('deploy',[index,slots.find(p=>!s.squad.some(u=>u.pos===p))])
            else act('buy',index)
          }
          while(s.cap<8&&s.gold>=6)act('train')
          for(const u of s.squad.filter(u=>u.pos>=48)){
            if(standing(s).length<s.cap)act('move',[u.pos,slots.find(p=>!s.squad.some(v=>v.pos===p))])
          }
          if(count()>=7&&standing(s).length===8){
            if(count()===7&&s.gold>=8)act('scout',tag)
            break
          }
          if(s.gold<8||roll===5)break
          act('reroll')
        }
      }
      act('fight')
    }
  }
  const first=frames.find(f=>f.fight?.bonds[0][tag]===8)
  assert.ok(first,tag+' 未成型，结束于第 '+s.month+' 月，主力 '+standing(s).map(u=>u.id))
  assert.ok(version>=4)
  assert.equal(s.v,version)
  const replay=history(JSON.parse(JSON.stringify(rows)),s.seq)
  assert.deepEqual(replay,JSON.parse(JSON.stringify(frames)))
  const moves=replay.flatMap(f=>f.fight?.fx.filter(e=>e.type==='eight'&&e.side===0).map(e=>e.text)??[])
  const expected={球场:'篮球风暴',鸡群:'机甲继承',唱跳:'连续演出',背带:'断带狂暴'}
  assert.ok(moves.includes(expected[tag]),tag+' 须在实际赛程的战报中出现')
  const resumed=history(JSON.parse(JSON.stringify(rows.slice(0,first.seq+1))),first.seq).at(-1)
  const next=rows[first.seq+1]
  assert.deepEqual(JSON.parse(JSON.stringify(step(resumed,next.action,next.input))),replay[next.n])
  console.log(tag,'成型月',first.month,'主力',standing(first).map(u=>u.id).join(','),'特招',first.scouted,
    '效果',[...new Set(moves)].join('、'),'结束月',s.month,s.reason,'步数',s.seq)
})
