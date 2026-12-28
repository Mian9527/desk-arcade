'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {levels,start,step,edit,record}=require('../release/public/clockbot/rules.js');
test('开局、单步和重置保留方案',()=>{
 const p=[['F','F','B'],[]], s=start(0,p);
 assert.equal(s.x,0);
 step(s); assert.equal(s.x,1); assert.equal(s.i,1);
 assert.equal(start(0,s.p).x,0);
 step(s); step(s); assert.equal(s.end,'win');
 assert.equal(step(s),false);
});
const answers=[
 'FFB','FRFFB','FFLFB','FBFRFB',
 'AA FFB','ARA FFB','AALA FB','AAA FFRB','ARARA FFFB','ALARAA FB',
 'FBX','FFBX','FFRBX','FFLFRBX',
 'FrRBX','FcLBX','FrRcLBX','FcRrLBX','FrRcLBX','ArRcLX FFB'
];
test('每关不同，全部解法在槽数与步数限制内',()=>{
 assert.equal(levels.length,answers.length);
 assert.equal(new Set(levels.map(l=>l.rows.join())).size,answers.length);
 answers.forEach((a,n)=>{
  const p=a.split(' ').map(str=>str.match(/[rc]?[A-Z]/g)); if(!p[1])p.push([]);
  const s=start(n,p);
  while(!s.end && s.steps<130)step(s);
  assert.equal(s.end,'win',JSON.stringify(s));
 });
});
test('拒绝非法槽位、递归、未解锁及损坏的程序',()=>{
 for(const p of [[['F','F','F','F'],[]],[['X'],[]],[['rF'],[]],[[],['A']],null,[['?'],[]]])
   assert.throws(()=>start(0,p));
 assert.throws(()=>start(5,[[],['A']]));
 assert.throws(()=>start(20));
 assert.throws(()=>edit(0,[[],[]],0,1,'F'));
});
test('替换删除不污染撤销快照，成绩取较少的槽数',()=>{
 const p=[['F'],[]],q=edit(0,p,0,0,'B');
 assert.equal(q[0][0],'B'); assert.equal(p[0][0],'F');
 assert.deepEqual(edit(0,q,0,0,null),[[],[]]);
 assert.equal(record(start(0,p),0),0);
 const s=start(0,[['F','F','B'],[]]); while(!s.end)step(s);
 assert.equal(record(s,4),3); assert.equal(record(s,2),2);
});
test('失败停在故障位置，空调用与死循环安全停止',()=>{
 for(const [n,ops,end] of [[0,['F','F','F'],'edge'],[0,['F'],'short'],[4,['A'],'empty'],[10,['X'],'limit']]){
  const s=start(n,[ops,[]]);
  for(let i=0;i<140;i++)step(s);
  assert.equal(s.end,end); assert.deepEqual(s.p[0],ops);
  if(end==='limit')assert.equal(s.steps,128);
 }
});
test('调用后返回下一槽，地色不符跳过',()=>{
 const s=start(4,[['A','A'],['F','F','B']]);
 step(s);assert.equal(s.row,1);
 step(s);step(s);step(s);
 assert.deepEqual([s.row,s.i],[0,1]);
 const t=start(14,[['rF'],[]]);step(t);assert.equal(t.x,0);assert.ok(t.skip);
});
test('分关草稿仅恢复程序，调试状态从起点重新计算',()=>{
 const s=start(4,[['A','A'],['F','F','B']]);
 for(let k=0;k<4;k++)step(s);
 assert.equal(s.lit.length,1);
 const saved=JSON.parse(JSON.stringify(s.p)),restored=start(4,saved);
 assert.deepEqual(restored.p,s.p);
 assert.equal(restored.steps,0);assert.deepEqual(restored.lit,[]);
 saved[1][0]='L';assert.equal(restored.p[1][0],'F');
 assert.throws(()=>start(0,restored.p));
});
