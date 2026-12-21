'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const games=require('../release/online-games.cjs'),{OnlineRooms}=require('../release/online-room.cjs');
const extra=require('../release/online-extra.cjs');
const ids='minesweeper sokoban huarong merge matchthree jigsaw reversi fourline spider freecell zhajinhua douniu pingpong breakout snake'.split(' ');
test('本批六款联机，十五份玩法页均可从首页进入',()=>{
 const readme=fs.readFileSync('README.md','utf8');
 const hall=fs.readFileSync('release/public/index.html','utf8');
 for(const id of ids){
  assert.equal(!!games[id],['fourline','reversi','douniu','zhajinhua','snake','matchthree'].includes(id),id);
  const doc='docs/games/'+id+'.md';
  assert.ok(readme.includes(']('+doc+')'));
  assert.equal(fs.readFileSync(doc,'utf8').includes('?online=1'),!!games[id]);
  assert.ok(hall.includes('art/'+id+'-thumb.webp'));
 }
});
test('炸金花补位和托管使用游戏策略并正常结算',()=>{
 const game=extra.zhajinhua.create();
 for(let i=0;i<41;i++){
  const frame=game.frame();
  if(frame.finish){assert.equal(frame.board.kind,'showdown');return}
  assert.equal(typeof frame.auto,'function');
  frame.auto();
 }
 assert.fail('未结算');
});
test('炸金花只在结算时公开四手牌，再开局恢复闷牌',t=>{
 const svc=new OnlineRooms('zhajinhua',extra.zhajinhua);
 t.after(()=>svc.close());
 const users=Array.from({length:4},()=>({readyState:1,send(s){this.state=JSON.parse(s)}}));
 const op=(i,op,data={})=>svc.message(users[i],{op,...data});
 op(0,'create',{name:'甲'});
 const r=users[0].cabinet;
 for(let i=1;i<4;i++)op(i,'join',{code:r.code,name:'玩家'+i});
 op(0,'start');
 const act=label=>op(r.game.turn,'act',{rev:r.rev,index:r.game.frame.actions.findIndex(a=>a.label===label)});
 act('看牌');
 const first=users[0].state.game.privateCards;
 assert.equal(first?.length,3);
 for(const u of users.slice(1))assert.equal(u.state.game.privateCards,undefined);
 for(let i=0;i<3;i++){
  for(const u of users)assert.equal(u.state.game.board,undefined);
  act('弃牌');
 }
 const result=users[0].state.game.board;
 assert.equal(result.winner,3);
 assert.deepEqual(result.hands[0].cards,first);
 assert.equal(result.hands.length,4);
 assert.equal(new Set(result.hands.flatMap(h=>h.cards.map(c=>c.s*13+c.r))).size,12);
 for(const u of users)assert.deepEqual(u.state.game.board,result);
 op(0,'again');
 for(const u of users){
  assert.equal(u.state.game.board,undefined);
  assert.equal(u.state.game.privateCards,undefined);
  assert.equal(u.state.game.table,'闷牌');
 }
});
for(const [id,spec] of Object.entries(extra)){
 test(id+' 独立座位、越权拒绝、旧版本拒绝和重新入座',t=>{
  const svc=new OnlineRooms(id,spec);
  t.after(()=>svc.close());
  const socket=()=>({readyState:1,inbox:[],send(s){this.inbox.push(JSON.parse(s))}});
  const users=Array.from({length:spec.max},socket);
  const op=(i,op,data={})=>svc.message(users[i],{op,...data});
  op(0,'create',{name:'房主'});
  const r=users[0].cabinet;
  for(let i=1;i<users.length;i++)op(i,'join',{code:r.code,name:'对手'+i});
  op(0,'start');
  const {turn}=r.game,rev=r.rev;
  const move={rev,index:0};
  assert.throws(()=>op((turn+1)%users.length,'act',move));
  op(turn,'act',move);
  assert.throws(()=>op(turn,'act',move));
  if(id==='zhajinhua'){
   assert.match(users[0].inbox.at(-1).game.table,/手牌/);
   assert.equal(users[1].inbox.at(-1).game.table,'闷牌');
  }
  if(id==='douniu')assert.equal(new Set(users.map(u=>u.inbox.at(-1).game.table)).size,4);
  const old=users[turn],ticket=r.users[turn].ticket;
  users[turn]=socket();
  op(turn,'resume',{code:r.code,ticket});
  assert.equal(users[turn].cabinet,r);
  assert.notEqual(old.cabinet,r);
 });
 test(id+' 合法操作可完整结算',()=>{
  const game=spec.create();
  for(let i=0;i<100;i++){
   const f=game.frame();
   if(f.finish)return;
   assert.ok(f.actions.length>0);
   f.actions[0].run();
  }
  assert.fail('未结算');
 });
}
test('炸金花房主设置补位人数，访客不能修改，头像按座位同步',t=>{
 for(const fill of [0,3,4]){
  const svc=new OnlineRooms('zhajinhua',extra.zhajinhua);
  t.after(()=>svc.close());
  const socket=()=>({readyState:1,send(s){this.state=JSON.parse(s)}});
  const a=socket(),b=socket();
  svc.message(a,{op:'create',name:'甲',face:5});
  const r=a.cabinet;
  svc.message(b,{op:'join',name:'乙',code:r.code,face:999});
  assert.deepEqual(a.state.users.map(u=>u.face),[5,1]);
  svc.message(a,{op:'settings',opts:{fill}});
  assert.throws(()=>svc.message(b,{op:'settings',opts:{fill:fill===4?0:4}}),/房主/);
  assert.equal(r.opts.fill,fill);
  svc.message(a,{op:'start'});
  assert.equal(r.count,fill||2);
  if(!fill){
   const act=label=>svc.message([a,b][r.game.turn],{op:'act',rev:r.rev,index:r.game.frame.actions.findIndex(x=>x.label.startsWith(label))});
   act('跟 ');act('跟 ');
   assert.ok(r.game.frame.actions.some(x=>x.label.startsWith('比 ')));
   act('弃牌');
   assert.equal(a.state.game.board.hands.length,2);
  }
 }
});
