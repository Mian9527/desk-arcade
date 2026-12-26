'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('../release/public/chao/engine.js');
const pair=c=>[c,c+54];
const base={region:'river',level:2,trump:3,phase:'play'};
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function rig(seats){
  const rest=Array.from({length:108},(_,i)=>i).filter(c=>!seats.flat().includes(c));
  const h=seats.map(cs=>cs.concat(rest.splice(0,25-cs.length)));
  return h.flat().concat(rest);
}
function play(g){
  let counter=0;
  while(!g.result){
    assert.ok(++counter<=150);
    E.act(g,E.recommend(E.view(g)));
  }
}
test('双副分牌、级牌、王、无主及红五',()=>{
  const g=E.create();
  assert.equal(E.points([...g.hands.flat(),...g.bottom]),200);
  assert.deepEqual(g.hands.map(h=>h.length),[25,25,25,25]);
  assert.equal(g.bottom.length,8);
  assert.deepEqual([29,53,52,39,0,51].map(c=>E.strength(base,c)),[20,16,15,14,13,12]);
  assert.equal(E.group({...base,region:'garden'},29),2);
  assert.equal(E.group({...base,trump:-1},50),3);
  assert.equal(E.group({...base,trump:-1},53),4);
  assert.equal(E.label(107),'大王');
});
test('亮主、级对反主、打底、轮番炒底到红五，无重复炒，换庄可选',()=>{
  for(const swap of [false,true]){
    const deck=rig([[0,...pair(29)],pair(13),pair(52),pair(53)]);
    const g=E.create({deck,swap});
    const call=power=>{
      const opts=E.bids(g,g.hands[g.turn]);
      assert.ok(opts.some(x=>x.power===power));
      E.act(g,1+opts.findIndex(x=>x.power===power));
    };
    call(1);call(3);
    for(let i=0;i<3;i++)E.act(g,0);
    assert.equal(g.dealer,1);
    assert.equal(g.trump,1);
    assert.equal(g.hands[1].length,33);
    assert.throws(()=>E.act(g,[2]));
    for(const power of [6,7,8]){
      const eight=g.hands[g.turn].slice(-8);
      E.act(g,eight);
      call(power);
      assert.deepEqual(g.hands[g.turn].slice(-8),eight);
      assert.equal(g.trump,-1);
    }
    E.act(g,g.hands[0].slice(-8));
    for(let i=0;i<3;i++){
      assert.equal(E.bids(g,g.hands[g.turn]).length,0);
      E.act(g,0);
    }
    assert.equal(g.phase,'play');
    assert.equal(g.turn,swap?0:1);
    assert.throws(()=>E.act(g,[g.hands[g.turn][0],g.hands[g.turn][0]]));
    assert.throws(()=>E.act(g,[g.bottom[0]]));
  }
});
test('苏州四王任选，江山红五对仅可炒底；全过照底后封炒',()=>{
  const h=[...pair(52),...pair(53),...pair(29)];
  const g={...base,phase:'fry',bid:{power:7}};
  assert.deepEqual(E.bids({...g,region:'garden'},h).map(o=>o.m),[-1,0,1,2,3]);
  assert.deepEqual(E.bids(g,h).map(o=>o.m),[-1]);
  assert.equal(E.bids({...g,phase:'call'},h).length,0);
  const a=E.create({round:2,dealer:2});
  for(let i=0;i<4;i++)E.act(a,0);
  assert.equal(a.turn,2);assert.ok(a.lit);
  E.act(a,E.recommend(E.view(a)));
  assert.equal(a.phase,'play');assert.equal(a.turn,2);
});
test('跟门、跟对、最长连对，副级同点不同花不成对，级牌跳档',()=>{
  const ok=(h,c,lead)=>E.check(base,h,c,E.shape(base,lead));
  assert.ok(ok([4,5,44],[44],[7]));
  assert.ok(ok([4,5,44],[5,44],pair(6)));
  assert.equal(ok([5,44,46],[5,44],pair(6)),'');
  assert.ok(ok([...pair(3),5],[3,5],pair(6)));
  const h=[...pair(2),...pair(3),...pair(5),...pair(9)];
  const lead=[...pair(6),...pair(7),...pair(8)];
  assert.ok(ok(h,[...pair(3),...pair(5),...pair(9)],lead));
  assert.equal(ok(h,[...pair(2),...pair(3),...pair(5)],lead),'');
  assert.equal(E.shape(base,[0,13]),null);
  assert.equal(E.shape({...base,level:4},[...pair(1),...pair(3)]).type,'拖拉机');
  assert.equal(E.shape(base,[...pair(0),...pair(39),...pair(52),...pair(53)]).type,'拖拉机');
  assert.equal(E.shape(base,[...pair(53),...pair(29)]),null);
});
test('缺门同型毙牌，先出优先，五十K调主和红五下放',()=>{
  const win=(...hands)=>E.winner(base,hands.map((cards,p)=>({p,cards})));
  assert.equal(win(pair(3),[52,53],pair(4),pair(21)),2);
  assert.equal(win(pair(3),pair(40),pair(4),pair(42)),3);
  assert.equal(win([0],[13],[26],[51]),0);
  const gold=[42,47,50], reds=[29,34,37];
  assert.equal(E.shape(base,reds).m,2);
  assert.equal(E.shape({...base,region:'garden'},reds),null);
  assert.equal(win(reds,gold),1);
  const l=E.shape(base,gold);
  assert.ok(E.check(base,[...gold,53],[42,47,53],l));
  assert.ok(E.check(base,[40,41,52,53],[40,52,53],l));
  assert.equal(E.check(base,[40,41,52,53],[41,52,53],l),'');
  assert.equal(E.check(base,[...reds,27,28,32],[27,28,32],E.shape(base,reds)).length>0,true);
});
test('每档分界、抠底只计闲家、过 A 判整场',()=>{
  for(const [region,step] of [['river',40],['garden',60]]){
    const g={...base,region,score:0,bottom:[3,8,11],dealer:0,levels:[14,13],long:true};
    const last=(win,n)=>({win,table:[{cards:Array(n)}]});
    for(const [n,mult] of [[1,2],[2,4],[3,8],[4,8],[6,12]]){
      assert.equal(E.settle(g,last(1,n)).total,25*mult);
      assert.equal(E.settle(g,last(2,n)).total,0);
    }
    for(const [score,rise,team] of [[0,3,0],[step-5,2,0],[step,1,0],[2*step-5,1,0],[2*step,0,1],[3*step,1,1],[4*step,2,1]]){
      const r=E.settle({...g,score},last(2,1));
      assert.deepEqual([r.rise,r.team,r.over],[rise,team,!team||rise>1]);
    }
  }
});
test('公开视图不提供其他手牌、底牌、发牌序和未揭信息',()=>{
  const a=E.create();
  const b=structuredClone(a);
  [b.hands[1],b.hands[3]]=[b.hands[3],b.hands[1]];
  [b.bottom[0],b.hands[2][4]]=[b.hands[2][4],b.bottom[0]];
  assert.deepEqual(E.view(a),E.view(b));
  assert.equal(E.recommend(E.view(a)),E.recommend(E.view(b)));
  for(const k of ['hands','bottom','init','deck','trace'])assert.ok(!(k in E.view(a)));
});
test('练习牌按教学连炒，大王对抢回，存档逐步恢复，拒绝伪造和重复牌',()=>{
  const g=E.create({deck:E.shuffle(random(900)),swap:true});
  E.act(g,1);
  const toMe=()=>{while(g.turn)E.act(g,E.recommend(E.view(g)))};
  toMe();assert.equal(g.phase,'bury');
  E.act(g,E.recommend(E.view(g)));toMe();
  assert.equal(g.phase,'fry');assert.equal(g.bid.power,6);
  E.act(g,E.recommend(E.view(g)));assert.equal(g.bid.power,7);
  assert.equal(g.dealer,0);
  const raw=E.encode(g);
  assert.deepEqual(E.decode(raw),g);
  const broken=JSON.parse(raw);broken[1].deck[0]=broken[1].deck[1];
  for(const bad of [null,'','{}','{',JSON.stringify(broken),JSON.stringify([1,g.init,[99]])])assert.equal(E.decode(bad),null);
  const fresh=E.create(g.init);
  assert.equal(fresh.trace.length,0);assert.equal(fresh.score,0);
  assert.equal(fresh.phase,'call');assert.equal(fresh.hands[0].length,25);
});
test('随机合法操作完成 32 副，牌张和分数守恒，无卡局',()=>{
  const rng=random(8029);
  for(let i=0;i<32;i++){
    const g=E.create({region:i%2?'river':'garden',swap:!!(i&2),deck:E.shuffle(rng),levels:[2+i%13,2]});
    while(!g.result){
      const v=E.view(g), opts=E.options(v);
      assert.ok(opts.length);
      const move=rng()<.5?opts[Math.floor(rng()*opts.length)]:E.recommend(v);
      E.act(g,move);
      assert.ok(g.trace.length<150);
      if(g.trace.length===47)assert.deepEqual(E.decode(E.encode(g)),g);
    }
    assert.equal(g.history.reduce((n,t)=>n+t.score,0)+E.points(g.bottom),200);
    const all=[...g.bottom,...g.history.flatMap(t=>t.table.flatMap(x=>x.cards))];
    assert.equal(new Set(all).size,108);
    assert.equal(g.hands.flat().length,0);
    assert.ok(g.result.over);
    assert.throws(()=>E.act(g,0));
  }
});
test('两地从 2 连续打过 A，按上一副结算轮庄',()=>{
  for(const region of ['garden','river']){
    const rng=random(82);
    let g=E.create({long:true,region,deck:E.shuffle(rng)});
    while(true){
      play(g);
      assert.ok(g.round<100);
      if(g.result.over)break;
      const old=g;
      g=E.advance(E.decode(E.encode(old)),E.shuffle(rng));
      assert.equal(g.round,old.round+1);assert.equal(g.dealer,old.result.dealer);
      assert.equal(g.level,g.levels[g.dealer%2]);
      assert.equal(g.phase,'call');assert.equal(g.score,0);
    }
    assert.ok(g.result.levels[g.result.team]>14);
    assert.throws(()=>E.advance(g));
  }
});
// Minimal event stubs exercise the controller without a browser or a server.
function mount(deny=false){
  const listeners={},timers=new Map(),store=new Map(),nodes={};
  const node=id=>nodes[id]??={
    innerHTML:'',textContent:'',open:false,hidden:true,
    addEventListener(k,fn){listeners[id+k]=fn},
    showModal(){this.open=true},close(){this.open=false},
    querySelector(){return null}
  };
  const flags=[];
  const window={...node('window'),ArcadeSolo:{active(on){flags.push(on)}}};
  const document={...node('doc'),getElementById:node,querySelector:s=>s==='header'?node('header'):null};
  let serial=0;
  const context={window,document,Chao:E,innerWidth:390,localStorage:{
    getItem:k=>store.get(k)??null,
    setItem(k,v){if(deny)throw Error('disabled');store.set(k,v)}
  },setTimeout(fn){timers.set(++serial,fn);return serial},clearTimeout(id){timers.delete(id)}};
  context.ArcadeTable={watch(read){context.table=read}};
  context.Cards=require('./deck-fixture.cjs')('chao',context.window);
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/chao/game.js'),'utf8'),context);
  function click(op){
    const root=node('sheet').open?'sheet':'app';
    const target={closest:()=>({dataset:{op}})};
    listeners[root+'click']({target});
  }
  function flush(){
    let steps=0;
    while(timers.size){
      assert.ok(++steps<60);
      const [id,fn]=timers.entries().next().value;
      timers.delete(id);fn();
    }
  }
  return {click,flush,flags,node,listeners,store,timers,document,table:context.table};
}
test('事件模拟：练习、切出暂停、手动恢复、重开确认、拒写降级',()=>{
  const {click,flush,flags,node,listeners,store,timers,document}=mount(true);
  assert.equal(flags.at(-1),false);
  click('practice');assert.equal(flags.at(-1),true);
  assert.match(node('app').innerHTML,/亮主 ♦2/);
  click('bid1');assert.equal(timers.size,1);
  listeners.windowblur();assert.equal(flags.at(-1),false);
  assert.equal(node('sheet').open,true);assert.equal(timers.size,0);
  click('close');flush();assert.match(node('app').innerHTML,/打底 0/);
  assert.equal((node('app').innerHTML.match(/<u>底<\/u>/g)||[]).length,8);
  click('hint');click('go');flush();
  assert.match(node('app').innerHTML,/炒底 大王对/);
  click('hint');click('go');
  assert.match(node('app').innerHTML,/打底 0/);
  assert.equal((node('app').innerHTML.match(/<u>底<\/u>/g)||[]).length,8);
  listeners['windowarcade-pause']();assert.equal(flags.at(-1),false);
  click('restart');click('yes');
  assert.match(node('app').innerHTML,/亮主 ♦2/);
  assert.equal(store.size,0);
  click('pause');click('menu');click('long');
  assert.equal(node('notice').hidden,false);
  document.hidden=true;listeners.docvisibilitychange();
  document.hidden=false;listeners.docvisibilitychange();
  assert.equal(flags.at(-1),false);
  click('menu');assert.match(node('app').innerHTML,/继续长线/);
  click('loadlong');assert.equal(flags.at(-1),true);
});
test('事件模拟：短局可全程提示确认直至结算，另开不串档',()=>{
  const {click,flush,flags,node,store}=mount();
  click('long');click('pause');click('menu');click('garden');click('quick');
  const state=()=>E.decode(store.get('chao.v1.quick'));
  let steps=0;
  while(!state().result){
    assert.ok(++steps<=45);
    click('hint');click('go');flush();
  }
  assert.equal(flags.at(-1),false);assert.match(node('app').innerHTML,/再来一局/);
  assert.equal(state().region,'garden');
  click('restart');assert.equal(state().trace.length,0);
  click('pause');click('restart');click('yes');assert.equal(state().score,0);
  assert.equal(E.decode(store.get('chao.v1.long')).region,'river');
});

test('牌桌按南北、东西显示队伍级牌，闲分单独显示',()=>{
  const {click,table,node}=mount();
  click('long');
  const {state,scores,scoreUnit}=table();
  state.levels=[11,14];
  assert.equal(scoreUnit,'级');
  assert.deepEqual(state.hands.map((_,i)=>scores(i)),['J 级','A 级','J 级','A 级']);
  assert.match(node('app').innerHTML,/闲分 0 \/ 80/);
});
