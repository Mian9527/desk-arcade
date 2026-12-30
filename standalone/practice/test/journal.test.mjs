import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createJournal} from '../journal.cjs'
import {createMatch,applyMatch,viewMatch} from '../match.mjs'

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'practice-journal-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const match={id:'coop-1',mode:'coop',players:[{seat:1,name:'甲'},{seat:2,name:'乙'}],
    round:1,phase:'prepare',seed:78,seq:0}
  const journal=createJournal({dir})
  journal.append(match,{seat:1,action:{type:'start'},time:1000})
  return {match,dir,journal}
}

test('开局与中断步不可回放，赛后从磁盘独立读取开局和退赛结算',t=>{
  const {match,dir,journal}=fixture(t)
  assert.equal(journal.count(match.id),1)
  assert.throws(()=>journal.read(match.id,0),/未结束.*0/)
  const end={...match,phase:'done',reason:'forfeit',seq:1}
  const event={seat:2,action:{type:'forfeit',seat:2,reason:'重连超时'},time:1010}
  assert.equal(journal.append(end,event),1)
  const restored=createJournal({dir})
  assert.deepEqual(restored.read(match.id,0),match)
  assert.deepEqual(restored.read(match.id,1),end)
  assert.deepEqual(restored.event(match.id,1),event)
  assert.throws(()=>restored.read(match.id,2))
})

test('动作仅落盘规则输入，剔除连接、邀请、聊天及票据字段',t=>{
  const {match,dir,journal}=fixture(t)
  const secret='不应存入录像'
  const action={type:'move',input:[1,2],ticket:secret,invite:secret,text:secret,extra:secret}
  const players=match.players.map(p=>({...p,resumeTicket:secret,password:secret,chats:[secret]}))
  journal.append({...match,seq:1,players},{seat:2,time:2000,action})
  const lines=readFileSync(join(dir,readdirSync(dir)[0]),'utf8')
  assert.ok(!lines.includes(secret))
  const row=JSON.parse(lines.split('\n')[1])
  assert.deepEqual(row.action,{type:'move',input:[1,2]})
  assert.equal(row.seat,2)
  assert.equal(row.time,2000)
  assert.throws(()=>journal.append({...match,seq:2},{seat:1,time:2010,action:{type:'chat',text:secret}}))
  assert.throws(()=>journal.count('../other'))
})

test('拒绝漏记、重开覆盖和结算后追加。删步、乱序、改写结算和不兼容版本均不可回放',t=>{
  const {match,dir,journal}=fixture(t)
  const add=(seq,type,phase='prepare')=>journal.append({...match,seq,phase},{seat:2,action:{type},time:1100})
  assert.throws(()=>add(2,'ready'),/顺序/)
  assert.throws(()=>add(0,'start'))
  add(1,'disconnect')
  add(2,'resume')
  add(3,'forfeit','done')
  assert.throws(()=>add(4,'resume'))
  const file=join(dir,readdirSync(dir)[0])
  const [a,b,c,d]=readFileSync(file,'utf8').trimEnd().split('\n')
  for(const lines of [[a,c,d],[a,c,b,d],[a,b,c,d.replace('forfeit','ready')],
    [a,JSON.stringify({...JSON.parse(b),ticket:'unexpected'}),c,d],
    [JSON.stringify({...JSON.parse(a),version:-1}),b,c,d],[a,b,c,d.slice(0,-3)]]){
    writeFileSync(file,lines.join('\n')+'\n')
    assert.throws(()=>journal.read(match.id,0),/损坏|版本|顺序/)
  }
})

function play(dir,n,id){
  const journal=createJournal({dir})
  const players=Array.from({length:n},(_,i)=>({name:'玩家'+i,seat:i+1}))
  let match=createMatch({id,mode:n===2?'coop':'producer',seed:436,players})
  const original=[]
  function record(seat,action){
    if(action.type!=='start')match=applyMatch(match,seat,action)
    assert.equal(journal.append(match,{seat,action,time:1500+500*match.seq}),original.length)
    original.push({state:JSON.stringify(match),views:players.map(({seat})=>JSON.stringify(viewMatch(match,seat)))})
  }
  record(1,{type:'start'})
  for(const {seat} of players){
    record(seat,{type:'captain',id:seat-1})
    record(seat,{type:'buy',input:0})
    record(seat,{type:'ready'})
  }
  for(let i=0;i<1000&&match.phase!=='done';i++){
    record(0,{type:match.phase==='fight'?'tick':'timeout'})
  }
  assert.equal(match.phase,'done')
  assert.ok(match.reason)
  return original
}

for(const n of [2,4,5,6,7,8])test(n+' 人整局清空运行时后，每步权威结果与原座位视角相同，重开旧局保留',t=>{
  const {dir,match}=fixture(t)
  const id='game-'+n
  const original=play(dir,n,id)
  const journal=createJournal({dir})
  assert.equal(journal.count(match.id),1)
  assert.equal(journal.count(id),original.length)
  for(const [index,{state,views}] of original.entries()){
    const frame=journal.read(id,index)
    assert.equal(JSON.stringify(frame),state)
    for(const {seat} of frame.players){
      const view=JSON.stringify(viewMatch(frame,seat))
      assert.equal(view,views[seat-1])
      assert.doesNotMatch(view,/"(?:seed|initial)":/)
    }
  }
})
