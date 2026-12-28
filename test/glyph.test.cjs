'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const G=require('../release/public/glyph/rules.js');
test('先拆后取，同一枚木不能两用',()=>{
  const s=G.start(0);
  assert.equal(G.put(s,1,0),false);
  assert.ok(G.split(s,0));
  assert.ok(G.put(s,1,0));
  assert.equal(G.put(s,1,1),false);
  assert.ok(G.split(s,1));
  assert.ok(G.put(s,2,1));
  assert.equal(G.word(s,0),'林');
});test('退件、错印、提示、锁局与最佳印数',()=>{
  const s=G.start(0);
  assert.equal(G.split(s,-1),false);
  assert.equal(G.check(s),false);
  assert.equal(s.errors,0);
  G.split(s,0);G.split(s,1);
  G.put(s,0,0);G.put(s,2,1);
  assert.equal(G.check(s),false);
  assert.equal(s.errors,1);
  assert.ok(G.take(s,0));
  assert.equal(G.take(s,0),false);
  assert.match(G.hint(s),/木/);
  G.put(s,1,0);
  assert.equal(G.check(s),true);
  assert.equal(G.score(s),1);
  assert.equal(G.take(s,1),false);
  assert.equal(G.check(s),false);
  assert.deepEqual(G.record([3],s),[3]);
  assert.deepEqual(G.start(0).slots,[null,null]);
});
test('全题逐块分配、合字、盖印，释义与跟关',()=>{
  assert.ok(G.levels.length>=24);
  for(const [id,l] of G.levels.entries()){
    const s=G.start(id);
    assert.ok(l.gloss&&l.answer.length&&l.answer.length<=3);
    assert.equal(l.line.split('□').length-1,l.answer.length);
    s.open.forEach((_,i)=>G.split(s,i));
    [...l.answer].forEach((c,i)=>{
      for(const [j,p] of [...G.parts[c]].entries()){
        const k=s.pool.findIndex((x,n)=>x===p&&!s.slots.includes(n));
        assert.ok(G.put(s,k,2*i+j),l.line+c+p);
      }
      assert.equal(G.word(s,i),c);
    });
    assert.equal(G.check(s),true);
    assert.equal(G.score(s),3);
    assert.equal(G.record([],s)[id],3);
    assert.equal(G.next(id),id+1<G.levels.length?id+1:null);
  }
});
test('逐空渐进提示，每次提示均消耗一印',()=>{
  const s=G.start(8);
  assert.match(G.hint(s),/上边放/);
  assert.match(G.hint(s),/合成「花」/);
  s.open.forEach((_,i)=>G.split(s,i));
  G.put(s,0,0);G.put(s,2,1);
  assert.match(G.hint(s),/左边放/);
  assert.equal(s.hints,3);
});
