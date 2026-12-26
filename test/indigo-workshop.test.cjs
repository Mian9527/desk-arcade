'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const E = require('../release/public/indigo/engine.js');

function game(...colors) {
  const g = E.start({mode:'hotseat', seed:57});
  if (colors.length) g.market = colors.map((color,i) => ({
    id:'test'+i, color, steps:E.recipeOf(color), points:E.colorOf(color).points
  }));
  return g;
}

test('直接点缸只会入选中的空缸或出自己的缸，不会误出另一口缸', () => {
  const g = game();
  const first = E.vatChoice(g,'indigo');
  assert.deepEqual(first.action,{type:'dip',vat:'indigo'});
  assert.equal(first.color,'indigo');
  E.act(g,first.action);
  assert.match(E.vatChoice(g,'indigo').reason,/已有布/);
  E.act(g,E.vatChoice(g,'weld').action);
  assert.ok(E.vatChoice(g,'madder').reason);
  const lift = E.vatChoice(g,'indigo');
  assert.deepEqual(lift.action,{type:'lift'});
  assert.equal(lift.color,'indigo');
  E.act(g,lift.action);
  E.act(g,{type:'stay'});
  assert.match(E.vatChoice(g,'madder').reason,/湿/);
  assert.equal(g.log.length,4);
});

test('订单提示能跟踪指定工序，不消耗回合，不建议原地空等', () => {
  const g = game('cyan','green','madder');
  const before = JSON.stringify(g);
  assert.match(E.advice(g,0,'test1'),/黄缸.*缃黄/);
  assert.equal(JSON.stringify(g),before);
  E.act(g,{type:'dip',vat:'indigo'});
  assert.match(E.advice(g),/黄缸/);
  assert.doesNotMatch(E.advice(g,1,'test0'),/等对方|等待/);
  assert.match(E.advice(g,1,'test0'),/占/);
  E.act(g,{type:'dip',vat:'madder'});
  E.act(g,{type:'lift'});
  E.act(g,{type:'lift'});
  assert.match(E.advice(g),/晾/);
  E.act(g,{type:'dry'});
  E.act(g,{type:'dry'});
  assert.match(E.advice(g,0,'test0'),/黄缸.*天青/);
  assert.match(E.advice(g,0,'test1'),/漂洗/);
});

test('所有同色、第三染都标记浊褐，刚染坏的湿布可直接漂洗', () => {
  const g = game();
  for (const vat of E.VATS) {
    const p=g.players[0];
    p.color=vat; p.dyes=[vat];
    assert.equal(E.vatChoice(g,vat).color,'muddy');
    for (const second of E.VATS.filter(v=>v!==vat)) {
      p.color=E.resultOf(vat,[vat],second); p.dyes=[vat,second];
      for (const extra of E.VATS) assert.equal(E.vatChoice(g,extra).color,'muddy');
    }
  }
  E.act(g,{type:'dip',vat:'weld'});
  E.act(g,{type:'dip',vat:'indigo'});
  E.act(g,{type:'lift'});
  E.act(g,{type:'lift'});
  assert.equal(g.players[0].wet,true);
  assert.match(E.advice(g),/漂洗/);
  assert.deepEqual(E.legal(g),[{type:'rinse'}]);
  E.act(g,{type:'rinse'});
  assert.deepEqual(g.players[0],game().players[0]);
});

test('两人交替点工位完成两道色，指定同色订单，精确记录交单前的布色和所得分数', () => {
  const g = game('green','cyan','green');
  for (const pair of [['weld','indigo'],['indigo','weld']]) {
    for(const vat of pair) E.act(g,E.vatChoice(g,vat).action);
    for(const vat of pair) E.act(g,E.vatChoice(g,vat).action);
    for(let i=0;i<2;i++) E.act(g,{type:'dry'});
  }
  assert.deepEqual(g.players.map(p=>p.color),['green','cyan']);
  assert.throws(()=>E.act(g,{type:'submit',orderId:'test1'}));
  E.act(g,{type:'submit',orderId:'test2'});
  assert.equal(g.market[0].id,'test0');
  assert.notEqual(g.market[2].id,'test2');
  assert.equal(g.log.at(-1).before,'green');
  assert.equal(g.log.at(-1).points,2);
  E.act(g,{type:'submit',orderId:'test1'});
  assert.deepEqual(g.scores,[2,2]);
  assert.deepEqual(g.players,game().players);
});

test('开局和补单优先提供不同布色、至少两种起缸，牌堆不增不减', () => {
  for (let seed=0;seed<300;seed++) {
    const g=E.start({seed});
    do {
      const all=g.market.concat(g.deck,g.discard);
      assert.equal(all.length,18);
      assert.equal(new Set(all.map(o=>o.id)).size,18);
      if (g.deck.length>=6) {
        assert.equal(new Set(g.market.map(o=>o.color)).size,3);
        assert.ok(new Set(g.market.map(o=>o.steps[0])).size>=2);
      }
      E.act(g,E.bot(g));
    } while(g.winner===null && g.log.length<200);
    assert.notEqual(g.winner,null);
  }
});

test('电脑对弈能正常结束，跨过 9 分也能记下实际得分', () => {
  let over = false;
  for(let seed=0;seed<120;seed++) {
    const g=E.start({seed});
    for(let n=0;g.winner===null && n<200;n++) {
      assert.doesNotMatch(E.advice(g),/等对方出缸/);
      const action=E.bot(g);
      assert.ok(E.can(g,action));
      E.act(g,action);
    }
    assert.notEqual(g.winner,null);
    assert.deepEqual(E.legal(g),[]);
    if(g.scores[g.winner]>E.TARGET) over=true;
  }
  assert.equal(over,true);
});
