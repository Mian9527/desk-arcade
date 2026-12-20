'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/boxing/engine.js');

function close(level=0,dist=180){
  const s=E.bout(level,false,E.fresh(),1);
  s.fighters[1].x=s.fighters[0].x+dist;
  return s;
}
function advance(s,n,p={},cpu={}){
  for(let i=0;i<n;i++)E.step(s,p,cpu);
}
function attack(s,k){
  E.step(s,{move:k},{});
  advance(s,E.moves[k].wind-1);
  assert.equal(s.fighters[0].hits,0);
  E.step(s,{},{});
}

test('双方不能穿越边绳或对手，空拳只消耗体力，临界距离仍命中',()=>{
  const s=close();
  const [a,b]=s.fighters;
  advance(s,240,{dir:-1},{dir:1});
  assert.deepEqual([a.x,b.x],[132,968]);
  advance(s,220,{dir:1},{dir:-1});
  assert.equal(b.x-a.x,164);
  for(const k of ['jab','hook']){
    const m=E.moves[k];
    for(const extra of [0,.1]){
      const match=close(0,m.reach+extra);
      attack(match,k);
      assert.equal(match.fighters[0].energy,100-m.cost);
      assert.equal(match.fighters[0].points,extra?0:m.power);
      assert.equal(match.fighters[1].counter,extra?27:0);
    }
  }
});
test('出拳和收招不能取消，命中定格不扣时，不重复伤害',()=>{
  const s=close();
  E.step(s,{move:'hook'},{});
  advance(s,21,{move:'slip'});
  assert.equal(s.fighters[0].act,'hook');
  const time=s.time;
  advance(s,7);
  assert.equal(s.time,time);
  advance(s,23,{move:'jab'});
  assert.equal(s.fighters[0].points,15);
  assert.equal(s.fighters[0].act,'hook');
  E.step(s,{move:'jab'},{});
  assert.equal(s.fighters[0].act,'jab');
});
test('体力不足不能闪避，停手回满，格挡消耗并会破防',()=>{
  const s=close(),a=s.fighters[0];
  a.energy=17;
  E.step(s,{move:'slip'},{});
  assert.equal(s.events[0].type,'tired');
  advance(s,180);
  assert.equal(a.energy,100);
  a.energy=20;
  E.step(s,{guard:true},{move:'hook'});
  advance(s,s.fighters[1].wind,{guard:true});
  assert.equal(a.act,'break');assert.equal(a.hp,85);
  advance(s,s.freeze+36,{move:'jab'});
  assert.equal(a.act,'break');
  advance(s,2);
  assert.equal(a.act,'idle');assert.ok(a.energy>0);
});
test('精准格挡才生成反击窗口，普通格挡也能完全挡住刺拳',()=>{
  for(const early of [true,false]){
    const s=close(),[p,b]=s.fighters;
    E.step(s,{},{move:'jab'});
    advance(s,b.wind-8,{guard:early});
    advance(s,8,{guard:true});
    assert.equal(p.hp,100);
    assert.equal(p.counter>0,!early);
    assert.equal(s.events[0].type,early?'block':'parry');
    advance(s,s.freeze);
    E.step(s,{move:'jab'},{});
    advance(s,10);
    assert.equal(p.points,early?7:13);
    assert.equal(p.counters,early?0:1);
  }
});
test('看前摇再闪身能反击，过早闪身会被摆拳追上',()=>{
  for(const early of [true,false]){
    const s=close(),[p,b]=s.fighters;
    E.step(s,early?{move:'slip'}:{},{move:'hook'});
    advance(s,b.wind-7);
    E.step(s,early?{}:{move:'slip'},{});
    advance(s,6);
    assert.equal(p.hp,early?85:100);
    if(!early){
      assert.equal(s.events[0].type,'evade');
      advance(s,s.freeze+23);
      attack(s,'hook');
      assert.equal(p.points,21);
    }
  }
});
test('双方同帧击倒判平、单方击倒提前结束，结束后输入无效',()=>{
  for(const tie of [true,false]){
    const s=close(),[a,b]=s.fighters;
    a.hp=7;b.hp=7;
    E.step(s,{},{move:'jab'});
    advance(s,b.wind-11);
    E.step(s,tie?{move:'jab'}:{},{});
    advance(s,10);
    assert.equal(s.phase,'end');assert.ok(s.ko);assert.equal(s.winner,tie?2:1);
    const t=s.time;advance(s,70,{move:'jab'});
    assert.equal(s.time,t);
  }
});
test('判分按各回合独立计算，零伤害平局，钟响最后一帧仍计入',()=>{
  assert.deepEqual([[0,0],[21,2],[5,25]].map(E.judge),[[10,10],[10,9],[8,10]]);
  assert.deepEqual(E.totals({cards:[[7,0],[15,35],[0,0]]}),[28,29]);
  const s=close();s.time=11;attack(s,'jab');
  assert.equal(s.phase,'end');assert.equal(s.winner,0);
  const p=E.fresh();E.record(p,s);E.record(p,s);
  assert.equal(p.quick,1);
  const idle=close();advance(idle,2400);
  assert.equal(idle.winner,2);
});
test('生涯只保存完整回合，恢复耐久和体力；败北和重打不丢训练',()=>{
  const p=E.fresh();
  p.stage=1;p.best=1;p.training=[1,0,0];
  const s=E.bout(1,true,p,4);
  s.fighters[0].hp=78;s.fighters[1].points=28;
  E.record(p,s);assert.equal(p.corner,null);
  advance(s,1920);assert.equal(s.phase,'rest');
  E.record(p,s);
  const resumed=E.bout(1,true,E.decode(JSON.stringify(p)),2);
  assert.equal(resumed.fighters[0].hp,94);
  assert.equal(resumed.fighters[1].hp,95);
  assert.deepEqual(resumed.cards,[[0,28]]);
  advance(resumed,1920);E.record(p,resumed);
  const last=E.bout(1,true,p);advance(last,1920);
  assert.equal(last.winner,1);E.record(p,last);
  assert.equal(p.corner,null);
  const retry=E.bout(1,true,p);
  assert.equal(retry.fighters[0].hp,106);assert.equal(retry.cards.length,0);
  assert.equal(retry.time,1920);assert.equal(retry.fighters[0].energy,100);
});
test('损坏记录回退，受限存储仍能在内存游玩，不写其他键',()=>{
  for(const bad of ['{','null','[]',JSON.stringify({...E.fresh(),stage:13}),
      JSON.stringify({...E.fresh(),training:[0,-1,1]}),
      JSON.stringify({...E.fresh(),corner:{hp:[1,0],cards:[[0,0]]}})]){
    assert.deepEqual(E.decode(bad),E.fresh());
  }
  let warnings=0;
  const blocked=E.storage(()=>{throw Error('denied')},()=>warnings++);
  const p=blocked.load();p.quick++;
  assert.equal(blocked.save(p),false);assert.equal(p.quick,1);assert.equal(warnings,2);
  const data=new Map(),store=E.storage(()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}),()=>warnings++);
  store.save(p);assert.deepEqual(store.load(),p);
  assert.deepEqual([...data.keys()],['boxing.profile.v1']);
});
test('实战模拟：原始电脑能赢静止玩家，读招策略可完成十二战并跨回合读档',()=>{
  const idle=E.bout();
  while(idle.phase==='fight')E.step(idle);
  assert.equal(idle.winner,1);
  let p=E.fresh(),counters=0;
  for(let level=0;level<12;level++){
    for(let attempt=1;attempt<=4&&p.stage===level;attempt++){
      do{
        const s=E.bout(level,true,p,100*level+attempt+(p.corner?.cards.length||0));
        let input={};
        while(s.phase==='fight'){
          const [a,b]=s.fighters,d=b.x-a.x,t=b.wind-b.age;
          // Sample only visible distance, stamina and the opponent's warning bar at 10 Hz.
          if(s.tick%6===0){
            input={dir:1};
            if(t>0&&d<300){
              if(t<=12&&a.energy>=20)input.move='slip';
              else if(t<=12)input.guard=true;
            }else if(d<=290&&a.energy>=12)input.move=d<212&&a.energy>25?'hook':'jab';
          }
          E.step(s,['idle','guard'].includes(a.act)?input:{});
          assert.ok(a.energy>=0&&b.energy>=0&&a.hp>=0&&b.hp>=0&&b.x-a.x>=163.999);
        }
        counters+=s.fighters[0].counters;
        E.record(p,s);p=E.decode(JSON.stringify(p));
      }while(p.corner);
    }
    assert.equal(p.stage,level+1);
    assert.equal(E.train(p,level%3),level!==11);
    assert.equal(E.train(p,0),false);
  }
  assert.ok(counters>15);assert.equal(p.crowns,1);
  E.reset(p);assert.deepEqual(p,{...E.fresh(),best:12,crowns:1});
});

// Run the real solo and boxing handlers with in-memory event targets. At the
// document boundary both the chat button and its input appear as #arcade-chat.
function boxingSession(){
  const {readFileSync}=require('node:fs');
  const {runInNewContext}=require('node:vm');
  const elements=new Map();
  let now=0,frame,finish,match;
  function target(selector){
    const listeners=new Map();
    return {
      selector,
      addEventListener(type,fn){
        if(!listeners.has(type))listeners.set(type,[]);
        listeners.get(type).push(fn);
      },
      dispatchEvent(event){
        for(const fn of listeners.get(event.type)||[]){
          fn(event);
          if(event.stopped)break;
        }
      },
      closest(list){return list.split(',').map(s=>s.trim()).includes(selector)?this:null},
      focus(){document.activeElement=this;document.dispatchEvent({type:'focusin',target:this})},
      append(){},setAttribute(){},style:{},classList:{toggle(){},remove(){}},
      attachShadow(){return target('shadow')},querySelector:el,
      showModal(){this.open=true},close(){this.open=false}
    };
  }
  function el(selector){
    if(selector==='link[rel=icon]')return null;
    if(selector==='dialog[open]')return el('dialog').open?el('dialog'):null;
    if(!elements.has(selector)){
      const node=target(selector);
      if(selector==='tell'){
        node.firstElementChild=target('strong');
        node.lastElementChild=target('i');
      }
      elements.set(selector,node);
    }
    return elements.get(selector);
  }
  const document=Object.assign(target('document'),{
    hidden:false,head:el('head'),body:el('body'),activeElement:el('body'),createElement:el,
    getElementById:el,querySelector:el,querySelectorAll:()=>[]
  });
  const window=Object.assign(target('window'),{
    Boxing:E,BoxingRing:{render(canvas,s){match=s},portrait(){}}
  });
  const context={window,document,Event,WebSocket:{OPEN:1},location:{pathname:'/boxing/',protocol:'file:'},
    localStorage:{getItem(){return null}},performance:{now:()=>now},
    requestAnimationFrame(fn){frame=fn},setTimeout(fn){finish=fn}};
  for(const file of ['solo.js','boxing/game.js']){
    runInNewContext(readFileSync(require.resolve('../release/public/'+file),'utf8'),context,{filename:file});
  }
  function action(id){
    document.body.focus();
    el('main').dispatchEvent({type:'click',target:{closest:()=>({dataset:{do:id}})}});
  }
  function key(code,overrides={}){
    const event={type:'keydown',target:document.activeElement,code,key:code,
      preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.stopped=true},...overrides};
    window.dispatchEvent(event);
    return !!event.defaultPrevented;
  }
  function advanceFrames(n){for(let i=0;i<n;i++)frame(now+=17)}
  action('quick');advanceFrames(65);
  return {el,document,window,match,key,action,advanceFrames,scorecard:()=>finish()};
}

test('陪练中聚焦聊天保留输入焦点，b 不开随手记，清除方向、格挡和待发拳',()=>{
  const {el,document,match,key,advanceFrames}=boxingSession();
  const p=match.fighters[0],x=p.x;
  for(const code of ['KeyD','Space','KeyJ'])assert.equal(key(code),true);
  el('#arcade-chat').focus();
  assert.equal(document.activeElement,el('#arcade-chat'));
  assert.equal(el('shade').hidden,true);
  for(const code of ['KeyB','KeyD','KeyA','KeyJ','KeyK','KeyL','ArrowRight','Space','KeyP','Escape']){
    assert.equal(key(code),false,code);
  }
  assert.ok(!el('dialog').open);
  const tick=match.tick;
  advanceFrames(7);
  assert.ok(match.tick>tick);
  assert.equal(p.x,x);assert.equal(p.act,'idle');assert.equal(p.energy,100);
  document.body.focus();
  assert.equal(key('KeyJ'),true);advanceFrames(1);assert.equal(p.act,'jab');
});

test('编辑目标、事件重定向及输入法确认都不会触发拳台快捷键',()=>{
  const {el,document,key}=boxingSession();
  for(const selector of ['input','textarea','select','[contenteditable]','[role=dialog]','#arcade-chat']){
    const target=el(selector);
    target.focus();
    assert.equal(document.activeElement,target);
    assert.equal(key('KeyK',{target:document.body}),false);
    document.body.focus();
    assert.equal(key('KeyP',{target}),false);
  }
  assert.equal(key('KeyJ',{isComposing:true}),false);
  assert.equal(key('KeyP',{keyCode:229}),false);
  assert.equal(el('shade').hidden,true);
});

test('聊天外 B 唤起随手记，主动暂停、失焦、隐藏及 arcade-pause 均需手动恢复',()=>{
  const {el,document,window,match,key,action,advanceFrames}=boxingSession();
  for(const trigger of ['KeyB','KeyP','Escape','button','blur','visibility','arcade-pause']){
    const tick=match.tick;
    if(trigger==='button')el('pause').onclick();
    else if(trigger==='visibility'){
      document.hidden=true;document.dispatchEvent({type:'visibilitychange'});
      document.hidden=false;document.dispatchEvent({type:'visibilitychange'});
    }else if(trigger==='blur'||trigger==='arcade-pause'){
      el('#arcade-chat').focus();window.dispatchEvent({type:trigger});
      assert.equal(document.activeElement,el('#arcade-chat'));
      window.dispatchEvent({type:'focus'});
    }else assert.equal(key(trigger),true);
    if(trigger==='KeyB'){
      assert.equal(el('dialog').open,true);
      assert.equal(document.activeElement,el('textarea'));
      key('Escape');assert.equal(el('dialog').open,false);
    }
    assert.equal(el('shade').hidden,false,trigger);
    assert.match(el('panel').innerHTML,/继续比赛/);
    advanceFrames(50);assert.equal(match.tick,tick);
    action('resume');advanceFrames(50);assert.ok(match.tick>tick);
  }
});

test('暂停中冻结对手的蓄力，恢复后显示对应招式和进度条',()=>{
  for(const [act,title,wind] of [['hook','摆拳',24],['jab','刺拳',14]]){
    const {el,match,key,action,advanceFrames}=boxingSession();
    const opponent=match.fighters[1];
    Object.assign(opponent,{act,wind,length:wind+20,age:2});
    key('KeyP');advanceFrames(12);
    assert.equal(opponent.age,2);
    action('resume');
    advanceFrames(48); // 恢复时有 45 帧开打倒数。
    const tell=el('tell');
    assert.ok(opponent.age>2&&opponent.age<wind);
    assert.equal(tell.hidden,false);
    assert.ok(tell.firstElementChild.textContent.startsWith(title));
    assert.equal(tell.lastElementChild.style.transform,'scaleX('+((opponent.age+1)/wind)+')');
  }
});

test('收钟到计分卡之间进入聊天，结算不得抢走 b 的输入焦点',()=>{
  const {el,document,match,key,advanceFrames,scorecard}=boxingSession();
  match.time=1;advanceFrames(1);
  el('#arcade-chat').focus();scorecard();
  assert.match(el('panel').innerHTML,/再战一场/);
  assert.equal(document.activeElement,el('#arcade-chat'));
  assert.equal(key('KeyB'),false);assert.ok(!el('dialog').open);
});
