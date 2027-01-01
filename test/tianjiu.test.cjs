'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('../release/public/tianjiu/engine.js');
const sum=xs=>xs.reduce((a,b)=>a+b,0);
function prng(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function round(rule,first=[],firsts=[],cols=[0,0,0,0],dealer=0){
  const s=E.start({rule},prng(7),dealer);
  const all=[first,...firsts];
  const rest=E.deck.filter(i=>!all.flat().includes(i));
  s.hands=E.seats.map(i=>[...(all[i]||[]), ...rest.splice(0,8-sum(cols)-(all[i]?.length||0))]);
  s.turn=0;s.columns=cols;
  return s;
}
function trick(s,plays){
  let t;
  for(const p of plays)t=E.play(s,Array.isArray(p)?p:p.ids,!Array.isArray(p));
  return t;
}
const pad=(...ids)=>({ids});
test('32 张骨牌的点数、文武次序与同级先到',()=>{
  assert.equal(E.tiles.length,32);
  assert.equal(E.tiles.filter(t=>t.civil).length,22);
  assert.equal(new Set(E.tiles.map(t=>t.dots)).size,21);
  for(const ids of [[0,2,4,6,8,10,12,14,16,18,20],[22,24,26,28,29,31]]){
    ids.slice(1).forEach((id,j)=>assert.ok(E.beats(E.shape([ids[j]]),E.shape([id]))));
  }
  assert.ok(!E.beats(E.shape([0]),E.shape([31])));
  assert.ok(!E.beats(E.shape([22]),E.shape([23])));
  for(const invalid of [[],[0,0],[32],['3'],[null],[1,2],[0,1,22,25],[0,1,22,23,31]])assert.equal(E.shape(invalid),null);
});
test('同型比较、文武配组、三文三武隔门、至尊只能领',()=>{
  const f=E.shape;
  assert.equal(f([29,30]).kind,'武对');
  assert.ok(E.beats(f([0,1]),f([20,21])));
  assert.ok(E.beats(f([0,23]),f([6,30])));
  assert.ok(E.beats(f([0,1,23]),f([2,3,24])));
  assert.ok(!E.beats(f([0,1,22]),f([2,24,25])));
  assert.ok(E.beats(f([4,5,26,27]),f([6,7,29,30])));
  assert.ok(!E.beats(f([28,31]),f([29,30])));
  assert.ok(!E.beats(f([0,1]),f([28,31])));
  assert.equal(f([20,21],'south').kind,'文对');
  assert.equal(f([20,21],'double').kind,'文尊');
});
test('跟的是当前最高牌，可自由暗垫，不合法输入不改变状态',()=>{
  const s=round('port',[8,9],[[4,5],[6,7],[0,1]]);
  E.play(s,[8,9]);E.play(s,[4,5]);
  const before=E.encode(s);
  for(const [ids,down] of [[[6,7],false],[[0,1],true],[[6,6],true],[[6],true],[[7,100],true]])assert.throws(()=>E.play(s,ids,down));
  assert.equal(E.encode(s),before);
  E.play(s,[6,7],true);
  const v=E.view(s);
  assert.deepEqual(Object.keys(v).sort(),['columns','dealer','hand','history','rule','seat','streak','table','total','turn'].filter(x=>x!=='turn').sort());
  assert.deepEqual(v.table.at(-1),{seat:2,down:true,ids:[],count:2});
  assert.ok(E.describe(v,[0,1]).open&&E.describe(v,[0,1]).down);
  const ai=E.choose(v,prng(1));
  s.hands[0].reverse();s.records[0].actions.at(-1).ids=[11,10];
  assert.deepEqual(E.choose(E.view(s),prng(1)),ai);
  const t=E.play(s,[0,1],true);
  assert.equal(t.winner,1);assert.equal(s.turn,1);assert.deepEqual(s.columns,[0,2,0,0]);
});
test('零栋末单必须暗垫，超四栋反得分，最后组合仍能逆转',()=>{
  const s=round('port',[4],[[0],[2],[6]],[2,0,5,0]);
  E.play(s,[4]);assert.throws(()=>E.play(s,[0]));
  trick(s,[pad(0),[2],pad(6)]);
  assert.equal(s.winner,2);assert.deepEqual(s.delta,[-4,-5,14,-5]);
  const b=round('south',[6,7],[[0,1],[2,3],[4,5]],[5,0,1,0]);
  trick(b,[[6,7],[0,1],pad(2,3),pad(4,5)]);
  assert.deepEqual(b.delta,[1,7,-3,-5]);
  assert.equal(b.winner,1);
});
test('双尊桌仅双高脚擒文尊，擒后封墩，末墩包分，闲家原庄倍保留',()=>{
  const s=round('double',[20,21],[[18,19],[0,1],[2,3]],[2,2,1,1],2);
  E.play(s,[20,21]);E.play(s,[18,19]);
  assert.throws(()=>E.play(s,[0,1]));
  trick(s,[pad(0,1),pad(2,3)]);
  assert.equal(s.winner,1);
  assert.deepEqual(s.delta,[-44,44,0,0]);
  assert.deepEqual(s.bonus,['擒尊包分 ×4']);
  assert.deepEqual(s.ledger.map(x=>[x.original,x.from,x.to,x.mult,x.points]),
    [[0,0,1,4,8],[2,0,1,4,24],[3,0,1,4,12]]);
  const free=round('double',[20,21],[[18,19],[0,1],[2,3]],[2,2,1,1],2);
  trick(free,[[20,21],pad(18,19),pad(0,1),pad(2,3)]);
  assert.deepEqual(free.bonus,['包尊 ×2']);
  assert.deepEqual(free.delta,[22,-4,-12,-6]);
  const mid=round('double',[20,21],[[18,19],[0,1],[2,3]]);
  trick(mid,[[20,21],[18,19],pad(0,1),pad(2,3)]);
  assert.deepEqual(mid.delta,[-4,8,-2,-2]);
});
test('港式与粤式么结、擒么、贺四、贺尊与全取',()=>{
  for(const rule of ['port','south']){
    const south=rule==='south';
    const s=round(rule,[31],[[28],[29],[30]],[1,1,2,3]);
    trick(s,[[31],[28],pad(29),pad(30)]);
    assert.equal(s.delta[0],south?-36:-9);
    assert.equal(s.delta[1],-s.delta[0]);
    const b=round(rule,[0,1,22,23],[[2,3,24,25],[4,5,26,27],[6,7,29,30]],[4,0,0,0]);
    trick(b,[[0,1,22,23],pad(2,3,24,25),pad(4,5,26,27),pad(6,7,29,30)]);
    assert.equal(b.delta[0],south?480:144);
    const g=round(rule,[28,31],[[0,1],[4,5],[6,7]],[1,2,2,1]);
    trick(g,[[28,31],pad(0,1),pad(4,5),pad(6,7)]);
    assert.equal(g.delta[0],south?28:40);
    const h=round(rule,[20],[[0],[1],[4]],[7,0,0,0]);
    trick(h,[[20],pad(0),pad(1),pad(4)]);
    assert.equal(h.delta[0],south?120:60);
  }
});
test('连庄与庄家连胜的倍数有别，失庄后重置',()=>{
  for(const rule of Object.keys(E.rules)){
    const s=E.start({rule,limit:4});
    s.winner=0;E.next(s);s.winner=0;
    assert.equal(E.factor(s,true),rule==='port'?2:rule==='streak'?4:3);
    s.winner=2;E.next(s);
    assert.equal(E.factor(s),2);
  }
});
test('随机合法动作与电脑对局在 32 步内完成，逐局存档回放一致、重开无残留',()=>{
  const rand=prng(994);
  for(const rule of Object.keys(E.rules)){
    const s=E.start({rule,limit:12,humans:2},rand);
    for(let r=1;r<=12;r++){
      let steps=0;
      while(s.winner===null){
        const v=E.view(s),moves=E.moves(v);
        assert.ok(moves.length>0&&++steps<=32);
        const m=r%2?moves[Math.floor(rand()*moves.length)]:E.choose(v,rand);
        E.play(s,m.ids,m.down);
        if(steps===3)assert.deepEqual(E.decode(E.encode(s)),s);
      }
      assert.equal(sum(s.columns),8);assert.ok(s.columns[s.winner]>=2);
      assert.equal(sum(s.delta),0);assert.equal(sum(s.total),0);
      assert.ok(s.hands.every(h=>!h.length));
      assert.deepEqual(E.decode(E.encode(s)),s);
      if(r<12){
        const winner=s.winner;
        E.next(s,rand);
        assert.equal(s.dealer,winner);assert.equal(s.turn,winner);
      }
    }
    assert.throws(()=>E.next(s));
    const fresh=E.start({rule},rand);
    assert.deepEqual(fresh.total,[0,0,0,0]);assert.equal(fresh.history.length,0);
  }
});
test('坏档、伪造牌、缺局及越权动作不加载',()=>{
  const s=E.start();
  const valid=JSON.parse(E.encode(s));
  for(const str of ['{','null','x'.repeat(32000),JSON.stringify({...valid,rule:'constructor'}),JSON.stringify({...valid,limit:0})])assert.throws(()=>E.decode(str));
  valid.records[0].actions.push({ids:[s.hands[2][0]],down:false});
  assert.throws(()=>E.decode(JSON.stringify(valid)));
  valid.records[0].actions=[];valid.records[0].deal.fill(0);
  assert.throws(()=>E.decode(JSON.stringify(valid)));
});

test('离线控制器：拒写仍可出牌，暂停清除计时，重开与同屏交接均遮牌',()=>{
  // In-memory event sinks only. No browser, network, real storage or wall clock.
  const events={}, nodes={}, timers=new Map();
  let active=false,serial=0;
  const listen=(key,fn)=>{events[key]=fn;};
  const node=key=>nodes[key]??={dataset:{},open:false,showModal(){this.open=true;},
    close(){this.open=false;},querySelector:node};
  const document={body:node('body'),querySelector:node,addEventListener:listen};
  const window={Tianjiu:E,ArcadeSolo:{active:value=>{active=value;}},addEventListener:listen};
  const localStorage={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
  const click=(action,value)=>events.click({target:{closest:()=>({dataset:{do:action,value}})}});
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/tianjiu/game.js'),'utf8'),
    {document,window,localStorage,setTimeout(fn){timers.set(++serial,fn);return serial;},clearTimeout(id){timers.delete(id);}});
  assert.equal(active,false);
  click('start');
  assert.equal(active,true);
  assert.match(node('#storage').textContent,/保存失败/);
  click('hint');click('play');
  assert.equal(timers.size,1);
  events['arcade-pause']();
  assert.equal(active,false);assert.equal(timers.size,0);
  assert.doesNotMatch(node('#game').innerHTML,/class="hand"/);
  click('unpause');assert.equal(timers.size,1);
  events.blur();assert.equal(timers.size,0);
  click('restart');click('confirm');
  assert.equal(active,true);assert.match(node('#rack').innerHTML,/领出/);
  document.hidden=true;events.visibilitychange();document.hidden=false;events.visibilitychange();
  assert.equal(active,false);
  function checkExit(){
    const masked=node('#game').innerHTML;
    click('menu');
    assert.equal(node('#panel').open,true);
    assert.match(node('#panel').innerHTML,/取消/);
    click('close');
    assert.equal(node('#panel').open,false);
    assert.equal(node('#game').innerHTML,masked);
    assert.equal(timers.size,0);
  }
  checkExit();
  click('menu');click('leaveMenu');
  assert.match(node('#game').innerHTML,/继续存档/);
  click('humans','2');click('start');click('confirm');
  assert.equal(active,false);assert.match(node('#game').innerHTML,/请交给玩家1/);
  checkExit();
  click('reveal');click('hint');click('play');
  assert.equal(active,false);assert.match(node('#game').innerHTML,/请交给玩家2/);
  assert.doesNotMatch(node('#game').innerHTML,/data-do="tile"/);
});
