'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const c=require('../release/public/colony/engine.js');

test('入口路径、脚本顺序、资源隔离和 4:3 独立封面',()=>{
  const dir=path.resolve(__dirname,'../release/public/colony');
  const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
  for(const f of fs.readdirSync(dir))assert.match(f,/^[a-z]+\.(js|css|html|svg)$/);
  const html=read('index.html');
  assert.match(html,/<title>极夜基地<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.doesNotMatch(html,/\bon\w+\s*=|<script(?! defer src=)|https?:/i);
  for(const [,f] of html.matchAll(/(?:href|src)="([a-z]+\.[a-z]+)"/g))assert.ok(read(f).length);
  const game=read('game.js');
  for(const signal of ['arcade-pause','visibilitychange','blur','ArcadeSolo','colony-'])assert.ok(game.includes(signal));
  assert.doesNotMatch(game,/fetch\(|WebSocket|XMLHttpRequest|KeyB/);
  assert.match(read('cover.svg'),/viewBox="0 0 960 720"/);
  assert.doesNotMatch(read('cover.svg'),/<(?:text|image|script)\b/);
});

test('预报与结算一致，专业技能、断电休整、疲劳减半与强休',()=>{
  const s=c.start('short',7);
  const x=c.estimate(s);
  assert.deepEqual(x.delta,{heat:5,food:1,hope:3,mat:4,rp:5});
  assert.equal(c.act(s,'power',0,1),false);
  assert.ok(c.act(s,'power',2,-1));
  assert.equal(c.estimate(s).net.rp,0);
  assert.ok(c.act(s,'power',0,1));
  assert.equal(c.estimate(s).net.heat,11);
  s.fat[0]=3;
  assert.equal(c.estimate(s).net.heat,7);
  const before=structuredClone(s),p=c.estimate(s);
  const forecast=c.forecast(s,2);
  assert.ok(c.act(s,'next'));
  assert.deepEqual(c.forecast(s),forecast);
  for(const k of c.keys)assert.equal(s[k],before[k]+p.delta[k]);
  assert.equal(s.fat[2],0);
  assert.equal(s.crew[0],4);
  assert.equal(c.act(s,'job',0,1),false);
  assert.ok(c.act(s,'next'));
  assert.equal(s.fat[0],2);
});

test('建设、科技分支、紧急操作的前置与扣费不可重复',()=>{
  const s=c.start('long',1);
  s.rp=s.mat=50;
  assert.equal(c.act(s,'tech',1),false);
  assert.ok(c.act(s,'tech',0));
  assert.ok(c.act(s,'tech',1));
  assert.equal(s.rp,32);
  assert.equal(c.act(s,'tech',0),false);
  assert.ok(c.act(s,'build',0));
  assert.equal(c.forecast(s).grid,6);
  assert.equal(c.act(s,'build',0),false);
  assert.ok(c.act(s,'supply',0));
  assert.equal(s.mat,36);
  assert.equal(c.act(s,'supply',2),false);
  assert.equal(c.act(s,'signal'),false);
  assert.equal(c.act(s,'city',0),false);
  assert.equal(c.act(s,'trip',3,3),false);
});

test('同夜远征与紧急电讯按序处理，抉择前后均能完整续玩',()=>{
  const g=c.game('long',3);
  assert.ok(g.run('trip',0,1));
  assert.equal(g.run('job',1,2),false);
  assert.equal(g.run('trip',1,3),false);
  g.run('next');
  const h=c.restore(g.save());
  assert.deepEqual(h.state,g.state);
  h.run('next');
  assert.deepEqual(h.state.queue,[0,4]);
  assert.equal(h.run('next'),false);
  assert.equal(h.run('choose',2),false);
  h.run('choose',0);
  const r=c.restore(h.save());
  assert.deepEqual(r.state,h.state);
  assert.ok(r.run('choose',0));
  assert.equal(r.state.fat[1],4);
  assert.equal(r.run('trip',0,3),false);
  assert.deepEqual(c.restore(r.save()).state,r.state);
});

test('末夜拒绝超期出发，暴雪计费，最后一条返航电讯完成后才结算',()=>{
  const s=c.start();
  s.night=7;s.heat=99;
  assert.equal(c.act(s,'trip',0,0),false);
  assert.deepEqual(c.routeCost(s,0,3),{nights:1,food:3,heat:5});
  assert.ok(c.act(s,'trip',0,3));
  c.act(s,'next');
  assert.equal(s.result,null);
  c.act(s,'choose',0);
  assert.equal(s.result.title,'破冰船的灯火');
  assert.equal(c.act(s,'next'),false);
});

test('资源极低时仍有救援选项，强休代价生效',()=>{
  for(let id=0;id<13;id++){
    const s=c.start('long');
    Object.assign(s,{heat:1,hope:1,rp:0,mat:0,food:0,queue:[id]});
    const index=c.dilemma(s).choices.findIndex(o=>c.allowed(s,o));
    assert.ok(index>=0);
    assert.ok(c.act(s,'choose',index));
    if(id===8)assert.deepEqual(s.fat,[4,4,4,4,4]);
  }
});

test('低温、饥饿、缺失信标分别给出失败原因，重新开局不继承状态',()=>{
  const s=c.start('long',2);
  s.heat=1;s.power=[0,0,0];s.food=0;
  assert.equal(c.estimate(s).cold,8);
  assert.equal(c.estimate(s).hunger,12);
  c.act(s,'next');
  assert.match(s.result.reason,/冻结/);
  const h=c.start('short',1);
  h.food=0;h.hope=1;h.power[1]=0;
  c.act(h,'next');
  assert.match(h.result.reason,/缺粮/);
  const b=c.start('hard',1);
  b.night=14;b.heat=99;
  c.act(b,'next');
  assert.match(b.result.reason,/信标/);
  assert.equal(c.start('hard',1).night,1);
  assert.equal(c.start('hard',1).result,null);
});

test('拒绝越界指令、非法存档与不可能的调度，反复调整仅保存最终排班',()=>{
  const g=c.game();
  const before=g.save();
  for(const cmd of [['job',5,2],['power',1,2],['power',NaN,-1],['tech',-1],['city',3],['choose',0],['trip',2,8],['job',0,'2']])assert.equal(g.run(...cmd),false);
  assert.equal(g.save(),before);
  for(let i=0;i<30;i++)g.run('job',1,i%4);
  assert.equal(JSON.parse(g.save())[3].length,1);
  assert.deepEqual(c.restore(g.save()).state,g.state);
  for(const raw of ['','{','null','{}','[1,"__proto__",1,[]]','[1,"short",1,[["tech",0,null]]]','[1,"long",2,[["plan",0,1,2,3,4,3,3,3]]]','[1,"hard",1,[["next",{},1]]]','x'.repeat(20001)])assert.equal(c.restore(raw),null);
});

// Reference policy uses only public actions. It never resets a bad night.
function play(mode,seed,route,{paths=[0,0,0,0],idle=25,version=2,check=()=>{}}={}){
  const g=c.game(mode,seed,version),s=g.state,run=g.run;
  const hard=mode==='hard',long=mode==='long';
  const convoy=!!s.convoy;
  const priority=[[0,1],[0,1],[1,0],[1,0],[2,1,0],[2,1,0],[2,0,1],
    convoy?[1,2,0]:[0,2,1],[3,2,0,1],[1,2,0],[2,1,0],[1,2],[0,1]];
  while(!s.result){
    if(s.queue.length){
      const choices=c.dilemma(s).choices;
      const i=priority[s.queue[0]].find(i=>c.allowed(s,choices[i]));
      assert.ok(run('choose',i??choices.length-1));
      continue;
    }
    if(s.night>=idle){assert.ok(run('next'));continue}
    const grid=c.forecast(s).grid;
    run('tech',route==='heat'?0:3);
    if(!hard||s.signal===3){
      for(const id of (route==='heat'?[1,3,6,4,2,7,8,5]:[6,7,0,1,8,4,5,2]))run('tech',id);
      run('build',1);
      if(s.built.includes(1))run('build',0);
      if(s.built.includes(0))run('build',2);
    }
    if(long&&s.night>=17)for(let i=0;i<3;i++)run('city',i);
    if(hard)run('signal');
    if(hard&&s.night===1)run('trip',0,3);
    if(long&&s.night>=6&&s.night%3===0)run('trip',s.found.length,3);
    const p=[Math.min(3,grid-1),1,0];
    if(grid<4&&hard&&s.heat<60){p[1]=0;p[0]++}
    if(grid>4)p[2]=grid-4;
    if((hard?s.rp<12&&s.signal<3:s.heat>40)&&!p[2]&&grid>=3){p[0]--;p[2]++}
    if(s.heat>80&&p[0]===3&&p[2]<3){p[0]--;p[2]++}
    if(convoy&&s.night>11&&p[2]>1){p[1]++;p[2]--}
    for(const dir of [-1,1])for(let j=0;j<3;j++){
      while((p[j]-s.power[j])*dir>0)assert.ok(run('power',j,dir));
    }
    for(let i=0;i<5;i++)run('job',i,i);
    if(!p[2])run('job',2,0);
    if(!p[1])run('job',1,0);
    if(s.heat<50||s.fat[0]>=3)run('job',4,0);
    else if(hard&&s.signal<3)run('job',4,3);
    if(convoy&&s.night>10&&s.heat>70&&s.mat<36&&s.hope>36)run('job',4,3);
    if(convoy?s.food<12&&s.heat>40:s.food<3&&s.heat>30)run('job',4,1);
    if(s.heat+c.estimate(s).net.heat<14)run('supply',0);
    if(!hard&&s.food<(convoy&&s.night>=9?20:7))run('supply',1);
    if(convoy&&s.night>=9){
      const n=c.sector(s),way=paths[n],v=c.legView(s,n,way);
      if(!v.leg.arrived){
        const options=[[0,v.tile],[1,0],...[4,3,2,0,1].map(i=>[0,i]),[2,0]];
        const order=options.map(([method,who])=>c.orderInfo(s,way*3+method,who)).find(o=>o&&!o.reason);
        if(order)assert.ok(run('escort',order.code,order.who));
      }
    }
    check(g);
    assert.ok(run('next'));
    for(const [i,k] of c.keys.entries())assert.ok(s[k]>=0&&s[k]<=c.caps[i]);
    if([5,12,18].includes(s.night))assert.deepEqual(c.restore(g.save()).state,s);
  }
  assert.deepEqual(c.restore(g.save()).state,s);
  return s;
}

test('公开操作参考解可达短局、两种长线结局及缺电挑战',()=>{
  for(const route of ['heat','farm']){
    const a=play('short',2,route),b=play('long',0,route),d=play('hard',0,route);
    assert.equal(a.result.survived,7);
    assert.equal(a.result.won,true);
    assert.equal(b.result.survived,24);
    assert.equal(b.result.title,'极地新城');
    assert.equal(b.charter.length,2);
    assert.equal(d.result.title,'穿透白蚀');
    assert.equal(d.signal,3);
  }
  assert.equal(play('long',3,'heat').result.title,'星图领航者');
  assert.equal(play('hard',4,'heat').result.won,false);
});


// Stub just the DOM methods used by the controller. This checks command wiring,
// including modal transitions, but deliberately does not simulate browser layout.
function controller(storage){
  const vm=require('node:vm');
  const events=new Map(),nodes=new Map(),status=[];
  const noop=()=>{};
  const brush=new Proxy({}, {get(o,key){
    if(key==='createLinearGradient'||key==='createRadialGradient')return ()=>({addColorStop:noop});
    return o[key]??noop;
  }});
  function node(id){
    if(!nodes.has(id))nodes.set(id,{
      getContext:()=>brush,clientWidth:1100,clientHeight:480,
      classList:{toggle:noop,contains:()=>false},innerHTML:'',open:false,
      insertBefore:noop,prepend:noop,querySelector:()=>null,
      querySelectorAll:()=>[],addEventListener:(key,f)=>events.set(key,f),
      showModal(){this.open=true},close(){this.open=false}
    });
    return nodes.get(id);
  }
  const context=vm.createContext({
    window:{...node('window'),ArcadeSolo:{active:value=>status.push(value)},scrollTo:noop},
    document:{...node('document'),body:node('body'),querySelector:id=>id==='dialog[open]'?node('#overlay').open?node('#overlay'):null:node(id)},
    localStorage:storage||{getItem(){throw Error()},setItem(){throw Error()}},
    matchMedia:()=>({matches:false}),ResizeObserver:class{observe(){}},
    requestAnimationFrame:noop,clearTimeout:noop,setTimeout:noop
  });
  for(const file of ['engine','scene','game']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../release/public/colony',file+'.js'),'utf8'),context,{filename:file+'.js'});
  }
  const main=node('main'),dialog=node('#overlay');
  function click(cmd){
    const view=dialog.open?dialog:main;
    assert.ok(view.innerHTML.includes('data-do="'+cmd+'"'),cmd);
    assert.ok(!view.innerHTML.split('data-do="'+cmd+'"')[1].split('>')[0].includes('disabled'),cmd+' disabled');
    events.get('click')({target:{closest:()=>({dataset:{do:cmd}})}});
  }
  return {main,dialog,events,node,status,click};
}
test('控制器在存储禁写时可排班、开面板、交班、暂停、回菜单及续玩',()=>{
  const {main,dialog,events,node,status,click}=controller();
  assert.equal(status.at(-1),false);
  click('start short');
  assert.equal(status.at(-1),true);
  click('person 3');click('job 0');
  for(const i of [1,2,3,0])click('tab '+i);
  click('power 1 -1');click('power 0 1');
  click('next');
  const notes=node('dialog[open]:not(#overlay)');
  notes.showModal();
  events.get('arcade-pause')();
  assert.equal(status.at(-1),false);
  assert.equal(dialog.open,false);
  notes.close();events.get('close')();
  assert.equal(dialog.open,true);
  click('home');click('resume short');
  assert.match(main.innerHTML,/第 2 \/ 7 夜/);
  click('next');
  assert.match(dialog.innerHTML,/冷凝管破裂/);
  events.get('blur')();
  click('continue');
  click('choose 0');
  assert.equal(status.at(-1),true);
  events.get('blur')();
  click('restart');click('start short');
  assert.match(main.innerHTML,/第 1 \/ 7 夜/);
});

test('接应图、跨夜续玩、塔台撤销、末队预警、同图重试和档案均可通过控制器操作',()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const saveKey='colony-save-long';
  const samples={};
  play('long',10,'farm',{paths:[1,1,1,1],check:g=>{samples[g.state.night]=g.save()}});
  data.set(saveKey,samples[9]);
  data.set('colony-archive','{"journal":["<script>"],"ends":[12,null],"people":"36"}');
  const {events,main,dialog,click,status}=controller(storage);
  click('archive');
  assert.match(dialog.innerHTML,/解锁结局 0 \/ 7/);
  assert.doesNotMatch(dialog.innerHTML,/<script>/);
  click('home');click('resume long');
  assert.match(main.innerHTML,/class="chart"/);
  assert.match(main.innerHTML,/蓝湾医院/);
  assert.match(main.innerHTML,/已排/);
  click('hold');
  click('wave 3');click('path 1');
  assert.match(main.innerHTML,/西岬灯塔/);
  click('brief');click('continue');click('tab 4');
  click('path 1');
  const s=c.restore(data.get(saveKey)).state;
  const tile=c.legView(s,0,1).tile;
  const original=c.planned(c.restore(samples[9]).state);
  if(original.method===0)click('person '+original.who);
  click('escort '+original.code);
  const scheduled=c.restore(data.get(saveKey));
  assert.equal(c.planned(scheduled.state).code,original.code);
  assert.equal(c.legView(scheduled.state,0,1).tile,tile);
  click('tab 0');click('next');
  assert.equal(c.restore(data.get(saveKey)).state.night,10);
  events.get('blur')();
  click('home');click('resume long');
  assert.match(main.innerHTML,/第 10 \/ 24 夜/);
  const end=controller({ ...storage,getItem:k=>k===saveKey?samples[24]:storage.getItem(k) });
  assert.ok(end.main.innerHTML.includes('resume long'));
  end.click('resume long');
  end.click('hold');end.click('next');
  assert.match(end.dialog.innerHTML,/接应预警/);
  end.click('wave 3');
  const last=c.planned(c.restore(samples[24]).state);
  if(last.method===0)end.click('person '+last.who);
  end.click('escort '+last.code);end.click('next');
  assert.equal(end.status.at(-1),false);
  assert.match(end.dialog.innerHTML,/万家灯火/);
  end.click('retry');
  const restarted=c.restore(data.get(saveKey)).state;
  assert.equal(restarted.seed,10);
  assert.equal(restarted.night,1);
  assert.equal(c.rescueStats(restarted).people,0);
  end.events.get('blur')();end.click('home');end.click('archive');
  assert.match(end.dialog.innerHTML,/解锁结局 1 \/ 7/);
  assert.match(end.dialog.innerHTML,/接回 36 \/ 36 人/);
  assert.match(end.dialog.innerHTML,/队员手记 5 \/ 5/);
  assert.equal(status.at(-1),true);
});

function camp(night=9,seed=1){
  const s=c.start('long',seed);
  Object.assign(s,{night,heat:94,hope:90,mat:60,food:45,rp:60,power:[2,1,1]});
  return s;
}
function radio(s){
  while(s.queue.length){
    const e=c.dilemma(s);
    assert.ok(c.act(s,'choose',e.choices.findIndex(o=>c.allowed(s,o))));
  }
}

test('路线按种子和车队变化，交班前改派可撤销，实际前进后锁定',()=>{
  const s=camp();
  const orig=structuredClone(s);
  assert.deepEqual(c.track(s,0,0),c.track(orig,0,0));
  assert.notDeepEqual(c.track(s,3,1),c.track(camp(9,0),3,1));
  assert.ok(c.act(s,'escort',0,c.legView(s).tile));
  assert.ok(c.act(s,'escort',5,1));
  assert.ok(c.act(s,'hold'));
  assert.deepEqual(s,orig);
  const who=c.legView(s,0,1).tile;
  assert.ok(c.act(s,'escort',3,who));
  assert.equal(c.act(s,'trip',0,who),false);
  const estimate=c.estimate(s);
  assert.equal(estimate.order.delta.food,-1);
  assert.equal(estimate.order.delta.mat,0);
  assert.equal(estimate.fatigue[who],2);
  assert.ok(c.act(s,'next'));
  for(const k of c.keys)assert.equal(s[k],orig[k]+estimate.delta[k]);
  assert.equal(c.legView(s).way,1);
  assert.equal(c.legView(s).leg.step,1);
  assert.equal(c.act(s,'escort',0,0),false);
  assert.equal(c.planned(s),null);
  assert.ok(c.act(s,'escort',5,0));
  c.act(s,'next');
  radio(s);
  assert.equal(c.rescueStats(s).people,7);
  assert.equal(c.rescueStats(s).mouths,1);
  assert.equal(c.act(s,'escort',3,3),false);
  const other=structuredClone(s);
  other.convoy.legs[0].arrived=0;
  assert.equal(c.estimate(s).net.heat-c.estimate(other).net.heat,5);
  assert.equal(c.estimate(s).net.food-c.estimate(other).net.food,-1);
});

test('塔台借用实验室、研究员休整，失去供电自动撤销，工场可缩短冷却',()=>{
  const s=camp();
  s.fat[2]=2;
  assert.ok(c.act(s,'escort',1,0));
  assert.equal(c.estimate(s).net.rp,c.planned(s).delta.rp);
  assert.equal(c.estimate(s).fatigue[2],0);
  assert.ok(c.act(s,'power',2,-1));
  assert.equal(c.planned(s),null);
  assert.equal(s.rp,60);
  assert.ok(c.act(s,'power',2,1));
  c.act(s,'escort',1,0);
  c.act(s,'next');
  assert.match(c.orderInfo(s,1,2).reason,/冷却/);
  assert.equal(c.act(s,'escort',1,2),false);
  const a=camp(17);
  a.convoy.lastRadio=16;
  a.power=[2,0,2];
  const cost=c.orderInfo(a,1,0).delta.rp;
  Object.assign(a.convoy.legs[1],{path:0,arrived:15});
  assert.equal(c.orderInfo(a,1,0).delta.rp,cost+3);
  assert.ok(c.act(a,'escort',1,0));
});

test('侦察降低开支，履带破冰可抢回两关且每支车队仅一次',()=>{
  const s=camp(21);
  const cost=c.orderInfo(s,5,0);
  const field=c.orderInfo(s,3,(c.legView(s,3,1).tile+1)%5);
  s.found.push(3);
  assert.equal(c.orderInfo(s,5,0).delta.mat,cost.delta.mat+3);
  assert.equal(c.orderInfo(s,3,field.who).delta.mat,field.delta.mat+3);
  assert.ok(c.act(s,'escort',5,0));
  c.act(s,'next');
  assert.equal(c.legView(s).remaining,2);
  assert.equal(c.act(s,'escort',5,0),false);
  assert.equal(c.legView(s).leg.drilled,true);
  assert.equal(c.closingRisk(s),'');
  c.act(s,'next');
  assert.match(c.closingRisk(s),/失败/);
});

test('破冰车只能给尚未结束的班次提速，最后一夜不能预支明天',()=>{
  const s=camp(23);
  const leg=s.convoy.legs[3];
  Object.assign(leg,{path:0,step:1});
  assert.equal(c.legView(s).remaining,2);
  assert.equal(c.closingRisk(s),''); // 明晚仍可破冰连过两格。
  s.night=24;
  assert.match(c.closingRisk(s),/曙光号.*失败/);
  assert.equal(c.orderInfo(s,0,c.legView(s).tile).reason,'赶不上期限');
  assert.equal(c.orderInfo(s,2,0).reason,'');
  leg.step++;
  assert.match(c.closingRisk(s),/曙光号.*失败/);
  assert.ok(c.act(s,'escort',0,c.legView(s).tile));
  assert.equal(c.closingRisk(s),'');
});

test('错过两支车队提前失败，末队必须抵达，满仓交班也不能通关',()=>{
  for(const night of [16,20,24]){
    const s=camp(night);
    if(night===20)Object.assign(s.convoy.legs[0],{path:0,arrived:12});
    if(night===24)for(let n=0;n<3;n++)Object.assign(s.convoy.legs[n],{path:0,arrived:12+4*n});
    assert.match(c.closingRisk(s),/失败/);
    assert.ok(c.act(s,'next'));
    assert.equal(s.result.won,false);
    assert.match(s.result.reason,night===24?/曙光号/:/两队/);
  }
  for(const idle of [17,21]){
    const s=play('long',0,'heat',{idle});
    assert.equal(s.result.won,false);
    assert.equal(s.result.survived,24);
    assert.match(s.result.reason,/曙光号/);
  }
});

test('第 24 夜接回应先于胜负判定，可在最终返航事件后结算',()=>{
  const s=camp(24);
  Object.assign(s.convoy.legs[1],{path:1,arrived:16});
  Object.assign(s.convoy.legs[2],{path:0,arrived:20});
  Object.assign(s.convoy.legs[3],{path:0,step:1});
  assert.ok(c.act(s,'trip',0,3));
  assert.ok(c.act(s,'escort',2,0));
  assert.equal(c.closingRisk(s),'');
  assert.ok(c.act(s,'next'));
  assert.equal(s.result,null);
  assert.equal(c.rescueStats(s).teams,3);
  assert.ok(c.act(s,'choose',1));
  assert.equal(s.result.won,true);
  assert.equal(s.result.survived,24);
});

test('不同路线与人员可达全员归港及万家灯火，接应计划支持中途重放',()=>{
  const paths=[1,1,1,1];
  const full=play('long',1,'farm',{paths});
  assert.equal(full.result.title,'全员归港');
  let turns=0;
  const city=play('long',10,'farm',{paths,check:g=>{
    if(!c.planned(g.state))return;
    turns++;
    const h=c.restore(g.save());
    assert.deepEqual(h.state,g.state);
    h.run('hold');
    assert.equal(c.planned(h.state),null);
    assert.deepEqual(c.restore(h.save()).state,h.state);
  }});
  assert.ok(turns>=10);
  assert.equal(city.result.title,'万家灯火');
  assert.equal(city.city.length,3);
  assert.equal(c.rescueStats(city).people,36);
  assert.equal(city.convoy.journal.length,5);
  assert.equal(city.result.rescueScore,1300);
});

test('旧长线存档沿用旧规则，非法接应指令与篡改的排班存档会被拒绝',()=>{
  const legacy=play('long',0,'heat',{version:1});
  assert.equal(legacy.convoy,null);
  assert.equal(legacy.result.title,'极地新城');
  assert.equal(play('long',1,'heat',{version:1}).result.title,'星图领航者');
  const g=c.game('long',1);
  assert.equal(g.run('escort',0,0),false);
  for(const x of [c.start('hard'),c.start('short'),camp(8),camp(9)]){
    for(const [i,j] of [[-1,2],[6,1],[1,5],[1.5,0],[null,1],[2,'3']])assert.equal(c.act(x,'escort',i,j),false);
  }
  assert.equal(c.restore('[2,"long",1,[["plan",0,1,2,3,4,2,2,1,1,0]]]'),null);
  assert.equal(c.restore('[1,"long",1,[["plan",0,1,2,3,4,2,2,1,3,0]]]'),null);
});
