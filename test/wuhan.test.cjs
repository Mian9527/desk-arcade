'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {playHand}=require('./mahjong-scenarios.cjs');
const W=require('../release/public/wuhan/rules.js');

test('武汉 · 四桌皮子与赖子绕圈，翻红中不重复',()=>{
  assert.deepEqual(W.marks(0,8),{fixed:[31],wild:0});
  assert.deepEqual(W.marks(1,31),{fixed:[31,30],wild:32});
  assert.deepEqual(W.marks(2,0),{fixed:[31,0,8],wild:1});
  assert.deepEqual(W.marks(3,30),{fixed:[31,32],wild:33});
  for(let t=0;t<34;t++) for(const k of W.tables.keys()){
    const {fixed,wild}=W.marks(k,t);
    assert.equal(new Set([...fixed,wild]).size,[2,3,4,3][k]);
  }
});

test('武汉 · 开口小胡须二五八将，赖子能补缺，接赖和带皮不可胡',()=>{
  const s=W.start(0,1,0,114);
  const p=s.players[0];
  s.wild=33;
  p.hand=[0,1,2,12,13,14,18,19,20,4,4];
  const self=()=>W.inspect(s,0,{self:true});
  assert.match(self().reason,/开口/);
  p.sets=[{kind:'碰',tiles:[27,27,27]}];
  assert.equal(self().soft,false);
  p.hand[1]=33;
  assert.equal(self().soft,true);
  p.hand.splice(-2,2,6,6);
  assert.equal(self().legal,undefined);
  p.hand[1]=31;
  assert.match(self().reason,/固定/);
  p.hand.pop();
  p.hand[1]=1;
  assert.match(W.inspect(s,0,{tile:33,from:2}).reason,/赖子/);
});

test('武汉 · 口口番逐口计，暗杠不算开口，软硬、起胡与单家封顶',()=>{
  const s=W.start(0,1,4,9),p=s.players[0];
  p.sets=[{kind:'碰'}];
  const bill=soft=>W.settle(s,0,0,{soft,big:[]});
  assert.deepEqual(bill(false).delta,[48,-16,-16,-16]);
  assert.equal(bill(false).legal,true);
  assert.equal(bill(true).legal,false);
  p.sets.push({kind:'吃'},{kind:'暗杠'});
  p.bonus.push({kind:'赖子杠'});
  assert.equal(W.mouths(p),2);
  assert.equal(W.fan(p,0).n,5);
  assert.equal(W.fan(p,2).n,6);
  assert.deepEqual(W.settle(s,0,1,{soft:false,big:['清一色']}).delta,[1200,-400,-400,-400]);
});

test('武汉 · 非法行动和错误回放被拒绝',()=>{
  const s=W.start(0,1,4,1),raw=W.save(s);
  assert.throws(()=>W.next(s,2));
  assert.throws(()=>W.play(s,-1));
  assert.equal(W.save(s),raw);
  for(const bad of [{key:undefined},{key:5},{rounds:undefined},{min:7},{records:[{seed:1,moves:[999]}]}])
    assert.equal(W.load(JSON.stringify({...JSON.parse(raw),...bad})),null);
});

for(const [k,table] of W.tables.entries()) test('武汉 · '+table.name+' 八局续玩与结算',()=>{
  let s=W.start(k,8,table.min,203+k);
  const scores=[0,0,0,0];
  for(let r=1;r<=8;r++){
    if(r>1) W.next(s,300*k+r);
    s=playHand(s,{save:W.save,load:W.load,score:g=>g.result?.delta,step(g){
      const v=W.view(g);
      W.play(g,v.actions.indexOf(W.choose(v)));
    }});
    assert.equal(s.round,r);
    s.result.delta.forEach((d,i)=>scores[i]+=d);
    assert.deepEqual(s.scores,scores);
    assert.deepEqual(W.load(W.save(s)).scores,scores);
  }
  assert.throws(()=>W.next(s,999));
});
