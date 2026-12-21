'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const games=require('../release/online-games.cjs');
const {OnlineRooms}=require('../release/online-room.cjs');
const M=require('../release/public/matchthree/engine.js');
function socket(){return {readyState:1,send(text){this.msg=JSON.parse(text)}}}
for(const id of ['snake','matchthree','dungeon']){
  test(id+' 满员、掉线暂停、同座恢复、过期与房间回收',t=>{
    t.mock.timers.enable({apis:['setTimeout','setInterval']});
    const spec=games[id],svc=new OnlineRooms(id,spec);
    t.after(()=>svc.close());
    const users=Array.from({length:spec.max},socket);
    const op=(ws,op,data={})=>svc.message(ws,{op,...data});
    op(users[0],'create',{name:'甲'});
    const r=users[0].cabinet;
    for(let i=1;i<users.length;i++)op(users[i],'join',{name:'客'+i,code:r.code});
    assert.throws(()=>op(socket(),'join',{name:'超员',code:r.code}),/已满/);
    op(users[0],'start');
    assert.equal(r.count,spec.max);
    const ticket=users[0].msg.ticket;
    op(users[1],'control',{rev:r.rev-1,keys:4});
    op(users[1],'control',{rev:r.rev,keys:4096});
    assert.equal(r.users[1].keys,0);
    assert.throws(()=>op(users[1],'answer',{rev:r.rev,data:[1,2]}));
    const old=users[0];
    users[0]=socket();op(users[0],'resume',{ticket});
    assert.equal(old.cabinet,null);
    assert.equal(users[0].msg.me,0);
    svc.logout(users[0]);
    assert.equal(users[1].msg.host,true);
    op(users[1],'control',{rev:r.rev,keys:8});
    assert.equal(r.users[1].keys,0);
    const before=JSON.stringify(r.game.frame.board);
    t.mock.timers.tick(25000);
    op(users[0],'resume',{ticket});
    assert.equal(JSON.stringify(r.game.frame.board),before);
    svc.logout(users[0]);t.mock.timers.tick(30000);
    op(users[0],'resume',{ticket});
    assert.equal(users[0].msg.type,'gone');
    assert.equal(r.game.phase,'end');
    for(const u of users.slice(1))op(u,'leave');
    assert.equal(svc.rooms.size,0);
  });
}
test('贪吃蛇拒绝反向、撞墙淘汰，积分赛复活并限时结算',()=>{
  for(const mode of ['last','points']){
    const g=games.snake.create({wrap:0,mode},2);
    for(let i=0;i<180;i++)g.tick([1,0]);
    const s=g.frame().board.s;
    assert.equal(s.snakes[0].dir,1);
    for(let i=0;i<50;i++)g.tick([4,0]);
    assert.equal(s.snakes[0].alive,false);
    if(mode==='last')assert.equal(g.frame().winner,1);
    else{
      for(let i=0;i<160;i++)g.tick([0,0]);
      assert.equal(s.snakes[0].alive,true);
      for(let i=0;i<5400;i++)if(g.tick([0,0]))break;
      assert.ok(g.frame().finish);
    }
  }
});
test('贪吃蛇同时争抢一格共同淘汰',()=>{
  const g=games.snake.create({},3),{snakes}=g.frame().board.s;
  snakes[0].body=[103,102,101,100];snakes[1].body=[105,106,107,108];
  for(let i=0;i<180;i++)g.tick([0,0,0]);
  assert.equal(g.frame().winner,2);
});
test('三消同盘起步、独立落子、拒绝重复和无效操作，时间到按得分结算',()=>{
  const g=games.matchthree.create({seconds:60},4);
  const board=i=>g.frame().view(i).board;
  const first=board(0).cells;
  const [a,b]=M.hint(first),keys=a*4+(b-a===1?1:3);
  g.control(0,keys,0);
  assert.equal(board(0).serial,0);
  for(let i=0;i<180;i++)g.tick();
  g.control(0,0,0);g.control(0,256,0);
  assert.equal(board(0).serial,0);
  g.control(0,keys,0);
  assert.equal(board(0).serial,1);
  assert.deepEqual(board(1).cells,first);
  for(let i=0;i<65;i++)g.tick();
  g.control(0,keys,0);
  assert.equal(board(0).serial,1);
  for(let i=0;i<3600;i++)if(g.tick())break;
  assert.equal(g.frame().winner,0);
});
test('远征职业、冲刺冷却、倒地救援和团灭',()=>{
  const g=games.dungeon.create({},2);
  g.tick([16,0]);g.tick([16,0]);
  const s=g.frame().board.s;
  assert.equal(s.team[0].role,1);
  for(let i=0;i<418;i++)g.tick([0,0]);
  const [a,b]=s.team;
  const x=a.x;
  g.tick([34,0]);assert.ok(a.x-x>100);
  g.tick([0,0]);g.tick([34,0]);assert.ok(a.x-x<115);
  a.hp=0;a.x=b.x;a.y=b.y;
  for(let i=0;i<120;i++)g.tick([0,0]);
  assert.equal(a.hp,50);
  a.hp=b.hp=0;
  assert.ok(g.tick([0,0]));assert.match(g.frame().finish,/倒地/);
});
for(const n of [2,3,4])test(n+' 人组队十层实战可通关',()=>{
  const game=games.dungeon.create({goal:10},n);
  const bosses=new Set();
  for(let t=0;t<16000;t++){
    const s=game.frame().board.s;
    if(s.foes.some(m=>m.boss))bosses.add(s.floor);
    const keys=s.team.map(p=>{
      if(s.ticks<0)return 0;
      const a=s.foes[0],x=a?a.x-p.x:0,y=a?a.y-p.y:0;
      return (t%20===0?16:0)|(Math.abs(x)>80?x>0?2:1:0)|(Math.abs(y)>80?y>0?8:4:0);
    });
    if(game.tick(keys))break;
  }
  assert.deepEqual([...bosses],[5,10]);
  assert.match(game.frame().finish,/通关/);
});
