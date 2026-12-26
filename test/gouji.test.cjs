'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/gouji/engine.js');
const fs=require('node:fs');
const vm=require('node:vm');
function fixture(hands,mode='coast'){
  const s=E.start(mode,35);
  hands.forEach((h,i)=>{if(h)s.hands[i]=h});
  return s;
}
function passTo(s,i){
  for(let j=0;s.turn!==i&&j<6;j++)E.act(s,'pass');
  assert.equal(s.turn,i);
}
test('六人发牌和新局隔离',()=>{
  for(const [mode,t] of Object.entries(E.tables)){
    const s=E.start(mode,444);
    assert.deepEqual(s.hands.map(h=>h.length),Array(6).fill(t.size));
    if(mode!=='quick')for(let r=3;r<=17;r++)assert.equal(s.hands.flat().filter(n=>n===r).length,r>15?4:16);
    if(mode==='coast')for(const h of s.hands)assert.ok(h.includes(3)&&h.includes(4));
    const copy=E.start(mode,444);
    E.act(s,E.moves(s)[0]);
    assert.deepEqual(E.start(mode,444),copy);
    assert.notDeepEqual(s,copy);
  }
});
test('够级门槛、贴钱、挂王、同张数、不能越权',()=>{
  for(const [r,n] of [[10,5],[11,4],[12,3],[13,2],[14,2],[15,1],[16,1],[17,1]]){
    assert.ok(E.shape(Array(n).fill(r)).enough);
    if(n>1)assert.equal(E.shape(Array(n-1).fill(r)).enough,false);
  }
  assert.equal(E.shape([4,5,15]),null);
  assert.equal(E.shape([13,15]).pure,false);
  assert.equal(E.shape([13,15]).enough,true);
  const wins=(a,b)=>E.beats(E.shape(a),E.shape(b));
  assert.ok(wins([7,7],[6,15]));
  assert.ok(wins([7,17],[6,16]));
  assert.ok(!wins([8,8],[6,16]));
  assert.ok(!wins([8,17,17],[6,6,17]));
  assert.ok(!wins([7],[6,6]));
  const s=fixture([[3,4,4,5,5,6],[3,7]]);
  for(const x of [[3],[4],[5,5,5],[5,6],'pass','wait',[]])assert.throws(()=>E.act(s,x));
  E.act(s,[5,5]);
  assert.throws(()=>E.act(s,[7]));
});
test('纯够级站住后有窗口，贴钱和延迟出 4 均无效',()=>{
  for(const pair of [[13,13],[13,15]]){
    const s=fixture([[3,4,4,5,...pair]]);
    E.act(s,pair);
    assert.equal(s.turn,3);
    E.act(s,'pass');
    assert.equal(s.chance,pair[1]===13?0:-1);
    E.act(s,[4,4]);
    assert.equal(s.open[0],pair[1]===13);
  }
  const s=fixture([[3,4,5,14,14]]);
  E.act(s,[14,14]);E.act(s,'pass');E.act(s,[5]);passTo(s,0);E.act(s,[4]);
  assert.equal(s.open[0],false);
});
test('让牌回手、已过对头仍可应够级，四户解除限制',()=>{
  const s=fixture([[5,9],null,null,[6,7]],'cup');
  E.act(s,[5]);passTo(s,3);E.act(s,'wait');passTo(s,3);
  assert.ok(!E.canWait(s));
  E.act(s,[6]);
  const t=fixture([[3,5],[3,6,16],null,null,[3,7,17]],'cup');
  t.passed=[4];E.act(t,[5]);E.act(t,[16]);
  passTo(t,4);
  E.act(t,[17]);
  const u=fixture([[3,14,14]],'cup');u.out=[4,5];E.act(u,[14,14]);
  assert.ok(E.melee(u));assert.equal(u.turn,1);assert.ok(!E.duel(u));
});
test('烧成、烧途挂王约束、解烧、余王不足',()=>{
  const setup=()=>{
    const s=fixture([[3,13,13],[3,8,14,14,17],null,null,[3,15,15]]);
    s.open[1]=true;E.act(s,[13,13]);assert.ok(E.fireTurn(s));
    E.act(s,[14,14]);return s;
  };
  const s=setup();
  passTo(s,1);
  assert.throws(()=>E.act(s,[8]));
  E.act(s,[8,17]);passTo(s,1);E.act(s,[3]);
  assert.deepEqual(s.debts,[{from:0,to:1,type:'闷'},{from:0,to:1,type:'烧'}]);
  const t=setup();passTo(t,4);E.act(t,[15,15]);assert.equal(t.burning,null);
  const u=fixture([[3,13,13],[3,5,6,14,14,17]]);
  u.open[1]=true;E.act(u,[13,13]);assert.throws(()=>E.act(u,[14,14]));
});
test('名次相抵、平分、两桌串三户与进贡不转送',()=>{
  assert.equal(E.score([0,2,4,1,3,5],'coast').earned[0],12);
  assert.equal(E.score([1,3,5,2,4,0],'cup').earned[1],8);
  assert.deepEqual(E.score([1,0,3,4,2,5],'cup').earned,[0,0]);
  const h=[[3,5,6,16,17],[3,5,15],[3,6],[],[],[]];
  const report=E.tribute(h,[{from:0,to:1,type:'点'},{from:1,to:0,type:'点'},{from:0,to:2,type:'落'},{from:0,to:2,type:'落'}]);
  assert.deepEqual(report.map(x=>x.card),[17,15,16,0]);
  assert.equal(report[2].back,6);assert.deepEqual(h[0],[3,5,6,6,15]);
});
test('电脑只得到本家手牌，改变暗牌不影响决策',()=>{
  const s=E.start('coast',3),v=E.view(s);
  assert.ok(!('seed' in v));assert.deepEqual(v.hands[1].filter(Boolean),[]);
  s.hands[2].fill(17);
  assert.deepEqual(E.choose(v),E.choose(E.view(s)));
});
test('拒绝损坏的牌谱和伪造出牌',()=>{
  for(const x of ['bad','[1,"cup",1,[[1,["pass"]]]]','[1,"bad",1,[[1,[]]]]','[1,"cup",1,[[1,[[18]]]]]','[1,"cup",1,[]]'])assert.throws(()=>E.restore(x));
});

test('离线控制器可暂停、恢复、连续开桌和跨结算重新发牌',()=>{
  // No renderer or browser. Only model the elements currently mounted by the controller.
  const nodes={},events={},store=new Map();
  let active=false,pending=null,readTable;
  function node(id){
    return nodes[id]={
      id,open:false,showModal(){this.open=true},close(){this.open=false},
      addEventListener(){},querySelector(){return null},contains(){return true},
      set innerHTML(html){
        if(id==='app'){
          for(const child of this.children||[])delete nodes[child];
          this.children=Array.from(html.matchAll(/id="(\w+)"/g),m=>m[1]);
          this.children.forEach(node);
        }
        this.html=html;
      }
    };
  }
  ['app','notice','sound','panel','pause'].forEach(node);
  const listen=(name,fn)=>{events[name]=fn};
  const context={
    ArcadeTable:{watch(read){readTable=read}},
    window:{Gouji:E,ArcadeSolo:{active(x){active=x}},addEventListener:listen},
    document:{getElementById:id=>nodes[id],addEventListener:listen},
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
    setTimeout(fn){pending=fn;return 1},clearTimeout(){pending=null},
    Math:Object.assign(Object.create(Math),{random:()=>.4})
  };
  context.Cards=require('./deck-fixture.cjs')('gouji',context.window);
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/gouji/game.js'),'utf8'),context);
  const act=(a,v)=>events.click({target:{closest:()=>({dataset:{a,v}})}});
  act('length','3');act('start');
  assert.ok(active&&nodes.hand);
  act('help');
  assert.match(nodes.panel.html,/够级 · 玩法/);
  act('back');
  assert.ok(active&&!nodes.panel.open);
  events.blur();assert.ok(!active&&nodes.panel.open&&!pending);
  act('help');act('back');
  assert.ok(!active&&nodes.panel.open);
  assert.match(nodes.panel.html,/已暂停/);
  act('resume');
  for(let j=0;j<3;j++){
    for(let k=0;k<400&&active;k++){
      if(pending)pending();else{act('hint');act('play')}
    }
    assert.equal(nodes.app.className,'result');
    const table=readTable(),total=E.total(table.state);
    assert.equal(table.scoreUnit,'联邦分');
    assert.deepEqual(Array.from(table.scores),E.names.map((_,i)=>total[i%2]));
    act('history');act('back');
    assert.deepEqual(E.total(readTable().state),total);
    assert.ok(!active&&!nodes.hand);
    act(j===2?'again':'next');
    assert.ok(active&&nodes.hand);
  }
  events['arcade-pause']();act('restart');act('new');
  assert.ok(active&&nodes.hand);
  assert.equal(E.restore(store.get('gouji.match.v1')).orders.length,0);
});
test('随机合法推进与电脑连战，逐局校验守恒、存档、贡单和完整名次',()=>{
  let seed=535;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(const mode of Object.keys(E.tables)){
    for(let batch=0;batch<4;batch++){
      let s=E.start(mode,seed,3);
      for(let round=0;round<3;round++){
        if(round){
          const before=s.result.debts;
          s=E.next(s,seed);
          assert.equal(s.payments.length,before.length);
        }
        while(!s.result){
          assert.ok(s.actions.length<1400);
          assert.ok(E.live(s,s.turn));
          const v=E.view(s),list=E.moves(v);
          if(!s.top)assert.ok(list.length,'首发必须可解');
          if(s.actions.length===10)assert.deepEqual(E.restore(E.save(s)),s);
          const a=batch===0?E.choose(v,list):s.top&&(!list.length||random()<0.27)?(E.canWait(v)&&random()<0.4?'wait':'pass'):list[Math.floor(random()*list.length)];
          E.act(s,a);
        }
        assert.equal(s.hands.flat().length+s.actions.filter(Array.isArray).flat().length,E.tables[mode].size*6);
        assert.deepEqual(s.result.order.slice().sort(),[0,1,2,3,4,5]);
        assert.deepEqual(E.restore(E.save(s)),s);
      }
      assert.throws(()=>E.next(s,42));
    }
  }
});
