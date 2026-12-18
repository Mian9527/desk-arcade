'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../release/puffer-game.cjs'),deck=require('../release/puffer-deck.cjs');
const {PufferRooms}=require('../release/puffer-room.cjs');
const basic=(advanced=false)=>{
  const g=G.create(['甲','乙'],advanced);
  G.act(g,0,'pick',1);
  g.question.answer=50;
  return g;
};
test('only selected prompt is public until reveal, equality is safe, challenger opens',()=>{
  assert.equal(new Set(deck.map(c=>c.question)).size,deck.length);
  assert.ok(deck.every(c=>Number.isInteger(c.answer)&&c.answer>0&&c.answer<G.LIMIT));
  const g=basic();
  assert.throws(()=>G.act(g,1,'bid',42));
  assert.throws(()=>G.act(g,0,'challenge'));
  for(const value of [0,null,'1',1.5,-3,1e8])assert.throws(()=>G.act(g,0,'bid',value));
  G.act(g,0,'bid',50);
  assert.throws(()=>G.act(g,1,'bid',50));
  assert.doesNotMatch(JSON.stringify(G.view(g)),/answer|estimates|pool/);
  G.act(g,1,'challenge');
  assert.equal(g.result.loser,1);
  assert.equal(g.players[1].points,2);
  G.advance(g);
  assert.equal(g.turn,1);
  assert.equal(g.round,2);
});
test('one shell per round, counter can double a losing bluff or force a raise',()=>{
  for(const insist of [true,false]){
    const g=basic(true);
    G.act(g,0,'bid',10);
    G.act(g,1,'bid',20);
    G.act(g,0,'bid',40);
    G.act(g,1,'bid',80);
    assert.equal(g.players[1].shells,1);
    G.act(g,0,'challenge');
    G.act(g,1,'counter');
    if(insist){
      G.act(g,0,'insist');
      assert.equal(g.players[1].points,4);
    }else{
      G.act(g,0,'withdraw');
      assert.throws(()=>G.act(g,0,'challenge'));
      assert.equal(G.automatic(g)[0],'bid');
      G.act(g,0,'bid',81);
      G.act(g,1,'challenge');
      assert.equal(g.players[0].points,2);
    }
  }
});
test('at the bid ceiling a challenge cannot be blocked',()=>{
  const g=basic(true);
  G.act(g,0,'bid',G.LIMIT);
  G.act(g,1,'challenge');
  assert.equal(g.phase,'reveal');
  assert.equal(g.result.loser,0);
});
test('2 to 10 seats finish each mode with no duplicate prompts',()=>{
  for(let n=2;n<=10;n++)for(const advanced of [false,true])for(let i=0;i<12;i++){
    const g=G.create(Array.from({length:n},(_,j)=>'player'+j),advanced);
    let steps=0;
    while(g.phase!=='end'){
      assert.ok(steps++<300);
      if(g.phase==='reveal')G.advance(g);
      else G.act(g,g.turn,...G.automatic(g));
    }
    assert.equal(g.history.length,8);
    assert.equal(new Set(g.history.map(r=>r.question)).size,8);
    assert.equal(g.history.reduce((s,r)=>s+r.penalty,0),g.players.reduce((s,p)=>s+p.points,0));
  }
});
test('the final challenge reveals before results for every resolution, exactly once',()=>{
  for(const decision of ['basic','open','insist','withdraw','ceiling']){
    const g=G.create(['甲','乙'],decision!=='basic',[],1);
    const i=g.cards.findIndex(c=>c.featured);
    G.act(g,0,'pick',i);
    assert.throws(()=>G.advance(g));
    G.act(g,0,'bid',decision==='ceiling'?G.LIMIT:2);
    G.act(g,1,'challenge');
    if(decision==='open')G.act(g,0,'open');
    if(decision==='insist'||decision==='withdraw'){
      G.act(g,0,'counter');
      G.act(g,1,decision);
      if(decision==='withdraw'){
        G.act(g,1,'bid',3);
        G.act(g,0,'challenge');
      }
    }
    assert.equal(g.phase,'reveal');
    assert.equal(g.result.answer,g.question.answer);
    assert.equal(g.result.source,g.question.source);
    assert.equal(g.history.length,1);
    const before=structuredClone(G.view(g));
    G.advance(g);
    assert.deepEqual(G.view(g),{...before,phase:'end'});
    assert.throws(()=>G.advance(g));
    assert.equal(g.round,1);
  }
});
test('rooms enforce host, max seats and revision, pass ownership and clean up',t=>{
  const rooms=new PufferRooms();
  t.after(()=>rooms.close());
  const users=Array.from({length:11},()=>({readyState:1,send(s){this.last=JSON.parse(s)}}));
  const [a,b]=users;
  rooms.message(a,{op:'create',name:'A'});
  const code=a.last.code;
  for(let i=1;i<10;i++)rooms.message(users[i],{op:'join',name:'B'+i,code});
  assert.throws(()=>rooms.message(users[10],{op:'join',name:'other',code}));
  assert.throws(()=>rooms.message(b,{op:'start'}));
  rooms.message(a,{op:'start'});
  const rev=a.last.rev;
  rooms.message(a,{op:'pick',rev,value:2});
  rooms.message(a,{op:'bid',rev,value:45});
  assert.equal(a.last.game.bids.length,0);
  rooms.logout(a);
  assert.equal(b.last.host,true);
  assert.equal(b.last.me,1);
  for(const user of users)rooms.logout(user);
  assert.equal(rooms.rooms.size,0);
});
test('room chat stays private, uses the socket identity and never affects a turn',t=>{
  const rooms=new PufferRooms();
  t.after(()=>rooms.close());
  const [host,guest,other,solo,outsider]=Array.from({length:5},()=>({
    readyState:1,events:[],send(s){this.events.push(JSON.parse(s))}
  }));
  const chat=(ws,text,fields={})=>rooms.message(ws,{op:'chat',text,...fields});
  rooms.message(host,{op:'create',name:'甲'});
  const room=host.puffer;
  rooms.message(other,{op:'create',name:'其他'});
  rooms.message(solo,{op:'solo'});
  chat(solo,'不发');chat(outsider,'不发',{code:room.code});
  assert.equal(solo.events.length,1);
  assert.equal(outsider.events.length,0);
  chat(host,'入座前');
  rooms.message(guest,{op:'join',code:room.code,name:'乙'});
  assert.equal(guest.events.length,1);
  assert.doesNotMatch(JSON.stringify(guest.events),/入座前/);
  chat(guest,'  你好\n🐡 <b>  ',{name:'甲',mine:true,code:other.puffer.code});
  const received=host.events.at(-1);
  assert.deepEqual(received,{type:'chat',code:room.code,name:'乙',text:'你好 🐡 <b>',time:received.time,mine:false});
  assert.equal(guest.events.at(-1).mine,true);
  assert.equal(other.events.length,1);
  rooms.message(host,{op:'start'});
  const {rev,due,timer}=room;
  chat(guest,'换牌了',{rev:rev-1});
  assert.equal(host.events.at(-1).text,'换牌了');
  assert.equal(room.rev,rev);
  assert.equal(room.due,due);
  assert.equal(room.timer,timer);
  rooms.message(host,{op:'pick',value:0,rev});
  assert.equal(room.game.phase,'bid');
  rooms.logout(guest);
  const count=guest.events.length;
  chat(host,'离席后');
  assert.equal(guest.events.length,count);
  chat(guest,'不能再发');
  assert.equal(host.events.at(-1).text,'离席后');
});
test('chat length, blank content, throttling and recovery',t=>{
  const rooms=new PufferRooms();
  t.after(()=>rooms.close());
  const ws={readyState:1,send(s){this.last=JSON.parse(s)}};
  rooms.message(ws,{op:'create',name:'船员'});
  const chat=text=>rooms.message(ws,{op:'chat',text});
  for(const bad of [null,{},true,' ','\t\r\n','\u200b\u200d','好'.repeat(121)])assert.throws(()=>chat(bad));
  const full='🐡'.repeat(120);
  chat(full);
  assert.equal(ws.last.text,full);
  for(let i=0;i<4;i++)chat('测试'+i);
  assert.throws(()=>chat('太快'),/太快/);
  ws.chatTimes=ws.chatTimes.map(t=>t-5100);
  chat('继续');
  assert.equal(ws.last.text,'继续');
});
