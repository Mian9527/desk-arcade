'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../release/public/latin/engine.js');

function checkGrid(solution) {
  assert.equal(solution.length,81);
  for (const area of L.units) {
    assert.deepEqual(area.map(i=>solution[i]).sort(),L.digits);
  }
}
function complete(game) {
  const steps = {single:0,hidden:0,trial:0};
  const count = game.grid.filter(x=>!x).length;
  for (let n=0;n<count;n++) {
    const step = L.reason(game.grid);
    assert.ok(step.clue && step.why && step.area.length);
    assert.equal(step.d,game.solution[step.i]);
    assert.equal(game.grid[step.i],0);
    assert.ok(L.mask(game.grid,step.i)&L.bit(step.d));
    if (step.kind==='single') assert.equal(L.mask(game.grid,step.i),L.bit(step.d));
    if (step.kind==='hidden') {
      const positions=step.area.filter(i=>L.mask(game.grid,i)&L.bit(step.d));
      assert.deepEqual(positions,[step.i]);
    }
    if (step.kind==='trial') {
      for (const d of L.digits) {
        if (step.d===d || !(L.mask(game.grid,step.i)&L.bit(d))) continue;
        const copy=game.grid.slice();
        copy[step.i]=d;
        assert.equal(L.solve(copy).count,0);
      }
    }
    steps[step.kind]++;
    game.selected=step.i;
    assert.equal(L.move(game,'write',step.d),'write');
  }
  assert.equal(L.reason(game.grid),null);
  assert.deepEqual(game.grid,game.solution);
  assert.equal(L.status(game),'won');
  assert.equal(L.move(game,'undo'),'ended');
  return steps;
}

test('27 个区域与每格的 20 个邻格正确，拒绝非法和无解，识别多解',()=>{
  assert.equal(L.units.length,27);
  for (const [i,near] of L.peers.entries()) {
    assert.equal(new Set(near).size,20);
    assert.ok(!near.includes(i));
    assert.equal(L.units.filter(u=>u.includes(i)).length,3);
  }
  const grid=Array(81).fill(0);
  assert.equal(L.solve(grid).count,2);
  assert.equal(L.solve(grid,1).count,1);
  assert.equal(L.solve(grid.slice(1)).count,0);
  for (const value of [-1,1.5,10,'3',null]) {
    assert.equal(L.solve(grid.with(1,value)).count,0);
  }
  for (const j of [8,72,20]) assert.equal(L.solve(grid.with(0,1).with(j,1)).count,0);
  const blocked=grid.slice();
  blocked.splice(0,8,1,2,3,4,5,6,7,8);
  blocked[17]=9;
  assert.equal(L.solve(blocked).count,0);
  assert.equal(L.reason(blocked).kind,'dead');
  assert.throws(()=>L.generate('bad',61),RangeError);
});

test('题册 48 题均不同、唯一可解，按提示逐步解完且符合分级',()=>{
  const seen=new Set();
  for (let id=0;id<48;id++) {
    const g=L.create('p'+id);
    const answer=L.solve(g.puzzle);
    assert.equal(answer.count,1);
    checkGrid(answer.solution);
    assert.deepEqual(answer.solution,g.solution);
    seen.add(answer.solution.join(''));
    const steps=complete(g);
    if (id<12) assert.equal(steps.single,32);
    if (id>=12 && id<36) {
      assert.ok(steps.hidden>0);
      assert.equal(steps.trial,0);
    }
    if (id>=36) assert.ok(steps.trial>0);
  }
  assert.equal(seen.size,48);
});

test('九格尾盘每行每列恰空一格，自动移格，九次输入获胜',()=>{
  for (const id of ['q0','q123','q4294967295']) {
    const g=L.create(id);
    for (const area of L.units.slice(0,18)) assert.equal(area.filter(i=>!g.grid[i]).length,1);
    assert.equal(L.solve(g.grid).count,1);
    for (let n=0;n<9;n++) {
      assert.equal(L.row(g.selected),n);
      assert.equal(L.move(g,'write',L.reason(g.grid,g.selected).d),'write');
    }
    assert.equal(L.status(g),'won');
    assert.equal(L.restore(L.save(g)),null);
  }
});

test('每日题同日相同、隔日不同、闰日可用，拒绝伪日期和越界关卡',()=>{
  const first=L.create('d2026-12-19');
  assert.deepEqual(first,L.create('d2026-12-19'));
  assert.notDeepEqual(first.puzzle,L.create('d2026-12-20').puzzle);
  assert.equal(L.solve(first.puzzle).count,1);
  complete(first);
  complete(L.create('d2028-02-29'));
  for (const id of ['d2026-02-29','d0000-13-01','p48','p01','p-1','q','__proto__',null]) {
    assert.equal(L.spec(id),null);
    assert.throws(()=>L.create(id),RangeError);
  }
});

test('固定题面、越界、小字冲突与重复操作不损失机会',()=>{
  const g=L.create('p0');
  assert.equal(g.selected,1);
  assert.equal(g.solution[1],6);
  assert.equal(L.move(g,'undo'),'empty');
  assert.equal(L.move(g,'note',8),'conflict');
  assert.equal(L.move(g,'write',0),'invalid');
  assert.equal(L.move(g,'write','6'),'invalid');
  g.selected=0;
  assert.equal(L.move(g,'erase'),'fixed');
  assert.equal(L.move(g,'write',8),'fixed');
  g.selected=81;
  assert.equal(L.move(g,'write',1),'invalid');
  assert.equal(g.mistakes,0);
  assert.equal(g.history.length,0);
  g.selected=1;
  assert.equal(L.move(g,'note',6),'note');
  assert.equal(g.notes[1],L.bit(6));
  assert.equal(L.move(g,'note',6),'note');
  assert.equal(g.notes[1],0);
  L.move(g,'write',6);
  g.selected=1;
  assert.equal(L.move(g,'write',6),'filled');
  assert.equal(L.move(g,'erase'),'erase');
  assert.equal(g.grid[1],0);
  L.move(g,'undo');
  assert.equal(g.grid[1],6);
});

test('全盘候选及联动消去，含笔记的历史可以跨读档撤销',()=>{
  const g=L.create('p47');
  assert.equal(L.move(g,'auto'),'auto');
  assert.equal(L.move(g,'auto'),'same');
  const before=g.notes.slice();
  const i=g.selected,d=g.solution[i];
  const impacted=L.peers[i].filter(j=>before[j]&L.bit(d));
  assert.ok(impacted.length);
  L.move(g,'write',d);
  assert.equal(g.notes[i],0);
  for (const j of impacted) assert.equal(g.notes[j]&L.bit(d),0);
  assert.deepEqual(g.notes,g.grid.map((_,j)=>L.mask(g.grid,j)));
  g.elapsed=123456.78;
  g.hints=1;
  const saved=JSON.parse(JSON.stringify(L.save(g)));
  const resumed=L.restore(saved);
  assert.deepEqual(resumed,g);
  assert.equal(L.move(resumed,'undo'),'undo');
  assert.deepEqual(resumed.notes,before);
  assert.equal(resumed.selected,i);
  assert.equal(resumed.hints,1);
  assert.equal(L.move(resumed,'undo'),'undo');
  assert.ok(resumed.notes.every(x=>x===0));
  complete(resumed);
});

test('失误不落盘，撤销不回机会，三错失败，原题重开重置所有状态',()=>{
  const g=L.create('p0');
  L.move(g,'note',6);
  assert.equal(L.move(g,'write',1),'wrong');
  assert.equal(g.grid[1],0);
  assert.equal(g.notes[1],L.bit(6));
  L.move(g,'undo');
  assert.equal(g.mistakes,1);
  const resumed=L.restore(L.save(g));
  L.move(resumed,'write',2);
  assert.equal(L.status(resumed),'playing');
  L.move(resumed,'write',3);
  assert.equal(L.status(resumed),'lost');
  assert.equal(L.move(resumed,'write',6),'ended');
  assert.equal(L.restore(L.save(resumed)),null);
  const replay=L.create(resumed.key);
  assert.deepEqual(replay.puzzle,g.puzzle);
  assert.equal(replay.mistakes,0);
  assert.equal(replay.elapsed+replay.history.length+replay.hints,0);
  complete(replay);
});

test('坏档中的题面篡改、错误数字、非法笔记、异常用时和历史均被拒绝',()=>{
  const g=L.create('p0');
  L.move(g,'note',6);
  for (const mutate of [
    x=>x.board[0]='0'+x.board[0].slice(1),
    x=>x.board[0]='87'+x.board[0].slice(2),
    x=>x.board[1]='zz'+x.board[1].slice(2),
    x=>x.history[0][2]=-1,
    x=>x.elapsed=Infinity,
    x=>x.hints=-1,
    x=>x.key='p100',
    x=>x.history='',
    x=>x.mistakes=3
  ]) {
    const save=structuredClone(L.save(g));
    mutate(save);
    assert.equal(L.restore(save),null);
  }
  for (const data of [null,'bad',{},[]]) assert.equal(L.restore(data),null);
  for (let i=0;i<102;i++) L.move(g,'note',6);
  assert.equal(L.restore(L.save(g)).history.length,100);
});

test('入口严格接入公共脚本，元素标识完整，资源仅本地引用',()=>{
  const root=path.join(__dirname,'../release/public/latin');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/<title>九宫数独<\/title>/);
  const scripts=[...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)];
  assert.deepEqual(scripts.map(m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
  assert.doesNotMatch(html,/\son\w+=|https?:|id="(?:pad|notes|note)"/);
  const game=fs.readFileSync(path.join(root,'game.js'),'utf8');
  for (const [,id] of game.matchAll(/\$\('([a-z]+)'\)/g)) {
    assert.ok(html.includes('id="'+id+'"'),id);
  }
  for (const file of fs.readdirSync(root)) assert.match(file,/^[a-z]+\.(html|css|js|svg)$/);
});
