'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const G=require('../release/public/golf/engine.js');
const zero={x:0,y:0};
const miss={club:0,dir:Math.PI,power:1};
const restore=s=>G.restore(JSON.stringify(s));
const player=s=>s.players[s.turn];
function perfect(s){
  const c=G.course(s);
  return G.play(s,G.computer(c,player(s).pos),0);
}

test('entry, chat order, isolated assets and store',()=>{
  const root=path.join(__dirname,'../release/public/golf');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/<title>海湾高尔夫<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>\s+<script defer src="engine.js">/);
  assert.match(html,/href="\/"/);
  assert.doesNotMatch(html,/\son\w+=|https?:|<script>/);
  for(const file of fs.readdirSync(root))assert.match(file,/^[a-z]+\.(js|css|html|svg)$/);
  const game=fs.readFileSync(path.join(root,'game.js'),'utf8');
  for(const [,id] of game.matchAll(/(?:\$|hide|label)\('([a-z]+)'/g))assert.ok(html.includes('id="'+id+'"'),id);
  assert.match(game,/G.archive/);
  assert.doesNotMatch(game,/KeyB/);
});

test('prefixed storage falls back to the current page on denial, including failed removal',()=>{
  const items=new Map(),warnings=[];
  const store={getItem:key=>items.get(key),setItem:(key,v)=>items.set(key,v),removeItem:key=>items.delete(key)};
  let deny=false;
  const access=()=>{if(deny)throw Error('denied');return store};
  const first=G.archive(access,text=>warnings.push(text));
  const s=G.create('tour','three',0,1219);
  first.write('tour',JSON.stringify(s));
  assert.ok(items.has('golf-bay-v1-tour'));
  const second=G.archive(access,text=>warnings.push(text));
  assert.deepEqual(G.restore(second.read('tour')),s);
  deny=true;
  assert.equal(second.read('sound'),null);
  G.play(s,miss);
  second.write('tour',JSON.stringify(s));
  assert.deepEqual(G.restore(second.read('tour')),s);
  second.write('tour',null);
  assert.equal(second.read('tour'),null);
  assert.equal(warnings.length,3);
  deny=false;second.write('tour',null);
  assert.equal(items.size,0);
});

test('18 distinct holes per route, playable tees, greens and two real options on forked fairways',()=>{
  for(const route of [0,1]){
    const s=G.create('tour','solo',route,44),names=new Set();
    assert.equal(G.parSum(s),71);
    for(s.hole=0;s.hole<18;s.hole++){
      const c=G.course(s);names.add(c.name);
      assert.equal(G.terrain(c,c.tee),'球道');
      assert.equal(G.terrain(c,c.pin),'果岭');
      assert.equal(G.terrain(c,c.sand[0]),'沙坑');
      if(c.split){
        assert.ok(G.dist(c.path(.58),c.path(.58,true))>40);
        for(const branch of [true,false])assert.notEqual(G.terrain(c,c.path(.58,branch)),'水域');
      }
      const other=G.course({...s,route:1-route});
      assert.notEqual(c.size,other.size);
      assert.ok(c.path(.5).y*other.path(.5).y<0);
    }
    assert.equal(names.size,18);
  }
});

test('wind changes carry, timing changes side and distance, invalid shots rejected',()=>{
  const c=G.course(G.create()),p=c.tee,aim=G.aimAt(c,p,c.pin);
  c.wind=zero;
  const calm=G.shoot(c,p,aim);
  assert.ok(G.dist(calm.carry,c.pin)<.01);
  assert.ok(G.shoot(c,p,aim,.4).carry.y>0);
  assert.ok(G.shoot(c,p,aim,-.4).carry.y<0);
  assert.ok(G.shoot(c,p,aim,-.4).carry.x<calm.carry.x);
  c.wind={x:0,y:6};
  assert.ok(G.shoot(c,p,aim).carry.y>5);
  for(const bad of [{power:0},{power:1.1},{dir:Infinity},{club:5},{club:7}])
    assert.throws(()=>G.shoot(c,p,{...aim,...bad}));
  assert.throws(()=>G.shoot(c,p,aim,NaN));
});

test('bunker stops roll and restricts recovery, rough reduces range',()=>{
  const c=G.course(G.create('tour'));c.wind=zero;
  const p=c.sand[0],shot=G.shoot(c,c.tee,G.aimAt(c,c.tee,p));
  assert.equal(shot.lie,'沙坑');
  assert.equal(G.dist(shot.end,shot.carry),0);
  assert.deepEqual(G.ranges(c,p),[0,0,0,0,51,0]);
  assert.notEqual(G.shoot(c,p,G.aimAt(c,p,c.pin)).lie,'沙坑');
  const rough={x:c.size+32,y:0};
  assert.equal(G.terrain(c,rough),'长草');
  assert.equal(G.ranges(c,rough)[0],0);
  assert.ok(G.ranges(c,rough)[1]<G.ranges(c,c.tee)[1]);
});

test('putts read slope, ignore wind and can run over a hole',()=>{
  const c=G.course(G.create('tour')),p={x:c.size-15,y:0},aim=G.aimAt(c,p,c.pin);
  assert.equal(aim.club,5);
  c.slope={x:0,y:1};
  const curved=G.shoot(c,p,aim);
  assert.ok(curved.end.y>2&&!curved.sunk);
  c.wind={x:99,y:20};
  assert.deepEqual(G.shoot(c,p,aim),curved);
  assert.ok(G.shoot(c,p,G.computer(c,p)).sunk);
  c.slope=zero;
  assert.ok(G.shoot(c,p,aim).sunk);
  assert.ok(!G.shoot(c,p,{...aim,power:1}).sunk);
});

test('short contest rotates four players, water limit, outright winner, tied and solo outcomes',()=>{
  const s=G.create('near','four',1,1219),order=[],holes=new Set();
  while(!s.done){
    order.push(s.turn);holes.add(G.course(s).name);
    if(s.turn)assert.equal(G.play(s,miss).score,60);
    else assert.ok(perfect(s).distance<1);
  }
  assert.equal(holes.size,3);
  assert.deepEqual(order,[0,1,2,3,1,2,3,0,2,3,0,1]);
  assert.deepEqual(G.result(s).winners,[s.players[0]]);
  assert.throws(()=>G.play(s,miss));
  const tie=G.create('near','two');
  while(!tie.done)G.play(tie,miss);
  assert.equal(G.result(tie).winners.length,2);
  for(const win of [true,false]){
    const single=G.create('near','solo',0,8);
    while(!single.done)win?perfect(single):G.play(single,miss);
    assert.equal(G.result(single).win,win);
  }
});

test('stroke penalty, player skipping, cap and fresh restart',()=>{
  const s=G.create('tour','two',0,1219);
  const original=structuredClone(s);
  const wet=G.play(s,miss);
  assert.ok(wet.wet);assert.equal(s.players[0].strokes,2);
  assert.deepEqual(s.players[0].pos,zero);
  assert.ok(perfect(s).sunk);
  assert.deepEqual(restore(s),s);
  assert.equal(s.turn,0);
  for(let i=0;i<2;i++){G.play(s,miss);assert.equal(s.turn,0)}
  assert.ok(G.play(s,miss).capped);
  assert.deepEqual(s.players[0].card,[8]);
  assert.equal(s.turn,1);assert.equal(s.hole,1);
  assert.deepEqual(G.create(s.mode,s.group,s.route,s.seed),original);
});

test('two full tours with normal computer accuracy, per-stroke reload and valid finishes',()=>{
  for(const route of [0,1]){
    let s=G.create('tour','cpu',route,1219);
    const scores=[[],[]];
    while(!s.done){
      const c=G.course(s),p=player(s).pos,i=s.turn;
      const shot=G.play(s,i?G.computer(c,p):G.suggest(c,p),i?G.cpuError(s):0);
      assert.ok(!shot.capped,c.name);
      if(shot.score!==undefined){assert.ok(shot.sunk);scores[i].push(shot.score)}
      if(!s.done){
        const copy=restore(s);
        assert.deepEqual(copy,s);s=copy;
      }
    }
    assert.deepEqual(s.players.map(a=>a.card),scores);
    assert.ok(s.players.every(a=>a.card.length===18&&G.total(a)<=85));
    assert.equal(G.result(s).low,Math.min(...s.players.map(G.total)));
    assert.equal(restore(s),null);
  }
});

test('reject corrupt, impossible, out-of-bounds or incompatible saves',()=>{
  const s=G.create('tour','solo',1,15);
  assert.deepEqual(restore(s),s);
  for(const raw of ['null','{','[]','undefined',''])assert.equal(G.restore(raw),null);
  for(const patch of [{v:2},{hole:18},{turn:-1},{players:[]},{seed:1.5},{mode:'near'},{group:'__proto__'},{route:8}])
    assert.equal(restore({...s,...patch}),null);
  for(const patch of [{pos:{x:500,y:-200}},{pos:null},{strokes:12},{card:[1]},{card:[0]},{pos:{x:1,y:1}}])
    assert.equal(restore({...s,players:[{...player(s),...patch}]}),null);
  s.players[0].name='tampered';
  assert.equal(restore(s).players[0].name,'球手 1');
});
