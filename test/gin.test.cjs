'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../release/public/gin/engine.js');
const deck=Array.from({length:52},(_,i)=>i);
const ordered=(...front)=>front.concat(deck.filter(c=>!front.includes(c)));
const copy=x=>JSON.parse(JSON.stringify(x));
function rng(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function intact(s) {
  assert.deepEqual([...s.stock,...s.pile,...s.hands.flat()].sort((a,b)=>a-b),deck);
  assert.equal(s.hands[s.turn].length,s.phase==='discard'?11:10);
  assert.equal(s.hands[1-s.turn].length,10);
}
const roundTrip=s=>assert.deepEqual(G.restore(copy(G.pack(s)),s.mode),s);
test('52 张唯一，A 低，花牌计 10，顺子不能跨 K 或花色',()=>{
  const s=G.start();
  intact(s);
  assert.equal(G.points([0,9,10,11,12]),41);
  assert.equal(G.best([0,1,2]).cost,0);
  assert.equal(G.best([10,11,12]).cost,0);
  assert.equal(G.best([0,11,12]).cost,21);
  assert.equal(G.best([11,12,13]).cost,21);
  assert.equal(G.best([0,1,15]).cost,6);
  assert.equal(G.best([2,15,28,41]).cost,0);
  assert.equal(G.best([2,15]).cost,6);
});
test('全局最优允许拆四张和截短长顺，等价分组可以切换',()=>{
  const x=G.best([3,4,5,6,19,32,45]);
  assert.equal(x.cost,0);
  assert.equal(G.best([3,4,5,6,19,32]).cost,0);
  assert.equal(G.best([3,4,5,18,31]).cost,9);
  const both=G.layouts([0,1,2,13,14,15,26,27,28,48]);
  assert.equal(both.length,2);
  assert.ok(both.every(l=>l.cost===10));
  assert.notDeepEqual(both[0].melds,both[1].melds);
});
test('独立子集枚举核对 10 / 11 张最小死牌',()=>{
  function oracle(h) {
    const n=1<<h.length, groups=[];
    for(let i=1;i<n;i++) {
      const a=h.filter((_,j)=>i&(1<<j)).sort((a,b)=>a-b);
      if(a.length>=3 && (a.every(c=>c%13===a[0]%13) ||
        a.every((c,j)=>c===a[0]+j && Math.floor(c/13)===Math.floor(a[0]/13))))
        groups.push([i,G.points(a)]);
    }
    const dp=new Uint8Array(n);
    for(let m=0;m<n;m++) for(const [bits,p] of groups)
      if(!(bits&m)) dp[m|bits]=Math.max(dp[m|bits],dp[m]+p);
    return G.points(h)-Math.max(...dp);
  }
  const random=rng(234);
  for(let i=0;i<18;i++) {
    const h=G.shuffle(random).slice(0,10+i%2);
    assert.equal(G.best(h).cost,oracle(h));
  }
});
test('连贴两端，补第四张，必要时拆自己的同点组',()=>{
  const x=G.defend([1,2,6,7,48,12],[[3,4,5],[9,22,35]]);
  assert.equal(x.cost,10);
  assert.deepEqual(x.dead,[12]);
  assert.deepEqual(x.off.map(a=>a.c),[2,1,6,7,48]);
  const y=G.defend([6,19,32,7,20],[[3,4,5],[16,17,18],[29,30,31]]);
  assert.equal(y.cost,0);
  assert.equal(y.off.length,5);
  assert.equal(G.defend([13],[[10,11,12]]).cost,1);
});
const near=[0,1,2,13,14,15,26,27,28], rival=[4,5,6,17,18,19,30,31,32];
test('敲牌 10 点有效，追平反敲奖 25，贴完反超另计差值',()=>{
  let r=G.settle([[...near,48],[...rival,49]],0);
  assert.equal(r.kind,'cut');assert.equal(r.winner,1);assert.equal(r.score,25);
  r=G.settle([[...near,48],[...rival,39]],0);
  assert.equal(r.score,34);
  r=G.settle([[...near,42],[...rival,49]],0);
  assert.equal(r.kind,'knock');assert.equal(r.score,6);assert.equal(r.winner,0);
  r=G.settle([[...near,48],[...rival,3]],0);
  assert.equal(r.kind,'cut');assert.equal(r.score,35);
  assert.throws(()=>G.settle([[...near.slice(0,-1),47,50],[...rival,39]],0));
});
test('全配禁止贴牌，即使对手也全配仍得 25',()=>{
  const gin=[0,1,2,3,13,14,15,26,27,28];
  const x=G.settle([gin,[4,7,9,11,16,21,30,33,45,46]],0);
  assert.equal(x.kind,'gin');assert.equal(x.score,25+x.sides[1].cost);
  assert.deepEqual(x.sides[1].off,[]);
  assert.ok(x.sides[1].dead.includes(4));
  assert.equal(G.settle([gin,gin.map(c=>c+6)],0).score,25);
  assert.equal(G.settle([[...near,39],[...rival,49]],0).kind,'gin');
});
test('同点数最优解能改变对方贴牌，敲牌选择随存档恢复',()=>{
  for(const choice of [0,1]) {
    const s=G.start('quick',ordered(...near,48,...rival,39));
    G.play(s,'pass');G.play(s,'pass');G.play(s,'stock');
    G.play(s,'knock',s.drawn,choice);
    assert.equal(s.result.sides[1].off.length,choice);
    assert.equal(s.result.score,34+choice);
    roundTrip(s);
  }
});
test('首张明牌邀请顺序，不能原样弃回，拒绝非法操作后状态不变',()=>{
  const s=G.start('quick',deck);
  assert.throws(()=>G.play(s,'stock'));
  G.play(s,'pass');assert.equal(s.turn,1);
  G.play(s,'take');assert.equal(s.blocked,20);
  const before=copy(s);
  assert.throws(()=>G.play(s,'drop',20));
  assert.throws(()=>G.play(s,'knock',20));
  assert.throws(()=>G.play(s,'drop',0));
  assert.deepEqual(s,before);
  roundTrip(s);
  G.play(s,'drop',10);
  assert.equal(s.turn,0);
  assert.deepEqual(s.pile,[10]);intact(s);roundTrip(s);
});
test('双方让过强制暗摸，暗牌可原样弃回，余 2 张流局',()=>{
  const s=G.start('match',deck);
  G.play(s,'pass');G.play(s,'pass');assert.equal(s.turn,0);
  assert.deepEqual(G.allowed(s),['stock']);
  while(!s.result) {
    G.play(s,'stock'); G.play(s,'drop',s.drawn);intact(s);
  }
  assert.equal(s.stock.length,2);
  assert.equal(s.result.kind,'draw');
  assert.deepEqual(s.scores,[0,0]);
  assert.equal(G.next(s).first,1);
  roundTrip(s);
});
test('仅拿明牌的循环也有上限，最后一次摸暗牌可以敲牌获胜',()=>{
  let s=G.start('quick',deck);
  while(!s.result) { G.play(s,'take');G.play(s,'drop',s.hands[s.turn][0]); }
  assert.equal(s.turns,100);assert.equal(s.result.kind,'draw');roundTrip(s);
  s=G.start('quick',deck);
  G.play(s,'pass');G.play(s,'pass');
  while(s.stock.length>3){G.play(s,'stock');G.play(s,'drop',s.drawn);}
  G.play(s,'stock');G.play(s,'knock',s.drawn);
  assert.equal(s.stock.length,2);assert.equal(s.result.kind,'gin');
  assert.equal(G.over(s),true);assert.throws(()=>G.play(s,'pass'));roundTrip(s);
});
test('电脑无私牌信息，同一公开局面调换对手暗牌和牌堆不会改变决策',()=>{
  const a=G.start('quick',deck), b=G.start('quick',ordered(51,1,2,3,4,5,6,7,8,9,...deck.slice(10,21),49,50,0));
  for(const s of [a,b]) {
    G.play(s,'pass');G.play(s,'pass');G.play(s,'stock');G.play(s,'drop',1);
  }
  assert.notDeepEqual(a.hands[0],b.hands[0]);
  assert.notDeepEqual(a.stock,b.stock);
  const x=G.view(a),y=G.view(b);
  assert.equal(x.moves[2].c,null);
  assert.deepEqual(x,y);assert.deepEqual(G.decide(x),G.decide(y));
});
test('损坏存档、跨模式、伪造摸牌、比分越界均拒绝，重开清空旧进度',()=>{
  const a=G.start('match',deck);
  G.play(a,'take');G.play(a,'drop',4);
  const p=G.pack(a);
  for(const patch of [{deck:null},{deck:undefined},{deck:deck.map(()=>0)},{version:0},
    {history:[{kind:'cut',winner:0,score:37}]},{moves:[['take',19,0]]},
    {moves:[['stock',51,0]]},{moves:[['take',20,0],['drop',20,0]]}])
    assert.throws(()=>G.restore({...p,...patch},'match'));
  assert.throws(()=>G.restore(p,'quick'));
  assert.throws(()=>G.restore(null,'quick'));
  const fresh=G.start('match',deck);
  assert.equal(fresh.moves.length,0);assert.deepEqual(fresh.scores,[0,0]);
  assert.deepEqual(fresh.hands[0],deck.slice(0,10));
  roundTrip(a);roundTrip(fresh);
});
test('固定种子完整百分赛，逐手轮换，跨回合续存，满百封盘',()=>{
  const random=rng(20261219);
  let s=G.start('match',G.shuffle(random)), n=0;
  while(true) {
    assert.equal(s.turn,n%2);
    while(!s.result) {
      G.play(s,...G.decide(G.view(s)));intact(s);
      if(s.moves.length===4) roundTrip(s);
    }
    n++; roundTrip(s);
    assert.ok(n<=30);
    if(G.over(s)) break;
    const old=s.scores.slice();
    s=G.next(s,G.shuffle(random));assert.deepEqual(s.scores,old);
  }
  assert.ok(Math.max(...s.scores)>=100);assert.throws(()=>G.next(s));
  assert.equal(s.history.length,n-1);
  const practice=G.start('quick',s.deck,[],s.first);
  assert.equal(practice.first,s.first);roundTrip(practice);
});
test('存档分槽，解析失败、拒读及拒写不破坏当前手牌和另一槽',()=>{
  const data=new Map(), errors=[];
  const disk={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const onError=(reason,key)=>errors.push([reason,key]);
  const db=G.records(()=>disk,onError);
  const match=G.start('match',deck);
  db.save('match',G.pack(match));
  db.save('mute',true);
  assert.equal(db.load('mute'),true);
  data.set('gin.quick','{broken');
  assert.equal(db.load('quick'),null);
  disk.setItem=()=>{throw new Error('quota');};
  G.play(match,'take');
  assert.equal(db.save('match',G.pack(match)),false);
  assert.equal(match.phase,'discard');
  assert.deepEqual(db.load('match'),G.start('match',deck));
  const denied=G.records(()=>{throw new Error('denied');},onError);
  assert.equal(denied.load('match'),null);
  assert.deepEqual(errors,[['corrupt','quick'],['write','match'],['read','match']]);
  assert.deepEqual([...data.keys()],['gin.match','gin.mute','gin.quick']);
});
