'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/sandayi/engine.js');
const ids=Object.keys(E.tables), deck=Array.from({length:54},(_,i)=>i);
const make=(id='anshan')=>E.create(id,1,1,deck);
const series=(m,...moves)=>moves.reduce((s,a)=>E.move(s,a),m);
function random(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
test('四人一副，18 主、36 副、100 分；各理牌顺序不丢牌',()=>{
  assert.equal(E.sum(deck),100);
  for(const t of [0,1,2,3]){
    assert.equal(deck.filter(c=>E.group(c,t)===4).length,18);
    for(const mode of [0,1,2])assert.deepEqual(new Set(E.sorted(deck,t,'anshan',mode)),new Set(deck));
  }
  const m=make();
  assert.deepEqual(m.hands.map(h=>h.length),[12,12,12,12]);
  assert.deepEqual(m.kitty,[48,49,50,51,52,53]);
  assert.throws(()=>E.create('anshan',1,1,Array(54).fill(1)));
});
test('叫分门槛、过牌、封顶、原底权限、扣底顺序及非法输入',()=>{
  let m=series(make(),0,0);
  assert.deepEqual(E.choices(m),[0,65,70,75,80]);
  assert.throws(()=>E.move(m,60));
  E.move(m,0);
  assert.deepEqual(E.choices(m),[0,70,75,80]);
  E.move(m,70);
  assert.equal(m.turn,3);
  assert.equal(m.phase,'bury');
  assert.equal(m.hands[3].length,18);
  assert.deepEqual(E.view(m,1).kitty,[]);
  assert.equal(E.view(m).kitty.length,6);
  const before=E.encode(m);
  for(const bad of [[3],[3,3,3,3,3,3],[3,7,11,15,19,0],0])assert.throws(()=>E.move(m,bad));
  assert.equal(E.encode(m),before);
  E.move(m,[3,7,11,15,19,23]);
  assert.equal(m.phase,'trump');
  assert.throws(()=>E.move(m,4));
  E.move(m,0);
  assert.equal(m.turn,3);
  assert.deepEqual(E.view(m,2).buried,[]);
  assert.equal(m.hands[3].length,12);
  m=series(make('river'),60,0,0);
  assert.deepEqual(E.choices(m),[0,65,70,75]);
  E.move(m,65);
  assert.equal(E.view(m,1).kitty.length,6);
  assert.equal(m.phase,'trump');
  E.move(m,2);
  assert.equal(m.phase,'bury');
  m=series(make('match'),70);
  assert.equal(m.phase,'trump');
  assert.equal(m.bank,0);
});
test('有副必跟，主门合并，缺门可垫可毙，同级先出，主 2 桌差',()=>{
  const pile=[{seat:1,card:3}];
  assert.deepEqual(E.legal([0,5,13,26,52,53],pile,1),[5]);
  assert.deepEqual(E.legal([0,13,14,27],pile,1),[0,13,14,27]);
  assert.deepEqual(E.legal([0,5,13,14,26,52,53],[{card:53}],1),[0,13,14,26,52,53]);
  assert.equal(E.top([...pile,{seat:2,card:38},{seat:3,card:14}],1,'river').seat,3);
  assert.equal(E.beats(38,3,1,'river'),false);
  assert.equal(E.beats(13,0,1,'river'),false);
  assert.equal(E.beats(13,0,1,'anshan'),true);
  assert.equal(E.beats(26,0,1,'anshan'),false);
  assert.equal(E.beats(52,13,1,'anshan'),true);
  assert.equal(E.beats(53,52,1,'match'),true);
  const m=series(make(),80,[48,49,50,51,52,53],1,4);
  assert.throws(()=>E.move(m,17));
  series(m,5,6,7);
  assert.equal(m.turn,3);
  assert.equal(m.history[0].winner,3);
  assert.equal(m.farm,0);
});
test('破牌、翻牌、光牌、抠底与自定收底边界',()=>{
  for(const id of ids){
    for(let bid=60;bid<=E.tables[id].max;bid+=5){
      const {breakAt,flipAt}=E.lines(id,bid);
      assert.equal(E.score(id,bid,breakAt-5,false,5).lost,false);
      assert.equal(E.score(id,bid,breakAt,false,0).lost,true);
      assert.equal(E.score(id,bid,0,false,0).unit,(bid-55)/5);
      if(flipAt){
        assert.equal(E.score(id,bid,flipAt,false,0).factor,2);
        assert.equal(E.score(id,bid,flipAt-5,false,0).factor,1);
        assert.equal(E.score(id,bid,0,true,30).lost,true);
        assert.equal(E.score(id,bid,0,true,30).n,0);
      }
    }
  }
  assert.equal(E.score('river',60,0,false,0).factor,3);
  assert.equal(E.score('anshan',60,0,false,0).factor,6);
  assert.equal(E.score('anshan',65,55,true,20).factor,4);
  assert.equal(E.score('river',65,55,true,20).factor,2);
  assert.equal(E.score('river',65,60,true,20).factor,3);
  assert.equal(E.score('home',65,25,true,15).lost,true);
  assert.equal(E.score('home',65,25,true,10).lost,false);
});
test('全过同数量比王或先手，全无常主比 A，家规强制首叫',()=>{
  const d=deck.slice();
  // seat 0: two twos, seat 1: two jokers, seats 2 and 3: one two each
  for(const [i,j] of [[13,4],[52,1],[53,5]])[d[i],d[j]]=[d[j],d[i]];
  const pass=(id,d)=>series(E.create(id,1,1,d),0,0,0,0);
  assert.equal(pass('anshan',d).result.seat,0);
  assert.equal(pass('river',d).result.seat,1);
  assert.deepEqual(pass('river',d).totals,[1,-3,1,1]);
  const noFixed=deck.filter(c=>!E.fixed(c)).concat(deck.filter(E.fixed));
  assert.equal(pass('match',noFixed).result.byAce,true);
  assert.equal(pass('match',noFixed).result.seat,3);
  assert.equal(pass('home',d).bid,60);
});
test('电脑输入隔离暗牌，调换他家牌与未翻底不会改变建议',()=>{
  for(const actions of [[],[80,deck.filter(c=>c%4===0).slice(0,6),1,24]]){
    const m=series(make(),...actions),v=E.view(m);
    assert.equal(v.kitty.length,0);
    assert.equal(v.buried.length,0);
    assert.equal(v.hands,undefined);
    assert.equal(v.log,undefined);
    if(m.phase==='bid')[m.hands[2][0],m.kitty[0]]=[m.kitty[0],m.hands[2][0]];
    else [m.hands[2][0],m.buried[0]]=[m.buried[0],m.hands[2][0]];
    assert.deepEqual(E.view(m),v);
    assert.deepEqual(E.advice(v),E.advice(E.view(m)));
  }
});
test('逐阶段续玩、损坏存档拒绝、重开清分、八副轮转封盘',()=>{
  const rng=random(91),m=E.create('anshan',8,3,E.shuffle(rng));
  for(let k=0;k<8;k++){
    if(k)E.deal(m,E.shuffle(rng));
    assert.equal(m.first,k%4);
    while(m.phase!=='over'){
      if(k===0)assert.deepEqual(E.decode(E.encode(m)),m);
      E.move(m,E.advice(E.view(m)).a);
    }
  }
  assert.deepEqual(E.decode(E.encode(m)),m);
  assert.throws(()=>E.deal(m));
  assert.throws(()=>E.move(m,0));
  assert.deepEqual(make().totals,[0,0,0,0]);
  for(const raw of ['bad','{}',null,E.encode(m).replace('anshan','constructor'),E.encode(m).replace(/"moves":\[\d+/,'"moves":[999')]){
    assert.equal(E.decode(raw),null);
  }
});
test('各桌随机合法对局和电脑自打，逐墩复核跟牌、牌守恒、输赢与行动上限',()=>{
  const rng=random(1234),pick=a=>a[Math.floor(rng()*a.length)];
  for(const id of ids){
    const winners=new Set();
    for(let round=0;round<24;round++){
      const m=E.create(id,1,1,E.shuffle(rng),round%4);
      let steps=0;
      while(m.phase!=='over'){
        assert.ok(++steps<=54);
        const v=E.view(m);
        const a=round%2?E.advice(v).a:
          v.phase==='bid'?pick(E.choices(v)):v.phase==='trump'?pick([0,1,2,3]):
          v.phase==='bury'?v.hand.slice(0,6):pick(E.legal(v.hand,v.pile,v.trump));
        if(v.phase==='play'&&v.pile.length){
          const lead=E.group(v.pile[0].card,v.trump);
          if(v.hand.some(c=>E.group(c,v.trump)===lead))assert.equal(E.group(a,v.trump),lead);
        }
        E.move(m,a);
      }
      assert.equal(m.totals.reduce((a,b)=>a+b),0);
      if(!m.bid)continue;
      assert.equal(m.history.length,12);
      assert.equal(m.solo+m.farm+E.sum(m.buried),100);
      assert.equal(new Set(m.buried.concat(m.history.flatMap(h=>h.cards.map(p=>p.card)))).size,54);
      const cut=m.history.at(-1).winner!==m.bank;
      const lost=id==='home'?m.farm+(cut?E.sum(m.buried):0)>100-m.bid:cut||m.farm>100-m.bid;
      assert.equal(m.result.lost,lost);
      assert.equal(m.totals[m.bank]>0,!lost);
      winners.add(lost);
    }
    assert.equal(winners.size,2);
  }
});

test('本地控制器：拒写降级、暂停清除计时、续玩、同屏交接及结算',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const nodes={},events={},timeouts=new Map();
  let playing=false,seq=0;
  const element=id=>nodes[id]??={
    innerHTML:'',open:false,addEventListener:(k,f)=>{events[k]=f},
    showModal(){this.open=true},close(){this.open=false},querySelector(){return {}}
  };
  const window={Sandayi:E,ArcadeSolo:{active(v){playing=v}},addEventListener:element('window').addEventListener};
  const document={getElementById:element,addEventListener:window.addEventListener,querySelector(){return null}};
  const context={window,document,Math:Object.assign(Object.create(Math),{random:random(42)}),
    localStorage:{getItem(){return null},setItem(){throw Error('拒写')}},
    setTimeout(f){timeouts.set(++seq,f);return seq},clearTimeout(k){timeouts.delete(k)}};
  context.Cards=require('./deck-fixture.cjs')('sandayi',context.window);
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/sandayi/game.js'),'utf8'),context);
  const click=go=>{
    assert.ok((nodes.sheet.open?nodes.sheet:nodes.app).innerHTML.includes('data-go="'+go+'"'),go);
    events.click({target:{closest(selector){return selector==='button[data-go]'?{dataset:{go}}:null}}});
  };
  const tick=()=>{
    const [k,f]=timeouts.entries().next().value;
    timeouts.delete(k);f();
  };
  click('new1');
  assert.equal(nodes.app.innerHTML.match(/class="card back"/g).length,6);
  assert.equal(nodes.app.innerHTML.match(/<span class="card /g).length,18);
  click('bid80');click('hint');
  assert.equal(nodes.app.innerHTML.match(/aria-pressed="true"/g).length,6);
  click('clear');assert.doesNotMatch(nodes.app.innerHTML,/aria-pressed="true"/);
  click('hint');click('send');click('trump1');
  assert.match(nodes.notice.textContent,/无法写入/);
  assert.ok(playing);
  click('hint');click('send');
  assert.equal(timeouts.size,1);
  events['arcade-pause']();
  assert.equal(timeouts.size,0);
  assert.equal(playing,false);
  assert.doesNotMatch(nodes.app.innerHTML,/class="hand/);
  click('resume');events.blur();click('menu');click('load1');
  for(let k=0;k<75&&!nodes.app.innerHTML.includes('再来一场');k++){
    if(timeouts.size)tick();
    else {click('hint');click('send')}
  }
  assert.equal(playing,false);
  click('log');assert.match(nodes.sheet.innerHTML,/已收 12 墩/);
  click('close');click('menu');click('seat2');click('new8');
  assert.match(nodes.app.innerHTML,/请交给南家/);
  click('show');click('bid0');
  assert.match(nodes.app.innerHTML,/请交给东家/);
  assert.doesNotMatch(nodes.app.innerHTML,/class="hand/);
  click('show');document.hidden=true;events.visibilitychange();
  assert.equal(playing,false);
  click('resume');assert.match(nodes.app.innerHTML,/请交给东家/);
});
