'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {MahjongRooms}=require('../release/mahjong-room.cjs');
const Game=require('../release/mahjong-game.cjs');

function table(t){
  const rooms=new MahjongRooms();
  t.after(()=>rooms.close());
  const peer=()=>({readyState:1,send(data){this.view=JSON.parse(data)}});
  const a=peer(),b=peer(),c=peer();
  rooms.message(a,{op:'create',name:'甲'});
  const r=a.mahjong;
  for(const [ws,name] of [[b,'乙'],[c,'丙']])rooms.message(ws,{op:'join',name,code:r.code});
  rooms.message(a,{op:'start'});
  return {rooms,a,b,c,r,peer};
}
function finish(rooms,r){
  for(let i=0;i<500&&r.game.phase!=='end';i++){
    const seat=Game.pending(r.game)[0];
    rooms.move(r,seat,Game.auto(r.game,seat));
  }
  assert.equal(r.game.phase,'end');
}

test('四川麻将 · 断线、托管、回座与真人离开后接手按原座同步，暗牌不公开',t=>{
  const {rooms,a,b,c,r,peer}=table(t);
  assert.deepEqual(a.view.seatStates,['player','player','player','bot']);
  rooms.message(b,{op:'auto',on:true});
  assert.equal(a.view.seatStates[1],'auto');
  rooms.logout(b);
  assert.equal(a.view.seatStates[1],'offlineAuto');
  const back=peer();
  rooms.message(back,{op:'resume',ticket:b.view.ticket});
  assert.equal(a.view.seatStates[1],'player');
  rooms.logout(back);
  assert.equal(a.view.seatStates[1],'offline');
  rooms.remove(r,r.users[1]);
  rooms.message(c,{op:'auto',on:true});
  assert.deepEqual(a.view.seatStates,['player','expired','auto','bot']);
  rooms.message(c,{op:'leave'});
  assert.deepEqual(a.view.seatStates,['player','expired','takenOver','bot']);
  assert.equal(a.view.game.players[2].name,'丙');
  assert.ok(!a.view.game.players[2].hand);
  assert.ok(rooms.automated(r).includes(2));
  finish(rooms,r);
  assert.equal(a.view.seatStates[2],'takenOver');
});
test('四川麻将 · 续局清托管保留累计，结算后离席不标接手，返回房间重排',t=>{
  const {rooms,a,b,c,r}=table(t);
  rooms.message(b,{op:'auto',on:true});
  finish(rooms,r);
  const total=a.view.game.players[1].total;
  rooms.message(a,{op:'again'});
  assert.equal(a.view.game.players[1].total,total);
  assert.equal(a.view.seatStates[1],'player');
  finish(rooms,r);
  rooms.message(b,{op:'leave'});
  assert.equal(a.view.seatStates[1],'left');
  assert.equal(a.view.canAgain,false);
  rooms.message(a,{op:'lobby'});
  assert.equal(a.view.seatStates,undefined);
  rooms.message(a,{op:'start'});
  assert.deepEqual(a.view.seatStates,['player','player','bot','bot']);
  assert.equal(c.view.me,1);
});
