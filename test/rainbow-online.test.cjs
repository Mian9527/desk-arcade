'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const spec=require('../release/online-games.cjs').rainbow;
const {OnlineRooms}=require('../release/online-room.cjs');
for(const n of [2,3,4])test('虹彩接牌 '+n+' 人真房间开局、暗牌、回座、结算与再开',t=>{
  assert.equal(spec?.max,4);
  const service=new OnlineRooms('rainbow',spec);
  t.after(()=>service.close());
  const socket=()=>({readyState:1,send(raw){this.state=JSON.parse(raw)}});
  const users=Array.from({length:n},socket);
  const op=(i,op,data)=>service.message(users[i],{op,...data});
  op(0,'create',{name:'甲',opts:{mode:n===3?'100':'0'}});
  const r=users[0].cabinet;
  assert.throws(()=>op(0,'start'));
  for(let i=1;i<n;i++)op(i,'join',{name:'玩家'+i,code:r.code});
  if(n===4)assert.throws(()=>service.message(socket(),{op:'join',name:'多余',code:r.code}));
  assert.throws(()=>op(1,'start'));
  op(0,'start');
  assert.equal(r.count,n);
  assert.throws(()=>service.message(socket(),{op:'join',name:'迟到',code:r.code}));
  for(const [i,u] of users.entries()){
    const g=u.state.game;
    assert.equal(g.hand.length,7);
    assert.equal(g.acting,i===0);
    assert.ok(!('hands' in g||'seed' in g||'stock' in g||'log' in g));
    if(i)assert.deepEqual(g.actions,[]);
    assert.equal(g.center[0].cards.length,1);
  }
  const rev=r.rev;
  assert.throws(()=>op(1,'act',{rev,index:0}));
  assert.throws(()=>op(0,'act',{rev,index:999}));
  const old=users[1],ticket=old.state.ticket,hand=old.state.game.hand;
  users[1]=socket();op(1,'resume',{ticket});
  assert.deepEqual(users[1].state.game.hand,hand);
  assert.ok(!old.cabinet);
  let count=0,shouts=0;
  while(r.game.phase==='play'&&count++<3000){
    const turn=r.game.turn,g=users[turn].state.game;
    const index=g.hint??0;
    if(g.actions[index].label==='喊彩')shouts++;
    op(turn,'act',{rev:r.rev,index});
    if(count===1)assert.throws(()=>op(turn,'act',{rev,index}),/变化/);
  }
  assert.equal(r.game.phase,'end');
  assert.ok(shouts);
  assert.ok(Math.max(...users[0].state.game.scores)>=(n===3?100:0));
  op(0,'again');
  assert.equal(users[0].state.game.hand.length,7);
  op(0,'leave');
  assert.ok(users[1].state.host);
  for(let i=1;i<n;i++)op(i,'leave');
  assert.equal(service.rooms.size,0);
});

test('联机喊彩为四秒，刷新不重置，超时后轮到下一位',t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:10000});
  const svc=new OnlineRooms('rainbow',spec);
  t.after(()=>svc.close());
  const socket=()=>({readyState:1,send(raw){this.state=JSON.parse(raw)}});
  const users=[socket(),socket()];
  const op=(i,op,data={})=>svc.message(users[i],{op,...data});
  op(0,'create',{name:'甲'});
  const r=users[0].cabinet;
  op(1,'join',{name:'乙',code:r.code});
  op(0,'start');
  for(let i=0;i<2000&&r.game.phase==='play';i++){
    const turn=r.game.turn,g=users[turn].state.game;
    if(g.shoutMs!==undefined){
      assert.equal(g.shoutMs,4000);
      const rev=r.rev,ticket=users[turn].state.ticket;
      t.mock.timers.tick(1500);
      users[turn]=socket();
      op(turn,'resume',{ticket});
      assert.equal(users[turn].state.game.shoutMs,2500);
      t.mock.timers.tick(2499);
      assert.equal(r.rev,rev);
      t.mock.timers.tick(1);
      assert.equal(r.rev,rev+1);
      assert.equal(users[turn].state.game.shoutMs,undefined);
      assert.throws(()=>op(turn,'act',{rev,index:0}),/变化/);
      return;
    }
    op(turn,'act',{rev:r.rev,index:g.hint??0});
  }
  assert.fail('未进入喊彩阶段');
});
