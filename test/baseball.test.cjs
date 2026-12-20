'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/baseball/engine.js');
const fresh=(seed=1)=>E.fresh('nine',seed);
function repeat(s,event,n){for(let i=0;i<n;i++)E.apply(s,event)}
function roundtrip(s){assert.deepEqual(E.load(JSON.stringify(s),s.mode),s)}
function bottom(s){repeat(s,'called',9);assert.equal(s.side,1)}
test('短局起点，满贯计全分，普通再见安打只算致胜分',()=>{
  const s=E.fresh();
  assert.deepEqual([s.round,s.side,s.bases,s.outs,s.balls,s.strikes],[9,1,7,1,2,1]);
  E.apply(s,'homer');
  assert.deepEqual(s.score,[4,6]);
  assert.equal(s.stage,'done');
  assert.equal(E.pitch(s),undefined);
  assert.equal(E.apply(s,'ground'),undefined);
  const game=E.fresh();
  E.apply(game,'ball');E.apply(game,'ball');
  assert.deepEqual(game.score,[4,3]);
  E.apply(game,'triple');
  assert.deepEqual(game.score,[4,5]);
  assert.equal(game.stage,'done');
});
test('全部八种垒况四坏只推进被迫跑者，满垒保送能再见',()=>{
  for(let i=0;i<8;i++){
    const s=fresh();s.bases=i;
    repeat(s,'ball',4);
    assert.equal(s.bases,[1,3,3,7,5,7,7,7][i]);
    assert.equal(s.score[0],+(i===7));
    assert.equal(s.balls,0);assert.equal(s.order[0],1);
  }
  const n=E.fresh();repeat(n,'ball',10);
  assert.equal(n.stage,'done');assert.deepEqual(n.score,[4,5]);
});
test('两好界外不出局，挥空和看球三振，三出局重置垒况',()=>{
  const s=fresh();s.bases=6;
  repeat(s,'foul',8);assert.equal(s.strikes,2);
  assert.equal(E.apply(s,'miss'),'strikeout');
  repeat(s,'called',6);
  assert.deepEqual([s.side,s.outs,s.bases,s.strikes,s.balls,s.order[0]],[1,0,0,0,0,3]);
});
test('滚地双杀与牺牲飞球按出局数处理',()=>{
  const s=fresh();s.bases=7;
  assert.equal(E.apply(s,'ground'),'dp');
  assert.equal(s.outs,2);assert.equal(s.bases,6);
  E.apply(s,'fly');assert.equal(s.score[0],0);assert.equal(s.side,1);
  s.bases=4;assert.equal(E.apply(s,'fly'),'sac');
  assert.equal(s.score[1],1);assert.equal(s.outs,1);assert.equal(s.bases,0);
  const n=E.fresh();E.apply(n,'ground');assert.equal(n.stage,'done');
  assert.deepEqual(n.score,[4,2]);
});
test('安打后可留垒、抢垒成功或失败，抢本垒能再见',()=>{
  const s=fresh();bottom(s);E.apply(s,'single');roundtrip(s);
  assert.equal(s.risk.base,1);assert.equal(E.pitch(s),undefined);
  assert.equal(E.run(s,false),'hold');assert.equal(s.bases,1);
  E.apply(s,'single');s.seed=1;
  assert.equal(E.run(s,true),'safe');assert.equal(s.bases,5);
  E.apply(s,'double');s.seed=1500;
  assert.equal(E.run(s,true),'tag');assert.equal(s.bases,2);assert.equal(s.outs,1);
  const n=E.fresh();E.apply(n,'double');assert.deepEqual(n.score,[4,4]);
  assert.equal(n.risk.base,3);n.seed=0;
  assert.equal(E.run(n,true),'safe');assert.equal(n.stage,'done');
  assert.deepEqual(n.score,[4,5]);
});
test('九上主队领先免打，九下平局延长，两边二垒有人，延长赛可负',()=>{
  const s=fresh();bottom(s);E.apply(s,'homer');repeat(s,'called',16*9);
  assert.equal(s.round,9);assert.equal(s.side,0);assert.equal(s.stage,'done');
  const n=E.fresh();E.apply(n,'double');E.run(n,false);repeat(n,'called',6);
  assert.deepEqual([n.round,n.side,n.bases],[10,0,2]);
  E.apply(n,'homer');bottom(n);assert.equal(n.bases,2);
  repeat(n,'called',9);assert.equal(n.stage,'done');assert.deepEqual(n.score,[6,4]);
});
test('同一球可暂停重现，时机、坏球与打法改变判定',()=>{
  let homer=false,canTake=false;
  for(let i=0;i<22;i++){
    const n=E.fresh('quick',i*89351),p=E.pitch(n);
    assert.deepEqual(p,E.pitch(n));
    const copy=()=>JSON.parse(JSON.stringify(n));
    assert.equal(E.resolve(copy(),p,300),'miss');
    if(p.loc>=9){
      assert.equal(E.resolve(copy(),p),'ball');
      assert.equal(E.resolve(copy(),p,0),'foul');
      canTake=true;
    }else{
      assert.equal(E.resolve(copy(),p),'called');
      if(E.resolve(copy(),p,0,true)==='homer')homer=true;
      assert.equal(E.resolve(copy(),p,150,true),'miss');
      assert.equal(E.resolve(copy(),p,150,false),'foul');
    }
  }
  assert.ok(canTake&&homer);
});
test('投球记录与预测，拒绝过期投球和非法落点',()=>{
  const s=fresh();assert.equal(E.pitch(s,1,11),undefined);
  const p=E.pitch(s,1,3);E.resolve(s,p);
  assert.ok(E.repetition(s,1,3)>E.repetition(s,1,4));
  assert.equal(E.repetition(s,2,1),0);
  assert.equal(E.resolve(s,p),undefined);
  assert.equal(s.pitches[0],1);
});
test('赛季两胜出线，决赛胜负，重开保留前场成绩，输两场仍打满三场',()=>{
  for(const results of [[1,0,1,1],[1,1,0,0],[0,0,1]]){
    let s=E.fresh('season',57);
    for(const [i,win] of results.entries()){
      assert.equal(s.club,i);
      if(!win)E.apply(s,'homer');
      bottom(s);if(win)E.apply(s,'homer');
      repeat(s,'called',17*9);
      if(i<results.length-1){
        assert.equal(s.stage,'next');roundtrip(s);s=E.next(s);
        const old=s.results.slice();
        E.apply(s,'homer');s=E.restart(s);
        assert.deepEqual(s.results,old);assert.deepEqual(s.score,[0,0]);
      }
    }
    assert.equal(s.stage,'done');assert.equal(s.results.length,results.length);
    assert.equal(E.wins(s),results.reduce((a,b)=>a+b));
  }
});
test('存档回读、隔离及损坏存档处理',()=>{
  const n=fresh();roundtrip(n);
  for(const r of [null,'{}','{','[]',JSON.stringify(E.fresh())])assert.equal(E.load(r,'nine'),null);
  for(const bad of [{club:5},{score:[1,3]},{outs:-1},{seed:-1},{round:0},{stage:'run'},{stage:'next'},
    {history:[[3,0]]},{results:[[4,0]]},{order:[0,9]},{bases:8},{strikes:3},{lines:[[0]]}]){
    assert.equal(E.load(JSON.stringify({...n,...bad}),'nine'),null);
  }
});
test('多档对手逐球模拟完整比赛，含可续玩局面及胜负',()=>{
  const outcomes=new Set();
  for(let i=0;i<8;i++){
    let n=E.fresh('nine',101+i,i%4),turn=0;
    while(n.stage!=='done'&&turn++<600){
      if(n.stage==='run')E.run(n,n.risk.chance>=62);
      else{
        const p=E.pitch(n,turn%3,[2,0,6,8,9][turn%5]);
        const delta=p.loc>8||i===0?null:Math.sin(turn*15)*(i===1?18:111);
        E.resolve(n,p,delta,turn%3===1);
      }
      if(n.stage!=='done'&&turn%10===0)roundtrip(n);
    }
    assert.equal(n.stage,'done');assert.notEqual(n.score[0],n.score[1]);
    outcomes.add(n.score[1]>n.score[0]);
    for(let side=0;side<2;side++)assert.equal(n.lines[side].reduce((a,b)=>a+b),n.score[side]);
  }
  assert.equal(outcomes.size,2);
});

// In-memory adapters only. Exercise the frame loop without a window or a renderer.
function controller(blockStorage=false){
  const fs=require('node:fs'),vm=require('node:vm');
  const root=__dirname+'/../release/public/baseball/';
  const files=['engine.js','field.js','game.js'];
  const nodes={},events={},storage=new Map();
  let time=0,nextFrame,active=false;
  const context=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
    get:(obj,key)=>obj[key]??((...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a))})
  });
  function node(){
    return {
      children:[],classList:{toggle(){}},blur(){},setAttribute(){},addEventListener(){},
      getContext(){return context},
      set innerHTML(value){this.html=value;this.lastElementChild=node();this.firstChild={textContent:value}},
      get innerHTML(){return this.html},
      close(){this.open=false},showModal(){this.open=true},
      replaceChildren(){this.children=[]},append(...items){this.children.push(...items)}
    };
  }
  const id=x=>nodes[x]??=node();
  const env={
    document:{getElementById:id,createElement:node,querySelector:x=>x==='canvas'?id(x):null,addEventListener(k,f){events[k]=f}},
    window:{ArcadeSolo:{active(v){active=v}},addEventListener(k,f){events[k]=f}},
    requestAnimationFrame(f){nextFrame=f;return 1},cancelAnimationFrame(){nextFrame=null},
    performance:{now:()=>time},Path2D:class{},
    localStorage:{
      getItem(k){if(blockStorage)throw Error();return storage.get(k)??null},
      setItem(k,v){if(blockStorage)throw Error();storage.set(k,v)},removeItem(k){storage.delete(k)}
    }
  };
  vm.runInNewContext(files.map(k=>fs.readFileSync(root+k,'utf8')).join('\n')+
    '\nthis.api=Baseball;',env);
  return {id,storage,events,api:env.api,active:()=>active,
    press:k=>id(k).onclick(),
    choose:i=>id('modal').lastElementChild.children.at(i).onclick(),
    frame(ms){time+=ms;nextFrame?.(time)},
    key(code){events.keydown({code,target:{},preventDefault(){}})}
  };
}
test('离线帧循环覆盖投球、手动恢复、重开与拒写时的本页续玩',()=>{
  const h=controller(true);
  assert.ok(!h.active());
  h.press('nine');h.choose(0);
  assert.ok(h.active());h.key('Digit2');h.key('ArrowDown');h.key('Space');h.frame(300);
  h.events['arcade-pause']();assert.ok(!h.active());h.frame(9000);
  assert.ok(!h.active());h.choose(0);h.frame(2100);h.frame(1000);
  assert.match(h.id('feed').innerHTML,/滑球/);
  h.events.blur();h.choose(-1);assert.equal(h.id('saves').children.length,1);
  h.id('saves').children[0].onclick();assert.ok(h.active());
  h.press('pause');h.choose(3);h.choose(0);assert.ok(h.active());
  assert.match(h.id('warning').textContent,/本页/);
});
test('离线帧循环覆盖已保存跑垒、留垒、抢本垒与赛后重玩',()=>{
  for(const go of [true,false]){
    const h=controller(),s=E.fresh('quick',1);
    s.mode='nine';E.apply(s,'double');s.seed=1;
    h.storage.set('baseball.nine',JSON.stringify(s));h.press('how');h.choose(0);
    h.id('saves').children[0].onclick();h.frame(50);
    h.key(go?'KeyR':'Space');h.frame(120);h.frame(900);
    if(go){
      assert.equal(h.active(),false);assert.match(h.id('modal').innerHTML,/再见胜利/);
      h.choose(0);assert.ok(h.active());
    }else{
      assert.ok(h.active());h.key('Space');h.frame(650);h.frame(450);
      h.key('Space');h.frame(1500);h.frame(1000);assert.ok(h.active());
    }
  }
});
