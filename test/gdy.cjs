'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const WS=require('../release/vendor/ws');
const R=require('../release/public/gdy/rules.js');
const ip=process.env.AUCTION_VERIFY_IP,port=Number(process.env.HALL_TEST_PORT||18001);
if(!require('node:net').isIPv4(ip)||![18001,18002].includes(port))throw Error('Use an isolated test server with AUCTION_VERIFY_IP');
const origin='http://'+ip+':'+port;

async function open(t){
  const ws=new WS(origin.replace('http:','ws:')+'/gdy/play',{origin}),queue=[];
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
      await delay(4);
    }
    throw Error('No '+type+' message');
  }};
}

function compare(states){
  const publicView=states.map(({game,me},i)=>{
    assert.equal(me,i);
    assert.ok(!('deck' in game));
    const players=game.players.map(({hand,fresh,...p},seat)=>{
      if(seat===me||game.phase==='end')assert.equal(hand.length,p.count);
      else{assert.equal(hand,undefined);assert.equal(fresh,undefined)}
      return p;
    });
    return {...game,players};
  });
  publicView.forEach((view,i)=>{
    assert.deepEqual(publicView[0],view);
    assert.equal(states[0].rev,states[i].rev);
  });
}

test('干瞪眼联机 · 邀请、聊天隔离、刷新回座、完整打牌、积分和赢家坐庄',async t=>{
  const [a,b,c]=await Promise.all([open(t),open(t),open(t)]);
  a.send('create',{name:'庄周',seconds:0,all:true,forced:true});
  const {code}=await a.next();
  assert.match(code,/^\d{4}$/);
  const link=await fetch(origin+'/?room='+code,{redirect:'manual'});
  assert.equal(link.headers.get('location'),'/gdy/?room='+code);
  a.send('start');assert.match((await a.next('error')).message,/至少/);
  b.send('join',{name:'庄周',code});assert.match((await b.next('error')).message,/重复/);
  b.send('join',{name:'蝴蝶',code,autoFace:true});
  const joined=await b.next();await a.next();
  assert.equal(joined.opts.all,true);
  assert.equal(joined.host,false);
  b.send('start');assert.match((await b.next('error')).message,/房主/);
  c.send('create',{name:'隔壁'});await c.next();
  b.send('chat',{text:'打完再来一盘'});
  const [seen,sent]=await Promise.all([a.next('chat'),b.next('chat')]);
  assert.equal(seen.text,'打完再来一盘');assert.equal(seen.mine,false);assert.equal(sent.mine,true);
  a.send('start');
  const before=await Promise.all([a.next(),b.next()]);
  compare(before);
  assert.equal(before[0].game.left,43);assert.equal(before[0].game.deckSize,54);
  const dealer=before[0].game.dealer;
  assert.equal(before[dealer].game.players[dealer].hand.length,6);
  // Reconnect the non-leading seat so that the opening hand cannot advance.
  const clients=[a,b],guest=1-dealer;
  clients[guest].ws.close();await clients[dealer].next('room',s=>!s.users[guest].online);
  clients[guest]=await open(t);
  clients[guest].send('resume',{ticket:before[guest].ticket});
  let states=await Promise.all(clients.map(p=>p.next('room',s=>s.users.every(u=>u.online))));
  compare(states);
  assert.deepEqual(states[guest].game,before[guest].game);
  clients[guest].send('pass',{rev:states[0].rev});
  assert.match((await clients[guest].next('error')).message,/还没轮到/);
  clients[dealer].send('play',{cards:[54],rev:states[0].rev});
  assert.match((await clients[dealer].next('error')).message,/选择/);
  clients[dealer].send('pass',{rev:states[0].rev-1});
  assert.match((await clients[dealer].next('error')).message,/变动/);
  let held=false;
  for(let step=0;states[0].game.phase==='play';step++){
    assert.ok(step<110);
    const {game,opts,rev}=states[0],seat=game.turn;
    const hand=states[seat].game.players[seat].hand;
    const pick=R.suggest(hand,game.top,opts)[0];
    if(pick)clients[seat].send('play',{rev,cards:pick.cards,key:pick.key});
    else {
      if(!held){
        await delay(1050);
        assert.ok(clients.every(c=>!c.queue.some(m=>m.type==='room'&&m.rev>rev)));
        held=true;
      }
      clients[seat].send('pass',{rev});
    }
    states=await Promise.all(clients.map(p=>p.next('room',s=>s.rev>rev)));
    compare(states);
    await delay(16);
  }
  const final=states[0].game;
  assert.equal(final.players[0].delta+final.players[1].delta,0);
  assert.equal(c.queue.some(m=>m.type==='chat'),false);
  assert.equal(states[0].canAgain,true);
  clients[0].send('again');
  const again=await Promise.all(clients.map(p=>p.next()));
  compare(again);
  assert.equal(again[0].handNo,2);
  if(final.winner>=0)assert.equal(again[0].game.dealer,final.winner);
  assert.deepEqual(again[0].game.players.map(p=>p.total),final.players.map(p=>p.total));
  clients[0].send('leave');
  assert.equal((await clients[1].next()).host,true);
});

test('干瞪眼联机 · 六位真人满桌、房主转交、电脑补位和桌规同步',async t=>{
  const peers=await Promise.all(Array.from({length:7},()=>open(t)));
  const [a,b]=peers;
  a.send('create',{name:'玩家0'});const {code}=await a.next();
  for(let i=1;i<=6;i++){
    peers[i].send('join',{code,name:'玩家'+i,autoFace:true});
    if(i<6)assert.equal((await peers[i].next()).users.length,i+1);
    else assert.match((await peers[i].next('error')).message,/已满/);
  }
  a.send('leave');
  await b.next('room',s=>s.host&&s.users.length===5);
  b.send('settings',{seconds:45,fill:6,short:true,wildTwo:false});
  const opts=(await peers[5].next('room',s=>s.opts.short)).opts;
  assert.equal(opts.seconds,undefined);assert.equal(opts.wildTwo,false);
  b.send('start');
  const {game}=await b.next('room',s=>s.game);
  assert.equal(game.players.length,6);assert.equal(game.left,77);assert.equal(game.deckSize,108);
  assert.equal(game.players.filter(p=>p.hand).length,1);
  peers[6].send('join',{code,name:'迟到'});
  assert.match((await peers[6].next('error')).message,/已经开局/);
});

for(const n of [5,6])test('干瞪眼联机 · '+n+' 人双副牌整局与再开',async t=>{
  const peers=await Promise.all(Array.from({length:n},()=>open(t)));
  peers[0].send('create',{name:'牌友0',all:true,forced:true});
  const {code}=await peers[0].next();
  for(let i=1;i<n;i++){
    peers[i].send('join',{name:'牌友'+i,code});
    await peers[i].next();
  }
  peers[0].send('start');
  let states=await Promise.all(peers.map(p=>p.next('room',s=>s.game)));
  assert.equal(states[0].game.left,n===5?82:77);
  for(let i=0;;i++){
    compare(states);
    const {game,rev,opts}=states[0];
    assert.equal(game.deckSize,108);
    const ids=states.flatMap(({game,me})=>game.players[me].hand).concat(game.log.flatMap(e=>e.move?.cards||[]));
    assert.equal(ids.length,108-game.left);
    assert.equal(new Set(ids).size,ids.length);
    if(game.phase==='end')break;
    assert.ok(i<648);
    const turn=game.turn,hand=states[turn].game.players[turn].hand;
    const move=R.suggest(hand,game.top,opts)[0];
    if(move)peers[turn].send('play',{rev,cards:move.cards,key:move.key});
    else peers[turn].send('pass',{rev});
    states=await Promise.all(peers.map(p=>p.next('room',s=>s.rev>rev)));
    await delay(4);
  }
  assert.equal(states[0].game.players.reduce((sum,p)=>sum+p.delta,0),0);
  peers[0].send('again');
  const fresh=await Promise.all(peers.map(p=>p.next('room',s=>s.handNo===2)));
  compare(fresh);
  assert.equal(fresh[0].game.left,108-5*n-1);
});
