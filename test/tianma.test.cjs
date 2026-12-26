'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const E=require('../release/public/tianma/engine.js');
const range=n=>Array.from({length:n},(_,i)=>i);
const sum=arr=>arr.reduce((a,b)=>a+b,0);
const dragon=[0,1,2,3,5,6,7,8,10,10,10,27,27];
const small=[0,1,2,9,10,11,18,19,20,27,27,32,6];

test('翻牌依门类循环，大小滚混，风箭各自循环',()=>{
  assert.deepEqual(E.wilds(8,'jin'),[8,0]);
  assert.deepEqual(E.wilds(17,'light'),[17]);
  assert.deepEqual(E.wilds(30,'jin'),[30,27]);
  assert.deepEqual(E.wilds(33,'home'),[33,31]);
  assert.deepEqual(E.wilds(18,'gale'),[18,19,26]);
  assert.deepEqual(E.wilds(33,'gale'),[33,31,32]);
  assert.deepEqual(E.wilds(29,'gale'),[29,30,27,28]);
});
test('万龙捉五共用中段，素、本混、乘龙与实摸限制',()=>{
  const win=E.score(dragon,4,0,26,'jin');
  assert.equal(win.points,14);
  assert.equal(win.dragon,0);
  assert.equal(win.hook,0);
  assert.equal(win.groups.length,5);
  assert.equal(E.score(dragon,4,0,26,'home').points,24);
  assert.equal(E.score(dragon,4,0,26,'gale').points,28);
  const ben=E.score(dragon,4,0,0,'jin',true);
  assert.equal(ben.ben,true);
  assert.equal(ben.points,28);
  assert.equal(E.score(dragon,26,0,26,'jin').points,7);
  assert.equal(E.score(dragon,26,0,26,'home').points,4);
  const wrong=E.score([0,1,2,3,4,6,7,8,10,10,10,27,27],5,0,26,'jin');
  assert.equal(wrong.five,false);
  assert.equal(wrong.points,8);
  assert.equal(E.score([2,3,9,10,11,18,19,20,27,27,27,29,29],4,0,32,'jin').five,false);
});
test('单混吊、双混吊捉五龙与刮大风禁独吊',()=>{
  const wait=[0,1,2,9,10,11,18,19,20,27,27,27,32];
  for(const t of range(34)) assert.ok(E.score(wait,t,0,32,'jin').legal);
  assert.equal(E.score(wait,30,0,32,'gale').legal,false);
  assert.equal(E.score(wait,30,0,32,'gale',true).points,4);
  const double=E.score([9,10,11,12,13,14,15,16,17,27,27,32,33],4,0,32,'jin');
  assert.equal(double.hook,2);
  assert.equal(double.points,14);
  assert.equal(double.dragon,1);
  const only3=E.score([0,1,2,6,7,8,27,27,32,33],4,1,32,'jin',true);
  assert.equal(only3.hook,0);
  assert.equal(only3.points,14);
});
test('起和不靠杠分，四副一将，不跨门、不许字顺或纯七对',()=>{
  const one=E.score(small,7,0,32,'jin');
  assert.equal(one.points,1); assert.equal(one.legal,false);
  assert.equal(E.score(small,7,0,32,'light').legal,true);
  assert.equal(E.score(small,7,0,32,'jin',true).legal,true);
  assert.equal(E.score([0,0,3,3,9,9,12,12,20,20,27,27,28],28,0,33,'jin'),null);
  assert.equal(E.score([7,8,9,31],31,3,26,'jin'),null);
  assert.equal(E.score([27,28,29,31],31,3,26,'jin'),null);
  assert.ok(E.score([7,8,26,31],31,3,26,'light').legal);
  assert.equal(E.score([0],1,4,32,'jin'),null);
});
function fixture(rule='jin') {
  const s=E.start(rule,8,9);
  s.flip=32;s.wild=E.wilds(32,rule);
  s.seats[0].hand=[0,0,0,6,7,8,9,9,9,13,14,15,22,25];
  s.seats[1].hand=[25,25,25,1,1,1,2,2,2,3,3,3,4];
  return s;
}
test('弃牌只触发碰杠，过后顺序摸牌，碰不能直接和',()=>{
  const s=fixture();
  assert.throws(()=>E.step(s,'win'));
  E.step(s,'drop:25');
  assert.equal(s.turn,1);
  assert.deepEqual(E.actions(s),['pass','open','pong']);
  const passed=structuredClone(s);
  E.step(passed,'pass');
  assert.equal(passed.turn,1);
  assert.equal(passed.phase,'take');
  const head=passed.wall[0];
  E.step(passed,'draw');
  assert.equal(passed.seats[1].hand.at(-1),head);
  E.step(s,'pong');
  assert.equal(s.seats[0].river.length,0);
  assert.equal(s.seats[1].hand.length,11);
  assert.equal(E.outcome(s),null);
  assert.ok(E.actions(s).every(x=>x.startsWith('drop:')));
  assert.throws(()=>E.step(s,'add:25'));
});
test('明杠补尾，杠开三家结，轮庄与总分守恒',()=>{
  const s=fixture();
  s.reserve=[4];
  E.step(s,'drop:25');E.step(s,'open');
  assert.equal(s.seats[1].hand.at(-1),4);
  assert.equal(s.reserve.length,0);
  E.step(s,'win');
  assert.equal(s.result.points,4);
  assert.deepEqual(s.result.side,[-1,3,-1,-1]);
  assert.deepEqual(s.totals,[-5,15,-5,-5]);
  E.step(s,'next');
  assert.equal(s.dealer,1);
  assert.equal(s.turn,1);
  assert.equal(s.seats[1].hand.length,14);
});
test('暗杠、碰后加杠、空底从墙尾补，混不许杠',()=>{
  const s=fixture();
  s.seats[0].hand=[0,0,0,0,1,2,3,5,6,7,8,9,9,9];
  s.reserve=[];s.wall=[18,17,16];
  E.step(s,'closed:0');
  assert.equal(s.seats[0].hand.at(-1),16);
  assert.equal(s.seats[0].melds[0].kind,'closed');
  s.seats[0].melds=[{kind:'pong',tile:16}];
  E.step(s,'add:16');
  assert.equal(s.seats[0].hand.at(-1),17);
  assert.deepEqual(s.seats[0].melds,[{kind:'add',tile:16}]);
  s.seats[0].hand.splice(0,4,33,33,33,33);
  assert.ok(!E.actions(s).includes('closed:33'));
  assert.throws(()=>E.step(s,'drop:33'));
});
test('荒牌保杠与黄杠，庄无杠而闲有杠轮庄',()=>{
  for(const rule of ['jin','gale']) {
    const s=fixture(rule);
    s.wall=[];
    s.seats[3].melds.push({tile:27,kind:'closed'});
    E.step(s,'drop:25');
    assert.equal(s.phase,'over');
    assert.equal(s.result.winner,null);
    assert.deepEqual(s.totals,rule==='jin'?[-2,-2,-2,6]:[0,0,0,0]);
    assert.equal(s.result.next,rule==='jin'?1:0);
  }
});
test('四副全亮后仅剩混儿，强制小相公仍可推进',()=>{
  const s=fixture('gale'),p=s.seats[0];
  p.hand=[32,33];p.melds=range(4).map(tile=>({kind:'pong',tile}));
  assert.equal(E.outcome(s).legal,false);
  E.step(s,'drop:32');
  assert.equal(p.barred,true);
  assert.equal(s.phase,'take');
  s.turn=0;s.wall=[4,4];E.step(s,'draw');
  assert.equal(E.outcome(s),null);
  assert.deepEqual(E.actions(s),['drop:4']);
});
test('提示和电脑的视野不包含牌墙、存档种子和对手暗牌',()=>{
  const s=fixture();
  s.seats[0].hand=dragon.concat([30]);
  const first=E.view(s);
  assert.deepEqual(Object.keys(first).sort(),['barred','choices','flip','hand','last','open','rule','seen','wild']);
  s.seats[3].hand.fill(4);s.wall.reverse();s.reserve.reverse();s.seed++;
  assert.deepEqual(first,E.view(s));
  assert.deepEqual(E.advise(first),E.advise(E.view(s)));
  const hit=E.waits(first,30).find(x=>x.tile===4);
  assert.equal(hit.left,4); assert.equal(hit.points,14);
});
function audit(s) {
  const cards=[s.flip,...s.wall,...s.reserve];
  for(const [i,p] of s.seats.entries()) {
    const extra=(i===s.turn && s.phase==='play') || s.result?.winner===i;
    assert.equal(p.hand.length+3*p.melds.length,13+Number(extra));
    cards.push(...p.hand,...p.river);
    for(const m of p.melds) cards.push(...Array(m.kind==='pong'?3:4).fill(m.tile));
  }
  const c=Array(34).fill(0);
  for(const t of cards) c[t]++;
  assert.deepEqual(c,Array(34).fill(4));
  assert.equal(sum(s.totals),0);
}
test('随机合法推进四种八盘赛，每步核对 136 张、牌数、零和和重放',()=>{
  let rand=73;
  for(const rule of Object.keys(E.tables)) {
    const s=E.start(rule,8,5901);
    while(s.history.length<8) {
      const choices=E.actions(s);
      assert.ok(choices.length>0);
      rand=(Math.imul(rand,1664525)+1013904223)>>>0;
      E.step(s,choices.includes('win')?'win':choices[rand%choices.length]);
      audit(s);
      assert.ok(s.moves.length<=8*240);
    }
    assert.deepEqual(E.actions(s),[]);
    assert.deepEqual(E.decode(E.encode(s)),s);
  }
});
test('四桌电脑完整对战，恢复中途存档、连庄与重新开桌',()=>{
  let wins=0;
  for(const rule of Object.keys(E.tables)) {
    const s=E.start(rule,1,23);
    const original=structuredClone(s);
    while(s.phase!=='over') {
      const a=E.advise(E.view(s));
      assert.ok(E.actions(s).includes(a));
      E.step(s,a);audit(s);
      if(s.moves.length===10) assert.deepEqual(E.decode(E.encode(s)),s);
      assert.ok(s.moves.length<240);
    }
    if(s.result.winner!==null) wins++;
    assert.deepEqual(E.start(rule,1,23),original);
    assert.notDeepEqual(E.start(rule,1,24).wall,s.wall);
    assert.throws(()=>E.step(s,'next'));
  }
  assert.ok(wins>=3);
  const s=fixture();
  s.seats[0].hand=dragon.concat(4);
  E.step(s,'win');E.step(s,'next');
  assert.equal(s.dealer,0);assert.equal(s.history.length,1);
});
test('损坏、篡改或超长存档不能直接导入分数与状态',()=>{
  for(const raw of [null,'{','{}','[]','[1,"__proto__",1,1,[]]','[1,"jin",8,-1,[]]','[1,"jin",8,12,["next"]]','[1,"jin",8,0,{}]','a'.repeat(60001)]) assert.equal(E.decode(raw),null);
  assert.throws(()=>E.start('junk'));
});
test('无浏览器入口冒烟，拒写、提示出牌、失焦和手动恢复、重开',()=>{
  const dir=path.join(__dirname,'../release/public/tianma');
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.match(html,/<title>天津麻将<\/title>/);
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  const nodes={},handlers={},active=[],slots=new Map();
  const on=(key,fn)=>{handlers[key]=fn};
  const ctx={
    document:{getElementById:id=>nodes[id]??={},addEventListener:on,querySelector:()=>null},
    window:{MJTiles:require('./helpers/mahjong-faces.cjs'),addEventListener:on,scrollTo(){},ArcadeSolo:{active:v=>active.push(v)}},
    localStorage:{getItem:k=>slots.get(k)??null,setItem(){throw Error('denied')}},
    setTimeout:()=>1,clearTimeout(){},Math
  };
  vm.createContext(ctx);
  for(const f of ['engine.js','game.js']) vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx);
  nodes.app.contains=()=>true;
  const click=token=>handlers.click({target:{closest:()=>({dataset:{do:token}})}});
  assert.match(nodes.app.innerHTML,/开一盘/);
  click('new:8');assert.equal(active.at(-1),true);
  assert.match(nodes.warning.textContent,/无法读写/);
  click('hint');
  assert.match(nodes.app.innerHTML,/建议|可和/);
  if(nodes.app.innerHTML.includes('class="tile selected"')) click('discard');
  handlers.blur();assert.equal(active.at(-1),false);
  assert.match(nodes.app.innerHTML,/继续游戏/);
  click('resume');assert.equal(active.at(-1),true);
  handlers['arcade-pause']();click('restart');click('confirm');
  assert.match(nodes.app.innerHTML,/第 1 \/ 8 盘/);
  handlers.blur();
  nodes.leave={querySelector:()=>({}),showModal(){this.open=true},
    close(value){this.open=false;this.returnValue=value;this.onclose()}};
  click('menu');assert.equal(nodes.leave.open,true);
  nodes.leave.close('cancel');assert.match(nodes.app.innerHTML,/继续游戏/);
  click('menu');nodes.leave.close('leave');click('load:8');
  assert.equal(active.at(-1),true);
});

test('本人摸牌和杠补追踪同值末张，发牌、碰后和他家行动不标新摸',()=>{
  for(const from of ['draw','kong']){
    const nodes={},handlers={},on=(key,fn)=>{handlers[key]=fn};
    const s=E.start('jin',1,23);
    const ctx={
      Tianma:{...E,start:()=>s},
      document:{getElementById:id=>nodes[id]??={},addEventListener:on,querySelector:()=>null},
      window:{MJTiles:require('./helpers/mahjong-faces.cjs'),addEventListener:on,scrollTo(){}},
      localStorage:{getItem:()=>null,setItem(){}},setTimeout:()=>1,clearTimeout(){}
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../release/public/tianma/game.js'),'utf8'),ctx);
    nodes.app.contains=()=>true;
    const click=token=>handlers.click({target:{closest:()=>({dataset:{do:token}})}});
    const marked=()=>[...nodes.app.innerHTML.matchAll(/data-do="tile:(\d+)" class="tile drawn"/g)].map(m=>Number(m[1]));
    click('new:1');
    assert.deepEqual(marked(),[]);
    s.phase='play';s.turn=0;s.from=from;
    const hand=s.seats[0].hand=[0,1,2,3,4,5,6,7,8,9,10,11,12,4];
    click('pause');click('resume');
    assert.deepEqual(marked(),[13]);
    click('sort');
    const weight=t=>s.wild.includes(t)?t-40:t;
    assert.deepEqual(marked(),[hand.slice().sort((a,b)=>weight(a)-weight(b)).lastIndexOf(4)]);
    assert.equal(hand.at(-1),4);
    s.turn=1;click('sort');assert.deepEqual(marked(),[]);
    s.turn=0;s.from='pong';click('sort');assert.deepEqual(marked(),[]);
  }
});

test('天津联机四桌只向行动者标记真实摸牌或杠补，发牌、碰后及应答不标',t=>{
  const online=require('../release/online-tiles.cjs').tianma;
  let state;
  const start=E.start,seen=new Set();
  t.mock.method(E,'start',rule=>state=start(rule,1,1));
  for(const [mode,name] of online.options.mode[1]){
    const game=online.create({mode});
    assert.equal(E.tables[state.rule].name,name);
    assert.equal(state.limit,1);
    const frame=game.frame();
    assert.equal(frame.view(0).hand.length,14);
    assert.equal(frame.view(0).drawn,undefined);
    while(state.phase!=='over'){
      const f=game.frame();
      if(state.phase==='over') break;
      const i=state.turn,v=f.view(i);
      seen.add(state.phase==='claim'?'claim':state.from);
      if(state.phase==='play'&&['draw','kong'].includes(state.from)){
        assert.equal(v.drawn,v.hand.length-1);
        assert.equal(v.hand[v.drawn],E.name(state.seats[i].hand.at(-1)));
      }else assert.equal(v.drawn,undefined);
      assert.equal(f.view((i+1)%4).drawn,undefined);
      const move=E.actions(state).find(a=>/^(closed:|add:|open$|pong$)/.test(a))||E.advise(E.view(state));
      E.step(state,move);
    }
    assert.equal(game.frame().view(0).drawn,undefined);
  }
  assert.deepEqual(seen,new Set(['deal','claim','pong','draw','kong']));
});
