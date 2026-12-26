'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/pdk/engine.js');
const cards=s=>{
  const counts={};
  return [...s].map(c=>{
    const i='3456789TJQKA2'.indexOf(c);
    counts[c]=(counts[c]||0)+1;
    assert.ok(i>=0 && counts[c]<=4);
    return i*4+counts[c]-1;
  });
};
const info=(s,o={},target=null)=>({hand:cards(s),rule:E.rules('classic',o),target,danger:false,opening:false,counts:[s.length,5,5],next:1});
function shape(s,o={},target=null) {
  return E.match(info(s,o,target),cards(s));
}
test('三桌牌数、花色、明牌与首出方向',()=>{
  for(const table of Object.keys(E.presets)) {
    const g=E.start(table,{},1,32).rounds[0];
    const all=g.hands.flat();
    assert.equal(new Set(all).size,table==='short'?45:48);
    assert.equal(all.filter(c=>E.rank(c)===11).length,table==='short'?1:3);
    assert.equal(all.filter(c=>E.rank(c)===12).length,1);
    assert.ok(g.hands[g.turn].includes(g.marker));
    assert.equal(g.step,table==='gate'?2:1);
    if(table!=='short') assert.equal(g.marker,table==='gate'?3:0);
    assert.ok(!all.includes(table==='gate'?47:44));
  }
});
test('强制♠3时不可换花，非首出可替换同点牌，拒绝复制牌',()=>{
  const v={...info('33345'),opening:true};
  assert.equal(E.match(v,[1]),null);
  assert.ok(E.match(v,[0,2]));
  assert.equal(E.match(v,[0,0]),null);
  assert.deepEqual(E.match({...v,opening:false},[1,2]).cards,[1,2]);
  assert.ok(E.moves(v).every(p=>p.cards.includes(0)));
});
test('顺子与连对长度、A 边界、四带与炸弹',()=>{
  assert.equal(shape('TJQKA').type,'run');
  assert.equal(shape('JQKA2'),null);
  assert.equal(shape('3456'),null);
  assert.equal(shape('3344').type,'pairs');
  assert.equal(shape('445566',{},shape('3344')),null);
  assert.equal(shape('444456'),null);
  assert.equal(shape('4444567').type,'quad');
  assert.equal(shape('444456',{quad:2}).type,'quad');
  assert.equal(shape('444456',{quad:2},shape('KK')),null);
  assert.ok(shape('3333',{},shape('2')));
  assert.equal(shape('3333',{},shape('4444')),null);
  assert.equal(shape('AAA',{aces:true},shape('KKKK')).type,'bomb');
  assert.equal(shape('AAA').type,'triple');
});
test('三带末手、同张跟牌、飞机翅膀和核心比较',()=>{
  assert.equal(E.match(info('33345'),cards('333')),null);
  assert.equal(E.match(info('33345'),cards('3334')),null);
  assert.ok(shape('3334'));
  assert.equal(shape('33345',{three:'pair'}),null);
  assert.ok(shape('33344',{three:'pair'}));
  assert.ok(E.match(info('33345',{three:'one'}),cards('3334')));
  assert.ok(E.match(info('33345',{three:'bare'}),cards('333')));
  assert.equal(shape('444',{},shape('33356')),null);
  assert.ok(shape('44435',{},shape('333AA')));
  assert.equal(shape('333444').span,2);
  assert.equal(shape('333444',{plane:'two'}),null);
  assert.equal(shape('333444',{plane:'off'}),null);
  assert.equal(shape('33344456',{plane:'one'}).high,1);
  assert.equal(shape('3334445566',{plane:'bare'}),null);
  assert.ok(shape('4445553367',{},shape('333444QQKK')));
  assert.equal(shape('4445553367',{},shape('4445557788')),null);
  assert.equal(shape('3333444567'),null);
});
test('报单顶大与必压各自可关，炸弹也算能压',()=>{
  const v={...info('557K',{},shape('4')),danger:true};
  assert.deepEqual(E.moves(v).map(m=>m.high),[10]);
  assert.equal(E.mayPass(v),false);
  assert.equal(E.mayPass({...v,rule:{...v.rule,force:false}}),true);
  assert.equal(E.moves({...v,rule:{...v.rule,top:false}}).length,3);
  assert.equal(E.mayPass(info('3333',{},shape('2'))),false);
  assert.equal(E.mayPass(info('333',{},shape('2'))),true);
  assert.equal(E.mayPass(info('333',{force:false})),false);
});
test('非法行动无副作用、连过收回牌权、跑完锁局、独立重开',()=>{
  const series=E.start('classic',{},1,17),g=series.rounds[0];
  const before=E.encode(series);
  assert.equal(E.play(g,[]),false);
  assert.equal(E.play(g,g.hands[(g.turn+1)%3]),false);
  assert.equal(E.encode(series),before);
  g.hands=[[48,0],[8,9],[12,13]];g.turn=0;
  for(const a of [[48],[],[]]) assert.ok(E.play(g,a));
  assert.equal(g.target,null);
  assert.equal(g.turn,0);
  assert.ok(E.play(g,[0]));
  assert.equal(g.result.winner,0);
  assert.deepEqual(g.result.delta,[4,-2,-2]);
  assert.equal(E.play(g,[]),false);
  assert.equal(E.next(series),false);
  const fresh=E.start('classic',{},1,17);
  assert.equal(E.encode(fresh),before);
  assert.deepEqual(E.totals(fresh),[0,0,0]);
});
test('关门、报单免扣与自定炸分逐项守恒',()=>{
  for(const [table,expected] of [['short',[16,-15,-1]],['classic',[32,-32,0]],['gate',[33,-32,-1]]]){
    const g=E.start(table,{bonus:5}).rounds[0];
    g.hands=[[],g.hands[1],[9]];g.turn=0;
    g.history=[{type:'bomb',seat:2}];
    const result=E.settle(g);
    assert.deepEqual(result.base,expected);
    assert.deepEqual(result.extra,[-5,-5,10]);
    assert.equal(result.delta.reduce((a,b)=>a+b),0);
  }
});
test('电脑只收自己的牌和公开信息，换对家暗牌不改决策',()=>{
  const g=E.start('gate',{},1,98).rounds[0];
  const a=E.view(g),b=(g.turn+1)%3,c=(g.turn+2)%3;
  [g.hands[b],g.hands[c]]=[g.hands[c],g.hands[b]];
  assert.deepEqual(E.view(g),a);
  assert.equal(a.hands,undefined);
  assert.equal(a.seed,undefined);
  assert.deepEqual(E.bot(a),E.bot(E.view(g)));
});
test('三桌随机合法走完与电脑对战，六局续玩，逐步守恒，可重放',()=>{
  let x=4123;
  const rand=()=>x=(Math.imul(x,1103515245)+12345)>>>0;
  for(const table of Object.keys(E.presets)) for(let mode=0;mode<3;mode++){
    const series=E.start(table,mode===2?{first:'spade',force:false,three:'pair',plane:'one',bonus:5}:{},6,rand());
    for(let round=0;round<6;round++){
      const g=series.rounds[round];
      if(round && g.rule.first==='winner') assert.equal(g.turn,series.rounds[round-1].result.winner);
      while(!g.result) {
        assert.ok(g.history.length<144);
        const v=E.view(g), moves=E.moves(v);
        const candidates=moves.map(m=>m.cards);
        if(E.mayPass(v,moves)) candidates.push([]);
        assert.ok(candidates.length);
        const chosen=mode===1?E.bot(v):candidates[rand()%candidates.length];
        assert.ok(E.play(g,chosen));
        const all=g.hands.flat().concat(g.history.flatMap(m=>m.cards));
        assert.deepEqual(all.sort((a,b)=>a-b),E.deck(table));
        if(round===0&&g.history.length===5) assert.deepEqual(E.decode(E.encode(series)),series);
      }
      assert.equal(g.hands[g.result.winner].length,0);
      assert.equal(E.totals(series).reduce((a,b)=>a+b),0);
      assert.equal(E.next(series,rand()),round<5);
    }
    assert.deepEqual(E.decode(E.encode(series)),series);
  }
});
test('损坏、伪造或越界存档均拒绝',()=>{
  const q=JSON.parse(E.encode(E.start('short')));
  for(const raw of ['{','null','{}',JSON.stringify({...q,version:99}),JSON.stringify({...q,rounds:[[1,[[]]]]}),
    JSON.stringify({...q,rule:{...q.rule,first:'evil'}}),JSON.stringify({...q,rounds:[[1,[]],[2,[]]]})])
    assert.equal(E.decode(raw),null);
});

// Minimal event harness. No network, browser, server or player storage.
function harness(store=new Map(),blocked=false,seed) {
  const fs=require('node:fs'),vm=require('node:vm');
  const read=file=>fs.readFileSync(require.resolve('../release/public/pdk/'+file),'utf8');
  const elements={},events={},timers=new Map(),active=[];
  let clock=0;
  class Element {
    dataset={};children=[];style={setProperty(){}};classList={toggle(){}};
    setAttribute(name,value) {this[name]=String(value);}
    insertAdjacentHTML(at,html) {
      assert.equal(at,'beforeend');
      this.markup=(this.markup||'')+html;
    }
    set innerHTML(html) {
      this.markup=html;
      for(const m of html.matchAll(/ id="(\w+)"/g)) elements[m[1]]=new Element();
    }
    replaceChildren(...items) {this.children=items;}
    click() {if(!this.disabled) this.onclick({target:this});}
    showModal(){this.open=true;}
    close(){this.open=false;}
  }
  const root=new Element();
  root.innerHTML=read('index.html');
  const listen=(name,cb)=>{events[name]=cb;};
  const document={
    getElementById:id=>elements[id],createElement:()=>new Element(),addEventListener:listen,
    querySelectorAll:()=>[],querySelector:()=>null
  };
  const PDK=seed===undefined?E:{...E,start:(table,rule,limit,s=seed,shared)=>E.start(table,rule,limit,s,shared)};
  const window={PDK,ArcadeSolo:{active:on=>active.push(on)},addEventListener:listen};
  vm.runInNewContext(read('game.js'),{Cards:require('./deck-fixture.cjs')('pdk',window),
    window,document,
    localStorage:{
      getItem:k=>store.get(k)??null,
      setItem(k,v){if(blocked) throw Error('只读');store.set(k,v);}
    },
    setTimeout(fn){timers.set(++clock,fn);return clock;},
    clearTimeout(id){timers.delete(id);}
  });
  const tick=()=>{const [id,fn]=timers.entries().next().value;timers.delete(id);fn();};
  return {ui:elements,events,timers,tick,active,document};
}
test('单人界面事件模拟：暂停冻结、主动恢复、理牌与提示到结算、拒写仍可玩',()=>{
  const {ui,events,timers,tick,active,document}=harness(new Map([['pdk.v1.6','broken']]),true);
  assert.match(ui.storage.textContent,/损坏/);
  ui.quick.click();
  assert.match(ui.storage.textContent,/写入/);
  assert.equal(active.at(-1),true);
  for(const name of ['arcade-pause','blur','visibilitychange']) {
    document.hidden=name==='visibilitychange';
    events[name]();
    document.hidden=false;
    assert.equal(active.at(-1),false);
    assert.equal(timers.size,0);
    ui.resume.click();
    assert.equal(active.at(-1),true);
  }
  ui.sort.click();
  for(let i=0;i<145 && active.at(-1);i++) {
    if(timers.size) tick();
    else if(!ui.hint.disabled) {
      ui.hint.click();
      assert.equal(ui.play.disabled,false);
      ui.play.click();
    } else {
      assert.equal(ui.pass.disabled,false);
      ui.pass.click();
    }
  }
  assert.equal(active.at(-1),false);
  assert.match(ui.sheet.markup,/再来一局/);
  ui.next.click();
  assert.equal(active.at(-1),true);
  assert.equal(ui.hand.children.length,15);
});
function playFourSharedTurns(seed) {
  const store=new Map();
  const {ui,timers,active}=harness(store,false,seed);
  ui.tables.onclick({target:{dataset:{table:'gate'}}});
  ui.shared.click();
  ui.tour.click();
  for(let i=0;i<4;i++) {
    assert.equal(active.at(-1),false);
    assert.equal(ui.hand.children.length,0);
    ui.reveal.click();
    assert.equal(active.at(-1),true);
    assert.equal(timers.size,0);
    if(ui.hint.disabled) ui.pass.click();
    else {ui.hint.click();ui.play.click();}
  }
  const saved=E.decode(store.get('pdk.v1.6'));
  assert.equal(saved.shared,true);
  assert.equal(saved.rounds[0].history.length,4);
  assert.equal(saved.rounds[0].seed,seed);
  return {store,saved,ui};
}
test('同屏联赛换手全遮牌，无电脑计时，重载后待确认',()=>{
  const {store,saved}=playFourSharedTurns(2026);
  assert.equal(saved.rounds[0].result,null);
  const restored=harness(store);
  restored.ui.saves.onclick({target:{dataset:{slot:'6'}}});
  assert.match(restored.ui.sheet.markup,/请交给/);
  assert.equal(restored.ui.hand.children.length,0);
  restored.ui.reveal.click();
  assert.equal(restored.ui.hand.children.length,saved.rounds[0].hands[saved.rounds[0].turn].length);
});
test('关牌桌同屏第四步合法走完，重载显示结算且不重复计分',()=>{
  const {store,saved,ui}=playFourSharedTurns(151);
  const round=saved.rounds[0];
  assert.deepEqual(round.history.map(p=>[p.seat,p.name,p.cards.length]),[
    [0,'飞机带翅',10],[2,'过牌',0],[1,'过牌',0],[0,'顺子',6]
  ]);
  assert.equal(round.result.winner,0);
  assert.deepEqual(round.result.delta,[64,-32,-32]);
  assert.match(ui.sheet.markup,/青舟先跑完了/);
  const restored=harness(store);
  restored.ui.saves.onclick({target:{dataset:{slot:'6'}}});
  assert.match(restored.ui.sheet.markup,/青舟先跑完了/);
  assert.doesNotMatch(restored.ui.sheet.markup,/请交给/);
  assert.equal(store.get('pdk.v1.6'),E.encode(saved));
  restored.ui.next.click();
  assert.match(restored.ui.sheet.markup,/请交给/);
  assert.equal(restored.ui.hand.children.length,0);
  assert.deepEqual(E.totals(E.decode(store.get('pdk.v1.6'))),round.result.delta);
});
test('联赛结算恢复后逐局核账，下一局按赢家领出，暂停重开清分',()=>{
  const series=E.start('classic',{},6,2026);
  const g=series.rounds[0];
  for(let i=0;i<144 && !g.result;i++) assert.ok(E.play(g,E.bot(E.view(g))));
  assert.ok(g.result);
  const store=new Map([['pdk.v1.6',E.encode(series)]]);
  const {ui}=harness(store);
  ui.saves.onclick({target:{dataset:{slot:'6'}}});
  ui.history.click();
  assert.match(ui.content.markup,/联赛积分/);
  assert.match(ui.content.markup,/合计/);
  ui.close.click();
  ui.next.click();
  const saved=()=>E.decode(store.get('pdk.v1.6'));
  assert.equal(saved().rounds[1].starter,g.result.winner);
  assert.deepEqual(E.totals(saved()),g.result.delta);
  ui.pause.click();
  ui.again.click();
  ui.replace.click();
  assert.equal(saved().rounds.length,1);
  assert.deepEqual(E.totals(saved()),[0,0,0]);
});

test('同屏换手与暂停返回选桌均可取消，确认后能恢复未亮出的手牌',()=>{
  const {ui}=harness();
  ui.shared.click();
  ui.quick.click();
  for(const resume of [false,true]) {
    if(resume) {ui.reveal.click();ui.pause.click();}
    ui.back.click();
    assert.equal(ui.dialog.open,true);
    ui.cancel.click();
    assert.equal(ui.dialog.open,false);
    assert.equal(ui.lobby.hidden,true);
    assert.equal(ui.hand.children.length,0);
  }
  ui.back.click();
  ui.leave.click();
  assert.equal(ui.lobby.hidden,false);
  ui.saves.onclick({target:{dataset:{slot:'1'}}});
  assert.equal(ui.hand.children.length,0);
  ui.reveal.click();
  assert.equal(ui.hand.children.length,15);
});
