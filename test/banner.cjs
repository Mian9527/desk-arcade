'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {once}=require('node:events');
const WS=require('../release/vendor/ws');
const {choose}=require('../release/banner-ai.cjs');
const ip=process.env.AUCTION_VERIFY_IP;
const port=Number(process.env.HALL_TEST_PORT||18001);
if(!ip||![18001,18002].includes(port))throw Error('Use an isolated server with AUCTION_VERIFY_IP');
const origin='http://'+ip+':'+port;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function open(t){
 const ws=new WS(origin.replace('http:','ws:')+'/banner/play',{origin}),queue=[];
 const send=(op,data)=>ws.send(JSON.stringify({op,...data}));
 t.after(()=>{if(ws.readyState===1){send('leave');ws.close()}});
 ws.on('message',msg=>queue.push(JSON.parse(msg)));
 await once(ws,'open');
 return {ws,send,async next(type='room',check=()=>true){
   const stop=Date.now()+5000;
   while(Date.now()<stop){
     while(queue.length){
       const m=queue.shift();
       if(m.type===type&&check(m))return m;
       if(m.type==='error')throw Error(m.message);
     }
     await sleep(6);
   }
   throw Error('No '+type+' from server');
 }};
}
test('联机 · 邀请链接、聊天隔离、断线回座、旧指令和完整对局',async t=>{
 const [a,b,c]=await Promise.all([open(t),open(t),open(t)]);
 a.send('create',{name:'蓝军',seconds:0});
 const first=await a.next(),code=first.code;
 assert.match(code,/^\d{4}$/);
 const res=await fetch(origin+'/?room='+code,{redirect:'manual'});
 assert.equal(res.headers.get('location'),'/banner/?room='+code);
 a.send('start');assert.match((await a.next('error')).message,/等待/);
 b.send('join',{code,name:'蓝军'});assert.match((await b.next('error')).message,/重复/);
 b.send('join',{code,name:'骑士'});
 const joined=await b.next();await a.next();
 assert.ok(joined.ticket!==first.ticket);assert.ok(joined.users.every(u=>!u.ticket));
 b.send('settings',{mode:'teams'});assert.match((await b.next('error')).message,/房主/);
 b.send('chat',{text:'桥头集合'});assert.equal((await b.next('chat')).mine,true);
 const note=await a.next('chat');assert.equal(note.text,'桥头集合');assert.equal(note.mine,false);
 a.send('start');
 let [aa,bb]=await Promise.all([a.next(),b.next()]);
 assert.deepEqual(aa.game,bb.game);assert.equal(aa.remaining,0);
 c.send('join',{name:'陌生人',code});assert.match((await c.next('error')).message,/开战/);
 a.ws.close();await once(a.ws,'close');
 assert.equal((await b.next()).host,true);
 c.send('resume',{ticket:first.ticket});
 const resume=await c.next();assert.equal(resume.me,0);assert.deepEqual(resume.game,aa.game);assert.equal(resume.host,true);await b.next();
 const players=[c,b];
 players[1-aa.game.turn].send('cmd',{rev:aa.rev,cmd:{kind:'end'}});
 assert.match((await players[1-aa.game.turn].next('error')).message,/轮到/);
 players[aa.game.turn].send('cmd',{rev:aa.rev-1,cmd:{kind:'end'}});
 assert.match((await players[aa.game.turn].next('error')).message,/更新/);
 let seed=713,orders=0;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 while(aa.game.phase==='play'&&orders++<800){
   const rev=aa.rev,cmd=choose(aa.game,random);
   players[aa.game.turn].send('cmd',{rev,cmd});
   [aa,bb]=await Promise.all([c.next(),b.next()]);
   assert.equal(aa.rev,rev+1);assert.equal(bb.rev,aa.rev);assert.equal(aa.ev.kind,cmd.kind);
   assert.deepEqual(aa.game,bb.game);assert.deepEqual(aa.ev,bb.ev);
   await sleep(12);
 }
 assert.equal(aa.game.phase,'end');assert.ok([0,1].includes(aa.game.winner));
 c.send('again');assert.equal((await c.next()).game,null);assert.equal((await b.next()).users.length,2);
 c.send('leave');assert.equal((await b.next()).host,true);b.send('leave');
});
test('组队 · 四个客户端按同盟分组，超员拒绝，队友投降后保留指挥权',async t=>{
 const peers=await Promise.all(Array.from({length:5},()=>open(t)));
 const a=peers[0];a.send('create',{name:'甲',mode:'teams',map:6,gold:1200,seconds:90});
 const {code}=await a.next();
 for(const [i,name] of ['乙','丙','丁'].entries()){
   peers[i+1].send('join',{name,code});
   const r=await peers[i+1].next();assert.equal(r.me,[2,1,3][i]);
 }
 peers[4].send('join',{name:'戊',code});assert.match((await peers[4].next('error')).message,/已满/);
 a.send('start');
 const table=peers.slice(0,4);
 const states=await Promise.all(table.map(p=>p.next('room',m=>!!m.game)));
 assert.deepEqual(states.map(m=>m.me),[0,2,1,3]);
 const first=states[0];assert.deepEqual(first.game.players.map(p=>p.name),['甲','丙','乙','丁']);
 assert.ok(first.remaining>80000&&first.remaining<=90000);assert.ok(first.game.paired);
 assert.equal(first.game.map,6);assert.equal(first.game.players[0].gold,1200);
 assert.ok(states.every(s=>s.game.map===6&&s.game.tiles.length===323));
 peers[2].send('cmd',{rev:first.rev,cmd:{kind:'resign'}});
 const next=await a.next();assert.equal(next.game.phase,'play');assert.ok(next.game.players[1].out);
 peers[3].send('cmd',{rev:next.rev,cmd:{kind:'resign'}});
 const last=await a.next();assert.equal(last.game.phase,'end');assert.equal(last.game.winner,0);
 for(const p of table)p.send('leave');
});
test('单人 · 无联机房号，电脑自动执棋，离开后旧座位无效',async t=>{
 const a=await open(t);a.send('solo',{map:5});
 const s=await a.next();assert.equal(s.code,'');assert.equal(s.game.turn,0);assert.equal(s.remaining,0);
 assert.equal(s.game.map,5);assert.ok(s.game.tiles.includes('O'));
 a.send('cmd',{rev:s.rev,cmd:{kind:'end'}});await a.next();
 const bot=await a.next();assert.equal(bot.ev.side,1);assert.equal(bot.rev,s.rev+2);
 a.send('leave');a.send('resume',{ticket:s.ticket});await a.next('gone');
});
