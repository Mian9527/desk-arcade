'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/chudi/engine.js');
const {gd,hk,tw}=E.presets;
function rng(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
const cards=str=>str.split(' ').map(s=>4*E.ranks.indexOf(s[0])+'dchs'.indexOf(s[1]));
const type=(str,r=gd)=>E.classify(cards(str),r);
const wins=(a,b,r=gd)=>E.beats(type(a,r),type(b,r),r);
const pack=Array.from({length:52},(_,i)=>i);

test('四人发牌，首出、同点花色、对子与三条',()=>{
  for(const id of ['gd','hk','tw']){
    const g=E.start({id},E.deck(rng(21)));
    assert.deepEqual(g.hands.map(h=>h.length),[13,13,13,13]);
    assert.equal(g.must,id==='tw'?1:0);
    assert.ok(g.hands[g.turn].includes(g.must));
    assert.throws(()=>E.play(g,[]));
    assert.throws(()=>E.play(g,[g.hands[g.turn][1]]));
    E.play(g,[g.must]);
    assert.equal(g.must,null);
  }
  assert.ok(wins('3c','3d') && wins('3d','3c',tw));
  assert.ok(wins('5s 5d','5h 5c'));
  assert.ok(wins('2d 2h 2s','As Ah Ac'));
  assert.equal(type('3c 3c'),null);
  assert.equal(type('3c 3d 3h 3s'),null);
  assert.equal(type('4c 4d 4h',{...gd,triples:false}),null);
});
test('五张牌型及台湾跨型压制',()=>{
  const a=['3d 4c 5h 6s 7s','3c 5c 6c 9c Tc','3d 3s 3c Qh Qs','4c 4s 4d 4h 3s','3h 4h 5h 6h 7h'];
  a.forEach((s,i)=>assert.equal(type(s).type,i+3));
  for(let i=1;i<a.length;i++) assert.ok(wins(a[i],a[i-1]));
  assert.ok(!wins(a[4],'2s'));
  assert.ok(wins(a[3],'2s',tw) && wins(a[4],a[3],tw));
  assert.ok(!wins(a[2],a[0],tw));
  assert.equal(type(a[1],tw),null);
  assert.ok(wins('4d 4c 4h 3h 3s','3d 3s 3c 2d 2h'));
  assert.ok(!wins('4d 4s 4c 4h 2s','5d 5s 5c 5h 3c'));
  const left='As 9s 7s 5s 3s', right='Ah Kh 8h 6h 4h';
  assert.ok(wins(left,right,hk));
  assert.ok(wins(right,left,{...gd,flush:'all'}));
  assert.ok(wins('3s 4s 7s 9s Ts',right,{...gd,flush:'suit'}));
});
test('顺子两端、同顺比关键花色、不绕圈',()=>{
  const A='Ad 2s 3c 4s 5h', B='2h 3d 4c 5d 6s', C='Td Js Qh Kc As';
  assert.ok(wins(C,B) && wins(B,A));
  assert.ok(wins(A,B,hk) && wins(B,C,hk));
  assert.ok(wins(B,C,tw) && wins(C,A,tw));
  assert.ok(wins('2s 3s 4h 5h 6d',B,tw));
  assert.ok(!wins('2s 3s 4h 5h 6d',B,gd));
  assert.equal(type('Jh Qc Ks As 2d'),null);
  assert.ok(wins('Ah 2h 3h 4h 5h','Ts Js Qs Ks As',hk));
});
test('过牌后可再次跟，连过三家重获自由，非法操作不变更牌局',()=>{
  const g=E.start({},pack);
  E.play(g,[0]);E.play(g,[]);E.play(g,[26]);E.play(g,[]);
  E.play(g,[]);
  const before=E.save(g);
  assert.throws(()=>E.play(g,[13]));
  assert.throws(()=>E.play(g,[51]));
  assert.equal(E.save(g),before);
  E.play(g,[]);
  assert.equal(g.turn,2);
  assert.equal(g.top,null);
  assert.throws(()=>E.play(g,[]));
  E.play(g,[28,29]);
  const d=E.start({},pack.map((_,i)=>(i%13)*4+Math.floor(i/13)));
  E.play(d,[0]); E.play(d,[]); E.play(d,[2]); E.play(d,[]); E.play(d,[]); E.play(d,[5]);
  assert.equal(d.owner,1);
});
test('下家报单与计分分界',()=>{
  const v={seat:0,r:gd,hand:[5,10,11],must:null,counts:[3,1,4,6],top:type('3d')};
  assert.ok(E.check(v,[]) && E.check(v,[5]));
  assert.equal(E.check(v,[11]),'');
  assert.equal(E.check({...v,top:null},[10,11]),'');
  assert.deepEqual([7,8,9,10,12,13].map(n=>E.cost(pack.slice(0,n),'gd').points),[7,16,18,30,36,52]);
  assert.equal(E.cost(pack.slice(-13),'gd').points,104);
  assert.equal(E.cost(pack.slice(-7),'gd').points,7);
  assert.equal(E.cost([51],'tw').points,2);
  assert.equal(E.cost(pack.slice(-8),'tw').points,16);
  assert.equal(E.cost(pack.slice(-13),'hk').points,39);
  assert.equal(E.cost(pack.slice(-10),'hk').points,20);
});
test('一条龙、续局起手、重开清零',()=>{
  const dragon=pack.map((_,i)=>i%13*4+Math.floor(i/13));
  const g=E.start({id:'hk',limit:8},dragon);
  assert.ok(g.dragon);
  assert.equal(g.winner,0);
  assert.deepEqual(E.totals(g),[0,39,39,39]);
  assert.throws(()=>E.play(g,[]));
  const h=E.next(g,pack.slice().reverse());
  assert.equal(h.must,null);
  assert.equal(h.turn,0);
  assert.equal(E.start({id:'tw'},pack).must,1);
  assert.deepEqual(E.totals(E.start({},pack)),[0,0,0,0]);
});
test('电脑决策隔离暗牌，能整手收工，坏档拒绝',()=>{
  const a=E.start({},pack), b=E.start({},[...pack.slice(0,13),...pack.slice(13).reverse()]);
  assert.deepEqual(E.view(a),E.view(b));
  assert.deepEqual(E.choose(E.view(a)),E.choose(E.view(b)));
  assert.equal(E.choose({...E.view(a),hand:[0,1,2,4,5]}).length,5);
  for(const x of ['{','null','{}',JSON.stringify({...JSON.parse(E.save(a)),deck:pack.map(()=>0)}),
    JSON.stringify({...JSON.parse(E.save(a)),limit:8,past:[{winner:0,points:[0,9,4,3]}]}),
    JSON.stringify({...JSON.parse(E.save(a)),plays:[[10]]})]) assert.throws(()=>E.load(x));
});
test('随机合法跟牌与电脑混合推进，四种桌规八局赛均可恢复和完赛',()=>{
  const roll=rng(436);
  for(const id of ['gd','hk','tw','custom']){
    let g=E.start({id,custom:{...tw,guard:true,triples:false,straight:'both',flush:'all'},limit:8,humans:2},E.deck(roll));
    for(let round=0;round<8;round++){
      if(round) g=E.next(g,E.deck(roll));
      if(round && id==='tw') assert.equal(g.must,1);
      while(g.winner===null){
        assert.ok(g.history.length<208);
        const v=E.view(g);
        const picks=E.advice(v);
        if(!g.top) assert.ok(picks.length);
        const action=round%2===0 ? E.choose(v) :
          (!E.check(v,[]) && roll()<0.28 ? [] : picks[Math.floor(roll()*picks.length)]?.cards||[]);
        E.play(g,action);
        if(g.history.length===6) assert.deepEqual(E.load(E.save(g)),g);
      }
      assert.equal(g.hands[g.winner].length,0);
      assert.equal(g.bill[g.winner].points,0);
      assert.equal(E.results(g).length,round+1);
      assert.deepEqual(E.load(E.save(g)),g);
    }
    assert.throws(()=>E.next(g));
  }
});

test('Node 模拟事件：暂停停止电脑、拒写保留内存、同屏交接、结算、续局和重开',()=>{
  const vm=require('node:vm'), fs=require('node:fs');
  const events={}, nodes={}, tasks=new Set(), reports=[];
  const node=id=>nodes[id]??={innerHTML:'',focus(){},querySelector:node,querySelectorAll:()=>[]};
  const listen=(k,f)=>events[k]=f;
  let read;
  const g={
    queueMicrotask,ArcadeTable:{watch(get){read=get;}},
    window:{Chudi:E,ArcadeSolo:{active:on=>reports.push(on)},addEventListener:listen},
    document:{getElementById:node,querySelector:node,addEventListener:listen},
    localStorage:{getItem(){return '{';},setItem(){throw Error('只读');}},
    setTimeout(fn){tasks.add(fn);return fn;},clearTimeout(id){tasks.delete(id);},
    Math:Object.assign(Object.create(Math),{random:rng(89)})
  };
  g.Cards=require('./deck-fixture.cjs')('chudi',g.window);
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/chudi/game.js'),'utf8'),g);
  const click=(action,value='')=>{
    const b={dataset:{action,value:String(value)},closest:q=>q==='[inert]'?null:b};
    events.click({target:b});
  };
  assert.match(node('app').innerHTML,/八局联赛/);
  assert.match(node('warning').textContent,/损坏/);
  click('table','tw');click('new',8);
  assert.equal(reports.at(-1),true);
  assert.match(node('warning').textContent,/无法写入/);
  const pending=tasks.size;
  click('help');
  assert.equal(tasks.size,0);
  click('back');
  assert.equal(tasks.size,pending);
  assert.equal(read().scoreUnit,'罚分');
  assert.deepEqual(read().scores,[0,0,0,0]);
  events.blur();
  assert.equal(tasks.size,0);
  assert.equal(reports.at(-1),false);
  click('help');click('back');click('continue');
  assert.equal(reports.at(-1),true);
  events['arcade-pause']();
  click('leave');click('back');assert.match(node('panel').innerHTML,/继续游戏/);
  click('leave');click('menu');click('resume',8);
  for(let i=0;i<208 && !node('app').innerHTML.includes('下一局');i++){
    if(tasks.size){
      const fn=tasks.values().next().value;
      tasks.delete(fn);fn();
    }else{
      const html=node('app').innerHTML;
      assert.match(html,/出牌/);
      if(html.includes('data-action="hint" data-value="" class="mint" disabled')) click('pass');
      else {click('hint');click('play');}
    }
  }
  assert.match(node('app').innerHTML,/下一局/);
  assert.equal(reports.at(-1),false);
  const penalties=read().state.bill.map(b=>b.points);
  assert.deepEqual(read().scores,penalties);
  click('next');
  assert.deepEqual(read().scores,penalties);
  assert.doesNotMatch(node('app').innerHTML,/class="pile"/);
  assert.match(node('app').innerHTML,/2 \/ 8 局/);
  click('pause');click('restart');click('fresh',8);
  assert.match(node('app').innerHTML,/1 \/ 8 局/);
  click('pause');click('menu');click('human',4);click('new',1);
  assert.match(node('panel').innerHTML,/查看手牌/);
  assert.equal(node('app').innerHTML,'');
  click('leave');click('back');
  assert.match(node('panel').innerHTML,/查看手牌/);
  assert.equal(node('app').innerHTML,'');
  click('take');click('hint');click('play');
  assert.equal(node('app').innerHTML,'');
  assert.equal(reports.at(-1),false);
});
