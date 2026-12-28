'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const games=require('../release/online-games.cjs');
const {OnlineRooms}=require('../release/online-room.cjs');
const E=require('../release/public/flood/engine.js');

const socket=()=>({service:'flood',readyState:1,bufferedAmount:0,
  send(data){this.last=JSON.parse(data);}});
function room(t,n=2,rounds=6){
  assert.ok(games.flood,'洪峰之前需要合作房间');
  const rooms=new OnlineRooms('flood',games.flood);
  t.after(()=>rooms.close());
  const users=Array.from({length:n},socket);
  const send=(i,op,body={})=>rooms.message(users[i],{op,rev:users[i].last?.rev,...body});
  send(0,'create',{name:'队长',opts:{rounds}});
  const code=users[0].last.code;
  for(let i=1;i<n;i++)send(i,'join',{name:'队员'+i,code});
  const view=(i=0)=>users[i].last.game.rescue;
  function act(i,data,rev=users[i].last.rev){
    send(i,'answer',{rev,data:{round:view(i).state.round,...data}});
  }
  const edit=(i,change,rev)=>act(i,{change},rev);
  const ready=(i,yes=true,version=view(i).version)=>act(i,{ready:yes,version});
  return {rooms,users,code,send,view,act,edit,ready};
}
test('白鹭镇的四个岗位各有唯一负责人，房主选时限，单人不能开局',t=>{
  for(const n of [1,2,3,4]){
    const {rooms,users,send,code,view}=room(t,n,10);
    if(n===1){
      assert.throws(()=>send(0,'start'),/至少/);
      assert.throws(()=>send(0,'settings',{opts:{rounds:7}}),/设置/);
      continue;
    }
    if(n===4)assert.throws(()=>rooms.message(socket(),{op:'join',name:'第五人',code}),/满/);
    assert.throws(()=>send(1,'start'),/房主/);
    send(0,'start');
    const f=view();
    assert.equal(f.state.rounds,10);
    assert.equal(f.duties.length,n);
    assert.deepEqual(f.duties.flat().sort(),Object.keys(E.blank()).sort());
    assert.deepEqual(f.plan,E.blank());
    assert.ok(users.every(u=>u.last.game.acting));
    assert.throws(()=>rooms.message(socket(),{op:'join',name:'后来者',code}),/已经开局/);
  }
});
test('分工编辑不覆盖他人指令，改动后全员重新确认，拒绝旧计划和伪造岗位',t=>{
  const {users,send,view,act,edit,ready}=room(t,4);
  send(0,'start');
  const first=users[0].last.rev;
  assert.throws(()=>edit(0,{bus:'farm'}),/分工/);
  assert.throws(()=>edit(0,{gate:'2'}));
  assert.throws(()=>edit(1,{work:'teleport'}));
  assert.throws(()=>edit(2,{bus:'toString'}));
  assert.throws(()=>edit(3,{boat:['dock']}));
  assert.throws(()=>act(1,{ready:true,version:0,change:{work:'road'}}));
  assert.throws(()=>act(0,{round:7,change:{gate:1}}));
  assert.throws(()=>edit(0,{}));
  edit(1,{work:'road'},first);
  edit(0,{gate:1},first);
  edit(3,{boat:'dock'},first);
  assert.equal(view(2).plan.gate,1);
  assert.equal(view(2).plan.work,'road');
  assert.equal(view(2).plan.boat,'dock');
  assert.throws(()=>edit(1,{work:''},first),/变化/);
  const previous=view().version;
  ready(2);assert.equal(view(0).ready[2],true);
  ready(2,false);assert.equal(view(3).ready[2],false);
  ready(2);
  assert.throws(()=>edit(2,{bus:'farm'}),/确认/);
  edit(1,{work:''});
  assert.deepEqual(view().ready,[false,false,false,false]);
  assert.throws(()=>ready(3,true,previous),/变化/);
  assert.deepEqual(view(2),view(1));
});
test('改变分洪量会使原定沿河路线失效，必须说明清除了哪些指令',t=>{
  const {send,edit,view}=room(t);
  send(0,'start');
  edit(1,{bus:'farm',boat:'dock'});
  edit(0,{gate:2});
  assert.equal(view().plan.bus,'');
  assert.equal(view().plan.boat,'dock');
  assert.match(view().note,/巴士/);
  assert.throws(()=>edit(1,{bus:'farm'}),/积水|通行|水淹/);
  assert.deepEqual(view(0),view(1));
});
test('双人同步确认只推进一轮，按单人规则结算，允许同房再开',t=>{
  const {users,send,edit,view,act,ready}=room(t);
  send(0,'start');
  let expected=E.create(6);
  for(let n=1;n<=6;n++){
    if(n===1)edit(1,{boat:'dock'});
    const prev=view(),plan=prev.plan,other=users[1].last.rev;
    expected=E.step(expected,plan);
    ready(0);
    assert.equal(view(1).state.history.length,n-1);
    assert.equal(users[1].last.rev,other);
    assert.throws(()=>ready(0),/确认/);
    ready(1);
    assert.deepEqual(view().state,expected);
    assert.deepEqual(view(0),view(1));
    if(n<6)assert.throws(()=>act(0,{round:n,ready:true,version:prev.version}),/轮/);
  }
  assert.equal(users[0].last.game.phase,'end');
  assert.match(users[0].last.game.finish,/救援未完成/);
  assert.throws(()=>ready(0));
  send(0,'again');
  assert.deepEqual(view().state,E.create(6));
  assert.equal(users[1].last.game.phase,'play');
});
test('原标签断线可回到分工及已锁计划，原连接失效，超时释放与房主移交',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {rooms,users,send,edit,ready,view}=room(t,3);
  send(0,'start');edit(0,{gate:1});ready(1);
  const before=view(),previous=users[1],ticket=previous.last.ticket;
  users[1]=socket();
  rooms.message(users[1],{op:'resume',ticket});
  assert.equal(previous.last.type,'gone');
  assert.equal(previous.cabinet,null);
  assert.deepEqual(view(1),before);
  rooms.logout(users[1]);t.mock.timers.tick(29999);
  users[1]=socket();
  rooms.message(users[1],{op:'resume',ticket});
  assert.equal(users[1].last.me,1);
  assert.deepEqual(view(1),before);
  rooms.logout(users[0]);t.mock.timers.tick(30001);
  assert.equal(users[1].last.game.phase,'end');
  assert.equal(users[1].last.host,true);
  const expired=socket();
  rooms.message(expired,{op:'resume',ticket:users[0].last.ticket});
  assert.equal(expired.last.type,'gone');
  send(1,'lobby');send(2,'leave');send(1,'leave');
  assert.equal(rooms.rooms.size,0);
});
