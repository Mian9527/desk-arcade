'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Game=require('../release/mahjong-game.cjs');
const R=require('../release/public/mahjong/rules.js');
const users=[0,1,2,3].map(i=>({name:'玩家'+i,face:i}));
function tiles(w='',d='',b='',red=0){
  const copies=Array(28).fill(0);
  return [w,d,b,'1'.repeat(red)].flatMap((s,i)=>[...s].map(ch=>{
    const t=9*i+Number(ch)-1;
    assert.ok(copies[t]<4,'too many '+R.name(t));
    return 4*t+copies[t]++;
  }));
}
const faces=h=>h.map(R.face);
function table(mode='battle',red=false){
  const g=Game.create(users,{mode,red},0);
  g.phase='play';
  // Fixture seats not involved in a test have only their missing suit.
  for(const [i,p] of g.players.entries()){
    p.lack=2;
    p.hand=tiles('','','1122334455667'+(i===0?'7':''));
  }
  return g;
}
function discard(g,i,t){
  const id=g.players[i].hand.find(id=>R.face(id)===t);
  assert.notEqual(id,undefined);
  Game.act(g,i,{op:'discard',id});
}
test('四川麻将 · 108 与 112 张完整洗牌，庄 14 闲 13，换牌方向保密',()=>{
  for(const red of [true,false]){
    const g=Game.create(users,{red},2),all=g.players.flatMap(p=>p.hand).concat(g.wall);
    assert.deepEqual(all.sort((a,b)=>a-b),Array.from({length:red?112:108},(_,i)=>i));
    assert.deepEqual(g.players.map(p=>p.hand.length),[13,13,14,13]);
    assert.equal(g.wall.length,red?59:55);
    assert.equal(Game.view(g,0).direction,null);
    assert.equal(Game.view(g,0).offer,null);
    assert.equal(Game.view(g,0).players[1].hand,undefined);
  }
  assert.throws(()=>Game.create(users,{red:true},0,Game.shuffle(false)),/不完整/);
  assert.throws(()=>Game.create(users,{},0,Array(108).fill(0)),/不完整/);
});
test('四川麻将 · 必须先换同门三张，禁换红中、重复牌和他人牌',()=>{
  const g=Game.create(users,{red:true},0,Array.from({length:112},(_,i)=>i));
  const p=g.players[0],hand=p.hand.slice(),valid=R.suggestExchange(hand);
  assert.ok(hand.some(id=>id>=108));
  for(const ids of [null,[],valid.slice(0,2),[valid[0],valid[0],valid[1]],
    [valid[0],valid[1],g.players[1].hand[0]],[valid[0],valid[1],hand.at(-1)],
    [hand[0],hand.at(-2),hand[1]]]){
    assert.throws(()=>Game.act(g,0,{op:'exchange',ids}),/三张/);
  }
  assert.equal(R.exchangeOK([108,109,110],[108,109,110]),false);
  assert.equal(R.exchangeOK([0,1,2],[0,1,2]),true);
  assert.throws(()=>Game.act(g,0,{op:'lack',suit:1}),/先换/);
  Game.act(g,0,{op:'exchange',ids:valid});
  assert.deepEqual(g.players[0].hand,hand);
  assert.throws(()=>Game.act(g,0,{op:'exchange',ids:valid}),/无需/);
  assert.ok(!Game.view(g,1).players[0].give);
});
test('四川麻将 · 顺、逆、对家交换，确认前不转移，定缺选完才公开',()=>{
  for(const d of [1,2,3]){
    const g=Game.create(users,{},3,Game.shuffle(),d);
    const original=g.players.map(p=>p.hand.slice()),sets=original.map(R.suggestExchange);
    for(const i of [2,0,3,1])Game.act(g,i,{op:'exchange',ids:sets[i]});
    assert.equal(g.phase,'lack');
    assert.equal(new Set(g.players.flatMap(p=>p.hand)).size,53);
    for(let i=0;i<4;i++){
      assert.deepEqual(g.players[i].received,sets[(i+4-d)%4]);
      assert.ok(sets[i].every(id=>!g.players[i].hand.includes(id)));
    }
    assert.throws(()=>Game.act(g,3,{op:'discard',id:g.players[3].hand[0]}),/先定缺/);
    assert.throws(()=>Game.act(g,0,{op:'lack',suit:3}),/万/);
    Game.act(g,0,{op:'lack',suit:1});
    assert.equal(Game.view(g,2).players[0].lack,null);
    for(const i of [1,2,3])Game.act(g,i,{op:'lack',suit:i%3});
    assert.equal(g.phase,'play');assert.equal(g.turn,3);
    assert.equal(Game.view(g,1).players[0].lack,1);
  }
});
test('四川麻将 · 清缺顺序、缺门不能胡，不能打别人的牌',()=>{
  const g=table(),p=g.players[0];
  p.hand=tiles('123456','123','12355');
  const a=Game.view(g,0).actions;
  assert.equal(a.hu,null);
  assert.deepEqual(a.legal,tiles('','','12355'));
  assert.throws(()=>discard(g,0,0),/缺门/);
  assert.throws(()=>Game.act(g,0,{op:'discard',id:'88'}),/不在/);
  assert.throws(()=>Game.act(g,1,{op:'discard',id:88}),/无需/);
  discard(g,0,18);
  assert.equal(g.turn,1);assert.equal(g.phase,'play');
  assert.equal(g.players[0].river.length,1);
});
test('四川麻将 · 平胡、七对、龙七对、清一色、对对胡、金钩钓和根',()=>{
  const win=(w,d='')=>R.win(tiles(w,d),[],2);
  assert.deepEqual(win('123456','12378955'),{labels:['平胡'],fan:0,points:1});
  assert.equal(win('11223344','556677').points,4);
  assert.ok(win('11112233445566').labels.includes('龙七对'));
  assert.equal(win('11112233445566').points,16);
  assert.ok(win('111222','55577799').labels.includes('对对胡'));
  assert.ok(win('111123','12345677').labels.includes('带根'));
  assert.equal(win('12345678912355').points,4);
  assert.ok(R.win(tiles('11'),[2,3,9,13].map(t=>({kind:'peng',t})),2).labels.includes('金钩钓'));
  assert.equal(win('891234','12378955'),null);
  assert.equal(win('1234','88'),null);
  assert.equal(R.win(tiles('123456','123789','55'),[],2),null);
});
test('四川麻将 · 癞子能补低张、嵌张、刻子、将、七对和多张红中，不能消除实缺门',()=>{
  assert.equal(R.name(27),'红中');
  for(const h of [tiles('89123','12345677','',1),tiles('13123','12345677','',1),
    tiles('44123','12345677','',1),tiles('123456','1234567','',1),
    tiles('123456','123456','',2),tiles('123','1234567','',4)])assert.ok(R.win(h,[],2));
  assert.ok(R.win(tiles('112233','4455667','',1),[],2).labels.includes('七对'));
  assert.ok(R.win(tiles('111222','5557799','',1),[],2).labels.includes('对对胡'));
  assert.equal(R.win(tiles('123456','123456','1',1),[],2),null);
  assert.equal(R.win(tiles('147','147','147',4),[],2),null);
  assert.equal(R.win(tiles('14789','13456789','',1),[],2),null);
  const h=tiles('123456','1234567');
  assert.ok(R.waits(h,[],2,true).some(x=>x.t===27));
  assert.ok(!R.waits(h,[],2,false).some(x=>x.t===27));
});
test('四川麻将 · 红中不能用于碰、杠，打出不能接，四红也不能暗杠',()=>{
  const g=table('flow',true);
  g.players[0].hand=tiles('123456','1234','',4);
  assert.deepEqual(Game.view(g,0).actions.kongs,[]);
  g.players[1].hand=tiles('123456','1234567');
  discard(g,0,27);
  assert.equal(g.phase,'play');assert.equal(g.turn,1);
  assert.equal(g.log.length,0);
});


test('四川麻将 · 一炮双响优先于碰，胡牌后血战跳过已胡者，剩三家胡即结算',()=>{
  const g=table();
  g.players[0].hand=tiles('345678','12345677');
  g.players[2].hand=tiles('12456789','33377');
  g.players[3].hand=tiles('12456789','45688');
  // The first and second waits are both 3万, over an attempted pung.
  g.players[1].hand=tiles('334678','1234569');
  discard(g,0,2);
  assert.equal(g.phase,'react');
  assert.ok(Game.view(g,1).actions.peng);
  Game.act(g,1,{op:'peng'});
  Game.act(g,3,{op:'hu'});
  assert.equal(g.phase,'react');
  assert.equal(g.log.length,0);
  Game.act(g,2,{op:'hu'});
  assert.deepEqual(g.players.map(p=>p.hu),[0,0,1,1]);
  assert.equal(g.turn,0);assert.equal(g.players[1].melds.length,0);
  assert.equal(g.players[0].delta,-2);
  g.players[0].hand=tiles('123456','12378955');
  g.players[0].drawn=g.players[0].hand.at(-1);
  Game.act(g,0,{op:'hu'});
  assert.equal(g.reason,'三家已胡');assert.equal(g.phase,'end');
  assert.deepEqual(g.log.at(-1).from,[1]);
  assert.equal(g.players[0].total,0);
});
test('四川麻将 · 血流重复接炮、自摸，保留听口且不能更换手牌',()=>{
  const g=table('flow');
  const p=g.players[0],before=tiles('123456','1237895');
  p.hand=tiles('123456','12378955');p.drawn=p.hand.at(-1);
  Game.act(g,0,{op:'hu'});
  assert.deepEqual(p.hand,before);assert.equal(p.hu,1);
  assert.equal(p.delta,6);
  g.players[1].hand=tiles('123456','12378955');
  discard(g,1,13);
  Game.act(g,0,{op:'hu'});
  assert.deepEqual(p.hand,before);assert.equal(p.hu,2);
  g.turn=0;p.drawn=32;p.hand.push(p.drawn);
  assert.deepEqual(Game.view(g,0).actions.legal,[32]);
  assert.throws(()=>discard(g,0,1),/刚摸/);
  discard(g,0,8);assert.deepEqual(p.hand,before);
});
test('四川麻将 · 过胡后未摸牌前不能再次接同分的炮',()=>{
  const g=table();
  g.players[0].hand=tiles('124789','12456789');
  g.players[1].hand=tiles('111234','77788912');
  g.players[2].hand=tiles('123456','1237895');
  discard(g,0,13);Game.act(g,2,{op:'pass'});
  assert.equal(g.turn,1);
  g.players[1].hand=tiles('123456','12378955');
  discard(g,1,13);assert.equal(g.turn,2);assert.equal(g.phase,'play');
  assert.equal(g.players[2].passed,0);
});
test('四川麻将 · 暗杠补牌，非本人不能看到牌面，杠上花加番',()=>{
  const g=table(),p=g.players[0];
  p.hand=tiles('1111234','1237895');g.wall[0]=53;
  assert.throws(()=>Game.act(g,0,{op:'kong',tile:1}),/不能杠/);
  Game.act(g,0,{op:'kong',tile:0});
  assert.deepEqual(g.players.map(p=>p.delta),[6,-2,-2,-2]);
  assert.equal(p.hand.length,11);assert.equal(p.drawn,53);
  assert.equal(Game.view(g,0).players[0].melds[0].t,0);
  assert.deepEqual(Game.view(g,1).players[0].melds,[{kind:'hidden'}]);
  assert.equal(Game.view(g,1).log[0].t,undefined);
  assert.ok(Game.view(g,0).actions.hu.labels.includes('杠上花'));
  Game.act(g,0,{op:'hu'});assert.equal(g.log.at(-1).points,8);
});
test('四川麻将 · 补杠被抢时保留原碰，未收杠分，放过才补杠',()=>{
  for(const rob of [true,false]){
    const g=table(),p=g.players[0];
    p.hand=tiles('34567','123456');
    p.melds=[{kind:'peng',ids:[9,10,11],t:2,from:2}];
    p.drawn=8;
    g.players[1].hand=tiles('12456789','33377');
    Game.act(g,0,{op:'kong',tile:2});
    assert.equal(g.offer.rob,true);
    assert.ok(Game.view(g,1).actions.hu.labels.includes('抢杠胡'));
    assert.equal(g.log.length,0);
    Game.act(g,1,{op:rob?'hu':'pass'});
    assert.equal(p.melds[0].kind,rob?'peng':'added');
    assert.equal(g.log.length,1);assert.equal(g.log[0].kind,rob?'抢杠胡':'补杠');
    assert.equal(p.delta,rob?-2:3);
    assert.equal(p.river.length,rob?1:0);
  }
});
test('四川麻将 · 碰与直杠移走牌河里的牌，直杠仅出牌者付分',()=>{
  for(const op of ['peng','kong']){
    const g=table(),p=g.players[1];
    g.players[0].hand=tiles('345678','12378955');p.hand=tiles('33345678','11234');
    discard(g,0,2);Game.act(g,1,{op});
    assert.equal(g.players[0].river.length,0);assert.equal(g.turn,1);
    assert.equal(p.melds[0].ids.length,op==='kong'?4:3);
    assert.equal(g.players[0].delta,op==='kong'?-2:0);
    assert.equal(p.hand.length,11);
    if(op==='peng')assert.equal(Game.view(g,1).actions.hu,null);
  }
});
test('四川麻将 · 荒牌退税、查花猪、查大叫账目守恒',()=>{
  const g=table();
  const [a,b,c,d]=g.players;
  a.hand=tiles('1111247','1472589');
  b.hand=tiles('123456','1237895');
  c.hand=tiles('12478','1345689','1');
  d.hand=tiles('147258','1472589');
  g.wall=[35];
  Game.act(g,0,{op:'kong',tile:0});
  discard(g,0,8);
  assert.equal(g.phase,'end');
  assert.deepEqual(g.roundEnd.map(x=>x.state),['未听','听牌','花猪','未听']);
  assert.equal(g.log.filter(x=>x.kind==='退税').length,3);
  assert.equal(g.log.filter(x=>x.kind==='查花猪').length,3);
  assert.equal(g.log.filter(x=>x.kind==='查大叫').length,1);
  assert.equal(c.delta,-48);
  assert.equal(g.players.reduce((s,p)=>s+p.delta,0),0);
});
