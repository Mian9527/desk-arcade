'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/paoyao/engine.js');
const fs=require('node:fs');
const vm=require('node:vm');
const deck=Array.from({length:108},(_,i)=>i);
function cards(pattern){
  const available=deck.slice();
  return [...pattern].map(ch=>{
    const i=available.findIndex(c=>E.ranks[E.rank(c)]===(ch==='T'?'10':ch));
    assert.ok(i>=0,pattern);
    return available.splice(i,1)[0];
  });
}
function compare(a,b,k='river'){
  return E.beats(E.classify(cards(a),k),E.classify(cards(b),k));
}
function rand(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
test('双副各 27 张，明记红桃 3 开局，200 分',()=>{
  const s=E.start('river',1,deck);
  assert.equal(E.points(deck),200);
  assert.equal(E.points(cards('5TK')),25);
  assert.equal(s.turn,1);
  assert.equal(E.rank(13),0);
  assert.equal(E.suit(13),1);
  assert.deepEqual(s.hands.map(h=>h.length),[27,27,27,27]);
  assert.equal(new Set(s.hands.flat()).size,108);
  assert.throws(()=>E.start('river',1,Array(108).fill(1)));
});
test('幺与普通炸、王炸逐级比较，两桌次序不同',()=>{
  for(const [key,list] of Object.entries({
    river:['大','333','小小','3333','大小','A44','33333','大大','小小大','333333','A444','大大小','3333333','33333333','大大小小','A4444','A44444','A44444444'],
    forest:['大','222','小大','2222','大大','A44','22222','小小大','222222','A444','2222222','大大小小','22222222','A4444','A44444']
  })){
    for(let i=1;i<list.length;i++){
      assert.ok(compare(list[i],list[i-1],key),list[i]);
      assert.ok(!compare(list[i-1],list[i],key));
    }
  }
  assert.ok(!compare('小大','小小','forest'));
  assert.ok(!compare('大大小','小小大','forest'));
  assert.ok(!compare('A44','A44'));
  for(const p of ['AA44','A4','大44','大大小4','345','KA2','44556','444555666'])
    assert.equal(E.classify(cards(p),'river'),null);
});
test('跟牌须同型，龙比较重数、长度、高点与炸弹门槛',()=>{
  assert.ok(compare('3','2'));
  assert.ok(!compare('3','2','forest'));
  assert.ok(!compare('33','2'));
  assert.ok(compare('4567','456'));
  assert.ok(!compare('JQK','4567'));
  assert.ok(!compare('556677','456'));
  assert.ok(compare('444','JQK'));
  assert.ok(!compare('333','445566'));
  assert.ok(!compare('小小','445566'));
  assert.ok(compare('4444','JJQQKK'));
  assert.ok(!compare('A44','333444555','forest'));
  assert.ok(compare('55555','333444555','forest'));
  assert.ok(compare('444555666','333444555','forest'));
});
function setup(hands,key='river'){
  const s=E.start(key);
  s.hands=hands.map(cards);s.turn=0;
  return s;
}
function put(s,p){
  const h=s.hands[s.turn].slice();
  const cs=cards(p).map(c=>h.splice(h.findIndex(i=>E.rank(c)===E.rank(i)),1)[0]);
  assert.ok(E.play(s,cs));
}
test('非法动作无副作用，已过牌者在改压后仍能跟，分归最终大牌',()=>{
  const s=setup(['56','T4','84','K4']);
  const copy=structuredClone(s);
  for(const bad of [[],[108],[1],[2,2],cards('56'),null])assert.equal(E.play(s,bad),false);
  assert.deepEqual(s,copy);
  put(s,'5');put(s,'');put(s,'8');put(s,'');put(s,'');put(s,'T');put(s,'');put(s,'K');
  assert.equal(s.pot,25);
  put(s,'');put(s,'');put(s,'');
  assert.equal(s.turn,3);
  assert.deepEqual(s.score,[0,25]);
  assert.equal(s.pot,0);
});
test('头游接风、搭档续抓到 90、未收桌分与双飞',()=>{
  const s=setup(['5','44','TK','66']);
  s.score=[75,30];
  put(s,'5');put(s,'');put(s,'');put(s,'');
  assert.equal(s.turn,2);
  assert.deepEqual(s.order,[0]);
  put(s,'T');put(s,'');put(s,'');
  assert.equal(s.result.reason,'头游扛旗');
  assert.equal(s.score[0],90);
  assert.equal(E.play(s,[]),false);
  const d=setup(['4','77','5','66']);
  put(d,'4');put(d,'');put(d,'5');
  assert.deepEqual(d.result,{winner:0,reason:'双飞出清',award:4,grade:'大雪'});
  assert.equal(d.pot,5);
});
test('抓到 140 后松江追雪，林海立即计雪，25 分脱雪，赢家锁定',()=>{
  for(const key of ['river','forest'])for(const score of [0,5,20,25]){
    const s=setup(['T4','57','69','8K'],key);
    s.score=[130,score];
    put(s,'T');put(s,'');put(s,'');put(s,'');
    if(key==='river'&&score<25){
      assert.equal(s.result,null);assert.equal(s.locked.winner,0);
      put(s,'4');put(s,'5');put(s,'');put(s,'');
      if(score<20){put(s,'7');put(s,'');put(s,'K');put(s,'');put(s,'8')}
    }
    assert.equal(s.result.winner,0);
    assert.equal(s.result.award,score>=25||key==='river'&&score===20?1:score===0&&key==='forest'?4:2);
  }
});
test('提示枚举覆盖样本手牌的全部合法点数组合，电脑仅见手牌与公开信息',()=>{
  for(const key of Object.keys(E.tables)){
    const s=setup(['44A345567小大','2','K','A'],key);
    const v=E.view(s), h=v.hand;
    assert.equal(v.hands,undefined);assert.equal(v.deck,undefined);
    const sig=cs=>cs.map(E.rank).sort((a,b)=>a-b).join(',');
    const set=new Set(E.options(h,key).map(m=>sig(m.cards)));
    for(let i=1;i<2**h.length;i++){
      const cs=h.filter((_,j)=>i&(1<<j));
      if(E.classify(cs,key))assert.ok(set.has(sig(cs)));
    }
    const a=E.advise(v);
    s.hands[1]=cards('6');
    assert.deepEqual(E.advise(E.view(s)),a);
  }
});
test('随机合法与电脑混合推进，无死循环，牌与分守恒，长线恢复和重开',()=>{
  const random=rand(381);
  for(const key of Object.keys(E.tables))for(let i=0;i<12;i++){
    let s=E.start(key,i<2?6:1,E.shuffle(random));
    for(;;){
      while(!s.result){
        assert.ok(s.moves.length<432);
        assert.ok(s.hands[s.turn].length>0);
        const v=E.view(s),a=E.advise(v);
        const pick=i%2?(a.pass?[]:a.moves[0].cards):
          (v.top&&(!a.moves.length||random()<0.3)?[]:a.moves[Math.floor(random()*a.moves.length)].cards);
        assert.ok(E.play(s,pick));
        const left=s.hands.flat();
        assert.equal(s.score[0]+s.score[1]+s.pot+E.points(left),200);
        assert.equal(new Set([...left,...s.moves.flat()]).size,108);
        if(s.moves.length===11)assert.deepEqual(E.restore(E.save(s)),s);
      }
      assert.deepEqual(E.restore(E.save(s)),s);
      if(Math.max(...s.tally)>=s.goal)break;
      const prev=s;s=E.next(s,E.shuffle(random));
      if(prev.order.length)assert.equal(s.turn,prev.order[0]);
      assert.deepEqual(s.tally,prev.tally);
    }
    assert.throws(()=>E.next(s));
    const fresh=E.start(key,s.goal,E.shuffle(random));
    assert.deepEqual(fresh.tally,[0,0]);assert.equal(fresh.moves.length,0);
  }
});
test('损坏存档、非法历史、超界输入都拒绝恢复',()=>{
  const s=E.start();
  for(const bad of ['{',null,'{}',JSON.stringify({...s,v:1,deals:[{deck,moves:[[]]}]}),E.save(s).replace('river','__proto__')])assert.equal(E.restore(bad),null);
});

// Exercise the controller with an in-memory event loop, no browser or real storage.
test('教学、手动暂停、电脑停手、短局结算、长赛恢复与拒写保护',()=>{
  const source=fs.readFileSync(require.resolve('../release/public/paoyao/game.js'),'utf8');
  const data=new Map([['paoyao.v1.sound','off']]);
  function boot(block=false){
    const nodes=new Map(),events={},timers=new Map();
    let active=false,serial=0,table;
    function el(id){
      if(!nodes.has(id))nodes.set(id,{querySelector:el,innerHTML:'',textContent:''});
      return nodes.get(id);
    }
    const listen=(name,fn)=>{events[name]=fn};
    const context={
      ArcadeTable:{watch:get=>{table=get}},
      window:{Paoyao:{...E,start:(k,g)=>E.start(k,g,deck)},ArcadeSolo:{active:v=>{active=v}},addEventListener:listen},
      document:{addEventListener:listen,getElementById:el,querySelector:()=>null},
      setTimeout(fn){timers.set(++serial,fn);return serial},clearTimeout(id){timers.delete(id)},
      localStorage:{getItem:k=>data.get(k),setItem(k,v){if(block)throw Error('拒绝');data.set(k,v)}}
    };
    context.Cards=require('./deck-fixture.cjs')('paoyao',context.window);
    vm.runInNewContext(source,context);
    function click(doit){
      const b={dataset:{do:doit},closest:()=>b};
      events.click({target:b,detail:1});
    }
    function tick(){
      const item=timers.entries().next().value;
      if(!item)return false;
      timers.delete(item[0]);item[1]();return true;
    }
    return {el,events,click,tick,table,doc:context.document,active:()=>active};
  }
  const a=boot();
  a.click('rules');
  for(const c of [1,14,11])a.click('try-'+c);
  assert.match(a.el('lesson').textContent,/漂亮/);
  a.click('close');a.click('new-1');
  for(const paused of [false,true]){
    if(paused)a.click('pause');
    a.click('rules');
    const sheet=a.el('sheet').innerHTML;
    assert.match(sheet,/雪分与续局/);
    assert.equal((sheet.match(/data-do="(?:close|backpause)"/g)||[]).length,1);
    assert.equal(a.active(),false);
    assert.equal(a.tick(),false);
    a.click(paused?'backpause':'close');
    assert.equal(a.active(),!paused);
    if(paused)a.click('close');
  }
  a.click('pause');a.click('leave');
  assert.match(a.el('sheet').innerHTML,/确认离开/);
  a.click('backpause');a.click('close');
  assert.equal(a.active(),true);
  for(const pause of ['blur','arcade-pause','visibilitychange']){
    a.doc.hidden=pause==='visibilitychange';
    a.events[pause]();assert.equal(a.active(),false);assert.equal(a.tick(),false);
    a.doc.hidden=false;a.events.visibilitychange();assert.equal(a.active(),false);
    a.click('close');assert.equal(a.active(),true);
  }
  for(let i=0;i<432&&a.active();i++){
    const {state,scores,scoreUnit}=a.table();
    assert.equal(scoreUnit,'分');
    assert.deepEqual([0,1,2,3].map(scores),[...state.score,...state.score]);
    if(a.tick())continue;
    a.click('hint');
    a.click(a.el('[data-do="play"]').disabled?'pass':'play');
  }
  assert.match(a.el('app').innerHTML,/逐轮抓分明细/);
  assert.equal(a.active(),false);
  assert.doesNotMatch(a.el('app').innerHTML,/累计/);
  const done=data.get('paoyao.v1.1');
  a.click('clear');a.click('play');
  assert.equal(data.get('paoyao.v1.1'),done);
  a.click('next');
  assert.equal(a.table().state.moves.length,0);
  assert.notEqual(a.el('feedback').className,'warn');
  a.click('pause');a.click('leave');a.click('home');
  a.click('new-6');a.tick();
  assert.match(a.el('app').innerHTML,/累计 0 ∶ 0 星/);
  const before=data.get('paoyao.v1.6');
  const b=boot();
  assert.match(b.el('app').innerHTML,/继续长赛/);
  b.click('load-6');assert.equal(before,data.get('paoyao.v1.6'));
  b.click('pause');b.click('restart');b.click('begin-6');
  assert.equal(E.restore(data.get('paoyao.v1.6')).moves.length,0);
  const c=boot(true);c.click('load-1');
  assert.match(c.el('notice').textContent,/未能保存/);assert.equal(c.active(),true);
});
