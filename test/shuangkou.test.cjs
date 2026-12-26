'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/shuangkou/engine.js');
const fs=require('node:fs');
const vm=require('node:vm');
const source=name=>fs.readFileSync(require.resolve('../release/public/shuangkou/'+name),'utf8');
function cards(s) {
  const used={};
  return s.split('').map(c=>{
    const r='3456789TJQKA2xy'.indexOf(c);
    const id=(r===14?106:r*8)+(used[c]||0);
    used[c]=(used[c]||0)+1;
    assert.equal(E.rank(id),r);
    return id;
  });
}
const hand=(s,m=0)=>E.classify(cards(s),m);
test('两副牌完整、起手随机、同种子重开一致',()=>{
  const g=E.start(1,8,73);
  assert.equal(new Set(g.hands.flat()).size,108);
  assert.deepEqual(g.hands.map(h=>h.length),[27,27,27,27]);
  assert.deepEqual(g,E.start(1,8,73));
  assert.throws(()=>E.start(3));
  assert.throws(()=>E.start(1,3));
  assert.equal(new Set([3,7,18,27,50,202,1130,6899].map(s=>E.start(0,1,s).turn)).size,4);
});
test('基本牌型、长短、点数上限与无效选择',()=>{
  for(const [s,k] of Object.entries({'3':'单张','33':'对子','333':'三张','334455':'连对','444555666':'连三','TJQKA':'顺子','22222':'炸弹'}))
    assert.equal(hand(s).kind,k);
  for(const s of ['','34','3456','3344','333444','33344','JQKA2','KKAA22','A2345','xy','3456x','33334444']) assert.equal(hand(s),null);
  for(const ids of [[0,0],[-1],[108],[3.1]]) assert.equal(E.classify(ids,0),null);
  assert.ok(E.beats(hand('445566'),hand('334455')));
  for(const s of ['334455','44556677','456789','555666777']) assert.ok(!E.beats(hand(s),hand('334455')));
  assert.ok(E.beats(hand('3333'),hand('y')));
  assert.ok(E.beats(hand('y'),hand('x')));
  assert.ok(!E.beats(hand('22'),hand('xx')));
});
test('百变仅大王，千变双王，优先最高可用点数',()=>{
  assert.equal(hand('5678y'),null);
  assert.equal(hand('5678x',1),null);
  assert.deepEqual(hand('5678y',1).as,[6]);
  assert.deepEqual(hand('5678x',2).as,[6]);
  assert.deepEqual(hand('JQKAy',1).as,[7]);
  assert.equal(hand('33x',2).kind,'三张');
  assert.equal(hand('333x',2).stars,4);
  assert.equal(hand('xy',2),null);
  assert.equal(hand('4455xy',2).kind,'连对');
  assert.equal(hand('3452y',2),null);
  assert.equal(hand('y',2).top,14);
});
test('连炸宽度、星级、少牌优先、三王最小六星与四王上限',()=>{
  const uneven='333344444555555';
  assert.equal(hand(uneven,1),null);
  assert.equal(hand(uneven,2).stars,9);
  assert.equal(hand('33334444555y',1).stars,7);
  assert.equal(hand('333344445555xx',2).stars,9);
  assert.equal(hand('KKKKAAAA2222',2),null);
  assert.ok(E.beats(hand('3333333'),hand('333344445555')));
  assert.ok(E.beats(hand('444455556666'),hand('333344445555')));
  assert.ok(E.beats(hand('333333'),hand('xxy',1)));
  assert.ok(E.beats(hand('xxyy',1),hand('22222222')));
  assert.ok(E.beats(hand('33333333'),hand('xxyy',2)));
  assert.ok(E.beats(hand('xxyy',2),hand('2222222')));
  assert.equal(hand('333344445555666677778888',1),null);
  assert.equal(hand('333344445555666677778888',0).stars,10);
});
function ending(hands) {
  const g=E.start(0,1,45);
  g.turn=0;
  g.hands=hands.map(cards);
  return g;
}
test('首家不可过，不可乱出，失败原子化',()=>{
  const g=ending(['33','445','66','77']), before=structuredClone(g);
  for(const bad of [[],cards('4'),[0,0]]) assert.throws(()=>E.play(g,bad));
  assert.deepEqual(g,before);
  E.play(g,cards('33'));
  assert.throws(()=>E.play(g,cards('4')));
  assert.throws(()=>E.play(g,cards('445')));
});
test('接风需全过，压住后取消接风；过牌后可再跟，跳过已走玩家',()=>{
  const g=ending(['3','47','5','68']);
  E.play(g,cards('3'));
  for(let i=0;i<3;i++) E.play(g,[]);
  assert.equal(g.turn,2);
  assert.equal(g.wind,2);
  assert.equal(g.table,null);
  E.play(g,cards('5'));
  assert.equal(g.result.type,'双扣');
  assert.throws(()=>E.play(g,[]));
  assert.throws(()=>E.next(g));
  const h=ending(['3','47','59','68']);
  E.play(h,cards('3')); E.play(h,[]); E.play(h,cards('5'));
  E.play(h,[]); E.play(h,cards('7'));
  E.play(h,[]); E.play(h,[]);
  assert.equal(h.turn,1);
  assert.equal(h.wind,null);
  E.play(h,cards('4')); E.play(h,cards('9'));
  assert.equal(h.result.type,'单扣');
  assert.deepEqual(h.order,[0,1,2,3]);
  const f=ending(['3','4','59','6']);
  E.play(f,cards('3')); E.play(f,cards('4')); E.play(f,[]); E.play(f,cards('6'));
  assert.equal(f.result.type,'平扣');
  assert.deepEqual(f.order,[0,1,3,2]);
});
test('三桌名次分、翻倍与逐炸贡献',()=>{
  const bombs=[{seat:0,stars:6},{seat:1,stars:7}];
  assert.deepEqual(E.settle(0,[0,2],bombs).delta,[2,-2,2,-2]);
  assert.deepEqual(E.settle(0,[1,2,3,0],bombs).delta,[-1,1,-1,1]);
  assert.deepEqual(E.settle(1,[0,2],bombs).delta,[19,-1,7,-25]);
  assert.deepEqual(E.settle(1,[1,2,0,3],[]).delta,[0,1,0,1]);
  assert.deepEqual(E.settle(2,[0,2],bombs).delta,[34,-22,34,-22]);
  assert.equal(E.settle(2,[0,2],[{seat:3,stars:12}]).factor,16);
});
test('电脑仅接收手牌与公开信息，保队友、能收尾则收尾',()=>{
  const g=ending(['3','47','59','68']);
  E.play(g,cards('3')); E.play(g,[]);
  const view=E.view(g);
  assert.deepEqual(Object.keys(view).sort(),['hand','mixed','mode','owner','seat','sizes','target']);
  assert.deepEqual(E.options(view)[0].cards,[]);
  g.hands[2]=cards('5');
  assert.deepEqual(E.options(E.view(g))[0].cards,cards('5'));
});
test('损坏、伪造和越界存档拒绝加载',()=>{
  for(const raw of ['{}','null','x','[1,0,1,0,[],false]','[1,0,1,0,[[[]]],false]','[1,0,8,9,[[],[]],false]','[1,0,1,2,[[[0,0]]],false]'])
    assert.throws(()=>E.restore(raw));
});
test('混王对仅限自定变牌桌，判型、提示、读档一致',()=>{
  assert.throws(()=>E.start(0,1,1,true));
  for(const mode of [1,2]) {
    const g=E.restore(E.save(E.start(mode,8,22,true)));
    assert.equal(g.mixed,true);
    assert.equal(E.classify(cards('xy'),mode,g.mixed).top,13);
    assert.equal(E.moves(cards('xy'),mode,hand('22'),true).length,1);
    assert.equal(E.moves(cards('xy'),mode,hand('22'),false).length,0);
  }
});
// No browser or server. Exercise the controller with timer, storage and DOM doubles.
function controller(storage,random=0.35) {
  const listeners={}, timers=new Set(), reports=[];
  class Element {
    children=[]; style={setProperty(){}}; dataset={}; classList={add(){},toggle(){}};
    append(...nodes){ this.children.push(...nodes); }
    replaceChildren(...nodes){ this.children=nodes; }
    querySelectorAll(){ return this.children.flatMap(c=>c.children); }
    setAttribute(name,value){ this[name]=value; }
    focus(){}
    click(){ if(!this.disabled) this.onclick({}); }
  }
  const nodes=Object.fromEntries([...source('index.html').matchAll(/\bid="(\w+)"/g)].map(m=>[m[1],new Element()]));
  const addEventListener=(type,fn)=>{ listeners[type]=fn; };
  const document={getElementById:id=>nodes[id],createElement:()=>new Element(),addEventListener,querySelector:()=>null};
  const window={ArcadeSolo:{active:on=>reports.push(on)},addEventListener};
  const context=vm.createContext({document,window,localStorage:storage,matchMedia:()=>({matches:true}),
    setTimeout:fn=>{timers.add(fn); return fn;},clearTimeout:fn=>timers.delete(fn)});
  let table,showdown;
  context.ArcadeTable={watch:read=>{table=read;}};
  context.ArcadeShowdown={solo:(g,e,name)=>{showdown=[0,1,2,3].map(name);}};
  vm.runInContext('Math.random=()=>'+random,context);
  vm.runInContext(source('engine.js'),context);
  context.Cards=require('./deck-fixture.cjs')('shuangkou',context.window);
  vm.runInContext(source('game.js'),context);
  function step() {
    assert.ok(timers.size<=1);
    if(timers.size) {
      const [tick]=timers; timers.delete(tick); tick();
    } else if(!nodes.hint.disabled) {
      nodes.hint.click(); assert.equal(nodes.play.disabled,false); nodes.play.click();
    } else { assert.equal(nodes.pass.disabled,false); nodes.pass.click(); }
  }
  return {nodes,listeners,document,timers,reports,step,table,showdown:()=>showdown};
}
test('玩法从牌桌关闭后续局，从暂停面板关闭后仍暂停',()=>{
  const {nodes:n,reports,timers}=controller({getItem:()=>null,setItem(){}},7/4294967296);
  n.quick.click();
  n.hint.click();
  const selection=n.cue.textContent;
  n.help.click();
  assert.equal(reports.at(-1),false);
  n.actions.children[0].click();
  assert.equal(n.shade.hidden,true);
  assert.equal(reports.at(-1),true);
  assert.equal(n.cue.textContent,selection);
  n.play.click();
  assert.equal(timers.size,1);
  n.help.click();
  assert.equal(timers.size,0);
  n.actions.children[0].click();
  assert.equal(timers.size,1);
  n.pause.click();
  n.actions.children[1].click();
  n.actions.children[0].click();
  assert.equal(n.heading.textContent,'牌局暂停');
  assert.equal(reports.at(-1),false);
  assert.equal(timers.size,0);
});
test('双扣座位显示搭档与头游，双扣时两人同负，再开清空名次',()=>{
  const app=controller({getItem:()=>null,setItem(){}},7/4294967296);
  const n=app.nodes;
  n.quick.click();
  assert.equal(app.table().info(2),'搭档');
  n.hint.click();
  assert.ok(n.hand.querySelectorAll().some(b=>b['aria-pressed']==='true'));
  n.clear.click();
  assert.ok(n.hand.querySelectorAll().every(b=>b['aria-pressed']==='false'));
  app.step(); n.play.click();
  assert.equal(app.table().state.events.length,1);
  for(let i=0;i<432&&!app.table().state.result;i++) app.step();
  assert.deepEqual(app.showdown(),['你 · 二游','鹿鸣 · 同负','阿澜 · 头游','舟远 · 同负']);
  assert.match(n.cue.textContent,/头游 · 阿澜.*双扣/);
  assert.ok(n.play.disabled&&n.pass.disabled&&n.hint.disabled);
  n.actions.children[0].click();
  assert.equal(app.table().info(2),'搭档');
  assert.equal(app.table().state.front.length,0);
});
test('单机接入、手动恢复、回菜单读档、两种赛程互不覆盖',()=>{
  const data=new Map(), store={getItem:key=>data.get(key)??null,setItem:(k,v)=>data.set(k,v)};
  const {nodes:n,listeners,document,timers,reports,step}=controller(store);
  assert.deepEqual(reports,[false]);
  n.tabs.children[2].click(); n.mixed.checked=true; n.series.click();
  assert.equal(reports.at(-1),true);
  step();
  for(const key of ['blur','arcade-pause','visibilitychange']) {
    document.hidden=key==='visibilitychange'; listeners[key]();
    assert.equal(timers.size,0); assert.equal(reports.at(-1),false);
    document.hidden=false; listeners.visibilitychange();
    assert.equal(reports.at(-1),false);
    assert.equal(n.actions.children[0].textContent,'继续对局');
    n.actions.children[0].click(); step();
  }
  const previous=data.get('shuangkou.round.8');
  n.pause.click(); n.actions.children.at(-1).click(); n.quick.click();
  let turns=0;
  while(reports.at(-1)) { assert.ok(++turns<=432); step(); }
  assert.equal(n.actions.children[0].textContent,'再来一局');
  assert.equal(data.get('shuangkou.round.8'),previous);
  assert.ok(E.restore(data.get('shuangkou.round.1')).result);
  const app=controller(store);
  app.nodes.saves.children[1].click();
  assert.equal(app.reports.at(-1),true);
  assert.match(app.nodes.mode.textContent,/混王对/);
  app.nodes.pause.click(); app.nodes.actions.children[3].click(); app.nodes.actions.children[0].click();
  assert.equal(E.restore(data.get('shuangkou.round.8')).events.length,0);
});
test('存储拒绝读写、损坏时可继续在内存游玩',()=>{
  for(const raw of [false,'bad']) {
    const {nodes,step}=controller({getItem(){if(raw)return raw; throw Error();},setItem(){throw Error();}});
    assert.equal(nodes.warning.hidden,false);
    nodes.quick.click(); step();
    assert.match(nodes.warning.textContent,/写入失败/);
  }
});
for(const mode of [0,1,2]) test(E.tables[mode].name+' 随机合法与策略八局赛、回放、续局',()=>{
  let x=56;
  for(const random of [false,true]) {
    const g=E.start(mode,8,random?721:783);
    for(let i=1;i<=8;i++) {
      if(i>1) {
        const leader=g.result.type==='双扣'?null:g.order[0];
        E.next(g);
        if(leader!==null) assert.equal(g.turn,leader);
      }
      let steps=0;
      while(!g.result) {
        assert.ok(++steps<=432);
        const legal=E.options(E.view(g));
        assert.ok(legal.length);
        x=(Math.imul(x,1664525)+1013904223)>>>0;
        const m=legal[random?x%legal.length:0];
        if(m.n) assert.ok(E.beats(m,g.table));
        else assert.ok(g.table);
        E.play(g,m.cards);
        if(steps===15) assert.deepEqual(E.restore(E.save(g)),g);
      }
      const seen=g.hands.flat().concat(g.actions[i-1].flat());
      assert.equal(new Set(seen).size,108);
      assert.equal(seen.length,108);
      assert.equal(g.ledger.length,i);
      assert.ok(g.result.type);
    }
    assert.deepEqual(E.restore(E.save(g)),g);
    assert.throws(()=>E.next(g));
    assert.deepEqual(E.start(mode,8,g.seed).scores,[0,0,0,0]);
  }
});
