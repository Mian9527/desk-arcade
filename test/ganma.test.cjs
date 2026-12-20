'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../release/public/ganma/engine.js');
const total=a=>a.reduce((x,y)=>x+y,0);
const plain=[0,1,2,3,4,5,11,12,13,18,19,20,27,27];

test('四席发牌、精牌循环与两桌下翻时点',()=>{
  assert.deepEqual([8,17,26,30,33].map(G.next),[0,9,18,27,31]);
  for(const rule of ['nc','gz']){
    const r=G.deal(14,rule,2);
    assert.deepEqual(r.players.map(p=>p.hand.length),[13,13,14,13]);
    assert.equal(r.wall.length,rule==='nc'?49:82-total(r.dice)*2);
    assert.equal(r.lower.length,rule==='nc'?1:3);
    assert.equal(!!r.opening,rule==='nc');
    assert.equal(r.players[2].hand.at(-1),r.draw);
    assert.ok(!G.legal(r).some(a=>a.includes('杠')));
    assert.throws(()=>G.step(r,'过'));
  }
});
test('德国、百搭补两头、风箭顺及七对碰碰胡',()=>{
  assert.equal(G.win(plain,[],1).german,true);
  assert.equal(G.win(plain.slice(1).concat(30),[],30).german,false);
  assert.ok(G.win([0,1,2,27,28,30,31,32,33,9,9,9,7,7],[],15).german);
  assert.ok(!G.win([0,1,2,27,28,31,31,32,33,9,9,9,7,7],[],15));
  assert.equal(G.win([0,0,0,0,3,3,6,6,9,9,20,20,29,30],[],29).name,'七对');
  assert.equal(G.win([0,0,0,9,9,9,6,6,6,8,8],[{kind:'碰'}],10).name,'碰碰胡');
  assert.equal(G.win(plain.slice(1),[],1),null);
  assert.ok(G.fishing(plain.slice(0,12).concat(32),32));
  assert.ok(!G.fishing(plain.slice(0,12).concat(32),24));
  assert.ok(G.win([1,2,4,5,10,11,12,20,21,22,30,30,30,30],[],30));
});
test('十三烂间隔与七星原字要求',()=>{
  const seven=[0,3,6,9,12,15,19,27,28,29,30,31,32,33];
  assert.equal(G.win(seven,[],24).name,'七星十三烂');
  assert.equal(G.win(seven.slice(1).concat(2),[],24),null);
  assert.equal(G.win(seven.slice(0,-1).concat(23),[],24).name,'十三烂');
  assert.equal(G.win(seven.slice(0,-1).concat(24),[],24).name,'十三烂');
});
test('正副精、冲关、霸王独算，逐家结差守恒',()=>{
  const x=G.jingRow([[2,2,3],[2,2,3,3],[3,3,3,3],[]],2);
  assert.deepEqual(x.points,[10,18,4,0]);assert.equal(total(x.delta),0);
  assert.deepEqual(G.jingRow([[2,2,2,3],[],[],[]],2).delta,[168,-56,-56,-56]);
  assert.deepEqual(G.jingRow([[],[],[],[]],2).delta,[0,0,0,0]);
});
function fixture(rule='nc'){
  const s=G.deal(32,rule);s.j=32;s.discards=4;
  for(const p of s.players)p.hand=[0,1,2,3,4,5,6,7,8,9,10,11,12];
  s.players[0].hand.push(27);
  return s;
}
test('拦胡优先于碰和吃，放弃后按席次继续',()=>{
  const s=fixture();
  s.players[1].hand=[28,29,30,3,5,7,8,9,11,15,18,21,22];
  s.players[2].hand=[27,27,1,2,3,5,8,9,11,15,18,21,22];
  s.players[3].hand=plain.slice(0,13);
  G.step(s,'打27');assert.equal(s.actor,3);assert.deepEqual(G.legal(s),['胡','过']);
  G.step(s,'过');assert.equal(s.actor,2);assert.deepEqual(G.legal(s),['碰','过']);
  G.step(s,'过');assert.equal(s.actor,1);assert.equal(G.legal(s).length,4);
  G.step(s,'吃27,28,30');assert.equal(s.draw,null);
  assert.equal(s.players[0].river.length,0);
  assert.deepEqual(s.players[1].melds[0].tiles,[27,28,30]);
  assert.ok(G.legal(s).every(a=>a.startsWith('打')));
});
test('相同手牌，南昌可用精平胡接炮，赣州不可',()=>{
  for(const rule of ['gz','nc']){
    const s=fixture(rule);
    s.players[1].hand=plain.slice(1,13).concat(32);
    G.step(s,'打27');
    assert.equal(G.legal(s).includes('胡'),rule==='nc');
    if(rule==='nc'){
      G.step(s,'胡');assert.equal(s.result.winner,1);assert.equal(s.result.from,0);
      assert.deepEqual(s.result.rows.at(-1).delta,[-4,6,-1,-1]);
    }
  }
});
test('可以抢补杠；放过则杠成并尾摸，暗杠明杠均补牌',()=>{
  for(const rob of [true,false]){
    const s=fixture();
    s.players[0].melds=[{kind:'碰',tiles:[27,27,27]}];
    s.players[0].hand.splice(0,3);
    s.players[1].hand=plain.slice(0,13);
    const t=s.wall.at(-1);
    G.step(s,'补杠27');assert.deepEqual(G.legal(s),['胡','过']);
    G.step(s,rob?'胡':'过');
    if(rob){assert.ok(s.result.rob);assert.equal(s.players[0].melds[0].kind,'碰')}
    else{assert.equal(s.draw,t);assert.ok(s.kong);assert.equal(s.players[0].melds[0].kind,'补杠')}
  }
  const a=fixture();a.players[0].hand.splice(0,3,27,27,27);
  G.step(a,'暗杠27');assert.equal(a.players[0].hand.length,11);assert.ok(a.kong);
  const b=fixture();b.players[1].hand.splice(0,3,27,27,27);
  G.step(b,'打27');G.step(b,'明杠');assert.ok(b.kong);assert.equal(b.turn,1);
  assert.equal(b.players[1].hand.length,11);
});
test('德国与德中德按终局持精判定，起手天胡，明细不重复结算',()=>{
  for(const pure of [true,false]){
    const s=fixture();s.discards=0;s.players[0].hand=plain.slice();
    if(!pure)s.players[1].hand[0]=32;
    G.step(s,'胡');
    assert.ok(s.result.tags.some(t=>t.includes(pure?'德中德':'德国')));
    assert.equal(s.result.rows.at(-1).delta[1],pure?-165:-85);
    assert.throws(()=>G.step(s,'胡'));assert.equal(total(s.result.delta),0);
  }
});
test('不使用暗牌或未翻牌做决策',()=>{
  const s=G.deal(232,'gz'),v=G.view(s);
  s.players[1].hand.fill(31);s.lower.fill(0);s.wall.reverse();
  assert.deepEqual(G.view(s),v);assert.deepEqual(G.advice(v),G.advice(G.view(s)));
  assert.equal(G.waits({...v,seen:[27,27,27]},plain.slice(0,-1)).some(x=>x.t===27),false);
});
function finish(m,choose){
  const s=m.round;
  const pieces=()=>s.wall.length+s.players.reduce((n,p)=>n+p.hand.length+p.river.length+p.melds.flatMap(x=>x.tiles).length,0)+(s.pending?.rob?1:0);
  const start=pieces();
  while(!s.result){
    assert.ok(s.history.length<600);
    const options=G.legal(s),a=choose(s,options);
    assert.ok(options.includes(a));
    G.play(m,a);
    assert.equal(pieces(),start);
  }
  assert.equal(total(m.totals),0);
  assert.deepEqual(G.legal(s),[]);
  for(const row of s.result.rows)assert.equal(total(row.delta),0);
}
test('随机合法行牌与海底流局，四席计分守恒',()=>{
  let n=2374;
  for(let seed=0;seed<32;seed++){
    const m=G.create(seed,seed%2?'gz':'nc');
    finish(m,(s,options)=>{
      const a=seed<4?options.filter(x=>x!=='胡'):options;
      n=(Math.imul(n,1664525)+1013904223)>>>0;
      return a[n%a.length];
    });
    if(seed<4)assert.equal(m.round.result.winner,-1);
    assert.equal(m.round.result.rows.filter(r=>r.raw).length,seed%2?4:2);
  }
});
test('八局电脑赛可胡、轮庄、存取、重开',()=>{
  const m=G.create(1,'gz',2,8);
  let wins=0;
  for(let i=1;i<=8;i++){
    const dealer=m.round.dealer;
    finish(m,s=>G.advice(G.view(s)).action);
    const winner=m.round.result.winner;
    if(winner>=0)wins++;
    if(i<8){G.again(m,i+1);assert.equal(m.round.dealer,winner<0?dealer:winner)}
    assert.deepEqual(G.restore(G.save(m)),m);
  }
  assert.ok(wins>=4);assert.throws(()=>G.again(m,32));
  const fresh=G.create(2);assert.equal(fresh.records.length,0);assert.equal(fresh.round.history.length,0);
  G.play(fresh,G.legal(fresh.round).at(-1));assert.deepEqual(G.restore(G.save(fresh)),fresh);
  for(const bad of ['{',null,'[1,"nc",1,1,[[5,["胡","胡"]]]]','[1,"xx",1,1,[[1,[]]]]','[]'])assert.equal(G.restore(bad),null);
});
