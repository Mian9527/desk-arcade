'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {BigTwoRooms}=require('../release/bigtwo-room.cjs');
const E=require('../release/public/chudi/engine.js');
const socket=()=>({readyState:1,send(s){this.last=JSON.parse(s)}});
function open(t,n){
  const svc=new BigTwoRooms(),seats=Array.from({length:n},socket);
  t.after(()=>svc.close());
  const act=(i,op,extra)=>svc.message(seats[i],{op,...extra});
  act(0,n===1?'solo':'create',{name:'<庄家>'});
  const r=seats[0].bigtwo;
  for(let i=1;i<n;i++)act(i,'join',{code:r.code});
  return {svc,seats,r,act};
}
test('四席独立手牌，房主权限，首手和过期动作校验',t=>{
  const {seats,r,act,svc}=open(t,4);
  assert.throws(()=>svc.message(socket(),{op:'join',code:r.code}),/已满/);
  assert.throws(()=>act(1,'start'),/房主/);
  act(0,'start');
  assert.equal(new Set(seats.flatMap(s=>s.last.game.hand)).size,52);
  for(const s of seats){
    assert.equal(s.last.game.hand.length,13);
    assert.ok(!('reveal' in s.last.game));
    for(const k of ['initial','hands','ticket'])assert.ok(!(k in s.last.game));
    assert.equal(s.last.game.names[0],'庄家');
  }
  if(r.game.dragon)return;
  const {turn}=r.game,rev=r.rev;
  assert.throws(()=>act((turn+1)%4,'play',{rev,cards:[0]}));
  assert.throws(()=>act(turn,'play',{rev,cards:[]}));
  assert.throws(()=>act(turn,'play',{rev,cards:[0,0]}));
  assert.throws(()=>act(turn,'play',{rev,cards:[r.game.hands[turn][1]]}),/第一手/);
  act(turn,'play',{rev,cards:[0]});
  assert.throws(()=>act(r.game.turn,'play',{rev,cards:[]}));
  for(let i=0;i<3;i++)act(r.game.turn,'play',{rev:r.rev,cards:[]});
  assert.equal(r.game.turn,turn);assert.equal(r.game.top,null);
});
test('四人完整对局、结算和重开',t=>{
  const {r,act,seats}=open(t,4);
  act(0,'start');
  while(r.game.phase==='play'){
    assert.ok(r.rev<220);
    act(r.game.turn,'play',{rev:r.rev,cards:E.choose(E.view(r.game))});
  }
  for(const s of seats)assert.equal(s.last.game.bill[r.game.winner].points,0);
  for(const s of seats){
    const {reveal,winner,history}=s.last.game;
    assert.equal(reveal.length,4);
    assert.deepEqual(reveal[winner],r.game.dragon?r.game.initial.slice(winner*13,winner*13+13):history.at(-1).cards);
    for(let i=0;i<4;i++)if(i!==winner)assert.deepEqual(reveal[i],r.game.hands[i]);
  }
  act(0,'start');assert.equal(r.game.history.length,0);
  if(!r.game.dragon)assert.ok(!seats[0].last.game.reveal);
  assert.ok(E.beats(E.classify([51],r.game.r),E.classify([50],r.game.r),r.game.r));
});
test('两人补位、断线留座、重连、离桌和清房',t=>{
  const {r,act,seats,svc}=open(t,2);
  act(0,'start');assert.equal(r.names.length,4);
  const old=seats[0].last;
  svc.logout(seats[0]);assert.equal(seats[1].last.host,true);
  seats[0]=socket();act(0,'resume',{ticket:old.ticket});
  assert.deepEqual(seats[0].last.game.hand,old.game.hand);
  act(0,'leave');assert.equal(seats[1].last.me,1);
  act(1,'leave');assert.equal(svc.rooms.size,0);assert.ok(!r.timer||r.timer._destroyed);
});
test('练习桌禁止加入，真人席位不会自动过牌',t=>{
  const {r,svc}=open(t,1);
  assert.throws(()=>svc.message(socket(),{op:'join',code:r.code}));
  assert.equal(!!r.timer,r.game.turn!==0&&!r.game.dragon);
});

test('粤语精简模式不报普通牌，每局最多三句，关键提示间隔十二秒',()=>{
  const announce=require('../release/public/bigtwo/voice.js')();
  const game={winner:null,history:[],counts:[13,13,13,13]};
  const play=(name,time,count=4)=>{
    game.history.push({name,seat:0,cards:name==='过牌'?[]:[1]});
    game.counts[0]=count;
    return announce(game,'brief',time);
  };
  assert.equal(announce(game,'brief',0),undefined);
  for(const name of ['过牌','单张','对子','三条','顺子','同花','葫芦'])assert.equal(play(name,100),undefined);
  assert.equal(play('铁支',500),8);
  assert.equal(play('单张',12499,1),undefined);
  assert.equal(play('对子',12500,1),10);
  assert.equal(play('同花顺',30000),undefined);
  assert.equal(play('单张',50000,1),undefined);
  game.winner=1;
  assert.equal(announce(game,'brief',51000),11);
  assert.equal(announce(game,'off',52000),undefined);
  game.winner=null;game.history=[];
  assert.equal(announce(game,'all',53000),0);
  game.history.push({cards:[]});
  assert.equal(announce(game,'all',54000),1);
  assert.equal(play('同花顺',55000),9);
});

test('四家分别留牌，本人过牌只替换自己，换领出者不清桌',()=>{
  const table=require('../release/public/bigtwo/plays.js');
  const history=[0,1,2,3].map(seat=>({seat,cards:[seat]}));
  assert.deepEqual(table(history).map(p=>p.cards),[[0],[1],[2],[3]]);
  history.push({seat:0,cards:[4]});
  assert.deepEqual(table(history).map(p=>p.cards),[[4],[1],[2],[3]]);
  history.push({seat:1,cards:[]});
  assert.deepEqual(table(history).map(p=>p.cards),[[4],[],[2],[3]]);
  for(const seat of [2,3])history.push({seat,cards:[]});
  assert.deepEqual(table(history).map(p=>p.passed),[false,true,true,true]);
  history.push({seat:0,cards:[8,9]});
  assert.deepEqual(table(history).map(p=>p.cards),[[8,9],[],[],[]]);
  assert.deepEqual(table(history).map(p=>p.passed),[false,true,true,true]);
  assert.ok(table([]).every(p=>!p.passed&&!p.cards.length));
});
test('牌面映射逐一核对 52 张明牌',()=>{
  const {artId}=require('../release/public/bigtwo/plays.js');
  for(let c=0;c<52;c++){
    const id=artId(c);
    assert.equal('♠♥♣♦'[Math.floor(id/13)]+['A','2','3','4','5','6','7','8','9','10','J','Q','K'][id%13],E.label(c));
  }
});

test('原座刷新使旧连接失效，断线留座三十秒后拒绝旧票据',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {r,act,seats,svc}=open(t,2);
  const first=seats[0],{ticket}=first.last;
  seats[0]=socket();
  act(0,'resume',{ticket});
  assert.equal(first.last.type,'gone');
  assert.equal(first.bigtwo,null);
  assert.equal(seats[0].last.host,true);
  svc.logout(seats[0]);
  assert.equal(seats[1].last.host,true);
  assert.throws(()=>act(1,'start'),/重连/);
  t.mock.timers.tick(29999);
  assert.equal(r.users.length,2);
  t.mock.timers.tick(1);
  assert.equal(r.users.length,1);
  seats[0]=socket();
  act(0,'resume',{ticket});
  assert.equal(seats[0].last.type,'gone');
  assert.match(seats[0].last.reason,/过期/);
  act(1,'leave');
  assert.equal(svc.rooms.size,0);
});

test('真人离桌以公开动作数为界，旧出牌、接手后动作及再开归属各自独立',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {actorName}=require('../release/public/bigtwo/plays.js');
  const {r,act,seats}=open(t,4);
  act(0,'start');
  while(r.game.dragon)act(0,'start');
  const i=r.game.turn,viewer=seats[(i+1)%4],face=r.faces[i];
  act(i,'play',{rev:r.rev,cards:[0]});
  act(i,'leave');
  const game=viewer.last.game;
  assert.equal(game.takeoverAt[i],1);
  assert.notEqual(game.faces[i],face);
  assert.equal(actorName(game,i,0),game.names[i]);
  assert.match(actorName(game,i),/电脑接管/);
  assert.match(actorName(game,i,4),/电脑接管/);
  assert.equal(actorName(game,(i+1)%4),game.names[(i+1)%4]);
  while(r.game.phase==='play'){
    assert.ok(r.rev<220);
    if(r.game.turn===i)t.mock.timers.tick(1250);
    else act(r.game.turn,'play',{rev:r.rev,cards:E.choose(E.view(r.game))});
  }
  const end=viewer.last.game;
  assert.equal(actorName(end,i,0),game.names[i]);
  assert.match(actorName(end,i,4),/电脑接管/);
  const host=seats.findIndex(s=>s.bigtwo===r&&s.last.host);
  act(host,'start');
  assert.deepEqual(viewer.last.game.takeoverAt,[null,null,null,null]);
});
test('临时断线与回座不触发接管，首手前留座过期才从动作零开始接手',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {r,act,seats,svc}=open(t,4);
  act(0,'start');
  while(r.game.dragon)act(0,'start');
  const i=r.game.turn,viewer=seats[(i+1)%4],ticket=seats[i].last.ticket;
  svc.logout(seats[i]);
  t.mock.timers.tick(29999);
  assert.equal(viewer.last.game.takeoverAt[i],null);
  seats[i]=socket();act(i,'resume',{ticket});
  assert.equal(viewer.last.game.takeoverAt[i],null);
  svc.logout(seats[i]);t.mock.timers.tick(30000);
  assert.equal(viewer.last.game.takeoverAt[i],0);
  t.mock.timers.tick(1250);
  const game=viewer.last.game;
  assert.equal(game.history[0].seat,i);
  assert.match(require('../release/public/bigtwo/plays.js').actorName(game,i,0),/电脑接管/);
});
