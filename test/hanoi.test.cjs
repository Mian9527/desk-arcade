'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const H=require('../release/public/hanoi/engine.js');
const {Run,quick,levels,solver}=H;
function tower(p,n,near=false){
  return {p,near,start:Array(n).fill(0),goal:Array(n).fill(p-1)};
}
function follow(run){
  const distance=run.left;
  for(let remaining=distance;remaining>0;remaining--){
    const m=run.route.suggest(run.pos);
    assert.ok(run.move(...m));
    assert.equal(run.left,remaining-1);
  }
  assert.equal(run.won,true);
  assert.deepEqual(run.pos,run.config.goal);
  assert.equal(run.route.suggest(run.pos),null);
}

test('汉诺塔 · 七步小局的手算解、胜利封盘和重开',()=>{
  const r=new Run(quick);
  assert.equal(r.par,7);
  for(const [a,b] of [[1,3],[1,2],[3,2],[1,3],[2,1],[2,3],[1,3]])assert.ok(r.move(a-1,b-1));
  assert.equal(r.stars,3);
  assert.equal(r.move(2,0),false);
  assert.equal(r.hint(),null);
  assert.ok(r.undo());assert.equal(r.stars,0);assert.ok(r.redo());
  r.reset();
  assert.deepEqual(r.pos,quick.start);assert.equal(r.redo(),false);
  assert.equal(r.cursor,0);assert.equal(r.hinted,false);assert.equal(r.won,false);
});

test('汉诺塔 · 空柱、同柱、越界、大压小和跨桥都不能改变局面',()=>{
  const r=new Run(tower(4,4,true));
  for(const move of [[3,0],[0,0],[0,5],[-1,1],[1.5,2],[0,NaN],[0,2],[0,3]])assert.equal(r.move(...move),false);
  assert.equal(r.cursor,0);
  assert.ok(r.move(0,1));assert.equal(r.move(0,1),false);
  assert.deepEqual(r.pos,[1,0,0,0]);assert.equal(r.cursor,1);
  assert.match(H.error(r.config,r.pos,0,1),/大盘/);
  assert.match(H.error(r.config,r.pos,1,3),/相邻/);
  assert.ok(r.move(1,2));assert.ok(r.move(0,1));assert.deepEqual(r.pos,[2,1,0,0]);
});

test('汉诺塔 · 对照整塔最少步数和已知四柱序列，含最大盘数',()=>{
  for(const n of [2,3,5,10]){
    assert.equal(new Run(tower(3,n)).par,2**n-1);
    assert.equal(new Run(tower(3,n,true)).par,3**n-1);
  }
  for(const [i,num] of [3,5,9,13,17,25,33].entries())assert.equal(new Run(tower(4,i+2)).par,num);
  const r=new Run(tower(4,8,true));
  follow(r);
  assert.equal(r.stars,3);
});

test('汉诺塔 · 每种规则遍历小盘局面的所有状态，验证距离和提示的最优性',()=>{
  for(const p of [3,4])for(const near of [true,false]){
    const n=4, c={...tower(p,n,near),goal:[1,p-1,0,2]};
    const route=solver(c);
    assert.equal(solver({...c,start:[1,0,1,2]}),route);
    for(let i=0;i<p**n;i++){
      const pos=H.decode(i,p,n), distance=route.distance(pos);
      if(distance===0){assert.deepEqual(pos,c.goal);continue}
      assert.ok(distance>0);
      const [src,dst]=route.suggest(pos);
      let found=false;
      // Enumerate legal edges independently using explicit stacks.
      const stacks=Array.from({length:p},()=>[]);
      for(let j=n-1;j>=0;j--)stacks[pos[j]].push(j);
      for(let a=0;a<p;a++)for(let b=0;b<p;b++){
        const k=stacks[a].at(-1), top=stacks[b].at(-1);
        if(a===b||k===undefined||(near&&Math.abs(a-b)!==1)||(top!==undefined&&k>top))continue;
        const next=pos.slice();next[k]=b;
        const d2=route.distance(next);
        assert.ok(Math.abs(distance-d2)<=1);
        if(src===a&&dst===b){found=true;assert.equal(d2,distance-1)}
      }
      assert.ok(found);
    }
  }
});

test('汉诺塔 · 六章全部可解，支线选关、星数门槛和长局续玩',()=>{
  const scores=Array(levels.length).fill(0);
  assert.equal(levels.length,24);
  assert.equal(H.open(0,scores),true);
  assert.equal(H.open(1,scores),false);
  scores[1]=scores[3]=1;
  assert.ok(H.open(1,scores));
  assert.equal(H.open(2,scores),false);
  scores.fill(2);scores[0]=scores[1]=scores[2]=3;
  assert.equal(H.open(5,scores),false);
  scores[3]=3;assert.ok(H.open(5,scores));
  assert.equal(H.open(6,scores),false);
  const seen=new Set();
  for(const c of levels){
    const run=new Run(c);seen.add([c.p,c.near].join());
    const halfway=Math.floor(run.par/2);
    for(let i=0;i<halfway;i++)assert.ok(run.move(...run.route.suggest(run.pos)));
    const next=Run.restore(JSON.parse(JSON.stringify(run.snapshot())),c);
    assert.deepEqual(next.pos,run.pos);
    follow(next);
    assert.equal(next.stars,3);assert.equal(next.cursor,run.par);
  }
  assert.equal(seen.size,4);
  assert.equal(new Run(levels.at(-1)).par,511);
});

test('汉诺塔 · 撤销、重做、分叉与演示相互独立，提示保留到重开',()=>{
  const r=new Run(quick);
  assert.ok(r.move(0,1));
  assert.ok(r.move(1,2));
  assert.ok(r.undo());
  const snapshot=r.snapshot();
  const clone=Run.restore(snapshot);
  assert.equal(clone.cursor,1);assert.ok(clone.redo());
  follow(clone);assert.deepEqual(r.snapshot(),snapshot);
  assert.ok(r.move(1,0));assert.equal(r.redo(),false);assert.equal(r.left,7);
  assert.ok(r.hint());
  assert.ok(r.undo());assert.ok(r.undo());
  const restored=Run.restore(r.snapshot());
  follow(restored);assert.equal(restored.stars,2);
  restored.reset();follow(restored);assert.equal(restored.stars,3);
  assert.equal(H.rating(7,10,false),2);assert.equal(H.rating(7,11,false),1);
});

test('汉诺塔 · 拒绝损坏存档、串关、伪造历史和无界搜索',()=>{
  for(const c of [null,{},tower(4,9),tower(3,11),tower(5,3),tower(3,1),{...quick,goal:[1,1,5]},
    {...quick,near:'false'},{...quick,start:quick.goal},{...quick,start:[1,0]}, {...quick,start:[null,0,1]}]){
    assert.equal(H.valid(c),false);assert.throws(()=>new Run(c),RangeError);
  }
  const r=new Run(quick);r.move(0,1);
  const ok=r.snapshot();
  assert.equal(Run.restore(ok,levels[0]),null);
  for(const patch of [{path:'0'},{path:'f'},{path:'11'},{path:'1g'},{path:'1'.repeat(250001)},
    {path:[]},{cursor:-1},{cursor:2},{cursor:0.5},{hinted:1},{config:null}]){
    assert.equal(Run.restore({...ok,...patch}),null);
  }
  follow(r);assert.equal(Run.restore({...r.snapshot(),path:r.path+'8'}),null);
});

test('汉诺塔 · 入口、共享脚本顺序、独立资源及按钮引用',()=>{
  const folder=path.resolve(__dirname,'../release/public/hanoi');
  const read=name=>fs.readFileSync(path.join(folder,name),'utf8');
  const html=read('index.html'),app=read('app.js');
  assert.match(html,/<title>汉诺塔<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','app.js']);
  assert.doesNotMatch(html,/\son\w+=|https?:\/\//);
  for(const name of fs.readdirSync(folder))assert.match(name,/^[a-z]+\.(html|css|js|svg)$/);
  for(const [,f] of read('style.css').matchAll(/url\(([^)]+)\)/g)){
    if(f==='/art/hanoi-cover.webp')assert.equal(fs.readFileSync(path.join(folder,'..',f)).toString('ascii',8,12),'WEBP');
    else assert.ok(read(f).includes('<svg'));
  }
  assert.match(read('cover.svg'),/viewBox="0 0 1600 1200"/);
  const ids=new Set([...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]));
  for(const [,k] of app.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.has(k)||k==='close',k);
  for(const s of ['七步小局','云路挑战','自由沙盘'])assert.ok(html.includes(s));
});

// Run the controller in memory with only its event and element contracts.
// No browser session, real data, network connection, timers or audio devices.
function controller(deny=false){
  const vm=require('node:vm');
  const folder=path.resolve(__dirname,'../release/public/hanoi');
  const listeners={},store=new Map(),nodes=new Map(),activity=[];
  const on=(name,fn)=>{listeners[name]=fn};
  function el(key){
    if(nodes.has(key))return nodes.get(key);
    const item={
      key,children:[],dataset:{},style:{setProperty(){}},classList:{add(){}},clientHeight:500,
      querySelector:el,addEventListener:on,focus(){},setAttribute(){},contains(){return true},
      set innerHTML(value){
        this.html=value;
        if(key==='board')this.children=[...value.matchAll(/data-peg="(\d)"/g)].map(([,i])=>{
          const child=el('peg'+i);child.dataset.peg=i;return child;
        });
      }
    };
    nodes.set(key,item);
    return item;
  }
  const window={Hanoi:H,addEventListener:on,ArcadeSolo:{active:v=>activity.push(v)}};
  const document={body:el('body'),getElementById:el,addEventListener:on,querySelector:s=>s==='dialog[open]'?null:el(s)};
  const localStorage={
    getItem:k=>store.get(k)??null,
    setItem(k,v){if(deny)throw Error('denied');store.set(k,v)},
    removeItem:k=>store.delete(k)
  };
  vm.runInNewContext(fs.readFileSync(path.join(folder,'app.js'),'utf8'),{
    document,window,localStorage,matchMedia:()=>({matches:true}),ResizeObserver:class {observe(){}},
    clearTimeout(){},setTimeout(){return 1}
  });
  const key=(key,code='')=>listeners.keydown({key,code,target:{},preventDefault(){}});
  const act=k=>{
    assert.ok(el('panel').html.includes('data-act="'+k+'"'),k);
    el('panel').onclick({target:{closest:()=>({dataset:{act:k}})}});
  };
  return {el,key,act,activity,store,listeners};
}

test('汉诺塔 · 控制器处理暂停、演示隔离、重做与七步结算',()=>{
  const {el,key,act,activity,listeners,store}=controller();
  assert.equal(activity.at(-1),false);
  el('quick').onclick();
  assert.equal(activity.at(-1),true);
  key('1');key('3');assert.equal(el('steps').textContent,1);
  listeners['arcade-pause']();assert.equal(activity.at(-1),false);
  key('1');key('2');assert.equal(el('steps').textContent,1);
  act('close');assert.equal(activity.at(-1),true);
  el('demo').onclick();el('next').onclick();assert.equal(el('steps').textContent,2);
  el('exit').onclick();assert.equal(el('steps').textContent,1);
  key('z','KeyZ');assert.equal(el('steps').textContent,0);
  key('y','KeyY');assert.equal(el('steps').textContent,1);
  for(const k of '123213212313')key(k);
  assert.equal(el('left').textContent,0);
  assert.equal(activity.at(-1),false);
  assert.match(el('panel').html,/★★★/);
  assert.equal(JSON.parse(store.get('hanoi.v1.best.quick')).steps,7);
  act('again');assert.equal(el('steps').textContent,0);
  listeners.blur();act('home');assert.equal(el('home').hidden,false);
});
test('汉诺塔 · 禁写时沙盘与挑战分槽续玩，关闭规则和确认重开',()=>{
  const {el,key,act,activity}=controller(true);
  el('campaign').onclick();act('stage0');el('hint').onclick();
  const [a,b]=H.solver(levels[0]).suggest(levels[0].start);
  key(String(b+1));
  assert.equal(el('steps').textContent,1);
  el('help').onclick();act('close');act('home');
  el('free').onclick();act('line');act('a0');act('more');act('enter');
  assert.equal(el('board').children.length,4);
  assert.equal(el('variant').textContent,'4 柱 · 6 盘 · 仅邻柱');
  key('2');key('1');assert.equal(el('steps').textContent,1);
  el('pause').onclick();act('home');
  el('campaign').onclick();act('stage0');assert.equal(el('steps').textContent,1);
  assert.match(el('message').textContent,/已用提示/);
  el('restart').onclick();act('yes');assert.equal(el('steps').textContent,0);
  el('pause').onclick();act('home');el('free').onclick();act('resume');
  assert.equal(el('steps').textContent,1);
  assert.equal(activity.at(-1),true);assert.equal(el('storage').hidden,false);
});
test('汉诺塔 · 自由沙盘按完整起终局分别记录步数，保留编辑方案',()=>{
  const {el,act,key,store}=controller();
  el('free').onclick();
  act('three');act('less');act('less');act('less');act('enter');
  for(const k of '121323')key(k);
  assert.equal(el('left').textContent,0);
  act('edit');act('swap');act('enter');
  for(const k of '323121')key(k);
  assert.equal(el('left').textContent,0);
  const records=JSON.parse(store.get('hanoi.v1.best.free'));
  assert.deepEqual(records.map(r=>r.steps),[3,3]);
  assert.notEqual(records[0].board,records[1].board);
  assert.deepEqual(JSON.parse(store.get('hanoi.v1.slot.free')).config.start,[2,2]);
});
