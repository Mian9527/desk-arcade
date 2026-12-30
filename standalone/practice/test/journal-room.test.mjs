import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createJournal} from '../journal.cjs'
import {createRooms} from '../room.cjs'
import * as rules from '../match.mjs'

function connect(rooms){
  const ws=new EventEmitter()
  ws.send=raw=>{
    const message=JSON.parse(raw)
    ws.last=message
    if(message.type==='state')ws.state=message
    if(message.type==='session')ws.session=message
  }
  ws.close=()=>ws.emit('close')
  ws.request=(type,params={})=>{
    const {room,id,version,round,phase}=ws.state??{}
    ws.last=null
    ws.emit('message',JSON.stringify({type,room,id,version,round,phase,...params}))
    return ws.last
  }
  rooms.connect(ws)
  return ws
}

test('真实房间日志记录暂停、回座与过期，原席赛后可回看，重开后不能借原房号越权',t=>{
  const dir=mkdtempSync(join(tmpdir(),'practice-room-journal-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  let time=0
  const rooms=createRooms({rules,journal:createJournal({dir}),now:()=>time})
  const a=connect(rooms),b=connect(rooms),c=connect(rooms)
  const {room}=a.request('create',{mode:'coop',name:'甲'})
  b.request('join',{room,name:'乙'})
  const {id}=a.request('start')
  const first=a.request('action',{action:{type:'captain',id:0}}).match
  b.request('chat',{text:'私聊内容不得落盘'})
  assert.equal(a.request('replay',{index:0}).type,'error')
  b.close()
  assert.ok(a.state.paused)
  time=300
  c.request('resume',{room,ticket:b.session.ticket})
  assert.equal(c.state.seat,2)
  assert.equal(c.state.match.team,null)
  c.close()
  time+=30000
  rooms.tick()
  assert.equal(a.state.phase,'done')
  assert.deepEqual(a.request('replay',{index:1}).match,first)
  const cold=createJournal({dir})
  const events=Array.from({length:cold.count(id)},(_,i)=>cold.event(id,i))
  assert.deepEqual(events.map(e=>e.action.type),['start','captain','disconnect','resume','disconnect','forfeit'])
  assert.equal(events.at(-1).action.reason,'重连超时')
  const text=readFileSync(join(dir,readdirSync(dir)[0]),'utf8')
  for(const secret of [a.session.ticket,b.session.ticket,c.session.ticket,'私聊内容不得落盘'])assert.ok(!text.includes(secret))
  a.request('reset')
  const d=connect(rooms)
  d.request('join',{room,name:'丁'})
  assert.equal(d.request('replay',{id,index:1}).type,'error')
  const next=a.request('start')
  assert.notEqual(next.id,id)
  assert.equal(cold.count(next.id),1)
  assert.equal(cold.read(id,events.length-1).phase,'done')
  d.request('leave')
  a.request('leave')
  assert.equal(rooms.size,0)
})
