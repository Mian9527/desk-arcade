'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../release/public/rainbow/engine.js');
const storage=require('../release/public/rainbow/store.js');

// 牌表：每色 18 张数字（1–9 各两张）+ 6 张行动牌（回旋/截停/追二各两张），随后 4 张虹牌、4 张虹雨。
const num=(color,n)=>color*24+(n-1)*2;
const act=(color,kind)=>color*24+18+(kind-1)*2;
const WILD=96,RAIN=100;

function fixture(hands,card,stock=[]) {
  return Object.assign(R.start({n:hands.length,seed:10}),{
    hands,stock,pile:[card],color:R.suit(card),log:[{type:'open',card}]
  });
}
function fullDeck(s) {
  const cards=s.hands.flat().concat(s.stock,s.pile);
  assert.equal(cards.length,R.N);
  assert.equal(new Set(cards).size,R.N);
  assert.ok(cards.every(c=>Number.isInteger(c)&&c>=0&&c<R.N));
}
function move(s) {
  if (s.result) return R.next(s);
  let ok;
  if (s.turn) ok=R.step(s);
  else if (s.drawn!==null) ok=R.play(s,s.drawn,R.suit(s.drawn)<4?R.suit(s.drawn):0);
  else {
    const choice=R.choose(s);
    ok=choice ? R.play(s,choice.card,choice.color) : R.draw(s);
  }
  if (ok&&s.alert===0) R.shout(s);
  return ok;
}

test('牌表共 104 张：四色各 18 张数字与 6 张行动牌，虹牌与虹雨各 4 张',()=>{
  assert.equal(R.N,104);
  const count={};
  for (let c=0;c<R.N;c++) {
    assert.ok(Number.isInteger(R.suit(c))&&R.suit(c)>=0&&R.suit(c)<=4);
    assert.ok(R.kind(c)>=0&&R.kind(c)<=5);
    assert.equal(R.wild(c),R.kind(c)>=4);
    const key=R.kind(c)+'/'+R.suit(c);
    count[key]=(count[key]||0)+1;
  }
  for (let color=0;color<4;color++) {
    assert.equal(count['0/'+color],18,color);
    for (const kind of [1,2,3]) assert.equal(count[kind+'/'+color],2,color+'/'+kind);
  }
  assert.equal(count['4/4'],4);
  assert.equal(count['5/4'],4);
  for (let color=0;color<4;color++) for (let n=1;n<=9;n++) {
    assert.equal(R.num(num(color,n)),n);
    assert.equal(R.suit(num(color,n)),color);
  }
  assert.equal(R.value(num(0,7)),7);
  assert.equal(R.value(act(1,2)),20);
  assert.equal(R.value(WILD),50);
  assert.equal(R.value(RAIN),50);
  assert.equal(R.total([num(0,7),act(1,2),WILD]),77);
});

test('每人发 7 张，底牌必为数字牌，种子可复现',()=>{
  for (const n of [2,3,4]) {
    for (const seed of [0,1,9,27,55,0xffffffff]) {
      const s=R.start({n,seed});
      fullDeck(s);
      assert.deepEqual(s,R.start({n,seed}));
      assert.equal(s.turn,0);
      assert.equal(s.dir,1);
      assert.equal(s.drawn,null);
      assert.equal(s.alert,null);
      assert.ok(s.hands.every(h=>h.length===R.DEAL));
      assert.equal(R.kind(R.top(s)),0);
      assert.equal(s.color,R.suit(R.top(s)));
    }
  }
  for (const opts of [{n:1},{n:5},{style:1.1},{seed:-1},{goal:1}])
    assert.throws(()=>R.start(opts),RangeError);
});

test('跟色、跟数字或跟行动牌；不能偷摸、代打、越权出牌',()=>{
  const s=fixture([[num(0,3),num(1,3),act(2,2)],[num(0,9)]],num(3,3));
  assert.deepEqual(R.legal(s),[num(0,3),num(1,3)]);
  const before=structuredClone(s);
  assert.equal(R.draw(s),false);
  assert.equal(R.step(s),false);
  assert.equal(R.keep(s),false);
  assert.equal(R.shout(s),false);
  assert.equal(R.next(s),false);
  for (const c of [act(2,2),num(0,9),-1,R.N,undefined]) assert.equal(R.play(s,c),false);
  assert.deepEqual(s,before);
  assert.ok(R.play(s,num(1,3)));
  assert.equal(s.turn,1);
  assert.equal(s.color,1);
  assert.equal(R.top(s),num(1,3));
  const same=fixture([[act(1,2)],[num(0,1)]],act(3,2));
  assert.deepEqual(R.legal(same),[act(1,2)]);
});

test('回旋改向、两人时等于截停；截停跳过下家，追二让下家摸两张',()=>{
  const s=fixture([[act(0,1),act(0,2),act(0,3)],[num(1,1),num(1,2)],[act(0,3),num(2,1)]],
    num(0,5),[num(3,1),num(3,2),num(3,3),num(3,4)]);
  assert.ok(R.play(s,act(0,1)));
  assert.equal(s.dir,-1);
  assert.equal(s.turn,2);
  assert.ok(R.play(s,act(0,3)));
  assert.equal(s.hands[1].length,4);
  assert.equal(s.turn,0);
  assert.ok(R.play(s,act(0,2)));
  assert.equal(s.turn,1);
  const two=fixture([[act(0,1),num(0,4)],[num(1,1)]],num(0,5));
  assert.ok(R.play(two,act(0,1)));
  assert.equal(two.turn,0);
  assert.equal(two.dir,-1);
});

test('虹牌任选颜色；虹雨只有在手里没有当前颜色的牌时才能出',()=>{
  const s=fixture([[WILD,RAIN,num(0,4)],[num(0,1),num(1,1),num(2,1),num(3,1)]],num(0,6));
  assert.deepEqual(R.legal(s),[WILD,num(0,4)]);
  for (const color of [undefined,-1,4,1.5,'1',null]) assert.equal(R.play(s,WILD,color),false);
  assert.ok(R.play(s,WILD,2));
  assert.equal(s.color,2);
  assert.deepEqual(R.legal(s),[num(2,1)]);
  assert.ok(R.play(s,num(2,1)));
  assert.equal(s.color,2);
  assert.equal(s.turn,0);
  assert.deepEqual(R.legal(s),[RAIN]);
  const t=fixture([[RAIN,num(1,9)],[num(0,1),num(1,2),num(2,3),num(3,4)]],num(0,6),
    [num(3,5),num(3,6),num(3,7),num(3,8),num(3,9)]);
  assert.deepEqual(R.legal(t),[RAIN]);
  assert.ok(R.play(t,RAIN,3));
  assert.equal(t.color,3);
  assert.equal(t.hands[1].length,8);
  assert.equal(t.turn,0);
  const blocked=fixture([[RAIN,num(0,4)],[num(1,1)]],num(0,6));
  assert.deepEqual(R.legal(blocked),[num(0,4)]);
  assert.equal(R.play(blocked,RAIN,0),false);
});

test('只剩一张必须喊彩，否则别人行动时罚摸两张；自己接着行动不受罚',()=>{
  const s=fixture([[num(0,1),num(0,2)],[num(1,1),num(1,2)]],num(0,5),[num(3,1),num(3,2),num(3,3)]);
  assert.ok(R.play(s,num(0,1)));
  assert.equal(s.alert,0);
  assert.equal(s.hands[0].length,1);
  assert.ok(R.shout(s));
  assert.equal(s.alert,null);
  assert.equal(R.shout(s),false);
  assert.ok(R.play(s,num(1,1)));
  assert.equal(s.hands[0].length,1);
  assert.equal(s.alert,1);
  const late=fixture([[num(0,1),num(0,2)],[num(1,1),num(1,2)]],num(0,5),[num(3,1),num(3,2),num(3,3)]);
  assert.ok(R.play(late,num(0,1)));
  assert.equal(late.alert,0);
  assert.ok(R.play(late,num(1,1)));
  assert.equal(late.hands[0].length,3);
  assert.ok(late.log.some(e=>e.type==='penalty'&&e.seat===0));
  assert.equal(late.alert,1);
  const self=fixture([[act(0,1),num(0,2)],[num(1,1)]],num(0,5),[num(3,1),num(3,2)]);
  assert.ok(R.play(self,act(0,1)));
  assert.equal(self.alert,0);
  assert.equal(self.turn,0);
  assert.ok(R.play(self,num(0,2)));
  assert.equal(self.hands[0].length,0);
  assert.ok(!self.log.some(e=>e.type==='penalty'));
  assert.deepEqual(self.result.winners,[0]);
});

test('无牌可出才摸一张，摸到能出的可以出也可以留下',()=>{
  const s=fixture([[num(1,1)],[num(2,1)]],num(0,5),[num(3,2),num(0,9)]);
  assert.equal(R.legal(s).length,0);
  assert.ok(R.draw(s));
  assert.equal(s.turn,0);
  assert.equal(s.drawn,num(0,9));
  assert.deepEqual(R.legal(s),[num(0,9)]);
  assert.equal(R.draw(s),false);
  assert.ok(R.keep(s));
  assert.equal(s.drawn,null);
  assert.equal(s.turn,1);
  const t=fixture([[num(1,1)],[num(2,1)]],num(0,5),[num(3,2)]);
  assert.ok(R.draw(t));
  assert.equal(t.turn,1);
  assert.equal(t.drawn,null);
});

test('牌堆用完重洗，保留顶牌与当前颜色',()=>{
  const s=fixture([[num(1,1)],[num(2,1)]],num(0,5));
  s.color=2;
  s.pile=[num(3,4),WILD];
  assert.ok(R.draw(s));
  assert.equal(s.recycle,1);
  assert.deepEqual(s.pile,[WILD]);
  assert.equal(s.color,2);
  assert.equal(s.log.at(-2).type,'shuffle');
  assert.equal(s.stock.length,0);
  assert.deepEqual(s.hands[0],[num(1,1),num(3,4)]);
});

test('无牌可摸时过牌，全员受阻按余分差额计分，平手不加分',()=>{
  const s=fixture([[num(1,1)],[num(1,2)]],num(0,5));
  assert.ok(R.draw(s));
  assert.equal(s.result,null);
  assert.ok(R.draw(s));
  assert.ok(s.result.blocked);
  assert.deepEqual(s.result.left,[1,2]);
  assert.equal(s.result.bonus,1);
  assert.deepEqual(s.scores,[1,0]);
  const tie=fixture([[num(1,1)],[num(1,1)]],num(0,5));
  assert.ok(R.draw(tie));
  assert.ok(R.draw(tie));
  assert.ok(tie.result.blocked);
  assert.equal(tie.result.bonus,0);
  assert.equal(tie.result.winners.length,2);
  assert.deepEqual(tie.scores,[0,0]);
});

test('一手快局出完即胜，百积分赛累计到 100 封盘',()=>{
  const s=fixture([[num(0,1)],[num(1,1),num(2,9)]],num(0,5));
  assert.ok(R.play(s,num(0,1)));
  assert.deepEqual(s.result.left,[0,10]);
  assert.deepEqual(s.scores,[10,0]);
  assert.ok(s.result.final);
  for (const f of [R.next,R.step,R.draw,R.keep,R.shout,x=>R.play(x,0)]) assert.equal(f(s),false);
  const t=fixture([[num(0,1)],[num(1,1),num(2,9),WILD],[num(3,2)]],num(0,5));
  t.goal=100;
  t.scores=[90,0,0];
  assert.ok(R.play(t,num(0,1)));
  assert.deepEqual(t.result.left,[0,60,2]);
  assert.deepEqual(t.scores,[152,0,0]);
  assert.ok(t.result.final);
  const u=fixture([[num(0,1)],[num(1,1),num(2,9)]],num(0,5));
  u.goal=100;
  assert.ok(R.play(u,num(0,1)));
  assert.equal(u.result.final,false);
  assert.ok(R.next(u));
  assert.equal(u.round,2);
  assert.equal(u.turn,1);
  fullDeck(u);
  assert.deepEqual(u.scores,[10,0]);
});

test('三种对手风格有实际差异，且不依赖暗牌',()=>{
  const s=fixture([[num(0,2),num(0,3)],[num(0,7),num(0,9),act(2,1),WILD],[num(2,1),num(3,1)]],act(0,1));
  s.turn=1;
  s.log.push({type:'draw',seat:2,color:0,can:false,card:null});
  assert.equal(R.legal(s).length,4);
  const picks=[0,1,2].map(k=>R.choose(s,k));
  assert.ok(picks.every(p=>p&&R.legal(s).includes(p.card)));
  assert.ok(picks.every(p=>R.wild(p.card)?p.color>=0&&p.color<=3:p.color===R.suit(p.card)));
  assert.ok(new Set(picks.map(p=>p.card+'/'+p.color)).size>1);
  const t=fixture([[num(1,1)],[num(0,1)]],num(0,5));
  assert.equal(R.choose(t),null);
  const quiet=fixture([[num(0,2),num(0,3)],[num(0,7),num(0,9),act(2,1),WILD],[num(2,1),num(3,1)]],act(0,1));
  quiet.turn=1;
  quiet.log.push({type:'draw',seat:2,color:0,can:false,card:null});
  assert.deepEqual([0,1,2].map(k=>R.choose(quiet,k)),picks);
  // 风格 0 抢分：优先甩掉高分行动牌；风格 1 连牌：优先留同色长链。
  assert.equal(picks[0].card,act(2,1));
  assert.equal(picks[1].card,num(0,9));
});

test('坏档与违法牌谱被拒绝，同种子重开清空进度',()=>{
  const s=R.start({seed:0,goal:100});
  const init=structuredClone(s);
  for (const raw of [null,'','{}','[','[2,3,0,0,0,[]]','[1,3,0,100,0,[-1]]',
    '[1,3,0,100,0,[999]]','[1,3,0,100,0,[null]]','[1,2,3,0,1,[]]','[1,2,0,0,-1,[]]',
    '[1,3,0,100,0,[104]]','[1,3,0,100,0,[-5]]'])
    assert.equal(R.restore(raw),null);
  assert.ok(R.play(s,R.legal(s)[0],0));
  assert.deepEqual(R.restore(R.encode(s)),s);
  while (!s.result) assert.ok(move(s));
  assert.deepEqual(R.start({seed:0,goal:100}),init);
  const other=R.start({seed:2,goal:100});
  assert.notDeepEqual(other.hands,init.hands);
  assert.deepEqual(other.scores,[0,0,0]);
});

test('实战模拟：各人数、两种赛制可胜可负，中途恢复一致',()=>{
  const outcomes=new Set();
  for (const n of [2,3,4]) for (const goal of [0,100]) for (const seed of [0,1,2,3,4,5,17]) {
    const s=R.start({n,goal,seed,style:seed%3});
    while (!s.result?.final) {
      assert.ok(s.moves.length<4000,'未在合理步数内结束');
      assert.ok(move(s));
      fullDeck(s);
      if (s.moves.length===9 || (s.result&&s.round===1)) assert.deepEqual(R.restore(R.encode(s)),s);
    }
    assert.deepEqual(R.restore(R.encode(s)),s);
    assert.ok(s.result.winners.length===1);
    assert.ok(s.scores[s.result.winners[0]]>=goal);
    outcomes.add(s.result.winners[0]===0);
    if (!goal) assert.equal(s.round,1);
  }
  assert.equal(outcomes.size,2);
});

test('两种存档彼此隔离，损坏、错槽、拒读及拒写均可恢复游玩',()=>{
  const data=new Map(),warnings=[];
  const warn=t=>warnings.push(t);
  const driver={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const open=()=>storage(R,()=>driver,warn);
  const quick=R.start({seed:3}),series=R.start({seed:0,goal:100});
  const a=open();
  a.save(quick);
  assert.ok(R.play(series,R.legal(series)[0],0));
  a.save(series);
  a.write('sound','0');
  const b=open();
  assert.deepEqual(b.get(0),quick);
  assert.deepEqual(b.get(100),series);
  assert.equal(b.read('last'),'100');
  assert.equal(b.read('sound'),'0');
  assert.ok([...data.keys()].every(k=>k.startsWith('rainbow.')));
  assert.equal(warnings.length,0);
  data.set('rainbow.quick','{');
  assert.ok(!open().has(0));
  data.set('rainbow.quick',R.encode(series));
  const c=open();
  assert.ok(!c.has(0));
  assert.deepEqual(c.get(100),series);
  assert.equal(warnings.length,2);
  driver.setItem=()=>{ throw new Error('quota'); };
  c.save(quick);
  assert.ok(warnings.at(-1).includes('保存失败'));
  assert.equal(c.get(0),quick);
  const d=storage(R,()=>{ throw new Error('denied'); },warn);
  assert.ok(warnings.at(-1).includes('无法读取'));
  d.save(series);
  assert.equal(d.get(100),series);
});

test('末张追二和虹雨按当前方向先罚摸再计分，可直接达到百积分',()=>{
  for(const [card,n] of [[act(0,3),2],[RAIN,4]]){
    const extra=[num(2,3),num(2,4),num(2,5),num(2,6)].slice(0,n);
    const s=fixture([[card],[num(1,1)],[num(3,2)]],num(0,7),extra.slice());
    s.dir=-1;s.goal=100;s.scores[0]=90;
    assert.ok(R.play(s,card,2));
    assert.deepEqual(s.hands.map(h=>h.length),[0,1,n+1]);
    assert.equal(s.result.bonus,3+R.total(extra));
    assert.equal(s.scores[0],90+s.result.bonus);
    assert.equal(s.result.final,true);
    assert.equal(s.log.at(-1).taken,n);
  }
});

test('末张行动牌触发弃牌重洗，保留桌面牌并只算真实摸牌',()=>{
  const s=fixture([[RAIN],[num(2,1)]],num(0,6));
  assert.ok(R.play(s,RAIN,1));
  assert.equal(R.top(s),RAIN);
  assert.equal(s.result.bonus,7);
  assert.equal(s.log.findLast(e=>e.type==='play').taken,1);
});

test('旧档跨轮回放保留原来计分，再存后仍能复现',()=>{
  // Captured from the prior engine after its first round ended on a rainbow attack.
  const old=R.restore('[1,3,0,100,36,[16,19,513,78,93,82,86,81,83,73,84,76,-1,85,307,205,-1,1,6,-3,17,-1,40,207,-2]]');
  assert.deepEqual(old.scores,[0,0,63]);
  assert.deepEqual(old.hands[0],[32,34,67,78,79,92,103]);
  assert.ok(move(old));
  assert.deepEqual(R.restore(R.encode(old)),old);
});

test('两人连续行动后自己摸牌，手牌回到两张时撤销喊彩提醒',()=>{
  const s=fixture([[act(0,2),num(1,1)],[num(3,8)]],num(0,5),[num(2,2)]);
  assert.ok(R.play(s,act(0,2)));
  assert.equal(s.alert,0);
  assert.ok(R.draw(s));
  assert.equal(s.alert,null);
  assert.equal(R.shout(s),false);
});
