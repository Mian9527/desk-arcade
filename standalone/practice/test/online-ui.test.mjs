import test from 'node:test'
import assert from 'node:assert/strict'
import { invitation, onlineIntent, roomClient, roomControls, actionEnvelope, waitingRoom } from '../online.mjs'

test('四位邀请保留前导零，隔离参数、其他信息与离线入口不会传播',()=>{
  const href='https://example.org/practice/?sandbox=qa-ui&room=1111#preview'
  assert.equal(invitation(href,'0012'),'https://example.org/practice/?room=0012')
  assert.equal(onlineIntent(), '')
  assert.equal(onlineIntent(true,invitation(href,'0012')),'join')
  assert.equal(onlineIntent(true,'https://example.org/?room=abc1'),'')
})


function environment(){
  const memory=new Map(), sockets=[], events=[]
  class Socket {
    constructor(url,protocol){
      assert.equal(url,'wss://example.org/practice/play')
      assert.equal(protocol,'arcade.v3')
      sockets.push(this)
    }
    open(){this.readyState=1;this.onopen()}
    close(){this.readyState=3;this.onclose()}
    send(raw){this.last=JSON.parse(raw)}
    receive(data){this.onmessage({data:JSON.stringify(data)})}
  }
  const env={
    WebSocket:Socket, location:{href:'https://example.org/?sandbox=qa-ui'},
    sessionStorage:{setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k),removeItem:k=>memory.delete(k)}
  }
  const client=()=>roomClient(event=>events.push(event),env)
  return {env,events,sockets,client}
}

test('双人合作刷新后恢复原位，旧连接失效不会清除新票据，离开后不再重连',()=>{
  const {env,events,sockets,client}=environment()
  const first=client()
  assert.equal(sockets.length,0)
  const create={type:'create',name:'队长',avatar:3,mode:'coop'}
  first.connect(create)
  const [a]=sockets
  a.open()
  assert.deepEqual(a.last,create)
  const session={type:'session',room:'0012',seat:1,ticket:'old'}
  a.receive(session)
  assert.equal(onlineIntent(true,env.location.href,env),'join')
  assert.equal(onlineIntent(true,'https://example.org/',env),'')
  const second=client()
  second.connect()
  const b=sockets[1]
  b.open()
  assert.deepEqual(b.last,{type:'resume',room:'0012',ticket:'old'})
  b.receive({...session,ticket:'new'})
  a.receive({type:'left',reason:'旧连接'})
  assert.equal(onlineIntent(true,env.location.href,env),'join')
  assert.equal(events.some(e=>'ticket' in e),false)
  second.leave()
  assert.deepEqual(b.last,{type:'leave',room:'0012'})
  assert.equal(onlineIntent(true,env.location.href,env),'')
})

const state={seat:1,host:1,room:'0012',mode:'coop',version:6,id:'round',phase:'prepare',round:2,steps:3,
  players:[{name:'A',seat:1,online:true},{name:'B',seat:2,online:true}]}

test('仅在结算允许复盘，步进与再开按房主、当前步和阶段显示',()=>{
  assert.doesNotMatch(roomControls(state),/data-net="replay"/)
  const end={...state,phase:'done'}
  assert.match(roomControls(end),/data-net="replay"/)
  assert.match(roomControls(end),/data-net="reset"/)
  assert.doesNotMatch(roomControls({...end,seat:2}),/data-net="reset"/)
  assert.match(roomControls(end,0),/data-net="previous"[^>]*disabled/)
  assert.match(roomControls(end,2),/data-net="next"[^>]*disabled/)
  assert.doesNotMatch(roomControls(end,2),/data-net="reset"/)
  const action={type:'ready'}
  assert.deepEqual(actionEnvelope(state,action),{type:'action',version:6,id:'round',phase:'prepare',round:2,action})
  assert.equal(actionEnvelope(end,action),null)
  assert.equal(actionEnvelope({...state,paused:true},action),null)
})


test('联机座位、开局条件及移出权限按当次房主更新，昵称仅作文本显示',()=>{
  const s={...state,phase:'waiting',players:[{...state.players[0],name:'<危险>'},state.players[1]]}
  assert.match(waitingRoom(s),/data-net="start"/)
  assert.match(waitingRoom(s),/data-net="kick"/)
  assert.match(waitingRoom(s),/&lt;危险&gt;/)
  assert.doesNotMatch(waitingRoom({...s,host:2}),/data-net="start"|data-net="kick"/)
  const producer={...s,mode:'producer'}
  assert.doesNotMatch(waitingRoom(producer),/data-net="start"/)
  producer.players=[...s.players,{seat:3,name:'第三',online:true},{seat:4,name:'第四',online:true}]
  assert.match(waitingRoom(producer),/data-net="start"/)
  assert.equal(waitingRoom(producer).match(/空位/g).length,4)
  producer.players[3].online=false
  assert.match(waitingRoom(producer),/等待重连/)
  assert.doesNotMatch(waitingRoom(producer),/data-net="start"/)
})

test('战斗移出确认仅在同局同轮未换座时跟随拍数，等待室换人不能沿用确认',async()=>{
  const {kickEnvelope}=await import('../online.mjs')
  const fight={...state,phase:'fight'}
  assert.deepEqual(kickEnvelope(fight,{...fight,version:7},2),{type:'kick',version:7,seat:2,name:'B'})
  assert.equal(kickEnvelope(fight,{...fight,round:3},2),null)
  assert.equal(kickEnvelope(fight,{...fight,players:[fight.players[0]]},2),null)
  assert.equal(kickEnvelope(fight,{...fight,id:'rematch'},2),null)
  const waiting={...state,phase:'waiting'}
  assert.equal(kickEnvelope(waiting,{...waiting,version:7},2).version,6)
})

test('全民制作人断线不重发动作，收到当前局面前禁用指令，回座过期清除凭据',()=>{
  const {client,sockets,events,env}=environment()
  const player=client()
  player.connect({type:'join',name:'选手',avatar:2,room:'0012'})
  const [ws]=sockets
  ws.open()
  ws.receive({type:'session',room:'0012',seat:2,ticket:'initial'})
  ws.receive({type:'state',...state,mode:'producer',seat:2})
  const action=actionEnvelope(state,{type:'ready'})
  assert.equal(player.send(action),true)
  ws.close()
  assert.equal(events.at(-1).type,'reconnecting')
  player.connect()
  const reconnect=sockets[1]
  reconnect.open()
  assert.equal(player.send(action),false)
  assert.equal(reconnect.last.type,'resume')
  reconnect.receive({type:'error',message:'回座资格已失效'})
  assert.equal(events.at(-1).reason,'回座资格已失效')
  assert.equal(onlineIntent(true,env.location.href,env),'')
})
