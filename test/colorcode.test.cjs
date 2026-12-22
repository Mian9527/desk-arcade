const {test}=require('node:test');
const assert=require('node:assert/strict');
const spec=require('../release/online-colorcode.cjs');
test('重复色优先计同位，每颗只用一次',()=>{
 assert.deepEqual(spec.score([0,0,1,2],[1,0,0,0]),[1,2]);
 assert.deepEqual(spec.score([1,1,2,2],[1,1,1,1]),[2,0]);
});
test('同屏轮换，共享猜测，胜者记分，下一局换先手',()=>{
 const g=spec.localGame({limit:6,repeat:false},4,[0,1,2,3]);
 const guess=balls=>g.guess(balls,g.state().revision);
 assert.throws(()=>guess([1,1,2,3]));
 guess([3,2,1,0]);
 assert.equal(g.state().player,1);
 guess([0,1,2,3]);
 assert.deepEqual(g.state().points,[0,1,0,0]);
 assert.throws(()=>guess([0,1,2,3]));
 g.again();
 assert.equal(g.state().player,1);
 assert.equal(g.state().history.length,0);
 assert.equal(g.state().solution,undefined);
 assert.throws(()=>spec.localGame({},5));
});
const {OnlineRooms}=require('../release/online-room.cjs');
test('四人公开记录，按座位轮流，跨局计分，满员拒绝，刷新恢复与座位失效',()=>{
 const rooms=new OnlineRooms('colorcode',{...spec,create:(opts,n)=>spec.create(opts,n,n,[3,2,1,0])});
 const socket=()=>({readyState:1,send(s){this.last=JSON.parse(s)}});
 const [a,b,c,d,e]=Array.from({length:5},socket);
 const send=(s,op,data)=>rooms.message(s,{op,...data});
 send(a,'create',{name:'A',opts:{repeat:false}});
 const {code}=a.last;
 for(const [i,s] of [b,c,d].entries())send(s,'join',{code,name:'P'+i});
 assert.throws(()=>send(e,'join',{code,name:'E'}),/已满/);
 assert.throws(()=>send(b,'start'));
 send(a,'start');
 const action=s=>({rev:s.last.rev,data:{revision:s.last.game.revision,balls:[0,1,2,3]}});
 const first=action(a),second=action(b);
 assert.equal(a.last.game.solution,undefined);
 assert.equal(a.last.game.turn,0);
 assert.throws(()=>send(b,'answer',second),/轮到/);
 assert.throws(()=>send(a,'auto',{on:true}));
 send(a,'answer',first);
 for(const s of [a,b,c,d]){
   assert.deepEqual(s.last.game.history,[{balls:[0,1,2,3],exact:0,other:4,player:0}]);
   assert.equal(s.last.game.turn,1);
   assert.equal(s.last.game.acting,s===b);
   assert.equal(s.last.game.solution,undefined);
 }
 assert.throws(()=>send(a,'answer',first));
 assert.throws(()=>send(b,'answer',second));
 assert.throws(()=>send(b,'answer',{...second,rev:b.last.rev}));
 send(b,'answer',action(b));
 send(c,'answer',action(c));
 const ticket=a.last.ticket;
 rooms.logout(a);
 assert.equal(b.last.host,true);
 send(e,'resume',{ticket});
 assert.equal(e.last.game.history.length,3);
 assert.equal(e.last.game.turn,3);
 send(a,'resume',{ticket});
 assert.equal(e.last.type,'gone');
 send(d,'answer',{rev:d.last.rev,data:{revision:d.last.game.revision,balls:[3,2,1,0]}});
 assert.deepEqual(b.last.game.scores,[0,0,0,1]);
 assert.deepEqual(b.last.game.solution,[3,2,1,0]);
 assert.throws(()=>send(b,'again'));
 send(a,'again');
 assert.equal(b.last.game.round,2);
 assert.equal(b.last.game.turn,1);
 assert.deepEqual(b.last.game.scores,[0,0,0,1]);
 assert.equal(b.last.game.solution,undefined);
 assert.equal(b.last.game.history.length,0);
 for(const s of [a,b,c,d])send(s,'leave');
 assert.equal(rooms.rooms.size,0);
 send(e,'resume',{ticket});
 assert.equal(e.last.type,'gone');
});
test('离线暂停抢答，30 秒到期结束，过期座位不能取回',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const rooms=new OnlineRooms('colorcode',spec);
 const socket=()=>({readyState:1,send(s){this.last=JSON.parse(s)}});
 const a=socket(),b=socket();
 rooms.message(a,{op:'create',name:'A'});
 rooms.message(b,{op:'join',name:'B',code:a.last.code});
 rooms.message(a,{op:'start'});
 const ticket=b.last.ticket;
 rooms.logout(b);
 assert.throws(()=>rooms.message(a,{op:'answer',rev:a.last.rev,data:{revision:a.last.game.revision,balls:[1,2,3,4]}}),/重连/);
 t.mock.timers.tick(30001);
 assert.equal(a.last.game.phase,'end');
 rooms.message(b,{op:'resume',ticket});
 assert.equal(b.last.type,'gone');
 rooms.message(a,{op:'leave'});
 assert.equal(rooms.rooms.size,0);
});
test('单人次数耗尽才揭晓，无效组合不扣次数',()=>{
 const g=spec.localGame({limit:6,repeat:true},1,[1,1,1,1]);
 for(const balls of [[0],[-1,0,1,2],[6,0,1,2],[1.5,0,1,2],null])
   assert.throws(()=>g.guess(balls,g.state().revision));
 for(let i=0;i<6;i++){
   assert.equal(g.state().solution,undefined);
   g.guess([0,0,0,0],g.state().revision);
 }
 assert.deepEqual(g.state().solution,[1,1,1,1]);
 assert.deepEqual(g.state().points,[0]);
});
test('联机平局共用六次，四局轮换先手后回到一号位',()=>{
 const game=spec.create({limit:6,repeat:false},4,4,[3,2,1,0]);
 for(let round=0;round<5;round++){
   const f=game.frame();
   assert.equal(f.turn,round%4);
   assert.equal(f.round,round+1);
   assert.equal(f.view().history.length,0);
   if(round===4)break;
   for(let step=0;step<6;step++){
     const frame=game.frame();
     const balls=[0,1,2,3];
     if(frame.view().history[0]?.exact===4)assert.fail('提前结束');
     assert.equal(frame.turn,(round+step)%4);
     frame.answer({revision:frame.view().revision,balls},frame.turn);
     if(game.frame().winner!=null)break;
   }
   assert.ok(game.frame().finish);
   if(!round){
     assert.match(game.frame().finish,/平局/);
     assert.deepEqual(game.frame().scores,[0,0,0,0]);
   }
   game.nextRound();
 }
});
