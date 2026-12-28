'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const deck=require('../release/puffer-deck.cjs'),G=require('../release/puffer-game.cjs');
const {PufferRooms}=require('../release/puffer-room.cjs');
const connected=()=>({readyState:1,send(){}});

test('puffer questions are distinct, fit the table and have playable answers',()=>{
  const prompts=new Set(),topics=new Map();
  for(const {category,question,unit,answer} of deck){
    const key=question.normalize('NFKC').replace(/[\s\p{P}]/gu,'');
    assert.ok(!prompts.has(key),question);
    prompts.add(key);
    topics.set(category,(topics.get(category)||0)+1);
    assert.ok(category && category.length<=5 && unit.length<=5,question);
    assert.ok(question.includes('？') && question.length<=45,question);
    assert.doesNotMatch(category+question+unit,/[<>&\p{Cc}]/u);
    assert.ok(Number.isSafeInteger(answer) && answer>0 && answer<=G.LIMIT,question);
  }
  assert.ok(deck.length>=6000);
  assert.ok([...topics.values()].filter(n=>n>5).length>=3*G.MAX_ROUNDS);
  const special=deck.filter(q=>q.featured);
  assert.ok(new Set(special.map(q=>q.category)).size>=G.MAX_ROUNDS);
  for(const q of special)assert.equal(new URL(q.source).protocol,'https:');
});

test('the 4000-card expansion has traceable answers and enough curiosities for five rematches',()=>{
  const {topics,sources}=require('../release/puffer-extra.json');
  const cards=topics.flatMap(t=>t.rows);
  assert.equal(cards.length,4000);
  assert.equal(new Set(cards.map(c=>c[0])).size,4000);
  assert.equal(new Set(topics.map(t=>t.category)).size,topics.length);
  assert.ok(topics.filter(t=>t.featured&&t.rows.length>5).length>=G.MAX_ROUNDS);
  const used=new Set(),byText=new Map(deck.map(q=>[q.question,q]));
  for(const [question,unit,answer,ref] of cards){
    const url=new URL(sources[ref]);
    assert.equal(url.protocol,'https:');
    assert.ok(!url.username&&!url.password);
    assert.equal(byText.get(question)?.source,sources[ref]);
    assert.equal(byText.get(question)?.answer,answer);
    assert.equal(byText.get(question)?.unit,unit);
    used.add(ref);
  }
  assert.deepEqual(used,new Set(Object.keys(sources)));
  for(const [ref,unit,answer] of [['gr2011','厘米',919],['gr2453','条',96],['gr560','毫秒',40190]]){
    const row=cards.find(r=>r[3]===ref);
    assert.deepEqual(row.slice(1,3),[unit,answer]);
  }
});

test('every card hides its answer until challenged and settles an exact bid correctly',()=>{
  for(const q of deck){
    const g=G.create(['甲','乙'],false);
    g.cards[0]={...q,cost:1};
    G.act(g,0,'pick',0);
    G.act(g,0,'bid',q.answer);
    const v=G.view(g);
    assert.deepEqual(v.question,{text:q.question,category:q.category,unit:q.unit,cost:1});
    assert.equal(v.result,null);
    assert.deepEqual(v.history,[]);
    assert.doesNotMatch(JSON.stringify(v),/https?:|source|featured|answer/);
    G.act(g,1,'challenge');
    const result=G.view(g).result;
    assert.equal(result.answer,q.answer);
    assert.equal(result.unit,q.unit);
    assert.equal(result.source,q.source);
    assert.equal(result.loser,1);
  }
});

for(const solo of [true,false])test('24 distinct prompts per deal and five games without repeats, '+(solo?'solo':'online'),t=>{
  const lobby=new PufferRooms(),host=connected();
  t.after(()=>lobby.close());
  lobby.message(host,{op:solo?'solo':'create',name:'小甲'});
  const r=host.puffer;
  if(!solo)lobby.message(connected(),{op:'join',code:r.code,name:'小乙'});
  const recent=[];
  for(let match=0;match<8;match++){
    if(!solo)lobby.message(host,{op:'start'});
    const g=r.game;
    const available=[...g.cards,...g.pool].map(c=>c.question);
    assert.equal(new Set(available).size,24);
    for(const q of recent)assert.ok(!available.includes(q),q);
    for(let round=0;round<G.ROUNDS;round++){
      const v=G.view(g);
      assert.equal(v.cards.length,3);
      assert.ok(v.cards.some(c=>c.featured));
      assert.ok(!('pool' in v) && !('recent' in v));
      for(const c of v.cards){
        assert.deepEqual(Object.keys(c).sort(),['category','cost','featured']);
        assert.equal(typeof c.featured,'boolean');
      }
      G.act(g,g.turn,'pick',round%3);
      assert.ok(!('answer' in G.view(g).question));
      G.act(g,g.turn,'bid',g.question.answer);
      G.act(g,g.turn,'challenge');
      assert.equal(G.view(g).result.answer,g.question.answer);
      recent.push(g.question.question);
      assert.equal(g.phase,'reveal');
      G.advance(g);
    }
    assert.equal(g.phase,'end');
    if(recent.length>G.ROUNDS*5)recent.splice(0,G.ROUNDS);
    lobby.message(host,{op:'again',rev:r.rev});
    assert.deepEqual(r.recent.flat(),recent);
  }
});

test('variable lengths, tide rounds, one oddity per hand, no repeats through five complete games',t=>{
  const rooms=new PufferRooms(),a=connected(),b=connected();
  t.after(()=>rooms.close());
  rooms.message(a,{op:'create',name:'甲'});
  const r=a.puffer;
  rooms.message(b,{op:'join',code:r.code,name:'乙'});
  const previous=[];
  for(const rounds of [30,30,30,30,30,30,1,3,12,2,30]){
    rooms.message(a,{op:'settings',rounds});
    rooms.message(a,{op:'start'});
    const g=r.game,questions=new Set(),earlier=new Set(previous.flat());
    assert.equal(G.view(g).rounds,rounds);
    for(let i=1;i<=rounds;i++){
      assert.equal(g.round,i);
      assert.ok(g.cards.some(c=>c.featured&&c.source));
      assert.deepEqual(g.cards.map(c=>c.cost),i%4===0?[2,3,4]:[1,2,3]);
      for(const c of g.cards){
        assert.ok(!questions.has(c.question));
        assert.ok(!earlier.has(c.question));
        questions.add(c.question);
      }
      G.act(g,g.turn,'pick',i%3);
      G.act(g,g.turn,'bid',1);
      G.act(g,g.turn,'challenge');
      assert.equal(g.phase,'reveal');
      rooms.message(a,{op:'next',rev:r.rev});
      assert.equal(g.phase,i===rounds?'end':'pick');
    }
    assert.equal(g.history.length,rounds);
    previous.push(g.history.map(x=>x.question));
    if(previous.length>5)previous.shift();
    rooms.message(a,{op:'again',rev:r.rev});
    assert.equal(r.rounds,rounds);
    assert.deepEqual(r.recent,previous);
  }
});

test('round count is validated, host-controlled, locked at start, and retained in solo',t=>{
  const rooms=new PufferRooms(),a=connected(),b=connected(),s=connected();
  t.after(()=>rooms.close());
  for(const rounds of [-1,0,31,1.5,'5',false,null,NaN,Infinity]){
    assert.throws(()=>rooms.message(a,{op:'create',name:'甲',rounds}),/轮/);
  }
  assert.equal(rooms.rooms.size,0);
  rooms.message(a,{op:'create',name:'甲'});
  const r=a.puffer;
  assert.equal(r.rounds,8);
  rooms.message(b,{op:'join',code:r.code,name:'乙',rounds:2});
  assert.throws(()=>rooms.message(b,{op:'settings',rounds:2}),/房主/);
  rooms.message(a,{op:'settings',rounds:11});
  assert.throws(()=>rooms.message(a,{op:'settings',rounds:100,size:8,advanced:true}),/轮/);
  assert.equal(r.size,0);
  assert.equal(r.advanced,false);
  rooms.message(a,{op:'start',rounds:1});
  assert.throws(()=>rooms.message(a,{op:'settings',rounds:5,rev:r.rev}));
  assert.equal(r.game.rounds,11);
  rooms.message(s,{op:'solo',rounds:1});
  const solo=s.puffer;
  G.act(solo.game,0,'pick',1);
  G.act(solo.game,0,'bid',42);
  G.act(solo.game,1,'challenge');
  assert.equal(solo.game.phase,'reveal');
  rooms.message(s,{op:'next',rev:solo.rev});
  assert.equal(solo.game.phase,'end');
  rooms.message(s,{op:'again',rev:solo.rev});
  assert.equal(solo.game.rounds,1);
  assert.equal(solo.game.phase,'pick');
});
test('puffer reconnect restores a private seat without restarting the turn',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const rooms=new PufferRooms();
  t.after(()=>rooms.close());
  const client=()=>({readyState:1,send(s){this.last=JSON.parse(s)}});
  const a=client(),b=client(),back=client(),stranger=client();
  rooms.message(a,{op:'create',name:'甲'});
  rooms.message(b,{op:'join',name:'乙',code:a.last.code});
  rooms.message(a,{op:'start'});
  const {ticket,rev,game}=a.last, timer=a.puffer.timer;
  assert.notEqual(ticket,b.last.ticket);
  assert.ok(!JSON.stringify(b.last).includes(ticket));
  a.readyState=3;
  rooms.logout(a);
  rooms.message(stranger,{op:'resume',ticket:'invalid'});
  assert.equal(stranger.last.type,'expired');
  rooms.message(back,{op:'resume',ticket});
  assert.equal(back.last.host,true);
  assert.equal(back.last.me,0);
  assert.equal(back.last.rev,rev);
  assert.deepEqual(back.last.game,game);
  assert.equal(back.puffer.timer,timer);
  rooms.message(back,{op:'leave'});
  rooms.message(stranger,{op:'resume',ticket});
  assert.equal(stranger.last.type,'expired');
  assert.equal(b.last.host,true);
  b.readyState=3;
  rooms.logout(b);
  t.mock.timers.tick(89999);
  assert.equal(rooms.rooms.size,1);
  t.mock.timers.tick(1);
  assert.equal(rooms.rooms.size,0);
  assert.equal(rooms.tickets.size,0);
});

test('categories may repeat, while scenario families stay distinct and records stay in the curiosity slot',t=>{
  t.mock.method(Math,'random',()=>0);
  const g=G.create(['甲','乙'],false,[],30);
  const cards=[...g.cards,...g.pool];
  assert.equal(new Set(cards.map(c=>c.question)).size,90);
  assert.ok(new Set(cards.map(c=>c.category)).size<90);
  const families=cards.map(c=>c.family).filter(Boolean);
  assert.equal(new Set(families).size,families.length);
  assert.equal(cards.filter(c=>c.scenario).length,60);
  assert.equal(cards.filter(c=>c.featured).length,30);
  assert.ok(cards.every(c=>!c.source?.includes('guinnessworldrecords.com')||c.featured));
});

test('puffer keeps guessing questions instead of arithmetic story templates',()=>{
  const banned=/原路空车返回|往返跑了几公里|最内道跑七圈半|每过一关扣一半|每升一级用时翻倍|七打半一共多少枚|两段各一刻钟|天工资|每天翻倍|一折再打一折/;
  for(const card of deck){
    assert.doesNotMatch(card.question,banned);
    assert.ok(!['船长心算','度量工坊','几何乐园','日历谜题','工位日常','幸运数字','河豚谜局'].includes(card.category));
    if(card.scenario&&card.source)assert.equal(new URL(card.source).protocol,'https:');
  }
  assert.equal(deck.find(c=>c.question.includes('“分行李”'))?.answer,2);
  assert.equal(deck.find(c=>c.category==='高龄出战'&&c.question.includes('拔河'))?.answer,45);
  assert.ok(deck.filter(c=>c.scenario&&c.answer<=5).length>=400);
});
