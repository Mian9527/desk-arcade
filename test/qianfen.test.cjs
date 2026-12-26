'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/qianfen/engine.js');
const {quick,river,lake}=E.tables;
test('三桌去牌、张数、总分、再开',()=>{
  for(const [key,t] of Object.entries(E.tables)){
    const g=E.start(key,0,31);
    const deck=g.hands.flat().concat(g.bottom);
    assert.deepEqual(g.hands.map(h=>h.length),Array(3).fill(t.size));
    assert.equal(g.bottom.length,t.bottom);
    assert.equal(E.points(deck),100*t.packs);
    for(const r of t.remove) assert.ok(!deck.includes(r));
    for(const r of t.ranks) assert.equal(deck.filter(v=>v===r).length,t.packs*4);
    E.act(g,[g.hands[0][0]]);
    assert.notDeepEqual(g,E.start(key,0,31));
    const fresh=E.start(key,0,32);
    assert.deepEqual(fresh.scores,[0,0,0]);
    assert.equal(fresh.top,null);
    assert.notDeepEqual(fresh.hands,E.start(key,0,31).hands);
  }
});
test('顺子跳缺、连对、连三、2 不入连牌、五十K和炸弹压制',()=>{
  const m=(a,t=quick)=>E.shape(a,t);
  assert.equal(m([5,8,9,10,11]).kind,'顺子');
  assert.equal(m([5,8,9,10,11],river),null);
  assert.equal(m([11,12,13,14,15]),null);
  assert.equal(m([8,8,9,9]),null);
  assert.equal(m([8,8,9,9,10,10]).kind,'连对');
  assert.equal(m([9,9,9,8,8,8]).kind,'连三');
  assert.equal(m([9,9,9,8,8,10]),null);
  assert.equal(m([5,10,13]),null);
  const s=m([13,5,10],lake);
  assert.ok(E.beats(s,m([15,15,15])));
  assert.ok(!E.beats(s,s));
  assert.ok(E.beats(m([5,5,5,5]),s));
  assert.ok(E.beats(m([5,5,5,5,5]),m([15,15,15,15])));
  assert.ok(!E.beats(m([10,10]),m([9])));
  assert.ok(!E.beats(m([9,10,11,12,13,14]),m([8,9,10,11,12])));
  assert.ok(!E.beats(m([10]),m([10])));
});
function fixture(hands,table='quick'){
  return Object.assign(E.start(table,0,3),{hands,bottom:[]});
}
test('非法行动不改状态，过牌后能再接，头游赢墩后接风',()=>{
  const g=fixture([[5,15],[10,9],[13,8]]);
  for(const cards of [[],[8],[5,5],[15,5]]) assert.throws(()=>E.act(g,cards));
  assert.equal(g.actions.length,0);
  E.act(g,[5]); E.act(g,[]); E.act(g,[13]);
  E.act(g,[15]); assert.equal(g.turn,1);
  E.act(g,[]); E.act(g,[]);
  assert.equal(g.turn,1);
  assert.deepEqual(g.captures,[15,0,0]);
  assert.equal(g.top,null);
  E.act(g,[9]); E.act(g,[]);
  assert.equal(g.turn,1);
  E.act(g,[10]);
  assert.equal(g.phase,'over');
  assert.deepEqual(g.scores,[45,10,-30]);
  assert.throws(()=>E.next(g));
  assert.throws(()=>E.act(g,[]));
});
test('压掉头游后只需另一家过，尾牌与暗底分只归头游',()=>{
  const g=fixture([[5],[8,9],[10,13]],'river');
  g.bottom=[5,5,10,11,12,14];
  E.act(g,[5]);E.act(g,[8]);E.act(g,[]);
  assert.equal(g.turn,1);
  assert.equal(g.captures[1],5);
  E.act(g,[9]);
  assert.deepEqual(g.history[0].rows.map(r=>r.extra),[40,0,0]);
  assert.deepEqual(g.scores,[100,5,-60]);
});
test('出炸即记与收墩计炸，张数门槛与净分',()=>{
  for(const table of ['river','lake','quick']) {
    const g=fixture([[...Array(6).fill(8),11],[...Array(7).fill(9),12],[13]],table);
    E.act(g,Array(6).fill(8));
    assert.equal(g.bombs[0],table==='river'?40:0);
    E.act(g,Array(7).fill(9));
    E.act(g,[]); E.act(g,[]);
    assert.deepEqual(g.bombs,table==='river'?[0,60,-60]:table==='lake'?[-30,60,-30]:[-40,80,-40]);
  }
  assert.equal(E.bombValue(E.shape([8,8,8,8],lake),lake),0);
});
test('同局两人达到千分时先比累计，平分按走完顺序',()=>{
  for(const lead of [0,5]){
    const g=fixture([[10],[9],[11]]);
    g.target=1000;
    g.scores=[990+lead,970,940];
    g.turn=1;
    E.act(g,[9]);E.act(g,[]);E.act(g,[10]);

    assert.equal(g.phase,'over');
    assert.deepEqual(g.order,[1,0,2]);
    assert.equal(g.history[0].standings[0],lead?0:1);
  }
});
test('电脑只接收自身手牌、公开牌与余张',()=>{
  const g=E.start('river',1000,2);
  const a=E.view(g);
  [g.hands[1][0],g.bottom[0]]=[g.bottom[0],g.hands[1][0]];
  assert.deepEqual(E.view(g),a);
  assert.deepEqual(Object.keys(a).sort(),['hand','pot','rivals','table','top']);
  assert.deepEqual(E.choose(a),E.choose(E.view(g)));
});
test('损坏、非法、截断和版本不符的存档安全丢弃',()=>{
  const g=E.start('quick',0,9);
  const saved=E.save(g);
  for(const raw of [null,'','{',saved.slice(1),saved.replace('quick','river'),E.save({...g,actions:[[]]}),E.save({...g,actions:[null]}),E.save({...g,table:'__proto__'}),saved.replace('[1,','[2,')]) assert.equal(E.restore(raw),null);
  assert.throws(()=>E.start('other'));
});
test('随机合法行动与电脑整场千分赛均可收束，逐局守恒，跨局存档回放',()=>{
  let seed=317;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const [key,t] of Object.entries(E.tables)) for(let run=0;run<4;run++){
    const g=E.start(key,run<2?1000:0,run+86,1+run%3);
    while(true) {
      let steps=0;
      while(g.phase==='play'){
        const v=E.view(g);
        let cards;
        if(run%2) {
          const moves=E.legal(v.hand,t,v.top);
          cards=v.top&&(!moves.length||rand()<.27)?[]:moves[Math.floor(rand()*moves.length)].cards;
        } else cards=E.choose(v);
        E.act(g,cards);
        if(++steps===8&&g.history.length===0) assert.deepEqual(E.restore(E.save(g)),g);
        assert.ok(steps<=9*t.size);
      }
      const last=g.history.at(-1);
      assert.equal(new Set(last.order).size,3);
      assert.equal(last.rows.reduce((a,r)=>a+r.gain,0),t.packs*100);
      assert.equal(last.rows.reduce((a,r)=>a+r.bomb,0),0);
      assert.equal(g.scores[last.standings[0]],Math.max(...g.scores));
      assert.ok(g.history.length<=Math.ceil(30/t.packs));
      if(g.phase==='over') break;
      assert.ok(Math.max(...g.scores)<1000);
      if(g.history.length===1) assert.deepEqual(E.restore(E.save(g)),g);
      E.next(g);
      assert.equal(g.turn,last.order[0]);
    }
    assert.ok(g.target?Math.max(...g.scores)>=1000:g.history.length===1);
    assert.deepEqual(E.restore(E.save(g)),g);
  }
});

// Minimal event/timer harness for the controller only. No browser or layout engine.
function controller(storage=new Map()) {
  const vm=require('node:vm');
  const src=require('node:fs').readFileSync(require.resolve('../release/public/qianfen/game.js'),'utf8');
  function surface(){
    const handlers={};
    return {dataset:{},classList:{toggle(){}},contains:()=>false,
      addEventListener(key,f){handlers[key]=f;},
      emit(key,e){handlers[key](e);}};
  }
  const app=surface(),header=surface(),warning=surface(),win=surface(),doc=surface();
  const elements={app,header,warning,sound:surface(),help:surface(),pause:surface()};
  const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  let timer,active;
  Object.assign(doc,{getElementById:i=>elements[i],querySelector:q=>q==='header'?header:null});
  Object.assign(win,{Qianfen:E,ArcadeSolo:{active(v){active=v;}},scrollTo(){}});
  vm.runInNewContext(src,{Cards:require('./deck-fixture.cjs')('qianfen',win),window:win,document:doc,localStorage,setTimeout:f=>{timer=f;},clearTimeout:()=>{timer=null;}});
  const click=a=>app.emit('click',{target:{closest:()=>({dataset:{a}})}});
  return {app,header,win,doc,warning,click,storage,active:()=>active,tick:()=>timer?.(),waiting:()=>!!timer};
}
test('单机界面逻辑：提示、聊天与输入隔离、手动恢复、重载、下一局及重开',()=>{
  let c=controller();
  assert.equal(c.active(),false);
  c.click('table-river');c.click('new-1000');
  assert.equal(c.active(),true);
  const before=c.app.innerHTML;
  for(const code of ['KeyB','KeyH','KeyP','Enter']) c.win.emit('keydown',{code,target:{closest:()=>true}});
  assert.equal(c.app.innerHTML,before);
  for(const event of ['arcade-pause','blur','visibilitychange']){
    if(event==='visibilitychange'){c.doc.hidden=true;c.doc.emit(event);c.doc.hidden=false;c.doc.emit(event);}
    else c.win.emit(event);
    assert.equal(c.app.dataset.page,'pause');
    assert.equal(c.active(),false);
    c.click('resume');
  }
  c.click('hint');c.click('play');
  assert.ok(c.waiting());
  c.click('help');
  assert.ok(!c.waiting());
  assert.equal(c.active(),false);
  c.win.emit('blur');c.click('back');
  assert.equal(c.app.dataset.page,'pause');
  c=controller(c.storage);
  assert.match(c.app.innerHTML,/继续对局/);
  c.click('resume');
  let count=0;
  while(c.app.dataset.page==='play'){
    if(c.waiting()) c.tick();
    else {
      c.click('hint');
      if(c.app.innerHTML.includes('没有更大的牌')) c.click('pass');
      else c.click('play');
    }
    assert.ok(++count<400);
  }
  assert.equal(c.active(),false);
  assert.match(c.app.innerHTML,/下一局/);
  c.click('ledger');c.click('back');c.click('next');
  assert.match(c.app.innerHTML,/第 2 局/);
  c.click('pause');c.click('restart');c.click('cancel');
  assert.equal(c.app.dataset.page,'pause');
  c.click('restart');c.click('confirm');
  assert.match(c.app.innerHTML,/第 1 局/);
});
test('同屏交接不露手牌，存储拒写后仍能完成整局',()=>{
  const c=controller({get(){return null;},set(){throw Error('denied');}});
  c.click('people-3');c.click('new-0');
  assert.match(c.warning.textContent,/无法保存/);
  for(let i=0;i<240&&c.app.dataset.page!=='result';i++){
    assert.equal(c.app.dataset.page,'handoff');
    assert.doesNotMatch(c.app.innerHTML,/data-a="pick/);
    c.click('reveal');c.click('hint');
    c.click(c.app.innerHTML.includes('没有更大的牌')?'pass':'play');
  }
  assert.match(c.app.innerHTML,/获胜/);
  c.click('restart');
  assert.equal(c.app.dataset.page,'handoff');
});

test('换手及暂停离场可取消，普通牌桌仅由共享组件确认',()=>{
  const c=controller();
  let prompt;
  c.doc.body={append(el){prompt=el;}};
  c.doc.createElement=()=>({
    cancel:{},ok:{},setAttribute(){},showModal(){this.open=true;},
    querySelectorAll(){return [this.cancel,this.ok];},
    close(){this.open=false;this.onclose();},remove(){prompt=null;}
  });
  function leave(){
    let intercepted=false;
    c.header.emit('click',{button:0,target:{closest:q=>q.startsWith('a[')?{}:null},preventDefault(){intercepted=true;}});
    return intercepted;
  }
  c.click('people-3');c.click('new-0');
  for(const page of ['handoff','pause']){
    if(page==='pause') c.click('pause');
    assert.ok(leave());
    assert.ok(prompt.open);
    prompt.cancel.onclick();
    assert.equal(c.app.dataset.page,page);
    assert.doesNotMatch(c.app.innerHTML,/data-a="pick/);
  }
  c.click('menu');prompt.cancel.onclick();
  assert.equal(c.app.dataset.page,'pause');
  c.click('resume');c.click('reveal');
  assert.equal(leave(),false);
  c.win.emit('keydown',{code:'KeyP',target:{},preventDefault(){}});
  assert.match(c.app.innerHTML,/领出时不能过牌/);
  c.click('pause');c.click('menu');prompt.ok.onclick();
  assert.equal(c.app.dataset.page,'menu');
  assert.match(c.app.innerHTML,/继续对局/);
  assert.equal(leave(),false);
});
