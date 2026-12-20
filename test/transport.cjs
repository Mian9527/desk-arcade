'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const WS=require('../release/vendor/ws');
const origin=require('./test-origin.cjs');
async function connect(t,path){
  const ws=new WS(origin.replace('http:','ws:')+path,['arcade.v2'],{origin}),queue=[];
  ws.on('message',buf=>queue.push(JSON.parse(buf)));
  t.after(()=>{if(ws.readyState===1){ws.send('{"op":"leave"}');ws.close()}});
  await once(ws,'open');
  assert.equal(ws.extensions,'permessage-deflate');
  assert.equal(ws.protocol,'arcade.v2');
  return {ws,send:(op,data)=>ws.send(JSON.stringify({op,...data})),async next(check){
    const until=Date.now()+5000;
    while(Date.now()<until){
      while(queue.length){
        const m=queue.shift();
        assert.notEqual(m.type,'error',m.message);
        if(check(m))return m;
      }
      await delay(8);
    }
    throw Error('No matching event from '+path);
  }};
}
test('hall negotiates compressed scripts, respects quality weights and immutable checksums',async()=>{
  const script=async encoding=>fetch(origin+'/hall.js',{headers:{'Accept-Encoding':encoding}});
  const br=await script('gzip, br'),gzip=await script('gzip, br;q=0'),plain=await script('identity');
  assert.equal(br.headers.get('content-encoding'),'br');
  assert.equal(gzip.headers.get('content-encoding'),'gzip');
  assert.equal(plain.headers.get('content-encoding'),null);
  assert.equal(br.headers.get('vary'),'Accept-Encoding');
  const text=await br.text();
  assert.equal(await gzip.text(),text);assert.equal(await plain.text(),text);
  assert.notEqual(br.headers.get('etag'),gzip.headers.get('etag'));
  const html=await (await fetch(origin)).text(),url=origin+'/'+html.match(/thumbs\/[^"]+\.webp\?v=[a-f0-9]+/)[0];
  const img=await fetch(url);
  assert.match(img.headers.get('cache-control'),/private.*immutable/);
  assert.equal((await fetch(url,{headers:{'If-None-Match':img.headers.get('etag')}})).status,304);
  assert.doesNotMatch((await fetch(url+'x')).headers.get('cache-control'),/immutable/);
  assert.equal((await fetch(origin+'/health')).headers.get('cache-control'),'no-store');
});
for(const key of ['mahjong','gdy','banner']){
  test(key+' sends a seat ticket just once per socket and can resume a real table',async t=>{
    const path='/'+key+'/play',isRoom=m=>m.type==='room';
    const a=await connect(t,path),b=await connect(t,path);
    a.send('create',{name:'小林'});const first=await a.next(isRoom);
    assert.ok(first.ticket);
    b.send('join',{name:'小王',code:first.code});await b.next(isRoom);
    const second=await a.next(m=>isRoom(m)&&m.users.length===2);
    assert.ok(!Object.hasOwn(second,'ticket'));
    a.ws.close();await once(a.ws,'close');
    const c=await connect(t,path);c.send('resume',{ticket:first.ticket});
    const restored=await c.next(isRoom);
    assert.equal(restored.ticket,first.ticket);assert.equal(restored.code,first.code);
    c.send('leave');b.send('leave');
  });
}
test('lobby subscribes to aggregate counts without room codes',async t=>{
  const lobby=await connect(t,'/chat');
  lobby.send('chat:watch',{presence:true});
  const initial=await lobby.next(m=>m.event==='activity');
  assert.equal(Object.keys(initial.games).length,15+require('../release/cabinets.cjs').length);
  assert.deepEqual(Object.keys(initial.games.relay).sort(),['active','online','rooms']);
  assert.deepEqual(Object.keys(initial.games.fog).sort(),['active','online','rooms']);
  const extra=await connect(t,'/office/play');
  const event=await lobby.next(m=>m.event==='activity'&&m.games.office.online>=1);
  assert.deepEqual(Object.keys(event.games.office).sort(),['active','online','rooms']);
  extra.ws.close();
});
