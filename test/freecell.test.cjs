'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../release/public/freecell/engine.js');
const card = (r, s) => ({ r, s, color: (s === 1 || s === 3) ? 1 : 0 });

test('发牌：52 张不重复，8 列各有 7/6 张，同种子可复现', () => {
  const a = F.create(20261221);
  const b = F.create(20261221);
  const c = F.create(20261222);
  const all = a.cols.flat();
  assert.equal(all.length, 52);
  assert.equal(new Set(all.map(x => x.r + '-' + x.s)).size, 52);
  assert.deepEqual(a.cols.map(col => col.length), [7, 7, 7, 7, 6, 6, 6, 6]);
  assert.deepEqual(a.cols.map(col => col.map(x => x.r + '-' + x.s)), b.cols.map(col => col.map(x => x.r + '-' + x.s)));
  assert.notDeepEqual(a.cols.map(col => col.map(x => x.r + '-' + x.s)), c.cols.map(col => col.map(x => x.r + '-' + x.s)));
  assert.deepEqual(a.free, [null, null, null, null]);
  assert.deepEqual(a.found, [0, 0, 0, 0]);
});

test('列间移动：红黑交替降序、空列可用、受自由格与空列容量限制', () => {
  const s = F.create(1);
  s.cols = Array.from({ length: 8 }, () => []);
  s.cols[0] = [card(10, 0), card(9, 1), card(8, 0)];
  s.cols[1] = [card(10, 0)];
  assert.equal(F.canRun(s.cols[0].slice(1)), true);
  assert.equal(F.canRun([card(9, 1), card(8, 1)]), false, '同色不能连运');
  assert.equal(F.canColToCol(s, 0, 2, 1), true);
  assert.equal(F.moveColToCol(s, 0, 2, 1), true);
  assert.deepEqual(s.cols[1].map(x => x.r), [10, 9, 8]);
  assert.deepEqual(s.cols[0].map(x => x.r), [10]);
  assert.equal(F.undo(s), true);
  assert.deepEqual(s.cols[0].map(x => x.r), [10, 9, 8]);
  assert.equal(F.canColToCol(s, 0, 1, 1), false, '10 不能放到 10 上');
  assert.equal(F.canColToCol(s, 0, 3, 2), true, '空列可放整组');
  // 容量：(free+1) * 2^空列（不含起点和终点）。
  s.cols[2] = []; s.cols[3] = []; s.cols[4] = []; s.cols[5] = []; s.cols[6] = []; s.cols[7] = [];
  assert.equal(F.capacity(s, 0, 2), 5 * Math.pow(2, 5));
  s.cols[0] = [card(13, 0), card(12, 1), card(11, 0), card(10, 1), card(9, 0), card(8, 1)];
  s.cols[1] = [card(10, 1)];
  s.cols[2] = [card(9, 0)];
  for (let c = 3; c < 8; c++) s.cols[c] = [card(2, 0)];
  s.free = [card(2, 0), card(2, 1), card(2, 2), card(2, 3)];
  assert.equal(F.capacity(s, 0, 1), 1);
  assert.equal(F.canColToCol(s, 0, 2, 1), false, '没有自由格，只能运 1 张');
  assert.equal(F.canColToCol(s, 0, 1, 2), true);
});

test('自由格与回收位：只能按 A 到 K 顺序回收', () => {
  const s = F.create(1);
  s.cols = Array.from({ length: 8 }, () => []);
  s.cols[0] = [card(3, 0), card(2, 1)];
  s.cols[1] = [card(1, 2)];
  assert.equal(F.moveColToFree(s, 0, 0), true);
  assert.equal(s.free[0].r, 2);
  assert.equal(F.moveColToFree(s, 0, 0), false, '自由格已占用');
  assert.equal(F.moveFreeToCol(s, 0, 0), true);
  assert.deepEqual(s.cols[0].map(x => x.r), [3, 2]);
  assert.equal(F.moveToFoundation(s, { type: 'col', i: 0 }), false, '2 不能先于 A 回收');
  assert.equal(F.moveToFoundation(s, { type: 'col', i: 1 }), true);
  assert.equal(s.found[2], 1);
  s.cols[0] = [card(1, 0)];
  assert.equal(F.moveToFoundation(s, { type: 'col', i: 0 }), true);
  assert.equal(s.found[0], 1);
  s.cols[0] = [card(2, 0)];
  assert.equal(F.moveToFoundation(s, { type: 'col', i: 0 }), true);
  assert.equal(s.found[0], 2);
  assert.equal(F.undo(s), true);
  assert.equal(s.found[0], 1);
});

test('自动收牌只收安全牌，提示返回合法操作', () => {
  const s = F.create(1);
  s.cols = Array.from({ length: 8 }, () => []);
  s.cols[0] = [card(3, 0)];
  s.cols[1] = [card(1, 0), card(2, 1)];
  s.free[0] = card(1, 2);
  assert.equal(F.autoPlay(s), 1, '只有 A 安全，3 不收');
  assert.equal(s.found[2], 1);
  assert.equal(s.found[0], 0);
  s.found[0] = 2; s.found[1] = 2; s.found[2] = 1; s.found[3] = 2;
  s.cols[2] = [card(3, 0)];
  assert.equal(F.safeFoundation(s, card(3, 0)), true, '异色回收位都到 2 时可收 3');
  const moved = F.autoPlay(s);
  assert.ok(moved >= 1);
  const h = F.hint(s);
  assert.ok(h);
});

test('构造接近完成的局面，回收完最后一张即获胜', () => {
  const s = F.create(1);
  s.cols = Array.from({ length: 8 }, () => []);
  s.found = [12, 13, 13, 13];
  s.cols[0] = [card(13, 0)];
  assert.equal(F.moveToFoundation(s, { type: 'col', i: 0 }), true);
  assert.equal(s.won, true);
  assert.equal(F.moveToFoundation(s, { type: 'col', i: 0 }), false);
});

test('第24局原缺陷位置反复提示不会移动自由格或消耗撤销',()=>{
  const s=F.create(24);
  for(const [from,count,to] of [[3,1,6],[0,0,0],[0,0,1],[6,2,0],[0,0,2],[0,0,3]]){
    assert.ok(count?F.moveColToCol(s,from,count,to):F.moveColToFree(s,from,to));
    F.autoPlay(s);
  }
  assert.equal(s.moves,8);
  const before=structuredClone(s);
  for(let i=0;i<5;i++)F.hint(s);
  assert.deepEqual(s,before);
});

test('接龙提示不会马上退回同一牌面',()=>{
  const s=F.create(1),seen=new Set();
  for(let i=0;i<24;i++){
    const key=JSON.stringify([s.cols,s.free,s.found]);
    assert.ok(!seen.has(key));seen.add(key);
    const h=F.hint(s);
    if(!h)break;
    assert.ok(h.type==='move'?F.moveColToCol(s,h.from,h.count,h.to):
      h.type==='foundation'?F.moveToFoundation(s,h.from):
      h.type==='toFree'?F.moveColToFree(s,h.from,h.cell):F.moveFreeToCol(s,h.cell,h.to));
    F.autoPlay(s);
  }
});
