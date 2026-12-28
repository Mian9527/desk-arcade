const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../release/public/spy/engine.js');
const play=(s,...plans)=>plans.forEach((plan,i)=>S.submit(s,i,{round:s.round,plan}));
test('秘密锁定，三步同步',()=>{
  const s=S.start(2);
  play(s,'RRD');
  assert.deepEqual(s.pos,[0,48]);
  assert.ok(!JSON.stringify(S.view(s,1)).includes('RRD'));
  S.submit(s,1,{round:1,plan:'LLU'});
  assert.deepEqual(s.pos,[9,39]);
  assert.equal(s.frames.length,3);
});
test('撞格、同时争抢、干扰、门控',()=>{
 const s=S.start(2);s.pos=[23,25];
 play(s,'RGW','LGW');assert.deepEqual(s.pos,[23,25]);assert.equal(s.owner,-1);
 s.pos=[23,24]; play(s,'WWW','GWW');assert.equal(s.owner,1);
 play(s,'GWW','JWW');assert.equal(s.owner,1);
 play(s,'TLW','WWW');assert.equal(s.pos[0],23);
});
test('非法、过期、重复、胜利、重开、超时',()=>{
 const s=S.start(2);
 for(const plan of ['JJJ','GG','ABC',null,{},'GGGG'])assert.throws(()=>play(s,plan,'WWW'));
 assert.throws(()=>S.submit(s,0,{round:0,plan:'WWW'}));
 s.pos[0]=1;s.owner=0;play(s,'LWW','WWW');assert.equal(s.winner,0);assert.throws(()=>play(s,'WWW'));
 const a=S.start(2);for(let i=0;i<12;i++)play(a,'WWW','WWW');assert.match(a.finish,/平局/);
});
test('四人同版锁单、第五人拒绝、回座换连接、离开交接和过期回收',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {OnlineRooms}=require('../release/online-room.cjs');
  const service=new OnlineRooms('spy',require('../release/online-games.cjs').spy);
  t.after(()=>service.close());
  const socket=()=>({readyState:1,bufferedAmount:0,send(s){this.last=JSON.parse(s)}});
  const seats=Array.from({length:4},socket);
  const [a,b]=seats;
  const op=(ws,op,data)=>service.message(ws,{op,...data});
  op(a,'create',{name:'甲'});
  assert.throws(()=>op(a,'start'));
  const code=a.last.code;
  seats.slice(1).forEach((ws,i)=>op(ws,'join',{code,name:'特工'+i}));
  assert.throws(()=>op(socket(),'join',{code,name:'五'}),/满/);
  assert.throws(()=>op(b,'start'),/房主/);
  op(a,'start');
  const rev=a.last.rev;
  const answer=(ws,plan)=>op(ws,'answer',{rev:ws.last.rev,data:{round:ws.last.game.round,plan}});
  assert.throws(()=>op(a,'answer',{rev:rev-1,data:{round:1,plan:'WWW'}}));
  answer(a,'RRD');assert.throws(()=>answer(a,'WWW'));
  assert.ok(!JSON.stringify(b.last.game).includes('RRD'));
  const ticket=a.last.ticket,c=socket();
  op(c,'resume',{ticket});assert.equal(a.cabinet,null);
  assert.equal(c.last.game.mission.mine,'RRD');
  seats.slice(1).forEach(ws=>answer(ws,'WWW'));
  service.logout(c);t.mock.timers.tick(29999);op(a,'resume',{ticket});
  assert.equal(a.last.game.round,2);
  for(const plan of ['RDG','UUL','LLW']){
    answer(a,plan);seats.slice(1).forEach(ws=>answer(ws,'WWW'));
  }
  for(const ws of seats)assert.match(ws.last.game.finish,/1 号特工/);
  op(a,'again');assert.equal(a.last.game.round,1);
  op(a,'leave');assert.ok(b.last.host);
  seats.slice(1).forEach(ws=>service.logout(ws));t.mock.timers.tick(30000);
  assert.equal(service.rooms.size,0);
  op(c,'resume',{ticket});assert.equal(c.last.type,'gone');
});
test('交换位置受阻，持有者可防守，跨轮不变',()=>{
 const s=S.start(2);s.pos=[23,24];s.owner=0;
 play(s,'RGW','LGW');assert.deepEqual(s.pos,[23,24]);assert.equal(s.owner,0);
 play(s,'GWW','GWW');assert.equal(s.owner,0);
});
test('电脑只需自己的公开视图，能在无人阻挡时夺密撤离',()=>{
 const s=S.start(2);
 while(!s.finish)play(s,'WWW',S.bot(S.view(s,1)));
 assert.equal(s.winner,1);
});
test('座位数、菜单、资源和联机登记',()=>{
 const fs=require('node:fs');
 for(const n of [1,5,2.5])assert.throws(()=>S.start(n));
 for(const n of [2,3,4])assert.equal(S.start(n).pos.length,n);
 assert.equal(require('../release/online-games.cjs').spy.max,4);
 const web='release/public/';
 assert.ok(fs.statSync(web+'art/spy-thumb.webp').size<64000);
 assert.match(fs.readFileSync(web+'index.html','utf8'),/href="spy\/" aria-label="同步特工"/);
 assert.match(fs.readFileSync(web+'spy/index.html','utf8'),/spy-cover.webp/);
 assert.match(fs.readFileSync('README.md','utf8'),/docs\/games\/spy.md/);
});
test('三人等距入场，三方争夺无赢家，所有有效争抢者收到反馈',()=>{
 const s=S.start(3);
 assert.deepEqual(s.pos,[3,45,27]);
 play(s,'DDG','UUG','LLG');
 assert.equal(s.owner,-1);
 assert.deepEqual(s.frames[2].notes,Array(3).fill('争抢失败'));
});
test('单机与联机持久化记录能独立复原每一步，拒绝断步、乱序和错误版本',()=>{
 for(const me of [0,null]){
  const s=S.start(3,me),steps=[];
  play(s,'DDG','UUG','LLW');steps.push(...s.frames);
  play(s,'GWW','WWW','WWW');steps.push(...s.frames);
  play(s,'UUW','WWW','WWW');steps.push(...s.frames);
  const raw=JSON.stringify(s.record),r=JSON.parse(raw);
  assert.equal(r.end.winner,0);assert.equal(r.end.step,8);
  assert.deepEqual(S.restore(r).steps,steps);
  for(const corrupt of [o=>o.steps.splice(2,1),o=>o.steps.reverse(),o=>o.rules++,o=>o.steps[3].owner=2,o=>o.end=null]){
    const copy=JSON.parse(raw);corrupt(copy);assert.throws(()=>S.restore(copy),/记录/);
  }
 }
});
test('对局管理持久化四座视角，断线换座连接，封局前不可读取，重开独立',t=>{
 const fs=require('node:fs'),dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'spy-'));
 const file=dir+'/history.sqlite';
 const {openJournal}=require('../release/journal.cjs');
 const {OnlineRooms}=require('../release/online-room.cjs');
 let journal=openJournal(file,'spy-test');
 const service=new OnlineRooms('spy',require('../release/online-spy.cjs'));
 service.onActivity=()=>journal.scan('spy',service);
 t.after(()=>{service.close();journal.close();fs.rmSync(dir,{recursive:true,force:true})});
 function socket(){
   const ws={service:'spy',readyState:1,bufferedAmount:0,send(raw){this.last=JSON.parse(raw)}};
   journal.observe(ws,service);return ws;
 }
 const seats=Array.from({length:4},socket);
 function op(i,op,extra={}){const ws=seats[i];service.message(ws,{op,rev:ws.last?.rev,...extra})}
 op(0,'create',{name:'甲'});
 for(const i of [1,2,3])op(i,'join',{name:String(i),code:seats[0].last.code});
 op(0,'start');
 const list=()=>journal.history(new URLSearchParams('game=spy')).rows;
 const id=list()[0].id;
 const mission=i=>seats[i].last.game.mission;
 const match=mission(0).match,steps=[];
 const move=(i,plan)=>op(i,'answer',{data:{round:mission(i).round,plan}});
 for(const plan of ['RRD','RDG','UUL','LLW']){
   move(0,plan);
   assert.equal(mission(1).record,undefined);
   assert.equal(journal.replay({id}),null);
   if(plan==='RRD'){
     const ticket=seats[0].last.ticket;
     service.logout(seats[0]);seats[0]=socket();op(0,'resume',{ticket});
     assert.equal(mission(0).mine,plan);
   }
   for(const i of [3,1,2])move(i,'WWW');
   steps.push(...mission(0).frames);
 }
 assert.equal(mission(0).record.end.winner,0);
 op(0,'again');assert.notEqual(mission(0).match,match);
 op(0,'leave');
 service.close();seats.length=0;journal.close();
 journal=openJournal(file,'spy-test');
 const film=journal.replay({id});
 assert.deepEqual(film.seats,[0,1,2,3]);
 assert.equal(film.complete,true);
 const timeline=journal.history(new URLSearchParams({id})).events;
 assert.equal(timeline[0].event,'result');
 for(const seat of film.seats){
   const packets=journal.replay({id,seat}).blocks.flatMap(b=>JSON.parse(require('node:zlib').inflateSync(Buffer.from(b.data,'base64'))).map(pair=>pair[1]));
   for(const p of packets){
     assert.equal(p.ticket,undefined);assert.equal(p.me,seat);
     if(p.game.phase==='play')assert.equal(p.game.mission.record,undefined);
   }
   const restored=S.restore(packets.at(-1).game.mission.record);
   assert.equal(restored.id,match);
   assert.deepEqual(restored.steps,steps);
   assert.equal(restored.end.winner,0);
 }
});
test('单机压缩记录保留电脑实际行动，非一号玩家与中断记录均可还原',()=>{
 const s=S.start(3,2);
 for(const plan of ['LLG','RRW']){
   for(const i of [2,0,1])S.submit(s,i,{round:s.round,plan:i===2?plan:'WWW'});
 }
 assert.deepEqual(S.unpack(JSON.parse(JSON.stringify(S.pack(s.record))),s.record.id),s.record);
 assert.equal(S.restore(s.record).end.winner,2);
 const a=S.start(2,0);
 play(a,'RRD','LLL');
 assert.equal(S.restore({...a.record,interruption:{reason:'中断',step:3}}).interruption.step,3);
});
test('单机各座位锁定三步后进入下一轮，记录可回放',()=>{
  const source=require('node:fs').readFileSync(require.resolve('../release/public/spy/game.js'),'utf8');
  for(const n of [2,3,4])for(let me=0;me<n;me++){
    const elements={},getElementById=id=>elements[id]??={};
    const mode={dataset:{count:n}},timers=[];
    let saved;
    require('node:vm').runInNewContext(source,{
      Spy:S,Math:{floor:Math.floor,random:()=>(me+0.5)/n},
      document:{getElementById,querySelector:()=>null,querySelectorAll:()=>[mode]},
      location:{search:''},URLSearchParams,
      ArcadeRoomEntry:{decorate(){},facePicker(){},nickname:()=>''},
      ArcadeSolo:{active(){},track(){}},ArcadeKit:{beep(){}},
      localStorage:{setItem:(_,value)=>{saved=JSON.parse(value)}},
      clearTimeout(){},setTimeout:fn=>timers.push(fn)
    });
    mode.onclick();
    for(const key of ['W','W','W','lock']){
      elements.mission.onclick({target:{closest:()=>({dataset:{key}})}});
    }
    while(timers.length)timers.shift()();
    assert.match(elements.mission.innerHTML,/第 2 \/ 12 轮/);
    const record=S.restore(saved);
    assert.equal(record.me,me);
    assert.equal(record.steps.length,3);
    assert.equal(record.rounds[0].plans[me],'WWW');
    assert.deepEqual(record.rounds[0].order.slice().sort(),Array.from({length:n},(_,i)=>i));
  }
});

test('本方预演逐步停步、撤回门控、忽略未公开指令',()=>{
 const s=S.start(2);s.pos=[9,48];
 const v={...S.view(s,0),get mine(){throw Error('不可读取计划')}};
 const before=JSON.stringify(s);
 const path=S.preview(v,'DTR');
 assert.deepEqual(path.map(f=>f.pos[0]),[9,9,9]);
 assert.deepEqual(path.map(f=>f.notes[0]),['受阻','关门','受阻']);
 assert.deepEqual(path.at(-1).closed,[10]);
 assert.deepEqual(S.preview(v,'D').at(-1).closed,[]);
 assert.equal(JSON.stringify(s),before);
 s.closed=[10];play(s,'LLL');
 assert.deepEqual(S.preview(S.view(s,1),'UUU').map(f=>f.pos[1]),[41,34,27]);
 assert.equal(S.preview(v,'RRD').at(-1).pos[0],11);
});
test('高难使用门控拦截追兵，并能携密开门走捷径',()=>{
 const s=S.start(2);s.pos=[9,17];s.owner=0;
 const blind=(s,i)=>({...S.view(s,i),get mine(){throw Error()},get orders(){throw Error()}});
 const block=S.hardBot(blind(s,0));
 assert.equal(block[0],'T');
 play(s,block,'ULG');
 assert.equal(s.frames[0].notes[1],'受阻');
 // Both shortest routes must first open and enter the same gate.
 for(const [roll,expected,at] of [[.75,'TUU',3],[0,'TUL',9]]){
   const a=S.start(2);a.pos=[17,48];a.owner=0;a.closed=[10];
   const escape=S.hardBot(blind(a,0),()=>roll);
   assert.equal(escape,expected);
   play(a,escape,'WWW');assert.equal(a.pos[0],at);
   assert.deepEqual(a.frames[0].closed,[]);
   assert.equal(a.frames[1].pos[0],10);
 }
});
test('高难各座位对静止对手撤离，版本 2 记录照常恢复',()=>{
 for(const n of [2,3,4])for(let i=0;i<n;i++){
   const s=S.start(n,(i+1)%n);
   while(!s.finish){
     const plan=S.hardBot(S.view(s,i));
     for(const j of [s.record.me,...s.pos.map((_,k)=>k).filter(k=>k!==s.record.me)])
       S.submit(s,j,{round:s.round,plan:j===i?plan:'WWW'});
   }
   assert.equal(s.winner,i);assert.equal(s.record.rules,2);
   assert.deepEqual(S.restore(S.unpack(S.pack(s.record),s.record.id)),s.record);
 }
});

test('高难从四角出发，横走和竖走两条等长路线机会相同',()=>{
 const s=S.start(4);
 for(let seat=0;seat<4;seat++){
   const moves={};
   // Cover every draw of the first four-direction shuffle exactly once.
   for(let a=0;a<4;a++)for(let b=0;b<3;b++)for(let c=0;c<2;c++){
     const rolls=[(a+.5)/4,(b+.5)/3,(c+.5)/2];
     const first=S.hardBot(S.view(s,seat),()=>rolls.shift()??.5)[0];
     moves[first]=(moves[first]||0)+1;
   }
   const home=s.pos[seat];
   assert.deepEqual(moves,{[home<7?'D':'U']:12,[home%7===0?'R':'L']:12},'座位 '+(seat+1));
 }
});

test('四名高难从标准开局能打破对称并实际使用门控',()=>{
 let seed=79121,wins=0,shut=0;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let j=0;j<24;j++){
   const s=S.start(4);
   while(!s.finish){
     const plans=s.pos.map((_,i)=>S.hardBot(S.view(s,i),random));
     play(s,...plans);
     shut+=s.frames.filter(f=>f.notes.includes('关门')).length;
   }
   if(s.winner!=null)wins++;
 }
 assert.ok(wins>=12,'wins='+wins);
 assert.ok(shut>0,'shut='+shut);
});

for(const n of [2,3])test(`${n} 人局从正常开局侧翼截门，封住携密者的捷径后夺回文件`,()=>{
 const s=S.start(n);
 if(n===2){
   play(s,'RRR','UUU');play(s,'DDG','UUU');play(s,'URW','LLL');
 }else{
   play(s,'DDG','WWW','WWW');play(s,'DDD','WWW','WWW');play(s,'RWW','WWW','WWW');
 }
 assert.equal(s.owner,0);
 assert.deepEqual(s.pos,n===2?[11,3]:[39,45,27]);
 // Decide before even generating the carrier's orders.
 const block=S.hardBot(S.view(s,1),()=>.75);
 assert.equal(block,'TRG');
 const run=S.hardBot(S.view(s,0),()=>.75);
 assert.equal(run[0],'L');
 play(s,...(n===2?[run,block]:[run,block,S.hardBot(S.view(s,2),()=>.75)]));
 assert.deepEqual(s.frames[0].notes.slice(0,2),['受阻','关门']);
 assert.equal(s.owner,1);
});

test('同在门旁但闸门不在撤离路线上时不浪费一步关门',()=>{
 const s=S.start(2);s.pos=[9,3];s.owner=0;
 assert.notEqual(S.hardBot(S.view(s,1),()=>.75)[0],'T');
});

test('双人单机全程由高难电脑预先编排，持密后能关门挡住从中央追来的玩家',()=>{
 const s=S.start(2,0);
 const turn=human=>play(s,human,S.hardBot(S.view(s,1),()=>.75));
 turn('RRR');turn('DDW');
 assert.deepEqual(s.pos,[17,25]);
 assert.equal(s.owner,1);
 turn('DRR');
 assert.deepEqual(s.frames[2].notes,['受阻','关门']);
 assert.deepEqual(s.closed,[26]);
 turn('TRR');
 assert.equal(s.frames[0].notes[0],'开门');
 assert.equal(s.winner,1);
 assert.deepEqual(S.restore(s.record),s.record);
});

test('中央争抢时不对隔两格的对手空放干扰，并有再次夺取的计划',()=>{
 const s=S.start(3);
 play(s,'DDG','UUG','LLG');
 const options=Array.from({length:20},(_,j)=>S.hardBot(S.view(s,0),()=>j/20));
 assert.ok(!options.some(plan=>plan.startsWith('J')));
 const retry=options.find(plan=>plan.startsWith('GG'));
 assert.ok(retry);
 play(s,retry,'GDD','GRR');
 assert.equal(s.frames[0].notes[0],'争抢失败');
 assert.equal(s.frames[1].notes[0],'得手');
});

test('双人和三人全高难能打破同步争抢，避免在门口反复折返',()=>{
 for(const n of [2,3]){
   let seed=20261226,draws=0;
   const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
   for(let game=0;game<100;game++){
     const s=S.start(n);
     while(!s.finish)play(s,...s.pos.map((_,i)=>S.hardBot(S.view(s,i),random)));
     if(s.winner==null)draws++;
   }
   assert.ok(draws<5,`${n} 人局平局 ${draws}/100`);
 }
});
