const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../release/public/captain/engine.js');
test('四席各自只见自己的出发格',()=>{
  const s=C.start(4);
  assert.equal(new Set(s.pos).size,4);
  assert.deepEqual(C.view(s,2).pos,[null,null,s.pos[2],null]);
  assert.throws(()=>C.start(5));
});
const order=(target,move=0,round=1)=>({target,move,round});
const scan=(target,move=0,round=1)=>({target,move,round,scan:true});
test('锁单不可重写、不可穿越边界，全部锁定前不泄露指令',()=>{
  const s=C.start(2);s.pos=[4,20];
  assert.throws(()=>C.submit(s,0,order(3,1)));
  assert.throws(()=>C.submit(s,0,order(25)));
  C.submit(s,0,order(24,-1));
  assert.throws(()=>C.submit(s,0,order(0)));
  assert.deepEqual(C.view(s,1).log,[]);
  assert.equal(s.pos[0],4);
});
test('移动后私密声呐、同时击沉、旧轮拒绝与重开',()=>{
  const s=C.start(2);s.pos=[0,24];
  C.submit(s,0,scan(22));C.submit(s,1,order(1,-1));
  assert.equal(s.hp[0],3);
  assert.deepEqual(C.view(s,0).log[0][0].echo,[23]);
  assert.deepEqual(C.view(s,0).log[0][1],{move:-1});
  assert.deepEqual(C.view(s,1).log[0][1].hit,[[0,1]]);
  assert.equal(C.view(s,1).log[0][1].target,1);
  assert.ok(!('echo' in C.view(s,1).log[0][0]));
  assert.throws(()=>C.submit(s,1,order(0)));
  s.hp=[2,2];C.submit(s,0,order(23,0,2));C.submit(s,1,order(0,0,2));
  assert.equal(s.finish,'全舰沉没 · 平局');
  assert.deepEqual(C.view(s,1).log[0][0],{move:0});
  assert.equal(C.start(2).round,1);
});

test('四人同版锁单、第五人拒绝、回座换连接、离开交接和过期回收',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {OnlineRooms}=require('../release/online-room.cjs');
  const service=new OnlineRooms('captain',require('../release/online-games.cjs').captain);
  t.after(()=>service.close());
  const socket=()=>({readyState:1,bufferedAmount:0,send(s){this.last=JSON.parse(s)}});
  const seats=Array.from({length:4},socket);
  const [a,b]=seats;
  const op=(ws,op,data)=>service.message(ws,{op,...data});
  op(a,'create',{name:'甲'});
  assert.throws(()=>op(a,'start'));
  const code=a.last.code;
  seats.slice(1).forEach((ws,i)=>op(ws,'join',{code,name:'舰'+i}));
  assert.throws(()=>op(socket(),'join',{code,name:'五'}),/满/);
  assert.throws(()=>op(b,'start'),/房主/);
  op(a,'start');
  const rev=a.last.rev;
  assert.throws(()=>op(a,'answer',{rev:rev-1,data:order(0)}));
  op(a,'answer',{rev,data:scan(0)});
  assert.equal(b.last.game.sea.pos.filter(Number.isInteger).length,1);
  assert.deepEqual(b.last.game.sea.log,[]);
  const ticket=a.last.ticket,c=socket();
  op(c,'resume',{ticket});assert.equal(a.cabinet,null);
  assert.equal(c.last.game.sea.locked[0],true);
  assert.throws(()=>op(c,'answer',{rev,data:scan(0)}));
  seats.slice(1).forEach(ws=>op(ws,'answer',{rev,data:scan(0)}));
  assert.equal(c.last.game.round,2);
  service.logout(c);t.mock.timers.tick(29999);op(a,'resume',{ticket});
  assert.equal(a.last.game.round,2);
  op(a,'leave');assert.ok(b.last.host);
  assert.equal(b.last.game.phase,'play');
  seats.slice(1).forEach(ws=>op(ws,'answer',{rev:ws.last.rev,data:scan(0,0,2)}));
  t.mock.timers.tick(1000);
  assert.equal(b.last.game.round,3);
  seats.slice(1).forEach(ws=>service.logout(ws));t.mock.timers.tick(30000);
  assert.equal(service.rooms.size,0);
  op(c,'resume',{ticket});assert.equal(c.last.type,'gone');
});

test('已沉没的舰长离开，另两舰保留锁单并继续对战',t=>{
  const {OnlineRooms}=require('../release/online-room.cjs');
  const service=new OnlineRooms('captain',require('../release/online-captain.cjs'));
  t.after(()=>service.close());
  const seats=Array.from({length:3},()=>({readyState:1,send(s){this.last=JSON.parse(s)}}));
  const [a,b,c]=seats;
  const op=(ws,op,data)=>service.message(ws,{op,rev:ws.last?.rev,data,code:a.last?.code,name:'舰'+seats.indexOf(ws)});
  op(a,'create');op(b,'join');op(c,'join');op(a,'start');
  const p=c.last.game.sea.pos[2];
  op(a,'answer',order(p));op(b,'answer',order(p));op(c,'answer',scan(0));
  assert.equal(c.last.game.sea.hp[2],0);
  op(a,'answer',scan(0,0,2));op(c,'leave');
  assert.equal(a.last.game.phase,'play');
  op(b,'answer',scan(0,0,2));
  assert.equal(a.last.game.round,3);
  assert.equal(a.last.game.sea.hp[2],0);
});
test('声呐只报九宫格内的匿名位置，排除自己、合并同格且不按座位排序',()=>{
  const s=C.start(4);s.pos=[7,14,0,11];
  assert.throws(()=>C.submit(s,0,scan(-1)));
  assert.throws(()=>C.submit(s,0,scan(36)));
  C.submit(s,0,scan(7));
  for(let i=1;i<4;i++)C.submit(s,i,scan(0));
  assert.deepEqual(C.view(s,0).log[0][0].echo,[0,14]);
  assert.deepEqual(C.view(s,1).log[0][0],{move:0,scan:true});
  assert.deepEqual(C.view(s,1).log[0][1].echo,[0,7]);
  for(let i=0;i<4;i++)C.submit(s,i,scan(0,i===2?7:0,2));
  assert.deepEqual(C.view(s,1).log[0][1].echo,[7]);
});
test('电脑只凭匿名回波出击，下一轮无新回波时清除旧标记',()=>{
  const s=C.start(2);s.pos=[0,24];
  C.submit(s,0,scan(18));C.submit(s,1,scan(0));
  const bot=C.bot(C.view(s,0));
  assert.equal(bot.target,24);assert.equal(bot.scan,false);
  C.submit(s,0,bot);C.submit(s,1,scan(0,-6,2));
  assert.equal(s.hp[1],4);
  assert.deepEqual(C.track(C.view(s,0)),[]);
  assert.equal(C.bot(C.view(s,0)).scan,true);
});
test('第十六轮比耐久，终局不得再下令',()=>{
  const s=C.start(2);s.round=16;
  C.submit(s,0,order(s.pos[1],0,16));C.submit(s,1,scan(0,0,16));
  assert.equal(s.finish,'1 号舰获胜');
  assert.throws(()=>C.submit(s,1,scan(0,0,16)));
});

test('四人可同时打满十六轮，房主重开清除定位和战报',t=>{
  const {OnlineRooms}=require('../release/online-room.cjs');
  const service=new OnlineRooms('captain',require('../release/online-games.cjs').captain);
  t.after(()=>service.close());
  const seats=Array.from({length:4},()=>({readyState:1,bufferedAmount:0,send(s){this.last=JSON.parse(s)}}));
  const host=seats[0];
  seats.forEach((ws,i)=>service.message(ws,{op:i?'join':'create',code:host.last?.code,name:'艇'+i}));
  service.message(host,{op:'start'});
  for(let round=1;round<=16;round++){
    const rev=host.last.rev;
    for(const ws of seats)service.message(ws,{op:'answer',rev,data:scan(0,0,round)});
  }
  for(const ws of seats)assert.equal(ws.last.game.finish,'耐久并列 · 平局');
  service.message(host,{op:'again'});
  for(const ws of seats){
    assert.deepEqual(ws.last.game.sea.log,[]);
    assert.equal(ws.last.game.round,1);
  }
});

test('双人用 5×5，三、四人用 6×6，八向移动不能跨边或跳格',()=>{
  for(const [n,w] of [[2,5],[3,6],[4,6]]){
    const s=C.start(n);
    assert.equal(C.view(s,0).size,w);
    assert.ok(s.pos.every(p=>p>=0&&p<w*w));
    assert.deepEqual(C.moves(w).filter(d=>C.legal(0,d,w)),[0,1,w,w+1]);
    assert.equal(C.legal(w-1,1,w),false);
    assert.equal(C.legal(0,2*w,w),false);
    s.pos[0]=0;
    C.submit(s,0,order(0,w+1));
    for(let i=1;i<n;i++)C.submit(s,i,order(w*w-1));
    assert.equal(s.pos[0],w+1);
  }
});
