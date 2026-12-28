const test=require('node:test')
const assert=require('node:assert/strict')
const Y=require('../release/public/yacht/engine.js')
test('五同兼四同、不算葫芦，顺子去重，奖励从63起',()=>{
  assert.deepEqual(Y.points([6,6,6,6,6]),[0,0,0,0,0,30,30,30,0,0,0,50])
  assert.equal(Y.points([2,2,4,4,4])[8],16)
  assert.deepEqual(Y.points([4,2,3,5,5]).slice(9),[15,0,0])
  assert.deepEqual(Y.points([6,2,3,4,5]).slice(9),[15,30,0])
  assert.equal(Y.total([3,6,9,12,15,17]),62)
  assert.equal(Y.total([3,6,9,12,15,18]),98)
})
test('竞技独立首掷，不能提前保留或计分，单人仍自动开掷',()=>{
  let count=0
  const match=Y.create(2,()=>Math.floor(count++/5)+1)
  const see=i=>match.frame().view(i).yacht
  const move=(i,data)=>match.frame().answer(data,i)
  assert.equal(see(0).rolls,0)
  assert.throws(()=>move(0,{hold:0}))
  assert.throws(()=>move(0,{pick:0}))
  move(1,{roll:true})
  assert.deepEqual(see(0).dice,[])
  move(0,{roll:true})
  assert.deepEqual(see(0).dice,[2,2,2,2,2])
  assert.deepEqual(see(1).dice,[1,1,1,1,1])
  move(0,{pick:6})
  move(1,{pick:6})
  assert.deepEqual(match.frame().scores,[10,5])
  assert.equal(see(0).rolls,0)
  assert.equal(Y.create(1).frame().view(0).yacht.rolls,1)
})
test('保留公开、锁分项私密，三掷封顶，十二轮并列',()=>{
  const match=Y.create(4,()=>6)
  const see=i=>match.frame().view(i).yacht
  const move=(i,data)=>match.frame().answer(data,i)
  for(let i=0;i<4;i++)move(i,{roll:true})
  move(0,{hold:0})
  move(0,{roll:true})
  move(0,{roll:true})
  assert.throws(()=>move(0,{roll:true}))
  assert.throws(()=>move(0,{hold:-1}))
  for(let pick=0;pick<12;pick++){
    if(pick)for(let i=0;i<4;i++)move(i,{roll:true})
    if(pick)assert.throws(()=>move(0,{pick:0}))
    move(0,{pick})
    assert.throws(()=>move(0,{pick}))
    assert.equal(see(1).card[pick],null)
    for(let i=1;i<4;i++)move(i,{pick})
  }
  assert.match(match.frame().finish,/并列/)
  assert.deepEqual(match.frame().scores,[140,140,140,140])
  assert.throws(()=>move(0,{pick:1}))
  assert.throws(()=>Y.create(5))
})
test('电脑独立掷骰，完成十二个不同计分项，重开清空',()=>{
 const game=Y.create(2)
 for(let pick=0;pick<12;pick++){
   game.frame().answer({roll:true},0)
   for(let i=0;i<6&&game.frame().view(1).yacht.pick===null;i++)Y.botStep(game)
   game.frame().answer({pick},0)
 }
 assert.ok(game.frame().finish)
 assert.deepEqual(Y.create(2).frame().scores,[0,0])
})
test('四人独立版本，旧连接失效，超时交接房主和回收',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {OnlineRooms}=require('../release/online-room.cjs')
  const rooms=new OnlineRooms('yacht',require('../release/online-yacht.cjs'))
  t.after(()=>rooms.close())
  const client=()=>({readyState:1,send(s){this.last=JSON.parse(s)}})
  const [a,b,c,d,e]=Array.from({length:5},client)
  const send=(ws,op,data={})=>rooms.message(ws,{op,...data})
  send(a,'create',{name:'甲'})
  const {code}=a.last
  assert.throws(()=>send(a,'start'))
  for(const [i,ws] of [b,c,d].entries())send(ws,'join',{name:'乙丙丁'[i],code})
  assert.throws(()=>send(e,'join',{name:'戊',code}),/已满/)
  assert.throws(()=>send(b,'start'))
  send(a,'start')
  const {rev,ticket}=a.last
  const move=(ws,data,r=ws.last.rev)=>send(ws,'answer',{rev:r,data})
  move(a,{roll:true})
  const peer=()=>b.last.game.yacht.opponents.find(x=>x.seat===0)
  assert.deepEqual(peer().dice,a.last.game.yacht.dice)
  assert.equal(peer().rolls,1)
  assert.equal(b.last.rev,rev)
  move(a,{hold:2})
  assert.deepEqual(peer().held,[false,false,true,false,false])
  move(a,{hold:2})
  assert.equal(peer().held[2],false)
  move(a,{hold:2})
  move(a,{hold:4})
  const before=peer().dice
  move(a,{roll:true})
  for(const ws of [b,c,d]){
    const rival=ws.last.game.yacht.opponents.find(x=>x.seat===0)
    assert.deepEqual(rival.held,[false,false,true,false,true])
    assert.equal(rival.rolls,2)
    assert.equal(rival.dice[2],before[2])
    assert.equal(rival.dice[4],before[4])
    assert.equal(ws.last.rev,rev)
  }
  assert.throws(()=>move(a,{roll:true},rev))
  assert.throws(()=>move(a,{pick:11,score:50}))
  assert.deepEqual(b.last.game.yacht.held,Array(5).fill(false))
  send(e,'resume',{ticket})
  assert.equal(a.last.type,'gone')
  assert.equal(e.last.game.yacht.held[2],true)
  move(e,{pick:6})
  assert.equal(peer().locked,true)
  assert.equal(peer().card[6],null)
  assert.ok(!('pick' in peer()))
  for(const ws of [b,c,d]){move(ws,{roll:true},rev);move(ws,{pick:0})}
  assert.equal(b.last.game.round,2)
  assert.deepEqual(peer().held,Array(5).fill(false))
  assert.deepEqual(b.last.game.scores,e.last.game.scores)
  rooms.logout(e)
  assert.ok(b.last.host)
  t.mock.timers.tick(30001)
  send(e,'resume',{ticket})
  assert.equal(e.last.type,'gone')
  assert.equal(b.last.game.phase,'end')
  for(const ws of [b,c,d])send(ws,'leave')
  assert.equal(rooms.rooms.size,0)
})
test('骰盘碰撞反弹，保留骰不移动，散停后回到各自原位',()=>{
  const simulate=require('../release/public/yacht/roll.js')
  const spots=[50,110,170,230,290].map((x,i)=>({x,y:90,held:i===2}))
  const {frames,hits,rest}=simulate(spots,340,180,54,()=>.5)
  assert.ok(hits.some(h=>h.kind==='dice'))
  assert.ok(hits.some(h=>h.kind==='rail'))
  for(const row of frames){
    assert.equal(row[2].x,170)
    assert.equal(row[2].y,90)
    for(const d of row)assert.ok(d.x>=27&&d.x<=313&&d.y>=27&&d.y<=153)
  }
  assert.ok(frames.some(row=>Math.abs(row[0].x-50)>15))
  assert.deepEqual(frames[rest],frames[rest+5])
  assert.deepEqual(frames.at(-1).map(({x,y})=>[x,y]),spots.map(({x,y})=>[x,y]))
  assert.notDeepEqual(simulate(spots,340,180,54,()=>.2).frames,frames)
})
test('电脑先亮出保留状态，下一步仅重掷未保留骰',()=>{
  const sequence=[6,1,6,3,2,4,4,5]
  const game=Y.create(2,()=>sequence.shift())
  const peer=()=>game.frame().view(0).yacht.opponents[0]
  Y.botStep(game)
  Y.botStep(game)
  assert.deepEqual(peer().held,[true,false,true,false,false])
  assert.equal(peer().rolls,1)
  Y.botStep(game)
  assert.deepEqual(peer().dice,[6,4,6,4,5])
  assert.equal(peer().rolls,2)
})
test('大骰盘每枚活动骰都能跨越中线到达两侧和上下边缘，四枚固定也能绕开',()=>{
  const simulate=require('../release/public/yacht/roll.js')
  let seed=2026
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const [width,height,size,gap] of [
    [1084,600,92,32],[834,475,92,32],[705,238,60,32],
    [328,270,51,8],[328,228,51,8],[266,196,44,8],[145,94,24,3]
  ]){
    for(let i=0;i<5;i++){
      const spots=Array.from({length:5},(_,j)=>({
        x:width/2+(j-2)*(size+gap),y:height/2-(i===j?0:size<=24?3:10),held:i!==j
      }))
      const edges=new Set()
      for(let k=0;k<48&&edges.size<4;k++){
        const {frames,rest}=simulate(spots,width,height,size,random)
        for(const row of frames.slice(0,rest)){
          const {x,y}=row[i]
          if(x<size*.8)edges.add('left')
          if(x>width-size*.8)edges.add('right')
          if(y<size*.8)edges.add('top')
          if(y>height-size*.8)edges.add('bottom')
        }
      }
      assert.equal(edges.size,4,width+'px 第'+(i+1)+'枚只到达 '+[...edges])
    }
  }
})
test('十二轮后按总分排序，同分同名次，跳过被并列占据的名次',()=>{
  let face=1
  const game=Y.create(4,()=>face)
  for(let pick=0;pick<12;pick++){
    for(const [i,v] of [2,5,5,1].entries()){
      face=v
      game.frame().answer({roll:true},i)
      game.frame().answer({pick},i)
    }
  }
  assert.deepEqual(game.frame().view(3).yacht.ranking,[
    {seat:1,score:125,rank:1},{seat:2,score:125,rank:1},
    {seat:0,score:80,rank:3},{seat:3,score:65,rank:4}
  ])
})
function friends(t,count){
  const {OnlineRooms}=require('../release/online-room.cjs')
  const rooms=new OnlineRooms('yacht',require('../release/online-yacht.cjs'))
  t.after(()=>rooms.close())
  const clients=Array.from({length:count},()=>({readyState:1,send(s){this.last=JSON.parse(s)}}))
  const send=(ws,op,fields={})=>rooms.message(ws,{op,rev:ws.last?.rev,...fields})
  send(clients[0],'create',{name:'甲'})
  const {code}=clients[0].last
  clients.slice(1).forEach((c,i)=>send(c,'join',{code,name:'乙丙丁'[i]}))
  const kick=(seat,name,extra={})=>send(clients[0],'kick',{seat,name,code,...extra})
  return {clients,send,kick,code,rooms}
}
test('房主踢人校验房号、版本、目标，移除后不能凭旧票据回座',t=>{
  const {clients:[a,b,c],send,kick,code}=friends(t,3)
  const {ticket}=b.last
  assert.throws(()=>send(b,'kick',{code,seat:2,name:'丙'}))
  assert.throws(()=>kick(0,'甲'))
  assert.throws(()=>kick(1,'丙'))
  assert.throws(()=>kick(1,'乙',{code:'xxxx'}))
  const {rev}=a.last
  kick(1,'乙')
  assert.equal(b.last.type,'gone')
  assert.match(b.last.reason,/房主/)
  assert.equal(c.last.me,1)
  assert.throws(()=>kick(1,'丙',{rev}))
  send(b,'resume',{ticket})
  assert.equal(b.last.type,'gone')
  assert.equal(a.last.users.length,2)
})
test('局中移除离线玩家，剩余玩家保留进度，同步揭晓，下一轮和再开正常',t=>{
  const {clients:[a,b,c,d],send,kick,rooms}=friends(t,4)
  send(a,'start')
  const play=(ws,data)=>send(ws,'answer',{data})
  for(const ws of [a,b,c,d])play(ws,{roll:true})
  play(d,{hold:1})
  const dice=d.last.game.yacht.dice
  rooms.logout(b)
  kick(1,'乙')
  assert.equal(d.last.me,3)
  assert.deepEqual(d.last.game.yacht.dice,dice)
  assert.equal(d.last.game.yacht.held[1],true)
  assert.deepEqual(a.last.game.yacht.opponents.map(x=>x.seat),[2,3])
  play(a,{pick:0})
  play(d,{pick:0})
  kick(2,'丙')
  assert.equal(d.last.game.round,2)
  for(let pick=1;pick<12;pick++)for(const ws of [a,d]){
    play(ws,{roll:true})
    play(ws,{pick})
  }
  assert.deepEqual(a.last.game.yacht.ranking.map(x=>x.seat).sort(),[0,3])
  assert.deepEqual(a.last.game.yacht.ranking,d.last.game.yacht.ranking)
  send(a,'again')
  assert.equal(d.last.game.round,1)
  assert.equal(d.last.me,1)
  kick(1,'丁')
  assert.equal(a.last.game.phase,'end')
  assert.equal(a.last.game.yacht.ranking,null)
  send(a,'lobby')
  assert.equal(a.last.users.length,1)
})
