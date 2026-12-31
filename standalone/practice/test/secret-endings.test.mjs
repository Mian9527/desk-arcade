import test from 'node:test'
import assert from 'node:assert/strict'
import {ending,unlock,secretEndings,endingShow} from '../honors.mjs'
import {heroes} from '../roster.mjs'
import {start,step} from '../rules.mjs'
import {record,history} from '../archive.mjs'
import {pilot} from './pilot.mjs'
import {challengePilot} from './challenge-pilot.mjs'

// 结算边界。各项都差一步，包括候场的三星。
function finale() {
  return {mode:'tour',phase:'end',victory:true,challenge:10,bosses:5,
    found:2,risksWon:4,losses:1,hp:16,gold:49,squad:[{pos:0,star:2},{pos:48,star:3}],
    fight:{won:true,bonds:[{鸡群:3}],units:[{side:1,boss:8,hp:0}]}}
}

test('第十层起五次大考都要赢，单靠层号或击倒召唤物仍是普通结局',()=>{
  const s=finale()
  s.fight.units.push({side:1,hp:0,summon:true})
  assert.equal(ending(s)[0],'全宇宙出道')
  s.fight.units.push({side:1,boss:0,hp:0})
  assert.equal(ending(s)[0],'双份录取通知')
  s.bosses=4
  assert.equal(ending(s)[0],'全宇宙出道')
  s.found=3
  assert.equal(ending(s)[0],'原来你也看见了')
})

test('双首领各记一枚奖章，重复结算不重发，败场不颁发',()=>{
  const s={...finale(),rival:{boss:8,partner:0},awards:[],leader:0}
  s.fight.won=false
  unlock(s)
  assert.deepEqual(s.awards.filter(k=>k.startsWith('boss')),[])
  s.fight.won=true
  unlock(s)
  unlock(s)
  assert.deepEqual(s.awards.filter(k=>k.startsWith('boss')).sort(),['boss0','boss8'])
})

test('八条线索按优先级只揭晓一幕，普通结局、排练、败场和重拍前不提前揭晓',()=>{
  const s=finale()
  function reveal(name){
    const [reason,afterword]=ending(s)
    assert.equal(reason,name)
    const result={...s,reason,afterword}
    const show=endingShow(result)
    if(name==='全宇宙出道')return assert.equal(show,null)
    assert.equal(show.name,name)
    assert.ok(heroes[show.face]&&show.hint&&show.goal&&show.encore)
    assert.ok(!show.hint.includes(name))
    assert.equal(endingShow({...result,mode:'studio'}),null)
    assert.equal(endingShow({...result,victory:false}),null)
    assert.equal(endingShow({...result,phase:'result'}),null)
  }
  assert.equal(secretEndings.length,8)
  for(const field of ['key','name','hint','encore','face'])
    assert.equal(new Set(secretEndings.map(show=>show[field])).size,8)
  reveal('全宇宙出道')
  s.squad[0].star=3
  reveal('一人成团')
  s.fight.bonds[0].鸡群=4
  reveal('鸡场上市')
  s.gold=50
  reveal('收购节目组')
  s.hp=15
  reveal('丝血出道')
  s.losses=0
  reveal('全勤全胜')
  s.risksWon=5
  reveal('收视率怪物')
  s.found=3
  reveal('原来你也看见了')
  s.fight.units.push({side:1,boss:4,hp:0})
  reveal('双份录取通知')
})

// 不写局面。每次进入新一月的布阵时点「加演」，其他操作交给常规玩家策略。
function* season(s,{challenge,risk,talent='strong'}) {
  if(challenge)return yield* challengePilot(s)
  while(s.phase!=='end'){
    if(risk&&s.phase==='plan'&&!s.risk){
      s=step(s,'challenge')
      yield {state:s,action:'challenge',input:0}
    }
    for(const move of pilot(s,{talent})){
      yield move
      s=move.state
      if(risk&&s.phase==='plan'&&!s.risk)break
    }
  }
}

const routes=[
  ['双份录取通知',20261204,37,{mode:'tour',challenge:10}],
  ['原来你也看见了',1,40,{mode:'tour',challenge:10}],
  ['原来你也看见了',1,0,{mode:'tour'}],
  ['收视率怪物',1,0,{risk:true}],
  ['全勤全胜',2,0,{}],
  ['丝血出道',10,1,{difficulty:1}],
  ['收购节目组',2,1,{talent:'normal'}],
  ['鸡场上市',12,36,{}],
  ['一人成团',1,40,{}],
  ['全宇宙出道',1,1,{}]
]
for(const [name,seed,leader,options] of routes)test('合法操作通关与整局还原 · '+name+(options.challenge?' · 第 10 层':''),()=>{
  const first=start(name,seed,options.mode??'rush',options.difficulty,options.challenge)
  const picked=step(first,'pick',leader)
  const frames=[first,picked]
  const rows=[record(null,first,'start'),record(first,picked,'pick',leader)]
  for(const {action,input,state} of season(picked,options)){
    rows.push(record(frames.at(-1),state,action,input))
    frames.push(state)
  }
  const last=frames.at(-1)
  assert.equal(last.reason,name)
  assert.equal(last.victory,true)
  assert.ok(last.afterword)
  if(options.challenge) {
    const exams=frames.filter(s=>s.pay&&s.rival.partner!=null&&['result','end'].includes(s.phase))
    assert.equal(exams.length,5)
    const won=exams.filter(s=>s.fight.won)
    assert.equal(won.length,name==='双份录取通知'?5:4)
    for(const exam of won){
      assert.ok(exam.awards.includes('boss'+exam.rival.partner))
      assert.ok(exam.awards.includes('boss'+exam.rival.boss))
    }
  }
  // 按浏览器本地存档的 JSON 格式逐帧比较，覆盖未定义字段被省略的情形。
  const replay=history(JSON.parse(JSON.stringify(rows)),rows.length-1)
  for(const [i,s] of replay.entries())assert.deepEqual(s,JSON.parse(JSON.stringify(frames[i])))
  assert.ok(replay.slice(0,-1).every(s=>endingShow(s)===null))
  const show=endingShow(replay.at(-1))
  assert.equal(show?.name??null,name==='全宇宙出道'?null:name)
})
