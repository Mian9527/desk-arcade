const test=require('node:test'),assert=require('node:assert/strict')
const spec=require('../release/online-accord.cjs')
test('三至六席，私牌隔离',()=>{
 assert.throws(()=>spec.create({},2))
 const f=spec.create({},6).frame()
 const hands=Array.from({length:6},(_,i)=>f.view(i).board.hand)
 assert.equal(new Set(hands.flat()).size,12)
 assert.deepEqual(f.view(0).board.common,[])
})
test('夺筹后撤销全员确认，旧筹码回池',()=>{
 const g=spec.create({},3),act=(s,a)=>g.frame().answer(a,s)
 assert.throws(()=>act(0,4))
 act(0,1);act(1,2);act(0,'ok');act(1,1)
 const b=g.frame().view(0).board
 assert.deepEqual(b.chips,[0,1,0])
 assert.ok(!b.ready.some(Boolean))
 assert.throws(()=>act(0,'ok'))
})
test('四轮保留记录，公共同花顺平手逐席揭晓',()=>{
 const g=require('../release/public/accord/engine.js')(3,()=>0)
 for(let r=0;r<4;r++){
   for(let i=0;i<3;i++)g.frame().answer((i+r)%3+1,i)
   for(let i=0;i<3;i++)g.frame().answer('ok',i)
 }
 assert.equal(g.frame().view(1).board.history.length,4)
 assert.throws(()=>g.frame().answer(2,1))
 for(let i=0;i<3;i++){
   assert.equal(g.frame().view(0).board.shown.length,i)
   g.frame().answer('show',1)
 }
 assert.deepEqual(g.frame().view(0).board.result.groups,[[0,1,2]])
 assert.match(g.frame().finish,/3 分/)
 assert.throws(()=>g.frame().answer('show',1))
})
test('房间版本冲突、席位接管、过期、交接与回收',t=>{
 const {OnlineRooms}=require('../release/online-room.cjs')
 const rooms=new OnlineRooms('accord',spec)
 t.after(()=>rooms.close())
 const client=()=>({readyState:1,send(s){this.last=JSON.parse(s)}})
 const [a,b,c,d]=Array.from({length:4},client)
 const send=(ws,op,params={})=>rooms.message(ws,{op,...params})
 send(a,'create',{name:'A'})
 const {code}=a.last
 send(b,'join',{name:'B',code})
 assert.throws(()=>send(a,'start'))
 send(c,'join',{name:'C',code})
 assert.throws(()=>send(c,'start'))
 send(a,'start')
 assert.throws(()=>send(d,'join',{name:'D',code}))
 const {rev}=a.last,move={rev,data:1}
 send(a,'answer',move)
 assert.throws(()=>send(b,'answer',move))
 const {ticket,game}=b.last
 send(d,'resume',{ticket})
 assert.equal(b.last.type,'gone')
 assert.deepEqual(d.last.game.board.hand,game.board.hand)
 send(b,'answer',{rev:d.last.rev,data:1})
 assert.deepEqual(d.last.game.board.chips,[1,0,0])
 send(a,'leave')
 assert.ok(d.last.host)
 send(d,'leave')
 send(b,'resume',{ticket})
 assert.equal(b.last.type,'gone')
 send(c,'leave')
 assert.equal(rooms.rooms.size,0)
})
test('电脑先选、主动夺筹，失去筹码后改选空位并确认',()=>{
 const bots=require('../release/public/accord/bots.js')()
 const g=spec.create({},3)
 const tick=()=>bots(g.frame(),()=>2)
 tick()
 assert.deepEqual(g.frame().view(0).board.chips,[0,2,0])
 tick()
 assert.deepEqual(g.frame().view(0).board.chips,[0,0,2])
 for(let i=0;i<10;i++)tick()
 const {chips,ready}=g.frame().view(0).board
 assert.deepEqual(chips.slice(1).sort(),[1,2])
 assert.deepEqual(ready,[false,true,true])
 g.frame().answer(2,0)
 for(let i=0;i<8;i++)tick()
 assert.equal(g.frame().view(0).board.chips[0],2)
 assert.equal(new Set(g.frame().view(0).board.chips).size,3)
})
test('3～6 人无需玩家先确认，四轮均能结束，揭完后才公开真实排序',()=>{
 for(let n=3;n<=6;n++){
  const g=spec.create({},n),tick=require('../release/public/accord/bots.js')()
  const board=()=>g.frame().view(0).board
  for(let r=1;r<=4;r++){
   for(let t=0;t<3*n;t++)if(!tick(g.frame()))break
   assert.ok(board().ready.slice(1).every(Boolean))
   const free=board().chips.map((_,i)=>i+1).find(c=>!board().chips.includes(c))
   g.frame().answer(free,0)
   g.frame().answer('ok',0)
   for(let t=0;t<n&&g.frame().round===r;t++)tick(g.frame())
   assert.equal(g.frame().round,r+1)
  }
  for(let j=0;j<n;j++){
   assert.equal(board().result,undefined)
   g.frame().answer('show',0)
  }
  assert.equal(board().result.groups.flat().length,n)
  assert.match(g.frame().finish,new RegExp(board().result.points+' 分'))
 }
})

test('撤销确认不结算，重新确认仅推进一轮，亮牌只计一次',()=>{
 const g=require('../release/public/accord/engine.js')(3,()=>0)
 const act=(a,i=0)=>g.frame().answer(a,i)
 for(let r=0;r<4;r++){
   for(let i=0;i<3;i++)act(i+1,i)
   act('ok');act('ok')
   act('ok',1);act('ok',2)
   assert.equal(g.frame().view(0).board.history.length,r)
   assert.equal(g.frame().finish,undefined)
   act('ok')
   assert.equal(g.frame().view(0).board.history.length,r+1)
 }
 act('show');act('show')
 assert.equal(g.frame().finish,undefined)
 act('show')
 const final=g.frame().view(0).board
 assert.throws(()=>act('show'),/请按顺序亮牌/)
 assert.deepEqual(g.frame().view(0).board,final)
 assert.equal(final.result.points,3)
})

test('练习电脑与联机真人断线、回座、释放及房主离开分别显示',t=>{
 const seatInfo=require('../release/public/accord/table.js')
 const {OnlineRooms}=require('../release/online-room.cjs')
 const rooms=new OnlineRooms('accord',spec)
 t.after(()=>rooms.close())
 const [a,b,c,d]=Array.from({length:4},()=>({readyState:1,send(s){this.last=JSON.parse(s)}}))
 const send=(ws,op,params={})=>rooms.message(ws,{op,...params})
 send(a,'create',{name:'甲'})
 const {code}=a.last
 send(b,'join',{name:'乙',code})
 send(c,'join',{name:'丙',code,face:7})
 send(a,'start')
 const info=(ws,i)=>seatInfo(ws.last.game.board,ws.last,i)
 assert.equal(seatInfo(a.last.game.board,{me:0},2).name,'海燕')
 assert.equal(info(c,2).name,'你')
 assert.deepEqual(info(a,2),{name:'丙',face:7,state:'待选',pending:true})
 const {ticket}=c.last
 rooms.logout(c)
 for(const ws of [a,b])assert.deepEqual(info(ws,2),{name:'丙',face:7,state:'重连中',pending:false})
 send(d,'resume',{ticket})
 assert.equal(info(a,2).pending,true)
 send(d,'leave')
 for(const ws of [a,b]){
   assert.deepEqual(info(ws,2),{name:'',state:'已离开'})
   assert.equal(info(ws,ws.last.me).state,'本局结束')
   assert.equal(info(ws,ws.last.me).pending,false)
   assert.deepEqual(ws.last.game.board.shown,[])
 }
 send(a,'leave')
 assert.equal(b.last.host,true)
 assert.deepEqual(info(b,0),{name:'',state:'已离开'})
})

test('结算后离席保留公共牌力及已有姓名，不分配电脑头像',()=>{
 const seatInfo=require('../release/public/accord/table.js')
 const board={history:[[],[],[],[]],shown:[{seat:2,label:'高牌'}],result:{points:1}}
 const room={me:0,users:[{seat:0}],finalNames:['甲','乙','丙'],game:{phase:'end'}}
 assert.deepEqual(seatInfo(board,room,2),{name:'丙',state:'已离开'})
 assert.equal(board.shown[0].label,'高牌')
})
