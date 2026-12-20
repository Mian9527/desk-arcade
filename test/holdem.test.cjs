'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const H=require('../release/public/holdem/engine.js');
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
  let seed=131;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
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
