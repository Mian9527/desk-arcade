'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {once}=require('node:events');
const WS=require('../release/vendor/ws');
const origin=require('./test-origin.cjs');
const multiplayer=['bigtwo','arena','auction','tanks','island','office','cart','parcel','echo','puffer','banner','gdy','mahjong'];
const native=new Set(['puffer','banner','gdy']);
const run=Date.now().toString(36).slice(-6);

async function connect(t,game,name=''){
  const path=game==='hall'?'/chat':'/'+game+'/play';
  const ws=new WS(origin.replace('http:','ws:')+path,{origin});
  t.after(()=>ws.terminate());
  const events=[];
  ws.on('message',(data,binary)=>{if(!binary)events.push(JSON.parse(data))});
  await once(ws,'open');
  function send(op,fields={}){ws.send(JSON.stringify({op,...fields}))}
  async function wait(type,filter=()=>true){
    const until=Date.now()+4200;
    do{
      const i=events.findIndex(m=>m.type===type&&filter(m));
      if(i!==-1)return events.splice(i,1)[0];
      const err=events.find(m=>m.type==='error');
      assert.ok(!err,game+' '+err?.message);
      await new Promise(r=>setTimeout(r,8));
    }while(Date.now()<until);
    assert.fail('Missing '+type+' from '+game+', got '+events.map(m=>m.event||m.type).join(','));
  }
  const chat=(event,filter=()=>true)=>wait('arcadeChat',m=>m.event===event&&filter(m));
  send('chat:watch',{manage:true});
  assert.equal((await chat('state')).room,'');
  if(['arena','auction','tanks'].includes(game)){
    send('hello');await wait('user');
    if(game!=='tanks'){
      send('bind',{name,face:0});
      await wait('user',u=>u.bound);
    }
  }
  if(game==='island'){
    send('bind',{name,rulesVersion:2,playVersion:3});
    await wait('account');
  }
  return {send,wait,chat,events,ws,name};
}

test('chat script, style and public channel work on the hall and all games',async t=>{
  const online=require('../release/online-games.cjs');
  const cabinets=require('../release/cabinets.cjs').map(game=>game.id).filter(id=>!multiplayer.includes(id));
  const publicOnly=['fog','relay',...cabinets.filter(id=>!online[id])];
  const games=['hall','dungeon','fog','relay',...cabinets,...multiplayer];
  for(const key of games){
    const entry=origin+'/'+(key==='hall'?'':key+'/');
    // Highrise and Rail keep their own menus and open the network client on demand.
    if(key==='rail'){
      const menu=await fetch(entry);
      assert.equal(menu.status,200);
      const local=await menu.text();
      assert.equal(local.split('/chat.js').length,2,key);
      assert.ok(local.includes('data-chat="public"')&&local.includes('src="/room-entry.js"')&&local.includes('id="choices"'),key);
      assert.ok(!local.includes('src="/online.js"'),key);
    }
    if(key==='highrise'){
      const menu=await fetch(entry);
      assert.equal(menu.status,200);
      const local=await menu.text();
      assert.equal(local.split('/chat.js').length,2,key);
      assert.ok(local.includes('data-chat="public"')&&local.includes('id="multiplayer"')&&local.includes('id="join"'),key);
      assert.ok(!local.includes('src="/online.js"'),key);
    }
    const res=await fetch(['highrise','rail'].includes(key)?entry+'?online=1':entry);
    assert.equal(res.status,200);
    const html=await res.text();
    assert.equal(html.includes('data-chat="public"'),publicOnly.includes(key),key);
    assert.equal(html.split('/chat.js').length,2,key);
    if(online[key]){
      assert.ok(html.includes('id="create"')&&html.includes('id="join"'),key);
      assert.equal(html.includes('?solo=1'),!online[key].onlineOnly,key);
      const solo=await fetch(origin+'/'+key+'/?solo=1');
      assert.equal(solo.status,200);
      const local=await solo.text();
      assert.equal(local.split('/chat.js').length,2,key);
      assert.equal(local.includes('data-chat="public"'),key!=='dungeon',key);
      assert.ok(!local.includes('src="/online.js"'),key);
    }
  }
  for(const asset of ['/chat.css','/chat.js'])assert.equal((await fetch(origin+asset)).status,200);
  const host=await connect(t,'hall');
  const solo=await connect(t,'dungeon');
  const readers=await Promise.all(['fog','relay'].map(key=>connect(t,key)));
  host.send('chat:send',{channel:'public',name:'甲',text:'<b>你好</b>\n🍀'});
  const msg=await solo.chat('message');
  assert.equal(msg.channel,'public');
  for(const reader of readers){
    assert.deepEqual(await reader.chat('message'),msg);
    reader.send('chat:send',{channel:'room',room:'1000',text:'伪造入房'});
    assert.match((await reader.chat('error')).message,/房间/);
  }
  assert.equal(msg.name,'甲');
  assert.equal(msg.text,'<b>你好</b> 🍀');
  assert.equal(msg.mine,false);
  assert.deepEqual(await host.chat('message'),{...msg,mine:true});
  solo.send('chat:send',{channel:'room',room:'1000',text:'伪造入房'});
  assert.match((await solo.chat('error')).message,/房间/);
  for(const text of ['\u200b \n','a'.repeat(121),null]){
    solo.send('chat:send',{channel:'public',text});await solo.chat('error');
  }
  for(let i=0;i<5;i++)solo.send('chat:send',{channel:'public',text:'第'+i+'条'});
  solo.send('chat:send',{channel:'public',text:'超限'});
  assert.match((await solo.chat('error')).message,/快/);
  assert.equal((await host.chat('message',m=>m.text==='第4条')).game,'dungeon');
  assert.ok(!host.events.some(e=>e.text==='超限'||e.text==='伪造入房'));
});

for(const key of multiplayer)test('chat '+key+' uses the actual seat, isolates rooms and revokes on leave',async t=>{
  const [a,b,c]=await Promise.all(['甲','乙','丙'].map(ch=>connect(t,key,'测'+run+ch)));
  a.send('create',{name:a.name,site:1,duration:90});
  const first=await a.chat('state',m=>!!m.room);
  const code=first.room;
  assert.equal(first.name,a.name);
  assert.equal(first.native,native.has(key));
  b.send('join',{code,id:code,name:b.name});
  assert.equal((await b.chat('state',m=>!!m.room)).room,code);
  c.send('create',{name:c.name});
  const other=(await c.chat('state',m=>!!m.room)).room;
  assert.notEqual(other,code);
  const local=(who,text)=>{
    if(native.has(key))who.send('chat',{text,name:'伪造昵称'});
    else who.send('chat:send',{text,name:'伪造昵称',channel:'room',room:code});
  };
  const getLocal=who=>native.has(key)?who.wait('chat'):who.chat('message',m=>m.channel==='room');
  local(a,'这张桌子');
  const [own,received]=await Promise.all([getLocal(a),getLocal(b)]);
  assert.equal(own.mine,true);
  assert.equal(received.mine,false);
  assert.equal(received.name,a.name);
  assert.equal(received.text,'这张桌子');
  c.send('chat:send',{channel:'room',room:code,text:'跨桌'});
  await c.chat('error');
  a.send('chat:send',{channel:'public',name:'假',text:'各位好'});
  const everyone=await c.chat('message',m=>m.channel==='public'&&m.text==='各位好');
  assert.equal(everyone.name,a.name);
  assert.equal(everyone.room,'');
  assert.ok(!c.events.some(e=>e.text==='这张桌子'));
  assert.ok(!a.events.some(e=>e.text==='跨桌'));
  b.events.length=0;
  b.send('leave');
  await b.chat('state',m=>m.room===''&&!m.native);
  local(a,'退房后');
  assert.equal((await getLocal(a)).text,'退房后');
  b.send('chat:send',{channel:'room',room:code,text:'已经离开'});
  await b.chat('error');
  assert.ok(!b.events.some(e=>e.text==='退房后'));
  assert.ok(!a.events.some(e=>e.text==='已经离开'));
  a.send('leave');c.send('leave');
});

for(const key of multiplayer)test('kick '+key+' validates host and clears membership',async t=>{
  const [a,b]=await Promise.all(['甲','乙'].map(ch=>connect(t,key,'移'+run+ch)));
  a.send('create',{name:a.name,site:1,duration:90});
  const {room:code}=await a.chat('state',m=>!!m.room);
  b.send('join',{code,id:code,name:b.name});
  await b.chat('state',m=>m.room===code);
  const roster=await a.chat('roster',m=>m.players.length===1);
  assert.equal(roster.players[0].name,b.name);
  const req={code,seat:0,name:b.name,rev:roster.version};
  b.send('kick',req);
  await b.chat('error');
  a.send('kick',{...req,code:'wrong'});
  await a.chat('error');
  a.send('kick',req);
  await b.chat('state',m=>!m.room);
  await a.chat('roster',m=>!m.players.length);
  a.send('leave');
});
