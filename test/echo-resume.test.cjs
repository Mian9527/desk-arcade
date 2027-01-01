'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {EchoRooms}=require('../release/echo-room.cjs');
function peer(){
 return {readyState:1,send(data){const m=JSON.parse(data);this[m.type+'Packet']=m}};
}
function setup(t){
 const rooms=new EchoRooms(),a=peer(),b=peer();
 t.after(()=>rooms.close());
 rooms.message(a,{op:'create',name:'甲'});
 const r=a.echo,code=r.code;
 rooms.message(b,{op:'join',name:'乙',code});
 rooms.message(a,{op:'start'});
 return {rooms,a,b,r,code};
}
test('时间分身：刷新暂停，凭票原座恢复，旧连接和旧票失效',t=>{
 const {rooms,a,b,r,code}=setup(t),c=peer(),d=peer();
 const ticket=b.ticketPacket.ticket;
 rooms.message(a,{op:'control',cmd:{x:1}});
 rooms.logout(b);
 assert.equal(r.game.players[0].input.x,0);
 assert.equal(r.game.players[1].bot,false);
 rooms.message(a,{op:'control',cmd:{x:1}});
 assert.equal(r.game.players[0].input.x,0);
 assert.throws(()=>rooms.message(c,{op:'join',code,name:'乙'}));
 assert.throws(()=>rooms.message(c,{op:'resume',code,ticket:'bad'}));
 rooms.message(c,{op:'resume',code,ticket});
 assert.equal(c.framePacket.me,1);
 assert.equal(c.framePacket.view.tick,0);
 assert.throws(()=>rooms.message(d,{op:'resume',code,ticket}));
 rooms.message(d,{op:'resume',code,ticket:c.ticketPacket.ticket});
 rooms.logout(c);
 assert.equal(r.clients[1],d);
 rooms.message(a,{op:'leave'});
 assert.ok(d.framePacket.host&&r.game.players[0].bot);
 rooms.message(d,{op:'leave'});
 assert.equal(rooms.rooms.size,0);
});
test('时间分身：30 秒后接管，过期拒绝，断线席位回收',t=>{
 t.mock.timers.enable({apis:['setTimeout','Date']});
 const {rooms,a,b,r,code}=setup(t);
 rooms.logout(a);
 t.mock.timers.tick(29999);
 assert.equal(r.game.players[0].bot,false);
 t.mock.timers.tick(1);
 assert.ok(b.framePacket.host&&r.game.players[0].bot);
 assert.throws(()=>rooms.message(peer(),{op:'resume',code,ticket:a.ticketPacket.ticket}));
 rooms.logout(b);
 t.mock.timers.tick(30000);
 assert.equal(rooms.rooms.size,0);
});
