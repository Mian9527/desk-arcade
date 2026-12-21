'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const WS=require('../release/vendor/ws'),{once}=require('node:events');
const url=require('./test-origin.cjs');
async function join(t,key){
 const ws=new WS(url.replace('http:','ws:')+'/tanks/play',{origin:url});
 t.after(()=>ws.terminate());
 const p={ws,queue:[],frames:[],send:(op,props={})=>ws.send(JSON.stringify({op,...props}))};
 ws.on('message',bytes=>{
   const packet=JSON.parse(bytes.toString('utf8'));
   p.queue.push(packet);
   if(packet.type==='frame'){p.last=packet;p.frames.push(packet)}
   if(packet.type==='room')p.room=packet;
   if(packet.type==='user')p.key=packet.key;
 });
 p.wait=async(type,pred=()=>true,timeout=5500)=>{
   const start=Date.now();
   while(Date.now()-start<timeout){
     const i=p.queue.findIndex(m=>m.type===type&&pred(m));
     if(i!==-1)return p.queue.splice(0,i+1)[i];
     await new Promise(done=>setTimeout(done,15));
   }
   throw Error('timed out: '+type+' after '+p.queue.at(-1)?.type+' '+p.queue.find(m=>m.type==='error')?.message);
 };
 await once(ws,'open');p.send('hello',{key});await p.wait('user');return p;
}
test('four separate clients can invite, team, move, fire, reconnect and finish the same game',async t=>{
 const peers=await Promise.all([0,1,2,3,4].map(()=>join(t)));
 const [a,b,c,d,extra]=peers;
 a.send('create',{map:0,mode:'duo',name:'队长',face:6});const {code}=await a.wait('room');
 a.send('start');assert.match((await a.wait('error')).message,/等待/);
 const redirect=await fetch(url+'/?room='+code,{redirect:'manual'});
 assert.equal(redirect.headers.get('location'),'/tanks/?room='+code);
 b.send('join',{code,name:'队长'});assert.match((await b.wait('error')).message,/同名/);
 for(const [i,peer] of [b,c,d].entries()){peer.send('join',{code,name:'测试'+(i+1)});const room=await peer.wait('room');assert.equal(room.you,i+1);assert.equal(room.members[0].face,6)}
 extra.send('join',{code,name:'第五人'});assert.match((await extra.wait('error')).message,/已满/);
 b.send('start');await b.wait('error');
 a.send('options',{mode:'duo',map:1,difficulty:2});await d.wait('room',r=>r.opts.map===1);
 a.send('start');
 const live=peers.slice(0,4);
 const frame=await Promise.all(live.map(s=>s.wait('frame',f=>f.phase==='fight')));
 assert.equal(new Set(frame.map(f=>f.tick)).size,1);
 assert.equal(frame[0].players.filter(p=>!p.bot).length,4);
 for(const [i,u] of live.entries())u.send('input',{match:1,x:i%2?-1:1,y:0,a:0,auto:true,dash:true});
 const first=await Promise.all(live.map(s=>s.wait('frame',f=>f.tick>frame[0].tick&&f.events.some(e=>e.type==='fire'&&e.seat===0))));
 assert.deepEqual(first[0].score,first[3].score);assert.ok(first[0].shots.length>0||first[0].events.length>0);
 assert.ok(first[0].players[0].x>85);
 c.ws.close();await once(c.ws,'close');await a.wait('frame',f=>f.players[2].bot);
 const replacement=await join(t,c.key);live[2]=replacement;const room=await replacement.wait('room');assert.equal(room.you,2);assert.equal(room.code,code);
 const synced=await replacement.wait('frame');assert.ok(!synced.players[2].bot);
 a.send('pause',{paused:true});await a.wait('error');
 console.log('4 seats in sync; fifth rejected; seat 3 rejoined',synced.tick);
 if(!process.env.TANK_FULL){
   for(const u of live)u.send('leave');
   await Promise.all(live.map(u=>u.wait('home')));return;
 }
 const timer=setInterval(()=>{
   for(const [i,u] of live.entries()){
     if(u.ws.readyState!==1)continue;
     const f=u.last,p=f.players[i],time=f.tick/45;
     const helpers=require('../release/public/tanks/world.js'),engine=require('../release/tank-game.cjs');
     const foes=f.players.filter(q=>q.i%2!==i%2&&q.hp>0&&q.x>=0).sort((a,b)=>helpers.dist(p,a)-helpers.dist(p,b));
     const dest=foes[0]||{x:552,y:312};
     const path=engine.route(f,p,dest),next=path.length?helpers.center(path[0]):dest;
     const aim=helpers.angle(p,next),a=helpers.angle(p,dest);
     u.send('input',{match:1,x:Math.cos(aim),y:Math.sin(aim),a,auto:true,dash:false});
   }
 },75);
 t.after(()=>clearInterval(timer));
 const end=await Promise.all(live.map(u=>u.wait('frame',f=>f.phase==='end',125000)));
 for(const f of end){
   assert.deepEqual(f.score,end[0].score);assert.deepEqual(f.rank,end[0].rank);assert.equal(f.winner,end[0].winner);
   assert.ok(f.rank.length===4);assert.ok(f.score[0]+f.score[1]>=4,'must register hits');assert.equal(f.players.map(p=>p.k).reduce((a,b)=>a+b),f.score[0]+f.score[1]);
 }
 console.log('Four-player finish',end[0].score,'winner',end[0].winner,'frames',live.map(s=>s.frames.length));
 clearInterval(timer);
 a.send('again');await Promise.all(live.map(s=>s.wait('room',r=>!r.playing)));
 a.send('leave');await b.wait('room',r=>r.host);
 b.send('start');await d.wait('frame',f=>f.phase==='ready');
 for(const u of live.slice(1))u.send('leave');
});
test('solo room supports pause, resume and returning to the menu',async t=>{
 const p=await join(t);p.send('solo',{map:2,name:'单人测试'});
 const r=await p.wait('room');assert.equal(r.code,'');assert.ok(r.solo);
 p.send('pause',{paused:true});await p.wait('frame',f=>f.paused);
 p.send('pause',{paused:false});await p.wait('frame',f=>!f.paused);
 p.send('leave');await p.wait('home');
});
