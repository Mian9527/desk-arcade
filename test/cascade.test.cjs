'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../release/public/cascade/engine.js');
const fs=require('node:fs');
const path=require('node:path');

function stable(s){
  assert.equal(s.board.length,37);
  assert.deepEqual(C.matches(s.board,s.cfg.recipe).ids,[]);
  assert.deepEqual(C.settle(s.board,0).board,s.board);
  assert.equal(s.board.filter(Boolean).length+s.fired,s.cfg.fill+s.history.length);
  assert.ok(s.queue.length>=4);
  assert.equal(s.swaps,s.cfg.swaps-s.history.filter(row=>row[2]).length);
}
function trace(initial,win){
  let s=initial;
  stable(s);
  for(const row of win.history){
    const prev=JSON.stringify(s);
    const result=C.play(s,...row);
    assert.equal(JSON.stringify(s),prev);
    s=result.state;
    stable(s);
  }
  assert.equal(s.status,'won');
  assert.ok(s.best>=s.cfg.chain);
  assert.ok(s.fired>=s.cfg.target);
  assert.deepEqual(win,s);
  assert.deepEqual(C.replay(s.level,s.seed,s.history),win);
  assert.equal(C.play(s,0),null);
}

test('37 个槽位、六向旋转、重力压实不改变釉色数量',()=>{
  assert.deepEqual(C.columns.map(c=>c.length),[4,5,6,7,6,5,4]);
  assert.equal(new Set(C.columns.flat()).size,37);
  for(let t=-2;t<=2;t++){
    const initial=C.cells.map((_,i)=>i+1);
    const full=C.settle(initial,t);
    assert.deepEqual(C.settle(full.board,-t).board,initial);
    const sparse=initial.map(i=>i%3?0:i);
    const {board,moves}=C.settle(sparse,t);
    assert.deepEqual(board.filter(Boolean).sort(),sparse.filter(Boolean).sort());
    for(const m of moves){
      assert.equal(board[m.end],sparse[m.start]);
      assert.equal(C.cells[m.mid].q,C.cells[m.end].q);
      assert.ok(C.cells[m.mid].r<=C.cells[m.end].r);
    }
    assert.deepEqual(C.settle(board,0).board,board);
  }
});

test('所有直线与三角图样覆盖完整，重叠不重复计数，杂色不成纹',()=>{
  assert.equal(C.patterns.length,123);
  assert.equal(new Set(C.patterns.map(p=>p.ids.slice().sort().join())).size,123);
  for(const {type,ids} of C.patterns){
    const board=Array(37).fill(0);
    ids.forEach(j=>board[j]=2);
    assert.equal(C.matches(board,type).ids.length,3);
    assert.equal(C.matches(board,type==='line'?'tri':'line').ids.length,0);
    board[ids[0]]=1;
    assert.equal(C.matches(board,'both').ids.length,0);
  }
  assert.equal(C.matches(Array(37).fill(3),'both').ids.length,37);
  const board=Array(37).fill(0);
  C.columns[3].slice(-4).forEach(j=>board[j]=1);
  assert.equal(C.matches(board,'both').ids.length,4);
});

test('沿所选列滑到底，满列、越界、非法方向均不扣手',()=>{
  const s=C.make(-1,42);
  for(const i of [4,-1,7,0.5,'3',null,undefined]){
    assert.equal(C.play(s,i),null);
  }
  assert.equal(C.play(s,0,0),null);
  assert.equal(C.play(s,0,1,1),null);
  const drop=C.preview(s,0);
  assert.equal(drop.pos,C.columns[0].filter(j=>!s.board[j]).at(-1));
  assert.equal(drop.board[drop.pos],s.queue[0]);
  assert.equal(s.history.length,0);
});

test('换下一枚只消耗一次，撤回和同种子重开精确还原',()=>{
  const s=C.make(0);
  const res=C.play(s,0,-1,true);
  assert.equal(res.drop.board[res.drop.pos],s.queue[1]);
  assert.deepEqual(res.state.queue,[s.queue[0],...s.queue.slice(2)]);
  assert.equal(res.state.swaps,s.swaps-1);
  assert.deepEqual(C.undo(res.state),s);
  assert.deepEqual(C.undo(s),s);
  assert.deepEqual(C.make(0,s.seed),s);
  assert.equal(C.play({...s,swaps:0},0,1,true),null);
});

test('同一位置左右转火，产生不同连锁、分数和盘面',()=>{
  const s=C.make(-2,43);
  const a=C.play(s,3,1),b=C.play(s,3,-1);
  assert.deepEqual(a.frames.map(f=>f.ids.length),[4,6,3]);
  assert.deepEqual(b.frames.map(f=>f.ids.length),[4,4]);
  assert.notDeepEqual(a.state.board,b.state.board);
  assert.equal(a.state.best,3);
  assert.ok(a.state.score>b.state.score);
  for(const f of a.frames){
    assert.equal(f.turn,1);
    assert.equal(f.moves.length,f.before.filter(Boolean).length-f.ids.length);
  }
  stable(a.state);stable(b.state);
});

test('首关默认右转按 4、2 通关；最后一手交单优先于失败',()=>{
  const s=C.make(0);
  const next=C.play(s,3).state;
  assert.equal(next.status,'playing');
  const win=C.play(next,1).state;
  assert.equal(win.status,'won');
  assert.equal(win.score,3000);
  assert.equal(C.stars(win),3);
  const last=C.play({...next,cfg:{...s.cfg,limit:2}},1).state;
  assert.equal(last.status,'won');
  assert.equal(C.stars(last),1);
  const missingChain=C.play({...s,cfg:{...s.cfg,limit:1,target:3,chain:2}},3).state;
  assert.equal(missingChain.status,'lost');
  assert.equal(C.stars(missingChain),0);
});

test('余手耗尽和提前满架均封盘',()=>{
  for(const level of [-1,-2,0]){
    let s=C.make(level);
    while(s.status==='playing'){
      const i=C.columns.findIndex((_,j)=>C.preview(s,j)?.ids.length===0);
      s=C.play(s,i).state;
    }
    assert.equal(s.status,'lost');
    assert.equal(s.history.length,s.cfg.limit);
    assert.equal(s.fired,0);
    assert.equal(C.play(s,0),null);
  }
  const s=C.make(0),board=C.cells.map(({q,r})=>1+((q-r+9)%3));
  const top=C.columns[3][0];
  const queue=[board[top],...s.queue];
  board[top]=0;
  const full=C.play({...s,board,queue},3).state;
  assert.equal(full.status,'lost');
  assert.equal(full.board.includes(0),false);
});

test('五区 30 关每关至少两种首列可解，逐手验证守恒、合法落点、终局与回放',()=>{
  assert.equal(C.zones.length,5);
  for(let level=0;level<30;level++){
    const s=C.make(level);
    assert.ok(C.columns.some((_,j)=>C.preview(s,j)?.ids.length>0));
    const wins=C.columns.map((_,i)=>C.solve(s,i)).filter(Boolean);
    assert.ok(wins.length>=2,'关卡 '+level);
    assert.notEqual(wins[0].history[0][0],wins[1].history[0][0]);
    trace(s,wins[0]);trace(s,wins[1]);
  }
});

test('随机快单、连火挑战及备用盘面有不同首列的通关路线',()=>{
  for(const level of [-1,-2]){
    for(const [seed,tries] of [[0,0],[42,12],[8192,12],[4294967295,12]]){
      const initial=C.order(level,seed,tries);
      const win=C.solve(initial);
      trace(initial,win);
      assert.ok(C.columns.some((_,j)=>j!==win.history[0][0]&&C.solve(initial,j)));
    }
  }
});

test('独立存档只持久化战绩、声音和手顺，拒写和损坏安全降级',()=>{
  const map=new Map();
  const db={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const profile=C.read(db);
  const s=C.play(C.make(0),3).state;
  profile.run={level:0,history:s.history};profile.sound=false;
  assert.ok(C.write(db,profile));
  assert.deepEqual([...map.keys()],[C.key]);
  const loaded=C.read(db);
  assert.deepEqual(loaded,profile);
  assert.deepEqual(C.replay(0,C.seeds[0],loaded.run.history),s);
  profile.stars[0]=3;
  for(const run of [{level:1,history:[[1,1,2]]},{level:3,history:[]},{level:0,history:[[3,1,false],[1,1,false]]},{level:0,history:[[8,1,false]]}]){
    C.write(db,{...profile,run});
    assert.equal(C.read(db).run,null);
    assert.equal(C.read(db).stars[0],3);
    assert.equal(C.read(db).warning,true);
  }
  for(const invalid of ['{','null','[]','{"stars":0}']){
    map.set(C.key,invalid);
    assert.deepEqual(C.read(db),{...C.blank(),warning:true});
  }
  const deny={getItem(){throw Error()},setItem(){throw Error()}};
  assert.equal(C.read(deny).warning,true);
  assert.equal(C.write(deny,profile),false);
});

test('入口标题、公共脚本、游戏独立资源和静态元素契约',()=>{
  const dir=path.join(__dirname,'../release/public/cascade');
  const source=name=>fs.readFileSync(path.join(dir,name),'utf8');
  for(const file of fs.readdirSync(dir))assert.match(file,/^[a-z]+\.(html|css|js|svg)$/);
  const html=source('index.html');
  assert.ok(html.includes('<title>窑火连彩</title>'));
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.ok(html.includes('href="/"'));
  assert.doesNotMatch(html,/\son\w+=|<script>/);
  const js=source('game.js');
  for(const [,id] of js.matchAll(/\$\('([a-zA-Z]+)'\)/g))
    assert.ok((html+js).includes('id="'+id+'"'),id);
  assert.doesNotMatch(source('cover.svg'),/<text\b/);
});
