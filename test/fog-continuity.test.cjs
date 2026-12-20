'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/fog/engine.js');
const {walk}=require('../scripts/fog-duration.cjs');
const {records,tasks}=E.book;

function read(choices={},side=true){
  const run=walk(choices,()=>{},E.begin(),side);
  return Object.fromEntries(run.journal.map(j=>[j.id,j.text]));
}
const story=read();

test('Fog · last ticket, departure and earliest arrival are distinct',()=>{
  assert.match(records.time.body,/21:37/);
  assert.match(records.clock.body,/离港笛.*21:40/);
  assert.match(records.walk.body,/21:42/);
  assert.match(story.result,/九点三十七分.*最后一张票。九点四十，船开了/);
  assert.match(story.result,/九点四十二.*最后一个上船的人晚了五分钟/);
});

test('Fog · identify the voices from the uncut recording, not the call',()=>{
  assert.match(records.n8_2.body,/姨，我邵冬冬/);
  assert.doesNotMatch(records.n8_2.body+story.q8_3,/少年|钟禾|自报/);
  assert.match(records.n8_3.body,/无法证明/);
  assert.match(story.after8_5,/我叫钟禾.*替他登记[\s\S]*姨，我邵冬冬[\s\S]*捎什么话[\s\S]*闸内水听器[\s\S]*我在听呢[\s\S]*邵伯/);
  assert.match(records.n8_5.body,/钟禾替冬冬登记.*转述.*闸内/);
  assert.match(story.report8,/钟禾.*我在听呢.*冬冬/);
  assert.doesNotMatch(story.report8,/应约/);
});

test('Fog · the final letter recalls the original steps and both tides',()=>{
  for(const route of [story,read({start:'wait'},false)]){
    assert.match(route.c9_2,/你走的时候有几级[\s\S]*十六级/);
    assert.match(route.letter7,/走的时候.*十六级.*涨潮.*七级.*退了潮.*两级.*七级还在水底/);
    assert.equal(route.letter7,records.letter7.body);
  }
  assert.deepEqual(tasks.q9_2.answer,[16-7,16-7-2,7+2]);
});

test('Fog · camera loan and bandaged feet survive optional commissions',()=>{
  assert.match(story.tape3,/相机还给她[\s\S]*借你带去晒网场/);
  assert.match(story.c4_2,/相机递给他/);
  const paper=read({after3_2:'c3a1'});
  assert.doesNotMatch(paper.tape3+paper.c4_2,/相机/);
  assert.match(paper.c4_2,/透写纸/);
  assert.match(story.c7_1,/两只脚裹着厚纱布/);
  assert.match(story.tape10,/竹尺.*粉笔.*三十厘米/);
  assert.doesNotMatch(story.tape10,/没受伤的脚/);
  assert.doesNotMatch(read({owner8:'give8_1'}).tape10,/划出三十厘米/);
});

test('Fog · match both last departure and radical before submitting the note',()=>{
  const q=tasks.q5_6;
  assert.match(story.q5_6,/18:20，末班/);
  assert.match(q.lines[0],/木.*立/);
  assert.match(q.lines.join(' '),/灯下渡.*末班 18:20.*灯下站.*18:00.*十分钟.*三班.*灯下桥.*末班 18:40/);
  assert.doesNotMatch([...q.voices,...q.hints.slice(0,2)].join(''),/站/);
  assert.match(q.hints[2],/人、在、灯、下、站/);
  let saved;
  walk({},run=>{if(run.id==='q5_6')saved=E.save(run)});
  // Original saved prefix remains valid when new distractors are added.
  const r=E.restore({...saved,draft:[1,4,3,0]});
  assert.ok(r);
  for(const c of ['渡','桥']){
    const i=q.items.indexOf(c);
    assert.ok(E.pick(r,i));
    assert.ok(E.check(r));
    assert.ok(E.pick(r,i));
  }
  assert.ok(E.pick(r,2));
  assert.equal(E.check(r),'');
  assert.ok(E.advance(r,'after5_6'));
  assert.ok(r.bag.includes('n5_6'));
});
