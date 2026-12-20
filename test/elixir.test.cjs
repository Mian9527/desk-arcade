'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const E=require('../release/public/elixir/engine.js');
const act=(s,...cmd)=>assert.ok(E.apply(s,cmd),JSON.stringify(cmd));
function submit(s,ok=true) {
  const ids=E.recipe(s.p), heat=E.heat(s.p,ids);
  act(s,'deliver',ok?heat:heat%3+1,...ids);
}
function replay(s) {
  const copy=E.load(E.save(s));
  assert.deepEqual(copy,s);
  return copy;
}
test('elixir | the tutorial can be solved after one sum, with separate heat and order',()=>{
  const s=E.create('lesson',345),p=s.p;
  assert.equal(E.possible(p).length,2);
  assert.deepEqual(E.advice(p).pick,{kind:'sum',ids:[0,1]});
  act(s,'sum',0,1);
  assert.equal(p.logs.at(-1).value,3);
  assert.deepEqual(E.possible(p),[[1,2,3,4]]);
  assert.deepEqual(E.recipe(p),[0,2,1]);
  assert.equal(E.heat(p,[0,2,1]),2);
  assert.deepEqual(E.feedback(p,p.truth,[0,1,3],3),[2,1,0]);
  act(s,'test',2,0,1,2);
  assert.equal(p.logs.at(-1).value,'311');
  assert.match(E.describe(p,p.logs.at(-1)),/命中 3 味，其中 1 位正确/);
  assert.equal(p.funds,3);
  act(s,'deliver',2,0,2,1);
  assert.equal(s.stage,'end');assert.equal(p.stars,3);
  assert.equal(s.score,410);assert.equal(E.apply(s,['deliver',2,0,2,1]),false);
  replay(s);
  const again=E.create('lesson',345);
  assert.equal(again.p.funds,5);assert.equal(again.score,0);
  act(again,'deliver',1,0,2,1);
  assert.equal(again.p.won,false);assert.equal(again.score,0);
});
test('elixir | five sky rules transform target order before reading public dials',()=>{
  const a=[0,1,2,3];
  const orders=[[0,1,2,3],[3,2,1,0],[1,2,3,0],[3,1,2,0],[1,0,2,3]];
  orders.forEach((seq,sky)=>{
    assert.deepEqual(E.order(a,sky),seq);
    assert.equal(E.heat({sky,pips:[1,3,2,2]},seq),[1,1,1,1,2][sky]);
  });
  assert.deepEqual(a,[0,1,2,3]);
});
test('elixir | tests narrow worlds, duplicate, sealed, invalid and overbudget actions are atomic',()=>{
  const s=E.create('story',145);
  act(s,'accept',1);
  const p=s.p,ids=E.recipe(p),fire=E.heat(p,ids);
  const [a,b]=E.range(p.n).filter(i=>i!==p.lock);
  const before=E.possible(p).length;
  act(s,'test',fire,...ids);
  assert.ok(E.possible(p).length<before);
  assert.ok(E.possible(p).some(w=>w.join()===p.truth.join()));
  for(const cmd of [['sum',a,a],['gap',p.lock,b],['exact',p.lock],['dew',a],['hint',0],
    ['exact',-1],['sum',a,6],['deliver',4,...ids],['test',fire,...ids],['deliver',2,a,b,b],
    ['deliver',1,1],['next'],[],['buy',0],{},null]) {
    const old=E.save(s);
    assert.equal(E.apply(s,cmd),false);
    assert.equal(E.save(s),old);
  }
  act(s,'exact',a);
  assert.equal(E.apply(s,['exact',b]),false);
  act(s,'hint');act(s,'hint');act(s,'hint');
  assert.equal(E.apply(s,['hint']),false);
  submit(s);
  assert.equal(p.stars,1);
});
test('elixir | replay preserves partial bottle, pins and notebook and rejects malformed saves',()=>{
  const s=E.create('quick',42);
  act(s,'hint');act(s,'exact',0);
  s.p.seq=[1,2];s.p.temp=3;s.p.pins=[0,1];s.p.marks[5]=2;
  const t=replay(s);
  submit(t);assert.equal(t.p.won,true);replay(t);
  const v=JSON.parse(E.save(s));
  for(const x of ['{','null','[]',{},'x'.repeat(40000)])assert.equal(E.load(x),null);
  for(const change of [{v:99},{mode:'oops'},{seed:1.2},{history:[['fund']]},{history:[['hint'],['exact',1000]]},{desk:null},
    ...[{seq:[1,1]},{marks:['<x>']},{temp:4},{pins:[-1,2]}].map(x=>({desk:{...v.desk,...x}}))]){
    assert.equal(E.load(JSON.stringify({...v,...change})),null);
  }
  assert.equal(E.load(JSON.stringify({...v,gold:1000})).gold,6);
});
test('elixir | equipment, scarce supplies, revival and workshop limits',()=>{
  const s=E.create('story',0);
  act(s,'buy',2);act(s,'accept',1);
  const p=s.p, f=p.funds;
  act(s,'test',1,0,1,2);assert.equal(p.funds,f);
  submit(s);act(s,'next');act(s,'buy',2);act(s,'accept',1);
  assert.equal(s.sand,1);submit(s,false);
  assert.equal(s.stage,'play');assert.equal(s.sand,0);
  assert.equal(s.p.logs.at(-1).source,'逆时');
  submit(s);assert.equal(s.p.stars,2);
  act(s,'next');act(s,'buy',0);act(s,'buy',3);
  assert.equal(E.apply(s,['buy',1]),false);
  act(s,'accept',1);
  const [a,b]=E.range(s.p.n).filter(i=>i!==s.p.lock);
  const prev=s.p.funds;
  act(s,'exact',a);act(s,'dew',b);
  assert.equal(s.p.funds,prev);assert.equal(s.dew,0);assert.equal(s.p.free,0);
  replay(s);
});
test('elixir | bankruptcy, final day failure, optional lighthouse ending and restart',()=>{
  const s=E.create('story',17);
  act(s,'accept',0);submit(s,false);act(s,'next');act(s,'accept',1);submit(s,false);
  assert.equal(s.stage,'end');assert.ok(s.rep<=0);assert.equal(s.wins,0);
  const t=E.create('story',17);
  for(let d=1;d<=8;d++) {
    if(t.lights<3&&t.gold>=E.prices(t)[5])act(t,'buy',5);
    act(t,'accept',t.wear===2?0:1);submit(t);act(t,'next');
  }
  assert.equal(t.lights,3);assert.equal(t.rep,6);
  assert.equal(E.apply(t,['buy',5]),false);
  act(t,'accept',0);
  const u=replay(t),score=t.score;
  submit(u,false);assert.equal(u.stage,'end');assert.ok(u.rep>0);assert.equal(u.p.won,false);
  submit(t);assert.equal(t.score,score+t.p.points+300);replay(t);
});
// No hidden values are read to construct this strategy. Three pairwise sums
// determine the first three rows, then each further sum resolves another row.
function solve(s) {
  const p=s.p,idx=E.range(p.n).filter(i=>i!==p.lock),[a,b,c]=idx;
  function sum(x,y) {
    const prior=p.logs.find(k=>k.kind==='sum'&&k.ids.includes(x)&&k.ids.includes(y));
    if(prior)return prior.value;
    act(s,'sum',x,y);
    return p.logs.at(-1).value;
  }
  const ab=sum(a,b),ac=sum(a,c),bc=sum(b,c),vals=[];
  vals[a]=(ab+ac-bc)/2;vals[b]=ab-vals[a];vals[c]=ac-vals[a];
  for(const i of idx.slice(3,p.n-1))vals[i]=sum(a,i)-vals[a];
  const last=p.lock<0?p.n-1:p.lock;
  vals[last]=p.n*(p.n+1)/2-vals.reduce((x,y)=>x+y,0);
  assert.deepEqual(E.possible(p),[vals]);
  assert.ok(p.funds>=0);
  const seq=E.order(p.need,p.sky).map(v=>vals.indexOf(v));
  act(s,'deliver',E.heat(p,seq),...seq);
  assert.ok(p.won);
}
test('elixir | short cases and v1 campaigns still support the original strategy',()=>{
  const seen=new Set();
  for(const seed of [0,31,137,65537,0xffffffff]) {
    solve(E.create('quick',seed));
    for(const risk of [0,1]) {
      const s=E.create('story',seed,1);
      for(let d=1;d<=9;d++) {
        act(s,'accept',risk);
        seen.add(s.p.n);solve(s);
        if(d<9)act(s,'next');
      }
      assert.equal(s.wins,9);assert.equal(s.stage,'end');replay(s);
    }
  }
  assert.deepEqual([...seen].sort(),[4,5,6,7]);
});
function investigate(s) {
  const p=s.p, observations=[];
  for(let i=0;i<=p.n;i++) {
    const visible={...p,truth:null};
    const worlds=E.possible(visible);
    const a=E.advice(visible,worlds);
    if(a.count===1) {
      assert.ok(a.flame>=1&&a.flame<=3&&!a.fixed.includes(-1));
      act(s,'deliver',a.flame,...a.fixed);
      assert.equal(p.won,true);
      return observations;
    }
    assert.ok(a.pick,'an informative public action must be affordable');
    const {kind,ids}=a.pick;
    assert.ok(E.instruments(p).includes(kind)||kind===E.single(p));
    assert.ok(!ids.includes(p.lock));
    act(s,kind,...ids);
    assert.ok(E.possible(visible).length<worlds.length);
    observations.push(kind);
  }
  assert.fail('no public solution');
}
test('elixir | 90 v2 days solve via public evidence with no gear, coins or guesses',()=>{
  const usage=new Set();
  for(const seed of [0,31,137,65537,0xffffffff])for(const risk of [0,1]){
    const s=E.create('story',seed);
    let last=[];
    for(let day=1;day<=9;day++){
      const offers=[E.offer(s,0),E.offer(s,1)];
      if(day>=4) {
        assert.notEqual(offers[0].lens,offers[1].lens);
        assert.ok(offers.every(o=>!last.includes(o.lens)));
        last=offers.map(o=>o.lens);
      }
      act(s,'accept',risk);
      const p=s.p,visible={...p,truth:null},worlds=E.possible(visible);
      assert.ok(E.deductions(visible,worlds).count>1);
      if(day>=4){
        assert.equal(E.apply(s,['sum',0,1]),false);
        assert.ok(p.logs.some(c=>c.kind==='xor'));
        const bound=E.checkPlan(visible,worlds,p.n-1);
        assert.ok(Number.isInteger(bound)&&bound<=p.n-1);
        usage.add(p.lens);
      }
      if(day>=7) {
        assert.equal(E.deductions(visible,worlds).sky,-1);
        assert.notEqual(p.fork.other,p.sky);
      }
      investigate(s);
      assert.ok(p.funds>=0);
      if(day<9)act(s,'next');
    }
    assert.equal(s.wins,9);assert.equal(s.stage,'end');replay(s);
  }
  assert.deepEqual([...usage].sort(),[1,2,3,4]);
});
const base=path.join(__dirname,'../release/public/elixir');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
test('elixir | CSP-safe resources, public chat and solo order, no external requests',()=>{
  const html=read('index.html');
  assert.match(html,/<title>星砂炼金术<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>/);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(x=>x[1]),['/chat.js','/solo.js','engine.js','art.js','game.js']);
  assert.doesNotMatch(html+read('game.js')+read('art.js'),/\bon\w+\s*=|https?:\/\/|fetch\s*\(|XMLHttpRequest|WebSocket|style="/i);
  assert.match(read('cover.svg'),/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(read('cover.svg'),/<text\b/i);
  for(const f of fs.readdirSync(base)) assert.match(f,/^[a-z]+\.(?:html|js|css|svg)$/);
});

// Exercise the real action bindings using Node stubs, without a browser or player storage.
function controls(blocked=false,store=new Map()) {
  const events={},activity=[];
  function element(name) {
    return {
      hidden:false,innerHTML:'',classList:{toggle(){}},focus(){},
      addEventListener(k,f){events[name+k]=f},
      querySelector(q){return q==='dialog[open]'?null:q==='.logs'?logs:fake}
    };
  }
  const fake=element('fake'),logs={scrollTop:0};
  const ui={shell:element('shell'),overlay:element('overlay'),notice:element('notice'),warning:element('warning')};
  const document={...element('doc'),getElementById:k=>ui[k],body:fake,hidden:false};
  const window={...element('win'),ArcadeSolo:{active(v){activity.push(v)}},scrollTo(){}};
  const localStorage={
    getItem:k=>{if(blocked)throw Error('denied');return store.get(k)},
    setItem:(k,v)=>{if(blocked)throw Error('quota');store.set(k,v)}
  };
  const sandbox=vm.createContext({window,document,localStorage,setTimeout(){},clearTimeout(){}});
  for(const file of ['engine.js','art.js','game.js'])vm.runInContext(read(file),sandbox,{filename:file});
  function click(...actions) {
    for(const action of actions) {
      const area=ui.overlay.innerHTML?'overlay':'shell';
      const tag=ui[area].innerHTML.match(new RegExp('<button[^>]*data-act="'+action+'"[^>]*>'));
      assert.ok(tag,action);assert.doesNotMatch(tag[0],/disabled/);
      events[area+'click']({target:{closest:()=>({dataset:{act:action}})}});
    }
  }
  return {click,ui,events,activity,document,store};
}
test('elixir | bound controls for first run, keyboard, pause, storage denial and replay',()=>{
  const {click,ui,activity,events,document}=controls(true);
  const key=(code,key,blocked=false)=>events.winkeydown({code,key,target:{closest:()=>blocked},preventDefault(){}});
  assert.equal(ui.warning.hidden,false);
  assert.match(ui.shell.innerHTML,/href="\/"/);assert.equal(activity.at(-1),false);
  click('audio','short');assert.equal(activity.at(-1),true);
  click('pin-0','pin-1','sum','mark-0','mark-0');
  assert.match(ui.shell.innerHTML,/露珀 ＋ 雪翎 ＝ 3/);
  key('Digit1','1',true);key('KeyB','b');
  assert.doesNotMatch(ui.shell.innerHTML,/data-act="remove-0" class="slot"  /);
  key('Digit1','1');key('Digit3','3');key('Digit2','2');key('KeyW','w');
  click('test','deliver');assert.equal(activity.at(-1),false);
  events['winarcade-pause']();assert.match(ui.overlay.innerHTML,/炉火已暂停/);
  click('close');events.winblur();assert.equal(activity.at(-1),false);
  click('close');document.hidden=true;events.docvisibilitychange();
  assert.match(ui.overlay.innerHTML,/继续调制/);document.hidden=false;
  click('close','pause','home','short','deliver','finish');
  assert.equal(activity.at(-1),false);
  assert.match(ui.shell.innerHTML,/交付成功/);
  click('quick','hint','hint','hint','pause','home','lesson','replace-lesson');
  assert.match(ui.shell.innerHTML,/初见委托/);
});
test('elixir | workshop resume after reload, slots independent and actions persist',()=>{
  const {click,ui,store}=controls();
  click('short','add-1','pause','home','long','buy-0','accept-1','add-0','heat-3','mark-2');
  assert.match(ui.shell.innerHTML,/免费鉴定/);
  assert.equal(E.load(store.get('elixir.v1.story')).p.marks[2],1);
  const r=controls(false,store);
  assert.match(r.ui.shell.innerHTML,/继续工坊/);
  r.click('long');
  assert.match(r.ui.shell.innerHTML,/data-act="heat-3" class="lit"/);
  const p=E.load(store.get('elixir.v1.story')).p;
  const seq=E.recipe(p);
  r.click('clear',...seq.map(i=>'add-'+i),'heat-'+E.heat(p,seq),'deliver','finish','next');
  assert.match(r.ui.shell.innerHTML,/第 2 日/);
  r.click('pause','home','short');
  assert.deepEqual(E.load(store.get('elixir.v1.quick')).p.seq,[1]);
  assert.ok([...store.keys()].every(k=>k.startsWith('elixir.v1.')));
});
test('elixir | late-game hints only use public evidence, daily funding and star limits hold',()=>{
  const s=E.create('story',31);
  for(let d=1;d<=9;d++) {
    act(s,'accept',1);
    const p=s.p;
    if(d===3) {
      const cash=s.gold, funds=p.funds;
      for(let i=0;i<3;i++)act(s,'fund');
      assert.equal(s.gold,cash-9);
      assert.equal(p.funds,funds+3);
      assert.equal(E.apply(s,['fund']),false);
    }
    for(let k=0;k<8;k++) {
      const advice=E.advice(p);
      assert.deepEqual(advice,E.advice({...p,truth:null}));
      if(!advice.pick) {
        assert.equal(advice.count,1);
        assert.deepEqual(advice.fixed,E.recipe(p));
        break;
      }
      const count=E.possible(p).length;
      act(s,advice.pick.kind,...advice.pick.ids);
      assert.ok(E.possible(p).length<count);
    }
    assert.deepEqual(E.advice(p).fixed,E.recipe(p));
    act(s,'hint');act(s,'hint');
    submit(s);
    assert.equal(p.stars,2);
    if(d<9)act(s,'next');
  }
  replay(s);
});

function unchanged(s,...cmd) {
  const before=JSON.stringify(s);
  assert.equal(E.apply(s,cmd),false,cmd.join());
  assert.equal(JSON.stringify(s),before,'illegal moves cannot change the ledger');
}
function day(s,risk=0) {
  act(s,'accept',risk);submit(s);act(s,'next');
}
function workshop(seed,number) {
  const s=E.create('story',seed);
  while(s.day<number)day(s,s.wear===2?0:1);
  return s;
}
test('elixir | three chapters, exclusive partners, nonretroactive stamps and payment once',()=>{
  const s=E.create('story',0);
  assert.deepEqual([1,4,7].map(day=>E.partners({...s,day})),[[3,0],[1,5],[2,4]]);
  unchanged(s,'sign',2);
  act(s,'sign',0);
  assert.equal(s.gold,2);
  unchanged(s,'sign',3);
  assert.equal(E.offer(s,1).funds,5);
  day(s,1);
  assert.deepEqual(s.pact.hits,[1]);
  unchanged(s,'sign',0);
  act(s,'accept',1);
  const gold=s.gold,score=s.score;
  submit(s);
  assert.equal(s.p.bonus,14);assert.equal(s.gold,gold+s.p.payout);
  assert.equal(s.score,score+s.p.points);
  assert.deepEqual(s.completed,[0]);
  assert.equal(s.p.payout,s.p.reward+s.p.sale+14);
  replay(s);
  act(s,'next');act(s,'accept',1);submit(s);
  assert.equal(s.p.bonus,undefined);assert.deepEqual(s.completed,[0]);
  act(s,'next');assert.equal(s.pact,null);
  day(s,0);act(s,'sign',1);assert.deepEqual(s.pact.hits,[]);
  assert.equal(E.offer(s,0).reward,8);
  day(s,0);day(s,0);assert.deepEqual(s.completed,[0,1]);
  const cost=E.prices(s)[3];
  act(s,'sign',4);assert.equal(E.prices(s)[3],cost-1);
  day(s,0);day(s,0);assert.deepEqual(s.pact.hits,[0]);
  act(s,'accept',1);assert.equal(E.eligible(s),true);
  submit(s);
  assert.deepEqual(s.completed,[0,1,4]);
  assert.equal(s.stage,'end');replay(s);
});
test('elixir | restrictive pledges, trial exemption, stamp expiry and top-up accounting',()=>{
  const s=E.create('story',0);
  act(s,'sign',3);act(s,'accept',0);
  const known=s.p.logs[0].ids[0],a=E.range(4).find(i=>i!==known);
  assert.equal(E.cost(s.p,'exact'),1);
  act(s,'exact',a);assert.equal(E.cost(s.p,'exact'),3);
  act(s,'test',1,0,1,2);
  assert.equal(E.eligible(s),false);submit(s);
  assert.deepEqual(s.pact.hits,[]);
  act(s,'next');day(s);unchanged(s,'sign',3);
  act(s,'accept',0);submit(s,false);
  assert.deepEqual(s.completed,[]);assert.equal(s.rep,3);
  act(s,'next');assert.equal(s.pact,null);
  const t=E.create('story',2);
  act(t,'sign',2);act(t,'accept',0);
  assert.equal(E.eligible(t),true,'free starting testimony is not an investigation');
  const funds=t.p.funds;
  act(t,'test',2,1,0,3);
  assert.equal(t.p.funds,funds);
  assert.equal(E.eligible(t),true);
  act(t,'exact',E.range(4).find(i=>i!==t.p.logs[0].ids[0]));
  assert.equal(E.eligible(t),false);
  const b=E.create('story',1);
  act(b,'sign',5);day(b);
  act(b,'accept',1);
  const row=E.range(5).find(i=>i!==b.p.lock);
  act(b,'exact',row);
  assert.equal(b.p.funds,1);
  act(b,'fund');assert.equal(b.p.funds,2);assert.equal(E.eligible(b),false);
  submit(b);act(b,'next');unchanged(b,'sign',5);
  act(b,'accept',0);submit(b);assert.equal(b.p.bonus,12);
  replay(b);
});
test('elixir | urgent repairs, free recovery, insufficient funds and classic costs',()=>{
  const s=E.create('story',88);
  day(s,1);day(s,1);
  assert.equal(s.wear,2);assert.equal(E.offer(s,1).repair,10);
  const t=replay(s),cash=t.gold;
  act(t,'accept',1);assert.equal(t.gold,cash-10);assert.equal(t.wear,1);
  replay(t);
  while(s.gold>=10){
    const item=E.prices(s).findIndex((x,i)=>i<3&&x&&x<=s.gold);
    if(item<0)break;
    act(s,'buy',item);
  }
  if(s.gold>=10)act(s,'buy',4);
  assert.ok(s.gold<10);
  unchanged(s,'accept',1);
  const left=s.gold;
  act(s,'accept',0);
  assert.equal(s.gold,left);assert.equal(s.wear,0);
  const legacy=E.create('story',88,1);
  day(legacy,1);day(legacy,1);
  assert.equal(E.offer(legacy,1).repair,0);
  assert.equal(E.partners(legacy).length,0);
  unchanged(legacy,'sign',0);
  act(legacy,'buy',5);
  assert.equal(E.prices(legacy)[5],18);
  assert.equal(legacy.flame,0);replay(legacy);
});
test('elixir | each lamp grants a single irreversible service, preserving ending progress',()=>{
  const s=workshop(0,5);
  act(s,'buy',0);act(s,'buy',5);
  assert.equal(s.flame,1);assert.equal(s.lights,1);
  assert.equal(E.prices(s)[5],24);
  const t=replay(s);
  unchanged(t,'transfer',0,0);unchanged(t,'transfer',1,0);unchanged(t,'transfer',0,3);
  act(t,'transfer',0,2);assert.deepEqual(t.gear,[0,0,1]);
  unchanged(t,'transfer',2,1);
  assert.equal(t.flame,0);assert.equal(t.lights,1);replay(t);
  unchanged(s,'relight');
  act(s,'accept',0);unchanged(s,'illuminate');submit(s,false);
  act(s,'next');const u=replay(s);
  assert.equal(t.rep,6);assert.equal(u.rep,4);
  act(u,'relight');assert.equal(u.rep,6);assert.equal(u.lights,1);unchanged(u,'relight');
  day(s);act(s,'accept',1);
  assert.equal(E.deductions(s.p).sky,-1);
  act(s,'illuminate');
  assert.equal(E.deductions(s.p).sky,E.skyFor(s.p));
  assert.equal(s.p.logs.at(-1).source,'港灯');
  unchanged(s,'illuminate');
  assert.equal(s.flame,0);assert.equal(s.lights,1);
  replay(s);
});
test('elixir | advanced mirrors, single-sample caps and silver dew cannot bypass the seal',()=>{
  const s=workshop(6,4);
  act(s,'buy',0);act(s,'buy',0);act(s,'buy',3);act(s,'buy',3);
  act(s,'accept',1);
  const p=s.p,[i,j,k]=E.range(p.n).filter(v=>v!==p.lock);
  unchanged(s,'exact',i);unchanged(s,'twin',p.lock);unchanged(s,'dew',p.lock);
  const cash=p.funds;
  act(s,'dew',i);assert.equal(p.logs.at(-1).value,p.truth[i]);
  unchanged(s,'dew',j);
  act(s,'twin',j);
  const mirror=p.logs.at(-1);
  assert.equal(mirror.value,Math.min(p.truth[j],p.n+1-p.truth[j]));
  assert.match(E.describe(p,mirror),/镜像读数/);
  assert.equal(p.funds,cash);
  assert.equal(p.direct,0);assert.equal(s.dew,1);
  unchanged(s,'twin',k);replay(s);
});
