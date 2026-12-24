'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Ws=require('../release/vendor/ws');
const {once}=require('node:events');
const ip=process.env.AUCTION_VERIFY_IP;
if(!ip)throw Error('Set AUCTION_VERIFY_IP to your local LAN IPv4');
const port=Number(process.env.HALL_TEST_PORT||18001);
if(![18001,18002].includes(port))throw Error('Use an isolated test port');
const origin='http://'+ip+':'+port,stamp=Date.now().toString(36);
async function connect(route,t){
 const ws=new Ws('ws://'+ip+':'+port+'/'+route,{origin});
 t.after(()=>ws.terminate());
 const peer={ws,events:[],send:(op,data)=>ws.send(JSON.stringify({op,...data}))};
 ws.on('message',(buf,binary)=>{
   const ev=binary?{type:'frame',size:buf.length}:JSON.parse(buf);
   peer.events.push(ev);
 });
 peer.wait=async(type,pred=()=>true)=>{
   const start=Date.now();
   while(Date.now()-start<7000){
     const ev=peer.events.find(e=>e.type===type&&pred(e));
     if(ev)return ev;
     await new Promise(done=>setTimeout(done,12));
   }
   throw Error('No '+type+' from '+route+' (last event '+peer.events.at(-1)?.type+')');
 };
 await once(ws,'open');return peer;
}
const cabinets=Object.fromEntries(require('../release/cabinets.cjs').map(g=>[g.id,g.title]));
test('shared port serves the complete catalog and slash redirects retain invitations',async()=>{
 const hall=await (await fetch(origin)).text();
 for(const [key,label] of [...Object.entries(cabinets),['relay','零点回线'],['fog','雾港来信'],['mahjong','四川麻将'],['gdy','干瞪眼'],['banner','王旗战纪'],['puffer','河豚吹牛局'],['echo','时间分身'],['parcel','怪物快递'],['cart','疯狂矿车'],['office','工位躲猫猫'],['dungeon','小小地下城'],['tanks','坦克大战'],['arena','碰碰擂台'],['auction','开仓大吉'],['island','摸鱼小岛']]){
  assert.ok(hall.includes('href="'+key+'/"'));
  const first=await fetch(origin+'/'+key+'?room=2468');
  assert.equal(first.url,origin+'/'+key+'/?room=2468');
  assert.ok((await first.text()).includes(label));
 }
 const health=await (await fetch(origin+'/health')).json();
 assert.equal(health.game,'arcade');
 assert.deepEqual(Object.keys(health.games).sort(),['arena','auction','banner','cart','dungeon','echo','fog','gdy','island','mahjong','office','parcel','puffer','relay','tanks',...Object.keys(cabinets)].sort());
});
for(const key of ['dungeon','fog','relay',...Object.keys(cabinets).filter(id=>id!=='bigtwo')])test('single player '+key+' presence is reversible, never creates a joinable room or exposes a run',async t=>{
 const health=async()=>(await (await fetch(origin+'/health')).json()).games[key];
 const base=await health(),d=await connect(key+'/play',t);
 d.send('state',{active:true});d.send('state',{active:true});
 async function until(count){
   const start=Date.now();
   while(Date.now()-start<1800){
     const data=await health();
     if(data.active===count){assert.equal(data.rooms,count);return}
     await new Promise(resolve=>setTimeout(resolve,15));
   }
   assert.fail(key+' count '+count);
 }
 await until(base.active+1);
 d.send('state',{active:false});await until(base.active);
 d.send('state',{active:true});await until(base.active+1);
 d.ws.close();await once(d.ws,'close');await until(base.active);
});
test('all three services accept the same nickname independently, legacy clients resume and island sends live frames',async t=>{
 const name='测'+stamp;
 const [legacy,arena,a,b]=await Promise.all(['play','arena/play','island/play','island/play'].map(r=>connect(r,t)));
 for(const peer of [legacy,arena]){
  peer.send('hello');await peer.wait('user');
  peer.send('bind',{name,face:1});
 }
 const auctionId=await legacy.wait('user',e=>e.bound);
 const pilot=await arena.wait('user',e=>e.bound);
 assert.ok(auctionId.key!==pilot.key);
 legacy.ws.close();await once(legacy.ws,'close');
 const auction=await connect('auction/play',t);
 auction.send('hello',{key:auctionId.key});assert.equal((await auction.wait('user')).name,name);
 for(const [i,c] of [a,b].entries()){
  c.send('bind',{name:name+i.toString().replace('0',''),rulesVersion:2,playVersion:3});
  assert.equal((await c.wait('account')).scoring.version,2);
 }
 a.send('create',{site:1,duration:90});const r=await a.wait('room');
 b.send('join',{id:r.id});await a.wait('room',e=>e.players.length===2);
 const res=await fetch(origin+'/?room='+r.id,{redirect:'manual'});
 assert.equal(res.headers.get('location'),'/island/?room='+r.id);
 a.send('start');await b.wait('room',e=>e.state==='countdown');
 for(const peer of [a,b])assert.ok((await peer.wait('frame')).size>0);
 b.send('leave');a.send('leave');
 await Promise.all([a.wait('left'),b.wait('left')]);
});
