'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {once}=require('node:events');
const WS=require('../release/vendor/ws');
const ip=process.env.AUCTION_VERIFY_IP;
const port=Number(process.env.HALL_TEST_PORT||18001);
if(!ip||![18001,18002].includes(port))throw Error('Use an isolated server with AUCTION_VERIFY_IP');
const origin='http://'+ip+':'+port;
async function peer(t){
  const ws=new WS(origin.replace('http:','ws:')+'/puffer/play',{origin});
  const queue=[];
  ws.on('message',data=>queue.push(JSON.parse(data)));
  t.after(()=>ws.terminate());
  await once(ws,'open');
  return {disconnect:()=>ws.close(),send:(op,m={})=>ws.send(JSON.stringify({op,...m})),async read(timeout=5000){
    const start=Date.now();
    while(!queue.length&&Date.now()-start<timeout)await new Promise(r=>setTimeout(r,8));
    assert.ok(queue.length,'expected a server update');
    return queue.shift();
  }};
}
test('等待重连时不能开局，回座后保留头像',async t=>{
  const [a,b,c]=await Promise.all([peer(t),peer(t),peer(t)]);
  a.send('create',{name:'甲'});
  const {code}=await a.read();
  b.send('join',{name:'乙',face:6,code});
  const {ticket}=await b.read();
  await a.read();
  b.disconnect();
  assert.deepEqual((await a.read()).online,[true,false]);
  a.send('start');
  assert.equal((await a.read()).type,'error');
  c.send('resume',{ticket});
  const next=await a.read();
  assert.deepEqual(next.online,[true,true]);
  assert.equal(next.faces[1],6);
});
test('invitation, identical private views, eight advanced rounds and rematch',async t=>{
  const [a,b]=await Promise.all([peer(t),peer(t)]);
  a.send('create',{name:'船长',advanced:true});
  const {code}=await a.read();
  const link=await fetch(origin+'/?room='+code,{redirect:'manual'});
  assert.equal(link.headers.get('location'),'/puffer/?room='+code);
  b.send('join',{name:'船员',code});
  let view;
  async function read(){
    const [x,y]=await Promise.all([a.read(),b.read()]);
    assert.equal(x.type,'table');
    assert.deepEqual(x.game,y.game);
    assert.ok(x.host&&!y.host);
    view=x;
  }
  await read();
  async function chat(sender,text){
    sender.send('chat',{text});
    const [x,y]=await Promise.all([a.read(),b.read()]);
    assert.equal(x.type,'chat');
    assert.equal(x.text,text);
    assert.equal(x.mine,sender===a);
    assert.deepEqual(y,{...x,mine:sender===b});
  }
  await chat(b,'准备好了');
  async function play(op,value,actor){
    (actor??[a,b][view.game?.turn||0]).send(op,{value,rev:view.rev});
    await read();
  }
  await play('start');
  await chat(a,'开局啦');
  for(let i=0;i<8;i++){
    assert.equal(view.game.phase,'pick');
    await play('pick',1);
    assert.ok(!('answer' in view.game.question));
    await play('bid',5);
    await play('bid',10000000);
    await play('challenge');
    await play('counter');
    if(i%2){
      await play('withdraw');
      await play('bid',10000001);
      await play('challenge');
    }else await play('insist');
    assert.equal(view.game.phase,'reveal');
    assert.equal(view.game.result.double,i%2===0);
    if(!i)await chat(b,'这一轮好险');
    await play('next',null,a);
    assert.equal(view.game.phase,i===7?'end':'pick');
  }
  assert.equal(view.game.history.length,8);
  await chat(a,'再来一局');
  await play('again',null,a);
  assert.equal(view.game,null);
  await chat(b,'好');
  await play('start');
  a.send('leave');
  assert.equal((await b.read()).host,true);
  assert.equal((await b.read()).game.phase,'bid');
  b.send('leave');
});

test('private deck, host transfer, one-round reveal and a 30-round rematch',async t=>{
  for(const path of ['/puffer-extra.json','/puffer/puffer-extra.json','/puffer-deck.cjs']){
    assert.equal((await fetch(origin+path)).status,404);
  }
  const [a,b,c]=await Promise.all([peer(t),peer(t),peer(t)]);
  async function read(rounds,...clients){
    const views=await Promise.all(clients.map(client=>client.read()));
    for(const [i,view] of views.entries()){
      assert.equal(view.type,'table');
      assert.equal(view.host,i===0);
      assert.equal(view.rounds,rounds);
      assert.equal(view.rev,views[0].rev);
      assert.deepEqual(view.game,views[0].game);
    }
    return views[0];
  }
  a.send('create',{name:'原房主',rounds:12});
  const {code}=await read(12,a);
  b.send('join',{name:'新房主',code,rounds:5});
  await read(12,a,b);
  b.send('settings',{rounds:1});
  assert.match((await b.read()).message,/房主/);
  a.send('settings',{rounds:3});
  await read(3,a,b);
  c.send('join',{name:'晚到的船员',code});
  await read(3,a,b,c);
  a.send('leave');
  await read(3,b,c);
  b.send('settings',{rounds:1});
  await read(1,b,c);
  b.send('start');
  let v=await read(1,b,c);
  assert.equal(v.game.rounds,1);
  assert.equal(v.game.phase,'pick');
  b.send('settings',{rounds:8,rev:v.rev});
  assert.equal((await b.read()).type,'error');
  const index=v.game.cards.findIndex(card=>card.featured);
  assert.ok(index>=0);
  b.send('pick',{value:index,rev:v.rev});
  v=await read(1,b,c);
  assert.ok(v.game.question.text && v.game.question.unit);
  assert.doesNotMatch(JSON.stringify(v.game),/https?:|source|answer/);
  b.send('bid',{value:99999999,rev:v.rev});
  v=await read(1,b,c);
  c.send('challenge',{rev:v.rev});
  v=await read(1,b,c);
  assert.equal(v.game.phase,'reveal');
  assert.ok(v.remaining>0&&v.remaining<=9000);
  assert.equal(new URL(v.game.result.source).protocol,'https:');
  assert.deepEqual(v.game.history,[v.game.result]);
  const revealed=v.game;
  c.send('next',{rev:v.rev});
  assert.match((await c.read()).message,/房主/);
  b.send('next',{rev:v.rev});
  v=await read(1,b,c);
  assert.deepEqual(v.game,{...revealed,phase:'end'});
  b.send('again',{rev:v.rev});
  assert.equal((await read(1,b,c)).game,null);
  b.send('settings',{rounds:30});
  await read(30,b,c);
  b.send('start');
  v=await read(30,b,c);
  assert.equal(v.game.rounds,30);
  assert.equal(v.game.round,1);
  assert.deepEqual(v.game.history,[]);
  b.send('leave');
  c.send('leave');
});

test('final reveal advances on its timer after host leaves, with no duplicate points',async t=>{
  const [host,guest]=await Promise.all([peer(t),peer(t)]);
  host.send('create',{name:'船长',rounds:1});
  const {code}=await host.read();
  guest.send('join',{code,name:'水手'});
  async function both(){
    const [a,b]=await Promise.all([host.read(),guest.read()]);
    assert.deepEqual(a.game,b.game);
    return a;
  }
  await both();
  host.send('start');
  let v=await both();
  host.send('pick',{rev:v.rev,value:0});
  v=await both();
  host.send('bid',{rev:v.rev,value:99999999});
  v=await both();
  guest.send('challenge',{rev:v.rev});
  v=await both();
  assert.equal(v.game.phase,'reveal');
  assert.ok(v.remaining>8000);
  host.send('leave');
  const inherited=await guest.read();
  assert.equal(inherited.host,true);
  assert.deepEqual(inherited.game,v.game);
  const final=await guest.read(12000);
  assert.equal(final.remaining,0);
  assert.deepEqual(final.game,{...v.game,phase:'end'});
  guest.send('leave');
});
