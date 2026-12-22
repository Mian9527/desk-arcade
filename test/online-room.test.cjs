'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const games=require('../release/online-games.cjs');
const {OnlineRooms}=require('../release/online-room.cjs');
const {ChatHub}=require('../release/chat.cjs');
function fixture(t,id='hanoi'){
 const service=new OnlineRooms(id,games[id]);
 t.after(()=>service.close());
 const socket=()=>({service:id,readyState:1,bufferedAmount:0,inbox:[],send(s){this.inbox.push(JSON.parse(s))}});
 const a=socket(),b=socket(),c=socket();
 const op=(ws,op,fields)=>service.message(ws,{op,...fields});
 op(a,'create',{name:'甲'});
 const r=a.cabinet;
 assert.match(r.code,/^\d{4}$/);
 op(b,'join',{name:'乙',code:r.code});
 return {a,b,c,r,service,op};
}
test('房主权限、两人并发与旧版本拒绝',t=>{
 const {a,b,r,op}=fixture(t);
 assert.throws(()=>op(b,'start'),/房主/);
 op(a,'start');
 const rev=r.rev;
 op(b,'answer',{rev,data:[0,2]});
 assert.throws(()=>op(a,'answer',{rev,data:[0,1]}),/变化/);
 assert.equal(r.game.step,1);
 op(a,'answer',{rev:r.rev,data:[0,1]});
 assert.deepEqual(b.inbox.at(-1).game.board.pos,[2,1,0]);
});
test('断线 30 秒内恢复原座，超时回收空房',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const {a,b,c,r,service,op}=fixture(t);
 const ticket=b.inbox.at(-1).ticket;
 service.logout(b);t.mock.timers.tick(29999);
 op(c,'resume',{ticket});
 assert.equal(c.cabinet,r);assert.equal(c.inbox.at(-1).me,1);
 service.logout(c);service.logout(a);t.mock.timers.tick(30000);
 assert.equal(service.rooms.size,0);
 op(b,'resume',{ticket});assert.equal(b.inbox.at(-1).type,'gone');
});
test('房间聊天隔离及冒用房号拒绝',t=>{
 const {a,b,c,r,service,op}=fixture(t);
 op(c,'create',{name:'丙'});
 const hub=new ChatHub({hanoi:service},[a,b,c]);
 for(const ws of [a,b,c])hub.message(ws,{op:'chat:watch'});
 const m={channel:'room',room:r.code,text:'下一步'};
 hub.message(a,m);
 assert.equal(b.inbox.at(-1).text,m.text);
 assert.equal(c.inbox.at(-1).event,'state');
 hub.message(c,m);assert.equal(c.inbox.at(-1).event,'error');
});
test('斗地主只发送自己手牌，非行动者不可操作',t=>{
 const {a,b,c,r,op}=fixture(t,'doudizhu');
 op(c,'join',{name:'丙',code:r.code});op(a,'start');
 const players=[a,b,c],views=players.map(p=>p.inbox.at(-1).game);
 for(const [i,v] of views.entries()){
  assert.equal(v.hand.length,17);
  for(const [j,other] of views.entries())if(i!==j)assert.ok(!v.hand.some(card=>other.hand.includes(card)));
  if(!v.acting)assert.throws(()=>op(players[i],'act',{index:0,rev:r.rev}),/轮到/);
 }
});
test('炸飞机双人暗布，校验阵形、座位、版本和轮次，击毁后公开，再开隔离',t=>{
 const {a,b,c,r,op,service}=fixture(t,'planes')
 const P=require('../release/public/planes/engine.js')
 const fleet=[2,7,62].map(i=>P.plane(i,0)),other=[92,97,37].map(i=>P.plane(i,2))
 const game=ws=>ws.inbox.at(-1).game
 const submit=(ws,data)=>op(ws,'answer',{rev:r.rev,data})
 assert.throws(()=>op(a,'start',{rev:r.rev-1}),/变化/)
 op(a,'start')
 assert.throws(()=>op(c,'join',{name:'丙',code:r.code}),/开局/)
 const id=game(a).board.id
 for(const bad of [[],2,[fleet[0],fleet[0],fleet[1]],fleet.map(p=>p.slice(0,9)),fleet.map(p=>p.map(i=>i+100))])
   assert.throws(()=>submit(a,bad),/布阵/)
 submit(a,fleet)
 assert.throws(()=>submit(a,other),/确认/)
 assert.deepEqual(game(a).board.mine,fleet)
 assert.equal(game(b).board.mine,null)
 assert.equal(JSON.stringify(game(b)).includes(JSON.stringify(fleet[0])),false)
 submit(b,other)
 assert.equal(game(a).board.enemy,null)
 assert.throws(()=>submit(b,2),/轮到/)
 for(const bad of [-1,100,1.5,'2',null])assert.throws(()=>submit(a,bad),/坐标/)
 const rev=r.rev
 submit(a,92)
 assert.throws(()=>op(b,'answer',{rev,data:1}),/变化/)
 const ticket=b.inbox.at(-1).ticket
 op(c,'resume',{ticket})
 assert.equal(b.cabinet,null)
 assert.deepEqual(game(c).board.mine,other)
 assert.equal(game(c).board.incoming[92],'head')
 submit(c,0)
 assert.throws(()=>submit(a,92),/坐标/)
 submit(a,97);submit(c,1);submit(a,37)
 assert.equal(game(a).phase,'end')
 assert.deepEqual(game(a).board.enemy,other)
 assert.deepEqual(game(c).scores,[3,0])
 assert.throws(()=>op(c,'again'),/房主/)
 op(a,'again')
 assert.notEqual(game(a).board.id,id)
 assert.equal(game(a).board.mine,null)
 op(a,'leave')
 assert.equal(c.inbox.at(-1).host,true)
 assert.equal(game(c).phase,'end')
 op(c,'leave')
 assert.equal(service.rooms.size,0)
})

test('炸飞机布阵超时回收座位，实战超时仅按公开记录接手',t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const {a,b,c,r,op,service}=fixture(t,'planes')
 op(a,'start')
 const ticket=b.inbox.at(-1).ticket
 service.logout(b)
 t.mock.timers.tick(30000)
 assert.equal(r.game.phase,'end')
 op(c,'resume',{ticket})
 assert.equal(c.inbox.at(-1).type,'gone')
 op(a,'lobby')
 op(c,'join',{name:'丙',code:r.code})
 op(a,'start')
 const P=require('../release/public/planes/engine.js')
 for(const ws of [a,c])op(ws,'answer',{rev:r.rev,data:P.random()})
 service.logout(a)
 t.mock.timers.tick(29999)
 assert.equal(r.game.step,2)
 t.mock.timers.tick(1)
 t.mock.timers.tick(851)
 assert.equal(r.game.step,3)
 assert.equal(r.game.turn,1)
 assert.equal(c.inbox.at(-1).game.board.enemy,null)
 op(c,'leave')
 assert.equal(service.rooms.size,0)
})

test('炸飞机实战认输后公开阵形供本地复盘，布阵中认输仍保密',t=>{
 const {a,b,r,op}=fixture(t,'planes')
 const P=require('../release/public/planes/engine.js')
 const f=P.random()
 for(const started of [false,true]){
   op(a,r.game?'again':'start')
   op(a,'answer',{rev:r.rev,data:f})
   if(started)op(b,'answer',{rev:r.rev,data:P.random()})
   assert.equal(b.inbox.at(-1).game.board.enemy,null)
   op(b,'resign')
   assert.deepEqual(b.inbox.at(-1).game.board.enemy,started?f:null)
 }
})

test('炸飞机布阵不限时，掉线回座不续时，随机攻击同步并拒绝旧版本',t=>{
 t.mock.timers.enable({apis:['Date','setTimeout'],now:10000})
 const {a,b,c,r,op,service}=fixture(t,'planes')
 const P=require('../release/public/planes/engine.js')
 op(a,'start')
 op(a,'answer',{rev:r.rev,data:P.random()})
 t.mock.timers.tick(90000)
 assert.equal(r.game.step,1)
 op(b,'answer',{rev:r.rev,data:P.random()})
 const rev=r.rev,ticket=a.inbox.at(-1).ticket
 t.mock.timers.tick(50000)
 service.logout(a)
 t.mock.timers.tick(5000)
 op(c,'resume',{ticket})
 assert.equal(c.inbox.at(-1).game.board.ms,5000)
 t.mock.timers.tick(5000)
 assert.equal(r.game.turn,1)
 const mine=c.inbox.at(-1).game.board,other=b.inbox.at(-1).game.board
 assert.equal(mine.last,other.received)
 assert.equal(mine.outgoing.filter(Boolean).length,1)
 assert.equal(mine.randomSide,0)
 assert.equal(other.randomSide,0)
 assert.equal(other.ms,60000)
 assert.throws(()=>op(c,'answer',{rev,data:3}),/变化/)
 op(b,'answer',{rev:r.rev,data:3})
 assert.equal(r.game.turn,0)
 assert.equal(c.inbox.at(-1).game.board.randomSide,null)
})
test('星际探针按座位保密，换人回座、版本冲突、解题、重开',t=>{
 const {a,b,c,r,service,op}=fixture(t,'probe')
 const move=(ws,data,rev=r.rev)=>op(ws,'answer',{rev,data})
 const board=ws=>ws.inbox.at(-1).game.board
 assert.throws(()=>op(b,'settings',{opts:{setter:1}}),/房主/)
 assert.throws(()=>op(a,'settings',{opts:{setter:7}}))
 op(a,'settings',{opts:{setter:1}})
 op(a,'start')
 assert.throws(()=>move(a,['edit',12,0]))
 assert.throws(()=>move(b,['edit',25,0]))
 assert.throws(()=>move(b,['lock']))
 assert.throws(()=>move(a,['fire',3]))
 move(b,['edit',12,0])
 assert.deepEqual(board(b).cells.filter(Boolean),[{cell:12,flip:0}])
 assert.deepEqual(board(a).cells,Array(6).fill(null))
 assert.ok(!JSON.stringify(a.inbox.at(-1).game).includes('"cell":12'))
 const ticket=b.inbox.at(-1).ticket
 service.logout(b)
 op(c,'resume',{ticket})
 assert.equal(board(c).cells[0].cell,12)
 move(c,['lock'])
 assert.throws(()=>move(c,['edit',12,0]))
 assert.throws(()=>move(c,['fire',3]))
 assert.throws(()=>move(c,['submit']))
 assert.throws(()=>move(a,['submit']))
 assert.throws(()=>move(a,['fire',21]))
 const rev=r.rev
 move(a,['fire',3])
 assert.throws(()=>move(a,['edit',12,0],rev),/变化/)
 assert.deepEqual(board(a).log,[[3,{exit:18,mask:1}]])
 assert.equal(board(a).answer,undefined)
 assert.deepEqual(board(a).cells,Array(6).fill(null))
 move(a,['edit',12,0])
 assert.equal(board(c).others[0].cells[0].cell,12)
 move(a,['submit'])
 assert.equal(c.inbox.at(-1).game.phase,'end')
 op(a,'again')
 assert.deepEqual(board(c).cells,Array(6).fill(null))
 assert.equal(board(a).role,'waiting')
 op(c,'leave');op(a,'leave')
 assert.equal(service.rooms.size,0)
})
test('星际探针独立竞速，同版本跨盘并发、记录隔离、回座、先答先赢',t=>{
 const {a,b,c,r,service,op}=fixture(t,'probe')
 op(c,'join',{code:r.code,name:'丙'})
 op(a,'start')
 const last=ws=>ws.inbox.at(-1)
 const board=ws=>last(ws).game.board
 const move=(ws,data,rev=last(ws).rev)=>op(ws,'answer',{rev,data})
 move(a,['edit',12,0])
 move(a,['lock'])
 const rev=r.rev
 move(b,['fire',3],rev)
 move(c,['fire',1],rev)
 assert.throws(()=>move(b,['edit',1,0],rev),/变化/)
 move(b,['edit',1,0])
 assert.deepEqual(board(c).cells,Array(6).fill(null))
 assert.deepEqual(board(c).log,[[1,{exit:15,mask:0}]])
 assert.equal(board(c).others,undefined)
 assert.equal(board(b).current,3)
 assert.throws(()=>move(b,['submit']),/尚未吻合/)
 const ticket=last(c).ticket
 service.logout(c)
 op(c,'resume',{ticket})
 assert.equal(board(c).current,1)
 assert.deepEqual(board(c).cells,Array(6).fill(null))
 assert.equal(board(b).cells[0].cell,1)
 move(c,['edit',12,0])
 move(b,['edit',12,0])
 const late=last(b).rev
 move(c,['submit'])
 assert.throws(()=>move(b,['submit'],late),/进行中/)
 for(const ws of [a,b,c]){
   assert.equal(last(ws).game.phase,'end')
   assert.equal(board(ws).winner,2)
   assert.deepEqual(board(ws).cells.filter(Boolean),[{cell:12,flip:0}])
 }
 assert.equal(board(b).current,3)
 assert.equal(board(c).current,1)
 op(a,'again')
 assert.equal(board(c).role,'waiting')
 assert.deepEqual(board(c).log,[])
 assert.throws(()=>move(b,['edit',12,0],late))
})
