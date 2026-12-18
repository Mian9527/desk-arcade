'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('../release/public/banner/rules.js');
const {match}=require('./banner-sim.cjs');
const duel=opts=>R.create(['甲','乙'],opts);
function fixture(teams=false){
  const g=teams?R.create(R.colors,{teams:true}):duel();
  g.units=[];g.next=1;g.owner.fill(-1);g.tiles.fill('.');
  for(const i of g.players.keys()){g.tiles[i]='c';g.owner[i]=i}
  return g;
}
function add(g,type,pos,side=0,hp=100,xp=0){
  const u={id:g.next++,type,pos,side,hp,xp,done:false,poison:0};
  g.units.push(u);return u;
}
const move=(g,u,kind,to=u.pos,target=to)=>R.play(g,u.side,{kind,id:u.id,to,target});
const turn=g=>R.play(g,g.turn,{kind:'end'});
const kinds=(g,u,to=u.pos)=>R.actions(g,u,to).map(a=>a.kind);
const fails=(g,attempt,reason)=>{const before=structuredClone(g);assert.throws(attempt,reason);assert.deepEqual(g,before)};
test('开局 · 各模式、战场、先手位置均有效，双人地图旋转对称',()=>{
 for(const map of R.maps.keys())for(const n of [2,3,4])for(let first=0;first<n;first++){
  const g=R.create(R.colors.slice(0,n),{map,first,gold:800});
  assert.equal(g.turn,first);
  assert.equal(g.w*g.h,g.tiles.length);assert.equal(g.owner.length,g.tiles.length);
  assert.equal(new Set(g.units.map(u=>u.pos)).size,g.units.length);
  for(const u of g.units){assert.equal(g.tiles[u.pos],'.');assert.ok(R.paths(g,u).size>2)}
  assert.ok(g.tiles.every(k=>R.terrain[k]));
  if(n===2)assert.deepEqual(g.tiles,g.tiles.slice().reverse());
  for(const s of g.players.keys()){
   const m=R.estates(g,s);assert.equal(m.income,95);assert.equal(m.castles.length,1);
   assert.equal(g.players[s].gold,800);assert.equal(g.units.filter(u=>u.side===s&&u.type==='marshal').length,1);
  }
 }
});
test('行军 · 地形加权、不可穿敌、友军可借道不可叠放、飞行越障',()=>{
 const g=fixture(),a=add(g,'guard',40);
 g.tiles[41]='m';
 assert.deepEqual(R.paths(g,a).get(42),[40,41,42]);
 assert.ok(!R.paths(g,a).has(43));
 const ally=add(g,'bow',41);assert.ok(!R.paths(g,a).has(41));assert.ok(R.paths(g,a).has(42));
 ally.side=1;assert.ok(!R.paths(g,a).has(43));assert.equal(R.paths(g,a).get(42).length,5);
 a.type='drake';assert.equal(R.paths(g,a).get(43).length,4);assert.ok(!R.paths(g,a).has(41));
 assert.equal(R.cost(g,a,41),1);assert.equal(R.defense(g,a,41),R.types.drake.def);
 assert.equal(R.at(g,-1,1),-1);assert.ok(!R.neighbors(g,13).includes(12));
});
test('指令 · 越权、非法招募、重复行动和伪造目标不会改变棋盘',()=>{
 const g=duel(),a=g.units[0];
 fails(g,()=>R.play(g,1,{kind:'end'}),/轮到/);
 fails(g,()=>move(g,a,'take',54),/目标/);
 fails(g,()=>move(g,a,'wait',999),/无法到达/);
 fails(g,()=>move(g,a,'attack',54,54),/目标/);
 for(const type of ['toString','__proto__','shade','marshal','drake',{},null]){
  fails(g,()=>R.play(g,0,{kind:'hire',type,to:53}),/招募|统帅|金币|兵种/);
 }
 fails(g,()=>R.play(g,0,{kind:'hire',type:'guard',to:63}),/己方城堡/);
 move(g,a,'wait',59);assert.equal(a.pos,59);
 fails(g,()=>move(g,a,'wait'),/未行动/);
 fails(g,()=>R.play(g,0,{kind:'wait',id:g.units.at(-1).id,to:64,target:64}),/己方/);
});
test('补给 · 占领、招募、第二轮结算和回复使用各自阵营的领地',()=>{
 const g=duel(),foot=R.unitAt(g,41);
 move(g,foot,'take',30);foot.hp=47;
 assert.equal(g.players[0].captures,1);assert.equal(R.estates(g,0).income,130);
 const recruit=R.play(g,0,{kind:'hire',type:'rider',to:53});
 assert.equal(g.players[0].gold,230);assert.equal(g.players[0].spent,270);
 assert.equal(R.unitAt(g,53).id,recruit.id);assert.equal(R.unitAt(g,53).done,false);
 assert.match(R.canHire(g,0,53,'guard'),/移开/);move(g,R.unitAt(g,53),'wait',55);
 turn(g);assert.equal(g.players[1].gold,500);assert.equal(foot.hp,47);turn(g);
 assert.equal(g.round,2);assert.equal(g.players[0].gold,360);assert.equal(foot.hp,67);assert.equal(foot.done,false);
});
test('作战 · 预报精确匹配交战和反击，回击取受击后的兵力',()=>{
 const g=fixture(),a=add(g,'marshal',40),b=add(g,'marshal',43,1);
 const f=R.forecast(g,a,42,b);assert.deepEqual(f,{hit:43,back:25,poison:false});
 const e=move(g,a,'attack',42,43);
 assert.equal(e.hit,f.hit);assert.equal(e.back,f.back);assert.equal(a.hp,75);assert.equal(b.hp,57);
 assert.equal(e.victim.hp,100);assert.equal(e.before.pos,40);assert.equal(a.xp,1);assert.equal(b.xp,1);
 turn(g);move(g,b,'attack',43,42);assert.equal(R.rank(a),2);assert.equal(R.rank(b),2);
 assert.equal(R.rank({xp:100}),5);
});
test('克制 · 弓箭远射无反击、冲锋、破甲与水域攻防',()=>{
 const g=fixture(),a=add(g,'bow',40),b=add(g,'drake',42,1);
 assert.equal(R.forecast(g,a,a.pos,b).back,0);assert.equal(R.power(g,a,a.pos,b),70);
 a.type='rider';assert.equal(R.power(g,a,43,b,true),63);assert.equal(R.power(g,a,41,b,true),48);
 b.type='guard';assert.equal(R.power(g,b,b.pos,a),61);
 a.type='seer';b.type='stone';assert.equal(R.power(g,a,a.pos,b),59);
 a.type='tide';g.tiles[a.pos]='~';assert.equal(R.power(g,a),58);assert.equal(R.defense(g,a),26);assert.equal(R.cost(g,a,a.pos),1);
 b.type='guard';g.tiles[b.pos]='m';assert.equal(R.defense(g,b),26);
});
test('寒毒 · 攻防削弱到下次行动结束，石傀儡免疫',()=>{
 const g=fixture(),a=add(g,'wolf',40),b=add(g,'guard',41,1);
 move(g,a,'attack',40,41);assert.equal(b.poison,1);
 turn(g);assert.equal(R.power(g,b),33);assert.equal(R.defense(g,b),1);
 move(g,b,'wait');assert.equal(b.poison,0);
 b.type='stone';assert.equal(R.forecast(g,a,40,b).poison,false);
});
test('同盟 · 无法互相攻击或夺取据点，可借道、治疗与鼓舞，不叠加光环',()=>{
 const g=fixture(true),healer=add(g,'sun',31),friend=add(g,'guard',32,2,79);
 add(g,'sun',33);g.tiles[30]='v';g.owner[30]=2;
 assert.ok(!kinds(g,healer).includes('attack'));assert.ok(!kinds(g,add(g,'guard',45),30).includes('take'));
 assert.equal(R.boost(g,friend,32),10);assert.equal(R.boost(g,friend,65),0);
 assert.equal(move(g,healer,'heal',31,32).amount,21);assert.equal(friend.hp,100);
 R.play(g,1,{kind:'resign'});assert.equal(g.phase,'play');
 R.play(g,3,{kind:'resign'});assert.equal(g.phase,'end');assert.equal(g.winner,0);
});

test('攻城 · 投石机须驻停，不能近射，废墟要重建才有税收',()=>{
 const g=fixture(),siege=add(g,'siege',40),b=add(g,'guard',41,1),foot=add(g,'guard',56);
 g.tiles[43]='v';g.owner[43]=1;
 assert.deepEqual(kinds(g,siege,39),['wait']);
 assert.deepEqual(kinds(g,siege),['wait','raze']);assert.equal(R.forecast(g,b,41,siege).back,0);
 move(g,siege,'raze',40,43);assert.equal(g.tiles[43],'x');assert.equal(R.estates(g,1).income,60);
 move(g,foot,'repair',43);assert.equal(g.tiles[43],'v');assert.equal(g.owner[43],0);
 assert.equal(R.estates(g,0).income,95);
});
test('阵亡 · 击杀双倍经验，墓碑可复生一次，骸卫阵亡不再留墓碑',()=>{
 const g=fixture(),a=add(g,'guard',40),b=add(g,'guard',41,1,10),mage=add(g,'seer',42);
 const ev=move(g,a,'attack',40,b.pos);
 assert.equal(ev.back,0);assert.equal(a.xp,2);assert.equal(g.graves.length,1);assert.equal(g.players[0].kills,1);
 move(g,mage,'raise',42,41);assert.equal(g.graves.length,0);
 const minion=R.unitAt(g,41);assert.equal(minion.type,'shade');assert.equal(minion.done,true);
 minion.hp=1;turn(g);move(g,add(g,'bow',43,1),'attack',43,41);
 assert.equal(g.graves.length,0);assert.equal(R.unitAt(g,41),undefined);
});
test('墓碑 · 存续一个完整轮次，召唤不能挤占统帅复活名额',()=>{
 const g=fixture(),mage=add(g,'seer',40);
 add(g,'guard',41,1,3);move(g,add(g,'guard',42),'attack',42,41);
 turn(g);turn(g);assert.ok(kinds(g,mage).includes('raise'));
 while(g.units.length<R.MAX-1)add(g,'guard',60+g.units.length);
 assert.ok(!kinds(g,mage).includes('raise'));assert.equal(R.canHire(g,0,0,'guard'),'军队已满');
 assert.equal(R.canHire(g,0,0,'marshal'),'');
 R.play(g,0,{kind:'hire',to:0,type:'marshal'});assert.equal(g.units.length,R.MAX);
 assert.ok(!kinds(g,mage).includes('raise'));turn(g);assert.equal(g.graves.length,0);
});
test('复活 · 阵亡后有城仍存活，复活消耗金币并延续经验',()=>{
 const g=fixture(),a=add(g,'guard',40);
 add(g,'marshal',41,1,2,6);move(g,a,'attack',40,41);
 assert.equal(g.phase,'play');assert.equal(g.players[1].valor,6);turn(g);
 R.play(g,1,{kind:'hire',type:'marshal',to:1});
 assert.equal(g.players[1].gold,240);assert.equal(R.rank(R.unitAt(g,1)),4);
});
test('夺城 · 卫剑士不能夺城，统帅仍在时可以反攻，失去两者才会战败',()=>{
 const g=fixture(),captain=add(g,'marshal',14),enemy=add(g,'marshal',28,1,3),a=add(g,'guard',15);
 assert.ok(!kinds(g,a,1).includes('take'));move(g,captain,'take',1);
 assert.equal(g.phase,'play');assert.equal(g.owner[1],0);
 move(g,a,'attack',15,enemy.pos);assert.equal(g.winner,0);assert.equal(g.phase,'end');
 fails(g,()=>turn(g),/结束/);
});
test('反击击杀 · 在新位置留下墓碑，丧失最后一军时跳过已淘汰方',()=>{
 const g=fixture(true),a=add(g,'marshal',32,0,1),v=add(g,'stone',34,1);
 g.owner[0]=1;R.play(g,1,{kind:'resign'});assert.equal(g.turn,0);
 add(g,'stone',v.pos,3);move(g,a,'attack',33,34);
 assert.ok(g.players[0].out);assert.equal(g.turn,2);assert.equal(g.graves[0].pos,33);assert.equal(g.players[3].kills,1);
});
test('电脑对战 · 4 张地图 × 4 种模式在 80 轮内通过正常指令决胜',()=>{
 for(const map of R.maps.keys())for(const [n,team] of [[2,false],[3,false],[4,false],[4,true]]){
   const r=match(map,n,team,713);
   assert.ok(Number.isInteger(r.winner)&&r.winner>=0&&r.winner<(team?2:n));
   assert.ok(r.counts.attack&&r.counts.hire&&r.counts.take);
 }
});

const {BannerRooms}=require('../release/banner-room.cjs');
function timedRoom(t){
 t.mock.timers.enable({apis:['setTimeout','Date'],now:1000});
 const rooms=new BannerRooms();t.after(()=>rooms.close());
 const peer=()=>({readyState:1,events:[],send(data){this.events.push(JSON.parse(data))}});
 const a=peer(),b=peer();
 rooms.message(a,{op:'create',name:'甲',seconds:90});
 const room=a.banner;
 rooms.message(b,{op:'join',name:'乙',code:room.code});
 rooms.message(a,{op:'start'});
 const order=(ws,cmd)=>rooms.message(ws,{op:'cmd',cmd,rev:room.rev});
 return {a,b,rooms,room,order,tick:ms=>t.mock.timers.tick(ms),peer};
}
test('计时 · 重连和聊天不重置时限，连续两次超时托管，玩家可以接回',t=>{
 const {a,b,room,rooms,order,tick,peer}=timedRoom(t);
 const first=room.game.turn,vacant=[a,b][first],other=[a,b][1-first];
 const ticket=vacant.events.at(-1).ticket;
 tick(30000);rooms.logout(vacant);tick(9000);
 const fresh=peer();rooms.message(fresh,{op:'resume',ticket});
 assert.equal(fresh.events.at(-1).remaining,51000);
 rooms.message(fresh,{op:'chat',text:'已回座'});tick(51000);
 assert.equal(room.game.turn,1-first);
 order(other,{kind:'end'});tick(90000);
 assert.ok(room.users[first].auto);order(other,{kind:'end'});
 assert.equal(room.game.turn,first);const rev=room.rev;
 tick(780);assert.ok(room.rev>rev);
 rooms.message(fresh,{op:'back'});assert.ok(!room.users[first].auto);
 const saved=room.rev;tick(3000);assert.equal(room.rev,saved);
});
test('离线 · 30 秒内保留席位，过期后电脑接手，最后一人离场回收房间',t=>{
 const {a,b,room,rooms,tick,peer}=timedRoom(t);
 const first=room.game.turn,old=[a,b][first],other=[a,b][1-first];
 const ticket=old.events.at(-1).ticket,rev=room.rev;
 rooms.logout(old);tick(29999);assert.equal(room.users.length,2);
 tick(1);assert.equal(room.users.length,1);assert.ok(other.events.at(-1).host);
 tick(780);assert.ok(room.rev>rev);
 const late=peer();rooms.message(late,{op:'resume',ticket});assert.equal(late.events.at(-1).type,'gone');
 rooms.message(other,{op:'leave'});assert.equal(rooms.rooms.size,0);
});
test('房间聊天 · 仅本房可收，字数、格式与发送频率受限',t=>{
 const {a,b,rooms,peer,tick}=timedRoom(t),c=peer();
 rooms.message(c,{op:'create',name:'甲'});
 const send=text=>rooms.message(a,{op:'chat',text});
 send(' \u200b\n');assert.equal(b.events.at(-1).type,'room');
 assert.throws(()=>send('字'.repeat(121)),/120/);
 for(let i=0;i<5;i++)send('到\n达');
 assert.equal(b.events.at(-1).text,'到 达');assert.throws(()=>send('第六条'),/太快/);
 tick(5000);send('成功');assert.equal(b.events.at(-1).text,'成功');
 assert.equal(c.events.length,1);assert.equal(c.events[0].type,'room');
});
