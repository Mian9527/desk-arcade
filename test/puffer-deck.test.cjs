'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const deck=require('../release/puffer-deck.cjs'),G=require('../release/puffer-game.cjs');
const connected=()=>({readyState:1,send(){}});
const {PufferRooms}=require('../release/puffer-room.cjs');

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
  assert.ok(deck.length>=5117);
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

for(const solo of [true,false])test('24 distinct topics per deal and five games without repeats, '+(solo?'solo':'online'),t=>{
  const lobby=new PufferRooms(),host=connected();
  t.after(()=>lobby.close());
  lobby.message(host,{op:solo?'solo':'create',name:'小甲'});
  const r=host.puffer;
  if(!solo)lobby.message(connected(),{op:'join',code:r.code,name:'小乙'});
  const recent=[];
  for(let match=0;match<8;match++){
    if(!solo)lobby.message(host,{op:'start'});
    const g=r.game,topics=new Set();
    const available=[...g.cards,...g.pool].map(c=>c.question);
    for(const q of recent)assert.ok(!available.includes(q),q);
    for(let round=0;round<G.ROUNDS;round++){
      const v=G.view(g);
      assert.equal(v.cards.length,3);
      assert.ok(v.cards.some(c=>c.featured));
      assert.ok(!('pool' in v) && !('recent' in v));
      for(const c of v.cards){
        assert.deepEqual(Object.keys(c).sort(),['category','cost','featured']);
        assert.equal(typeof c.featured,'boolean');
        assert.ok(!topics.has(c.category),c.category);
        topics.add(c.category);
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
    const g=r.game,topics=new Set(),earlier=new Set(previous.flat());
    assert.equal(G.view(g).rounds,rounds);
    for(let i=1;i<=rounds;i++){
      assert.equal(g.round,i);
      assert.ok(g.cards.some(c=>c.featured&&c.source));
      assert.deepEqual(g.cards.map(c=>c.cost),i%4===0?[2,3,4]:[1,2,3]);
      for(const c of g.cards){
        assert.ok(!topics.has(c.category));
        assert.ok(!earlier.has(c.question));
        topics.add(c.category);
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
