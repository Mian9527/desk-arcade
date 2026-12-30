import test from 'node:test'
import assert from 'node:assert/strict'
import {start, step} from '../rules.mjs'
import {deriveCollection, openingOptions} from '../collection.mjs'
import {unlock} from '../honors.mjs'
import {record, history, createArchive} from '../archive.mjs'
import {pilot,run} from './pilot.mjs'

test('默认开局按录像的 0 输入重建，不能用空数组等伪造自选',()=>{
  for(const mode of ['tour','daily','studio','rush','endless']){
    const initial=start('plain',42,mode)
    const row=record(null,initial,'start')
    assert.deepEqual(start('plain',42,mode,0,0,row.input),initial)
  }
  for(const invalid of [[],{},true,1,'']){
    assert.throws(()=>start('invalid',42,'tour',0,0,invalid),/开局选项无效/)
  }
})

test('仅结局入册，旧金卡保留，重复记录与低阶卡不重领',()=>{
  const row={phase:'end',mode:'tour',awards:['cast0','card:11:2','card:11:1']}
  const cards=deriveCollection([row,row,{...row,phase:'plan',awards:['cast1']},{...row,mode:'studio',awards:['cast2']}])
  assert.equal(cards.levels.length,42)
  assert.deepEqual(cards.counts,[2,2,1,0])
  assert.equal(cards.levels[0],3)
  assert.equal(cards.levels[11],2)
  assert.deepEqual(cards,deriveCollection([row]))
})

test('全员按实战逐级收集，候场不计，隐藏成就只发一次',()=>{
  for(let id=0;id<42;id++){
    const s=step(start('cards',23),'pick',0)
    s.squad=[{id,pos:0,star:1},{id:(id+1)%42,pos:48,star:3}]
    s.fight={won:false,bonds:[{}],units:[]}
    s.phase='end'
    const collect=()=>{unlock(s);return deriveCollection([s])}
    assert.deepEqual(collect().counts,[1,0,0,0])
    s.fight.won=true
    assert.equal(collect().levels[id],2)
    s.squad[0].star=2
    assert.equal(collect().levels[id],3)
    s.rival.boss=0
    assert.equal(collect().levels[id],4)
    assert.ok(collect().secrets.includes('secret:solo'))
    assert.equal(s.awards.length,new Set(s.awards).size)
  }
})

test('跨局解锁换搭档、换散件和战术，只有已得闪卡的一费队友可选',()=>{
  const rows=[{phase:'end',mode:'rush',awards:['card:0:2','card:9:2','card:1:1']}]
  const options=openingOptions(rows,0)
  assert.deepEqual(options.buddies.map(b=>b.id),[9])
  assert.deepEqual(options.gears.map(g=>g.id),[2])
  assert.deepEqual(options.tactics.map(t=>t.id),['audition'])
  assert.deepEqual(openingOptions([],0),{buddies:[],gears:[],tactics:[]})
})

test('开局替换等量席位和散件，开局日志逐步还原到结局，不影响每日和排练',()=>{
  const opening={buddy:9,gear:2,tactic:'audition'}
  const first=start('run',321,'rush',0,0,opening)
  let s=step(first,'pick',0)
  assert.deepEqual(s.squad.map(u=>u.id),[0,9])
  assert.deepEqual(s.bag,[0,2])
  assert.deepEqual([s.shop[0],s.free,s.gold],[9,1,8])
  const rows=[record(null,first,'start',opening),record(first,s,'pick',0)]
  const frames=[first,s]
  for(const {state,action,input} of pilot(s)){
    rows.push(record(s,state,action,input))
    frames.push(state)
    s=state
  }
  assert.equal(s.phase,'end')
  assert.deepEqual(history(JSON.parse(JSON.stringify(rows)),s.seq),JSON.parse(JSON.stringify(frames)))
  for(const mode of ['daily','studio'])assert.throws(()=>start('invalid',42,mode,0,0,opening))
  for(const bad of [{gear:10},{buddy:2},{buddy:0},{tactic:'free'},{gold:50}]){
    assert.throws(()=>step(start('bad',42,'tour',0,0,bad),'pick',0))
  }
  const camp=step(start('camp',42,'tour',0,0,{tactic:'bootcamp'}),'pick',0)
  assert.deepEqual([camp.cap,camp.xp,camp.gold],[4,6,4])
})

test('四项隐藏成就均可经极速出道合法操作赢得并在结束后入册',()=>{
  const equip=[['craft',[0,1]],['equip',[0,17]]]
  const pair=[['buy',0],['reroll'],['buy',0]]
  const month=[['fight'],['next'],['route',0],['perk',0]]
  for(const [key,seed,actions] of [
    ['guest',1,[['move',[17,48]],['challenge'],['deploy',[1,17]],['deploy',[2,25]]]],
    ['twins',147,[['buy',0],['buy',4],['reroll'],['buy',0],['buy',4],['move',[48,27]],['move',[49,25]],...equip]],
    ['solo',257,[...pair,...equip,...month,['move',[27,55]]]],
    ['bare',5,[...pair,...month]]
  ]){
    let s=start(key,seed,'rush')
    const rows=[record(null,s,'start')],frames=[s]
    function act(action,input){
      const prev=s
      s=step(prev,action,input)
      frames.push(s)
      rows.push(record(prev,s,action,input))
    }
    act('pick',0)
    for(const [action,input] of [...actions,['fight']]){
      act(action,input)
      while(s.phase==='battle')act('tick')
    }
    assert.ok(s.fight.won)
    assert.deepEqual(deriveCollection([s]).secrets,[])
    act('retire')
    const replay=history(JSON.parse(JSON.stringify(rows)),s.seq)
    assert.deepEqual(replay,JSON.parse(JSON.stringify(frames)))
    const earned=deriveCollection([s,replay.at(-1)]).secrets
    assert.equal(earned.filter(k=>k==='secret:'+key).length,1,key)
  }
})

test('两套异画各八位，覆盖十五队长和黑哨鸡',async()=>{
  const {altIds}=await import('../collection.mjs')
  assert.deepEqual(altIds,[0,1,2,3,4,8,37,41,5,6,7,36,38,39,40,9])
})

test('只用极速出道正常招募和战斗，42 人隐藏卡和所有开局奖励都能集齐',()=>{
  const routes=[[20,5],[25,37],[53,8],[27,39],[44,41],[47,2],[4,4],[33,3],[49,4],[10,37],[22,7]]
  const rows=routes.map(([seed,leader])=>run('rush',seed,0,leader,'strong').s)
  const cards=deriveCollection(rows)
  assert.deepEqual(cards.counts,[42,42,42,42])
  assert.deepEqual(cards.gears,[2,3,4,5,6,7,8,9])
  assert.deepEqual(cards.tactics,['audition','bootcamp'])
  assert.deepEqual(cards.buddies,[0,5,9,10,11,14,16,21,27,31,39])
  for(const {id} of openingOptions(rows,2).buddies){
    const s=step(start('partner',123,'endless',0,0,{buddy:id}),'pick',2)
    assert.deepEqual(s.squad.map(u=>u.id),[2,id])
  }
})

test('败场读档再重拍，撤回新队员普卡，退赛后多次复盘只入册一次',async()=>{
  const entries=new Map()
  const storage={get length(){return entries.size},key:i=>[...entries.keys()][i],
    getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)}
  const open=()=>createArchive('-collection',storage,async()=>null)
  const archive=open()
  const opening={gear:2}
  let s=start('retry',1,'tour',0,20,opening)
  const frames=[s]
  await archive.save(null,s,'start',opening)
  async function act(action,input){
    const prev=s
    s=step(prev,action,input)
    frames.push(s)
    await archive.save(prev,s,action,input)
  }
  async function fight(){
    await act('fight')
    while(s.phase==='battle')await act('tick')
  }
  await act('pick',0)
  await fight()
  await act('next')
  await act('route',s.routes.indexOf(11))
  await act('spot',1)
  await act('move',[17,48])
  await act('deploy',[1,27])
  await act('challenge')
  await fight()
  s=(await open().read('retry')).frames.at(-1)
  assert.ok(s.awards.includes('card:6:1'))
  assert.deepEqual(deriveCollection(await open().summaries()).counts,[0,0,0,0])
  await act('retake')
  assert.deepEqual(s.opening,opening)
  assert.ok(!s.awards.includes('card:6:1'))
  await act('move',[27,49])
  await act('move',[48,17])
  await fight()
  await act('retire')
  assert.throws(()=>step(s,'retire'))
  for(let i=0;i<2;i++){
    const replay=open()
    assert.deepEqual((await replay.read('retry')).frames,JSON.parse(JSON.stringify(frames)))
    const cards=deriveCollection(await replay.summaries())
    assert.equal(cards.levels[6],0)
    assert.equal(cards.counts[0],2)
    assert.deepEqual(cards.gears,[2])
  }
})
