const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../release/public/pawpark/engine.js');
const Log=require('../release/public/match-steps.js');
const fs=require('node:fs');
for(const n of [1,2])test('本地清空后逐步还原 '+n+' 人，拒绝断步',t=>{
 const dir=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'paw-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 let s=P.start(n),expected=[];
 const save=Log.writer('pawpark',s.mode,row=>fs.appendFileSync(dir+'/steps',JSON.stringify(row)+'\n'));
 save({type:'start'},s);
 while(!s.finish){ assert.ok(s.step<3000);
   const seat=s.turn,input=P.bot(s);P.move(s,input);
   save({type:seat?'bot':'answer',seat,input},s,s.finish);
   expected.push(JSON.stringify(s));
 }
 assert.notEqual(s.id,P.start(n).id);s=null;
 const rows=fs.readFileSync(dir+'/steps','utf8').trim().split('\n').map(x=>JSON.parse(x));
 assert.deepEqual(Log.restore(rows).frames.slice(1).map(r=>JSON.stringify(r.state)),expected);
 rows.splice(2,1);assert.throws(()=>Log.restore(rows));
});
test('对局管理持久化四座视角，断线换座连接，封局前不可读取，重开独立',t=>{
 const fs=require('node:fs'),dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'pawpark-'));
 const file=dir+'/history.sqlite';
 const {openJournal}=require('../release/journal.cjs');
 const {OnlineRooms}=require('../release/online-room.cjs');
 let journal=openJournal(file,'pawpark-test');
 const service=new OnlineRooms('pawpark',require('../release/online-pawpark.cjs'));
 service.onActivity=()=>journal.scan('pawpark',service);
 t.after(()=>{service.close();journal.close();fs.rmSync(dir,{recursive:true,force:true})});
 function socket(){
   const ws={service:'pawpark',readyState:1,bufferedAmount:0,send(raw){this.last=JSON.parse(raw)}};
   journal.observe(ws,service);return ws;
 }
 const seats=Array.from({length:4},socket);
 function op(i,op,extra={}){const ws=seats[i];service.message(ws,{op,rev:ws.last?.rev,...extra})}
 op(0,'create',{name:'甲'});
 for(const i of [1,2,3])op(i,'join',{name:String(i),code:seats[0].last.code});
 assert.throws(()=>service.message(socket(),{op:'join',name:'第五',code:seats[0].last.code}),/已满/);
 op(0,'start');
 const list=()=>journal.history(new URLSearchParams('game=pawpark')).rows;
 const id=list()[0].id,view=()=>seats[0].last.game.park;
 const old=seats[1],ticket=old.last.ticket;
 service.logout(old);seats[1]=socket();op(1,'resume',{ticket});
 assert.equal(old.cabinet,null);
 assert.throws(()=>op((view().turn+1)%4,'answer',{data:'walk'}));
 assert.throws(()=>op(view().turn,'answer',{rev:-1,data:'walk'}));
 assert.throws(()=>op(view().turn,'answer',{data:'score'}));
 assert.equal(journal.replay({id}),null);
 const expected=[],match=view().id;
 while(!view().finish){ assert.ok(view().step<3000);
   const v=view();assert.equal(v.deck,undefined);assert.equal(v.stacks,undefined);
   op(v.turn,'answer',{data:P.bot(v)});
   expected.push(JSON.stringify(view()));
 }
 op(0,'again');assert.notEqual(view().id,match);
 op(0,'leave');service.close();seats.length=0;journal.close();
 journal=openJournal(file,'pawpark-test');
 const film=journal.replay({id});
 assert.deepEqual(film.seats,[0,1,2,3]);
 assert.ok(film.complete);
 assert.equal(journal.history(new URLSearchParams({id})).events[0].event,'result');
 const rows=require('../release/match-read.cjs').readMatch(file,id).frames;
 assert.ok(rows.some(r=>r.action.type==='disconnect')&&rows.some(r=>r.action.type==='resume'));
 assert.equal(rows[0].state.answer.deck.length,32);
 assert.doesNotMatch(JSON.stringify(rows),/ticket|password/);
 for(let i=0;i<4;i++)assert.deepEqual(rows.filter(r=>r.action.type==='answer').map(r=>JSON.stringify(r.state.views[i].park)),expected);
});
test('房主交接、原连接失效、超时和空房回收',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const {OnlineRooms}=require('../release/online-room.cjs');
 const rooms=new OnlineRooms('pawpark',require('../release/online-games.cjs').pawpark);
 t.after(()=>rooms.close());
 const socket=()=>({readyState:1,bufferedAmount:0,send(raw){this.last=JSON.parse(raw)}});
 const a=socket(),b=socket(),c=socket(),d=socket();
 rooms.message(a,{op:'create',name:'甲'});
 const code=a.last.code;
 assert.throws(()=>rooms.message(a,{op:'start'}));
 assert.throws(()=>rooms.message(d,{op:'join',code:'abcd',name:'丁'}));
 rooms.message(b,{op:'join',name:'乙',code});
 assert.throws(()=>rooms.message(b,{op:'start'}));
 const ticket=a.last.ticket;
 rooms.message(c,{op:'resume',ticket});assert.equal(a.cabinet,null);
 rooms.logout(c);t.mock.timers.tick(30001);
 rooms.message(d,{op:'resume',ticket});assert.equal(d.last.type,'gone');
 assert.ok(b.last.host);
 rooms.message(b,{op:'leave'});assert.ok(!rooms.rooms.has(code));
});
test('大厅和资源登记',()=>{
 assert.ok(fs.statSync('release/public/art/pawpark-thumb.webp').size<64000);
 assert.match(fs.readFileSync('release/public/index.html','utf8'),/href="pawpark\/" aria-label="汪汪骰乐园"/);
 assert.match(fs.readFileSync('README.md','utf8'),/docs\/games\/pawpark.md/);
});
test('起始六牌、独立后院、最高点先手、轮选翻面',()=>{
 const s=P.start(4,'online');
 assert.equal(s.tiles.length,6);assert.equal(s.deck.length,32);
 assert.equal(new Set(s.players.flatMap(p=>p.dogs.map(d=>d.id))).size,8);
 assert.ok(s.players.every(p=>p.treats===1&&p.yard.length===1));
 assert.throws(()=>P.start(5));
 const i=s.turn;P.move(s,'beg');assert.equal(s.turn,(i+1)%4);
 assert.throws(()=>P.move(s,'beg'));assert.equal(s.tiles[5].up,false);
});
test('散步整批重掷，任意同点位可放，分配后不能重掷，后院跨回合',()=>{
 const s=P.start(2),p=s.players[s.turn];p.yard=[1];p.treats=2;
 const x=P.cards[p.dogs[0].id].rules[1];
 P.move(s,'walk',()=>1);P.move(s,'retry',()=>x);
 assert.deepEqual(s.dice,[x,x]);P.move(s,'place:0:1:0');
 assert.throws(()=>P.move(s,'retry'));P.move(s,'yard:0');P.move(s,'stop');
 assert.deepEqual(p.yard,[1,x]);assert.equal(p.treats,1);
});
test('爆掉清除全部未计分进度，不能抢先计分',()=>{
 const s=P.start(2),p=s.players[s.turn];p.yard=[7-1,1];
 for(const d of p.dogs)d.a=P.cards[d.id].rules.slice();
 const x=p.dogs[0].a[0];p.dogs[0].a[0]=0;
 P.move(s,'walk',()=>x);P.move(s,'place:0:0:0');assert.equal(p.score,0);
 P.move(s,'yard:0');assert.ok(s.event.bust);assert.equal(p.score,0);
 assert.deepEqual(p.yard,[]);assert.ok(p.dogs.every(d=>!d.a.some(Boolean)));
});
test('叼回只能取同点全部，不能取后重掷',()=>{
 const s=P.start(2),a=[2,1,2,4,3,3,6,6];
 P.move(s,'fetch',()=>a.shift());
 assert.equal(s.dice.length,8);assert.throws(()=>P.move(s,'yard:0'));
 P.move(s,'keep:2');assert.deepEqual(s.dice,[2,2]);
 assert.throws(()=>P.move(s,'retry'));
});
test('最后一牌奖励叠加，全部翻开，打滚重掷原后院',()=>{
 const s=P.start(2);s.tiles.forEach((t,i)=>t.up=i===1||i===5);
 P.move(s,'beg');assert.ok(s.tiles.every(t=>t.up));assert.equal(s.tiles[1].treats,1);
 P.move(s,'walk',()=>1);assert.equal(s.players[s.turn].treats,2);
 const z=P.start(2),p=z.players[z.turn];p.yard=[2,1,3];
 P.move(z,'over',()=>1);assert.deepEqual(p.yard,[]);assert.deepEqual(z.dice,[1,1,1]);
 for(let i=0;i<3;i++)P.move(z,'yard:0');
 P.move(z,'more',()=>1);P.move(z,'yard:0');assert.notEqual(z.players[z.turn],p);
});
test('主动计分所有填满狗，保留后院和未完成进度；第六只立即获胜',()=>{
 const s=P.start(2),p=s.players[s.turn],yard=p.yard.slice();
 const fill=d=>d.a=P.cards[d.id].rules.slice();
 fill(p.dogs[0]);p.dogs[1].a[0]=P.cards[p.dogs[1].id].rules[0];
 P.move(s,'score');assert.equal(p.score,1);assert.equal(p.dogs.length,2);
 assert.deepEqual(p.yard,yard);assert.ok(p.dogs[0].a[0]);assert.ok(s.tiles.every(t=>t.up));
 P.move(s,'beg');p.won=s.deck.slice(10,14);p.score=4;p.dogs.forEach(fill);
 P.move(s,'score');assert.equal(s.winner,s.turn);assert.equal(p.score,6);
 assert.deepEqual(P.options(s),[]);
});
test('自动计分必须等整批分完，补牌后仍能继续奔跑',()=>{
 const s=P.start(2),p=s.players[s.turn];p.yard=[];
 p.dogs.forEach(d=>d.a=P.cards[d.id].rules.slice());
 const x=p.dogs[0].a[0];p.dogs[0].a[0]=0;
 const a=[x,1,1];P.move(s,'run',()=>a.shift());P.move(s,'place:0:0:0');
 P.move(s,'yard:0');assert.equal(p.score,0);P.move(s,'yard:0');
 assert.equal(p.score,2);assert.equal(p.dogs.length,2);
 for(let i=0;i<2;i++){P.move(s,'more',()=>1);P.move(s,'yard:0')}
 P.move(s,'stop');assert.equal(p.yard.length,4);
});
test('嚎叫先补狗并遵守六只上限，单人 d0g 命中正反面及零食计分',()=>{
 const s=P.start(1),[p,r]=s.players;p.yard=[];
 P.move(s,'howl',()=>1);assert.equal(p.dogs.length,3);P.move(s,'yard:0');
 P.move(s,'d0g',()=>1);assert.equal(r.score,1);
 s.tiles[1].treats=1;P.move(s,'beg');P.move(s,'d0g',()=>2);
 assert.equal(r.score,2);assert.equal(r.treats,0);
 const z=P.start(2),v=z.players[z.turn];v.won=z.deck.slice(10,14);v.score=4;
 P.move(z,'howl');assert.equal(v.dogs.length,2);assert.equal(z.dice.length,1);
});
test('规则书六组推荐组合与自由跑，耗尽时翻面移底',()=>{
 assert.equal(P.tricks.length,22);
 for(const [set] of P.sets){
   const s=P.start(2,'bot',1,set);
   assert.equal(s.tiles.length,6);assert.equal(s.tiles[0].key,'howl');assert.equal(s.tiles[3].key,'over');
 }
 const s=P.start(2,'bot',1,'all'),used=s.tiles[1].key;
 s.tiles.forEach((t,i)=>t.up=i===0||i===5);s.tiles[5].key='beg';
 P.move(s,'beg');assert.notEqual(s.tiles[1].key,used);assert.equal(s.tiles[0].key,'howl');
});
test('每个行动牌都能按步骤走到回合结束，骰子和零食不超库存',()=>{
 for(const [key] of P.tricks){
   const s=P.start(2),seat=s.turn;s.tiles[0].key=key;
   P.move(s,key);
   while(s.turn===seat){
     assert.ok(s.step<80,key);
     P.move(s,P.bot(s));
     assert.ok(P.supply(s)>=0&&P.food(s)>=0,key);
   }
 }
});
test('六个推荐组合、随机和自由跑均能四人打到六只，途中牌数、骰池、零食守恒',()=>{
 for(const [set] of P.sets){
   const s=P.start(4,'bot',1,set);
   while(!s.finish){
     assert.ok(s.step<4000,set);
     assert.ok(P.supply(s)>=0&&P.food(s)>=0);
     assert.equal(s.players.reduce((n,p)=>n+p.dogs.length+p.won.length,0),s.cursor);
     assert.ok(s.players.every(p=>p.won.length+p.dogs.length<=6&&P.total(p)<=7));
     assert.equal(new Set(s.tiles.map(t=>t.key)).size,6);
     P.move(s,P.bot(s));
   }
   assert.equal(s.players[s.winner].score,6);
 }
});
test('守卫先报数，追踪部分重掷，搜寻只接受合计 8',()=>{
 const s=P.start(2,'bot',1,'park');P.move(s,'guard');
 let a=[2,3,4,5];P.move(s,'limit:3',()=>a.shift());P.move(s,'filter');
 assert.deepEqual(s.dice,[2,3]);assert.throws(()=>P.move(s,'retry'));
 const t=P.start(2,'bot',1,'club');P.move(t,'track',()=>3);
 P.move(t,'partial:5',()=>1);assert.deepEqual(t.dice,[1,3,1]);
 const u=P.start(2,'bot',1,'club');P.move(u,'search',()=>4);
 assert.throws(()=>P.move(u,'group:7'));P.move(u,'group:3');assert.deepEqual(u.dice,[4,4]);
});
test('回合开始无公共骰时所有玩家爆掉，已计分保留',()=>{
 const s=P.start(4);for(const p of s.players){
   p.yard=[1,1,1,1,1,1,1];p.dogs=[{id:5,a:[1,4,5]}];
   p.won=[0];p.score=1;
 }
 assert.equal(P.supply(s),0);P.move(s,'beg');assert.equal(P.supply(s),40);
 assert.ok(s.players.every(p=>p.score===1&&p.yard.length===0&&!p.dogs[0].a.some(Boolean)));
});
test('查看任意座位进度只读，只有行动者显示手中骰，隐藏后续牌序',()=>{
 const s=P.start(4,'online'),seat=s.turn;
 P.move(s,'walk',()=>3);
 const snapshot=JSON.stringify(s),v=P.progress(s,seat);
 assert.deepEqual(v.dice,[3,3]);assert.equal(v.dogs.length,2);
 assert.deepEqual(P.progress(s,(seat+1)%4).dice,[]);
 assert.equal(v.deck,undefined);assert.equal(v.stacks,undefined);
 v.dogs[0].a[0]=6;v.yard.push(4);v.won.push(0);v.dice.pop();
 assert.equal(JSON.stringify(s),snapshot);
 const solo=P.start(1);assert.equal(P.progress(solo,1).robot,true);
 P.move(solo,'beg');P.move(solo,'d0g',()=>6);
 assert.equal(P.progress(solo,1).won.length,1);
});

test('终局直接按获胜方计分顺序展示六张完整原画，不叠加骰位',()=>{
 const field={dataset:{},querySelector:()=>null},window={};
 require('node:vm').runInNewContext(fs.readFileSync(require.resolve('../release/public/pawpark/game.js'),'utf8'),
   {PawPark:P,window,document:{getElementById:id=>id==='home'?null:field}});
 for(const n of [1,2,4]){
   const s=P.start(n);
   while(!s.finish){assert.ok(s.step<3000);P.move(s,P.bot(s))}
   window.ArcadeRender({g:{park:s,finish:s.finish},can:false,room:{me:0,users:[]}});
   const names=[...field.innerHTML.matchAll(/role="img" aria-label="([^"]+)"/g)].map(m=>m[1]);
   assert.equal(names.length,6);
   assert.deepEqual(names,s.players[s.winner].won.map(id=>P.cards[id].name));
   assert.doesNotMatch(field.innerHTML,/class="spot |data-action="motion"/);
 }
});
