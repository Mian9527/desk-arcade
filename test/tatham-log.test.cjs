'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('../release/public/tatham/log.js');
const initial='SAVEFILE:41:Simon Tatham\'s Portable Puzzle Collection\nGAME    :7:Bridges\n';
test('步骤日志从初始局面还原每一步，保留撤销和辅助结算',()=>{
 let log=L.create('bridges',initial,{matchId:'round-a',level:'easy',engine:'test',now:100});
 log=L.append(log,{type:'pointer',button:0,x:12,y:14},initial+'MOVE:1:A\n',0,120);
 log=L.append(log,{type:'undo'},initial,0,130);
 log=L.append(log,{type:'solve'},initial+'SOLVE:1:S\n',1,140);
 assert.equal(L.validate(log).events.length,3);
 assert.equal(L.at(log,0).save,initial);
 assert.equal(L.at(log,2).save,initial);
 assert.equal(L.at(log,3).result,'assisted');
 assert.equal(L.at(log,1).elapsed,20);
 assert.throws(()=>L.at(log,4),/步骤/);
});
test('断步、乱序、篡改、未知版本和错游戏拒绝读取，不当作完整对局',()=>{
 const a=L.create('net',initial,{matchId:'round-a',level:'easy',engine:'test',now:100});
 const b=L.append(a,{type:'key',key:' '},initial+'X',0,110);
 for(const mutate of [l=>l.events[0].seq=2,l=>l.events[0].save+='x',l=>l.schema=9,l=>l.engine='other',l=>l.game='other',l=>l.initial.save+='x',l=>l.events[0].action.type='changed']){
  const copy=structuredClone(b);mutate(copy);assert.throws(()=>L.validate(copy,{game:'net',engine:'test'}));
 }
 const c=L.append(b,{type:'solve'},initial+'Y',1,120);c.events.splice(0,1);assert.throws(()=>L.validate(c));
});
test('新局隔离、无效操作不追加、普通完成与答案展示分开',()=>{
 const a=L.create('lightup',initial,{matchId:'round-a',level:'easy',engine:'test',now:100});
 assert.equal(L.append(a,{type:'key',key:'?'},initial,0,110),a);
 const b=L.append(a,{type:'pointer',button:0,x:1,y:1},initial+'done',1,110);
 assert.equal(L.at(b,1).result,'won');
 const c=L.create('lightup',initial,{matchId:'round-b',level:'easy',engine:'test',now:120});
 assert.notEqual(b.matchId,c.matchId);assert.equal(c.events.length,0);assert.equal(a.events.length,0);
 assert.throws(()=>L.append(b,{type:'key'},'x',0,111),/结束/);
});
test('本机持久化失败须抛错，旧局保留；导入限额与边界校验',()=>{
 const map=new Map(),storage={setItem(k,v){if(v.length>80000)throw Error('quota');map.set(k,v)},getItem(k){return map.get(k)??null}};
 const a=L.create('loopy',initial,{matchId:'round-a',level:'easy',engine:'test',now:100});
 L.persist(storage,a);assert.deepEqual(L.read(storage,'loopy','round-a',{engine:'test'}),a);
 assert.throws(()=>L.persist({setItem(){throw Error('quota')}},a),/存档/);
 assert.throws(()=>L.validate({...a,matchId:'../bad'}));
 assert.throws(()=>L.parse('{broken'));assert.throws(()=>L.parse('x'.repeat(L.MAX_BYTES+1)),/过大/);
});
