import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createRooms} from '../room.cjs'

function setup(options={}){
  let time=0
  const service=createRooms({now:()=>time,...options})
  function connect(){
    const ws=new EventEmitter(), messages=[]
    ws.send=text=>messages.push(JSON.parse(text))
    ws.close=()=>ws.emit('close')
    service.connect(ws)
    return {
      messages,close:ws.close,
      get state(){return messages.findLast(m=>m.type==='state')},
      get session(){return messages.findLast(m=>m.type==='session')},
      send(type,data={}){
        const n=messages.length
        const {room,version,id,phase,round}=this.state||{}
        ws.emit('message',JSON.stringify({type,room,version,id,phase,round,...data}))
        return messages.slice(n).at(-1)
      }
    }
  }
  function create(mode='coop'){
    const a=connect()
    a.send('create',{name:'甲',mode})
    return a
  }
  return {service,connect,create,advance:ms=>{time+=ms;service.tick()}}
}

test('双人自动分配房号，邀请按四位字符串入座，聊天隔离，主动离席交接和回收',()=>{
  const {create,connect,service}=setup()
  const a=create(), other=create(), b=connect()
  const {room}=a.state
  assert.match(room,/^\d{4}$/)
  assert.equal(b.send('join',{room:Number(room),name:'乙'}).type,'error')
  assert.equal(b.send('join',{room,name:'甲'}).type,'error')
  b.send('join',{room,name:'乙',avatar:4})
  assert.equal(a.state.players[1].avatar,4)
  assert.equal(connect().send('join',{room,name:'丙'}).type,'error')
  assert.equal(JSON.stringify(b.messages).includes(a.session.ticket),false)
  assert.equal(a.send('chat',{room:other.state.room,text:'别处'}).type,'error')
  a.send('chat',{text:'出发'})
  assert.equal(b.messages.at(-1).text,'出发')
  assert.equal(other.messages.length,2)
  a.send('leave')
  assert.equal(b.state.host,b.state.seat)
  b.send('leave')
  assert.equal(service.size,1)
  assert.equal(connect().send('join',{room,name:'丙'}).type,'error')
})

test('原席刷新轮换票据，旧连接失效，房主可核对姓名和版本移出掉线者，超时回收',()=>{
  const {create,connect,service,advance}=setup()
  const a=create(), b=connect(), replacement=connect()
  const {room}=a.state
  b.send('join',{name:'乙',room})
  const auth={room,ticket:b.session.ticket}
  replacement.send('resume',auth)
  assert.equal(replacement.state.seat,2)
  assert.notEqual(replacement.session.ticket,auth.ticket)
  assert.equal(connect().send('resume',auth).type,'error')
  b.send('leave')
  assert.equal(a.state.players.length,2)
  assert.equal(replacement.send('kick',{seat:1,name:'甲'}).type,'error')
  const kick={seat:2,name:'乙'}
  const version=a.state.version
  replacement.close()
  advance(29999)
  assert.equal(a.state.players[1].online,false)
  assert.equal(a.send('kick',{...kick,version}).type,'error')
  assert.equal(a.send('kick',{...kick,name:'丙'}).type,'error')
  a.send('kick',kick)
  assert.equal(a.state.players.length,1)
  assert.equal(connect().send('resume',{room,ticket:replacement.session.ticket}).type,'error')
  a.close()
  advance(30000)
  assert.equal(service.size,0)
  assert.equal(connect().send('resume',{room,ticket:a.session.ticket}).type,'error')
})

import * as rules from '../match.mjs'
function coop(mode='coop'){
  const rows=[]
  const journal={
    append(match,event){
      rows.push(structuredClone({match,event}))
      return match.seq
    },
    read(id,index){return rows.find(x=>x.match.id===id&&x.match.seq===index).match}
  }
  const env=setup({rules,journal})
  const a=env.create(mode), b=env.connect()
  const {room}=a.state
  b.send('join',{name:'乙',room})
  return {...env,a,b,room,rows}
}
test('仅房主开战，按席可见，拒绝冒充时钟、错版本、错轮次、越席与中途回放，恢复后剩余时间不变',()=>{
  const {a,b,room,rows,advance,connect}=coop()
  assert.equal(b.send('start').type,'error')
  assert.equal(a.send('start').phase,'prepare')
  assert.equal(connect().send('join',{room,name:'丙'}).type,'error')
  const {version}=a.state
  const action={type:'captain',id:0}
  for(const data of [{seat:2},{action:{type:'tick'}},{action:{type:'timeout'}},{id:'fake'},{round:9},{phase:'fight'}]){
    assert.equal(a.send('action',{action,...data}).type,'error')
  }
  a.send('action',{action})
  assert.equal(b.send('action',{action,version}).type,'error')
  assert.ok(a.state.match.team.shop.length)
  assert.equal(b.state.match.team,null)
  assert.equal(b.send('replay',{index:0}).type,'error')
  advance(70000)
  b.close()
  advance(25000)
  assert.ok(a.state.paused)
  assert.equal(a.send('action',{action:{type:'ready'}}).type,'error')
  const c=connect()
  c.send('resume',{room,ticket:b.session.ticket})
  assert.equal(c.state.remainingMs,20000)
  assert.equal(c.state.match.team,null)
  assert.deepEqual(rows.map(x=>x.event.action.type),['start','captain','disconnect','resume'])
  assert.deepEqual(rows.map(x=>x.match.seq),[0,1,2,3])
})

function finish(peers,advance){
  const a=peers[0]
  for(let turn=0;turn<24&&a.state.phase!=='done';turn++){
    if(a.state.phase==='prepare')advance(90000)
    assert.equal(a.state.phase,'fight')
    const active=peers.filter(p=>!p.state.match.players.find(x=>x.seat===p.state.seat).rank)
    for(const p of active)assert.equal(p.send('action',{action:{type:'skip'}}).type,'state')
    assert.notEqual(a.state.phase,'fight')
  }
  assert.equal(a.state.phase,'done')
}
test('750毫秒按拍前进，全员同意才快进，结算后逐拍按席复盘，再开隔离',()=>{
  const {a,b,advance,rows}=coop()
  a.send('start')
  for(const p of [a,b]){
    p.send('action',{action:{type:'captain',id:0}})
    p.send('action',{action:{type:'ready'}})
  }
  assert.equal(a.state.phase,'fight')
  const n=rows.length
  advance(749)
  assert.equal(rows.length,n)
  advance(1)
  assert.equal(rows[n].event.action.type,'tick')
  a.send('action',{action:{type:'skip'}})
  assert.ok(b.state.players[0].skip)
  assert.equal(a.state.phase,'fight')
  b.send('action',{action:{type:'skip'}})
  assert.equal(a.state.phase,'prepare')
  assert.ok(!a.state.players.some(p=>p.skip))
  finish([a,b],advance)
  assert.equal(rows.length,a.state.steps)
  for(const [index,{match}] of rows.entries()){
    assert.equal(match.seq,index)
    for(const p of [a,b]){
      const expected=rules.viewMatch(match,p.state.seat)
      const replay=p.send('replay',{index})
      assert.equal(replay.type,'replay')
      assert.deepEqual(replay.match,JSON.parse(JSON.stringify(expected)))
    }
  }
  const {id}=a.state
  a.send('reset')
  a.send('start')
  assert.notEqual(a.state.id,id)
  assert.equal(a.state.steps,1)
  assert.equal(b.send('replay',{id,index:0}).type,'error')
})

test('战斗中移出或回座超时立即弃权，原票据失效',()=>{
  for(const expired of [false,true]){
    const {a,b,room,advance,connect,rows}=coop()
    a.send('start')
    advance(90000)
    b.close()
    if(expired)advance(30000)
    else a.send('kick',{seat:2,name:'乙'})
    assert.equal(a.state.phase,'done')
    assert.equal(rows.at(-1).event.action.type,'forfeit')
    assert.equal(connect().send('resume',{room,ticket:b.session.ticket}).type,'error')
    assert.equal(a.state.players.length,1)
    assert.equal(a.send('reset').phase,'waiting')
  }
})
test('制作人4–8人仅足员可开，每桌独立结算，退赛后仍保留其他玩家',()=>{
  for(let n=4;n<=8;n++){
    const {a,b,connect,room,advance,rows}=coop('producer')
    const peers=[a,b]
    for(let i=3;i<=n;i++){
      const p=connect()
      p.send('join',{room,name:'玩家'+i})
      peers.push(p)
      if(i===3)assert.equal(a.send('start').type,'error')
    }
    if(n===8)assert.equal(connect().send('join',{room,name:'满员'}).type,'error')
    assert.equal(a.send('start').phase,'prepare')
    if(n===5){
      peers.pop().send('leave')
      assert.equal(a.state.players.length,4)
    }
    finish(peers,advance)
    assert.equal(rows.length,a.state.steps)
    for(const p of peers){
      assert.equal(p.state.phase,'done')
      assert.deepEqual(p.state.match.players.map(x=>x.rank),a.state.match.players.map(x=>x.rank))
    }
  }
})

import server from '../server.cjs'
test('独立端口只接受同源、固定路径、明确子协议的升级请求',()=>{
  const host='192.0.2.8:18039'
  const headers={host,origin:'http://'+host,'sec-websocket-protocol':'arcade.v3'}
  const req={headers,url:'/practice/play',socket:{localAddress:'192.0.2.8',localPort:18039}}
  assert.equal(server.canUpgrade(req),true)
  for(const patch of [{origin:'http://example.org'},{origin:undefined},{host:'example.org',origin:'http://example.org'},{'sec-websocket-protocol':'fake'}]){
    assert.equal(server.canUpgrade({...req,headers:{...headers,...patch}}),false)
  }
  assert.equal(server.canUpgrade({...req,url:'/practice/play?room=0123'}),false)
})

test('写盘失败只结束受影响的房间，断线或自动推进错误不会中断其他房间',()=>{
  for(const close of [false,true]){
    const env=setup({rules,journal:{append(match){if(match.seq>0)throw Error('private')}}})
    const a=env.create(), b=env.connect(), other=env.create()
    b.send('join',{room:a.state.room,name:'乙'})
    a.send('start')
    if(close)b.close()
    else env.advance(90000)
    assert.equal(a.messages.at(-1).type,'left')
    assert.match(a.messages.at(-1).reason,/记录/)
    assert.doesNotMatch(a.messages.at(-1).reason,/private/)
    assert.equal(env.service.size,1)
    assert.equal(other.send('chat',{text:'继续'}).text,'继续')
  }
})

test('最后未准备玩家超时弃权时，下一阶段首拍不会重复补偿暂停时长',()=>{
  const {a,b,connect,room,advance}=coop('producer')
  const c=connect(), d=connect()
  c.send('join',{room,name:'丙'})
  d.send('join',{room,name:'丁'})
  a.send('start')
  for(const peer of [a,b,c]){
    peer.send('action',{action:{type:'captain',id:0}})
    peer.send('action',{action:{type:'ready'}})
  }
  d.close()
  advance(30000)
  assert.equal(a.state.phase,'fight')
  assert.equal(a.state.remainingMs,750)
})
