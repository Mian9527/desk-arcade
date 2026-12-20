'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../release/public/darts/engine.js');
const play=(g,...codes)=>codes.forEach(code=>assert.ok(E.dart(g,E.point(code))));
const resume=g=>{
  const copy=E.restore(JSON.stringify(g),g.mode);
  assert.deepEqual(copy,g,'invalid save at '+JSON.stringify(g));
  return copy;
};

test('darts · clockwise order, rings, wires, bull and out of bounds',()=>{
  assert.deepEqual(E.order,[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5]);
  for(let n=1;n<=20;n++)for(const [ring,m] of [['',1],['D',2],['T',3]]){
    const h=E.hit(E.aim(n,ring));
    assert.deepEqual(h,{n,score:n*m,code:ring+n,double:ring==='D'});
  }
  for(const [r,expected] of [[0,50],[6.35,50],[6.36,25],[15.9,25],[16,20],[98.9,20],[99,60],[107,60],[107.1,20],[162,40],[170,40],[170.01,0]])
    assert.equal(E.hit({x:0,y:-r}).score,expected);
  assert.equal(E.hit({x:130,y:0}).n,6);
  assert.equal(E.hit({x:-130,y:0}).n,11);
});

test('darts · timed release and three-dart high score',()=>{
  const g=E.create(),s=E.stats(),a=E.aim(20,'T');
  assert.ok(E.throwPoint(a,680,0).y>a.y+29);
  assert.ok(E.throwPoint(a,680,1360).y<a.y-29);
  for(let t=680;t<=2040;t+=680){
    resume(g);const p=E.throwPoint(a,t,680);
    assert.equal(E.hit(p).score,60);
    assert.ok(E.dart(g,p));E.record(s,g);
  }
  assert.equal(g.phase,'end');
  assert.equal(E.sum(g),180);assert.equal(s.quick,180);assert.equal(s.rounds,1);
  assert.equal(E.dart(g,a),false);assert.equal(E.next(g),false);
  assert.equal(E.create().shots.length,0);
  assert.equal(E.restore(JSON.stringify(g),'quick'),null);
});

test('darts · clock advances only on the requested sector, including doubles, then either bull',()=>{
  let g=E.create('clock');const s=E.stats();
  play(g,'T20');assert.equal(g.target,1);
  for(let n=1;n<=21;n++){
    if(g.phase==='turn')assert.ok(E.next(g));
    g=resume(g);assert.equal(g.target,n);
    play(g,n===21?'外牛':(n%2?'T':'D')+n);E.record(s,g);
  }
  assert.equal(g.phase,'end');assert.equal(s.clock,22);
});

test('darts · 301 & 501, exact double, bust on overshoot, one remaining or single zero',()=>{
  for(const [code,left] of [['T20',40],['19',20],['20',20]]){
    const g=E.create('match');
    play(g,'T20','T20','T20');E.next(g);
    play(g,'T20','1','20');
    assert.equal(g.left[0],40);
    E.next(g);
    if(left===20)play(g,'20');
    play(g,code);assert.ok(g.bust);assert.equal(g.left[0],40);
    assert.equal(g.phase,'turn');assert.equal(E.sum(g),0);resume(g);E.next(g);
    play(g,'D20');assert.equal(g.phase,'end');assert.equal(g.bestOut,40);
  }
  const g=E.create('match',{points:501,vs:'local'});
  play(g,'1','2','3');assert.equal(g.left[0],495);
  E.next(g);assert.equal(g.player,1);resume(g);
  play(g,'T20','内牛','外牛');assert.deepEqual(g.left,[495,366]);E.next(g);
  assert.equal(g.turn,2);assert.equal(g.player,0);
});

test('darts · all checkout hints are feasible, finish with a double and respect bogey numbers',()=>{
  for(let left=2;left<=171;left++){
    const out=E.checkout(left);
    if([159,162,163,165,166,168,169,171].includes(left))assert.deepEqual(out,[]);
    else{
      assert.ok(out.length>=1&&out.length<=3);
      assert.equal(out.reduce((n,k)=>n+E.hit(E.point(k)).score,0),left);
      assert.ok(E.hit(E.point(out.at(-1))).double);
      assert.deepEqual(E.checkout(left,out.length-1),[]);
    }
  }
  assert.deepEqual(E.checkout(170),['T20','T20','内牛']);
  assert.deepEqual(E.checkout(50),['内牛']);
  assert.deepEqual(E.checkout(40),['D20']);
});

test('darts · selecting another line changes the finishing double with no extra throw',()=>{
  assert.ok(E.routes(52).length>=2);
  for(let left=2;left<=170;left++){
    const lines=E.routes(left);
    assert.equal(new Set(lines.map(r=>r.at(-1))).size,lines.length);
    for(const r of lines){
      assert.equal(r.length,E.checkout(left).length);
      assert.equal(r.reduce((n,k)=>n+E.hit(E.point(k)).score,0),left);
      assert.ok(E.hit(E.point(r.at(-1))).double);
    }
  }
});

test('darts · double-in, real CPU turns, leg breaks, both cup paths and resumable victory',()=>{
  for(const gate of [true,false]){
    let g=E.create('cup',{seed:42});
    const s=E.stats(),stages=new Set();
    for(let action=0;action<230&&g.phase!=='end';action++){
      g=resume(g);stages.add(g.stage);
      if(g.phase==='route'){
        E.choose(g,gate);
        if(g.stage===0&&gate){
          play(g,'T20');assert.equal(g.left[0],301);assert.equal(g.open[0],false);
        }
      }else if(g.phase==='play'){
        if(g.player===1){
          const p=E.computer(g);
          assert.deepEqual(p,E.computer(resume(g)));
          assert.ok(E.playCPU(g));
          assert.equal(g.shots.at(-1).x,p.x);
        }else play(g,E.plan(g)[0]);
        E.record(s,g);
      }else assert.ok(E.next(g));
    }
    assert.equal(stages.size,3);assert.equal(g.phase,'end');
    assert.ok(E.won(g));assert.equal(s.cups,1);assert.equal(g.wins[0],2);
  }
});

test('darts · AI can actually finish against a missing player, one cup rematch then elimination',()=>{
  function lose(g){
    for(let i=0;i<450;i++){
      if(g.phase==='play'){
        if(g.player===0)E.dart(g,{x:0,y:190});else E.playCPU(g);
      }else if(g.phase==='turn')E.next(g);
      else break;
    }
    assert.equal(g.left[1],0);assert.equal(E.won(g),false);
  }
  for(const level of [0,1,2])lose(E.create('match',{vs:'cpu',points:501,level,seed:55}));
  const g=E.create('cup',{seed:811});
  E.choose(g,false);lose(g);assert.equal(g.phase,'retry');resume(g);
  E.next(g);assert.equal(g.retry,false);resume(g);
  E.choose(g,true);lose(g);assert.equal(g.phase,'end');assert.equal(E.next(g),false);
});

test('darts · save corruption, turn tampering, non-finite coordinates and stats',()=>{
  const g=E.create('match');
  for(const p of [null,{}, {x:NaN,y:0},{x:'10',y:30},{x:Infinity,y:0},{x:300,y:0}])assert.equal(E.dart(g,p),false);
  play(g,'T14');resume(g);
  for(const bad of [{left:[0,0]},{turn:-5},{target:66},{phase:'leg'},{level:5},{shots:[{x:0,y:0,gain:42}]},{open:null},{mode:'cup'},{turn:1e8}])
    assert.equal(E.restore(JSON.stringify({...g,...bad}),'match'),null);
  for(const raw of [null,'{','[]','x'.repeat(5000),'{}'])assert.equal(E.restore(raw,'match'),null);
  assert.deepEqual(E.stats({quick:999,cups:-1,high:0.2}),E.stats());
});

test('darts · local asset contract and shell hooks',()=>{
  const dir=path.resolve(__dirname,'../release/public/darts');
  const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
  const html=read('index.html');
  assert.match(html,/<title>飞镖<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)/i);
  for(const file of fs.readdirSync(dir))assert.match(file,/^[a-z]+\.(html|css|js|svg)$/);
  for(const ref of [...html.matchAll(/(?:src|href)="([a-z]+\.[a-z]+)"/g)])assert.ok(read(ref[1]));
  assert.match(read('cover.svg'),/viewBox="0 0 960 720"/);
  assert.doesNotMatch(read('cover.svg'),/<text/);
  assert.match(read('game.js'),/arcade-pause/);
});

// Minimal input/RAF harness, no browser, network, real storage or screenshots.
test('darts · pointer, key, interrupted flight, pause hooks, resume and replay with storage denied',()=>{
  const vm=require('node:vm');
  const dir=path.resolve(__dirname,'../release/public/darts');
  const events=()=>({
    handlers:{},
    addEventListener(k,f){this.handlers[k]=f;},
    send(k,fields={}){this.handlers[k]({target:this,preventDefault(){},...fields});},
    closest(){return null;}
  });
  const items={},get=id=>items[id]??={...events(),setPointerCapture(){},style:{},hidden:false,setAttribute(){}};
  let frame,active=false,last;
  const root={...events(),Darts:E,ArcadeSolo:{active(v){active=v;}},
    document:{...events(),body:{classList:{toggle(){}}},getElementById:get,querySelector(){return null;}},
    DartBoard:{render(g){last=g;},resize(){},coords(e){return e.pos;}},
    requestAnimationFrame(fn){frame=fn;},ResizeObserver:class{observe(){}}
  };
  Object.defineProperty(root,'localStorage',{get(){throw new Error('unavailable');}});
  root.window=root;
  vm.runInNewContext(fs.readFileSync(path.join(dir,'game.js'),'utf8'),root);
  const click=act=>get('panel').send('click',{target:{closest:()=>({dataset:{act}})}});
  const key=code=>({code,target:{closest:()=>null}});
  let elapsed=1;
  function advance(ms){
    frame(elapsed);
    for(let t=0;t<ms;t+=20)frame(elapsed+=20);
  }
  click('quick');assert.ok(active);assert.equal(get('warning').hidden,false);
  const pointer={pos:E.aim(20,'T'),button:0,isPrimary:true,pointerId:1,pointerType:'touch'};
  const board=get('board');
  board.send('pointerdown',pointer);advance(680);board.send('pointerup',pointer);
  advance(120);root.send('arcade-pause');assert.equal(active,false);
  assert.equal(last.shots.length,0);
  click('continue');
  board.send('pointerdown',pointer);advance(680);board.send('pointerup',pointer);advance(260);
  assert.equal(E.sum(last),60);
  root.send('blur');click('home');click('quick');click('resume');
  assert.equal(last.shots.length,1);
  root.send('keydown',key('KeyB'));advance(900);assert.equal(last.shots.length,1);
  root.send('keydown',key('Space'));advance(680);root.send('keyup',key('Space'));advance(260);
  assert.equal(last.shots.length,2);
  root.document.hidden=true;root.document.send('visibilitychange');assert.equal(active,false);
  root.document.hidden=false;click('continue');
  board.send('pointerdown',pointer);advance(680);board.send('pointerup',pointer);advance(260);
  assert.equal(active,false);assert.equal(last.phase,'end');
  click('again');assert.ok(active);assert.equal(last.shots.length,0);
  root.send('keydown',key('Escape'));click('home');click('cup');click('double');
  assert.ok(active);assert.ok(last.gate);
});
