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