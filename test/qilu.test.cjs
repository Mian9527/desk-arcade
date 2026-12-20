'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/qilu/engine.js');
const ji=E.rules('ji'),qing=E.rules('qing'),yan=E.rules('yan');
const base=[0,1,2,9,10,11,18,19,20,30,30,30];
const actions=g=>E.legal(g).map(m=>m.k);
const play=(g,k,t)=>E.step(g,E.legal(g).findIndex(m=>m.k===k&&(t===undefined||m.t===t)));
test('山东 · 三桌牌墙、补花与万风箭翻混分组回绕',()=>{
  assert.deepEqual([8,17,26,30,33].map(E.nextWild),[0,9,18,27,31]);
  for(const city of Object.keys(E.cities)){
    const g=E.game(city,1,7);
    assert.equal(E.reserve(g),city==='qing'?0:14);
    assert.equal(g.r.wild,g.indicator>=0);
    assert.equal(g.p[0].hand.length,14);
    const cards=[...g.wall,...g.p.flatMap(p=>p.hand.concat(p.flowers))];
    if(g.indicator>=0)cards.push(g.indicator);
    assert.equal(cards.length,city==='ji'?144:136);
    assert.ok(g.p.every(p=>p.hand.every(t=>t<34)));
    for(let i=0;i<34;i++)assert.equal(cards.filter(t=>t===i).length,4);
  }
});
test('山东 · 二五八将、七对、十三幺、满混与缺顺首位',()=>{
  assert.equal(E.shape([...base,4,4],[],ji),'平胡');
  assert.equal(E.shape([...base,5,5],[],ji),null);
  assert.equal(E.shape([...base,5,5],[],yan),'平胡');
  assert.equal(E.shape([0,0,2,2,3,3,6,6,8,8,9,9,11,11],[],ji),'七对');
  assert.equal(E.shape([0,8,9,17,18,26,27,28,29,30,31,32,33,33],[],ji),'十三幺');
  assert.equal(E.shape([...base.slice(0,10),7,7,7,7],[],qing,7),'满混');
  assert.equal(E.shape([7,8,33,...base.slice(3),4,4],[],qing,33),'平胡');
});
test('山东 · 青岛放过接炮、带混自摸、烟台明楼和济南明楼门槛',()=>{
  const g=E.game('qing',1,9);
  Object.assign(g,{phase:'claim',last:{t:4,from:3},level:0,actor:0,wild:32});
  const p=g.p[0];p.hand=[...base,4];
  assert.deepEqual(actions(g),['胡','过']);
  p.passed=true;assert.deepEqual(actions(g),[]);
  p.passed=false;g.wild=30;assert.deepEqual(actions(g),[]);
  g.r=yan;g.wild=-1;p.locked=true;assert.deepEqual(actions(g),[]);
  g.r=ji;p.locked=false;g.phase='play';g.drawn=2;p.hand.push(2);
  g.wall.length=16;assert.ok(actions(g).includes('明楼'));
  g.wall.length=15;assert.ok(!actions(g).includes('明楼'));
});
test('山东 · 青岛末四张每家一摸，关闭带飘后四杠补摸可胡可过',()=>{
  const g=E.game('qing',1,9,{wild:false});
  g.wall=[0,1,2,3];
  Object.assign(g,{phase:'claim',cursor:6,level:2,actor:1,last:{t:0,from:0}});
  g.p[1].hand=[1,2,...base.slice(1)];
  play(g,'过');
  for(const actor of [1,2,3,0]){
    assert.equal(g.actor,actor);assert.equal(g.split,true);
    assert.ok(actions(g).every(k=>['自摸','过'].includes(k)));play(g,'过');
  }
  assert.equal(g.result.how,'荒庄');
  const z=E.game('qing',1,9,{wild:false,float:false});
  z.p[1].melds=Array.from({length:4},(_,i)=>({kind:'暗杠',tiles:Array(4).fill(i)}));
  z.p[0].hand=[...base,4,4];z.kong=true;
  assert.deepEqual(actions(z),['自摸','过']);
  play(z,'过');assert.equal(z.result.how,'四杠荒庄');
});
test('山东 · 三口包付、抢杠分摊、烟台留尾与亮手赔付',()=>{
  const g=E.game('ji',1,12);
  const p=g.p[0];
  p.hand=[...base.slice(9),4];p.flowers=[];
  p.melds=[0,9,18].map(i=>({kind:'吃',from:1,tiles:[i,i+1,i+2]}));
  g.phase='claim';g.last={from:3,t:4,rob:true};
  assert.deepEqual(E.bill(g,0).delta,[3,-3,0,0]);
  p.melds[1].from=2;assert.deepEqual(E.bill(g,0).delta,[3,-1,-1,-1]);
  g.r=yan;g.p[3].locked=true;assert.deepEqual(E.bill(g,0).delta,[4,0,0,-4]);
  g.p[2].melds=['暗杠','补杠'].map((kind,i)=>({kind,tiles:Array(4).fill(i)}));
  assert.equal(E.reserve(g),20);
});
test('山东 · 联赛逐局合法建议、累计零和、存档逐步重放与坏档拒绝',()=>{
  for(const city of Object.keys(E.cities)){
    const g=E.game(city,city==='ji'?8:1,124);
    assert.ok(!('wall' in E.view(g)));
    for(let round=0;round<g.total;round++){
      if(round)E.next(g);
      const scores=[...g.scores];
      for(let i=0;i<320&&!g.result;i++){
        const choices=E.legal(g);
        E.step(g,E.advice(E.view(g),choices).index);
        if(i===3&&round===0)assert.deepEqual(E.restore(E.encode(g)),g);
      }
      assert.ok(g.result);
      assert.equal(g.scores.reduce((a,b)=>a+b),0);
      assert.deepEqual(g.scores,scores.map((x,i)=>x+g.result.delta[i]));
    }
    assert.deepEqual(E.restore(E.encode(g)),g);
    assert.throws(()=>E.next(g));
    const raw=JSON.parse(E.encode(g));raw[5][0]=999;
    assert.equal(E.restore(JSON.stringify(raw)),null);
    assert.equal(E.restore('{'),null);
  }
});
