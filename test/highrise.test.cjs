const test=require('node:test'), assert=require('node:assert/strict')
const H=require('../release/public/highrise/engine.js')
test('24 次吊装，独立开局',()=>{
 const s=H.start(3)
 assert.equal(s.deck.length,24)
 assert.deepEqual(s.scores,[0,0,0])
 assert.notEqual(s.id,H.start(3).id)
})
test('偏载越过下层支点，责任人扣分，其他人保留收益',()=>{
 const s=H.start(2);s.deck.fill(0);s.wind.fill(0)
 assert.throws(()=>H.place(s,{x:9,r:0}))
 H.place(s,{x:0,r:0})
 assert.equal(s.scores[0],10)
 H.place(s,{x:5,r:0})
 assert.deepEqual(s.scores,[10,-15])
 assert.equal(s.tower.length,0)
})
test('单人 24 次达标，结算锁定，电脑能走完多人局',()=>{
 for(const n of [1,2,3,4]){
  const s=H.start(n);if(n===1){s.deck.fill(0);s.wind.fill(0)}
  for(let i=0;i<24;i++) H.place(s,n===1?{x:i%2?-2:2,r:0}:H.bot(s))
  assert.ok(s.finish)
  if(n===1) assert.equal(s.winner,0)
  assert.throws(()=>H.place(s,{x:0,r:0}))
 }
})
const fs=require('node:fs'), Log=require('../release/public/match-steps.js')
for(const n of [1,3])test('落盘后逐步还原 '+n+' 人，断步拒绝',t=>{
 const dir=fs.mkdtempSync(require('node:os').tmpdir()+'/rise-')
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const expected=[]
 {
  const s=H.start(n)
  const write=Log.writer('highrise',n===1?'solo':'bot',row=>fs.appendFileSync(dir+'/game',JSON.stringify(row)+'\n'),s.id)
  for(;;){
   expected.push(JSON.stringify(s))
   H.record(s,write)
   if(s.finish)break
   H.place(s,H.bot(s))
  }
 }
 const rows=fs.readFileSync(dir+'/game','utf8').trim().split('\n').map(JSON.parse)
 const film=Log.restore(rows)
 assert.ok(film.complete)
 assert.deepEqual(film.frames.map(f=>JSON.stringify(f.state.site)),expected)
 rows.splice(4,1);assert.throws(()=>Log.restore(rows))
})
test('对局管理持久化四座视角，断线换座连接，封局前不可读取，重开独立',t=>{
 const fs=require('node:fs'),dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'highrise-'));
 const file=dir+'/history.sqlite';
 const {openJournal}=require('../release/journal.cjs');
 const {OnlineRooms}=require('../release/online-room.cjs');
 let journal=openJournal(file,'highrise-test');
 const service=new OnlineRooms('highrise',require('../release/online-highrise.cjs'));
 service.onActivity=()=>journal.scan('highrise',service);
 t.after(()=>{service.close();journal.close();fs.rmSync(dir,{recursive:true,force:true})});
 function socket(){
   const ws={service:'highrise',readyState:1,bufferedAmount:0,send(raw){this.last=JSON.parse(raw)}};
   journal.observe(ws,service);return ws;
 }
 const seats=Array.from({length:4},socket);
 function op(i,op,extra={}){const ws=seats[i];service.message(ws,{op,rev:ws.last?.rev,...extra})}
 op(0,'create',{name:'甲'});
 for(const i of [1,2,3])op(i,'join',{name:String(i),code:seats[0].last.code});
 assert.throws(()=>service.message(socket(),{op:'join',name:'第五',code:seats[0].last.code}),/已满/);
 op(0,'start');
 const list=()=>journal.history(new URLSearchParams('game=highrise')).rows;
 const id=list()[0].id,view=()=>seats[0].last.game.site;
 const old=seats[1],ticket=old.last.ticket;
 service.logout(old);seats[1]=socket();op(1,'resume',{ticket});
 assert.equal(old.cabinet,null);
 assert.throws(()=>op((view().turn+1)%4,'answer',{data:'walk'}));
 assert.throws(()=>op(view().turn,'answer',{rev:-1,data:'walk'}));
 assert.throws(()=>op(view().turn,'answer',{data:'score'}));
 assert.equal(journal.replay({id}),null);
 const expected=[],match=view().id;
 while(!view().finish){ assert.ok(view().step<24);
   const v=view();assert.equal(v.deck,undefined);assert.equal(v.wind,undefined);
   op(v.turn,'answer',{data:{x:0,r:1}});
   expected.push(JSON.stringify(view()));
 }
 op(0,'again');assert.notEqual(view().id,match);
 op(0,'leave');service.close();seats.length=0;journal.close();
 journal=openJournal(file,'highrise-test');
 const film=journal.replay({id});
 assert.deepEqual(film.seats,[0,1,2,3]);
 assert.ok(film.complete);
 assert.equal(journal.history(new URLSearchParams({id})).events[0].event,'result');
 const rows=require('../release/match-read.cjs').readMatch(file,id).frames;
 assert.ok(rows.some(r=>r.action.type==='disconnect')&&rows.some(r=>r.action.type==='resume'));
 assert.equal(rows[0].state.answer.deck.length,24);assert.equal(rows[0].state.answer.wind.length,24);
 assert.doesNotMatch(JSON.stringify(rows),/ticket|password/);
 for(let i=0;i<4;i++)assert.deepEqual(rows.filter(r=>r.action.type==='answer').map(r=>JSON.stringify(r.state.views[i].site)),expected);
});
test('房主交接、原连接失效、超时和空房回收',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const {OnlineRooms}=require('../release/online-room.cjs');
 const rooms=new OnlineRooms('highrise',require('../release/online-games.cjs').highrise);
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
test('大厅与游戏封面、入口和玩法索引',()=>{
 assert.ok(fs.statSync('release/public/art/highrise-thumb.webp').size<64000)
 for(const [p,label] of [['release/public/index.html','href="highrise/"'],['release/public/highrise/index.html','highrise-cover.webp'],['README.md','docs/games/highrise.md'],['docs/games/highrise.md','320']])
  assert.ok(fs.readFileSync(p,'utf8').includes(label),p)
})
test('强右风把竖广告牌吹离地基，向左补偿可以落稳',()=>{
 const s=H.start(1);s.deck.fill(4);s.wind=[3]
 const upright=H.check(s,{x:0,r:1})
 assert.equal(upright.block.x,6)
 assert.equal(upright.points,-15)
 assert.equal(H.check(s,{x:-6,r:1}).points,13)
 assert.equal(H.check(s,{x:0,r:0}).block.x,1.5)
})
test('窄顶能封住下家的普通走法，反转泳池配重能救楼',()=>{
 for(const r of [0,1]){
  const s=H.start(2);s.deck=[0,1];s.wind=[0,0]
  H.place(s,{x:0,r})
  assert.equal(H.check(s,{x:1,r:0}).points,r?-15:12)
  assert.equal(H.check(s,{x:1,r:2}).points,12)
 }
})
test('接缝本身能托住新模块，但下面的合重心恰好压线时整楼倒塌',()=>{
 const s=H.start(3);s.deck.fill(0);s.wind.fill(0)
 H.place(s,{x:0,r:0})
 H.place(s,{x:3,r:0})
 H.place(s,{x:2,r:0})
 assert.equal(s.last.weak.floor,2)
 assert.deepEqual(s.scores,[10,16,-15])
})
test('版本不兼容的本机施工记录不能冒充新版',()=>{
 const rows=[],s=H.start(1)
 H.record(s,Log.writer('highrise','solo',row=>rows.push(row)))
 rows[0].state.site.rules=99
 assert.throws(()=>Log.restore(rows))
})
test('电脑在同一无风开局也会选保守落点，不会每次都贴边抢分',()=>{
 const s=H.start(2);s.deck.fill(0);s.wind.fill(0)
 let seed=17
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
 const points=Array.from({length:40},()=>H.check(s,H.bot(s,rand)).points)
 assert.ok(points.includes(10))
 assert.ok(points.some(v=>v>10))
})
function trap(n=1,x=-3){
 const s=H.start(n)
 s.wind.fill(0);s.deck.fill(0);s.deck.splice(0,3,0,3,1)
 H.place(s,{x:-3,r:0});H.place(s,{x,r:1})
 return s
}
test('无风吊车左三封死泳池，左二留四解，单人可隔离试改上一手',()=>{
 const s=trap()
 assert.equal(H.options(s).length,0)
 assert.equal(H.options(trap(1,-2)).length,4)
 H.place(s,{x:0,r:0})
 const original=JSON.stringify(s)
 const prior=H.retry(s,true)
 assert.equal(prior.current,3)
 const alternate=H.check(prior,{x:-2,r:1})
 assert.equal(H.options({...H.retry(s),tower:[...prior.tower,alternate.block]}).length,4)
 assert.throws(()=>H.record(prior,()=>assert.fail()))
 assert.throws(()=>H.place(prior,{x:0,r:0}))
 assert.equal(JSON.stringify(s),original)
 const duel=trap(2);H.place(duel,{x:0,r:0})
 assert.throws(()=>H.retry(duel))
})
test('好友房只在终局揭示封路手，放稳仍有解不误报',t=>{
 for(const x of [-3,-2]){
  const s=trap(2,x)
  t.mock.method(H,'start',()=>s)
  const room=require('../release/online-highrise.cjs').create({},2)
  const view=()=>room.frame().view().site
  room.frame().answer({x:0,r:0})
  while(!s.finish){
   for(const key of ['deck','wind','locks','review'])assert.ok(!(key in view()))
   room.frame().answer({x:0,r:0})
  }
  assert.equal(view().review.length,x===-3?1:0)
  if(x===-3)assert.deepEqual(view().review[0],{step:2,seat:1,type:3,x:-3,r:1,next:1,wind:0})
  H.start.mock.restore()
 }
})
test('压线时从第二层右缘倾倒，地基下方不动，左右镜像',()=>{
 for(const dir of [-1,1]){
  const s=H.start(1);s.deck.fill(0);s.wind.fill(0)
  for(const x of [0,3,2])H.place(s,{x:x*dir,r:0})
  const fall=H.collapse(s.last)
  assert.equal(fall.dir,dir);assert.equal(fall.pivot,4*dir)
  assert.equal(fall.y,-3);assert.equal(fall.mass,8)
  assert.deepEqual(fall.pose(0,1),[0,0,0])
  assert.equal(Math.sign(fall.pose(2,.3)[2]),dir)
 }
})
test('最后一次倒楼仍能按原风向练习，回弹不穿地，结算保持锁定',()=>{
 const s=H.start(1)
 s.deck.fill(0);s.wind.fill(0);s.wind[23]=3
 for(let i=0;i<23;i++)H.place(s,{x:0,r:0})
 H.place(s,{x:6,r:0})
 const before=JSON.stringify(s),trial=H.retry(s)
 assert.equal(trial.gust,3)
 assert.ok(H.check(trial,{x:-1,r:0}).points>0)
 assert.ok(s.finish)
 const fall=H.collapse(s.last)
 for(let i=0;i<=115;i++){
  const [x,y,deg]=fall.pose(23,i/100)
  const a=deg*Math.PI/180
  assert.ok(Number.isFinite(x)&&y+Math.abs(Math.cos(a))*1.5+Math.abs(Math.sin(a))*4<=70.5+1e-8)
 }
 assert.equal(JSON.stringify(s),before)
 assert.throws(()=>H.place(s,{x:0,r:0}))
})
