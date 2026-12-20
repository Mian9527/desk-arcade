'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const W = require('../release/public/whist/engine.js');

function tick(g) {
  const card = W.turn(g) === 0 ? W.choose(W.view(g)).card : undefined;
  assert.equal(W.act(g,card),true);
}
function checkDeck(g) {
  const cards = [...g.hands.flat(), ...g.table, ...g.history.flatMap(t=>t.cards)];
  assert.deepEqual(cards.sort((a,b)=>a-b),Array.from({length:52},(_,i)=>i));
  assert.equal(g.tricks[0]+g.tricks[1],g.history.length);
}

test('发全 52 张，庄家持最后一张亮将，南先出，不接受越权出牌',()=>{
  const g = W.start('long',0);
  assert.equal(W.turn(g),0);
  assert.equal(g.dealer,3);
  assert.deepEqual(g.hands.map(h=>h.length),[13,13,13,13]);
  assert.ok(g.hands[3].includes(g.face));
  assert.equal(W.suit(g.face),g.trump);
  const old = structuredClone(g);
  for (const c of [null,-1,52,g.hands[1][0],undefined]) assert.equal(W.act(g,c),false);
  assert.deepEqual(g,old);
  checkDeck(g);
  tick(g);
  assert.equal(W.turn(g),1);
  assert.equal(W.act(g,g.hands[1][0]),false);
  tick(g); tick(g); tick(g);
  assert.equal(g.phase,'trick');
  const winner = W.ahead(g);
  tick(g);
  assert.equal(W.turn(g),winner);
  assert.equal(g.tricks[winner%2],1);
  checkDeck(g);
});

test('庄家轮换，必须跟花但不强制盖牌，缺门可垫或出将',()=>{
  assert.deepEqual(W.legal([2,5,28,44],[12,39]),[2,5]);
  assert.deepEqual(W.legal([5,28,44],[13,0]),[5,28,44]);
  assert.deepEqual(W.legal([5,28,44],[]),[5,28,44]);
  const g = W.start('long',8);
  while(g.phase!=='deal')tick(g);
  tick(g);
  assert.equal(g.dealer,0);
  assert.equal(W.turn(g),1);
  assert.ok(g.hands[0].includes(g.face));
  while(W.turn(g)!==0) tick(g);
  const bad = g.hands[0].find(c=>W.suit(c)!==W.suit(g.table[0]));
  assert.ok(W.legal(g.hands[0],g.table).length<13);
  const old = structuredClone(g);
  assert.equal(W.act(g,bad),false);
  assert.deepEqual(g,old);
});

test('将牌压副牌，跟花 A 大于 K，垫牌不得墩，超六墩才得分',()=>{
  assert.equal(W.winningIndex([11,12,51,38],1),1);
  assert.equal(W.winningIndex([11,12,13,38],1),2);
  assert.equal(W.winningIndex([11,24,13,25],1),3);
  assert.equal(W.winningIndex([13,12,38,51],1),0);
  assert.equal(W.winningIndex([],0),-1);
  assert.deepEqual(W.points([7,6]),[1,0]);
  assert.deepEqual(W.points([0,13]),[0,7]);
  assert.deepEqual(W.points([8,5]),[2,0]);
});

test('电脑只读自身及公开信息，调换两家暗牌不改变决策，末家给搭档让牌',()=>{
  const g=W.start('long',23);
  tick(g);
  const a=W.view(g);
  assert.deepEqual(Object.keys(a).sort(),['dealer','face','hand','history','leader','seat','table','trump','voids']);
  [g.hands[0][0],g.hands[2][0]]=[g.hands[2][0],g.hands[0][0]];
  assert.deepEqual(a,W.view(g));
  assert.deepEqual(W.choose(a),W.choose(W.view(g)));
  a.hand.pop(); a.table.pop();
  assert.equal(g.hands[1].length,13);
  assert.equal(g.table.length,1);
  const publicView={seat:3,leader:0,table:[2,11,5],trump:2,face:32,dealer:1,history:[],hand:[3,12,22],voids:[[],[],[],[]]};
  assert.equal(W.choose(publicView).card,3);
  publicView.table=[2,5,11];
  assert.equal(W.choose(publicView).card,12);
  publicView.hand=[22,26,35];
  assert.equal(W.choose(publicView).card,26);
});

test('每一关都能赢也可能输，开局前九墩可逐张合法重放，重打同关不变',()=>{
  function explore(g, finals) {
    while(W.turn(g)!==0 && g.phase!=='end') tick(g);
    if(g.phase==='end') {
      assert.equal(g.history.length,13);
      assert.equal(g.moves.length,4);
      assert.equal(g.steps,20);
      checkDeck(g);
      finals.add(g.total[0]>g.total[1]);
      return;
    }
    for(const c of W.legal(g.hands[0],g.table)) {
      const next=structuredClone(g);
      assert.ok(W.act(next,c));
      explore(next,finals);
    }
  }
  assert.equal(new Set(W.charts).size,16);
  for(const seed of W.charts) {
    const g=W.start('short',seed);
    assert.equal(g.history.length,9);
    assert.equal(W.turn(g),0);
    assert.equal(g.hands[0].length,4);
    const original=W.start('long',seed);
    for(const t of g.history) {
      for(const c of t.cards) {
        const hand=original.hands[W.turn(original)];
        assert.ok(W.legal(hand,original.table).includes(c));
        tick(original);
        assert.equal(original.table.at(-1),c);
      }
      assert.equal(W.ahead(original),t.winner);
      tick(original);
    }
    assert.deepEqual(original.hands,g.hands);
    const finals=new Set();
    explore(g,finals);
    assert.deepEqual(finals,new Set([true,false]),'seed '+seed);
    assert.deepEqual(W.start('short',seed).history,g.history);
  }
});

test('首关示例可复现，已知缺门与提示正确，随时可存取',()=>{
  const g=W.start('short',W.charts[0]);
  assert.deepEqual(g.tricks,[5,4]);
  assert.equal(g.trump,1);
  assert.deepEqual(W.view(g).voids,[[2,0],[0],[2],[3]]);
  const expected=[24,46,51,20];
  while(g.phase!=='end') {
    assert.deepEqual(W.restore(W.pack(g),'short'),g);
    if(W.turn(g)===0) assert.equal(W.choose(W.view(g)).card,expected.shift());
    tick(g);
  }
  assert.deepEqual(expected,[]);
  assert.deepEqual(g.tricks,[9,4]);
  assert.deepEqual(g.total,[3,0]);
});

test('五分赛完整模拟胜负、跨副、出牌中的恢复与结束后拒绝继续',()=>{
  const winners=new Set();
  for(const seed of [1,2,7,8]) {
    const g=W.start('long',seed);
    while(g.phase!=='end') {
      assert.ok(Math.max(...g.total)<5);
      if(g.phase==='deal'||g.steps===4||g.steps===88) assert.deepEqual(W.restore(W.pack(g),'long'),g);
      const p=W.turn(g);
      const allowed=p>=0?W.legal(g.hands[p],g.table):[];
      tick(g);
      if(p>=0) assert.ok(allowed.includes(g.table.at(-1)));
      checkDeck(g);
      assert.ok(g.steps<=593);
    }
    assert.ok(Math.max(...g.total)>=5);
    assert.ok(g.scores.every(t=>t[0]+t[1]===13));
    assert.deepEqual(g.total,[0,1].map(i=>g.scores.reduce((sum,t)=>sum+Math.max(0,t[i]-6),0)));
    winners.add(g.total[0]>g.total[1]);
    assert.deepEqual(W.restore(W.pack(g),'long'),g);
    assert.equal(W.act(g),false);
    const fresh=W.start('long',seed+101);
    assert.deepEqual(fresh.total,[0,0]);
    assert.deepEqual(fresh.moves,[]);
    assert.equal(fresh.history.length,0);
  }
  assert.equal(winners.size,2);
});

test('双槽存档隔离，非法记录、损坏、读取与写入被拒均能处理',()=>{
  let raw=null;
  const store={getItem(k){assert.equal(k,'whist.v1');return raw;},setItem(k,v){assert.equal(k,'whist.v1');raw=v;}};
  const book=W.notebook(()=>store);
  const s=book.state.short=W.start('short',W.charts[3]);
  const l=book.state.long=W.start('long',123);
  for(let i=0;i<8;i++){tick(s);tick(l);}
  book.state.fast=true; book.state.sound=false; book.state.best[0]=8;
  book.save();
  assert.deepEqual(W.notebook(()=>store).state,book.state);
  const bad=JSON.parse(raw);bad.long[4]=99;raw=JSON.stringify(bad);
  const repaired=W.notebook(()=>store);
  assert.equal(repaired.state.long,null);
  assert.deepEqual(repaired.state.short,s);
  assert.ok(repaired.warning);
  for(const broken of [null,{},[],[1,'long',0,594],[1,'long',0,1],[1,'long',0,0,3],[1,'long',-1,0],[1,'short',3,1]]) {
    assert.equal(W.restore(broken,'long'),null);
  }
  assert.equal(W.restore([1,'short',123456,0],'short'),null);
  raw='{';
  assert.ok(W.notebook(()=>store).warning);
  const blocked=W.notebook(()=>{throw Error('denied');});
  blocked.state.short=s;
  blocked.save();
  assert.ok(blocked.warning);
  assert.deepEqual(blocked.state.short,s);
});

test('入口脚本顺序、标题、同目录资源和离线边界',()=>{
  const base=path.join(__dirname,'../release/public/whist');
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  assert.match(html,/<title>惠斯特<\/title>/);
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.ok(html.indexOf('/solo.js')<html.indexOf('engine.js'));
  assert.ok(html.includes('href="/"'));
  assert.doesNotMatch(html,/\son\w+=|<script[^>]*>\s*[^<\s]|https?:/i);
  for(const file of fs.readdirSync(base))assert.match(file,/^[a-z]+\.(html|css|js|svg)$/);
  const cover=fs.readFileSync(path.join(base,'cover.svg'),'utf8');
  assert.match(cover,/viewBox="0 0 800 600"/);
  assert.doesNotMatch(cover,/<text|<image|<script/);
});
