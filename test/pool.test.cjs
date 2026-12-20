'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const E=require('../release/public/pool/engine.js');
const root=path.resolve(__dirname,'../release/public/pool');
const source=file=>fs.readFileSync(path.join(root,file),'utf8');
const play=(s,input)=>E.settle(s,E.simulate(s,input));
const reload=s=>E.restore(JSON.stringify(s));
function judge(s,first,down=[],rails=[2]){
  return E.settle(s,{
    first,down:down.map(n=>({n,hole:2})),rails:new Set(rails),cushion:!!rails.length,
    balls:s.balls.map(b=>({...b,out:down.includes(b.n)}))
  });
}

test('三角形球堆、后角异色、黑八居中，真实开球可破局',()=>{
  for(let t=0;t<3;t++){
    const s=E.create('match',1,0,132+t);
    s.t=t;
    assert.equal(s.balls[5].n,8);
    assert.notEqual(E.group(s.balls[11].n),E.group(s.balls[15].n));
    assert.deepEqual(reload(s),s);
    const input=E.hint(s),m=E.simulate(s,input);
    assert.equal(m.first,s.balls[1].n);
    assert.ok(m.rails.size>=4||m.down.length);
    assert.ok(m.age<3300);
    const after=E.settle(s,m);
    assert.equal(after.hand,false);
    assert.deepEqual(after.groups,[0,0]);
    assert.deepEqual(reload(after),after);
    assert.equal(s.shots,0);
  }
});

test('开球四球碰库、白球落袋、黑八复位与自由球边界',()=>{
  const s=E.create('duo');
  assert.ok(!E.place(s,0,251,250));
  assert.ok(E.place(s,0,150,180));
  const weak=judge(s,2,[],[2,3,3,4]);
  assert.equal(weak.turn,1);assert.ok(weak.hand);
  assert.ok(!judge(s,2,[],[1,2,3,4]).hand);
  assert.ok(E.place(weak,0,680,200));
  for(const [x,y] of [[750,250],[500,12],[-2,400],[NaN,40],[1001,30],[55,Infinity]]){
    assert.ok(!E.place(weak,0,x,y));
  }
  assert.ok(!E.place(weak,2,300,200));
  const eight=judge(s,3,[8]);
  assert.equal(eight.turn,0);assert.ok(E.get(eight.balls,8));
  assert.equal(eight.winner,-1);
  const scratch=judge(s,3,[8,0]);
  assert.ok(scratch.hand&&reload(scratch));
  assert.equal(scratch.turn,1);
  assert.equal(scratch.balls.length,16);
});

test('分组顺序、错碰、空杆、无库、误进对方球与续杆',()=>{
  const s=E.create('duo');s.breaking=false;
  const a=judge(s,2,[11,4],[]);
  assert.deepEqual(a.groups,[2,1]);
  assert.equal(a.turn,0);
  assert.equal(a.run,1);
  assert.equal(judge(s,8,[1]).hand,true);
  assert.deepEqual(judge(s,8,[1]).groups,[0,0]);
  assert.ok(judge(a,2,[10]).hand);
  assert.ok(judge(a,-1).hand);
  assert.ok(judge(a,13,[],[]).hand);
  assert.ok(judge(a,15,[0,15]).hand);
  const b=judge(a,10,[3]);
  assert.equal(b.turn,1);assert.equal(b.hand,false);
  const c=judge(a,13,[15,12]);
  assert.equal(c.turn,0);assert.equal(c.run,3);assert.equal(c.best,3);
});

test('黑八必须另起一杆；早进、同进、白球同落、首碰错误均输',()=>{
  const s=E.create('duo');s.breaking=false;
  assert.equal(judge(s,1,[8]).winner,1);
  const a=judge(s,1,[1,2,3,4,5,6]);
  assert.equal(judge(a,7,[7,8]).winner,1);
  const b=judge(a,7,[7]);
  assert.deepEqual(E.targets(b).map(b=>b.n),[8]);
  assert.equal(judge(b,8,[8,0]).winner,1);
  assert.equal(judge(b,10,[8]).winner,1);
  const won=judge(b,8,[8]);
  assert.equal(won.winner,0);assert.deepEqual(won.score,[1,0]);
  assert.deepEqual(reload(won),won);
  assert.equal(E.next(won,1),null);
});

test('五关参考解在整数力度下可行，第三关杆法改变下一杆通路',()=>{
  for(let i=0;i<E.drills.length;i++){
    let s=E.create('drill',1,i);
    while(s.winner===-1){
      const p=E.hint(s);
      p.p=Math.round(p.p*100)/100;
      if(i===2&&!s.shots)p.y=1;
      if(i===3&&!s.shots){p.a=Math.atan2(-1,2);p.p=.45}
      const next=play(s,p);
      assert.deepEqual(play(reload(s),p),next);
      assert.deepEqual(reload(next),next);
      s=next;
    }
    assert.equal(s.winner,0,'第 '+(i+1)+' 关');
    assert.ok(s.shots<=E.drills[i][2]);
  }
  const s=E.create('drill',1,2);
  assert.equal(E.options(play(s,{...E.hint(s),p:.25})).length,0);
  assert.equal(play(s,{a:Math.PI,p:.1}).winner,1);
  const first=E.create('drill');
  assert.equal(judge(first,8).winner,1);
});

test('跟杆、缩杆、侧塞、库边反弹、袋口和预览',()=>{
  const s=E.create('drill',1,1),aim=E.hint(s);
  assert.equal(E.preview(s,aim).end.hit.n,1);
  const xs=[-1,0,1].map(y=>play(s,{...aim,y}).balls[0].x);
  assert.ok(xs[0]+60<xs[1]&&xs[1]+60<xs[2]);
  const u=E.create('practice');
  u.balls=[{n:0,x:250,y:250},{n:8,x:850,y:430}];
  for(const x of [-1,1]){
    const p={a:-Math.PI/2,x,p:.28,y:0};
    const v=E.preview(u,p);
    assert.ok((v.after.x-250)*x>0);
    assert.ok((play(u,p).balls[0].x-250)*x>100);
  }
  assert.ok(E.place(u,0,500,200));
  const scratch=E.simulate(u,{a:-Math.PI/2,p:.3});
  assert.deepEqual(scratch.down,[{n:0,hole:1}]);
  const restored=E.settle(u,scratch);
  assert.equal(restored.turn,0);assert.ok(E.get(restored.balls,0));
  assert.ok(E.place(restored,8,800,250));
  assert.equal(judge(restored,8,[8]).winner,-1);
});

test('巡回交替开球、选择桌型、五局三胜、保存过渡状态和重开',()=>{
  let s=E.create('tour');
  for(const [round,winner] of [1,0,1,0,0].entries()){
    assert.equal(s.turn,round%2);
    assert.equal(s.level,round<2?1:2);
    s.breaking=false;s.turn=winner;s.groups=[1,2];
    s.balls=s.balls.filter(b=>!E.group(b.n)||E.group(b.n)!==s.groups[winner]);
    const ended=judge(s,8,[8]);
    assert.equal(ended.winner,winner);
    assert.deepEqual(reload(ended),ended);
    if(round===4){
      assert.deepEqual(ended.score,[3,2]);assert.equal(E.next(ended,1),null);
    }else{
      const fast=E.next(reload(ended),1),slow=E.next(reload(ended),2);
      assert.deepEqual(fast.balls,slow.balls);
      assert.notDeepEqual(play(fast,E.hint(fast)).balls,play(slow,E.hint(slow)).balls);
      assert.equal(E.next(ended,0),null);
      s=round%2?slow:fast;
    }
  }
  assert.deepEqual(E.create('tour').score,[0,0]);
});

test('三档电脑按实际物理完成整局，每杆停稳、球号唯一且能续玩',()=>{
  for(const level of [0,1,2]){
    let s=E.create('match',level,0,123),seed=97;
    const rng=()=>((seed=seed*16807%2147483647)/2147483647);
    while(s.winner<0&&s.shots<45){
      const p=E.bot(s,rng);
      assert.ok(Number.isFinite(p.a)&&p.p>0&&p.p<=1);
      if(s.hand)assert.ok(E.place(s,0,p.c.x,p.c.y));
      const m=E.simulate(s,p);
      assert.ok(m.done&&m.age<3300);
      s=E.settle(s,m);
      assert.deepEqual(reload(s),s);
    }
    assert.ok(s.winner!==-1);
    assert.equal(s.reason,'合法打进黑八');
  }
});

test('防损坏存档和越界值',()=>{
  for(const invalid of [null,'','{}','{','[]','null',' '.repeat(20000)])assert.equal(E.restore(invalid),null);
  for(const change of [s=>s.groups=[1,1],s=>s.t=4,s=>s.turn=-1,s=>s.mode='bad',
    s=>s.balls[0].x=NaN,s=>s.balls.push(s.balls[0]),s=>s.balls[1].out=true,
    s=>s.balls[1].y=-55,s=>s.score=[5,5],s=>s.balls=[],s=>s.balls[0].n=2]){
    const s=E.create();change(s);assert.equal(reload(s),null);
  }
});

test('静态入口、共享脚本、CSP 与封面',()=>{
  const html=source('index.html');
  assert.match(html,/<title>八球台球<\/title>/);
  assert.match(html,/href="\/"/);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:\/\//i);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),
    ['/chat.js','/solo.js','engine.js','table.js','game.js']);
  assert.ok(!/<text|<image|<script/.test(source('cover.svg')));
  for(const file of fs.readdirSync(root))assert.match(file,/^[a-z]+\.(html|js|css|svg)$/);
  const js=source('game.js');
  for(const [,id] of js.matchAll(/\$\('([a-z]+)'\)/g))assert.ok(html.includes('id="'+id+'"'),id);
  assert.doesNotMatch(js,/\b(fetch|WebSocket|eval|innerHTML)\b/);
});

// Pure Node controller harness. These shims check state and control flow only.
function session(data=new Map(),blocked=false){
  const events={},active=[];
  let tick,time=0,draws=0;
  const noop=()=>{};
  const ctx=new Proxy({drawImage(){draws++},createLinearGradient:()=>({addColorStop:noop}),
    createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]||noop});
  function element(){
    return {open:false,hidden:false,children:[],style:{setProperty:noop},firstElementChild:{style:{}},
      classList:{toggle:noop,add:noop},addEventListener:noop,focus:noop,closest:()=>null,
      getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:1120,height:620}),
      setPointerCapture:noop,showModal(){this.open=true},close(){this.open=false},
      replaceChildren(){this.children=[]},append(...nodes){this.children.push(...nodes);this.firstElementChild=this.children[0]}};
  }
  const ids=Object.fromEntries([...source('index.html').matchAll(/id="([a-z]+)"/g)].map(m=>[m[1],element()]));
  const env={
    requestAnimationFrame(fn){tick=fn},performance:{now:()=>time},
    document:{getElementById:id=>ids[id],querySelector:q=>ids[q.slice(1)],createElement:element,
      addEventListener:(k,fn)=>{events[k]=fn}},
    localStorage:{
      getItem(k){if(blocked)throw Error('blocked');return data.get(k)??null},
      setItem(k,v){if(blocked)throw Error('blocked');data.set(k,v)}
    },
    ArcadeSolo:{active:on=>active.push(on)},addEventListener:(k,fn)=>{events[k]=fn}
  };
  env.window=env;
  vm.createContext(env);
  for(const name of ['engine.js','table.js','game.js'])vm.runInContext(source(name),env,{filename:name});
  function frames(count=1){while(count--){time+=50;tick(time)}}
  function click(key){
    const button=ids[key]||ids.choices.children.find(el=>el.textContent.includes(key));
    assert.ok(button&&!button.disabled,key+' 应可点击');
    button.onclick({});
  }
  return {click,frames,events,ids,active,data,draws:()=>draws};
}

test('第一关默认瞄准、暂停冻结、结算、末杆回看和重试',()=>{
  const {ids,frames,events,click,data,active,draws}=session();
  click('quick');click('最后一颗');frames();
  assert.equal(ids.percent.textContent,'25%');
  assert.ok(draws()>0);assert.equal(active.at(-1),true);
  click('fire');frames(3);events['arcade-pause']();frames(65);
  assert.equal(active.at(-1),false);assert.equal(ids.heading.textContent,'已暂停');
  click('继续游戏');frames(70);
  assert.equal(ids.heading.textContent,'残局破解');assert.equal(active.at(-1),false);
  const before=data.get('pool.v1.stats');
  click('回看末杆');frames(100);
  assert.equal(ids.heading.textContent,'残局破解');assert.equal(data.get('pool.v1.stats'),before);
  click('下一关');frames();assert.match(ids.round.textContent,/留在原地/);
  click('fire');frames(100);click('pause');click('重新打本局');frames();
  assert.equal(JSON.parse(data.get('pool.v1.drill')).s.shots,0);
});

test('摆球、移动白球、实际开球、续玩、存档隔离和禁写降级',()=>{
  const {ids,click,events,frames,data}=session();
  click('match');click('同屏双人');click('edit');
  ids.table.onpointerdown({type:'pointerdown',pointerId:1,button:0,clientX:239,clientY:310,currentTarget:ids.table});
  ids.table.onlostpointercapture();click('edit');
  click('fire');frames(120);events.blur();
  const value=data.get('pool.v1.duo');
  assert.equal(JSON.parse(value).s.shots,1);
  assert.equal(JSON.parse(value).h.s.balls[0].x,179);
  click('返回主菜单');click('practice');frames();
  click('pause');click('只留黑八');frames();
  assert.equal(JSON.parse(data.get('pool.v1.practice')).s.balls.length,2);
  assert.equal(data.get('pool.v1.duo'),value);
  const next=session(data);
  next.click('resume');next.click('同屏双人');next.frames();
  next.click('review');next.frames(180);
  assert.equal(next.ids.sheet.open,false);
  assert.equal(JSON.parse(data.get('pool.v1.duo')).s.shots,1);
  const limited=session(data,true);
  limited.click('tour');limited.click('开始挑战');limited.frames();
  limited.click('fire');limited.frames(110);
  limited.click('pause');limited.click('返回主菜单');
  assert.equal(limited.ids.resume.hidden,false);
  assert.match(limited.ids.storage.textContent,/不可用/);
});

test('自由练习的落点与实际模拟一致，撤杆与纪录回看不篡改局面',()=>{
  const s=E.create('practice'),p={a:.012,p:.89,x:.4,y:-.6};
  const before=E.copy(s),trace=E.trace(s,p),after=E.simulate(s,p);
  assert.deepEqual(s,before);
  assert.ok(trace.path.length>2);
  assert.deepEqual(trace.path.at(-1),{x:after.balls[0].x,y:after.balls[0].y});
  assert.equal(trace.scratch,!!after.balls[0].out);
  const {click,frames,data,ids}=session();
  click('practice');frames();assert.equal(ids.guide.textContent,'走位预演');
  click('fire');frames(120);click('pause');click('撤回上一杆');frames();
  assert.equal(JSON.parse(data.get('pool.v1.practice')).s.shots,0);
  click('fire');frames(120);click('pause');click('返回主菜单');
  const value=data.get('pool.v1.practice');
  click('records');click('回看 · 自由练习');frames(160);
  assert.equal(ids.heading.textContent,'本机纪录');
  assert.equal(data.get('pool.v1.practice'),value);
});
