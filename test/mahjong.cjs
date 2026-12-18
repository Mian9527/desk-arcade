'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const WS=require('../release/vendor/ws');
const R=require('../release/public/mahjong/rules.js');
const origin=require('./test-origin.cjs');
async function open(t){
  const ws=new WS(origin.replace('http:','ws:')+'/mahjong/play',{origin}),queue=[];
  const send=(op,body={})=>ws.send(JSON.stringify({op,...body}));
  ws.on('message',s=>queue.push(JSON.parse(s)));
  t.after(()=>{if(ws.readyState===1){send('leave');ws.close()}});
  await once(ws,'open');
  return {send,ws,queue,async next(type='room',filter=()=>true){
    const until=Date.now()+5000;
    while(Date.now()<until){
      while(queue.length){
        const msg=queue.shift();
        if(msg.type===type&&filter(msg))return msg;
        if(msg.type==='error')throw Error(msg.message);
      }
      await delay(5);
    }
    throw Error('No '+type+' message');
  }};
}
function inspect(states){
  const rev=states[0].rev;
  for(const [i,s] of states.entries()){
    assert.equal(s.me,i);
    assert.equal(s.rev,rev);
    assert.ok(!('wall'in s.game));
    assert.ok(!s.game.offer?.answers&&!s.game.offer?.choices);
    for(const [seat,p] of s.game.players.entries()){
      if(i===seat||s.game.phase==='end')assert.equal(p.hand.length,p.count);
      else{
        for(const key of ['hand','drawn','give','received','passed'])assert.ok(!(key in p));
        if(['exchange','lack'].includes(s.game.phase))assert.equal(p.lack,null);
      }
    }
    assert.deepEqual(s.game.log,states[0].game.log);
    assert.deepEqual(s.game.players.map(p=>p.total),states[0].game.players.map(p=>p.total));
  }
}
function command({game:g,me,rev}){
  const p=g.players[me],a=g.actions;
  if(a.hu)return {op:'hu',rev};
  if(g.phase==='react')return {op:a.kong?'kong':a.peng?'peng':'pass',rev};
  if(a.kongs.length)return {op:'kong',tile:a.kongs[0].t,rev};
  const id=R.suggestDiscard(p,g.red);
  assert.ok(a.legal.includes(id));
  return {op:'discard',id,rev};
}
for(const mode of ['battle','flow'])for(const red of [false,true])
test('四川麻将联机 · '+R.modes[mode]+(red?' · 红中癞子':' · 无红中')+' · 四人整局、刷新与再开',async t=>{
  const peers=await Promise.all(Array.from({length:4},()=>open(t)));
  const [a,b]=peers;
  const all=filter=>Promise.all(peers.map(p=>p.next('room',filter)));
  a.send('create',{name:'东',mode,red});
  const room=await a.next(),{code}=room;
  assert.deepEqual(room.opts,{mode,red});
  const link=await fetch(origin+'/?room='+code,{redirect:'manual'});
  assert.equal(link.headers.get('location'),'/mahjong/?room='+code);
  a.send('start');assert.match((await a.next('error')).message,/至少/);
  for(let i=1;i<=3;i++){
    peers[i].send('join',{name:'东南西北'[i],code,mode:'fake',red:!red});
    assert.deepEqual((await peers[i].next()).opts,{mode,red});
  }
  b.send('settings',{red:!red});assert.match((await b.next('error')).message,/房主/);
  a.send('start');
  let states=await all(s=>s.game?.phase==='exchange');
  inspect(states);
  const {rev,game:g}=states[0];
  assert.equal(g.left,red?59:55);
  assert.equal(g.direction,null);
  assert.equal(g.mode,mode);assert.equal(g.red,red);
  const hands=states.map(s=>s.game.players[s.me].hand);
  const sends=hands.map(h=>R.suggestExchange(h));
  a.send('exchange',{rev,ids:[hands[0][0],hands[0][0],hands[0][0]]});
  assert.match((await a.next('error')).message,/同一花色/);
  a.send('exchange',{rev,ids:sends[0]});
  const locked=await a.next();
  assert.equal(locked.game.actions,null);
  a.ws.close();await b.next('room',s=>!s.users[0].online);
  peers[0]=await open(t);
  peers[0].send('resume',{ticket:locked.ticket});
  const restored=await peers[0].next();
  assert.deepEqual(restored.game,locked.game);
  for(let i=1;i<4;i++)peers[i].send('exchange',{rev,ids:sends[i]});
  states=await all(s=>s.game.phase==='lack');
  inspect(states);
  const dir=states[0].game.direction;
  assert.ok([1,2,3].includes(dir));
  for(const [i,s] of states.entries()){
    const p=s.game.players[i];
    assert.deepEqual(p.received,sends[(i+4-dir)%4]);
    assert.deepEqual(p.hand,hands[i].filter(id=>!sends[i].includes(id)).concat(p.received).sort((a,b)=>a-b));
  }
  peers[0].send('lack',{rev,suit:0});
  assert.match((await peers[0].next('error')).message,/更新/);
  for(const [i,s] of states.entries())peers[i].send('lack',{rev:s.rev,suit:R.suggestLack(s.game.players[i].hand)});
  states=await all(s=>s.game.phase==='play');
  assert.equal(states[0].game.turn,g.dealer);
  for(let step=0;states[0].game.phase!=='end';step++){
    assert.ok(step<240);
    inspect(states);
    const actor=states.find(s=>s.game.actions);
    assert.ok(actor);
    const m=command(actor);
    peers[actor.me].send(m.op,m);
    states=await all(s=>s.rev>actor.rev);
    await delay(5);
  }
  inspect(states);
  const end=states[0].game;
  assert.equal(end.players.reduce((s,p)=>s+p.total,0),0);
  if(mode==='flow')assert.equal(end.left,0);
  else assert.ok(end.players.every(p=>p.hu<=1));
  peers[0].send('again');
  const again=await all(s=>s.handNo===2);
  inspect(again);
  assert.equal(again[0].game.phase,'exchange');assert.equal(again[0].game.left,red?59:55);
  assert.deepEqual(again[0].game.players.map(p=>p.total),end.players.map(p=>p.total));
});
test('四川麻将联机 · 房间切换玩法、权限、补位、托管、退出',async t=>{
  const [a,b,c]=await Promise.all([open(t),open(t),open(t)]);
  a.send('create',{name:'庄家'});
  const room=await a.next();
  assert.deepEqual(room.opts,{mode:'battle',red:false});
  b.send('join',{code:room.code,name:'牌友'});await b.next();
  a.send('settings',{mode:'flow',red:true});
  assert.deepEqual((await b.next()).opts,{mode:'flow',red:true});
  a.send('start');
  const s=await b.next();
  assert.equal(s.game.players.length,4);
  assert.equal(s.game.red,true);assert.equal(s.game.mode,'flow');
  c.send('join',{code:room.code,name:'旁观'});assert.match((await c.next('error')).message,/开局/);
  a.send('auto',{on:true});await b.next('room',s=>s.users[0].auto);
  a.send('leave');
  const left=await b.next('room',s=>s.host&&s.users.length===1);
  assert.equal(left.me,1);
  const waiting=await b.next('room',s=>s.game.players.filter(p=>p.ready).length===3);
  assert.equal(waiting.game.phase,'exchange');
  assert.ok(waiting.game.actions);
});
