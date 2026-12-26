'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('../release/public/tractor/engine.js');
const play=(table=2)=>Object.assign(T.deal(table,false,55),{trump:1,phase:'play',turn:0});
const lead=(s,cards)=>{s.trick=[{seat:0,cards}];return s;};
const pair=c=>[c,c+54], three=c=>[...pair(c),c+108];
const train=[...pair(1),...pair(2)];
test('四人发牌、底牌与总分，开局可按种子重现',()=>{
  for(let i=0;i<7;i++){
    const s=T.deal(i,false,123);
    assert.deepEqual(s,T.deal(i,false,123));
    const all=s.hands.flat().concat(s.bottom);
    assert.equal(new Set(all).size,s.decks*54);
    assert.equal(T.points(all),100*s.decks);
    for(const h of s.hands)assert.equal(h.length,[0,12,25,39][s.decks]);
  }
});
test('抢亮、反主、无主、三张压两王，不能越级乱叫或错埋',()=>{
  const s=T.deal(4,false,4);
  s.hands=[[0],pair(13),pair(52),three(26)];
  assert.throws(()=>T.move(s,3));
  T.move(s,1);
  assert.equal(T.bids(s,s.hands[1]).length,1);
  T.move(s,13*4+2);
  T.move(s,52*4+2);
  assert.equal(s.trump,4);
  T.move(s,26*4+3);
  for(let i=0;i<3;i++)T.move(s,null);
  assert.equal(s.dealer,3); assert.equal(s.phase,'bury');
  assert.equal(s.trump,2);
  assert.throws(()=>T.move(s,[26]));
  assert.equal(T.bids(T.deal(5),pair(52)).length,0);
});
test('无人亮翻底，埋底及新局清空',()=>{
  const s=T.deal(0,false,16);
  const flip=s.bottom.find(c=>T.suit(c)<4);
  for(let i=0;i<4;i++)T.move(s,null);
  assert.equal(s.trump,T.suit(flip));
  T.move(s,T.suggest(T.view(s)));
  assert.equal(s.hands[0].length,12);
  assert.equal(s.bottom.length,6);
  assert.equal(T.deal(0).actions.length,0);
});
test('级牌跳过和主牌连组，副级平权，王大于级牌',()=>{
  const s=play();s.level=5;
  assert.equal(T.describe(s,[...pair(2),...pair(4)]),'2连对');
  assert.equal(T.describe(s,[...pair(25),...pair(3),...pair(16),...pair(52),...pair(53)]),'5连对');
  assert.equal(T.parts(s,[...pair(3),...pair(29)]).length,2);
  assert.equal(T.winner(s,[{seat:1,cards:[3]},{seat:2,cards:[29]}]),1);
  assert.equal(T.winner(s,[{seat:1,cards:[16]},{seat:2,cards:[52]}]),2);
});
test('跟色、缺门、拆对和强制连对，副本可互换',()=>{
  const s=lead(play(),train),h=[...pair(4),...pair(5),...pair(7),10,19];
  assert.match(T.check(s,h,[4,5,7,19]),/跟足/);
  assert.match(T.check(s,h,[...pair(4),...pair(7)]),/连对/);
  assert.equal(T.check(s,h,[59,58,4,5]),'');
  assert.equal(T.check(s,[4,17,19,24],[4,17,19,24]),'');
  assert.match(T.check(s,[...pair(4),5,7,9],[4,5,7,9]),/对子/);
  assert.ok(T.check(s,h,[4,4,7,5]));
  assert.ok(T.check(s,h,[4,5]));
  assert.equal(T.check(lead(s,[1]),h,[58]),'');
});
test('三副跟刻、连刻降配与华府保三',()=>{
  const s=lead(play(4),three(1)),h=[...three(6),8,10,12];
  assert.match(T.check(s,h,[6,60,8]),/三同/);
  lead(s,[...three(1),...three(2)]);
  const pool=[...three(3),...three(5),...pair(4)];
  assert.match(T.check(s,pool,[...three(3),...three(5)]),/连对/);
  assert.equal(T.check(s,pool,[...pair(3),...pair(4),...pair(5)]),'');
  lead(s,pair(1));
  assert.match(T.check(s,h,[10,12]),/对子/);
  s.table=6;
  assert.equal(T.check(s,h,[10,12]),'');
  assert.match(T.check(s,h.concat(pair(7)),[10,12]),/对子/);
});
test('甩牌失败出可压小组，甩成不拆，毙牌需全主同型、可盖毙',()=>{
  const s=play(); s.hands=[[12,8],[10],[4],[2]];
  T.move(s,[12,8]);assert.deepEqual(s.trick[0].cards,[8]);assert.equal(s.trick[0].failed,true);
  const z=play();z.hands=[[12,11],[10],[4],[2]];
  T.move(z,[12,11]);assert.equal(z.trick[0].failed,false);
  const win=(...sets)=>T.winner(s,sets.map((cards,seat)=>({seat,cards})));
  assert.equal(win(train,[...pair(15),...pair(18)]),0);
  assert.equal(win(train,[...pair(15),...pair(16)],[...pair(16),...pair(17)]),2);
  assert.equal(win(pair(5),[52,53],[...pair(7)]),2);
  assert.equal(win([...pair(12),11],[...pair(16),3],[...pair(17),52]),2);
  assert.equal(win([12],[38],[14],[1]),2);
});
test('分档与各桌抠底，守底、换庄、过 A 及局间升级',()=>{
  assert.deepEqual([0,15,20,40,60,80,100].map(x=>T.score(0,x).up),[2,1,1,0,0,1,2]);
  for(const i of [1,2,3,4,5,6]){
    const n=T.tables[i].decks*20;
    assert.deepEqual([0,n-5,n,2*n,3*n].map(x=>T.score(i,x).up),[3,2,1,0,1]);
    assert.equal(T.score(i,n*2).win,true);
  }
  assert.deepEqual([2,3,4,5,6].map(i=>T.factor(play(i),train)),[8,6,16,5,8]);
  assert.equal(T.factor(play(4),[...three(1),...three(2)]),64);
  assert.equal(T.factor(play(3),[12,11]),3);
  function end(last,level){
    const s=play();s.long=true;s.levels=[level,2];s.bottom=[3,8,11];s.hands=[[1],[last],[4],[5]];
    for(const h of s.hands)T.move(s,h);
    return s;
  }
  const s=end(12,2);
  assert.equal(s.result.total,50);assert.equal(s.result.dealer,2);
  const n=T.next(s,123);
  assert.equal(n.level,3);assert.equal(n.round,2);
  const z=end(2,14);
  assert.equal(z.result.over,true);assert.equal(z.result.mult,2);
  const guard=play();guard.long=true;guard.levels=[14,2];guard.bottom=[8];guard.hands=[[12],[1],[4],[5]];
  for(const h of guard.hands)T.move(guard,h);
  assert.equal(guard.result.mult,0);assert.equal(guard.result.team,0);assert.ok(guard.result.over);
});
test('电脑仅持公开视图，损坏或伪造存档被拒',()=>{
  const s=T.deal(2,true,42),v=T.view(s);
  for(const k of ['start','actions','bottom','hands','seed'])assert.equal(k in v,false);
  const action=T.suggest(v);
  s.hands[1].reverse();s.bottom.reverse();assert.deepEqual(T.suggest(T.view(s)),action);
  for(const raw of [null,'{','{}','{"v":1,"start":[0,true,0,[2,2],0,1],"moves":[999]}'])assert.throws(()=>T.decode(raw));
});
test('随机合法行动与提示混合推进 35 局，守恒、结算、存档回放',()=>{
  let seed=746;
  const rnd=n=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)>>>8)%n;
  for(let i=0;i<35;i++){
    const s=T.deal(i%7,true,rnd(999999),[2+rnd(13),2+rnd(13)],rnd(4),2);
    while(s.phase!=='done'){
      assert.ok(s.actions.length<185);
      const hand=s.hands[s.turn],view=T.view(s);
      let a=T.suggest(view);
      if(s.phase==='bid'&&rnd(2))a=T.bids(s,hand)[0]?.key??null;
      if(s.phase==='play'&&rnd(2)){
        const n=s.trick[0]?.cards.length||1+rnd(Math.min(hand.length,4));
        const copy=hand.slice(),trial=[];
        for(let j=0;j<n;j++)trial.push(copy.splice(rnd(copy.length),1)[0]);
        if(!T.check(s,hand,trial))a=trial;
      }
      T.move(s,a);
      if(s.actions.length===12)assert.deepEqual(T.decode(T.encode(s)),s);
    }
    assert.equal(s.hands.flat().length,0);
    const all=s.bottom.concat(s.history.flatMap(row=>row.trick.flatMap(p=>p.cards)));
    assert.equal(new Set(all).size,54*s.decks);
    assert.equal(s.result.total,s.captured+s.result.base*s.result.mult);
    assert.deepEqual(T.decode(T.encode(s)),s);
  }
});

test('长线从 2 到过 A，中途读档、轮庄和升级持续有效',()=>{
  let s=T.deal(0,true,731);
  for(let round=1;round<=60;round++){
    assert.equal(s.round,round);
    while(!s.result)T.move(s,T.suggest(T.view(s)));
    const {dealer,levels,over,team}=s.result;
    if(over){assert.ok(levels[team]>14);assert.throws(()=>T.next(s));return}
    s=T.next(T.decode(T.encode(s)),731+round);
    assert.deepEqual(s.levels,levels);assert.equal(s.dealer,dealer);
    assert.equal(s.level,levels[dealer%2]);assert.equal(s.captured,0);
  }
  assert.fail('未在预期局数结束');
});

// Headless controller test with inert markup sinks and a manual timer queue.
// No browser, server, external storage or real player state.
test('双人换手遮牌、暂停不自动恢复，拒写时仍可在本页续玩',()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const handlers={},nodes={},queue=new Map();
  let active=false,readTable;
  function node(){
    return {innerHTML:'',append(){},querySelectorAll(){return []},style:{setProperty(){}},
      clientWidth:920,contains(){return true},showModal(){this.open=true},close(){this.open=false}};
  }
  const elem=k=>nodes[k]??=node();
  elem('#cards').append=row=>{
    const s=readTable().state;
    for(const [,id,attrs] of row.innerHTML.matchAll(/<button data-card="(\d+)"([^>]*)>/g)){
      const trump=T.lane(s,Number(id))===4;
      assert.equal(attrs.includes('class="master"'),trump);
      assert.equal(attrs.includes(' 主牌"'),trump);
    }
  };
  const listen=(name,fn)=>{handlers[name]=fn};
  const sandbox={
    ArcadeTable:{watch(get){readTable=get}},Tractor:T,window:{addEventListener:listen,ArcadeSolo:{active(v){active=v}}},
    document:{addEventListener:listen,createElement:node,querySelector:q=>q==='dialog[open]'?null:elem(q)},
    setTimeout(fn){queue.set(fn,fn);return fn},clearTimeout(fn){queue.delete(fn)},
    localStorage:{getItem(){return null},setItem(){throw Error('拒写')},removeItem(){throw Error('拒写')}}
  };
  sandbox.Cards=require('./deck-fixture.cjs')('tractor',sandbox.window);
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/tractor/game.js'),'utf8'),sandbox);
  const click=act=>handlers.click({target:{closest:()=>({dataset:{act}})}});
  click('players');click('table0');click('short');
  assert.ok(active);assert.match(elem('#controls').innerHTML,/南家看牌/);
  assert.equal(readTable().state.dealer,-1);
  assert.equal(readTable().scoreUnit,'级');
  assert.deepEqual([0,1,2,3].map(readTable().scores),['2 级','2 级','2 级','2 级']);
  click('reveal');assert.match(elem('#controls').innerHTML,/不亮/);
  click('sort');
  handlers.blur();assert.equal(active,false);
  assert.match(elem('#app').innerHTML,/继续牌局/);
  let prevented=false;
  handlers.click({button:0,target:{closest:q=>q==='header a[href="./"]'?{href:'./'}:null},
    preventDefault(){prevented=true}});
  assert.equal(prevented,true);
  assert.match(elem('#modal').innerHTML,/确认离开/);
  click('close');
  assert.equal(active,false);
  assert.match(elem('#app').innerHTML,/继续牌局/);
  click('continue');assert.match(elem('#controls').innerHTML,/南家看牌/);
  click('reveal');click('pass');
  assert.equal(readTable().me,0);
  assert.equal(elem('#cards').innerHTML,'');
  assert.equal(queue.size,1);
  handlers['arcade-pause']();assert.equal(queue.size,0);
  click('menu');assert.match(elem('#app').innerHTML,/续玩短局/);
  click('resumeShort');
  queue.keys().next().value();
  assert.match(elem('#controls').innerHTML,/北家看牌/);
  assert.equal(readTable().me,2);
  assert.match(elem('#warn').textContent,/未能写入/);
  for(let k=0;k<130&&active;k++){
    if(queue.size){queue.keys().next().value();continue}
    const controls=elem('#controls').innerHTML;
    if(controls.includes('看牌'))click('reveal');
    else if(controls.includes('data-act="pass"'))click('pass');
    else{
      if(controls.includes('data-act="hint"')){
        click('play');
        assert.match(elem('#controls').innerHTML,/请选择手中的牌/);
        const target={closest:sel=>sel==='.minis'?{}:null};
        const preventDefault=()=>assert.fail('已出牌区的键盘操作不应变成手牌操作');
        handlers.keydown({target,key:'ArrowRight',code:'ArrowRight',preventDefault});
        handlers.keydown({target,key:'Enter',code:'Enter',preventDefault});
      }
      click('hint');click('play');
    }
  }
  assert.equal(active,false);assert.match(elem('#app').innerHTML,/本场结束/);
});
