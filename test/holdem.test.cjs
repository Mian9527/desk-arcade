'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const H=require('../release/public/holdem/engine.js');
test('单人设置只用公共封面，首次和续局都保留六项桌规及原有操作',()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const source=fs.readFileSync(require.resolve('../release/public/holdem/game.js'),'utf8');
  for(const table of [null,H.record(H.create({n:4,bb:50}))]){
    const nodes=new Map();
    const document={addEventListener(){},querySelector(selector){
      if(!nodes.has(selector))nodes.set(selector,{addEventListener(){},close(){}});
      return nodes.get(selector);
    }};
    const localStorage={getItem:()=>table&&JSON.stringify({table,saved:[],recent:[]})};
    vm.runInNewContext(source,{Holdem:H,document,window:{addEventListener(){}},localStorage,clearTimeout});
    const menu=nodes.get('#app').innerHTML;
    assert.doesNotMatch(menu,/<img\b|cover\.webp|class="art"/);
    assert.match(menu,/class="lobby"[^>]*>\s*<div class="setup">/);
    assert.match(menu,/澳门常规桌[\s/]+无限注/);
    assert.match(menu,/两张底牌，五张公牌。读懂每一次加注。/);
    assert.deepEqual([...menu.matchAll(/<select id="(\w+)"/g)].map(m=>m[1]),
      ['people','blind','depth','rate','quad','free']);
    assert.equal(menu.includes('data-do="resume"'),!!table);
    assert.match(menu,table?/另开新桌/:/快速开局/);
  }
});
test('Holdem seats see only their own hand plus the same public cards on every street',()=>{
  const {view,act,frame}=require('../release/online-room.cjs');
  const g={driver:require('../release/online-classic.cjs').holdem.create({bb:10},2),step:0};
  frame(g);
  for(const count of [0,0,3,3,4,4,5,5,5]){
    const a=view(g,0),b=view(g,1);
    assert.deepEqual(a.center,b.center);
    const board=a.center[0].cards;
    assert.equal(board.length,count);
    assert.equal(new Set([...a.hand,...b.hand,...board]).size,4+count);
    if(g.phase==='end')break;
    assert.equal(a.center.length,1);
    assert.equal(a.showdown,undefined);
    assert.equal(b.showdown,undefined);
    act(g,g.turn,{op:'act',index:0});
  }
  assert.equal(g.phase,'end');
  assert.equal(view(g,0).showdown.length,2);
});
test('Holdem labels select the matching Gdy face for all 52 cards',()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const context=vm.createContext({});
  for(const file of ['gdy/rules.js','gdy/cards.js','holdem/cards.js']){
    vm.runInContext(fs.readFileSync(require.resolve('../release/public/'+file),'utf8'),context);
  }
  const draw=vm.runInContext('HoldemCards.fromLabel',context);
  const deck=Array.from({length:52},(_,c)=>draw(H.label(c)));
  assert.equal(new Set(deck).size,52);
  for(const [c,html] of deck.entries()){
    const suit=Math.floor(c/13),rank=c%13+2;
    const name=['黑桃','红桃','梅花','方块'][suit]+(rank<=10?rank:'JQKA'[rank-11]);
    assert.ok(html.includes('aria-label="'+name+'"'),name);
    assert.ok(html.includes('class="card '+(suit%2?'red':'black')+'"'),name);
    assert.equal(html.includes('class="court"'),rank>=11&&rank<=13,name);
    if(rank<=10||rank===14)assert.equal((html.match(/<path /g)||[]).length,(rank===14?1:rank)+2,name);
  }
  assert.equal(draw('暗牌'),undefined);
});
const cards=s=>s.split(' ').map(x=>'23456789TJQKA'.indexOf(x[0])+13*'shcd'.indexOf(x[1]));
function rig(s){
  const front=cards(s);
  return front.concat(Array.from({length:52},(_,i)=>i).filter(i=>!front.includes(i)));
}
function runout(g){
  for(let i=0;i<100&&!g.result;i++){
    if(g.actor<0) H.advance(g);
    else H.play(g,'call');
  }
  assert.ok(g.result);
  return g.result;
}
function seeded(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function seated(n,button,id,hand){
  const holes=cards(hand),deck=Array.from({length:52},(_,i)=>i).filter(c=>!holes.includes(c));
  const offset=(id-button-1+n)%n;
  deck.splice(offset,0,holes[0]);
  deck.splice(offset+n,0,holes[1]);
  return H.create({n,button,deck});
}
function checkedFlop(front){
  const g=H.create({n:2,button:1,deck:rig(front)});
  H.play(g,'raise',25);H.play(g,'call');H.advance(g);H.play(g,'call');
  return g;
}
test('同一紧凶座位前位弃弱牌，按钮位扩大开池范围，遭遇重注收紧',()=>{
  const early=seated(6,4,1,'Ah 8d');
  const late=seated(6,1,1,'Ah 8d');
  for(let i=0;i<3;i++) H.play(late,'fold');
  assert.equal(early.actor,1);
  assert.equal(late.actor,1);
  assert.deepEqual(H.decide(early,seeded(2)),['fold']);
  assert.deepEqual(H.decide(late,seeded(2)),['raise',25]);
  H.play(late,'raise',25);H.play(late,'raise',180);H.play(late,'fold');
  assert.deepEqual(H.decide(late,seeded(2)),['fold']);
});
test('翻前强牌主动再加注，位置不利加大尺度，短筹码直接全下',()=>{
  const facing=n=>{
    const g=seated(n,n===2?0:3,1,'As Ah');
    H.play(g,'raise',30);
    assert.equal(g.actor,1);
    return H.decide(g,seeded(4));
  };
  assert.deepEqual(facing(6),['raise',90]);
  assert.deepEqual(facing(2),['raise',111]);
  const g=H.create({n:2,stacks:[1000,95],deck:rig('As 2h Ah 3h')});
  H.play(g,'raise',30);
  assert.deepEqual(H.decide(g,seeded(4)),['raise',95]);
});
test('单挑翻前加注者主动持续下注，干燥面小注，听牌多时加大',()=>{
  const dry=checkedFlop('4c Kh 3c Ks 5s Kd 7h 2s');
  const wet=checkedFlop('4c Kh 3c Ks 5s Kd Jh Th');
  const a=H.decide(dry,seeded(7)),b=H.decide(wet,seeded(7));
  assert.equal(a[0],'raise');assert.equal(b[0],'raise');
  assert.ok(a[1]<H.pot(dry)/2&&b[1]>H.pot(wet)/2);
});
test('强听牌有半诈唬，前街全过后有主动试探，河牌成顺取价值',()=>{
  const g=checkedFlop('4c 8s 3c 9s 5s Js Ts 2d 2c 4h 3s 7h');
  const bets=()=>Array.from({length:24},(_,i)=>H.decide(g,seeded(971*i+5))[0]).filter(m=>m==='raise').length;
  assert.ok(bets()>=12);
  H.play(g,'call');H.advance(g);H.play(g,'call');
  const turn=bets();
  assert.ok(turn>0&&turn<24);
  H.play(g,'call');H.advance(g);H.play(g,'call');
  assert.deepEqual(H.decide(g,seeded(8)),['raise',45]);
});
test('公牌锁定平分不空加，短全下未重开不会违规再加注',()=>{
  const g=checkedFlop('4c Kh 3c Ks 5s Qs Qc Qd 2s Qh 6h 9c');
  H.play(g,'call');H.advance(g);H.play(g,'call');
  assert.deepEqual(H.decide(g,seeded(7)),['call']);
  H.play(g,'call');H.advance(g);H.play(g,'raise',15);
  assert.deepEqual(H.decide(g,seeded(7)),['call']);
  const short=H.create({n:3,stacks:[500,42,500],deck:rig('2s 3s As 4h 5c Ah')});
  H.play(short,'raise',30);H.play(short,'raise',42);H.play(short,'call');
  assert.equal(H.legal(short).raise,false);
  assert.deepEqual(H.decide(short,seeded(7)),['call']);
});
test('短码只能平分主池，两个深码按各自可赢的边池判断跟注',()=>{
  const g=H.create({n:3,stacks:[1000,20,1000],deck:rig('3d 4d 5d 6d 7d 8d 9d Ts Js Qs Td Ks Jd As')});
  H.play(g,'call');H.play(g,'raise',20);H.play(g,'call');H.play(g,'call');
  for(let i=0;i<2;i++){H.advance(g);H.play(g,'call');H.play(g,'call')}
  H.advance(g);H.play(g,'raise',300);
  assert.deepEqual(H.decide(g,seeded(35)),['call']);
  H.play(g,'call');
  assert.deepEqual(g.result.pots.map(t=>t.amount),[60,600]);
  assert.ok(g.result.pots.reduce((s,t)=>s+t.shares.find(x=>x.id===0).chips,0)>300);
});
test('决策仅读自己底牌和公开信息，旧牌谱恢复后相同随机种子复现',()=>{
  const g=checkedFlop('4c Kh 3c Ks 5s Kd 7h 2s');
  H.play(g,'raise',20);H.play(g,'call');H.advance(g);
  const data=H.record(g),copy=H.restore(data);
  assert.deepEqual(Object.keys(data),['config','moves']);
  const expected=H.decide(g,seeded(175));
  const hidden={get(){throw Error('读到暗牌')}};
  Object.defineProperty(copy.config,'deck',hidden);
  Object.defineProperty(copy,'burn',hidden);
  Object.defineProperty(copy.players[1],'cards',hidden);
  assert.deepEqual(H.decide(copy,seeded(175)),expected);
  assert.deepEqual(g,H.restore(data));
});
test('固定六人桌样本逐街检查过牌率，兼顾主动下注与控池',()=>{
  const seen=[0,0,0,0],checks=[0,0,0,0];
  for(let i=0;i<120;i++){
    const g=H.create({n:6,button:i%6},seeded(177+i*73477)),random=seeded(98+i*977);
    for(let step=0;step<150&&!g.result;step++){
      if(g.actor<0){H.advance(g);continue}
      const l=H.legal(g),move=H.decide(g,random);
      if(g.street&&l.raise&&!l.call){
        seen[g.street]++;
        if(move[0]==='call') checks[g.street]++;
      }
      H.play(g,...move);
    }
    assert.ok(g.result);
  }
  for(let i=1;i<=3;i++){
    const rate=checks[i]/seen[i];
    assert.ok(seen[i]>=20&&rate>.25&&rate<.78,H.streets[i]+' 过牌 '+checks[i]+'/'+seen[i]);
  }
});
test('七取五、轮子、同花平等、双三条、踢脚与四条例外',()=>{
  assert.deepEqual(H.score(cards('As 2s 3s 5s 4s Qh Ah')),[8,5]);
  assert.deepEqual(H.score(cards('As 2c 3s 5s 4s Qh Ah')),[4,5]);
  assert.deepEqual(H.score(cards('As Ac 3s 3h 3c Qh Ah')),[6,14,3]);
  assert.deepEqual(H.score(cards('As Ac 3s 3h 7c Qh Qc')),[2,14,12,7]);
  assert.equal(H.compare(H.score(cards('Ah Kh 6h 7h 8h')),H.score(cards('Ac Kc 6c 7c 8c'))),0);
  const a=cards('Qs Qh Qc Qd 2s 5h Ad'),b=cards('Qs Qh Qc Qd 2s 5h Kd');
  assert.equal(H.compare(H.score(a),H.score(b)),0);
  assert.ok(H.compare(H.score(a,true),H.score(b,true))>0);
  assert.equal(H.best(a,true).length,5);
  assert.match(H.reason([1,9,7,6,4],[1,9,7,5,4]),/第二踢脚/);
});
test('单挑按钮小盲，逐张发两圈，翻后大盲先动，烧三张',()=>{
  const g=H.create({n:2,deck:rig('As Kd Qs Jd 2h 3h 4h 5h 6h 7h 8h 9h')});
  assert.deepEqual([g.small,g.big,g.actor],[0,1,0]);
  assert.deepEqual(g.players[0].cards,cards('Kd Jd'));
  H.play(g,'call');
  assert.equal(g.actor,1);
  H.play(g,'call'); H.advance(g);
  assert.equal(g.actor,1);
  runout(g);
  assert.deepEqual(g.burn,cards('2h 6h 8h'));
  assert.deepEqual(g.board,cards('3h 4h 5h 7h 9h'));
  const next=H.next(g);
  assert.deepEqual([next.small,next.big,next.actor,next.dealer],[1,0,1,g.dealer]);
});
test('多人盲位与大盲最后选择，完整加注最小增量',()=>{
  const g=H.create({n:4});
  assert.equal(g.actor,3);
  for(let i=0;i<3;i++) H.play(g,'call');
  assert.equal(g.actor,2);
  assert.equal(H.legal(g).call,0);
  H.play(g,'raise',35);
  assert.equal(H.legal(g).min,60);
  assert.throws(()=>H.play(g,'raise',59));
  H.play(g,'raise',60);
  assert.equal(H.legal(g).min,85);
});
test('单个不足额全下不重开，累积达到完整幅度才重开',()=>{
  for(const last of [49,50]){
    const g=H.create({n:4,stacks:[40,last,300,300]});
    H.play(g,'raise',30);
    H.play(g,'raise',40);
    H.play(g,'raise',last);
    assert.ok(H.legal(g).raise);
    H.play(g,'call');
    assert.equal(g.actor,3);
    assert.equal(H.legal(g).min,last+20);
    assert.equal(H.legal(g).raise,last===50);
    if(last===49) assert.throws(()=>H.play(g,'raise',100));
    runout(g);
  }
});
test('短盲不强迫单人加码，退还未跟，弃至一人免抽',()=>{
  const short=H.create({n:2,stacks:[100,3]});
  assert.equal(short.actor,-1);
  assert.equal(H.pot(short),6);
  assert.ok(short.log.some(s=>s.includes('收回无人跟注的 2')));
  runout(short);
  const g=H.create({n:3,stacks:[100,2,3]});
  assert.equal(H.legal(g).call,3);
  assert.equal(H.legal(g).raise,false);
  assert.equal(runout(g).gross,8);
  const f=H.create({n:3});
  H.play(f,'raise',500);H.play(f,'fold');H.play(f,'fold');
  assert.equal(f.result.gross,25);
  assert.equal(f.result.fee,0);
  assert.equal(f.result.delta,15);
  assert.equal(f.board.length,0);
});
test('三池分属三人，弃牌即使成最大牌也不能获奖，守恒并自动跑完',()=>{
  const g=H.create({n:5,stacks:[20,50,100,200,200],
    deck:rig('Qh Jh Ts Ah Kh Qd Jd Tc Ad Kd 8s 2s 4c 7d 9s 3h 6s 9d')});
  H.play(g,'raise',100);H.play(g,'fold');H.play(g,'call');H.play(g,'call');H.play(g,'call');
  assert.equal(g.actor,-1);
  const res=runout(g);
  assert.deepEqual(res.pots.map(p=>p.amount),[80,90,100]);
  assert.deepEqual(res.pots.map(p=>p.shares[0].id),[0,1,2]);
  assert.equal(res.fee,10);
  assert.equal(g.players.reduce((s,p)=>s+p.stack,0)+res.fee,570);
  assert.equal(g.players[4].value,undefined);
  assert.throws(()=>H.next(H.create()));
});
test('公牌平分、扣费后余筹从固定荷官左起，与轮转按钮独立',()=>{
  const deck=rig('3d 4d 5d 6d 7d 8d 9d Ts Js Qs Td Ks Jd As');
  for(const button of [0,1,2]){
    const g=H.create({n:3,deck,button});
    const res=runout(g);
    assert.equal(res.fee,1);
    assert.deepEqual(res.pots[0].shares.map(s=>[s.id,s.chips]),[[2,10],[0,10],[1,9]]);
  }
});
test('四条实桌开关影响到账，抽取全手封顶五个大盲，补入续桌',()=>{
  const deck=rig('Kh Ah 4h 3s Td Qs Qh Qc 7d Qd 8d 2h');
  for(const kicker of [false,true]){
    const g=H.create({n:2,kicker,deck,rate:5});
    H.play(g,'raise',1000);
    const r=runout(g);
    assert.equal(r.fee,50);
    assert.equal(g.players[0].stack,kicker?1950:975);
    if(kicker) assert.equal(H.next(g).players[1].stack,995);
  }
  const g=H.create({n:2,kicker:true,deck,button:1});
  H.play(g,'raise',1000);runout(g);
  assert.throws(()=>H.next(g));
  assert.equal(H.next(g,true).config.invested,2000);
});
test('存档逐步回放与异常数据，重新开桌不继承进度',()=>{
  const g=H.create();
  H.play(g,'raise',37);
  const data=JSON.parse(JSON.stringify(H.record(g)));
  assert.deepEqual(H.restore(data),g);
  assert.equal(H.restore(data,0).moves.length,0);
  assert.equal(H.create().config.hand,1);
  assert.throws(()=>H.restore({...data,moves:[12]}));
  assert.throws(()=>H.restore({...data,moves:['deal']}));
  data.config.deck[5]=data.config.deck[0];
  assert.throws(()=>H.restore(data));
});
test('已投入筹码的弃牌者不能赢，翻前可按设置抽取且退回不计费',()=>{
  const g=H.create({n:3,free:false,rate:5});
  H.play(g,'raise',50);
  H.play(g,'call');
  H.play(g,'raise',900);
  H.play(g,'fold');
  H.play(g,'fold');
  assert.deepEqual(g.result.pots[0].eligible,[2]);
  assert.equal(g.result.gross,150);
  assert.equal(g.result.fee,7);
  assert.equal(g.players[2].stack,1093);
});
test('多池抽取共用一次上限，余筹不足时保留短码全下',()=>{
  const g=H.create({n:4,rate:5,stacks:[400,800,1200,1200]});
  H.play(g,'raise',1200);
  assert.equal(H.legal(g).call,400);
  assert.equal(H.legal(g).raise,false);
  const r=runout(g);
  assert.equal(r.pots.length,3);
  assert.equal(r.pots.reduce((s,t)=>s+t.cut,0),50);
  assert.equal(g.players.reduce((s,p)=>s+p.stack,0),3550);
});
test('2 至 10 人各打四手，电脑合法行动、筹码守恒与结算复现',()=>{
  const rand=seeded(131);
  for(let n=2;n<=10;n++){
    let g=H.create({n},rand);
    for(let round=0;round<4;round++){
      for(let i=0;i<300&&!g.result;i++){
        if(g.actor===-1) H.advance(g);
        else H.play(g,...H.decide(g,rand,12));
      }
      assert.ok(g.result);
      assert.equal(g.players.reduce((s,p)=>p.stack+s,0)+g.result.fee,g.config.stacks.reduce((s,x)=>s+x));
      assert.ok(g.players.every(p=>p.stack>=0));
      assert.deepEqual(H.restore(H.record(g)),g);
      g=H.next(g,true,rand);
    }
  }
});
