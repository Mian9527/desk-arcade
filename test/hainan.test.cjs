'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/hainan/engine.js');
const sum=a=>a.reduce((x,y)=>x+y,0);
const chow=(t,from=3)=>({kind:'c',from,tiles:[t,t+1,t+2]});
const hand=[9,9,9,18,19,20,24,25,26,3,3];
const check=(mode,way,flowers=[],melds=[chow(0)])=>E.evaluate(hand,melds,flowers,0,1,mode,way);

test('海南 · 海口开口无番只能自摸，座花给番，文昌加花台与杠番',()=>{
  assert.equal(check('hai','ron'),null);
  assert.equal(check('hai','self').unit,2);
  assert.equal(check('hai','ron',[35]),null);
  assert.deepEqual(check('hai','ron',[34,38]).fan,['座花']);
  assert.equal(check('hai','ron',[34,38]).unit,1);
  assert.equal(check('wen','ron',[34,35,38]).unit,4);
  const k=[{kind:'a',from:-1,tiles:[7,7,7,7]}];
  assert.equal(check('hai','ron',[],k),null);
  assert.deepEqual(check('wen','ron',[],k).fan,['杠番']);
});

test('海南 · 豪华七对、十三幺与补尾取最高台，双重座令同时识别',()=>{
  const run=(a,way='ron')=>E.evaluate(a,[],[],0,0,'hai',way);
  assert.equal(run([0,0,0,0,3,3,10,10,11,11,22,22,33,33]).unit,3);
  assert.equal(run([0,8,9,17,18,26,27,28,29,30,31,32,33,33]).unit,13);
  const r=run([27,27,27,...hand],'tail');
  assert.ok(['座风刻','令风刻'].every(k=>r.fan.includes(k)));
  assert.equal(r.unit,3);
  assert.equal(run([7,8,9,...hand]),null);
});

test('海南 · 上家才能吃，碰优先于吃，最后一张不可碰杠，最后一摸可流局',()=>{
  const s=E.create('hai',1,6);
  for(const p of s.players)p.hand=[];
  s.players[0].hand=[4];s.players[1].hand=[3,5];s.players[2].hand=[4,4,3,5];
  E.step(s,'d4');
  assert.deepEqual(E.choices(s),['c3','-']);
  E.step(s,'c3');assert.deepEqual(E.choices(s),['p','-']);
  E.step(s,'p');assert.equal(s.turn,2);assert.equal(s.players[0].river.length,0);
  assert.equal(s.players[2].melds[0].kind,'p');
  s.wall=[8];s.players[3].hand=[3,3,3];E.step(s,'d3');
  assert.equal(s.drawn,8);assert.deepEqual(E.choices(s),['-']);E.step(s,'-');
  assert.equal(s.result.winner,-1);
});

test('海南 · 供牌三副互包，单家承担三份及点炮分',()=>{
  const s=E.create('hai',1,7);
  const p=s.players[0];
  p.melds=[chow(0),chow(9),chow(18)];p.hand=[31,31,31,7];
  s.pending={t:7,from:3,rob:false,queue:[0],bids:[]};
  E.step(s,'w');assert.equal(s.result.pack,'三道互包');
  assert.deepEqual(s.result.delta,[4,0,0,-4]);
});

test('海南 · 无番可抢补杠，由补杠者付清，不能另结已被抢的杠',()=>{
  const s=E.create('wen',1,7);
  const p=s.players[1];p.hand=hand.filter(t=>t!==19);p.melds=[chow(0)];p.flowers=[];
  s.players[0].melds=[{kind:'p',from:2,tiles:[19,19,19]}];s.players[0].hand=[19];
  E.step(s,'b19');assert.deepEqual(E.choices(s),['w','-']);E.step(s,'w');
  assert.equal(s.result.pack,'无番抢杠');assert.deepEqual(s.scores,[-4,4,0,0]);
});

test('海南 · 暗杠只公布牌数，手牌副本与真实牌墙隔离',()=>{
  const s=E.create();s.players[0].hand=[1,1,1,1];E.step(s,'a1');
  const v=E.view(s,1);
  assert.deepEqual(v.players[0].melds[0].tiles,[-1,-1,-1,-1]);
  assert.deepEqual(v.players[0].hand,[]);assert.ok(!('seed' in v||'wall' in v));
  v.me.hand.length=0;assert.equal(s.players[1].hand.length,13);
});

test('海南 · 海口人机及文昌十六局，可凭牌谱恢复，逐局守恒',()=>{
  for(const mode of ['hai','wen']){
    const s=E.create(mode,mode==='hai'?1:16,121);
    let n=0;
    while(E.choices(s).length){
      const i=E.actor(s),cmd=i<0?'n':E.advise(E.view(s,i));
      assert.ok(++n<4000);E.step(s,cmd);
      if(n===15||s.index===1&&i<0)assert.deepEqual(E.load(E.save(s)),s);
      if(s.result){
        assert.equal(sum(s.scores),0);
        const ledger=s.result.ledger;
        for(const entry of ledger)assert.equal(sum(entry.row),0);
        assert.deepEqual(s.result.delta,s.scores.map((_,j)=>sum(ledger.map(e=>e.row[j]))));
      }
    }
    assert.equal(s.history.length,s.limit);
    assert.deepEqual(E.load(E.save(s)),s);
    assert.throws(()=>E.load('x'+E.save(s)));
    assert.throws(()=>E.step(s,'n'));
  }
});
